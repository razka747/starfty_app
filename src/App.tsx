import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AccountView } from './components/AccountView';
import { ArtistView } from './components/ArtistView';
import { AuthView } from './components/AuthView';
import { DetailView } from './components/DetailView';
import { HomeView } from './components/HomeView';
import { IntroSplash } from './components/IntroSplash';
import { LyricsView } from './components/LyricsView';
import { MobileNav } from './components/MobileNav';
import { MobilePlayerSheet } from './components/MobilePlayerSheet';
import { NowPlayingPanel } from './components/NowPlayingPanel';
import { PlayerBar } from './components/PlayerBar';
import { AddToPlaylistModal, CreatePlaylistModal } from './components/PlaylistModal';
import { QueuePanel } from './components/QueuePanel';
import { SearchView } from './components/SearchView';
import { SidebarLibrary } from './components/SidebarLibrary';
import { TokenStatsModal } from './components/TokenStatsModal';
import { TopBar } from './components/TopBar';
import { useAppInstall } from './hooks/useAppInstall';
import { useBackgroundAudio } from './hooks/useBackgroundAudio';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import { apiFetch, fetchWithTimeout, setInMemorySessionToken, supabaseClient } from './lib/supabase';
import type {
  AppServiceSettings,
  ArtistDetail,
  ArtistSummary,
  AuthSessionResponse,
  AuthUser,
  HomeFeed,
  LyricsResult,
  PlaylistDetail,
  PlaylistSummary,
  QuickAccessItem,
  RepeatMode,
  SearchResults,
  TokenStats,
  Track,
  UserPlaylist,
  UserProfile,
} from './types/music';
import {
  addTrackToPlaylist,
  buildQuickAccessItems,
  DEFAULT_USER_PROFILE,
  formatSecondsToDuration,
  getNextTrackIndex,
  getPrevTrackIndex,
  mergeQueueWithRadio,
  removeTrackFromPlaylist,
  toggleTrackInList,
  upsertRecentItem,
} from './utils/playerState';

type Route =
  | { view: 'home' }
  | { view: 'search'; query: string }
  | { view: 'account' }
  | { view: 'login' }
  | { view: 'register' }
  | { view: 'liked' }
  | { view: 'user-playlist'; id: string }
  | { view: 'ytm-playlist'; browseId: string }
  | { view: 'artist'; browseId: string }
  | { view: 'lyrics' }
  | { view: 'mobile-library' };

const STORAGE_KEYS = {
  LIKED: 'lunaris_liked_v1',
  PLAYLISTS: 'lunaris_playlists_v1',
  SAVED: 'lunaris_saved_playlists_v1',
  ARTISTS: 'lunaris_followed_artists_v1',
  RECENT: 'starfty_recent_v1',
  BACKGROUND_KEEPALIVE: 'starfty_bg_audio_v1',
  PROFILE: 'starfty_profile_v1',
  AUTO_RADIO: 'starfty_auto_radio_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const DEFAULT_PLAYLISTS: UserPlaylist[] = [
  {
    id: 'lunar-night-drive',
    name: 'Lunar Night Drive',
    description: 'Late night Starfty favorites under a crescent sky.',
    creator: 'Raz',
    tracks: [],
    createdAt: 1700000000000,
  },
];

const INITIAL_TRACK: Track = {
  videoId: 'n2KBmgnXS_M',
  title: 'Nina',
  artist: '.Feast',
  artistId: 'UCOaaWFF_QZrzbh-IO85UzNA',
  album: 'Membangun & Menghancurkan',
  albumId: 'MPREb_aojzoOKhaFJ',
  duration: '4:38',
  durationSeconds: 278,
  thumbnail:
    'https://yt3.googleusercontent.com/EVhlZ1_QvtFXZeDM5o8oaHak_yJn-qVB7aEK1AkmOQED-Eyq7QFaUokrjIV_7o7R8ypomDt5c5YsH6db=w544-h544-l90-rj',
};

const LAST_ROUTE_SESSION_KEY = 'starfty_last_route_v1';

function readLastNonAuthRoute(): Route {
  if (typeof window === 'undefined') return { view: 'home' };
  try {
    const raw = window.sessionStorage.getItem(LAST_ROUTE_SESSION_KEY);
    if (!raw) return { view: 'home' };
    const parsed = JSON.parse(raw) as Route;
    if (parsed && parsed.view && parsed.view !== 'login' && parsed.view !== 'register') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return { view: 'home' };
}

export default function App() {
  // Atomic navigation history
  const [navState, setNavState] = useState<{ history: Route[]; index: number }>({
    history: [{ view: 'home' }],
    index: 0,
  });
  const currentRoute = navState.history[navState.index] ?? { view: 'home' };

  useEffect(() => {
    if (currentRoute.view === 'login' || currentRoute.view === 'register') return;
    try {
      window.sessionStorage.setItem(LAST_ROUTE_SESSION_KEY, JSON.stringify(currentRoute));
    } catch {
      // ignore storage errors
    }
  }, [currentRoute]);

  // Library state (persisted)
  const [likedTracks, setLikedTracks] = useState<Track[]>(() =>
    readStorage<Track[]>(STORAGE_KEYS.LIKED, [INITIAL_TRACK])
  );
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>(() =>
    readStorage<UserPlaylist[]>(STORAGE_KEYS.PLAYLISTS, DEFAULT_PLAYLISTS)
  );
  const [savedPlaylists, setSavedPlaylists] = useState<PlaylistSummary[]>(() =>
    readStorage<PlaylistSummary[]>(STORAGE_KEYS.SAVED, [])
  );
  const [followedArtists, setFollowedArtists] = useState<ArtistSummary[]>(() =>
    readStorage<ArtistSummary[]>(STORAGE_KEYS.ARTISTS, [])
  );
  const [recentItems, setRecentItems] = useState<QuickAccessItem[]>(() =>
    readStorage<QuickAccessItem[]>(STORAGE_KEYS.RECENT, [])
      .filter((x) => x.kind !== 'liked')
      .slice(0, 6)
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LIKED, JSON.stringify(likedTracks));
    } catch {
      // ignore quota errors
    }
  }, [likedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(userPlaylists));
    } catch {
      // ignore
    }
  }, [userPlaylists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedPlaylists));
    } catch {
      // ignore
    }
  }, [savedPlaylists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ARTISTS, JSON.stringify(followedArtists));
    } catch {
      // ignore
    }
  }, [followedArtists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(recentItems));
    } catch {
      // ignore
    }
  }, [recentItems]);

  // Playback state
  const [queue, setQueue] = useState<Track[]>([INITIAL_TRACK]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [replayToken, setReplayToken] = useState(0);

  const currentTrack = queue[currentIndex] ?? null;
  const nextTrack = useMemo(() => {
    if (queue.length === 0) return null;
    const idx = getNextTrackIndex(queue.length, currentIndex, repeat === 'one' ? 'all' : repeat, shuffle);
    return idx >= 0 ? queue[idx] : null;
  }, [queue, currentIndex, repeat, shuffle]);

  // Panels & Modals
  const [isLibraryExpanded, setIsLibraryExpanded] = useState(false);
  const [rightPanel, setRightPanel] = useState<'now-playing' | 'queue' | null>('now-playing');
  const [isVideoTheater, setIsVideoTheater] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [backgroundKeepAlive, setBackgroundKeepAlive] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.BACKGROUND_KEEPALIVE, true)
  );
  const [autoRadio, setAutoRadio] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.AUTO_RADIO, true)
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    readStorage<UserProfile>(STORAGE_KEYS.PROFILE, DEFAULT_USER_PROFILE)
  );
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null);
  const [tokenStatsOpen, setTokenStatsOpen] = useState(false);
  const [tokenStats, setTokenStats] = useState<TokenStats | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Authenticated user state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const {
    canInstall: canInstallApp,
    isInstalled: isAppInstalled,
    isIos: isIosDevice,
    isInIframe,
    promptInstall,
  } = useAppInstall();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BACKGROUND_KEEPALIVE, JSON.stringify(backgroundKeepAlive));
    } catch {
      // ignore
    }
  }, [backgroundKeepAlive]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.AUTO_RADIO, JSON.stringify(autoRadio));
    } catch {
      // ignore
    }
  }, [autoRadio]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(userProfile));
    } catch {
      // ignore
    }
  }, [userProfile]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2500);
  }, []);

  // Hydrate server auth session & optional Supabase OAuth callback
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        // Complete popup OAuth handoff and close popup cleanly without navigating main window first
        const isOAuthPopup =
          typeof window !== 'undefined' &&
          (window.name === 'starfty-google-oauth' ||
            (Boolean(window.opener) && window.location.search.includes('oauth_popup=1')));

        if (supabaseClient && isOAuthPopup) {
          const urlParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const oauthErr =
            urlParams.get('error_description') ||
            urlParams.get('error') ||
            hashParams.get('error_description') ||
            hashParams.get('error');

          if (oauthErr) {
            window.opener?.postMessage(
              { type: 'starfty-google-oauth', error: oauthErr },
              window.location.origin
            );
            window.close();
            return;
          }

          let sbToken: string | undefined = hashParams.get('access_token') || undefined;

          if (!sbToken) {
            const initial = await supabaseClient.auth.getSession().catch(() => null);
            sbToken = initial?.data?.session?.access_token;
          }

          const authCode = urlParams.get('code');
          if (!sbToken && authCode) {
            const exchanged = await supabaseClient.auth
              .exchangeCodeForSession(authCode)
              .catch(() => null);
            sbToken = exchanged?.data?.session?.access_token;
          }

          if (!sbToken) {
            sbToken = await new Promise<string | undefined>((resolve) => {
              const timeout = window.setTimeout(async () => {
                sub.data.subscription.unsubscribe();
                const finalCheck = await supabaseClient!.auth.getSession().catch(() => null);
                resolve(finalCheck?.data?.session?.access_token);
              }, 8000);
              const sub = supabaseClient!.auth.onAuthStateChange((_evt, sess) => {
                if (sess?.access_token) {
                  window.clearTimeout(timeout);
                  sub.data.subscription.unsubscribe();
                  resolve(sess.access_token);
                }
              });
            });
          }

          if (window.opener) {
            window.opener.postMessage(
              {
                type: 'starfty-google-oauth',
                accessToken: sbToken,
                error: sbToken ? undefined : 'Sesi Google tidak ditemukan. Coba izinkan cookie pihak ketiga atau login ulang.',
              },
              window.location.origin
            );
          }
          window.close();
          return;
        }

        if (supabaseClient) {
          const isOAuthCallback =
            window.location.hash.includes('access_token=') ||
            window.location.search.includes('code=');
          const sbSessionPromise = supabaseClient.auth.getSession().catch(() => null);
          const sbTimeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
          const sbResult = await Promise.race([sbSessionPromise, sbTimeout]);
          const sbToken = sbResult?.data?.session?.access_token;
          if (sbToken && active) {
            const googleRes = await apiFetch('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ supabaseAccessToken: sbToken }),
            });
            if (googleRes.ok && active) {
              const payload = await googleRes.json();
              if (payload.sessionToken) setInMemorySessionToken(payload.sessionToken);
              setCurrentUser(payload.user);
              if (payload.user) {
                setUserProfile({
                  name: payload.user.name,
                  handle: payload.user.handle,
                  bio: payload.user.bio,
                  avatarUrl: payload.user.avatarUrl,
                });
              }
              if (payload.settings) {
                setBackgroundKeepAlive(payload.settings.backgroundKeepAlive);
                setAutoRadio(payload.settings.autoRadio);
              }
              if (isOAuthCallback) {
                const previousRoute = readLastNonAuthRoute();
                window.history.replaceState(null, '', window.location.pathname || '/');
                setNavState({ history: [previousRoute], index: 0 });
                showToast(`Masuk dengan Google (${payload.user.email})`);
              }
            }
          }
        }

        const res = await apiFetch('/api/auth/session');
        if (!res.ok || !active) return;
        const data = (await res.json()) as AuthSessionResponse;
        setSupabaseConfigured(data.supabaseConfigured);
        if (data.user) {
          setCurrentUser(data.user);
          setUserProfile({
            name: data.user.name,
            handle: data.user.handle,
            bio: data.user.bio,
            avatarUrl: data.user.avatarUrl,
          });
          if (data.settings) {
            setBackgroundKeepAlive(data.settings.backgroundKeepAlive);
            setAutoRadio(data.settings.autoRadio);
          }
        }
      } catch {
        // stay logged out if unreachable
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Data fetching states + client-side memory cache
  const [homeFeed, setHomeFeed] = useState<HomeFeed | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [playlistDetail, setPlaylistDetail] = useState<PlaylistDetail | null>(null);
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const [playlistError, setPlaylistError] = useState<string | null>(null);

  const [artistDetail, setArtistDetail] = useState<ArtistDetail | null>(null);
  const [artistLoading, setArtistLoading] = useState(false);
  const [artistError, setArtistError] = useState<string | null>(null);

  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const clientCacheRef = useRef(new Map<string, unknown>());
  const mainViewportRef = useRef<HTMLElement>(null);

  const navigate = useCallback((route: Route) => {
    setNavState((prev) => {
      const sliced = prev.history.slice(0, prev.index + 1);
      const last = sliced[sliced.length - 1];
      if (JSON.stringify(last) === JSON.stringify(route)) {
        return prev;
      }
      const nextHistory = [...sliced, route];
      return {
        history: nextHistory,
        index: nextHistory.length - 1,
      };
    });
    mainViewportRef.current?.scrollTo({ top: 0 });
  }, []);

  const canGoBack = navState.index > 0;
  const canGoForward = navState.index < navState.history.length - 1;

  const goBack = () => {
    setNavState((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev));
  };
  const goForward = () => {
    setNavState((prev) =>
      prev.index < prev.history.length - 1 ? { ...prev, index: prev.index + 1 } : prev
    );
  };

  // Load Home Feed once
  const loadHome = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const res = await fetchWithTimeout('/api/ytm/home', {}, 10000);
      if (!res.ok) throw new Error('Failed to load Starfty home');
      const data = (await res.json()) as HomeFeed;
      setHomeFeed(data);
    } catch {
      setHomeError('Could not load Starfty feed. Please try again.');
    } finally {
      setHomeLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  // Execute Search (cached on client & server)
  const searchAbortRef = useRef<AbortController | null>(null);
  const executeSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    const cacheKey = `search:${trimmed.toLowerCase()}`;
    const hit = clientCacheRef.current.get(cacheKey) as SearchResults | undefined;
    if (hit) {
      setSearchResults({ ...hit, cached: true });
      setSearchError(null);
      setSearchLoading(false);
      return;
    }
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/ytm/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Search failed');
      const data = (await res.json()) as SearchResults;
      if (data.songs.length || data.albums.length || data.artists.length || data.playlists.length) {
        clientCacheRef.current.set(cacheKey, data);
      }
      setSearchResults(data);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' && searchAbortRef.current !== controller) {
        return;
      }
      setSearchError('Starfty search failed. Please try again.');
    } finally {
      clearTimeout(timeoutId);
      if (searchAbortRef.current === controller) {
        setSearchLoading(false);
      }
    }
  }, []);

  // Debounced search typing (400ms to save tokens & requests)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    const timer = setTimeout(() => {
      navigate({ view: 'search', query: trimmed });
      executeSearch(trimmed);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, navigate, executeSearch]);

  // Load Playlist / Album / Artist when route changes
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    if (currentRoute.view === 'ytm-playlist') {
      const id = currentRoute.browseId;
      const hit = clientCacheRef.current.get(`pl:${id}`) as PlaylistDetail | undefined;
      if (hit) {
        setPlaylistDetail(hit);
        setPlaylistLoading(false);
        setPlaylistError(null);
        clearTimeout(timer);
        return;
      }
      setPlaylistLoading(true);
      setPlaylistError(null);
      fetch(`/api/ytm/playlist/${encodeURIComponent(id)}`, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw new Error('Failed');
          return r.json();
        })
        .then((data: PlaylistDetail) => {
          if (!active) return;
          if (data.tracks.length > 0) {
            clientCacheRef.current.set(`pl:${id}`, data);
          }
          setPlaylistDetail(data);
        })
        .catch(() => {
          if (active) setPlaylistError('Unable to load playlist on Starfty.');
        })
        .finally(() => {
          if (active) setPlaylistLoading(false);
        });
    } else if (currentRoute.view === 'artist') {
      const id = currentRoute.browseId;
      const hit = clientCacheRef.current.get(`artist:${id}`) as ArtistDetail | undefined;
      if (hit) {
        setArtistDetail(hit);
        setArtistLoading(false);
        setArtistError(null);
        clearTimeout(timer);
        return;
      }
      setArtistLoading(true);
      setArtistError(null);
      fetch(`/api/ytm/artist/${encodeURIComponent(id)}`, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw new Error('Failed');
          return r.json();
        })
        .then((data: ArtistDetail) => {
          if (!active) return;
          clientCacheRef.current.set(`artist:${id}`, data);
          setArtistDetail(data);
        })
        .catch(() => {
          if (active) setArtistError('Unable to load artist on Starfty.');
        })
        .finally(() => {
          if (active) setArtistLoading(false);
        });
    } else if (currentRoute.view === 'search' && currentRoute.query) {
      executeSearch(currentRoute.query);
    } else if (currentRoute.view === 'account' && currentUser?.role === 'admin') {
      apiFetch('/api/ytm/stats')
        .then((r) => (r.ok ? r.json() : null))
        .then((data: TokenStats | null) => {
          if (active && data) setTokenStats(data);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [currentRoute, executeSearch, currentUser?.role]);

  // Fetch Lyrics + Auto-Radio whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack) return;
    const vid = currentTrack.videoId;

    const cachedLyrics = clientCacheRef.current.get(`lyrics:${vid}`) as LyricsResult | undefined;
    if (cachedLyrics) {
      setLyrics(cachedLyrics);
      setLyricsLoading(false);
    } else {
      setLyricsLoading(true);
      const params = new URLSearchParams({
        title: currentTrack.title,
        artist: currentTrack.artist,
        duration: String(currentTrack.durationSeconds || 210),
      });
      fetchWithTimeout(`/api/ytm/lyrics/${encodeURIComponent(vid)}?${params.toString()}`, {}, 9000)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: LyricsResult | null) => {
          if (data) {
            clientCacheRef.current.set(`lyrics:${vid}`, data);
            setLyrics(data);
          } else {
            setLyrics({
              videoId: vid,
              lyrics: '',
              syncedLines: [],
              isTimed: false,
              source: 'Starfty',
              hasLyrics: false,
            });
          }
        })
        .catch(() =>
          setLyrics({
            videoId: vid,
            lyrics: '',
            syncedLines: [],
            isTimed: false,
            source: 'Starfty',
            hasLyrics: false,
          })
        )
        .finally(() => setLyricsLoading(false));
    }

    // Populate upcoming YouTube Music Radio if queue is short and Auto-Radio is active
    if (autoRadio && queue.length - currentIndex <= 2) {
      fetchWithTimeout(`/api/ytm/radio/${encodeURIComponent(vid)}`, {}, 9000)
        .then((r) => (r.ok ? r.json() : null))
        .then((res: { tracks: Track[] } | null) => {
          if (res?.tracks?.length) {
            setQueue((prev) => mergeQueueWithRadio(prev, res.tracks));
          }
        })
        .catch(() => {});
    }
  }, [currentTrack?.videoId, autoRadio]);

  const failedFallbackRef = useRef(new Map<string, Set<string>>());
  const consecutiveErrorsRef = useRef(0);

  const handleNext = useCallback(() => {
    const nextIdx = getNextTrackIndex(queue.length, currentIndex, repeat, shuffle);
    if (nextIdx >= 0) {
      if (nextIdx === currentIndex) {
        setReplayToken((t) => t + 1);
      } else {
        setCurrentIndex(nextIdx);
      }
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [queue.length, currentIndex, repeat, shuffle]);

  const handlePlaybackStarted = useCallback(() => {
    consecutiveErrorsRef.current = 0;
  }, []);

  const handlePlaybackError = useCallback(
    async (failedVideoId: string) => {
      const track = currentTrack?.videoId === failedVideoId ? currentTrack : queue[currentIndex];
      if (!track) return;
      const trackKey = `${track.title}::${track.artist}`;
      const tried = failedFallbackRef.current.get(trackKey) ?? new Set<string>();
      tried.add(failedVideoId);
      failedFallbackRef.current.set(trackKey, tried);

      if (tried.size <= 2) {
        try {
          const params = new URLSearchParams({
            title: track.title,
            artist: track.artist,
            exclude: Array.from(tried).join(','),
          });
          const res = await fetch(`/api/ytm/playable-video?${params.toString()}`);
          if (res.ok) {
            const data = (await res.json()) as { videoId: string | null };
            if (data.videoId && !tried.has(data.videoId)) {
              tried.add(data.videoId);
              setQueue((prev) =>
                prev.map((t, idx) =>
                  idx === currentIndex || t.videoId === failedVideoId
                    ? { ...t, videoId: data.videoId! }
                    : t
                )
              );
              setIsPlaying(true);
              return;
            }
          }
        } catch {
          // fall through to skip if needed
        }
      }

      consecutiveErrorsRef.current += 1;
      if (consecutiveErrorsRef.current < 3 && queue.length > 1) {
        handleNext();
      } else {
        consecutiveErrorsRef.current = 0;
        setIsPlaying(false);
        showToast('Unable to stream this track right now. Try another song.');
      }
    },
    [currentTrack, queue, currentIndex, handleNext, showToast]
  );

  const { currentTime, duration, seekTo, kickPlayback } = useYouTubePlayer({
    containerId: 'lunaris-yt-player',
    videoId: currentTrack?.videoId ?? null,
    fallbackDuration: currentTrack?.durationSeconds || 210,
    isPlaying,
    volume,
    isMuted,
    replayToken,
    backgroundKeepAlive,
    onEnded: handleNext,
    onStateSync: setIsPlaying,
    onPlaybackStarted: handlePlaybackStarted,
    onPlaybackError: handlePlaybackError,
  });

  const handlePrevRef = useRef<() => void>(() => {});

  const { unlockKeepAlive } = useBackgroundAudio({
    track: currentTrack,
    isPlaying,
    currentTime,
    duration,
    enabled: backgroundKeepAlive,
    onPlay: () => {
      kickPlayback(currentTrack?.videoId);
      setIsPlaying(true);
    },
    onPause: () => setIsPlaying(false),
    onPrev: () => handlePrevRef.current(),
    onNext: handleNext,
    onSeek: seekTo,
  });

  const handlePrev = useCallback(() => {
    unlockKeepAlive();
    kickPlayback();
    const prevIdx = getPrevTrackIndex(queue.length, currentIndex, currentTime, repeat);
    if (prevIdx === currentIndex) {
      setReplayToken((t) => t + 1);
      setIsPlaying(true);
    } else if (prevIdx >= 0) {
      setCurrentIndex(prevIdx);
      setIsPlaying(true);
    }
  }, [queue.length, currentIndex, currentTime, repeat, kickPlayback, unlockKeepAlive]);

  handlePrevRef.current = handlePrev;

  const recordRecentFromTrack = useCallback((track: Track) => {
    const item: QuickAccessItem = track.albumId
      ? {
          id: `ytm:${track.albumId}`,
          title: track.album || track.title,
          subtitle: track.artist,
          thumbnail: track.thumbnail,
          kind: 'ytm-playlist',
          browseId: track.albumId,
        }
      : {
          id: `track:${track.videoId}`,
          title: track.album && track.album !== 'Starfty' ? track.album : track.title,
          subtitle: track.artist,
          thumbnail: track.thumbnail,
          kind: 'track',
          track,
        };
    setRecentItems((prev) => upsertRecentItem(prev, item));
  }, []);

  const playTrack = useCallback(
    (track: Track, list?: Track[], sourceItem?: QuickAccessItem) => {
      consecutiveErrorsRef.current = 0;
      unlockKeepAlive();
      kickPlayback(track.videoId);
      if (sourceItem) {
        setRecentItems((prev) => upsertRecentItem(prev, sourceItem));
      } else {
        recordRecentFromTrack(track);
      }
      if (currentTrack?.videoId === track.videoId && !list) {
        setIsPlaying((p) => !p);
        return;
      }
      if (list && list.length > 0) {
        const idx = list.findIndex((t) => t.videoId === track.videoId);
        setQueue(list);
        setCurrentIndex(idx >= 0 ? idx : 0);
      } else {
        setQueue([track]);
        setCurrentIndex(0);
      }
      setIsPlaying(true);
    },
    [currentTrack?.videoId, recordRecentFromTrack, kickPlayback, unlockKeepAlive]
  );

  const playAll = useCallback(
    (tracks: Track[], withShuffle = false, sourceItem?: QuickAccessItem) => {
      if (tracks.length === 0) return;
      consecutiveErrorsRef.current = 0;
      setShuffle(withShuffle);
      const startIdx = withShuffle ? Math.floor(Math.random() * tracks.length) : 0;
      unlockKeepAlive();
      kickPlayback(tracks[startIdx]?.videoId);
      if (sourceItem) {
        setRecentItems((prev) => upsertRecentItem(prev, sourceItem));
      } else if (tracks[startIdx]) {
        recordRecentFromTrack(tracks[startIdx]);
      }
      setQueue(tracks);
      setCurrentIndex(startIdx);
      setIsPlaying(true);
    },
    [recordRecentFromTrack, kickPlayback, unlockKeepAlive]
  );

  const playQuickItem = useCallback(
    async (item: QuickAccessItem) => {
      unlockKeepAlive();
      kickPlayback(item.kind === 'track' ? item.track?.videoId : undefined);
      setRecentItems((prev) => upsertRecentItem(prev, item));
      if (item.kind === 'liked') {
        if (likedTracks.length > 0) {
          playAll(likedTracks, false, item);
        } else {
          navigate({ view: 'liked' });
        }
        return;
      }
      if (item.kind === 'user-playlist' && item.userPlaylistId) {
        const pl = userPlaylists.find((p) => p.id === item.userPlaylistId);
        if (pl && pl.tracks.length > 0) {
          playAll(pl.tracks, false, item);
        } else {
          navigate({ view: 'user-playlist', id: item.userPlaylistId });
        }
        return;
      }
      if (item.kind === 'track' && item.track) {
        playTrack(item.track);
        return;
      }
      if (item.kind === 'ytm-playlist' && item.browseId) {
        const hit = clientCacheRef.current.get(`pl:${item.browseId}`) as PlaylistDetail | undefined;
        if (hit?.tracks?.length) {
          playAll(hit.tracks, false, item);
          return;
        }
        try {
          const res = await fetchWithTimeout(`/api/ytm/playlist/${encodeURIComponent(item.browseId)}`, {}, 9000);
          if (res.ok) {
            const data = (await res.json()) as PlaylistDetail;
            if (data.tracks.length > 0) {
              clientCacheRef.current.set(`pl:${item.browseId}`, data);
              playAll(data.tracks, false, item);
              return;
            }
          }
        } catch {
          // fallback to opening playlist view
        }
        navigate({ view: 'ytm-playlist', browseId: item.browseId });
      }
    },
    [likedTracks, userPlaylists, playAll, playTrack, navigate, kickPlayback, unlockKeepAlive]
  );

  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.videoId)), [likedTracks]);

  const toggleLike = useCallback(
    (track: Track) => {
      const wasLiked = likedTracks.some((t) => t.videoId === track.videoId);
      setLikedTracks((prev) => toggleTrackInList(prev, track));
      showToast(wasLiked ? `Removed "${track.title}" from Liked Songs` : `Saved "${track.title}" to Liked Songs`);
    },
    [likedTracks, showToast]
  );

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.title}" to queue`);
    },
    [showToast]
  );

  const openArtistByIdOrName = useCallback(
    (artistId?: string, artistName?: string) => {
      if (artistId) {
        navigate({ view: 'artist', browseId: artistId });
      } else if (artistName) {
        setSearchInput(artistName);
        navigate({ view: 'search', query: artistName });
        executeSearch(artistName);
      }
    },
    [navigate, executeSearch]
  );

  const loadTokenStats = useCallback(() => {
    if (currentUser?.role !== 'admin') {
      setTokenStats(null);
      return;
    }
    apiFetch('/api/ytm/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TokenStats | null) => {
        if (data) setTokenStats(data);
      })
      .catch(() => {});
  }, [currentUser?.role]);

  const handleOpenTokenStats = () => {
    if (currentUser?.role !== 'admin') return;
    setTokenStatsOpen(true);
    loadTokenStats();
  };

  const handleAuthSuccess = useCallback(
    (payload: {
      user: AuthUser;
      settings: AppServiceSettings;
      sessionToken?: string;
      message: string;
      redirectToPrevious?: boolean;
    }) => {
      if (payload.sessionToken) {
        setInMemorySessionToken(payload.sessionToken);
      }
      setCurrentUser(payload.user);
      setUserProfile({
        name: payload.user.name,
        handle: payload.user.handle,
        bio: payload.user.bio,
        avatarUrl: payload.user.avatarUrl,
      });
      if (payload.settings) {
        setBackgroundKeepAlive(payload.settings.backgroundKeepAlive);
        setAutoRadio(payload.settings.autoRadio);
      }
      if (payload.redirectToPrevious) {
        let targetRoute: Route = readLastNonAuthRoute();
        for (let i = navState.index; i >= 0; i--) {
          const candidate = navState.history[i];
          if (candidate && candidate.view !== 'login' && candidate.view !== 'register') {
            targetRoute = candidate;
            break;
          }
        }
        navigate(targetRoute);
      } else {
        navigate({ view: 'account' });
      }
      showToast(payload.message);
    },
    [navigate, navState, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network issues
    }
    if (supabaseClient) {
      await supabaseClient.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    setInMemorySessionToken(null);
    setCurrentUser(null);
    setTokenStats(null);
    setTokenStatsOpen(false);
    navigate({ view: 'login' });
    showToast('Berhasil keluar dari akun');
  }, [navigate, showToast]);

  const activeLibraryKey = useMemo(() => {
    if (currentRoute.view === 'liked') return 'liked';
    if (currentRoute.view === 'user-playlist') return `user-pl:${currentRoute.id}`;
    if (currentRoute.view === 'ytm-playlist') return `ytm-pl:${currentRoute.browseId}`;
    if (currentRoute.view === 'artist') return `artist:${currentRoute.browseId}`;
    return '';
  }, [currentRoute]);

  const likedCollectionDetail: PlaylistDetail = useMemo(() => {
    const totalSec = likedTracks.reduce((acc, t) => acc + (t.durationSeconds || 210), 0);
    return {
      id: 'liked',
      title: 'Liked Songs',
      subtitle: 'Pinned Playlist',
      thumbnail: likedTracks[0]?.thumbnail || '',
      creator: userProfile.name,
      trackCount: likedTracks.length,
      totalDuration: formatSecondsToDuration(totalSec),
      tracks: likedTracks,
    };
  }, [likedTracks, userProfile.name]);

  const activeUserPlaylist = useMemo(() => {
    if (currentRoute.view !== 'user-playlist') return null;
    return userPlaylists.find((p) => p.id === currentRoute.id) || null;
  }, [currentRoute, userPlaylists]);

  const activeUserPlaylistDetail: PlaylistDetail | null = useMemo(() => {
    if (!activeUserPlaylist) return null;
    const totalSec = activeUserPlaylist.tracks.reduce((acc, t) => acc + (t.durationSeconds || 210), 0);
    return {
      id: activeUserPlaylist.id,
      title: activeUserPlaylist.name,
      subtitle: 'Custom Playlist',
      description: activeUserPlaylist.description,
      thumbnail: activeUserPlaylist.thumbnail || activeUserPlaylist.tracks[0]?.thumbnail || '',
      creator: activeUserPlaylist.creator,
      trackCount: activeUserPlaylist.tracks.length,
      totalDuration: formatSecondsToDuration(totalSec),
      tracks: activeUserPlaylist.tracks,
    };
  }, [activeUserPlaylist]);

  const quickAccessItems = useMemo(
    () =>
      buildQuickAccessItems({
        recentItems,
        userPlaylists,
        savedPlaylists,
        maxItems: 6,
      }),
    [recentItems, userPlaylists, savedPlaylists]
  );

  const handleToggleBackgroundKeepAlive = useCallback(() => {
    setBackgroundKeepAlive((prev) => {
      const next = !prev;
      if (currentUser) {
        apiFetch('/api/account/services', {
          method: 'PATCH',
          body: JSON.stringify({ backgroundKeepAlive: next }),
        }).catch(() => {});
      }
      showToast(
        next
          ? 'Suara saat layar HP mati: Aktif'
          : 'Suara saat layar HP mati: Nonaktif'
      );
      return next;
    });
  }, [showToast, currentUser]);

  const handleSearchInputChange = useCallback(
    (q: string) => {
      setSearchInput(q);
      if (!q.trim()) {
        setSearchResults(null);
        setSearchError(null);
        if (currentRoute.view === 'search') {
          navigate({ view: 'search', query: '' });
        }
      }
    },
    [currentRoute.view, navigate]
  );

  const handleClearSearch = useCallback(() => {
    setSearchInput('');
    setSearchResults(null);
    setSearchError(null);
    navigate({ view: 'search', query: '' });
  }, [navigate]);

  // Desktop keyboard shortcuts (Space, ArrowLeft/Right, M, L)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!currentTrack) return;
        if (!isPlaying) {
          unlockKeepAlive();
          kickPlayback(currentTrack.videoId);
        }
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        if (!currentTrack) return;
        e.preventDefault();
        seekTo(Math.min(duration || currentTrack.durationSeconds || 210, currentTime + 5));
      } else if (e.key === 'ArrowLeft') {
        if (!currentTrack) return;
        e.preventDefault();
        seekTo(Math.max(0, currentTime - 5));
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((m) => !m);
      } else if (e.key === 'l' || e.key === 'L') {
        if (currentRoute.view === 'lyrics') {
          setNavState((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev));
        } else {
          navigate({ view: 'lyrics' });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    currentRoute.view,
    unlockKeepAlive,
    kickPlayback,
    seekTo,
    navigate,
  ]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden overscroll-none flex flex-col bg-[#040812] text-[#F0F6FF]">
      {/* Subtle Lunar Atmospheric Backdrop Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-40 left-1/4 w-[620px] h-[360px] rounded-full bg-[#2563EB]/12 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 w-[480px] h-[380px] rounded-full bg-[#38BDF8]/8 blur-[120px]" />
      </div>

      {/* Top Bar */}
      <TopBar
        searchQuery={searchInput}
        onSearchChange={handleSearchInputChange}
        onSearchSubmit={(q) => {
          const trimmed = q.trim();
          if (trimmed) {
            navigate({ view: 'search', query: trimmed });
            executeSearch(trimmed);
          } else {
            navigate({ view: 'search', query: '' });
          }
        }}
        onOpenSearch={() => {
          if (currentRoute.view !== 'search') {
            navigate({ view: 'search', query: searchInput.trim() });
          }
        }}
        onGoHome={() => navigate({ view: 'home' })}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onBack={goBack}
        onForward={goForward}
        isHomeActive={currentRoute.view === 'home'}
        isAccountActive={
          currentRoute.view === 'account' ||
          currentRoute.view === 'login' ||
          currentRoute.view === 'register'
        }
        currentUser={currentUser}
        onOpenAccount={() => navigate({ view: currentUser ? 'account' : 'login' })}
        onOpenLogin={() => navigate({ view: 'login' })}
        onOpenRegister={() => navigate({ view: 'register' })}
        onLogout={handleLogout}
        onOpenTokenStats={handleOpenTokenStats}
        onToggleQueue={() => setRightPanel((p) => (p === 'queue' ? null : 'queue'))}
        isQueueOpen={rightPanel === 'queue'}
      />

      {/* 3-Column Workspace */}
      <div className="flex-1 min-h-0 px-2 md:px-3 pb-1.5 md:pb-2 flex gap-2 md:gap-3 overflow-hidden relative z-10">
        {/* Left Library Sidebar (Desktop) */}
        <div className="hidden md:flex">
          <SidebarLibrary
            userPlaylists={userPlaylists}
            savedPlaylists={savedPlaylists}
            followedArtists={followedArtists}
            likedCount={likedTracks.length}
            activeViewKey={activeLibraryKey}
            onOpenLiked={() => navigate({ view: 'liked' })}
            onOpenUserPlaylist={(id) => navigate({ view: 'user-playlist', id })}
            onOpenSavedPlaylist={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
            onOpenArtist={(browseId) => navigate({ view: 'artist', browseId })}
            onCreatePlaylist={() => setCreatePlaylistOpen(true)}
            isExpanded={isLibraryExpanded}
            onToggleExpand={() => setIsLibraryExpanded((v) => !v)}
          />
        </div>

        {/* Center Main Viewport */}
        <main
          ref={mainViewportRef}
          className="flex-1 min-w-0 lunar-panel rounded-2xl overflow-y-auto overflow-x-hidden overscroll-y-contain lunar-scroll relative"
        >
          {currentRoute.view === 'home' && (
            <HomeView
              feed={homeFeed}
              loading={homeLoading}
              error={homeError}
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              quickAccessItems={quickAccessItems}
              onRetry={loadHome}
              onPlayTrack={playTrack}
              onPlayAll={playAll}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onOpenPlaylist={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
              onOpenArtist={(browseId) => navigate({ view: 'artist', browseId })}
              onOpenLiked={() => navigate({ view: 'liked' })}
              onOpenUserPlaylist={(id) => navigate({ view: 'user-playlist', id })}
              onPlayQuickItem={playQuickItem}
            />
          )}

          {currentRoute.view === 'search' && (
            <SearchView
              query={searchInput}
              results={searchResults}
              loading={searchLoading}
              error={searchError}
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onQueryChange={handleSearchInputChange}
              onQuickSearch={(q) => {
                setSearchInput(q);
                navigate({ view: 'search', query: q });
                executeSearch(q);
              }}
              onClearSearch={handleClearSearch}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenPlaylist={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
              onOpenArtist={(browseId) => navigate({ view: 'artist', browseId })}
            />
          )}

          {(currentRoute.view === 'login' ||
            currentRoute.view === 'register' ||
            (currentRoute.view === 'account' && !currentUser)) && (
            <AuthView
              mode={currentRoute.view === 'register' ? 'register' : 'login'}
              supabaseConfigured={supabaseConfigured}
              onSwitchMode={(nextMode) =>
                navigate({ view: nextMode === 'register' ? 'register' : 'login' })
              }
              onAuthSuccess={handleAuthSuccess}
              onBackHome={() => navigate({ view: 'home' })}
            />
          )}

          {currentRoute.view === 'account' && currentUser && (
            <AccountView
              user={currentUser}
              likedTracks={likedTracks}
              userPlaylists={userPlaylists}
              savedPlaylists={savedPlaylists}
              recentCount={recentItems.length}
              backgroundKeepAlive={backgroundKeepAlive}
              autoRadio={autoRadio}
              tokenStats={tokenStats}
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onUserUpdated={(next) => {
                setCurrentUser(next);
                setUserProfile({
                  name: next.name,
                  handle: next.handle,
                  bio: next.bio,
                  avatarUrl: next.avatarUrl,
                });
              }}
              onLogout={handleLogout}
              onToggleBackgroundKeepAlive={handleToggleBackgroundKeepAlive}
              onToggleAutoRadio={() => {
                setAutoRadio((prev) => {
                  const next = !prev;
                  apiFetch('/api/account/services', {
                    method: 'PATCH',
                    body: JSON.stringify({ autoRadio: next }),
                  }).catch(() => {});
                  showToast(next ? 'Auto-Radio Queue: Aktif' : 'Auto-Radio Queue: Nonaktif');
                  return next;
                });
              }}
              onClearRecentHistory={() => {
                setRecentItems([]);
                showToast('Riwayat putar cepat dihapus');
              }}
              onRefreshTokenStats={loadTokenStats}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenLiked={() => navigate({ view: 'liked' })}
              onOpenUserPlaylist={(id) => navigate({ view: 'user-playlist', id })}
              onOpenSavedPlaylist={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
              onOpenArtist={openArtistByIdOrName}
              onCreatePlaylist={() => setCreatePlaylistOpen(true)}
              onNotify={showToast}
              canInstallApp={canInstallApp}
              isAppInstalled={isAppInstalled}
              isIosDevice={isIosDevice}
              isInIframe={isInIframe}
              onInstallApp={promptInstall}
            />
          )}

          {currentRoute.view === 'liked' && (
            <DetailView
              detail={likedCollectionDetail}
              loading={false}
              error={null}
              isLikedCollection
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onPlayAll={playAll}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenArtist={(id) => navigate({ view: 'artist', browseId: id })}
            />
          )}

          {currentRoute.view === 'user-playlist' && (
            <DetailView
              detail={activeUserPlaylistDetail}
              loading={false}
              error={activeUserPlaylist ? null : 'Playlist not found.'}
              isUserPlaylist
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onPlayAll={playAll}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenArtist={(id) => navigate({ view: 'artist', browseId: id })}
              onDeleteUserPlaylist={() => {
                if (!activeUserPlaylist) return;
                setUserPlaylists((prev) => prev.filter((p) => p.id !== activeUserPlaylist.id));
                setRecentItems((prev) =>
                  prev.filter((item) => item.id !== `user:${activeUserPlaylist.id}`)
                );
                navigate({ view: 'home' });
                showToast(`Deleted "${activeUserPlaylist.name}"`);
              }}
              onRemoveTrackFromUserPlaylist={(videoId) => {
                if (!activeUserPlaylist) return;
                setUserPlaylists((prev) =>
                  removeTrackFromPlaylist(prev, activeUserPlaylist.id, videoId)
                );
              }}
            />
          )}

          {currentRoute.view === 'ytm-playlist' && (
            <DetailView
              detail={playlistDetail}
              loading={playlistLoading}
              error={playlistError}
              isSavedInLibrary={
                !!playlistDetail && savedPlaylists.some((s) => s.browseId === playlistDetail.id)
              }
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onPlayAll={playAll}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenArtist={(id) => navigate({ view: 'artist', browseId: id })}
              onToggleSaveCollection={() => {
                if (!playlistDetail) return;
                const exists = savedPlaylists.some((s) => s.browseId === playlistDetail.id);
                if (exists) {
                  setSavedPlaylists((prev) => prev.filter((s) => s.browseId !== playlistDetail.id));
                  setRecentItems((prev) =>
                    prev.filter((item) => item.id !== `ytm:${playlistDetail.id}`)
                  );
                  showToast(`Removed "${playlistDetail.title}" from Library`);
                } else {
                  setSavedPlaylists((prev) => [
                    {
                      browseId: playlistDetail.id,
                      title: playlistDetail.title,
                      subtitle: playlistDetail.creator,
                      thumbnail: playlistDetail.thumbnail,
                      type: 'Playlist',
                    },
                    ...prev,
                  ]);
                  setRecentItems((prev) =>
                    upsertRecentItem(prev, {
                      id: `ytm:${playlistDetail.id}`,
                      title: playlistDetail.title,
                      subtitle: playlistDetail.creator || playlistDetail.subtitle || 'Playlist',
                      thumbnail: playlistDetail.thumbnail,
                      kind: 'ytm-playlist',
                      browseId: playlistDetail.id,
                    })
                  );
                  showToast(`Saved "${playlistDetail.title}" to Your Library`);
                }
              }}
            />
          )}

          {currentRoute.view === 'artist' && (
            <ArtistView
              artist={artistDetail}
              loading={artistLoading}
              error={artistError}
              isFollowed={
                !!artistDetail && followedArtists.some((a) => a.browseId === artistDetail.browseId)
              }
              currentVideoId={currentTrack?.videoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onToggleFollow={() => {
                if (!artistDetail) return;
                const exists = followedArtists.some((a) => a.browseId === artistDetail.browseId);
                if (exists) {
                  setFollowedArtists((prev) =>
                    prev.filter((a) => a.browseId !== artistDetail.browseId)
                  );
                  showToast(`Unfollowed ${artistDetail.name}`);
                } else {
                  setFollowedArtists((prev) => [
                    {
                      browseId: artistDetail.browseId,
                      name: artistDetail.name,
                      subscribers: artistDetail.subscribers,
                      thumbnail: artistDetail.thumbnail,
                    },
                    ...prev,
                  ]);
                  showToast(`Following ${artistDetail.name}`);
                }
              }}
              onPlayTrack={playTrack}
              onToggleLike={toggleLike}
              onAddToQueue={addToQueue}
              onAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
              onOpenAlbum={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
              onOpenArtist={(browseId) => navigate({ view: 'artist', browseId })}
            />
          )}

          {currentRoute.view === 'lyrics' && (
            <LyricsView
              track={currentTrack}
              lyrics={lyrics}
              loading={lyricsLoading}
              currentTime={currentTime}
              isPlaying={isPlaying}
              onSeek={seekTo}
            />
          )}

          {currentRoute.view === 'mobile-library' && (
            <div className="p-2 md:hidden h-full">
              <SidebarLibrary
                userPlaylists={userPlaylists}
                savedPlaylists={savedPlaylists}
                followedArtists={followedArtists}
                likedCount={likedTracks.length}
                activeViewKey={activeLibraryKey}
                onOpenLiked={() => navigate({ view: 'liked' })}
                onOpenUserPlaylist={(id) => navigate({ view: 'user-playlist', id })}
                onOpenSavedPlaylist={(browseId) => navigate({ view: 'ytm-playlist', browseId })}
                onOpenArtist={(browseId) => navigate({ view: 'artist', browseId })}
                onCreatePlaylist={() => setCreatePlaylistOpen(true)}
                isExpanded
                onToggleExpand={() => {}}
              />
            </div>
          )}
        </main>

        {/* Right Panel: Now Playing or Queue (Desktop) */}
        {rightPanel === 'now-playing' && (
          <div className="hidden lg:flex">
            <NowPlayingPanel
              track={currentTrack}
              nextTrack={nextTrack}
              lyrics={lyrics}
              lyricsLoading={lyricsLoading}
              currentTime={currentTime}
              isPlaying={isPlaying}
              isLiked={!!currentTrack && likedIds.has(currentTrack.videoId)}
              isVideoMode={isVideoTheater}
              onToggleVideoMode={() => setIsVideoTheater((v) => !v)}
              onClose={() => setRightPanel(null)}
              onToggleLike={() => currentTrack && toggleLike(currentTrack)}
              onAddToPlaylist={() => currentTrack && setPlaylistPickerTrack(currentTrack)}
              onOpenLyricsView={() => navigate({ view: 'lyrics' })}
              onOpenArtist={openArtistByIdOrName}
              onPlayNextTrack={() => nextTrack && playTrack(nextTrack, queue)}
              onOpenTheater={() => setIsVideoTheater(true)}
              onSeek={seekTo}
            />
          </div>
        )}

        {rightPanel === 'queue' && (
          <div className="hidden lg:flex">
            <QueuePanel
              currentTrack={currentTrack}
              queue={queue}
              currentIndex={currentIndex}
              onSelectTrack={(idx) => {
                unlockKeepAlive();
                kickPlayback(queue[idx]?.videoId);
                setCurrentIndex(idx);
                setIsPlaying(true);
              }}
              onRemoveFromQueue={(idx) => {
                setQueue((prev) => prev.filter((_, i) => i !== idx));
              }}
              onClearUpcoming={() => {
                setQueue((prev) => prev.slice(0, currentIndex + 1));
              }}
              onClose={() => setRightPanel(null)}
            />
          </div>
        )}
      </div>

      {/* Persistent YouTube Player Host (>=220x220 non-zero opacity, non-occluded so Chrome never mutes or throttles audio) */}
      <div
        className={
          isVideoTheater
            ? 'fixed inset-0 z-50 bg-[#03060E]/85 backdrop-blur-xl flex items-center justify-center p-4 md:p-10'
            : 'fixed bottom-20 right-2 w-[220px] h-[220px] opacity-[0.002] pointer-events-none z-0 overflow-hidden'
        }
      >
        <div
          className={
            isVideoTheater
              ? 'w-full max-w-4xl lunar-glass rounded-2xl overflow-hidden'
              : 'w-full h-full'
          }
        >
          {isVideoTheater && (
            <div className="px-5 py-3.5 flex items-center justify-between border-b border-white/[0.08]">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-[#F0F6FF] truncate">
                  {currentTrack?.title || 'Starfty Video'}
                </p>
                <p className="text-xs text-[#8FA8C8] truncate">{currentTrack?.artist}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsVideoTheater(false)}
                aria-label="Close video theater"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className={isVideoTheater ? 'aspect-video w-full bg-black' : 'w-full h-full'}>
            <div id="lunaris-yt-player" className="w-full h-full" />
          </div>
        </div>
      </div>

      {/* Bottom Playback Bar & Mobile Mini-Player */}
      <PlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={!!currentTrack && likedIds.has(currentTrack.videoId)}
        isLyricsActive={currentRoute.view === 'lyrics'}
        isQueueOpen={rightPanel === 'queue'}
        isNowPlayingOpen={rightPanel === 'now-playing'}
        backgroundKeepAlive={backgroundKeepAlive}
        onTogglePlay={() => {
          if (!isPlaying) {
            unlockKeepAlive();
            kickPlayback(currentTrack?.videoId);
          }
          setIsPlaying((p) => !p);
        }}
        onPrev={handlePrev}
        onNext={() => {
          const nextIdx = getNextTrackIndex(queue.length, currentIndex, repeat, shuffle);
          unlockKeepAlive();
          kickPlayback(nextIdx >= 0 ? queue[nextIdx]?.videoId : undefined);
          handleNext();
        }}
        onSeek={seekTo}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) setIsMuted(false);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onToggleLyrics={() =>
          currentRoute.view === 'lyrics' ? goBack() : navigate({ view: 'lyrics' })
        }
        onToggleQueue={() => setRightPanel((p) => (p === 'queue' ? null : 'queue'))}
        onToggleNowPlaying={() =>
          setRightPanel((p) => (p === 'now-playing' ? null : 'now-playing'))
        }
        onToggleBackgroundKeepAlive={handleToggleBackgroundKeepAlive}
        onOpenArtist={openArtistByIdOrName}
        onToggleTheater={() => setIsVideoTheater((v) => !v)}
        onOpenMobileSheet={() => setMobileSheetOpen(true)}
      />

      {/* Full-Screen Expandable Mobile Player Sheet */}
      <MobilePlayerSheet
        open={mobileSheetOpen}
        track={currentTrack}
        queue={queue}
        currentIndex={currentIndex}
        lyrics={lyrics}
        lyricsLoading={lyricsLoading}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={!!currentTrack && likedIds.has(currentTrack.videoId)}
        backgroundKeepAlive={backgroundKeepAlive}
        onClose={() => setMobileSheetOpen(false)}
        onTogglePlay={() => {
          if (!isPlaying) {
            unlockKeepAlive();
            kickPlayback(currentTrack?.videoId);
          }
          setIsPlaying((p) => !p);
        }}
        onPrev={handlePrev}
        onNext={() => {
          const nextIdx = getNextTrackIndex(queue.length, currentIndex, repeat, shuffle);
          unlockKeepAlive();
          kickPlayback(nextIdx >= 0 ? queue[nextIdx]?.videoId : undefined);
          handleNext();
        }}
        onSeek={seekTo}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onAddToPlaylist={() => currentTrack && setPlaylistPickerTrack(currentTrack)}
        onToggleBackgroundKeepAlive={handleToggleBackgroundKeepAlive}
        onOpenArtist={openArtistByIdOrName}
        onOpenTheater={() => setIsVideoTheater(true)}
        onOpenFullLyrics={() => navigate({ view: 'lyrics' })}
        onSelectQueueTrack={(idx) => {
          unlockKeepAlive();
          kickPlayback(queue[idx]?.videoId);
          setCurrentIndex(idx);
          setIsPlaying(true);
        }}
        onRemoveQueueTrack={(idx) => {
          setQueue((prev) => prev.filter((_, i) => i !== idx));
        }}
      />

      {/* Mobile Bottom Nav */}
      <MobileNav
        activeTab={
          currentRoute.view === 'search'
            ? 'search'
            : currentRoute.view === 'mobile-library'
            ? 'library'
            : currentRoute.view === 'account' ||
              currentRoute.view === 'login' ||
              currentRoute.view === 'register'
            ? 'account'
            : 'home'
        }
        onSelect={(tab) => {
          if (tab === 'home') navigate({ view: 'home' });
          else if (tab === 'search') navigate({ view: 'search', query: searchInput });
          else if (tab === 'library') navigate({ view: 'mobile-library' });
          else navigate({ view: currentUser ? 'account' : 'login' });
        }}
      />

      {/* Modals */}
      <CreatePlaylistModal
        open={createPlaylistOpen}
        onClose={() => setCreatePlaylistOpen(false)}
        onCreate={(name, description) => {
          const newPl: UserPlaylist = {
            id: `pl-${Date.now()}`,
            name,
            description,
            creator: userProfile.name,
            tracks: [],
            createdAt: Date.now(),
          };
          setUserPlaylists((prev) => [newPl, ...prev]);
          navigate({ view: 'user-playlist', id: newPl.id });
          showToast(`Created playlist "${name}"`);
        }}
      />

      <AddToPlaylistModal
        track={playlistPickerTrack}
        playlists={userPlaylists}
        onClose={() => setPlaylistPickerTrack(null)}
        onSelectPlaylist={(plId, track) => {
          const nextPlaylists = addTrackToPlaylist(userPlaylists, plId, track);
          setUserPlaylists(nextPlaylists);
          const target = nextPlaylists.find((p) => p.id === plId);
          if (target) {
            setRecentItems((prev) =>
              upsertRecentItem(prev, {
                id: `user:${target.id}`,
                title: target.name,
                subtitle: `Playlist · ${target.tracks.length} ${target.tracks.length === 1 ? 'song' : 'songs'}`,
                thumbnail: target.thumbnail || target.tracks[0]?.thumbnail || track.thumbnail,
                kind: 'user-playlist',
                userPlaylistId: target.id,
              })
            );
          }
          showToast(`Added "${track.title}" to "${target?.name || 'Playlist'}"`);
        }}
        onCreateNewAndAdd={(name, track) => {
          const newPl: UserPlaylist = {
            id: `pl-${Date.now()}`,
            name,
            description: '',
            creator: userProfile.name,
            thumbnail: track.thumbnail,
            tracks: [track],
            createdAt: Date.now(),
          };
          setUserPlaylists((prev) => [newPl, ...prev]);
          setRecentItems((prev) =>
            upsertRecentItem(prev, {
              id: `user:${newPl.id}`,
              title: newPl.name,
              subtitle: 'Playlist · 1 song',
              thumbnail: newPl.thumbnail || track.thumbnail,
              kind: 'user-playlist',
              userPlaylistId: newPl.id,
            })
          );
          showToast(`Created "${name}" with "${track.title}"`);
        }}
      />

      {currentUser?.role === 'admin' && (
        <TokenStatsModal
          open={tokenStatsOpen}
          stats={tokenStats}
          onClose={() => setTokenStatsOpen(false)}
          onRefresh={loadTokenStats}
        />
      )}

      {/* Subtle Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 md:top-auto md:bottom-24 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] whitespace-nowrap truncate px-4 py-2 rounded-full lunar-glass text-xs font-medium text-[#F0F6FF] pointer-events-none"
        >
          {toastMsg}
        </div>
      )}

      <IntroSplash />
    </div>
  );
}
