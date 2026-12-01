#!/usr/bin/env python3
"""
tools/wkp/build_wkp_update.py — perbarui tab WKP spreadsheet "KAI | WKP Window Time" (02_DB/02_Kondisi_Prasarana; registri kunci wkp) dari "REKAP WINDOW TIME .xlsx" (tab TEMPAT INPUT) terbaru.

Tab WKP = salinan baris TEMPAT INPUT (baris sumber 4 …, baris yang seluruhnya kosong dilewati), kolom A:T, ditambah kolom
penelusuran U:AB (Tanggal/Wilayah terverifikasi, terkoreksi, kode aturan) hasil penelusuran sebelumnya.
Masukan : xlsx REKAP WINDOW TIME terbaru + JSON nilai tab WKP (hasil Sheets get_values) untuk kolom S (Baris sumber)
          dan untuk jendela pembanding kolom A:P (--tab A1 baris pertama jendela, berkas JSON berurutan).
Keluaran (--out):
  stg_db_wkp.xlsx  tab STG_WKP_BARU : baris sumber baru (> Baris sumber terakhir di tab), kolom A:T
                   tab STG_WKP_UBAH : baris yang isinya berubah di sumber (jenis kegiatan, keterangan, wilayah, atau teks KA terimbas), kolom A:T
  wkp_ubah.json    [ [baris tab WKP tujuan, baris di STG_WKP_UBAH], … ]  → dipakai untuk copyPaste per baris
Aturan: kolom U:AB baris lama TIDAK disentuh; baris baru U:AB kosong (belum ditelusuri; server memakai Tanggal/Wilayah asli).
        Beda format angka/jam saja (mis. 01:39:00 vs 0,06875) bukan perubahan. SHA-256 = sha256 dari repr nilai A:P digabung U+001F.
Pakai: python3 -I tools/wkp/build_wkp_update.py --out DIR --baris S.json --jendela 18678 A.json [B.json …] --xlsx REKAP.xlsx
"""
import argparse, datetime as dt, hashlib, json, os, sys
from openpyxl import Workbook, load_workbook

FMT = {1: 'dd mmm yyyy', 4: 'hh:mm', 5: 'hh:mm', 6: '[h]:mm:ss', 7: 'hh:mm', 8: 'hh:mm', 9: '[h]:mm:ss', 13: '[h]:mm:ss', 15: '[h]:mm:ss'}


def norm(v): return ' '.join(str(v if v is not None else '').split())


def isnum(v): return isinstance(v, (int, float, dt.time, dt.timedelta, dt.datetime))


def sha(r): return hashlib.sha256('\x1f'.join(repr(v) for v in r[:16]).encode('utf-8')).hexdigest()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--baris', required=True)
    ap.add_argument('--jendela', nargs='+', required=True); ap.add_argument('--xlsx', required=True); a = ap.parse_args()
    ws = load_workbook(a.xlsx, read_only=True, data_only=True)['TEMPAT INPUT']
    src = {i: tuple(r[:16]) for i, r in enumerate(ws.iter_rows(values_only=True), 1) if i >= 4}
    baris = [int(r[0]) for r in json.load(open(a.baris))['values'][1:] if r and r[0]]
    if baris != sorted(baris) or len(set(baris)) != len(baris): sys.exit('Kolom Baris sumber tab WKP tidak urut/unik.')
    last = baris[-1]; pos = {b: i + 2 for i, b in enumerate(baris)}
    start = int(a.jendela[0]); vals = []
    for p in a.jendela[1:]: vals += json.load(open(p))['values']
    ubah = []
    for k, w in enumerate(vals):
        row = start + k; b = baris[row - 2]; s = src.get(b)
        if s is None: continue
        w = (w + [''] * 16)[:16]
        d = False
        for c in (2, 3, 10, 11, 12):
            if not isnum(s[c]) and norm(w[c]) != norm(s[c]): d = True
        if d: ubah.append((row, b))
    baru = [b for b in sorted(src) if b > last and any(v is not None and v != '' for v in src[b])]
    name = os.path.basename(a.xlsx); name = name.split('-', 1)[1] if name[8:9] == '-' else name
    wb = Workbook(); wb.remove(wb.active)

    def put(t, items):
        sh = wb.create_sheet(t); sh.append(['Nomor sumber', 'Tanggal', 'Wilayah', 'Jenis kegiatan', 'Program mulai', 'Program akhir', 'Program durasi (hari Excel)',
                                           'Realisasi mulai', 'Realisasi akhir', 'Realisasi durasi (hari Excel)', 'Keterangan', 'KA terimbas - kolom L sumber',
                                           'KA terimbas - kolom M sumber', 'Rumus waktu - nilai sumber', 'Sela perka - nilai sumber', 'Durasi dalam menit - nilai sumber',
                                           'Berkas sumber', 'Tab sumber', 'Baris sumber', 'SHA-256 nilai sumber'])
        for b in items:
            s = src[b]; sh.append(list(s) + [name.replace('REKAP_WINDOW_TIME_', 'REKAP WINDOW TIME '), 'TEMPAT INPUT', b, sha(s)])
            r = sh.max_row
            for c, f in FMT.items():
                if isnum(s[c]): sh.cell(r, c + 1).number_format = f
    put('STG_WKP_BARU', baru); put('STG_WKP_UBAH', [b for _, b in ubah])
    os.makedirs(a.out, exist_ok=True); wb.save(os.path.join(a.out, 'stg_db_wkp.xlsx'))
    json.dump([[row, i + 2] for i, (row, _) in enumerate(ubah)], open(os.path.join(a.out, 'wkp_ubah.json'), 'w'))
    print('baris sumber terakhir di tab', last, '· baru', len(baru), '(', baru[0] if baru else '-', '…', baru[-1] if baru else '-', ') · berubah', len(ubah))


if __name__ == '__main__':
    main()
