# Progress Tracker — Money Tracker

Dokumen ini nyatet **seluruh perjalanan** project ini dari nol, biar gampang di-refer balik kapanpun (terutama kalau lanjut kerja bareng AI lain atau lupa konteks). Update terus tiap ada progress baru.

**Status saat ini:** ✅ Live di production — [duapundi.vercel.app](https://duapundi.vercel.app), repo di [github.com/Mucaru/duapundi](https://github.com/Mucaru/duapundi)

---

## 📐 Fase 0 — Perencanaan Arsitektur

Sebelum coding sama sekali, disepakati dulu:

- **Strategi sync:** local-first (Dexie/IndexedDB jadi source of truth UI), outbox pattern (`sync_queue`) buat push ke Supabase di background
- **Conflict resolution:** Last-Write-Wins berbasis `updated_at` **server-authoritative** (bukan jam client) + tombstone soft-delete (bukan hard delete)
- **Kenapa bukan CRDT/manual-merge:** overkill buat 2 user, append-only case (kasus paling sering) gak butuh itu
- **Desain visual:** clean-trustworthy base + sentuhan warm personal. Font: Fraunces (display) + Plus Jakarta Sans (body)

---

## 🏗️ Fase 1 — Setup Project (Tahap 1-3)

- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- Design tokens custom (`app/globals.css`)
- Dexie schema (`lib/db/schema.ts`) — tabel `users`, `households`, `wallets`, `categories`, `transactions`, `budgets`, `sync_queue`
- Supabase schema + RLS (`supabase/migrations/0001_init.sql`) — household-scoped access
- Serwist PWA (service worker, app shell precaching)
- Icon PWA custom (wallet + koin, brand color) via SVG → rsvg-convert

**Isu yang ketemu & fixed:**
- shadcn CLI gak bisa akses `ui.shadcn.com` di sandbox → komponen dibikin manual
- `tailwindcss-animate` incompatible sama Tailwind v4 → diganti CSS animation native
- Next.js 16 rename `middleware.ts` → `proxy.ts`

---

## 🔐 Fase 2 — Auth + Household (Tahap 4)

- Sign up/in via Supabase Auth (server actions)
- Household create/join lewat `SECURITY DEFINER` RPC (invite code, max 2 anggota)
- Auto-seed kategori & wallet default pas household dibuat

**Bug ditemukan & fixed:**
- 🐛 **useActionState shared antar 2 action** — form "Buat household" diam-diam manggil action "Join household" karena 1 hook `useActionState` dipakai gantian buat 2 fungsi beda. Fix: pisah hook per action. (Kejadian juga di form login/signup dan onboarding.)
- 🐛 Supabase email rate limit kena pas testing berkali-kali — bukan bug, solusi: matiin "Confirm email" pas dev
- 🐛 Error signup terlalu generik, nyusahin debug → dibedah jadi spesifik per error code

---

## 💾 Fase 3 — Local CRUD (Tahap 5.2)

- Outbox pattern: tiap mutation (`createTransactionLocal`, dst) nulis ke Dexie **dan** `sync_queue` dalam 1 transaction atomic
- Quick-add flow: kategori favorit → numpad besar → simpan (target < 10 detik)
- Transaction list reaktif (`useLiveQuery`)

**Bug ditemukan & fixed:**
- 🐛 Sheet gak punya max-height/scroll — konten panjang (numpad) ngedorong tombol close keluar viewport di HP

---

## 🔄 Fase 4 — Sync Engine (Tahap 5.3)

- Push: proses `sync_queue` FIFO, retry + exponential backoff
- Pull: Supabase Realtime subscription + reconcile fetch
- Badge status sync (online/offline/pending/syncing)

**Bug ditemukan & fixed:**
- 🐛 **CRITICAL:** ID transaksi pakai `nanoid()`, padahal kolom Postgres `uuid` — insert SELALU ditolak server, gagal SENYAP. Fix: `crypto.randomUUID()`.
- 🐛 Badge bilang "Menyinkronkan..." padahal gak ada proses jalan — wording gak jujur, di-fix

---

## 🏷️ Fase 5 — Kategori, Filter, PWA Polish (Tahap 5.4-5.6)

- Kategori custom (CRUD, favorit, warna dari palette terkurasi)
- Riwayat + filter (tanggal, kategori)
- Icon PWA real, manifest, apple-touch-icon

---

## 🚀 v1.1 — P0 dari Self-Critique

1. **Edit & hapus transaksi** — fungsi backend udah ada tapi gak ada UI yang manggil
2. **Confirm dialog** — aksi destruktif sebelumnya langsung eksekusi tanpa konfirmasi
3. **PIN lock** — app-level, hash SHA-256, minta ulang tiap app di-resume. Eksplisit: gerbang tampilan, BUKAN enkripsi data
4. **Keluar dari household** — RPC `leave_household()`

**Bug ditemukan & fixed:**
- 🐛 README ada backslash nyangkut di depan tiap backtick — semua code block rusak di GitHub
- 🐛 Login offline nampilin "email/password salah" padahal penyebabnya network gagal total

---

## 🔧 v1.2 — Fix Teknis + Fitur Besar

### Bagian 1: Fix Teknis (post-mortem v1.1)
- Update-operation graceful orphan handling
- Multi-tab leader lock (Web Locks API)
- Sync Log sheet — observability

### Bagian 2: Multi-Wallet
- CRUD wallet, privat (misal Mucaru Store) vs shared
- Wallet picker di quick-add, filter riwayat by wallet

### Bagian 3: Visibilitas Per-User
- Badge "oleh Kamu"/"oleh [nama]", filter by orang, breakdown pengeluaran per orang

### 🔥 Bug Kritis: Data "Hidup Lagi" (Tombstone Gak Propagate)
**Kejadian:** transaksi yang dihapus manual dari Supabase Dashboard muncul lagi di device lain.

**Root cause:** delete yang gagal (row target udah gak ada di server) cuma di-soft-delete **lokal doang**.

**Fix:** insert ulang row itu sebagai tombstone (payload full) kalau update/delete gagal karena row gak ketemu (`PGRST116`).

### 🔍 Audit Sistematis
1. **Reconcile checkpoint** bisa hilang data permanen kalau network kepotong. Fixed.
2. **"At-least-once delivery" bug** — insert sukses tapi response ilang → retry ketabrak unique constraint → stuck permanen. Fixed.
3. **Exponential backoff baseline salah** (`created_at` bukan percobaan terakhir). Fixed via field `last_attempted_at`.

**Tool baru:** Integrity Check — bandingin data lokal vs server.

### 🎨 Redesign UI (Konsolidasi)
- Header 6 elemen → 3 (nama household + Settings Menu + badge sync)
- Filter 4 baris chip → 1 tombol ringkasan
- Balance breakdown collapsible
- **Pagination** — 30 transaksi per halaman

**Bug ditemukan & fixed:**
- 🐛 Filter kategori masih nampilin kategori terhapus (`useHousehold` gak filter `deleted_at`)
- 🐛 Auth 57 detik pas refresh token invalid — fixed, langsung clear session

### 💰 Budget per Kategori
- `lib/db/budgets.ts` (outbox pattern), sync engine extended buat entity `budget`
- `BudgetManagerSheet` — set limit per kategori/bulan, progress bar
- `BudgetWarningBanner` — muncul otomatis kalau ada kategori ≥80% limit

**Gap ditemukan sebelum fitur dibangun:**
- 🐛 Tabel `budgets` dari awal gak punya `deleted_at` & trigger `updated_at` — kelewat pas migration 0001. Fixed via `0008_budgets_deleted_at.sql` SEBELUM ada data beneran (untung ketauan lebih dulu).

**Bug ditemukan & fixed setelah dipakai beneran:**
- 🐛 **"unknown_error" nutupin pesan error asli** — `PostgrestError` dari Supabase itu plain object `{message, code, ...}`, BUKAN instance dari class `Error` JS. Cek `err instanceof Error` gagal buat kasus ini, jatuh ke pesan generik yang gak berguna buat debugging. Fixed: extract `.message` dari object apapun yang punya field itu, gak cuma dari instance Error.
- 🐛 **Budget stuck gagal sync** — 2 kemungkinan akar masalah dibenerin: (1) UI ngizinin `limit_amount = 0` ke-submit (validasi cuma cek non-empty string, `"0"` lolos), padahal constraint Postgres nolak nilai itu selamanya; (2) unique constraint budget itu di kombinasi `(household_id, category_id, month)`, BUKAN di `id` — kalau 2 device nyaris bareng bikin budget kategori+bulan yang sama, insert kedua ketabrak constraint dengan row conflict yang id-nya BEDA, dan logic 23505 kita sebelumnya cuma nyari by `id` jadi gak ketemu apa-apa & nyangkut. Fixed: fallback lookup by composite key, adopsi row server yang asli kalau ketemu.
- 🐛 **Wallet "2 di server, 1 di lokal"** — root cause: `reconcileAll` cuma narik data yang `updated_at`-nya lebih baru dari checkpoint terakhir (biar efisien); row yang entah kenapa kelewat (updated_at-nya lebih lama dari checkpoint yang udah kadung maju) gak akan PERNAH ketarik lagi lewat reconcile biasa manapun. Fixed: `runIntegrityCheck` sekarang **self-healing** — begitu ketemu row yang cuma ada di server, langsung fetch & merge saat itu juga, gak peduli checkpoint sama sekali.

**Polish UX (BudgetManagerSheet):**
- Kartu ringkasan "Total budget bulan ini" di atas (total limit vs total terpakai semua kategori)
- Kategori diurutin: yang udah ada limit & paling mendesak persentasenya duluan, yang belum ada limit di bawah
- Label bulan format Indonesia ("Agustus 2026", bukan "2026-08")
- Nampilin "Sisa Rp X" (bukan cuma rasio terpakai/limit)
- Tombol back (bukan cuma tutup sheet) pas lagi di form edit limit

---

### 📤 Export CSV
- `lib/db/transactions.ts`: `listTransactions` di-upgrade jadi shared filter function (dipakai bareng `TransactionList` UI dan CSV export) — satu sumber kebenaran filter, biar hasil export selalu match persis sama yang lagi ditampilkan di layar
- `lib/export/csv.ts`: konversi transaksi → CSV (RFC 4180 escaping, BOM buat compat Excel), trigger download via Blob
- Tombol "Export CSV" di dalam `TransactionFilterSheet` — **flexible ngikutin filter aktif** (tanggal/kategori/orang/dompet), bukan selalu export semua data
- **Efisiensi:** query CSV 100% dari Dexie lokal, NOL hit ke Supabase — export gak pernah nyentuh database server sama sekali, seberapa sering pun dipencet

## 🐛 Round Bugfix Lanjutan (setelah budget fitur dipakai beneran)

- 🐛 **Wallet un-archive belum ada** — user gak sengaja archive 1 dari 2 wallet, gak ada cara balikin. Fixed: `setWalletArchivedLocal(id, archived)` generik dua arah + toggle "Tampilkan yang diarsipkan" di UI.
- 🐛 **Migration 0008 belum dijalankan** menyebabkan error "Could not find the 'deleted_at' column" — bukan bug kode, tapi migration yang kelewat dijalankan di Supabase. Jadi pelajaran: **selalu cross-check migration baru beneran udah dieksekusi**, apalagi kalau ada perubahan schema kolom (bukan cuma data).
- ℹ️ **Budget "Rp100rb muncul sendiri" — bukan bug.** Itu jejak local-first architecture: percobaan set limit SEBELUM migration 0008 dijalankan udah kadung ke-optimistic-write ke Dexie lokal duluan sebelum push-nya gagal (kolom belum ada). Setelah migration jalan, item itu di-retry otomatis dan akhirnya beneran sukses sync.

---

## 🎨 UX Upgrade Round

### Balance Card Ngikutin Filter
- `BalanceCard` sebelumnya selalu hardcode "bulan ini" — sekarang nerima filter aktif (tanggal/kategori/orang/dompet) yang sama kayak `TransactionList`, angka saldo/pemasukan/pengeluaran selalu match sama riwayat yang ditampilkan
- Query tetap efisien: pakai `listTransactions` shared function (index `household_id` di Dexie), 100% lokal, gak ada tambahan hit ke Supabase sama sekali
- Streak sengaja TETEP gak ikut filter (konsepnya "rekor pencatatan harian" absolut, gak masuk akal kalau difilter kategori tertentu)

### Input Transaksi Massal (Bulk Add)
- `BulkAddSheet` — tombol `ListPlus` baru di header, buka form multi-baris (tipe, kategori, nominal, catatan per baris), tambah/hapus baris bebas
- Simpan semua transaksi valid dalam 1 tap, ditulis sequential ke `createTransactionLocal` (tetap murni operasi lokal, gak ada round-trip network di titik ini)

### Sistem Tema (termasuk Glassmorphism)
- 5 tema: **Klasik** (default), **Glass** (glassmorphism — card blur + gradient background), **Pink**, **Natal**, **Summer**
- CSS custom properties di-override per `[data-theme="X"]` di `globals.css`, disimpan localStorage, diterapkan via `document.documentElement.dataset.theme`
- `useTheme` hook pakai lazy initial state (bukan `useEffect`+`setState`) — pola yang sama kayak fix sebelumnya
- `ThemePickerSheet` — grid swatch, akses dari menu Pengaturan → "Tema tampilan". Ganti tema gak ngaruh ke data sama sekali (murni visual, client-side only)

**Bug ditemukan & fixed setelah dicoba:**
- 🐛 **Status bar HP gak ikut tema** — `<meta name="theme-color">` cuma di-set statis sekali via Next.js viewport export, gak update pas user ganti tema di runtime. Fixed: `applyTheme()` sekarang juga update meta tag itu langsung, per tema punya `statusBarColor` sendiri.
- 🐛 **Tema Glass gak "kaca" beneran** — `<main>` masih ngecat solid `--background` di atas gradient body-nya, nutupin efek blur sama sekali (padahal card-nya udah translucent). Fixed: `<main>` transparan khusus pas tema glass aktif, biar gradient tembus di belakang card yang blur.

### Karakter Maskot per Tema
- `ThemeMascot` — SVG flat illustration kecil, beda tiap tema (sprout buat Klasik, kristal es buat Glass, sakura buat Pink, pohon natal kecil buat Natal, orang santai + payung pantai buat Summer)
- Ditaruh di pojok kanan atas `BalanceCard`, semi-transparan, gak ganggu keterbacaan angka

### Bulk Add — Redesign (versi awal dirasa susah)
- Versi pertama (form grid multi-baris sekaligus) dirasa ribet — diganti pola **"quick-add yang diulang"**: kategori → numpad → tap "Tambah ke antrian" → otomatis reset buat entry berikutnya, chip antrian keliatan di atas (bisa di-tap buat hapus), baru "Simpan semua" di akhir
- Lebih familiar karena gerakannya identik sama quick-add biasa yang udah dikenal, cuma diulang beberapa kali sebelum commit

### Micro-interactions
- Card masuk dengan fade+slide halus pas render (`animate-enter`, dipakai di `theme-card-shell`)
- Angka saldo utama re-animate ("pop" halus) tiap kali berubah (misal ganti filter) — `animate-number`
- `tap-feedback` class: semua tombol (`Button` component + beberapa custom button kunci) sekarang ada scale-down halus pas ditekan, bukan cuma perubahan warna doang
- Semua animasi otomatis nonaktif kalau user punya `prefers-reduced-motion` aktif di device

### 🎨 Rombak Total UI/UX (v2) — nav bawah, maskot Koin, responsif
- **Navigasi baru**: 4 tab (Beranda · Riwayat · Statistik · Akun) + tombol "+" menonjol di tengah nav bawah (HP & tablet). Desktop (≥1024px) pindah jadi sidebar kiri + layout 2 kolom. Sheet jadi dialog tengah di tablet/desktop.
- **Maskot "Koin"** (`components/mascot/mascot.tsx`): koin bulet gaya stiker, SVG murni + CSS var (ikut tema). Idle: napas, kedip, mata ngikutin kursor/jari (rAF, tanpa re-render). Tap: reaksi acak (loncat/muter/gepeng/dadah) + gelembung omongan + partikel; 6x tap cepat = pusing. Mood otomatis (senang/santai/cemas/ngantuk/pesta) dari saldo, budget, & jam. `cheerMascot()` → pesta tiap transaksi kesimpen. Aksesoris per tema (kecambah, topi tidur, kubus es, pita, topi santa, kacamata).
- **Beranda**: kartu saldo + pilihan periode, rasio pengeluaran/pemasukan, streak, insight (hari ini, rata-rata/hari, terbesar), "Paling boros", transaksi terakhir.
- **Riwayat**: pencarian (catatan/kategori/nominal), chip periode, chip filter aktif yang bisa dihapus, total per hari, skeleton loading.
- **Statistik**: total + perbandingan periode yang adil (s/d tanggal yang sama bulan lalu), grafik harian (tap/hover), ranking per kategori, per orang, progres budget.
- **Akun**: pengaturan jadi halaman (bukan menu sheet), pemilih tema pakai preview ASLI tiap tema.
- **Form transaksi**: grid kategori (bukan scroll samping), pilih tanggal (Hari ini / Kemarin / lainnya), numpad berwarna sesuai tipe.

### 🐱 Maskot: Cemong si kucing belang tiga (ganti Koin)
- **Konsep**: satu catatan = satu ikan. Belum nyatet hari ini → Cemong laper (bawa mangkok kosong); tiap nyimpen → ikan jatuh, dikunyah, pesta. Pipinya makin gembul sesuai jumlah catatan hari itu.
- **Hidup**: napas, kedip, kuping & hidung gerak, badan condong ke arah jari/kursor, sesekali garuk/ngunyah/dadah sendiri. Tap = ngobrol, tekan-tahan = dielus, tap beruntun = pusing.
- **Kartu streak** di Beranda (`streak-card.tsx`): 7 hari terakhir, target berikutnya (3/7/14/30/…), tombol Catat kalau hari ini kosong. Logika di `lib/streak.ts`.
- **MascotPeek**: nyatet dari tab lain / pas halaman ke-scroll → Cemong nongol dari balik nav.
- **Tetap ringan**: SVG + CSS (transform/opacity), tanpa library/gambar baru, animasi di-pause kalau di luar layar, hormat `prefers-reduced-motion`.

**Bug tema yang di-fix (v2):**
- 🐛 Font Fraunces/Jakarta ke-hapus dari layout → semua judul jatuh ke font sistem. Dipasang lagi via `next/font`.
- 🐛 Tiap komponen punya state tema sendiri → maskot di kartu gak ikut ganti pas tema dipilih. Sekarang 1 store (`useSyncExternalStore`), sinkron juga antar-tab.
- 🐛 Flash tema Klasik sebelum tema pilihan ke-apply, dan halaman login/PIN gak pernah kena tema. Fixed pakai boot script blocking di `<head>`.
- 🐛 Overlay sheet/dialog pakai `bg-ink/40` → di tema gelap jadi putih. Sekarang token `--overlay`.
- 🐛 Sheet di tema Glass tembus pandang tanpa blur (teks numpuk). Sekarang kaca beneran.
- ✨ Tema baru **Malam** (dark mode), status bar ikut warna background.

**Bug lain:** tanggal transaksi pakai `toISOString()` (UTC) → di WIB nyatet jam 00:00–07:00 kecatat kemarin. Diganti `localISODate()`.

**Performa:** cuma tab aktif yang dirender; query periode di beranda 1x dibagi ke semua kartu; lookup kategori pakai Map; blur Glass gak dipasang per baris; maskot preview diem (`is-still`); xlsx tetap lazy-load. Diukur di dev: 60fps, 0 long task.

---

## 🌐 Deploy

- GitHub: [github.com/Mucaru/duapundi](https://github.com/Mucaru/duapundi)
- Vercel: **duapundi.vercel.app**

---

## 📋 Backlog Belum Dikerjain

- [x] ~~Budget per kategori + indikator mendekati limit~~ ✅
- [x] ~~Export CSV~~ ✅
- [ ] Unit test sync engine
- [ ] Grafik/insight (Recharts udah ke-install, belum dipakai)
- [ ] Shared expense / split bill
- [ ] Recurring transaction
- [ ] Foto struk
- [ ] Reminder harian
- [ ] Splash screen iOS custom
- [ ] RLS edge case: user keluar household tapi masih ada pending sync_queue item

---

## 🧠 Prinsip & Pelajaran Penting (biar gak keulang)

1. **`useActionState` gak boleh di-share antar action berbeda** yang di-toggle dinamis — pisah hook per action.
2. **ID ke kolom Postgres `uuid` HARUS `crypto.randomUUID()`**, bukan `nanoid()`.
3. **Jangan pernah edit/hapus data langsung dari Supabase Dashboard** — sistem sync bergantung penuh pada tombstone dari app.
4. **Checkpoint reconcile harus pakai timestamp server**, jangan maju kalau ada request gagal.
5. **Operasi network yang di-retry harus idempotent** — unique violation = anggap sukses, bukan stuck selamanya.
6. **`useEffect` + `setState` buat reset state pas prop berubah itu anti-pattern** — pakai "derived state saat render".
7. **Tiap tabel baru HARUS punya `deleted_at` + trigger `updated_at` dari awal** — kelupaan di `budgets`, untung ketauan sebelum ada data beneran.
8. **`PostgrestError` dari Supabase BUKAN instance dari `Error` JS** — jangan cek `err instanceof Error` doang buat extract pesan, atau bakal jatuh ke "unknown_error" generik dan kehilangan detail yang sebenernya paling penting.
9. **Unique constraint yang bukan di kolom `id`** (misal budget: `household_id+category_id+month`) butuh handling 23505 yang beda — lookup by `id` gak bakal nemu row yang conflict, karena row conflict itu punya `id` yang beda. Perlu fallback lookup by composite key.
10. **Reconcile berbasis checkpoint (`updated_at > lastSync`) punya blind spot**: row yang timestamp-nya lebih lama dari checkpoint yang udah kadung maju gak akan PERNAH ketarik lagi. Butuh mekanisme "full check" terpisah yang gak peduli checkpoint (integrity check) buat jaga-jaga.

## 🔄 Wallet-as-Account + Export Excel + Filter Rapi

### Wallet → Konsep "Akun Aktif"
Masalah dilaporkan: sering salah masukin transaksi ke dompet yang salah karena tiap input harus pilih dompet manual.

- **Konsep baru:** wallet berperilaku kayak akun bank — ada 1 "akun aktif" (localStorage, per household, gak disync karena tiap user bisa beda akun aktifnya)
- `WalletSwitcher` — chip di header, tap buat ganti akun aktif
- `QuickAddSheet` & `BulkAddSheet`: wallet picker **dihapus total**, transaksi baru otomatis masuk ke akun aktif
- Riwayat, balance card, export — semua otomatis scoped ke akun aktif, gak ada lagi campur data lintas dompet tanpa sengaja

### Export CSV → Excel (.xlsx)
- Ganti dari CSV mentah ke `.xlsx` asli pakai **SheetJS** (`xlsx` package) — header bold, lebar kolom pas, format Rupiah beneran di kolom nominal, rekap total di baris akhir
- **Lazy-loaded** via dynamic `import()` — chunk `xlsx` (411KB) terpisah dari main bundle (142KB), cuma ke-download pas tombol export beneran ditekan. Dikonfirmasi lewat inspeksi `.next/static/chunks`.

### Filter Dirapiin
- Row wallet filter dihapus (udah jadi konsep akun aktif, redundan)
- Restrukturisasi pakai section label ("Periode", "Dicatat oleh", "Kategori") + komponen `Chip` reusable

## 🌴 Liburan + App Lebih Ringan

- Tab **Liburan**: itinerary per hari, budget, daftar bawaan. Pengeluaran masuk ke `transactions` biasa, item trip cuma nyimpen `transaction_id`.
- `day_index` (bukan tanggal), jadi geser tanggal trip gak ngerusak rencana.
- ⚠️ **Wajib jalanin `0009_trips.sql`** biar liburan sinkron antar device. Sebelum itu data aman di device & kekirim otomatis nanti; transaksi gak keganggu (channel realtime & checkpoint terpisah).
- 🐛 Merge data server sekarang per batch + per halaman (dulu satu-satu & berhenti di 1.000 baris).
- 🐛 Update gak boleh nyalip create yang belum sukses, dulu bikin data lokal ikut ditombstone.
- Akun pindah ke avatar kiri atas di HP.

## 🔁 Rutin, Tabungan, Patungan, Pengingat

- ⚠️ **Wajib jalanin `0010_rutin_tabungan_patungan_pengingat.sql`**. Sebelum itu datanya nunggu di device, transaksi gak keganggu.
- **Rutin**: dibikin di device pas app dibuka (`runRecurring`), termasuk yang kelewat. ID-nya UUID v5 dari aturan + periode, jadi dua device gak dobel & yang dihapus gak balik. Gak dihitung streak.
- **Tabungan liburan**: `trip_savings`, cuma penanda, saldo gak berubah.
- **Patungan**: pakai `is_shared` + `split_with` di transaksi; yang bayar = `user_id`, yang nyatet = `edited_by_user_id`. Pelunasan di `settlements`.
- **Pengingat**: Web Push lewat Vercel Cron `/api/cron/reminder` (12:00 UTC = 19:00 WIB). Env Vercel: `VAPID_PRIVATE_KEY`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`.
- Cemong jalan-jalan di semua tab & desktop; maskot di kartu ngilang selama dia jalan.
