import React, { useState, useEffect } from 'react';
import { Trash2, Pencil, X, Check, Calendar } from 'lucide-react';
import type { Transaction, CategoryId } from '../types';
import { CATEGORIES, CATEGORY_LIST } from '../constants/categories';
import { formatRupiah, formatDateLabel } from '../utils/format';

interface TransactionHistoryProps {
  transactions: Transaction[];
  onEditTransaction: (
    id: string,
    updates: {
      title: string;
      amount: number;
      categoryId: CategoryId;
      date: string;
    }
  ) => Promise<boolean> | void;
  onDeleteTransaction: (id: string) => void;
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  transactions,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // State modal edit transaksi
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editAmountInput, setEditAmountInput] = useState<string>('');
  const [editCategoryId, setEditCategoryId] = useState<CategoryId>('makan');
  const [editDate, setEditDate] = useState<string>('');
  const [editError, setEditError] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const openEditModal = (tx: Transaction) => {
    setDeletingId(null);
    setEditingTx(tx);
    setEditTitle(tx.title);
    setEditAmountInput(String(tx.amount));
    setEditCategoryId(tx.categoryId);
    setEditDate(tx.date);
    setEditError('');
  };

  const closeEditModal = () => {
    if (isSavingEdit) return;
    setEditingTx(null);
    setEditError('');
  };

  useEffect(() => {
    if (!editingTx) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSavingEdit) {
        setEditingTx(null);
        setEditError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTx, isSavingEdit]);

  const numericEditAmount = parseInt(editAmountInput.replace(/\D/g, ''), 10) || 0;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    if (!numericEditAmount || numericEditAmount <= 0) {
      setEditError('Nominal harus lebih dari Rp 0 ya');
      return;
    }

    if (!editTitle.trim()) {
      setEditError('Keterangan tidak boleh kosong');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      setEditError('Pilih tanggal yang valid');
      return;
    }

    setIsSavingEdit(true);
    try {
      const result = await onEditTransaction(editingTx.id, {
        title: editTitle.trim(),
        amount: numericEditAmount,
        categoryId: editCategoryId,
        date: editDate,
      });
      if (result !== false) {
        setEditingTx(null);
        setEditError('');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Filter transactions
  const filteredTransactions = transactions.filter((t) => {
    if (selectedCategory === 'all') return true;
    return t.categoryId === selectedCategory;
  });

  // Group by date
  const groupedTransactions: Record<string, Transaction[]> = {};
  filteredTransactions
    .sort((a, b) => {
      // Sort by date desc, then by createdAt desc
      if (b.date !== a.date) {
        return b.date.localeCompare(a.date);
      }
      return b.createdAt - a.createdAt;
    })
    .forEach((tx) => {
      const label = formatDateLabel(tx.date);
      if (!groupedTransactions[label]) {
        groupedTransactions[label] = [];
      }
      groupedTransactions[label].push(tx);
    });

  const categoryFilterOptions: { id: CategoryId | 'all'; name: string }[] = [
    { id: 'all', name: 'Semua' },
    ...Object.values(CATEGORIES).map((c) => ({ id: c.id, name: c.name })),
  ];

  return (
    <div className="bg-white border-2 border-[#1E232A] rounded-3xl p-5 md:p-6 card-tactile space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b-2 border-[#E6E0D4]">
        <div>
          <h3 className="text-base font-extrabold text-[#1E232A]">Riwayat Pengeluaran</h3>
          <p className="text-xs text-[#64748B] font-medium">
            Total {filteredTransactions.length} transaksi tercatat
          </p>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
        {categoryFilterOptions.map((opt) => {
          const isSelected = selectedCategory === opt.id;
          const count =
            opt.id === 'all'
              ? transactions.length
              : transactions.filter((t) => t.categoryId === opt.id).length;

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedCategory(opt.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                isSelected
                  ? 'bg-[#1E232A] text-white border-[#1E232A] shadow-[2px_2px_0px_#1E232A]'
                  : 'bg-[#F8F5EE] text-[#1E232A] border-[#1E232A]/20 hover:border-[#1E232A]'
              }`}
            >
              <span>{opt.name}</span>
              <span
                className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-[#E6E0D4] text-[#64748B]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Transaction List Groups */}
      <div className="space-y-5">
        {Object.keys(groupedTransactions).length === 0 ? (
          <div className="py-12 px-4 text-center bg-[#F8F5EE] border-2 border-dashed border-[#1E232A]/20 rounded-2xl">
            <p className="text-sm font-bold text-[#1E232A] mb-1">
              {selectedCategory === 'all'
                ? 'Dompetmu masih suci bersih! ✨'
                : 'Belum ada jajan di kategori ini! 🎉'}
            </p>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              {selectedCategory === 'all'
                ? 'Belum ada catatan pengeluaran bulan ini. Catat jajan pertamamu lewat form di sebelah!'
                : 'Dompetmu terselamatkan di kategori ini. Pertahankan prestasimu ya.'}
            </p>
          </div>
        ) : (
          Object.entries(groupedTransactions).map(([dateLabel, items]) => (
            <div key={dateLabel} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-[#1E232A] uppercase tracking-wider bg-[#F2EDE2] px-2.5 py-0.5 rounded-md border border-[#1E232A]/20">
                  {dateLabel}
                </span>
                <span className="text-[11px] font-bold text-[#64748B]">
                  ({items.length} item)
                </span>
              </div>

              <div className="space-y-2">
                {items.map((item) => {
                  const cat = CATEGORIES[item.categoryId] || CATEGORIES.lainnya;
                  const isConfirming = deletingId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="group flex items-center justify-between p-3 rounded-2xl border-2 border-[#1E232A]/15 bg-[#FCFBF7] hover:border-[#1E232A] hover:bg-white transition-all shadow-xs"
                    >
                      {/* Left: Indicator & Title */}
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-[#1E232A]/40"
                          style={{ backgroundColor: cat.color }}
                          title={cat.name}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#1E232A] truncate">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#1E232A]/20"
                              style={{
                                backgroundColor: cat.bgColor,
                                color: cat.textColor,
                              }}
                            >
                              {cat.name}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount & Edit/Delete Actions */}
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm md:text-base font-black text-[#1E232A] mr-1">
                          - {formatRupiah(item.amount)}
                        </span>

                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTransaction(item.id);
                                setDeletingId(null);
                              }}
                              className="px-2 py-1 text-[11px] font-black bg-[#E63946] text-white rounded-lg border border-[#1E232A] hover:opacity-90 cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="px-2 py-1 text-[11px] font-bold bg-[#E6E0D4] text-[#1E232A] rounded-lg border border-[#1E232A] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 text-[#94A3B8] hover:text-[#1E232A] hover:bg-[#F2EDE2] rounded-lg transition-colors border border-transparent hover:border-[#1E232A]/30 cursor-pointer"
                              title="Edit transaksi"
                              aria-label="Edit transaksi"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(item.id)}
                              className="p-1.5 text-[#94A3B8] hover:text-[#E63946] hover:bg-[#FDECEE] rounded-lg transition-colors border border-transparent hover:border-[#E63946]/40 cursor-pointer"
                              title="Hapus transaksi"
                              aria-label="Hapus transaksi"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Soft Neo-Brutalism Edit Transaction Modal */}
      {editingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeEditModal();
            }
          }}
        >
          <div className="w-full max-w-md bg-white border-2 border-[#1E232A] rounded-3xl p-5 sm:p-6 shadow-[5px_5px_0px_#1E232A] my-auto animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#E6E0D4] mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#1E232A]">
                  Edit Transaksi
                </h3>
                <p className="text-xs font-medium text-[#64748B]">
                  Ubah nominal, keterangan, kategori, atau tanggal
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={isSavingEdit}
                className="p-1.5 rounded-full border border-[#1E232A]/20 hover:border-[#1E232A] hover:bg-[#F8F5EE] transition-colors cursor-pointer disabled:opacity-40"
                aria-label="Tutup modal edit"
              >
                <X size={18} className="text-[#1E232A]" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Nominal */}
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
                    value={
                      numericEditAmount
                        ? new Intl.NumberFormat('id-ID').format(numericEditAmount)
                        : ''
                    }
                    onChange={(e) => {
                      setEditAmountInput(e.target.value.replace(/\D/g, ''));
                      if (editError) setEditError('');
                    }}
                    placeholder="0"
                    className="w-full pl-12 pr-4 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-2xl text-lg font-black text-[#1E232A] focus:outline-none focus:bg-white focus:border-[#F95738] transition-all"
                  />
                </div>
              </div>

              {/* Keterangan */}
              <div>
                <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-1.5">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => {
                    setEditTitle(e.target.value);
                    if (editError) setEditError('');
                  }}
                  placeholder="Misal: Nasi Padang, Kopi Susu"
                  className="w-full px-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-sm font-bold text-[#1E232A] focus:outline-none focus:bg-white focus:border-[#F95738] transition-all"
                />
              </div>

              {/* Kategori */}
              <div>
                <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-2">
                  Kategori
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CATEGORY_LIST.map((cat) => {
                    const isSelected = editCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditCategoryId(cat.id)}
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

              {/* Tanggal */}
              <div className="w-full max-w-full min-w-0 block box-border">
                <label className="block text-xs font-bold text-[#1E232A] uppercase tracking-wider mb-1.5">
                  Tanggal
                </label>
                <div className="relative w-full max-w-full min-w-0 block box-border">
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => {
                      setEditDate(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="w-full max-w-full min-w-0 block box-border appearance-none pl-10 pr-3.5 py-2.5 bg-[#F8F5EE] border-2 border-[#1E232A] rounded-xl text-xs font-bold text-[#1E232A] focus:outline-none focus:bg-white transition-all"
                  />
                  <Calendar
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                  />
                </div>
                <p className="mt-1 text-[10px] font-semibold text-[#64748B]">
                  Jika tanggal dipindah ke bulan/minggu lain, transaksi otomatis berpindah periode.
                </p>
              </div>

              {editError && (
                <p className="text-xs font-bold text-[#E63946] bg-[#FDECEE] border border-[#E63946]/30 px-3 py-2 rounded-xl">
                  {editError}
                </p>
              )}

              {/* Actions */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={isSavingEdit}
                  className="flex-1 py-2.5 px-4 rounded-xl border-2 border-[#1E232A] bg-white text-[#1E232A] text-sm font-bold hover:bg-[#F8F5EE] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="flex-1 py-2.5 px-4 rounded-xl border-2 border-[#1E232A] bg-[#2A9D8F] text-white text-sm font-black btn-tactile flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check size={16} strokeWidth={2.5} />
                  <span>{isSavingEdit ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
