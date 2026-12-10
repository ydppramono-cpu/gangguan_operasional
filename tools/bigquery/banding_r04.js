/* Banding R4 (40_rumus.sql r04_gangguan_bulanan) dengan pipeline server asli (02_Transform) pada data sintetis emulator.
 * Pemakaian: node tools/bigquery/banding_r04.js <folder_kerja>
 *   1. Menjalankan runSync_ emulator (tests/emulator/emu.js), mengekspor tab sintetis Gangguan_Induk, Passenger, LIST KA ke
 *      <folder_kerja>/csv/ dengan judul kolom asli.
 *   2. Menjalankan tools/bigquery/uji_rumus.py atas CSV itu → <folder_kerja>/hasil/.
 *   3. Membandingkan kejadian & menit per bulan × wilayah dengan snapshot core (setelah kejadian ganda dihitung sekali).
 * Isian yang diturunkan web app dari teks (wilayah/jam/km kosong di sumber, M_KOREKSI) tidak ada di SQL: baris itu dilaporkan terpisah. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), W = process.argv[2] || '/tmp/banding_r04';
const emu = require(path.join(ROOT, 'tests/emulator/emu.js'));
// Kasus kejadian ganda (sama dengan tests/server/test_ganda.js) ditambahkan ke data sintetis agar aturan R3 ikut teruji.
(function () {
  const sh = emu.SS['1HmlF2DL4KeHGVSO87aQAKu86dbfrnZohkCA7SsaL3OM'].getSheetByName('Gangguan_Induk'), H = sh.rows[0].map(String);
  const mk = o => H.map(h => o[h] != null ? o[h] : '');
  const b = { 'Tanggal kejadian': '2026-02-13', 'Wilayah kejadian': 'Divre III', 'Kategori gangguan': 'Sarana', 'Subgangguan': 'Lain-lain' };
  [['UJI:1', 'REKAP GANGGUAN INPUTAN V2', '23:55', '4050', 360, 'GANGGUAN RANGKAIAN KA BARATARAHAN', '300+500'],
   ['UJI:2', 'JASUM', '23:54', '', 26, 'Gangguan pengereman Gerbong KA 4050', ''],
   ['UJI:3', 'JASUM', '10:00', '', 10, 'Ka tertemper orang', '300+900'],
   ['UJI:4', 'REKAP GANGGUAN INPUTAN V2', '15:00', '148', 50, 'Goyangan Keras', ''],
   ['UJI:5', 'REKAP GANGGUAN INPUTAN V2', '15:00', '148, 433', 50, 'goyangan  keras', ''],
   ['UJI:6', 'REKAP GANGGUAN INPUTAN V2', '15:00', '92', 23, 'Goyangan Keras', ''],
   ['UJI:7', 'JASUM', '00:20', '', 5, 'Hambatan KA 4050 lintas tengah malam', '']
  ].forEach(([k, src, jam, ka, mn, jd, km], i) => sh.rows.push(mk(Object.assign({}, b, { 'Kunci asal': k, 'Sumber data': src, 'Jam mulai': jam, 'Nomor kereta api terkait': ka,
    'Total Andil Kelka (menit)': mn, 'Judul gangguan': jd, 'Kilometer': km, 'Baris asal': 90000 + i }))));
})();
emu.run('runSync_(true, "uji")');
const boot = emu.run('apiBootstrap()');
const core = JSON.parse(zlib.gunzipSync(Buffer.from(boot.core, 'base64')).toString('utf8'));
const F = core.fields, I = Object.fromEntries(F.map((f, i) => [f, i]));
fs.mkdirSync(path.join(W, 'csv'), { recursive: true });
const esc = v => { const s = v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const SS = emu.SS;
const tab = (ssid, sheet, name) => { const sh = SS[ssid].getSheetByName(sheet); fs.writeFileSync(path.join(W, 'csv', name + '.csv'), sh.rows.map(r => r.map(esc).join(',')).join('\n') + '\n'); };
tab('1HmlF2DL4KeHGVSO87aQAKu86dbfrnZohkCA7SsaL3OM', 'Gangguan_Induk', 'gangguan_induk');
tab('1HmlF2DL4KeHGVSO87aQAKu86dbfrnZohkCA7SsaL3OM', 'Passenger', 'passenger');
tab('15yHI4aO3abw5D-Hhfmrhf0lk3hGQdWF99DRmv7aOoKI', 'LIST KA', 'gapeka25_list_ka');
cp.execFileSync('python3', ['-I', path.join(ROOT, 'tools/bigquery/uji_rumus.py'), path.join(W, 'csv'), path.join(W, 'hasil')], { stdio: 'inherit' });

const js = {};
const drv = {};
core.rows.forEach(r => {
  if (!r[I.ym]) return;
  const k = r[I.ym] + '|' + (r[I.wilayah] || '');
  const o = js[k] = js[k] || { n: 0, m: 0 }; o.n++; o.m += +r[I.menit] || 0;
  if (/wilayah|jam|km/.test(r[I.drv] || '')) drv[k] = (drv[k] || 0) + 1;
});
const lines = fs.readFileSync(path.join(W, 'hasil', 'r04_gangguan_bulanan.csv'), 'utf8').trim().split('\n').slice(1);
const sq = {}; lines.forEach(l => { const [b, w, n, m] = l.split(','); sq[b + '|' + w] = { n: +n, m: +m }; });
let cocok = 0, beda = 0, bedaTurunan = 0; const contoh = [];
new Set([...Object.keys(js), ...Object.keys(sq)]).forEach(k => {
  const a = js[k] || { n: 0, m: 0 }, b = sq[k] || { n: 0, m: 0 };
  if (a.n === b.n && Math.abs(a.m - b.m) < 0.01) { cocok++; return; }
  if (drv[k]) { bedaTurunan++; return; }
  beda++; if (contoh.length < 8) contoh.push(k + ' web ' + a.n + '/' + a.m.toFixed(1) + ' sql ' + b.n + '/' + b.m.toFixed(1));
});
const tot = o => Object.values(o).reduce((s, x) => s + x.n, 0);
console.log('R4 bulan×wilayah: cocok ' + cocok + ', beda karena isian turunan web app ' + bedaTurunan + ', beda lain ' + beda);
console.log('Total kejadian: web app ' + tot(js) + ', SQL ' + tot(sq) + '; kejadian ganda tidak dihitung (web app): ' + core.rows.filter(r => /^UJI:/.test(r[I.id])).length + ' dari 7 baris uji ganda dihitung (harapan 4: UJI:1, 3, 4, 6)');
contoh.forEach(c => console.log('  ' + c));
// R6: peringkat seri (1 + jumlah wilayah bernilai lebih besar, sama dengan rankOf di Js.Report) per bulan, Daop/Divre saja.
const r6 = fs.readFileSync(path.join(W, 'hasil', 'r06_peringkat_kelambatan.csv'), 'utf8').trim().split('\n'), h6 = r6.shift().split(',');
let beda6 = 0;
r6.map(l => Object.fromEntries(l.split(',').map((v, i) => [h6[i], v]))).forEach(r => {
  const L = Object.keys(js).filter(k => k.startsWith(r.bulan + '|') && /^(Daop|Divre) \d+$/.test(k.split('|')[1])).map(k => js[k]), me = js[r.bulan + '|' + r.wilayah];
  const rm = 1 + L.filter(x => x.m > me.m).length, rn = 1 + L.filter(x => x.n > me.n).length;
  if (rm !== +r.peringkat_menit || rn !== +r.peringkat_frekuensi) beda6++;
});
console.log('R6 peringkat bulan×wilayah: ' + r6.length + ' baris, beda ' + beda6);
process.exit(beda || beda6 ? 1 : 0);
