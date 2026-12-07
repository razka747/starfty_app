import type {
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  HomeFeed,
  HomeSection,
  LyricsResult,
  PlaylistDetail,
  PlaylistSummary,
  SearchResults,
  Track,
} from '../types/music.ts';
import { estimateTimedLyrics, parseLrc } from '../utils/lyricsSync.ts';
import { ytmCache } from './cache.ts';

const YTM_BASE = 'https://music.youtube.com/youtubei/v1';
const YTM_CLIENT = {
  clientName: 'WEB_REMIX',
  clientVersion: '1.20241101.01.00',
  hl: 'en',
  gl: 'ID',
};

const SEARCH_PARAMS = {
  songs: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
  videos: 'EgWKAQIQAWoMEAMQBBAJEAoQBRAV',
  albums: 'EgWKAQIYAWoMEAMQBBAJEAoQBRAV',
  artists: 'EgWKAQIgAWoMEAMQBBAJEAoQBRAV',
  playlists: 'EgeKAQQoAEABagwQAxAEEAkQChAFEBU=',
} as const;

const TTL = {
  HOME: 30 * 60 * 1000,      // 30 min
  SEARCH: 15 * 60 * 1000,    // 15 min
  PLAYLIST: 6 * 60 * 60 * 1000, // 6 hours
  ARTIST: 6 * 60 * 60 * 1000,   // 6 hours
  LYRICS: 24 * 60 * 60 * 1000,  // 24 hours
  RADIO: 20 * 60 * 1000,     // 20 min
} as const;

export function parseDurationToSeconds(text?: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!/^\d+(:\d{1,2}){1,2}$/.test(trimmed)) return 0;
  const parts = trimmed.split(':').map(Number);
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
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

export function upscaleThumbnail(url?: string, size = 544): string {
  if (!url) return '';
  let normalized = url.trim();
  if (normalized.startsWith('//')) {
    normalized = `https:${normalized}`;
  } else if (
    normalized.startsWith('http://') &&
    (normalized.includes('googleusercontent.com') ||
      normalized.includes('ggpht.com') ||
      normalized.includes('ytimg.com'))
  ) {
    normalized = `https://${normalized.slice(7)}`;
  }
  // Upgrade googleusercontent / yt3 square artwork thumbnails cleanly
  if (normalized.includes('googleusercontent.com') || normalized.includes('ggpht.com')) {
    return normalized.replace(/=w\d+-h\d+[^&\s]*/g, `=w${size}-h${size}-l90-rj`);
  }
  return normalized;
}

function getRunsText(node: any): string {
  if (!node?.runs || !Array.isArray(node.runs)) return '';
  return node.runs.map((r: any) => r.text ?? '').join('');
}

function getBestThumb(renderer: any, size = 544): string {
  const thumbs =
    renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    renderer?.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    renderer?.thumbnail?.thumbnails ||
    [];
  if (!Array.isArray(thumbs) || thumbs.length === 0) return '';
  const best = thumbs[thumbs.length - 1]?.url || '';
  return upscaleThumbnail(best, size);
}

export function parseResponsiveTrack(item: any): Track | null {
  const r = item?.musicResponsiveListItemRenderer || item;
  if (!r) return null;

  const videoId =
    r.playlistItemData?.videoId ||
    r.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId ||
    r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId;

  if (!videoId) return null;

  const col0Runs = r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const col1Runs = r.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const col2Runs = r.flexColumns?.[2]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

  const title = col0Runs.map((x: any) => x.text ?? '').join('').trim() || 'Untitled Track';

  // Extract artist, album, duration from col1 / col2 / fixedColumns
  let artist = '';
  let artistId: string | undefined;
  let album: string | undefined;
  let albumId: string | undefined;
  let duration = '';
  let plays: string | undefined;

  const allMetaRuns = [...col1Runs, ...col2Runs];
  const textParts: string[] = [];

  for (const run of col1Runs) {
    const txt = (run.text ?? '').trim();
    if (!txt || txt === '•' || txt === '·' || txt === '&' || txt === ',') continue;
    const browseId: string | undefined = run.navigationEndpoint?.browseEndpoint?.browseId;
    const pageType: string | undefined =
      run.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;

    if (pageType === 'MUSIC_PAGE_TYPE_ARTIST' || (browseId && browseId.startsWith('UC'))) {
      artist = artist ? `${artist}, ${txt}` : txt;
      if (!artistId) artistId = browseId;
    } else if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || (browseId && browseId.startsWith('MPRE'))) {
      album = txt;
      albumId = browseId;
    } else if (/^\d+(:\d{1,2}){1,2}$/.test(txt)) {
      duration = txt;
    } else if (/plays|views/i.test(txt)) {
      plays = txt;
    } else {
      textParts.push(txt);
    }
  }

  for (const run of allMetaRuns) {
    const txt = (run.text ?? '').trim();
    if (!duration && /^\d+(:\d{1,2}){1,2}$/.test(txt)) {
      duration = txt;
    }
    if (!plays && /plays|views/i.test(txt)) {
      plays = txt;
    }
  }

  // Also check fixedColumns for duration (common in playlists/albums)
  const fixedText = getRunsText(r.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text).trim();
  if (!duration && /^\d+(:\d{1,2}){1,2}$/.test(fixedText)) {
    duration = fixedText;
  }

  if (!artist) {
    const cleanParts = textParts.filter(
      (p) => !/^(song|video|single|ep|album)$/i.test(p) && !/plays|views/i.test(p)
    );
    artist = cleanParts[0] || 'Starfty';
    if (!album && cleanParts[1]) {
      album = cleanParts[1];
    }
  }

  const durationSeconds = parseDurationToSeconds(duration);

  return {
    videoId,
    title,
    artist,
    artistId,
    album,
    albumId,
    duration: duration || '3:30',
    durationSeconds: durationSeconds || 210,
    thumbnail: getBestThumb(r, 544) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    plays,
  };
}

export function parseTwoRowItem(
  item: any
):
  | { kind: 'track'; data: Track }
  | { kind: 'playlist'; data: PlaylistSummary }
  | { kind: 'album'; data: AlbumSummary }
  | { kind: 'artist'; data: ArtistSummary }
  | null {
  const r = item?.musicTwoRowItemRenderer;
  if (!r) return null;

  const title = getRunsText(r.title).trim();
  const subtitle = getRunsText(r.subtitle).trim();
  const thumbnail = getBestThumb(r, 544);

  const watchEp = r.navigationEndpoint?.watchEndpoint;
  const browseEp = r.navigationEndpoint?.browseEndpoint;
  const pageType =
    browseEp?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;

  if (watchEp?.videoId && !browseEp) {
    return {
      kind: 'track',
      data: {
        videoId: watchEp.videoId,
        title: title || 'Unknown Track',
        artist: subtitle.split('•')[0]?.trim() || 'Starfty',
        duration: '3:30',
        durationSeconds: 210,
        thumbnail: thumbnail || `https://i.ytimg.com/vi/${watchEp.videoId}/hqdefault.jpg`,
      },
    };
  }

  const browseId: string = browseEp?.browseId || '';
  if (!browseId) return null;

  if (pageType === 'MUSIC_PAGE_TYPE_ARTIST' || browseId.startsWith('UC')) {
    return {
      kind: 'artist',
      data: {
        browseId,
        name: title,
        subscribers: subtitle,
        thumbnail,
      },
    };
  }

  if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || browseId.startsWith('MPRE')) {
    const parts = subtitle.split('•').map((s) => s.trim());
    return {
      kind: 'album',
      data: {
        browseId,
        title,
        artist: parts.find((p) => !/^(album|ep|single|\d{4})$/i.test(p)) || subtitle || 'Artist',
        year: parts.find((p) => /^\d{4}$/.test(p)),
        thumbnail,
      },
    };
  }

  return {
    kind: 'playlist',
    data: {
      browseId,
      playlistId: browseId.startsWith('VL') ? browseId.slice(2) : browseId,
      title,
      subtitle: subtitle || 'Starfty',
      thumbnail,
      type: title.toLowerCase().includes('radio') ? 'Radio' : 'Playlist',
    },
  };
}

async function innertubePost(endpoint: string, body: Record<string, unknown>): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(`${YTM_BASE}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
      },
      body: JSON.stringify({
        context: { client: YTM_CLIENT },
        ...body,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`YouTube Music InnerTube ${endpoint} failed with ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function searchYTMusic(query: string): Promise<SearchResults> {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return { query: '', songs: [], albums: [], artists: [], playlists: [], cached: false };
  }

  const cacheKey = `search:${normalized}`;
  const { data, cached } = await ytmCache.getOrFetch(
    cacheKey,
    TTL.SEARCH,
    async () => {
      const [songsRes, albumsRes, artistsRes, playlistsRes] = await Promise.all([
        innertubePost('search', { query: query.trim(), params: SEARCH_PARAMS.songs }).catch(() => null),
        innertubePost('search', { query: query.trim(), params: SEARCH_PARAMS.albums }).catch(() => null),
        innertubePost('search', { query: query.trim(), params: SEARCH_PARAMS.artists }).catch(() => null),
        innertubePost('search', { query: query.trim(), params: SEARCH_PARAMS.playlists }).catch(() => null),
      ]);

      const extractShelf = (raw: any): any[] => {
        const contents =
          raw?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
        const shelf = contents.find((c: any) => c.musicShelfRenderer);
        return shelf?.musicShelfRenderer?.contents || [];
      };

      const songs: Track[] = extractShelf(songsRes)
        .map((item) => parseResponsiveTrack(item))
        .filter((t): t is Track => t !== null);

      const albums: AlbumSummary[] = extractShelf(albumsRes)
        .map((item) => parseSearchAlbumItem(item))
        .filter((a): a is AlbumSummary => a !== null);

      const artists: ArtistSummary[] = extractShelf(artistsRes)
        .map((item) => parseSearchArtistItem(item))
        .filter((a): a is ArtistSummary => a !== null);

      const playlists: PlaylistSummary[] = extractShelf(playlistsRes)
        .map((item) => parseSearchPlaylistItem(item))
        .filter((p): p is PlaylistSummary => p !== null);

      return {
        query: query.trim(),
        songs,
        albums,
        artists,
        playlists,
      };
    },
    () => Date.now(),
    (res) =>
      res.songs.length > 0 ||
      res.albums.length > 0 ||
      res.artists.length > 0 ||
      res.playlists.length > 0
  );

  return { ...data, cached };
}

function parseSearchAlbumItem(item: any): AlbumSummary | null {
  const r = item?.musicResponsiveListItemRenderer;
  const browseId = r?.navigationEndpoint?.browseEndpoint?.browseId;
  if (!browseId) return null;
  const title = getRunsText(r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  const sub = getRunsText(r.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  const parts = sub.split('•').map((s) => s.trim());
  return {
    browseId,
    title: title || 'Album',
    artist: parts.find((p) => !/^(album|ep|single|\d{4})$/i.test(p)) || sub || 'Artist',
    year: parts.find((p) => /^\d{4}$/.test(p)),
    thumbnail: getBestThumb(r, 544),
  };
}

function parseSearchArtistItem(item: any): ArtistSummary | null {
  const r = item?.musicResponsiveListItemRenderer;
  const browseId = r?.navigationEndpoint?.browseEndpoint?.browseId;
  if (!browseId) return null;
  const name = getRunsText(r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  const subscribers = getRunsText(r.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  return {
    browseId,
    name: name || 'Artist',
    subscribers,
    thumbnail: getBestThumb(r, 544),
  };
}

function parseSearchPlaylistItem(item: any): PlaylistSummary | null {
  const r = item?.musicResponsiveListItemRenderer;
  const browseId = r?.navigationEndpoint?.browseEndpoint?.browseId;
  if (!browseId) return null;
  const title = getRunsText(r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  const sub = getRunsText(r.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text).trim();
  return {
    browseId,
    playlistId: browseId.startsWith('VL') ? browseId.slice(2) : browseId,
    title: title || 'Playlist',
    subtitle: sub || 'Starfty Playlist',
    thumbnail: getBestThumb(r, 544),
    type: 'Playlist',
  };
}

function extractSearchShelf(raw: any): any[] {
  const contents =
    raw?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  const shelf = contents.find((c: any) => c.musicShelfRenderer);
  return shelf?.musicShelfRenderer?.contents || [];
}

export async function findPlayableVideo(
  title: string,
  artist: string,
  excludeIds: string[] = []
): Promise<string | null> {
  const query = `${title} ${artist}`.trim();
  if (!query) return null;
  const excluded = new Set(excludeIds);
  const { data: candidates } = await ytmCache.getOrFetch(
    `playable:${query.toLowerCase()}`,
    TTL.SEARCH,
    async () => {
      const [lyricsVidRes, videosRes, songsRes] = await Promise.all([
        innertubePost('search', { query: `${query} lyrics`, params: SEARCH_PARAMS.videos }).catch(() => null),
        innertubePost('search', { query, params: SEARCH_PARAMS.videos }).catch(() => null),
        innertubePost('search', { query, params: SEARCH_PARAMS.songs }).catch(() => null),
      ]);
      const ids: string[] = [];
      for (const item of [
        ...extractSearchShelf(lyricsVidRes),
        ...extractSearchShelf(videosRes),
        ...extractSearchShelf(songsRes),
      ]) {
        const track = parseResponsiveTrack(item);
        if (track?.videoId && !ids.includes(track.videoId)) {
          ids.push(track.videoId);
        }
      }
      return ids;
    }
  );
  return candidates.find((id) => !excluded.has(id)) ?? null;
}

const FALLBACK_TRACKS: Track[] = [
  {
    videoId: 'n2KBmgnXS_M',
    title: 'Nina',
    artist: '.Feast',
    artistId: 'UCOaaWFF_QZrzbh-IO85UzNA',
    album: 'Membangun & Menghancurkan',
    albumId: 'MPREb_aojzoOKhaFJ',
    duration: '4:38',
    durationSeconds: 278,
    thumbnail: 'https://i.ytimg.com/vi/n2KBmgnXS_M/hqdefault.jpg',
  },
  {
    videoId: '4NRXx6U8ABQ',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours',
    duration: '3:22',
    durationSeconds: 202,
    thumbnail: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg',
  },
  {
    videoId: 'kTJczUoc26U',
    title: 'Stay',
    artist: 'The Kid LAROI, Justin Bieber',
    album: 'F*CK LOVE 3: OVER YOU',
    duration: '2:21',
    durationSeconds: 141,
    thumbnail: 'https://i.ytimg.com/vi/kTJczUoc26U/hqdefault.jpg',
  },
  {
    videoId: 'JGwWNGJdvx8',
    title: 'Shape of You',
    artist: 'Ed Sheeran',
    album: 'Divide',
    duration: '3:54',
    durationSeconds: 234,
    thumbnail: 'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg',
  },
  {
    videoId: '2Vv-BfVoq4g',
    title: 'Perfect',
    artist: 'Ed Sheeran',
    album: 'Divide',
    duration: '4:23',
    durationSeconds: 263,
    thumbnail: 'https://i.ytimg.com/vi/2Vv-BfVoq4g/hqdefault.jpg',
  },
  {
    videoId: 'fHI8X4OXluQ',
    title: 'Die For You',
    artist: 'The Weeknd',
    album: 'Starboy',
    duration: '4:20',
    durationSeconds: 260,
    thumbnail: 'https://i.ytimg.com/vi/fHI8X4OXluQ/hqdefault.jpg',
  },
  {
    videoId: 'YQHsXMglC9A',
    title: 'Hello',
    artist: 'Adele',
    album: '25',
    duration: '4:55',
    durationSeconds: 295,
    thumbnail: 'https://i.ytimg.com/vi/YQHsXMglC9A/hqdefault.jpg',
  },
  {
    videoId: 'RgKAFK5djSk',
    title: 'See You Again',
    artist: 'Wiz Khalifa ft. Charlie Puth',
    album: 'Furious 7',
    duration: '3:50',
    durationSeconds: 230,
    thumbnail: 'https://i.ytimg.com/vi/RgKAFK5djSk/hqdefault.jpg',
  },
  {
    videoId: 'hT_nvWreIhg',
    title: 'Counting Stars',
    artist: 'OneRepublic',
    album: 'Native',
    duration: '4:17',
    durationSeconds: 257,
    thumbnail: 'https://i.ytimg.com/vi/hT_nvWreIhg/hqdefault.jpg',
  },
  {
    videoId: '3nQNiWdeH2Q',
    title: 'Januari',
    artist: 'Glenn Fredly',
    album: 'Selamat Pagi, Dunia!',
    duration: '3:42',
    durationSeconds: 222,
    thumbnail: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
  },
];

let homeFallbackCooldownUntil = 0;

export function buildFallbackHomeFeed(): HomeFeed {
  return {
    quickPicks: [
      {
        browseId: 'MPREb_aojzoOKhaFJ',
        title: 'Membangun & Menghancurkan',
        subtitle: '.Feast · Album',
        thumbnail: FALLBACK_TRACKS[0].thumbnail,
        type: 'Playlist',
      },
      {
        browseId: 'RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs',
        title: 'Lunar Top 10 Mix',
        subtitle: 'Starfty · Trending',
        thumbnail: FALLBACK_TRACKS[1].thumbnail,
        type: 'Playlist',
      },
    ],
    featuredTracks: FALLBACK_TRACKS,
    trendingBannerTracks: FALLBACK_TRACKS.slice(0, 10),
    sections: [
      {
        id: 'fallback-popular',
        title: 'Popular Picks on Starfty',
        items: FALLBACK_TRACKS.map((data) => ({ kind: 'track' as const, data })),
      },
    ],
    source: 'cache',
  };
}

export async function fetchHomeFeed(): Promise<HomeFeed> {
  const cachedDirect = ytmCache.get<Omit<HomeFeed, 'source'>>('home:feed:v3');
  if (cachedDirect) {
    return { ...cachedDirect, source: 'cache' };
  }

  if (Date.now() < homeFallbackCooldownUntil) {
    return buildFallbackHomeFeed();
  }

  const { data, cached } = await ytmCache.getOrFetch(
    'home:feed:v3',
    TTL.HOME,
    async () => {
      const [
        homeRaw,
        exploreRaw,
        trendingPlaylistsSearch,
        artistAlbumsSearch,
        trendingSongsSearch,
        popularArtistsSearch,
      ] = await Promise.all([
        innertubePost('browse', { browseId: 'FEmusic_home' }).catch(() => null),
        innertubePost('browse', { browseId: 'FEmusic_explore' }).catch(() => null),
        innertubePost('search', {
          query: 'Top Hits Trending Viral Indonesia 2026',
          params: SEARCH_PARAMS.playlists,
        }).catch(() => null),
        innertubePost('search', {
          query: 'Hindia Feast Tulus Nadin Amizah Bernadya',
          params: SEARCH_PARAMS.albums,
        }).catch(() => null),
        innertubePost('search', {
          query: 'Top Hits Indonesia 2026',
          params: SEARCH_PARAMS.songs,
        }).catch(() => null),
        innertubePost('search', {
          query: 'Hindia Feast Tulus Nadin Amizah Mahalini',
          params: SEARCH_PARAMS.artists,
        }).catch(() => null),
      ]);

      const rawSections: HomeSection[] = [];
      const quickPicks: PlaylistSummary[] = [];
      const featuredTracks: Track[] = [];

      const trendingPlaylists: PlaylistSummary[] = extractSearchShelf(trendingPlaylistsSearch)
        .slice(0, 10)
        .map((item) => parseSearchPlaylistItem(item))
        .filter((p): p is PlaylistSummary => p !== null);

      const artistAlbums: AlbumSummary[] = extractSearchShelf(artistAlbumsSearch)
        .slice(0, 10)
        .map((item) => parseSearchAlbumItem(item))
        .filter((a): a is AlbumSummary => a !== null);

      const popularArtists: ArtistSummary[] = extractSearchShelf(popularArtistsSearch)
        .slice(0, 10)
        .map((item) => parseSearchArtistItem(item))
        .filter((a): a is ArtistSummary => a !== null);

      for (const pl of trendingPlaylists.slice(0, 6)) {
        quickPicks.push(pl);
      }

      const parseSectionList = (raw: any, prefix: string) => {
        const list =
          raw?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

        list.forEach((sec: any, idx: number) => {
          const cs = sec?.musicCarouselShelfRenderer;
          if (!cs) return;
          const headerTitle =
            getRunsText(cs.header?.musicCarouselShelfBasicHeaderRenderer?.title).trim() || 'Discover';
          const items: HomeSection['items'] = [];

          for (const entry of cs.contents || []) {
            if (entry.musicResponsiveListItemRenderer) {
              const track = parseResponsiveTrack(entry);
              if (track) {
                items.push({ kind: 'track', data: track });
                if (featuredTracks.length < 16) featuredTracks.push(track);
              }
            } else if (entry.musicTwoRowItemRenderer) {
              const parsed = parseTwoRowItem(entry);
              if (parsed) {
                items.push(parsed);
                if (parsed.kind === 'playlist' && quickPicks.length < 8) {
                  if (!quickPicks.some((q) => q.browseId === parsed.data.browseId)) {
                    quickPicks.push(parsed.data);
                  }
                }
              }
            }
          }

          if (items.length > 0) {
            rawSections.push({
              id: `${prefix}-${idx}`,
              title: headerTitle,
              items,
            });
          }
        });
      };

      parseSectionList(homeRaw, 'home');
      parseSectionList(exploreRaw, 'explore');

      const trendingSongs: Track[] = extractSearchShelf(trendingSongsSearch)
        .slice(0, 12)
        .map((item: any) => parseResponsiveTrack(item))
        .filter((t: Track | null): t is Track => t !== null);

      for (const t of trendingSongs) {
        if (featuredTracks.length < 16 && !featuredTracks.some((x) => x.videoId === t.videoId)) {
          featuredTracks.push(t);
        }
      }

      const trendingBannerTracks: Track[] = [];
      const seenBanner = new Set<string>();
      for (const t of [...trendingSongs, ...featuredTracks]) {
        if (!t?.videoId || seenBanner.has(t.videoId)) continue;
        seenBanner.add(t.videoId);
        trendingBannerTracks.push(t);
        if (trendingBannerTracks.length >= 10) break;
      }

      const sections: HomeSection[] = [];
      if (trendingSongs.length > 0) {
        sections.push({
          id: 'trending-id',
          title: 'Popular Picks on Starfty',
          items: trendingSongs.map((data) => ({ kind: 'track' as const, data })),
        });
      }

      if (trendingPlaylists.length > 0) {
        sections.push({
          id: 'trending-playlists',
          title: 'Trending Playlists on Starfty',
          items: trendingPlaylists.map((data) => ({ kind: 'playlist' as const, data })),
        });
      }

      if (artistAlbums.length > 0) {
        sections.push({
          id: 'artist-albums',
          title: 'Artist Albums on Starfty',
          items: artistAlbums.map((data) => ({ kind: 'album' as const, data })),
        });
      }

      if (popularArtists.length > 0) {
        sections.push({
          id: 'popular-artists',
          title: 'Popular Artists on Starfty',
          items: popularArtists.map((data) => ({ kind: 'artist' as const, data })),
        });
      }

      for (const sec of rawSections) {
        if (!sections.some((s) => s.title.toLowerCase() === sec.title.toLowerCase())) {
          sections.push(sec);
        }
      }

      const cappedQuick = quickPicks.slice(0, 6);
      const evenQuick = cappedQuick.slice(0, cappedQuick.length - (cappedQuick.length % 2));

      return {
        quickPicks: evenQuick,
        featuredTracks,
        trendingBannerTracks,
        sections: sections.slice(0, 10),
      };
    },
    () => Date.now(),
    (res) => res.sections.length > 0 && res.trendingBannerTracks.length > 0
  );

  if (data.sections.length === 0 && data.trendingBannerTracks.length === 0) {
    homeFallbackCooldownUntil = Date.now() + 60_000;
    return buildFallbackHomeFeed();
  }

  return {
    ...data,
    source: cached ? 'cache' : 'ytmusic-innertube',
  };
}

export async function fetchPlaylistOrAlbum(id: string): Promise<PlaylistDetail> {
  const cleanId = id.trim();
  const browseId =
    cleanId.startsWith('VL') || cleanId.startsWith('MPRE') || cleanId.startsWith('RD')
      ? cleanId
      : `VL${cleanId}`;

  const { data } = await ytmCache.getOrFetch(`playlist:${browseId}`, TTL.PLAYLIST, async () => {
    const raw = await innertubePost('browse', { browseId });

    const twoCol = raw?.contents?.twoColumnBrowseResultsRenderer;
    const singleCol = raw?.contents?.singleColumnBrowseResultsRenderer;

    const header =
      twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer ||
      twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicResponsiveHeaderRenderer ||
      raw?.header?.musicDetailHeaderRenderer ||
      raw?.header?.musicResponsiveHeaderRenderer;

    const title = getRunsText(header?.title).trim() || 'Starfty Collection';
    const subtitle = getRunsText(header?.subtitle).trim() || 'Starfty';
    const description =
      getRunsText(header?.description?.musicDescriptionShelfRenderer?.description) ||
      getRunsText(header?.description) ||
      '';
    const creator =
      getRunsText(header?.straplineTextOne).trim() ||
      subtitle.split('•')[0]?.trim() ||
      'Starfty';
    const thumbnail = getBestThumb(header, 544);

    const secondaryContents =
      twoCol?.secondaryContents?.sectionListRenderer?.contents ||
      singleCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ||
      [];

    let rawItems: any[] = [];
    for (const sec of secondaryContents) {
      if (sec.musicPlaylistShelfRenderer?.contents) {
        rawItems = rawItems.concat(sec.musicPlaylistShelfRenderer.contents);
      } else if (sec.musicShelfRenderer?.contents) {
        rawItems = rawItems.concat(sec.musicShelfRenderer.contents);
      }
    }

    const tracks: Track[] = rawItems
      .map((item) => parseResponsiveTrack(item))
      .filter((t): t is Track => t !== null)
      .map((t) => ({
        ...t,
        thumbnail: t.thumbnail || thumbnail,
        album: t.album || (browseId.startsWith('MPRE') ? title : undefined),
        albumId: t.albumId || (browseId.startsWith('MPRE') ? browseId : undefined),
      }));

    const totalSec = tracks.reduce((acc, t) => acc + (t.durationSeconds || 210), 0);

    return {
      id: browseId,
      title,
      subtitle,
      description,
      thumbnail: thumbnail || tracks[0]?.thumbnail || '',
      creator,
      trackCount: tracks.length,
      totalDuration: formatSecondsToDuration(totalSec),
      tracks,
    };
  }, () => Date.now(), (res) => res.tracks.length > 0);

  return data;
}

export async function fetchArtist(browseId: string): Promise<ArtistDetail> {
  const { data } = await ytmCache.getOrFetch(`artist:${browseId}`, TTL.ARTIST, async () => {
    const raw = await innertubePost('browse', { browseId });
    const header =
      raw?.header?.musicImmersiveHeaderRenderer ||
      raw?.header?.musicVisualHeaderRenderer ||
      raw?.header?.musicDetailHeaderRenderer;

    const name = getRunsText(header?.title).trim() || 'Artist';
    const description = getRunsText(header?.description).trim();
    const subscribers =
      getRunsText(header?.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText).trim() ||
      getRunsText(header?.subtitle).trim();
    const thumbnail = getBestThumb(header, 720);

    const sections =
      raw?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const topSongs: Track[] = [];
    const albums: AlbumSummary[] = [];
    const singles: AlbumSummary[] = [];
    const relatedArtists: ArtistSummary[] = [];

    for (const sec of sections) {
      if (sec.musicShelfRenderer) {
        for (const item of sec.musicShelfRenderer.contents || []) {
          const t = parseResponsiveTrack(item);
          if (t) {
            topSongs.push({
              ...t,
              artist: t.artist === 'Starfty' ? name : t.artist,
              artistId: t.artistId || browseId,
            });
          }
        }
      } else if (sec.musicCarouselShelfRenderer) {
        const title = getRunsText(
          sec.musicCarouselShelfRenderer.header?.musicCarouselShelfBasicHeaderRenderer?.title
        ).toLowerCase();

        for (const item of sec.musicCarouselShelfRenderer.contents || []) {
          const parsed = parseTwoRowItem(item);
          if (!parsed) continue;
          if (parsed.kind === 'album') {
            if (title.includes('single')) {
              singles.push({ ...parsed.data, artist: name, type: 'Single' });
            } else {
              albums.push({ ...parsed.data, artist: name, type: 'Album' });
            }
          } else if (parsed.kind === 'artist') {
            relatedArtists.push(parsed.data);
          } else if (parsed.kind === 'track') {
            topSongs.push(parsed.data);
          }
        }
      }
    }

    return {
      browseId,
      name,
      description,
      subscribers,
      thumbnail,
      topSongs: topSongs.slice(0, 15),
      albums: albums.slice(0, 12),
      singles: singles.slice(0, 12),
      relatedArtists: relatedArtists.slice(0, 10),
    };
  });

  return data;
}

export async function fetchUpNextRadio(videoId: string, playlistId?: string): Promise<Track[]> {
  const radioId = playlistId || `RDAMVM${videoId}`;
  const { data } = await ytmCache.getOrFetch(`radio:${videoId}:${radioId}`, TTL.RADIO, async () => {
    const raw = await innertubePost('next', {
      videoId,
      playlistId: radioId,
      isAudioOnly: true,
    });

    const tabs =
      raw?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];
    const queueItems =
      tabs[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];

    const tracks: Track[] = [];
    for (const entry of queueItems) {
      const r = entry?.playlistPanelVideoRenderer;
      if (!r?.videoId) continue;
      const title = getRunsText(r.title).trim();
      const bylineRuns = r.longBylineText?.runs || r.shortBylineText?.runs || [];
      let artist = '';
      let artistId: string | undefined;
      let album: string | undefined;
      let albumId: string | undefined;

      for (const run of bylineRuns) {
        const txt = (run.text ?? '').trim();
        if (!txt || txt === '•' || txt === '·' || txt === '&' || txt === ',') continue;
        const bid = run.navigationEndpoint?.browseEndpoint?.browseId;
        const ptype =
          run.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
        if (ptype === 'MUSIC_PAGE_TYPE_ARTIST' || (bid && bid.startsWith('UC'))) {
          artist = artist ? `${artist}, ${txt}` : txt;
          if (!artistId) artistId = bid;
        } else if (ptype === 'MUSIC_PAGE_TYPE_ALBUM' || (bid && bid.startsWith('MPRE'))) {
          album = txt;
          albumId = bid;
        }
      }

      if (!artist) {
        artist = getRunsText(r.shortBylineText).split('•')[0]?.trim() || 'Starfty';
      }

      const duration = getRunsText(r.lengthText).trim() || '3:30';
      const thumbs = r.thumbnail?.thumbnails || [];
      const thumb =
        upscaleThumbnail(thumbs[thumbs.length - 1]?.url || '', 544) ||
        `https://i.ytimg.com/vi/${r.videoId}/hqdefault.jpg`;

      tracks.push({
        videoId: r.videoId,
        title: title || 'Unknown Track',
        artist,
        artistId,
        album,
        albumId,
        duration,
        durationSeconds: parseDurationToSeconds(duration) || 210,
        thumbnail: thumb,
      });
    }

    return tracks;
  }, () => Date.now(), (res) => res.length > 0);

  return data;
}

async function fetchSyncedLrc(title?: string, artist?: string): Promise<string> {
  if (!title || !artist) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const cleanArtist = artist.split(',')[0]?.trim() || artist.trim();
    const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(title.trim())}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Starfty/1.0' },
      signal: controller.signal,
    });
    if (!res.ok) return '';
    const json = (await res.json()) as { syncedLyrics?: string };
    return typeof json?.syncedLyrics === 'string' ? json.syncedLyrics : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLyrics(
  videoId: string,
  title?: string,
  artist?: string,
  durationSeconds = 210
): Promise<LyricsResult> {
  const cacheKey = `lyrics:${videoId}:${(title || '').toLowerCase()}`;
  const { data } = await ytmCache.getOrFetch(cacheKey, TTL.LYRICS, async () => {
    const [nx, syncedLrc] = await Promise.all([
      innertubePost('next', { videoId, isAudioOnly: true }),
      fetchSyncedLrc(title, artist),
    ]);

    const parsedSynced = parseLrc(syncedLrc);

    const tabs =
      nx?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];
    const lyricsTab = tabs.find(
      (t: any) =>
        t.tabRenderer?.title?.toLowerCase() === 'lyrics' &&
        t.tabRenderer?.endpoint?.browseEndpoint?.browseId
    );
    const browseId = lyricsTab?.tabRenderer?.endpoint?.browseEndpoint?.browseId;

    let lyricsText = '';
    let footer = 'Starfty';

    if (browseId) {
      const lyrRaw = await innertubePost('browse', { browseId });
      const shelf =
        lyrRaw?.contents?.sectionListRenderer?.contents?.[0]?.musicDescriptionShelfRenderer;
      lyricsText = getRunsText(shelf?.description).trim();
      footer = getRunsText(shelf?.footer).trim() || 'Starfty';
    }

    if (!lyricsText && parsedSynced.length > 0) {
      lyricsText = parsedSynced.map((l) => l.text).join('\n');
    }

    const syncedLines =
      parsedSynced.length > 0
        ? parsedSynced
        : lyricsText
        ? estimateTimedLyrics(lyricsText, durationSeconds)
        : [];

    return {
      videoId,
      lyrics: lyricsText,
      syncedLines,
      isTimed: parsedSynced.length > 0,
      source: footer,
      hasLyrics: lyricsText.length > 0 || syncedLines.length > 0,
    };
  });

  return data;
}
