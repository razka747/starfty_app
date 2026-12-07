import { Check, Play, UserPlus } from 'lucide-react';
import type { ArtistDetail, Track } from '../types/music';
import { getImageSrc } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';
import { TrackRow } from './TrackRow';

interface ArtistViewProps {
  artist: ArtistDetail | null;
  loading: boolean;
  error: string | null;
  isFollowed: boolean;
  currentVideoId?: string;
  isPlaying: boolean;
  likedIds: Set<string>;
  onToggleFollow: () => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenAlbum: (browseId: string) => void;
  onOpenArtist: (browseId: string) => void;
}

export function ArtistView({
  artist,
  loading,
  error,
  isFollowed,
  currentVideoId,
  isPlaying,
  likedIds,
  onToggleFollow,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenAlbum,
  onOpenArtist,
}: ArtistViewProps) {
  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-48 rounded-2xl bg-white/[0.05] animate-pulse" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 rounded-xl bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !artist) {
    return (
      <div className="p-10 text-center">
        <p className="text-sm text-[#8FA8C8]">{error || 'Artist not found.'}</p>
      </div>
    );
  }

  const backdropSrc = artist.thumbnail ? getImageSrc(artist.thumbnail) : '';

  return (
    <div className="pb-10">
      {/* Hero Banner with Ambient Backdrop */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#1A3566]/75 via-[#0E1E3B]/55 to-transparent px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
        {backdropSrc && (
          <img
            src={backdropSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20 scale-115 blur-2xl pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0B1428]/55 to-[#0B1324]"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end gap-6">
          <AlbumArt
            src={artist.thumbnail}
            alt={artist.name}
            className="w-36 h-36 md:w-44 md:h-44 shadow-[0_24px_56px_rgba(2,6,23,0.75)] ring-2 ring-white/[0.15]"
            rounded="full"
            variant="artist"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
              Verified Starfty Artist
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl md:text-5xl text-[#F0F6FF] tracking-tight break-words">
              {artist.name}
            </h1>
            {artist.subscribers && (
              <p className="text-sm text-[#BAE6FD]">{artist.subscribers}</p>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          disabled={artist.topSongs.length === 0}
          onClick={() => artist.topSongs[0] && onPlayTrack(artist.topSongs[0], artist.topSongs)}
          className="px-6 py-2.5 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] font-display font-bold text-sm flex items-center gap-2 disabled:opacity-40 transition-all shadow-[0_8px_24px_rgba(56,189,248,0.3)] active:scale-95"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Play Top Songs</span>
        </button>

        <button
          type="button"
          onClick={onToggleFollow}
          className={`px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-colors ${
            isFollowed
              ? 'bg-[#38BDF8]/15 ring-1 ring-[#38BDF8]/50 text-[#38BDF8]'
              : 'bg-white/[0.06] ring-1 ring-white/[0.1] text-[#F0F6FF] hover:bg-white/[0.12]'
          }`}
        >
          {isFollowed ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          <span>{isFollowed ? 'Following' : 'Follow'}</span>
        </button>
      </div>

      <div className="px-4 sm:px-6 space-y-8">
        {/* Popular Tracks */}
        {artist.topSongs.length > 0 && (
          <section aria-label="Popular tracks" className="space-y-3">
            <h2 className="font-display font-bold text-xl text-[#F0F6FF] tracking-tight">Popular</h2>
            <div className="space-y-0.5">
              {artist.topSongs.map((track, idx) => (
                <TrackRow
                  key={`${track.videoId}-${idx}`}
                  track={track}
                  index={idx}
                  isCurrent={track.videoId === currentVideoId}
                  isPlaying={isPlaying}
                  isLiked={likedIds.has(track.videoId)}
                  onPlay={() => onPlayTrack(track, artist.topSongs)}
                  onToggleLike={() => onToggleLike(track)}
                  onAddToQueue={() => onAddToQueue(track)}
                  onAddToPlaylist={() => onAddToPlaylist(track)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Albums & Singles */}
        {(artist.albums.length > 0 || artist.singles.length > 0) && (
          <section aria-label="Discography" className="space-y-3">
            <h2 className="font-display font-bold text-xl text-[#F0F6FF] tracking-tight">Discography</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {[...artist.albums, ...artist.singles].slice(0, 10).map((al) => (
                <button
                  key={al.browseId}
                  type="button"
                  onClick={() => onOpenAlbum(al.browseId)}
                  className="group p-3 rounded-2xl lunar-tile text-left"
                >
                  <div className="overflow-hidden rounded-xl mb-3">
                    <AlbumArt
                      src={al.thumbnail}
                      alt={al.title}
                      className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                      rounded="lg"
                    />
                  </div>
                  <p className="text-sm font-semibold text-[#F0F6FF] truncate">{al.title}</p>
                  <p className="text-xs text-[#8FA8C8] truncate mt-0.5">
                    {al.year ? `${al.year} · ` : ''}
                    {al.type || 'Release'}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Related Artists */}
        {artist.relatedArtists.length > 0 && (
          <section aria-label="Fans also like" className="space-y-3">
            <h2 className="font-display font-bold text-xl text-[#F0F6FF] tracking-tight">Fans also like</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {artist.relatedArtists.slice(0, 5).map((rel) => (
                <button
                  key={rel.browseId}
                  type="button"
                  onClick={() => onOpenArtist(rel.browseId)}
                  className="group p-3 rounded-2xl lunar-tile text-left"
                >
                  <div className="overflow-hidden rounded-full mb-3">
                    <AlbumArt
                      src={rel.thumbnail}
                      alt={rel.name}
                      className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                      rounded="full"
                      variant="artist"
                    />
                  </div>
                  <p className="text-sm font-semibold text-[#F0F6FF] truncate">{rel.name}</p>
                  <p className="text-xs text-[#8FA8C8] truncate mt-0.5">Artist</p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
