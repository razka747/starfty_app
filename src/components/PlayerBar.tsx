import {
  Check,
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  PanelRight,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';
import { formatPlaybackTime } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';

interface PlayerBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  isLyricsActive: boolean;
  isQueueOpen: boolean;
  isNowPlayingOpen: boolean;
  backgroundKeepAlive: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onToggleLyrics: () => void;
  onToggleQueue: () => void;
  onToggleNowPlaying: () => void;
  onToggleBackgroundKeepAlive: () => void;
  onOpenArtist: (artistId?: string, artistName?: string) => void;
  onToggleTheater: () => void;
  onOpenMobileSheet: () => void;
}

export function PlayerBar({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeat,
  isLiked,
  isLyricsActive,
  isQueueOpen,
  isNowPlayingOpen,
  backgroundKeepAlive,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onToggleLyrics,
  onToggleQueue,
  onToggleNowPlaying,
  onToggleBackgroundKeepAlive,
  onOpenArtist,
  onToggleTheater,
  onOpenMobileSheet,
}: PlayerBarProps) {
  const safeDuration = duration > 0 ? duration : currentTrack?.durationSeconds || 210;
  const progressPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));
  const volPercent = isMuted ? 0 : volume;

  return (
    <>
      {/* Mobile Mini-Player (Spacious floating glass card above MobileNav) */}
      <div
        aria-label="Mobile mini player"
        className="md:hidden mx-2.5 mb-1.5 rounded-2xl bg-[#0D1A33]/95 backdrop-blur-xl ring-1 ring-inset ring-white/[0.1] overflow-hidden shrink-0 select-none shadow-[0_14px_34px_rgba(2,6,23,0.75)]"
      >
        <div className="h-[3px] w-full bg-white/[0.08]">
          <div
            className="h-full bg-[#38BDF8] transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="h-[58px] px-3 flex items-center justify-between gap-2.5">
          {currentTrack ? (
            <button
              type="button"
              onClick={onOpenMobileSheet}
              aria-label={`Expand player for ${currentTrack.title}`}
              className="flex items-center gap-3 flex-1 min-w-0 text-left h-full"
            >
              <AlbumArt
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                fallbackVideoId={currentTrack.videoId}
                className="w-10 h-10 shrink-0"
                rounded="lg"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[13px] font-semibold text-[#F0F6FF] truncate flex items-center gap-1.5 leading-snug">
                  <span className="truncate">{currentTrack.title}</span>
                  {isPlaying && (
                    <span className="flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
                      {[0, 140, 260].map((d, idx) => (
                        <span
                          key={idx}
                          className="w-0.5 h-3 rounded-full bg-[#38BDF8] animate-starfty-beat"
                          style={{ animationDelay: `${d}ms` }}
                        />
                      ))}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#8FA8C8] truncate leading-snug">{currentTrack.artist}</p>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-3 flex-1 min-w-0 text-xs text-[#8FA8C8]">
              <div className="w-10 h-10 rounded-lg bg-white/[0.05] shrink-0" />
              <span className="truncate">Pilih lagu untuk diputar</span>
            </div>
          )}

          <div className="flex items-center gap-0.5 h-full shrink-0">
            <button
              type="button"
              onClick={onToggleLike}
              disabled={!currentTrack}
              aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              className={`w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform ${
                isLiked ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.14] flex items-center justify-center text-[#F0F6FF] disabled:opacity-40 active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={!currentTrack}
              aria-label="Next track"
              className="w-9 h-full rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] disabled:opacity-40 active:scale-95 transition-transform"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Bottom Playback Dock */}
      <footer
        aria-label="Music playback controls"
        className="hidden md:flex h-20 px-4 bg-[#040812]/90 backdrop-blur-xl border-t border-white/[0.06] items-center justify-between gap-3 shrink-0 select-none relative z-20"
      >
        {/* Left: Track Info */}
        <div className="flex items-center gap-3 w-64 lg:w-80 min-w-0">
          {currentTrack ? (
            <>
              <AlbumArt
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                fallbackVideoId={currentTrack.videoId}
                className="w-13 h-13 shadow-[0_6px_18px_rgba(2,6,23,0.7)] ring-1 ring-white/[0.08]"
                rounded="lg"
              />
              <div className="min-w-0 max-w-[200px]">
                <button
                  type="button"
                  onClick={onToggleNowPlaying}
                  className="block w-full text-left text-sm font-semibold text-[#F0F6FF] hover:underline truncate"
                >
                  {currentTrack.title}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenArtist(currentTrack.artistId, currentTrack.artist)}
                  className="block w-full text-left text-xs text-[#8FA8C8] hover:text-[#F0F6FF] hover:underline truncate mt-0.5"
                >
                  {currentTrack.artist}
                </button>
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                aria-label={isLiked ? `Remove ${currentTrack.title} from Liked Songs` : `Save ${currentTrack.title} to Liked Songs`}
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors border ${
                  isLiked
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#040812]'
                    : 'border-white/25 text-[#8FA8C8] hover:border-[#F0F6FF] hover:text-[#F0F6FF]'
                }`}
              >
                {isLiked ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-3.5 h-3.5" />}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 text-xs text-[#8FA8C8]">
              <div className="w-12 h-12 rounded-lg bg-white/[0.05] border border-white/[0.07]" />
              <span>Select a track to play</span>
            </div>
          )}
        </div>

        {/* Center: Playback Controls + Progress Scrubber */}
        <div className="flex-1 max-w-xl flex flex-col items-center justify-center gap-1.5">
          <div className="flex items-center gap-4 md:gap-5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
              aria-pressed={shuffle}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors relative ${
                shuffle ? 'text-[#38BDF8]' : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              disabled={!currentTrack}
              aria-label="Previous track"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] disabled:opacity-40 transition-colors"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-[#F0F6FF] hover:bg-[#93C5FD] text-[#040812] flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40 shadow-[0_0_20px_rgba(96,165,250,0.3)]"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={!currentTrack}
              aria-label="Next track"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] disabled:opacity-40 transition-colors"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeat}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                repeat !== 'off' ? 'text-[#38BDF8]' : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          {/* Scrubber with Hover Thumb */}
          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-mono-tabular text-[#8FA8C8] w-9 text-right">
              {formatPlaybackTime(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center group">
              <div className="w-full h-1 group-hover:h-1.5 transition-[height] duration-150 rounded-full bg-white/[0.12] overflow-hidden">
                <div
                  className="h-full bg-[#F0F6FF] group-hover:bg-[#38BDF8] transition-colors rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#F0F6FF] shadow-[0_0_8px_rgba(56,189,248,0.6)] opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-[opacity,transform] duration-150"
                style={{ left: `${progressPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(safeDuration))}
                value={Math.min(Math.floor(safeDuration), Math.floor(currentTime))}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek track position"
                disabled={!currentTrack}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[11px] font-mono-tabular text-[#8FA8C8] w-9">
              {formatPlaybackTime(safeDuration)}
            </span>
          </div>
        </div>

        {/* Right: Lyrics, Queue, Now Playing, Background Audio, Volume, Theater */}
        <div className="flex items-center justify-end gap-1 w-72 lg:w-80">
          <button
            type="button"
            onClick={onToggleBackgroundKeepAlive}
            aria-label={backgroundKeepAlive ? 'Disable background audio keepalive' : 'Enable background audio keepalive'}
            aria-pressed={backgroundKeepAlive}
            title={backgroundKeepAlive ? 'Background audio: Aktif' : 'Background audio: Nonaktif'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              backgroundKeepAlive
                ? 'text-[#38BDF8] bg-[#38BDF8]/12'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06]'
            }`}
          >
            <Radio className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleLyrics}
            aria-label="Toggle full lyrics view"
            title="Lyrics"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isLyricsActive
                ? 'text-[#38BDF8] bg-[#38BDF8]/12'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06]'
            }`}
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleQueue}
            aria-label="Toggle queue panel"
            title="Queue"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isQueueOpen
                ? 'text-[#38BDF8] bg-[#38BDF8]/12'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleNowPlaying}
            aria-label="Toggle now playing sidebar"
            title="Now Playing"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isNowPlayingOpen
                ? 'text-[#38BDF8] bg-[#38BDF8]/12'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06] transition-colors"
            >
              {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <div className="relative w-20 lg:w-24 h-4 flex items-center group">
              <div className="w-full h-1 group-hover:h-1.5 transition-[height] duration-150 rounded-full bg-white/[0.12] overflow-hidden">
                <div
                  className="h-full bg-[#93C5FD] group-hover:bg-[#38BDF8] rounded-full transition-colors"
                  style={{ width: `${volPercent}%` }}
                />
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#F0F6FF] opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-[opacity,transform] duration-150"
                style={{ left: `${volPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={100}
                value={volPercent}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volume level"
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheater}
            aria-label="Expand video theater mode"
            title="Theater mode"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.06] transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </>
  );
}
