import { useState } from 'react';
import { Heart, Play } from 'lucide-react';
import type { HomeFeed, QuickAccessItem, Track } from '../types/music';
import { buildTrendingBannerTracks } from '../utils/playerState';
import { AlbumArt } from './AlbumArt';
import { TrendingBanner } from './TrendingBanner';

interface HomeViewProps {
  feed: HomeFeed | null;
  loading: boolean;
  error: string | null;
  currentVideoId?: string;
  isPlaying: boolean;
  likedIds: Set<string>;
  quickAccessItems: QuickAccessItem[];
  onRetry: () => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onPlayAll: (tracks: Track[], shuffle?: boolean) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylist: (browseId: string) => void;
  onOpenArtist: (browseId: string) => void;
  onOpenLiked: () => void;
  onOpenUserPlaylist: (id: string) => void;
  onPlayQuickItem: (item: QuickAccessItem) => void;
}

type HomeTab = 'all' | 'music' | 'albums' | 'playlists' | 'charts';

export function HomeView({
  feed,
  loading,
  error,
  currentVideoId,
  isPlaying,
  likedIds,
  quickAccessItems,
  onRetry,
  onPlayTrack,
  onPlayAll,
  onToggleLike,
  onAddToQueue,
  onOpenPlaylist,
  onOpenArtist,
  onOpenLiked,
  onOpenUserPlaylist,
  onPlayQuickItem,
}: HomeViewProps) {
  const [activeTab, setActiveTab] = useState<HomeTab>('all');

  if (loading && !feed) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 w-20 rounded-xl bg-white/[0.05] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-white/[0.05] animate-pulse" />
          ))}
        </div>
        <div className="h-56 rounded-2xl bg-white/[0.05] animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-2xl bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !feed) {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm text-[#F0F6FF] font-medium">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-5 py-2 rounded-full bg-[#38BDF8] text-[#040812] text-xs font-semibold hover:bg-[#7DD3FC] transition-colors"
        >
          Retry Starfty
        </button>
      </div>
    );
  }

  if (!feed) return null;

  const quickItems = quickAccessItems.slice(0, 6);
  const trendingBannerTracks = buildTrendingBannerTracks(
    feed.trendingBannerTracks?.length ? feed.trendingBannerTracks : feed.featuredTracks,
    10
  );

  const handleOpenQuickItem = (item: QuickAccessItem) => {
    if (item.kind === 'liked') {
      onOpenLiked();
    } else if (item.kind === 'user-playlist' && item.userPlaylistId) {
      onOpenUserPlaylist(item.userPlaylistId);
    } else if (item.kind === 'ytm-playlist' && item.browseId) {
      onOpenPlaylist(item.browseId);
    } else if (item.kind === 'track' && item.track) {
      onPlayTrack(item.track);
    }
  };

  const filteredSections = feed.sections.filter((sec) => {
    if (activeTab === 'all') return true;
    const t = sec.title.toLowerCase();
    if (activeTab === 'music') {
      return sec.items.some((it) => it.kind === 'track');
    }
    if (activeTab === 'albums') {
      return sec.items.some((it) => it.kind === 'album' || it.kind === 'artist');
    }
    if (activeTab === 'playlists') {
      return sec.items.some((it) => it.kind === 'playlist');
    }
    if (activeTab === 'charts') {
      return t.includes('chart') || t.includes('popular') || t.includes('trend') || t.includes('top');
    }
    return true;
  });

  return (
    <div className="pb-6 md:pb-10">
      {/* Subtle Lunar Header Gradient Wash */}
      <div className="bg-gradient-to-b from-[#162C56]/55 via-[#0B1730]/25 to-transparent px-3 sm:px-4 md:px-6 pt-3.5 sm:pt-4 md:pt-5 pb-4 sm:pb-5 space-y-3.5 sm:space-y-4 md:space-y-5">
        {/* Segmented Category Filter Bar */}
        <div className="overflow-x-auto no-scrollbar">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#050B18]/75 border border-white/[0.06]"
            role="tablist"
            aria-label="Home categories"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'music', label: 'Music' },
                { id: 'albums', label: 'Albums' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'charts', label: 'Charts' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.97] ${
                  activeTab === tab.id
                    ? 'bg-[#F0F6FF] text-[#040812] shadow-sm'
                    : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Access Grid (Max 6 Played & Added Playlist Cards; 3-col on desktop) */}
        {quickItems.length > 0 && (
          <div
            aria-label="Played and saved albums"
            className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            {quickItems.map((item) => (
              <div
                key={item.id}
                className="group relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-white/[0.045] hover:bg-white/[0.095] transition-colors duration-150 overflow-hidden pr-2 sm:pr-3 active:scale-[0.99]"
              >
                <button
                  type="button"
                  onClick={() => handleOpenQuickItem(item)}
                  className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0 text-left min-h-[54px]"
                >
                  {item.kind === 'liked' ? (
                    <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-gradient-to-br from-[#2563EB] via-[#38BDF8] to-[#BAE6FD] flex items-center justify-center">
                      <Heart className="w-5 h-5 sm:w-6 sm:h-6 text-[#040812] fill-[#040812]" />
                    </div>
                  ) : (
                    <AlbumArt
                      src={item.thumbnail}
                      alt={item.title}
                      fallbackVideoId={item.track?.videoId}
                      className="w-12 h-12 sm:w-14 sm:h-14 shrink-0"
                      rounded="sm"
                    />
                  )}
                  <div className="min-w-0 flex-1 py-1">
                    <span className="block font-display font-semibold text-xs sm:text-sm text-[#F0F6FF] truncate">
                      {item.title}
                    </span>
                    <span className="block text-[10px] sm:text-[11px] text-[#8FA8C8] truncate">
                      {item.subtitle}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onPlayQuickItem(item)}
                  aria-label={`Play ${item.title}`}
                  className="hidden sm:flex w-9 h-9 rounded-full bg-[#38BDF8] text-[#040812] items-center justify-center shadow-[0_6px_20px_rgba(56,189,248,0.4)] opacity-0 group-hover:opacity-100 focus:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 shrink-0"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-3 sm:px-4 md:px-6 space-y-7 md:space-y-9">
        {/* Interactive Top 10 Trending Music Banner */}
        {(activeTab === 'all' || activeTab === 'music' || activeTab === 'charts') &&
          trendingBannerTracks.length > 0 && (
            <TrendingBanner
              tracks={trendingBannerTracks}
              currentVideoId={currentVideoId}
              isPlaying={isPlaying}
              likedIds={likedIds}
              onPlayTrack={onPlayTrack}
              onPlayAll={(list) => onPlayAll(list, false)}
              onToggleLike={onToggleLike}
              onAddToQueue={onAddToQueue}
            />
          )}

        {/* Starfty Content Shelves */}
        {filteredSections.map((section) => {
          const trackItems = section.items
            .filter((i): i is { kind: 'track'; data: Track } => i.kind === 'track')
            .map((i) => i.data);

          return (
            <section key={section.id} aria-label={section.title} className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 flex-1 font-display font-bold text-base sm:text-lg md:text-xl text-[#F0F6FF] tracking-tight truncate">
                  {section.title}
                </h2>
                {trackItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onPlayAll(trackItems, false)}
                    className="min-h-[34px] px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.09] text-xs font-semibold text-[#93C5FD] hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0"
                  >
                    Play all
                  </button>
                )}
              </div>

              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-4 xl:grid-cols-5 md:gap-4 no-scrollbar">
                {section.items.slice(0, 10).map((entry, idx) => {
                  if (entry.kind === 'track') {
                    const t = entry.data;
                    const isCurrent = t.videoId === currentVideoId;
                    return (
                      <div
                        key={`${t.videoId}-${idx}`}
                        className="group w-[154px] shrink-0 snap-start md:w-auto p-2.5 sm:p-3 rounded-2xl lunar-tile flex flex-col"
                      >
                        <div className="relative aspect-square mb-2.5 sm:mb-3 overflow-hidden rounded-xl">
                          <AlbumArt
                            src={t.thumbnail}
                            alt={t.title}
                            fallbackVideoId={t.videoId}
                            className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200 ease-out"
                            rounded="lg"
                          />
                          {isCurrent && isPlaying && (
                            <div
                              aria-hidden="true"
                              className="absolute left-2 bottom-2 flex items-end gap-0.5 h-4 px-1.5 py-0.5 rounded-md bg-[#040812]/80 backdrop-blur-sm"
                            >
                              {[0, 140, 260].map((d, i) => (
                                <span
                                  key={i}
                                  className="w-0.5 h-3 rounded-full bg-[#38BDF8] animate-starfty-beat"
                                  style={{ animationDelay: `${d}ms` }}
                                />
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => onPlayTrack(t, trackItems)}
                            aria-label={`Play ${t.title}`}
                            className="absolute right-2 bottom-2 w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#38BDF8] text-[#040812] flex items-center justify-center shadow-[0_8px_24px_rgba(56,189,248,0.45)] opacity-95 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 md:translate-y-1.5 md:group-hover:translate-y-0 transition-all duration-150 active:scale-95"
                          >
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPlayTrack(t, trackItems)}
                          className={`text-left text-xs sm:text-sm font-semibold truncate hover:underline ${
                            isCurrent ? 'text-[#38BDF8]' : 'text-[#F0F6FF]'
                          }`}
                        >
                          {t.title}
                        </button>
                        <p className="text-[11px] sm:text-xs text-[#8FA8C8] truncate mt-0.5">
                          {t.artist} · {t.duration}
                        </p>
                      </div>
                    );
                  }

                  if (entry.kind === 'artist') {
                    const ar = entry.data;
                    return (
                      <button
                        key={`${ar.browseId}-${idx}`}
                        type="button"
                        onClick={() => onOpenArtist(ar.browseId)}
                        className="group w-[146px] shrink-0 snap-start md:w-auto p-2.5 sm:p-3 rounded-2xl lunar-tile flex flex-col text-left"
                      >
                        <div className="relative aspect-square mb-2.5 sm:mb-3 w-full overflow-hidden rounded-full">
                          <AlbumArt
                            src={ar.thumbnail}
                            alt={ar.name}
                            className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200 ease-out"
                            rounded="full"
                            variant="artist"
                          />
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-[#F0F6FF] truncate w-full">
                          {ar.name}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#8FA8C8] truncate mt-0.5">
                          Artist
                        </p>
                      </button>
                    );
                  }

                  const col = entry.data;
                  return (
                    <div
                      key={`${col.browseId}-${idx}`}
                      className="group w-[154px] shrink-0 snap-start md:w-auto p-2.5 sm:p-3 rounded-2xl lunar-tile flex flex-col"
                    >
                      <div className="relative aspect-square mb-2.5 sm:mb-3 overflow-hidden rounded-xl">
                        <AlbumArt
                          src={col.thumbnail}
                          alt={col.title}
                          className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200 ease-out"
                          rounded="lg"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenPlaylist(col.browseId)}
                          aria-label={`Open ${col.title}`}
                          className="absolute right-2 bottom-2 w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#38BDF8] text-[#040812] flex items-center justify-center shadow-[0_8px_24px_rgba(56,189,248,0.45)] opacity-95 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 md:translate-y-1.5 md:group-hover:translate-y-0 transition-all duration-150 active:scale-95"
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenPlaylist(col.browseId)}
                        className="text-left text-xs sm:text-sm font-semibold text-[#F0F6FF] truncate hover:underline"
                      >
                        {col.title}
                      </button>
                      <p className="text-[11px] sm:text-xs text-[#8FA8C8] truncate mt-0.5">
                        {entry.kind === 'album'
                          ? `${entry.data.artist} · ${entry.data.year || 'Album'}`
                          : entry.data.subtitle}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
