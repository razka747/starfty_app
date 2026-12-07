import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppServiceSettings,
  AuthProvider,
  AuthUser,
  FollowProfile,
  FollowSummary,
  UserRole,
} from '../types/music.ts';
import {
  isSafeAvatarUrl,
  isValidEmailInput,
  normalizeEmailInput,
} from '../utils/playerState.ts';

interface StoredProfile {
  id: string;
  authId: string | null;
  name: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  passwordHash: string | null;
  authProvider: AuthProvider;
  publicPlaylistsCount: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredFollow {
  followerId: string;
  followingId: string;
  createdAt: string;
}

interface StoredSettings {
  userId: string;
  backgroundKeepAlive: boolean;
  autoRadio: boolean;
}

interface StoredSession {
  token: string;
  userId: string;
  expiresAt: number;
}

interface LocalDbSchema {
  profiles: StoredProfile[];
  follows: StoredFollow[];
  settings: StoredSettings[];
  sessions: StoredSession[];
}

const DEFAULT_ADMIN_EMAIL = 'razkaps0809@gmail.com';
const DEFAULT_ADMIN_PASSWORD_HASH =
  'scrypt:6769d2b3188d7242be06deda29d3a041:f2c91770f065e837f68409e72ec4720b651b03e32f8fdd1474a7e07e2ff2847b2dcedb5e6d4e5075ef0d25372dd68a01c0d5261ce944a00faba57055d8e8aa21';

export class AuthStoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function makeHandle(name: string, takenHandles: Set<string>): string {
  const base =
    '@' +
    (name
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 22) || 'starfty_user');
  if (!takenHandles.has(base)) return base;
  for (let i = 1; i < 1000; i++) {
    const candidate = `${base}_${i}`;
    if (!takenHandles.has(candidate)) return candidate;
  }
  return `${base}_${crypto.randomBytes(2).toString('hex')}`;
}

function buildSeedProfiles(): { profiles: StoredProfile[]; follows: StoredFollow[] } {
  const now = new Date().toISOString();
  const community: StoredProfile[] = [
    {
      id: '00000000-0000-4000-8000-000000000101',
      authId: null,
      name: 'anom',
      handle: '@anom',
      bio: 'Curating midnight lunar mixes on Starfty.',
      avatarUrl: '',
      email: null,
      phone: null,
      role: 'user',
      passwordHash: null,
      authProvider: 'email',
      publicPlaylistsCount: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '00000000-0000-4000-8000-000000000102',
      authId: null,
      name: 'Nadin Vibes',
      handle: '@nadin_lunar',
      bio: 'Acoustic evenings & Indonesian indie gems.',
      avatarUrl: '',
      email: null,
      phone: null,
      role: 'user',
      passwordHash: null,
      authProvider: 'email',
      publicPlaylistsCount: 4,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '00000000-0000-4000-8000-000000000103',
      authId: null,
      name: 'Starfty Lunar',
      handle: '@starfty_lunar',
      bio: 'Official Lunar Blue nocturnal radio curator.',
      avatarUrl: '',
      email: null,
      phone: null,
      role: 'user',
      passwordHash: null,
      authProvider: 'email',
      publicPlaylistsCount: 6,
      createdAt: now,
      updatedAt: now,
    },
  ];
  const follows: StoredFollow[] = [
    {
      followerId: community[0].id,
      followingId: community[2].id,
      createdAt: now,
    },
  ];
  return { profiles: community, follows };
}

export interface AuthStoreOptions {
  storageFilePath?: string;
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  adminEmailHint?: string;
  adminPassword?: string;
  adminPasswordHash?: string;
  sessionSecret?: string;
}

export class AuthStore {
  private readonly storageFilePath: string | null;
  private readonly supabase: SupabaseClient | null;
  private readonly adminEmailHint: string;
  private readonly adminPasswordHash: string;
  private readonly sessionSecret: Buffer;
  private readonly revokedTokens = new Set<string>();
  private db: LocalDbSchema;

  constructor(options: AuthStoreOptions = {}) {
    this.storageFilePath =
      options.storageFilePath === undefined
        ? path.resolve(process.cwd(), '.data', 'starfty-db.json')
        : options.storageFilePath || null;

    const sbUrl = (options.supabaseUrl ?? process.env.SUPABASE_URL ?? '').trim();
    const sbService = (options.supabaseServiceKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
    this.supabase =
      sbUrl && sbService
        ? createClient(sbUrl, sbService, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              fetch: (input, init) => {
                const timeoutSignal = AbortSignal.timeout(5000);
                const signal = init?.signal
                  ? AbortSignal.any([init.signal, timeoutSignal])
                  : timeoutSignal;
                return fetch(input, { ...init, signal });
              },
            },
          })
        : null;

    const secretSeed = (
      options.sessionSecret ??
      process.env.SESSION_SECRET ??
      sbService
    ).trim();
    this.sessionSecret = secretSeed
      ? crypto.createHmac('sha256', secretSeed).update('starfty-session-v1').digest()
      : crypto.randomBytes(32);

    this.adminEmailHint = normalizeEmailInput(
      options.adminEmailHint ?? (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL)
    );
    const envAdminPassword = options.adminPassword ?? process.env.ADMIN_PASSWORD;
    this.adminPasswordHash =
      options.adminPasswordHash ??
      (envAdminPassword ? hashPassword(envAdminPassword) : DEFAULT_ADMIN_PASSWORD_HASH);

    this.db = this.loadLocalDb();
    this.ensureLocalAdminProfile();
  }

  private ensureLocalAdminProfile(): void {
    if (!this.adminEmailHint || !isValidEmailInput(this.adminEmailHint)) return;
    const existing = this.db.profiles.find((p) => p.email === this.adminEmailHint);
    if (existing) {
      if (existing.role !== 'admin') {
        existing.role = 'admin';
      }
      if (!existing.passwordHash) {
        existing.passwordHash = this.adminPasswordHash;
      }
      return;
    }

    const now = new Date().toISOString();
    const taken = new Set(this.db.profiles.map((p) => p.handle));
    const adminProfile: StoredProfile = {
      id: '00000000-0000-4000-8000-000000000001',
      authId: null,
      name: 'Admin Starfty',
      handle: makeHandle('admin_starfty', taken),
      bio: 'Starfty Administrator · Lunar Blue Curator',
      avatarUrl: '',
      email: this.adminEmailHint,
      phone: null,
      role: 'admin',
      passwordHash: this.adminPasswordHash,
      authProvider: 'email',
      publicPlaylistsCount: 3,
      createdAt: now,
      updatedAt: now,
    };
    this.db.profiles.unshift(adminProfile);
    this.db.settings.push({
      userId: adminProfile.id,
      backgroundKeepAlive: true,
      autoRadio: true,
    });
  }

  isSupabaseConfigured(): boolean {
    return Boolean(this.supabase);
  }

  private loadLocalDb(): LocalDbSchema {
    if (this.storageFilePath && fs.existsSync(this.storageFilePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.storageFilePath, 'utf8')) as Partial<LocalDbSchema>;
        const now = Date.now();
        return {
          profiles: Array.isArray(parsed.profiles) ? parsed.profiles : buildSeedProfiles().profiles,
          follows: Array.isArray(parsed.follows) ? parsed.follows : buildSeedProfiles().follows,
          settings: Array.isArray(parsed.settings) ? parsed.settings : [],
          sessions: Array.isArray(parsed.sessions)
            ? parsed.sessions.filter((s) => s.expiresAt > now)
            : [],
        };
      } catch {
        // fall through to seeded store
      }
    }
    const seed = buildSeedProfiles();
    return {
      profiles: seed.profiles,
      follows: seed.follows,
      settings: [],
      sessions: [],
    };
  }

  private saveLocalDb(): void {
    if (!this.storageFilePath) return;
    try {
      const dir = path.dirname(this.storageFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const now = Date.now();
      this.db.sessions = this.db.sessions.filter((s) => s.expiresAt > now);
      fs.writeFileSync(this.storageFilePath, JSON.stringify(this.db, null, 2), 'utf8');
    } catch {
      // ignore disk write issues in constrained containers
    }
  }

  private async toAuthUser(profile: StoredProfile): Promise<AuthUser> {
    if (this.supabase) {
      const [{ count: followersCount }, { count: followingCount }, { count: playlistsCount }] =
        await Promise.all([
          this.supabase
            .from('user_follows')
            .select('*', { count: 'exact', head: true })
            .eq('following_id', profile.id),
          this.supabase
            .from('user_follows')
            .select('*', { count: 'exact', head: true })
            .eq('follower_id', profile.id),
          this.supabase
            .from('user_playlists')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', profile.id),
        ]);

      return {
        id: profile.id,
        name: profile.name,
        handle: profile.handle,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
        email: profile.email,
        phone: profile.phone,
        role: profile.role,
        authProvider: profile.authProvider,
        followersCount: followersCount ?? 0,
        followingCount: followingCount ?? 0,
        publicPlaylistsCount: playlistsCount ?? profile.publicPlaylistsCount,
        createdAt: profile.createdAt,
      };
    }

    const followersCount = this.db.follows.filter((f) => f.followingId === profile.id).length;
    const followingCount = this.db.follows.filter((f) => f.followerId === profile.id).length;
    return {
      id: profile.id,
      name: profile.name,
      handle: profile.handle,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      email: profile.email,
      phone: profile.phone,
      role: profile.role,
      authProvider: profile.authProvider,
      followersCount,
      followingCount,
      publicPlaylistsCount: profile.publicPlaylistsCount,
      createdAt: profile.createdAt,
    };
  }

  private mapSupabaseProfile(row: Record<string, unknown>): StoredProfile {
    return {
      id: String(row.id),
      authId: row.auth_id ? String(row.auth_id) : null,
      name: String(row.name || 'Starfty Listener'),
      handle: String(row.handle || '@starfty'),
      bio: String(row.bio || ''),
      avatarUrl: String(row.avatar_url || ''),
      email: row.email ? String(row.email) : null,
      phone: row.phone ? String(row.phone) : null,
      role: row.role === 'admin' ? 'admin' : 'user',
      passwordHash: row.password_hash ? String(row.password_hash) : null,
      authProvider: row.auth_provider === 'google' ? 'google' : 'email',
      publicPlaylistsCount: 3,
      createdAt: String(row.created_at || new Date().toISOString()),
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  }

  async hasAdmin(): Promise<boolean> {
    if (this.supabase) {
      try {
        const { count } = await this.supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'admin');
        return (count ?? 0) > 0;
      } catch {
        return false;
      }
    }
    return this.db.profiles.some((p) => p.role === 'admin');
  }

  private async findProfileById(id: string): Promise<StoredProfile | null> {
    if (this.supabase) {
      const { data } = await this.supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      return data ? this.mapSupabaseProfile(data) : null;
    }
    return this.db.profiles.find((p) => p.id === id) ?? null;
  }

  private async findProfileByEmail(email: string): Promise<StoredProfile | null> {
    const normalized = normalizeEmailInput(email);
    if (this.supabase) {
      const { data } = await this.supabase
        .from('profiles')
        .select('*')
        .eq('email', normalized)
        .maybeSingle();
      return data ? this.mapSupabaseProfile(data) : null;
    }
    return this.db.profiles.find((p) => p.email === normalized) ?? null;
  }

  private async findProfileByAuthId(authId: string): Promise<StoredProfile | null> {
    if (this.supabase) {
      const { data } = await this.supabase
        .from('profiles')
        .select('*')
        .eq('auth_id', authId)
        .maybeSingle();
      return data ? this.mapSupabaseProfile(data) : null;
    }
    return this.db.profiles.find((p) => p.authId === authId) ?? null;
  }

  private async getTakenHandles(): Promise<Set<string>> {
    if (this.supabase) {
      const { data } = await this.supabase.from('profiles').select('handle');
      return new Set((data ?? []).map((r) => String(r.handle)));
    }
    return new Set(this.db.profiles.map((p) => p.handle));
  }

  private async insertProfile(profile: StoredProfile): Promise<StoredProfile> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .insert({
          id: profile.id,
          auth_id: profile.authId,
          name: profile.name,
          handle: profile.handle,
          bio: profile.bio,
          avatar_url: profile.avatarUrl,
          email: profile.email,
          phone: profile.phone,
          role: profile.role,
          password_hash: profile.passwordHash,
          auth_provider: profile.authProvider,
        })
        .select('*')
        .single();
      if (error || !data) {
        throw new AuthStoreError(400, error?.message || 'Unable to create profile in Supabase.');
      }
      await this.supabase.from('user_settings').upsert({
        user_id: String(data.id),
        background_keep_alive: true,
        auto_radio: true,
      });
      return this.mapSupabaseProfile(data);
    }

    this.db.profiles.push(profile);
    this.db.settings.push({
      userId: profile.id,
      backgroundKeepAlive: true,
      autoRadio: true,
    });
    // Connect new local accounts with initial community follow for a ready social graph
    const starftyOfficial = this.db.profiles.find((p) => p.handle === '@starfty_lunar');
    const nadin = this.db.profiles.find((p) => p.handle === '@nadin_lunar');
    if (starftyOfficial && starftyOfficial.id !== profile.id) {
      this.db.follows.push({
        followerId: profile.id,
        followingId: starftyOfficial.id,
        createdAt: new Date().toISOString(),
      });
    }
    if (nadin && nadin.id !== profile.id) {
      this.db.follows.push({
        followerId: nadin.id,
        followingId: profile.id,
        createdAt: new Date().toISOString(),
      });
    }
    this.saveLocalDb();
    return profile;
  }

  private async getUserSettings(userId: string): Promise<AppServiceSettings> {
    if (this.supabase) {
      const { data } = await this.supabase
        .from('user_settings')
        .select('background_keep_alive, auto_radio')
        .eq('user_id', userId)
        .maybeSingle();
      return {
        backgroundKeepAlive: data ? Boolean(data.background_keep_alive) : true,
        autoRadio: data ? Boolean(data.auto_radio) : true,
      };
    }
    const found = this.db.settings.find((s) => s.userId === userId);
    return {
      backgroundKeepAlive: found ? found.backgroundKeepAlive : true,
      autoRadio: found ? found.autoRadio : true,
    };
  }

  private credentialVersion(profile: StoredProfile): string {
    return crypto
      .createHash('sha256')
      .update(`${profile.email ?? ''}|${profile.passwordHash ?? ''}`)
      .digest('hex')
      .slice(0, 16);
  }

  private createSession(profile: StoredProfile): string {
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 14;
    const payload = Buffer.from(
      JSON.stringify({
        uid: profile.id,
        exp: expiresAt,
        ver: this.credentialVersion(profile),
        jti: crypto.randomBytes(8).toString('hex'),
      }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(payload)
      .digest('base64url');
    const token = `${payload}.${sig}`;
    if (!this.supabase) {
      this.db.sessions.push({ token, userId: profile.id, expiresAt });
      this.saveLocalDb();
    }
    return token;
  }

  private verifySignedToken(token: string): { uid: string; exp: number; ver: string } | null {
    if (this.revokedTokens.has(token)) return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const payload = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!payload || !sig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(payload)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        uid?: string;
        exp?: number;
        ver?: string;
      };
      if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp <= Date.now() || !parsed.ver) {
        return null;
      }
      return { uid: parsed.uid, exp: parsed.exp, ver: parsed.ver };
    } catch {
      return null;
    }
  }

  async getSession(token?: string | null): Promise<{
    user: AuthUser | null;
    settings: AppServiceSettings | null;
    supabaseConfigured: boolean;
    storageMode: 'supabase' | 'local-json';
  }> {
    const supabaseConfigured = this.isSupabaseConfigured();
    const storageMode = supabaseConfigured ? 'supabase' : 'local-json';

    if (!token) {
      return { user: null, settings: null, supabaseConfigured, storageMode };
    }

    const parsed = this.verifySignedToken(token);
    if (!parsed) {
      return { user: null, settings: null, supabaseConfigured, storageMode };
    }

    if (!this.supabase) {
      const now = Date.now();
      const exists = this.db.sessions.some((s) => s.token === token && s.expiresAt > now);
      if (!exists) {
        return { user: null, settings: null, supabaseConfigured, storageMode };
      }
    }

    try {
      const profile = await this.findProfileById(parsed.uid);
      if (!profile || this.credentialVersion(profile) !== parsed.ver) {
        return { user: null, settings: null, supabaseConfigured, storageMode };
      }

      const [user, settings] = await Promise.all([
        this.toAuthUser(profile),
        this.getUserSettings(profile.id),
      ]);
      return { user, settings, supabaseConfigured, storageMode };
    } catch {
      return { user: null, settings: null, supabaseConfigured, storageMode };
    }
  }

  async logout(token?: string | null): Promise<void> {
    if (!token) return;
    if (this.revokedTokens.size > 5000) {
      this.revokedTokens.clear();
    }
    this.revokedTokens.add(token);
    this.db.sessions = this.db.sessions.filter((s) => s.token !== token);
    this.saveLocalDb();
  }

  private revokeOtherSessions(userId: string, keepToken?: string | null): void {
    const before = this.db.sessions.length;
    this.db.sessions = this.db.sessions.filter(
      (s) => s.userId !== userId || (keepToken ? s.token === keepToken : false)
    );
    if (this.db.sessions.length !== before) {
      this.saveLocalDb();
    }
  }

  async registerEmail(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ user: AuthUser; settings: AppServiceSettings; token: string }> {
    const name = input.name.trim().slice(0, 40);
    const email = normalizeEmailInput(input.email);
    const password = input.password;

    if (!name || name.length < 2) {
      throw new AuthStoreError(400, 'Nama tampilan minimal 2 karakter.');
    }
    if (!isValidEmailInput(email)) {
      throw new AuthStoreError(400, 'Format email tidak valid.');
    }
    if (!password || password.length < 8 || password.length > 128) {
      throw new AuthStoreError(400, 'Password harus 8 hingga 128 karakter.');
    }
    if (email === this.adminEmailHint) {
      throw new AuthStoreError(409, 'Email ini sudah terdaftar. Silakan masuk.');
    }

    const existing = await this.findProfileByEmail(email);
    if (existing) {
      throw new AuthStoreError(409, 'Email ini sudah terdaftar. Silakan masuk.');
    }

    const taken = await this.getTakenHandles();
    const now = new Date().toISOString();
    // Always enforce standard 'user' role on public registration
    const profile: StoredProfile = {
      id: crypto.randomUUID(),
      authId: null,
      name,
      handle: makeHandle(name, taken),
      bio: 'Listening under a lunar sky on Starfty.',
      avatarUrl: '',
      email,
      phone: null,
      role: 'user',
      passwordHash: hashPassword(password),
      authProvider: 'email',
      publicPlaylistsCount: 1,
      createdAt: now,
      updatedAt: now,
    };

    const created = await this.insertProfile(profile);
    const token = this.createSession(created);
    const [user, settings] = await Promise.all([
      this.toAuthUser(created),
      this.getUserSettings(created.id),
    ]);
    return { user, settings, token };
  }

  async loginEmail(input: {
    email: string;
    password: string;
  }): Promise<{ user: AuthUser; settings: AppServiceSettings; token: string }> {
    const email = normalizeEmailInput(input.email);
    const password = input.password;

    if (!isValidEmailInput(email) || !password || password.length > 128) {
      throw new AuthStoreError(400, 'Masukkan email dan password yang valid.');
    }

    let profile = await this.findProfileByEmail(email);
    const isConfiguredAdminEmail = email === this.adminEmailHint;

    if (!profile) {
      if (isConfiguredAdminEmail && verifyPassword(password, this.adminPasswordHash)) {
        const taken = await this.getTakenHandles();
        const now = new Date().toISOString();
        profile = await this.insertProfile({
          id: crypto.randomUUID(),
          authId: null,
          name: 'Admin Starfty',
          handle: makeHandle('admin_starfty', taken),
          bio: 'Starfty Administrator · Lunar Blue Curator',
          avatarUrl: '',
          email,
          phone: null,
          role: 'admin',
          passwordHash: hashPassword(password),
          authProvider: 'email',
          publicPlaylistsCount: 3,
          createdAt: now,
          updatedAt: now,
        });
      } else {
        throw new AuthStoreError(401, 'Email atau password salah.');
      }
    } else {
      const matchesStored = verifyPassword(password, profile.passwordHash);
      const matchesConfiguredAdmin =
        isConfiguredAdminEmail &&
        !profile.passwordHash &&
        verifyPassword(password, this.adminPasswordHash);

      if (!matchesStored && !matchesConfiguredAdmin) {
        throw new AuthStoreError(401, 'Email atau password salah.');
      }

      if (isConfiguredAdminEmail && (profile.role !== 'admin' || matchesConfiguredAdmin)) {
        const now = new Date().toISOString();
        const nextPasswordHash = matchesConfiguredAdmin
          ? hashPassword(password)
          : profile.passwordHash;
        if (this.supabase) {
          const { data } = await this.supabase
            .from('profiles')
            .update({ role: 'admin', password_hash: nextPasswordHash, updated_at: now })
            .eq('id', profile.id)
            .select('*')
            .maybeSingle();
          if (data) profile = this.mapSupabaseProfile(data);
        } else {
          profile.role = 'admin';
          profile.passwordHash = nextPasswordHash;
          profile.updatedAt = now;
          this.saveLocalDb();
        }
      }
    }

    const token = this.createSession(profile);
    const [user, settings] = await Promise.all([
      this.toAuthUser(profile),
      this.getUserSettings(profile.id),
    ]);
    return { user, settings, token };
  }

  async loginGoogle(input: {
    supabaseAccessToken?: string;
    email?: string;
    name?: string;
    avatarUrl?: string;
  }): Promise<{ user: AuthUser; settings: AppServiceSettings; token: string }> {
    let email = '';
    let name = '';
    let avatarUrl = '';
    let authId: string | null = null;
    let verifiedAdminClaim = false;

    if (input.supabaseAccessToken && this.supabase) {
      const { data, error } = await this.supabase.auth.getUser(input.supabaseAccessToken);
      if (error || !data.user || !data.user.email) {
        throw new AuthStoreError(401, 'Token Google Supabase tidak valid.');
      }
      authId = data.user.id;
      email = normalizeEmailInput(data.user.email);
      const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
      name = String(meta.full_name || meta.name || email.split('@')[0]).slice(0, 40);
      const rawAvatar = String(meta.avatar_url || meta.picture || '');
      avatarUrl = isSafeAvatarUrl(rawAvatar) ? rawAvatar : '';
      if (data.user.email_confirmed_at && email === this.adminEmailHint) {
        verifiedAdminClaim = true;
      }
    } else {
      if (this.supabase || process.env.NODE_ENV === 'production') {
        throw new AuthStoreError(401, 'Autentikasi Google memerlukan token sesi yang valid.');
      }
      // Local dev preview fallback Google sign-in (never allowed for admin or password-protected accounts)
      email = normalizeEmailInput(input.email ?? '');
      if (!isValidEmailInput(email)) {
        throw new AuthStoreError(400, 'Masukkan email akun Google yang valid.');
      }
      if (email === this.adminEmailHint) {
        throw new AuthStoreError(401, 'Akun admin wajib masuk menggunakan Email dan Password.');
      }
      name = (input.name ?? '').trim().slice(0, 40) || email.split('@')[0];
      const rawAvatar = (input.avatarUrl ?? '').trim();
      avatarUrl = rawAvatar && isSafeAvatarUrl(rawAvatar) ? rawAvatar : '';
    }

    let profile = authId ? await this.findProfileByAuthId(authId) : null;
    if (!profile) {
      profile = await this.findProfileByEmail(email);
      if (profile && !authId && (profile.role === 'admin' || profile.passwordHash)) {
        throw new AuthStoreError(401, 'Akun ini dilindungi password. Silakan masuk menggunakan Email dan Password.');
      }
    }

    if (!profile) {
      const taken = await this.getTakenHandles();
      const now = new Date().toISOString();
      profile = await this.insertProfile({
        id: crypto.randomUUID(),
        authId,
        name,
        handle: makeHandle(name, taken),
        bio: 'Signed in with Google on Starfty.',
        avatarUrl,
        email,
        phone: null,
        role: verifiedAdminClaim ? 'admin' : 'user',
        passwordHash: null,
        authProvider: 'google',
        publicPlaylistsCount: 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    const token = this.createSession(profile);
    const [user, settings] = await Promise.all([
      this.toAuthUser(profile),
      this.getUserSettings(profile.id),
    ]);
    return { user, settings, token };
  }

  async updateProfile(
    userId: string,
    input: { name?: string; handle?: string; bio?: string; avatarUrl?: string }
  ): Promise<AuthUser> {
    const profile = await this.findProfileById(userId);
    if (!profile) {
      throw new AuthStoreError(404, 'Akun tidak ditemukan.');
    }

    const nextName =
      input.name !== undefined ? input.name.trim().slice(0, 40) : profile.name;
    if (!nextName) {
      throw new AuthStoreError(400, 'Nama tampilan wajib diisi.');
    }

    let nextHandle = profile.handle;
    if (input.handle !== undefined) {
      const cleaned = input.handle.trim().replace(/\s+/g, '_').slice(0, 32);
      if (!cleaned) {
        throw new AuthStoreError(400, 'Username handle tidak boleh kosong.');
      }
      nextHandle = cleaned.startsWith('@') ? cleaned.toLowerCase() : `@${cleaned.toLowerCase()}`;
      if (nextHandle !== profile.handle) {
        const taken = await this.getTakenHandles();
        if (taken.has(nextHandle)) {
          throw new AuthStoreError(409, 'Handle sudah digunakan akun lain.');
        }
      }
    }

    const nextBio =
      input.bio !== undefined ? input.bio.trim().slice(0, 140) : profile.bio;

    let nextAvatar = profile.avatarUrl;
    if (input.avatarUrl !== undefined) {
      const trimmedAvatar = input.avatarUrl.trim().slice(0, 500);
      if (trimmedAvatar && !isSafeAvatarUrl(trimmedAvatar)) {
        throw new AuthStoreError(400, 'URL foto profil harus menggunakan https:// atau /assets/.');
      }
      nextAvatar = trimmedAvatar;
    }

    const now = new Date().toISOString();
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .update({
          name: nextName,
          handle: nextHandle,
          bio: nextBio,
          avatar_url: nextAvatar,
          updated_at: now,
        })
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !data) {
        throw new AuthStoreError(400, error?.message || 'Gagal memperbarui profil.');
      }
      return this.toAuthUser(this.mapSupabaseProfile(data));
    }

    profile.name = nextName;
    profile.handle = nextHandle;
    profile.bio = nextBio;
    profile.avatarUrl = nextAvatar;
    profile.updatedAt = now;
    this.saveLocalDb();
    return this.toAuthUser(profile);
  }

  async resetPassword(input: {
    userId: string;
    currentPassword?: string;
    newPassword: string;
    currentSessionToken?: string | null;
  }): Promise<{ sessionToken: string }> {
    if (!input.userId) {
      throw new AuthStoreError(401, 'Sesi login aktif diperlukan untuk mengubah password.');
    }
    if (!input.newPassword || input.newPassword.length < 8 || input.newPassword.length > 128) {
      throw new AuthStoreError(400, 'Password baru harus 8 hingga 128 karakter.');
    }

    const profile = await this.findProfileById(input.userId);
    if (!profile) {
      throw new AuthStoreError(404, 'Akun tidak ditemukan.');
    }
    if (profile.passwordHash) {
      if (
        !input.currentPassword ||
        input.currentPassword.length > 128 ||
        !verifyPassword(input.currentPassword, profile.passwordHash)
      ) {
        throw new AuthStoreError(401, 'Password saat ini salah.');
      }
    }

    const nextHash = hashPassword(input.newPassword);
    const now = new Date().toISOString();
    let updatedProfile = profile;
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .update({ password_hash: nextHash, updated_at: now })
        .eq('id', profile.id)
        .select('*')
        .single();
      if (error || !data) throw new AuthStoreError(400, error?.message || 'Gagal memperbarui password.');
      updatedProfile = this.mapSupabaseProfile(data);
    } else {
      profile.passwordHash = nextHash;
      profile.updatedAt = now;
    }

    this.revokeOtherSessions(updatedProfile.id, null);
    const sessionToken = this.createSession(updatedProfile);
    if (!this.supabase) {
      this.saveLocalDb();
    }
    return { sessionToken };
  }

  async changeEmail(
    userId: string,
    input: { newEmail: string; currentPassword?: string; currentSessionToken?: string | null }
  ): Promise<{ user: AuthUser; sessionToken: string }> {
    const profile = await this.findProfileById(userId);
    if (!profile) throw new AuthStoreError(404, 'Akun tidak ditemukan.');

    const nextEmail = normalizeEmailInput(input.newEmail);
    if (!isValidEmailInput(nextEmail)) {
      throw new AuthStoreError(400, 'Format email baru tidak valid.');
    }
    if (nextEmail === this.adminEmailHint && profile.role !== 'admin') {
      throw new AuthStoreError(403, 'Email tersebut tidak tersedia.');
    }
    if (profile.passwordHash) {
      if (
        !input.currentPassword ||
        input.currentPassword.length > 128 ||
        !verifyPassword(input.currentPassword, profile.passwordHash)
      ) {
        throw new AuthStoreError(401, 'Konfirmasi password saat ini salah.');
      }
    }

    const conflict = await this.findProfileByEmail(nextEmail);
    if (conflict && conflict.id !== userId) {
      throw new AuthStoreError(409, 'Email tersebut sudah dipakai oleh akun lain.');
    }

    const now = new Date().toISOString();
    let updatedProfile = profile;
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .update({ email: nextEmail, updated_at: now })
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !data) throw new AuthStoreError(400, error?.message || 'Gagal mengganti email.');
      updatedProfile = this.mapSupabaseProfile(data);
    } else {
      profile.email = nextEmail;
      profile.updatedAt = now;
    }

    this.revokeOtherSessions(updatedProfile.id, null);
    const sessionToken = this.createSession(updatedProfile);
    if (!this.supabase) {
      this.saveLocalDb();
    }
    return { user: await this.toAuthUser(updatedProfile), sessionToken };
  }

  async updateServiceSettings(
    userId: string,
    input: Partial<AppServiceSettings>
  ): Promise<AppServiceSettings> {
    const current = await this.getUserSettings(userId);
    const next: AppServiceSettings = {
      backgroundKeepAlive:
        typeof input.backgroundKeepAlive === 'boolean'
          ? input.backgroundKeepAlive
          : current.backgroundKeepAlive,
      autoRadio:
        typeof input.autoRadio === 'boolean' ? input.autoRadio : current.autoRadio,
    };

    if (this.supabase) {
      await this.supabase.from('user_settings').upsert({
        user_id: userId,
        background_keep_alive: next.backgroundKeepAlive,
        auto_radio: next.autoRadio,
        updated_at: new Date().toISOString(),
      });
      return next;
    }

    const idx = this.db.settings.findIndex((s) => s.userId === userId);
    if (idx >= 0) {
      this.db.settings[idx] = { userId, ...next };
    } else {
      this.db.settings.push({ userId, ...next });
    }
    this.saveLocalDb();
    return next;
  }

  async getFollowNetwork(userId: string): Promise<FollowSummary> {
    let profiles: StoredProfile[] = [];
    let follows: StoredFollow[] = [];

    if (this.supabase) {
      const [{ data: pData }, { data: fData }] = await Promise.all([
        this.supabase.from('profiles').select('*').order('created_at', { ascending: true }),
        this.supabase.from('user_follows').select('*'),
      ]);
      profiles = (pData ?? []).map((r) => this.mapSupabaseProfile(r));
      follows = (fData ?? []).map((f) => ({
        followerId: String(f.follower_id),
        followingId: String(f.following_id),
        createdAt: String(f.created_at),
      }));
    } else {
      profiles = this.db.profiles;
      follows = this.db.follows;
    }

    const followingIds = new Set(
      follows.filter((f) => f.followerId === userId).map((f) => f.followingId)
    );
    const followerIds = new Set(
      follows.filter((f) => f.followingId === userId).map((f) => f.followerId)
    );

    const toFollowProfile = (p: StoredProfile): FollowProfile => ({
      id: p.id,
      name: p.name,
      handle: p.handle,
      bio: p.bio,
      avatarUrl: p.avatarUrl,
      role: p.role,
      isFollowing: followingIds.has(p.id),
      isFollower: followerIds.has(p.id),
    });

    const others = profiles.filter((p) => p.id !== userId).map(toFollowProfile);
    const followers = others.filter((p) => p.isFollower);
    const following = others.filter((p) => p.isFollowing);
    const suggestions = others.filter((p) => !p.isFollowing);

    return {
      followersCount: followers.length,
      followingCount: following.length,
      followers,
      following,
      suggestions,
    };
  }

  async toggleFollow(userId: string, targetId: string): Promise<FollowSummary> {
    if (userId === targetId) {
      throw new AuthStoreError(400, 'Tidak bisa mengikuti akun sendiri.');
    }
    const target = await this.findProfileById(targetId);
    if (!target) {
      throw new AuthStoreError(404, 'Akun tujuan tidak ditemukan.');
    }

    if (this.supabase) {
      const { data: existing } = await this.supabase
        .from('user_follows')
        .select('follower_id')
        .eq('follower_id', userId)
        .eq('following_id', targetId)
        .maybeSingle();

      if (existing) {
        await this.supabase
          .from('user_follows')
          .delete()
          .eq('follower_id', userId)
          .eq('following_id', targetId);
      } else {
        await this.supabase
          .from('user_follows')
          .insert({ follower_id: userId, following_id: targetId });
      }
      return this.getFollowNetwork(userId);
    }

    const idx = this.db.follows.findIndex(
      (f) => f.followerId === userId && f.followingId === targetId
    );
    if (idx >= 0) {
      this.db.follows.splice(idx, 1);
    } else {
      this.db.follows.push({
        followerId: userId,
        followingId: targetId,
        createdAt: new Date().toISOString(),
      });
    }
    this.saveLocalDb();
    return this.getFollowNetwork(userId);
  }
}

export const authStore = new AuthStore();
