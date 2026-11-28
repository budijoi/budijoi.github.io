from pathlib import Path

ROOT = Path(__file__).resolve().parent

RADIO_FILTERS = [
    ("all", "Semua"),
    ("favorit", "★ Favorit"),
    ("group:Genre", [
        ("genre:pop", "Pop"), ("genre:rock", "Rock"), ("genre:jazz", "Jazz"), ("genre:news", "Berita/News"),
        ("genre:religious", "Religi"), ("genre:classical", "Klasik"), ("genre:dance", "Dance/Electronic"),
        ("genre:oldies", "Oldies"), ("genre:hiphop", "HipHop"), ("genre:chill", "Chill/LoFi"),
        ("genre:talk", "Talk"), ("genre:sports", "Olahraga"), ("genre:other", "Lainnya"),
    ]),
    ("group:Indonesia", [
        ("nasional", "Nasional"), ("jabodetabek", "Jabodetabek"), ("jawa", "Jawa"),
        ("sumatera", "Sumatera"), ("kalimantan", "Kalimantan"), ("sulawesi", "Sulawesi"),
        ("bali-nusa", "Bali & Nusa"), ("maluku", "Maluku"), ("papua", "Papua"),
    ]),
    ("internasional", "Internasional"),
]
TV_FILTERS = [
    ("all", "Semua"), ("favorit", "★ Favorit"), ("nasional", "Nasional"), ("regional", "Regional"),
    ("religi", "Religi"), ("olahraga", "Olahraga"), ("film", "Film"),
    ("komedi", "Komedi"), ("hiburan", "Hiburan"), ("anak", "Anak"),
    ("musik", "Musik"), ("dokumenter", "Dokumenter"), ("berita", "Berita"),
]

RADIO_CONTROLS = '''        <label class="theme-toggle" title="Filter negara radio">
          Negara
          <select id="radio-country" aria-label="Filter negara radio">
            <option value="">Semua negara</option>
          </select>
        </label>'''

TV_CONTROLS = '''        <div class="sort-group" id="sort-group" role="group" aria-label="Urutkan kanal">
          <span class="sort-label">Urut:</span>
          <button type="button" class="sort-btn active" data-sort="name" aria-pressed="true">Nama</button>
          <button type="button" class="sort-btn" data-sort="location" aria-pressed="false">Lokasi</button>
          <button type="button" class="sort-btn" data-sort="category" aria-pressed="false">Kategori</button>
        </div>
        <label class="cache-toggle" title="Cache video HLS untuk jaringan lambat">
          Cache
          <select id="cache-size" aria-label="Ukuran cache video">
            <option value="off">Off</option>
            <option value="small">Kecil</option>
            <option value="medium">Sedang</option>
            <option value="large">Besar</option>
          </select>
        </label>
        <label class="theme-toggle" title="Mode scan kanal TV">
          Mode Scan
          <select id="scan-mode" aria-label="Mode scan kanal TV">
            <option value="preview" selected>Preview kecil</option>
            <option value="progress">Tanpa preview</option>
          </select>
        </label>'''

TV_MODE_SWITCH = '''<a href="radio.html" class="mode-switch-btn" id="tv-to-radio" aria-label="Pindah ke mode Radio" title="Pindah ke mode Radio">
          <span aria-hidden="true">📻</span> TV → Radio
        </a>'''

RADIO_MODE_SWITCH = '''<a href="tv.html" class="mode-switch-btn" id="radio-to-tv" aria-label="Pindah ke mode TV" title="Pindah ke mode TV">
          <span aria-hidden="true">📺</span> Radio → TV
        </a>'''

TEMPLATE = '''<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>{title} | TVRadioID</title>
  <meta name="description" content="{description}" />
  <meta name="theme-color" content="#0f172a" />
  <link rel="stylesheet" href="style.css?v=43" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body data-page="{page}">
  <script>try{{var t=localStorage.getItem('tvradio_theme');if(t)document.body.dataset.theme=t}}catch(e){{}}</script>
  <header class="header">
    <div class="container nav">
      <a href="index.html" class="brand" aria-label="TVRadioID — Gratis 100%">
        <span class="logo">TV<span>Radio</span>ID</span>
        <span class="tagline">Gratis 100%</span>
      </a>
      <div class="nav-right">
        {mode_switch}
        <button type="button" class="donate-btn" id="donate-btn" aria-label="Donasi via DANA" title="Donasi via DANA">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.6-4.8-9.5-9.1A5.7 5.7 0 0 1 12 5.5a5.7 5.7 0 0 1 9.5 6.4C19.6 16.2 12 21 12 21z"/></svg>
        </button>
        <button type="button" class="settings-btn" id="settings-fab" aria-label="Pengaturan" aria-expanded="false" aria-controls="settings-panel" title="Pengaturan">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94a7.43 7.43 0 0 0 .05-.94 7.43 7.43 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.28 7.28 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.88 2h-3.76a.5.5 0 0 0-.5.42l-.36 2.54c-.59.23-1.14.54-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.48a.5.5 0 0 0 .12.64l2.03 1.58a7.43 7.43 0 0 0-.05.94 7.43 7.43 0 0 0 .05.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .61.22l2.39-.96c.49.4 1.04.71 1.63.94l.36 2.54a.5.5 0 0 0 .5.42h3.76a.5.5 0 0 0 .5-.42l.36-2.54c.59-.23 1.14-.54 1.63-.94l2.39.96a.5.5 0 0 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z"/></svg>
        </button>
      </div>
    </div>
  </header>

  <div class="settings-backdrop" id="settings-backdrop" hidden></div>
  <section id="utama" class="section section-cards">
    <div class="container">
      <div class="quick-search">
        <span aria-hidden="true">🔎</span>
        <label class="sr-only" for="search">Cari kanal</label>
        <input type="search" id="search" placeholder="Cari nama kanal, kota, atau provinsi…" autocomplete="off" />
      </div>
      <div class="settings-panel" id="settings-panel" aria-label="Pengaturan">
        <div class="settings-panel-head">
          <strong>Pengaturan</strong>
          <button type="button" class="settings-close" id="settings-close" aria-label="Tutup pengaturan">✕</button>
        </div>
        <div class="toolbar">
          <button type="button" class="refresh-btn" id="refresh-btn" title="Muat ulang daftar dari stations.json">🔄 Perbarui</button>
          <button type="button" class="view-toggle" id="view-toggle" aria-pressed="true" title="Ubah ke tampilan daftar">☰ Daftar</button>
          <label class="hide-toggle"><input type="checkbox" id="hide-offline" checked /> Sembunyikan offline/geo-block</label>
          <label class="hide-toggle"><input type="checkbox" id="auto-next-buffer" checked /> Auto-next saat buffering lama</label>
          <button type="button" class="scan-btn" id="scan-btn" title="Scan kanal baru di kategori/filter ini">🔍 Scan Kanal</button>
          <button type="button" class="scan-btn rescan-btn" id="rescan-btn" title="Scan ulang kanal sesuai negara/kategori aktif, termasuk yang pernah EXCLUDE">♻️ Scan Ulang</button>
          <label class="theme-toggle" title="Tema UI">
            Tema
            <select id="theme-select" aria-label="Tema UI">
              <option value="dark">Default Gelap</option>
              <option value="win11">Windows 11</option>
              <option value="mac">Mac OS Tahoe</option>
              <option value="ubuntu">Ubuntu 26</option>
              <option value="minimalis">Minimalis</option>
            </select>
          </label>
          <label class="category-filter toolbar-category" for="filter-tabs">
            <span class="category-filter-label">Kategori</span>
            <select class="category-select" id="filter-tabs" aria-label="Filter kategori">
{tabs}
            </select>
          </label>
{tv_controls}
          <button type="button" class="country-clear" id="country-clear" hidden></button>
          <span class="count" id="station-count" aria-live="polite"></span>
        </div>
      </div>
      <p class="update-text" id="update-text" aria-live="polite"></p>
      <div class="station-list view-grid" id="station-list" role="list">
        <!-- diisi oleh script.js -->
      </div>
      <p id="station-empty" class="empty-msg" hidden>Tidak ada yang cocok.</p>
    </div>
  </section>

  <footer class="footer">
    <div class="container">
      <div class="footer-inner">
        <p class="footer-copy">TVRadioID by Apahudi 2026</p>
      </div>
    </div>
  </footer>

  <!-- Donasi -->
  <div class="donate-modal" id="donate-modal" hidden>
    <div class="donate-backdrop" id="donate-backdrop"></div>
    <div class="donate-card" role="dialog" aria-modal="true" aria-labelledby="donate-title">
      <button type="button" class="fp-close donate-close" id="donate-close" aria-label="Tutup">✕</button>
      <div class="donate-heart">❤️</div>
      <h2 id="donate-title">Dukung TVRadioID</h2>
      <p class="donate-sub">Scan QRIS dengan semua mobile banking & e-wallet</p>
      <img src="QRIS.png" alt="QRIS Donasi TVRadioID" class="donate-qris" loading="lazy" />
      <dl class="donate-details">
        <div><dt>Nama</dt><dd>Moh Agus Budiman</dd></div>
        <div><dt>Nomor DANA</dt><dd class="donate-number">085323073037</dd></div>
      </dl>
      <button type="button" class="donate-copy" id="donate-copy">Salin nomor DANA</button>
      <p class="donate-note">Terima kasih atas dukungan Anda.</p>
    </div>
  </div>

  <!-- Pemutar TV fullscreen -->
  <div class="video-modal" id="video-modal" hidden>
    <div class="video-modal-box" role="dialog" aria-modal="true" aria-labelledby="video-title">
      <div class="video-modal-header">
        <div class="video-modal-info">
          <span class="fp-type">📺</span>
          <div>
            <div class="fp-title" id="video-title">Channel TV</div>
            <div class="fp-sub" id="video-sub">Indonesia</div>
          </div>
        </div>
        <div class="video-nav">
          <button type="button" class="video-nav-btn" id="video-prev" aria-label="Kanal sebelumnya">‹ Prev Channel</button>
          <button type="button" class="video-nav-btn" id="video-next" aria-label="Kanal berikutnya">Next Channel ›</button>
          <button type="button" class="video-nav-btn video-fav-btn" id="video-fav" aria-label="Tambahkan ke favorit" aria-pressed="false" title="Tambahkan ke favorit">♡</button>
          <button type="button" class="video-nav-btn" id="video-cc" aria-label="Subtitle" aria-pressed="false">CC</button>
          <select id="video-cc-track" class="video-cc-select" aria-label="Pilih subtitle" hidden></select>
          <select id="video-quality" class="video-cc-select" aria-label="Pilih kualitas video" title="Kualitas video">
            <option value="auto">Auto (≤720p)</option>
            <option value="480p" selected>480p (awal)</option>
            <option value="720p">720p</option>
            <option value="max">Tertinggi</option>
          </select>
          <button class="fp-close" id="video-close" aria-label="Tutup pemutar video">✕</button>
        </div>
      </div>
      <div class="scan-progress" id="scan-progress" hidden>
        <div class="scan-progress-bar"><div class="scan-progress-fill" id="scan-progress-fill"></div></div>
        <div class="scan-progress-text" id="scan-progress-text"></div>
      </div>
      <div class="scan-body" id="scan-body">
        <div class="scan-list" id="scan-list" hidden></div>
        <div class="scan-video-wrap">
          <video id="video-player" controls playsinline autoplay></video>
          <div class="video-overlay" id="video-overlay" hidden>
            <div class="video-overlay-inner">
              <div class="video-spinner" aria-hidden="true"></div>
              <div class="video-overlay-text" id="video-overlay-text">Memuat…</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="floating-player" id="floating-player" hidden>
    <div class="fp-header">
      <span class="fp-type" id="fp-type">📻</span>
      <div class="fp-info">
        <div class="fp-title" id="fp-title">Judul Stasiun</div>
        <div class="fp-sub" id="fp-sub">Kota, Provinsi</div>
      </div>
      <button class="fp-close" id="fp-close" aria-label="Tutup pemutar">✕</button>
    </div>
    <div class="fp-controls">
      <button class="fp-play" id="fp-play" aria-label="Putar / Jeda">▶</button>
      <button class="fp-stop" id="fp-stop" aria-label="Berhenti">⏹</button>
      <div class="fp-volume">
        <label class="sr-only" for="fp-vol">Volume</label>
        <input type="range" id="fp-vol" min="0" max="1" step="0.1" value="1" />
      </div>
    </div>
    <div class="fp-status" id="fp-status">Siap</div>
  </div>

  <script src="hls.min.js?v=1"></script>
  <script src="stations-data.js?v=9"></script>
  <script src="script.js?v=45"></script>
</body>
</html>
'''


def tabs_html(items, active_value='all'):
    lines = []
    for value, label in items:
        if isinstance(label, list):
            lines.append(f'        <optgroup label="{value.replace("group:","")}">')
            for v,l in label:
                sel = ' selected' if v == active_value else ''
                lines.append(f'          <option value="{v}"{sel}>{l}</option>')
            lines.append('        </optgroup>')
        else:
            sel = ' selected' if value == active_value else ''
            lines.append(f'        <option value="{value}"{sel}>{label}</option>')
    return "\n".join(lines)


def build(page):
    if page == "radio":
        title = "Radio Indonesia"
        description = "Dengarkan stasiun radio streaming dari seluruh Indonesia dan dunia di TVRadioID."
        tabs = tabs_html(RADIO_FILTERS, 'all')
        tv_controls = RADIO_CONTROLS
        mode_switch = RADIO_MODE_SWITCH
    else:
        title = "TV Indonesia"
        description = "Nonton channel televisi live streaming dari seluruh Indonesia dan dunia di TVRadioID."
        tabs = tabs_html(TV_FILTERS, 'nasional')
        tv_controls = TV_CONTROLS
        mode_switch = TV_MODE_SWITCH
    data = dict(
        page=page, title=title, description=description,
        tabs=tabs, tv_controls=tv_controls, mode_switch=mode_switch,
    )
    (ROOT / f"{page}.html").write_text(TEMPLATE.format(**data), encoding="utf-8")
    print(f"written {page}.html")


build("radio")
build("tv")
