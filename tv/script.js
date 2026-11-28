/* =========================================
   RadioTV Indonesia — Script (halaman radio / TV)
   ========================================= */
(() => {
  'use strict';

  // localStorage bisa melempar SecurityError di WebView/private mode.
  // Semua akses melewati helper agar aplikasi tetap bisa dipakai tanpa storage.
  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, String(value)); } catch { /* ignore */ }
  }

  const page = document.body.dataset.page === 'tv' ? 'tv' : 'radio';
  const isTv = page === 'tv';

  // --- Data ---
  const dataEl = document.getElementById('stations-data');
  const DATA_URL = 'stations.json';
  const AUTO_REFRESH_MS = 24 * 60 * 60 * 1000;
  const LAST_REFRESH_KEY = 'tvradio_last_refresh';
  const OFFLINE_KEY = 'tvradio_offline_marks';
  const EXCLUDE_KEY = 'tvradio_exclude_geo';
  const VIEW_KEY = 'tvradio_view';
  const HIDE_KEY = 'tvradio_hide_offline';
  const SORT_KEY = 'tvradio_tv_sort';
  const CACHE_KEY = 'tvradio_cache_video';
  const SCAN_MODE_KEY = 'tvradio_scan_mode';
  // v2: playlist tidak lagi disimpan (live playlist harus selalu segar).
  const VIDEO_CACHE_NAME = 'tvradio-video-v2';
  const SEGMENT_CACHE_TTL_MS = 10 * 60 * 1000;
  const CACHE_PRESETS = {
    off: { enabled: false, maxEntries: 0, prefetchSegments: 0, prefetchBudgetMs: 0, maxBufferLength: 45, maxMaxBufferLength: 90, maxBufferSize: 45 * 1000 * 1000 },
    small: { enabled: true, maxEntries: 120, prefetchSegments: 6, prefetchBudgetMs: 2500, maxBufferLength: 30, maxMaxBufferLength: 60, maxBufferSize: 30 * 1000 * 1000 },
    medium: { enabled: true, maxEntries: 260, prefetchSegments: 12, prefetchBudgetMs: 4500, maxBufferLength: 60, maxMaxBufferLength: 120, maxBufferSize: 60 * 1000 * 1000 },
    large: { enabled: true, maxEntries: 600, prefetchSegments: 20, prefetchBudgetMs: 7000, maxBufferLength: 90, maxMaxBufferLength: 180, maxBufferSize: 90 * 1000 * 1000 },
  };
  // Hanya sumber yang benar-benar berupa playlist M3U8 (entry lain hanya halaman HTML).
  const ALT_SOURCES = [
    'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
  ];
  const ALT_CACHE_KEY = 'tvradio_alt_streams_v1';
  const ALT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;


  function dedupe(list) {
    const seen = new Set();
    return list.filter((s) => {
      if (!s || !s.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }

  let stations = [];
  try {
    const raw = dataEl ? JSON.parse(dataEl.textContent || '[]') : window.STATIONS_DATA;
    stations = dedupe(Array.isArray(raw) ? raw : []);
  } catch (e) {
    console.error('Gagal memuat data stasiun:', e);
  }

  // --- DOM ---
  const listEl = document.getElementById('station-list');
  const emptyEl = document.getElementById('station-empty');
  const countEl = document.getElementById('station-count');
  const filterTabs = document.getElementById('filter-tabs');
  const searchInput = document.getElementById('search');
  const refreshBtn = document.getElementById('refresh-btn');
  const updateText = document.getElementById('update-text');
  const hideOfflineInput = document.getElementById('hide-offline');
  const autoNextInput = document.getElementById('auto-next-buffer');
  const viewToggle = document.getElementById('view-toggle');
  const sortGroup = document.getElementById('sort-group');
  const cacheSizeSelect = document.getElementById('cache-size');
  const scanBtn = document.getElementById('scan-btn');
  const rescanBtn = document.getElementById('rescan-btn');
  const scanModeSelect = document.getElementById('scan-mode');
  const countryClear = document.getElementById('country-clear');
  const radioCountry = document.getElementById('radio-country');
  const themeSelect = document.getElementById('theme-select');
  const settingsFab = document.getElementById('settings-fab');
  const settingsPanel = document.getElementById('settings-panel');
  const settingsBackdrop = document.getElementById('settings-backdrop');
  const settingsClose = document.getElementById('settings-close');

  // Donation modal
  const donateBtn = document.getElementById('donate-btn');
  const donateModal = document.getElementById('donate-modal');
  const donateClose = document.getElementById('donate-close');
  const donateBackdrop = document.getElementById('donate-backdrop');
  const donateCopy = document.getElementById('donate-copy');
  const DONATE_NUMBER = '085323073037';

  // Audio player
  const fp = document.getElementById('floating-player');
  const fpType = document.getElementById('fp-type');
  const fpTitle = document.getElementById('fp-title');
  const fpSub = document.getElementById('fp-sub');
  const fpClose = document.getElementById('fp-close');
  const fpPlay = document.getElementById('fp-play');
  const fpStop = document.getElementById('fp-stop');
  const fpVol = document.getElementById('fp-vol');
  const fpStatus = document.getElementById('fp-status');

  // Video modal
  const videoModal = document.getElementById('video-modal');
  const videoPlayer = document.getElementById('video-player');
  const videoTitle = document.getElementById('video-title');
  const videoSub = document.getElementById('video-sub');
  const videoOverlay = document.getElementById('video-overlay');
  const videoOverlayText = document.getElementById('video-overlay-text');
  const videoClose = document.getElementById('video-close');
  const videoPrev = document.getElementById('video-prev');
  const videoNext = document.getElementById('video-next');
  const videoCc = document.getElementById('video-cc');
  const videoCcTrack = document.getElementById('video-cc-track');
  const videoFav = document.getElementById('video-fav');
  const videoQuality = document.getElementById('video-quality');
  const scanProgress = document.getElementById('scan-progress');
  const scanProgressFill = document.getElementById('scan-progress-fill');
  const scanProgressText = document.getElementById('scan-progress-text');
  const scanList = document.getElementById('scan-list');

  // --- State ---
  let currentStation = null;
  let audio = null;
  let hls = null;
  let videoHls = null;
  let videoStation = null;
  const CC_KEY = 'tvradio_cc';
  let ccEnabled = (storeGet(CC_KEY) || 'en') !== 'off';
  let ccTrackId = storeGet(CC_KEY) || 'en';
  // Key baru: preferensi lama "auto" tidak dibawa agar semua kanal mulai di 480p.
  const QUALITY_KEY = 'tvradio_quality_v2';
  const QUALITY_DEFAULT = '480p';
  function normalizeQualityPref(v) {
    return ['auto', '480p', '720p', 'max'].includes(v) || /^h:\d+$/.test(v || '')
      ? v : QUALITY_DEFAULT;
  }
  let qualityPref = normalizeQualityPref(storeGet(QUALITY_KEY));
  let pageFilter = isTv ? 'nasional' : 'all';
  let searchQuery = '';
  // Mode scan TV: preview video kecil (default) atau progress bar saja.
  let scanPreview = (storeGet(SCAN_MODE_KEY) || 'preview') !== 'progress';
  // URL query menang, lalu preferensi tersimpan; kalau belum ada, samakan dengan
  // default di beranda (Indonesia) agar daftar tidak langsung memuat 4000+ kanal.
  const countryParam = new URLSearchParams(location.search).get('country');
  const storedCountry = storeGet('tvradio_country');
  let countryFilters = (countryParam !== null ? countryParam : (storedCountry !== null ? storedCountry : 'ID'))
    .split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  let gridView = (storeGet(VIEW_KEY) || 'grid') === 'grid';
  let hideOffline = (storeGet(HIDE_KEY) || 'true') === 'true';
  const AUTO_NEXT_KEY = 'tvradio_autonext_buffer';
  let autoNextOnBuffer = (storeGet(AUTO_NEXT_KEY) || 'true') === 'true';
  let tvSort = storeGet(SORT_KEY) || 'name';
  function normalizeCacheSize(v) {
    if (v === 'true') return 'medium';
    if (v === 'false' || !v) return 'off';
    return CACHE_PRESETS[v] ? v : 'off';
  }
  let cacheSize = normalizeCacheSize(storeGet(CACHE_KEY));
  let cacheVideo = CACHE_PRESETS[cacheSize].enabled;
  let prefetchAbort = null;
  let prefetchTimer = null;
  let fragRecoveryTimer = null;
  let videoSession = 0;
  let videoStalledHandler = null;
  let bufferWatchdog = null;
  let bufferWatchdog2 = null;
  let bufferStartAt = 0;
  let bufferStartStationId = null;
  const BUFFER_STATS_KEY = 'tvradio_buffer_stats';
  let bufferStats = {};
  try { bufferStats = JSON.parse(storeGet(BUFFER_STATS_KEY) || '{}') || {}; } catch { bufferStats = {}; }
  function saveBufferStats() {
    try { storeSet(BUFFER_STATS_KEY, JSON.stringify(bufferStats)); } catch { /* ignore */ }
  }
  function setBufferStat(id, ms) {
    if (!id) return;
    bufferStats[id] = ms;
    saveBufferStats();
    refreshBufferLine(id);
    if (scanning) updateScanProgress();
  }
  let scanning = false;
  let scanOwnerBtn = null;
  let scanPrevMuted = false;
  let scanQueue = [];
  let scanIndex = 0;
  let scanTimer = null;
  let scanFailSafeTimer = null;
  function clearScanFailSafe() { if (scanFailSafeTimer) { clearTimeout(scanFailSafeTimer); scanFailSafeTimer = null; } }
  function markScanBad(station, reason) {
    if (!station) return;
    setBufferStat(station.id, 10000);
    try { markOffline(station, reason || 'Scan gagal'); } catch {}
    try { excludeStation(station, reason || 'Scan gagal'); } catch {}
  }
  function armScanFailSafe(station) {
    clearScanFailSafe();
    if (!scanning || !station) return;
    const id = station.id;
    scanFailSafeTimer = setTimeout(() => {
      scanFailSafeTimer = null;
      if (!scanning) return;
      const cur = isTv ? videoStation : currentStation;
      if (!cur || cur.id !== id) return;
      if (isTv && videoPlayer && !videoPlayer.paused && videoPlayer.readyState >= 2) return;
      if (!isTv && audio && !audio.paused && audio.readyState >= 2) return;
      markScanBad(cur, 'Scan timeout 10s');
      if (!isTv && fpStatus) fpStatus.textContent = 'Scan: gagal/timeout, lanjut…';
      advanceScan();
    }, 10000);
  }
  let scanInternalPlay = false;
  let scanAdvanceLock = 0;
  let scanModeTimer = null;
  function bufferLevel(ms) {
    if (!ms || ms <= 0) return '';
    if (ms < 3000) return 'green';
    if (ms < 5000) return 'yellow';
    return 'red';
  }
  function refreshBufferLine(id) {
    const row = findRow(id);
    if (!row) return;
    let line = row.querySelector('.row-buffer-line');
    const ms = bufferStats[id];
    const lvl = bufferLevel(ms);
    if (!lvl) { if (line) line.remove(); return; }
    if (!line) { line = document.createElement('span'); line.className = 'row-buffer-line'; row.appendChild(line); }
    line.className = 'row-buffer-line ' + lvl;
    line.title = `Buffer: ${(ms / 1000).toFixed(1)}s`;
  }
  let altStreamsReady = false;
  let altByName = new Map();

  function normalizeName(name) {
    return String(name || '').toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  function parseM3u8(text) {
    const entries = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length - 1; i++) {
      const line = lines[i].trim();
      if (line.startsWith('#EXTINF:')) {
        const comma = line.lastIndexOf(',');
        const name = comma >= 0 ? line.slice(comma + 1).trim() : '';
        const url = lines[i + 1].trim();
        if (name && url && /^https?:\/\//i.test(url)) {
          entries.push({ name, url });
        }
      }
    }
    return entries;
  }

  async function fetchPlaylistText(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  function loadAltFromStorage() {
    try {
      const raw = JSON.parse(storeGet(ALT_CACHE_KEY) || '{}');
      const now = Date.now();
      for (const [key, arr] of Object.entries(raw)) {
        if (!Array.isArray(arr)) continue;
        const valid = arr.filter(a => a.url && now - Number(a.at || 0) < ALT_CACHE_TTL_MS);
        if (valid.length) altByName.set(key, valid);
      }
    } catch { /* ignore */ }
  }
  function saveAltToStorage() {
    try {
      const raw = {};
      altByName.forEach((arr, key) => { raw[key] = arr; });
      storeSet(ALT_CACHE_KEY, JSON.stringify(raw));
    } catch { /* ignore */ }
  }

  async function loadAlternatives() {
    if (altStreamsReady) return altByName;
    altStreamsReady = true;
    loadAltFromStorage();
    let fetched = 0;
    for (const src of ALT_SOURCES) {
      try {
        const text = await fetchPlaylistText(src);
        const entries = parseM3u8(text);
        for (const e of entries) {
          const key = normalizeName(e.name);
          if (!key) continue;
          if (!altByName.has(key)) altByName.set(key, []);
          const arr = altByName.get(key);
          if (!arr.some(a => a.url === e.url)) {
            arr.push({ url: e.url, source: src, at: Date.now() });
            fetched++;
          }
        }
      } catch (err) {
        console.warn('Gagal muat playlist alternatif ' + src + ':', err.message);
      }
    }
    // Attach alternatif ke stasiun TV (nama, kota, provinsi).
    pageStations().filter((s) => s.type === 'tv').forEach((s) => {
      const alts = collectAlts(s);
      if (alts.length) s.alternatives = alts;
    });
    saveAltToStorage();
    return altByName;
  }

  function collectAlts(station) {
    const keys = [
      normalizeName(station.name),
      normalizeName(station.city || ''),
      normalizeName(station.province || ''),
      normalizeName((station.city || '') + ' ' + (station.province || '')),
    ];
    const seen = new Set();
    const out = [];
    for (const k of keys) {
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const arr = altByName.get(k) || [];
      for (const a of arr) {
        if (!seen.has(a.url)) { seen.add(a.url); out.push(a.url); }
      }
    }
    return out;
  }

  let lastRefresh = Number(storeGet(LAST_REFRESH_KEY)) || 0;
  let offlineMarks = loadOfflineMarks();
  let refreshing = false;

  const FAVORITES_KEY = 'tvradio_favorites';
  let favorites = loadFavorites();

  function loadFavorites() {
    try {
      const raw = storeGet(FAVORITES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }
  function saveFavorites() {
    try { storeSet(FAVORITES_KEY, JSON.stringify(favorites)); } catch { /* ignore */ }
  }
  function isFavorite(id) { return favorites.includes(id); }
  function toggleFavorite(id) {
    favorites = isFavorite(id) ? favorites.filter((f) => f !== id) : favorites.concat(id);
    saveFavorites();
  }
  function syncVideoFav() {
    if (!videoFav) return;
    const fav = Boolean(videoStation && isFavorite(videoStation.id));
    videoFav.classList.toggle('active', fav);
    videoFav.setAttribute('aria-pressed', String(fav));
    videoFav.textContent = fav ? '♥' : '♡';
    const label = fav ? 'Hapus dari favorit' : 'Tambahkan ke favorit';
    videoFav.title = label;
    videoFav.setAttribute('aria-label', label);
  }
  function toggleVideoFavorite() {
    if (!videoStation) return;
    const adding = !isFavorite(videoStation.id);
    toggleFavorite(videoStation.id);
    syncVideoFav();
    const btn = findRow(videoStation.id);
    const rowFav = btn && btn.querySelector('.row-fav');
    if (rowFav) {
      rowFav.classList.toggle('active', adding);
      rowFav.textContent = adding ? '♥' : '♡';
      rowFav.setAttribute('aria-pressed', String(adding));
    }
    toast(adding ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit');
  }

  // --- Status & refresh ---
  function loadOfflineMarks() {
    try {
      const raw = JSON.parse(storeGet(OFFLINE_KEY) || '{}');
      const now = Date.now();
      const clean = {};
      Object.entries(raw).forEach(([id, mark]) => {
        if (mark && now - Number(mark.at || 0) < AUTO_REFRESH_MS) clean[id] = mark;
      });
      return clean;
    } catch { return {}; }
  }
  function saveOfflineMarks() {
    try { storeSet(OFFLINE_KEY, JSON.stringify(offlineMarks)); } catch { /* ignore */ }
  }
  function loadExcludeMarks() {
    try { return JSON.parse(storeGet(EXCLUDE_KEY) || '{}') || {}; } catch { return {}; }
  }
  function saveExcludeMarks() {
    try { storeSet(EXCLUDE_KEY, JSON.stringify(excludeMarks)); } catch { /* ignore */ }
  }
  let excludeMarks = loadExcludeMarks();
  function isExcluded(station) {
    return Boolean(station && excludeMarks[station.id]);
  }
  function excludeStation(station, reason) {
    if (!station) return;
    excludeMarks[station.id] = { at: Date.now(), reason: reason || 'Geo-block/CORS' };
    saveExcludeMarks();
    // EXCLUDE bersifat permanen untuk daftar: langsung buang barisnya.
    render();
  }
  function unexcludeStation(station) {
    if (!station || !excludeMarks[station.id]) return;
    delete excludeMarks[station.id];
    saveExcludeMarks();
  }
  function clearScanVerdicts(items) {
    // Scan ulang harus melupakan hasil lama: EXCLUDE, offline, dan buffer lama.
    items.forEach((s) => {
      delete excludeMarks[s.id];
      delete offlineMarks[s.id];
      delete bufferStats[s.id];
    });
    saveExcludeMarks();
    saveOfflineMarks();
    saveBufferStats();
    render();
  }
  function statusOf(station) {
    if (offlineMarks[station.id]) return 'offline';
    return station.status || 'unknown';
  }
  function offlineReason(station) {
    const mark = offlineMarks[station.id];
    if (mark && mark.reason) return mark.reason;
    if (station.status === 'offline') {
      const code = station.httpCode ? ` (HTTP ${station.httpCode})` : '';
      return `Server stream tidak merespons saat pengecekan${code}.`;
    }
    return 'Kanal ditandai offline.';
  }
  const GEO_BLOCK_CODES = new Set([400, 401, 403, 405, 406, 429, 451]);
  function isGeoBlocked(station) {
    if (!station) return false;
    const code = Number(station.httpCode || 0);
    if (GEO_BLOCK_CODES.has(code)) return true;
    const mark = offlineMarks[station.id];
    const reason = String((mark && mark.reason) || '');
    return /geo-block|cors|alternatif gagal/i.test(reason);
  }
  function markOffline(station, reason) {
    if (!station) return;
    offlineMarks[station.id] = { at: Date.now(), reason };
    saveOfflineMarks();
    if (/geo-block|cors/i.test(String(reason || '')) || GEO_BLOCK_CODES.has(Number(station.httpCode || 0))) {
      excludeStation(station, reason || 'Geo-block/CORS');
    }
    refreshStatusUI();
  }
  function markOnline(station) {
    if (!station) return;
    let changed = false;
    if (offlineMarks[station.id]) { delete offlineMarks[station.id]; saveOfflineMarks(); changed = true; }
    if (excludeMarks[station.id]) { delete excludeMarks[station.id]; saveExcludeMarks(); changed = true; }
    if (changed) refreshStatusUI();
  }

  function updateStatusBadges() {
    const byId = new Map(stations.map((s) => [s.id, s]));
    listEl.querySelectorAll('.row').forEach((row) => {
      const station = byId.get(row.dataset.id);
      if (!station) return;
      const status = statusOf(station);
      row.dataset.status = status;
      const actions = row.querySelector('.row-actions');
      if (!actions) return;
      let badge = actions.querySelector('.row-status');
      if (status === 'unknown') {
        if (badge) badge.remove();
        return;
      }
      if (!badge) {
        badge = document.createElement('span');
        actions.prepend(badge);
      }
      if (status === 'offline') {
        badge.className = 'row-status offline';
        badge.textContent = 'Off';
        badge.title = offlineReason(station);
      } else {
        badge.className = 'row-status online';
        badge.textContent = '';
        badge.title = 'Stream aktif saat pengecekan terakhir';
      }
    });
  }

  function refreshStatusUI() {
    if (hideOffline) render();
    else updateStatusBadges();
    updateInfoBar();
  }

  function formatWhen(ts) {
    if (!ts) return 'data bawaan halaman';
    try {
      return new Date(ts).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    } catch { return new Date(ts).toLocaleString(); }
  }

  function pageStations() {
    return stations.filter((s) => s.type === page);
  }

  // Notifikasi singkat menggantikan bar status yang dihapus.
  let toastTimer = null;
  function toast(message) {
    let el = document.getElementById('app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  function updateInfoBar(message) {
    if (message) {
      if (updateText) updateText.textContent = message;
      else toast(message);
      return;
    }
    if (!updateText) return;
    const own = pageStations();
    const offline = own.filter((s) => statusOf(s) === 'offline').length;
    const unknown = own.filter((s) => statusOf(s) === 'unknown').length;
    updateText.textContent =
      `${own.length} ${isTv ? 'kanal' : 'stasiun'} · ${formatWhen(lastRefresh)} · ${offline} offline` +
      (unknown ? ` · ${unknown} belum terverifikasi` : '');
  }

  async function refreshData(manual) {
    if (refreshing) return;
    refreshing = true;
    if (manual && updateText) updateInfoBar('Memuat daftar terbaru…');
    if (refreshBtn) refreshBtn.classList.add('busy');
    try {
      if (location.protocol === 'file:') {
        throw new Error('buka lewat server (http), bukan file://');
      }
      const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const fresh = dedupe(await res.json());
      if (!fresh.length) throw new Error('data kosong');
      const sameOrder =
        fresh.length === stations.length &&
        fresh.every((s, i) => s.id === stations[i].id);
      const scrollY = window.scrollY;
      if (sameOrder) {
        // Objek yang sama dipakai baris, jadi URL/status baru langsung terpakai.
        fresh.forEach((s, i) => Object.assign(stations[i], s));
      } else {
        stations = fresh;
        render();
      }
      lastRefresh = Date.now();
      try { storeSet(LAST_REFRESH_KEY, String(lastRefresh)); } catch { /* ignore */ }
      let changedExclude = false;
      fresh.forEach((s) => {
        if (excludeMarks[s.id]) {
          const code = Number(s.httpCode || 0);
          if (s.status === 'online' && !GEO_BLOCK_CODES.has(code)) {
            delete excludeMarks[s.id];
            changedExclude = true;
          }
        }
      });
      if (changedExclude) saveExcludeMarks();
      refreshStatusUI();
      if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
      if (manual) toast('Daftar diperbarui');
    } catch (err) {
      updateInfoBar(`Gagal memperbarui (${err.message}). Menampilkan data tersimpan.`);
    } finally {
      refreshing = false;
      if (refreshBtn) refreshBtn.classList.remove('busy');
    }
  }

  // --- Helpers ---
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Cari baris tanpa menyisipkan id ke selector CSS (id berasal dari data).
  function findRow(id) {
    if (!listEl) return null;
    return Array.from(listEl.querySelectorAll('.row')).find((el) => el.dataset.id === String(id)) || null;
  }

  function regionOf(station) {
    if (station.province && station.province !== 'Indonesia') return station.province;
    return 'Indonesia';
  }

  function flagEmoji(cc) {
    const code = String(cc || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return '';
    return String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));
  }

  function matchesSearch(s, q) {
    if (!q) return true;
    const needle = q.toLowerCase();
    return [s.name, s.city, s.province, s.desc, s.category]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(needle));
  }

  function radioGenre(s) {
    const name = String(s.name || '').toLowerCase();
    const tags = Array.isArray(s.tags) ? s.tags.join(' ').toLowerCase() : String(s.tags || '').toLowerCase();
    const hay = name + ' ' + tags + ' ' + String(s.genre||'').toLowerCase();
    const map = [
      ['religious', /relig|islam|quran|qur'an|gospel|church|bible|christ|hindu|buddha/],
      ['news', /news|berita|talk news|informasi/],
      ['talk', /talk|podcast|wawancara|diskusi/],
      ['sports', /sport|bola|football|soccer/],
      ['jazz', /jazz|smooth jazz/],
      ['classical', /classic|klasik|symphony|orchestra|baroque/],
      ['rock', /rock|metal|punk|alternative/],
      ['hiphop', /hip ?hop|rap|r&b|rnb/],
      ['dance', /dance|edm|electro|house|trance|techno|club/],
      ['chill', /chill|lofi|lo-fi|ambient|relax|easy/],
      ['oldies', /oldies|80s|90s|70s|60s|retro|nostalgia/],
      ['pop', /pop|hits|top 40|chart/],
    ];
    for (const [g, re] of map) if (re.test(hay)) return g;
    return 'other';
  }
  function matchesFilter(s, filter) {
    if (filter === 'all') return true;
    if (filter === 'favorit') return isFavorite(s.id);
    if (filter.startsWith('genre:')) {
      if (s.type !== 'radio') return false;
      return radioGenre(s) === filter.slice(6);
    }
    if (filter === 'internasional') return s.type === 'radio' && (s.category === 'internasional' || (String(s.country||'').toUpperCase() !== 'ID' && s.country));
    return s.category === filter;
  }

  // --- Urutan kanal TV: nama / lokasi / kategori ---
  function sortItems(items) {
    if (!isTv) return items;
    const arr = items.slice();
    const byName = (a, b) => String(a.name || '')
      .localeCompare(String(b.name || ''), 'id', { numeric: true, sensitivity: 'base' });
    if (tvSort === 'location') {
      arr.sort((a, b) =>
        String(regionOf(a)).localeCompare(String(regionOf(b)), 'id', { sensitivity: 'base' }) ||
        String(a.city || '').localeCompare(String(b.city || ''), 'id', { sensitivity: 'base' }) ||
        byName(a, b));
    } else if (tvSort === 'category') {
      arr.sort((a, b) =>
        String(a.category || 'lainnya').localeCompare(String(b.category || 'lainnya'), 'id', { sensitivity: 'base' }) ||
        byName(a, b));
    } else {
      arr.sort(byName);
    }
    return arr;
  }

  function syncSortUI() {
    if (!sortGroup) return;
    sortGroup.querySelectorAll('.sort-btn').forEach((b) => {
      const active = b.dataset.sort === tvSort;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  function applySort(value) {
    tvSort = ['name', 'location', 'category'].includes(value) ? value : 'name';
    try { storeSet(SORT_KEY, tvSort); } catch { /* ignore */ }
    syncSortUI();
    render();
  }

  function scanScopeStation(s) {
    // Ruang lingkup Scan Ulang: negara + kategori yang sedang aktif.
    // EXCLUDE / offline / riwayat buffer sengaja tidak dipakai di sini.
    return s.type === page &&
      (!countryFilters.length || countryFilters.includes(String(s.country || '').toUpperCase())) &&
      matchesFilter(s, pageFilter);
  }
  function visibleStation(s) {
    if (isExcluded(s)) return false;
    // TV hanya menampilkan kanal yang sudah terukur <5 detik; kanal belum
    // discan tetap tampil agar daftar tidak kosong saat pertama dibuka.
    if (isTv && bufferStats[s.id] !== undefined && Number(bufferStats[s.id]) >= 5000) return false;
    const lvl = bufferLevel(bufferStats[s.id]);
    return s.type === page &&
      !(hideOffline && (statusOf(s) === 'offline' || isGeoBlocked(s) || lvl === 'red' || lvl === 'yellow')) &&
      (!countryFilters.length || countryFilters.includes(String(s.country || '').toUpperCase())) &&
      matchesFilter(s, pageFilter) &&
      matchesSearch(s, searchQuery);
  }

  function markPlayingRow() {
    listEl.querySelectorAll('.row.is-playing').forEach((el) => el.classList.remove('is-playing'));
    if (!currentStation) return;
    const row = findRow(currentStation.id);
    if (row) row.classList.add('is-playing');
  }

  // --- Render row ---
  function createRow(station) {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.id = station.id;
    const status = statusOf(station);
    row.dataset.status = status;
    row.setAttribute('role', 'listitem');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-label', `Putar ${station.name}`);

    const favActive = isFavorite(station.id);
    const ICONS = {
      radio: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="8" width="20" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3H9"/><circle cx="8" cy="14.5" r="2.6"/><path d="M14.5 12.5H19M14.5 16.5H19"/></svg>',
      tv: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2.5"/><path d="M17 2l-5 5-5-5"/></svg>'
    };
    const icon = ICONS[isTv ? 'tv' : 'radio'];
    const logo = station.logo
      ? `${icon}<img src="${escapeHtml(station.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
      : icon;
    const statusBadge = status === 'offline'
      ? `<span class="row-status offline" title="${escapeHtml(offlineReason(station))}">Off</span>`
      : status === 'online'
        ? '<span class="row-status online" title="Stream aktif saat pengecekan terakhir"></span>'
        : '';
    const flag = flagEmoji(station.country);
    const flagHtml = flag ? `<span class="row-flag" title="${escapeHtml(station.country || '')}">${flag}</span>` : '';

    row.innerHTML = `
      <div class="row-logo">${logo}</div>
      <div class="row-main">
        <span class="row-name">${flagHtml}${escapeHtml(station.name)}</span>
        <span class="row-region">${escapeHtml(regionOf(station))}</span>
      </div>
      <div class="row-actions">
        ${statusBadge}
        <button class="row-fav ${favActive ? 'active' : ''}" type="button"
          aria-label="Favorit ${escapeHtml(station.name)}" aria-pressed="${favActive}">${favActive ? '♥' : '♡'}</button>
        <button class="row-play" type="button" aria-label="Putar ${escapeHtml(station.name)}">▶</button>
      </div>
    `;

    const logoImg = row.querySelector('.row-logo img');
    if (logoImg) logoImg.addEventListener('error', () => logoImg.remove());

    const favBtn = row.querySelector('.row-fav');
    const playBtn = row.querySelector('.row-play');
    // Di TV, baris adalah satu-satunya target fokus remote.
    if (isTv) {
      favBtn.tabIndex = -1;
      playBtn.tabIndex = -1;
    }

    const play = (e) => {
      if (e) e.stopPropagation();
      playStation(station);
    };
    const toggleFav = (e) => {
      if (e) e.stopPropagation();
      toggleFavorite(station.id);
      render();
      const rowAfter = findRow(station.id);
      if (rowAfter) {
        const btn = rowAfter.querySelector('.row-fav');
        if (btn) btn.focus();
      }
    };
    row.addEventListener('click', (e) => {
      if (e.target.closest('.row-fav')) return;
      play();
    });
    row.addEventListener('keydown', (e) => {
      if (e.target.closest('.row-fav')) return;
      const key = e.key;
      if (key === 'f' || key === 'F') { e.preventDefault(); toggleFav(); return; }
      if (key === 'Enter' || key === ' ') { e.preventDefault(); play(); }
    });
    row.addEventListener('focus', () => {
      row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    playBtn.addEventListener('click', play);
    favBtn.addEventListener('click', toggleFav);

    const msBuf = bufferStats[station.id];
    const lvlBuf = bufferLevel(msBuf);
    if (lvlBuf) {
      const line = document.createElement('span');
      line.className = 'row-buffer-line ' + lvlBuf;
      line.title = `Buffer: ${(msBuf / 1000).toFixed(1)}s`;
      row.appendChild(line);
    }
    if (currentStation && currentStation.id === station.id) row.classList.add('is-playing');
    return row;
  }

  function render() {
    const items = sortItems(stations.filter(visibleStation));
    const frag = document.createDocumentFragment();
    const groupByAlpha = !gridView && isTv && tvSort === 'name';
    const showFavSection = pageFilter !== 'favorit';
    const favItems = showFavSection ? items.filter((s) => isFavorite(s.id)) : [];
    const restItems = showFavSection ? items.filter((s) => !isFavorite(s.id)) : items;

    if (favItems.length) {
      const sep = document.createElement('div');
      sep.className = 'list-group fav-group';
      sep.setAttribute('role', 'separator');
      sep.textContent = '★ Favorit';
      frag.appendChild(sep);
      favItems.forEach((s) => frag.appendChild(createRow(s)));
    }

    let lastLetter = '';
    restItems.forEach((s) => {
      if (groupByAlpha) {
        const raw = String(s.name || '').trim();
        const ch = raw ? raw[0].toUpperCase() : '#';
        const letter = /[A-Z0-9]/.test(ch) ? (/[0-9]/.test(ch) ? '0-9' : ch) : '#';
        if (letter !== lastLetter) {
          lastLetter = letter;
          const sep = document.createElement('div');
          sep.className = 'list-group';
          sep.setAttribute('role', 'separator');
          sep.textContent = letter;
          frag.appendChild(sep);
        }
      }
      frag.appendChild(createRow(s));
    });
    listEl.replaceChildren(frag);

    emptyEl.hidden = items.length !== 0;
    if (countryClear) {
      if (countryFilters.length) {
        let label = countryFilters.length === 1 ? countryFilters[0] : `${countryFilters.length} negara`;
        if (countryFilters.length === 1) { try { label = new Intl.DisplayNames(['id'], { type: 'region' }).of(countryFilters[0]) || label; } catch {} }
        countryClear.hidden = false;
        countryClear.textContent = `🌍 ${label} ✕`;
      } else {
        countryClear.hidden = true;
        countryClear.textContent = '';
      }
    }
    if (countEl) countEl.textContent = `${items.length} ${isTv ? 'kanal' : 'stasiun'}`;
  }

  function applyView() {
    listEl.classList.toggle('view-grid', gridView);
    if (!viewToggle) return;
    viewToggle.textContent = gridView ? '☰ Daftar' : '▦ Grid';
    viewToggle.setAttribute('aria-pressed', String(gridView));
    viewToggle.title = gridView ? 'Kembali ke tampilan daftar' : 'Ubah ke tampilan grid';
  }

  // --- Audio player ---
  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('playing', () => {
      setStatus('Sedang diputar');
      markOnline(currentStation);
      if (scanning && currentStation && bufferStartAt && bufferStartStationId === currentStation.id) {
        setBufferStat(currentStation.id, Date.now() - bufferStartAt);
        bufferStartAt = 0; bufferStartStationId = null;
        clearBufferWatchdog();
        setTimeout(() => { if (scanning) advanceScan(); }, 200);
      }
    });
    audio.addEventListener('pause', () => { if (currentStation) setStatus('Dijeda'); });
    audio.addEventListener('waiting', () => setStatus('Memuat…'));
    audio.addEventListener('error', () => {
      if (!currentStation || !audio.getAttribute('src')) return;
      setStatus('Gagal memuat stream. Coba stasiun lain.');
      markOffline(currentStation, 'Gagal diputar di browser ini (bisa geo-blocked/CORS).');
      if (scanning) { clearBufferWatchdog(); setTimeout(() => { if (scanning) advanceScan(); }, 300); }
    });
    audio.addEventListener('ended', () => setStatus('Stream berakhir'));
    return audio;
  }
  function setStatus(msg) { if (fpStatus) fpStatus.textContent = msg; }
  function setOverlayLevel(level) {
    if (!videoOverlay) return;
    videoOverlay.classList.remove('level-green', 'level-yellow', 'level-red');
    if (level) videoOverlay.classList.add('level-' + level);
  }
  function showVideoOverlay(msg, level) {
    if (videoOverlayText) videoOverlayText.textContent = msg || 'Memuat…';
    if (level !== undefined) setOverlayLevel(level || '');
    if (videoOverlay) videoOverlay.hidden = false;
  }
  function hideVideoOverlay() {
    if (videoOverlay) { videoOverlay.hidden = true; setOverlayLevel(''); }
  }
  function setVideoStatus(msg) {
    const m = String(msg || '');
    const watchdogActive = !!(bufferWatchdog || bufferWatchdog2);
    if (/memuat|buffer|menyimpan|cache|mencoba alternatif|menghubungkan/i.test(m)) {
      if (!watchdogActive) showVideoOverlay(m);
      else if (videoOverlayText) videoOverlayText.textContent = m;
    } else if (/sedang ditonton|klik tombol putar|dijeda|stream berakhir/i.test(m)) {
      hideVideoOverlay();
      if (/sedang ditonton/i.test(m)) clearBufferWatchdog();
    } else if (/gagal|tidak tersedia|offline|geo-block/i.test(m)) {
      // Status bar bawah dihapus; error tetap terlihat singkat di overlay video.
      showVideoOverlay(m, 'red');
    }
    if (/memuat stream|buffer|mencoba alternatif/i.test(m) && !/menyimpan video ke cache/i.test(m)) armBufferWatchdog();
  }

  function stopAudio() {
    if (hls) { try { hls.destroy(); } catch { /* ignore */ } hls = null; }
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    if (fpPlay) fpPlay.textContent = '▶';
  }

  // --- Cache video (Cache Storage) ---
  function videoCacheSupported() {
    return 'caches' in window && window.isSecureContext;
  }

  function openVideoCache() {
    return caches.open(VIDEO_CACHE_NAME);
  }

  function cachePreset() { return CACHE_PRESETS[cacheSize] || CACHE_PRESETS.off; }
  async function pruneVideoCache() {
    try {
      const preset = cachePreset();
      if (!preset.enabled) return;
      const cache = await openVideoCache();
      const keys = await cache.keys();
      const extra = keys.length - preset.maxEntries;
      for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
    } catch { /* ignore */ }
  }

  function fetchWithTimeout(url, ms, outerSignal, priority) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    if (outerSignal) {
      if (outerSignal.aborted) ctrl.abort();
      else outerSignal.addEventListener('abort', () => ctrl.abort(), { once: true });
    }
    const opts = { signal: ctrl.signal, cache: 'no-store' };
    if (priority) opts.priority = priority; // didukung Chromium, diabaikan browser lain
    return fetch(url, opts).finally(() => clearTimeout(timer));
  }

  function abortPrefetch() {
    if (prefetchAbort) {
      try { prefetchAbort.abort(); } catch { /* ignore */ }
      prefetchAbort = null;
    }
    if (prefetchTimer) { clearTimeout(prefetchTimer); prefetchTimer = null; }
  }

  function absoluteUrl(url, base) {
    try { return new URL(url, base || location.href).href; }
    catch { return String(url || ''); }
  }

  function playbackBufferedEnd() {
    if (!videoPlayer) return 0;
    const t = videoPlayer.currentTime || 0;
    if (!videoPlayer.buffered || !videoPlayer.buffered.length) return t;
    let end = t;
    for (let i = 0; i < videoPlayer.buffered.length; i++) {
      const s = videoPlayer.buffered.start(i);
      const e = videoPlayer.buffered.end(i);
      if (s <= t + 0.25 && e >= t) end = Math.max(end, e);
    }
    return end;
  }

  // Cache hanya segmen (URL unik), bukan playlist live. Playlist yang di-cache
  // bisa membuat pemutar tertinggal dari live edge dan akhirnya stall.
  async function prefetchLiveSegments(signal) {
    if (!cacheVideo || !videoCacheSupported() || !videoHls) return;
    // Jangan menguras kuota / bandwidth saat jaringan lambat atau hemat data.
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (/2g/.test(conn.effectiveType || '') || conn.saveData)) return;
    const priority = 'high'; // dipanggil setelah playing, bukan saat startup
    const idx = videoHls.currentLevel >= 0 ? videoHls.currentLevel
      : (videoHls.autoLevel >= 0 ? videoHls.autoLevel : 0);
    const level = videoHls.levels && videoHls.levels[idx];
    const frags = level && level.details && Array.isArray(level.details.fragments)
      ? level.details.fragments : [];
    if (!frags.length) return;

    // Mulai dari segmen di luar buffer yang sudah dimuat hls.js.
    const from = playbackBufferedEnd();
    const base = level.url || videoHls.url || location.href;
    const targets = frags
      .filter((f) => f && f.url && Number(f.start) >= from - 0.25)
      .slice(0, cachePreset().prefetchSegments || 0)
      .map((f) => absoluteUrl(f.url, base))
      .filter((u) => /^https?:/i.test(u) && !/\.m3u8(\?|$)/i.test(u));
    if (!targets.length) return;

    const cache = await openVideoCache();
    let cursor = 0;
    const workers = Array.from({ length: Math.min(3, targets.length) }, async () => {
      while (cursor < targets.length) {
        if (signal.aborted) return;
        const seg = targets[cursor++];
        try {
          if (await cache.match(seg)) continue;
          const res = await fetchWithTimeout(seg, 10000, signal, priority);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          if (signal.aborted) return;
          await cache.put(seg, new Response(buf, {
            headers: {
              'Content-Type': res.headers.get('Content-Type') || 'video/mp2t',
              'X-TVRadio-Cached-At': String(Date.now()),
            },
          }));
        } catch { /* lanjut ke segmen berikutnya */ }
      }
    });
    await Promise.all(workers);
    await pruneVideoCache();
  }

  // Jalan setelah video benar-benar playing, bukan sebelum diputar: tidak ada
  // kompetisi bandwidth saat startup dan kanal bisa langsung tampil.
  function scheduleLivePrefetch(station, session) {
    abortPrefetch();
    if (!cacheVideo || !videoCacheSupported() || scanning) return;
    prefetchAbort = new AbortController();
    const signal = prefetchAbort.signal;
    prefetchTimer = setTimeout(() => {
      prefetchTimer = null;
      if (signal.aborted || session !== videoSession || videoStation !== station) return;
      prefetchLiveSegments(signal).catch(() => {});
    }, 800);
  }

  // Loader hls.js: pakai cache bila ada, simpan respons baru ke cache.
  function createCachingLoader() {
    const Base = window.Hls.DefaultConfig.loader;

    function CachingLoader(config) {
      this.inner = new Base(config);
      this.stats = this.inner.stats;
    }
    CachingLoader.prototype.load = function (context, config, callbacks) {
      const self = this;
      const url = context.url;
      // Hanya segmen video. Playlist live SELALU diambil ulang supaya live edge tidak basi.
      const isSegment = context.type === 'fragment' && !/\.m3u8(\?|$)/i.test(url);
      const canCache = cacheVideo && isSegment && /^https?:/i.test(url) &&
        context.rangeStart == null && context.rangeEnd == null;
      if (!canCache) { self.inner.load(context, config, callbacks); return; }

      openVideoCache().then((cache) => cache.match(url)).then((hit) => {
        const cachedAt = hit ? Number(hit.headers.get('X-TVRadio-Cached-At') || 0) : 0;
        const fresh = Boolean(cachedAt && Date.now() - cachedAt < SEGMENT_CACHE_TTL_MS);
        if (fresh) {
          hit.arrayBuffer().then((data) => {
            const stats = self.inner.stats;
            stats.loaded = data.byteLength;
            stats.total = data.byteLength;
            stats.loading.start = stats.loading.start || performance.now();
            stats.loading.first = performance.now();
            stats.loading.end = performance.now();
            stats.bwEstimate = Math.max(stats.bwEstimate || 0, 8000000);
            callbacks.onSuccess({ url, data, code: 200 }, stats, context, hit);
          }).catch(() => self.inner.load(context, config, callbacks));
          return;
        }
        const wrapped = {
          onSuccess(response, stats, ctx, networkDetails) {
            try {
              if (response && response.data != null) {
                const body = typeof response.data === 'string' ? response.data : response.data.slice(0);
                const headers = { 'X-TVRadio-Cached-At': String(Date.now()) };
                const ct = networkDetails && networkDetails.getResponseHeader
                  ? networkDetails.getResponseHeader('Content-Type') : null;
                if (ct) headers['Content-Type'] = ct;
                cache.put(url, new Response(body, { headers })).then(pruneVideoCache).catch(() => {});
              }
            } catch { /* ignore */ }
            callbacks.onSuccess(response, stats, ctx, networkDetails);
          },
          onError: callbacks.onError,
          onTimeout: callbacks.onTimeout,
          onProgress: callbacks.onProgress,
        };
        self.inner.load(context, config, wrapped);
      }).catch(() => self.inner.load(context, config, callbacks));
    };
    CachingLoader.prototype.abort = function () {
      try { this.inner.abort(); } catch { /* ignore */ }
    };
    CachingLoader.prototype.destroy = function () {
      try { this.inner.destroy(); } catch { /* ignore */ }
    };
    CachingLoader.prototype.getCacheAge = function () {
      return this.inner.getCacheAge ? this.inner.getCacheAge() : null;
    };
    CachingLoader.prototype.getResponseHeader = function (name) {
      return this.inner.getResponseHeader ? this.inner.getResponseHeader(name) : null;
    };
    return CachingLoader;
  }

  function visibleTvItems() {
    return sortItems(stations.filter(visibleStation));
  }
  function glowNavBtn(btn) {
    if (!btn) return;
    btn.classList.add('glow');
    clearTimeout(btn._glowTimer);
    btn._glowTimer = setTimeout(() => btn.classList.remove('glow'), 350);
  }
  function clearBufferWatchdog() {
    if (bufferWatchdog) { clearTimeout(bufferWatchdog); bufferWatchdog = null; }
    if (bufferWatchdog2) { clearTimeout(bufferWatchdog2); bufferWatchdog2 = null; }
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
    if (fragRecoveryTimer) { clearTimeout(fragRecoveryTimer); fragRecoveryTimer = null; }
  }
  // hls.js dipasang ulang tiap ganti kanal: listener lama harus dilepas.
  function detachVideoStalled() {
    if (videoStalledHandler && videoPlayer) {
      try { videoPlayer.removeEventListener('stalled', videoStalledHandler); } catch { /* ignore */ }
    }
    videoStalledHandler = null;
  }
  function armBufferWatchdog() {
    if (bufferWatchdog || bufferWatchdog2 || scanTimer) return;
    if (!videoStation || videoModal.hidden) return;
    const station = videoStation;
    const session = videoSession;
    bufferStartAt = Date.now();
    bufferStartStationId = station.id;
    showVideoOverlay(scanning ? 'Scanning…' : 'Memuat video…', 'green');

    if (scanning) {
      bufferWatchdog = setTimeout(() => {
        bufferWatchdog = null;
        if (session !== videoSession || videoStation !== station) return;
        setBufferStat(station.id, 4000);
        showVideoOverlay('Scan: 3-5s (kuning)…', 'yellow');
      }, 3000);
      bufferWatchdog2 = setTimeout(() => {
        bufferWatchdog2 = null;
        if (session !== videoSession || videoStation !== station) return;
        setBufferStat(station.id, 7000);
        showVideoOverlay('Scan: 6-10s (merah)…', 'red');
      }, 6000);
      scanTimer = setTimeout(() => {
        scanTimer = null;
        if (session !== videoSession || videoStation !== station) return;
        // 10 detik tanpa gambar = kanal bermasalah: EXCLUDE dan lanjut scan.
        markScanBad(station, 'Scan timeout 10s');
        showVideoOverlay('Scan: timeout 10s · kanal dilewati', 'red');
        clearBufferWatchdog();
        clearScanFailSafe();
        setTimeout(() => { if (scanning) advanceScan(); }, 250);
      }, 10000);
      return;
    }

    bufferWatchdog = setTimeout(() => {
      bufferWatchdog = null;
      if (session !== videoSession || videoStation !== station || videoModal.hidden) return;
      if (videoPlayer && videoPlayer.paused) return;
      setBufferStat(station.id, 3000);
      showVideoOverlay('Memuat lambat… (3s)', 'yellow');
    }, 3000);

    bufferWatchdog2 = setTimeout(() => {
      bufferWatchdog2 = null;
      if (session !== videoSession || videoStation !== station || videoModal.hidden) return;
      if (videoPlayer && videoPlayer.paused) return;
      setBufferStat(station.id, 6000);
      showVideoOverlay('Buffering lama… (6s)', 'red');
    }, 6000);

    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (session !== videoSession || videoStation !== station || videoModal.hidden) return;
      if (videoPlayer && videoPlayer.paused) return;
      setBufferStat(station.id, 10000);
      showVideoOverlay('Buffering > 10 detik', 'red');
      if (!autoNextOnBuffer) {
        clearBufferWatchdog();
        armBufferWatchdog();
        showVideoOverlay('Menunggu buffering… (auto-next off)', 'yellow');
        return;
      }
      const move = window.confirm('Buffering lebih dari 10 detik. Pindah ke kanal berikutnya?\n\nOK = Pindah, Batal = Tetap menunggu.');
      if (session !== videoSession || videoStation !== station) return;
      if (move) {
        markOffline(station, 'Buffering > 10 detik');
        excludeStation(station, 'Buffering > 10 detik');
        switchVideoBy(1);
      } else {
        clearBufferWatchdog();
        armBufferWatchdog();
        showVideoOverlay('Menunggu buffering…', 'yellow');
      }
    }, 10000);
  }
  function switchVideoBy(delta) {
    if (!isTv) return;
    const items = visibleTvItems();
    if (!items.length) return;
    const idx = videoStation ? items.findIndex((s) => s.id === videoStation.id) : -1;
    const next = idx < 0 ? 0 : (idx + delta + items.length) % items.length;
    glowNavBtn(delta < 0 ? videoPrev : videoNext);
    playVideo(items[next]);
  }

  function setScanMode(on) {
    if (scanModeTimer) { clearTimeout(scanModeTimer); scanModeTimer = null; }
    const active = Boolean(on);
    if (videoModal) {
      videoModal.classList.toggle('scan-mode', active);
      videoModal.classList.toggle('scan-preview', active && scanPreview);
      videoModal.classList.toggle('scan-progress-only', active && !scanPreview);
    }
    if (scanProgress) scanProgress.hidden = !active;
    if (scanList) {
      scanList.hidden = !active || !scanPreview;
      if (!active) scanList.innerHTML = '';
    }
    if (active) updateScanProgress();
  }
  function setScanPreview(value, notify) {
    scanPreview = value !== 'progress';
    const mode = scanPreview ? 'preview' : 'progress';
    if (scanModeSelect) scanModeSelect.value = mode;
    try { storeSet(SCAN_MODE_KEY, mode); } catch { /* ignore */ }
    if (scanning) setScanMode(true);
    if (notify) toast(scanPreview ? 'Scan: preview video kecil' : 'Scan: progress bar saja');
  }
  function renderScanList() {
    if (!scanList) return;
    scanList.innerHTML = '';
    const frag = document.createDocumentFragment();
    scanQueue.forEach((st, i) => {
      const item = document.createElement('div');
      const lvl = bufferLevel(bufferStats[st.id]);
      item.className = 'scan-item' + (i === scanIndex ? ' active' : '') + (lvl ? ' ' + lvl : '');
      item.dataset.id = st.id;
      item.innerHTML = `<span class="dot"></span><span class="name">${escapeHtml(st.name || '')}</span>`;
      item.addEventListener('click', () => { if (scanning) { scanIndex = i - 1; scanAdvanceLock = 0; advanceScan(); } });
      frag.appendChild(item);
    });
    scanList.appendChild(frag);
  }
  function updateScanProgress() {
    const total = scanQueue.length || 1;
    const done = Math.min(scanIndex + 1, total);
    const pct = Math.round((done / total) * 100);
    const current = scanQueue[scanIndex];
    if (scanProgressFill) scanProgressFill.style.width = pct + '%';
    if (scanProgressText) {
      const label = scanning ? `Scanning ${done}/${total}` : `Selesai ${total}/${total}`;
      scanProgressText.textContent = scanning && !scanPreview && current
        ? `${label} · ${current.name || ''}` : label;
    }
    if (scanList) {
      scanList.querySelectorAll('.scan-item').forEach((el, i) => {
        el.classList.toggle('active', i === scanIndex);
        const id = el.dataset.id;
        const lvl = bufferLevel(bufferStats[id]);
        el.classList.remove('green','yellow','red');
        if (lvl) el.classList.add(lvl);
      });
      const active = scanList.querySelector('.scan-item.active');
      if (active) active.scrollIntoView({ block: 'nearest' });
    }
  }
  function resetScanButtons() {
    scanOwnerBtn = null;
    if (scanBtn) { scanBtn.classList.remove('busy'); scanBtn.textContent = '🔍 Scan Kanal'; }
    if (rescanBtn) { rescanBtn.classList.remove('busy'); rescanBtn.textContent = '♻️ Scan Ulang'; }
  }
  function setScanButtonsBusy(owner) {
    scanOwnerBtn = owner || scanBtn;
    [scanBtn, rescanBtn].forEach((btn) => {
      if (!btn) return;
      const active = btn === scanOwnerBtn;
      btn.classList.toggle('busy', active);
      btn.textContent = active
        ? `⏳ Scan 1/${scanQueue.length}`
        : (btn === scanBtn ? '🔍 Scan Kanal' : '♻️ Scan Ulang');
    });
  }
  function updateScanButtonProgress() {
    if (scanOwnerBtn) scanOwnerBtn.textContent = `⏳ Scan ${scanIndex + 1}/${scanQueue.length}`;
  }
  function stopScan(msg) {
    scanning = false;
    if (videoPlayer) videoPlayer.muted = scanPrevMuted;
    clearScanFailSafe();
    if (scanProgressFill) scanProgressFill.style.width = '100%';
    if (scanProgressText) scanProgressText.textContent = 'Scan selesai';
    scanModeTimer = setTimeout(() => { scanModeTimer = null; setScanMode(false); }, 800);
    scanQueue = [];
    scanIndex = 0;
    scanAdvanceLock = 0;
    resetScanButtons();
    if (msg) toast(msg);
  }
  function advanceScan() {
    if (!scanning) return;
    const now = Date.now();
    if (now - scanAdvanceLock < 500) return;
    scanAdvanceLock = now;
    clearScanFailSafe();
    scanIndex++;
    if (scanIndex >= scanQueue.length) {
      stopScan(`Scan selesai: ${scanQueue.length} kanal`);
      return;
    }
    const st = scanQueue[scanIndex];
    updateScanButtonProgress();
    updateScanProgress();
    scanInternalPlay = true;
    playStation(st);
    scanInternalPlay = false;
    armScanFailSafe(st);
  }
  function beginScan(items, full, owner) {
    if (!items.length) {
      toast(full ? 'Tidak ada kanal untuk discan ulang' : 'Semua kanal sudah pernah discan');
      return;
    }
    scanning = true;
    scanPrevMuted = videoPlayer ? videoPlayer.muted : false;
    if (videoPlayer) videoPlayer.muted = true; // scan banyak kanal: jangan menyuarakan audio
    scanQueue = items.slice();
    scanIndex = 0;
    setScanButtonsBusy(owner);
    toast(full
      ? `Scan ulang ${scanQueue.length} kanal pada negara/kategori aktif (termasuk EXCLUDE)…`
      : `Mulai scan ${scanQueue.length} kanal (melewati yang sudah discan)…`);
    setScanMode(isTv);
    if (isTv) { renderScanList(); updateScanProgress(); }
    scanInternalPlay = true;
    playStation(scanQueue[0]);
    scanInternalPlay = false;
    armScanFailSafe(scanQueue[0]);
  }
  function startScan() {
    if (scanning) { stopScan('Scan dihentikan'); return; }
    const items = stations.filter((s) => visibleStation(s) && bufferStats[s.id] === undefined);
    beginScan(items, false, scanBtn);
  }
  function startFullScan() {
    if (scanning) { stopScan('Scan dihentikan'); return; }
    // Tetap pada negara + kategori aktif, tapi kembalikan kanal EXCLUDE dan
    // hapus penilaian lama sebelum memindai ulang semuanya dalam scope itu.
    const items = stations.filter(scanScopeStation);
    if (!items.length) { toast('Tidak ada kanal pada negara/kategori ini untuk discan ulang'); return; }
    clearScanVerdicts(items);
    beginScan(items, true, rescanBtn);
  }

  function closeVideo() {
    videoSession++;
    clearBufferWatchdog();
    detachVideoStalled();
    abortPrefetch();
    videoStation = null;
    if (videoHls) { try { videoHls.destroy(); } catch { /* ignore */ } videoHls = null; }
    if (videoPlayer) { try { videoPlayer.pause(); videoPlayer.removeAttribute('src'); videoPlayer.load(); } catch { /* ignore */ } }
    syncCcUi();
    syncQualityUi();
    syncVideoFav();
    if (videoModal) videoModal.hidden = true;
    document.body.classList.remove('video-open');
  }

  // Susun daftar candidate stream: utama dulu, baru alternatif dari playlist eksternal.
  function streamCandidates(station) {
    const list = [];
    if (station.stream) list.push(station.stream);
    if (Array.isArray(station.alternatives)) {
      for (const u of station.alternatives) if (!list.includes(u)) list.push(u);
    }
    return list;
  }

  function playVideo(station) {
    videoSession++;
    clearBufferWatchdog();
    detachVideoStalled();
    abortPrefetch();
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    if (hls) { try { hls.destroy(); } catch { /* ignore */ } hls = null; }
    currentStation = null;
    markPlayingRow();
    fp.hidden = true;
    videoStation = station;
    if (scanning && videoPlayer) videoPlayer.muted = true;
    document.body.classList.remove('player-open');
    document.body.classList.add('video-open');

    videoTitle.textContent = station.name || 'Channel TV';
    videoSub.textContent = regionOf(station);
    videoModal.hidden = false;
    setVideoStatus('Memuat stream…');
    syncCcUi();
    syncQualityUi();
    syncVideoFav();

    loadAlternatives();
    if (!station.stream && (!Array.isArray(station.alternatives) || !station.alternatives.length)) {
      setVideoStatus('Stream tidak tersedia.');
      markOffline(station, 'Stream tidak tersedia');
      excludeStation(station, 'Stream tidak tersedia');
      if (scanning) { setBufferStat(station.id, 10000); clearBufferWatchdog(); setTimeout(() => { if (scanning) advanceScan(); }, 300); }
      return;
    }
    tryNextStream(station, 0);
  }

  async function tryNextStream(station, index) {
    if (videoStation !== station) return;
    const allCandidates = streamCandidates(station);
    // Scan: cukup stream utama + 1 alternatif supaya satu kanal tidak makan
    // beberapa kali watchdog 10 detik. Alternatif lain tetap dipakai saat menonton.
    const candidates = scanning ? allCandidates.slice(0, 2) : allCandidates;
    if (scanning) armScanFailSafe(station);
    if (index >= candidates.length) {
      setVideoStatus('Semua stream gagal diputar. Kanal mungkin offline atau geo-blocked.');
      markScanBad(station, 'Semua alternatif gagal (geo-blocked/CORS).');
      clearBufferWatchdog();
      clearScanFailSafe();
      if (scanning) {
        setTimeout(() => { if (scanning) advanceScan(); }, 250);
      }
      return;
    }
    const url = candidates[index];
    const isHls = /\.m3u8(\?|$)/i.test(url) || /playlist\.m3u8/i.test(url);
    setVideoStatus(index === 0 ? 'Memuat stream…' : `Mencoba alternatif ${index + 1}/${candidates.length}…`);

    if (!isHls || !window.Hls || !window.Hls.isSupported()) {
      videoPlayer.src = url;
      videoPlayer.onloadedmetadata = () => { syncCcUi(); applyCc(); };
      videoPlayer.play().then(() => {
        setVideoStatus('Sedang ditonton');
        markOnline(station);
        syncCcUi(); applyCc();
      }).catch((err) => {
        if (scanning) {
          markScanBad(station, 'Tidak bisa diputar');
          clearBufferWatchdog(); clearScanFailSafe();
          setTimeout(() => { if (scanning) advanceScan(); }, 250);
          return;
        }
        setVideoStatus('Klik tombol putar pada video.');
        videoPlayer.onerror = () => tryNextStream(station, index + 1);
      });
      return;
    }

    startHlsVideo(station, url, videoSession, index, candidates.length);
  }

  // --- Subtitle / CC (tahap 1: bawaan stream) ---
  function ccTracks() {
    if (videoHls && Array.isArray(videoHls.subtitleTracks) && videoHls.subtitleTracks.length) {
      return videoHls.subtitleTracks.map((t, i) => ({ id: String(i), lang: (t.lang || '').toLowerCase(), label: t.name || t.lang || `Sub ${i + 1}`, hls: true, idx: i }));
    }
    const tt = videoPlayer ? Array.from(videoPlayer.textTracks || []) : [];
    return tt.map((t, i) => ({ id: `tt:${i}`, lang: (t.language || '').toLowerCase(), label: t.label || t.language || `Sub ${i + 1}`, hls: false, idx: i, track: t }))
      .filter(t => ['subtitles','captions'].includes((t.track && t.track.kind) || 'subtitles'));
  }
  function pickEnglishTrack(tracks) {
    return tracks.find(t => t.lang === 'en' || t.lang.startsWith('en-') || /english/i.test(t.label))
      || tracks.find(t => t.lang === 'eng')
      || null;
  }
  // --- Kualitas video ---
  // Disimpan sebagai tinggi (480p/720p), bukan index level: index tiap kanal berbeda.
  const QUALITY_PRESETS = [
    ['auto', 'Auto (≤720p)'],
    ['480p', '480p (awal)'],
    ['720p', '720p'],
    ['max', 'Tertinggi'],
  ];
  function qualityTargetHeight(pref) {
    if (/^h:\d+$/.test(pref || '')) return Number(pref.slice(2));
    if (pref === '480p') return 480;
    if (pref === '720p') return 720;
    if (pref === 'max') return Infinity;
    return 720; // auto
  }
  function pickLevelIndex(levels, target) {
    const usable = levels.map((l, i) => ({ i, h: Number(l.height) || 0, bw: Number(l.bitrate) || 0 }))
      .filter((x) => x.h > 0);
    if (!usable.length) return -1;
    const byBw = (a, b) => b.bw - a.bw || b.h - a.h || a.i - b.i;
    if (target === Infinity) return usable.slice().sort(byBw)[0].i;
    const exact = usable.filter((x) => x.h === target).sort(byBw)[0];
    if (exact) return exact.i;
    const below = usable.filter((x) => x.h < target).sort((a, b) => b.h - a.h || b.bw - a.bw)[0];
    if (below) return below.i;
    return usable.slice().sort((a, b) => a.h - b.h || b.bw - a.bw)[0].i;
  }
  function syncQualityUi() {
    if (!videoQuality) return;
    const levels = (videoHls && Array.isArray(videoHls.levels)) ? videoHls.levels : [];
    videoQuality.innerHTML = '';
    QUALITY_PRESETS.forEach(([value, label]) => {
      const opt = document.createElement('option');
      opt.value = value; opt.textContent = label;
      videoQuality.appendChild(opt);
    });
    const heights = Array.from(new Set(levels.map((l) => Number(l.height) || 0).filter(Boolean)))
      .sort((a, b) => a - b);
    heights.forEach((h) => {
      if (h === 480 || h === 720) return;
      const opt = document.createElement('option');
      opt.value = `h:${h}`; opt.textContent = `${h}p`;
      videoQuality.appendChild(opt);
    });
    const wanted = normalizeQualityPref(qualityPref);
    const dynamicHeight = /^h:(\d+)$/.exec(wanted || '');
    const available = QUALITY_PRESETS.some(([v]) => v === wanted) ||
      (dynamicHeight && heights.includes(Number(dynamicHeight[1])));
    videoQuality.value = available ? wanted : QUALITY_DEFAULT;
    videoQuality.disabled = levels.length === 0;
  }
  function applyQualityPref() {
    if (!videoHls) return -1;
    const levels = videoHls.levels || [];
    const pref = normalizeQualityPref(qualityPref);
    let idx = -1;
    if (pref === 'max') {
      videoHls.autoLevelCapping = -1;
      videoHls.currentLevel = -1;
    } else {
      idx = pickLevelIndex(levels, qualityTargetHeight(pref));
      // Cap (bukan kunci currentLevel) agar ABR tetap bisa turun saat jaringan jelek.
      videoHls.autoLevelCapping = idx;
      videoHls.currentLevel = -1;
      if (idx >= 0) videoHls.nextLoadLevel = idx;
    }
    syncQualityUi();
    return idx;
  }

  function syncCcUi() {
    const tracks = ccTracks();
    const has = tracks.length > 0;
    if (videoCc) {
      videoCc.disabled = !has;
      videoCc.setAttribute('aria-pressed', String(ccEnabled && has));
      videoCc.classList.toggle('active', ccEnabled && has);
      videoCc.title = has ? (ccEnabled ? 'Matikan subtitle' : 'Aktifkan subtitle') : 'Subtitle tidak tersedia';
    }
    if (videoCcTrack) {
      videoCcTrack.hidden = !has;
      videoCcTrack.innerHTML = '';
      if (has) {
        const off = document.createElement('option');
        off.value = 'off'; off.textContent = 'CC: Off';
        videoCcTrack.appendChild(off);
        tracks.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.id; opt.textContent = t.label || t.lang || t.id;
          videoCcTrack.appendChild(opt);
        });
        const current = currentCcTrackId(tracks);
        videoCcTrack.value = (!ccEnabled || !current) ? 'off' : current;
      }
    }
  }
  function currentCcTrackId(tracks) {
    if (videoHls && Array.isArray(videoHls.subtitleTracks) && videoHls.subtitleTracks.length) {
      const idx = videoHls.subtitleTrack;
      return (idx >= 0 && tracks[idx]) ? tracks[idx].id : null;
    }
    const showing = tracks.find(t => t.track && t.track.mode === 'showing');
    return showing ? showing.id : null;
  }
  function applyCc(tracks) {
    tracks = tracks || ccTracks();
    if (!tracks.length) {
      if (videoHls) { try { videoHls.subtitleTrack = -1; videoHls.subtitleDisplay = false; } catch {} }
      syncCcUi();
      return;
    }
    let target = null;
    if (ccEnabled) {
      target = tracks.find(t => t.id === ccTrackId) || pickEnglishTrack(tracks) || tracks[0];
    }
    if (videoHls && Array.isArray(videoHls.subtitleTracks) && videoHls.subtitleTracks.length) {
      try {
        videoHls.subtitleDisplay = !!target;
        videoHls.subtitleTrack = target ? target.idx : -1;
      } catch {}
    } else if (videoPlayer) {
      Array.from(videoPlayer.textTracks || []).forEach((t, i) => {
        if (['subtitles','captions'].includes(t.kind)) t.mode = (target && target.idx === i) ? 'showing' : 'disabled';
      });
    }
    if (target) { ccTrackId = target.id; }
    try { storeSet(CC_KEY, ccEnabled ? (target ? target.lang || target.id : 'en') : 'off'); } catch {}
    syncCcUi();
  }
  function setupCcListeners() {
    if (videoCc) {
      videoCc.addEventListener('click', () => {
        const tracks = ccTracks();
        if (!tracks.length) return;
        ccEnabled = !ccEnabled;
        if (ccEnabled && !pickEnglishTrack(tracks) && !tracks.find(t=>t.id===ccTrackId)) ccTrackId = tracks[0].id;
        if (ccEnabled && ccTrackId === 'off') { const en = pickEnglishTrack(tracks); ccTrackId = en ? en.id : tracks[0].id; }
        applyCc(tracks);
      });
    }
    if (videoCcTrack) {
      videoCcTrack.addEventListener('change', () => {
        const val = videoCcTrack.value;
        if (val === 'off') { ccEnabled = false; }
        else { ccEnabled = true; ccTrackId = val; }
        applyCc();
      });
    }
    if (videoPlayer) {
      videoPlayer.textTracks && videoPlayer.textTracks.addEventListener && videoPlayer.textTracks.addEventListener('addtrack', () => { syncCcUi(); applyCc(); });
    }
  }
  setupCcListeners();
  if (videoQuality) {
    videoQuality.addEventListener('change', () => {
      qualityPref = normalizeQualityPref(videoQuality.value);
      try { storeSet(QUALITY_KEY, qualityPref); } catch {}
      applyQualityPref();
    });
  }

  // Saat scan, failure harus cepat terlihat. Watchdog aplikasi tetap 10 detik;
  // override ini hanya mempercepat error jaringan sampai ke watchdog.
  function scanHlsOverrides() {
    return {
      manifestLoadingTimeOut: 3000,
      manifestLoadingMaxRetry: 0,
      levelLoadingTimeOut: 3000,
      levelLoadingMaxRetry: 0,
      fragLoadingTimeOut: 4000,
      fragLoadingMaxRetry: 1,
      fragLoadingMaxRetryTimeout: 1000,
      testBandwidth: false,
      lowLatencyMode: true,
    };
  }

  // Konfigurasi hls.js: buffer depan besar + ABR konservatif. Kualitas diatur
  // lewat applyQualityPref() sebelum fragment mulai dimuat (default 480p).
  function stableHlsConfig(extra) {
    const preset = cachePreset();
    const cfg = {
      enableWorker: true,
      lowLatencyMode: false,
      startLevel: 0,
      capLevelToPlayerSize: false,
      autoStartLoad: true,
      maxBufferLength: preset.maxBufferLength || 60,
      maxMaxBufferLength: preset.maxMaxBufferLength || 120,
      maxBufferSize: preset.maxBufferSize || (60 * 1000 * 1000),
      backBufferLength: 30,
      maxBufferHole: 2,
      highBufferWatchdogPeriod: 2,
      liveSyncDurationCount: 4,
      // ABR konservatif: turun cepat, naik pelan → lebih sedikit rebuffering.
      abrEwmaDefaultEstimate: 1500000,
      abrBandWidthFactor: 0.75,
      abrBandWidthUpFactor: 0.5,
      fragLoadingTimeOut: 20000,
      manifestLoadingTimeOut: 15000,
      levelLoadingTimeOut: 15000,
      fragLoadingMaxRetry: 3,
      fragLoadingMaxRetryTimeout: 6000,
      manifestLoadingMaxRetry: 4,
      manifestLoadingMaxRetryTimeout: 12000,
      levelLoadingMaxRetry: 4,
      levelLoadingMaxRetryTimeout: 12000,
      startFragPrefetch: true,
      testBandwidth: false,
      progressive: true,
      enableWebVTT: true,
      appendErrorMaxRetry: 3,
      nudgeOffset: 0.1,
      nudgeMaxRetry: 5,
    };
    if (extra) Object.assign(cfg, extra);
    return cfg;
  }

  async function startHlsVideo(station, url, session, index, total) {
    if (session !== videoSession || videoStation !== station) return;
    const useCacheLoader = cachePreset().enabled && videoCacheSupported();
    setVideoStatus('Memuat stream…');

    // Manifest tetap diunduh, tapi fragment ditunda sampai kualitas diterapkan.
    // Tanpa ini hls.js mulai di level 0 (bisa bukan 480p).
    const cfg = stableHlsConfig({
      ...(scanning ? scanHlsOverrides() : {}),
      autoStartLoad: false,
      ...(useCacheLoader ? { loader: createCachingLoader() } : {}),
    });
    cfg.startLevel = 0;

    videoHls = new window.Hls(cfg);
    videoHls.loadSource(url);
    videoHls.attachMedia(videoPlayer);
    let resolved = false;
    videoHls.on(window.Hls.Events.SUBTITLE_TRACKS_UPDATED, () => { syncCcUi(); applyCc(); });
    videoHls.on(window.Hls.Events.SUBTITLE_TRACK_LOADED, () => { syncCcUi(); });
    videoHls.on(window.Hls.Events.LEVELS_UPDATED, () => { applyQualityPref(); });
    // ABR bisa pindah level; jadwalkan ulang prefetch agar tidak memuat segmen
    // dari level lama yang sudah tidak dipakai pemutar.
    videoHls.on(window.Hls.Events.LEVEL_SWITCHED, () => {
      if (!scanning && videoStation === station && session === videoSession) {
        scheduleLivePrefetch(station, session);
      }
    });
    videoHls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      if (resolved) return;
      resolved = true;
      syncQualityUi();
      applyQualityPref(); // mengisi nextLoadLevel dengan level 480p
      syncCcUi();
      applyCc();
      try { videoHls.startLoad(); } catch { /* ignore */ }
      setVideoStatus('Sedang ditonton');
      markOnline(station);
      videoPlayer.play().catch(() => setVideoStatus('Klik tombol putar pada video.'));
    });
    videoHls.on(window.Hls.Events.ERROR, (_, data) => {
      if (!data) return;
      if (data.fatal) {
        if (!resolved) {
          resolved = true;
          abortPrefetch();
          if (scanning) {
            markScanBad(station, 'HLS fatal error');
            clearBufferWatchdog(); clearScanFailSafe();
            setTimeout(() => { if (scanning) advanceScan(); }, 250);
            return;
          }
          tryNextStream(station, index + 1);
        }
        return;
      }
      // Non-fatal: segmen gagal / append error. Jangan diam sampai watchdog.
      if (!scanning && session === videoSession && videoStation === station &&
          /fragLoadError|fragParseError|bufferAppendError|bufferFullError/i.test(String(data.details || ''))) {
        if (fragRecoveryTimer) clearTimeout(fragRecoveryTimer);
        fragRecoveryTimer = setTimeout(() => {
          fragRecoveryTimer = null;
          if (session !== videoSession || videoStation !== station || videoModal.hidden) return;
          try { videoHls.startLoad(); } catch { /* ignore */ }
        }, 300);
      }
    });
    const onStalled = () => {
      if (!videoStation || videoStation !== station || videoModal.hidden) return;
      showVideoOverlay('Buffering… mencoba memulihkan');
      try { videoHls.startLoad(); } catch {}
      armBufferWatchdog();
    };
    detachVideoStalled();
    videoStalledHandler = onStalled;
    videoPlayer.addEventListener('stalled', onStalled);
    videoPlayer.addEventListener('error', () => {
      if (resolved) return;
      resolved = true;
      if (scanning) {
        markScanBad(station, 'Video error');
        clearBufferWatchdog(); clearScanFailSafe();
        setTimeout(() => { if (scanning) advanceScan(); }, 250);
        return;
      }
      tryNextStream(station, index + 1);
    }, { once: true });
  }

  function armAudioScan(station) {
    clearBufferWatchdog();
    bufferStartAt = Date.now();
    bufferStartStationId = station.id;
    armScanFailSafe(station);
    bufferWatchdog = setTimeout(() => {
      bufferWatchdog = null;
      if (!scanning || !currentStation || currentStation.id !== station.id) return;
      setBufferStat(station.id, 4000);
      setStatus('Scan: 3-5s (kuning)…');
    }, 3000);
    bufferWatchdog2 = setTimeout(() => {
      bufferWatchdog2 = null;
      if (!scanning || !currentStation || currentStation.id !== station.id) return;
      setBufferStat(station.id, 7000);
      setStatus('Scan: 6-10s (merah)…');
    }, 6000);
    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (!scanning || !currentStation || currentStation.id !== station.id) return;
      markScanBad(station, 'Scan timeout 10s');
      setStatus('Scan: timeout 10s, lanjut…');
      clearScanFailSafe();
      setTimeout(() => { if (scanning) advanceScan(); }, 250);
    }, 10000);
  }

  function playAudio(station) {
    closeVideo();
    currentStation = station;
    markPlayingRow();
    fp.hidden = false;
    document.body.classList.add('player-open');
    fpType.textContent = '📻';
    fpTitle.textContent = station.name || 'Stasiun';
    fpSub.textContent = regionOf(station);

    const a = ensureAudio();
    stopAudio();
    setStatus('Memuat…');

    if (!station.stream) {
      setStatus('Stream tidak tersedia.');
      if (scanning) setTimeout(() => { if (scanning) advanceScan(); }, 300);
      return;
    }

    const url = station.stream;
    const isHls = /\.m3u8(\?|$)/i.test(url) || /chunklist|\.mpd/i.test(url);

    if (isHls && window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls(stableHlsConfig(scanning ? scanHlsOverrides() : undefined));
      hls.loadSource(url);
      hls.attachMedia(a);
      hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        a.play().catch(() => setStatus('Tekan tombol putar untuk memulai.'));
      });
      hls.on(window.Hls.Events.ERROR, (_, data) => {
        if (data && data.fatal) {
          setStatus('Gagal memutar stream.');
          if (scanning) { markScanBad(station, 'Audio fatal error'); clearScanFailSafe(); setTimeout(() => { if (scanning) advanceScan(); }, 250); return; }
          markOffline(station, 'Gagal diputar di browser ini (bisa geo-blocked/CORS).');
        }
      });
    } else {
      a.src = url;
      a.play().catch(() => {
        if (scanning) { markScanBad(station, 'Audio gagal diputar'); clearScanFailSafe(); setTimeout(() => { if (scanning) advanceScan(); }, 250); return; }
        setStatus('Tekan tombol putar untuk memulai.');
      });
    }
    if (scanning) armAudioScan(station);
    fpPlay.textContent = '⏸';
  }

  function playStation(station) {
    if (scanning && !scanInternalPlay) stopScan('Scan dihentikan');
    if (isTv) playVideo(station);
    else playAudio(station);
  }

  // --- Player controls ---
  if (fpPlay) {
    fpPlay.addEventListener('click', () => {
      const a = ensureAudio();
      if (!currentStation) return;
      if (a.paused) {
        a.play().then(() => { fpPlay.textContent = '⏸'; }).catch(() => setStatus('Tidak bisa memutar. Coba lagi.'));
      } else { a.pause(); fpPlay.textContent = '▶'; }
    });
  }
  if (fpStop) fpStop.addEventListener('click', () => { stopAudio(); currentStation = null; markPlayingRow(); });
  if (fpClose) {
    fpClose.addEventListener('click', () => {
      stopAudio();
      currentStation = null;
      markPlayingRow();
      fp.hidden = true;
      document.body.classList.remove('player-open');
    });
  }
  if (fpVol) fpVol.addEventListener('input', () => { ensureAudio().volume = parseFloat(fpVol.value); });
  if (videoClose) videoClose.addEventListener('click', () => { if (scanning) stopScan('Scan dihentikan'); closeVideo(); });
  if (videoPrev) videoPrev.addEventListener('click', (e) => { e.stopPropagation(); switchVideoBy(-1); });
  if (videoNext) videoNext.addEventListener('click', (e) => { e.stopPropagation(); switchVideoBy(1); });
  if (videoFav) videoFav.addEventListener('click', (e) => { e.stopPropagation(); toggleVideoFavorite(); });
  document.addEventListener('keydown', (e) => {
    // Jangan rebut tombol saat user sedang mengubah kualitas/subtitle lewat select.
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) &&
        /^(ArrowLeft|ArrowRight|MediaTrackPrevious|MediaTrackNext|ChannelUp|ChannelDown|f|F)$/.test(e.key)) return;
    if (videoModal && !videoModal.hidden) {
      const k = e.key;
      if (k === 'Escape' || k === 'Backspace' || e.keyCode === 4) { e.preventDefault(); if (scanning) stopScan('Scan dihentikan'); closeVideo(); return; }
      if (k === 'ArrowLeft' || k === 'MediaTrackPrevious' || k === 'ChannelDown') { e.preventDefault(); switchVideoBy(-1); return; }
      if (k === 'ArrowRight' || k === 'MediaTrackNext' || k === 'ChannelUp') { e.preventDefault(); switchVideoBy(1); return; }
      if (k === 'f' || k === 'F') { e.preventDefault(); toggleVideoFavorite(); return; }
    }
  }, true);
  if (videoPlayer) {
    videoPlayer.addEventListener('playing', () => {
      if (videoStation) {
        markOnline(videoStation);
        if (bufferStartAt && bufferStartStationId === videoStation.id) {
          setBufferStat(videoStation.id, Date.now() - bufferStartAt);
          bufferStartAt = 0; bufferStartStationId = null;
        }
      }
      clearBufferWatchdog();
      setVideoStatus('Sedang ditonton');
      if (!scanning && videoStation) scheduleLivePrefetch(videoStation, videoSession);
      if (scanning && videoStation) {
        setTimeout(() => { if (scanning) advanceScan(); }, 200);
      }
    });
    videoPlayer.addEventListener('waiting', () => {
      if (videoStation && !videoModal.hidden) {
        armBufferWatchdog();
        if (!(bufferWatchdog || bufferWatchdog2)) return;
        if (videoOverlay && videoOverlay.classList.contains('level-yellow')) return;
        if (videoOverlay && videoOverlay.classList.contains('level-red')) return;
        showVideoOverlay('Buffering…');
      }
    });
    videoPlayer.addEventListener('canplay', () => {
      if (videoStation && videoPlayer.paused) showVideoOverlay('Klik tombol putar pada video.');
    });
    videoPlayer.addEventListener('error', () => {
      if (!videoStation || !videoPlayer.getAttribute('src')) return;
      setVideoStatus('Gagal memuat stream. Kanal ditandai offline (bisa geo-blocked/CORS).');
      markScanBad(videoStation, 'Gagal diputar/geo-blocked');
      clearBufferWatchdog(); clearScanFailSafe();
      if (scanning) {
        setTimeout(() => { if (scanning) advanceScan(); }, 250);
      }
    });
  }

  // --- Filter kategori ---
  if (filterTabs) {
    if (filterTabs.tagName === 'SELECT') {
      filterTabs.value = pageFilter;
      filterTabs.addEventListener('change', () => {
        pageFilter = filterTabs.value || 'all';
        if (scanning) stopScan('Scan dihentikan');
        render();
      });
    } else {
      filterTabs.querySelectorAll('.tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          filterTabs.querySelectorAll('.tab').forEach((t) => {
            t.classList.remove('active');
            t.setAttribute('aria-selected', 'false');
          });
          tab.classList.add('active');
          tab.setAttribute('aria-selected', 'true');
          pageFilter = tab.dataset.filter || 'all';
          if (scanning) stopScan('Scan dihentikan');
          render();
        });
      });
    }
  }

  // --- Search (opsional: hanya aktif bila kotak pencarian ada) ---
  let searchTimer = null;
  function applySearch(scroll) {
    if (!searchInput) return;
    searchQuery = searchInput.value.trim();
    render();
    if (scroll) {
      const utama = document.getElementById('utama');
      if (utama) utama.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => applySearch(false), 150);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applySearch(true); }
    });
    const searchBtn = document.querySelector('.search-btn');
    if (searchBtn) searchBtn.addEventListener('click', () => applySearch(true));
  }

  // --- Refresh manual & otomatis tiap 24 jam ---
  if (refreshBtn) {
    refreshBtn.addEventListener('click', (e) => {
      e.preventDefault(); // jangan pernah reload halaman
      refreshData(true);
    });
  }
  const THEME_KEY = 'tvradio_theme';
  function applyTheme(theme, save) {
    const t = ['dark','win11','mac','ubuntu','minimalis'].includes(theme) ? theme : 'dark';
    document.body.dataset.theme = t;
    if (themeSelect) themeSelect.value = t;
    if (save) try { storeSet(THEME_KEY, t); } catch {}
  }
  applyTheme(storeGet(THEME_KEY) || 'dark', false);
  if (themeSelect) {
    themeSelect.addEventListener('change', () => applyTheme(themeSelect.value, true));
  }
  function openSettings(open) {
    if (!settingsPanel) return;
    const mobile = window.matchMedia('(max-width: 768px)').matches;
    if (!mobile) {
      settingsPanel.classList.remove('open');
      if (settingsBackdrop) settingsBackdrop.hidden = true;
      if (settingsFab) settingsFab.setAttribute('aria-expanded','false');
      return;
    }
    const on = !!open;
    settingsPanel.classList.toggle('open', on);
    if (settingsBackdrop) settingsBackdrop.hidden = !on;
    if (settingsFab) settingsFab.setAttribute('aria-expanded', String(on));
  }
  if (settingsFab) settingsFab.addEventListener('click', () => openSettings(!settingsPanel || !settingsPanel.classList.contains('open')));
  if (settingsClose) settingsClose.addEventListener('click', () => openSettings(false));
  if (settingsBackdrop) settingsBackdrop.addEventListener('click', () => openSettings(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openSettings(false); });
  window.addEventListener('resize', () => { if (!window.matchMedia('(max-width: 768px)').matches) openSettings(false); });
  openSettings(false);
  if (scanBtn) {
    scanBtn.addEventListener('click', (e) => {
      e.preventDefault();
      startScan();
    });
  }
  if (rescanBtn) {
    rescanBtn.addEventListener('click', (e) => {
      e.preventDefault();
      startFullScan();
    });
  }
  if (scanModeSelect) {
    scanModeSelect.value = scanPreview ? 'preview' : 'progress';
    scanModeSelect.addEventListener('change', () => setScanPreview(scanModeSelect.value, true));
  }
  function populateRadioCountries() {
    if (!radioCountry || isTv) return;
    const names = new Intl.DisplayNames(['id'], { type: 'region' });
    const counts = new Map();
    stations.filter(s => s.type === 'radio').forEach(s => {
      const c = String(s.country || '').toUpperCase();
      if (/^[A-Z]{2}$/.test(c)) counts.set(c, (counts.get(c)||0)+1);
    });
    const entries = Array.from(counts.entries()).map(([code,n]) => {
      let name = code; try { name = names.of(code) || code; } catch {}
      return {code,name,n};
    }).sort((a,b)=>a.name.localeCompare(b.name,'id'));
    radioCountry.innerHTML = '<option value="">Semua negara</option>';
    entries.forEach(e => {
      const opt = document.createElement('option');
      opt.value = e.code; opt.textContent = `${e.name} (${e.n})`;
      radioCountry.appendChild(opt);
    });
    if (countryFilters.length === 1) radioCountry.value = countryFilters[0];
    else radioCountry.value = '';
  }
  if (radioCountry) {
    radioCountry.addEventListener('change', () => {
      const v = String(radioCountry.value || '').toUpperCase();
      countryFilters = v ? [v] : [];
      try { storeSet('tvradio_country', countryFilters.join(',')); } catch {}
      render();
    });
  }
  if (countryClear) {
    countryClear.addEventListener('click', () => {
      countryFilters = [];
      if (radioCountry) radioCountry.value = '';
      try { storeSet('tvradio_country', ''); } catch {}
      const url = new URL(location.href); url.searchParams.delete('country'); history.replaceState({}, '', url);
      render();
    });
  }
  if (viewToggle) {
    viewToggle.addEventListener('click', () => {
      gridView = !gridView;
      try { storeSet(VIEW_KEY, gridView ? 'grid' : 'list'); } catch { /* ignore */ }
      applyView();
    });
  }
  if (hideOfflineInput) {
    hideOfflineInput.checked = hideOffline;
    hideOfflineInput.addEventListener('change', () => {
      hideOffline = hideOfflineInput.checked;
      try { storeSet(HIDE_KEY, hideOffline ? 'true' : 'false'); } catch { /* ignore */ }
      render();
    });
  }
  if (autoNextInput) {
    autoNextInput.checked = autoNextOnBuffer;
    autoNextInput.addEventListener('change', () => {
      autoNextOnBuffer = autoNextInput.checked;
      try { storeSet(AUTO_NEXT_KEY, autoNextOnBuffer ? 'true' : 'false'); } catch { /* ignore */ }
    });
  }

  // --- Urutkan kanal TV ---
  if (sortGroup) {
    sortGroup.querySelectorAll('.sort-btn').forEach((btn) => {
      btn.addEventListener('click', () => applySort(btn.dataset.sort || 'name'));
    });
    syncSortUI();
  }

  // --- Cache video size ---
  function setCacheSize(value, notify) {
    const size = normalizeCacheSize(String(value));
    if (size !== 'off' && !videoCacheSupported()) {
      cacheSize = 'off'; cacheVideo = false;
      if (cacheSizeSelect) cacheSizeSelect.value = 'off';
      if (notify) toast('Cache video tidak didukung di perangkat ini');
      return false;
    }
    cacheSize = size;
    cacheVideo = CACHE_PRESETS[cacheSize].enabled;
    if (!cacheVideo) abortPrefetch();
    if (cacheSizeSelect) cacheSizeSelect.value = cacheSize;
    try { storeSet(CACHE_KEY, cacheSize); } catch { /* ignore */ }
    if (notify) {
      const label = { off: 'Off', small: 'Kecil', medium: 'Sedang', large: 'Besar' }[cacheSize] || cacheSize;
      toast(cacheSize === 'off' ? 'Cache video nonaktif' : `Cache video: ${label}`);
    }
    return true;
  }
  if (cacheSizeSelect) {
    cacheSizeSelect.value = cacheSize;
    cacheSizeSelect.addEventListener('change', () => setCacheSize(cacheSizeSelect.value, true));
  }

  // --- Donasi DANA ---
  function openDonate() {
    if (!donateModal) return;
    donateModal.hidden = false;
    document.body.classList.add('donate-open');
    if (donateClose) donateClose.focus();
  }
  function closeDonate() {
    if (!donateModal || donateModal.hidden) return;
    donateModal.hidden = true;
    document.body.classList.remove('donate-open');
    if (donateBtn) donateBtn.focus();
  }
  async function copyDonateNumber() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(DONATE_NUMBER);
        toast(`Nomor DANA disalin: ${DONATE_NUMBER}`);
        return;
      }
      throw new Error('clipboard tidak tersedia');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = DONATE_NUMBER;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
      toast(ok ? `Nomor DANA disalin: ${DONATE_NUMBER}` : `Nomor DANA: ${DONATE_NUMBER}`);
    }
  }
  if (donateBtn) donateBtn.addEventListener('click', openDonate);
  if (donateClose) donateClose.addEventListener('click', closeDonate);
  if (donateBackdrop) donateBackdrop.addEventListener('click', closeDonate);
  if (donateCopy) donateCopy.addEventListener('click', copyDonateNumber);
  if (donateModal) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !donateModal.hidden) closeDonate();
    });
  }
  if (location.protocol !== 'file:') {
    if (!lastRefresh || Date.now() - lastRefresh >= AUTO_REFRESH_MS) refreshData(false);
    setInterval(() => {
      if (document.visibilityState === 'visible') refreshData(false);
    }, AUTO_REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRefresh >= AUTO_REFRESH_MS) {
        refreshData(false);
      }
    });
  }

  // --- Init ---
  render();
  populateRadioCountries();
  loadAlternatives();
  applyView();
  updateInfoBar();
  window.TVRadio = {
    page,
    refresh: () => refreshData(true),
    rescan: () => startFullScan(),
    stopScan: () => stopScan(),
    getScanState: () => ({ scanning, total: scanQueue.length, index: scanIndex, owner: scanOwnerBtn ? scanOwnerBtn.id : null }),
    getStations: () => stations,
    statusOf,
    setView: (mode) => {
      gridView = mode === 'grid';
      applyView();
    },
    setHideOffline: (value) => {
      hideOffline = Boolean(value);
      if (hideOfflineInput) hideOfflineInput.checked = hideOffline;
      render();
    },
    setSort: (value) => applySort(value),
    getSort: () => tvSort,
    getQuality: () => qualityPref,
    setQuality: (value) => {
      qualityPref = normalizeQualityPref(value);
      try { storeSet(QUALITY_KEY, qualityPref); } catch { /* ignore */ }
      applyQualityPref();
      return qualityPref;
    },
    isFavorite,
    toggleFavoriteVideo: toggleVideoFavorite,
    setCacheVideo: (value) => setCacheSize(value === true ? 'medium' : value === false ? 'off' : value, false),
    getCacheVideo: () => cacheVideo,
    setCacheSize: (value) => setCacheSize(value, false),
    getCacheSize: () => cacheSize,
    cacheInfo: async () => {
      if (!videoCacheSupported()) return { supported: false, entries: 0 };
      const cache = await openVideoCache();
      const keys = await cache.keys();
      return { supported: true, entries: keys.length };
    },
    clearCache: async () => {
      if (!videoCacheSupported()) return false;
      try { return await caches.delete(VIDEO_CACHE_NAME); } catch { return false; }
    },
    openDonate,
  };
})();
