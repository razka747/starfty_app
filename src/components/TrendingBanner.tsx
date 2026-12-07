import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListPlus,
  Play,
} from 'lucide-react';
import type { Track } from '../types/music';
import { getImageSrc } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';

interface TrendingBannerProps {
  tracks: Track[];
  currentVideoId?: string;
  isPlaying: boolean;
  likedIds: Set<string>;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onPlayAll: (tracks: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
}

export function TrendingBanner({
  tracks,
  currentVideoId,
  isPlaying,
  likedIds,
  onPlayTrack,
  onPlayAll,
  onToggleLike,
  onAddToQueue,
}: TrendingBannerProps) {
  const topTen = tracks.slice(0, 10);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPausedAuto, setIsPausedAuto] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeIndex >= topTen.length && topTen.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, topTen.length]);

  useEffect(() => {
    if (topTen.length <= 1 || isPausedAuto) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % topTen.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [topTen.length, isPausedAuto]);

  useEffect(() => {
    setBackdropFailed(false);
    const strip = stripRef.current;
    const target = strip?.children[activeIndex] as HTMLElement | undefined;
    if (strip && target) {
      const targetLeft = target.offsetLeft - strip.clientWidth / 2 + target.clientWidth / 2;
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [activeIndex]);

  const activeTrack = topTen[activeIndex] ?? topTen[0];
  useEffect(() => {
    setBackdropFailed(false);
  }, [activeTrack?.thumbnail]);

  if (topTen.length === 0 || !activeTrack) return null;

  const isCurrentActive = activeTrack.videoId === currentVideoId;
  const isLiked = likedIds.has(activeTrack.videoId);
  const backdropUrl = getImageSrc(activeTrack.thumbnail);
  const cleanAlbum = activeTrack.album?.replace(/[,\s]+$/g, '').trim();

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + topTen.length) % topTen.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % topTen.length);

  return (
    <section
      aria-label="Top 10 Trending Music Banner"
      onMouseEnter={() => setIsPausedAuto(true)}
      onMouseLeave={() => setIsPausedAuto(false)}
      onFocus={() => setIsPausedAuto(true)}
      onBlur={() => setIsPausedAuto(false)}
      className="relative rounded-2xl overflow-hidden bg-[#09152B] ring-1 ring-inset ring-white/[0.1] shadow-[0_24px_60px_-16px_rgba(2,6,23,0.75)]"
    >
      {/* Blurred Ambient Artwork Backdrop with Contrast Scrim */}
      {backdropUrl && !backdropFailed && (
        <img
          src={backdropUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBackdropFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-35 scale-115 blur-2xl pointer-events-none transition-opacity duration-500"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#040812]/95 via-[#09152E]/82 to-[#132B56]/65"
      />
      <div
        aria-hidden="true"
        className="absolute -top-24 right-8 w-80 h-60 rounded-full bg-[#38BDF8]/15 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 p-4 sm:p-6 md:p-7 space-y-5">
        {/* Header Row: Rank Metadata & Slide Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#BAE6FD] min-w-0">
            <span className="font-mono-tabular font-bold text-[#38BDF8] shrink-0">
              #{String(activeIndex + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="text-white/30 shrink-0">·</span>
            <span className="font-semibold sm:hidden whitespace-nowrap">Top 10 Tren</span>
            <span className="font-semibold hidden sm:inline truncate">Top 10 Music Tren on Starfty</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onPlayAll(topTen)}
              className="min-h-[34px] sm:min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] ring-1 ring-inset ring-white/[0.12] text-[11px] sm:text-xs font-semibold text-[#F0F6FF] transition-colors whitespace-nowrap active:scale-[0.97]"
            >
              Play Top 10
            </button>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous trending track"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-[#F0F6FF] flex items-center justify-center transition-colors active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next trending track"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-[#F0F6FF] flex items-center justify-center transition-colors active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Featured Track Showcase */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
            <div className="relative shrink-0">
              <AlbumArt
                src={activeTrack.thumbnail}
                alt={activeTrack.title}
                fallbackVideoId={activeTrack.videoId}
                className="w-20 h-20 sm:w-28 sm:h-28 shadow-[0_20px_50px_rgba(2,6,23,0.75)] ring-1 ring-white/[0.12]"
                rounded="xl"
              />
              {isCurrentActive && isPlaying && (
                <div
                  aria-hidden="true"
                  className="absolute bottom-2 right-2 flex items-end gap-0.5 h-3.5 px-1.5 py-0.5 rounded-md bg-[#040812]/85 backdrop-blur-sm"
                >
                  {[0, 140, 260].map((delayMs, i) => (
                    <span
                      key={i}
                      className="w-0.5 h-2.5 rounded-full bg-[#38BDF8] animate-starfty-beat"
                      style={{ animationDelay: `${delayMs}ms` }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="font-display font-extrabold text-lg sm:text-3xl md:text-[34px] text-[#F0F6FF] tracking-tight leading-[1.15] line-clamp-2 [text-wrap:balance]">
                {activeTrack.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#BAE6FD]/90 truncate">
                {activeTrack.artist}
                {cleanAlbum ? ` · ${cleanAlbum}` : ''}
                {` · ${activeTrack.duration}`}
              </p>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPlayTrack(activeTrack, topTen)}
              className="min-h-[44px] px-5 sm:px-6 py-2.5 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] font-display font-bold text-xs sm:text-sm flex items-center gap-2 transition-[transform,background-color] duration-150 shadow-[0_8px_28px_rgba(56,189,248,0.35)] active:scale-[0.97] whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isCurrentActive && isPlaying ? 'Playing' : 'Play now'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleLike(activeTrack)}
              aria-label={isLiked ? `Unlike ${activeTrack.title}` : `Like ${activeTrack.title}`}
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-all active:scale-95 ${
                isLiked
                  ? 'bg-[#38BDF8]/20 ring-1 ring-[#38BDF8] text-[#38BDF8]'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] text-[#F0F6FF]'
              }`}
            >
              {isLiked ? (
                <Check className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <Heart className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onAddToQueue(activeTrack)}
              aria-label={`Add ${activeTrack.title} to queue`}
              title="Add to queue"
              className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[#F0F6FF] flex items-center justify-center transition-all active:scale-95"
            >
              <ListPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive 1-10 Selector Rail */}
        <div
          ref={stripRef}
          role="listbox"
          aria-label="Select trending track 1 to 10"
          className="flex items-stretch gap-1.5 overflow-x-auto snap-x snap-mandatory no-scrollbar p-1.5 rounded-2xl bg-[#040812]/50 backdrop-blur-md border border-white/[0.06]"
        >
          {topTen.map((t, idx) => {
            const selected = idx === activeIndex;
            const playingThis = t.videoId === currentVideoId && isPlaying;
            return (
              <button
                key={`${t.videoId}-banner-${idx}`}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  setActiveIndex(idx);
                  if (selected) {
                    onPlayTrack(t, topTen);
                  }
                }}
                onDoubleClick={() => onPlayTrack(t, topTen)}
                className={`snap-start flex items-center gap-2.5 min-w-[164px] sm:min-w-[178px] max-w-[205px] min-h-[48px] p-2 rounded-xl text-left transition-all duration-150 shrink-0 active:scale-[0.98] ${
                  selected
                    ? 'bg-[#173061]/90 ring-1 ring-inset ring-[#38BDF8]/50 text-[#F0F6FF] shadow-sm'
                    : 'bg-transparent hover:bg-white/[0.06] text-[#C7DCFA]'
                }`}
              >
                <span
                  className={`font-mono-tabular text-xs font-bold w-5 shrink-0 text-center ${
                    selected || playingThis ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <AlbumArt
                  src={t.thumbnail}
                  alt={t.title}
                  fallbackVideoId={t.videoId}
                  className="w-9 h-9"
                  rounded="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{t.title}</p>
                  <p className="text-[11px] text-[#8FA8C8] truncate">{t.artist}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
