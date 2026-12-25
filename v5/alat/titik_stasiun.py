#!/usr/bin/env python3
"""Koreksi titik stasiun dengan dua bukti yang saling bebas: titik OpenStreetMap dan km resmi GAPEKA.

Pakai: python3 -I v5/alat/titik_stasiun.py <rel_osm.geojson> <ref.json> <calon_osm.json> <keluaran.csv>
calon_osm.json = {kode: [[sumber, lon, lat], ...]}.
Titik lama diganti titik OSM hanya bila panjang rel ke stasiun tetangga menjadi lebih cocok dengan km resmi (perbaikan >= 80 m
dan >= 30%). Deret stasiun yang tetap meleset > 250 m, diapit dua stasiun yang cocok dan panjang seluruh deretnya cocok, diletakkan sepanjang
rel menurut km ("perkiraan menurut km"). Stasiun yang belum punya titik diisi dengan cara yang sama. Selain itu titik lama dipertahankan.
"""
import collections, csv, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rel_halus as H


def main(rel, ref, calon, keluar):
    sini = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ref = json.load(open(ref, encoding='utf-8')); S = {k: (v[1], v[0]) for k, v in ref['peta']['st'].items()}; awal = dict(S)
    calon = json.load(open(calon, encoding='utf-8')); R = H.Rel(H.baca_rel(rel)); KM = {tuple(k.split('-')[:2]): d for k, d in H.km_petak(sini).items() if all(x in S for x in k.split('-')[:2])}
    tet = collections.defaultdict(list)
    for a, b in KM: tet[a].append((a, b)); tet[b].append((a, b))
    memo = {}

    def garis(A, B, km):
        k = (A, B)
        if k not in memo:
            L = R.jalur(A, B, max(km, H.m(A, B)) * 2 + 6000)
            memo[k] = None if not L or len(L) < 2 else H.kaki(L, B)[1] - H.kaki(L, A)[1]
        return memo[k]

    def meleset(k, p):
        t = []
        for a, b in tet[k]:
            A, B = (p, S[b]) if a == k else (S[a], p); g = garis(A, B, KM[(a, b)])
            t.append(min(abs(g - KM[(a, b)]), 5000) if g is not None else 5000)
        return sum(t)
    ubah = {}
    for putaran in range(4):
        n = 0
        for k in sorted(tet):
            e0 = meleset(k, S[k]); best = (e0, S[k], None)
            for s, x, y in calon.get(k, []):
                if H.m(S[k], (x, y)) < 30 or H.m(awal[k], (x, y)) > 8000: continue
                e = meleset(k, (x, y))
                if e < best[0]: best = (e, (x, y), s)
            if best[2] and e0 - best[0] >= 80 and best[0] <= .7 * e0:
                S[k] = best[1]; ubah[k] = ('titik OpenStreetMap', round(e0), round(best[0])); n += 1
        print('putaran', putaran, 'ganti', n)
        if not n: break
    # stasiun bertetangga yang bergeser bersama (satu per satu tidak tampak membaik): uji sebagai satu kelompok
    beda = {k: (c[0][1], c[0][2]) for k in tet for c in [[c for c in calon.get(k, []) if 400 < H.m(S[k], (c[1], c[2])) < 8000]] if c}
    lihat = set()
    for k in sorted(beda):
        if k in lihat: continue
        kel, antre = [], [k]
        while antre:
            u = antre.pop()
            if u in lihat: continue
            lihat.add(u); kel.append(u); antre += [x for t in tet[u] for x in t if x in beda and x not in lihat]
        if len(kel) < 2: continue
        lama = {u: S[u] for u in kel}; e0 = {u: meleset(u, S[u]) for u in kel}
        for u in kel: S[u] = beda[u]
        e1 = {u: meleset(u, S[u]) for u in kel}
        if sum(e1.values()) <= .5 * sum(e0.values()):
            for u in kel: ubah[u] = ('titik OpenStreetMap, bergeser berantai', round(e0[u]), round(e1[u]))
            print('kelompok', kel, round(sum(e0.values())), '->', round(sum(e1.values())))
        else: S.update(lama); print('kelompok ditolak', kel, round(sum(e0.values())), round(sum(e1.values())))
    # stasiun tanpa titik: pakai titik OSM bila panjang relnya ke tetangga cocok dengan km resmi
    PET = {tuple(k.split('-')[:2]): d for k, d in H.km_petak(sini).items()}; semua = collections.defaultdict(list)
    for p in PET: semua[p[0]].append(p); semua[p[1]].append(p)
    cocok = lambda g, d: g is not None and abs(g - d) <= .03 * d + 150
    for _ in range(3):
        for k in sorted(semua):
            if k in S: continue
            for s, x, y in calon.get(k, []):
                t = [(garis((x, y), S[q[1]], PET[q]) if q[0] == k else garis(S[q[0]], (x, y), PET[q]), PET[q]) for q in semua[k] if (q[1] if q[0] == k else q[0]) in S]
                if t and all(cocok(*u) for u in t): S[k] = (x, y); ubah[k] = ('titik OpenStreetMap, stasiun belum punya titik', '', round(sum(abs(g - d) for g, d in t))); break
    # geser atau isi menurut km: deret petak yang tidak cocok, diapit dua stasiun yang cocok, dan panjang seluruh deretnya cocok
    def buruk(p):
        if p[0] not in S or p[1] not in S: return True
        g = garis(S[p[0]], S[p[1]], PET[p]); return g is None or abs(g - PET[p]) > 250
    lain = lambda p, x: p[1] if p[0] == x else p[0]
    for awalan in sorted(semua):
        if awalan not in S: continue
        for p in list(semua[awalan]):
            if not buruk(p): continue
            deret, x, q = [awalan], awalan, p
            while len(deret) < 7:
                x = lain(q, x); deret.append(x)
                if len(semua[x]) != 2: break
                n = [r for r in semua[x] if r != q]
                if not n or not buruk(n[0]): break
                q = n[0]
            if len(deret) < 3 or deret[-1] not in S: continue
            d = [PET[tuple(sorted(t))] for t in zip(deret, deret[1:])]; L = R.jalur(S[deret[0]], S[deret[-1]], sum(d) * 1.4 + 3000)
            if not L: continue
            s1, s2 = H.kaki(L, S[deret[0]])[1], H.kaki(L, S[deret[-1]])[1]; tot = s2 - s1
            if abs(tot - sum(d)) > .03 * sum(d) + 100: continue
            t = 0
            for u, dd in zip(deret[1:-1], d):
                t += dd; q0 = H.titik(L, s1 + tot * t / sum(d)); lm = S.get(u); S[u] = q0
                ubah[u] = ('perkiraan menurut km', round(H.m(lm, q0)) if lm else '', round(abs(tot - sum(d))))
            print('deret', deret, round(tot), round(sum(d)))
    # stasiun cabang tanpa titik: di antara dua tetangga yang panjang rel terusannya sama dengan jumlah km
    for k in sorted(semua):
        if k in S: continue
        t = [q for q in semua[k] if lain(q, k) in S]; c = []
        for i, p in enumerate(t):
            for q in t[i + 1:]:
                A, B, d = S[lain(p, k)], S[lain(q, k)], PET[p] + PET[q]; L = R.jalur(A, B, d * 1.4 + 3000)
                if not L: continue
                s1, s2 = H.kaki(L, A)[1], H.kaki(L, B)[1]
                if abs(s2 - s1 - d) <= .03 * d + 100: c.append((abs(s2 - s1 - d), H.titik(L, s1 + (s2 - s1) * PET[p] / d)))
        if c: S[k] = min(c)[1]; ubah[k] = ('perkiraan menurut km', '', round(min(c)[0]))
    # stasiun tanpa titik dan tanpa km petak: titik OSM diterima bila berada di atas garis rel (<= 60 m)
    for k in [x[0] for x in ref['st']]:
        if k in S or k in semua: continue
        for s, x, y in calon.get(k, []):
            if R.dekat((x, y), 60): S[k] = (x, y); ubah[k] = ('titik OpenStreetMap, tanpa km pembanding', '', ''); break
    with open(keluar, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow('kode lat lon sumber geser_m meleset_awal_m meleset_akhir_m'.split())
        for k, (s, a, b) in sorted(ubah.items()): w.writerow([k, round(S[k][1], 5), round(S[k][0], 5), s, round(H.m(awal[k], S[k])) if k in awal else '', a, b])
    print(len(ubah), collections.Counter(v[0] for v in ubah.values()))


if __name__ == '__main__': main(*sys.argv[1:5])
