import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Star,
  UserPlus,
} from 'lucide-react';
import { apiFetch, supabaseClient } from '../lib/supabase';
import type { AppServiceSettings, AuthUser } from '../types/music';
import { PasswordInput } from './PasswordInput';

type AuthMode = 'login' | 'register';

interface AuthViewProps {
  mode: AuthMode;
  supabaseConfigured: boolean;
  onSwitchMode: (mode: AuthMode) => void;
  onAuthSuccess: (payload: {
    user: AuthUser;
    settings: AppServiceSettings;
    sessionToken?: string;
    message: string;
    redirectToPrevious?: boolean;
  }) => void;
  onBackHome: () => void;
}

export function AuthView({
  mode,
  supabaseConfigured,
  onSwitchMode,
  onAuthSuccess,
  onBackHome,
}: AuthViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Google preview fallback dialog state
  const [showGoogleFallback, setShowGoogleFallback] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  // Forgot password inline panel
  const [showResetPanel, setShowResetPanel] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const oauthCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      oauthCleanupRef.current?.();
      oauthCleanupRef.current = null;
    };
  }, []);

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (mode === 'register' && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'register' ? { name, email, password } : { email, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Autentikasi gagal.');
        return;
      }
      onAuthSuccess({
        user: data.user,
        settings: data.settings,
        sessionToken: data.sessionToken,
        message: mode === 'register' ? `Selamat datang di Starfty, ${data.user.name}!` : `Masuk sebagai ${data.user.name}`,
      });
    } catch {
      setError('Tidak dapat terhubung ke server Starfty.');
    } finally {
      setLoading(false);
    }
  };

  const completeSupabaseGoogleLogin = async (accessToken: string) => {
    const res = await apiFetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ supabaseAccessToken: accessToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal masuk dengan Google.');
      return;
    }
    onAuthSuccess({
      user: data.user,
      settings: data.settings,
      sessionToken: data.sessionToken,
      message: `Masuk dengan Google (${data.user.email})`,
      redirectToPrevious: true,
    });
  };

  const handleGoogleTrigger = async () => {
    resetMessages();
    if (supabaseClient && supabaseConfigured) {
      setLoading(true);
      const { data, error: oauthErr } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          skipBrowserRedirect: true,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (oauthErr || !data?.url) {
        setLoading(false);
        setError(oauthErr?.message || 'Gagal membuka login Google.');
        return;
      }

      const width = 500;
      const height = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
      const popup = window.open(
        data.url,
        'starfty-google-oauth',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );

      // If browser blocks popups, fall back to redirect with explicit account selection
      if (!popup || popup.closed) {
        window.location.assign(data.url);
        return;
      }

      oauthCleanupRef.current?.();
      let finished = false;
      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        window.removeEventListener('storage', onStorage);
        window.clearInterval(pollTimer);
        if (oauthCleanupRef.current === cleanup) {
          oauthCleanupRef.current = null;
        }
      };
      oauthCleanupRef.current = cleanup;

      const tryCompleteFromSession = async (): Promise<boolean> => {
        try {
          const sess = await supabaseClient!.auth.getSession();
          const token = sess.data.session?.access_token;
          if (token) {
            await completeSupabaseGoogleLogin(token);
            return true;
          }
        } catch {
          // ignore
        }
        return false;
      };

      const onStorage = async (event: StorageEvent) => {
        if (finished || !event.key?.includes('auth-token')) return;
        const ok = await tryCompleteFromSession();
        if (ok) {
          finished = true;
          cleanup();
          setLoading(false);
          try {
            popup.close();
          } catch {
            // ignore
          }
        }
      };

      const onMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        const msg = event.data as { type?: string; accessToken?: string; error?: string } | null;
        if (!msg || msg.type !== 'starfty-google-oauth') return;
        finished = true;
        cleanup();
        try {
          if (msg.accessToken) {
            await completeSupabaseGoogleLogin(msg.accessToken);
            return;
          }
          const recovered = await tryCompleteFromSession();
          if (!recovered) {
            setError(msg.error || 'Login Google dibatalkan.');
          }
        } catch {
          setError('Gagal menyelesaikan login Google.');
        } finally {
          setLoading(false);
        }
      };

      window.addEventListener('message', onMessage);
      window.addEventListener('storage', onStorage);
      const pollTimer = window.setInterval(async () => {
        if (finished) return;
        if (popup.closed) {
          finished = true;
          cleanup();
          window.setTimeout(async () => {
            try {
              await tryCompleteFromSession();
            } finally {
              setLoading(false);
            }
          }, 250);
        }
      }, 400);
      return;
    }
    setShowGoogleFallback((v) => !v);
  };

  const handleGoogleFallbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ email: googleEmail, name: googleName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal masuk dengan Google.');
        return;
      }
      onAuthSuccess({
        user: data.user,
        settings: data.settings,
        sessionToken: data.sessionToken,
        message: `Masuk dengan Google (${data.user.email})`,
        redirectToPrevious: true,
      });
    } catch {
      setError('Gagal terhubung ke layanan Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabaseClient || !supabaseConfigured) {
      setError('Untuk keamanan akun, ubah password melalui menu Pengaturan Akun setelah masuk.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetErr } = await supabaseClient.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: window.location.origin,
      });
      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setInfo('Jika email terdaftar, tautan reset password telah dikirim ke kotak masuk Anda.');
      setShowResetPanel(false);
    } catch {
      setError('Gagal mengirim permintaan reset password.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3.5 rounded-xl bg-[#050B18]/90 border border-white/[0.1] text-sm text-[#F0F6FF] placeholder:text-[#8FA8C8]/65 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all';

  return (
    <div className="min-h-full relative overflow-hidden flex items-center justify-center p-3 sm:p-5 bg-gradient-to-b from-[#162C56]/45 via-[#091224] to-[#081020]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[240px] rounded-full bg-[#38BDF8]/12 blur-[100px]"
      />

      <div className="relative z-10 w-full max-w-md space-y-2.5">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#8FA8C8] hover:text-[#F0F6FF] transition-colors min-h-[32px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        <div className="rounded-2xl sm:rounded-3xl lunar-glass p-5 sm:p-6 space-y-4">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="w-10 h-10 mx-auto rounded-xl bg-gradient-to-br from-[#2563EB] via-[#3B82F6] to-[#38BDF8] flex items-center justify-center shadow-[0_8px_24px_rgba(56,189,248,0.4)] ring-1 ring-inset ring-white/25">
              <Star className="w-5 h-5 text-[#040812] fill-[#040812]" />
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#F0F6FF] tracking-tight">
              {mode === 'login' ? 'Masuk ke Starfty' : 'Daftar Akun Starfty'}
            </h1>
            <p className="text-xs text-[#8FA8C8]">
              {mode === 'login'
                ? 'Akses playlist, lagu favorit, pengikut, dan sinkronisasi akun Anda.'
                : 'Buat akun baru menggunakan Google atau Email.'}
            </p>
          </div>

          {/* Login / Register Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#050B18]/85 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                resetMessages();
                onSwitchMode('login');
              }}
              className={`min-h-[34px] rounded-lg text-xs font-semibold transition-all ${mode === 'login'
                  ? 'bg-[#F0F6FF] text-[#040812] shadow-sm'
                  : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                resetMessages();
                onSwitchMode('register');
              }}
              className={`min-h-[34px] rounded-lg text-xs font-semibold transition-all ${mode === 'register'
                  ? 'bg-[#F0F6FF] text-[#040812] shadow-sm'
                  : 'text-[#8FA8C8] hover:text-[#F0F6FF]'
                }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {info && (
            <div
              role="status"
              className="rounded-xl bg-[#38BDF8]/12 border border-[#38BDF8]/35 px-3.5 py-2.5 text-xs text-[#E0F2FE]"
            >
              {info}
            </div>
          )}

          {/* Google Sign-In */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogleTrigger}
              disabled={loading}
              className="w-full min-h-[40px] px-4 rounded-full bg-[#F0F6FF] hover:bg-white text-[#040812] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(240,246,255,0.16)] transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.94-2.89l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.1C6.22 6.86 8.87 4.75 12 4.75z"
                />
              </svg>
              <span>Lanjutkan dengan Google</span>
            </button>

            {showGoogleFallback && (
              <form
                onSubmit={handleGoogleFallbackSubmit}
                className="rounded-2xl bg-[#050B18]/80 border border-white/[0.1] p-3.5 space-y-3"
              >
                <p className="text-[11px] text-[#93C5FD]">
                  Masukkan detail akun Google untuk masuk ke sesi Starfty:
                </p>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  aria-label="Email akun Google"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Nama tampilan Google (opsional)"
                  aria-label="Nama tampilan Google"
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[40px] rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-xs font-bold transition-colors"
                >
                  Masuk dengan Akun Google
                </button>
              </form>
            )}
          </div>

          <div className="relative flex items-center py-0.5">
            <div className="flex-1 border-t border-white/[0.08]" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-[#8FA8C8]">atau</span>
            <div className="flex-1 border-t border-white/[0.08]" />
          </div>

          {/* Email Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-2.5">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#8FA8C8] mb-1">
                  Nama Profil
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Anom"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#8FA8C8] mb-1">
                Password
              </label>
              <PasswordInput
                id="auth-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className={inputClass}
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-[#8FA8C8] mb-1"
                >
                  Konfirmasi Password
                </label>
                <PasswordInput
                  id="auth-confirm-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[42px] rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#040812] text-sm font-bold flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(56,189,248,0.3)] transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {mode === 'register' && <UserPlus className="w-4 h-4" />}
              <span>{loading ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar Sekarang'}</span>
            </button>

            {mode === 'login' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowResetPanel((v) => !v)}
                  className="text-xs text-[#93C5FD] hover:text-[#38BDF8] transition-colors inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Lupa atau Reset Password?</span>
                </button>
              </div>
            )}
          </form>

          {/* Reset password quick form */}
          {showResetPanel && mode === 'login' && (
            <form
              onSubmit={handleQuickResetPassword}
              className="rounded-2xl bg-[#050B18]/80 border border-white/[0.1] p-3.5 space-y-3"
            >
              <p className="text-xs font-semibold text-[#F0F6FF]">Reset Password Akun</p>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Email akun terdaftar"
                className={inputClass}
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[40px] rounded-full bg-[#1D3B73] hover:bg-[#254A8E] text-xs font-semibold text-[#F0F6FF] transition-colors"
              >
                Kirim Tautan Reset Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
