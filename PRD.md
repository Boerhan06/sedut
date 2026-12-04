# PRD — Sedut Lelang (Agregator & Scraper Lelang Indonesia)

**Versi:** 1.0  
**Tanggal:** 2026-12-05  
**Workspace:** `d:\Projek\2026\Sedut`

---

## 1. Ringkasan Produk

**Sedut Lelang** adalah aplikasi web pencarian dan agregasi barang lelang Indonesia dengan fokus utama pada portal resmi pemerintah **`lelang.go.id` (DJKN Kemenkeu)**, dilengkapi integrasi situs lelang tambahan berbasis arsitektur modular (**Lelang Bank Mandiri** & **Info Lelang BRI**).

Aplikasi ini membantu pengguna menemukan barang incaran (properti, tanah, rumah, ruko, mobil, motor, elektronik, dan aset lainnya), membandingkan harga limit, melihat uang jaminan, lokasi/KPKNL, batas waktu lelang, serta membuka **tautan asli yang terverifikasi langsung menuju halaman lot sumber** tanpa pernah menghasilkan data karangan atau mock.

---

## 2. Prinsip Utama (Non-Negotiable)

1. **Strict Real-Data Only (Zero Fabrication):**
   - Seluruh data lot, harga, foto, dan tautan berasal langsung dari endpoint publik situs lelang terkait.
   - Jika satu sumber mengalami timeout, maintenance, atau error jaringan, aplikasi **wajib** menampilkan status error secara transparan pada sumber tersebut sambil tetap menampilkan hasil valid dari sumber lain (atau cache lokal terakhir dengan penanda waktu jelas).
2. **Verified Direct Links:**
   - Setiap kartu dan halaman detail menyertakan tautan asli langsung ke halaman lot di situs sumber:
     - `lelang.go.id`: `https://lelang.go.id/kpknl/{unitKerjaId}/detail-auction/{lotLelangId}`
     - `lelang.bankmandiri.co.id`: `https://lelang.bankmandiri.co.id/weblelang/public/agunan/{uuid}`
     - `infolelang.bri.co.id`: `https://infolelang.bri.co.id/asset/{slug-or-id}` (saat server BRI tersedia)
3. **Arsitektur Modular Multi-Sumber:**
   - Setiap portal lelang diimplementasikan sebagai `AuctionAdapter` terpisah dengan kontrak data standar (`AuctionItem`, `AuctionDetail`, `SearchParams`, `SourceStatus`), sehingga penambahan situs baru (IBID, JBA, BNI, Pegadaian) cukup menambah satu adapter baru.

---

## 3. Target Sumber Data (Hasil Riset Teknis)

| Sumber | Peran | Endpoint Publik Terverifikasi | Status Riset |
| --- | --- | --- | --- |
| **Lelang Indonesia (`lelang.go.id`)** | Fokus Utama | List/Search: `https://api.lelang.go.id/api/v1/landing-page/katalog-lot-lelang`<br>Detail: `https://api.lelang.go.id/api/v1/landing-page/info/{lotLelangId}`<br>Kategori: `https://api.lelang.go.id/api/v1/landing-page/kategori`<br>Foto: `https://file.lelang.go.id/lelang/{folder}/{fileName}` | Aktif (HTTP 200) |
| **Lelang Bank Mandiri (`lelang.bankmandiri.co.id`)** | Sumber Tambahan Aktif | List/Search: `https://lelang.bankmandiri.co.id/weblelang/api/public/assets?q=...`<br>Detail: `https://lelang.bankmandiri.co.id/weblelang/api/public/assets/{uuid}`<br>Foto: `https://lelang.bankmandiri.co.id{primaryImageUrl}` | Aktif (HTTP 200, 18.000+ aset) |
| **Info Lelang BRI (`infolelang.bri.co.id`)** | Sumber Tambahan Modular | Probe real-time dengan batas timeout ketat; bila tidak merespons, status dilaporkan transparan sebagai offline/timeout tanpa menghambat sumber lain | Timeout saat riset (adapter tetap disiapkan dengan graceful error) |

---

## 4. Fitur Utama (MVP)

### 4.1 Pencarian & Filter Lintas Sumber
- Pencarian kata kunci real-time (contoh: `innova`, `rumah bandung`, `tanah semarang`, `ruko`, `motor`).
- Filter terstruktur:
  - **Sumber situs** (`lelang.go.id`, `lelang.bankmandiri.co.id`, `infolelang.bri.co.id` — bisa pilih satu atau gabungan).
  - **Kategori barang** (Rumah, Tanah, Ruko, Mobil, Motor, Pabrik, Gudang, Apartemen, Lainnya).
  - **Lokasi / Kota** (pencarian nama kota/kabupaten).
  - **Rentang Harga Limit** (harga minimum & maksimum dalam Rupiah).
- Pengurutan hasil:
  - Harga terendah / tertinggi
  - Batas waktu lelang terdekat
  - Relevansi / terbaru
- Indikator status per sumber (jumlah hasil, durasi fetch, status Live / Cache / Offline).

### 4.2 Panel Detail Lot Lengkap (Live Scrape)
- Saat pengguna mengklik kartu barang, aplikasi menarik detail lengkap secara langsung dari endpoint detail sumber:
  - Galeri foto asli
  - Harga limit & uang jaminan (serta persentase/diskon jika tersedia)
  - Kode lot, cara penawaran (`OPEN_BIDDING` / `CLOSED_BIDDING` / `LELANG`), status (`TAYANG`)
  - Tanggal mulai, batas setor jaminan, dan tanggal selesai lelang
  - Spesifikasi objek (bukti kepemilikan SHM/BPKB, nomor dokumen, alamat lengkap, luas, tahun, warna, nopol, nomor rangka untuk kendaraan)
  - Informasi penyelenggara (KPKNL, bank penampung, alamat, telepon) & penjual
  - Tombol **"Buka di Situs Asli"** yang membuka link terverifikasi di tab baru + tombol salin tautan.

### 4.3 Watchlist (Bookmark), Catatan Pribadi & Riwayat Pencarian
- Simpan barang incaran ke **Watchlist** lokal (SQLite).
- Tambahkan/edit catatan pribadi per item (misal: *"Cek lokasi hari Sabtu, target bid maks 180jt"*).
- **Cek Ulang Status & Perubahan Harga (Re-check):**
  - Tombol cek ulang pada satu item atau seluruh Watchlist untuk memverifikasi ke server asli apakah lot masih tayang, sudah berakhir/tidak ditemukan, atau mengalami perubahan harga limit.
  - Menampilkan riwayat perubahan harga jika harga berubah sejak pertama disimpan.
- **Riwayat Pencarian:**
  - Otomatis mencatat pencarian terakhir beserta filter aktif agar mudah dijalankan ulang dengan 1 klik.

### 4.4 Export Data (CSV / Excel-Compatible)
- Export hasil pencarian aktif atau isi Watchlist ke file `.csv` (UTF-8 dengan BOM agar langsung rapi saat dibuka di Microsoft Excel) berisi: Sumber, Judul, Kategori, Lokasi, Harga Limit, Uang Jaminan, Batas Waktu, Penyelenggara/KPKNL, dan Link Asli.

### 4.5 Caching Lokal (SQLite)
- Hasil pencarian di-cache singkat (TTL 5 menit) di SQLite lokal agar paginasi, sorting ulang, dan klik ulang terasa instan sekaligus mengurangi beban ke server sumber.
- Tersedia tombol **"Refresh Live"** untuk melewati cache dan menarik data terbaru langsung dari sumber.

---

## 5. Arsitektur Teknis

- **Framework:** Next.js 15+ (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **Database Lokal:** SQLite menggunakan `node:sqlite` bawaan Node.js 24 (zero native build issues di Windows) — file database tersimpan di `data/sedut.db`
- **Struktur Direktori:**
  - `src/lib/types.ts` — Model data terstandar (`AuctionItem`, `AuctionDetail`, `SearchQuery`, `SourceHealth`, `WatchlistEntry`)
  - `src/lib/db.ts` — Skema & helper SQLite (`search_cache`, `watchlist`, `price_history`, `search_history`)
  - `src/lib/adapters/types.ts` — Interface `AuctionAdapter`
  - `src/lib/adapters/lelang-go-id.ts` — Adapter utama DJKN `lelang.go.id`
  - `src/lib/adapters/mandiri-lelang.ts` — Adapter `lelang.bankmandiri.co.id`
  - `src/lib/adapters/bri-lelang.ts` — Adapter `infolelang.bri.co.id`
  - `src/lib/adapters/index.ts` — Orchestrator agregasi paralel, normalisasi, sorting, dan caching
  - `src/app/api/search/route.ts` — Endpoint pencarian multi-sumber
  - `src/app/api/detail/route.ts` — Endpoint live detail lot berdasarkan `source` & `id`
  - `src/app/api/watchlist/route.ts` — CRUD Watchlist & catatan
  - `src/app/api/watchlist/recheck/route.ts` — Cek ulang live status & perubahan harga Watchlist
  - `src/app/api/history/route.ts` — Riwayat pencarian
  - `src/app/api/export/route.ts` — Export CSV (UTF-8 BOM)
  - `src/app/page.tsx` & `src/components/*` — Antarmuka katalog, filter sidebar/bar, detail drawer, tab Watchlist & Riwayat

---

## 6. Kriteria Keberhasilan (Acceptance Criteria)

1. Pencarian kata kunci (misal `"mobil"` atau `"rumah"`) mengembalikan lot nyata dari `lelang.go.id` dan `lelang.bankmandiri.co.id` dalam < 5 detik.
2. Setiap tautan hasil adalah URL asli yang valid ke halaman lot pada situs sumber.
3. Mengklik kartu lot membuka panel detail dengan informasi asli lengkap (uang jaminan, KPKNL, alamat, bukti kepemilikan/spesifikasi, galeri foto).
4. Pengguna dapat menyimpan lot ke Watchlist, menambah catatan, menjalankan re-check status & harga live, serta melihat riwayat pencarian yang persisten di SQLite.
5. Export CSV mengunduh file valid berisi seluruh kolom penting termasuk link asli.
6. Ketika sumber tidak dapat dijangkau (misal `infolelang.bri.co.id` timeout), aplikasi menampilkan status sumber secara jujur tanpa crash dan tanpa menampilkan data palsu.
