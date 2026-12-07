import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  DatabaseZap,
  Download,
  ExternalLink,
  Heart,
  KeyRound,
  LogOut,
  Mail,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/supabase';
import type {
  AuthUser,
  FollowSummary,
  PlaylistSummary,
  TokenStats,
  Track,
  UserPlaylist,
} from '../types/music';
import { getAccountInitial, getImageSrc } from '../utils/playerState';
import {
  AccountSettingsModal,
  EditProfileModal,
  FollowNetworkModal,
  type SettingsTab,
} from './AccountModals';
import { AlbumArt } from './AlbumArt';
import { TrackRow } from './TrackRow';

interface AccountViewProps {
  user: AuthUser;
  likedTracks: Track[];
  userPlaylists: UserPlaylist[];
  savedPlaylists: PlaylistSummary[];
  recentCount: number;
  backgroundKeepAlive: boolean;
  autoRadio: boolean;
  tokenStats: TokenStats | null;
  currentVideoId?: string;
  isPlaying: boolean;
  likedIds: Set<string>;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onToggleBackgroundKeepAlive: () => void;
  onToggleAutoRadio: () => void;
  onClearRecentHistory: () => void;
  onRefreshTokenStats: () => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenLiked: () => void;
  onOpenUserPlaylist: (id: string) => void;
  onOpenSavedPlaylist: (browseId: string) => void;
  onOpenArtist: (artistId?: string, artistName?: string) => void;
  onCreatePlaylist: () => void;
  onNotify: (msg: string) => void;
  canInstallApp: boolean;
  isAppInstalled: boolean;
  isIosDevice: boolean;
  isInIframe: boolean;
  onInstallApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function AccountView({
  user,
  likedTracks,
  userPlaylists,
  savedPlaylists,
  recentCount,
  backgroundKeepAlive,
  autoRadio,
  tokenStats,
  currentVideoId,
  isPlaying,
  likedIds,
  onUserUpdated,
  onLogout,
  onToggleBackgroundKeepAlive,
  onToggleAutoRadio,
  onClearRecentHistory,
  onRefreshTokenStats,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenLiked,
  onOpenUserPlaylist,
  onOpenSavedPlaylist,
  onOpenArtist,
  onCreatePlaylist,
  onNotify,
  canInstallApp,
  isAppInstalled,
  isIosDevice,
  isInIframe,
  onInstallApp,
}: AccountViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('password');

  const [followModalOpen, setFollowModalOpen] = useState(false);
  const [followModalTab, setFollowModalTab] = useState<'followers' | 'following' | 'discover'>('followers');
  const [followSummary, setFollowSummary] = useState<FollowSummary | null>(null);
  const [followLoading, setFollowLoading] = useState(false);

  const [showAllPlaylists, setShowAllPlaylists] = useState(false);
  const [showAllLiked, setShowAllLiked] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installingApp, setInstallingApp] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const downloadSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', onDocClick);
    }
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const loadFollows = async () => {
    setFollowLoading(true);
    try {
      const res = await apiFetch('/api/account/follows');
      if (res.ok) {
        const data = (await res.json()) as FollowSummary;
        setFollowSummary(data);
        if (
          data.followersCount !== user.followersCount ||
          data.followingCount !== user.followingCount
        ) {
          onUserUpdated({
            ...user,
            followersCount: data.followersCount,
            followingCount: data.followingCount,
          });
        }
      }
    } finally {
      setFollowLoading(false);
    }
  };

  const openFollowModal = (tab: 'followers' | 'following' | 'discover') => {
    setFollowModalTab(tab);
    setFollowModalOpen(true);
    loadFollows();
  };

  const handleToggleFollow = async (targetId: string) => {
    const res = await apiFetch('/api/account/follows/toggle', {
      method: 'POST',
      body: JSON.stringify({ targetId }),
    });
    if (res.ok) {
      const data = (await res.json()) as FollowSummary;
      setFollowSummary(data);
      onUserUpdated({
        ...user,
        followersCount: data.followersCount,
        followingCount: data.followingCount,
      });
    }
  };

  const openSettings = (tab: SettingsTab) => {
    setMenuOpen(false);
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleDownloadAppClick = async (fromHeaderButton = false) => {
    if (isAppInstalled) {
      onNotify('Aplikasi Starfty sudah terpasang di perangkat ini.');
      return;
    }
    if (canInstallApp) {
      setInstallingApp(true);
      const outcome = await onInstallApp();
      setInstallingApp(false);
      if (outcome === 'accepted') {
        setShowInstallGuide(false);
        onNotify('Aplikasi Starfty sedang dipasang!');
        return;
      }
      if (outcome === 'dismissed') {
        onNotify('Pemasangan dibatalkan. Anda bisa memasangnya kapan saja.');
        return;
      }
    }
    setShowInstallGuide((prev) => (fromHeaderButton ? true : !prev));
    if (fromHeaderButton) {
      setTimeout(() => {
        downloadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  };

  const initial = getAccountInitial(user.name);
  const resolvedAvatar = user.avatarUrl ? getImageSrc(user.avatarUrl) : '';
  const totalPublicPlaylists = userPlaylists.length + savedPlaylists.length;

  const combinedPlaylists = [
    ...userPlaylists.map((pl) => ({
      key: `user:${pl.id}`,
      title: pl.name,
      subtitle: `${pl.tracks.length} lagu · Playlist Anda`,
      thumbnail: pl.thumbnail || pl.tracks[0]?.thumbnail || '',
      onOpen: () => onOpenUserPlaylist(pl.id),
    })),
    ...savedPlaylists.map((sp) => ({
      key: `ytm:${sp.browseId}`,
      title: sp.title,
      subtitle: sp.subtitle || 'Playlist Tersimpan',
      thumbnail: sp.thumbnail,
      onOpen: () => onOpenSavedPlaylist(sp.browseId),
    })),
  ];

  const visiblePlaylists = showAllPlaylists ? combinedPlaylists : combinedPlaylists.slice(0, 6);
  const visibleLikedTracks = showAllLiked ? likedTracks : likedTracks.slice(0, 5);

  return (
    <div className="min-h-full pb-14">
      {/* Spotify-inspired Profile Header in Starfty Lunar Blue */}
      <section
        aria-label="Profil akun"
        className="relative overflow-hidden bg-gradient-to-b from-[#1B376B]/90 via-[#112347]/70 to-transparent px-4 sm:px-6 md:px-8 pt-6 sm:pt-9 pb-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-12 w-96 h-60 rounded-full bg-[#38BDF8]/15 blur-[90px]"
        />
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-7">
          {/* Large Circular Profile Avatar */}
          <div className="shrink-0 self-start sm:self-auto">
            {resolvedAvatar && !avatarFailed ? (
              <img
                src={resolvedAvatar}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-28 h-28 sm:w-36 sm:h-36 lg:w-44 lg:h-44 rounded-full object-cover shadow-[0_24px_60px_rgba(2,6,23,0.7)] ring-2 ring-white/[0.18] bg-[#0E1930]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-28 h-28 sm:w-36 sm:h-36 lg:w-44 lg:h-44 rounded-full bg-gradient-to-br from-[#3B82F6] via-[#38BDF8] to-[#93C5FD] text-[#040812] font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl flex items-center justify-center shadow-[0_24px_60px_rgba(56,189,248,0.3)] ring-2 ring-white/25"
              >
                {initial}
              </div>
            )}
          </div>

          {/* Right: Profile Kicker + Display Name + Playlists / Pengikut / Mengikuti */}
          <div className="min-w-0 flex-1 space-y-2 pb-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Profile
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-5xl lg:text-6xl text-[#F0F6FF] tracking-tight leading-tight break-words">
              {user.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#DCE9FB] pt-1">
              <span>
                <strong className="font-semibold text-[#F0F6FF] font-mono-tabular">
                  {totalPublicPlaylists}
                </strong>{' '}
                Public Playlists
              </span>
              <span aria-hidden="true" className="text-[#8FA8C8]">
                ·
              </span>
              <button
                type="button"
                onClick={() => openFollowModal('followers')}
                className="hover:underline focus:underline text-left"
              >
                <strong className="font-semibold text-[#F0F6FF] font-mono-tabular">
                  {user.followersCount}
                </strong>{' '}
                Pengikut
              </button>
              <span aria-hidden="true" className="text-[#8FA8C8]">
                ·
              </span>
              <button
                type="button"
                onClick={() => openFollowModal('following')}
                className="hover:underline focus:underline text-left"
              >
                <strong className="font-semibold text-[#F0F6FF] font-mono-tabular">
                  {user.followingCount}
                </strong>{' '}
                Mengikuti
              </button>
            </div>

            <p className="text-xs text-[#8FA8C8] break-words line-clamp-2">
              {user.handle}
              {user.email ? ` · ${user.email}` : ''}
              {user.bio ? ` · ${user.bio}` : ''}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 space-y-8">
        {/* Action Bar with Titik 3 (···) Menu */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Titik tiga edit dan pengaturan akun"
              aria-expanded={menuOpen}
              className="min-w-[44px] min-h-[44px] px-2 rounded-full flex items-center justify-center text-[#9FB8D9] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
            >
              <MoreHorizontal className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => openFollowModal('discover')}
              className="min-h-[38px] px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.11] ring-1 ring-inset ring-white/[0.08] text-xs font-semibold text-[#DCE9FB] flex items-center gap-1.5 transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Pengikut &amp; Mengikuti</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadAppClick(true)}
              disabled={installingApp}
              className="min-h-[38px] px-4 rounded-full bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 ring-1 ring-inset ring-[#38BDF8]/35 text-xs font-semibold text-[#E0F2FE] flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {isAppInstalled ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
              )}
              <span>{isAppInstalled ? 'Aplikasi Terpasang' : 'Download Aplikasi'}</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Menu akun"
                className="absolute left-0 top-12 z-40 w-64 rounded-2xl lunar-glass py-1.5"
              >
                <div className="p-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setEditModalOpen(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-medium text-[#F0F6FF] hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Edit Profil</span>
                  </button>
                </div>

                <div className="my-1 border-t border-white/[0.07]" />
                <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8FA8C8]">
                  Pengaturan
                </p>

                <div className="p-1 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('password')}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#DCE9FB] hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Reset Password</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('email')}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#DCE9FB] hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Ganti Email</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('services')}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#DCE9FB] hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Service Aplikasi</span>
                  </button>
                </div>

                <div className="my-1 border-t border-white/[0.07]" />

                <div className="p-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-rose-300 hover:bg-rose-500/15 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Playlist Section */}
        <section aria-label="Top Playlist" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#F0F6FF] tracking-tight">
                Top Playlist
              </h2>
              <p className="text-xs text-[#8FA8C8] mt-0.5">Only visible to you</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onCreatePlaylist}
                className="text-xs font-semibold text-[#38BDF8] hover:text-[#93C5FD] flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Playlist Baru</span>
              </button>
              {combinedPlaylists.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllPlaylists((s) => !s)}
                  className="text-xs font-semibold text-[#8FA8C8] hover:text-[#F0F6FF] transition-colors"
                >
                  {showAllPlaylists ? 'Show less' : 'Show all'}
                </button>
              )}
            </div>
          </div>

          {visiblePlaylists.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-6 flex items-center justify-between gap-4">
              <p className="text-xs sm:text-sm text-[#8FA8C8]">
                Belum ada playlist. Buat playlist pertama Anda di Starfty.
              </p>
              <button
                type="button"
                onClick={onCreatePlaylist}
                className="min-h-[40px] px-4 rounded-full bg-[#38BDF8] text-[#040812] text-xs font-bold shrink-0"
              >
                Buat Playlist
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {visiblePlaylists.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onOpen}
                  className="group p-3 rounded-2xl lunar-tile text-left space-y-2.5"
                >
                  <div className="relative overflow-hidden rounded-xl">
                    <AlbumArt
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-full aspect-square group-hover:scale-[1.03] transition-transform duration-200"
                      rounded="lg"
                      variant="lunar"
                    />
                    <span className="w-9 h-9 rounded-full bg-[#38BDF8] text-[#040812] flex items-center justify-center shadow-[0_8px_24px_rgba(56,189,248,0.45)] absolute bottom-2 right-2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F0F6FF] truncate">{item.title}</p>
                    <p className="text-xs text-[#8FA8C8] truncate">{item.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Liked Songs Section */}
        <section aria-label="Liked Songs" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#F0F6FF] flex items-center gap-2 tracking-tight">
                <Heart className="w-5 h-5 text-[#38BDF8] fill-[#38BDF8]/30" />
                <span>Liked Songs</span>
              </h2>
              <p className="text-xs text-[#8FA8C8] mt-0.5">
                Only visible to you · {likedTracks.length} lagu disukai
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {likedTracks.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllLiked((s) => !s)}
                  className="text-xs font-semibold text-[#8FA8C8] hover:text-[#F0F6FF] transition-colors"
                >
                  {showAllLiked ? 'Show less' : 'Show all'}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenLiked}
                className="text-xs font-semibold text-[#38BDF8] hover:text-[#93C5FD] transition-colors"
              >
                Buka Semua
              </button>
            </div>
          </div>

          {visibleLikedTracks.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-6 text-xs sm:text-sm text-[#8FA8C8]">
              Belum ada lagu yang disukai. Tekan ikon hati atau + pada lagu untuk menyimpannya di sini.
            </div>
          ) : (
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] p-1.5 sm:p-2 space-y-0.5">
              {visibleLikedTracks.map((track, idx) => (
                <TrackRow
                  key={track.videoId}
                  track={track}
                  index={idx}
                  isCurrent={currentVideoId === track.videoId}
                  isPlaying={isPlaying}
                  isLiked={likedIds.has(track.videoId)}
                  onPlay={() => onPlayTrack(track, likedTracks)}
                  onToggleLike={() => onToggleLike(track)}
                  onAddToQueue={() => onAddToQueue(track)}
                  onAddToPlaylist={() => onAddToPlaylist(track)}
                  onOpenArtist={() => onOpenArtist(track.artistId, track.artist)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Download Aplikasi Section */}
        <section
          ref={downloadSectionRef}
          aria-label="Download Aplikasi Starfty"
          className="space-y-3"
        >
          <div className="rounded-2xl bg-gradient-to-br from-[#12264D]/75 via-[#0B1730]/85 to-[#071022]/90 border border-[#38BDF8]/25 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#38BDF8]" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display font-bold text-base sm:text-lg text-[#F0F6FF]">
                      Download Aplikasi Starfty
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#38BDF8]/15 text-[#7DD3FC] border border-[#38BDF8]/25">
                      {isAppInstalled
                        ? 'Terpasang'
                        : canInstallApp
                        ? 'Siap Dipasang'
                        : 'PWA Web App'}
                    </span>
                  </div>
                  <p className="text-xs text-[#8FA8C8] leading-relaxed">
                    Pasang Starfty langsung di HP atau Desktop untuk pengalaman layar penuh, akses cepat dari layar utama, dan kontrol musik layar terkunci.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadAppClick(false)}
                disabled={installingApp}
                className={`min-h-[42px] px-5 rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0 transition-all active:scale-[0.98] disabled:opacity-60 ${
                  isAppInstalled
                    ? 'bg-white/[0.08] text-[#93C5FD] border border-white/[0.12]'
                    : 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] shadow-[0_8px_24px_rgba(56,189,248,0.3)]'
                }`}
              >
                {isAppInstalled ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#38BDF8]" />
                    <span>Sudah Terpasang</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>
                      {installingApp
                        ? 'Memasang...'
                        : canInstallApp
                        ? 'Install Aplikasi'
                        : 'Cara Pasang Aplikasi'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {showInstallGuide && !isAppInstalled && (
              <div className="rounded-xl bg-[#050B18]/85 border border-white/[0.08] p-3.5 space-y-2.5 text-xs text-[#DCE9FB]">
                {isInIframe ? (
                  <>
                    <p className="font-semibold text-[#93C5FD]">
                      Mode Pratinjau Tersemat Terdeteksi
                    </p>
                    <p className="text-[#8FA8C8]">
                      Browser memblokir instalasi aplikasi saat halaman dibuka di dalam frame pratinjau. Buka Starfty di tab browser penuh untuk menginstal aplikasi langsung.
                    </p>
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[36px] px-4 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka di Tab Baru untuk Install</span>
                    </a>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-[#93C5FD]">
                      {isIosDevice
                        ? 'Panduan Pemasangan di iPhone / iPad (Safari):'
                        : 'Panduan Pemasangan di Android / Desktop:'}
                    </p>
                    {isIosDevice ? (
                      <ol className="list-decimal list-inside space-y-1 text-[#8FA8C8]">
                        <li>
                          Ketuk ikon <strong className="text-[#F0F6FF]">Bagikan (Share)</strong> di bilah Safari.
                        </li>
                        <li>
                          Gulir ke bawah lalu pilih{' '}
                          <strong className="text-[#F0F6FF]">Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                        </li>
                        <li>
                          Ketuk <strong className="text-[#F0F6FF]">Tambah (Add)</strong> untuk memasang Starfty.
                        </li>
                      </ol>
                    ) : (
                      <ol className="list-decimal list-inside space-y-1 text-[#8FA8C8]">
                        <li>
                          Pastikan halaman dibuka lewat <strong className="text-[#F0F6FF]">HTTPS</strong> atau{' '}
                          <strong className="text-[#F0F6FF]">localhost</strong> di Chrome / Edge.
                        </li>
                        <li>
                          Buka menu browser (<strong className="text-[#F0F6FF]">⋮</strong> atau ikon{' '}
                          <strong className="text-[#F0F6FF]">Install</strong> di bilah alamat).
                        </li>
                        <li>
                          Pilih <strong className="text-[#F0F6FF]">Install Starfty</strong> atau{' '}
                          <strong className="text-[#F0F6FF]">Tambahkan ke layar utama</strong>.
                        </li>
                      </ol>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Admin-Only Hemat Token Card */}
        {user.role === 'admin' && (
          <section aria-label="Hemat Token Admin" className="space-y-3 pt-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[#F0F6FF] flex items-center gap-2">
                <DatabaseZap className="w-4 h-4 text-[#38BDF8]" />
                <span>Hemat Token (Admin)</span>
              </h2>
              <button
                type="button"
                onClick={onRefreshTokenStats}
                className="min-h-[34px] px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-xs font-medium text-[#93C5FD] flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-[#38BDF8]/25 p-4 sm:p-5">
              {tokenStats ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#050B18]/80 border border-white/[0.07]">
                    <p className="text-[11px] text-[#8FA8C8]">Quota Tokens Used</p>
                    <p className="font-mono-tabular font-bold text-lg text-[#38BDF8] mt-0.5">
                      {tokenStats.dataApiTokensUsed}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#050B18]/80 border border-white/[0.07]">
                    <p className="text-[11px] text-[#8FA8C8]">Cache Hit Rate</p>
                    <p className="font-mono-tabular font-bold text-lg text-[#F0F6FF] mt-0.5">
                      {tokenStats.hitRatePercent}%
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#050B18]/80 border border-white/[0.07]">
                    <p className="text-[11px] text-[#8FA8C8]">Cached Entries</p>
                    <p className="font-mono-tabular font-bold text-lg text-[#F0F6FF] mt-0.5">
                      {tokenStats.cacheEntries}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#050B18]/80 border border-white/[0.07]">
                    <p className="text-[11px] text-[#8FA8C8]">Deduped Calls</p>
                    <p className="font-mono-tabular font-bold text-lg text-[#F0F6FF] mt-0.5">
                      {tokenStats.dedupedRequests}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-16 rounded-xl bg-white/[0.05] animate-pulse" />
              )}
            </div>
          </section>
        )}
      </div>

      {/* Modals */}
      <EditProfileModal
        open={editModalOpen}
        user={user}
        onClose={() => setEditModalOpen(false)}
        onUpdated={(next) => {
          onUserUpdated(next);
          onNotify('Profil berhasil diperbarui');
        }}
      />

      <AccountSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        user={user}
        backgroundKeepAlive={backgroundKeepAlive}
        autoRadio={autoRadio}
        recentCount={recentCount}
        onClose={() => setSettingsOpen(false)}
        onUserUpdated={onUserUpdated}
        onToggleBackgroundKeepAlive={onToggleBackgroundKeepAlive}
        onToggleAutoRadio={onToggleAutoRadio}
        onClearRecentHistory={onClearRecentHistory}
        onNotify={onNotify}
      />

      <FollowNetworkModal
        open={followModalOpen}
        initialTab={followModalTab}
        summary={followSummary}
        loading={followLoading}
        onClose={() => setFollowModalOpen(false)}
        onToggleFollow={handleToggleFollow}
      />
    </div>
  );
}
