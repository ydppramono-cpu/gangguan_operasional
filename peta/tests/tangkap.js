/* global KP, document, window, getComputedStyle, innerWidth, innerHeight */
/**
 * tangkap.js — uji tampilan peta di Chromium (Playwright) tanpa jaringan luar: MapLibre dari
 * tests/emulator/node_modules, huruf dari FONT_DIR (opsional), ubin luar diblokir.
 *
 * node peta/tests/tangkap.js <halaman.html> <folder_keluar> [skenario...]
 * Skenario bawaan: awal, laci, stasiun, rinci, petak, depo, kejadian, cari, emp, profil, seluler.
 * Gagal (kode keluar 1) bila ada galat konsol, elemen inti tidak muncul, teks meluap dari wadahnya,
 * kartu menutupi rel/laci, atau teks terlarang (catatan verifikasi struktur data) tampil di UI.
 */
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [, , HAL, OUT, ...pilih] = process.argv;
const ML = path.join(__dirname, '..', '..', 'tests', 'emulator', 'node_modules', 'maplibre-gl', 'dist');
const FONT = process.env.FONT_DIR || '';

async function siapkan(page) {
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('maplibre-gl.js')) return r.fulfill({ path: path.join(ML, 'maplibre-gl.js'), contentType: 'application/javascript' });
    if (u.includes('maplibre-gl.css')) return r.fulfill({ path: path.join(ML, 'maplibre-gl.css'), contentType: 'text/css' });
    if (u.includes('fonts.googleapis.com')) {
      if (!FONT) return r.fulfill({ body: '', contentType: 'text/css' });
      const f = (fam, w, file) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(http://font.local/${file}) format('woff2')}`;
      return r.fulfill({ contentType: 'text/css', body: f('IBM Plex Sans', 400, 'sans-400') + f('IBM Plex Sans', 500, 'sans-500') + f('IBM Plex Sans', 600, 'sans-600') + f('IBM Plex Mono', 500, 'mono-500') });
    }
    if (u.startsWith('http://font.local/')) {
      const n = u.split('/').pop(), [fam, w] = n.split('-');
      const file = fam === 'sans' ? `ibm-plex-sans/files/ibm-plex-sans-latin-${w}-normal.woff2` : `ibm-plex-mono/files/ibm-plex-mono-latin-${w}-normal.woff2`;
      return r.fulfill({ path: path.join(FONT, file), contentType: 'font/woff2' });
    }
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const galat = [];
  const buka = async (w, h) => {
    const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) galat.push(m.text()); });
    page.on('pageerror', e => galat.push(String(e)));
    await siapkan(page);
    await page.goto('file://' + path.resolve(HAL));
    await page.waitForFunction(() => window.KP && KP.idx && KP.peta && KP.peta() && KP.peta().loaded(), null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    return page;
  };
  const S = pilih.length ? pilih : ['awal', 'laci', 'stasiun', 'rinci', 'petak', 'depo', 'kejadian', 'cari', 'emp', 'profil', 'seluler'];
  const page = await buka(1440, 900);
  const masalah = [];
  // Pemeriksa rapi: teks meluap horizontal, kartu bertumpuk dengan rel/laci, kata terlarang.
  const periksa = async (nama, p = page) => {
    const r = await p.evaluate(() => {
      const out = [], vis = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      document.querySelectorAll('.kartu b, .kartu h3, .lembar-sisi h3, .lembar-sisi b, .lap b, .lap small, .tab button, .tombol, .angka-ringkas b').forEach(e => {
        if (vis(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && getComputedStyle(e).whiteSpace === 'nowrap') out.push('meluap: ' + e.textContent.slice(0, 40));
      });
      document.querySelectorAll('.kartu, .lembar-sisi, .laci').forEach(e => {
        if (!vis(e)) return; const b = e.getBoundingClientRect();
        if (b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.left < -1) out.push('keluar layar: ' + e.className);
        if (e.scrollWidth > e.clientWidth + 2) out.push('gulir horizontal: ' + e.className);
      });
      const k = document.querySelector('.kartu-pop'), rel = document.querySelector('.rel'), laci = document.querySelector('.laci:not([hidden])');
      if (k) {
        const a = k.getBoundingClientRect();
        [rel, laci].filter(Boolean).forEach(x => { const c = x.getBoundingClientRect(); if (c.width && a.left < c.right - 2 && a.right > c.left && a.top < c.bottom && a.bottom > c.top) out.push('kartu menutupi ' + x.className); });
      }
      document.querySelectorAll('.emp .s').forEach((e, i) => { if (i < 3 && getComputedStyle(e).stroke === 'none') out.push('garis skema emplasemen tidak tergambar'); });
      if (/perlu diverifikasi|perlu verifikasi|diverifikasi bersama/i.test(document.body.innerText)) out.push('teks catatan verifikasi tampil');
      return out;
    });
    r.forEach(x => masalah.push(nama + ' → ' + x));
  };
  const kodeSt = await page.evaluate(() => Object.keys(KP.idx.stasiun).find(k => KP.idx.stasiun[k].emp && KP.idx.stasiun[k].emp.jalur.length >= 3 && KP.idx.stasiun[k].lat !== null && ['CCR', 'CBD', 'SI', 'BOO'].includes(k)) || Object.keys(KP.idx.stasiun)[0]);
  const petakId = await page.evaluate(() => (KP.op.thi.find(t => t.id === 'CCR-PRK') || KP.op.thi[0] || { ruas: [Object.keys(KP.idx.petak)[0]] }).ruas.slice(-1)[0]);
  const shot = async (n, p = page) => { await p.waitForTimeout(500); await periksa(n, p); await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  if (S.includes('awal')) await shot('01_awal');
  if (S.includes('laci')) {
    for (const [i, n] of [['a', 'lapisan'], ['b', 'legenda'], ['c', 'data'], ['d', 'info']]) {
      await page.click('.rel-btn[data-laci="' + n + '"]'); await shot('02' + i + '_laci_' + n);
      if (n === 'lapisan') { await page.fill('.cari-lap input', 'jpl'); await shot('02a2_laci_cari'); await page.fill('.cari-lap input', ''); }
    }
    await page.click('.rel-btn[data-laci="info"]');
  }
  if (S.includes('stasiun')) {
    await page.evaluate(k => { const s = KP.idx.stasiun[k]; KP.terbang([s.lon, s.lat], 12.5); }, kodeSt); await page.waitForTimeout(1800);
    await page.evaluate(k => { const s = KP.idx.stasiun[k]; KP.kartu('st', k, [s.lon, s.lat]); }, kodeSt);
    await shot('03_kartu_stasiun');
    if (!(await page.$('.kartu-pop .maplibregl-popup-tip'))) masalah.push('kartu stasiun tanpa panah');
  }
  if (S.includes('rinci')) {
    await page.click('.kartu [data-aksi="rinci-st"]'); await page.waitForTimeout(400); await shot('04a_rinci_stasiun');
    const tabs = await page.$$('.lembar-sisi .tab button');
    if (tabs.length > 1) { await tabs[1].click(); await page.waitForTimeout(900); await shot('04b_rinci_emplasemen'); }
    await page.evaluate(() => KP.tutupSisi());
  }
  if (S.includes('petak')) {
    await page.evaluate(id => { KP.aksi('petak', id); }, petakId); await page.waitForTimeout(1400); await shot('05a_rinci_petak');
    const tabs = await page.$$('.lembar-sisi .tab button');
    if (tabs.length > 1) { await tabs[1].click(); await page.waitForTimeout(400); await shot('05b_rinci_petak_thi'); }
    await page.evaluate(() => KP.tutupSisi());
  }
  if (S.includes('depo')) {
    const id = await page.evaluate(() => (KP.idx.fasilitas.find(d => d.jenis === 'lok' && d.lokasi === 'osm') || KP.idx.fasilitas[0] || {}).id);
    if (id) {
      await page.evaluate(i => { const d = KP.idx.fasilitas.find(x => x.id === i); KP.terbang([d.lon, d.lat], 14); }, id); await page.waitForTimeout(1800);
      await page.evaluate(i => { const d = KP.idx.fasilitas.find(x => x.id === i); KP.kartu('depo', i, [d.lon, d.lat]); }, id); await shot('06a_kartu_depo');
      await page.click('.kartu [data-aksi="rinci-depo"]'); const t = await page.$$('.lembar-sisi .tab button'); if (t[1]) await t[1].click(); await shot('06b_rinci_depo_ka');
      await page.evaluate(() => KP.tutupSisi());
    }
    const j = await page.evaluate(() => KP.idx.jpl.findIndex(x => x.cara === 'petak'));
    if (j >= 0) { await page.evaluate(i => KP.aksi('jpl', i), j); await page.waitForTimeout(1800); await shot('06c_jpl'); await page.evaluate(() => KP.tutupSisi()); }
  }
  if (S.includes('kejadian')) {
    await page.evaluate(() => { KP.tutupModal(); const i = KP.op.kejadian.findIndex(e => e.cara === 'km'); if (i >= 0) { const e = KP.op.kejadian[i]; KP.terbang([e.lon, e.lat], 13); setTimeout(() => KP.kartu('kej', i, [e.lon, e.lat]), 1600); } });
    await page.waitForTimeout(2400); await shot('07_kartu_kejadian');
  }
  if (S.includes('kejadian')) {
    // Gempa: data uji di peramban (pratinjau tidak mengambil USGS); menguji lapisan, legenda, dan kartu.
    await page.evaluate(() => { window.__PAKET__.gempa = [[106.85, -6.75, 5.6, 25, Date.UTC(2024, 0, 1, 3, 0), 'Data uji tampilan'], [106.9, -6.9, 6.1, 120, Date.UTC(2023, 5, 1), 'Data uji 2']];
      KP.tutupModal(); KP.setLapisan('gempa', true); KP.peta().jumpTo({ center: [106.85, -6.8], zoom: 9.5 }); });
    await page.waitForTimeout(2200);
    await page.evaluate(() => { const g = KP.gempa && KP.gempa[0]; if (g) KP.kartu('gempa', 0, [g[0], g[1]]); });
    await shot('07b_gempa');
    if (!(await page.$('.kartu-pop'))) masalah.push('kartu gempa tidak muncul');
    await page.evaluate(() => { KP.tutupModal(); KP.setLapisan('gempa', false); });
  }
  if (S.includes('cari')) { await page.evaluate(() => KP.tutupModal()); await page.fill('#cari', '34+000'); await shot('08_cari_km'); await page.fill('#cari', 'jpl 1'); await shot('08b_cari_jpl'); await page.fill('#cari', ''); }
  if (S.includes('profil')) { await page.evaluate(id => { KP.tutupModal(); KP.profilPetak(id); }, petakId); await page.waitForTimeout(800); await shot('09_profil_lintas'); }
  if (S.includes('emp')) { await page.evaluate(k => KP.lembarEmp(k), kodeSt); await page.waitForTimeout(800); await shot('10_skema_emplasemen'); await page.evaluate(() => document.getElementById('lembar').close()); }
  if (S.includes('seluler')) {
    const m = await buka(400, 820);
    await shot('11_seluler_awal', m);
    await m.evaluate(k => { KP.kartu('st', k, null); }, kodeSt); await shot('12_seluler_rinci', m);
    await m.evaluate(() => { KP.tutupSisi(); document.querySelector('.rel-btn[data-laci="lapisan"]').click(); }); await shot('13_seluler_lapisan', m);
  }
  const cek = await page.evaluate(() => ({ petak: (KP.peta().getSource('petak').serialize().data.features || []).length, stasiun: Object.keys(KP.idx.stasiun).length,
    lapisan: (document.querySelector('.rel-btn[data-laci="lapisan"]').click(), document.querySelectorAll('.lap').length) }));
  await b.close();
  console.log(JSON.stringify({ cek, galat, masalah }, null, 1));
  if (galat.length || masalah.length || !cek.petak || !cek.lapisan) process.exit(1);
})();
