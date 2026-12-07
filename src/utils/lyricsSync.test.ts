import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateTimedLyrics, getActiveLyricIndex, parseLrc } from './lyricsSync.ts';

test('parseLrc parses [mm:ss.xx] lines and skips empty timestamps', () => {
  const sample = `
[00:21.68] Saat engkau tertidur
[00:31.99] Beda kota pisah raga
[00:37.44] 
[00:42.5] Lihat wajahmu di layar
`;
  const parsed = parseLrc(sample);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].timeSeconds, 21.68);
  assert.equal(parsed[0].text, 'Saat engkau tertidur');
  assert.equal(parsed[2].timeSeconds, 42.5);
});

test('estimateTimedLyrics distributes plain lyrics monotonically within duration', () => {
  const plain = 'Line one\nLine two is slightly longer\nLine three';
  const est = estimateTimedLyrics(plain, 120);
  assert.equal(est.length, 3);
  assert.ok(est[0].timeSeconds > 0);
  assert.ok(est[1].timeSeconds > est[0].timeSeconds);
  assert.ok(est[2].timeSeconds > est[1].timeSeconds);
  assert.ok(est[2].timeSeconds < 120);
});

test('getActiveLyricIndex returns active line index for playback time', () => {
  const lines = [
    { timeSeconds: 10, text: 'A' },
    { timeSeconds: 20, text: 'B' },
    { timeSeconds: 30, text: 'C' },
  ];
  assert.equal(getActiveLyricIndex(lines, 5), -1);
  assert.equal(getActiveLyricIndex(lines, 10), 0);
  assert.equal(getActiveLyricIndex(lines, 24.5), 1);
  assert.equal(getActiveLyricIndex(lines, 35), 2);
});
