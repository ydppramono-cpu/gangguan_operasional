/**
 * rakit.js — merakit aplikasi peta dari peta/src untuk tiga keperluan:
 *
 *   node peta/tools/rakit.js lokal    [--paket p.json] [--port 8787]
 *        Server lokal: http://localhost:8787 dengan /api/<fungsi> meniru google.script.run.
 *   node peta/tools/rakit.js pratinjau --paket p.json --keluar halaman.html [--awal x0,y0,x1,y1]
 *        Satu berkas HTML dengan data tertanam (tanpa ubin luar), untuk pratinjau/komentar.
 *   node peta/tools/rakit.js paket    [--keluar dist_peta]
 *        Paket tempel editor Apps Script: Code.gs, SeedGeometri.gs, Index.html (parsial digabung), appsscript.json.
 *
 * Bawaan --paket: peta/data/contoh_paket.json (data contoh di repo).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');

const SRC = path.join(__dirname, '..', 'src');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const baca = f => fs.readFileSync(path.join(SRC, f), 'utf8');

function html(sisip) {
  let h = baca('Index.html').replace(/<\?!= include\('([\w.]+)'\); \?>/g, (_, n) => baca(n + '.html'));
  if (sisip) h = h.replace('<script src="https://cdn.jsdelivr.net/npm/maplibre-gl', sisip + '\n  <script src="https://cdn.jsdelivr.net/npm/maplibre-gl');
  return h;
}

function konfig() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(baca('00_Konfig.gs'), ctx);
  return vm.runInContext('KONFIG', ctx);
}

function muatPaket() {
  const p = arg('paket', path.join(__dirname, '..', 'data', 'contoh_paket.json'));
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function lokal() {
  const K = konfig(), P = muatPaket(), port = +arg('port', 8787);
  const lap = K.LAPISAN_LUAR.filter(l => /^https:\/\//.test(l.url));
  // Proksi ubin lokal (meniru apiUbin di server): hanya id katalog, z/x/y atau bbox angka.
  const ubin = async (id, q) => {
    const l = lap.find(x => x.id === id); if (!l) return { ok: false, error: 'Lapisan tidak dikenal.' };
    const url = l.jenis === 'xyz' ? l.url.replace('{z}', +q.z).replace('{x}', +q.x).replace('{y}', +q.y)
      : l.jenis === 'wms' ? l.url.replace('{bbox-epsg-3857}', q.bbox.map(Number).join(','))
      : l.url + '?bbox=' + q.bbox.map(Number).join(',') + '&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image';
    try { const r = await fetch(url); if (!r.ok) return { ok: false, error: 'HTTP ' + r.status };
      return { ok: true, png: Buffer.from(await r.arrayBuffer()).toString('base64') }; } catch (e) { return { ok: false, error: e.message }; }
  };
  const api = (nama, a, b) => {
    if (nama === 'apiUbin') return ubin(a, b);
    if (nama === 'apiGempa') return { ok: false, error: 'Mode lokal: gempa diambil langsung oleh peramban' };
    if (nama === 'apiKonfig') return { ok: true, versi: K.VERSI, nama: K.NAMA, petaDasar: K.PETA_DASAR, lapisan: lap };
    if (nama === 'apiEmplasemen') return { ok: true, svg: (P.emp || {})[a] || '' };
    if (nama === 'apiPeta') {
      if (a === 'jaringan') return { ok: true, geo: P.geo, lisensi: P.lisensi, dibangun: P.dibangun, contoh: !!P.contoh, statRef: P.statRef };
      if (a === 'indeks') return { ok: true, stasiun: P.stasiun, petak: P.petak, blok: P.blok, fasilitas: P.fasilitas, jpl: P.jpl, resor: P.resor };
      if (a === 'operasi') return { ok: true, thi: P.thi, kejadian: P.kejadian, stat: P.stat };
      return { ok: false, error: 'Bagian tidak dikenal.' };
    }
    return { ok: false, error: 'Fungsi tidak dikenal.' };
  };
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname.startsWith('/api/')) {
      const b = u.searchParams.get('arg2');
      Promise.resolve(api(u.pathname.slice(5), u.searchParams.get('arg') || undefined, b ? JSON.parse(b) : undefined)).then(r => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(r));
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html());
  }).listen(port, () => console.log('Peta prasarana lokal: http://localhost:' + port));
}

function pratinjau() {
  const P = muatPaket(), K = konfig();
  P.lapisan = K.LAPISAN_LUAR.filter(l => /^https:\/\//.test(l.url));
  const awal = arg('awal') ? JSON.stringify(arg('awal').split(',').map(Number).reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), [])) : 'null';
  const data = JSON.stringify(P).replace(/</g, '\\u003c');
  const sisip = '<script>window.__PAKET__=' + data + ';window.__AWAL__=' + awal + ';</script>';
  let h = html(sisip).replace('<title>Peta prasarana</title>',
    '<title>Peta prasarana</title>\n  <meta name="claude:search" content="Peta interaktif jaringan rel dengan petak GAPEKA 2026, stasiun, batas kecepatan, kesehatan jalan rel dan kejadian gangguan. Klik stasiun, petak atau titik kejadian untuk membuka kartu ringkas, skema emplasemen dan profil lintas. Tampilan kartografi terang dengan panel lapisan di kiri.">');
  fs.writeFileSync(arg('keluar'), h);
  console.log('pratinjau', arg('keluar'), Math.round(fs.statSync(arg('keluar')).size / 1024) + ' KB');
}

function paket() {
  const out = arg('keluar', path.join(__dirname, '..', '..', 'dist_peta'));
  fs.mkdirSync(out, { recursive: true });
  const gs = ['00_Konfig.gs', '11_SeedReferensi.gs', '01_Model.gs', '02_Sumber.gs', '03_Api.gs', '04_Editor.gs'].map(f => '// ===== ' + f + ' =====\n' + baca(f)).join('\n\n');
  fs.writeFileSync(path.join(out, 'Code.gs'), gs.replace(/\nif \(typeof module !== 'undefined'\) module\.exports = Model;\n/, '\n'));
  fs.copyFileSync(path.join(SRC, '10_SeedGeometri.gs'), path.join(out, 'SeedGeometri.gs'));
  fs.copyFileSync(path.join(SRC, 'appsscript.json'), path.join(out, 'appsscript.json'));
  fs.writeFileSync(path.join(out, 'Index.html'), html());
  console.log('paket tempel', out, fs.readdirSync(out));
}

const PERINTAH = { lokal, pratinjau, paket };
if (PERINTAH[process.argv[2]]) PERINTAH[process.argv[2]](); else console.log('Perintah: lokal | pratinjau | paket');
