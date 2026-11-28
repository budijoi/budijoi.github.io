# TVRadioID

**Gratis 100%**

Aplikasi/website streaming **Radio & TV live** Indonesia dan internasional. Dibangun dengan HTML/CSS/JS murni (tanpa build step), bisa dijalankan sebagai web statis, APK Android WebView, AppImage Linux, atau DMG macOS.

## Halaman

| Halaman | Fungsi |
| --- | --- |
| `index.html` | Beranda/home: 2 tombol glassy **TV** & **RADIO**, pilih **multi-negara**, pilih **tema UI** |
| `radio.html` | Daftar stasiun radio |
| `tv.html` | Daftar channel TV |

Navigasi: beranda berisi dua kartu menuju `tv.html` dan `radio.html` (menu halaman dihapus sesuai desain toolbar ringkas). Tombol **TV → Radio** tersedia di header `tv.html`, dan **Radio → TV** di header `radio.html`, keduanya tepat di samping tombol donasi. Baik `tv.html` maupun `radio.html` tidak memakai blok `page-head`. Filter provinsi sudah dihapus; pencarian nama/kota/provinsi tetap tersedia. Footer: `TVRadioID by Apahudi 2026`.

## Fitur utama

- **Beranda glassy**: pilih TV/Radio dan filter negara (bisa lebih dari satu) sebelum masuk daftar.
- **Pindah mode cepat**: tombol **TV → Radio** di `tv.html` dan **Radio → TV** di `radio.html`, keduanya di samping tombol donasi.
- **TV fullscreen**: klik kanal langsung putar fullscreen; kualitas awal **480p** (bisa diubah ke Auto/720p/Tertinggi), tombol **♡** favorit di header player, status bar bawah dihilangkan; Back/Esc/remote menutup player.
- **Kontrol remote TV**: Prev/Next channel, D-pad/Enter/OK, tombol `f` atau **♡** untuk favorit, glow pada tombol saat pindah kanal via remote.
- **Scan Kanal TV**: scan kanal pada kategori/filter aktif secara berurutan, dua mode (tersimpan di `tvradio_scan_mode`):
  - **Preview kecil** (default): progress bar atas, daftar kanal kiri, video preview kecil di kanan.
  - **Tanpa preview**: hanya progress bar + nama kanal yang sedang discan; elemen video tetap aktif tapi disembunyikan agar durasi buffer tetap terukur. Audio dimatikan saat scan.
  - Warna hasil scan: <3s hijau, 3–5s kuning, ≥5s merah.
  - Kanal yang mencapai **10 detik** tanpa gambar otomatis **masuk EXCLUDE**, hilang dari daftar, lalu scan lanjut ke kanal berikutnya. Stream gagal/geo-blocked perlakuan sama.
  - Saat scan, timeout jaringan hls.js dipangkas ke ~3–4 detik tanpa retry panjang (watchdog aplikasi tetap 10 detik) dan hanya **1 alternatif** yang dicoba per kanal, supaya kanal mati tidak makan waktu berulang kali.
  - Daftar TV hanya menampilkan kanal dengan **buffer <5 detik**; kanal belum discan tetap tampil, kanal ≥5 detik/exclude disembunyikan.
  - Hasil scan tersimpan di `localStorage` (`tvradio_buffer_stats`) sampai cache/cookie di-clear.
- **Buffering & loading**: overlay ringkas hanya muncul saat memuat/buffering/error; tidak ada teks status permanen di bawah video. Saat buffering >10 detik, aplikasi menanyakan user untuk pindah kanal atau tetap menunggu.
- **Favorit**: kanal favorit tampil di bagian “★ Favorit”, bisa difilter lewat tab Favorit, dan bisa ditambahkan/dihapus langsung dari player TV.
- **Filter & urut**: pencarian nama/kota/provinsi, kategori, negara (multi), sembunyikan offline/geo-block, urut TV Nama/Lokasi/Kategori.
- **Cache video HLS**: Off/Kecil/Sedang/Besar. Playlist live **tidak pernah di-cache** (selalu segar); hanya segmen dengan URL unik yang disimpan dengan TTL 10 menit. Prefetch jalan **setelah** video playing (3 worker, prioritas tinggi, dijadwalkan ulang saat ABR pindah level) dan otomatis dilewati pada jaringan 2G/saveData. ABR dibuat konservatif (turun cepat, naik pelan) + buffer live sedikit lebih jauh dari live edge agar tidak putus-putus.
- **Alternatif stream otomatis**: coba URL alternatif saat gagal/stall/geo-block/CORS (saat scan dibatasi 1 alternatif; saat menonton semua alternatif tetap dicoba).
- **Kanal event olahraga (kurasi)**: F1, UCL, ACL, MotoGP, FIFA World Cup, Olympic, NBA, NFL, Tenis, Golf, Cricket, Volleyball, dan Sepak Bola Indonesia. Memakai kanal olahraga yang sudah ada dengan beberapa URL alternatif, jadi mengikuti jadwal siaran sumber dan bukan siaran event 24/7.
- **Status/exclude**: deteksi offline lokal, geo-block/CORS masuk EXCLUDE; saat refresh 24 jam/manual, kanal online yang valid bisa kembali.
- **Tema UI**: Default Gelap, Windows 11, Mac OS Tahoe, Ubuntu 26, Minimalis (tersimpan di browser).
- **Donasi**: modal QRIS (scan semua mobile banking & e-wallet), DANA atas nama Moh Agus Budiman / 085323073037.

## Isi katalog

| Jenis | Jumlah |
| --- | ---: |
| TV | 4.231 |
| Radio | 2.703 |
| **Total** | **6.934** |

### Sumber data

- TV: TVRI/RRI resmi, iptv-org, IPTV Cat, publik, CODECS.COM.
- Radio Indonesia: RRI, IPTV Cat.
- Radio internasional: [Radio-Browser](https://www.radio-browser.info/) (top voted, hidebroken, per negara).
- Alternatif runtime: Free-TV/IPTV playlist publik.

### Kategori

- **TV**: Nasional, Regional, Religi, Olahraga, Film, Komedi, Hiburan, Anak, Musik, Dokumenter, Berita.
- **Radio**: Indonesia, Internasional, Jabodetabek, Jawa, Sumatera, Kalimantan, Sulawesi, Bali & Nusa, Maluku, Papua.

## Jalankan lokal

```bash
cd folder-proyek-ini
python3 -m http.server 8123
# buka http://localhost:8123/index.html
```

> `stations.json` dipakai saat refresh lewat HTTP. Saat dibuka dengan `file://`, aplikasi memakai data bawaan `stations-data.js` dan melewati refresh.

## Update data & halaman

```bash
# cek status stream
python3 update_streams.py

# regenerasi radio.html/tv.html dari make_pages.py
python3 make_pages.py
```

## Android APK (TVRadioID)

- Package: `com.apahudi.tvradio`
- Version: `1.7` (`versionCode 8`)
- Output: `unduh/TVRadioID-1.7.apk` (sudah dibuat dan ditandatangani; verifikasi v1/v2/v3 lulus)
- Start page: `https://appassets.local/index.html` (dilayani dari aset WebView)
- Sumber proyek: `android/` (tanpa Gradle; memakai `aapt2`, `d8`, `zipalign`, `apksigner`)

### Build

```bash
export ANDROID_HOME=/path/to/android-sdk
export JAVA_HOME=/path/to/jdk-21
bash android/build.sh
```

Persyaratan: JDK 21, Android SDK platform 35, build-tools 35.0.0. Skrip menyalin file web terbaru ke `android/assets/www/`, membuat `android/tvradio.keystore` bila belum ada (alias `tvradio`, password `tvradio`), lalu menandatangani APK.

### Install ADB

```bash
adb connect <IP-TV>:5555
adb install -r unduh/TVRadioID-1.7.apk
```

## AppImage (Linux x86_64)

- Output: `unduh/TVRadioID-1.7-x86_64.AppImage` (dibuat oleh GitHub Actions; binary AppImage tidak bisa dihasilkan di macOS)
- Sumber: `appimage/` (launcher C kecil + `AppRun`, tidak membundel Chromium)
- Build di Linux (butuh `gcc` dan `curl`):

```bash
bash appimage/build.sh
```

AppImage membuka `index.html` yang dibundel lewat `xdg-open`/`gio`, jadi browser default Linux dipakai. Karena file dibuka sebagai `file://`, aplikasi memakai `stations-data.js` sebagai fallback saat `fetch('stations.json')` diblokir.

## DMG (macOS)

- Output: `unduh/TVRadioID-1.7.dmg` (sudah dibuat; `hdiutil verify` dan `codesign --verify` lulus)
- Sumber: `dmg/` (bundle `TVRadioID.app` ringan + ikon `.icns` generated dari ikon Android)
- Build di macOS (butuh `sips`, `iconutil`, `hdiutil`, `codesign`):

```bash
bash dmg/build.sh
```

DMG berisi `TVRadioID.app` dan symlink `Applications` untuk drag-and-drop. Aplikasi membuka `index.html` yang dibundel lewat `open`, jadi browser default macOS dipakai (tanpa Electron/Chromium). Karena dibuka sebagai `file://`, aplikasi memakai `stations-data.js` sebagai fallback saat `fetch('stations.json')` diblokir. App ditandatangani **ad-hoc**; bila DMG diunduh dari internet, klik kanan → **Open** bila Gatekeeper meminta (belum notarized).

Workflow `.github/workflows/build.yml` bisa membangun **APK, AppImage, dan DMG** sekaligus di GitHub Actions (`workflow_dispatch` atau tag `v*`).

## Format data stasiun

`stations.json` adalah array objek:

```json
{
  "id": "unik",
  "type": "tv|radio",
  "name": "Nama Kanal",
  "city": "Kota",
  "province": "Provinsi/Internasional",
  "country": "ID",
  "category": "nasional|regional|internasional|...",
  "stream": "https://contoh.com/stream.m3u8",
  "desc": "Deskripsi",
  "logo": "https://...png",
  "source": "Sumber",
  "status": "online|offline|unknown",
  "checkedAt": "ISO-8601",
  "httpCode": 200
}
```

## Catatan

- Banyak stream publik bisa geo-blocked, berubah, atau offline sewaktu-waktu. Status `unknown` tidak selalu berarti tidak bisa diputar di browser/device target.
- Gunakan hanya stream yang Anda miliki hak akses/distribusinya.
- `stations-data.js` harus sinkron dengan `stations.json` untuk mode bawaan/offline-first.

Lisensi: kode dapat dikembangkan sesuai kebutuhan pemilik repo; hak siar/stream tetap milik masing-masing penyedia.
