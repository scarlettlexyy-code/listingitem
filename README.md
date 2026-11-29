# Pendataan Aset Villa (PWA)

Situs statis di Vercel, backend Google Apps Script, database Google Sheets.

## Isi repositori
| File | Fungsi |
|---|---|
| `index.html` | Aplikasi: Dashboard, Cari Data, Input |
| `manifest.webmanifest`, `sw.js` | PWA (bisa dipasang di HP dan dibuat APK) |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | Ikon, wajib di akar repositori |
| `vercel.json`, `.vercelignore`, `.gitignore` | Pengaturan Vercel dan Git |
| `apps-script/Code.gs`, `apps-script/Index.html` | Ditempel di Apps Script (tidak dipakai Vercel) |

## 1. Backend Apps Script
1. Buat Google Sheet baru, lalu Extensions > Apps Script.
2. Tempel isi `apps-script/Code.gs` ke `Code.gs`.
3. Pilih fungsi `setup`, klik Run, setujui izin. Sheet "Data Aset" terbuat.
4. Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**.
5. Salin URL yang berakhiran `/exec`.
6. Setelah mengubah `Code.gs`, selalu deploy ulang sebagai **Versi baru**.

(`apps-script/Index.html` hanya perlu jika Anda juga ingin membuka aplikasi langsung dari URL Apps Script.)

## 2. Isi URL di index.html
Cari baris ini lalu ganti dengan URL `/exec` Anda:

    let API_URL = 'GANTI_DENGAN_URL_WEB_APP_EXEC';

Jika dibiarkan, dashboard menampilkan kolom untuk menempel URL (disimpan di browser itu saja).

## 3. GitHub
Buat repositori baru, lalu unggah **isi** folder ini (bukan folder pembungkusnya):

    git init
    git add .
    git commit -m "Aset Villa PWA"
    git branch -M main
    git remote add origin https://github.com/USERNAME/NAMA-REPO.git
    git push -u origin main

## 4. Vercel
1. vercel.com > Add New > Project > pilih repositori.
2. Framework Preset: **Other**. Build Command dan Output Directory dikosongkan.
3. Deploy. Setiap `git push` memperbarui situs otomatis.

## 5. Pasang sebagai aplikasi (PWA)
- **Android (Chrome):** tombol "Pasang Aplikasi" muncul di halaman, atau menu ⋮ > Install app.
- **iPhone (Safari):** Share > Add to Home Screen.
- **APK:** buka pwabuilder.com, masukkan URL Vercel, pilih paket Android. Ikon harus bisa dibuka di `https://DOMAIN/icon-192.png` (tanpa subfolder).

## 6. Memperbarui situs
Setelah mengubah file situs, naikkan versi di `sw.js` (`aset-villa-v2` menjadi `aset-villa-v3`) agar cache lama dibuang.

## Jika dashboard gagal memuat
- Pesan "bukan data / <!DOCTYPE": URL bukan `/exec`, akses belum **Anyone**, atau belum deploy Versi baru.
- Pesan "URL belum diisi": isi `API_URL` (langkah 2).
- Data hanya bisa dimuat saat online. Saat offline, hanya tampilan aplikasi yang terbuka.
