import { Check, ListPlus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import type { Track } from '../types/music';
import { AlbumArt } from './AlbumArt';

interface TrackRowProps {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  showAlbum?: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onAddToQueue: () => void;
  onAddToPlaylist: () => void;
  onOpenArtist?: () => void;
  onRemoveFromPlaylist?: () => void;
}

export function TrackRow({
  track,
  index,
  isCurrent,
  isPlaying,
  isLiked,
  showAlbum = true,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenArtist,
  onRemoveFromPlaylist,
}: TrackRowProps) {
  return (
    <div
      className={`group grid items-center gap-2.5 sm:gap-3 px-2.5 sm:px-3 py-2 rounded-xl transition-colors duration-150 ${
        showAlbum
          ? 'grid-cols-[24px_minmax(0,1fr)_auto] md:grid-cols-[28px_minmax(0,1.6fr)_minmax(0,1fr)_auto]'
          : 'grid-cols-[24px_minmax(0,1fr)_auto] sm:grid-cols-[28px_minmax(0,1fr)_auto]'
      } ${
        isCurrent
          ? 'bg-[#38BDF8]/12 ring-1 ring-inset ring-[#38BDF8]/25'
          : 'hover:bg-white/[0.055]'
      }`}
    >
      {/* Track index / hover play */}
      <div className="flex items-center justify-center w-6 sm:w-7">
        <span
          className={`text-xs font-mono-tabular group-hover:hidden ${
            isCurrent ? 'text-[#38BDF8] font-semibold' : 'text-[#8FA8C8]'
          }`}
        >
          {isCurrent && isPlaying ? '▶' : index + 1}
        </span>
        <button
          type="button"
          onClick={onPlay}
          aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="hidden group-hover:flex w-7 h-7 items-center justify-center rounded-full text-[#F0F6FF] hover:text-[#38BDF8]"
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Artwork + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <AlbumArt
          src={track.thumbnail}
          alt={track.title}
          fallbackVideoId={track.videoId}
          className="w-10 h-10"
          rounded="md"
        />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onPlay}
            className={`block text-left text-sm font-medium truncate max-w-full hover:underline ${
              isCurrent ? 'text-[#38BDF8]' : 'text-[#F0F6FF]'
            }`}
          >
            {track.title}
          </button>
          {onOpenArtist && track.artistId ? (
            <button
              type="button"
              onClick={onOpenArtist}
              className="block text-left text-xs text-[#8FA8C8] hover:text-[#F0F6FF] hover:underline truncate max-w-full"
            >
              {track.artist}
            </button>
          ) : (
            <p className="text-xs text-[#8FA8C8] truncate">{track.artist}</p>
          )}
        </div>
      </div>

      {/* Album */}
      {showAlbum && (
        <div className="hidden md:block min-w-0">
          <p className="text-xs text-[#8FA8C8] truncate">{track.album || 'Starfty'}</p>
        </div>
      )}

      {/* Actions + Duration */}
      <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-opacity ${
            isLiked
              ? 'text-[#38BDF8] opacity-100'
              : 'text-[#8FA8C8] hover:text-[#F0F6FF] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          {isLiked ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onAddToQueue}
          aria-label={`Add ${track.title} to queue`}
          title="Add to queue"
          className="w-7 h-7 rounded-full hidden sm:flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
        >
          <ListPlus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onAddToPlaylist}
          aria-label={`Add ${track.title} to playlist`}
          title="Add to playlist"
          className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity whitespace-nowrap"
        >
          + Playlist
        </button>

        {onRemoveFromPlaylist && (
          <button
            type="button"
            onClick={onRemoveFromPlaylist}
            aria-label={`Remove ${track.title} from playlist`}
            title="Remove"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-rose-400 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}

        <span className="text-xs font-mono-tabular text-[#8FA8C8] w-10 text-right shrink-0">
          {track.duration}
        </span>
      </div>
    </div>
  );
}
