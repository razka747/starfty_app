import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { Track, UserPlaylist } from '../types/music';
import { AlbumArt } from './AlbumArt';

interface CreatePlaylistModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string) => void;
}

export function CreatePlaylistModal({ open, onClose, onCreate }: CreatePlaylistModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a playlist name.');
      return;
    }
    onCreate(trimmed, description.trim());
    setName('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create playlist"
    >
      <div className="w-full max-w-md rounded-3xl lunar-glass p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Create Playlist</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create playlist dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="playlist-name-input" className="block text-xs font-medium text-[#8FA8C8] mb-1.5">
              Playlist name
            </label>
            <input
              id="playlist-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Moonlight Drive"
              autoFocus
              className="w-full h-11 px-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/60 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15"
            />
            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
          </div>

          <div>
            <label htmlFor="playlist-desc-input" className="block text-xs font-medium text-[#8FA8C8] mb-1.5">
              Description (optional)
            </label>
            <input
              id="playlist-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Late night YouTube Music favorites"
              className="w-full h-11 px-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/60 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[#8FA8C8] hover:text-[#F0F6FF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddToPlaylistModalProps {
  track: Track | null;
  playlists: UserPlaylist[];
  onClose: () => void;
  onSelectPlaylist: (playlistId: string, track: Track) => void;
  onCreateNewAndAdd: (name: string, track: Track) => void;
}

export function AddToPlaylistModal({
  track,
  playlists,
  onClose,
  onSelectPlaylist,
  onCreateNewAndAdd,
}: AddToPlaylistModalProps) {
  const [quickName, setQuickName] = useState('');

  if (!track) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add to playlist"
    >
      <div className="w-full max-w-md rounded-3xl lunar-glass p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Add to Playlist</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add to playlist dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#050B18]/80 border border-white/[0.08]">
          <AlbumArt
            src={track.thumbnail}
            alt={track.title}
            fallbackVideoId={track.videoId}
            className="w-10 h-10"
            rounded="md"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F0F6FF] truncate">{track.title}</p>
            <p className="text-xs text-[#8FA8C8] truncate">{track.artist}</p>
          </div>
        </div>

        <div className="max-h-56 overflow-y-auto lunar-scroll space-y-1">
          {playlists.map((pl) => {
            const exists = pl.tracks.some((t) => t.videoId === track.videoId);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  onSelectPlaylist(pl.id, track);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.07] text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F0F6FF] truncate">{pl.name}</p>
                  <p className="text-xs text-[#8FA8C8]">{pl.tracks.length} tracks</p>
                </div>
                {exists ? (
                  <Check className="w-4 h-4 text-[#38BDF8] shrink-0" />
                ) : (
                  <Plus className="w-4 h-4 text-[#8FA8C8] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickName.trim()) return;
            onCreateNewAndAdd(quickName.trim(), track);
            setQuickName('');
            onClose();
          }}
          className="flex gap-2 pt-2 border-t border-white/[0.08]"
        >
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="Or new playlist name..."
            aria-label="New playlist name"
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-xs text-[#F0F6FF] placeholder:text-[#8FA8C8]/60 focus:outline-none focus:border-[#38BDF8]"
          />
          <button
            type="submit"
            className="px-4 h-10 rounded-xl bg-[#38BDF8] text-[#040812] text-xs font-bold hover:bg-[#7DD3FC] transition-colors whitespace-nowrap"
          >
            Create & Add
          </button>
        </form>
      </div>
    </div>
  );
}
