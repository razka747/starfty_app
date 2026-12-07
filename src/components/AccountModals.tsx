import { useEffect, useState } from 'react';
import {
  Check,
  KeyRound,
  Mail,
  Phone,
  Radio,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/supabase';
import type { AuthUser, FollowSummary } from '../types/music';
import { getAccountInitial, getImageSrc } from '../utils/playerState';

export type SettingsTab = 'password' | 'email' | 'phone' | 'services';

const MODAL_INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/65 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all';

interface EditProfileModalProps {
  open: boolean;
  user: AuthUser;
  onClose: () => void;
  onUpdated: (user: AuthUser) => void;
}

export function EditProfileModal({ open, user, onClose, onUpdated }: EditProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [handle, setHandle] = useState(user.handle);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(user.name);
      setHandle(user.handle);
      setBio(user.bio);
      setAvatarUrl(user.avatarUrl);
      setError(null);
    }
  }, [open, user.name, user.handle, user.bio, user.avatarUrl]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, handle, bio, avatarUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan profil.');
        return;
      }
      onUpdated(data.user);
      onClose();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit profil Starfty"
    >
      <div className="w-full max-w-md rounded-3xl lunar-glass p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Edit Profil</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup edit profil"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-medium text-[#8FA8C8] mb-1">
              Nama Tampilan
            </label>
            <input
              id="edit-name"
              type="text"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="edit-handle" className="block text-xs font-medium text-[#8FA8C8] mb-1">
              Username Handle
            </label>
            <input
              id="edit-handle"
              type="text"
              required
              maxLength={32}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="edit-avatar" className="block text-xs font-medium text-[#8FA8C8] mb-1">
              URL Foto Profil (opsional, https://)
            </label>
            <input
              id="edit-avatar"
              type="text"
              maxLength={500}
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="edit-bio" className="block text-xs font-medium text-[#8FA8C8] mb-1">
              Bio
            </label>
            <textarea
              id="edit-bio"
              rows={2}
              maxLength={140}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-sm text-[#F0F6FF] focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 resize-none transition-all"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-full text-xs font-semibold text-[#8FA8C8] hover:text-[#F0F6FF]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[42px] px-5 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{loading ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AccountSettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  user: AuthUser;
  backgroundKeepAlive: boolean;
  autoRadio: boolean;
  recentCount: number;
  onClose: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onToggleBackgroundKeepAlive: () => void;
  onToggleAutoRadio: () => void;
  onClearRecentHistory: () => void;
  onNotify: (msg: string) => void;
}

export function AccountSettingsModal({
  open,
  initialTab,
  user,
  backgroundKeepAlive,
  autoRadio,
  recentCount,
  onClose,
  onUserUpdated,
  onToggleBackgroundKeepAlive,
  onToggleAutoRadio,
  onClearRecentHistory,
  onNotify,
}: AccountSettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
  }

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Email form
  const [newEmail, setNewEmail] = useState(user.email || '');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');

  // Link phone form
  const [phoneInput, setPhoneInput] = useState(user.phone || '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const tabs: Array<{ id: SettingsTab; label: string; Icon: typeof KeyRound }> = [
    { id: 'password', label: 'Reset Password', Icon: KeyRound },
    { id: 'email', label: 'Ganti Email', Icon: Mail },
    { id: 'phone', label: 'Kaitkan Nomor', Icon: Phone },
    { id: 'services', label: 'Service Aplikasi', Icon: SlidersHorizontal },
  ];

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/api/account/reset-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengganti password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg('Password akun berhasil diperbarui.');
      onNotify('Password berhasil diperbarui');
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/account/change-email', {
        method: 'POST',
        body: JSON.stringify({ newEmail, currentPassword: emailConfirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengganti email.');
        return;
      }
      onUserUpdated(data.user);
      setEmailConfirmPassword('');
      setSuccessMsg(`Email diperbarui ke ${data.user.email}`);
      onNotify(`Email diganti ke ${data.user.email}`);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendLinkOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/account/link-phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengirim OTP.');
        return;
      }
      setOtpSent(true);
      setPreviewOtp(data.previewOtp || null);
      setSuccessMsg(`OTP dikirim ke ${data.phone}.`);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLinkPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/account/link-phone/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verifikasi OTP gagal.');
        return;
      }
      onUserUpdated(data.user);
      setOtpSent(false);
      setOtpCode('');
      setPreviewOtp(null);
      setSuccessMsg(`Nomor ${data.user.phone} berhasil ditautkan.`);
      onNotify(`Nomor ${data.user.phone} tertaut`);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan akun Starfty"
    >
      <div className="w-full max-w-xl rounded-3xl lunar-glass p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto lunar-scroll">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Pengaturan Akun</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Pengaturan Tabs */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1 p-1 rounded-2xl bg-[#050B18]/85 border border-white/[0.07]">
          {tabs.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setError(null);
                  setSuccessMsg(null);
                }}
                className={`min-h-[38px] sm:flex-1 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#173061] text-[#F0F6FF] ring-1 ring-inset ring-[#38BDF8]/35'
                    : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}
        {successMsg && (
          <p role="status" className="rounded-xl bg-[#38BDF8]/12 border border-[#38BDF8]/35 px-3 py-2 text-xs text-[#E0F2FE]">
            {successMsg}
          </p>
        )}

        {tab === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <p className="text-xs text-[#8FA8C8]">
              Perbarui atau atur kata sandi untuk masuk menggunakan Email.
            </p>
            {user.authProvider === 'email' && (
              <div>
                <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Kosongkan jika belum pernah membuat password"
                  className={MODAL_INPUT_CLASS}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Password Baru
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className={MODAL_INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Ulangi Password Baru
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className={MODAL_INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
            >
              {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </form>
        )}

        {tab === 'email' && (
          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            <div className="rounded-xl bg-[#050B18]/80 border border-white/[0.08] p-3 text-xs text-[#8FA8C8]">
              Email saat ini:{' '}
              <span className="text-[#F0F6FF] font-semibold">{user.email || 'Belum ditautkan'}</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Email Baru
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="emailbaru@domain.com"
                className={MODAL_INPUT_CLASS}
              />
            </div>
            {user.authProvider === 'email' && (
              <div>
                <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                  Konfirmasi Password Saat Ini
                </label>
                <input
                  type="password"
                  value={emailConfirmPassword}
                  onChange={(e) => setEmailConfirmPassword(e.target.value)}
                  placeholder="Masukkan password Anda"
                  className={MODAL_INPUT_CLASS}
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
            >
              {loading ? 'Menyimpan...' : 'Perbarui Email'}
            </button>
          </form>
        )}

        {tab === 'phone' && (
          <form
            onSubmit={otpSent ? handleVerifyLinkPhone : handleSendLinkOtp}
            className="space-y-3.5"
          >
            <div className="rounded-xl bg-[#050B18]/80 border border-white/[0.08] p-3 text-xs text-[#8FA8C8]">
              Nomor tertaut saat ini:{' '}
              <span className="text-[#F0F6FF] font-semibold">{user.phone || 'Belum ditautkan'}</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Nomor Telepon Baru
              </label>
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="081234567890 atau +6281234567890"
                className={MODAL_INPUT_CLASS}
              />
            </div>
            {otpSent && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#8FA8C8]">
                  Kode OTP (6 digit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className={`${MODAL_INPUT_CLASS} font-mono-tabular tracking-widest border-[#38BDF8]/40`}
                />
                {previewOtp && (
                  <p className="text-[11px] text-[#93C5FD]">
                    Mode Pratinjau OTP: <strong className="font-mono-tabular text-[#38BDF8]">{previewOtp}</strong>
                  </p>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
            >
              {loading
                ? 'Memproses...'
                : otpSent
                ? 'Verifikasi & Kaitkan Nomor'
                : 'Kirim Kode Verifikasi'}
            </button>
          </form>
        )}

        {tab === 'services' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-[#050B18]/80 border border-white/[0.08] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F0F6FF] flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <span>Pemutaran Latar (Screen-Off Keepalive)</span>
                </p>
                <p className="text-xs text-[#8FA8C8] mt-1">
                  Menjaga suara musik tetap menyala saat layar HP dimatikan atau pindah aplikasi.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={backgroundKeepAlive}
                onClick={onToggleBackgroundKeepAlive}
                className={`min-h-[38px] min-w-[76px] px-3 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                  backgroundKeepAlive
                    ? 'bg-[#38BDF8] text-[#040812]'
                    : 'bg-white/[0.06] text-[#8FA8C8]'
                }`}
              >
                {backgroundKeepAlive ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#050B18]/80 border border-white/[0.08] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F0F6FF]">Auto-Radio Antrean</p>
                <p className="text-xs text-[#8FA8C8] mt-1">
                  Menambahkan lagu serupa secara otomatis saat antrean musik hampir habis.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoRadio}
                onClick={onToggleAutoRadio}
                className={`min-h-[38px] min-w-[76px] px-3 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                  autoRadio
                    ? 'bg-[#38BDF8] text-[#040812]'
                    : 'bg-white/[0.06] text-[#8FA8C8]'
                }`}
              >
                {autoRadio ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#050B18]/80 border border-white/[0.08] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F0F6FF]">Riwayat Putar Cepat</p>
                <p className="text-xs text-[#8FA8C8] mt-0.5">
                  {recentCount === 0
                    ? 'Belum ada riwayat tersimpan.'
                    : `${recentCount} item riwayat terbaru di perangkat ini.`}
                </p>
              </div>
              <button
                type="button"
                disabled={recentCount === 0}
                onClick={onClearRecentHistory}
                className="min-h-[38px] px-3.5 rounded-full bg-white/[0.06] hover:bg-rose-500/15 text-xs font-semibold text-[#8FA8C8] hover:text-rose-200 disabled:opacity-40 flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface FollowNetworkModalProps {
  open: boolean;
  initialTab: 'followers' | 'following' | 'discover';
  summary: FollowSummary | null;
  loading: boolean;
  onClose: () => void;
  onToggleFollow: (targetId: string) => void;
}

export function FollowNetworkModal({
  open,
  initialTab,
  summary,
  loading,
  onClose,
  onToggleFollow,
}: FollowNetworkModalProps) {
  const [tab, setTab] = useState<'followers' | 'following' | 'discover'>(initialTab);
  const [prevTab, setPrevTab] = useState(initialTab);
  if (initialTab !== prevTab) {
    setPrevTab(initialTab);
    setTab(initialTab);
  }

  if (!open) return null;

  const list =
    tab === 'followers'
      ? summary?.followers ?? []
      : tab === 'following'
      ? summary?.following ?? []
      : summary?.suggestions ?? [];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengikut dan Mengikuti"
    >
      <div className="w-full max-w-md rounded-3xl lunar-glass p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="font-display font-bold text-lg text-[#F0F6FF]">Komunitas Starfty</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar pengikut"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#050B18]/85 border border-white/[0.07] shrink-0">
          <button
            type="button"
            onClick={() => setTab('followers')}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
              tab === 'followers'
                ? 'bg-[#173061] text-[#F0F6FF] ring-1 ring-inset ring-[#38BDF8]/35'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
            }`}
          >
            Pengikut ({summary?.followersCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('following')}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
              tab === 'following'
                ? 'bg-[#173061] text-[#F0F6FF] ring-1 ring-inset ring-[#38BDF8]/35'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
            }`}
          >
            Mengikuti ({summary?.followingCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
              tab === 'discover'
                ? 'bg-[#173061] text-[#F0F6FF] ring-1 ring-inset ring-[#38BDF8]/35'
                : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
            }`}
          >
            Temukan
          </button>
        </div>

        <div className="flex-1 overflow-y-auto lunar-scroll space-y-2 pr-1">
          {loading && !summary ? (
            <div className="h-24 rounded-2xl bg-white/[0.05] animate-pulse" />
          ) : list.length === 0 ? (
            <div className="rounded-2xl bg-[#050B18]/75 border border-white/[0.07] p-6 text-center text-xs text-[#8FA8C8]">
              {tab === 'followers'
                ? 'Belum ada pengikut.'
                : tab === 'following'
                ? 'Belum mengikuti akun siapa pun.'
                : 'Semua akun komunitas sudah Anda ikuti.'}
            </div>
          ) : (
            list.map((person) => (
              <div
                key={person.id}
                className="p-3 rounded-2xl bg-[#050B18]/75 border border-white/[0.07] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {person.avatarUrl ? (
                    <img
                      src={getImageSrc(person.avatarUrl)}
                      alt={person.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0 bg-[#172B52]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#38BDF8] text-[#040812] font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {getAccountInitial(person.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F0F6FF] truncate">{person.name}</p>
                    <p className="text-xs text-[#8FA8C8] truncate">{person.handle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFollow(person.id)}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
                    person.isFollowing
                      ? 'bg-white/[0.08] text-[#F0F6FF] hover:bg-rose-500/20'
                      : 'bg-[#38BDF8] text-[#040812] hover:bg-[#7DD3FC]'
                  }`}
                >
                  {person.isFollowing ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Mengikuti</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Ikuti</span>
                    </>
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
