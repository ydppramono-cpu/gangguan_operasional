#!/usr/bin/env python3
"""
tools/thi/build_thi_bulan.py — tambahan THI satu bulan (ekspor "THI_all_resor_<ym>.csv", tingkat Petak) untuk spreadsheet "KAI | THI Jalan Rel" (02_DB/02_Kondisi_Prasarana; lihat registri Dataset kunci thi).

Masukan : CSV ekspor (kolom: resor, Periode, Bulan, Tingkat, Unit, Healthy Index … Catatan) + CSV peta bulan sebelumnya
          (Wilayah, kunci_resor, kunci_unit, lalu 8 kolom pemetaan tab THI: Kode UPT JR … Pembagi indeks sumber; diekspor dari tab THI).
Keluaran: stg_db_thi.xlsx, tab STG_THI = 51 kolom persis urutan tab THI.
Aturan (tidak mengarang):
  - Wilayah & 8 kolom pemetaan = baris bulan sebelumnya dengan UPT JR + unit yang SAMA (cocok wajib 100%, selain itu berhenti).
  - "Dasar pemetaan" diberi awalan "Pemetaan disalin dari <ym sebelumnya> (UPT JR + unit sama). ".
  - "Pembagi indeks sumber" = 1 (ekspor sudah memakai titik desimal; bulan sebelumnya 10 karena pemisah desimal hilang).
  - Nilai indeks dari ekspor apa adanya. Tingkat Resor & Scope TIDAK dihitung dari petak (rata-rata petak tidak sama dengan nilai resor resmi).
  - Kunci data = THI:<Wilayah>:<Periode>:PETAK:<Kode UPT JR>:<ID petak THI>; SHA-256 = sha256 dari nilai mentah baris CSV digabung U+001F.
Pakai: python3 -I tools/thi/build_thi_bulan.py --out DIR --peta peta_thi_2026-10.csv THI_all_resor_2026-11.csv
"""
import argparse, csv, hashlib, os, sys
from openpyxl import Workbook

HEAD = ['Wilayah', 'Periode', 'Bulan', 'Tingkat', 'Unit', 'Healthy Index', 'Grade Healthy Index', 'Condition Index', 'Grade Condition', 'Material', 'Konstruksi',
        'Geometri', 'Material - Rel dan Sambungan Las (30%)', 'Material - Sambungan Pelat (20%)', 'Material - Penambat (15%)', 'Material - Wesel (15%)',
        'Material - Balas/Plinth (10%)', 'Material - Bantalan (10%)', 'Konstruksi - Badan Jalan dan Lereng (50%)', 'Konstruksi - Drainase (30%)',
        'Konstruksi - Lingkungan (20%)', 'Maintenance Index', 'Grade Maintenance', 'Inspeksi Terjadwal', 'PPJ', 'MIR', 'Perawatan Korektif (WMR)', 'PPJ Program',
        'PPJ Realisasi', 'MIR Program', 'MIR Realisasi', 'WMR Program', 'WMR Realisasi', 'Panjang Petak Jalan (mSp)', 'Jumlah Hektometer',
        'Hm Tanpa Kasus Lengkap - Material', 'Hm Tanpa Kasus Lengkap - Konstruksi', 'Catatan', 'Berkas sumber', 'Tab sumber', 'Baris sumber', 'Kunci data',
        'SHA-256 nilai sumber', 'Kode UPT JR', 'Unit resor (referensi THI)', 'QC (peta)', 'Kode jalur/jenis (sumber)', 'ID petak THI', 'Dasar pemetaan',
        'Halaman PETA WILAYAH(1).pdf', 'Pembagi indeks sumber']
TEXT = {'Periode', 'Bulan', 'Tingkat', 'Unit', 'Grade Healthy Index', 'Grade Condition', 'Grade Maintenance', 'Catatan'}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--peta', required=True); ap.add_argument('csv'); a = ap.parse_args()
    peta = {}
    with open(a.peta, newline='', encoding='utf-8') as f:
        for r in csv.DictReader(f): peta[(r['kunci_resor'], r['kunci_unit'])] = r
    prev = os.path.basename(a.peta).rsplit('_', 1)[-1].replace('.csv', '')
    with open(a.csv, newline='', encoding='utf-8-sig') as f:
        rd = csv.reader(f); src_head = next(rd); I = {h: i for i, h in enumerate(src_head)}; rows = [(n, r) for n, r in enumerate(rd, 2) if any(r)]
    need = [h for h in HEAD[1:38]] + ['resor']
    lost = [h for h in need if h not in I]
    if lost: sys.exit('Kolom ekspor hilang: %s' % lost)
    out, seen, miss = [], set(), []
    for n, r in rows:
        k = (r[I['resor']], r[I['Unit']])
        if k in seen: sys.exit('Baris ganda: %s' % (k,))
        seen.add(k)
        if r[I['Tingkat']] != 'Petak': sys.exit('Tingkat selain Petak belum didukung: %s' % r[I['Tingkat']])
        m = peta.get(k)
        if not m: miss.append(k); continue
        row = [m['Wilayah']]
        for h in HEAD[1:38]:
            v = r[I[h]]
            row.append(v if h in TEXT else (float(v) if v != '' else None))
        sha = hashlib.sha256('\x1f'.join(r).encode('utf-8')).hexdigest()
        ym = r[I['Periode']]
        row += [os.path.basename(a.csv).split('-', 1)[-1] if os.path.basename(a.csv)[8:9] == '-' else os.path.basename(a.csv), '', n,
                'THI:%s:%s:PETAK:%s:%s' % (m['Wilayah'], ym, m['Kode UPT JR'], m['ID petak THI']), sha,
                m['Kode UPT JR'], m['Unit resor (referensi THI)'], m['QC (peta)'], m['Kode jalur/jenis (sumber)'], m['ID petak THI'],
                'Pemetaan disalin dari %s (UPT JR + unit sama). %s' % (prev, m['Dasar pemetaan']),
                int(m['Halaman PETA WILAYAH(1).pdf']) if m['Halaman PETA WILAYAH(1).pdf'].isdigit() else m['Halaman PETA WILAYAH(1).pdf'], 1]
        out.append(row)
    if miss: sys.exit('%d baris tanpa pasangan peta, contoh %s' % (len(miss), miss[:5]))
    os.makedirs(a.out, exist_ok=True); wb = Workbook(write_only=True); ws = wb.create_sheet('STG_THI'); ws.append(HEAD)
    for r in out: ws.append(r)
    wb.save(os.path.join(a.out, 'stg_db_thi.xlsx')); print('STG_THI', len(out), 'baris', round(os.path.getsize(os.path.join(a.out, 'stg_db_thi.xlsx')) / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
