import type { SyncedLyricLine } from '../types/music.ts';

const LRC_LINE_RE = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

export function parseLrc(lrcText: string): SyncedLyricLine[] {
  if (!lrcText) return [];
  const lines: SyncedLyricLine[] = [];
  for (const rawLine of lrcText.split(/\r?\n/)) {
    const match = rawLine.trim().match(LRC_LINE_RE);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const fracRaw = match[3] || '0';
    const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
    const text = match[4].trim();
    if (!text) continue;
    lines.push({
      timeSeconds: Number((mins * 60 + secs + frac).toFixed(2)),
      text,
    });
  }
  return lines.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

export function estimateTimedLyrics(
  plainLyrics: string,
  durationSeconds: number
): SyncedLyricLine[] {
  const rawLines = plainLyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) return [];

  const safeDuration = Math.max(30, durationSeconds || 210);
  const introOffset = Math.min(12, safeDuration * 0.06);
  const outroMargin = Math.min(10, safeDuration * 0.05);
  const usable = Math.max(15, safeDuration - introOffset - outroMargin);

  // Weight duration of each line slightly by character count for natural singing cadence
  const weights = rawLines.map((l) => Math.max(12, l.length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let cursor = introOffset;
  return rawLines.map((text, idx) => {
    const lineStart = Number(cursor.toFixed(2));
    cursor += (weights[idx] / totalWeight) * usable;
    return {
      timeSeconds: lineStart,
      text,
    };
  });
}

export function getActiveLyricIndex(
  lines: SyncedLyricLine[],
  currentTimeSeconds: number
): number {
  if (!lines || lines.length === 0) return -1;
  if (currentTimeSeconds < lines[0].timeSeconds) return -1;
  let active = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].timeSeconds <= currentTimeSeconds + 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
