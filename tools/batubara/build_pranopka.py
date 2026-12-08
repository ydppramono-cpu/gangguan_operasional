"""Input Pranopka bulanan (`<nn>._<Bulan><tahun>_Input_Pranopka.xlsx`) -> REAL_PRANOPKA DB Batubara.

Lembar Baratarahan, Barapati, Baraswasta: blok kiri-kanan per relasi & arah (judul baris 3, "KEBERANGKATAN <stasiun>" baris 4,
kepala kolom baris 5). Satu baris keluaran = satu keberangkatan berprogram: tanggal, nomor KA, stasiun berangkat, lokomotif,
jumlah gerbong, trainset, jenis gerbong, nomor gerbong awal/akhir, EKS KA (KA datang yang rangkaiannya dipakai lagi = kaitan
perputaran), keterangan, batal (teks BATAL/TIDAK JALAN/TIADA ORDER di kolom lokomotif), cap waktu input, dinas.
Hanya tanggal di bulan laporan (dari sel A1) yang diambil; baris template tanpa nomor KA dibuang; ganda (tanggal+KA+stasiun) dibuang.
Pemakaian: python3 -I build_pranopka.py <Input_Pranopka.xlsx> <keluaran.csv>
"""
import csv, datetime as dt, re, sys, collections
import openpyxl

COLS = ['tanggal', 'grup', 'kelompok', 'no_ka', 'stasiun_brk', 'lok1', 'lok2', 'lok3', 'jumlah_gerbong', 'trainset', 'jenis_gerbong',
        'gerbong_awal', 'gerbong_akhir', 'eks_ka', 'keterangan', 'batal', 'timestamp', 'dinas']
GRUP = {'Baratarahan': 'PTBA', 'Barapati': 'PTBA', 'Baraswasta': 'Swasta'}


def s(v):
    if v is None: return ''
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return re.sub(r'\s+', ' ', str(v)).strip()


def ka(v):
    x = s(v).upper().replace('PLB ', '')
    x = re.sub(r'^KA\s*', '', x)
    x = re.sub(r'\s*-\s*(KA\s*)?', '-', x)
    return x.replace(' ', '')


def main(src, out):
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    bulan = None; rows = []; info = collections.Counter(); seen = set()
    for name in ('Baratarahan', 'Barapati', 'Baraswasta'):
        R = list(wb[name].iter_rows(values_only=True))
        if bulan is None and isinstance(R[0][0], dt.datetime): bulan = (R[0][0].year, R[0][0].month)
        h = R[4]
        for j, x in enumerate(h):
            if x != 'NO KA': continue
            judul = s(R[2][j - 2]) or name.upper(); brk = s(R[3][j - 2]).upper().replace('KEBERANGKATAN', '').strip()
            hdr = {}
            for k in range(j - 2, min(len(h), j + 14)):
                t = s(h[k]).upper()
                if not t: continue
                if t == 'NO' and k > j: break
                hdr.setdefault(t, k)
            lok0 = j + 1; jumlah = hdr.get('JUMLAH RANGKAIAN')
            loks = [k for k in range(lok0, jumlah)] if jumlah else [lok0]
            for r in R[6:]:
                if len(r) <= j or not s(r[j]): continue
                t = r[j - 1]
                if not isinstance(t, dt.datetime) or (t.year, t.month) != bulan: info['di luar bulan'] += 1; continue
                lv = [s(r[k]) for k in loks][:3] + ['', '', '']
                bat = next((v for v in lv if re.search(r'BATAL|TIDAK JALAN|TIADA ORDER', v.upper())), '')
                g = lambda key: s(r[hdr[key]]) if key in hdr and hdr[key] < len(r) else ''
                rec = [t.strftime('%Y-%m-%d'), GRUP[name], judul, ka(r[j]), brk,
                       '' if bat else lv[0], '' if bat else lv[1], '' if bat else lv[2],
                       g('JUMLAH RANGKAIAN'), g('TRAIN SET'), g('JENIS GERBONG'), g('AWAL') or g('AWALAN'), g('AKHIR') or g('AKHIRAN'),
                       ka(g('EKS KA')), g('KET') or bat, 'Ya' if bat else '',
                       (r[hdr['TIMESTAMP']].strftime('%Y-%m-%d %H:%M') if 'TIMESTAMP' in hdr and isinstance(r[hdr['TIMESTAMP']], dt.datetime) else ''),
                       g('DINAS')]
                kunci = (rec[0], rec[3], rec[4])
                if kunci in seen: info['ganda dibuang'] += 1; continue
                seen.add(kunci); rows.append(rec); info['baris'] += 1
    with open(out, 'w', newline='') as f:
        w = csv.writer(f); w.writerow(COLS); w.writerows(rows)
    print(bulan, dict(info))


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
