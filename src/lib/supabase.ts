import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabaseUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
const supabaseAnonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';

const hasValidUrl = /^https?:\/\/.+/.test(supabaseUrl);
const hasValidKey = supabaseAnonKey.length > 0;

export const isSupabaseConfigured: boolean = hasValidUrl && hasValidKey;

export const supabaseConfigError: string | null = isSupabaseConfigured
  ? null
  : 'Konfigurasi Supabase belum lengkap. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.local.';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Memastikan client Supabase siap digunakan sebelum menjalankan query database.
 */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        'Supabase client tidak tersedia. Periksa konfigurasi .env.local.'
    );
  }
  return supabase;
}
