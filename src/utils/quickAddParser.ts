import type { CategoryId } from '../types';

export interface ParsedQuickExpense {
  title: string;
  amount: number | null;
  categoryId: CategoryId | null;
}

const MAX_AMOUNT = 1_000_000_000_000;

const VALID_CATEGORIES: ReadonlySet<CategoryId> = new Set<CategoryId>([
  'makan',
  'nongkrong',
  'transport',
  'belanja',
  'hiburan',
  'lainnya',
]);

const CATEGORY_KEYWORDS: ReadonlyArray<{
  categoryId: CategoryId;
  keywords: readonly string[];
}> = [
  {
    categoryId: 'makan',
    keywords: [
      'makan',
      'nasi',
      'ayam',
      'bakso',
      'mie',
      'sarapan',
      'lunch',
      'dinner',
      'warteg',
      'geprek',
      'soto',
      'lauk',
    ],
  },
  {
    categoryId: 'nongkrong',
    keywords: [
      'janji jiwa',
      'kopi',
      'coffee',
      'cafe',
      'boba',
      'matcha',
      'nongkrong',
      'starbucks',
      'kenangan',
      'fore',
      'teh',
    ],
  },
  {
    categoryId: 'transport',
    keywords: [
      'bensin',
      'pertalite',
      'pertamax',
      'parkir',
      'gojek',
      'grab',
      'maxim',
      'kereta',
      'krl',
      'mrt',
      'tj',
      'tol',
      'ojek',
    ],
  },
  {
    categoryId: 'belanja',
    keywords: [
      'belanja',
      'indomaret',
      'alfamart',
      'sabun',
      'skincare',
      'baju',
      'shopee',
      'tokopedia',
      'galon',
      'laundry',
    ],
  },
  {
    categoryId: 'hiburan',
    keywords: [
      'bioskop',
      'nonton',
      'netflix',
      'spotify',
      'game',
      'steam',
      'topup',
      'top up',
      'konser',
      'komik',
    ],
  },
];

interface AmountCandidate {
  value: number;
  start: number;
  end: number;
  priority: number;
}

const HASHTAG_REGEX = /(?:^|\s)#([a-zA-Z]+)(?=$|\s|[.,!?;:)])/g;
const AMOUNT_TOKEN_REGEX =
  /(?:^|\s)((?:rp\.?\s*)?(?:\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(?:juta|jt|ribu|rb|k))?)(?=$|\s|[.,!?;:)])/gi;

function parseAmountToken(rawToken: string): { value: number; priority: number } | null {
  const normalized = rawToken.trim().toLowerCase();
  const rpMatch = /^rp\.?\s*/.exec(normalized);
  const hasRpPrefix = Boolean(rpMatch);
  const withoutRp = rpMatch ? normalized.slice(rpMatch[0].length) : normalized;

  const suffixMatch = /\s*(juta|jt|ribu|rb|k)$/.exec(withoutRp);
  const suffix = suffixMatch ? suffixMatch[1] : null;
  const numPart = suffixMatch
    ? withoutRp.slice(0, suffixMatch.index).trim()
    : withoutRp.trim();

  if (!numPart) return null;

  const isThousandsFormatted = /^\d{1,3}(?:[.,]\d{3})+$/.test(numPart);
  const isDecimalShort = /^\d+[.,]\d{1,2}$/.test(numPart);
  const isPlainDigits = /^\d+$/.test(numPart);

  let value: number;
  let priority: number;

  if (suffix) {
    const multiplier = suffix === 'jt' || suffix === 'juta' ? 1_000_000 : 1_000;
    if (isPlainDigits) {
      value = Number(numPart) * multiplier;
    } else if (isDecimalShort) {
      value = Math.round(Number(numPart.replace(',', '.')) * multiplier);
    } else if (isThousandsFormatted) {
      value = Number(numPart.replace(/[.,]/g, '')) * multiplier;
    } else {
      return null;
    }
    priority = 4;
  } else if (isThousandsFormatted) {
    value = Number(numPart.replace(/[.,]/g, ''));
    priority = hasRpPrefix ? 4 : 3;
  } else if (isPlainDigits) {
    value = Number(numPart);
    if (hasRpPrefix) {
      priority = 4;
    } else if (value >= 1_000) {
      priority = 2;
    } else if (value >= 100) {
      priority = 1;
    } else {
      // Abaikan angka kecil polos (< 100) seperti "kopi 2" atau "level 3"
      return null;
    }
  } else {
    // Angka desimal tanpa satuan (misal "1.5 liter") bukan nominal Rupiah
    return null;
  }

  if (!Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) {
    return null;
  }

  return { value: Math.round(value), priority };
}

function detectCategoryByKeywords(text: string): CategoryId | null {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return null;

  for (const group of CATEGORY_KEYWORDS) {
    for (const keyword of group.keywords) {
      const pattern = new RegExp(`(?:^|\\s)${keyword}(?:$|\\s)`, 'i');
      if (pattern.test(normalized)) {
        return group.categoryId;
      }
    }
  }

  return null;
}

function cleanAndCapitalizeTitle(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:,/|]+|[\s\-–—:,/|]+$/g, '')
    .trim();

  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Pure utility function untuk mengurai teks singkat satu baris menjadi
 * objek pengeluaran { title, amount, categoryId }.
 */
export function parseQuickExpense(rawInput: string): ParsedQuickExpense {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { title: '', amount: null, categoryId: null };
  }

  // 1. Ekstrak kategori via hashtag (#makan, #nongkrong, dll.) & hapus dari teks kerja
  let hashtagCategory: CategoryId | null = null;
  const withoutHashtags = trimmed.replace(HASHTAG_REGEX, (fullMatch, tag: string) => {
    const candidate = tag.toLowerCase() as CategoryId;
    if (VALID_CATEGORIES.has(candidate)) {
      hashtagCategory = candidate;
      return ' ';
    }
    return fullMatch;
  });

  // 2. Cari seluruh kandidat nominal beserta skor prioritasnya
  const candidates: AmountCandidate[] = [];
  const regex = new RegExp(AMOUNT_TOKEN_REGEX.source, AMOUNT_TOKEN_REGEX.flags);
  let match: RegExpExecArray | null = regex.exec(withoutHashtags);

  while (match !== null) {
    const fullMatch = match[0];
    const token = match[1];
    const parsed = parseAmountToken(token);

    if (parsed) {
      const leadingOffset = fullMatch.length - token.length;
      const start = match.index + leadingOffset;
      const end = start + token.length;
      candidates.push({
        value: parsed.value,
        start,
        end,
        priority: parsed.priority,
      });
    }

    match = regex.exec(withoutHashtags);
  }

  // Pilih kandidat dengan prioritas tertinggi; jika seri, pilih yang paling kanan (akhir kalimat)
  let bestCandidate: AmountCandidate | null = null;
  for (const candidate of candidates) {
    if (
      !bestCandidate ||
      candidate.priority > bestCandidate.priority ||
      (candidate.priority === bestCandidate.priority &&
        candidate.start > bestCandidate.start)
    ) {
      bestCandidate = candidate;
    }
  }

  // 3. Hapus token nominal terpilih dari teks untuk membentuk judul bersih
  let titleSource = withoutHashtags;
  let amount: number | null = null;

  if (bestCandidate) {
    amount = bestCandidate.value;
    titleSource =
      withoutHashtags.slice(0, bestCandidate.start) +
      ' ' +
      withoutHashtags.slice(bestCandidate.end);
  }

  const title = cleanAndCapitalizeTitle(titleSource);

  // 4. Tentukan kategori: prioritas hashtag, fallback ke kata kunci
  const categoryId = hashtagCategory ?? detectCategoryByKeywords(title || withoutHashtags);

  return {
    title,
    amount,
    categoryId,
  };
}
