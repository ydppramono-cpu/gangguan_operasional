/* Uji Js.Manfaat (fungsi murni): agregasi per KA, penyebut tidak tercatat = null, gangguan & Rp terekspos dalam jendela. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../../src/Js.Manfaat.html'), 'utf8').replace(/^<script>|<\/script>\s*$/g, ''));
const M = globalThis.KAIManfaat;
const R = {
  ka: { '7': { no: '7', nama: 'Argo Uji', kelas: 'Eksekutif', jarak: 700, lintas: 'GMR-SBI', reg: true, jenis: 'PENUMPANG' } },
  kaList: [{ no: '2501', nama: 'Barapati', jenis: 'BARANG', jarak: 400, lintas: 'TNK-KPT', reg: true }, { no: '2502', nama: 'Barapati', jenis: 'BARANG', jarak: 400, lintas: 'KPT-TNK', reg: true }],
  tt: { '7': { stops: [{ ket: 'H', dat: null, ber: 0 }, { ket: 'L', dat: 10, ber: 10 }, { ket: 'H', dat: 60, ber: 62 }, { ket: 'H', dat: 400, ber: null }] } },
  prog: { ka: { '7': [710, 'Argo Uji', 'GMR-SBI', 300, 5], '2501': [420, 'Barapati', 'TNK-KPT', 200, 10] },
    hj: { keys: '7 2501 2502', m: { '2026-01': '31,20,', '2026-02': ',28,28' }, sum: '2501 2502' } },
  pend: {
    pass: [['2026-01', '7', 'Argo Uji', 'Eksekutif', 'GMR-SBI', 'REG', 3.1e9, 31000, 0, 31000, 0], ['2026-02', '7', 'Argo Uji', 'Eksekutif', 'GMR-SBI', 'REG', 2.8e9, 28000, 1000, 27000, 0],
      ['2025-12', '7', 'Argo Uji', 'Eksekutif', 'GMR-SBI', 'REG', 9e9, 1, 0, 1, 0]],
    frei: [['2026-01', 'Barapati', 'Batu Bara', 'x', 4e9, 100000, 3, 0], ['2026-02', 'BARAPATI', 'Batu Bara', 'x', 5e9, 120000, 3, 0], ['2026-02', '', 'Semen', 'x', 1e8, 10, 1, 0]]
  }
};
const L = [{ id: 'a', ym: '2026-01', ka: '7', kaJenis: 'PENUMPANG', menit: 30 }, { id: 'b', ym: '2026-02', kaJenis: 'BARANG', kaNama: 'Barapati', ka: '2501', menit: 90 }, { id: 'c', ym: '2025-12', ka: '7', kaJenis: 'PENUMPANG', menit: 500 }];
const W = M.windows(R.pend, '2026-03');
assert.strictEqual(W[0].id, 'r12'); assert.strictEqual(W[0].to, '2026-02');
const X = M.build(R, L, { from: '2026-01', to: '2026-02' }, r => ({ rp: r.menit * 1000 }));
const p = X.P[0];
assert.strictEqual(p.rev, 5.9e9, 'pendapatan dalam jendela saja');
assert.strictEqual(p.pax, 59000); assert.strictEqual(p.trips, 31, 'Februari tanpa hari jalan → tidak dihitung (bukan hari kalender)');
assert.strictEqual(p.perTrip, 3.1e9 / 31); assert.strictEqual(p.km, 710); assert.ok(Math.abs(p.perKaKm - 3.1e9 / 31 / 710) < 1e-6);
assert.strictEqual(p.cover, '1/2'); assert.strictEqual(p.stops, 3, 'stasiun langsung (L) tidak dihitung');
assert.strictEqual(p.gN, 1); assert.strictEqual(p.gMenit, 30); assert.strictEqual(p.gRp, 30000);
assert.strictEqual(p.pulau, 'Jawa'); assert.strictEqual(p.keandalan, undefined, 'frekuensi batal tidak dipakai');
assert.strictEqual(X.B.length, 1, 'baris Freight tanpa nama KA tidak diatribusikan');
const b = X.B[0];
assert.strictEqual(b.rev, 9e9); assert.strictEqual(b.ton, 220000); assert.strictEqual(b.rpPerTon, 9e9 / 220000);
assert.strictEqual(b.trips, 20 + 28 + 28); assert.strictEqual(b.gN, 1); assert.strictEqual(b.pulau, 'Sumatera'); assert.strictEqual(b.komUtama, 'Batu Bara');
assert.strictEqual(M.find(X, '2502', '').key, 'B:BARAPATI');
// tanpa program operasi: tidak ada penyebut → null, pulau tidak ditebak
const Y = M.build(Object.assign({}, R, { prog: null }), [], { from: '2026-01', to: '2026-02' });
assert.strictEqual(Y.P[0].perTrip, null); assert.strictEqual(Y.P[0].pulau, ''); assert.strictEqual(Y.P[0].km, 700);
console.log('test_manfaat: LULUS');
