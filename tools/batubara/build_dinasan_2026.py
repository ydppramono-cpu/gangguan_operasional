"""Buku Dinasan Masinis & Asisten Masinis O.20 GAPEKA 2026 → baris DINASAN_AWAK (Divre III & IV saja).
Keputusan pemilik 9 Des 2026: hanya bagian batubara Divre III/IV dipakai.
Kolom sama dengan tab DINASAN_AWAK (GAPEKA 2025) agar kode lama tetap berlaku; tulis ke tab baru DINASAN_AWAK_2026.
Kolom NO dan KODE DINASAN: bila dua angka di depan, yang kedua = kode. Kode dinasan berupa sel gabung di buku: baris tanpa kode mewarisi kode baris di atasnya (dalam UPT yang sama).
Baris yang tidak lengkap 6 jam dicatat di berkas _tidak_terbaca.csv, tidak ditebak.
Pakai: python3 -I tools/batubara/build_dinasan_2026.py <pdf> <dir_keluaran>"""
import re, sys, csv, os
import pypdf

SUMBER = 'Buku Dinasan Masinis & Asisten Masinis O.20 GAPEKA 2026'
T = r'(\d{1,2}:\d{2})'
ROW = re.compile(r'^(.*?)\s(\S+)\s(\S+)\s' + r'\s'.join([T] * 6) + r'\d*(?:\s\d{1,2}:\d{2})?\s*$')   # ekor = kolom istirahat awak (menempel/terpisah), tidak dipakai
SHIFT = re.compile(r'^\d{1,3}[A-Z]?\s+(\d{1,3}[A-Z]?)\s+(.+?)\s(\S+)\s(\S+)\s' + r'\s'.join([T] * 3) + r'\s*$')   # langsir/serep: mulai, habis, jam dinas
KODE = re.compile(r'^\d{1,3}[A-Z]?$')
NOKA = re.compile(r'^(?:[A-Z]{1,3})?\d{1,5}[A-Z]?(?:-\d{1,5}[A-Z]?)?$')
HDR = re.compile(r'UPT CREW KA (?:KELAS [ABC] |[ABC] )?([A-Z ]+?)\s*$')


def hm(s):
    h, m = s.split(':'); return '%02d:%s' % (int(h), m)


def main(pdf, out):
    r = pypdf.PdfReader(pdf)
    rows, bad = [], []
    dv, upt, kode = None, '', None          # judul UPT hanya tercetak di halaman pertama tiap UPT → dibawa ke halaman berikutnya
    for i, p in enumerate(r.pages):
        t = p.extract_text() or ''
        L = [s.strip() for s in t.split('\n')]
        h = next((HDR.search(s).group(1).strip() for s in L if 'UPT CREW' in s and HDR.search(s)), None)
        if h is not None:
            w = next((s for s in L if re.match(r'^(DAOP|DIVRE) ', s)), '')
            dv = w if re.match(r'^DIVRE (III|IV)\b', w) else None
            if h != upt: kode = None
            upt = h
        if not dv:
            continue
        for s in L:
            m = ROW.match(s)
            if not m:
                ms = SHIFT.match(s)
                if ms:
                    w0 = ms.group(2).split()
                    rows.append([upt, ms.group(1), w0[0], ' '.join(w0[1:]), ms.group(3), ms.group(4), hm(ms.group(5)), '', '', hm(ms.group(6)), '', hm(ms.group(7)), SUMBER, ' '.join(dv.split()[:2]), i + 1])
                    continue
                if re.search(r'\d:\d\d.*\d:\d\d.*\d:\d\d', s) and 'JAM' not in s:
                    bad.append([i + 1, upt, s])
                continue
            pre = m.group(1).split()
            k = None
            if len(pre) >= 3 and KODE.match(pre[0]) and KODE.match(pre[1]) and NOKA.match(pre[2]):
                k, pre = pre[1], pre[2:]          # kolom NO lalu KODE DINASAN (sering sama, mis. "13 13")
            elif len(pre) >= 3 and KODE.match(pre[0]) and NOKA.match(pre[1]):
                k, pre = pre[0], pre[1:]
            if not pre:
                bad.append([i + 1, upt, s]); continue
            if k: kode = k
            no_ka, nama = pre[0], ' '.join(pre[1:])
            g = [hm(m.group(j)) for j in range(4, 10)]
            rows.append([upt, kode or '', no_ka, nama, m.group(2), m.group(3), g[0], g[1], g[2], g[3], g[4], g[5], SUMBER, ' '.join(dv.split()[:2]), i + 1])
    os.makedirs(out, exist_ok=True)
    H = ['upt_crew', 'kode', 'no_ka', 'nama_ka', 'relasi', 'lintas_dinas', 'mulai_dinas', 'jam_berangkat', 'jam_datang', 'habis_dinas', 'jam_di_atas_ka', 'jam_dinas', 'sumber', 'wilayah', 'halaman']
    with open(os.path.join(out, 'dinasan_awak_2026.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(H); w.writerows(rows)
    with open(os.path.join(out, 'dinasan_awak_2026_tidak_terbaca.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['halaman', 'upt_crew', 'teks']); w.writerows(bad)
    from collections import Counter
    print('baris', len(rows), '· tidak terbaca', len(bad))
    print(Counter(x[0] for x in rows))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
