import { useEffect, useMemo, useRef } from 'react';
import { Mic2 } from 'lucide-react';
import type { LyricsResult, Track } from '../types/music';
import { getActiveLyricIndex } from '../utils/lyricsSync';
import { formatPlaybackTime } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';

interface LyricsViewProps {
  track: Track | null;
  lyrics: LyricsResult | null;
  loading: boolean;
  currentTime: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
}

export function LyricsView({
  track,
  lyrics,
  loading,
  currentTime,
  isPlaying,
  onSeek,
}: LyricsViewProps) {
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const lastManualScrollRef = useRef<number>(0);

  const lines = useMemo(() => lyrics?.syncedLines ?? [], [lyrics]);
  const activeIndex = useMemo(
    () => getActiveLyricIndex(lines, currentTime),
    [lines, currentTime]
  );

  // Smoothly keep the active lyric centered as the music progresses
  useEffect(() => {
    if (activeIndex < 0) return;
    if (Date.now() - lastManualScrollRef.current < 3000) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    activeLineRef.current?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [activeIndex]);

  if (!track) {
    return (
      <div className="p-12 text-center space-y-2">
        <Mic2 className="w-8 h-8 text-[#60A5FA] mx-auto" />
        <p className="text-sm font-medium text-[#F0F6FF]">No track playing</p>
        <p className="text-xs text-[#8FA8C8]">Play any song to view music-synced lyrics here.</p>
      </div>
    );
  }

  return (
    <div
      onWheel={() => {
        lastManualScrollRef.current = Date.now();
      }}
      className="min-h-full bg-gradient-to-b from-[#173061]/75 via-[#0C1832] to-[#081020] px-4 sm:px-6 md:px-12 py-6 sm:py-8 overflow-x-hidden"
    >
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8">
        {/* Track + Beat Indicator Header */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <AlbumArt
              src={track.thumbnail}
              alt={track.title}
              fallbackVideoId={track.videoId}
              className="w-12 h-12 sm:w-16 sm:h-16 shadow-[0_12px_32px_rgba(2,6,23,0.7)] ring-1 ring-white/[0.1]"
              rounded="xl"
            />
            <div className="min-w-0 flex-1">
              <h1 className="font-display font-extrabold text-lg sm:text-2xl text-[#F0F6FF] tracking-tight truncate">
                {track.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#93C5FD] truncate">
                {track.artist}
                {lyrics?.hasLyrics && (
                  <span className="text-[#8FA8C8]">
                    {' · '}
                    {lyrics.isTimed ? 'Synced lyrics' : 'Tempo-synced'}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Live Beat Bars */}
          <div className="flex items-end gap-1 h-6 px-2 shrink-0" aria-hidden="true">
            {[0, 180, 340, 120].map((delayMs, idx) => (
              <span
                key={idx}
                className={`w-1 h-5 rounded-full bg-[#38BDF8] origin-bottom transition-transform duration-200 ${
                  isPlaying ? 'animate-starfty-beat' : 'scale-y-[0.28]'
                }`}
                style={isPlaying ? { animationDelay: `${delayMs}ms` } : undefined}
              />
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-7 w-3/4 rounded-lg bg-white/[0.06] animate-pulse" />
            ))}
          </div>
        ) : lyrics?.hasLyrics && lines.length > 0 ? (
          <div className="space-y-3 py-4 pb-20" role="list" aria-label="Synced lyrics">
            {lines.map((line, i) => {
              const isActive = i === activeIndex;
              const isPast = activeIndex >= 0 && i < activeIndex;
              return (
                <button
                  key={`${line.timeSeconds}-${i}`}
                  ref={isActive ? activeLineRef : undefined}
                  type="button"
                  onClick={() => onSeek(line.timeSeconds)}
                  className={`group w-full text-left flex items-baseline gap-4 py-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-[#38BDF8] origin-left transition-[transform,opacity,color] duration-300 ease-out ${
                    isActive
                      ? 'opacity-100 scale-[1.03] translate-x-1.5 text-[#38BDF8] drop-shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                      : isPast
                      ? 'opacity-50 scale-100 translate-x-0 text-[#C7DCFA] hover:opacity-90 hover:text-[#93C5FD]'
                      : 'opacity-40 scale-100 translate-x-0 text-[#C7DCFA] hover:opacity-90 hover:text-[#93C5FD]'
                  }`}
                >
                  <span className="hidden sm:inline-block text-[11px] font-mono-tabular text-[#8FA8C8] opacity-0 group-hover:opacity-100 transition-opacity w-10 shrink-0">
                    {formatPlaybackTime(line.timeSeconds)}
                  </span>
                  <span className="font-display font-bold text-lg sm:text-xl md:text-[26px] leading-snug break-words min-w-0">
                    {line.text}
                  </span>
                </button>
              );
            })}
            <p className="text-xs text-[#8FA8C8] pt-8 sm:pl-14">{lyrics.source}</p>
          </div>
        ) : (
          <div className="py-12">
            <p className="font-display font-semibold text-lg text-[#8FA8C8]">
              Lyrics aren&apos;t available for this track on Starfty yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
