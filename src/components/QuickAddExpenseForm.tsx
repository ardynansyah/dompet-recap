import React, { useState, useMemo } from 'react';
import { Plus, Calendar, CornerDownLeft } from 'lucide-react';
import type { CategoryId } from '../types';
import { CATEGORIES, CATEGORY_LIST } from '../constants/categories';
import { formatRupiah, getTodayDateString } from '../utils/format';
import { parseQuickExpense } from '../utils/quickAddParser';

interface QuickAddExpenseFormProps {
  onAddTransaction: (transaction: {
    title: string;
    amount: number;
    categoryId: CategoryId;
    date: string;
  }) => void;
}

export const QuickAddExpenseForm: React.FC<QuickAddExpenseFormProps> = ({
  onAddTransaction,
}) => {
  // Quick Add 1-line state
  const [quickInput, setQuickInput] = useState<string>('');
  const [quickError, setQuickError] = useState<string>('');

  // Detail form state
  const [amountInput, setAmountInput] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [categoryId, setCategoryId] = useState<CategoryId>('makan');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [error, setError] = useState<string>('');

  const parsedQuick = useMemo(() => parseQuickExpense(quickInput), [quickInput]);
  const numericAmount = parseInt(amountInput.replace(/\D/g, ''), 10) || 0;

  const detectedCategory = parsedQuick.categoryId
    ? CATEGORIES[parsedQuick.categoryId]
    : null;
  const effectiveQuickCategory = detectedCategory ?? CATEGORIES.lainnya;
  const isQuickReady = Boolean(
    parsedQuick.title && parsedQuick.amount && parsedQuick.amount > 0
  );

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!quickInput.trim()) {
      setQuickError('Ketik cepat dulu, misal: Kopi susu 25k #nongkrong');
      return;
    }

    if (!parsedQuick.amount || parsedQuick.amount <= 0) {
      setQuickError('Nominal belum terdeteksi. Contoh: 25k, 25rb, 25.000, atau 1.5jt');
      return;
    }

    if (!parsedQuick.title) {
      setQuickError('Tambahkan keterangan pengeluaran selain nominal ya');
      return;
    }

    onAddTransaction({
      title: parsedQuick.title,
      amount: parsedQuick.amount,
      categoryId: parsedQuick.categoryId ?? 'lainnya',
      date: date || getTodayDateString(),
    });

    setQuickInput('');
    setQuickError('');
  };

  const handleFillDetailForm = () => {
    if (parsedQuick.title) {
      setTitle(parsedQuick.title);
    }
    if (parsedQuick.amount && parsedQuick.amount > 0) {
      setAmountInput(String(parsedQuick.amount));
    }
    if (parsedQuick.categoryId) {
      setCategoryId(parsedQuick.categoryId);
    }
    setQuickInput('');
    setQuickError('');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!numericAmount || numericAmount <= 0) {
      setError('Masukkan nominal pengeluaran dulu ya');
      return;
    }

    if (!title.trim()) {
      setError('Tuliskan keterangan pengeluaran');
      return;
    }

    onAddTransaction({
      title: title.trim(),
      amount: numericAmount,
      categoryId,
      date: date || getTodayDateString(),
    });

    // Reset Form
    setAmountInput('');
    setTitle('');
    setError('');
  };

  return (
    <div className="bg-white border-2 border-[#1E232A] rounded-3xl p-5 md:p-6 card-tactile w-full max-w-full min-w-0 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-[#1E232A] flex items-center gap-2">
          <span>Catat Pengeluaran Baru</span>
        </h3>
        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F2EDE2] text-[#64748B]">
          Cepat & Rapi
        </span>
      </div>

      {/* Smart Quick-Add 1-Line Bar + Live Preview Chips */}
      <form
        onSubmit={handleQuickSubmit}
        className="p-3.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl shadow-[2px_2px_0px_#1E232A] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="smart-quick-add"
            className="text-[11px] font-black text-[#1E232A] uppercase tracking-wider"
          >
            Quick Add (1 Baris)
          </label>
          <span className="text-[10px] font-bold text-[#64748B]">
            Tekan Enter untuk simpan
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            id="smart-quick-add"
            type="text"
            value={quickInput}
            onChange={(e) => {
              setQuickInput(e.target.value);
              if (quickError) setQuickError('');
            }}
            placeholder="Misal: Kopi susu 25k #nongkrong"
            className="flex-1 min-w-0 px-3 py-2 bg-white border-2 border-[#1E232A] rounded-xl text-xs font-bold text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F95738] transition-colors"
          />
          <button
            type="submit"
            className="shrink-0 px-3 py-2 rounded-xl border-2 border-[#1E232A] bg-[#1E232A] text-white text-xs font-black btn-tactile-sm flex items-center gap-1 cursor-pointer"
            title="Simpan cepat"
          >
            <span>Simpan</span>
            <CornerDownLeft size={12} />
          </button>
        </div>

        {/* Live Preview Chips */}
        {quickInput.trim().length > 0 && (
          <div className="space-y-2 pt-1 border-t border-dashed border-[#1E232A]/20">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Chip Judul */}
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  parsedQuick.title
                    ? 'bg-white text-[#1E232A] border-[#1E232A]'
                    : 'bg-[#F2EDE2] text-[#64748B] border-dashed border-[#1E232A]/30'
                }`}
              >
                <span className="text-[10px] font-black text-[#64748B] uppercase">
                  Judul:
                </span>
                <span className="truncate max-w-[140px]">
                  {parsedQuick.title || 'Belum terdeteksi'}
                </span>
              </span>

              {/* Chip Nominal */}
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
                  parsedQuick.amount
                    ? 'bg-[#FFECE8] text-[#C83214] border-[#1E232A]'
                    : 'bg-[#F2EDE2] text-[#64748B] border-dashed border-[#1E232A]/30'
                }`}
              >
                {parsedQuick.amount ? formatRupiah(parsedQuick.amount) : 'Nominal?'}
              </span>

              {/* Chip Kategori */}
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1E232A]"
                style={{
                  backgroundColor: effectiveQuickCategory.bgColor,
                  color: effectiveQuickCategory.textColor,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: effectiveQuickCategory.color }}
                />
                <span>
                  {detectedCategory
                    ? detectedCategory.name
                    : `${effectiveQuickCategory.name} (default)`}
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#64748B]">
              <span>
                {isQuickReady
                  ? 'Siap dicatat — tekan Enter atau klik Simpan'
                  : 'Lengkapi judul & nominal (contoh: 25k, 25rb, 1.5jt)'}
              </span>
              <button
                type="button"
                onClick={handleFillDetailForm}
                className="text-[#1E232A] underline decoration-dotted hover:text-[#F95738] cursor-pointer shrink-0"
              >
                Isi ke Form
              </button>
            </div>
          </div>
        )}

        {quickError && (
          <p className="text-[11px] font-bold text-[#E63946] bg-[#FDECEE] border border-[#E63946]/30 px-2.5 py-1.5 rounded-xl">
            {quickError}
          </p>
        )}
      </form>

      {/* Divider */}
      <div className="flex items-center gap-2.5">
        <div className="h-px flex-1 bg-[#E6E0D4]" />
        <span className="text-[10px] font-black text-[#64748B] uppercase tracking-wider">
          Atau Isi Detail Manual
        </span>
        <div className="h-px flex-1 bg-[#E6E0D4]" />
      </div>

      {/* Standard Detail Form */}
      <form onSubmit={handleSubmit} className="space-y-4 w-full max-w-full min-w-0">
        {/* Nominal Input */}
        <div>
          <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-1.5">
            Nominal (Rupiah)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-[#64748B]">
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={numericAmount ? new Intl.NumberFormat('id-ID').format(numericAmount) : ''}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/\D/g, '');
                setAmountInput(cleaned);
                if (error) setError('');
              }}
              placeholder="0"
              className="w-full pl-12 pr-4 py-3 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl text-xl font-black text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#F95738] transition-all"
            />
          </div>
          {numericAmount > 0 && (
            <p className="mt-1 text-xs font-bold text-[#F95738]">
              {formatRupiah(numericAmount)}
            </p>
          )}
        </div>

        {/* Keterangan Input */}
        <div>
          <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-1.5">
            Keterangan
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="Misal: Nasi Padang, Kopi Susu, Bensin"
            className="w-full px-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-sm font-bold text-[#1E232A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#F95738] transition-all"
          />
        </div>

        {/* Kategori Selector (Solid colored dots, Anti-AI slop clean design) */}
        <div>
          <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-2">
            Pilih Kategori
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORY_LIST.map((cat) => {
              const isSelected = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'border-2 border-[#1E232A] shadow-[2px_2px_0px_#1E232A] translate-x-[-1px] translate-y-[-1px]'
                      : 'border-[#1E232A]/20 bg-[#F8F5EE] text-[#1E232A] hover:border-[#1E232A]'
                  }`}
                  style={{
                    backgroundColor: isSelected ? cat.bgColor : undefined,
                    color: isSelected ? cat.textColor : undefined,
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tanggal Input (with iOS Safari fix) */}
        <div className="w-full max-w-full min-w-0 block box-border">
          <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-1.5">
            Tanggal
          </label>
          <div className="relative w-full max-w-full min-w-0 block box-border">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full max-w-full min-w-0 block box-border appearance-none pl-10 pr-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-xs font-bold text-[#1E232A] focus:outline-none focus:bg-white transition-all"
            />
            <Calendar
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs font-bold text-[#E63946] bg-[#FDECEE] border border-[#E63946]/30 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full py-3 px-4 rounded-2xl border-2 border-[#1E232A] bg-[#F95738] text-white text-sm font-black tracking-wide btn-tactile flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>Catat Pengeluaran</span>
        </button>
      </form>
    </div>
  );
};
