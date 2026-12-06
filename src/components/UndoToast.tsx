import React, { useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { IncomeEntry, Transaction } from '../types';
import { formatRupiah } from '../utils/format';

export type UndoToastItem =
  | {
      uid: string;
      kind: 'transaction';
      item: Transaction;
    }
  | {
      uid: string;
      kind: 'income';
      item: IncomeEntry;
    };

interface UndoToastProps {
  toast: UndoToastItem | null;
  isRestoring?: boolean;
  isPrivacyMode?: boolean;
  durationMs?: number;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({
  toast,
  isRestoring = false,
  isPrivacyMode = false,
  durationMs = 5000,
  onUndo,
  onDismiss,
}) => {
  useEffect(() => {
    if (!toast || isRestoring) return;

    const timer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [toast, isRestoring, durationMs, onDismiss]);

  if (!toast) return null;

  const kindLabel = toast.kind === 'transaction' ? 'Transaksi' : 'Pemasukan';
  const amountLabel = formatRupiah(toast.item.amount, isPrivacyMode);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <div className="bg-white border-2 border-[#1E232A] rounded-2xl shadow-[4px_4px_0px_#1E232A] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#1E232A] truncate">
              {kindLabel} &ldquo;{toast.item.title}&rdquo; dihapus
            </p>
            <p className="text-[11px] font-bold text-[#64748B]">
              {amountLabel} &middot; Klik Urungkan dalam 5 detik
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={isRestoring}
              className="px-3 py-1.5 rounded-xl border-2 border-[#1E232A] bg-[#2A9D8F] text-white text-xs font-black btn-tactile-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw size={13} strokeWidth={2.5} />
              <span>{isRestoring ? 'Memulihkan...' : 'Urungkan'}</span>
            </button>

            <button
              type="button"
              onClick={onDismiss}
              disabled={isRestoring}
              className="p-1.5 rounded-xl text-[#64748B] hover:text-[#1E232A] hover:bg-[#F2EDE2] transition-colors cursor-pointer disabled:opacity-40"
              aria-label="Tutup notifikasi"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Countdown Progress Bar (5 detik) */}
        <div className="h-1.5 w-full bg-[#F2EDE2] border-t border-[#1E232A]/15">
          <div
            key={toast.uid}
            className="h-full bg-[#F95738] animate-toast-shrink"
            style={{ animationDuration: `${durationMs}ms` }}
          />
        </div>
      </div>
    </div>
  );
};
