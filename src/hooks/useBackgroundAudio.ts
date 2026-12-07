import { useCallback, useEffect, useRef } from 'react';
import type { Track } from '../types/music';
import { getImageSrc } from '../utils/playerState';

interface UseBackgroundAudioOptions {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  enabled: boolean;
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
}

/**
 * Creates a valid 1-second silent PCM WAV Blob URL (0 dB silence) so mobile
 * browsers (Android Chrome / iOS Safari) maintain an active first-party audio
 * focus + MediaSession lock-screen controls even when the screen turns off.
 */
function createSilentWavBlobUrl(): string | null {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
    return null;
  }
  try {
    const sampleRate = 8000;
    const numSamples = sampleRate; // 1 second
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    const blob = new Blob([buffer], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function useBackgroundAudio({
  track,
  isPlaying,
  currentTime,
  duration,
  enabled,
  onPlay,
  onPause,
  onPrev,
  onNext,
  onSeek,
}: UseBackgroundAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;
  const onPauseRef = useRef(onPause);
  onPauseRef.current = onPause;
  const onPrevRef = useRef(onPrev);
  onPrevRef.current = onPrev;
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  // Create persistent first-party keepalive <audio> once
  useEffect(() => {
    const url = createSilentWavBlobUrl();
    if (!url) return;
    blobUrlRef.current = url;
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.01;
    audio.setAttribute('playsinline', '');
    audioRef.current = audio;

    return () => {
      try {
        audio.pause();
        audio.src = '';
      } catch {
        // ignore
      }
      audioRef.current = null;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  // Synchronous unlock inside user click handlers
  const unlockKeepAlive = useCallback(() => {
    if (!enabled || !audioRef.current) return;
    try {
      audioRef.current.volume = 0.01;
      void audioRef.current.play().catch(() => {});
    } catch {
      // ignore
    }
  }, [enabled]);

  // Keep <audio> keepalive synced with playing state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (enabled && isPlaying && track) {
      audio.volume = 0.01;
      void audio.play().catch(() => {});
    } else {
      try {
        audio.pause();
      } catch {
        // ignore
      }
    }
  }, [enabled, isPlaying, track?.videoId]);

  // Register MediaSession metadata & lock-screen / notification hardware controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
    const ms = navigator.mediaSession;
    const artSrc = getImageSrc(track.thumbnail);
    try {
      ms.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'Starfty',
        artwork: artSrc
          ? [
              { src: artSrc, sizes: '96x96', type: 'image/jpeg' },
              { src: artSrc, sizes: '192x192', type: 'image/jpeg' },
              { src: artSrc, sizes: '512x512', type: 'image/jpeg' },
            ]
          : [],
      });
    } catch {
      // ignore unsupported MediaMetadata
    }
  }, [track?.videoId, track?.title, track?.artist, track?.album, track?.thumbnail]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.playbackState = isPlaying ? 'playing' : track ? 'paused' : 'none';
  }, [isPlaying, track?.videoId]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // ignore unsupported action on browser
      }
    };

    safeSet('play', () => {
      unlockKeepAlive();
      onPlayRef.current();
    });
    safeSet('pause', () => onPauseRef.current());
    safeSet('previoustrack', () => onPrevRef.current());
    safeSet('nexttrack', () => onNextRef.current());
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      onSeekRef.current(Math.max(0, currentTimeRef.current - offset));
    });
    safeSet('seekforward', (details) => {
      const offset = details.seekOffset ?? 10;
      onSeekRef.current(Math.min(durationRef.current || 210, currentTimeRef.current + offset));
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        onSeekRef.current(details.seekTime);
      }
    });

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('seekbackward', null);
      safeSet('seekforward', null);
      safeSet('seekto', null);
    };
  }, [unlockKeepAlive]);

  // Update lock-screen progress scrubber periodically
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setPositionState !== 'function') return;
    const safeDur = Number.isFinite(duration) && duration > 0 ? duration : 210;
    const safePos = Math.min(safeDur, Math.max(0, Number.isFinite(currentTime) ? currentTime : 0));
    try {
      ms.setPositionState({
        duration: safeDur,
        playbackRate: isPlaying ? 1 : 0,
        position: safePos,
      });
    } catch {
      // ignore out-of-range position state
    }
  }, [track?.videoId, isPlaying, Math.floor(currentTime), Math.floor(duration)]);

  return { unlockKeepAlive };
}
