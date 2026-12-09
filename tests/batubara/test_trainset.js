/* Uji Js.BbTrainset (KAITS): rantai EKS KA → siklus; komponen dijumlah = WPKA; program SOP & GAPEKA; label tidak tertaut. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/Js.BbTrainset.html'), 'utf8').replace(/<\/?script>/g, ''), ctx);
const T = ctx.window.KAITS;
let gagal = 0; const cek = (ok, msg) => { if (!ok) { gagal++; console.error('GAGAL: ' + msg); } };

// Satu siklus buatan tangan: Y isi TMB→THN berangkat 1 Okt 00:45 (+15), tiba +860; K kosong THN→TMB; X isi berangkat 3 Okt.
const J = [
  { tanggal: '2026-10-01', no_ka: '4000-4001', asal: 'TMB', tujuan: 'THN', muatan: 'Isi', brk_prog: '00:45', lambat_brk: 15, lama_real: 860 },
  { tanggal: '2026-10-01', no_ka: '4100-4101', asal: 'THN', tujuan: 'TMB', muatan: 'Kosong', brk_prog: '19:00', lambat_brk: 0, lama_real: 900 },
  { tanggal: '2026-10-02', no_ka: '4002-4003', asal: 'TMB', tujuan: 'THN', muatan: 'Isi', brk_prog: '14:00', lambat_brk: -30, lama_real: 850 },
  { tanggal: '2026-10-05', no_ka: '4004-4005', asal: 'TMB', tujuan: 'THN', muatan: 'Isi', brk_prog: '10:00', lambat_brk: 0, lama_real: 850, batal: '' }];
const P = [
  { tanggal: '2026-10-01', no_ka: '4000-4001', stasiun_brk: 'TMB', trainset: 'RJS 01', eks_ka: '', jumlah_gerbong: 60, jenis_gerbong: 'GB-KKBW 50T' },
  { tanggal: '2026-10-01', no_ka: '4100-4101', stasiun_brk: 'THN', trainset: '', eks_ka: '4001' },
  { tanggal: '2026-10-02', no_ka: '4002-4003', stasiun_brk: 'TMB', trainset: 'RJS 01', eks_ka: '4101', jumlah_gerbong: 60, jenis_gerbong: 'GB-KKBW 50T' },
  { tanggal: '2026-10-05', no_ka: '4004-4005', stasiun_brk: 'TMB', trainset: 'RJS 02', eks_ka: '9999', jumlah_gerbong: 60, jenis_gerbong: 'GB-KKBW 50T' }];
const prog = [{ versi: 'GAPEKA 2025', no_ka_isi: '4002-4003', relasi: 'TMB-THN', dpi_menit: 854, dpk_menit: 860, sop_muat_min: 270, sop_muat_maks: 270, sop_bongkar_min: 251, sop_bongkar_maks: 251, pola_wtt_muat: 350, pola_wtt_bongkar: 300 }];
const R = T.build({ P, J, prog });
cek(R.siklus.length === 1, 'satu siklus tertaut, dapat ' + R.siklus.length);
const s = R.siklus[0];
if (s) {
  const dep = (d, hm, lb) => (Date.UTC(2026, 9, d) / 864e5) * 1440 + hm + lb;
  const yDep = dep(1, 45, 15), kDep = dep(1, 19 * 60, 0), xDep = dep(2, 14 * 60, -30);
  cek(s.wpka === xDep - yDep, 'WPKA = berangkat X − berangkat Y');
  cek(s.c.isi + s.c.bongkar + s.c.kosong + s.c.muat === s.wpka, 'komponen dijumlah = WPKA');
  cek(s.c.isi === 860 && s.c.kosong === 900 && s.c.bongkar === kDep - (yDep + 860), 'komponen isi/kosong/bongkar');
  cek(s.sopW === 854 + 251 + 860 + 270, 'program SOP = DPI + SOP bongkar + DPK + SOP muat');
  cek(s.gapW === 854 + 300 + 860 + 350, 'program GAPEKA = DPI + pola WTT bongkar + DPK + pola WTT muat');
  cek(s.ton === 3000 && s.tonPerk === true, 'ton per rangkaian = 60 gerbong × 50 t (perkiraan)');
  cek(s.ts === 'RJS01', 'trainset dinormalkan');
}
cek(R.n.tak_tertaut === 2, 'isi tanpa rantai lengkap dihitung tidak tertaut (4000 awal, 4004 EKS tak dikenal), dapat ' + R.n.tak_tertaut);
const g = T.ringkas(R.siklus, x => x.relasi)[0];
cek(g && g.okSop === 1 && g.tonHilang === 0, 'ringkasan: siklus 2.190 menit ≤ SOP 2.235 → dalam SOP, potensi ton 0');

// Data sintetis emulator: rantai harus tertaut ≥ 90%.
const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/emulator/bb_fixture.json')));
const obj = t => t.r.map(r => Object.fromEntries(t.c.map((c, i) => [c, r[i]])));
const RF = T.build({ P: obj(F.pranopka.t.REAL_PRANOPKA), J: obj(F.perjalanan.t.REAL_PERJALANAN), prog: obj(F.core.t.PROGRAM_KA) });
cek(RF.n.tertaut / RF.n.isi >= 0.9, 'fixture: tertaut ' + RF.n.tertaut + '/' + RF.n.isi);
cek(RF.siklus.every(x => x.c.isi + x.c.bongkar + x.c.kosong + x.c.muat === x.wpka), 'fixture: komponen = WPKA di semua siklus');
if (gagal) { console.error(gagal + ' uji gagal'); process.exit(1); }
console.log('LULUS — trainset: ' + RF.siklus.length + ' siklus sintetis, ' + RF.trainset.length + ' trainset');
