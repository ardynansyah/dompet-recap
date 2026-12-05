import React, { useMemo } from 'react';
import type { BudgetAnalytics, CategoryBreakdownItem } from '../../types';
import {
  formatRupiah,
  formatCurrentMonthYear,
  getCurrentMonthPrefix,
} from '../../utils/format';

interface CleanChartThemeCardProps {
  analytics: BudgetAnalytics;
  hideAmount: boolean;
  selectedMonth?: string;
}

interface ComputedSlice extends CategoryBreakdownItem {
  strokeDasharray: string;
  strokeDashoffset: number;
}

// Pure helper function defined outside component to ensure zero React immutability/render purity warnings
function calculateSlices(
  items: CategoryBreakdownItem[],
  totalSpent: number,
  circumference: number
): ComputedSlice[] {
  let accumulatedOffset = 0;
  const hasMultiple = items.length > 1;

  return items.map((cat) => {
    const sliceLen = totalSpent > 0 ? (cat.amount / totalSpent) * circumference : 0;
    const gap = hasMultiple ? 3 : 0;
    const effectiveSlice = Math.max(sliceLen - gap, 0.5);
    const strokeDasharray = hasMultiple
      ? `${effectiveSlice} ${circumference - effectiveSlice}`
      : `${circumference} 0`;
    const strokeDashoffset = -accumulatedOffset;
    accumulatedOffset += sliceLen;

    return {
      ...cat,
      strokeDasharray,
      strokeDashoffset,
    };
  });
}

export const CleanChartThemeCard: React.FC<CleanChartThemeCardProps> = ({
  analytics,
  hideAmount,
  selectedMonth,
}) => {
  const currentMonth = selectedMonth || getCurrentMonthPrefix();
  const { totalSpent, categoryBreakdown, transactionCount } = analytics;

  // Thin-Ring Donut Chart Dimensions (myBCA style)
  const donutSize = 180;
  const donutStroke = 12; // Cincin ramping & elegan
  const donutRadius = (donutSize - donutStroke) / 2;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const slices = useMemo(
    () => calculateSlices(categoryBreakdown, totalSpent, donutCircumference),
    [categoryBreakdown, totalSpent, donutCircumference]
  );

  return (
    <div
      className="w-[360px] h-[640px] bg-[#181B20] border-2 border-[#1E232A] rounded-2xl p-6 flex flex-col justify-between text-white select-none overflow-hidden relative"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Background Subtle Texture */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(#FFFFFF 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Top Header: Clean Month & Year */}
      <div className="relative z-10 text-center space-y-1">
        <span className="text-[11px] font-bold text-white/50 tracking-widest uppercase block">
          CATATAN PENGELUARAN
        </span>
        <h1 className="text-2xl font-black text-white tracking-tight">
          {formatCurrentMonthYear(currentMonth)}
        </h1>
      </div>

      {/* Center Hero: Thin-Ring Donut Chart (myBCA Style) */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto py-2">
        <div className="relative w-[180px] h-[180px] flex items-center justify-center">
          <svg
            width={donutSize}
            height={donutSize}
            viewBox={`0 0 ${donutSize} ${donutSize}`}
            className="transform -rotate-90"
          >
            {/* Background Ring Track */}
            <circle
              cx={donutSize / 2}
              cy={donutSize / 2}
              r={donutRadius}
              fill="transparent"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={donutStroke}
            />

            {/* Slices with small gaps */}
            {slices.map((item) => (
              <circle
                key={item.id}
                cx={donutSize / 2}
                cy={donutSize / 2}
                r={donutRadius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={donutStroke}
                strokeDasharray={item.strokeDasharray}
                strokeDashoffset={item.strokeDashoffset}
                strokeLinecap="round"
              />
            ))}
          </svg>

          {/* Center Hole: Total Kepake & Amount */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none p-2">
            <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider">
              Total Kepake
            </span>
            <p className="text-lg font-black text-white leading-tight tracking-tight mt-0.5">
              {hideAmount ? 'Rp ••••••' : formatRupiah(totalSpent)}
            </p>
            <span className="text-[10px] font-medium text-white/40 mt-0.5">
              {transactionCount} transaksi
            </span>
          </div>
        </div>
      </div>

      {/* Category Breakdown List (Clean & Minimal) */}
      <div className="relative z-10 bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2.5">
        <div className="flex justify-between items-center text-[10px] font-black uppercase text-white/60 pb-1 border-b border-white/10 tracking-wider">
          <span>Kategori</span>
          <span>Porsi</span>
        </div>

        {categoryBreakdown.length === 0 ? (
          <p className="text-xs text-white/40 italic text-center py-3">
            Belum ada pengeluaran tercatat
          </p>
        ) : (
          <div className="space-y-2">
            {categoryBreakdown.slice(0, 5).map((cat) => {
              const roundedPct = Math.round(cat.percentage);
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <div className="flex items-center gap-2 truncate pr-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate text-[11px]">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold text-white/70">
                        {hideAmount ? 'Rp ••••••' : formatRupiah(cat.amount)}
                      </span>
                      <span className="text-[11px] font-black text-white min-w-[32px] text-right">
                        {roundedPct}%
                      </span>
                    </div>
                  </div>
                  {/* Thin sleek bar */}
                  <div className="w-full bg-white/10 rounded-full h-1 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${roundedPct}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Minimal Watermark Footer */}
      <div className="relative z-10 text-center pt-2">
        <p className="text-[10px] font-bold text-white/30 tracking-widest uppercase">
          DOMPET RECAP &middot; DOMPETRECAP.APP
        </p>
      </div>
    </div>
  );
};
