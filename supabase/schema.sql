-- ============================================================================
-- Dompet Recap — Fase 1 PostgreSQL Schema (Supabase / DBeaver Ready)
-- Mendukung periode Bulanan ('YYYY-MM') & Mingguan ('YYYY-Www'),
-- catatan pemasukan/top-up (income_entries), dan pengeluaran (transactions).
-- ============================================================================

-- Pastikan fungsi gen_random_uuid() tersedia
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tabel budget_periods
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budget_periods (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  period_key  TEXT        NOT NULL UNIQUE,
  period_type TEXT        NOT NULL CHECK (period_type IN ('monthly', 'weekly')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  public.budget_periods IS 'Periode anggaran bulanan (YYYY-MM) atau mingguan ISO (YYYY-Www).';
COMMENT ON COLUMN public.budget_periods.period_key IS 'Identifier unik periode, contoh: 2026-12 atau 2026-W49.';

-- ----------------------------------------------------------------------------
-- 2. Tabel income_entries (Pemasukan / Top-Up / Saldo Awal Periode)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_entries (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id  UUID        NOT NULL REFERENCES public.budget_periods(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL CHECK (char_length(trim(title)) > 0),
  amount     BIGINT      NOT NULL CHECK (amount > 0),
  date       TEXT        NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.income_entries IS 'Catatan uang masuk / jatah / top-up saldo untuk sebuah budget_period.';

-- ----------------------------------------------------------------------------
-- 3. Tabel transactions (Pengeluaran)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id   UUID        NOT NULL REFERENCES public.budget_periods(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL CHECK (char_length(trim(title)) > 0),
  amount      BIGINT      NOT NULL CHECK (amount > 0),
  category_id TEXT        NOT NULL CHECK (
    category_id IN ('makan', 'nongkrong', 'transport', 'belanja', 'hiburan', 'lainnya')
  ),
  date        TEXT        NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.transactions IS 'Daftar transaksi pengeluaran yang terikat pada sebuah budget_period.';

-- ----------------------------------------------------------------------------
-- 4. Indexes (Optimasi query berdasarkan period_id & date)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_budget_periods_type
  ON public.budget_periods (period_type);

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
-- 5. Row Level Security (RLS) — Kebijakan Akses Tahap Pengembangan (Single-User)
-- CATATAN: Saat autentikasi multi-user ditambahkan di fase berikutnya,
-- ganti policy ini dengan pengecekan `auth.uid() = user_id`.
-- ----------------------------------------------------------------------------
ALTER TABLE public.budget_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions   ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_periods TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.income_entries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions   TO anon, authenticated;

DROP POLICY IF EXISTS "dev_allow_all_budget_periods" ON public.budget_periods;
CREATE POLICY "dev_allow_all_budget_periods"
  ON public.budget_periods
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "dev_allow_all_income_entries" ON public.income_entries;
CREATE POLICY "dev_allow_all_income_entries"
  ON public.income_entries
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "dev_allow_all_transactions" ON public.transactions;
CREATE POLICY "dev_allow_all_transactions"
  ON public.transactions
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
