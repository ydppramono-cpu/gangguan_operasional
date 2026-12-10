/* Banding hasil SQL 40_rumus.sql (keluaran tools/bigquery/uji_rumus.py) dengan mesin web app pada data yang sama.
 * Pemakaian: node tools/bigquery/banding_rumus.js <folder_csv> <folder_hasil>
 * R38: KAITS.build (Js.BbTrainset) → KPI siklus per bulan (rata-rata per siklus ber-SOP) vs r38_kpi_bulanan.
 * R27: KAIOkp.build (Js.Okupansi) → okupansi dinamis per satuan × tanggal vs r27_okupansi_dinamis.
 * Keluar 1 bila ada selisih di atas toleransi. Data asli tidak masuk repo. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const [SRC, OUT] = process.argv.slice(2);
function csv(f) {
  const t = fs.readFileSync(f, 'utf8'), rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const h = rows.shift(); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const load = (f) => { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').replace(/<\/?script>/g, ''), ctx); return ctx.window; };
let gagal = 0; const lapor = [];
const dekat = (a, b, tol) => a == null && b == null || (a != null && b != null && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)));

/* ---- R38 ---- */
if (fs.existsSync(path.join(OUT, 'r38_kpi_bulanan.csv'))) {
  const T = load('Js.BbTrainset.html').KAITS;
  const R = T.build({ P: csv(path.join(SRC, 'bb_real_pranopka.csv')), J: csv(path.join(SRC, 'bb_real_perjalanan.csv')), prog: csv(path.join(SRC, 'bb_program_ka.csv')) });
  const byM = {};
  R.siklus.forEach(s => { (byM[s.ym] = byM[s.ym] || []).push(s); });
  const sql = Object.fromEntries(csv(path.join(OUT, 'r38_kpi_bulanan.csv')).map(r => [r.bulan, r]));
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  Object.keys(byM).sort().forEach(m => {
    const W = byM[m].filter(s => s.sopW), q = sql[m] || {};
    const js = { tertaut: byM[m].length, sop: W.length, real: avg(W.map(s => s.wpka)), prog: avg(W.map(s => s.sopW)) };
    const ok = +q.siklus_tertaut === js.tertaut && +q.siklus_sop === js.sop && dekat(+q.aktual_menit, js.real, 1e-9) && dekat(+q.sop_menit, js.prog, 1e-9);
    if (!ok) gagal++;
    lapor.push(['R38', m, js.tertaut, +q.siklus_tertaut, js.sop, +q.siklus_sop, js.real && js.real.toFixed(1), (+q.aktual_menit).toFixed(1), js.prog && js.prog.toFixed(1), (+q.sop_menit).toFixed(1), ok ? 'cocok' : 'BEDA'].join('\t'));
  });
  lapor.push('R38 jumlah: web app ' + R.siklus.length + ' siklus tertaut, SQL ' + csv(path.join(OUT, 'r38_siklus.csv')).length);
}

/* ---- R27 ---- */
if (fs.existsSync(path.join(OUT, 'r27_okupansi_dinamis.csv'))) {
  const O = load('Js.Okupansi.html').KAIOkp;
  const rc = f => { const R = csv(path.join(SRC, f)); return { c: Object.keys(R[0] || {}), r: R.map(o => Object.values(o)) }; };
  const M = O.build({ hari: rc('okup_ka_hari.csv'), copa: rc('copa_bulan.csv'), nomor: rc('copa_nomor.csv') }, {});
  const js = {}; M.units.forEach(u => u.days.forEach(d => { js[u.key + '|' + d.t] = d.lf; }));
  const sq = {}; csv(path.join(OUT, 'r27_okupansi_dinamis.csv')).forEach(r => { sq[r.satuan + '|' + r.tanggal] = r.okupansi_dinamis === '' ? null : +r.okupansi_dinamis; });
  const kj = Object.keys(js), ks = Object.keys(sq);
  let beda = 0, tanpa = 0; const contoh = [];
  kj.forEach(k => { if (!(k in sq)) { tanpa++; if (contoh.length < 5) contoh.push('tidak ada di SQL: ' + k); return; } if (!dekat(sq[k], js[k], 1e-9)) { beda++; if (contoh.length < 5) contoh.push(k + ' web ' + js[k] + ' sql ' + sq[k]); } });
  const lebih = ks.filter(k => !(k in js)).length;
  if (beda || tanpa || lebih) gagal++;
  lapor.push('R27 satuan×tanggal: web app ' + kj.length + ', SQL ' + ks.length + ', nilai beda ' + beda + ', hanya web ' + tanpa + ', hanya SQL ' + lebih);
  contoh.forEach(c => lapor.push('  ' + c));
}
console.log(lapor.join('\n'));
console.log(gagal ? 'GAGAL: ' + gagal + ' selisih' : 'LULUS: SQL = mesin web app');
process.exit(gagal ? 1 : 0);
