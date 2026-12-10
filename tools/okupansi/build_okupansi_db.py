"""Ringkasan okupansi (agregat_okupansi.py) + COPA (build_copa.py) + rute GAPEKA → tab spreadsheet "KAI | Okupansi & COPA 2026".
Keputusan pemilik 10 Des 2026. Keluaran CSV per tab di <out>/tab_*.csv:

  OKUP_KA_HARI    tanggal, no_ka, nama_ka, kelas, pnp, pendapatan, pnp_km, td, km_maks, n_relasi   (semua baris, apa adanya)
  OKUP_KA_RELASI  bulan, no_ka, nama_ka, relasi, asal, tujuan, km, pnp, pendapatan, pnp_km, hari
                  15 relasi terbesar (penumpang) per bulan × KA, kelas digabung; sisanya satu baris relasi "LAINNYA"
  OKUP_PETAK      bulan, no_ka, petak, urut, pnp   (hari operasi KA = jumlah tanggal di OKUP_KA_HARI)
                  penumpang yang melewati petak (jumlah sebulan) dari relasi asal–tujuan yang dirutekan di jaringan stasiun
                  GAPEKA 2025 (db/csv/stasiun_perhentian_2025.csv, stasiun dilewati): graf nomor KA dasar (angka depan) lalu
                  graf nama KA; jalur = lintasan terpendek. urut = posisi petak pada rute utama KA (relasi terpanjang).
                  Relasi yang tidak dapat dirutekan dicatat di KETERANGAN (tidak ditebak).
  COPA_BULAN      apa adanya dari build_copa.py;  COPA_NOMOR nomor komersial per grup
  KETERANGAN      aturan + cakupan
Pakai: python3 -I tools/okupansi/build_okupansi_db.py <dir_agregat> <out>"""
import sys, os, csv, re, glob, collections
from collections import deque

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TOPN = 15


def nn(s): return re.sub(r'[^A-Z]', '', str(s).upper())
def base(n): m = re.match(r'^(\d+)', str(n)); return m.group(1) if m else str(n)


def graphs():
    GB = collections.defaultdict(lambda: collections.defaultdict(set)); GN = collections.defaultdict(lambda: collections.defaultdict(set))
    for p in csv.DictReader(open(os.path.join(ROOT, 'db/csv/stasiun_perhentian_2025.csv'))):
        s = p['stasiun'].split()
        for a, c in zip(s, s[1:]):
            for G, k in ((GB, base(p['no_ka'].upper())), (GN, nn(p['nama_ka']))): G[k][a].add(c); G[k][c].add(a)
    return GB, GN


def bfs(g, a, t):
    if not g or a not in g or t not in g: return None
    q = deque([a]); prev = {a: None}
    while q:
        x = q.popleft()
        if x == t: break
        for y in sorted(g[x]):
            if y not in prev: prev[y] = x; q.append(y)
    if t not in prev: return None
    out = [t]
    while prev[out[-1]] is not None: out.append(prev[out[-1]])
    return out[::-1]


def main(src, out):
    os.makedirs(out, exist_ok=True)
    GB, GN = graphs(); names = list(GN)
    def route(no, nama, a, t):
        p = bfs(GB.get(base(no)), a, t)
        if p: return p, 'nomor'
        k = nn(nama)
        for c in [x for x in names if x == k] + [x for x in names if x != k and len(x) > 4 and (x in k or k in x)]:
            p = bfs(GN[c], a, t)
            if p: return p, 'nama'
        return None, None
    # OKUP_KA_HARI
    with open(os.path.join(out, 'tab_OKUP_KA_HARI.csv'), 'w', newline='') as fo:
        w = csv.writer(fo); hdr = None
        for f in sorted(glob.glob(os.path.join(src, 'ka_hari_*.csv'))):
            R = list(csv.reader(open(f)))
            if hdr is None: hdr = R[0]; w.writerow(hdr)
            w.writerows(R[1:])
    st = collections.Counter(); tidak = collections.Counter()
    rel_out = []; pet = collections.defaultdict(int); hari = {}; utama = {}
    for f in sorted(glob.glob(os.path.join(src, 'ka_relasi_*.csv'))):
        ym = re.search(r'(\d{4}-\d{2})', f).group(1)
        agg = collections.defaultdict(lambda: [None, 0, 0, 0.0, 0.0, 0, '', ''])   # (no, relasi) → nama, km, pnp, pend, pkm, hari, asal, tujuan
        for r in csv.DictReader(open(f)):
            a = agg[(r['no_ka'], r['relasi'])]
            a[0] = r['nama_ka']; a[1] = max(a[1], float(r['km'] or 0)); a[2] += int(r['pnp']); a[3] += float(r['pendapatan']); a[4] += float(r['pnp_km'])
            a[5] = max(a[5], int(r['hari'])); a[6] = r['asal']; a[7] = r['tujuan']
        byka = collections.defaultdict(list)
        for (no, rel), a in agg.items(): byka[no].append((rel, a))
        for no, L in byka.items():
            L.sort(key=lambda x: -x[1][2]); nama = L[0][1][0]
            hari[(ym, no)] = max(a[5] for _, a in L)
            for rel, a in L[:TOPN]:
                rel_out.append([ym, no, nama, rel, a[6], a[7], a[1], a[2], round(a[3]), round(a[4], 1), a[5]])
            if len(L) > TOPN:
                rest = L[TOPN:]
                rel_out.append([ym, no, nama, 'LAINNYA', '', '', '', sum(a[2] for _, a in rest), round(sum(a[3] for _, a in rest)), round(sum(a[4] for _, a in rest), 1), ''])
            for rel, a in L:
                p, how = route(no, nama, a[6], a[7])
                if not p: st['tidak_dirutekan'] += a[2]; tidak[(no, nama)] += a[2]; continue
                st[how] += a[2]
                for x, y in zip(p, p[1:]): pet[(ym, no, nama, x + '-' + y)] += a[2]
                k = (no,)
                if k not in utama or a[1] > utama[k][0]: utama[k] = (a[1], p)
    with open(os.path.join(out, 'tab_OKUP_KA_RELASI.csv'), 'w', newline='') as fo:
        w = csv.writer(fo); w.writerow(['bulan', 'no_ka', 'nama_ka', 'relasi', 'asal', 'tujuan', 'km', 'pnp', 'pendapatan', 'pnp_km', 'hari']); w.writerows(rel_out)
    with open(os.path.join(out, 'tab_OKUP_PETAK.csv'), 'w', newline='') as fo:
        w = csv.writer(fo); w.writerow(['bulan', 'no_ka', 'petak', 'urut', 'pnp'])
        for (ym, no, nama, pk), n in sorted(pet.items()):
            main_p = utama.get((no,), (0, []))[1]; a, b = pk.split('-')
            u = ''
            if a in main_p and b in main_p: u = min(main_p.index(a), main_p.index(b)) + 1
            w.writerow([ym, no, pk, u, n])
    import shutil
    for t in ('copa_bulan', 'copa_nomor'):
        shutil.copy(os.path.join(src, t + '.csv'), os.path.join(out, 'tab_' + t.upper() + '.csv'))
    tot = sum(st.values())
    ket = [['butir', 'isi'],
           ['Sumber okupansi', 'okupansi_dinamis_relasi_harian_2026-01..11 (tanggal × NO_KA × kelas × relasi asal–tujuan)'],
           ['Sumber biaya', 'COPA Noka Jan–Sep 2026; Laba/Rugi = Pendapatan − BLT − BTLT − BLTT (cocok semua baris)'],
           ['Rute petak', 'stasiun dilewati GAPEKA 2025 (stasiun_perhentian_2025.csv): graf nomor KA dasar, lalu graf nama KA; lintasan terpendek'],
           ['Penumpang dirutekan lewat nomor KA', '%.2f%%' % (100.0 * st['nomor'] / tot)],
           ['Penumpang dirutekan lewat nama KA', '%.2f%%' % (100.0 * st['nama'] / tot)],
           ['Penumpang tidak dapat dirutekan', '%.2f%% (tidak ditampilkan di peta petak)' % (100.0 * st['tidak_dirutekan'] / tot)],
           ['KA tidak dapat dirutekan (penumpang terbanyak)', '; '.join('%s %s (%d)' % (k[0], k[1], v) for k, v in tidak.most_common(12))],
           ['OKUP_KA_RELASI', '%d relasi terbesar per bulan × KA; sisanya baris LAINNYA' % TOPN]]
    with open(os.path.join(out, 'tab_KETERANGAN.csv'), 'w', newline='') as fo: csv.writer(fo).writerows(ket)
    for r in ket[4:8]: print(r)
    print('relasi', len(rel_out), 'petak', len(pet))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
