import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  DatabaseZap,
  Home,
  ListMusic,
  LogOut,
  Search,
  Settings,
  Star,
  User,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/music';
import { getAccountInitial, getImageSrc } from '../utils/playerState';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onOpenSearch: () => void;
  onGoHome: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  isHomeActive: boolean;
  isAccountActive: boolean;
  currentUser: AuthUser | null;
  onOpenAccount: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  onOpenTokenStats: () => void;
  onToggleQueue: () => void;
  isQueueOpen: boolean;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenSearch,
  onGoHome,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  isHomeActive,
  isAccountActive,
  currentUser,
  onOpenAccount,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  onOpenTokenStats,
  onToggleQueue,
  isQueueOpen,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [currentUser?.avatarUrl]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) {
      document.addEventListener('mousedown', onDocClick);
    }
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [dropdownOpen]);

  const avatarSrc = currentUser?.avatarUrl ? getImageSrc(currentUser.avatarUrl) : '';
  const initial = getAccountInitial(currentUser?.name || 'S');

  return (
    <header className="h-14 md:h-15 px-3 md:px-4 flex items-center justify-between gap-2.5 md:gap-4 bg-[#040812]/80 backdrop-blur-xl shrink-0 select-none relative z-30">
      {/* Zone 1: Brand + Navigation History */}
      <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
        {canGoBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="sm:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center bg-white/[0.05] text-[#F0F6FF] hover:bg-white/[0.1] active:scale-95 transition-[transform,background-color] duration-150"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={onGoHome}
          aria-label="Starfty Home"
          className="group flex items-center gap-2.5 pr-1 text-[#F0F6FF] hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#60A5FA] rounded-xl min-h-[40px]"
        >
          <span className="w-9 h-9 md:w-8 md:h-8 rounded-xl bg-gradient-to-br from-[#2563EB] via-[#3B82F6] to-[#38BDF8] flex items-center justify-center shadow-[0_4px_20px_rgba(56,189,248,0.35)] ring-1 ring-inset ring-white/25 group-hover:scale-105 transition-transform duration-150">
            <Star className="w-4 h-4 text-[#040812] fill-[#040812]" />
          </span>
          <span className="font-display font-extrabold text-[17px] tracking-tight hidden sm:inline">
            Starfty
          </span>
        </button>

        <div className="hidden sm:flex items-center gap-1 ml-0.5">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Go back"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.04] text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.09] disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.04] text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.09] disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Zone 2: Home + Unified Search & Browse Bar */}
      <div className="flex items-center gap-2 flex-1 max-w-xl min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Home feed"
          title="Home"
          className={`hidden sm:flex w-10 h-10 rounded-full items-center justify-center shrink-0 transition-all duration-150 ${
            isHomeActive
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] ring-1 ring-inset ring-[#38BDF8]/35'
              : 'bg-white/[0.04] text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.09]'
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit(searchQuery);
          }}
          className="relative flex-1 min-w-0 flex items-center"
        >
          <Search className="w-4 h-4 text-[#8FA8C8] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            role="searchbox"
            value={searchQuery}
            onFocus={onOpenSearch}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search Starfty..."
            aria-label="Search Starfty"
            className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.07] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/70 focus:outline-none focus:bg-[#0D1A33] focus:border-[#38BDF8]/60 focus:ring-2 focus:ring-[#38BDF8]/15 transition-all duration-150"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search query"
              className="absolute right-2 w-6 h-6 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.1] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Zone 3: Admin-only Hemat Token + Queue + Profile Pill / Auth Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {currentUser?.role === 'admin' && (
          <button
            type="button"
            onClick={onOpenTokenStats}
            aria-label="Starfty token saver stats"
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#38BDF8]/10 border border-[#38BDF8]/25 text-xs font-semibold text-[#93C5FD] hover:bg-[#38BDF8]/15 hover:text-[#F0F6FF] transition-colors whitespace-nowrap shrink-0"
          >
            <DatabaseZap className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Hemat Token</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleQueue}
          aria-label="Toggle playback queue"
          title="Queue"
          className={`w-9 h-9 rounded-full hidden sm:flex items-center justify-center transition-all duration-150 ${
            isQueueOpen
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] ring-1 ring-inset ring-[#38BDF8]/35'
              : 'bg-white/[0.04] text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.09]'
          }`}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        {currentUser ? (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-label={`Menu akun ${currentUser.name}`}
              aria-expanded={dropdownOpen}
              className={`h-10 md:h-9 pl-1 pr-1 sm:pr-2.5 rounded-full flex items-center gap-2 transition-all duration-150 ${
                isAccountActive
                  ? 'bg-[#38BDF8]/15 ring-1 ring-[#38BDF8]/50 text-[#F0F6FF]'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] ring-1 ring-white/[0.08] text-[#F0F6FF]'
              }`}
            >
              {avatarSrc && !avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 md:w-7 md:h-7 rounded-full object-cover bg-[#172B52]"
                />
              ) : (
                <span className="w-8 h-8 md:w-7 md:h-7 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#38BDF8] text-[#040812] font-display font-bold text-xs flex items-center justify-center">
                  {initial}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-semibold max-w-[110px] truncate">
                {currentUser.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8FA8C8] hidden sm:inline" />
            </button>

            {dropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 top-11 z-50 w-56 rounded-2xl lunar-glass py-1.5"
              >
                <div className="px-3.5 py-2.5 border-b border-white/[0.07]">
                  <p className="text-xs font-semibold text-[#F0F6FF] truncate">{currentUser.name}</p>
                  <p className="text-[11px] text-[#8FA8C8] truncate">{currentUser.handle}</p>
                </div>
                <div className="p-1 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenAccount();
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#DCE9FB] hover:bg-white/[0.07] flex items-center gap-2.5 transition-colors"
                  >
                    <User className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Profil &amp; Akun</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenAccount();
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#DCE9FB] hover:bg-white/[0.07] flex items-center gap-2.5 transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Pengaturan</span>
                  </button>
                </div>
                <div className="my-1 border-t border-white/[0.07]" />
                <div className="p-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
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
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenRegister}
              className="hidden sm:inline-flex min-h-[36px] px-3 items-center justify-center rounded-full text-xs font-semibold text-[#9FB8D9] hover:text-[#F0F6FF] hover:bg-white/[0.05] transition-colors whitespace-nowrap"
            >
              Register
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[38px] md:min-h-[36px] px-3 sm:px-4 rounded-full bg-[#F0F6FF] hover:bg-white text-[#040812] text-xs font-bold shadow-[0_4px_16px_rgba(240,246,255,0.18)] transition-all active:scale-95 whitespace-nowrap"
            >
              Masuk
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
