#!/usr/bin/env python3
"""
tools/wkp/build_wkp_web.py — tambah WKP dari ekspor halaman web Rekap Window Time (tab "WKP", 28 kolom = susunan tab WKP)
ke tab WKP spreadsheet registri `wkp` ("KAI | WKP Window Time").

Mulai Desember 2026 sumber WKP = halaman web Rekap Window Time (intranet KAI), bukan lagi "REKAP WINDOW TIME .xlsx".
Nomor di web adalah nomor urut tampilan (berubah saat data baru masuk), jadi BUKAN kunci:
  - kunci kembar  = tanggal + wilayah + jenis kegiatan (spasi dirapikan, huruf kecil) + program mulai (jj:mm);
                    baris yang kuncinya sudah ada di tab tidak ditambahkan;
  - Nomor sumber (A) = nomor web saat diunduh (penelusuran saja);
  - Baris sumber (S) = nomor urut baru, lanjut dari --mulai (≥ 1.000.001) agar tetap naik dan tidak bertabrakan
                    dengan nomor baris REKAP lama (wkpBanding_ mensyaratkan S naik);
  - SHA-256 (T)      = sha256 repr nilai B:P digabung U+001F (tanpa nomor web), sehingga isian yang sama persis
                    dihitung sekali oleh 15_Kondisi (stats.ganda).
Masukan : --xlsx ekspor web; --tab JSON hasil Sheets get_values tab WKP untuk rentang tanggal yang sama (baris pertama = baris --tab-baris);
          --mulai Baris sumber pertama.
Keluaran: --out xlsx tab STG_WKP_WEB (28 kolom, format tanggal/jam seperti tab WKP) + ringkasan JSON di stdout.
Pakai   : python3 -I tools/wkp/build_wkp_web.py --xlsx WKP_web.xlsx --tab ekor.json --tab-baris 38180 --mulai 1000001 --out stg.xlsx
"""
import argparse, datetime as dt, hashlib, json, sys
from openpyxl import Workbook, load_workbook

BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
FMT = {1: 'dd mmm yyyy', 4: 'hh:mm', 5: 'hh:mm', 6: '[h]:mm:ss', 7: 'hh:mm', 8: 'hh:mm', 9: '[h]:mm:ss', 15: '[h]:mm:ss'}


def rapi(v): return ' '.join(str(v if v is not None else '').split()).lower()


def tgl_teks(v):
    if isinstance(v, dt.datetime): v = v.date()
    return '%02d %s %d' % (v.day, BULAN[v.month - 1], v.year) if isinstance(v, dt.date) else rapi(v)


def jam_teks(v):
    if isinstance(v, dt.time): return '%02d:%02d' % (v.hour, v.minute)
    if isinstance(v, dt.datetime): return '%02d:%02d' % (v.hour, v.minute)
    if isinstance(v, (int, float)):
        m = round((v % 1) * 1440); return '%02d:%02d' % (m // 60 % 24, m % 60)
    s = str(v or '').strip()
    return s[:5] if len(s) >= 5 and s[2] == ':' else s


def kunci(tanggal, wilayah, kegiatan, mulai):
    return (tgl_teks(tanggal).lower(), rapi(wilayah), rapi(kegiatan), jam_teks(mulai))


def main():
    ap = argparse.ArgumentParser()
    for k in ('--xlsx', '--tab', '--out'): ap.add_argument(k, required=True)
    ap.add_argument('--tab-baris', type=int, required=True); ap.add_argument('--mulai', type=int, required=True)
    a = ap.parse_args()
    if a.mulai < 1000001: sys.exit('--mulai harus ≥ 1000001 (ruang nomor Baris sumber sumber web).')
    rows = list(load_workbook(a.xlsx, read_only=True, data_only=True)['WKP'].iter_rows(values_only=True))
    head, data = list(rows[0]), [list(r) + [None] * (28 - len(r)) for r in rows[1:] if any(c not in (None, '') for c in r)]
    if len(head) < 28 or head[0] != 'Nomor sumber' or head[18] != 'Baris sumber': sys.exit('Susunan kolom ekspor berbeda dari tab WKP.')
    tab = json.load(open(a.tab))['values']
    ada = {}
    for i, r in enumerate(tab):
        r = (r + [''] * 8)[:8]
        if r[3]: ada.setdefault(kunci(r[1], r[2], r[3], r[4]), a.tab_baris + i)
    tambah, kembar = [], []
    for r in data:
        k = kunci(r[1], r[2], r[3], r[4])
        (kembar if k in ada else tambah).append((r, ada.get(k)))
    wb = Workbook(); sh = wb.active; sh.title = 'STG_WKP_WEB'; sh.append(head[:28])
    nomor = a.mulai
    for r, _ in tambah:
        r = r[:28]
        r[18] = nomor; nomor += 1
        r[19] = hashlib.sha256('\x1f'.join(repr(v) for v in r[1:16]).encode('utf-8')).hexdigest()
        sh.append(r)
        for c, f in FMT.items(): sh.cell(sh.max_row, c + 1).number_format = f
    wb.save(a.out)
    print(json.dumps({'ekspor': len(data), 'tambah': len(tambah), 'sudah_ada': [[x[0][0], tgl_teks(x[0][1]), x[0][2], x[1]] for x in kembar],
                      'baris_sumber': [a.mulai, nomor - 1], 'tanggal': [tgl_teks(min(r[1] for r in data)), tgl_teks(max(r[1] for r in data))]}, ensure_ascii=False))


if __name__ == '__main__':
    main()
