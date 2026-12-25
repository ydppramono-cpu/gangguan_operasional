#!/usr/bin/env python3
"""Geometri petak rinci dari garis rel OpenStreetMap (ODbL), untuk meletakkan titik menurut km.

Pakai: python3 -I v5/alat/rel_halus.py <rel_osm.geojson> <ref.json> <keluaran.csv>
Masukan : garis rel OSM se-Indonesia (LineString lon/lat, minimal 5 desimal), ref.json (stasiun & daftar petak web app),
          v5/data/petak_km.csv (km resmi GAPEKA kedua ujung petak), v5/data/stasiun_titik.csv (koreksi titik stasiun, bila ada).
Keluaran: petak,a,b,panjang_m,km_resmi,selisih_m,mutu,geom   (geom = lon,lat x 1e5, selisih berurutan, dari a ke b)
mutu    : baik = panjang garis cocok dengan km resmi (selisih <= 3% + 150 m); periksa = tidak cocok; tanpa km = tidak ada pembanding.
Petak yang tidak tersambung di garis rel OSM TIDAK dibuatkan garis lurus; barisnya tidak ditulis.
"""
import collections, csv, heapq, json, math, os, sys

RAPAT = 25.0       # m, jarak titik bantu di sepanjang rel
SAMBUNG = 30.0     # m, ujung garis yang belum tersambung
CARI = 350.0       # m, radius cari rel dari titik stasiun
LURUS = 2.0        # m, toleransi penyederhanaan garis keluaran


def m(a, b):
    k = math.cos(math.radians((a[1] + b[1]) / 2))
    return 111195.0 * math.hypot((a[0] - b[0]) * k, a[1] - b[1])


class Rel:
    def __init__(self, garis):
        self.P, self.id, self.adj = [], {}, []
        ujung = []
        for g in garis:
            t = [tuple(p[:2]) for p in g]
            sblm = None
            for p, q in zip(t, t[1:]):
                d = m(p, q); n = max(1, int(math.ceil(d / RAPAT)))
                for i in range(n + 1):
                    r = p if i == 0 else q if i == n else (p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)
                    s = self.simpul(r)
                    if sblm is not None and sblm != s: self.sisi(sblm, s)
                    sblm = s
                sblm = self.simpul(q)
            ujung += [self.id[self.kunci(t[0])], self.id[self.kunci(t[-1])]]
        self.kisi = collections.defaultdict(list)
        for i, p in enumerate(self.P): self.kisi[self.sel(p)].append(i)
        for u in set(ujung):                       # sambung celah kecil antar potongan OSM
            if len(self.adj[u]) > 1: continue
            c = [(m(self.P[u], self.P[v]), v) for v in self.dekat(self.P[u], SAMBUNG) if v != u and v not in self.adj[u]]
            if c: self.sisi(u, min(c)[1])

    @staticmethod
    def kunci(p): return (round(p[0] * 1e5), round(p[1] * 1e5))
    @staticmethod
    def sel(p): return (int(p[0] * 200), int(math.floor(p[1] * 200)))

    def simpul(self, p):
        k = self.kunci(p)
        if k not in self.id: self.id[k] = len(self.P); self.P.append(p); self.adj.append({})
        return self.id[k]

    def sisi(self, a, b): d = m(self.P[a], self.P[b]); self.adj[a][b] = d; self.adj[b][a] = d

    def dekat(self, p, r):
        x, y = self.sel(p); n = int(r / 540) + 1
        return [i for dx in range(-n, n + 1) for dy in range(-n, n + 1) for i in self.kisi.get((x + dx, y + dy), ()) if m(p, self.P[i]) <= r]

    def jalur(self, A, B, batas):
        """Jalur terpendek dari sekitar A ke sekitar B; simpangan dari titik stasiun dihargai 3x; balik arah tajam dilarang."""
        akhir = {i: 3 * m(B, self.P[i]) for i in self.dekat(B, CARI)}
        q, best, dari = [], {}, {}
        for i in self.dekat(A, CARI):
            c = 3 * m(A, self.P[i]); best[i] = c; dari[i] = None; heapq.heappush(q, (c + m(self.P[i], B), c, i))
        tutup = (1e18, None)
        while q:
            f, c, u = heapq.heappop(q)
            if f >= tutup[0] or f > batas: break
            if c > best.get(u, 1e18): continue
            if u in akhir and c + akhir[u] < tutup[0]: tutup = (c + akhir[u], u)
            s = dari[u]
            for v, d in self.adj[u].items():
                if s is not None:
                    a, b, e = self.P[s], self.P[u], self.P[v]; k = math.cos(math.radians(b[1])) ** 2
                    if (b[0] - a[0]) * (e[0] - b[0]) * k + (b[1] - a[1]) * (e[1] - b[1]) < 0: continue
                if c + d < best.get(v, 1e18):
                    best[v] = c + d; dari[v] = u; heapq.heappush(q, (c + d + m(self.P[v], B), c + d, v))
        u = tutup[1]
        if u is None: return None
        o = []
        while u is not None: o.append(self.P[u]); u = dari[u]
        return o[::-1]


def kaki(L, p):
    """Titik di garis L terdekat ke p -> (jarak m, meter sepanjang garis)."""
    k = math.cos(math.radians(p[1])); best = (1e18, 0); s = 0
    for a, b in zip(L, L[1:]):
        bx, by = (b[0] - a[0]) * k, b[1] - a[1]; ll = bx * bx + by * by
        u = max(0, min(1, (((p[0] - a[0]) * k) * bx + (p[1] - a[1]) * by) / ll)) if ll else 0
        d = m(p, (a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]))); l = m(a, b)
        if d < best[0]: best = (d, s + u * l)
        s += l
    return best


def panjang(L): return sum(m(a, b) for a, b in zip(L, L[1:]))


def titik(L, s):
    for a, b in zip(L, L[1:]):
        l = m(a, b)
        if s <= l: u = s / l if l else 0; return (a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]))
        s -= l
    return L[-1]


def sederhana(L, tol):
    simpan = {0, len(L) - 1}; st = [(0, len(L) - 1)]
    while st:
        i, j = st.pop()
        if j <= i + 1: continue
        d, k = max((kaki([L[i], L[j]], L[x])[0], x) for x in range(i + 1, j))
        if d > tol: simpan.add(k); st += [(i, k), (k, j)]
    return [L[i] for i in sorted(simpan)]


def sandi(L):
    o, x, y = [], 0, 0
    for p in L: X, Y = round(p[0] * 1e5), round(p[1] * 1e5); o += [X - x, Y - y]; x, y = X, Y
    return ' '.join(map(str, o))


def urai(t):
    v = list(map(int, t.split())); o, x, y = [], 0, 0
    for i in range(0, len(v), 2): x += v[i]; y += v[i + 1]; o.append((x / 1e5, y / 1e5))
    return o


def urai4(v):
    o, x, y = [], 0, 0
    for i in range(0, len(v), 2): x += v[i]; y += v[i + 1]; o.append((x / 1e4, y / 1e4))
    return o


def baca_rel(berkas):
    j = json.load(open(berkas, encoding='utf-8'))
    return [f['geometry']['coordinates'] for f in j['features'] if f['geometry']['type'] == 'LineString' and len(f['geometry']['coordinates']) > 1
            and (f['properties'] or {}).get('railway') not in ('light_rail', 'subway', 'monorail')]


def km_petak(repo):
    """Panjang resmi petak (m). Baris yang membagi petak (f_a..f_b berbeda) dijumlah; baris 0..1 berulang = acuan km lain, dirata-rata."""
    B = collections.defaultdict(list)
    for q in csv.DictReader(open(os.path.join(repo, 'data', 'petak_km.csv'), encoding='utf-8')):
        B[q['petak']].append((abs(float(q['km_a']) - float(q['km_b'])) * 1000, float(q['f_b']) - float(q['f_a'])))
    return {k: sum(d for d, _ in v) / max(1.0, sum(f for _, f in v)) for k, v in B.items()}


def stasiun(ref, repo):
    S = {k: (v[1], v[0]) for k, v in ref['peta']['st'].items()}
    f = os.path.join(repo, 'data', 'stasiun_titik.csv')
    if os.path.exists(f):
        for q in csv.DictReader(open(f, encoding='utf-8')): S[q['kode']] = (float(q['lon']), float(q['lat']))
    return S


def main(berkas, ref, keluar):
    sini = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ref = json.load(open(ref, encoding='utf-8')); S = stasiun(ref, sini)
    KM = km_petak(sini)
    pasang = set(KM) | {'-'.join(sorted(k.split('-'))) for k in ref['peta']['pg'] if k.count('-') == 1} | {'-'.join(sorted(a[:2])) for a in ref['pj']}
    PG = {'-'.join(sorted(k.split('-'))): urai4(v) for k, v in ref['peta']['pg'].items()}
    KASAR = {'-'.join(sorted(k.split('-'))) for k in ref['peta'].get('pgGen', [])}
    R = Rel(baca_rel(berkas)); hasil, gagal = [], []
    for k in sorted(pasang):
        a, b = k.split('-')[:2]
        if a not in S or b not in S: gagal.append((k, 'tanpa titik stasiun')); continue
        resmi = KM.get(k, 0)
        lurus = m(S[a], S[b])
        L = R.jalur(S[a], S[b], max(resmi, lurus) * 2 + 6000)
        if (not L or len(L) < 2) and k in PG and k not in KASAR:   # ruas yang tidak ada di berkas rel: garis OSM web app
            L = PG[k] if m(PG[k][0], S[a]) < m(PG[k][-1], S[a]) else PG[k][::-1]
        if not L or len(L) < 2: gagal.append((k, 'tidak tersambung di OSM')); continue
        s0, s1 = kaki(L, S[a])[1], kaki(L, S[b])[1]
        if s1 - s0 < 50: gagal.append((k, 'garis terlalu pendek')); continue
        T = [titik(L, s0)]; s = 0
        for p, q in zip(L, L[1:]):
            s += m(p, q)
            if s0 < s < s1: T.append(q)
        T.append(titik(L, s1)); p = panjang(T)
        mutu = 'tanpa km' if not resmi else 'baik' if abs(p - resmi) <= .03 * resmi + 150 else 'periksa'
        hasil.append([k, a, b, round(p), round(resmi) or '', round(p - resmi) if resmi else '', mutu, sandi(sederhana(T, LURUS))])
    with open(keluar, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow('petak a b panjang_m km_resmi_m selisih_m mutu geom'.split()); w.writerows(hasil)
    print('petak', len(hasil), dict(collections.Counter(h[6] for h in hasil)), 'gagal', len(gagal)); print(gagal)


if __name__ == '__main__': main(*sys.argv[1:4])
