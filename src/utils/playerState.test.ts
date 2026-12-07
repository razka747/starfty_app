import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTrackToPlaylist,
  formatPlaybackTime,
  getNextTrackIndex,
  getPrevTrackIndex,
  mergeQueueWithRadio,
  removeTrackFromPlaylist,
  toggleTrackInList,
} from './playerState.ts';
import type { Track, UserPlaylist } from '../types/music.ts';

const mkTrack = (id: string): Track => ({
  videoId: id,
  title: `Track ${id}`,
  artist: 'Artist',
  duration: '3:00',
  durationSeconds: 180,
  thumbnail: '',
});

test('formatPlaybackTime formats seconds cleanly', () => {
  assert.equal(formatPlaybackTime(0), '0:00');
  assert.equal(formatPlaybackTime(227), '3:47');
  assert.equal(formatPlaybackTime(-5), '0:00');
});

test('getNextTrackIndex handles repeat off, all, one, and shuffle', () => {
  assert.equal(getNextTrackIndex(3, 0, 'off', false), 1);
  assert.equal(getNextTrackIndex(3, 2, 'off', false), -1);
  assert.equal(getNextTrackIndex(3, 2, 'all', false), 0);
  assert.equal(getNextTrackIndex(3, 1, 'one', false), 1);
  // Shuffle avoids repeating same index when queueLength > 1
  assert.equal(getNextTrackIndex(3, 1, 'off', true, () => 0.4), 2);
});

test('getPrevTrackIndex restarts track if >3s elapsed, otherwise goes previous', () => {
  assert.equal(getPrevTrackIndex(3, 1, 5, 'off'), 1);
  assert.equal(getPrevTrackIndex(3, 1, 2, 'off'), 0);
  assert.equal(getPrevTrackIndex(3, 0, 1, 'all'), 2);
});

test('playlist and liked tracks mutations avoid duplicates', () => {
  const t1 = mkTrack('v1');
  const t2 = mkTrack('v2');
  let liked = toggleTrackInList([], t1);
  assert.equal(liked.length, 1);
  liked = toggleTrackInList(liked, t1);
  assert.equal(liked.length, 0);

  let pls: UserPlaylist[] = [
    { id: 'p1', name: 'Moon', description: '', creator: 'Raz', tracks: [t1], createdAt: 1 },
  ];
  pls = addTrackToPlaylist(pls, 'p1', t1);
  assert.equal(pls[0].tracks.length, 1);
  pls = addTrackToPlaylist(pls, 'p1', t2);
  assert.equal(pls[0].tracks.length, 2);
  pls = removeTrackFromPlaylist(pls, 'p1', 'v1');
  assert.equal(pls[0].tracks.length, 1);

  const merged = mergeQueueWithRadio([t1], [t1, t2]);
  assert.equal(merged.length, 2);
});

import { buildQuickAccessItems, upsertRecentItem } from './playerState.ts';
import type { QuickAccessItem } from '../types/music.ts';

test('buildQuickAccessItems caps at 6, evicts oldest played item, excludes Liked Songs, and includes added playlists', () => {
  const playlistTrack: Track = {
    videoId: 'v2',
    title: 'Secukupnya',
    artist: 'Hindia',
    album: 'Menari Dengan Bayangan',
    albumId: 'MPREb_2',
    duration: '3:29',
    durationSeconds: 209,
    thumbnail: 'thumb2',
  };

  let recent: QuickAccessItem[] = [];
  // Ignoring liked kind
  recent = upsertRecentItem(recent, {
    id: 'liked',
    title: 'Liked Songs',
    subtitle: '1 song',
    thumbnail: '',
    kind: 'liked',
  });
  assert.equal(recent.length, 0);

  // Play 7 tracks -> oldest (track:s1) must be evicted, max 6 kept
  for (let i = 1; i <= 7; i++) {
    recent = upsertRecentItem(recent, {
      id: `track:s${i}`,
      title: `Song ${i}`,
      subtitle: 'Artist',
      thumbnail: `t${i}`,
      kind: 'track',
      track: mkTrack(`s${i}`),
    });
  }
  assert.equal(recent.length, 6);
  assert.equal(recent[0].id, 'track:s7');
  assert.ok(!recent.some((r) => r.id === 'track:s1'));

  const itemsMaxed = buildQuickAccessItems({
    recentItems: recent,
    userPlaylists: [
      {
        id: 'p1',
        name: 'Lunar Night Drive',
        description: '',
        creator: 'Raz',
        tracks: [playlistTrack],
        createdAt: 1,
      },
    ],
    savedPlaylists: [
      {
        browseId: 'VL123',
        title: 'Saved Playlist',
        subtitle: 'Artist',
        thumbnail: 'thumb3',
        type: 'Playlist',
      },
    ],
  });
  assert.equal(itemsMaxed.length, 6);
  assert.ok(!itemsMaxed.some((i) => i.kind === 'liked'));

  // With fewer than 6 played items, added playlists appear without Liked Songs or empty playlists
  const itemsWithPlaylists = buildQuickAccessItems({
    recentItems: recent.slice(0, 2),
    userPlaylists: [
      {
        id: 'p1',
        name: 'Lunar Night Drive',
        description: '',
        creator: 'Raz',
        tracks: [playlistTrack],
        createdAt: 1,
      },
      {
        id: 'p-empty',
        name: 'Empty Playlist',
        description: '',
        creator: 'Raz',
        tracks: [],
        createdAt: 2,
      },
    ],
    savedPlaylists: [
      {
        browseId: 'VL123',
        title: 'Saved Playlist',
        subtitle: 'Artist',
        thumbnail: 'thumb3',
        type: 'Playlist',
      },
    ],
  });

  const ids = itemsWithPlaylists.map((i) => i.id);
  assert.ok(!ids.includes('liked'));
  assert.ok(ids.includes('user:p1'));
  assert.ok(!ids.includes('user:p-empty'));
  assert.ok(ids.includes('ytm:VL123'));
  assert.ok(itemsWithPlaylists.length <= 6);
});

import {
  buildTrendingBannerTracks,
  DEFAULT_USER_PROFILE,
  getAccountInitial,
  isSafeAvatarUrl,
  isValidEmailInput,
  isValidPhoneInput,
  normalizePhoneInput,
  sanitizeUserProfile,
} from './playerState.ts';

test('buildTrendingBannerTracks deduplicates and caps at 10 tracks', () => {
  const input = [
    ...Array.from({ length: 12 }, (_, i) => mkTrack(`t${i + 1}`)),
    mkTrack('t1'),
    mkTrack('t2'),
  ];
  const banner = buildTrendingBannerTracks(input, 10);
  assert.equal(banner.length, 10);
  assert.equal(banner[0].videoId, 't1');
  assert.equal(banner[9].videoId, 't10');
});

test('getAccountInitial and sanitizeUserProfile normalize user account data', () => {
  assert.equal(getAccountInitial('  luna '), 'L');
  assert.equal(getAccountInitial('   '), 'R');

  const normalized = sanitizeUserProfile({
    name: '  Aria Moon  ',
    handle: 'aria moon',
    bio: '  Night owl listener  ',
    avatarUrl: 'https://example.com/avatar.png',
  });
  assert.equal(normalized.name, 'Aria Moon');
  assert.equal(normalized.handle, '@aria_moon');
  assert.equal(normalized.bio, 'Night owl listener');
  assert.equal(normalized.avatarUrl, 'https://example.com/avatar.png');

  const unsafeAvatar = sanitizeUserProfile({
    name: 'Test',
    avatarUrl: 'javascript:alert(1)',
  });
  assert.equal(unsafeAvatar.avatarUrl, '');

  const fallbackUsed = sanitizeUserProfile({ name: '   ', handle: '', bio: '' });
  assert.equal(fallbackUsed.name, DEFAULT_USER_PROFILE.name);
  assert.equal(fallbackUsed.handle, DEFAULT_USER_PROFILE.handle);
  assert.equal(fallbackUsed.bio, '');
});

test('email, phone, and safe avatar URL validators enforce proper formats', () => {
  assert.equal(isSafeAvatarUrl('https://lh3.googleusercontent.com/a/abc'), true);
  assert.equal(isSafeAvatarUrl('/assets/aistudio/image_b2c4dc0b.png'), true);
  assert.equal(isSafeAvatarUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAvatarUrl('data:text/html,<script>'), false);

  assert.equal(isValidEmailInput('User@Example.COM'), true);
  assert.equal(isValidEmailInput('invalid-email'), false);

  assert.equal(normalizePhoneInput('0812 3456 7890'), '+6281234567890');
  assert.equal(isValidPhoneInput('081234567890'), true);
  assert.equal(isValidPhoneInput('123'), false);
});

import {
  getImageSrc,
  getYtFallbackThumbUrl,
  normalizeExternalImageUrl,
} from './playerState.ts';

test('getImageSrc and normalizeExternalImageUrl handle expanded YT/Google CDN hosts cleanly', () => {
  assert.equal(
    normalizeExternalImageUrl('http://lh4.googleusercontent.com/abc=w120-h120'),
    'https://lh4.googleusercontent.com/abc=w120-h120'
  );
  assert.equal(
    getImageSrc('https://yt4.ggpht.com/avatar=s176-c-k-c0x00ffffff-no-rj'),
    '/api/img?url=https%3A%2F%2Fyt4.ggpht.com%2Favatar%3Ds176-c-k-c0x00ffffff-no-rj'
  );
  assert.equal(
    getImageSrc('https://i2.ytimg.com/vi/n2KBmgnXS_M/hqdefault.jpg'),
    '/api/img?url=https%3A%2F%2Fi2.ytimg.com%2Fvi%2Fn2KBmgnXS_M%2Fhqdefault.jpg'
  );
  assert.equal(getImageSrc('/assets/aistudio/image_b2c4dc0b.png'), '/assets/aistudio/image_b2c4dc0b.png');
  assert.equal(getImageSrc('javascript:alert(1)'), '');
  assert.equal(getYtFallbackThumbUrl('n2KBmgnXS_M'), 'https://i.ytimg.com/vi/n2KBmgnXS_M/hqdefault.jpg');
  assert.equal(getYtFallbackThumbUrl('bad/id'), '');
});

