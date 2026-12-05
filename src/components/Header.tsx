import React from 'react';
import { Sparkles, Cloud, CloudOff, Loader2, LogOut } from 'lucide-react';
import { formatCurrentMonthYear } from '../utils/format';

interface HeaderProps {
  onOpenStoryModal?: () => void;
  selectedPeriod?: string;
  isCloudEnabled?: boolean;
  isSyncing?: boolean;
  userName?: string;
  userEmail?: string;
  onSignOut?: () => void;
  isSigningOut?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenStoryModal,
  selectedPeriod,
  isCloudEnabled = true,
  isSyncing = false,
  userName,
  userEmail,
  onSignOut,
  isSigningOut = false,
}) => {
  const displayName = userName?.trim() || userEmail?.split('@')[0] || 'Pengguna';

  return (
    <header className="border-b-2 border-[#1E232A] bg-white sticky top-0 z-30 px-4 py-3 shadow-[0_2px_0px_#1E232A]">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-[#F95738] border-2 border-[#1E232A] shadow-[2px_2px_0px_#1E232A] flex items-center justify-center text-white font-black text-lg">
            D
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base md:text-lg font-black text-[#1E232A] tracking-tight truncate">
                Dompet Recap
              </h1>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-[#E8F6F4] text-[#1C6B61] text-[10px] font-black border border-[#1E232A]/20">
                v1.2
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#64748B] hidden md:block">
              Tracker Pengeluaran &middot; {formatCurrentMonthYear(selectedPeriod)}
            </p>
          </div>
        </div>

        {/* Right Actions: Cloud Status Pill, User Info, Story Recap & Sign Out */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-[#1E232A] text-[10px] font-black ${
              !isCloudEnabled
                ? 'bg-[#FEF3E8] text-[#B05B17]'
                : isSyncing
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'bg-[#E8F6F4] text-[#1C6B61]'
            }`}
            title={
              !isCloudEnabled
                ? 'Mode lokal (Supabase belum dikonfigurasi)'
                : isSyncing
                  ? 'Menyinkronkan data ke PostgreSQL...'
                  : 'Terhubung ke Cloud PostgreSQL'
            }
          >
            {!isCloudEnabled ? (
              <>
                <CloudOff size={12} />
                <span>Lokal</span>
              </>
            ) : isSyncing ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Cloud size={12} />
                <span>Cloud Sync</span>
              </>
            )}
          </div>

          {onOpenStoryModal && (
            <button
              type="button"
              onClick={onOpenStoryModal}
              title="Bikin Story Recap"
              className="px-3 py-1.5 rounded-xl border-2 border-[#1E232A] bg-[#7058D0] text-white text-xs font-black flex items-center gap-1.5 btn-tactile cursor-pointer"
            >
              <Sparkles size={14} />
              <span className="hidden sm:inline">Story Recap</span>
            </button>
          )}

          {(userName || userEmail) && (
            <div
              className="hidden sm:flex flex-col items-end max-w-[160px] px-2.5 py-1 rounded-xl bg-[#F8F5EE] border-2 border-[#1E232A]"
              title={userEmail ? `${displayName} (${userEmail})` : displayName}
            >
              <span className="text-[11px] font-black text-[#1E232A] leading-tight truncate max-w-full">
                {displayName}
              </span>
              {userEmail && (
                <span className="text-[10px] font-semibold text-[#64748B] leading-tight truncate max-w-full">
                  {userEmail}
                </span>
              )}
            </div>
          )}

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              disabled={isSigningOut}
              title="Keluar dari akun"
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border-2 border-[#1E232A] bg-[#FFF1F2] text-[#9F1239] text-xs font-black flex items-center gap-1.5 btn-tactile-sm cursor-pointer disabled:opacity-60"
            >
              {isSigningOut ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <LogOut size={14} />
              )}
              <span>Keluar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
