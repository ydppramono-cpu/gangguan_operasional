"""Ganti jadwal Sumatera (Divre I-IV) di seed GAPEKA 2026 dan CSV dengan hasil parse_dw_sumatera.py (lapisan teks PDF), menggantikan OCR lama.
Pakai: python3 -I tools/gapeka2026/ganti_dw_sumatera.py <dw_sumatera.csv> <folder kerja>
Keluaran: <folder kerja>/gapeka26.json (lanjutkan ke make_seed_gs.py) dan <folder kerja>/jadwal_dw_2026.csv + db/csv/gapeka26_jadwal_dw_bag*.csv + _manifest.csv.
Bagian Jawa tidak diubah. Setiap KA wajib cocok jam awal dan akhir dengan Buku Penomoran; bila tidak, berhenti."""
import sys, os, re, csv, json, gzip, base64, glob, hashlib, io
AK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); DB = os.path.join(AK, 'db', 'csv')
masuk, kerja = sys.argv[1:3]
rd = lambda p: list(csv.DictReader(open(p, encoding='utf-8')))
sec = lambda t: (lambda m: int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3] or 0) if m else -1)(re.match(r'^(\d{1,2}):(\d{2})(?::(\d{2}))?$', t or ''))
def kat(k):
    k = k.upper()
    if k.startswith('BARANG'): return 'barang'
    if any(x in k for x in ('LOKAL', 'FEEDER', 'BANDARA', 'KRD')): return 'lokal'
    return 'dinas' if k.startswith('DINAS') else 'pjj'
seed = os.path.join(AK, 'src', '19_SeedGapeka26.gs')
d = json.loads(gzip.decompress(base64.b64decode(''.join(re.findall(r'^"([^"]+)"', open(seed, encoding='utf-8').read(), re.M)))))
pen = rd(os.path.join(DB, 'gapeka26_penomoran_ka.csv')); P = {}
for p in pen:
    for n in [p['no_ka']] + p['no_ka'].split('-'): P.setdefault(n, p)
kode = {s[0].replace(' ', ''): s[0] for l in d['lintas'] for s in l['st']}
kode['ATR'] = 'AT'   # Buku Daftar Waktu Divre II menulis ATR, master dan lembar GAPEKA menulis AT (Air Tawar)
baru, urut = {}, []
for r in rd(masuk):
    if r['no_ka'] not in baru: baru[r['no_ka']] = []; urut.append(r['no_ka'])
    baru[r['no_ka']].append(r)
# nomor rangkap: bagian pertama memakai nomor lengkap seperti Buku Penomoran (4000 -> 4000-4001), bagian berikutnya nomor sendiri
gab = {p['no_ka'].split('-')[0]: p['no_ka'] for p in pen if '-' in p['no_ka'] and 'DINAS' not in p['kelas_ka'] and p['no_ka'].split('-')[0] in baru}
salah = []
for p in pen:
    b = [n for n in p['no_ka'].split('-') if n in baru]
    if p['wilayah'] == 'Jawa' or 'DINAS' in p['kelas_ka'] or not b: continue
    a, z = baru[b[0]][0]['berangkat'][:5], baru[b[-1]][-1]; z = (z['datang'] if z['datang'][:1].isdigit() else z['berangkat'])[:5]
    if (a, z) != (p['berangkat'][:5], p['datang'][:5]): salah.append((p['no_ka'], a, z, p['berangkat'], p['datang']))
if salah: print('TIDAK COCOK dengan Buku Penomoran', salah); sys.exit(1)
ka, flat, buku = [], [], sorted({r['sumber_buku'] for v in baru.values() for r in v})
for n in urut:
    no, p, R = gab.get(n, n), P.get(n), baru[n]
    if not p: print('Tidak ada di Buku Penomoran', n); sys.exit(1)
    ka.append(dict(no=no, nama=R[0]['nama_ka'], relasi=R[0]['relasi'], kelas=p['kelas_ka'], kat=kat(p['kelas_ka']), f=1 if p['status'] == 'FAKULTATIF' or n.endswith('F') else 0, src=R[0]['sumber_buku'], v=1,
                   pts=[[kode.get(r['kode_stasiun'], r['kode_stasiun']), sec(r['datang']), sec(r['berangkat'])] for r in R]))
    flat += [[no, r['nama_ka'], r['relasi'], r['urut'], kode.get(r['kode_stasiun'], r['kode_stasiun']), r['nama_stasiun'], r['vmax_kmj'], r['datang'], r['berangkat'], r['keterangan'], r['sumber_buku'], 'terverifikasi'] for r in R]
lama = [k for k in d['ka'] if k['src'] in buku]; d['ka'] = [k for k in d['ka'] if k['src'] not in buku] + ka
d['meta']['dibuat'] = '25 Des 2026'; d['meta']['catatan'] = 'Jadwal Divre I-IV dibaca ulang dari lapisan teks Buku Daftar Waktu (25 Des 2026)'
json.dump(d, open(os.path.join(kerja, 'gapeka26.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
bag = sorted(glob.glob(os.path.join(DB, 'gapeka26_jadwal_dw_bag*.csv'))); H = None; jawa = []
for f in bag:
    r = csv.reader(open(f, encoding='utf-8')); H = next(r); jawa += [x for x in r if x[10] not in buku]
semua = jawa + flat
with open(os.path.join(kerja, 'jadwal_dw_2026.csv'), 'w', newline='', encoding='utf-8') as fh: csv.writer(fh, lineterminator='\n').writerows([H] + semua)
print('KA Sumatera', len(lama), '->', len(ka), '| KA total', len(d['ka']), '| baris', len(semua), '(Jawa', len(jawa), ')')
# tulis CSV repo dengan pemecahan yang sama seperti tools/csv/export_csv.py, lalu perbarui baris manifest
data = open(os.path.join(kerja, 'jadwal_dw_2026.csv'), 'rb').read(); LIMIT = 2_800_000; L = data.split(b'\n'); head = L[0] + b'\n'; bagian, cur = [], head
for ln in L[1:]:
    if not ln: continue
    if len(cur) + len(ln) + 1 > LIMIT: bagian.append(cur); cur = head
    cur += ln + b'\n'
bagian.append(cur)
for f in bag: os.remove(f)
for i, b in enumerate(bagian, 1): open(os.path.join(DB, 'gapeka26_jadwal_dw_bag%d.csv' % i), 'wb').write(b)
mf = os.path.join(DB, '_manifest.csv'); M = list(csv.reader(open(mf, encoding='utf-8')))
for m in M:
    if m[0] == 'gapeka26_jadwal_dw': m[1], m[3], m[6] = str(len(semua)), str(len(bagian)), hashlib.sha256(data).hexdigest()
with open(mf, 'w', newline='', encoding='utf-8') as fh: csv.writer(fh, lineterminator='\n').writerows(M)
s0 = {p[0] for k in lama for p in k['pts']}; s1 = {p[0] for k in ka for p in k['pts']}
print('stasiun baru', sorted(s1 - s0), '| stasiun hilang', sorted(s0 - s1), '| berkas', len(bagian))
