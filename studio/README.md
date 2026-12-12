# Kreasi Studio v.1

Satu studio untuk tiga kreasi. Tampilan awal adalah **menu utama** untuk memilih:

| Menu | Isi | Folder |
| --- | --- | --- |
| **Lirik Kreasi** | Studio komposisi musik AI — lirik & struktur lagu dengan chord (Gemini / Ollama) | `lirik/` |
| **Narasi Kreasi** | Generator prompt narasi & aransemen musik latar untuk Suno (Gemini AI / Ollama lokal) | `narasi/` |
| **Visual Kreasi** | JoiVis Audio Visualizer Studio — video visualizer, teks, karaoke LRC, SFX, render MP4/WebM | `visual/` |

## Cara menjalankan

Cara yang disarankan — jalankan server lokal dari folder ini, lalu buka `http://localhost:8000`:

```bash
cd KreasiStudio
python3 -m http.server 8000
```

Membuka `index.html` langsung dari file (`file://`) juga berfungsi, tetapi sebagian browser membatasi `localStorage` dan unduhan berkas di dalam iframe `file://`. Server lokal menghindari batasan itu dan membuat ketiga modul berbagi asal yang sama.

Tautan langsung ke modul juga bisa:

- `http://localhost:8000/#lirik`
- `http://localhost:8000/#narasi`
- `http://localhost:8000/#visual`

## Struktur

```
KreasiStudio/
├── index.html          # Kreasi Studio v.1 — menu utama + shell navigasi
├── lirik/
│   └── index.html      # Lirik Kreasi (salinan lagu_kreator.html)
├── narasi/
│   └── index.html      # Narasi Kreasi (salinan index.html)
├── visual/
│   └── index.html      # Visual Kreasi (salinan joivis_audio_visualizer_studio.html)
├── QRIS.png            # Gambar QRIS untuk donasi di pop-up sambutan
└── README.md
```

## Kenapa bukan satu file HTML gabungan?

Ketiga aplikasi aslinya adalah satu file HTML mandiri, tetapi kelas CSS (`.btn`, `.modal`, `.tabs`, `.toast`, …) dan fungsi/variabel JavaScript global di dalamnya saling bertabrakan. Menggabungkannya menjadi satu dokumen berisiko merusak ketiga aplikasi. Karena itu:

- `index.html` di root adalah shell Kreasi Studio: header navigasi, menu pemilihan studio, donasi, tema, dan panel Pengaturan AI terpusat.
- Setiap modul adalah salinan file aslinya dengan pengecualian berikut — semuanya hanya ada di aplikasi utama: **fitur donasi, panel pengaturan AI & UI di dalam modul dihapus, brand modul di header dihapus, Panduan dihapus, dan LOG dihapus**. Modul meneruskan error-nya ke Log aplikasi utama lewat `postMessage`. Selebihnya kode modul tidak diubah, dan modul dimuat di dalam iframe pada foldernya masing-masing.
- Modul dimuat secara malas (*lazy*) — hanya saat pertama kali dibuka. Setelah itu tetap hidup di balik layar, jadi berpindah antarstudio tidak menghilangkan pekerjaan di modul lain (misalnya audio Visual Kreasi tetap diputar saat kamu membuka Lirik Kreasi).
- Navigasi memakai hash (`#lirik`, `#narasi`, `#visual`, `#menu`) sehingga tombol Back/Forward browser berfungsi normal.

## Catatan

- **Pengaturan per modul tidak berubah.** API key, model, riwayat, dan tema tersimpan di `localStorage` dengan kunci aslinya masing-masing (`LK_THEME`, `nk_*`, `joivis_theme`). Di server lokal, kunci-kunci ini ikut terbawa per asal server.
- **Tema shell tersinkron.** Tombol bulan/matahari di header Kreasi Studio menulis tema yang sama ke ketiga modul. Modul yang sedang tampil dimuat ulang seketika; modul yang tersembunyi dimuat ulang saat berikutnya dibuka.
- **Pengaturan AI hanya di aplikasi utama.** Tombol sliders di header shell membuka satu panel Pengaturan (Gemini API key + model, Ollama URL + model, dan mesin aktif per studio) yang menulis ke kunci storage asli masing-masing modul (`GEMINI_CUSTOM_API_KEY`/`LK_*`, `nk_*`, `joivis_gemini_key`) — panel pengaturan di dalam modul sudah dihapus. Menyimpan pengaturan memuat ulang modul yang sedang tampil agar langsung memakai nilai baru. Visual Kreasi tetap memakai `gemini-3.5-flash-lite` khusus untuk deteksi lirik.
- **Mode UI, Panduan, dan Log hanya di aplikasi utama.** Tombol tema di modul dihapus (tema diatur dari shell dan tersinkron seperti sebelumnya); bahasa UI Lirik Kreasi serta rasio/resolusi render Visual Kreasi diatur lewat bagian “Tampilan (UI)” di panel Pengaturan shell (bahasa ditulis ke `LK_UI_LANG`, rasio/resolusi dikirim ke Visual lewat `postMessage`). Panduan API key & instalasi Ollama dibuka dari tombol buku di header shell, dan semua error modul diteruskan ke modal Log aplikasi utama (tersimpan di `ks_logs`).
- **Donasi hanya di aplikasi utama.** Tombol hati, pop-up, dan modal donasi/QRIS di dalam ketiga modul telah dihapus — satu-satunya pintu donasi adalah kartu “Dukung Kreasi Studio” di menu utama (DANA 088224553181 / BNI 2027537451). File asli di folder proyek masing-masing (di luar Kreasi Studio) tidak diubah.
- **Tombol Riwayat ada di nav atas (ikon saja).** Di Lirik Kreasi dan Narasi Kreasi, riwayat dibuka lewat ikon riwayat di navigasi atas; tombol teks “Riwayat” di navigasi bawah sudah dihapus.
- **Pop-up sambutan di awal.** Saat pertama kali membuka Kreasi Studio di satu sesi, muncul pop-up ucapan terima kasih berisi info donasi (DANA 088224553181, BNI 2027537451, dan QRIS dari `QRIS.png`) serta ikon akun media sosial pembuat — Facebook [@budijoi_eco](https://facebook.com/budijoi_eco) dan Threads [@apah_udi](https://threads.com/apah_udi) (ikon saja, tanpa teks). Pop-up bisa ditutup lewat tombol “Mulai Kreasi”, ikon X, tombol Esc, atau klik latar; centang “Jangan tampilkan lagi” untuk menyembunyikannya permanen (`ks_welcome_hide` di `localStorage`). Selama tidak dicentang, pop-up tampil sekali per sesi (penanda `ks_welcome_shown` di `sessionStorage`).
- **Internet dibutuhkan hanya untuk fitur daringnya**: font web Visual Kreasi dan panggilan API AI (Gemini/Ollama) — sama seperti versi aslinya.
- Ketiga file modul juga tetap bisa dibuka langsung sendiri-sendiri, misalnya `lirik/index.html`.
