import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type {
  BudgetPeriod,
  BackupData,
  CategoryId,
  IncomeEntry,
  PeriodType,
  Transaction,
} from '../types';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import {
  addIncomeEntry,
  createTransaction,
  fetchIncomeEntriesByPeriod,
  fetchTransactionsByPeriod,
  getOrCreatePeriod,
  importPeriodDataToPostgres,
  migrateLegacyLocalStorageToPostgres,
  removeIncomeEntry,
  removeTransaction,
  replacePeriodBudget,
  updateTransaction,
} from '../services/financeRepository';
import {
  DEFAULT_BUDGET,
  isValidTransaction,
  loadBudgetFromStorage,
  loadTransactionsFromStorage,
  saveBudgetToStorage,
  saveTransactionsToStorage,
} from '../utils/storage';
import {
  getCurrentPeriodKey,
  getPeriodKeyFromDate,
  getTodayDateString,
  isDateInPeriod,
} from '../utils/format';

export interface ImportResult {
  success: boolean;
  message: string;
}

const MAX_TITLE_LENGTH = 120;
const MAX_AMOUNT = 1_000_000_000_000;

// Guard module-level per userId agar migrasi 1x tidak berjalan ganda pada React StrictMode
const migrationPromisesByUser = new Map<
  string,
  Promise<{ migrated: boolean; message: string }>
>();

function runOnceMigration(userId: string) {
  const existing = migrationPromisesByUser.get(userId);
  if (existing) {
    return existing;
  }
  const promise = migrateLegacyLocalStorageToPostgres(userId);
  migrationPromisesByUser.set(userId, promise);
  return promise;
}

export function useExpenseStore(userId: string) {
  const [periodType, setPeriodTypeState] = useState<PeriodType>('monthly');
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>(() =>
    getCurrentPeriodKey('monthly')
  );
  const [activePeriod, setActivePeriod] = useState<BudgetPeriod | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [incomeEntries, setIncomeEntries] = useState<IncomeEntry[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Ref untuk membaca state terbaru pada rollback async tanpa stale closure
  const transactionsRef = useRef<Transaction[]>(transactions);
  const incomeEntriesRef = useRef<IncomeEntry[]>(incomeEntries);
  const activePeriodRef = useRef<BudgetPeriod | null>(activePeriod);
  const loadedUserIdRef = useRef<string>(userId);

  useEffect(() => {
    transactionsRef.current = transactions;
    incomeEntriesRef.current = incomeEntries;
    activePeriodRef.current = activePeriod;
  }, [transactions, incomeEntries, activePeriod]);

  // Total budget/pemasukan untuk periode aktif
  const monthlyBudget = useMemo(() => {
    return incomeEntries.reduce((sum, item) => sum + item.amount, 0);
  }, [incomeEntries]);

  const setPeriodType = useCallback((nextType: PeriodType) => {
    setPeriodTypeState(nextType);
    setSelectedPeriodKey(getCurrentPeriodKey(nextType));
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const clearMigrationNotice = useCallback(() => setMigrationNotice(null), []);
  const retrySync = useCallback(() => setReloadNonce((n) => n + 1), []);

  // Load periode aktif, transaksi, & pemasukan milik userId dari PostgreSQL
  useEffect(() => {
    let isCancelled = false;

    async function loadPeriodData() {
      // Reset state bila userId berganti agar data akun sebelumnya tidak pernah tersisa di memori UI
      if (loadedUserIdRef.current !== userId) {
        loadedUserIdRef.current = userId;
        activePeriodRef.current = null;
        transactionsRef.current = [];
        incomeEntriesRef.current = [];
        setActivePeriod(null);
        setTransactions([]);
        setIncomeEntries([]);
        setError(null);
        setMigrationNotice(null);
      }

      if (!userId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      if (!isSupabaseConfigured) {
        const localTxs = loadTransactionsFromStorage().filter((t) =>
          isDateInPeriod(t.date, selectedPeriodKey)
        );
        const localBudget = loadBudgetFromStorage();

        if (!isCancelled) {
          setActivePeriod({
            id: `local-${userId}-${selectedPeriodKey}`,
            userId,
            periodKey: selectedPeriodKey,
            periodType,
            createdAt: new Date().toISOString(),
          });
          setTransactions(localTxs);
          setIncomeEntries([
            {
              id: `local-income-${selectedPeriodKey}`,
              periodId: `local-${userId}-${selectedPeriodKey}`,
              title:
                periodType === 'weekly'
                  ? 'Anggaran Mingguan (Lokal)'
                  : 'Anggaran Bulanan (Lokal)',
              amount: localBudget,
              date: getTodayDateString(),
              createdAt: Date.now(),
            },
          ]);
          setError(supabaseConfigError);
          setIsLoading(false);
        }
        return;
      }

      try {
        setError(null);

        // Jalankan migrasi 1x per user dari localStorage lama sebelum fetch pertama
        const migrationRes = await runOnceMigration(userId);
        if (!isCancelled && migrationRes.migrated) {
          setMigrationNotice(migrationRes.message);
        }

        const period = await getOrCreatePeriod(userId, selectedPeriodKey, periodType);
        const [txList, incList] = await Promise.all([
          fetchTransactionsByPeriod(period.id),
          fetchIncomeEntriesByPeriod(period.id),
        ]);

        if (!isCancelled) {
          setActivePeriod(period);
          setTransactions(txList);
          setIncomeEntries(incList);
        }
      } catch (err) {
        if (!isCancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Gagal terhubung ke database PostgreSQL.';
          setError(message);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadPeriodData();

    return () => {
      isCancelled = true;
    };
  }, [userId, periodType, selectedPeriodKey, reloadNonce]);

  // Tambah transaksi dengan Optimistic UI
  const addTransaction = useCallback(
    async (newTx: {
      title: string;
      amount: number;
      categoryId: CategoryId;
      date: string;
    }) => {
      const cleanTitle = newTx.title.trim().slice(0, MAX_TITLE_LENGTH);
      const cleanAmount = Math.round(newTx.amount);
      if (!cleanTitle || !Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > MAX_AMOUNT) {
        setError('Pastikan keterangan terisi (maks. 120 karakter) dan nominal valid.');
        return;
      }

      const targetPeriodKey = getPeriodKeyFromDate(newTx.date, periodType);
      const belongsToCurrentView = targetPeriodKey === selectedPeriodKey;
      const tempId = `temp-tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const optimisticTx: Transaction = {
        id: tempId,
        periodId: activePeriodRef.current?.id,
        title: cleanTitle,
        amount: cleanAmount,
        categoryId: newTx.categoryId,
        date: newTx.date,
        createdAt: Date.now(),
      };

      if (!isSupabaseConfigured) {
        const allLocal = loadTransactionsFromStorage();
        const nextAll = [optimisticTx, ...allLocal];
        saveTransactionsToStorage(nextAll);
        if (belongsToCurrentView) {
          setTransactions((prev) => [optimisticTx, ...prev]);
        }
        return;
      }

      const previousTx = transactionsRef.current;
      if (belongsToCurrentView) {
        setTransactions((prev) => [optimisticTx, ...prev]);
      }

      setIsSyncing(true);
      setError(null);

      try {
        const targetPeriod =
          belongsToCurrentView && activePeriodRef.current
            ? activePeriodRef.current
            : await getOrCreatePeriod(userId, targetPeriodKey, periodType);

        const created = await createTransaction({
          periodId: targetPeriod.id,
          title: cleanTitle,
          amount: cleanAmount,
          categoryId: newTx.categoryId,
          date: newTx.date,
        });

        if (belongsToCurrentView) {
          setTransactions((prev) =>
            prev.map((item) => (item.id === tempId ? created : item))
          );
        }
      } catch (err) {
        if (belongsToCurrentView) {
          setTransactions(previousTx);
        }
        setError(
          err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke database.'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Edit transaksi dengan Optimistic UI + Rollback (termasuk pindah period_id bila tanggal berubah)
  const editTransaction = useCallback(
    async (
      txId: string,
      updates: {
        title: string;
        amount: number;
        categoryId: CategoryId;
        date: string;
      }
    ): Promise<boolean> => {
      const cleanTitle = updates.title.trim().slice(0, MAX_TITLE_LENGTH);
      const cleanAmount = Math.round(updates.amount);
      const cleanDate = updates.date;

      if (
        !cleanTitle ||
        !Number.isFinite(cleanAmount) ||
        cleanAmount <= 0 ||
        cleanAmount > MAX_AMOUNT ||
        !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)
      ) {
        setError('Pastikan keterangan, nominal, dan tanggal transaksi valid.');
        return false;
      }

      const existingTx = transactionsRef.current.find((t) => t.id === txId);
      if (!existingTx) {
        return false;
      }

      const targetPeriodKey = getPeriodKeyFromDate(cleanDate, periodType);
      const belongsToCurrentView = targetPeriodKey === selectedPeriodKey;

      if (!isSupabaseConfigured) {
        const allLocal = loadTransactionsFromStorage();
        const nextAll = allLocal.map((item) =>
          item.id === txId
            ? {
                ...item,
                title: cleanTitle,
                amount: cleanAmount,
                categoryId: updates.categoryId,
                date: cleanDate,
              }
            : item
        );
        saveTransactionsToStorage(nextAll);
        if (belongsToCurrentView) {
          setTransactions((prev) =>
            prev.map((item) =>
              item.id === txId
                ? {
                    ...item,
                    title: cleanTitle,
                    amount: cleanAmount,
                    categoryId: updates.categoryId,
                    date: cleanDate,
                  }
                : item
            )
          );
        } else {
          setTransactions((prev) => prev.filter((item) => item.id !== txId));
        }
        return true;
      }

      if (txId.startsWith('temp-tx-')) {
        setError('Tunggu transaksi selesai tersimpan sebelum mengedit.');
        return false;
      }

      const previousTx = transactionsRef.current;
      const optimisticUpdated: Transaction = {
        ...existingTx,
        title: cleanTitle,
        amount: cleanAmount,
        categoryId: updates.categoryId,
        date: cleanDate,
      };

      if (belongsToCurrentView) {
        setTransactions((prev) =>
          prev.map((item) => (item.id === txId ? optimisticUpdated : item))
        );
      } else {
        setTransactions((prev) => prev.filter((item) => item.id !== txId));
      }

      setIsSyncing(true);
      setError(null);

      try {
        let targetPeriodId = existingTx.periodId;
        if (!belongsToCurrentView) {
          const targetPeriod = await getOrCreatePeriod(
            userId,
            targetPeriodKey,
            periodType
          );
          targetPeriodId = targetPeriod.id;
        } else if (activePeriodRef.current) {
          targetPeriodId = activePeriodRef.current.id;
        }

        const updated = await updateTransaction(txId, {
          title: cleanTitle,
          amount: cleanAmount,
          categoryId: updates.categoryId,
          date: cleanDate,
          ...(targetPeriodId && targetPeriodId !== existingTx.periodId
            ? { periodId: targetPeriodId }
            : {}),
        });

        if (belongsToCurrentView) {
          setTransactions((prev) =>
            prev.map((item) => (item.id === txId ? updated : item))
          );
        }

        return true;
      } catch (err) {
        setTransactions(previousTx);
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui transaksi di database.'
        );
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Hapus transaksi dengan Optimistic UI + Rollback otomatis saat gagal
  const deleteTransaction = useCallback(async (id: string): Promise<boolean> => {
    if (!isSupabaseConfigured) {
      const nextAll = loadTransactionsFromStorage().filter((t) => t.id !== id);
      saveTransactionsToStorage(nextAll);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      return true;
    }

    const previousTx = transactionsRef.current;
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    setIsSyncing(true);
    setError(null);

    try {
      await removeTransaction(id);
      return true;
    } catch (err) {
      setTransactions(previousTx);
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus transaksi dari database.'
      );
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Pulihkan transaksi yang baru dihapus (Undo Toast)
  const restoreTransaction = useCallback(
    async (tx: Transaction): Promise<boolean> => {
      const targetPeriodKey = getPeriodKeyFromDate(tx.date, periodType);
      const belongsToCurrentView =
        (Boolean(tx.periodId) && activePeriodRef.current?.id === tx.periodId) ||
        targetPeriodKey === selectedPeriodKey;
      const tempId = `temp-undo-tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const optimisticTx: Transaction = {
        ...tx,
        id: tempId,
        periodId: tx.periodId ?? activePeriodRef.current?.id,
      };

      if (!isSupabaseConfigured) {
        const allLocal = loadTransactionsFromStorage();
        const restoredLocal: Transaction = {
          ...tx,
          id: `local-restored-${Date.now()}`,
        };
        saveTransactionsToStorage([restoredLocal, ...allLocal]);
        if (belongsToCurrentView) {
          setTransactions((prev) => [restoredLocal, ...prev]);
        }
        return true;
      }

      const previousTx = transactionsRef.current;
      if (belongsToCurrentView) {
        setTransactions((prev) => [optimisticTx, ...prev]);
      }

      setIsSyncing(true);
      setError(null);

      try {
        const targetPeriodId =
          tx.periodId ??
          (belongsToCurrentView && activePeriodRef.current
            ? activePeriodRef.current.id
            : (await getOrCreatePeriod(userId, targetPeriodKey, periodType)).id);

        const created = await createTransaction({
          periodId: targetPeriodId,
          title: tx.title,
          amount: tx.amount,
          categoryId: tx.categoryId,
          date: tx.date,
        });

        if (belongsToCurrentView) {
          setTransactions((prev) =>
            prev.map((item) => (item.id === tempId ? created : item))
          );
        }
        return true;
      } catch (err) {
        if (belongsToCurrentView) {
          setTransactions(previousTx);
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memulihkan transaksi ke database.'
        );
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Tambah pemasukan / top-up saldo pada periode aktif dengan Optimistic UI
  const addIncome = useCallback(
    async (newIncome: { title: string; amount: number; date: string }) => {
      const cleanAmount = Math.round(newIncome.amount);
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > MAX_AMOUNT) {
        setError('Nominal pemasukan harus lebih dari Rp 0 dan tidak melebihi batas maksimum.');
        return;
      }

      const cleanTitle = (newIncome.title.trim() || 'Top-Up Saldo').slice(0, MAX_TITLE_LENGTH);
      const tempId = `temp-inc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const currentPeriodId = activePeriodRef.current?.id ?? `local-${userId}-${selectedPeriodKey}`;

      const optimisticIncome: IncomeEntry = {
        id: tempId,
        periodId: currentPeriodId,
        title: cleanTitle,
        amount: cleanAmount,
        date: newIncome.date || getTodayDateString(),
        createdAt: Date.now(),
      };

      if (!isSupabaseConfigured) {
        const nextIncomes = [optimisticIncome, ...incomeEntriesRef.current];
        setIncomeEntries(nextIncomes);
        saveBudgetToStorage(nextIncomes.reduce((s, i) => s + i.amount, 0));
        return;
      }

      const previousIncomes = incomeEntriesRef.current;
      setIncomeEntries((prev) => [optimisticIncome, ...prev]);
      setIsSyncing(true);
      setError(null);

      try {
        const period =
          activePeriodRef.current ??
          (await getOrCreatePeriod(userId, selectedPeriodKey, periodType));
        if (!activePeriodRef.current) {
          setActivePeriod(period);
        }

        const created = await addIncomeEntry({
          periodId: period.id,
          title: optimisticIncome.title,
          amount: cleanAmount,
          date: optimisticIncome.date,
        });

        setIncomeEntries((prev) =>
          prev.map((item) => (item.id === tempId ? created : item))
        );
      } catch (err) {
        setIncomeEntries(previousIncomes);
        setError(
          err instanceof Error ? err.message : 'Gagal menambahkan pemasukan ke database.'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Hapus satu entri pemasukan dengan Optimistic UI
  const deleteIncome = useCallback(async (id: string): Promise<boolean> => {
    if (!isSupabaseConfigured) {
      const nextIncomes = incomeEntriesRef.current.filter((i) => i.id !== id);
      setIncomeEntries(nextIncomes);
      const nextTotal = nextIncomes.reduce((s, i) => s + i.amount, 0);
      if (nextTotal > 0) saveBudgetToStorage(nextTotal);
      return true;
    }

    const previousIncomes = incomeEntriesRef.current;
    setIncomeEntries((prev) => prev.filter((i) => i.id !== id));
    setIsSyncing(true);
    setError(null);

    try {
      await removeIncomeEntry(id);
      return true;
    } catch (err) {
      setIncomeEntries(previousIncomes);
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus pemasukan dari database.'
      );
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Pulihkan entri pemasukan yang baru dihapus (Undo Toast)
  const restoreIncome = useCallback(
    async (entry: IncomeEntry): Promise<boolean> => {
      const belongsToCurrentView =
        !activePeriodRef.current || activePeriodRef.current.id === entry.periodId;
      const tempId = `temp-undo-inc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const optimisticIncome: IncomeEntry = {
        ...entry,
        id: tempId,
      };

      if (!isSupabaseConfigured) {
        const nextIncomes = [optimisticIncome, ...incomeEntriesRef.current];
        setIncomeEntries(nextIncomes);
        saveBudgetToStorage(nextIncomes.reduce((s, i) => s + i.amount, 0));
        return true;
      }

      const previousIncomes = incomeEntriesRef.current;
      if (belongsToCurrentView) {
        setIncomeEntries((prev) => [optimisticIncome, ...prev]);
      }

      setIsSyncing(true);
      setError(null);

      try {
        const targetPeriodId =
          entry.periodId ||
          activePeriodRef.current?.id ||
          (await getOrCreatePeriod(userId, selectedPeriodKey, periodType)).id;

        const created = await addIncomeEntry({
          periodId: targetPeriodId,
          title: entry.title,
          amount: entry.amount,
          date: entry.date,
        });

        if (belongsToCurrentView) {
          setIncomeEntries((prev) =>
            prev.map((item) => (item.id === tempId ? created : item))
          );
        }
        return true;
      } catch (err) {
        if (belongsToCurrentView) {
          setIncomeEntries(previousIncomes);
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memulihkan pemasukan ke database.'
        );
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Set ulang total budget periode secara cepat (replace income_entries dengan 1 entri dasar)
  const saveBudget = useCallback(
    async (newBudget: number) => {
      const cleanBudget = Math.round(newBudget);
      if (!Number.isFinite(cleanBudget) || cleanBudget <= 0 || cleanBudget > MAX_AMOUNT) {
        setError('Nominal anggaran harus lebih dari Rp 0 dan tidak melebihi batas maksimum.');
        return;
      }

      const label =
        periodType === 'weekly' ? 'Anggaran Mingguan' : 'Anggaran Bulanan';
      const today = getTodayDateString();
      const tempId = `temp-budget-${Date.now()}`;

      const optimisticEntry: IncomeEntry = {
        id: tempId,
        periodId: activePeriodRef.current?.id ?? `local-${userId}-${selectedPeriodKey}`,
        title: label,
        amount: cleanBudget,
        date: today,
        createdAt: Date.now(),
      };

      if (!isSupabaseConfigured) {
        setIncomeEntries([optimisticEntry]);
        saveBudgetToStorage(cleanBudget);
        return;
      }

      const previousIncomes = incomeEntriesRef.current;
      setIncomeEntries([optimisticEntry]);
      setIsSyncing(true);
      setError(null);

      try {
        const period =
          activePeriodRef.current ??
          (await getOrCreatePeriod(userId, selectedPeriodKey, periodType));
        if (!activePeriodRef.current) {
          setActivePeriod(period);
        }

        const saved = await replacePeriodBudget({
          periodId: period.id,
          amount: cleanBudget,
          date: today,
          title: label,
        });

        setIncomeEntries([saved]);
      } catch (err) {
        setIncomeEntries(previousIncomes);
        setError(
          err instanceof Error ? err.message : 'Gagal menyimpan target budget ke database.'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  // Ekspor Backup JSON (kompatibel v1 + metadata Fase 1)
  const exportBackupData = useCallback(() => {
    try {
      const backupPayload: BackupData = {
        version: 2,
        exportedAt: new Date().toISOString(),
        periodType,
        periodKey: selectedPeriodKey,
        monthlyBudget,
        incomeEntries,
        transactions,
      };

      const jsonString = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      const today = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `dompet-recap-backup-${selectedPeriodKey}-${today}.json`;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Gagal mengekspor data backup:', err);
      setError('Maaf, terjadi kendala saat mengekspor file backup.');
    }
  }, [periodType, selectedPeriodKey, monthlyBudget, incomeEntries, transactions]);

  // Impor Backup JSON (mendukung skema v1 & v2 ke periode aktif)
  const importBackupData = useCallback(
    async (file: File): Promise<ImportResult> => {
      if (!file.name.endsWith('.json') && file.type !== 'application/json') {
        return {
          success: false,
          message: 'Format file tidak didukung. Mohon gunakan file berekstensi .json',
        };
      }

      try {
        const textContent = await file.text();
        let parsed: unknown;

        try {
          parsed = JSON.parse(textContent);
        } catch {
          return {
            success: false,
            message: 'File JSON korup atau tidak dapat dibaca.',
          };
        }

        if (!parsed || typeof parsed !== 'object') {
          return {
            success: false,
            message: 'Struktur file backup tidak valid.',
          };
        }

        const data = parsed as Record<string, unknown>;
        if (typeof data.version !== 'number' || data.version < 1) {
          return {
            success: false,
            message: 'Versi skema backup tidak dikenali.',
          };
        }

        if (!Array.isArray(data.transactions)) {
          return {
            success: false,
            message: 'Data transaksi pada file backup tidak berformat array.',
          };
        }

        const validTransactions: Transaction[] = data.transactions.filter(isValidTransaction);

        // Siapkan entri pemasukan dari backup v2 (incomeEntries) atau fallback v1 (monthlyBudget)
        let importedIncomes: Array<{ title: string; amount: number; date: string }> = [];
        if (Array.isArray(data.incomeEntries) && data.incomeEntries.length > 0) {
          importedIncomes = data.incomeEntries
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((item) => ({
              title:
                typeof item.title === 'string' && item.title.trim().length > 0
                  ? item.title.trim().slice(0, MAX_TITLE_LENGTH)
                  : 'Pemasukan Backup',
              amount: Number(item.amount),
              date:
                typeof item.date === 'string' && item.date.length === 10
                  ? item.date
                  : getTodayDateString(),
            }))
            .filter(
              (item) => Number.isFinite(item.amount) && item.amount > 0 && item.amount <= MAX_AMOUNT
            );
        }

        if (importedIncomes.length === 0) {
          const fallbackBudget =
            typeof data.monthlyBudget === 'number' &&
            Number.isFinite(data.monthlyBudget) &&
            data.monthlyBudget > 0 &&
            data.monthlyBudget <= MAX_AMOUNT
              ? data.monthlyBudget
              : DEFAULT_BUDGET;

          importedIncomes = [
            {
              title: 'Budget (Backup)',
              amount: fallbackBudget,
              date: getTodayDateString(),
            },
          ];
        }

        if (!isSupabaseConfigured) {
          saveTransactionsToStorage(validTransactions);
          const totalBudget = importedIncomes.reduce((s, i) => s + i.amount, 0);
          saveBudgetToStorage(totalBudget);
          setTransactions(
            validTransactions.filter((t) => isDateInPeriod(t.date, selectedPeriodKey))
          );
          setIncomeEntries(
            importedIncomes.map((inc, idx) => ({
              id: `local-imp-${Date.now()}-${idx}`,
              periodId: `local-${userId}-${selectedPeriodKey}`,
              title: inc.title,
              amount: inc.amount,
              date: inc.date,
              createdAt: Date.now(),
            }))
          );
          return {
            success: true,
            message: `Berhasil memulihkan ${validTransactions.length} transaksi ke mode lokal.`,
          };
        }

        setIsSyncing(true);
        const period =
          activePeriodRef.current ??
          (await getOrCreatePeriod(userId, selectedPeriodKey, periodType));
        if (!activePeriodRef.current) {
          setActivePeriod(period);
        }

        const restored = await importPeriodDataToPostgres({
          periodId: period.id,
          transactions: validTransactions.map((t) => ({
            title: t.title.trim().slice(0, MAX_TITLE_LENGTH),
            amount: t.amount,
            categoryId: t.categoryId,
            date: t.date,
          })),
          incomes: importedIncomes,
        });

        setTransactions(restored.transactions);
        setIncomeEntries(restored.incomes);

        return {
          success: true,
          message: `Berhasil memulihkan ${restored.transactions.length} transaksi & ${restored.incomes.length} pemasukan ke PostgreSQL!`,
        };
      } catch (err) {
        console.error('Gagal mengimpor file backup:', err);
        return {
          success: false,
          message:
            err instanceof Error
              ? err.message
              : 'Terjadi kesalahan saat memproses file backup.',
        };
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, periodType, selectedPeriodKey]
  );

  return {
    // Period state
    periodType,
    selectedPeriodKey,
    activePeriod,
    setPeriodType,
    setSelectedPeriodKey,

    // Financial state
    transactions,
    incomeEntries,
    monthlyBudget,

    // Async UI status
    isLoading,
    isSyncing,
    error,
    migrationNotice,
    isCloudEnabled: isSupabaseConfigured,
    clearError,
    clearMigrationNotice,
    retrySync,

    // Actions
    addTransaction,
    editTransaction,
    deleteTransaction,
    restoreTransaction,
    addIncome,
    deleteIncome,
    restoreIncome,
    saveBudget,
    exportBackupData,
    importBackupData,
  };
}
