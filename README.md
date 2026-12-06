# Dompet Recap

Aplikasi pelacak pengeluaran harian multi-user bergaya **Playful Bento & Soft Neo-Brutalism** yang dibangun dengan React 19, TypeScript, Tailwind CSS v4, dan Supabase (Auth + PostgreSQL RLS). Dirancang untuk pencatatan transaksi super cepat, analisis batas belanja harian yang cerdas, hingga ekspor kartu recap 9:16 siap unggah ke Instagram Story.

---

## Fitur Utama

- **Smart Quick-Add Parser (`src/utils/quickAddParser.ts`)**
  - Catat pengeluaran dalam 1 baris teks (contoh: `kopi susu 25k #nongkrong`, `sewa kos 1.5jt #lainnya`, `bensin pertamax 50rb`, `ayam geprek level 3 18000`) dengan **live preview chips** untuk Judul, Nominal Rp, dan Kategori sebelum menekan `Enter`.
  - Mendukung format angka Indonesia (`25k`, `25rb`, `25.000`, `25,000`, `1.5jt`, `1,5juta`, `Rp 45.000`), disambiguasi angka kecil (`kopi 2 35k`), override kategori via `#hashtag` (*case-insensitive*), serta *auto-detect* kategori lewat kata kunci.
- **Daily Safe-to-Spend & Burn Rate Analytics (`src/hooks/useBudgetAnalytics.ts`)**
  - Satu *centralized hook* berbasis `useMemo` yang menyatukan seluruh agregasi pengeluaran, `categoryBreakdown`, dan statistik waktu periode (bulanan `YYYY-MM` maupun mingguan ISO `YYYY-Www`).
  - Menghitung **Batas Aman / Hari (`dailySafeToSpend`)** berdasarkan sisa saldo & sisa hari periode aktif, serta mendeteksi **Burn Rate / Pace Jajan** (`isSpendingTooFast` bila pemakaian `> 25%` dan kecepatan `>= 1.25x` dari jadwal).
  - Warna progress bar, status badge, dan komentar dompet tersinkron penuh pada 4 tier (`< 40%` Mode Sultan, `40–75%` Masih Aman, `75–95%` Mulai Waspada, `> 95%` Mode Bertahan Hidup).
- **IG Story Recap Generator (9:16 High-Res PNG)**
  - Dua tema bersih siap unggah: **Struk Kasir** (kertas thermal monospace `Space Mono` dengan tepian gerigi & barcode) dan **Clean Chart** (dark slate dengan thin-ring donut chart).
  - Mendukung **Mode Privasi (`Sensor Nominal Rp`)** untuk menyamarkan saldo menjadi `Rp ••••••` di seluruh dashboard maupun hasil unduhan PNG (`pixelRatio: 3`).
- **Multi-User Isolation via Supabase Auth & PostgreSQL RLS**
  - Registrasi & login email/password dengan profil terkelola otomatis lewat trigger PostgreSQL `public.handle_new_user()`.
  - Seluruh data periode, pemasukan/top-up, dan transaksi terisolasi per akun menggunakan **Row Level Security (`auth.uid()`)**.
- **Full CRUD, Optimistic UI, Pencarian & Undo Toast**
  - Tambah, edit (termasuk pemindahan otomatis `period_id` saat tanggal berubah periode), dan hapus transaksi/pemasukan dengan **Optimistic UI + rollback otomatis** saat request gagal.
  - **Undo Toast** 5 detik bergaya Soft Neo-Brutalism untuk memulihkan transaksi atau entri pemasukan yang baru dihapus kembali ke PostgreSQL.
  - Pencarian real-time berdasarkan judul transaksi (*case-insensitive*) + filter pill kategori horizontal dengan tombol reset cepat.
- **Progressive Web App (PWA) & Backup JSON**
  - Dilengkapi `manifest.webmanifest`, ikon Home Screen iOS & Android (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `favicon.svg`), serta Service Worker ringan (`public/sw.js`) untuk caching *app shell* tanpa mengganggu request API Supabase.
  - Ekspor & impor cadangan data periode dalam format JSON (`v1` & `v2`).

---

## Tech Stack & Arsitektur Sistem

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend & UI** | React 19, TypeScript, Tailwind CSS v4, Lucide React |
| **Build & Quality** | Vite 8, TypeScript (`tsc -b`), Oxlint |
| **Backend & Database** | Supabase Auth, PostgreSQL (RLS + Triggers + CHECK Constraints) |
| **Export Media** | `html-to-image` (PNG 9:16 `pixelRatio: 3`) |
| **PWA** | Web App Manifest + Custom App-Shell Service Worker |

### Struktur Direktori Utama

```text
dompet-recap/
├── public/
│   ├── manifest.webmanifest      # Konfigurasi PWA (standalone, theme #F8F5EE)
│   ├── sw.js                     # Service Worker app-shell (bypass *.supabase.co)
│   ├── favicon.svg               # Ikon SVG wordmark "D" Soft Neo-Brutalism
│   ├── icon-192.png              # Ikon PWA Android 192x192
│   ├── icon-512.png              # Ikon PWA Android/Splash 512x512
│   └── apple-touch-icon.png      # Ikon Home Screen iOS 180x180
├── supabase/
│   └── schema.sql                # Skema tabel, indeks, trigger, & RLS produksi
└── src/
    ├── lib/supabase.ts           # Inisialisasi client Supabase & diagnostik env
    ├── services/
    │   └── financeRepository.ts  # Layer query CRUD PostgreSQL & validasi input
    ├── hooks/
    │   ├── useAuth.ts            # Manajemen sesi Supabase Auth & profil user
    │   ├── useExpenseStore.ts    # State periode, Optimistic UI, rollback, & Undo
    │   └── useBudgetAnalytics.ts # Centralized analytics (safe-to-spend & burn rate)
    ├── utils/
    │   ├── quickAddParser.ts     # Pure parser teks pengeluaran 1 baris
    │   ├── format.ts             # Formatter Rupiah, tanggal, & ISO week
    │   └── storage.ts            # Fallback lokal & validator backup JSON
    ├── constants/categories.ts   # Palet kategori & threshold status dompet
    └── components/
        ├── AuthScreen.tsx        # Halaman login & daftar akun
        ├── BudgetHeroCard.tsx    # Ringkasan saldo, progress bar, & metrik pace
        ├── QuickAddExpenseForm.tsx # Quick Add 1 baris + form detail manual
        ├── SpendingDonutChart.tsx # Thin-ring donut chart & switcher periode
        ├── TransactionHistory.tsx # Pencarian, filter kategori, & modal edit
        ├── BudgetEditModal.tsx   # Top-up pemasukan, target budget, & backup JSON
        ├── StoryRecapModal.tsx   # Preview & ekspor PNG IG Story 9:16
        ├── UndoToast.tsx         # Notifikasi Undo 5 detik dengan countdown bar
        └── recap/                # Tema Struk Kasir & Clean Chart
```

---

## Skema Database & Kebijakan Keamanan RLS

Skema lengkap tersedia di [`supabase/schema.sql`](supabase/schema.sql) dengan 4 tabel relasional utama:

1. **`public.profiles`**
   - Kolom: `id` (`UUID PK -> auth.users.id`), `email`, `full_name` (1–80 karakter), `created_at`.
   - Diisi otomatis oleh trigger `on_auth_user_created` (`public.handle_new_user()` bertipe `SECURITY DEFINER` dengan `SET search_path = ''` dan hak eksekusi dicabut dari `PUBLIC`, `anon`, `authenticated`).
2. **`public.budget_periods`**
   - Kolom: `id` (`UUID PK`), `user_id` (`FK -> profiles.id`), `period_key` (`YYYY-MM` atau `YYYY-Www`), `period_type` (`monthly` | `weekly`), `created_at`.
   - Constraint unik komposit `UNIQUE (user_id, period_key)`.
3. **`public.income_entries`**
   - Kolom: `id` (`UUID PK`), `period_id` (`FK -> budget_periods.id ON DELETE CASCADE`), `title` (1–120 karakter), `amount` (`BIGINT > 0` s.d. `1e12`), `date` (`YYYY-MM-DD`), `created_at`.
4. **`public.transactions`**
   - Kolom: `id` (`UUID PK`), `period_id` (`FK -> budget_periods.id ON DELETE CASCADE`), `title` (1–120 karakter), `amount` (`BIGINT > 0` s.d. `1e12`), `category_id` (`makan` | `nongkrong` | `transport` | `belanja` | `hiburan` | `lainnya`), `date` (`YYYY-MM-DD`), `created_at`.

### Kebijakan Row Level Security (RLS)

- Seluruh akses role `anon` ke tabel bisnis dicabut (`REVOKE ALL ... FROM anon`).
- Role `authenticated` hanya diberi akses ke baris miliknya sendiri:
  - `profiles`: `SELECT` & `UPDATE` dengan `auth.uid() = id`.
  - `budget_periods`: `FOR ALL` dengan `auth.uid() = user_id` (`USING` & `WITH CHECK`).
  - `income_entries` & `transactions`: `FOR ALL` memverifikasi kepemilikan `period_id` melalui subquery `EXISTS` terhadap `public.budget_periods` (`bp.user_id = auth.uid()`), sehingga perpindahan `period_id` lintas akun ditolak di level database.

---

## Panduan Instalasi & Setup Lokal

### 1. Prasyarat
- Node.js `>= 20` & npm
- Proyek [Supabase](https://supabase.com) aktif

### 2. Clone & Install Dependensi

```bash
git clone <url-repositori-anda>
cd dompet-recap
npm install
```

### 3. Setup Database Supabase
1. Buka **Supabase Dashboard → SQL Editor**.
2. Salin dan jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
3. Pastikan provider **Email** aktif di **Authentication → Providers**.

### 4. Konfigurasi `.env.local`
Buat file `.env.local` di root proyek (mengacu pada [`.env.example`](.env.example)):

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<sb_publishable_... atau legacy JWT eyJ...>
```

> Mendukung format publishable key Supabase terbaru (`sb_publishable_...`) maupun anon JWT (`eyJ...`).

### 5. Jalankan Aplikasi

```bash
# Development server (Vite HMR)
npm run dev

# Build produksi (TypeScript check + Vite bundle)
npm run build

# Linting (Oxlint)
npm run lint

# Preview hasil build produksi secara lokal
npm run preview
```

### Catatan Deploy (Vercel)
- Tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` pada **Project Settings → Environment Variables** (pastikan aktif untuk **Production** dan **Preview**).
- Karena Vite menyematkan variabel `VITE_*` saat *build time*, lakukan **Redeploy** setelah menambah atau mengubah Environment Variables.
