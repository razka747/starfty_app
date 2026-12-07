export type RepeatMode = 'off' | 'all' | 'one';

export interface Track {
  videoId: string;
  title: string;
  artist: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  duration: string;
  durationSeconds: number;
  thumbnail: string;
  plays?: string;
  isExplicit?: boolean;
}

export interface AlbumSummary {
  browseId: string;
  title: string;
  artist: string;
  year?: string;
  thumbnail: string;
  type?: 'Album' | 'EP' | 'Single';
}

export interface ArtistSummary {
  browseId: string;
  name: string;
  subscribers?: string;
  thumbnail: string;
}

export interface PlaylistSummary {
  browseId: string;
  playlistId?: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  type: 'Playlist' | 'Radio' | 'Mix';
}

export interface HomeSection {
  id: string;
  title: string;
  items: Array<
    | { kind: 'track'; data: Track }
    | { kind: 'playlist'; data: PlaylistSummary }
    | { kind: 'album'; data: AlbumSummary }
    | { kind: 'artist'; data: ArtistSummary }
  >;
}

export interface HomeFeed {
  quickPicks: PlaylistSummary[];
  featuredTracks: Track[];
  trendingBannerTracks: Track[];
  sections: HomeSection[];
  source: 'ytmusic-innertube' | 'cache';
}

export interface SearchResults {
  query: string;
  songs: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
  cached: boolean;
}

export interface PlaylistDetail {
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  thumbnail: string;
  creator: string;
  trackCount: number;
  totalDuration: string;
  tracks: Track[];
}

export interface ArtistDetail {
  browseId: string;
  name: string;
  description?: string;
  subscribers?: string;
  thumbnail: string;
  topSongs: Track[];
  albums: AlbumSummary[];
  singles: AlbumSummary[];
  relatedArtists: ArtistSummary[];
}

export interface SyncedLyricLine {
  timeSeconds: number;
  text: string;
}

export interface LyricsResult {
  videoId: string;
  lyrics: string;
  syncedLines: SyncedLyricLine[];
  isTimed: boolean;
  source: string;
  hasLyrics: boolean;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  creator: string;
  thumbnail?: string;
  tracks: Track[];
  createdAt: number;
  pinned?: boolean;
}

export interface TokenStats {
  dataApiTokensUsed: number;
  innertubeRequests: number;
  cacheHits: number;
  cacheMisses: number;
  dedupedRequests: number;
  cacheEntries: number;
  hitRatePercent: number;
}

export interface QuickAccessItem {
  id: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  kind: 'ytm-playlist' | 'user-playlist' | 'liked' | 'track';
  browseId?: string;
  userPlaylistId?: string;
  track?: Track;
}

export type UserRole = 'user' | 'admin';

export type AuthProvider = 'google' | 'email' | 'phone';

export interface UserProfile {
  name: string;
  handle: string;
  bio: string;
  avatarUrl?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  authProvider: AuthProvider;
  followersCount: number;
  followingCount: number;
  publicPlaylistsCount: number;
  createdAt: string;
}

export interface FollowProfile {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  role: UserRole;
  isFollowing: boolean;
  isFollower: boolean;
}

export interface FollowSummary {
  followersCount: number;
  followingCount: number;
  followers: FollowProfile[];
  following: FollowProfile[];
  suggestions: FollowProfile[];
}

export interface AppServiceSettings {
  backgroundKeepAlive: boolean;
  autoRadio: boolean;
}

export interface AuthSessionResponse {
  user: AuthUser | null;
  settings: AppServiceSettings | null;
  hasAdmin: boolean;
  supabaseConfigured: boolean;
  storageMode: 'supabase' | 'local-json';
}

