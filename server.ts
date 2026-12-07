import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authStore, AuthStoreError } from './src/server/authStore.ts';
import { ytmCache } from './src/server/cache.ts';
import {
  fetchArtist,
  fetchHomeFeed,
  fetchLyrics,
  fetchPlaylistOrAlbum,
  fetchUpNextRadio,
  findPlayableVideo,
  searchYTMusic,
} from './src/server/ytmusic.ts';
import type { AuthUser } from './src/types/music.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_HOSTS = new Set([
  'yt3.googleusercontent.com',
  'yt4.googleusercontent.com',
  'lh3.googleusercontent.com',
  'lh4.googleusercontent.com',
  'lh5.googleusercontent.com',
  'lh6.googleusercontent.com',
  'yt3.ggpht.com',
  'yt4.ggpht.com',
  'i.ytimg.com',
  'i1.ytimg.com',
  'i2.ytimg.com',
  'i3.ytimg.com',
  'i4.ytimg.com',
  'i9.ytimg.com',
]);

interface CachedImage {
  buf: Buffer;
  contentType: string;
  expiresAt: number;
}

const IMG_CACHE_MAX_ENTRIES = 250;
const IMG_CACHE_MAX_BYTES = 25 * 1024 * 1024;
const IMG_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const IMG_MAX_SINGLE_BYTES = 3 * 1024 * 1024;
const MAX_CONCURRENT_IMG_FETCHES = 12;

const imageCache = new Map<string, CachedImage>();
let imageCacheBytes = 0;
const inflightImages = new Map<string, Promise<{ status: number; contentType?: string; buf?: Buffer }>>();
let activeImgFetches = 0;
const imgWaitQueue: Array<() => void> = [];

function acquireImgSlot(): Promise<void> {
  if (activeImgFetches < MAX_CONCURRENT_IMG_FETCHES) {
    activeImgFetches += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    imgWaitQueue.push(() => {
      activeImgFetches += 1;
      resolve();
    });
  });
}

function releaseImgSlot(): void {
  activeImgFetches = Math.max(0, activeImgFetches - 1);
  const next = imgWaitQueue.shift();
  if (next) next();
}

function getCachedImage(key: string): CachedImage | null {
  const hit = imageCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    imageCache.delete(key);
    imageCacheBytes = Math.max(0, imageCacheBytes - hit.buf.byteLength);
    return null;
  }
  imageCache.delete(key);
  imageCache.set(key, hit);
  return hit;
}

function setCachedImage(key: string, buf: Buffer, contentType: string): void {
  if (buf.byteLength > IMG_MAX_SINGLE_BYTES) return;
  const existing = imageCache.get(key);
  if (existing) {
    imageCache.delete(key);
    imageCacheBytes = Math.max(0, imageCacheBytes - existing.buf.byteLength);
  }
  while (
    imageCache.size >= IMG_CACHE_MAX_ENTRIES ||
    imageCacheBytes + buf.byteLength > IMG_CACHE_MAX_BYTES
  ) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    const oldestVal = imageCache.get(oldestKey);
    imageCache.delete(oldestKey);
    if (oldestVal) {
      imageCacheBytes = Math.max(0, imageCacheBytes - oldestVal.buf.byteLength);
    }
  }
  imageCache.set(key, {
    buf,
    contentType,
    expiresAt: Date.now() + IMG_CACHE_TTL_MS,
  });
  imageCacheBytes += buf.byteLength;
}

async function fetchUpstreamImage(targetUrl: URL): Promise<{
  status: number;
  contentType?: string;
  buf?: Buffer;
}> {
  await acquireImgSlot();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const headers = {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    };
    let upstream = await fetch(targetUrl.toString(), {
      headers,
      signal: controller.signal,
    });

    if (
      !upstream.ok &&
      targetUrl.hostname.endsWith('ytimg.com') &&
      (targetUrl.pathname.includes('/vi/') || targetUrl.pathname.includes('/vi_webp/'))
    ) {
      const normalizedViPath = targetUrl.pathname.replace('/vi_webp/', '/vi/');
      const hqUrl = `https://${targetUrl.hostname}${normalizedViPath.replace(
        /\/(maxresdefault|sddefault|hq720|mqdefault|default)\.(jpg|webp)$/i,
        '/hqdefault.jpg'
      )}`;
      if (hqUrl !== targetUrl.toString()) {
        upstream = await fetch(hqUrl, { headers, signal: controller.signal });
      }
      if (!upstream.ok) {
        const mqUrl = hqUrl.replace(/\/hqdefault\.jpg$/i, '/mqdefault.jpg');
        if (mqUrl !== hqUrl) {
          upstream = await fetch(mqUrl, { headers, signal: controller.signal });
        }
      }
    } else if (
      !upstream.ok &&
      (targetUrl.hostname.endsWith('googleusercontent.com') || targetUrl.hostname.endsWith('ggpht.com')) &&
      /=w\d+-h\d+[^&\s]*/.test(targetUrl.pathname)
    ) {
      const fallbackPath = targetUrl.pathname.replace(/=w\d+-h\d+[^&\s]*/g, '=s544-c-k-c0x00ffffff-no-rj');
      const fallbackUrl = `https://${targetUrl.hostname}${fallbackPath}${targetUrl.search}`;
      upstream = await fetch(fallbackUrl, { headers, signal: controller.signal });
    }

    if (!upstream.ok) {
      const fallbackSvg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#172B52"/><stop offset="55%" stop-color="#0F1D38"/><stop offset="100%" stop-color="#081020"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="100" cy="100" r="46" fill="none" stroke="#93C5FD" stroke-opacity="0.45" stroke-width="5"/><circle cx="100" cy="100" r="14" fill="#38BDF8" fill-opacity="0.75"/></svg>`,
        'utf-8'
      );
      setCachedImage(targetUrl.toString(), fallbackSvg, 'image/svg+xml');
      return { status: 200, contentType: 'image/svg+xml', buf: fallbackSvg };
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return { status: 415 };
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > IMG_MAX_SINGLE_BYTES) {
      return { status: 502 };
    }
    setCachedImage(targetUrl.toString(), buf, contentType);
    return { status: 200, contentType, buf };
  } catch {
    return { status: 502 };
  } finally {
    clearTimeout(timer);
    releaseImgSlot();
  }
}

const VALID_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;
const SESSION_COOKIE = 'starfty_sid';

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractSessionToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] || null;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  const isHttps = proto === 'https';
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 14,
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  const isHttps = proto === 'https';
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
  });
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const xrw = req.headers['x-requested-with'];
  if (xrw !== 'Starfty') {
    res.status(403).json({ error: 'Permintaan tidak valid (missing CSRF header).' });
    return;
  }
  next();
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractSessionToken(req);
  const session = await authStore.getSession(token);
  if (!session.user) {
    res.status(401).json({ error: 'Silakan masuk ke akun Starfty terlebih dahulu.' });
    return;
  }
  req.authUser = session.user;
  next();
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractSessionToken(req);
  const session = await authStore.getSession(token);
  if (!session.user) {
    res.status(401).json({ error: 'Login admin diperlukan.' });
    return;
  }
  if (session.user.role !== 'admin') {
    res.status(403).json({ error: 'Fitur Hemat Token hanya tersedia untuk akun Admin.' });
    return;
  }
  req.authUser = session.user;
  next();
}

function handleAuthError(res: Response, err: unknown, fallbackMsg: string): void {
  if (err instanceof AuthStoreError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: fallbackMsg });
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Public Supabase client config bootstrap (non-secret anon key only)
  app.get('/api/auth/session', async (req, res) => {
    try {
      const token = extractSessionToken(req);
      const session = await authStore.getSession(token);
      res.json(session);
    } catch (err) {
      handleAuthError(res, err, 'Gagal memuat sesi pengguna.');
    }
  });

  app.post('/api/auth/setup-admin', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.setupFirstAdmin({
        name: String(body.name ?? ''),
        email: String(body.email ?? ''),
        password: String(body.password ?? ''),
      });
      setSessionCookie(req, res, result.token);
      res.json({
        user: result.user,
        settings: result.settings,
        sessionToken: result.token,
        hasAdmin: true,
        supabaseConfigured: authStore.isSupabaseConfigured(),
      });
    } catch (err) {
      handleAuthError(res, err, 'Gagal mengklaim akun admin.');
    }
  });

  app.post('/api/auth/register', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.registerEmail({
        name: String(body.name ?? ''),
        email: String(body.email ?? ''),
        password: String(body.password ?? ''),
      });
      setSessionCookie(req, res, result.token);
      res.json({
        user: result.user,
        settings: result.settings,
        sessionToken: result.token,
      });
    } catch (err) {
      handleAuthError(res, err, 'Gagal mendaftarkan akun.');
    }
  });

  app.post('/api/auth/login', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.loginEmail({
        email: String(body.email ?? ''),
        password: String(body.password ?? ''),
      });
      setSessionCookie(req, res, result.token);
      res.json({
        user: result.user,
        settings: result.settings,
        sessionToken: result.token,
      });
    } catch (err) {
      handleAuthError(res, err, 'Gagal masuk.');
    }
  });

  app.post('/api/auth/google', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.loginGoogle({
        supabaseAccessToken:
          typeof body.supabaseAccessToken === 'string' ? body.supabaseAccessToken : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
        name: typeof body.name === 'string' ? body.name : undefined,
        avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
      });
      setSessionCookie(req, res, result.token);
      res.json({
        user: result.user,
        settings: result.settings,
        sessionToken: result.token,
      });
    } catch (err) {
      handleAuthError(res, err, 'Gagal masuk dengan Google.');
    }
  });

  app.post('/api/auth/phone/send-otp', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.sendPhoneOtp({
        phone: String(body.phone ?? ''),
        name: typeof body.name === 'string' ? body.name : undefined,
        purpose: 'login',
      });
      res.json(result);
    } catch (err) {
      handleAuthError(res, err, 'Gagal mengirim OTP telepon.');
    }
  });

  app.post('/api/auth/phone/verify-otp', requireCsrfHeader, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.verifyPhoneOtp({
        phone: String(body.phone ?? ''),
        code: String(body.code ?? ''),
        name: typeof body.name === 'string' ? body.name : undefined,
      });
      setSessionCookie(req, res, result.token);
      res.json({
        user: result.user,
        settings: result.settings,
        sessionToken: result.token,
      });
    } catch (err) {
      handleAuthError(res, err, 'Gagal memverifikasi kode OTP.');
    }
  });

  app.post('/api/auth/logout', requireCsrfHeader, async (req, res) => {
    const token = extractSessionToken(req);
    await authStore.logout(token);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/account/profile', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const user = await authStore.updateProfile(req.authUser!.id, {
        name: typeof body.name === 'string' ? body.name : undefined,
        handle: typeof body.handle === 'string' ? body.handle : undefined,
        bio: typeof body.bio === 'string' ? body.bio : undefined,
        avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
      });
      res.json({ user });
    } catch (err) {
      handleAuthError(res, err, 'Gagal menyimpan profil.');
    }
  });

  app.post('/api/account/reset-password', requireCsrfHeader, async (req: AuthedRequest, res) => {
    try {
      const token = extractSessionToken(req);
      const session = await authStore.getSession(token);
      const body = (req.body ?? {}) as Record<string, unknown>;
      await authStore.resetPassword({
        userId: session.user?.id,
        email: typeof body.email === 'string' ? body.email : undefined,
        currentPassword:
          typeof body.currentPassword === 'string' ? body.currentPassword : undefined,
        newPassword: String(body.newPassword ?? ''),
      });
      res.json({ ok: true });
    } catch (err) {
      handleAuthError(res, err, 'Gagal memperbarui password.');
    }
  });

  app.post('/api/account/change-email', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const user = await authStore.changeEmail(req.authUser!.id, {
        newEmail: String(body.newEmail ?? ''),
        currentPassword:
          typeof body.currentPassword === 'string' ? body.currentPassword : undefined,
      });
      res.json({ user });
    } catch (err) {
      handleAuthError(res, err, 'Gagal mengganti email.');
    }
  });

  app.post('/api/account/link-phone/send-otp', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await authStore.sendPhoneOtp({
        phone: String(body.phone ?? ''),
        purpose: 'link',
        userId: req.authUser!.id,
      });
      res.json(result);
    } catch (err) {
      handleAuthError(res, err, 'Gagal mengirim kode OTP.');
    }
  });

  app.post('/api/account/link-phone/verify', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const user = await authStore.verifyLinkPhone(req.authUser!.id, {
        phone: String(body.phone ?? ''),
        code: String(body.code ?? ''),
      });
      res.json({ user });
    } catch (err) {
      handleAuthError(res, err, 'Gagal menautkan nomor.');
    }
  });

  app.patch('/api/account/services', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const settings = await authStore.updateServiceSettings(req.authUser!.id, {
        backgroundKeepAlive:
          typeof body.backgroundKeepAlive === 'boolean' ? body.backgroundKeepAlive : undefined,
        autoRadio: typeof body.autoRadio === 'boolean' ? body.autoRadio : undefined,
      });
      res.json({ settings });
    } catch (err) {
      handleAuthError(res, err, 'Gagal menyimpan pengaturan service aplikasi.');
    }
  });

  app.get('/api/account/follows', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const summary = await authStore.getFollowNetwork(req.authUser!.id);
      res.json(summary);
    } catch (err) {
      handleAuthError(res, err, 'Gagal memuat pengikut dan mengikuti.');
    }
  });

  app.post('/api/account/follows/toggle', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const targetId = String(body.targetId ?? '');
      const summary = await authStore.toggleFollow(req.authUser!.id, targetId);
      res.json(summary);
    } catch (err) {
      handleAuthError(res, err, 'Gagal memperbarui status ikuti.');
    }
  });

  // Health & token efficiency metrics (strictly Admin only)
  app.get('/api/ytm/stats', requireAdmin, (_req, res) => {
    res.json(ytmCache.getStats());
  });

  // Home feed (cached 30m, 0 API tokens)
  app.get('/api/ytm/home', async (_req, res) => {
    try {
      const feed = await fetchHomeFeed();
      res.json(feed);
    } catch {
      res.status(502).json({ error: 'Unable to reach Starfty home feed right now.' });
    }
  });

  // Search (cached 15m per normalized query, 0 API tokens)
  app.get('/api/ytm/search', async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!raw || raw.length > 120) {
      res.status(400).json({ error: 'Search query must be between 1 and 120 characters.' });
      return;
    }
    try {
      const results = await searchYTMusic(raw);
      res.json(results);
    } catch {
      res.status(502).json({ error: 'Starfty search temporarily unavailable.' });
    }
  });

  // Playlist or Album detail
  app.get('/api/ytm/playlist/:id', async (req, res) => {
    const id = req.params.id?.trim() ?? '';
    if (!VALID_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid playlist or album ID.' });
      return;
    }
    try {
      const detail = await fetchPlaylistOrAlbum(id);
      res.json(detail);
    } catch {
      res.status(502).json({ error: 'Unable to load playlist or album on Starfty.' });
    }
  });

  // Artist detail
  app.get('/api/ytm/artist/:id', async (req, res) => {
    const id = req.params.id?.trim() ?? '';
    if (!VALID_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid artist ID.' });
      return;
    }
    try {
      const artist = await fetchArtist(id);
      res.json(artist);
    } catch {
      res.status(502).json({ error: 'Unable to load artist profile on Starfty.' });
    }
  });

  // Up Next / Radio queue
  app.get('/api/ytm/radio/:videoId', async (req, res) => {
    const videoId = req.params.videoId?.trim() ?? '';
    const playlistId = typeof req.query.playlistId === 'string' ? req.query.playlistId.trim() : undefined;
    if (!VALID_ID_RE.test(videoId)) {
      res.status(400).json({ error: 'Invalid track video ID.' });
      return;
    }
    if (playlistId && !VALID_ID_RE.test(playlistId)) {
      res.status(400).json({ error: 'Invalid radio playlist ID.' });
      return;
    }
    try {
      const tracks = await fetchUpNextRadio(videoId, playlistId);
      res.json({ tracks });
    } catch {
      res.status(502).json({ error: 'Unable to generate Starfty radio queue.' });
    }
  });

  // Lyrics (with synced LRC enrichment + estimated cadence fallback)
  app.get('/api/ytm/lyrics/:videoId', async (req, res) => {
    const videoId = req.params.videoId?.trim() ?? '';
    if (!VALID_ID_RE.test(videoId)) {
      res.status(400).json({ error: 'Invalid track video ID.' });
      return;
    }
    const title = typeof req.query.title === 'string' ? req.query.title.slice(0, 120) : undefined;
    const artist = typeof req.query.artist === 'string' ? req.query.artist.slice(0, 120) : undefined;
    const durationRaw = typeof req.query.duration === 'string' ? Number(req.query.duration) : 210;
    const duration = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : 210;
    try {
      const lyrics = await fetchLyrics(videoId, title, artist, duration);
      res.json(lyrics);
    } catch {
      res.status(502).json({ error: 'Unable to load lyrics on Starfty.' });
    }
  });

  // Fallback playable video lookup when an official topic track restricts embed playback
  app.get('/api/ytm/playable-video', async (req, res) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 120) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 120) : '';
    const excludeRaw = typeof req.query.exclude === 'string' ? req.query.exclude : '';
    if (!title) {
      res.status(400).json({ error: 'Track title is required.' });
      return;
    }
    const excludeIds = excludeRaw
      .split(',')
      .map((s) => s.trim())
      .filter((id) => VALID_ID_RE.test(id));
    try {
      const videoId = await findPlayableVideo(title, artist, excludeIds);
      res.json({ videoId });
    } catch {
      res.status(502).json({ error: 'Unable to find alternative playable track.' });
    }
  });

  // Strictly allowlisted artwork proxy with bounded LRU cache, dedup, and concurrency throttle
  app.get('/api/img', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).end();
      return;
    }
    if (parsed.protocol === 'http:' && ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      parsed.protocol = 'https:';
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      res.status(403).end();
      return;
    }

    const cacheKey = parsed.toString();
    const cached = getCachedImage(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buf);
      return;
    }

    let pending = inflightImages.get(cacheKey);
    if (!pending) {
      pending = fetchUpstreamImage(parsed).finally(() => {
        inflightImages.delete(cacheKey);
      });
      inflightImages.set(cacheKey, pending);
    }

    const result = await pending;
    if (result.status !== 200 || !result.buf || !result.contentType) {
      res.status(result.status || 502).end();
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const PORT = Number(process.env.PORT) || 3000;
createApp()
  .then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Starfty server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start Starfty server:', err);
    process.exit(1);
  });
