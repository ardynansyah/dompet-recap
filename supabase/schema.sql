-- ============================================================================
-- Dompet Recap — Multi-User PostgreSQL Schema & Security Hardening
-- Mendukung autentikasi Supabase Auth (public.profiles), isolasi data per user
-- melalui Row Level Security (RLS), periode Bulanan ('YYYY-MM') & Mingguan
-- ('YYYY-Www'), pemasukan/top-up (income_entries), dan pengeluaran (transactions).
-- ============================================================================

-- Pastikan fungsi gen_random_uuid() tersedia
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tabel public.profiles (Identitas User agar terbaca jelas di DBeaver)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id         UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT        NOT NULL,
  full_name  TEXT        NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  public.profiles IS 'Profil pengguna yang tersinkron otomatis dari auth.users untuk keperluan multi-user & inspeksi DBeaver.';
COMMENT ON COLUMN public.profiles.full_name IS 'Nama tampilan user (1-80 karakter setelah trim).';

-- ----------------------------------------------------------------------------
-- 2. Fungsi Trigger public.handle_new_user() (Hardened search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email     TEXT;
  v_full_name TEXT;
BEGIN
  v_email := COALESCE(NEW.email, '');
  v_full_name := LEFT(
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(split_part(v_email, '@', 1), ''),
      'Pengguna'
    ),
    80
  );

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, v_email, v_full_name)
  ON CONFLICT (id) DO UPDATE
    SET email     = EXCLUDED.email,
        full_name = EXCLUDED.full_name;

  RETURN NEW;
END;
$$;

-- Cabut hak eksekusi langsung fungsi trigger dari publik/klien
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill profil untuk user yang mungkin sudah ada di auth.users sebelum trigger dibuat
INSERT INTO public.profiles (id, email, full_name)
SELECT
  u.id,
  COALESCE(u.email, ''),
  LEFT(
    COALESCE(
      NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
      NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
      'Pengguna'
    ),
    80
  )
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Tabel public.budget_periods (Upgrade Multi-User per user_id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budget_periods (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_key  TEXT        NOT NULL,
  period_type TEXT        NOT NULL CHECK (period_type IN ('monthly', 'weekly')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT budget_periods_user_id_period_key_key UNIQUE (user_id, period_key)
);

-- Bersihkan data uji coba lama agar migrasi kolom user_id NOT NULL bersih
TRUNCATE TABLE public.budget_periods CASCADE;

-- Hapus constraint unique lama (single-user) bila berasal dari skema Fase 1
ALTER TABLE public.budget_periods
  DROP CONSTRAINT IF EXISTS budget_periods_period_key_key;

-- Tambahkan kolom user_id bila tabel sudah ada dari skema Fase 1
ALTER TABLE public.budget_periods
  ADD COLUMN IF NOT EXISTS user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE;

-- Pastikan constraint unique komposit (user_id, period_key) terpasang
ALTER TABLE public.budget_periods
  DROP CONSTRAINT IF EXISTS budget_periods_user_id_period_key_key;
ALTER TABLE public.budget_periods
  ADD CONSTRAINT budget_periods_user_id_period_key_key UNIQUE (user_id, period_key);

COMMENT ON TABLE  public.budget_periods IS 'Periode anggaran bulanan (YYYY-MM) atau mingguan ISO (YYYY-Www) yang terisolasi per user.';
COMMENT ON COLUMN public.budget_periods.user_id IS 'Pemilik periode anggaran (FK ke public.profiles.id).';
COMMENT ON COLUMN public.budget_periods.period_key IS 'Identifier periode per user, contoh: 2026-12 atau 2026-W49.';

-- ----------------------------------------------------------------------------
-- 4. Tabel public.income_entries (Pemasukan / Top-Up / Saldo Awal Periode)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_entries (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id  UUID        NOT NULL REFERENCES public.budget_periods(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL,
  amount     BIGINT      NOT NULL,
  date       TEXT        NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade CHECK constraints keamanan data pada income_entries
ALTER TABLE public.income_entries
  DROP CONSTRAINT IF EXISTS income_entries_title_check,
  DROP CONSTRAINT IF EXISTS income_entries_amount_check,
  DROP CONSTRAINT IF EXISTS chk_income_entries_title_length,
  DROP CONSTRAINT IF EXISTS chk_income_entries_amount_range;

ALTER TABLE public.income_entries
  ADD CONSTRAINT chk_income_entries_title_length
    CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  ADD CONSTRAINT chk_income_entries_amount_range
    CHECK (amount > 0 AND amount <= 1000000000000);

COMMENT ON TABLE public.income_entries IS 'Catatan uang masuk / jatah / top-up saldo untuk sebuah budget_period.';

-- ----------------------------------------------------------------------------
-- 5. Tabel public.transactions (Pengeluaran)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id   UUID        NOT NULL REFERENCES public.budget_periods(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL,
  amount      BIGINT      NOT NULL,
  category_id TEXT        NOT NULL CHECK (
    category_id IN ('makan', 'nongkrong', 'transport', 'belanja', 'hiburan', 'lainnya')
  ),
  date        TEXT        NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade CHECK constraints keamanan data pada transactions
ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_title_check,
  DROP CONSTRAINT IF EXISTS transactions_amount_check,
  DROP CONSTRAINT IF EXISTS chk_transactions_title_length,
  DROP CONSTRAINT IF EXISTS chk_transactions_amount_range;

ALTER TABLE public.transactions
  ADD CONSTRAINT chk_transactions_title_length
    CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  ADD CONSTRAINT chk_transactions_amount_range
    CHECK (amount > 0 AND amount <= 1000000000000);

COMMENT ON TABLE public.transactions IS 'Daftar transaksi pengeluaran yang terikat pada sebuah budget_period.';

-- ----------------------------------------------------------------------------
-- 6. Indexes (Optimasi query multi-user berdasarkan user_id, period_id & date)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_budget_periods_user_id
  ON public.budget_periods (user_id);

CREATE INDEX IF NOT EXISTS idx_budget_periods_type
  ON public.budget_periods (period_type);

CREATE INDEX IF NOT EXISTS idx_budget_periods_user_type
  ON public.budget_periods (user_id, period_type);

CREATE INDEX IF NOT EXISTS idx_income_entries_period_id
  ON public.income_entries (period_id);

CREATE INDEX IF NOT EXISTS idx_income_entries_date
  ON public.income_entries (date DESC);

CREATE INDEX IF NOT EXISTS idx_income_entries_period_date
  ON public.income_entries (period_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_period_id
  ON public.transactions (period_id);

CREATE INDEX IF NOT EXISTS idx_transactions_date
  ON public.transactions (date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_period_date
  ON public.transactions (period_id, date DESC);

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) & Least-Privilege Grants (Multi-User Production)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions   ENABLE ROW LEVEL SECURITY;

-- Hapus seluruh policy lama tahap pengembangan (dev_allow_all_*)
DROP POLICY IF EXISTS "dev_allow_all_budget_periods" ON public.budget_periods;
DROP POLICY IF EXISTS "dev_allow_all_income_entries" ON public.income_entries;
DROP POLICY IF EXISTS "dev_allow_all_transactions"   ON public.transactions;

-- Cabut seluruh akses role anon terhadap tabel data bisnis
REVOKE ALL ON public.profiles, public.budget_periods, public.income_entries, public.transactions FROM anon;

-- Berikan izin akses tabel hanya kepada role authenticated
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.profiles, public.budget_periods, public.income_entries, public.transactions
  TO authenticated;

-- Policy RLS: public.profiles (hanya SELECT dan UPDATE milik sendiri)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policy RLS: public.budget_periods (hanya milik user yang sedang login)
DROP POLICY IF EXISTS "budget_periods_all_own" ON public.budget_periods;
CREATE POLICY "budget_periods_all_own"
  ON public.budget_periods
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy RLS: public.income_entries (verifikasi kepemilikan lewat budget_periods)
DROP POLICY IF EXISTS "income_entries_all_own" ON public.income_entries;
CREATE POLICY "income_entries_all_own"
  ON public.income_entries
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.budget_periods bp
      WHERE bp.id = period_id
        AND bp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.budget_periods bp
      WHERE bp.id = period_id
        AND bp.user_id = auth.uid()
    )
  );

-- Policy RLS: public.transactions (verifikasi kepemilikan lewat budget_periods)
DROP POLICY IF EXISTS "transactions_all_own" ON public.transactions;
CREATE POLICY "transactions_all_own"
  ON public.transactions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.budget_periods bp
      WHERE bp.id = period_id
        AND bp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.budget_periods bp
      WHERE bp.id = period_id
        AND bp.user_id = auth.uid()
    )
  );
