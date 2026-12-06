import { requireSupabase, isSupabaseConfigured } from '../lib/supabase';
import type {
  BudgetPeriod,
  CategoryId,
  IncomeEntry,
  MigrationResult,
  PeriodType,
  Transaction,
} from '../types';
import { DEFAULT_BUDGET, isValidTransaction } from '../utils/storage';
import { getCurrentMonthPrefix } from '../utils/format';

const LEGACY_TRANSACTIONS_KEY = 'dompet_recap_transactions_v1';
const LEGACY_BUDGET_KEY = 'dompet_recap_budget_v1';
const MIGRATION_FLAG_PREFIX = 'dompet_recap_pg_migrated_v1_';

const MAX_TITLE_LENGTH = 120;
const MAX_AMOUNT = 1_000_000_000_000;

const VALID_CATEGORY_IDS: ReadonlySet<string> = new Set([
  'makan',
  'nongkrong',
  'transport',
  'belanja',
  'hiburan',
  'lainnya',
]);

interface DbBudgetPeriodRow {
  id: string;
  user_id: string;
  period_key: string;
  period_type: PeriodType;
  created_at: string;
}

interface DbIncomeEntryRow {
  id: string;
  period_id: string;
  title: string;
  amount: number | string;
  date: string;
  created_at: string;
}

interface DbTransactionRow {
  id: string;
  period_id: string;
  title: string;
  amount: number | string;
  category_id: string;
  date: string;
  created_at: string;
}

function getMigrationFlagKey(userId: string): string {
  return `${MIGRATION_FLAG_PREFIX}${userId}`;
}

function normalizeCategoryId(raw: string): CategoryId {
  return VALID_CATEGORY_IDS.has(raw) ? (raw as CategoryId) : 'lainnya';
}

function sanitizeTitle(raw: string, fallback?: string): string {
  const cleaned = raw.trim().slice(0, MAX_TITLE_LENGTH);
  if (cleaned.length > 0) return cleaned;
  if (fallback) return fallback.trim().slice(0, MAX_TITLE_LENGTH);
  throw new Error('Keterangan tidak boleh kosong.');
}

function sanitizeAmount(raw: number): number {
  const rounded = Math.round(raw);
  if (!Number.isFinite(rounded) || rounded <= 0 || rounded > MAX_AMOUNT) {
    throw new Error('Nominal harus lebih dari Rp 0 dan tidak melebihi batas maksimum.');
  }
  return rounded;
}

function mapPeriodRow(row: DbBudgetPeriodRow): BudgetPeriod {
  return {
    id: row.id,
    userId: row.user_id,
    periodKey: row.period_key,
    periodType: row.period_type,
    createdAt: row.created_at,
  };
}

function mapIncomeRow(row: DbIncomeEntryRow): IncomeEntry {
  return {
    id: row.id,
    periodId: row.period_id,
    title: row.title,
    amount: Number(row.amount),
    date: row.date,
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapTransactionRow(row: DbTransactionRow): Transaction {
  return {
    id: row.id,
    periodId: row.period_id,
    title: row.title,
    amount: Number(row.amount),
    categoryId: normalizeCategoryId(row.category_id),
    date: row.date,
    createdAt: new Date(row.created_at).getTime(),
  };
}

/**
 * Mengambil periode berdasarkan pasangan (user_id, period_key),
 * atau membuatnya jika belum ada di PostgreSQL.
 */
export async function getOrCreatePeriod(
  userId: string,
  periodKey: string,
  periodType: PeriodType
): Promise<BudgetPeriod> {
  if (!userId) {
    throw new Error('Sesi pengguna tidak valid. Silakan masuk kembali.');
  }

  const client = requireSupabase();

  const { data: existing, error: selectError } = await client
    .from('budget_periods')
    .select('id, user_id, period_key, period_type, created_at')
    .eq('user_id', userId)
    .eq('period_key', periodKey)
    .maybeSingle<DbBudgetPeriodRow>();

  if (selectError) {
    throw new Error(`Gagal memuat periode ${periodKey}: ${selectError.message}`);
  }

  if (existing) {
    return mapPeriodRow(existing);
  }

  const { data: created, error: upsertError } = await client
    .from('budget_periods')
    .upsert(
      {
        user_id: userId,
        period_key: periodKey,
        period_type: periodType,
      },
      { onConflict: 'user_id,period_key' }
    )
    .select('id, user_id, period_key, period_type, created_at')
    .single<DbBudgetPeriodRow>();

  if (upsertError || !created) {
    throw new Error(
      `Gagal membuat periode ${periodKey}: ${upsertError?.message ?? 'Data kosong'}`
    );
  }

  return mapPeriodRow(created);
}

/**
 * Mengambil seluruh transaksi pengeluaran milik sebuah periode.
 */
export async function fetchTransactionsByPeriod(
  periodId: string
): Promise<Transaction[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('transactions')
    .select('id, period_id, title, amount, category_id, date, created_at')
    .eq('period_id', periodId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<DbTransactionRow[]>();

  if (error) {
    throw new Error(`Gagal memuat daftar transaksi: ${error.message}`);
  }

  return (data ?? []).map(mapTransactionRow);
}

/**
 * Mengambil seluruh catatan pemasukan/top-up milik sebuah periode.
 */
export async function fetchIncomeEntriesByPeriod(
  periodId: string
): Promise<IncomeEntry[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('income_entries')
    .select('id, period_id, title, amount, date, created_at')
    .eq('period_id', periodId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<DbIncomeEntryRow[]>();

  if (error) {
    throw new Error(`Gagal memuat daftar pemasukan: ${error.message}`);
  }

  return (data ?? []).map(mapIncomeRow);
}

/**
 * Menyimpan transaksi pengeluaran baru ke tabel `transactions`.
 */
export async function createTransaction(input: {
  periodId: string;
  title: string;
  amount: number;
  categoryId: CategoryId;
  date: string;
}): Promise<Transaction> {
  const client = requireSupabase();
  const cleanTitle = sanitizeTitle(input.title);
  const cleanAmount = sanitizeAmount(input.amount);

  const { data, error } = await client
    .from('transactions')
    .insert({
      period_id: input.periodId,
      title: cleanTitle,
      amount: cleanAmount,
      category_id: normalizeCategoryId(input.categoryId),
      date: input.date,
    })
    .select('id, period_id, title, amount, category_id, date, created_at')
    .single<DbTransactionRow>();

  if (error || !data) {
    throw new Error(`Gagal menyimpan transaksi: ${error?.message ?? 'Data kosong'}`);
  }

  return mapTransactionRow(data);
}

/**
 * Memperbarui transaksi pengeluaran berdasarkan ID UUID (mendukung pemindahan period_id bila tanggal berubah).
 */
export async function updateTransaction(
  txId: string,
  updates: {
    title?: string;
    amount?: number;
    categoryId?: CategoryId;
    date?: string;
    periodId?: string;
  }
): Promise<Transaction> {
  if (!txId) {
    throw new Error('ID transaksi tidak valid.');
  }

  const client = requireSupabase();
  const payload: {
    title?: string;
    amount?: number;
    category_id?: CategoryId;
    date?: string;
    period_id?: string;
  } = {};

  if (updates.title !== undefined) {
    payload.title = sanitizeTitle(updates.title);
  }
  if (updates.amount !== undefined) {
    payload.amount = sanitizeAmount(updates.amount);
  }
  if (updates.categoryId !== undefined) {
    payload.category_id = normalizeCategoryId(updates.categoryId);
  }
  if (updates.date !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(updates.date)) {
      throw new Error('Format tanggal tidak valid (harus YYYY-MM-DD).');
    }
    payload.date = updates.date;
  }
  if (updates.periodId !== undefined) {
    payload.period_id = updates.periodId;
  }

  if (Object.keys(payload).length === 0) {
    throw new Error('Tidak ada perubahan transaksi untuk disimpan.');
  }

  const { data, error } = await client
    .from('transactions')
    .update(payload)
    .eq('id', txId)
    .select('id, period_id, title, amount, category_id, date, created_at')
    .single<DbTransactionRow>();

  if (error || !data) {
    throw new Error(`Gagal memperbarui transaksi: ${error?.message ?? 'Data kosong'}`);
  }

  return mapTransactionRow(data);
}

/**
 * Menghapus transaksi pengeluaran berdasarkan ID UUID.
 */
export async function removeTransaction(id: string): Promise<void> {
  const client = requireSupabase();

  const { error } = await client.from('transactions').delete().eq('id', id);

  if (error) {
    throw new Error(`Gagal menghapus transaksi: ${error.message}`);
  }
}

/**
 * Menambahkan catatan pemasukan / top-up saldo pada periode aktif.
 */
export async function addIncomeEntry(input: {
  periodId: string;
  title: string;
  amount: number;
  date: string;
}): Promise<IncomeEntry> {
  const client = requireSupabase();
  const cleanTitle = sanitizeTitle(input.title, 'Top-Up Saldo');
  const cleanAmount = sanitizeAmount(input.amount);

  const { data, error } = await client
    .from('income_entries')
    .insert({
      period_id: input.periodId,
      title: cleanTitle,
      amount: cleanAmount,
      date: input.date,
    })
    .select('id, period_id, title, amount, date, created_at')
    .single<DbIncomeEntryRow>();

  if (error || !data) {
    throw new Error(`Gagal menambahkan pemasukan: ${error?.message ?? 'Data kosong'}`);
  }

  return mapIncomeRow(data);
}

/**
 * Menghapus satu catatan pemasukan berdasarkan ID UUID.
 */
export async function removeIncomeEntry(id: string): Promise<void> {
  const client = requireSupabase();

  const { error } = await client.from('income_entries').delete().eq('id', id);

  if (error) {
    throw new Error(`Gagal menghapus pemasukan: ${error.message}`);
  }
}

/**
 * Mengganti total anggaran periode dengan satu entri budget dasar (mode atur cepat budget).
 */
export async function replacePeriodBudget(input: {
  periodId: string;
  amount: number;
  date: string;
  title?: string;
}): Promise<IncomeEntry> {
  const client = requireSupabase();
  const cleanAmount = sanitizeAmount(input.amount);
  const cleanTitle = sanitizeTitle(input.title ?? '', 'Anggaran Periode');

  const { error: deleteError } = await client
    .from('income_entries')
    .delete()
    .eq('period_id', input.periodId);

  if (deleteError) {
    throw new Error(`Gagal memperbarui budget periode: ${deleteError.message}`);
  }

  return addIncomeEntry({
    periodId: input.periodId,
    title: cleanTitle,
    amount: cleanAmount,
    date: input.date,
  });
}

/**
 * Bulk insert transaksi dan pemasukan untuk fitur impor backup JSON ke periode aktif.
 */
export async function importPeriodDataToPostgres(input: {
  periodId: string;
  transactions: Array<{
    title: string;
    amount: number;
    categoryId: CategoryId;
    date: string;
  }>;
  incomes: Array<{
    title: string;
    amount: number;
    date: string;
  }>;
}): Promise<{ transactions: Transaction[]; incomes: IncomeEntry[] }> {
  const client = requireSupabase();

  // Bersihkan data periode aktif sebelum memulihkan backup
  const { error: delTxErr } = await client
    .from('transactions')
    .delete()
    .eq('period_id', input.periodId);
  if (delTxErr) {
    throw new Error(`Gagal mereset transaksi periode: ${delTxErr.message}`);
  }

  const { error: delIncErr } = await client
    .from('income_entries')
    .delete()
    .eq('period_id', input.periodId);
  if (delIncErr) {
    throw new Error(`Gagal mereset pemasukan periode: ${delIncErr.message}`);
  }

  let insertedTx: Transaction[] = [];
  const validTransactions = input.transactions
    .filter((t) => Number.isFinite(t.amount) && t.amount > 0 && t.amount <= MAX_AMOUNT)
    .map((t) => ({
      period_id: input.periodId,
      title: sanitizeTitle(t.title, 'Transaksi Backup'),
      amount: Math.round(t.amount),
      category_id: normalizeCategoryId(t.categoryId),
      date: t.date,
    }));

  if (validTransactions.length > 0) {
    const { data, error } = await client
      .from('transactions')
      .insert(validTransactions)
      .select('id, period_id, title, amount, category_id, date, created_at')
      .returns<DbTransactionRow[]>();

    if (error) {
      throw new Error(`Gagal mengimpor transaksi backup: ${error.message}`);
    }
    insertedTx = (data ?? []).map(mapTransactionRow);
  }

  let insertedIncomes: IncomeEntry[] = [];
  const validIncomes = input.incomes
    .filter((inc) => Number.isFinite(inc.amount) && inc.amount > 0 && inc.amount <= MAX_AMOUNT)
    .map((inc) => ({
      period_id: input.periodId,
      title: sanitizeTitle(inc.title, 'Pemasukan Backup'),
      amount: Math.round(inc.amount),
      date: inc.date,
    }));

  if (validIncomes.length > 0) {
    const { data, error } = await client
      .from('income_entries')
      .insert(validIncomes)
      .select('id, period_id, title, amount, date, created_at')
      .returns<DbIncomeEntryRow[]>();

    if (error) {
      throw new Error(`Gagal mengimpor pemasukan backup: ${error.message}`);
    }
    insertedIncomes = (data ?? []).map(mapIncomeRow);
  }

  return { transactions: insertedTx, incomes: insertedIncomes };
}

/**
 * Migrasi satu kali (idempoten, terikat per userId) dari data localStorage lama
 * (`dompet_recap_transactions_v1` & `dompet_recap_budget_v1`) ke PostgreSQL.
 */
export async function migrateLegacyLocalStorageToPostgres(
  userId: string
): Promise<MigrationResult> {
  if (!isSupabaseConfigured || typeof window === 'undefined' || !userId) {
    return {
      migrated: false,
      periodsCount: 0,
      transactionsCount: 0,
      incomesCount: 0,
      message: 'Migrasi dilewati karena Supabase atau sesi user belum siap.',
    };
  }

  const migrationFlagKey = getMigrationFlagKey(userId);

  try {
    if (localStorage.getItem(migrationFlagKey)) {
      return {
        migrated: false,
        periodsCount: 0,
        transactionsCount: 0,
        incomesCount: 0,
        message: 'Data localStorage sudah pernah dimigrasi untuk akun ini.',
      };
    }

    const rawTx = localStorage.getItem(LEGACY_TRANSACTIONS_KEY);
    const rawBudget = localStorage.getItem(LEGACY_BUDGET_KEY);

    if (!rawTx && !rawBudget) {
      localStorage.setItem(migrationFlagKey, new Date().toISOString());
      return {
        migrated: false,
        periodsCount: 0,
        transactionsCount: 0,
        incomesCount: 0,
        message: 'Tidak ada data localStorage lama yang perlu dimigrasi.',
      };
    }

    let legacyTransactions: Transaction[] = [];
    if (rawTx) {
      try {
        const parsed = JSON.parse(rawTx);
        if (Array.isArray(parsed)) {
          legacyTransactions = parsed.filter(isValidTransaction);
        }
      } catch {
        legacyTransactions = [];
      }
    }

    const parsedBudget = rawBudget ? Number(rawBudget) : NaN;
    const legacyBudget =
      Number.isFinite(parsedBudget) && parsedBudget > 0 && parsedBudget <= MAX_AMOUNT
        ? Math.round(parsedBudget)
        : DEFAULT_BUDGET;

    // Kelompokkan transaksi lama berdasarkan bulan ('YYYY-MM')
    const txByMonth = new Map<string, Transaction[]>();
    for (const tx of legacyTransactions) {
      const monthKey = tx.date.slice(0, 7);
      const list = txByMonth.get(monthKey) ?? [];
      list.push(tx);
      txByMonth.set(monthKey, list);
    }

    // Pastikan bulan berjalan juga mendapat saldo budget lama jika ada
    const currentMonthKey = getCurrentMonthPrefix();
    if (rawBudget && !txByMonth.has(currentMonthKey)) {
      txByMonth.set(currentMonthKey, []);
    }

    const client = requireSupabase();
    let periodsCount = 0;
    let transactionsCount = 0;
    let incomesCount = 0;

    for (const [monthKey, monthTxs] of txByMonth.entries()) {
      const period = await getOrCreatePeriod(userId, monthKey, 'monthly');
      periodsCount += 1;

      // Cek apakah periode di DB masih kosong agar tidak duplikat jika sempat parsial
      const existingTx = await fetchTransactionsByPeriod(period.id);
      const validMonthTxs = monthTxs.filter(
        (tx) => Number.isFinite(tx.amount) && tx.amount > 0 && tx.amount <= MAX_AMOUNT
      );

      if (existingTx.length === 0 && validMonthTxs.length > 0) {
        const { error: insertTxErr } = await client.from('transactions').insert(
          validMonthTxs.map((tx) => ({
            period_id: period.id,
            title: sanitizeTitle(tx.title, 'Transaksi Migrasi'),
            amount: Math.round(tx.amount),
            category_id: normalizeCategoryId(tx.categoryId),
            date: tx.date,
          }))
        );

        if (insertTxErr) {
          throw new Error(`Gagal migrasi transaksi bulan ${monthKey}: ${insertTxErr.message}`);
        }
        transactionsCount += validMonthTxs.length;
      }

      const existingIncomes = await fetchIncomeEntriesByPeriod(period.id);
      if (existingIncomes.length === 0 && legacyBudget > 0) {
        await addIncomeEntry({
          periodId: period.id,
          title: 'Budget Bulanan (Migrasi)',
          amount: legacyBudget,
          date: `${monthKey}-01`,
        });
        incomesCount += 1;
      }
    }

    localStorage.setItem(migrationFlagKey, new Date().toISOString());

    return {
      migrated: transactionsCount > 0 || incomesCount > 0,
      periodsCount,
      transactionsCount,
      incomesCount,
      message: `Migrasi berhasil: ${transactionsCount} transaksi & ${incomesCount} budget dipindahkan ke PostgreSQL.`,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat migrasi ke PostgreSQL.';
    console.error('[Migration] Gagal migrasi localStorage ke Postgres:', err);
    return {
      migrated: false,
      periodsCount: 0,
      transactionsCount: 0,
      incomesCount: 0,
      message,
    };
  }
}
