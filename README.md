# Dompet Recap

Aplikasi pelacak pengeluaran harian multi-user bergaya **Playful Bento & Soft Neo-Brutalism** yang dibangun dengan React 19, TypeScript, Tailwind CSS v4, dan Supabase (Auth + PostgreSQL RLS). Dirancang untuk pencatatan transaksi super cepat, analisis batas belanja harian yang cerdas, hingga ekspor kartu recap 9:16 siap unggah ke Instagram Story.

---

## Preview Tampilan

Tampilan antarmuka mobile-first **Dompet Recap** (`393×852`, Retina 2x):

| Dashboard, Safe-to-Spend & Pace Jajan | Smart Quick-Add & Live Preview Chips |
| :---: | :---: |
| <img src="./docs/screenshots/01-dashboard.png" width="240" alt="Dashboard BudgetHeroCard, Batas Aman Jajan per Hari, dan indikator Pace Jajan" /> | <img src="./docs/screenshots/02-quick-add.png" width="240" alt="Smart Quick-Add dengan live preview chips judul, nominal, dan kategori" /> |
| **Ringkasan saldo real-time**, status dompet, *Batas Aman / Hari*, dan pemantau *Pace Jajan*. | **Input 1 baris** dengan deteksi nominal, `#hashtag`, dan *live preview chips* sebelum disimpan. |

| Pencarian, Filter Kategori & Riwayat | Preview IG Story Recap (9:16) |
| :---: | :---: |
| <img src="./docs/screenshots/03-history-filter.png" width="240" alt="Riwayat transaksi dengan kotak pencarian, filter pill kategori, dan tombol edit" /> | <img src="./docs/screenshots/04-ig-recap.png" width="240" alt="Modal preview IG Story Recap bertema Struk Kasir siap unduh" /> |
| **Riwayat transaksi** dengan pencarian cepat, filter pill kategori, serta tombol Edit & Hapus. | **Kartu Struk Kasir & Clean Chart 9:16** siap ekspor PNG resolusi tinggi (`pixelRatio: 3`). |

---

## Panduan Penggunaan & Fitur Utama

### 1. Registrasi & Pengaturan Budget / Pemasukan Periode (`Safe-to-Spend` & `Burn Rate`)

1. **Daftar atau Masuk Akun**: Buka aplikasi, pilih tab **Daftar Akun Baru**, isi **Nama Lengkap**, **Email**, dan **Password** (minimal 6 karakter), lalu klik **Buat Akun Baru**. Profil dibuat otomatis di PostgreSQL melalui trigger `public.handle_new_user()` dan seluruh data terisolasi per akun via **Row Level Security (`auth.uid()`)**.
2. **Atur Mode Periode & Tambah Saldo**:
   - Pada kartu utama (`BudgetHeroCard`), klik **Isi Saldo / Top-Up** (atau tautan **Jatah: Rp ...** jika saldo sudah terisi) untuk membuka modal **Dompet & Periode**.
   - Pilih mode anggaran **Bulanan** (`YYYY-MM`) atau **Mingguan** (ISO week `YYYY-Www`).
   - Pada tab **Top-Up / Masuk**, masukkan nominal pemasukan (misal `1.500.000`), beri keterangan (misal `Budget Awal`, `Gaji`, atau `Bonus`), lalu klik **Tambah ke Saldo Periode Ini**. Kamu dapat menambahkan lebih dari satu pemasukan/top-up dalam satu periode.
   - Gunakan tab **Target & Backup** bila ingin langsung mengganti total target budget dengan preset cepat atau mengekspor/mengimpor cadangan data JSON (`v1` & `v2`).
3. **Pantau `Safe-to-Spend` & `Burn Rate` (`src/hooks/useBudgetAnalytics.ts`)**:
   - **Batas Aman / Hari (`dailySafeToSpend`)**: Menghitung jatah maksimal harian secara otomatis dari sisa saldo dibagi sisa hari periode aktif.
   - **Pace Jajan (`burnRateMultiplier`)**: Membandingkan rasio pengeluaran terhadap persentase waktu berjalan. Bila pemakaian sudah `> 25%` dan laju belanja `>= 1.25x` lebih cepat dari jadwal, indikator berubah menjadi peringatan aktif (*Pace Nx lebih cepat dari jadwal*).
   - **Status Dompet 4 Tier**: Warna progress bar, badge status, dan komentar dompet tersinkron otomatis pada 4 level: `< 40%` **Mode Sultan**, `40–75%` **Masih Aman**, `75–95%` **Mulai Waspada**, dan `> 95%` **Mode Bertahan Hidup**.

### 2. Pencatatan Cepat dengan Smart Quick-Add (`src/utils/quickAddParser.ts`)

1. Pada kartu **Catat Pengeluaran Baru**, ketik transaksi dalam **1 baris** di kolom **Quick Add (1 Baris)** — misalnya: `kopi susu 25k #nongkrong`.
2. Sebelum menekan `Enter` atau tombol **Simpan**, periksa **live preview chips** di bawah input yang menampilkan hasil parsing **Judul**, **Nominal (Rp)**, dan **Kategori** secara real-time.
3. Jika ingin menyesuaikan tanggal atau detail lainnya sebelum disimpan, klik **Isi ke Form** untuk memindahkan hasil parsing ke form detail manual.

**Contoh format input yang didukung Smart Quick-Add:**

| Contoh Input | Hasil Judul | Nominal | Kategori Terdeteksi | Mekanisme Parser |
| :--- | :--- | :--- | :--- | :--- |
| `kopi susu 25k #nongkrong` | `Kopi susu` | `Rp 25.000` | Kopi & Nongkrong | Suffix `k` + override `#hashtag` (*case-insensitive*) |
| `bensin pertamax 50rb` | `Bensin pertamax` | `Rp 50.000` | Transport | Suffix `rb` + *auto-detect* kata kunci (`bensin`, `pertamax`) |
| `sewa kos 1.5jt #lainnya` | `Sewa kos` | `Rp 1.500.000` | Lainnya | Desimal jutaan (`1.5jt` / `1,5juta`) + `#lainnya` |
| `nasi padang Rp 22.000` | `Nasi padang` | `Rp 22.000` | Makan & Minum | Format Rupiah titik/koma + *auto-detect* (`nasi`) |
| `ayam geprek level 3 18000` | `Ayam geprek level 3` | `Rp 18.000` | Makan & Minum | Disambiguasi angka kecil (`level 3`, `kopi 2 35k`) |
| `beli sabun & galon 38k` | `Beli sabun & galon` | `Rp 38.000` | Belanja | *Auto-detect* kata kunci (`sabun`, `galon`) |
| `nonton bioskop 45k` | `Nonton bioskop` | `Rp 45.000` | Tagihan & Hiburan | *Auto-detect* kata kunci (`nonton`, `bioskop`) |

> Daftar `#hashtag` valid: `#makan`, `#nongkrong`, `#transport`, `#belanja`, `#hiburan`, dan `#lainnya`.

### 3. Pencarian, Filter Kategori, Edit Transaksi & Undo Toast 5 Detik

1. **Pencarian & Filter Cepat**:
   - Di kartu **Riwayat Pengeluaran**, ketik kata kunci pada kotak pencarian (*case-insensitive*, misal `kopi` atau `bensin`) untuk menyaring daftar transaksi secara real-time.
   - Klik **filter pill kategori** horizontal (`Semua`, `Makan`, `Nongkrong`, `Transport`, `Belanja`, `Hiburan`, `Lainnya`) yang dilengkapi jumlah item cocok. Klik **Reset Filter** untuk mengembalikan tampilan penuh.
2. **Edit Transaksi**:
   - Klik tombol **Edit** (ikon pensil) pada baris transaksi untuk membuka modal edit.
   - Kamu dapat mengubah **Keterangan**, **Nominal**, **Kategori**, maupun **Tanggal**. Jika tanggal dipindahkan ke bulan/minggu lain, aplikasi otomatis memindahkan `period_id` transaksi tersebut ke periode tujuan di PostgreSQL.
3. **Hapus dengan Optimistic UI & Undo Toast 5 Detik**:
   - Klik tombol **Hapus** (ikon tempat sampah) lalu konfirmasi **Hapus**. UI diperbarui seketika (*Optimistic UI*) dengan *rollback* otomatis apabila request ke server gagal.
   - **Undo Toast** bergaya Soft Neo-Brutalism muncul selama **5 detik** dengan *countdown bar* di bagian bawah layar. Klik **Urungkan (Undo)** sebelum waktu habis untuk memulihkan transaksi atau entri pemasukan yang baru dihapus kembali ke PostgreSQL.

### 4. Export IG Story Recap & Install ke Home Screen (PWA)

#### A. Export Kartu Recap 9:16 untuk Instagram Story
1. Klik tombol **Bikin Recap IG Story** pada kartu budget (atau tombol ikon ✨ di header / **Share Chart ke Story** di kartu grafik).
2. Pilih salah satu dari **2 tema siap unggah**:
   - **Struk Kasir**: Desain kertas thermal monospace (`Space Mono`) dengan tepian gerigi atas-bawah, rincian persentase per kategori, total transaksi, dan barcode.
   - **Clean Chart**: Kartu dark slate modern dengan *thin-ring donut chart* proporsi pengeluaran.
3. Aktifkan saklar **Sensor Nominal Rp** (*Mode Privasi*) bila ingin menyamarkan seluruh angka Rupiah menjadi `Rp ••••••` namun tetap menampilkan persentase kategori.
4. Klik **Download PNG** untuk mengunduh gambar 9:16 beresolusi tinggi (`pixelRatio: 3`, tajam di Instagram Story).

#### B. Install ke Home Screen (PWA)
Dompet Recap dilengkapi `manifest.webmanifest`, ikon Home Screen khusus (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `favicon.svg`), serta Service Worker *app-shell* ringan (`public/sw.js`) yang otomatis melewati (*bypass*) request API Supabase agar data selalu sinkron.

- **iOS (Safari)**:
  1. Buka URL aplikasi **Dompet Recap** di **Safari**.
  2. Ketuk tombol **Share** (ikon kotak dengan panah ke atas di bilah bawah).
  3. Gulir ke bawah lalu pilih **Add to Home Screen** (*Tambahkan ke Layar Utama*).
  4. Ketuk **Add** (*Tambah*) — ikon **Dompet Recap** akan muncul di Home Screen dan berjalan dalam mode layar penuh (*standalone*).
- **Android (Chrome)**:
  1. Buka URL aplikasi **Dompet Recap** di **Google Chrome**.
  2. Ketuk menu titik tiga (**⋮**) di pojok kanan atas (atau ketuk banner install bila muncul).
  3. Pilih **Add to Home screen** / **Install app** (*Tambahkan ke layar utama* / *Instal aplikasi*).
  4. Konfirmasi **Install** — aplikasi langsung terpasang di laci aplikasi & Home Screen.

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
├── docs/
│   └── screenshots/              # Screenshot UI mobile (393x852 @2x) untuk dokumentasi
│       ├── 01-dashboard.png
│       ├── 02-quick-add.png
│       ├── 03-history-filter.png
│       └── 04-ig-recap.png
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
