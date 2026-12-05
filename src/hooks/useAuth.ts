import { useState, useEffect, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import type { UserProfile } from '../types';

export interface AuthActionResult {
  error: string | null;
  requiresEmailConfirmation?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;
const MAX_FULL_NAME_LENGTH = 80;

function sanitizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function sanitizeFullName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function buildFallbackProfile(user: User): UserProfile {
  const email = user.email ?? '';
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? sanitizeFullName(user.user_metadata.full_name)
      : '';
  const emailPrefix = email.includes('@') ? email.split('@')[0] : 'Pengguna';

  return {
    id: user.id,
    email,
    fullName: (metaName || emailPrefix || 'Pengguna').slice(0, MAX_FULL_NAME_LENGTH),
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

/**
 * Memetakan error mentah dari Supabase Auth menjadi pesan aman dan ramah pengguna
 * tanpa membocorkan detail teknis internal atau stack trace.
 */
function mapAuthError(rawMessage: string | undefined, mode: 'signin' | 'signup' | 'signout'): string {
  const msg = (rawMessage ?? '').toLowerCase();

  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials') ||
    msg.includes('invalid grant')
  ) {
    return 'Email atau password tidak sesuai. Periksa kembali data kamu.';
  }

  if (msg.includes('email not confirmed')) {
    return 'Email kamu belum diverifikasi. Cek inbox atau folder spam untuk tautan konfirmasi.';
  }

  if (msg.includes('user already registered') || msg.includes('already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan alamat email lain.';
  }

  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('over_email_send_rate_limit')
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
  }

  if (msg.includes('weak_password') || msg.includes('password should be')) {
    return `Password minimal ${MIN_PASSWORD_LENGTH} karakter. Gunakan kombinasi yang lebih aman.`;
  }

  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Format email tidak valid. Pastikan alamat email ditulis dengan benar.';
  }

  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi ke server autentikasi terganggu. Periksa jaringan internet kamu.';
  }

  if (mode === 'signin') {
    return 'Gagal masuk ke akun. Periksa email & password lalu coba lagi.';
  }

  if (mode === 'signup') {
    return 'Gagal membuat akun baru. Silakan periksa data kamu dan coba lagi.';
  }

  return 'Gagal keluar dari sesi. Silakan coba lagi.';
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;

    async function hydrateSession() {
      try {
        const { data, error } = await supabase!.auth.getSession();
        if (!isMounted) return;

        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
        } else {
          const activeSession = data.session ?? null;
          setSession(activeSession);
          setUser(activeSession?.user ?? null);
          setProfile(activeSession?.user ? buildFallbackProfile(activeSession.user) : null);
        }
      } catch {
        if (!isMounted) return;
        setSession(null);
        setUser(null);
        setProfile(null);
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    }

    void hydrateSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setProfile(nextSession?.user ? buildFallbackProfile(nextSession.user) : null);
      setIsAuthLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Sinkronkan identitas terbaru dari tabel public.profiles (jika tersedia via RLS)
  useEffect(() => {
    if (!supabase || !user) return;
    const activeClient = supabase;
    const currentUser = user;

    let isCancelled = false;

    async function loadProfile() {
      try {
        const { data, error } = await activeClient
          .from('profiles')
          .select('id, email, full_name, created_at')
          .eq('id', currentUser.id)
          .maybeSingle<{
            id: string;
            email: string;
            full_name: string;
            created_at: string;
          }>();

        if (!isCancelled && !error && data) {
          setProfile({
            id: data.id,
            email: data.email,
            fullName: data.full_name,
            createdAt: data.created_at,
          });
        }
      } catch {
        // Fallback ke metadata user yang sudah di-set sebelumnya
      }
    }

    void loadProfile();

    return () => {
      isCancelled = true;
    };
  }, [user]);

  const signInWithEmail = useCallback(
    async (rawEmail: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error: supabaseConfigError ?? 'Layanan autentikasi belum dikonfigurasi.',
        };
      }

      const email = sanitizeEmail(rawEmail);

      if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
        return { error: 'Masukkan alamat email yang valid.' };
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        return { error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.` };
      }

      if (password.length > MAX_PASSWORD_LENGTH) {
        return { error: `Password maksimal ${MAX_PASSWORD_LENGTH} karakter.` };
      }

      try {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          return { error: mapAuthError(error.message, 'signin') };
        }

        return { error: null };
      } catch {
        return { error: mapAuthError('network', 'signin') };
      }
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (
      rawFullName: string,
      rawEmail: string,
      password: string
    ): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error: supabaseConfigError ?? 'Layanan autentikasi belum dikonfigurasi.',
        };
      }

      const fullName = sanitizeFullName(rawFullName);
      const email = sanitizeEmail(rawEmail);

      if (fullName.length < 1 || fullName.length > MAX_FULL_NAME_LENGTH) {
        return {
          error: `Nama lengkap wajib diisi (1–${MAX_FULL_NAME_LENGTH} karakter).`,
        };
      }

      if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
        return { error: 'Masukkan alamat email yang valid.' };
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        return { error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.` };
      }

      if (password.length > MAX_PASSWORD_LENGTH) {
        return { error: `Password maksimal ${MAX_PASSWORD_LENGTH} karakter.` };
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });

        if (error) {
          return { error: mapAuthError(error.message, 'signup') };
        }

        // Jika konfirmasi email aktif di Supabase, session belum langsung terbuat
        const requiresEmailConfirmation = Boolean(data.user && !data.session);
        return { error: null, requiresEmailConfirmation };
      } catch {
        return { error: mapAuthError('network', 'signup') };
      }
    },
    []
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      setSession(null);
      setUser(null);
      setProfile(null);
      return { error: null };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: mapAuthError(error.message, 'signout') };
      }
      setSession(null);
      setUser(null);
      setProfile(null);
      return { error: null };
    } catch {
      return { error: mapAuthError('network', 'signout') };
    }
  }, []);

  return {
    user,
    session,
    profile,
    isAuthLoading,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  };
}
