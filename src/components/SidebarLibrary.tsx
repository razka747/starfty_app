import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Heart,
  Library,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  Search,
} from 'lucide-react';
import type { ArtistSummary, PlaylistSummary, UserPlaylist } from '../types/music';
import { AlbumArt } from './AlbumArt';

export type LibraryFilter = 'all' | 'playlists' | 'artists';

interface SidebarLibraryProps {
  userPlaylists: UserPlaylist[];
  savedPlaylists: PlaylistSummary[];
  followedArtists: ArtistSummary[];
  likedCount: number;
  activeViewKey: string;
  onOpenLiked: () => void;
  onOpenUserPlaylist: (id: string) => void;
  onOpenSavedPlaylist: (browseId: string) => void;
  onOpenArtist: (browseId: string) => void;
  onCreatePlaylist: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

export function SidebarLibrary({
  userPlaylists,
  savedPlaylists,
  followedArtists,
  likedCount,
  activeViewKey,
  onOpenLiked,
  onOpenUserPlaylist,
  onOpenSavedPlaylist,
  onOpenArtist,
  onCreatePlaylist,
  isExpanded,
  onToggleExpand,
}: SidebarLibraryProps) {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [libQuery, setLibQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [sortMode, setSortMode] = useState<'recents' | 'alpha'>('recents');

  const filteredUserPlaylists = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    const list = userPlaylists.filter((p) => !q || p.name.toLowerCase().includes(q));
    return sortMode === 'alpha'
      ? [...list].sort((a, b) => a.name.localeCompare(b.name))
      : list;
  }, [userPlaylists, libQuery, sortMode]);

  const filteredSaved = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    const list = savedPlaylists.filter((p) => !q || p.title.toLowerCase().includes(q));
    return sortMode === 'alpha'
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list;
  }, [savedPlaylists, libQuery, sortMode]);

  const filteredArtists = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    const list = followedArtists.filter((a) => !q || a.name.toLowerCase().includes(q));
    return sortMode === 'alpha'
      ? [...list].sort((a, b) => a.name.localeCompare(b.name))
      : list;
  }, [followedArtists, libQuery, sortMode]);

  const showPlaylists = filter === 'all' || filter === 'playlists';
  const showArtists = filter === 'all' || filter === 'artists';

  return (
    <aside
      aria-label="Your Library"
      className={`flex flex-col lunar-panel rounded-2xl overflow-hidden shrink-0 transition-[width] duration-200 ease-out w-full h-full md:h-auto ${
        isExpanded ? 'md:w-80 lg:w-96' : 'md:w-64 lg:w-72'
      }`}
    >
      {/* Library Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label="Your Library"
          className="flex items-center gap-2 text-[#9FB8D9] hover:text-[#F0F6FF] transition-colors font-display font-bold text-sm"
        >
          <Library className="w-[18px] h-[18px] text-[#38BDF8]" />
          <span>Your Library</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Create new playlist"
            title="Create playlist"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Collapse library sidebar' : 'Expand library sidebar'}
            className="w-8 h-8 rounded-full hidden lg:flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Unified Segmented Filter Tabs */}
      <div className="px-4 py-1.5">
        <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#050B18]/75 border border-white/[0.06] w-full">
          {(['all', 'playlists', 'artists'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                filter === tab
                  ? 'bg-[#F0F6FF] text-[#040812] shadow-sm'
                  : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
              }`}
            >
              {tab === 'all' ? 'All' : tab === 'playlists' ? 'Playlists' : 'Artists'}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Search + Sort Row */}
      <div className="px-4 py-1.5 flex items-center justify-between gap-2">
        {showSearch ? (
          <div className="flex-1 flex items-center relative">
            <Search className="w-3.5 h-3.5 text-[#8FA8C8] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={libQuery}
              onChange={(e) => setLibQuery(e.target.value)}
              placeholder="Search in library"
              aria-label="Filter library items"
              autoFocus
              className="w-full h-7 pl-8 pr-2 rounded-lg bg-[#050B18]/80 border border-white/[0.1] text-xs text-[#F0F6FF] placeholder:text-[#8FA8C8]/70 focus:outline-none focus:border-[#38BDF8]"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            aria-label="Search inside Your Library"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.07] transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setSortMode((m) => (m === 'recents' ? 'alpha' : 'recents'))}
          aria-label={`Sort library by ${sortMode === 'recents' ? 'alphabetical' : 'recents'}`}
          className="flex items-center gap-1.5 text-xs text-[#8FA8C8] hover:text-[#F0F6FF] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{sortMode === 'recents' ? 'Recents' : 'A-Z'}</span>
          <ArrowUpDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Library Items */}
      <div className="flex-1 overflow-y-auto lunar-scroll px-2 py-2 space-y-0.5">
        {/* Pinned Liked Songs */}
        {showPlaylists && (!libQuery || 'liked songs'.includes(libQuery.toLowerCase())) && (
          <button
            type="button"
            onClick={onOpenLiked}
            className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
              activeViewKey === 'liked'
                ? 'bg-[#38BDF8]/12 ring-1 ring-inset ring-[#38BDF8]/25 text-[#F0F6FF]'
                : 'hover:bg-white/[0.05] text-[#F0F6FF]'
            }`}
          >
            <div className="w-11 h-11 rounded-lg shrink-0 bg-gradient-to-br from-[#2563EB] via-[#38BDF8] to-[#BAE6FD] flex items-center justify-center shadow-[0_6px_18px_rgba(56,189,248,0.25)]">
              <Heart className="w-5 h-5 text-[#040812] fill-[#040812]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">Liked Songs</p>
              <div className="flex items-center gap-1.5 text-xs text-[#8FA8C8] mt-0.5">
                <Pin className="w-3 h-3 text-[#38BDF8] fill-[#38BDF8] shrink-0" />
                <span className="truncate font-mono-tabular">
                  Playlist · {likedCount} {likedCount === 1 ? 'song' : 'songs'}
                </span>
              </div>
            </div>
          </button>
        )}

        {/* User Created Playlists */}
        {showPlaylists &&
          filteredUserPlaylists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenUserPlaylist(pl.id)}
              className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                activeViewKey === `user-pl:${pl.id}`
                  ? 'bg-[#38BDF8]/12 ring-1 ring-inset ring-[#38BDF8]/25 text-[#F0F6FF]'
                  : 'hover:bg-white/[0.05] text-[#F0F6FF]'
              }`}
            >
              <AlbumArt
                src={pl.thumbnail || pl.tracks[0]?.thumbnail}
                alt={pl.name}
                fallbackVideoId={pl.tracks[0]?.videoId}
                className="w-11 h-11"
                rounded="lg"
                variant="lunar"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{pl.name}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">
                  Playlist · {pl.creator} · {pl.tracks.length}
                </p>
              </div>
            </button>
          ))}

        {/* Saved YouTube Music Playlists */}
        {showPlaylists &&
          filteredSaved.map((pl) => (
            <button
              key={pl.browseId}
              type="button"
              onClick={() => onOpenSavedPlaylist(pl.browseId)}
              className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                activeViewKey === `ytm-pl:${pl.browseId}`
                  ? 'bg-[#38BDF8]/12 ring-1 ring-inset ring-[#38BDF8]/25 text-[#F0F6FF]'
                  : 'hover:bg-white/[0.05] text-[#F0F6FF]'
              }`}
            >
              <AlbumArt src={pl.thumbnail} alt={pl.title} className="w-11 h-11" rounded="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{pl.title}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">
                  {pl.type} · {pl.subtitle}
                </p>
              </div>
            </button>
          ))}

        {/* Followed Artists */}
        {showArtists &&
          filteredArtists.map((ar) => (
            <button
              key={ar.browseId}
              type="button"
              onClick={() => onOpenArtist(ar.browseId)}
              className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                activeViewKey === `artist:${ar.browseId}`
                  ? 'bg-[#38BDF8]/12 ring-1 ring-inset ring-[#38BDF8]/25 text-[#F0F6FF]'
                  : 'hover:bg-white/[0.05] text-[#F0F6FF]'
              }`}
            >
              <AlbumArt
                src={ar.thumbnail}
                alt={ar.name}
                className="w-11 h-11"
                rounded="full"
                variant="artist"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{ar.name}</p>
                <p className="text-xs text-[#8FA8C8] truncate mt-0.5">Artist</p>
              </div>
            </button>
          ))}

        {filteredUserPlaylists.length === 0 &&
          filteredSaved.length === 0 &&
          filteredArtists.length === 0 &&
          libQuery.trim() !== '' && (
            <div className="px-3 py-6 text-center">
              <p className="text-xs text-[#8FA8C8]">No matching library items found.</p>
            </div>
          )}
      </div>
    </aside>
  );
}
