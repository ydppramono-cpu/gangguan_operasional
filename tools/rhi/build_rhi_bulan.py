#!/usr/bin/env python3
"""
tools/rhi/build_rhi_bulan.py — tambahan RHI satu bulan (format ekspor baru, mulai November 2026) untuk berkas per domain di 02_DB/03_Kondisi_Sarana_RHI:
  lokomotif → "KAI | RHI Lokomotif Harian <tahun>" (registri rhi_lok); kereta & gerbong → "KAI | RHI Kereta & Gerbong Ringkas <tahun>"
  (registri rhi_kg, tab STG_KB/STG_GB/STG_DEPO saja). Sejak 1 Des 2026 kereta harian per unit TIDAK lagi ke Sheets (batas 10 juta sel) → arsip csv.gz.

Format ekspor baru (22 kolom, per jenis satu berkas, TANPA jenis_sarana/dipo/daop/versi_formula/is_rhi_lengkap/kategori_gold/real_condition_index):
  nomor_sarana, tipe_sarana, tgl_data, perawatan_jangkar, tgl_jangkar, reliability_index, maintainability_index, availability_index, rams_index,
  total_request_rows, total_terpenuhi, list_maintenance_realisasi, list_maintenance_seharusnya, spare_management_score,
  maintenance_completion_score, maintenance_index, umur_kereta_thn, age_index, onsite_inspection_index, condition_index, healthy_index, healthy_status

Aturan (tidak mengarang):
  - jenis_sarana = dari argumen (nama berkas), bukan tebakan.
  - dipo & daop TIDAK ada di ekspor baru → diambil dari baris TERAKHIR unit yang sama di berkas bulan sebelumnya (--lama),
    ditandai di tab Keterangan; unit yang belum pernah tercatat → kosong ("tidak tercatat").
  - is_rhi_lengkap, versi_formula, kategori_gold, real_condition_index → kosong (tidak ada di sumber); hari_rhi_lengkap bulanan → kosong.
  - kunci nomor(tanpa spasi)+tanggal unik; HI 0–100; selain itu berhenti.
Keluaran (--out, JANGAN di repo):
  stg_db_rhi_lok.xlsx           tab STG_RHI  : lokomotif harian, 22 kolom lama + 7 kolom baru (perawatan_jangkar … list_maintenance_seharusnya)
  stg_rhi_kereta_<n>.xlsx       tab STG_K<n> : kereta harian, 22 kolom lama (dipecah ≤ 34.000 baris per berkas, batas unggah 4,2 MB)
  stg_rhi_ringkas.xlsx          tab STG_KB, STG_GB (bulanan, kolom = MHEAD build_rhi.py), STG_DEPO (harian per depo)
  rhi_<jenis>_<bulan>.csv.gz    arsip apa adanya
Pakai: python3 -I tools/rhi/build_rhi_bulan.py --out DIR --bulan nov_2026 \
         --lok lok_nov.csv --kereta kereta_nov.csv --gerbong gerbong_nov.csv \
         --lama-lok lok_agt_okt.csv --lama-kereta kereta_agt_okt.csv --lama-gerbong gerbong_agt_okt.csv
"""
import argparse, csv, datetime as dt, gzip, os, shutil, sys
from collections import defaultdict, OrderedDict
from openpyxl import Workbook

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_rhi as B  # noqa: E402  (NUM, ST, MHEAD, num)

OLD = ['jenis_sarana', 'tgl_data', 'nomor_sarana', 'tipe_sarana', 'dipo', 'daop', 'reliability_index', 'maintainability_index', 'availability_index',
       'rams_index', 'maintenance_completion_score', 'spare_management_score', 'maintenance_index', 'age_index', 'onsite_inspection_index',
       'real_condition_index', 'condition_index', 'healthy_index', 'healthy_status', 'kategori_gold', 'is_rhi_lengkap', 'versi_formula']
EXTRA = ['perawatan_jangkar', 'tgl_jangkar', 'total_request_rows', 'total_terpenuhi', 'umur_kereta_thn', 'list_maintenance_realisasi', 'list_maintenance_seharusnya']
NUMX = set(B.NUM) | {'total_request_rows', 'total_terpenuhi', 'umur_kereta_thn'}
SPLIT = 34000


def norm(no): return no.replace(' ', '').upper()


def last_depo(p):
    """nomor → (dipo, daop, tgl) dari baris tanggal terakhir di berkas format lama."""
    m = {}
    with open(p, newline='', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            k = norm(r['nomor_sarana']); t = r['tgl_data']
            if k not in m or t >= m[k][2]: m[k] = (r['dipo'], r['daop'], t)
    return m


def read_new(p, jenis, depo):
    rows, seen, miss = [], set(), set()
    with open(p, newline='', encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            no = norm(r['nomor_sarana']); k = (no, r['tgl_data'])
            if k in seen: sys.exit('Kunci ganda: %s %s' % (jenis, k))
            seen.add(k)
            hi = B.num(r['healthy_index'])
            if hi is None or not (0 <= hi <= 100): sys.exit('HI kosong/di luar 0–100: %s %s %s' % (jenis, k, hi))
            d = depo.get(no)
            if not d: miss.add(no)
            r = dict(r); r['jenis_sarana'] = jenis; r['nomor_sarana'] = no; r['healthy_status'] = r['healthy_status'].upper()
            r['dipo'] = d[0] if d else ''; r['daop'] = d[1] if d else ''
            for c in ('real_condition_index', 'kategori_gold', 'is_rhi_lengkap', 'versi_formula'): r[c] = ''
            rows.append(r)
    return rows, miss


def cell(h, v):
    if v in ('', None): return None
    if h in ('tgl_data', 'tgl_jangkar'):
        try: return dt.date.fromisoformat(v[:10])
        except ValueError: return v
    if h in NUMX: return float(v)
    return v


def daily(ws, head, rows):
    ws.append(head)
    for r in rows: ws.append([cell(h, r.get(h, '')) for h in head])


def monthly_rows(rows):
    """Sama dengan build_rhi.monthly_sheet, kecuali hari_rhi_lengkap & versi_formula kosong (tidak ada di sumber)."""
    g = OrderedDict()
    for r in sorted(rows, key=lambda r: (r['nomor_sarana'], r['tgl_data'])):
        no = r['nomor_sarana']; ym = r['tgl_data'][:7]; k = (no, ym); x = g.get(k)
        if not x:
            y, m = int(ym[:4]), int(ym[5:]); nd = (dt.date(y + (m == 12), m % 12 + 1, 1) - dt.date(y, m, 1)).days
            x = g[k] = {'st': ['-'] * nd, 'hi': [''] * nd, 'his': [], 'cnt': defaultdict(int), 'dipo': set(), 'n': 0, 'r': r}
        d = int(r['tgl_data'][8:]) - 1; hi = B.num(r['healthy_index']); s = r['healthy_status']
        x['st'][d] = B.ST.get(s, '?'); x['hi'][d] = '%g' % hi; x['his'].append(hi)
        x['cnt'][s] += 1; x['dipo'].add(r['dipo']); x['n'] += 1; x['r'] = r
    out = []
    for (no, ym), x in g.items():
        r = x['r']; his = x['his']; other = sorted(x['dipo'] - {r['dipo']})
        out.append([r['jenis_sarana'], ym, no, r['tipe_sarana'], r['dipo'] or None, r['daop'] or None, ', '.join(other) or None, x['n'], None,
                    dt.date.fromisoformat(r['tgl_data']), B.num(r['healthy_index']), r['healthy_status'], round(sum(his) / len(his), 2), min(his), max(his),
                    x['cnt']['HEALTHY'], x['cnt']['MONITOR'], x['cnt']['DECLINING'], x['cnt']['POOR'], x['cnt']['CRITICAL'],
                    B.num(r['reliability_index']), B.num(r['maintainability_index']), B.num(r['availability_index']), B.num(r['rams_index']),
                    B.num(r['maintenance_index']), B.num(r['age_index']), B.num(r['onsite_inspection_index']), B.num(r['condition_index']),
                    ''.join(x['st']), ';'.join(x['hi']), None])
    return out


def depo_rows(groups):
    out = []
    for rows in groups:
        g = defaultdict(lambda: {'u': 0, 'c': defaultdict(int), 's': 0.0})
        for r in rows:
            x = g[(r['tgl_data'], r['jenis_sarana'], r['dipo'], r['daop'], r['tipe_sarana'])]
            x['u'] += 1; x['c'][r['healthy_status']] += 1; x['s'] += B.num(r['healthy_index'])
        for k in sorted(g):
            x = g[k]
            out.append([dt.date.fromisoformat(k[0]), k[1], k[2] or None, k[3] or None, k[4], x['u'], x['c']['HEALTHY'], x['c']['MONITOR'],
                        x['c']['DECLINING'], x['c']['POOR'], x['c']['CRITICAL'], round(x['s'] / x['u'], 2)])
    return out


def main():
    ap = argparse.ArgumentParser()
    for k in ('out', 'bulan', 'lok', 'kereta', 'gerbong', 'lama-lok', 'lama-kereta', 'lama-gerbong'): ap.add_argument('--' + k, required=True)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    data, info = {}, {}
    for j, p, q in (('LOKOMOTIF', a.lok, a.lama_lok), ('KERETA', a.kereta, a.lama_kereta), ('GERBONG', a.gerbong, a.lama_gerbong)):
        rows, miss = read_new(p, j, last_depo(q)); data[j] = rows
        u = len({r['nomor_sarana'] for r in rows})
        info[j] = (os.path.basename(p), len(rows), u, min(r['tgl_data'] for r in rows), max(r['tgl_data'] for r in rows), sorted(miss), B.sha(p))
        print(j, len(rows), 'baris', u, 'unit', info[j][3], '–', info[j][4], 'tanpa dipo:', len(miss))
        with open(p, 'rb') as f, gzip.open(os.path.join(a.out, 'rhi_%s_%s.csv.gz' % (j.lower(), a.bulan)), 'wb', 9) as g: shutil.copyfileobj(f, g)
    wb = Workbook(write_only=True); daily(wb.create_sheet('STG_RHI'), OLD + EXTRA, data['LOKOMOTIF']); wb.save(os.path.join(a.out, 'stg_db_rhi_lok.xlsx'))
    K = data['KERETA']
    for i in range(0, len(K), SPLIT):
        n = i // SPLIT + 1; wb = Workbook(write_only=True); daily(wb.create_sheet('STG_K%d' % n), OLD, K[i:i + SPLIT])
        wb.save(os.path.join(a.out, 'stg_rhi_kereta_%d.xlsx' % n))
    wb = Workbook(write_only=True)
    for t, rows in (('STG_KB', monthly_rows(K)), ('STG_GB', monthly_rows(data['GERBONG']))):
        ws = wb.create_sheet(t); ws.append(B.MHEAD)
        for r in rows: ws.append(r)
        print(t, len(rows), 'baris')
    ws = wb.create_sheet('STG_DEPO'); ws.append(['tgl_data', 'jenis_sarana', 'dipo', 'daop', 'tipe_sarana', 'unit', 'healthy', 'monitor', 'declining', 'poor', 'critical', 'healthy_index_rata'])
    dr = depo_rows([K, data['GERBONG']])
    for r in dr: ws.append(r)
    print('STG_DEPO', len(dr), 'baris')
    ws = wb.create_sheet('STG_KET'); today = dt.date.today().isoformat()
    for j in ('KERETA', 'GERBONG', 'LOKOMOTIF'):
        f, n, u, t0, t1, miss, h = info[j]
        ws.append(['Sumber %s %s' % (j.lower(), a.bulan.replace('_', ' ')), '%s · %d baris · %d unit · %s s.d. %s · SHA-256 %s · ditambahkan %s oleh tools/rhi/build_rhi_bulan.py'
                   % (f, n, u, t0, t1, h, today)])
        ws.append(['Dipo/daop %s %s' % (j.lower(), a.bulan.replace('_', ' ')),
                   'Ekspor format baru tidak memuat dipo/daop: diambil dari tanggal terakhir unit yang sama pada berkas Agu–Okt 2026. %d unit belum pernah tercatat → dipo/daop kosong (tidak tercatat)%s.'
                   % (len(miss), (': ' + ', '.join(miss[:30]) + (' …' if len(miss) > 30 else '')) if miss else '')])
    ws.append(['Kolom kosong mulai %s' % a.bulan.replace('_', ' '), 'is_rhi_lengkap, versi_formula, kategori_gold, real_condition_index (harian) dan hari_rhi_lengkap, versi_formula (bulanan): tidak ada di ekspor format baru.'])
    ws.append(['Kolom baru lokomotif', 'Tab RHI basis data utama: ' + ', '.join(EXTRA) + ' (hanya terisi mulai ' + a.bulan.replace('_', ' ') + '). Kereta harian tanpa kolom baru (ukuran); isi lengkap di arsip csv.gz.'])
    wb.save(os.path.join(a.out, 'stg_rhi_ringkas.xlsx'))
    for f in sorted(os.listdir(a.out)): print(f, round(os.path.getsize(os.path.join(a.out, f)) / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
