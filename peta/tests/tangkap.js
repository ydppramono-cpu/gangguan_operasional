/* global KP, document, window */
/**
 * tangkap.js — uji tampilan peta di Chromium (Playwright) tanpa jaringan luar: MapLibre dari
 * tests/emulator/node_modules, huruf dari FONT_DIR (opsional), ubin luar diblokir.
 *
 * node peta/tests/tangkap.js <halaman.html> <folder_keluar> [skenario...]
 * Skenario bawaan: awal, stasiun, petak, kejadian, cari, emp, profil, seluler.
 * Gagal (kode keluar 1) bila ada galat konsol atau elemen inti tidak muncul.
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
  const S = pilih.length ? pilih : ['awal', 'stasiun', 'petak', 'kejadian', 'cari', 'emp', 'profil', 'seluler'];
  const page = await buka(1440, 900);
  const kodeSt = await page.evaluate(() => Object.keys(KP.idx.stasiun).find(k => KP.idx.stasiun[k].emp && KP.idx.stasiun[k].emp.jalur.length >= 3 && KP.idx.stasiun[k].lat !== null && ['CCR', 'CBD', 'SI', 'BOO'].includes(k)) || Object.keys(KP.idx.stasiun)[0]);
  const petakId = await page.evaluate(() => (KP.op.thi.find(t => t.id === 'CCR-PRK') || KP.op.thi[0] || { ruas: [Object.keys(KP.idx.petak)[0]] }).ruas.slice(-1)[0]);
  const shot = async (n, p = page) => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  if (S.includes('awal')) await shot('01_awal');
  if (S.includes('stasiun')) { await page.evaluate(k => { const s = KP.idx.stasiun[k]; KP.modalStasiun(k, KP.peta().project([s.lon, s.lat])); }, kodeSt); await shot('02_modal_stasiun'); }
  if (S.includes('petak')) { await page.evaluate(id => { KP.aksi('petak', id); }, petakId); await page.waitForTimeout(1200); await shot('03_modal_petak'); }
  if (S.includes('kejadian')) {
    await page.evaluate(() => { KP.tutupModal(); const i = KP.op.kejadian.findIndex(e => e.cara === 'km'); if (i >= 0) { const e = KP.op.kejadian[i]; KP.terbang([e.lon, e.lat], 13); setTimeout(() => KP.modalKejadian(i, KP.peta().project([e.lon, e.lat])), 1600); } });
    await page.waitForTimeout(2400); await shot('04_modal_kejadian');
  }
  if (S.includes('cari')) { await page.evaluate(() => KP.tutupModal()); await page.fill('#cari', '34+000'); await shot('05_cari_km'); await page.fill('#cari', ''); }
  if (S.includes('profil')) { await page.evaluate(id => { KP.tutupModal(); KP.profilPetak(id); }, petakId); await page.waitForTimeout(800); await shot('06_profil_lintas'); }
  if (S.includes('emp')) { await page.evaluate(k => KP.lembarEmp(k), kodeSt); await page.waitForTimeout(800); await shot('07_skema_emplasemen'); await page.evaluate(() => document.getElementById('lembar').classList.remove('buka')); }
  if (S.includes('seluler')) {
    const m = await buka(400, 820);
    await shot('08_seluler_awal', m);
    await m.evaluate(k => { KP.modalStasiun(k, null); }, kodeSt); await shot('09_seluler_modal', m);
    await m.evaluate(() => { KP.tutupModal(); document.getElementById('bukaLapisan').click(); }); await shot('10_seluler_lapisan', m);
  }
  const cek = await page.evaluate(() => ({ petak: KP.peta().querySourceFeatures('petak').length, stasiun: Object.keys(KP.idx.stasiun).length, panel: document.querySelectorAll('.lap').length }));
  await b.close();
  console.log(JSON.stringify({ cek, galat }, null, 1));
  if (galat.length || !cek.petak || !cek.panel) process.exit(1);
})();
