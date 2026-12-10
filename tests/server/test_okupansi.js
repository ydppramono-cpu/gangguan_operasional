/* Uji Js.Okupansi (KAIOkp): tipe hari, tautan nomor → grup COPA, biaya terhindarkan, okupansi dinamis, aturan rekomendasi. */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src/Js.Okupansi.html'), 'utf8').replace(/<\/?script>/g, ''), ctx);
const O = ctx.window.KAIOkp;
assert.strictEqual(O.tipe('2026-03-21'), 'libur', 'Idulfitri = libur'); assert.strictEqual(O.tipe('2026-03-25'), 'kerja', 'Rabu biasa = kerja'); assert.strictEqual(O.tipe('2026-03-28'), 'libur', 'Sabtu = libur');
const H = ['tanggal', 'no_ka', 'nama_ka', 'kelas', 'pnp', 'pendapatan', 'pnp_km', 'td', 'km_maks', 'n_relasi'];
const hari = { c: H, r: [] };
// KA 10 (grup "A 1"): hari kerja sepi & rugi, akhir pekan ramai; KA 20 (grup "B 1"): selalu ramai. 271A tidak ada di COPA → tautan nomor dasar 271.
const days = ['2026-03-02', '2026-03-03', '2026-03-07', '2026-03-08'];               // Sen, Sel, Sab, Min
days.forEach(t => {
  const wk = ['2026-03-07', '2026-03-08'].includes(t);
  hari.r.push([t, '10', 'A', 'EKONOMI', wk ? 400 : 50, wk ? 40e6 : 5e6, wk ? 40000 : 5000, 500, 100, 3]);
  hari.r.push([t, '10A', 'A', 'EKONOMI', 10, 1e6, 1000, 500, 100, 1]);               // nomor varian: tempat duduk tidak dijumlah dua kali
  hari.r.push([t, '20', 'B', 'EKONOMI', 450, 45e6, 45000, 500, 100, 3]);
  hari.r.push([t, '271A', 'C', 'EKONOMI', 100, 10e6, 10000, 500, 100, 1]);
});
const copa = { c: ['bulan', 'nama_ka', 'jenis_ka', 'pemilik', 'grup', 'pendapatan', 'blt', 'btlt', 'bltt', 'laba_rugi', 'frekuensi', 'terjual', 'kapasitas', 'pnp_km', 'km', 'nomor_komersial'],
  r: [['2026-03', 'A', 'KOM', 'DAOP 1', 'A 1', 100e6, 50e6, 20e6, 300e6, -270e6, 30, 0, 0, 0, 0, '10, 10A'],
      ['2026-03', 'B', 'KOM', 'DAOP 1', 'B 1', 1e9, 50e6, 20e6, 300e6, 630e6, 30, 0, 0, 0, 0, '20'],
      ['2026-03', 'C', 'PSO', 'DAOP 2', 'C 1', 1e8, 50e6, 20e6, 600e6, -570e6, 30, 0, 0, 0, 0, '271']] };
const nomor = { c: ['bulan', 'grup', 'nama_ka', 'nomor'], r: [['2026-03', 'A 1', 'A', '10'], ['2026-03', 'A 1', 'A', '10A'], ['2026-03', 'B 1', 'B', '20'], ['2026-03', 'C 1', 'C', '271']] };
const M = O.build({ hari, copa, nomor }, { basis: 'bltt' });
const A = M.units.find(u => u.grup === 'A 1'), C = M.units.find(u => u.grup === 'C 1');
assert.ok(A && C, 'satuan A & C terbentuk');
assert.strictEqual(C.how, 'perkiraan', '271A → grup 271 lewat nomor dasar (perkiraan)');
const d0 = A.days[0];
assert.strictEqual(d0.seats, 500, 'tempat duduk = terbesar antarnomor per kelas, bukan dijumlah');
assert.strictEqual(d0.avoid, 300e6 / 30, 'biaya terhindarkan = BLTT ÷ frekuensi');
assert.ok(Math.abs(d0.lf - (6000 / (500 * 100))) < 1e-9, 'okupansi dinamis = Σ pnp-km ÷ (tempat duduk × km rute)');
assert.strictEqual(d0.marjin, 6e6 - 10e6, 'kontribusi marjin = pendapatan − biaya terhindarkan');
const M2 = O.build({ hari, copa, nomor }, { basis: 'bltt_blt' });
assert.strictEqual(M2.units.find(u => u.grup === 'A 1').days[0].avoid, (300e6 + 50e6) / 30, 'jangka menengah = (BLTT + BLT) ÷ frekuensi');
const rute = { '10': { st: { X: 1, Y: 1 } }, '20': { st: { X: 1, Y: 1 } }, '271A': { st: { P: 1, Q: 1 } } };
const RK = O.rekom(M, rute, { 'A 1': [{ asal: 'X', tujuan: 'Y', pnp: 1 }] }, { lfMin: 0.4 });
const lbl = g => RK.find(x => x.u.grup === g).label;
assert.strictEqual(lbl('A 1'), 'libur', 'hari kerja rugi, akhir pekan untung → akhir pekan & libur saja');
assert.strictEqual(lbl('B 1'), 'setiap', 'selalu untung → setiap hari');
assert.strictEqual(lbl('C 1'), 'pso', 'PSO rugi → tinjau dengan regulator');
assert.ok(RK.find(x => x.u.grup === 'A 1').alasan.some(a => /Relasi terbesar X–Y: 1 KA lain/.test(a)), 'argumen memuat KA pengganti');
console.log('LULUS — okupansi: tipe hari, tautan, biaya terhindarkan, okupansi dinamis, aturan rekomendasi');
