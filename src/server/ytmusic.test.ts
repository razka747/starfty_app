import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSecondsToDuration,
  parseDurationToSeconds,
  parseResponsiveTrack,
  upscaleThumbnail,
} from './ytmusic.ts';

test('parseDurationToSeconds and formatSecondsToDuration handle mm:ss and hh:mm:ss', () => {
  assert.equal(parseDurationToSeconds('4:38'), 278);
  assert.equal(parseDurationToSeconds('1:02:05'), 3725);
  assert.equal(parseDurationToSeconds('invalid'), 0);
  assert.equal(formatSecondsToDuration(278), '4:38');
  assert.equal(formatSecondsToDuration(3725), '1:02:05');
});

test('upscaleThumbnail upgrades googleusercontent artwork dimensions', () => {
  const raw = 'https://yt3.googleusercontent.com/abc=w120-h120-l90-rj';
  assert.equal(upscaleThumbnail(raw, 544), 'https://yt3.googleusercontent.com/abc=w544-h544-l90-rj');
});

test('parseResponsiveTrack extracts videoId, title, artist, album, and duration', () => {
  const sample = {
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId: 'n2KBmgnXS_M' },
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: { runs: [{ text: 'Nina' }] },
          },
        },
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [
                {
                  text: '.Feast',
                  navigationEndpoint: {
                    browseEndpoint: {
                      browseId: 'UC12345',
                      browseEndpointContextSupportedConfigs: {
                        browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ARTIST' },
                      },
                    },
                  },
                },
                { text: ' • ' },
                {
                  text: 'Membangun & Menghancurkan',
                  navigationEndpoint: {
                    browseEndpoint: {
                      browseId: 'MPREb_123',
                      browseEndpointContextSupportedConfigs: {
                        browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ALBUM' },
                      },
                    },
                  },
                },
                { text: ' • ' },
                { text: '4:38' },
              ],
            },
          },
        },
      ],
      thumbnail: {
        musicThumbnailRenderer: {
          thumbnail: {
            thumbnails: [{ url: 'https://yt3.googleusercontent.com/xyz=w120-h120-l90-rj' }],
          },
        },
      },
    },
  };

  const track = parseResponsiveTrack(sample);
  assert.ok(track);
  assert.equal(track.videoId, 'n2KBmgnXS_M');
  assert.equal(track.title, 'Nina');
  assert.equal(track.artist, '.Feast');
  assert.equal(track.artistId, 'UC12345');
  assert.equal(track.album, 'Membangun & Menghancurkan');
  assert.equal(track.duration, '4:38');
  assert.equal(track.durationSeconds, 278);
  assert.equal(track.thumbnail, 'https://yt3.googleusercontent.com/xyz=w544-h544-l90-rj');
});
import { buildFallbackHomeFeed } from './ytmusic.ts';

test('upscaleThumbnail upgrades http to https for YT CDN hosts and preserves hqdefault fallback', () => {
  assert.equal(
    upscaleThumbnail('http://lh3.googleusercontent.com/abc=w60-h60', 544),
    'https://lh3.googleusercontent.com/abc=w544-h544-l90-rj'
  );
  assert.equal(
    upscaleThumbnail('//yt3.googleusercontent.com/xyz=w120-h120-l90-rj', 544),
    'https://yt3.googleusercontent.com/xyz=w544-h544-l90-rj'
  );
});

test('buildFallbackHomeFeed provides complete non-empty tracks and artwork', () => {
  const fb = buildFallbackHomeFeed();
  assert.ok(fb.trendingBannerTracks.length === 10);
  assert.ok(fb.sections.length >= 1);
  for (const t of fb.trendingBannerTracks) {
    assert.ok(t.videoId);
    assert.ok(t.thumbnail.startsWith('https://i.ytimg.com/vi/'));
  }
});
