import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function normalizeEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // Bersihkan spasi serta tanda kutip pembungkus yang kadang ikut ter-paste di dashboard hosting
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function detectKeyFormat(key: string): string {
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('eyJ')) return 'jwt';
  return 'custom';
}

const rawUrl: unknown = import.meta.env.VITE_SUPABASE_URL;
const rawAnonKey: unknown =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const supabaseUrl = normalizeEnvValue(rawUrl);
const supabaseAnonKey = normalizeEnvValue(rawAnonKey);

const hasValidUrl = isValidHttpUrl(supabaseUrl);
// Terima semua format key publik Supabase yang tidak kosong (baik sb_publishable_... maupun JWT eyJ...)
const hasValidKey = supabaseAnonKey.length > 0;

export const isSupabaseConfigured: boolean = hasValidUrl && hasValidKey;

const configIssues: string[] = [];
if (!supabaseUrl) {
  configIssues.push('VITE_SUPABASE_URL kosong pada saat build');
} else if (!hasValidUrl) {
  configIssues.push(
    'VITE_SUPABASE_URL tidak valid (harus diawali https:// atau http://)'
  );
}

if (!hasValidKey) {
  configIssues.push('VITE_SUPABASE_ANON_KEY kosong pada saat build');
}

if (!isSupabaseConfigured) {
  console.warn('[Dompet Recap] Konfigurasi Supabase belum lengkap:', {
    mode: import.meta.env.MODE,
    hasUrl: supabaseUrl.length > 0,
    hasValidUrl,
    hasValidKey,
    keyFormat: detectKeyFormat(supabaseAnonKey),
    issues: configIssues,
    hint: 'Variabel VITE_* di-inject oleh Vite saat build time. Jika menggunakan Vercel/hosting lain, pastikan variabel aktif untuk environment Production/Preview lalu lakukan Redeploy (clear build cache).',
  });
}

export const supabaseConfigError: string | null = isSupabaseConfigured
  ? null
  : 'Konfigurasi Supabase belum lengkap. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diisi di .env.local (lokal) atau Environment Variables hosting (misal Vercel — lalu Redeploy agar terbaca saat build).';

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
        'Supabase client tidak tersedia. Periksa konfigurasi .env.local atau Environment Variables hosting.'
    );
  }
  return supabase;
}
