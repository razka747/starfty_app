import { useState } from 'react';
import { ArrowUpRight, Play, Search, X } from 'lucide-react';
import type { SearchResults, Track } from '../types/music';
import { AlbumArt } from './AlbumArt';
import { TrackRow } from './TrackRow';

interface SearchViewProps {
  query: string;
  results: SearchResults | null;
  loading: boolean;
  error: string | null;
  currentVideoId?: string;
  isPlaying: boolean;
  likedIds: Set<string>;
  onQueryChange: (q: string) => void;
  onQuickSearch: (q: string) => void;
  onClearSearch: () => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenPlaylist: (browseId: string) => void;
  onOpenArtist: (browseId: string) => void;
}

type SearchFilter = 'all' | 'songs' | 'albums' | 'artists' | 'playlists';

const SUGGESTED_QUERIES = [
  '.Feast Nina',
  'Hindia Secukupnya',
  'Nadin Amizah',
  'Daniel Caesar',
  'Lana Del Rey',
  'Lo-fi Beats',
];

const MOOD_CATEGORIES = [
  {
    title: 'Midnight Lunar',
    subtitle: 'Dreamy & late night vibes',
    query: 'late night chill indie',
    accent: 'from-[#1E3A8A]/90 via-[#152B65]/80 to-[#091224]',
    orb: 'bg-[#38BDF8]/25',
  },
  {
    title: 'Indo Indie',
    subtitle: 'Feast, Hindia, Nadin Amizah',
    query: 'Hindia Feast Nadin Amizah',
    accent: 'from-[#0369A1]/90 via-[#0C4A6E]/75 to-[#081224]',
    orb: 'bg-[#7DD3FC]/25',
  },
  {
    title: 'Deep Focus',
    subtitle: 'Instrumental & lo-fi beats',
    query: 'lofi study beats focus',
    accent: 'from-[#1D4ED8]/85 via-[#17368A]/75 to-[#071021]',
    orb: 'bg-[#60A5FA]/25',
  },
  {
    title: 'Galau Malam',
    subtitle: 'Emotional acoustic ballads',
    query: 'lagu galau indonesia 2026',
    accent: 'from-[#1E40AF]/85 via-[#142763]/75 to-[#070E1F]',
    orb: 'bg-[#93C5FD]/25',
  },
  {
    title: 'R&B & Soul',
    subtitle: 'Smooth nocturnal grooves',
    query: 'Daniel Caesar Frank Ocean R&B',
    accent: 'from-[#0284C7]/90 via-[#075985]/75 to-[#091529]',
    orb: 'bg-[#38BDF8]/30',
  },
  {
    title: 'City Pop',
    subtitle: 'Retro Tokyo night drive',
    query: 'Japanese city pop night drive',
    accent: 'from-[#2563EB]/85 via-[#1D4094]/75 to-[#081020]',
    orb: 'bg-[#BAE6FD]/25',
  },
  {
    title: 'Acoustic Sessions',
    subtitle: 'Stripped back & intimate',
    query: 'acoustic chill sessions',
    accent: 'from-[#0F4C81]/90 via-[#0B355C]/75 to-[#070E1C]',
    orb: 'bg-[#60A5FA]/20',
  },
  {
    title: 'Top Global Charts',
    subtitle: 'Trending across Starfty',
    query: 'Top Global Songs 2026',
    accent: 'from-[#0E7490]/90 via-[#155E75]/75 to-[#081224]',
    orb: 'bg-[#38BDF8]/30',
  },
];

export function SearchView({
  query,
  results,
  loading,
  error,
  currentVideoId,
  isPlaying,
  likedIds,
  onQueryChange,
  onQuickSearch,
  onClearSearch,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenPlaylist,
  onOpenArtist,
}: SearchViewProps) {
  const [filter, setFilter] = useState<SearchFilter>('all');

  if (!query.trim()) {
    return (
      <div className="p-4 sm:p-6 space-y-7 pb-10">
        <div className="space-y-3.5">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#F0F6FF]">
              Search &amp; Browse
            </h1>
            <p className="text-sm text-[#8FA8C8] mt-1">
              Find songs, albums, and artists, or explore curated Starfty moods under a lunar sky.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) onQuickSearch(query.trim());
            }}
            className="relative max-w-xl flex items-center"
          >
            <Search className="w-4 h-4 text-[#8FA8C8] absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="What do you want to listen to?"
              aria-label="Search songs, artists, and moods"
              className="w-full h-11 pl-11 pr-10 rounded-full bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/75 focus:outline-none focus:bg-[#0D1A33] focus:border-[#38BDF8]/60 focus:ring-2 focus:ring-[#38BDF8]/15 transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search input"
                className="absolute right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>

        <section aria-label="Quick searches" className="space-y-3">
          <h2 className="font-display font-semibold text-xs uppercase tracking-wider text-[#8FA8C8]">
            Quick searches
          </h2>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => onQuickSearch(sq)}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.11] ring-1 ring-inset ring-white/[0.07] text-xs sm:text-sm font-medium text-[#F0F6FF] flex items-center gap-2 transition-colors whitespace-nowrap active:scale-[0.98]"
              >
                <Search className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>{sq}</span>
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Browse Moods and Genres" className="space-y-3.5">
          <h2 className="font-display font-bold text-lg sm:text-xl text-[#F0F6FF] tracking-tight">
            Browse Moods &amp; Genres
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {MOOD_CATEGORIES.map((cat) => (
              <button
                key={cat.title}
                type="button"
                onClick={() => onQuickSearch(cat.query)}
                className={`group relative h-36 p-5 rounded-2xl bg-gradient-to-br ${cat.accent} ring-1 ring-inset ring-white/[0.1] hover:ring-[#38BDF8]/45 text-left flex flex-col justify-between overflow-hidden transition-all duration-200 active:scale-[0.985] shadow-[0_14px_32px_-16px_rgba(2,6,23,0.75)]`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-8 -bottom-8 w-28 h-28 rounded-full ${cat.orb} blur-2xl group-hover:scale-125 transition-transform duration-300`}
                />
                <div className="relative z-10">
                  <h3 className="font-display font-extrabold text-lg text-[#F0F6FF] group-hover:text-[#BAE6FD] transition-colors tracking-tight">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-[#BAE6FD]/80 mt-1">{cat.subtitle}</p>
                </div>
                <span className="relative z-10 inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8] opacity-85 group-hover:opacity-100">
                  <span>Explore tracks</span>
                  <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 space-y-5">
        <div className="h-9 w-72 rounded-xl bg-white/[0.05] animate-pulse" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm text-[#F0F6FF]">{error}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onQuickSearch(query)}
            className="min-h-[40px] px-4 py-2 rounded-full bg-[#38BDF8] text-[#040812] text-xs font-semibold"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={onClearSearch}
            className="min-h-[40px] px-4 py-2 rounded-full bg-white/[0.06] text-[#F0F6FF] text-xs font-semibold"
          >
            Browse moods
          </button>
        </div>
      </div>
    );
  }

  if (!results) return null;

  const topSong = results.songs[0];

  return (
    <div className="p-4 sm:p-6 space-y-6 pb-10">
      {/* Segmented Filter Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="overflow-x-auto no-scrollbar">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#050B18]/75 border border-white/[0.06]"
            role="tablist"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'songs', label: `Songs (${results.songs.length})` },
                { id: 'artists', label: `Artists (${results.artists.length})` },
                { id: 'albums', label: `Albums (${results.albums.length})` },
                { id: 'playlists', label: `Playlists (${results.playlists.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                onClick={() => setFilter(t.id)}
                className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                  filter === t.id
                    ? 'bg-[#F0F6FF] text-[#040812] shadow-sm'
                    : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#8FA8C8]">
            {results.cached ? 'Served from cache' : 'Fetched on Starfty'}
          </span>
          <button
            type="button"
            onClick={onClearSearch}
            className="min-h-[34px] px-3.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-[#93C5FD] transition-colors whitespace-nowrap"
          >
            Browse moods
          </button>
        </div>
      </div>

      {/* Top Result + Songs Split */}
      {(filter === 'all' || filter === 'songs') && (
        <div className={`grid gap-6 ${filter === 'all' && topSong ? 'lg:grid-cols-[320px_1fr]' : ''}`}>
          {filter === 'all' && topSong && (
            <section aria-label="Top result" className="space-y-3">
              <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Top result</h2>
              <div className="group relative p-5 rounded-2xl lunar-tile ring-1 ring-inset ring-white/[0.07] space-y-4">
                <AlbumArt
                  src={topSong.thumbnail}
                  alt={topSong.title}
                  fallbackVideoId={topSong.videoId}
                  className="w-24 h-24 shadow-[0_12px_32px_rgba(2,6,23,0.7)]"
                  rounded="xl"
                />
                <div className="pr-14 min-w-0">
                  <button
                    type="button"
                    onClick={() => onPlayTrack(topSong, results.songs)}
                    className="font-display font-extrabold text-xl sm:text-2xl text-[#F0F6FF] hover:underline text-left block truncate max-w-full tracking-tight"
                  >
                    {topSong.title}
                  </button>
                  <p className="text-xs text-[#8FA8C8] mt-1 truncate">
                    Song · {topSong.artist} · {topSong.duration}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayTrack(topSong, results.songs)}
                  aria-label={`Play top result ${topSong.title}`}
                  className="absolute right-5 bottom-5 w-11 h-11 rounded-full bg-[#38BDF8] text-[#040812] flex items-center justify-center shadow-[0_8px_24px_rgba(56,189,248,0.45)] opacity-95 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-all"
                >
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </button>
              </div>
            </section>
          )}

          <section aria-label="Songs" className="space-y-3 min-w-0">
            <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Songs</h2>
            {results.songs.length === 0 ? (
              <p className="text-sm text-[#8FA8C8]">No songs matched &ldquo;{results.query}&rdquo;.</p>
            ) : (
              <div className="space-y-0.5">
                {(filter === 'all' ? results.songs.slice(0, 6) : results.songs).map((track, idx) => (
                  <TrackRow
                    key={`${track.videoId}-${idx}`}
                    track={track}
                    index={idx}
                    isCurrent={track.videoId === currentVideoId}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(track.videoId)}
                    showAlbum={filter === 'songs'}
                    onPlay={() => onPlayTrack(track, results.songs)}
                    onToggleLike={() => onToggleLike(track)}
                    onAddToQueue={() => onAddToQueue(track)}
                    onAddToPlaylist={() => onAddToPlaylist(track)}
                    onOpenArtist={track.artistId ? () => onOpenArtist(track.artistId!) : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Artists */}
      {(filter === 'all' || filter === 'artists') && results.artists.length > 0 && (
        <section aria-label="Artists" className="space-y-3">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {results.artists.slice(0, filter === 'artists' ? 12 : 5).map((artist) => (
              <button
                key={artist.browseId}
                type="button"
                onClick={() => onOpenArtist(artist.browseId)}
                className="group p-3 rounded-2xl lunar-tile text-left"
              >
                <div className="overflow-hidden rounded-full mb-3">
                  <AlbumArt
                    src={artist.thumbnail}
                    alt={artist.name}
                    className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                    rounded="full"
                    variant="artist"
                  />
                </div>
                <p className="text-sm font-semibold text-[#F0F6FF] truncate">{artist.name}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">
                  {artist.subscribers || 'Artist'}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Albums */}
      {(filter === 'all' || filter === 'albums') && results.albums.length > 0 && (
        <section aria-label="Albums" className="space-y-3">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {results.albums.slice(0, filter === 'albums' ? 15 : 5).map((album) => (
              <button
                key={album.browseId}
                type="button"
                onClick={() => onOpenPlaylist(album.browseId)}
                className="group p-3 rounded-2xl lunar-tile text-left"
              >
                <div className="overflow-hidden rounded-xl mb-3">
                  <AlbumArt
                    src={album.thumbnail}
                    alt={album.title}
                    className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                    rounded="lg"
                  />
                </div>
                <p className="text-sm font-semibold text-[#F0F6FF] truncate">{album.title}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">
                  {album.year ? `${album.year} · ` : ''}
                  {album.artist}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Playlists */}
      {(filter === 'all' || filter === 'playlists') && results.playlists.length > 0 && (
        <section aria-label="Playlists" className="space-y-3">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Playlists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {results.playlists.slice(0, filter === 'playlists' ? 15 : 5).map((pl) => (
              <button
                key={pl.browseId}
                type="button"
                onClick={() => onOpenPlaylist(pl.browseId)}
                className="group p-3 rounded-2xl lunar-tile text-left"
              >
                <div className="overflow-hidden rounded-xl mb-3">
                  <AlbumArt
                    src={pl.thumbnail}
                    alt={pl.title}
                    className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                    rounded="lg"
                  />
                </div>
                <p className="text-sm font-semibold text-[#F0F6FF] truncate">{pl.title}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">{pl.subtitle}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
