import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { LyricsResult, RepeatMode, Track } from '../types/music';
import { getActiveLyricIndex } from '../utils/lyricsSync';
import { formatPlaybackTime } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';

interface MobilePlayerSheetProps {
  open: boolean;
  track: Track | null;
  queue: Track[];
  currentIndex: number;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  backgroundKeepAlive: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onToggleBackgroundKeepAlive: () => void;
  onOpenArtist: (artistId?: string, artistName?: string) => void;
  onOpenTheater: () => void;
  onOpenFullLyrics: () => void;
  onSelectQueueTrack: (index: number) => void;
  onRemoveQueueTrack: (index: number) => void;
}

export function MobilePlayerSheet({
  open,
  track,
  queue,
  currentIndex,
  lyrics,
  lyricsLoading,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  isLiked,
  backgroundKeepAlive,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onAddToPlaylist,
  onToggleBackgroundKeepAlive,
  onOpenArtist,
  onOpenTheater,
  onOpenFullLyrics,
  onSelectQueueTrack,
  onRemoveQueueTrack,
}: MobilePlayerSheetProps) {
  const [activeTab, setActiveTab] = useState<'player' | 'lyrics' | 'queue'>('player');
  const [copied, setCopied] = useState(false);

  if (!open || !track) return null;

  const safeDuration = duration > 0 ? duration : track.durationSeconds || 210;
  const progressPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));
  const lines = lyrics?.syncedLines ?? [];
  const activeLyricIdx = getActiveLyricIndex(lines, currentTime);
  const upcoming = queue.slice(currentIndex + 1);

  const handleShare = () => {
    const shareUrl = `https://music.youtube.com/watch?v=${track.videoId}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing ${track.title}`}
      className="fixed inset-0 z-50 md:hidden bg-gradient-to-b from-[#173061] via-[#0A1326] to-[#040812] flex flex-col overflow-hidden"
    >
      {/* Drag Handle Affordance */}
      <div className="pt-2.5 flex justify-center shrink-0" aria-hidden="true">
        <span className="w-10 h-1 rounded-full bg-white/25" />
      </div>

      {/* Top Drag / Sheet Bar */}
      <div className="px-4 pt-1 pb-2 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mobile player"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#F0F6FF] hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="min-w-0 text-center flex-1">
          <p className="text-[11px] font-semibold text-[#BAE6FD] truncate">
            {track.album || 'Playing on Starfty'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenTheater();
          }}
          aria-label="Open video theater mode"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#F0F6FF] hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switcher: Player / Lyrics / Queue */}
      <div className="px-4 pb-2 flex items-center justify-center gap-1.5 shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#040812]/55 backdrop-blur-md border border-white/[0.08]">
          {(
            [
              { id: 'player', label: 'Pemutar' },
              { id: 'lyrics', label: 'Lirik' },
              { id: 'queue', label: `Antrean (${upcoming.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#38BDF8] text-[#040812]'
                  : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 flex flex-col justify-between gap-4 lunar-scroll">
        {activeTab === 'player' && (
          <>
            {/* Centered Artwork + Live Equalizer */}
            <div className="flex-1 flex flex-col items-center justify-center py-2">
              <div className="relative w-full max-w-[290px] aspect-square">
                <AlbumArt
                  src={track.thumbnail}
                  alt={track.title}
                  fallbackVideoId={track.videoId}
                  className={`w-full h-full shadow-[0_28px_70px_rgba(2,6,23,0.9)] ring-1 ring-white/[0.1] transition-transform duration-300 ${
                    isPlaying ? 'scale-100' : 'scale-[0.95]'
                  }`}
                  rounded="xl"
                />
                {isPlaying && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-3 right-3 flex items-end gap-1 h-5 px-2 py-1 rounded-lg bg-[#040812]/80 backdrop-blur-sm border border-[#38BDF8]/30"
                  >
                    {[0, 160, 320, 100].map((delayMs, i) => (
                      <span
                        key={i}
                        className="w-1 h-3 rounded-full bg-[#38BDF8] animate-starfty-beat"
                        style={{ animationDelay: `${delayMs}ms` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Track Info & Quick Actions */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display font-bold text-xl text-[#F0F6FF] truncate">
                    {track.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenArtist(track.artistId, track.artist);
                    }}
                    className="text-sm text-[#93C5FD] hover:underline truncate block mt-0.5"
                  >
                    {track.artist}
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Share track link"
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] active:scale-95"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#38BDF8]" /> : <Share2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={onAddToPlaylist}
                    aria-label="Add to playlist"
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] active:scale-95"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleLike}
                    aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                    className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 ${
                      isLiked ? 'text-[#38BDF8]' : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Background Audio / Screen-Off Keepalive Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={backgroundKeepAlive}
                onClick={onToggleBackgroundKeepAlive}
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 transition-colors active:scale-[0.99] ${
                  backgroundKeepAlive
                    ? 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#F0F6FF]'
                    : 'bg-white/[0.04] border-white/[0.08] text-[#8FA8C8]'
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs font-medium min-w-0">
                  <Radio
                    className={`w-4 h-4 shrink-0 ${
                      backgroundKeepAlive ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
                    }`}
                  />
                  <span className="truncate">Suara tetap nyala saat layar HP mati</span>
                </span>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    backgroundKeepAlive ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
                  }`}
                >
                  {backgroundKeepAlive ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'lyrics' && (
          <div className="flex-1 space-y-3 py-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#93C5FD] flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>{lyrics?.isTimed ? 'Synced lyrics' : 'Lyrics'}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullLyrics();
                }}
                className="text-xs font-semibold text-[#38BDF8] min-h-[36px] px-2"
              >
                Full screen
              </button>
            </div>

            {lyricsLoading ? (
              <div className="space-y-3 pt-4">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="h-5 w-4/5 rounded bg-white/[0.08] animate-pulse" />
                ))}
              </div>
            ) : lyrics?.hasLyrics && lines.length > 0 ? (
              <div className="space-y-2.5 pb-6">
                {lines.map((line, i) => {
                  const active = i === activeLyricIdx;
                  return (
                    <button
                      key={`${line.timeSeconds}-${i}`}
                      type="button"
                      onClick={() => onSeek(line.timeSeconds)}
                      className={`w-full text-left py-1 font-display font-bold text-lg leading-snug transition-all duration-200 ${
                        active
                          ? 'text-[#38BDF8] scale-[1.02] origin-left'
                          : 'text-[#C7DCFA]/55 hover:text-[#F0F6FF]'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[#8FA8C8] py-8">
                Lyrics aren&apos;t available for this track on Starfty yet.
              </p>
            )}
          </div>
        )}

        {activeTab === 'queue' && (
          <div className="flex-1 space-y-2 py-2">
            <p className="text-xs font-semibold text-[#8FA8C8] flex items-center gap-1.5 mb-2">
              <ListMusic className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Upcoming ({upcoming.length})</span>
            </p>
            {upcoming.length === 0 ? (
              <p className="text-sm text-[#8FA8C8] py-6">
                Queue is empty. Play tracks to auto-fill Starfty Radio.
              </p>
            ) : (
              upcoming.map((t, offset) => {
                const idx = currentIndex + 1 + offset;
                return (
                  <div
                    key={`${t.videoId}-mob-q-${idx}`}
                    className="flex items-center gap-3 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectQueueTrack(idx)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[44px]"
                    >
                      <AlbumArt
                        src={t.thumbnail}
                        alt={t.title}
                        fallbackVideoId={t.videoId}
                        className="w-11 h-11"
                        rounded="lg"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F0F6FF] truncate">{t.title}</p>
                        <p className="text-xs text-[#8FA8C8] truncate">{t.artist}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveQueueTrack(idx)}
                      aria-label={`Remove ${t.title} from queue`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Bottom Scrubber + Large Touch Playback Controls */}
      <div className="px-5 pt-2 pb-6 space-y-3 bg-[#040812]/70 backdrop-blur-xl border-t border-white/[0.06] shrink-0">
        {/* Progress Scrubber */}
        <div className="space-y-1">
          <div className="relative h-7 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-white/[0.12] overflow-hidden">
              <div
                className="h-full bg-[#38BDF8] rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#F0F6FF] shadow-[0_0_10px_rgba(56,189,248,0.7)]"
              style={{ left: `${progressPercent}%` }}
            />
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(safeDuration))}
              value={Math.min(Math.floor(safeDuration), Math.floor(currentTime))}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Mobile seek track position"
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#8FA8C8]">
            <span>{formatPlaybackTime(currentTime)}</span>
            <span>{formatPlaybackTime(safeDuration)}</span>
          </div>
        </div>

        {/* Thumb Playback Controls */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 ${
              shuffle ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
            }`}
          >
            <Shuffle className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[#F0F6FF] active:scale-95"
          >
            <SkipBack className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#F0F6FF] text-[#040812] flex items-center justify-center shadow-[0_0_28px_rgba(56,189,248,0.4)] active:scale-95 transition-transform"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[#F0F6FF] active:scale-95"
          >
            <SkipForward className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeat}`}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 ${
              repeat !== 'off' ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
            }`}
          >
            {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
