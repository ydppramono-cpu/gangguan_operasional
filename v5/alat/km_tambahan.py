#!/usr/bin/env python3
"""Lengkapi km ujung petak (km papan di lapangan) yang belum ada di petak_km.csv.

Pakai: python3 -I v5/alat/km_tambahan.py <core.json>   (sesudah rel_halus.py; lalu jalankan rel_halus.py sekali lagi)
Lembar GAPEKA memuat km kumulatif lintas yang TIDAK selalu sama dengan km papan (contoh Bangil–Porong: 104,8–117,2 di lembar, 47,0–34,7 di papan).
Karena itu calon km diambil dari petak sebelah (km ujungnya ditambah/dikurangi panjang petak) dan dari lembar, lalu diuji dengan bukti
lapangan: km JPL dan km laporan kejadian di petak itu. Diterima bila kedua ujung cocok dengan petak sebelah, atau >= 60% bukti
(minimal 2) masuk ke calon itu dan tidak ada calon lain yang sama baiknya. Selain itu dibiarkan kosong.
"""
import csv, os, sys, re, json, collections
V5 = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); REPO = os.path.dirname(V5)


# Petak yang acuan km-nya berganti atau bersambung dari petak sebelah: [km_a, km_b, f_a, f_b], a = kode pertama kunci. Bukti = km JPL/laporan yang cocok.
TETAP = {
    'BWI-RGP': ([(6.855, 0, 0, .6088), (76.602, 72.197, .6088, 1)], 'km berganti dari 76,6 ke 0 di antara Rogojampi dan Banyuwangi Kota'),
    'MRI-SUD': ([(6.026, 2.84, 0, 1)], 'lintas Tanahabang - Manggarai, km 0 di Tanahabang'),
    'MRI-MTR': ([(0, 1.275, 0, 1)], 'lintas Manggarai - Jatinegara, km 0 di Manggarai'),
    'JNG-MTR': ([(2.652, 1.275, 0, 1)], 'lintas Manggarai - Jatinegara, km 0 di Manggarai'),
    'CPN-JNG': ([(13.325, 11.75, 0, 1)], 'bersambung Jatinegara 11,750 - Klenderbaru 19,550'),
    'CPN-KLD': ([(13.325, 15.02, 0, 1)], 'bersambung Jatinegara 11,750 - Klenderbaru 19,550'),
    'BUA-KLD': ([(17.62, 15.02, 0, 1)], 'bersambung Jatinegara 11,750 - Klenderbaru 19,550'),
    'BUA-KLDB': ([(17.62, 19.55, 0, 1)], 'bersambung Jatinegara 11,750 - Klenderbaru 19,550'),
    'CUK-RWB': ([(20.935, 22.43, 0, 1)], 'bersambung Cakung 20,935 - Kranji 24,032'),
    'KRI-RWB': ([(24.032, 22.43, 0, 1)], 'bersambung Cakung 20,935 - Kranji 24,032'),
    'GB-IJ': ([(431.103, 424.43, 0, 1)], 'bersambung Gombong 431,103 - Tambak 420,102'),
    'IJ-TBK': ([(424.43, 420.102, 0, 1)], 'bersambung Gombong 431,103 - Tambak 420,102'),
    'BKP-KAJ': ([(0.021, 4.434, 0, 1)], 'bersambung Kampungjua 4,434 - Indarung 8,438, km 0 di Bukitputus'),
    'RU-SRP': ([(28.79, 30.126, 0, 1)], 'bersambung Sudimara - Rawabuntu 28,790 dan Serpong - Cisauk 30,126'),
    'GR-SKN': ([(6.922, 6.296, 0, 0.10775), (6.296, 4.105, 0.10775, 0.48625), (4.105, 3.0, 0.48625, 0.6785), (0, 0.342, 0.6785, 0.73925), (0.342, 0.593, 0.73925, 0.784), (0.593, 0.734, 0.784, 0.807), (0.734, 1.843, 0.807, 1)], 'ditera dengan 5 JPL dan perlintasan OpenStreetMap; km 3+000 lintas utama = km 0 cabang Tarahan'),
    'SKN-THN': ([(1.86, 2.253, 0, 0.08925), (2.253, 2.958, 0.08925, 0.2495), (2.958, 3.243, 0.2495, 0.31375), (3.243, 3.641, 0.31375, 0.40375), (3.641, 4.06, 0.40375, 0.49925), (4.06, 4.34, 0.49925, 0.55625), (4.34, 5.083, 0.55625, 0.725), (5.083, 5.612, 0.725, 0.8415), (5.612, 6.319, 0.8415, 1)], 'ditera dengan 9 JPL dan perlintasan OpenStreetMap'),
    'CB-PSJ': ([(0, 4.685, 0, 1)], 'lembar GAPEKA 2026, lintas Cibatu - Garut'),
}


def baca_km(s):
    x = re.search(r'(\d{1,3})\s*\+\s*(\d{1,3})', str(s))
    if x: return int(x.group(1)) + int(x.group(2)) / 10 ** len(x.group(2))
    x = re.fullmatch(r'\s*(\d{1,3})[.,](\d{3})\s*', str(s)); return float(x.group(1) + '.' + x.group(2)) if x else None


def main(core):
    f = os.path.join(V5, 'data', 'petak_km.csv'); K = [q for q in csv.DictReader(open(f, encoding='utf-8')) if not q['sumber'].startswith('turunan')]
    K = [q for q in K if q['petak'] not in TETAP] + [dict(petak=k, km_a=a, km_b=b, f_a=c, f_b=d, sumber='turunan: ' + t) for k, (R, t) in TETAP.items() for a, b, c, d in R]
    G = {g['petak']: g for g in csv.DictReader(open(os.path.join(V5, 'data', 'petak_geometri.csv'), encoding='utf-8'))}
    B = collections.defaultdict(list)
    for r in csv.DictReader(open(os.path.join(V5, 'data', 'jpl_petak.csv'), encoding='utf-8')): B[r['letak']].append(baca_km(r['km']))
    c = json.load(open(core, encoding='utf-8')); i = {x: n for n, x in enumerate(c['fields'])}
    for r in c['rows']:
        if r[i['lokType']] == 'petak' and r[i['km']] and r[i['lokCode']]: B['-'.join(sorted(str(r[i['lokCode']]).split('-')))].append(baca_km(r[i['km']]))
    B = {k: [x for x in v if x is not None] for k, v in B.items()}
    masuk = lambda k, a, b: sum(min(a, b) - .2 <= x <= max(a, b) + .2 for x in B.get(k, []))
    lembar = collections.defaultdict(list)
    for th in ('26', '25'):
        L = collections.defaultdict(lambda: collections.defaultdict(list))
        for r in csv.DictReader(open(os.path.join(REPO, 'db', 'csv', 'gapeka%s_lintas_lembar.csv' % th), encoding='utf-8')):
            try: L[(r['wilayah'], r['judul_lintas'])][r['kode_stasiun']].append(float(r['km']))
            except ValueError: pass
        for k, g in G.items():
            for S in L.values(): lembar[k] += [(x, y) for x in S.get(g['a'], []) for y in S.get(g['b'], [])]
    baru = {}
    for putaran in range(6):
        st = collections.defaultdict(set)
        for q in K + [dict(petak=k, km_a=v[0], km_b=v[1]) for k, v in baru.items()]:
            a, b = q['petak'].split('-')[:2]; st[a].add(float(q['km_a'])); st[b].add(float(q['km_b']))
        n = 0; ada = {q['petak'] for q in K} | set(baru)
        for k, g in sorted(G.items()):
            if k in ada: continue
            a, b, p = g['a'], g['b'], float(g['panjang_m']) / 1000; tol = .03 * p + .15
            res = [abs(x - y) for x, y in lembar[k] if abs(abs(x - y) - p) <= tol]; d = res[0] if res else p
            dua = [(x, y) for x in st[a] for y in st[b] if abs(abs(x - y) - p) <= tol]
            cal = [(x, y, 'kedua petak sebelah') for x, y in dua] + [(x, x + s * d, 'petak sebelah') for x in st[a] for s in (1, -1)] + [(y + s * d, y, 'petak sebelah') for y in st[b] for s in (1, -1)] + \
                  [(x, y, 'lembar GAPEKA') for x, y in lembar[k] if abs(abs(x - y) - p) <= tol]
            cal = [x for x in cal if min(x[0], x[1]) > -.05]; N = len(B.get(k, [])); nilai = []
            for x, y, s in cal:
                m = masuk(k, x, y)
                if not any(abs(x - u[1]) + abs(y - u[2]) < .6 for u in nilai): nilai.append((m, x, y, s))
            nilai.sort(key=lambda u: (-u[0], u[3] != 'lembar GAPEKA')); pilih = None
            if len(dua) == 1 and masuk(k, *dua[0]) >= .5 * N: pilih = (*dua[0], 'kedua petak sebelah', masuk(k, *dua[0]))
            elif nilai and nilai[0][0] >= max(2, .6 * N) and (len(nilai) == 1 or nilai[1][0] < nilai[0][0] or (nilai[0][3] == 'lembar GAPEKA' != nilai[1][3])):
                pilih = (nilai[0][1], nilai[0][2], nilai[0][3], nilai[0][0])
            if pilih: baru[k] = pilih + (N,); n += 1
        if not n: break
    for k, (x, y, s, m, N) in baru.items(): K.append(dict(petak=k, km_a=round(x, 3), km_b=round(y, 3), f_a=0, f_b=1, sumber='turunan dari %s; %d dari %d km JPL/laporan cocok' % (s, m, N)))
    K.sort(key=lambda q: q['petak'])
    with open(f, 'w', newline='', encoding='utf-8') as h: w = csv.DictWriter(h, 'petak km_a km_b f_a f_b sumber'.split(), lineterminator='\n'); w.writeheader(); w.writerows(K)
    print('dilengkapi', len(baru)); [print(' ', k, *v) for k, v in sorted(baru.items())]
    print('belum', [(k, len(B.get(k, []))) for k in G if k not in {q['petak'] for q in K}])
    U = collections.defaultdict(list); [U[q['petak']].append(q) for q in K if not q['sumber'].startswith('turunan')]
    K = [q for q in K if q['petak'] not in TETAP] + [dict(petak=k, km_a=a, km_b=b, f_a=c, f_b=d, sumber='turunan: ' + t) for k, (R, t) in TETAP.items() for a, b, c, d in R]; t = m = 0
    print('petak resmi yang bukti lapangannya kebanyakan di luar:')
    for k, v in sorted(U.items()):
        x = B.get(k, []); y = [z for z in x if any(min(float(q['km_a']), float(q['km_b'])) - .3 <= z <= max(float(q['km_a']), float(q['km_b'])) + .3 for q in v)]; t += len(x); m += len(y)
        if len(x) >= 3 and len(y) < .5 * len(x): print('  ', k, [(q['km_a'], q['km_b']) for q in v], len(y), 'dari', len(x), x[:7])
    print('bukti cocok di petak resmi', m, 'dari', t)


if __name__ == '__main__': main(sys.argv[1])
