/* Uji Js.Temuan: bagan kendali, lokasi lintas kelas, wilayah senyap, RHI turun, titik balik, evaluasi sebelum–sesudah. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../../src/Js.Temuan.html'), 'utf8').replace(/^<script>|<\/script>\s*$/g, ''));
const T = globalThis.KAITemuan;
let id = 0; const ev = (date, o) => Object.assign({ id: 'e' + (++id), date, ym: date.slice(0, 7), menit: 10, wilayah: 'Daop 1', kelas: 'sarana', sarana: [] }, o || {});
const L = [];
// Daop 1: 1 kejadian per bulan selama 12 bulan, lalu 9 pada Okt 2026 → di luar batas kendali (1 + 3·1 = 4)
for (let m = 10; m <= 21; m++) { const y = 2025 + Math.floor((m - 1) / 12), mm = ((m - 1) % 12) + 1; L.push(ev(`${y}-${String(mm).padStart(2, '0')}-05`)); }
for (let i = 0; i < 9; i++) L.push(ev('2026-10-' + String(10 + i).padStart(2, '0')));
// Daop 2: 4 per bulan, 0 pada Okt 2026 → senyap
for (let m = 10; m <= 21; m++) { const y = 2025 + Math.floor((m - 1) / 12), mm = ((m - 1) % 12) + 1; for (let k = 0; k < 4; k++) L.push(ev(`${y}-${String(mm).padStart(2, '0')}-1${k}`, { wilayah: 'Daop 2', kelas: 'operasional' })); }
// petak A-B: sarana + prasarana dalam 90 hari
L.push(ev('2026-09-10', { segKey: 'A-B', wilayah: 'Daop 3', kelas: 'prasarana' }), ev('2026-09-20', { segKey: 'A-B', wilayah: 'Daop 3', kelas: 'prasarana' }), ev('2026-10-01', { segKey: 'A-B', wilayah: 'Daop 3', kelas: 'sarana', sarana: ['CC 201 1'] }));
// stasiun X: 8 kejadian pada Mei–Jul, 0 sesudahnya → membaik nyata
for (let i = 0; i < 8; i++) L.push(ev('2026-06-' + String(1 + i).padStart(2, '0'), { stCode: 'XX', wilayah: 'Daop 4', kelas: 'operasional' }));
const H = T.hidden(L, { ym: '2026-10', endDay: '2026-10-31', wilayahList: ['Daop 1', 'Daop 2', 'Daop 3', 'Daop 4'],
  rhi: [['CC2011', '', '2026-07', '', 80], ['CC2011', '', '2026-08', '', 75], ['CC2011', '', '2026-09', '', 62]] });
const has = (t, k) => H.some(x => x.type === t && (!k || x.key.indexOf(k) >= 0));
assert.ok(has('kendali', 'Daop 1'), 'Daop 1 di luar batas kendali');
assert.ok(!has('kendali', 'Daop 2'), 'Daop 2 tidak melonjak');
assert.ok(has('senyap', 'Daop 2'), 'Daop 2 senyap');
assert.ok(has('lintas', 'A-B'), 'petak A-B dua kelas');
assert.ok(has('rhi', 'CC2011'), 'RHI turun 18 poin');
assert.strictEqual(H.find(x => x.type === 'rhi').ids.length, 1, 'unit sudah terganggu (nomor dinormalkan tanpa spasi)');
assert.ok(has('titikBalik', 'XX'), 'stasiun XX membaik nyata');
// uji binomial: 10 vs 0 bermakna, 3 vs 2 tidak
assert.ok(T.rateP(10, 0) < 0.01); assert.ok(T.rateP(3, 2) > 0.5); assert.strictEqual(T.rateP(0, 0), 1);
// evaluasi sebelum–sesudah kegiatan 2026-07-01 di stasiun XX, jendela 60 hari
const E = T.evaluate(L, r => r.stCode === 'XX', '2026-07-01', 60, '2026-10-31');
assert.strictEqual(E.sebelum.n, 8); assert.strictEqual(E.sesudah.n, 0); assert.ok(E.bermakna); assert.strictEqual(E.arah, 'turun');
// jendela dipotong pada data terakhir
assert.strictEqual(T.evaluate(L, () => true, '2026-10-20', 90, '2026-10-31').hari, 11);
console.log('test_temuan: LULUS');
