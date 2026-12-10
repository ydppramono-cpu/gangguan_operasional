"""Data SINTETIS okupansi & COPA untuk emulator (tests/emulator/okp_fixture.json). Bukan data asli: angka diacak dengan benih tetap.
Nomor & rute KA diambil dari GAPEKA 2025 publik (db/csv/stasiun_perhentian_2025.csv) agar peta & beban per petak dapat digambar.
Pakai: python3 -I tools/okupansi/fixture_sintetis.py"""
import csv, json, os, random, datetime as dt

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
rnd = random.Random(20261210)
PER = {p['no_ka']: p for p in csv.DictReader(open(os.path.join(ROOT, 'db/csv/stasiun_perhentian_2025.csv')))}
KA = [('1', 'ARGO BROMO ANGGREK', 'KOM', 'DAOP 1', 0.85), ('2', 'ARGO BROMO ANGGREK', 'KOM', 'DAOP 1', 0.8), ('10', 'ARGO WILIS', 'KOM', 'DAOP 2', 0.7),
      ('91', 'JAYABAYA', 'KOM', 'DAOP 8', 0.6), ('145', 'BLAMBANGAN EKSPRES', 'KOM', 'DAOP 9', 0.35), ('157', 'WIJAYAKUSUMA', 'KOM', 'DAOP 5', 0.3),
      ('187', 'JOGLOSEMARKERTO', 'KOM', 'DAOP 4', 0.55), ('277', 'SRI TANJUNG', 'PSO', 'DAOP 9', 0.75), ('167', 'KERTANEGARA', 'KOM', 'DAOP 8', 0.25)]
YM = ['2026-01', '2026-02', '2026-03']
hari, rel, pet, copa, nom = [], [], [], [], []
for no, nama, jenis, pem, base in KA:
    st = PER[no]['stasiun'].split()
    km = round(len(st) * 7.5, 1)
    for ym in YM:
        y, m = map(int, ym.split('-')); d = dt.date(y, m, 1); n = 0; P = PE = 0
        while d.month == m:
            t = d.isoformat(); wk = d.weekday() >= 5
            for kel, td, tarif in (('EKSEKUTIF', 400, 400000), ('EKONOMI', 400, 180000)) if jenis == 'KOM' else (('EKONOMI', 848, 60000),):
                lf = max(0.05, min(1.1, base * (1.25 if wk else 0.9) * rnd.uniform(0.8, 1.15)))
                pnp = int(td * lf * 1.4); pk = round(td * km * lf, 1); pend = int(pnp * tarif * rnd.uniform(0.9, 1.1))
                hari.append([t, no, nama, kel, pnp, pend, pk, td, km, 12]); P += pnp; PE += pend
            n += 1; d += dt.timedelta(days=1)
        for i in range(min(15, len(st) - 1)):
            a, b = st[0], st[min(len(st) - 1, 3 + i * 3)]
            rel.append([ym, no, nama, a + ' - ' + b, a, b, round(km * (i + 1) / 16, 1), int(P / (i + 2) / 6), int(PE / (i + 2) / 6), 0, n])
        for j, (a, b) in enumerate(zip(st, st[1:])):
            pet.append([ym, no, a + '-' + b, j + 1, int(P * (0.6 + 0.4 * rnd.random()) / max(1, n) * n)])
        frek = n; bltt = PE * (0.35 if base > 0.4 else 1.15); blt = PE * 0.3; btlt = PE * 0.15
        grup = nama.title() + ' ' + no
        copa.append([ym, nama, jenis, pem, grup, PE, int(blt), int(btlt), int(bltt), int(PE - blt - btlt - bltt), frek, P, 0, 0, 0, no + ', ' + no + 'A'])
        nom += [[ym, grup, nama, no], [ym, grup, nama, no + 'A']]
T = lambda c, r: {'c': c, 'r': r}
fx = {
    'copa': {'v': 'sintetis', 't': {'COPA_BULAN': T(['bulan', 'nama_ka', 'jenis_ka', 'pemilik', 'grup', 'pendapatan', 'blt', 'btlt', 'bltt', 'laba_rugi', 'frekuensi', 'terjual', 'kapasitas', 'pnp_km', 'km', 'nomor_komersial'], copa),
                                    'COPA_NOMOR': T(['bulan', 'grup', 'nama_ka', 'nomor'], nom), 'KETERANGAN': T(['butir', 'isi'], [['Sumber', 'DATA SINTETIS (emulator)']])}},
    'hari': {'v': 'sintetis', 't': {'OKUP_KA_HARI': T(['tanggal', 'no_ka', 'nama_ka', 'kelas', 'pnp', 'pendapatan', 'pnp_km', 'td', 'km_maks', 'n_relasi'], hari)}},
    'relasi': {'v': 'sintetis', 't': {'OKUP_KA_RELASI': T(['bulan', 'no_ka', 'nama_ka', 'relasi', 'asal', 'tujuan', 'km', 'pnp', 'pendapatan', 'pnp_km', 'hari'], rel)}},
    'petak': {'v': 'sintetis', 't': {'OKUP_PETAK': T(['bulan', 'no_ka', 'petak', 'urut', 'pnp'], pet)}}}
out = os.path.join(ROOT, 'tests/emulator/okp_fixture.json')
json.dump(fx, open(out, 'w'), separators=(',', ':'))
print('fixture okupansi sintetis: hari %d · relasi %d · petak %d · copa %d · %d KB' % (len(hari), len(rel), len(pet), len(copa), os.path.getsize(out) // 1024))
