import { useState, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useExpenseStore } from './hooks/useExpenseStore';
import { useBudgetAnalytics } from './hooks/useBudgetAnalytics';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { BudgetHeroCard } from './components/BudgetHeroCard';
import { QuickAddExpenseForm } from './components/QuickAddExpenseForm';
import { SpendingDonutChart } from './components/SpendingDonutChart';
import { TransactionHistory } from './components/TransactionHistory';
import { BudgetEditModal } from './components/BudgetEditModal';
import { StoryRecapModal } from './components/StoryRecapModal';
import { UndoToast, type UndoToastItem } from './components/UndoToast';

interface AuthenticatedDashboardProps {
  userId: string;
  userName?: string;
  userEmail?: string;
  onSignOut: () => Promise<void>;
  isSigningOut: boolean;
}

function AuthenticatedDashboard({
  userId,
  userName,
  userEmail,
  onSignOut,
  isSigningOut,
}: AuthenticatedDashboardProps) {
  // Custom hook memusatkan state periode, transaksi, pemasukan, & sinkronisasi Cloud PostgreSQL per userId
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
    editTransaction,
    deleteTransaction,
    restoreTransaction,
    addIncome,
    deleteIncome,
    restoreIncome,
    saveBudget,
    exportBackupData,
    importBackupData,
  } = useExpenseStore(userId);

  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(false);
  const [isEditBudgetOpen, setIsEditBudgetOpen] = useState<boolean>(false);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState<boolean>(false);
  const [undoToast, setUndoToast] = useState<UndoToastItem | null>(null);
  const [isRestoringUndo, setIsRestoringUndo] = useState<boolean>(false);

  // Centralized analytics untuk seluruh kartu dashboard, donut chart, dan IG Story recap
  const analytics = useBudgetAnalytics({
    transactions,
    totalBudget: monthlyBudget,
    periodType,
    selectedPeriodKey,
  });

  const handleTogglePrivacy = () => {
    setIsPrivacyMode((prev) => !prev);
  };

  const handleDismissUndo = useCallback(() => {
    setUndoToast(null);
  }, []);

  const handleDeleteTransactionWithUndo = useCallback(
    async (id: string) => {
      const target = transactions.find((t) => t.id === id);
      const uid = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (target) {
        setUndoToast({ uid, kind: 'transaction', item: target });
      }

      const deleted = await deleteTransaction(id);
      if (!deleted) {
        setUndoToast((prev) => (prev?.uid === uid ? null : prev));
      }
    },
    [transactions, deleteTransaction]
  );

  const handleDeleteIncomeWithUndo = useCallback(
    async (id: string) => {
      const target = incomeEntries.find((i) => i.id === id);
      const uid = `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (target) {
        setUndoToast({ uid, kind: 'income', item: target });
      }

      const deleted = await deleteIncome(id);
      if (!deleted) {
        setUndoToast((prev) => (prev?.uid === uid ? null : prev));
      }
    },
    [incomeEntries, deleteIncome]
  );

  const handleUndoDelete = useCallback(async () => {
    if (!undoToast || isRestoringUndo) return;

    const currentToast = undoToast;
    setIsRestoringUndo(true);
    try {
      if (currentToast.kind === 'transaction') {
        await restoreTransaction(currentToast.item);
      } else {
        await restoreIncome(currentToast.item);
      }
      setUndoToast((prev) => (prev?.uid === currentToast.uid ? null : prev));
    } finally {
      setIsRestoringUndo(false);
    }
  }, [undoToast, isRestoringUndo, restoreTransaction, restoreIncome]);

  return (
    <div className="min-h-screen bg-[#F8F5EE] text-[#1E232A] flex flex-col font-sans">
      {/* Header */}
      <Header
        onOpenStoryModal={() => setIsStoryModalOpen(true)}
        selectedPeriod={selectedPeriodKey}
        isCloudEnabled={isCloudEnabled}
        isSyncing={isSyncing}
        userName={userName}
        userEmail={userEmail}
        onSignOut={() => {
          void onSignOut();
        }}
        isSigningOut={isSigningOut}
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
              analytics={analytics}
              monthlyBudget={monthlyBudget}
              selectedMonth={selectedPeriodKey}
              periodType={periodType}
              incomeCount={incomeEntries.length}
              isPrivacyMode={isPrivacyMode}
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
              analytics={analytics}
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
              onEditTransaction={editTransaction}
              onDeleteTransaction={(id) => {
                void handleDeleteTransactionWithUndo(id);
              }}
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
        onDeleteIncome={handleDeleteIncomeWithUndo}
        onExportBackup={exportBackupData}
        onImportBackup={importBackupData}
      />

      {/* 9:16 IG Story Recap Modal */}
      <StoryRecapModal
        isOpen={isStoryModalOpen}
        onClose={() => setIsStoryModalOpen(false)}
        analytics={analytics}
        selectedMonth={selectedPeriodKey}
        periodType={periodType}
        initialHideAmount={isPrivacyMode}
      />

      {/* Undo Toast saat menghapus transaksi atau pemasukan */}
      <UndoToast
        toast={undoToast}
        isRestoring={isRestoringUndo}
        isPrivacyMode={isPrivacyMode}
        onUndo={() => {
          void handleUndoDelete();
        }}
        onDismiss={handleDismissUndo}
      />
    </div>
  );
}

function App() {
  const { user, profile, isAuthLoading, signInWithEmail, signUpWithEmail, signOut } =
    useAuth();
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#F8F5EE] text-[#1E232A] flex items-center justify-center p-4 font-sans">
        <div className="bg-white border-2 border-[#1E232A] rounded-3xl px-7 py-6 card-tactile flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-2xl bg-[#F95738] border-2 border-[#1E232A] shadow-[2px_2px_0px_#1E232A] flex items-center justify-center text-white font-black text-xl">
            D
          </div>
          <div className="flex items-center gap-2 text-sm font-black text-[#1E232A]">
            <Loader2 size={16} className="animate-spin text-[#F95738]" />
            <span>Memeriksa sesi akun...</span>
          </div>
          <p className="text-xs font-semibold text-[#64748B]">
            Menyiapkan Dompet Recap milik kamu
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSignIn={signInWithEmail} onSignUp={signUpWithEmail} />;
  }

  return (
    <AuthenticatedDashboard
      key={user.id}
      userId={user.id}
      userName={profile?.fullName}
      userEmail={profile?.email ?? user.email ?? ''}
      onSignOut={handleSignOut}
      isSigningOut={isSigningOut}
    />
  );
}

export default App;
