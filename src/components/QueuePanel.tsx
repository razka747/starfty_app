import { ListX, Play, Trash2, X } from 'lucide-react';
import type { Track } from '../types/music';
import { AlbumArt } from './AlbumArt';

interface QueuePanelProps {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  onSelectTrack: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearUpcoming: () => void;
  onClose: () => void;
}

export function QueuePanel({
  currentTrack,
  queue,
  currentIndex,
  onSelectTrack,
  onRemoveFromQueue,
  onClearUpcoming,
  onClose,
}: QueuePanelProps) {
  const upcoming = queue.slice(currentIndex + 1);

  return (
    <aside
      aria-label="Playback Queue"
      className="w-72 xl:w-80 shrink-0 lunar-panel rounded-2xl flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 flex items-center justify-between border-b border-white/[0.06]">
        <h2 className="font-display font-bold text-sm text-[#F0F6FF]">Queue</h2>
        <div className="flex items-center gap-1">
          {upcoming.length > 0 && (
            <button
              type="button"
              onClick={onClearUpcoming}
              aria-label="Clear upcoming queue"
              title="Clear upcoming"
              className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.07] flex items-center gap-1 transition-colors"
            >
              <ListX className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue panel"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.07] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto lunar-scroll p-4 space-y-5">
        {currentTrack && (
          <div>
            <p className="text-xs font-semibold text-[#8FA8C8] mb-2">Now playing</p>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#38BDF8]/10 ring-1 ring-inset ring-[#38BDF8]/25">
              <AlbumArt
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                fallbackVideoId={currentTrack.videoId}
                className="w-11 h-11"
                rounded="lg"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#38BDF8] truncate">{currentTrack.title}</p>
                <p className="text-xs text-[#8FA8C8] truncate">{currentTrack.artist}</p>
              </div>
            </div>
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-[#8FA8C8] mb-2">
            Next up ({upcoming.length})
          </p>
          {upcoming.length === 0 ? (
            <p className="text-xs text-[#8FA8C8]/80 py-4">
              Your queue is empty. Play a song or album to auto-fill Starfty Radio.
            </p>
          ) : (
            <div className="space-y-1">
              {upcoming.map((track, offset) => {
                const actualIndex = currentIndex + 1 + offset;
                return (
                  <div
                    key={`${track.videoId}-${actualIndex}`}
                    className="group flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/[0.05] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(actualIndex)}
                      aria-label={`Play ${track.title} from queue`}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <div className="relative shrink-0">
                        <AlbumArt
                          src={track.thumbnail}
                          alt={track.title}
                          fallbackVideoId={track.videoId}
                          className="w-10 h-10"
                          rounded="lg"
                        />
                        <div className="absolute inset-0 bg-[#040812]/60 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Play className="w-3.5 h-3.5 text-[#F0F6FF] fill-current" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#F0F6FF] truncate">{track.title}</p>
                        <p className="text-xs text-[#8FA8C8] truncate">{track.artist}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFromQueue(actualIndex)}
                      aria-label={`Remove ${track.title} from queue`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
