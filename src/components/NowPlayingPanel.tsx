import { useMemo, useState } from 'react';
import { Check, Disc, Maximize2, Mic2, PanelRightClose, Play, Plus, Share2, Video } from 'lucide-react';
import type { LyricsResult, Track } from '../types/music';
import { getActiveLyricIndex } from '../utils/lyricsSync';
import { AlbumArt } from './AlbumArt';

interface NowPlayingPanelProps {
  track: Track | null;
  nextTrack: Track | null;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  currentTime: number;
  isPlaying: boolean;
  isLiked: boolean;
  isVideoMode: boolean;
  onToggleVideoMode: () => void;
  onClose: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onOpenLyricsView: () => void;
  onOpenArtist: (artistId?: string, artistName?: string) => void;
  onPlayNextTrack: () => void;
  onOpenTheater: () => void;
  onSeek: (seconds: number) => void;
}

export function NowPlayingPanel({
  track,
  nextTrack,
  lyrics,
  lyricsLoading,
  currentTime,
  isPlaying,
  isLiked,
  isVideoMode,
  onToggleVideoMode,
  onClose,
  onToggleLike,
  onAddToPlaylist,
  onOpenLyricsView,
  onOpenArtist,
  onPlayNextTrack,
  onOpenTheater,
  onSeek,
}: NowPlayingPanelProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => lyrics?.syncedLines ?? [], [lyrics]);
  const activeIndex = useMemo(
    () => getActiveLyricIndex(lines, currentTime),
    [lines, currentTime]
  );

  // Sliding 5-line window centered on the active lyric
  const previewWindow = useMemo(() => {
    if (lines.length === 0) return [];
    const anchor = activeIndex >= 0 ? activeIndex : 0;
    const start = Math.max(0, Math.min(anchor - 1, lines.length - 5));
    return lines.slice(start, start + 5).map((line, offset) => ({
      ...line,
      globalIndex: start + offset,
    }));
  }, [lines, activeIndex]);

  const handleShare = () => {
    if (!track) return;
    const url = `https://music.youtube.com/watch?v=${track.videoId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside
      aria-label="Now Playing"
      className="w-72 xl:w-80 shrink-0 lunar-panel rounded-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse now playing sidebar"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
          <span className="font-display font-bold text-sm text-[#F0F6FF] truncate">
            {track ? track.title : 'Now Playing'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleVideoMode}
            aria-label={isVideoMode ? 'Switch to cover art mode' : 'Switch to video mode'}
            title={isVideoMode ? 'Cover Art' : 'Music Video'}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-colors ${
              isVideoMode
                ? 'bg-[#38BDF8] text-[#040812]'
                : 'bg-white/[0.06] text-[#9FB8D9] hover:text-[#F0F6FF]'
            }`}
          >
            {isVideoMode ? <Video className="w-3 h-3" /> : <Disc className="w-3 h-3" />}
            <span>{isVideoMode ? 'Video' : 'Audio'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTheater}
            aria-label="Open theater view"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.07] transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lunar-scroll p-4 space-y-4">
        {/* Artwork Card */}
        <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-[#060B16] ring-1 ring-white/[0.08] shadow-[0_20px_48px_-14px_rgba(2,6,23,0.85)] group">
          <AlbumArt
            src={track?.thumbnail}
            alt={track?.title || 'Starfty'}
            fallbackVideoId={track?.videoId}
            className="w-full h-full"
            rounded="xl"
            variant="lunar"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#040812]/80 to-transparent pointer-events-none" />
          {track && isVideoMode && (
            <button
              type="button"
              onClick={onOpenTheater}
              className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-[#040812]/85 backdrop-blur-md border border-[#38BDF8]/40 text-xs font-medium text-[#93C5FD] hover:text-[#F0F6FF] transition-colors"
            >
              Open Video Theater
            </button>
          )}
        </div>

        {/* Track Title + Artist + Actions */}
        {track ? (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="font-display font-bold text-lg text-[#F0F6FF] leading-tight truncate">
                {track.title}
              </h2>
              <button
                type="button"
                onClick={() => onOpenArtist(track.artistId, track.artist)}
                className="text-sm text-[#8FA8C8] hover:text-[#F0F6FF] hover:underline truncate block max-w-full mt-0.5"
              >
                {track.artist}
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0 pt-0.5">
              <button
                type="button"
                onClick={handleShare}
                aria-label="Copy Starfty track link"
                title={copied ? 'Copied!' : 'Copy link'}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Share2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={onAddToPlaylist}
                aria-label="Add current track to playlist"
                title="Add to playlist"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleLike}
                aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
                  isLiked
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#040812]'
                    : 'border-[#8FA8C8]/50 text-[#8FA8C8] hover:border-[#F0F6FF] hover:text-[#F0F6FF]'
                }`}
              >
                {isLiked ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#8FA8C8]">Choose a song on Starfty to start listening.</p>
        )}

        {/* Animated Synced Lyrics Preview Card */}
        {track && (
          <div className="rounded-2xl bg-gradient-to-br from-white/[0.055] to-white/[0.02] border border-white/[0.07] p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[#F0F6FF] flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Lyrics preview</span>
                {isPlaying && (
                  <span className="flex items-end gap-0.5 h-3 ml-1" aria-hidden="true">
                    {[0, 180, 90].map((delayMs, idx) => (
                      <span
                        key={idx}
                        className="w-0.5 h-3 rounded-full bg-[#38BDF8] animate-starfty-beat"
                        style={{ animationDelay: `${delayMs}ms` }}
                      />
                    ))}
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={onOpenLyricsView}
                className="px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-semibold text-[#F0F6FF] transition-colors whitespace-nowrap"
              >
                Show lyrics
              </button>
            </div>

            {lyricsLoading ? (
              <div className="space-y-2 py-2">
                <div className="h-4 w-4/5 rounded bg-white/[0.08] animate-pulse" />
                <div className="h-4 w-3/5 rounded bg-white/[0.08] animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-white/[0.08] animate-pulse" />
              </div>
            ) : lyrics?.hasLyrics && previewWindow.length > 0 ? (
              <div className="space-y-2 overflow-hidden">
                {previewWindow.map((item) => {
                  const isActive = item.globalIndex === activeIndex;
                  const isInitialHighlight = activeIndex < 0 && item.globalIndex < 2;
                  return (
                    <button
                      key={`${item.globalIndex}-${item.timeSeconds}`}
                      type="button"
                      onClick={() => onSeek(item.timeSeconds)}
                      className={`block w-full text-left font-display font-bold text-base leading-snug origin-left transition-[transform,opacity,color] duration-300 ease-out ${
                        isActive
                          ? 'opacity-100 scale-[1.03] translate-x-1 text-[#38BDF8]'
                          : isInitialHighlight
                          ? 'opacity-90 scale-100 text-[#F0F6FF] hover:text-[#93C5FD]'
                          : 'opacity-45 scale-100 text-[#E2EEFF] hover:opacity-90 hover:text-[#93C5FD]'
                      }`}
                    >
                      {item.text}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#8FA8C8]">
                Lyrics unavailable for this track on Starfty.
              </p>
            )}
          </div>
        )}

        {/* Next in Queue Card */}
        {nextTrack && (
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-[#9FB8D9]">Next in queue</span>
            </div>
            <button
              type="button"
              onClick={onPlayNextTrack}
              className="w-full flex items-center gap-3 p-1.5 -m-1.5 rounded-xl hover:bg-white/[0.06] transition-colors text-left group"
            >
              <div className="relative">
                <AlbumArt
                  src={nextTrack.thumbnail}
                  alt={nextTrack.title}
                  fallbackVideoId={nextTrack.videoId}
                  className="w-11 h-11"
                  rounded="lg"
                />
                <div className="absolute inset-0 bg-[#040812]/55 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Play className="w-4 h-4 text-[#F0F6FF] fill-current" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#F0F6FF] truncate">{nextTrack.title}</p>
                <p className="text-xs text-[#8FA8C8] truncate">{nextTrack.artist}</p>
              </div>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
