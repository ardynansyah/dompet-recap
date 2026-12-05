import { useState, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { useExpenseStore } from './hooks/useExpenseStore';
import { Header } from './components/Header';
import { BudgetHeroCard } from './components/BudgetHeroCard';
import { QuickAddExpenseForm } from './components/QuickAddExpenseForm';
import { SpendingDonutChart } from './components/SpendingDonutChart';
import { TransactionHistory } from './components/TransactionHistory';
import { BudgetEditModal } from './components/BudgetEditModal';
import { StoryRecapModal } from './components/StoryRecapModal';

function App() {
  // Custom hook memusatkan state periode, transaksi, pemasukan, & sinkronisasi Cloud PostgreSQL
  const {
    periodType,
    selectedPeriodKey,
    setPeriodType,
    setSelectedPeriodKey,
    transactions,
    incomeEntries,
    monthlyBudget,
    isLoading,
    isSyncing,
    error,
    migrationNotice,
    isCloudEnabled,
    clearError,
    clearMigrationNotice,
    retrySync,
    addTransaction,
    deleteTransaction,
    addIncome,
    deleteIncome,
    saveBudget,
    exportBackupData,
    importBackupData,
  } = useExpenseStore();

  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(false);
  const [isEditBudgetOpen, setIsEditBudgetOpen] = useState<boolean>(false);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState<boolean>(false);

  // Total pengeluaran pada periode aktif (transactions sudah ter-scope pada activePeriod)
  const totalSpent = useMemo(() => {
    return transactions.reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const handleTogglePrivacy = () => {
    setIsPrivacyMode((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-[#F8F5EE] text-[#1E232A] flex flex-col font-sans">
      {/* Header */}
      <Header
        onOpenStoryModal={() => setIsStoryModalOpen(true)}
        selectedPeriod={selectedPeriodKey}
        isCloudEnabled={isCloudEnabled}
        isSyncing={isSyncing}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 md:py-8 space-y-5">
        {/* Notifikasi Migrasi 1x dari localStorage ke PostgreSQL */}
        {migrationNotice && (
          <div className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#1E232A] bg-[#E8F6F4] text-[#1C6B61] shadow-[3px_3px_0px_#1E232A]">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <p className="text-xs font-extrabold leading-relaxed">
                {migrationNotice}
              </p>
            </div>
            <button
              type="button"
              onClick={clearMigrationNotice}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
              aria-label="Tutup notifikasi migrasi"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Banner Error / Koneksi Database Ringan */}
        {error && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#1E232A] bg-[#FFF1F2] text-[#9F1239] shadow-[3px_3px_0px_#1E232A]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="shrink-0 mt-0.5 text-[#E11D48]" />
              <p className="text-xs font-extrabold leading-relaxed">{error}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              {isCloudEnabled && (
                <button
                  type="button"
                  onClick={retrySync}
                  className="px-2.5 py-1 rounded-lg border-2 border-[#1E232A] bg-white text-[#1E232A] text-[11px] font-black flex items-center gap-1 btn-tactile-sm cursor-pointer"
                >
                  <RefreshCw size={12} />
                  <span>Coba Lagi</span>
                </button>
              )}
              <button
                type="button"
                onClick={clearError}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                aria-label="Tutup pesan error"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Responsive Grid: 1 col on mobile, 2 col (5-7) on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (Sticky on Desktop) */}
          <section className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
            {/* Period Budget Summary Card with Warning Banner & Story Button */}
            <BudgetHeroCard
              monthlyBudget={monthlyBudget}
              totalSpent={totalSpent}
              selectedMonth={selectedPeriodKey}
              periodType={periodType}
              incomeCount={incomeEntries.length}
              isLoading={isLoading}
              isSyncing={isSyncing}
              onOpenEditBudget={() => setIsEditBudgetOpen(true)}
              onOpenStoryModal={() => setIsStoryModalOpen(true)}
            />

            {/* Quick Add Expense Form */}
            <QuickAddExpenseForm onAddTransaction={addTransaction} />
          </section>

          {/* Right Column: Spending Analytics & Transaction History */}
          <section className="lg:col-span-7 space-y-6">
            {/* Thin-Ring Donut Chart (myBCA Catatan Finansial style) */}
            <SpendingDonutChart
              transactions={transactions}
              selectedMonth={selectedPeriodKey}
              periodType={periodType}
              onSelectMonth={setSelectedPeriodKey}
              onChangePeriodType={setPeriodType}
              isPrivacyMode={isPrivacyMode}
              onTogglePrivacy={handleTogglePrivacy}
              onOpenStoryModal={() => setIsStoryModalOpen(true)}
              isLoading={isLoading}
            />

            {/* Transaction History List */}
            <TransactionHistory
              transactions={transactions}
              onDeleteTransaction={deleteTransaction}
            />
          </section>
        </div>
      </main>

      {/* Edit Budget, Period Mode, Top-Up Income & Data Backup Modal */}
      <BudgetEditModal
        isOpen={isEditBudgetOpen}
        currentBudget={monthlyBudget}
        periodType={periodType}
        selectedPeriodKey={selectedPeriodKey}
        incomeEntries={incomeEntries}
        isSyncing={isSyncing}
        onClose={() => setIsEditBudgetOpen(false)}
        onChangePeriodType={setPeriodType}
        onSave={saveBudget}
        onAddIncome={addIncome}
        onDeleteIncome={deleteIncome}
        onExportBackup={exportBackupData}
        onImportBackup={importBackupData}
      />

      {/* 9:16 IG Story Recap Modal */}
      <StoryRecapModal
        isOpen={isStoryModalOpen}
        onClose={() => setIsStoryModalOpen(false)}
        transactions={transactions}
        monthlyBudget={monthlyBudget}
        selectedMonth={selectedPeriodKey}
        initialHideAmount={isPrivacyMode}
      />
    </div>
  );
}

export default App;
