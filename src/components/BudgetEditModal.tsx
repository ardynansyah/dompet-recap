import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Check,
  Download,
  Upload,
  Plus,
  Trash2,
  Wallet,
  Calendar,
  Loader2,
} from 'lucide-react';
import type { IncomeEntry, PeriodType } from '../types';
import {
  formatDateLabel,
  formatPeriodLabel,
  formatRupiah,
  getTodayDateString,
} from '../utils/format';

interface BudgetEditModalProps {
  isOpen: boolean;
  currentBudget: number;
  periodType: PeriodType;
  selectedPeriodKey: string;
  incomeEntries: IncomeEntry[];
  isSyncing?: boolean;
  onClose: () => void;
  onChangePeriodType: (type: PeriodType) => void;
  onSave: (newBudget: number) => void | Promise<void>;
  onAddIncome: (income: { title: string; amount: number; date: string }) => void | Promise<void>;
  onDeleteIncome?: (id: string) => void | Promise<void>;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => Promise<{ success: boolean; message: string }>;
}

type ModalTab = 'topup' | 'target';

export const BudgetEditModal: React.FC<BudgetEditModalProps> = ({
  isOpen,
  currentBudget,
  periodType,
  selectedPeriodKey,
  incomeEntries,
  isSyncing = false,
  onClose,
  onChangePeriodType,
  onSave,
  onAddIncome,
  onDeleteIncome,
  onExportBackup,
  onImportBackup,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('topup');

  // State form target budget cepat
  const [budgetInput, setBudgetInput] = useState<string>(String(currentBudget));
  const [error, setError] = useState<string>('');

  // State form tambah pemasukan / top-up saldo
  const [incomeTitle, setIncomeTitle] = useState<string>('');
  const [incomeAmountInput, setIncomeAmountInput] = useState<string>('');
  const [incomeDate, setIncomeDate] = useState<string>(getTodayDateString());
  const [incomeError, setIncomeError] = useState<string>('');

  // State impor backup JSON
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sinkronkan state input setiap kali modal dibuka atau nilai budget/periode berubah
  useEffect(() => {
    if (isOpen) {
      setBudgetInput(currentBudget > 0 ? String(currentBudget) : '');
      setError('');
      setIncomeError('');
      setImportStatus(null);
      setIncomeDate(getTodayDateString());
    }
  }, [isOpen, currentBudget, periodType, selectedPeriodKey]);

  if (!isOpen) return null;

  const numericValue = parseInt(budgetInput.replace(/\D/g, ''), 10) || 0;
  const numericIncome = parseInt(incomeAmountInput.replace(/\D/g, ''), 10) || 0;

  const presets =
    periodType === 'weekly'
      ? [500000, 1000000, 1500000]
      : [2000000, 3000000, 5000000];

  const handleSubmitBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericValue <= 0) {
      setError('Budget harus lebih besar dari Rp 0 ya');
      return;
    }
    await onSave(numericValue);
    onClose();
  };

  const handleSubmitIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericIncome <= 0) {
      setIncomeError('Masukkan nominal pemasukan/top-up lebih dari Rp 0');
      return;
    }

    const finalTitle =
      incomeTitle.trim() ||
      (periodType === 'weekly' ? 'Top-Up Mingguan' : 'Top-Up Bulanan');

    await onAddIncome({
      title: finalTitle,
      amount: numericIncome,
      date: incomeDate || getTodayDateString(),
    });

    setIncomeTitle('');
    setIncomeAmountInput('');
    setIncomeError('');
  };

  const handleQuickAdd = (amount: number) => {
    setBudgetInput(String(amount));
    setError('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportBackup) return;

    try {
      setIsImporting(true);
      setImportStatus(null);
      const result = await onImportBackup(file);

      if (result.success) {
        setImportStatus({ type: 'success', message: result.message });
      } else {
        setImportStatus({ type: 'error', message: result.message });
      }
    } catch {
      setImportStatus({
        type: 'error',
        message: 'Gagal memproses file backup.',
      });
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-white border-2 border-[#1E232A] rounded-3xl p-5 sm:p-6 shadow-[5px_5px_0px_#1E232A] animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b-2 border-[#E6E0D4] mb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#1E232A]">
              Dompet & Periode
            </h3>
            <p className="text-xs text-[#64748B] font-medium">
              Periode aktif: <span className="font-bold text-[#1E232A]">{formatPeriodLabel(selectedPeriodKey)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full border border-[#1E232A]/20 hover:border-[#1E232A] hover:bg-[#F8F5EE] transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X size={18} className="text-[#1E232A]" />
          </button>
        </div>

        {/* Mode Periode: Bulanan vs Mingguan */}
        <div className="mb-4">
          <label className="block text-[11px] font-black text-[#64748B] uppercase tracking-wider mb-1.5">
            Mode Periode Anggaran
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl">
            <button
              type="button"
              onClick={() => onChangePeriodType('monthly')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                periodType === 'monthly'
                  ? 'bg-[#1E232A] text-white shadow-[2px_2px_0px_#F95738]'
                  : 'text-[#1E232A] hover:bg-white'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => onChangePeriodType('weekly')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                periodType === 'weekly'
                  ? 'bg-[#1E232A] text-white shadow-[2px_2px_0px_#F95738]'
                  : 'text-[#1E232A] hover:bg-white'
              }`}
            >
              Mingguan
            </button>
          </div>
        </div>

        {/* Tab Switcher: Pemasukan/Top-Up vs Atur Target & Backup */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('topup')}
            className={`py-2 px-3 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'topup'
                ? 'bg-[#E8F6F4] text-[#1C6B61] border-[#1E232A] shadow-[2px_2px_0px_#1E232A]'
                : 'bg-white text-[#64748B] border-[#1E232A]/20 hover:border-[#1E232A]'
            }`}
          >
            <Wallet size={14} />
            <span>Top-Up / Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('target')}
            className={`py-2 px-3 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'target'
                ? 'bg-[#FEF3E8] text-[#B05B17] border-[#1E232A] shadow-[2px_2px_0px_#1E232A]'
                : 'bg-white text-[#64748B] border-[#1E232A]/20 hover:border-[#1E232A]'
            }`}
          >
            <Check size={14} />
            <span>Target & Backup</span>
          </button>
        </div>

        {/* TAB 1: Tambah Pemasukan / Top-Up Saldo */}
        {activeTab === 'topup' ? (
          <div className="space-y-4">
            <form onSubmit={handleSubmitIncome} className="space-y-3 p-3.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#1E232A] uppercase tracking-wide">
                  Tambah Pemasukan / Top-Up
                </span>
                <span className="text-[11px] font-extrabold text-[#2A9D8F]">
                  Total: {formatRupiah(currentBudget)}
                </span>
              </div>

              <div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[#64748B]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      numericIncome
                        ? new Intl.NumberFormat('id-ID').format(numericIncome)
                        : ''
                    }
                    onChange={(e) => {
                      setIncomeAmountInput(e.target.value.replace(/\D/g, ''));
                      if (incomeError) setIncomeError('');
                    }}
                    placeholder="500.000"
                    className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-[#1E232A] rounded-xl text-base font-black text-[#1E232A] focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={incomeTitle}
                  onChange={(e) => setIncomeTitle(e.target.value)}
                  placeholder="Misal: Gaji, Top-Up, Bonus"
                  className="w-full px-3 py-2 bg-white border-2 border-[#1E232A] rounded-xl text-xs font-bold text-[#1E232A] focus:outline-none focus:border-[#2A9D8F]"
                />
                <div className="relative">
                  <input
                    type="date"
                    value={incomeDate}
                    onChange={(e) => setIncomeDate(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-2 bg-white border-2 border-[#1E232A] rounded-xl text-xs font-bold text-[#1E232A] focus:outline-none focus:border-[#2A9D8F]"
                  />
                  <Calendar
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                  />
                </div>
              </div>

              {incomeError && (
                <p className="text-xs font-bold text-[#E63946]">{incomeError}</p>
              )}

              <button
                type="submit"
                disabled={isSyncing}
                className="w-full py-2.5 px-4 rounded-xl border-2 border-[#1E232A] bg-[#2A9D8F] text-white text-xs font-black btn-tactile flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSyncing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Plus size={15} strokeWidth={2.5} />
                )}
                <span>Tambah ke Saldo Periode Ini</span>
              </button>
            </form>

            {/* Daftar Riwayat Pemasukan pada Periode Aktif */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-black text-[#64748B] uppercase tracking-wider">
                <span>Riwayat Masuk Periode Ini</span>
                <span>{incomeEntries.length} catatan</span>
              </div>

              {incomeEntries.length === 0 ? (
                <div className="p-4 text-center bg-[#FCFBF7] border-2 border-dashed border-[#1E232A]/20 rounded-xl">
                  <p className="text-xs font-bold text-[#64748B]">
                    Belum ada pemasukan tercatat untuk periode ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {incomeEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border-2 border-[#1E232A]/15 bg-[#FCFBF7]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1E232A] truncate">
                          {entry.title}
                        </p>
                        <p className="text-[10px] font-semibold text-[#64748B]">
                          {formatDateLabel(entry.date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-black text-[#2A9D8F]">
                          + {formatRupiah(entry.amount)}
                        </span>
                        {onDeleteIncome && (
                          <button
                            type="button"
                            onClick={() => onDeleteIncome(entry.id)}
                            disabled={isSyncing}
                            className="p-1 text-[#94A3B8] hover:text-[#E63946] hover:bg-[#FDECEE] rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                            title="Hapus pemasukan"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* TAB 2: Set Target Budget Cepat & Backup JSON */
          <div>
            <form onSubmit={handleSubmitBudget} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1E232A] mb-1.5 uppercase tracking-wide">
                  Atur Ulang Total Budget {periodType === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#64748B]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      numericValue
                        ? new Intl.NumberFormat('id-ID').format(numericValue)
                        : ''
                    }
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/\D/g, '');
                      setBudgetInput(cleaned);
                      if (error) setError('');
                    }}
                    placeholder={periodType === 'weekly' ? '1.000.000' : '3.000.000'}
                    className="w-full pl-12 pr-4 py-3 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-base font-extrabold text-[#1E232A] focus:outline-none focus:bg-white transition-all"
                  />
                </div>
                {numericValue > 0 && (
                  <p className="mt-1 text-xs text-[#2A9D8F] font-semibold">
                    Mengganti saldo periode menjadi {formatRupiah(numericValue)}
                  </p>
                )}
                {error && (
                  <p className="mt-1 text-xs text-[#E63946] font-semibold">
                    {error}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[#64748B] mb-2">
                  Preset Cepat:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleQuickAdd(preset)}
                      className={`py-1.5 px-2 text-xs font-bold rounded-lg border border-[#1E232A] transition-all cursor-pointer ${
                        numericValue === preset
                          ? 'bg-[#1E232A] text-white'
                          : 'bg-[#F8F5EE] text-[#1E232A] hover:bg-white'
                      }`}
                    >
                      {formatRupiah(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl border-2 border-[#1E232A] bg-white text-[#1E232A] text-sm font-bold hover:bg-[#F8F5EE] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="flex-1 py-2.5 px-4 rounded-xl border-2 border-[#1E232A] bg-[#2A9D8F] text-white text-sm font-bold btn-tactile flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check size={16} />
                  Simpan Budget
                </button>
              </div>
            </form>

            {/* Section Backup & Restore Data (JSON) */}
            {(onExportBackup || onImportBackup) && (
              <div className="mt-5 pt-4 border-t-2 border-[#E6E0D4] space-y-3">
                <div>
                  <h4 className="text-xs font-extrabold text-[#1E232A] uppercase tracking-wider">
                    Cadangan Data (Backup JSON)
                  </h4>
                  <p className="text-[11px] text-[#64748B] font-medium mt-0.5">
                    Simpan atau pulihkan transaksi & pemasukan periode aktif ke file JSON
                  </p>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  {onExportBackup && (
                    <button
                      type="button"
                      onClick={onExportBackup}
                      className="py-2.5 px-3 rounded-xl border-2 border-[#1E232A] bg-[#F8F5EE] hover:bg-[#F2EDE2] text-[#1E232A] text-xs font-bold btn-tactile-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} className="text-[#2A9D8F]" />
                      <span>Ekspor JSON</span>
                    </button>
                  )}

                  {onImportBackup && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImporting || isSyncing}
                      className="py-2.5 px-3 rounded-xl border-2 border-[#1E232A] bg-[#F8F5EE] hover:bg-[#F2EDE2] text-[#1E232A] text-xs font-bold btn-tactile-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Upload size={14} className="text-[#7058D0]" />
                      <span>{isImporting ? 'Memproses...' : 'Impor JSON'}</span>
                    </button>
                  )}
                </div>

                {importStatus && (
                  <p
                    className={`text-[11px] font-bold p-2.5 rounded-xl border ${
                      importStatus.type === 'success'
                        ? 'bg-[#E8F6F4] text-[#1C6B61] border-[#2A9D8F]/30'
                        : 'bg-[#FDECEE] text-[#B91C1C] border-[#E63946]/30'
                    }`}
                  >
                    {importStatus.message}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
