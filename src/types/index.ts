export type CategoryId =
  | 'makan'
  | 'nongkrong'
  | 'transport'
  | 'belanja'
  | 'hiburan'
  | 'lainnya';

export interface Category {
  id: CategoryId;
  name: string;
  color: string;      // Solid accent color (e.g. #F95738)
  bgColor: string;    // Light tint for badge surface (e.g. #FFECE8)
  textColor: string;  // High-contrast text color (e.g. #C83214)
}

export type PeriodType = 'monthly' | 'weekly';

export interface UserProfile {
  id: string;             // UUID referensi ke auth.users(id)
  email: string;
  fullName: string;
  createdAt: string;      // ISO TIMESTAMPTZ
}

export interface BudgetPeriod {
  id: string;             // UUID dari PostgreSQL
  userId: string;         // FK -> public.profiles.id
  periodKey: string;      // Format 'YYYY-MM' atau 'YYYY-Www' (misal '2026-12' / '2026-W49')
  periodType: PeriodType;
  createdAt: string;      // ISO TIMESTAMPTZ
}

export interface IncomeEntry {
  id: string;             // UUID dari PostgreSQL (atau temp ID saat optimistic update)
  periodId: string;       // FK -> budget_periods.id
  title: string;
  amount: number;
  date: string;           // Format 'YYYY-MM-DD'
  createdAt: number;      // Epoch ms
}

export interface Transaction {
  id: string;             // UUID dari PostgreSQL (atau temp ID saat optimistic update)
  periodId?: string;      // FK -> budget_periods.id (opsional demi kompatibilitas backup v1)
  title: string;
  amount: number;
  categoryId: CategoryId;
  date: string;           // Format 'YYYY-MM-DD'
  createdAt: number;      // Epoch ms
}

export interface BudgetSettings {
  monthlyBudget: number;
}

export type WalletStatusType = 'sultan' | 'aman' | 'waspada' | 'bertahan';

export interface WalletStatusInfo {
  type: WalletStatusType;
  label: string;
  comment: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

export interface CategoryBreakdownItem {
  id: CategoryId;
  name: string;
  color: string;
  bgColor: string;
  textColor: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface BudgetAnalytics {
  totalBudget: number;
  totalSpent: number;
  remainingBudget: number;
  spentRatio: number;
  clampedPercentage: number;
  transactionCount: number;
  statusInfo: WalletStatusInfo;
  categoryBreakdown: CategoryBreakdownItem[];
  totalDaysInPeriod: number;
  daysElapsed: number;
  daysRemaining: number;
  timeElapsedRatio: number;
  isCurrentPeriod: boolean;
  isPastPeriod: boolean;
  dailySafeToSpend: number;
  burnRateMultiplier: number;
  isSpendingTooFast: boolean;
}

export interface BackupData {
  version: number;
  exportedAt: string;
  periodType?: PeriodType;
  periodKey?: string;
  monthlyBudget: number;
  incomeEntries?: IncomeEntry[];
  transactions: Transaction[];
}

export interface MigrationResult {
  migrated: boolean;
  periodsCount: number;
  transactionsCount: number;
  incomesCount: number;
  message: string;
}
