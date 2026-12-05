import React, { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import type { AuthActionResult } from '../hooks/useAuth';

type AuthMode = 'login' | 'register';

interface AuthScreenProps {
  onSignIn: (email: string, password: string) => Promise<AuthActionResult>;
  onSignUp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSignIn, onSignUp }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (mode === 'register' && (trimmedName.length < 1 || trimmedName.length > 80)) {
      setErrorMessage('Nama lengkap wajib diisi (maksimal 80 karakter).');
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage('Alamat email wajib diisi.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password minimal 6 karakter.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await onSignIn(trimmedEmail, password);
        if (res.error) {
          setErrorMessage(res.error);
        }
      } else {
        const res = await onSignUp(trimmedName, trimmedEmail, password);
        if (res.error) {
          setErrorMessage(res.error);
        } else if (res.requiresEmailConfirmation) {
          setInfoMessage(
            'Akun berhasil dibuat! Cek inbox atau folder spam email kamu untuk konfirmasi, lalu masuk.'
          );
          setPassword('');
          setMode('login');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EE] text-[#1E232A] flex flex-col items-center justify-center px-4 py-8 font-sans">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#F95738] border-2 border-[#1E232A] shadow-[3px_3px_0px_#1E232A] text-white font-black text-2xl">
            D
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#1E232A]">
              Dompet Recap
            </h1>
            <p className="text-xs font-semibold text-[#64748B] mt-0.5">
              Jajan tracker pribadi &middot; Aman & terpisah per akun
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-white border-2 border-[#1E232A] rounded-3xl p-6 md:p-7 card-tactile">
          {/* Tab Switcher: Masuk / Daftar Akun Baru */}
          <div
            role="tablist"
            aria-label="Mode autentikasi"
            className="grid grid-cols-2 gap-1.5 p-1 bg-[#F2EDE2] border-2 border-[#1E232A] rounded-2xl mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              disabled={isSubmitting}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#1E232A] text-white shadow-[2px_2px_0px_#F95738]'
                  : 'text-[#64748B] hover:text-[#1E232A]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              disabled={isSubmitting}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#1E232A] text-white shadow-[2px_2px_0px_#2A9D8F]'
                  : 'text-[#64748B] hover:text-[#1E232A]'
              }`}
            >
              Daftar Akun Baru
            </button>
          </div>

          {/* Peringatan jika env Supabase belum diset */}
          {!isSupabaseConfigured && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-2xl border-2 border-[#1E232A] bg-[#FEF3E8] text-[#B05B17] text-xs font-bold leading-relaxed"
            >
              {supabaseConfigError}
            </div>
          )}

          {/* Banner Informasi / Konfirmasi Email */}
          {infoMessage && (
            <div
              role="status"
              className="mb-4 p-3.5 rounded-2xl border-2 border-[#1E232A] bg-[#E8F6F4] text-[#1C6B61] text-xs font-extrabold leading-relaxed"
            >
              {infoMessage}
            </div>
          )}

          {/* Banner Error Ramah Pengguna */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-2xl border-2 border-[#1E232A] bg-[#FFF1F2] text-[#9F1239] text-xs font-extrabold leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-extrabold text-[#1E232A] uppercase tracking-wider"
                  >
                    Nama Lengkap
                  </label>
                  <span className="text-[11px] font-bold text-[#64748B]">
                    {fullName.trim().length}/80
                  </span>
                </div>
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  maxLength={80}
                  autoComplete="name"
                  disabled={isSubmitting || !isSupabaseConfigured}
                  placeholder="Contoh: Ardynansyah"
                  className="w-full px-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-sm font-bold text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#2A9D8F] disabled:opacity-60 transition-colors"
                  required
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-extrabold text-[#1E232A] uppercase tracking-wider mb-1.5"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                maxLength={254}
                autoComplete="email"
                inputMode="email"
                disabled={isSubmitting || !isSupabaseConfigured}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-sm font-bold text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#F95738] disabled:opacity-60 transition-colors"
                required
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-extrabold text-[#1E232A] uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  minLength={6}
                  maxLength={128}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  disabled={isSubmitting || !isSupabaseConfigured}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3.5 pr-11 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-sm font-bold text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#F95738] disabled:opacity-60 transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isSubmitting}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#64748B] hover:text-[#1E232A] hover:bg-[#F2EDE2] cursor-pointer transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {mode === 'register' && (
                <p className="mt-1.5 text-[11px] font-semibold text-[#64748B]">
                  Gunakan minimal 6 karakter agar akun dompet kamu tetap aman.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !isSupabaseConfigured}
              className={`w-full py-3 px-4 rounded-2xl border-2 border-[#1E232A] text-white text-sm font-black flex items-center justify-center gap-2 btn-tactile cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                mode === 'login' ? 'bg-[#F95738]' : 'bg-[#2A9D8F]'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{mode === 'login' ? 'Sedang Masuk...' : 'Membuat Akun...'}</span>
                </>
              ) : (
                <span>{mode === 'login' ? 'Masuk ke Dompet' : 'Buat Akun Baru'}</span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] font-semibold text-[#64748B]">
          Setiap catatan keuangan dilindungi isolasi data per akun (RLS PostgreSQL).
        </p>
      </div>
    </div>
  );
};
