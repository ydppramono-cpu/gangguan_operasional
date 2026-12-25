/* uji_gas.js — menjalankan Kode.gs hasil rakitan di Node dengan tiruan layanan Google, lalu membuka Index.html lewat google.script.run tiruan.
   Pakai: node v5/uji/uji_gas.js <folder paket GAS> <folder core/narr/ref.json> <folder data dasar .b64> [folder gambar]. Data asli di luar repo. */
const fs = require('fs'), vm = require('vm'), z = require('zlib'), path = require('path'), http = require('http'), [, , GAS, DATA, DASAR, GBR] = process.argv; let gagal = 0;
const cek = (n, ok, x = '') => { console.log(ok ? '  lulus' : '  GAGAL', n, x); if (!ok) gagal++; };
const gz = t => z.gzipSync(Buffer.from(t)).toString('base64'), BK = {}, FD = {}; let nid = 0;
const berkas = (d, nama, isi) => { const id = 'f' + ++nid, f = { getId: () => id, getName: () => nama, getLastUpdated: () => new Date(1e12 + nid), getBlob: () => ({ getDataAsString: () => BK[id].isi }), setContent: t => { BK[id].isi = t; } }; BK[id] = { isi, f, d }; return f; };
const iter = L => { let i = 0; return { hasNext: () => i < L.length, next: () => L[i++] }; }, folder = (id, nama) => FD[id] = { getId: () => id, getName: () => nama, getFoldersByName: n => iter(id === 'S' && FD.D.getName() === n ? [FD.D] : []), getFiles: () => iter(Object.values(BK).filter(b => b.d === id).map(b => b.f)), getFilesByName: n => iter(Object.values(BK).filter(b => b.d === id && b.f.getName() === n).map(b => b.f)), createFile: b => berkas(id, b.nama, b.isi) };
folder('S', 'KAI Dashboard v2 — Snapshot (jangan dibagikan)'); folder('D', 'KAI | v5 Data Dasar');
['core', 'narr', 'ref'].forEach(k => berkas('S', `${k}-20261225-112800.b64`, gz(fs.readFileSync(path.join(DATA, k + '.json'))))); berkas('S', 'core-20261226-000000.b64', 'belum lengkap');
['dasar', 'letak', 'emp', 'ka'].forEach(k => berkas('D', `v5-${k}.b64`, fs.readFileSync(path.join(DASAR, `v5-${k}.b64`), 'utf8')));
const PR = {}, CC = {}, prop = { getProperty: k => PR[k] ?? null, setProperty: (k, v) => { PR[k] = v; } }, bl = (d, t, n) => ({ isi: d, nama: n, getBytes: () => d, getDataAsString: () => d.toString() }); let aktif = 'a@b', pemicu = 0;
const c = { console, Date, Math, JSON, PropertiesService: { getScriptProperties: () => prop }, DriveApp: { getFolderById: i => FD[i], getFileById: i => BK[i].f, getFoldersByName: n => iter(Object.values(FD).filter(f => f.getName() === n)) },
  CacheService: { getScriptCache: () => ({ get: k => CC[k] ?? null, getAll: K => Object.fromEntries(K.filter(k => k in CC).map(k => [k, CC[k]])), putAll: m => { for (const k in m) if (m[k].length > 1e5) throw new Error('kunci terlalu besar'); Object.assign(CC, m); } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Session: { getActiveUser: () => ({ getEmail: () => aktif }), getEffectiveUser: () => ({ getEmail: () => 'a@b' }) }, ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => { pemicu++; } }) }) }) },
  Utilities: { formatDate: (d, zn, f) => f === 'yyyy-MM-dd' ? '2026-12-25' : '2026-12-25 12:00', newBlob: bl, base64Decode: t => Buffer.from(t, 'base64'), base64Encode: b => b.toString('base64'), gzip: b => bl(z.gzipSync(Buffer.from(b.isi))), ungzip: b => bl(z.gunzipSync(b.isi)) } };
vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(GAS, 'Kode.gs'), 'utf8'), c);
cek('data belum dibangun: pesan jelas', !!c.apiData('data').galat); aktif = ''; let t = ''; try { c.pasangV5(); } catch (e) { t = e.message; } cek('pasangV5 ditolak bagi pengunjung', /pemilik/.test(t)); aktif = 'a@b';
const t0 = Date.now(); console.log('  ', c.pasangV5(), Date.now() - t0, 'ms'); cek('pemicu terpasang', pemicu === 1);
cek('bagian tak dikenal ditolak', ['letak', 'constructor', '__proto__', '', null].every(k => c.apiData(k).galat));
const buka = k => JSON.parse(z.gunzipSync(Buffer.from(c.apiData(k).gz, 'base64'))), D = buka('data'), B = buka('bulanan');
cek('kejadian 12 bulan', D.ev.length > 0 && D.ym.length === 12, D.ev.length); cek('laporan bulanan', B.ev.length > D.ev.length && B.ym.length >= 23, B.ev.length); cek('pendapatan terekspos terisi', B.ev.some(e => e[8] > 0)); cek('inventaris JPL', B.jpl.master > 0 && B.titik.length > 0, JSON.stringify(B.jpl));
cek('jumlah menit sama', D.ev.reduce((a, e) => a + e[4], 0) === B.ev.filter(e => e[0] >= B.ym.length - 12).reduce((a, e) => a + e[3], 0)); const v = PR.PENUNJUK; c.terjadwal_(); cek('pemicu tidak membangun ulang bila data sama', PR.PENUNJUK === v);
for (const k in CC) delete CC[k]; cek('tanpa cache tetap terbaca', !!c.apiData('emp').gz);
(async () => {
  if (GBR) {
    const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright'), P = '/home/claude/proto/lib/node_modules/', N = path.join(__dirname, '../../node_modules/'), FT = '/home/claude/fontdl/node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-'; fs.mkdirSync(GBR, { recursive: true });
    http.createServer((q, s) => { if (q.url.startsWith('/api')) { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify(c.apiData(q.url.split('=')[1]))); } s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(fs.readFileSync(path.join(GAS, 'Index.html'), 'utf8').replace('<head>', `<head><meta name="viewport" content="width=device-width, initial-scale=1"><script>window.google={script:{run:{withSuccessHandler(o){return{withFailureHandler(g){return{apiData:b=>fetch('/api?b='+b).then(r=>r.json()).then(o,g)}}}}}}}</script>`)); }).listen(8123);
    const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), galat = [];
    const buat = async (w, h) => {
      const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => galat.push(e.message)); const F = { 'maplibre-gl.js': N + 'maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.css': N + 'maplibre-gl/dist/maplibre-gl.css', echarts: P + 'echarts/dist/echarts.min.js', 'driver.js.iife': P + 'driver.js/dist/driver.js.iife.js', 'driver.css': P + 'driver.js/dist/driver.css' };
      await p.route('**/*', r => { const u = r.request().url(), k = Object.keys(F).find(x => u.includes(x)); if (k && !u.includes('localhost')) return r.fulfill({ path: F[k], contentType: F[k].endsWith('css') ? 'text/css' : 'application/javascript' }); if (u.includes('fonts.googleapis')) return r.fulfill({ contentType: 'text/css', body: [400, 500, 600].map(x => `@font-face{font-family:'IBM Plex Sans';font-weight:${x};src:url(https://f.local/${x})}`).join('') }); if (u.includes('f.local')) return r.fulfill({ path: FT + u.split('/').pop() + '-normal.woff2', contentType: 'font/woff2' }); return /^(http:\/\/localhost|blob|data)/.test(u) ? r.continue() : r.abort(); });
      await p.goto('http://localhost:8123/'); await p.waitForSelector('body[data-siap]', { timeout: 60000 }); await p.waitForTimeout(2500); return p;
    };
    const p = await buat(1440, 860), s = (n, q = p) => q.screenshot({ path: path.join(GBR, n + '.png') }); await s('1_peta');
    await p.evaluate(() => Rincian.petak(App.D.petak.findIndex(x => [x.a, x.b].sort().join() === 'KRR,PAT'))); await p.waitForTimeout(1500); await p.click('.tab [data-t="1"]'); await p.waitForTimeout(900); await s('2_rinci'); await p.click('[data-tutup]');
    await p.evaluate(() => Rincian.stasiun('PWT')); await p.waitForTimeout(500); await p.click('.tab [data-t="1"]'); await p.waitForTimeout(2000); await s('3_emplasemen'); cek('skema emplasemen', !!await p.$('.skema svg')); await p.click('[data-tutup]');
    for (const m of ['koridor', 'prioritas', 'batubara', 'ka', 'lapor']) { await p.click(`#menu [data-m=${m}]`); await p.waitForTimeout(2500); await s('4_' + m); }
    for (const b of ['wilayah', 'lintas', 'uang']) { await p.click(`.lk [data-b=${b}]`); await p.waitForTimeout(1200); await s('5_' + b); }
    await p.click('#menu [data-m=peta]'); await p.waitForTimeout(800); await p.selectOption('#periode', '1'); await p.click('#bgelap'); await p.waitForTimeout(1500); await s('6_gelap');
    const q = await buat(400, 800); await s('7_hp', q); cek('lebar 400 px tidak meluap', await q.evaluate(() => document.documentElement.scrollWidth <= 400)); cek('tanpa galat peramban', !galat.length, galat.join(' | ')); await b.close();
  }
  console.log(gagal ? `GAGAL ${gagal}` : 'Paket GAS v5 lulus'); process.exit(gagal ? 1 : 0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
