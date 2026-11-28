# TVRadioID

[![Build APK and AppImage](https://github.com/budijoi/TVRadio/actions/workflows/build.yml/badge.svg)](https://github.com/budijoi/TVRadio/actions/workflows/build.yml)
[![Version](https://img.shields.io/badge/version-1.9-blue.svg)](https://github.com/budijoi/TVRadio/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**Gratis 100%** — streaming **TV & radio live** Indonesia dan internasional.

TVRadioID adalah aplikasi web statis berbasis **HTML, CSS, dan JavaScript murni** tanpa build step. Bisa dijalankan langsung di browser, dipakai sebagai APK Android WebView, AppImage Linux, atau DMG macOS.

Repo GitHub: **https://github.com/budijoi/TVRadio**

---

## Daftar isi

- [Unduh](#unduh)
- [Halaman](#halaman)
- [Fitur utama](#fitur-utama)
- [Isi katalog](#isi-katalog)
- [Jalankan lokal](#jalankan-lokal)
- [Update data & halaman](#update-data--halaman)
- [Build paket](#build-paket)
- [Struktur proyek](#struktur-proyek)
- [Format data stasiun](#format-data-stasiun)
- [Catatan](#catatan)
- [Lisensi & kredit](#lisensi--kredit)

---

## Unduh

Versi terbaru: **1.9** — Android `versionCode 10`, macOS `CFBundleVersion 10`.

| Platform | File | Catatan |
| --- | --- | --- |
| Browser | [Buka `index.html`](index.html) | Bisa juga diaktifkan lewat GitHub Pages |
| Android | [`TVRadioID-1.9.apk`](unduh/TVRadioID-1.9.apk) | WebView signed, min SDK 21, target SDK 35 |
| macOS | [`TVRadioID-1.9.dmg`](unduh/TVRadioID-1.9.dmg) | `.app` ringan, ad-hoc signed |
| Linux | [GitHub Releases](https://github.com/budijoi/TVRadio/releases) | `TVRadioID-1.9-x86_64.AppImage` dibuat oleh GitHub Actions |

Semua rilis dan artifact build juga bisa dicek di tab [Releases](https://github.com/budijoi/TVRadio/releases).

### Verifikasi checksum

File checksum ada di [`unduh/SHA256SUMS`](unduh/SHA256SUMS).

```bash
cd unduh
shasum -a 256 -c SHA256SUMS
```

Hash versi 1.9:

```text
0a91b2f4daa5400dc32ef23f48fc789be80992c2bef93a9b8283d8052d79af26  TVRadioID-1.9.apk
3ee7ba81323c15f6ce36792d865903b62dec90ab5d02cb1ad7a89fef461e293a  TVRadioID-1.9.dmg
```

---

## Halaman

| Halaman | Fungsi |
| --- | --- |
| [`index.html`](index.html) | Beranda glassy: pilih TV/Radio, filter multi-negara, pilih tema UI |
| [`tv.html`](tv.html) | Daftar channel TV + player fullscreen + scan kanal |
| [`radio.html`](radio.html) | Daftar stasiun radio + floating player |

Navigasi:

- Beranda berisi dua kartu besar menuju `tv.html` dan `radio.html`.
- Di `tv.html` ada tombol **📻 TV → Radio** tepat di samping tombol donasi.
- Di `radio.html` ada tombol **📺 Radio → TV** tepat di samping tombol donasi.
- Blok `page-head` sengaja dihilangkan dari kedua halaman daftar agar toolbar lebih ringkas.
- Filter provinsi sudah dihapus; pencarian nama/kota/provinsi tetap tersedia.
- Footer: `TVRadioID by Apahudi 2026`.

---

## Fitur utama

### TV

- **Player fullscreen** saat kanal dipilih.
- Kualitas awal **480p**, bisa diubah ke **Auto ≤720p**, **720p**, atau **Tertinggi**.
- Tombol favorit **♡** tersedia di header player; hotkey `f` juga didukung.
- Status bar permanen di bawah video dihilangkan; overlay hanya muncul saat loading/buffering/error.
- Kontrol remote TV: Prev/Next channel, D-pad/Enter/OK, Back/Esc untuk menutup player.
- ABR konservatif, buffer live sedikit lebih jauh dari live edge, retry dibatasi agar tidak putus-putus.
- Playlist HLS live tidak pernah di-cache; hanya segmen unik yang disimpan sementara (TTL 10 menit).

### Radio

- Daftar stasiun radio dengan pencarian, kategori, dan filter negara.
- Floating player dengan play/stop, volume, dan status ringkas.
- Favorit tersimpan di browser dan bisa difilter lewat kategori **★ Favorit**.

### Scan kanal TV & Radio

Ada dua tombol di panel pengaturan:

- **🔍 Scan Kanal** — memindai kanal baru pada kategori/filter aktif yang belum pernah discan.
- **♻️ Scan Ulang** — scan ulang semua kanal yang sedang terlihat berdasarkan **negara + kategori aktif** (pada `radio.html`, negara berasal dari dropdown **Negara**; pada `tv.html`, kategori dari select **Kategori**). Kanal yang sebelumnya masuk **EXCLUDE**, ditandai offline, atau punya buffer lama ikut diuji ulang dalam scope tersebut. Filter negara/kategori tidak diubah; hanya penilaian lamanya yang dihapus. Tombol ini tersedia di kedua halaman.

Mode tampilan scan:

- **Preview kecil** — progress bar, daftar kanal, dan video preview kecil.
- **Tanpa preview** — hanya progress bar + nama kanal; audio dimatikan saat scan.

Aturan scan:

- Warna hasil: hijau `<3s`, kuning `3–5s`, merah `≥5s`.
- Kanal yang mencapai **10 detik** tanpa gambar otomatis masuk **EXCLUDE** dan hilang dari daftar.
- Timeout jaringan hls.js dipangkas ke ~3–4 detik saat scan; hanya **1 alternatif** stream yang dicoba.
- Daftar TV hanya menampilkan kanal dengan **buffer <5 detik**.
- Hasil scan disimpan di `localStorage` (`tvradio_buffer_stats`, `tvradio_offline_marks`, `tvradio_exclude_geo`). Klik **♻️ Scan Ulang** untuk mereset ketiganya hanya pada kanal dalam negara/kategori aktif, lalu memindainya ulang.

### Lainnya

- **Filter & urut**: nama/kota/provinsi, kategori, multi-negara, sembunyikan offline/geo-block, urut TV berdasarkan Nama/Lokasi/Kategori.
- **Alternatif stream otomatis** saat gagal, stall, geo-block, atau CORS, termasuk kandidat dari [Free-TV/IPTV](https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8).
- **13 kanal event olahraga kurasi**: F1, UCL, ACL, MotoGP, FIFA World Cup, Olympic, NBA, NFL, Tenis, Golf, Cricket, Volleyball, dan Sepak Bola Indonesia. Memakai kanal olahraga yang sudah ada dengan beberapa URL alternatif, mengikuti jadwal sumber — bukan siaran event 24/7.
- **Tema UI**: Default Gelap, Windows 11, Mac OS Tahoe, Ubuntu 26, dan Minimalis.
- **Donasi**: modal QRIS + nomor DANA, tersedia di header kedua halaman daftar.

---

## Isi katalog

Berdasarkan [`stations.json`](stations.json):

| Jenis | Jumlah |
| --- | ---: |
| TV | 4.231 |
| Radio | 2.703 |
| **Total** | **6.934** |

### Sumber data

- TV: TVRI/RRI resmi, iptv-org, IPTV Cat, sumber publik, CODECS.COM.
- Radio Indonesia: RRI, IPTV Cat.
- Radio internasional: [Radio-Browser](https://www.radio-browser.info/) — top voted, hidebroken, per negara.
- Alternatif runtime: [Free-TV/IPTV `playlist.m3u8`](https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8) — terdaftar di `script.js` sebagai `ALT_SOURCES` dan dipakai untuk kandidat stream alternatif saat kanal utama gagal, stall, atau geo-block.

### Kategori

- **TV**: Nasional, Regional, Religi, Olahraga, Film, Komedi, Hiburan, Anak, Musik, Dokumenter, Berita.
- **Radio**: Indonesia, Internasional, Jabodetabek, Jawa, Sumatera, Kalimantan, Sulawesi, Bali & Nusa, Maluku, Papua.

---

## Jalankan lokal

```bash
git clone https://github.com/budijoi/TVRadio.git
cd TVRadio
python3 -m http.server 8123
```

Buka <http://localhost:8123/index.html>.

> Saat diakses lewat HTTP, aplikasi memuat [`stations.json`](stations.json). Saat dibuka sebagai `file://`, aplikasi memakai [`stations-data.js`](stations-data.js) sebagai fallback karena `fetch()` lokal biasanya diblokir browser.

---

## Update data & halaman

```bash
# cek/status stream, menulis stations.json
python3 update_streams.py

# regenerasi tv.html dan radio.html dari template
python3 make_pages.py
```

`stations-data.js` harus sinkron dengan `stations.json` untuk mode offline-first. Generator halaman ada di [`make_pages.py`](make_pages.py); jangan mengedit `tv.html`/`radio.html` langsung jika perubahan ingin bertahan setelah regenerate.

---

## Build paket

### Android APK

Package: `com.apahudi.tvradio`  
Versi: `1.9` (`versionCode 10`)

```bash
export ANDROID_HOME=/path/to/android-sdk
export JAVA_HOME=/path/to/jdk-21
bash android/build.sh
```

Persyaratan:

- JDK 21
- Android SDK platform 35
- Android build-tools 35.0.0
- `aapt2`, `d8`, `zipalign`, `apksigner`

Skrip menyalin file web terbaru ke `android/assets/www/`, lalu menandatangani APK. Pasang lewat ADB:

```bash
adb connect <IP-TV>:5555
adb install -r unduh/TVRadioID-1.9.apk
```

### AppImage Linux x86_64

```bash
bash appimage/build.sh
```

Membutuhkan `gcc` dan `curl`. Binary AppImage tidak bisa dihasilkan di macOS, jadi gunakan GitHub Actions untuk rilis Linux. AppImage membuka `index.html` yang dibundel lewat `xdg-open`/`gio`, memakai browser default Linux — tanpa Electron/Chromium.

### DMG macOS

```bash
bash dmg/build.sh
```

Membutuhkan `sips`, `iconutil`, `hdiutil`, dan `codesign`. DMG berisi `TVRadioID.app` plus symlink `Applications`. Aplikasi membuka `index.html` lewat `open`, memakai browser default macOS.

App ditandatangani **ad-hoc** dan belum notarized. Jika Gatekeeper menolak, klik kanan → **Open**.

### GitHub Actions

Workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) membangun **APK, AppImage, dan DMG** sekaligus. Trigger:

- Manual: **Run workflow** (`workflow_dispatch`)
- Tag: `v*`

---

## Struktur proyek

```text
.
├── index.html                 # Beranda / pemilih mode
├── tv.html                    # Halaman TV (generated)
├── radio.html                 # Halaman radio (generated)
├── style.css                  # Tema + komponen UI
├── script.js                  # Logika player, filter, scan, cache
├── hls.min.js                 # hls.js
├── stations.json              # Katalog kanonik
├── stations-data.js           # Fallback data untuk file://
├── make_pages.py              # Generator tv.html & radio.html
├── update_streams.py          # Cek status stream / update data
├── QRIS.png                   # QRIS donasi
├── android/                   # Sumber APK WebView + script build
├── appimage/                  # Launcher AppImage Linux
├── dmg/                       # Bundle .app + script DMG macOS
├── unduh/                     # Artifact rilis + SHA256SUMS
├── .gitignore                 # Abaikan build output, keystore, artifact lama
└── .github/workflows/         # CI build multi-platform
```

Folder `android/build/`, `appimage/build/`, dan `dmg/build/` adalah hasil build dan dapat dihapus kapan saja. Semua sudah masuk `.gitignore`, termasuk `android/tvradio.keystore` dan salinan aset `android/assets/www/` yang dibuat ulang otomatis oleh `android/build.sh`.

---

## Format data stasiun

[`stations.json`](stations.json) adalah array objek:

```json
{
  "id": "id_unik",
  "type": "tv|radio",
  "name": "Nama Kanal",
  "city": "Kota",
  "province": "Provinsi/Internasional",
  "country": "ID",
  "category": "nasional|regional|internasional|...",
  "stream": "https://contoh.com/stream.m3u8",
  "desc": "Deskripsi singkat",
  "logo": "https://contoh.com/logo.png",
  "source": "Sumber data",
  "status": "online|offline|unknown",
  "checkedAt": "2026-01-01T00:00:00+00:00",
  "httpCode": 200
}
```

---

## Catatan

- Banyak stream publik bisa berubah, geo-blocked, atau offline sewaktu-waktu. Status `unknown` tidak selalu berarti stream tidak bisa diputar di device tertentu.
- Gunakan hanya stream yang Anda miliki hak akses/distribusinya.
- `android/tvradio.keystore` adalah keystore lokal untuk build sideload. File ini sudah masuk `.gitignore`; untuk repo publik, simpan keystore produksi sebagai GitHub Secret dan jangan commit kunci privat produksi.
- Hash rilis harus diperbarui setiap kali artifact dibangun ulang.

---

## Kontribusi

1. Fork repo ini.
2. Buat branch baru.
3. Edit sumber, bukan file generated (`tv.html`/`radio.html`) kecuali memang disengaja.
4. Jalankan `python3 make_pages.py` dan cek ulang `stations-data.js`.
5. Buat pull request dengan deskripsi perubahan.

---

## Lisensi & kredit

- Kode: [MIT License](LICENSE) — Copyright © 2026 Apah Udi.
- Dibuat oleh **Apahudi**.
- Hak siar dan merek tetap milik masing-masing penyedia stream.
- Dukungan donasi bisa dikirim lewat modal QRIS di dalam aplikasi.
