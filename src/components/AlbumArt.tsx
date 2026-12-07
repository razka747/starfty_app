import { useEffect, useState } from 'react';
import { Disc3, Star } from 'lucide-react';
import {
  getImageSrc,
  getYtFallbackThumbUrl,
  normalizeExternalImageUrl,
} from '../utils/playerState';

interface AlbumArtProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  variant?: 'track' | 'artist' | 'lunar';
  fallbackVideoId?: string;
}

export function AlbumArt({
  src,
  alt,
  className = 'w-12 h-12',
  rounded = 'md',
  variant = 'track',
  fallbackVideoId,
}: AlbumArtProps) {
  // Stage 0: primary proxied/resolved URL
  // Stage 1: direct normalized HTTPS URL (bypass proxy if proxy errored transiently)
  // Stage 2: guaranteed YouTube hqdefault thumbnail via proxy if fallbackVideoId is given
  // Stage 3: Lunar Blue placeholder icon
  const [stage, setStage] = useState<number>(0);

  useEffect(() => {
    setStage(0);
  }, [src, fallbackVideoId]);

  const radiusClass =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === 'xl'
      ? 'rounded-xl'
      : rounded === 'lg'
      ? 'rounded-lg'
      : rounded === 'sm'
      ? 'rounded'
      : 'rounded-md';

  const primaryUrl = src ? getImageSrc(src) : '';
  const directUrl = src ? normalizeExternalImageUrl(src) : '';
  const ytFallbackRaw = fallbackVideoId ? getYtFallbackThumbUrl(fallbackVideoId) : '';
  const ytFallbackProxied = ytFallbackRaw ? getImageSrc(ytFallbackRaw) : '';

  const candidates: string[] = [];
  if (primaryUrl) candidates.push(primaryUrl);
  if (directUrl && directUrl !== primaryUrl && directUrl.startsWith('https://')) {
    candidates.push(directUrl);
  }
  if (ytFallbackProxied && !candidates.includes(ytFallbackProxied)) {
    candidates.push(ytFallbackProxied);
  }
  if (ytFallbackRaw && !candidates.includes(ytFallbackRaw)) {
    candidates.push(ytFallbackRaw);
  }

  const activeSrc = candidates[stage] || '';

  if (!activeSrc) {
    return (
      <div
        className={`${className} ${radiusClass} shrink-0 flex items-center justify-center bg-gradient-to-br from-[#172B52] via-[#0F1D38] to-[#081020] border border-[#93C5FD]/15 text-[#93C5FD]/70 select-none overflow-hidden`}
        aria-label={alt}
      >
        {variant === 'lunar' ? (
          <Star className="w-1/2 h-1/2 stroke-[1.75]" />
        ) : (
          <Disc3 className="w-1/2 h-1/2 stroke-[1.75]" />
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="eager"
      decoding="async"
      onError={() => setStage((s) => s + 1)}
      className={`${className} ${radiusClass} shrink-0 object-cover bg-[#0F1D38] select-none`}
    />
  );
}
