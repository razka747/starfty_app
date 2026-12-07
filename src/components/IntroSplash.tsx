import { useEffect, useState, type CSSProperties } from 'react';

interface StarShard {
  points: string;
  sx: string;
  sy: string;
  sr: string;
  delay: string;
  fill: string;
}

function buildStarShards(): { shards: StarShard[]; outlinePoints: string } {
  const cx = 100;
  const cy = 100;
  const outerR = 70;
  const innerR = 30;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const pt = (r: number, deg: number) => ({
    x: Number((cx + r * Math.cos(toRad(deg))).toFixed(2)),
    y: Number((cy + r * Math.sin(toRad(deg))).toFixed(2)),
  });

  const scatterOffsets = [
    { sx: '0px', sy: '-52px', sr: '-32deg', delay: '0ms', fill: 'url(#star-shard-a)' },
    { sx: '50px', sy: '-18px', sr: '34deg', delay: '70ms', fill: 'url(#star-shard-b)' },
    { sx: '34px', sy: '46px', sr: '-26deg', delay: '140ms', fill: 'url(#star-shard-a)' },
    { sx: '-34px', sy: '46px', sr: '28deg', delay: '210ms', fill: 'url(#star-shard-b)' },
    { sx: '-50px', sy: '-18px', sr: '-30deg', delay: '280ms', fill: 'url(#star-shard-a)' },
  ];

  const allOutlinePts: string[] = [];
  const shards: StarShard[] = scatterOffsets.map((cfg, k) => {
    const tipDeg = -90 + k * 72;
    const leftValley = pt(innerR, tipDeg - 36);
    const tip = pt(outerR, tipDeg);
    const rightValley = pt(innerR, tipDeg + 36);
    allOutlinePts.push(`${tip.x},${tip.y}`, `${rightValley.x},${rightValley.y}`);

    return {
      points: `${cx},${cy} ${leftValley.x},${leftValley.y} ${tip.x},${tip.y} ${rightValley.x},${rightValley.y}`,
      ...cfg,
    };
  });

  return { shards, outlinePoints: allOutlinePts.join(' ') };
}

const { shards: STAR_SHARDS, outlinePoints: STAR_OUTLINE_POINTS } = buildStarShards();

const INTRO_SESSION_KEY = 'starfty_intro_shown_v1';

function shouldSkipIntro(): boolean {
  if (typeof window === 'undefined') return true;
  if (
    window.name === 'starfty-google-oauth' ||
    window.location.search.includes('oauth_popup=1')
  ) {
    return true;
  }
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Full-screen Lunar Blue splash showing 5 star shards flying together
 * and locking into the unified Starfty star emblem once per app session.
 */
export function IntroSplash() {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>(() =>
    shouldSkipIntro() ? 'done' : 'visible'
  );

  useEffect(() => {
    if (phase !== 'visible') return;
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore storage restriction
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const holdMs = reducedMotion ? 700 : 2450;

    const fadeTimer = window.setTimeout(() => {
      setPhase((prev) => (prev === 'visible' ? 'fading' : prev));
    }, holdMs);

    return () => {
      window.clearTimeout(fadeTimer);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'fading') return;
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 450);
    return () => window.clearTimeout(doneTimer);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      role="status"
      aria-label="Memuat Starfty"
      onClick={() => setPhase('fading')}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#040812] select-none transition-all duration-[450ms] ease-out ${
        phase === 'fading' ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient Lunar Blue nebula glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[360px] h-[360px] rounded-full bg-[#38BDF8]/16 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[220px] h-[220px] rounded-full bg-[#2563EB]/25 blur-[70px]"
      />

      <div className="relative flex flex-col items-center gap-5">
        {/* Reassembling 5-Shard Star Emblem */}
        <div className="relative w-32 h-32 flex items-center justify-center">
          <div
            aria-hidden="true"
            className="animate-starfty-star-flash absolute w-24 h-24 rounded-3xl bg-gradient-to-br from-[#2563EB]/45 via-[#3B82F6]/35 to-[#38BDF8]/50 blur-xl"
          />

          <div
            aria-hidden="true"
            className="absolute inset-2 rounded-full border border-[#38BDF8]/45 animate-starfty-intro-ring"
          />

          <div
            aria-hidden="true"
            className="absolute inset-1 animate-starfty-intro-orbit"
          >
            <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#BAE6FD] shadow-[0_0_12px_rgba(186,230,253,0.95)]" />
          </div>

          <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-[#0B1733]/90 via-[#10244D]/90 to-[#16346B]/90 border border-[#38BDF8]/30 shadow-[0_14px_45px_rgba(56,189,248,0.38)] flex items-center justify-center overflow-visible">
            <svg
              viewBox="0 0 200 200"
              className="w-20 h-20 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="star-shard-a" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#93C5FD" />
                </linearGradient>
                <linearGradient id="star-shard-b" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#60A5FA" />
                  <stop offset="100%" stopColor="#BAE6FD" />
                </linearGradient>
              </defs>

              {STAR_SHARDS.map((shard, idx) => (
                <polygon
                  key={idx}
                  points={shard.points}
                  fill={shard.fill}
                  className="animate-starfty-shard"
                  style={
                    {
                      '--sx': shard.sx,
                      '--sy': shard.sy,
                      '--sr': shard.sr,
                      animationDelay: shard.delay,
                    } as CSSProperties
                  }
                />
              ))}

              <polygon
                points={STAR_OUTLINE_POINTS}
                fill="none"
                stroke="#E0F2FE"
                strokeWidth="3.5"
                strokeLinejoin="round"
                pathLength={100}
                className="animate-starfty-star-lock"
              />
            </svg>
          </div>
        </div>

        {/* Wordmark */}
        <div className="text-center space-y-1">
          <h1 className="animate-starfty-intro-wordmark font-display font-extrabold text-3xl sm:text-4xl text-[#F0F6FF]">
            Starfty
          </h1>
          <p className="animate-starfty-intro-sub text-xs font-medium tracking-[0.22em] uppercase text-[#93C5FD]/80">
            Lunar Blue Music
          </p>
        </div>
      </div>
    </div>
  );
}
