import type { PeriodType } from '../types';

/**
 * Format angka ke format mata uang Rupiah (IDR)
 * Contoh: 25000 -> "Rp 25.000"
 */
export function formatRupiah(amount: number, hideAmount: boolean = false): string {
  if (hideAmount) {
    return 'Rp ••••••';
  }

  const formattedNumber = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(amount);

  return `Rp ${formattedNumber}`;
}

/**
 * Format tanggal input string YYYY-MM-DD ke label ramah pengguna
 * Contoh: "Hari Ini", "Kemarin", atau formatted string lokal
 */
export function formatDateLabel(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const targetDate = new Date(year, month - 1, day);

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  if (isSameDay(targetDate, today)) {
    return 'Hari Ini';
  }

  if (isSameDay(targetDate, yesterday)) {
    return 'Kemarin';
  }

  return targetDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Mendapatkan string tanggal hari ini dalam format lokal YYYY-MM-DD
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mendapatkan string bulan dan tahun saat ini (YYYY-MM) sesuai waktu lokal
 */
export function getCurrentMonthPrefix(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Menghitung ISO 8601 week key ('YYYY-Www', misal '2026-W49') dari objek Date lokal
 */
export function getISOWeekKey(date: Date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7; // Senin = 1, Minggu = 7
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum); // Geser ke Kamis terdekat
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Mendapatkan period key saat ini sesuai mode periode ('monthly' | 'weekly')
 */
export function getCurrentPeriodKey(periodType: PeriodType): string {
  return periodType === 'weekly' ? getISOWeekKey(new Date()) : getCurrentMonthPrefix();
}

/**
 * Mengonversi tanggal 'YYYY-MM-DD' ke period key sesuai mode periode
 */
export function getPeriodKeyFromDate(dateString: string, periodType: PeriodType): string {
  if (periodType === 'monthly') {
    return dateString.slice(0, 7);
  }
  const [year, month, day] = dateString.split('-').map(Number);
  if (!year || !month || !day) {
    return getISOWeekKey(new Date());
  }
  return getISOWeekKey(new Date(year, month - 1, day));
}

/**
 * Mengecek apakah sebuah tanggal 'YYYY-MM-DD' termasuk ke dalam periodKey
 */
export function isDateInPeriod(dateString: string, periodKey: string): boolean {
  if (/^\d{4}-W\d{2}$/.test(periodKey)) {
    return getPeriodKeyFromDate(dateString, 'weekly') === periodKey;
  }
  return dateString.startsWith(periodKey);
}

/**
 * Mendapatkan rentang tanggal (Senin - Minggu) dari ISO week key 'YYYY-Www'
 */
export function getISOWeekDateRange(weekKey: string): { start: Date; end: Date } | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!match) return null;

  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);

  // 4 Januari selalu berada di Minggu 1 ISO
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));

  const startUtc = new Date(week1Monday);
  startUtc.setUTCDate(week1Monday.getUTCDate() + (isoWeek - 1) * 7);

  const endUtc = new Date(startUtc);
  endUtc.setUTCDate(startUtc.getUTCDate() + 6);

  return {
    start: new Date(startUtc.getUTCFullYear(), startUtc.getUTCMonth(), startUtc.getUTCDate()),
    end: new Date(endUtc.getUTCFullYear(), endUtc.getUTCMonth(), endUtc.getUTCDate()),
  };
}

/**
 * Format tanggal hari ini dalam huruf kapital untuk struk (misal: "19 NOV 2026")
 */
export function getTodayFormattedUpper(): string {
  const now = new Date();
  return now
    .toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();
}

/**
 * Mendapatkan daftar 6 opsi bulan terakhir untuk dropdown pemilih bulan
 */
export function getRecentMonthOptions(): { value: string; label: string }[] {
  const options = [];
  const now = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const value = `${year}-${month}`;
    const label = d.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
    options.push({ value, label });
  }
  return options;
}

/**
 * Mendapatkan daftar 8 opsi minggu terakhir untuk dropdown pemilih minggu
 */
export function getRecentWeekOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  const now = new Date();

  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7);
    const weekKey = getISOWeekKey(d);
    if (seen.has(weekKey)) continue;
    seen.add(weekKey);

    const range = getISOWeekDateRange(weekKey);
    const weekNum = weekKey.split('-W')[1];
    if (range) {
      const startLabel = range.start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      const endLabel = range.end.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      options.push({
        value: weekKey,
        label: `Minggu ${Number(weekNum)} (${startLabel} - ${endLabel})`,
      });
    } else {
      options.push({ value: weekKey, label: weekKey });
    }
  }

  return options;
}

/**
 * Mendapatkan opsi periode sesuai mode ('monthly' | 'weekly')
 */
export function getRecentPeriodOptions(periodType: PeriodType): { value: string; label: string }[] {
  return periodType === 'weekly' ? getRecentWeekOptions() : getRecentMonthOptions();
}

/**
 * Format string YYYY-MM ke nama bulan dan tahun (misal: "2026-11" -> "November 2026")
 */
export function formatMonthValueToLabel(monthValue: string): string {
  if (!monthValue || !monthValue.includes('-')) {
    const now = new Date();
    return now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }
  const [year, month] = monthValue.split('-').map(Number);
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format periodKey ('YYYY-MM' atau 'YYYY-Www') ke label ramah pengguna
 */
export function formatPeriodLabel(periodKey?: string): string {
  if (!periodKey) {
    return formatMonthValueToLabel(getCurrentMonthPrefix());
  }

  if (/^\d{4}-W\d{2}$/.test(periodKey)) {
    const range = getISOWeekDateRange(periodKey);
    const weekNum = Number(periodKey.split('-W')[1]);
    if (range) {
      const startLabel = range.start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      const endLabel = range.end.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return `Minggu ${weekNum} · ${startLabel} - ${endLabel}`;
    }
    return periodKey;
  }

  return formatMonthValueToLabel(periodKey.slice(0, 7));
}

/**
 * Format bulan/periode sesuai waktu perangkat atau periodKey yang diberikan
 */
export function formatCurrentMonthYear(periodOrDateString?: string): string {
  if (periodOrDateString) {
    return formatPeriodLabel(periodOrDateString);
  }
  return new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}
