/* Uji penerima WKP web (40_WkpWeb wkpWebGabung_): kunci kembar dengan tab (tanggal teks vs ISO, spasi, huruf),
   nomor web bukan kunci, Baris sumber lanjut ≥ 1.000.001, nilai tanggal/jam/durasi, masukan tidak sah ditolak, token. */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', '40_WkpWeb.gs'), 'utf8'), ctx);
const G = (c, t) => JSON.parse(JSON.stringify(vm.runInContext('wkpWebGabung_', ctx)(c, t, s => 'h' + s.length)));
const tab = [{ b: 38318, d: ['', '01 Des 2026', 'DAOP 7', '\nPekerjaan  penggantian bantalan beton', '21:00'] }, { b: 1000005, d: ['9', '02 Des 2026', 'DAOP 1', 'WKP Las', '00:30'] }];
const c = (o) => Object.assign({ nomor: 1637, tanggal: '2026-12-01', wilayah: 'DAOP 7', kegiatan: 'Pekerjaan penggantian bantalan beton', pm: '21:00', pa: '05:00', rm: '21:00', ra: '04:30', keterangan: 'x', ka: 'NIHIL', jenis: 'tutup jalur', halaman: 3 }, o);
let r = G([c({}), c({ nomor: 99, kegiatan: 'pekerjaan PENGGANTIAN   bantalan beton' }), c({ tanggal: '2026-12-03', nomor: 1637 })], tab);
assert.strictEqual(r.kembar, 2, 'kunci isi sama (huruf/spasi beda, nomor web beda) = sudah ada');
assert.strictEqual(r.baru.length, 1); assert.strictEqual(r.mulai, 1000006);
const b = r.baru[0];
assert.strictEqual(b.length, 28); assert.strictEqual(b[18], 1000006);
assert.strictEqual(b[1], 46359, '3 Des 2026 = nomor seri 46359');
assert.strictEqual(b[4], 0.875); assert.ok(Math.abs(b[6] - 8 / 24) < 1e-9, 'durasi lewat tengah malam'); assert.ok(Math.abs(b[9] - 7.5 / 24) < 1e-9);
assert.strictEqual(b[14], 'TUTUP JALUR'); assert.strictEqual(b[15], b[9]); assert.strictEqual(b[17], 'Halaman 3');
assert.strictEqual(b[20], '03 Des 2026'); assert.strictEqual(b[21], 'DAOP 7');
// tab tanpa Baris sumber web → mulai 1.000.001; wilayah tidak berpola → V kosong
r = G([c({ tanggal: '2026-12-04', wilayah: '1430' })], [{ b: 38318, d: tab[0].d }]);
assert.strictEqual(r.baru[0][18], 1000001); assert.strictEqual(r.baru[0][21], ''); assert.strictEqual(r.baru[0][2], '1430');
// masukan tidak sah ditolak, tidak ditulis
r = G([c({ tanggal: '2026-02-30' }), c({ tanggal: '01/12/2026' }), c({ kegiatan: '  ' }), null, c({ tanggal: '2026-12-05', pm: '25:00' })], tab);
assert.strictEqual(r.tolak.length, 4); assert.strictEqual(r.baru.length, 1); assert.strictEqual(r.baru[0][4], '', 'jam tidak sah dikosongkan');
// token
const T = vm.runInContext('wkpWebTokenSah_', ctx), tok = 'a'.repeat(32);
assert.ok(T(tok, tok)); assert.ok(!T('b'.repeat(32), tok)); assert.ok(!T('short', 'short')); assert.ok(!T('', ''));
console.log('LULUS — WKP web: kunci isi, nomor web bukan kunci, Baris sumber ≥ 1.000.001, tanggal/jam/durasi, masukan tidak sah, token');
