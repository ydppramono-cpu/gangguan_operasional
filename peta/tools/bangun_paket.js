/**
 * bangun_paket.js — bangun paket data peta (JSON) di luar Apps Script dengan kode server yang sama
 * (01_Model.gs + 10_SeedGeometri.gs). Dipakai server lokal dan pratinjau.
 *
 * node peta/tools/bangun_paket.js --tab tab.json [--thi thi.json] [--gangguan gangguan.json] [--dari 2025-01-01]
 *        [--emp emplasemen_svg.json] --keluar paket.json
 *   tab.json      : keluaran xlsx_ke_tab.py (tab Basis Data Prasarana).
 *   thi.json      : [[judul...], [nilai...]] tab THI (bentuk getValues).
 *   gangguan.json : [[judul...], [nilai...]] tab Gangguan_Induk (bentuk getValues).
 *   emp           : peta id emplasemen → SVG (berkas emplasemen_svg.json); hanya stasiun di paket yang dibawa.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const SRC = path.join(__dirname, '..', 'src');

function muat() {
  const ctx = { console, module: undefined };
  vm.createContext(ctx);
  for (const f of ['10_SeedGeometri.gs', '01_Model.gs']) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f });
  return { Model: vm.runInContext('Model', ctx), GEO: vm.runInContext('SEED_GEOMETRI', ctx) };
}

function main() {
  const { Model, GEO } = muat();
  const tab = JSON.parse(fs.readFileSync(arg('tab'), 'utf8'));
  const prs = Model.prasarana(tab, GEO);
  const op = {};
  if (arg('thi')) op.thi = Model.thiPetak(JSON.parse(fs.readFileSync(arg('thi'), 'utf8')), prs);
  if (arg('gangguan')) op.kejadian = Model.kejadian(JSON.parse(fs.readFileSync(arg('gangguan'), 'utf8')), prs, arg('dari', ''));
  const pk = Model.paket(prs, GEO, op);
  if (arg('emp')) {
    const svg = JSON.parse(fs.readFileSync(arg('emp'), 'utf8'));
    pk.emp = {};
    Object.values(pk.stasiun).forEach(s => { if (s.emp && svg[s.emp.id]) pk.emp[s.emp.id] = svg[s.emp.id]; });
  }
  pk.dibangun = new Date().toISOString().slice(0, 10);
  if (arg('bbox')) {           // potong lapisan berat ke kotak [x0,y0,x1,y1] (pratinjau ringan)
    const [x0, y0, x1, y1] = arg('bbox').split(',').map(Number);
    const dalam = c => c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1;
    const kena = g => (g.type === 'Point' ? [g.coordinates] : g.type === 'LineString' ? g.coordinates : g.coordinates.flat(2)).some(dalam);
    for (const k of ['jalur', 'wilayah']) pk.geo[k].features = pk.geo[k].features.filter(f => kena(f.geometry));
  }
  fs.writeFileSync(arg('keluar'), JSON.stringify(pk));
  const n = k => pk.geo[k].features.length;
  console.log('paket', arg('keluar'), Math.round(fs.statSync(arg('keluar')).size / 1024) + ' KB',
    { jalur: n('jalur'), petak: n('petak'), vmax: n('vmax'), stasiun: n('stasiun'), kejadian: n('kejadian'), wilayah: n('wilayah'),
      thi: pk.thi.length, stat: pk.stat });
}

main();
