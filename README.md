<p align="center">
  <img src="./public/logo.svg" alt="Sedut Lelang Logo" width="112" height="112" style="border-radius: 50%;" />
</p>

<h1 align="center">Sedut Lelang</h1>

<p align="center">
  Radar pencarian lelang real-time khusus <strong>kabel, peralatan kelistrikan, PLN, genset, tembaga/scrap, dan pabrik/mesin</strong> di Indonesia dengan tautan asli terverifikasi.
</p>

---

## 5 Sumber Live Terintegrasi

Seluruh data ditarik langsung (*strict real-data only*, tanpa data karangan) beserta tautan menuju halaman resmi masing-masing sumber:

| Sumber | Fokus Aset | Situs Resmi |
| --- | --- | --- |
| **lelang.go.id (DJKN Kemenkeu)** | Lelang negara, PLN UID, Bea Cukai BTD, kabel, genset, tembaga, scrap & mesin | [lelang.go.id](https://lelang.go.id) |
| **JBA Alat Berat & Genset** | Genset industri (Perkins/Cummins), forklift listrik, reach truck & alat berat | [alat-berat.jba.co.id](https://alat-berat.jba.co.id) |
| **Koelak Balai Lelang** | Scrap industri, paket genset, elektronik & aset BUMN | [koelak.co.id](https://koelak.co.id) |
| **Lelang Bank Mandiri** | Aset eks pabrik, gudang industri & properti komersial | [lelang.bankmandiri.co.id](https://lelang.bankmandiri.co.id) |
| **Balai Lelang Harmoni** | Aset komersial & kawasan industri | [balailelang.co.id](https://balailelang.co.id) |

*(Opsional di Filter → Sumber: **PT PLN Nusantara Power** `smartscm.plnnusantarapower.co.id` juga tersedia untuk penggunaan jaringan lokal Indonesia.)*

## Fitur Utama

- **Radar Multi-Keyword Otomatis:** Preset 1-klik (`Kabel & PLN`, `Kabel & Listrik`, `PLN & Genset`, `Tembaga & Scrap`, `Pabrik & Mesin`, `Semua Lelang`) dengan antrean *batch* agar stabil tanpa timeout.
- **Tautan Asli Terverifikasi:** Setiap lot memiliki tombol **Buka Asli** langsung ke halaman sumber resmi.
- **Panel Detail Live:** Menarik rincian objek (BPKB/SHM, nopol, luas, alamat, KPKNL/penyelenggara, galeri foto) secara langsung saat diklik.
- **Watchlist, Catatan & Cek Ulang Live:** Simpan incaran di SQLite lokal (`data/sedut.db`), tambahkan catatan pribadi, dan cek perubahan harga/status sewaktu-waktu.
- **Riwayat Pencarian & Export CSV:** Jalankan ulang pencarian 1 klik atau unduh hasil ke file `.csv` siap buka di Excel.
- **Mobile-First & Framer Motion:** Layout kartu horizontal ringkas di HP dengan animasi *spring* responsif dan dukungan `reducedMotion`.

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22+** (direkomendasikan Node 24 untuk `node:sqlite` bawaan).

```bash
npm install
npm run dev
```

Buka **http://localhost:3000** di browser.

## Konfigurasi Monetisasi Mayar.id (Vercel Env Vars)

Tambahkan variabel berikut di **Vercel → Project Settings → Environment Variables** untuk mengaktifkan pembayaran QRIS / Virtual Account / E-Wallet lewat [Mayar.id](https://mayar.id):

### Opsi A — Otomatis Penuh via Mayar Headless API (Direkomendasikan)
- `MAYAR_API_KEY` — API Key dari **Mayar Dashboard → Integration → API Keys** (otomatis membuat invoice QRIS/VA atas nama user dan redirect balik ke `/?pro=success`).
- `MAYAR_WEBHOOK_TOKEN` *(opsional)* — Token rahasia untuk verifikasi webhook.
- **Webhook URL di Mayar Dashboard:** `https://sedut-lelang.vercel.app/api/mayar/webhook` (atau `?token=<MAYAR_WEBHOOK_TOKEN>`).
- `MAYAR_SANDBOX` *(opsional)* — Set `true` jika ingin uji coba dengan sandbox `api.mayar.io`.

### Opsi B — Cepat 1 Menit via Mayar Payment Link
- `NEXT_PUBLIC_PRO_CHECKOUT_URL` — Link produk / pembayaran Mayar.id (tidak perlu API Key; tombol checkout langsung mengarah ke halaman QRIS Mayar).

### Tambahan WhatsApp
- `NEXT_PUBLIC_WA_NUMBER` — Nomor WhatsApp bisnis (format `628xxxxxxxxxx`) untuk CTA **Tanya Survei/Ongkir** di panel detail & konfirmasi manual.

## Identitas, Logo & Lisensi

Logo SVG tersimpan sebagai kode di:
- `public/logo.svg` — aset SVG utama (profil, README, favicon)
- `src/app/icon.svg` — ikon tab browser otomatis Next.js App Router
- `src/components/SedutLogo.tsx` — komponen React SVG untuk avatar & header aplikasi

Hak cipta dilindungi di bawah [LICENSE](./LICENSE) (**Proprietary — All Rights Reserved**).

---

<p align="center">
  Dibuat oleh <strong>Burhan Abdur Rahman</strong>
</p>
