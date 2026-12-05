import { useMemo, useState } from 'react';
import type {
  BudgetAnalytics,
  CategoryBreakdownItem,
  CategoryId,
  PeriodType,
  Transaction,
} from '../types';
import { CATEGORIES, getWalletStatus } from '../constants/categories';
import {
  getISOWeekDateRange,
  getTodayDateString,
  isDateInPeriod,
} from '../utils/format';

export interface UseBudgetAnalyticsParams {
  transactions: Transaction[];
  totalBudget: number;
  periodType: PeriodType;
  selectedPeriodKey: string;
}

const MS_PER_DAY = 86_400_000;
const FAST_SPENDING_MIN_RATIO = 25;
const FAST_SPENDING_MULTIPLIER_THRESHOLD = 1.25;

interface PeriodTimeStats {
  totalDaysInPeriod: number;
  daysElapsed: number;
  daysRemaining: number;
  timeElapsedRatio: number;
  isCurrentPeriod: boolean;
  isPastPeriod: boolean;
}

function diffCalendarDays(target: Date, base: Date): number {
  const utcTarget = Date.UTC(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );
  const utcBase = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  return Math.round((utcTarget - utcBase) / MS_PER_DAY);
}

function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function computePeriodTimeStats(
  periodType: PeriodType,
  selectedPeriodKey: string,
  todayDateString: string
): PeriodTimeStats {
  const todayStart = parseLocalDate(todayDateString);

  if (periodType === 'weekly') {
    const totalDaysInPeriod = 7;
    const range = getISOWeekDateRange(selectedPeriodKey);

    if (!range) {
      const isoDayOfWeek = todayStart.getDay() || 7; // Senin = 1 .. Minggu = 7
      const daysElapsed = isoDayOfWeek;
      const daysRemaining = Math.max(1, totalDaysInPeriod - daysElapsed + 1);
      return {
        totalDaysInPeriod,
        daysElapsed,
        daysRemaining,
        timeElapsedRatio: (daysElapsed / totalDaysInPeriod) * 100,
        isCurrentPeriod: true,
        isPastPeriod: false,
      };
    }

    const daysFromStart = diffCalendarDays(todayStart, range.start);

    if (daysFromStart >= 0 && daysFromStart < totalDaysInPeriod) {
      const daysElapsed = daysFromStart + 1;
      const daysRemaining = Math.max(1, totalDaysInPeriod - daysElapsed + 1);
      return {
        totalDaysInPeriod,
        daysElapsed,
        daysRemaining,
        timeElapsedRatio: (daysElapsed / totalDaysInPeriod) * 100,
        isCurrentPeriod: true,
        isPastPeriod: false,
      };
    }

    if (daysFromStart >= totalDaysInPeriod) {
      return {
        totalDaysInPeriod,
        daysElapsed: totalDaysInPeriod,
        daysRemaining: 0,
        timeElapsedRatio: 100,
        isCurrentPeriod: false,
        isPastPeriod: true,
      };
    }

    return {
      totalDaysInPeriod,
      daysElapsed: 0,
      daysRemaining: totalDaysInPeriod,
      timeElapsedRatio: 0,
      isCurrentPeriod: false,
      isPastPeriod: false,
    };
  }

  // Mode bulanan ('monthly'): format 'YYYY-MM'
  const match = /^(\d{4})-(\d{2})$/.exec(selectedPeriodKey);
  const year = match ? Number(match[1]) : todayStart.getFullYear();
  const month = match ? Number(match[2]) : todayStart.getMonth() + 1;

  const totalDaysInPeriod = new Date(year, month, 0).getDate();
  const periodStart = new Date(year, month - 1, 1);
  const daysFromStart = diffCalendarDays(todayStart, periodStart);

  if (daysFromStart >= 0 && daysFromStart < totalDaysInPeriod) {
    const daysElapsed = daysFromStart + 1;
    const daysRemaining = Math.max(1, totalDaysInPeriod - daysElapsed + 1);
    return {
      totalDaysInPeriod,
      daysElapsed,
      daysRemaining,
      timeElapsedRatio: (daysElapsed / totalDaysInPeriod) * 100,
      isCurrentPeriod: true,
      isPastPeriod: false,
    };
  }

  if (daysFromStart >= totalDaysInPeriod) {
    return {
      totalDaysInPeriod,
      daysElapsed: totalDaysInPeriod,
      daysRemaining: 0,
      timeElapsedRatio: 100,
      isCurrentPeriod: false,
      isPastPeriod: true,
    };
  }

  return {
    totalDaysInPeriod,
    daysElapsed: 0,
    daysRemaining: totalDaysInPeriod,
    timeElapsedRatio: 0,
    isCurrentPeriod: false,
    isPastPeriod: false,
  };
}

/**
 * Centralized analytics hook yang menyatukan seluruh agregasi pengeluaran,
 * distribusi kategori, statistik waktu periode, daily safe-to-spend, dan burn rate.
 */
export function useBudgetAnalytics({
  transactions,
  totalBudget,
  periodType,
  selectedPeriodKey,
}: UseBudgetAnalyticsParams): BudgetAnalytics {
  // Stabilize local calendar date once per mount agar kalkulasi render 100% pure untuk React Compiler
  const [todayDateString] = useState<string>(() => getTodayDateString());

  return useMemo(() => {
    const safeBudget = Number.isFinite(totalBudget) && totalBudget > 0 ? totalBudget : 0;

    // Pastikan transaksi ter-scope rapi pada periode terpilih
    const periodTransactions = selectedPeriodKey
      ? transactions.filter((tx) => isDateInPeriod(tx.date, selectedPeriodKey))
      : transactions;

    // Agregasi total & rincian kategori dalam 1x iterasi
    const categoryBuckets: Record<CategoryId, { amount: number; count: number }> = {
      makan: { amount: 0, count: 0 },
      nongkrong: { amount: 0, count: 0 },
      transport: { amount: 0, count: 0 },
      belanja: { amount: 0, count: 0 },
      hiburan: { amount: 0, count: 0 },
      lainnya: { amount: 0, count: 0 },
    };

    let totalSpent = 0;
    for (const tx of periodTransactions) {
      totalSpent += tx.amount;
      const bucket = categoryBuckets[tx.categoryId] ?? categoryBuckets.lainnya;
      bucket.amount += tx.amount;
      bucket.count += 1;
    }

    const remainingBudget = safeBudget - totalSpent;
    const spentRatio =
      safeBudget > 0
        ? (totalSpent / safeBudget) * 100
        : totalSpent > 0
          ? 100
          : 0;
    const clampedPercentage = Math.min(Math.max(spentRatio, 0), 100);
    const statusInfo = getWalletStatus(spentRatio);

    const categoryBreakdown: CategoryBreakdownItem[] = (
      Object.keys(categoryBuckets) as CategoryId[]
    )
      .map((id) => {
        const { amount, count } = categoryBuckets[id];
        const category = CATEGORIES[id];
        const percentage = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
        return {
          id,
          name: category.name,
          color: category.color,
          bgColor: category.bgColor,
          textColor: category.textColor,
          amount,
          count,
          percentage,
        };
      })
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    // Statistik waktu periode (bulanan / mingguan ISO)
    const {
      totalDaysInPeriod,
      daysElapsed,
      daysRemaining,
      timeElapsedRatio,
      isCurrentPeriod,
      isPastPeriod,
    } = computePeriodTimeStats(periodType, selectedPeriodKey, todayDateString);

    // Safe-to-Spend harian (0 jika overbudget, belum ada budget, atau bukan periode aktif)
    const dailySafeToSpend =
      isCurrentPeriod && remainingBudget > 0 && daysRemaining > 0
        ? Math.floor(remainingBudget / daysRemaining)
        : 0;

    // Burn rate / kecepatan belanja dibandingkan persentase waktu berjalan
    const burnRateMultiplier =
      safeBudget > 0 && timeElapsedRatio > 0 ? spentRatio / timeElapsedRatio : 0;

    const isSpendingTooFast =
      isCurrentPeriod &&
      safeBudget > 0 &&
      spentRatio > FAST_SPENDING_MIN_RATIO &&
      burnRateMultiplier >= FAST_SPENDING_MULTIPLIER_THRESHOLD;

    return {
      totalBudget: safeBudget,
      totalSpent,
      remainingBudget,
      spentRatio,
      clampedPercentage,
      transactionCount: periodTransactions.length,
      statusInfo,
      categoryBreakdown,
      totalDaysInPeriod,
      daysElapsed,
      daysRemaining,
      timeElapsedRatio,
      isCurrentPeriod,
      isPastPeriod,
      dailySafeToSpend,
      burnRateMultiplier,
      isSpendingTooFast,
    };
  }, [transactions, totalBudget, periodType, selectedPeriodKey, todayDateString]);
}
