import type {
  PlaylistSummary,
  QuickAccessItem,
  RepeatMode,
  Track,
  UserPlaylist,
  UserProfile,
} from '../types/music';

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Raz',
  handle: '@raz_lunar',
  bio: 'Listening under a lunar sky on Starfty.',
};

export function getAccountInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'R';
  return trimmed.charAt(0).toUpperCase();
}

export function isSafeAvatarUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function normalizeEmailInput(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailInput(raw: string): boolean {
  const email = normalizeEmailInput(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function normalizePhoneInput(raw: string): string {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('08')) {
    return `+62${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith('62') && !cleaned.startsWith('+')) {
    return `+${cleaned}`;
  }
  if (!cleaned.startsWith('+')) {
    return `+${cleaned}`;
  }
  return cleaned;
}

export function isValidPhoneInput(raw: string): boolean {
  const normalized = normalizePhoneInput(raw);
  return /^\+[1-9]\d{7,14}$/.test(normalized);
}

export function sanitizeUserProfile(
  input: Partial<UserProfile>,
  fallback: UserProfile = DEFAULT_USER_PROFILE
): UserProfile {
  const name = (input.name ?? '').trim().slice(0, 40) || fallback.name;
  const rawHandle = (input.handle ?? '').trim().replace(/\s+/g, '_').slice(0, 32);
  const handle = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle
      : `@${rawHandle}`
    : fallback.handle;
  const bio = (input.bio ?? '').trim().slice(0, 140);
  const rawAvatar = (input.avatarUrl ?? '').trim().slice(0, 500);
  const avatarUrl = rawAvatar && isSafeAvatarUrl(rawAvatar) ? rawAvatar : fallback.avatarUrl || '';
  return { name, handle, bio, avatarUrl };
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatSecondsToDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getNextTrackIndex(
  queueLength: number,
  currentIndex: number,
  repeat: RepeatMode,
  shuffle: boolean,
  randomFn: () => number = Math.random
): number {
  if (queueLength <= 0) return -1;
  if (repeat === 'one' && currentIndex >= 0 && currentIndex < queueLength) {
    return currentIndex;
  }
  if (shuffle && queueLength > 1) {
    let next = Math.floor(randomFn() * queueLength);
    if (next === currentIndex) {
      next = (currentIndex + 1) % queueLength;
    }
    return next;
  }
  const nextIdx = currentIndex + 1;
  if (nextIdx >= queueLength) {
    return repeat === 'all' ? 0 : -1;
  }
  return nextIdx;
}

export function getPrevTrackIndex(
  queueLength: number,
  currentIndex: number,
  currentTimeSeconds: number,
  repeat: RepeatMode
): number {
  if (queueLength <= 0) return -1;
  if (currentTimeSeconds > 3 && currentIndex >= 0) {
    return currentIndex;
  }
  const prevIdx = currentIndex - 1;
  if (prevIdx < 0) {
    return repeat === 'all' ? queueLength - 1 : 0;
  }
  return prevIdx;
}

export function toggleTrackInList(list: Track[], track: Track): Track[] {
  const exists = list.some((t) => t.videoId === track.videoId);
  if (exists) {
    return list.filter((t) => t.videoId !== track.videoId);
  }
  return [track, ...list];
}

export function addTrackToPlaylist(
  playlists: UserPlaylist[],
  playlistId: string,
  track: Track
): UserPlaylist[] {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    if (pl.tracks.some((t) => t.videoId === track.videoId)) return pl;
    return {
      ...pl,
      thumbnail: pl.thumbnail || track.thumbnail,
      tracks: [...pl.tracks, track],
    };
  });
}

export function removeTrackFromPlaylist(
  playlists: UserPlaylist[],
  playlistId: string,
  videoId: string
): UserPlaylist[] {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    return {
      ...pl,
      tracks: pl.tracks.filter((t) => t.videoId !== videoId),
    };
  });
}

export function mergeQueueWithRadio(existingQueue: Track[], radioTracks: Track[]): Track[] {
  const seen = new Set(existingQueue.map((t) => t.videoId));
  const additions = radioTracks.filter((t) => !seen.has(t.videoId));
  return [...existingQueue, ...additions];
}

export function upsertRecentItem(
  existing: QuickAccessItem[],
  item: QuickAccessItem,
  limit = 6
): QuickAccessItem[] {
  if (item.kind === 'liked') return existing.slice(0, limit);
  const filtered = existing.filter((x) => x.id !== item.id && x.kind !== 'liked');
  return [item, ...filtered].slice(0, limit);
}

export function buildQuickAccessItems(params: {
  recentItems: QuickAccessItem[];
  userPlaylists: UserPlaylist[];
  savedPlaylists: PlaylistSummary[];
  maxItems?: number;
}): QuickAccessItem[] {
  const { recentItems, userPlaylists, savedPlaylists, maxItems = 6 } = params;
  const result: QuickAccessItem[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: QuickAccessItem) => {
    if (result.length >= maxItems) return;
    if (item.kind === 'liked') return;
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    result.push(item);
  };

  // 1. Most recently played tracks/albums/playlists (oldest beyond limit already evicted)
  for (const item of recentItems) {
    pushUnique(item);
  }

  // 2. Added user playlists (only those containing tracks)
  for (const pl of userPlaylists) {
    if (pl.tracks.length === 0) continue;
    pushUnique({
      id: `user:${pl.id}`,
      title: pl.name,
      subtitle: `Playlist · ${pl.tracks.length} ${pl.tracks.length === 1 ? 'song' : 'songs'}`,
      thumbnail: pl.thumbnail || pl.tracks[0]?.thumbnail || '',
      kind: 'user-playlist',
      userPlaylistId: pl.id,
    });
  }

  // 3. Saved playlists/albums added by user
  for (const sp of savedPlaylists) {
    pushUnique({
      id: `ytm:${sp.browseId}`,
      title: sp.title,
      subtitle: sp.subtitle,
      thumbnail: sp.thumbnail,
      kind: 'ytm-playlist',
      browseId: sp.browseId,
    });
  }

  return result;
}

export function buildTrendingBannerTracks(tracks: Track[], limit = 10): Track[] {
  const result: Track[] = [];
  const seen = new Set<string>();
  for (const track of tracks) {
    if (!track?.videoId || seen.has(track.videoId)) continue;
    seen.add(track.videoId);
    result.push(track);
    if (result.length >= limit) break;
  }
  return result;
}

const YT_IMAGE_HOSTS = new Set([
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

export function normalizeExternalImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/img') || trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      YT_IMAGE_HOSTS.has(parsed.hostname)
    ) {
      parsed.protocol = 'https:';
      return parsed.toString();
    }
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function getYtFallbackThumbUrl(videoId?: string): string {
  if (!videoId || !/^[A-Za-z0-9_-]{3,80}$/.test(videoId)) return '';
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function getImageSrc(url?: string): string {
  const normalized = normalizeExternalImageUrl(url);
  if (!normalized) return '';
  if (normalized.startsWith('/api/img') || normalized.startsWith('/assets/')) return normalized;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' && YT_IMAGE_HOSTS.has(parsed.hostname)) {
      return `/api/img?url=${encodeURIComponent(normalized)}`;
    }
    return normalized;
  } catch {
    return '';
  }
}
