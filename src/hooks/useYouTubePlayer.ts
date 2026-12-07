import { useCallback, useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onError?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted?: () => boolean;
  getVolume?: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface UseYouTubePlayerOptions {
  containerId: string;
  videoId: string | null;
  fallbackDuration: number;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  replayToken?: number;
  backgroundKeepAlive?: boolean;
  onEnded: () => void;
  onStateSync: (playing: boolean) => void;
  onPlaybackStarted?: () => void;
  onPlaybackError?: (videoId: string, errorCode: number) => void;
}

export function useYouTubePlayer({
  containerId,
  videoId,
  fallbackDuration,
  isPlaying,
  volume,
  isMuted,
  replayToken = 0,
  backgroundKeepAlive = true,
  onEnded,
  onStateSync,
  onPlaybackStarted,
  onPlaybackError,
}: UseYouTubePlayerOptions) {
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const loadedVideoRef = useRef<string | null>(null);
  const lastLoadRef = useRef<{ videoId: string; ts: number }>({ videoId: '', ts: 0 });
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDuration || 210);
  const [ytAvailable, setYtAvailable] = useState(false);

  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const onStateSyncRef = useRef(onStateSync);
  onStateSyncRef.current = onStateSync;
  const onPlaybackStartedRef = useRef(onPlaybackStarted);
  onPlaybackStartedRef.current = onPlaybackStarted;
  const onPlaybackErrorRef = useRef(onPlaybackError);
  onPlaybackErrorRef.current = onPlaybackError;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const backgroundKeepAliveRef = useRef(backgroundKeepAlive);
  backgroundKeepAliveRef.current = backgroundKeepAlive;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const videoIdRef = useRef(videoId);
  videoIdRef.current = videoId;

  const applyAudioSettings = useCallback((target: YTPlayerInstance, overrideMuted?: boolean, overrideVolume?: number) => {
    try {
      const vol = overrideVolume ?? volumeRef.current;
      const muted = overrideMuted ?? isMutedRef.current;
      target.setVolume(vol);
      if (muted || vol <= 0) {
        target.mute();
      } else {
        target.unMute();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setDuration(fallbackDuration || 210);
    setCurrentTime(0);
  }, [videoId, fallbackDuration]);

  // Load YouTube IFrame API script once
  useEffect(() => {
    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !window.YT?.Player) return;
      const targetEl = document.getElementById(containerId);
      if (!targetEl || playerRef.current) return;

      try {
        const initialId = videoIdRef.current || undefined;
        playerRef.current = new window.YT.Player(containerId, {
          height: '100%',
          width: '100%',
          videoId: initialId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              readyRef.current = true;
              setYtAvailable(true);
              if (initialId) {
                loadedVideoRef.current = initialId;
              }
              applyAudioSettings(e.target);
              if (videoIdRef.current && isPlayingRef.current) {
                if (loadedVideoRef.current !== videoIdRef.current) {
                  loadedVideoRef.current = videoIdRef.current;
                  lastLoadRef.current = { videoId: videoIdRef.current, ts: Date.now() };
                  e.target.loadVideoById(videoIdRef.current);
                } else {
                  e.target.playVideo();
                }
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              // 0 = ENDED, 1 = PLAYING, 2 = PAUSED
              if (e.data === 0) {
                onEndedRef.current();
              } else if (e.data === 1) {
                const d = e.target.getDuration();
                if (d > 0) setDuration(d);
                applyAudioSettings(e.target);
                onPlaybackStartedRef.current?.();
                onStateSyncRef.current(true);
              } else if (e.data === 2) {
                // Ignore transient PAUSED fired right before ENDED (0) so repeat never stops playback
                try {
                  const cur = e.target.getCurrentTime();
                  const dur = e.target.getDuration();
                  if (dur > 0 && dur - cur < 1.2) {
                    return;
                  }
                } catch {
                  // ignore
                }
                // If mobile screen locked / page hidden while Background Play is enabled, immediately resume
                if (
                  backgroundKeepAliveRef.current &&
                  isPlayingRef.current &&
                  typeof document !== 'undefined' &&
                  document.visibilityState === 'hidden'
                ) {
                  try {
                    applyAudioSettings(e.target);
                    e.target.playVideo();
                    setTimeout(() => {
                      if (isPlayingRef.current && backgroundKeepAliveRef.current) {
                        try {
                          e.target.playVideo();
                        } catch {
                          // ignore
                        }
                      }
                    }, 300);
                  } catch {
                    // ignore
                  }
                  return;
                }
                onStateSyncRef.current(false);
              }
            },
            onError: (e) => {
              if (cancelled) return;
              // Keep YT.Player alive; notify caller so embed-restricted tracks can swap to a playable video
              onPlaybackErrorRef.current?.(videoIdRef.current || '', e?.data ?? 0);
            },
          },
        });
      } catch {
        setYtAvailable(false);
      }
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        initPlayer();
      };

      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.onerror = () => setYtAvailable(false);
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore cleanup error
      }
      playerRef.current = null;
      readyRef.current = false;
      loadedVideoRef.current = null;
    };
  }, [containerId, applyAudioSettings]);

  // Unified sync for videoId and play/pause (prevents competing loadVideoById + playVideo calls)
  useEffect(() => {
    if (!readyRef.current || !playerRef.current || !videoId) return;
    try {
      applyAudioSettings(playerRef.current);
      if (loadedVideoRef.current !== videoId) {
        loadedVideoRef.current = videoId;
        if (isPlaying) {
          lastLoadRef.current = { videoId, ts: Date.now() };
          playerRef.current.loadVideoById(videoId);
        } else {
          playerRef.current.cueVideoById(videoId);
        }
        return;
      }

      const state = playerRef.current.getPlayerState();
      const recentlyLoaded =
        lastLoadRef.current.videoId === videoId && Date.now() - lastLoadRef.current.ts < 600;
      if (isPlaying && state !== 1 && state !== 3) {
        if (state === -1 && recentlyLoaded) {
          return;
        }
        if (state === 0) {
          playerRef.current.seekTo(0, true);
        }
        playerRef.current.playVideo();
      } else if (!isPlaying && state === 1) {
        playerRef.current.pauseVideo();
      }
    } catch {
      // ignore if iframe not ready
    }
  }, [videoId, isPlaying, applyAudioSettings]);

  // Handle Repeat-One / Replay of the same videoId cleanly with guaranteed audio
  useEffect(() => {
    if (replayToken <= 0 || !videoId) return;
    setCurrentTime(0);
    if (!readyRef.current || !playerRef.current) return;
    try {
      applyAudioSettings(playerRef.current);
      const state = playerRef.current.getPlayerState();
      if (loadedVideoRef.current !== videoId || state === -1 || state === 5) {
        loadedVideoRef.current = videoId;
        playerRef.current.loadVideoById(videoId);
      } else {
        playerRef.current.seekTo(0, true);
        playerRef.current.playVideo();
      }
    } catch {
      // ignore
    }
  }, [replayToken, videoId, applyAudioSettings]);

  // Sync volume & mute
  useEffect(() => {
    if (!readyRef.current || !playerRef.current) return;
    applyAudioSettings(playerRef.current, isMuted, volume);
  }, [volume, isMuted, applyAudioSettings]);

  // Call synchronously inside user click handlers to unlock Chrome autoplay + unmuted audio
  const kickPlayback = useCallback((targetVideoId?: string) => {
    if (!readyRef.current || !playerRef.current) return;
    try {
      applyAudioSettings(playerRef.current);
      const vid = targetVideoId || videoIdRef.current;
      if (!vid) return;
      if (loadedVideoRef.current !== vid) {
        loadedVideoRef.current = vid;
        lastLoadRef.current = { videoId: vid, ts: Date.now() };
        playerRef.current.loadVideoById(vid);
        return;
      }
      const state = playerRef.current.getPlayerState();
      if (state !== 1 && state !== 3) {
        if (state === 0) playerRef.current.seekTo(0, true);
        playerRef.current.playVideo();
      }
    } catch {
      // ignore
    }
  }, [applyAudioSettings]);

  // Poll progress every 250ms (uses real YT player time; fallback timer only if YT API failed to load)
  useEffect(() => {
    if (!videoId) return;
    const interval = setInterval(() => {
      if (readyRef.current && playerRef.current && ytAvailable) {
        try {
          const state = playerRef.current.getPlayerState();
          if (state === 1) {
            if (!isMutedRef.current && volumeRef.current > 0 && playerRef.current.isMuted?.()) {
              applyAudioSettings(playerRef.current);
            }
            const ct = playerRef.current.getCurrentTime();
            const d = playerRef.current.getDuration();
            if (Number.isFinite(ct) && ct >= 0) setCurrentTime(ct);
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }
          return;
        } catch {
          return;
        }
      }

      if (isPlayingRef.current) {
        setCurrentTime((prev) => {
          const next = prev + 0.25;
          if (next >= (fallbackDuration || 210)) {
            onEndedRef.current();
            return 0;
          }
          return next;
        });
      }
    }, 250);

    return () => clearInterval(interval);
  }, [videoId, ytAvailable, fallbackDuration, applyAudioSettings]);

  // Resume playback across mobile screen lock / background visibility transitions
  useEffect(() => {
    if (!backgroundKeepAlive) return;
    const handleVisibility = () => {
      if (!readyRef.current || !playerRef.current || !isPlayingRef.current) return;
      try {
        const state = playerRef.current.getPlayerState();
        if (state !== 1 && state !== 3) {
          applyAudioSettings(playerRef.current);
          playerRef.current.playVideo();
        }
      } catch {
        // ignore
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [backgroundKeepAlive, applyAudioSettings]);

  const seekTo = useCallback((seconds: number) => {
    setCurrentTime(seconds);
    if (readyRef.current && playerRef.current) {
      try {
        playerRef.current.seekTo(seconds, true);
      } catch {
        // ignore
      }
    }
  }, []);

  return {
    currentTime,
    duration,
    seekTo,
    kickPlayback,
    ytAvailable,
  };
}
