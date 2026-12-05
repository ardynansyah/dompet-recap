import React from 'react';
import { Pencil, Sparkles, AlertTriangle, Loader2, PlusCircle } from 'lucide-react';
import type { BudgetAnalytics, PeriodType } from '../types';
import { formatRupiah, formatCurrentMonthYear } from '../utils/format';
import { WALLET_STATUS_THRESHOLDS } from '../constants/categories';

interface BudgetHeroCardProps {
  analytics: BudgetAnalytics;
  monthlyBudget: number;
  selectedMonth?: string;
  periodType?: PeriodType;
  incomeCount?: number;
  isPrivacyMode?: boolean;
  isLoading?: boolean;
  isSyncing?: boolean;
  onOpenEditBudget: () => void;
  onOpenStoryModal: () => void;
}

export const BudgetHeroCard: React.FC<BudgetHeroCardProps> = ({
  analytics,
  monthlyBudget,
  selectedMonth,
  periodType = 'monthly',
  incomeCount = 0,
  isPrivacyMode = false,
  isLoading = false,
  isSyncing = false,
  onOpenEditBudget,
  onOpenStoryModal,
}) => {
  const {
    totalSpent,
    remainingBudget,
    spentRatio,
    clampedPercentage,
    statusInfo,
    totalDaysInPeriod,
    daysElapsed,
    daysRemaining,
    timeElapsedRatio,
    isCurrentPeriod,
    isPastPeriod,
    dailySafeToSpend,
    burnRateMultiplier,
    isSpendingTooFast,
  } = analytics;

  // Warna progress bar 100% selaras dengan tier getWalletStatus() (<40%, 40-75%, 75-95%, >95%)
  const progressBarColor = statusInfo.accentColor;

  const periodNoun = periodType === 'weekly' ? 'minggu ini' : 'bulan ini';

  // Warning Banner selaras dengan WALLET_STATUS_THRESHOLDS (75%+, >95%, >100%)
  let warningBanner: {
    bg: string;
    border: string;
    text: string;
    message: string;
  } | null = null;

  if (monthlyBudget === 0 && totalSpent > 0) {
    warningBanner = {
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#F59E0B]',
      text: 'text-[#92400E]',
      message: `Belum ada jatah/pemasukan ${periodNoun}. Klik "Isi Saldo / Top-Up" untuk mengisi saldo.`,
    };
  } else if (spentRatio > 100) {
    warningBanner = {
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#B91C1C]',
      text: 'text-[#7F1D1D]',
      message: `Fix boncos! Pengeluaran ${periodNoun} udah lewat batas.`,
    };
  } else if (spentRatio > WALLET_STATUS_THRESHOLDS.WASPADA_MAX) {
    warningBanner = {
      bg: 'bg-[#FFF1F2]',
      border: 'border-[#E11D48]',
      text: 'text-[#9F1239]',
      message: 'Waduh, saldo udah kritis! Tahan dulu checkout sama ngopinya.',
    };
  } else if (spentRatio >= WALLET_STATUS_THRESHOLDS.AMAN_MAX) {
    warningBanner = {
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#F59E0B]',
      text: 'text-[#92400E]',
      message: `Rem dikit bro, jatah ${periodNoun} tinggal dikit lagi.`,
    };
  }

  return (
    <div className="bg-white border-2 border-[#1E232A] rounded-3xl p-5 md:p-6 card-tactile relative overflow-hidden space-y-4">
      {/* Header Bar + Status Comment */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
                Dompet Aman?
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F2EDE2] border border-[#1E232A]/20 text-[10px] font-black text-[#1E232A] uppercase">
                {periodType === 'weekly' ? 'Mingguan' : 'Bulanan'}
              </span>
              {isSyncing && (
                <Loader2 size={12} className="animate-spin text-[#7058D0]" />
              )}
            </div>
            <h2 className="text-lg font-black text-[#1E232A] mt-0.5 truncate">
              {formatCurrentMonthYear(selectedMonth)}
            </h2>
          </div>

          {/* Status Badge */}
          <div
            className="shrink-0 px-3 py-1 rounded-full border-2 border-[#1E232A] text-xs font-black tracking-wide flex items-center gap-1.5 shadow-[2px_2px_0px_#1E232A]"
            style={{
              backgroundColor: statusInfo.badgeBg,
              color: statusInfo.badgeText,
            }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: statusInfo.accentColor }}
            />
            {statusInfo.label}
          </div>
        </div>

        {/* Status Insight Comment */}
        {!isLoading && (
          <p className="text-xs font-semibold text-[#64748B] leading-relaxed bg-[#FCFBF7] border border-[#E6E0D4] rounded-xl px-3 py-2">
            {statusInfo.comment}
          </p>
        )}
      </div>

      {/* Main Numbers: Sisa & Terpakai */}
      {isLoading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl animate-pulse">
            <div className="space-y-2">
              <div className="h-3 w-20 bg-[#E6E0D4] rounded" />
              <div className="h-6 w-28 bg-[#E6E0D4] rounded" />
            </div>
            <div className="border-l border-[#E6E0D4] pl-3 space-y-2">
              <div className="h-3 w-20 bg-[#E6E0D4] rounded" />
              <div className="h-6 w-28 bg-[#E6E0D4] rounded" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
            <div className="h-[82px] bg-[#F8F5EE] border-2 border-[#1E232A]/20 rounded-2xl" />
            <div className="h-[82px] bg-[#F8F5EE] border-2 border-[#1E232A]/20 rounded-2xl" />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl">
            <div>
              <span className="text-[11px] font-bold text-[#64748B] uppercase block mb-0.5">
                Udah Kepake
              </span>
              <p className="text-lg md:text-xl font-black text-[#1E232A] tracking-tight">
                {formatRupiah(totalSpent, isPrivacyMode)}
              </p>
            </div>

            <div className="border-l border-[#E6E0D4] pl-3">
              <span className="text-[11px] font-bold text-[#64748B] uppercase block mb-0.5">
                Sisa Duit
              </span>
              <p
                className={`text-lg md:text-xl font-black tracking-tight ${
                  remainingBudget >= 0 ? 'text-[#2A9D8F]' : 'text-[#E11D48]'
                }`}
              >
                {formatRupiah(remainingBudget, isPrivacyMode)}
              </p>
            </div>
          </div>

          {/* Progress Bar & Limit / Top-Up Settings */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#64748B]">
                {monthlyBudget > 0
                  ? `${spentRatio.toFixed(1)}% terpakai`
                  : 'Belum ada saldo masuk'}
              </span>
              <button
                type="button"
                onClick={onOpenEditBudget}
                className="flex items-center gap-1 text-[#1E232A] hover:text-[#F95738] transition-colors underline decoration-dotted cursor-pointer"
              >
                {monthlyBudget === 0 ? <PlusCircle size={12} /> : <Pencil size={12} />}
                <span>
                  {monthlyBudget === 0
                    ? 'Isi Saldo / Top-Up'
                    : `Jatah: ${formatRupiah(monthlyBudget, isPrivacyMode)}${incomeCount > 1 ? ` (${incomeCount}x)` : ''}`}
                </span>
              </button>
            </div>

            {/* Chunky Flat Progress Track */}
            <div className="w-full bg-[#E6E0D4] border-2 border-[#1E232A] rounded-full h-4 p-0.5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${clampedPercentage}%`,
                  backgroundColor: progressBarColor,
                }}
              />
            </div>
          </div>

          {/* Compact Smart Insights Grid: Safe-to-Spend Harian & Pace Jajan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Metric 1: Batas Aman / Hari */}
            <div className="p-3.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl shadow-[2px_2px_0px_#1E232A] flex flex-col justify-between gap-1">
              <span className="text-[10px] font-extrabold text-[#64748B] uppercase tracking-wider">
                Batas Aman / Hari
              </span>
              {isPastPeriod ? (
                <>
                  <p className="text-sm font-black text-[#1E232A]">
                    Periode Selesai
                  </p>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Total {totalDaysInPeriod} hari tercatat
                  </span>
                </>
              ) : !isCurrentPeriod ? (
                <>
                  <p className="text-sm font-black text-[#1E232A]">
                    Belum Dimulai
                  </p>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    {totalDaysInPeriod} hari periode mendatang
                  </span>
                </>
              ) : monthlyBudget === 0 ? (
                <>
                  <p className="text-sm font-black text-[#64748B]">
                    Belum Diatur
                  </p>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Sisa {daysRemaining} dari {totalDaysInPeriod} hari
                  </span>
                </>
              ) : (
                <>
                  <p
                    className={`text-base font-black tracking-tight ${
                      dailySafeToSpend > 0 ? 'text-[#1E232A]' : 'text-[#E11D48]'
                    }`}
                  >
                    {formatRupiah(dailySafeToSpend, isPrivacyMode)}
                  </p>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    {remainingBudget > 0
                      ? `Sisa ${daysRemaining} dari ${totalDaysInPeriod} hari`
                      : `Saldo habis · sisa ${daysRemaining} hari`}
                  </span>
                </>
              )}
            </div>

            {/* Metric 2: Pace / Kecepatan Jajan */}
            <div className="p-3.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl shadow-[2px_2px_0px_#1E232A] flex flex-col justify-between gap-1.5">
              <span className="text-[10px] font-extrabold text-[#64748B] uppercase tracking-wider">
                Pace Jajan
              </span>

              {isPastPeriod ? (
                <>
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full border border-[#1E232A]/25 bg-[#F2EDE2] text-[#1E232A] text-[11px] font-black">
                    <span className="w-2 h-2 rounded-full bg-[#64748B]" />
                    <span>Periode Selesai</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Rekap penuh {totalDaysInPeriod} hari
                  </span>
                </>
              ) : !isCurrentPeriod ? (
                <>
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full border border-[#1E232A]/25 bg-[#F2EDE2] text-[#1E232A] text-[11px] font-black">
                    <span className="w-2 h-2 rounded-full bg-[#64748B]" />
                    <span>Belum Berjalan</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Menunggu awal periode
                  </span>
                </>
              ) : monthlyBudget === 0 ? (
                <>
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full border border-[#1E232A]/25 bg-[#FFFBEB] text-[#92400E] text-[11px] font-black">
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                    <span>Atur Saldo Dulu</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Hari ke-{daysElapsed} dari {totalDaysInPeriod}
                  </span>
                </>
              ) : isSpendingTooFast ? (
                <>
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-xl border-2 border-[#1E232A] bg-[#FDECEE] text-[#B91C1C] text-[11px] font-black leading-snug">
                    <span className="w-2 h-2 rounded-full bg-[#E63946] shrink-0" />
                    <span>
                      Pace {burnRateMultiplier.toFixed(1)}x lebih cepat dari jadwal
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#9F1239]">
                    Waktu berjalan {Math.round(timeElapsedRatio)}% (hari {daysElapsed}/{totalDaysInPeriod})
                  </span>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full border-2 border-[#1E232A] bg-[#E8F6F4] text-[#1C6B61] text-[11px] font-black">
                    <span className="w-2 h-2 rounded-full bg-[#2A9D8F]" />
                    <span>Pace Terkendali</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    Hari ke-{daysElapsed} dari {totalDaysInPeriod} ({Math.round(timeElapsedRatio)}%)
                  </span>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Dynamic Warning Banner (75%+, >95%, >100%) */}
      {!isLoading && warningBanner && (
        <div
          className={`flex items-start gap-2.5 p-3 rounded-2xl border-2 ${warningBanner.bg} ${warningBanner.border} ${warningBanner.text} animate-in fade-in duration-200`}
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p className="text-xs font-black leading-snug">
            {warningBanner.message}
          </p>
        </div>
      )}

      {/* Action: Bikin Recap IG Story */}
      <button
        type="button"
        onClick={onOpenStoryModal}
        className="w-full py-3 px-4 rounded-2xl border-2 border-[#1E232A] bg-[#7058D0] text-white text-sm font-black tracking-wide btn-tactile flex items-center justify-center gap-2 cursor-pointer"
      >
        <Sparkles size={16} />
        <span>Bikin Recap IG Story</span>
      </button>
    </div>
  );
};
