#!/usr/bin/env python3
"""
tools/wkp/tarik_wkp_web.py — tarik WKP bulan lalu dari halaman web Rekap Window Time (intranet KAI) dan kirim ke web app GAS.

Dijalankan di PC kantor yang terhubung jaringan KAI (server Google tidak dapat menjangkau 10.x). Hanya pustaka bawaan Python 3.8+.
Keputusan pemilik 23 Des 2026: tarik bulanan, data bulan sebelumnya, tanpa login.

Alur:
  1. baca konfigurasi wkp_web.ini (di folder yang sama, TIDAK masuk repo): url_sumber, url_gas, token;
  2. ambil halaman (beserta halaman berikutnya bila berhalaman: ?page=2, 3, … sampai tidak ada baris baru);
  3. kenali tabel lewat judul kolom (Tanggal, Wilayah/Daop, Jenis kegiatan, Program/Realisasi mulai & akhir, Keterangan,
     KA terimbas, Sela perka/Tutup jalur). Kolom wajib tidak dikenali → berhenti TANPA mengirim (kode keluar 2) dan
     simpan contoh halaman ke wkp_web_contoh.html untuk diperiksa;
  4. saring bulan sasaran (bawaan: bulan lalu), kirim ke doPost GAS per 1.500 catatan.
     Server membuang yang sudah ada (kunci isi), mencadangkan spreadsheet, lalu menambahkan baris baru.
  5. catat bulan yang sudah terkirim di wkp_web_status.json; jadwal harian tidak mengirim ulang bulan yang sama.

Pakai:
  python tarik_wkp_web.py --periksa              # ambil halaman 1, tulis laporan kolom; tidak mengirim
  python tarik_wkp_web.py --kering               # kirim dengan kering=true: server menghitung tanpa menulis
  python tarik_wkp_web.py                        # jalankan (bulan lalu, sekali per bulan)
  python tarik_wkp_web.py --bulan 2026-12 --paksa
Jadwal: tools/wkp/pasang_jadwal_wkp.cmd (Windows Task Scheduler, harian 07.15; terkirim sekali per bulan).
"""
import argparse, configparser, datetime as dt, html, json, os, re, sys, urllib.parse, urllib.request
from html.parser import HTMLParser

DIR = os.path.dirname(os.path.abspath(__file__))
BULAN = {'jan': 1, 'januari': 1, 'feb': 2, 'februari': 2, 'mar': 3, 'maret': 3, 'apr': 4, 'april': 4, 'mei': 5, 'may': 5,
         'jun': 6, 'juni': 6, 'jul': 7, 'juli': 7, 'agu': 8, 'agt': 8, 'agustus': 8, 'aug': 8, 'sep': 9, 'september': 9,
         'okt': 10, 'oktober': 10, 'oct': 10, 'nov': 11, 'november': 11, 'des': 12, 'desember': 12, 'dec': 12}

# kolom → daftar pola judul (huruf kecil, dicocokkan pada judul gabungan baris-baris kepala tabel)
KOLOM = [
    ('nomor', [r'^no\.?$', r'^nomor$', r'^no urut']),
    ('tanggal', [r'tanggal', r'^tgl']),
    ('wilayah', [r'wilayah', r'daop', r'divre', r'^unit']),
    ('kegiatan', [r'jenis kegiatan', r'kegiatan', r'pekerjaan', r'uraian kegiatan']),
    ('pm', [r'program.*(mulai|awal|start)', r'(mulai|awal).*program', r'rencana.*mulai']),
    ('pa', [r'program.*(akhir|selesai|end)', r'(akhir|selesai).*program', r'rencana.*(akhir|selesai)']),
    ('rm', [r'realisasi.*(mulai|awal|start)', r'(mulai|awal).*realisasi', r'aktual.*mulai']),
    ('ra', [r'realisasi.*(akhir|selesai|end)', r'(akhir|selesai).*realisasi', r'aktual.*(akhir|selesai)']),
    ('keterangan', [r'^keterangan$', r'keterangan wkp', r'^uraian$', r'lokasi']),
    ('ka', [r'ka terimbas', r'ka terganggu', r'terimbas', r'ka yang']),
    ('jenis', [r'sela', r'tutup jalur', r'jenis window', r'jenis wkp', r'^jenis$', r'status']),
]
WAJIB = ['tanggal', 'wilayah', 'kegiatan', 'pm']


class Tabel(HTMLParser):
    """Kumpulkan semua <table>: tiap baris = [(teks, colspan, rowspan, th?)]. <br> → baris baru."""
    def __init__(self):
        super().__init__(convert_charrefs=True); self.tabel, self.stack, self.sel = [], [], None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'table': self.stack.append([])
        elif tag == 'tr' and self.stack: self.stack[-1].append([])
        elif tag in ('td', 'th') and self.stack and self.stack[-1]:
            self.sel = {'t': [], 'c': int(a.get('colspan') or 1), 'r': int(a.get('rowspan') or 1), 'h': tag == 'th'}
        elif tag == 'br' and self.sel is not None: self.sel['t'].append('\n')

    def handle_endtag(self, tag):
        if tag in ('td', 'th') and self.sel is not None and self.stack and self.stack[-1]:
            s = re.sub(r'[ \t\r\f\v]+', ' ', ''.join(self.sel['t'])); s = '\n'.join(x.strip() for x in s.split('\n')).strip()
            self.stack[-1][-1].append((s, self.sel['c'], self.sel['r'], self.sel['h'])); self.sel = None
        elif tag == 'table' and self.stack: self.tabel.append(self.stack.pop())

    def handle_data(self, d):
        if self.sel is not None: self.sel['t'].append(d)


def grid(rows):
    """Bentangkan colspan/rowspan → matriks teks."""
    out, tunda = [], {}
    for r in rows:
        baris, c = [], 0
        for sel in r:
            while (len(out), c) in tunda: baris.append(tunda.pop((len(out), c))); c += 1
            for k in range(sel[1]):
                baris.append(sel[0])
                for j in range(1, sel[2]): tunda[(len(out) + j, c)] = sel[0]
                c += 1
        while (len(out), c) in tunda: baris.append(tunda.pop((len(out), c))); c += 1
        out.append(baris)
    return out


def peta_kolom(judul):
    """judul: daftar teks judul per kolom → {kolom: indeks}."""
    hasil = {}
    for nama, pola in KOLOM:
        for p in pola:
            for i, j in enumerate(judul):
                if i in hasil.values(): continue
                if re.search(p, j.lower().strip()):
                    hasil[nama] = i; break
            if nama in hasil: break
    return hasil


def kenali(teks_html):
    """→ (peta kolom, baris data, judul) dari tabel dengan skor kolom terbaik."""
    p = Tabel(); p.feed(teks_html)
    terbaik = (None, [], [])
    for t in p.tabel:
        g = grid(t)
        if len(g) < 2: continue
        nk = 1
        for i, r in enumerate(t[:3]):   # baris kepala = baris berisi <th> di awal tabel (maks 3)
            if r and all(s[3] for s in r): nk = i + 1
        judul = [' '.join(dict.fromkeys(g[k][c] for k in range(nk) if c < len(g[k]) and g[k][c])) for c in range(max(len(x) for x in g[:nk]))]
        m = peta_kolom(judul)
        if len(m) > len(terbaik[0] or {}): terbaik = (m, g[nk:], judul)
    return terbaik


def tanggal_iso(s):
    s = str(s or '').strip().lower()
    m = re.search(r'(\d{4})-(\d{1,2})-(\d{1,2})', s)
    if m: y, mo, d = int(m[1]), int(m[2]), int(m[3])
    else:
        m = re.search(r'(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})', s)
        if m: d, mo, y = int(m[1]), int(m[2]), int(m[3])
        else:
            m = re.search(r'(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})', s)
            if not m or m[2] not in BULAN: return None
            d, mo, y = int(m[1]), BULAN[m[2]], int(m[3])
    try: return dt.date(y, mo, d).isoformat()
    except ValueError: return None


def jam(s):
    m = re.search(r'(\d{1,2})[:.](\d{2})', str(s or ''))
    return '%02d:%s' % (int(m[1]), m[2]) if m and int(m[1]) < 24 and int(m[2]) < 60 else ''


def catatan(peta, baris, halaman):
    out = []
    for r in baris:
        ambil = lambda k: r[peta[k]] if k in peta and peta[k] < len(r) else ''
        t = tanggal_iso(ambil('tanggal'))
        if not t or not ambil('kegiatan'): continue
        out.append({'nomor': re.sub(r'\D', '', ambil('nomor'))[:7], 'tanggal': t, 'wilayah': ambil('wilayah').strip(), 'kegiatan': ambil('kegiatan'),
                    'pm': jam(ambil('pm')), 'pa': jam(ambil('pa')), 'rm': jam(ambil('rm')), 'ra': jam(ambil('ra')),
                    'keterangan': ambil('keterangan'), 'ka': ambil('ka'), 'jenis': ambil('jenis').strip().upper(), 'halaman': halaman})
    return out


def ambil_url(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'KAI-Pusdal-WKP/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode(r.headers.get_content_charset() or 'utf-8', 'replace')


def url_halaman(url, n):
    u = urllib.parse.urlparse(url); q = dict(urllib.parse.parse_qsl(u.query)); q['page'] = str(n)
    return urllib.parse.urlunparse(u._replace(query=urllib.parse.urlencode(q)))


def bulan_lalu(hari=None):
    h = hari or dt.date.today(); a = h.replace(day=1) - dt.timedelta(days=1)
    return '%04d-%02d' % (a.year, a.month)


def kirim(url_gas, token, data, kering, sumber):
    body = json.dumps({'token': token, 'aksi': 'wkp', 'kering': kering, 'sumber': sumber, 'catatan': data}).encode('utf-8')
    req = urllib.request.Request(url_gas, data=body, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=300) as r:   # web app GAS mengalihkan (302) ke googleusercontent; urllib mengikuti
        return json.loads(r.read().decode('utf-8'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--bulan'); ap.add_argument('--periksa', action='store_true'); ap.add_argument('--kering', action='store_true')
    ap.add_argument('--paksa', action='store_true'); ap.add_argument('--konfigurasi', default=os.path.join(DIR, 'wkp_web.ini'))
    ap.add_argument('--maks-halaman', type=int, default=400)
    a = ap.parse_args()
    cfg = configparser.ConfigParser(); cfg.read(a.konfigurasi, encoding='utf-8')
    k = cfg['wkp'] if 'wkp' in cfg else {}
    url = k.get('url_sumber', 'http://10.6.54.81:8000/window-time/rekap')
    bulan = a.bulan or bulan_lalu()
    status_f = os.path.join(DIR, 'wkp_web_status.json')
    status = json.load(open(status_f, encoding='utf-8')) if os.path.exists(status_f) else {}
    if not (a.periksa or a.kering or a.paksa) and bulan in status.get('terkirim', {}):
        print('Bulan %s sudah terkirim %s; tidak ada yang dikerjakan.' % (bulan, status['terkirim'][bulan])); return 0

    semua, kunci, judul0 = [], set(), None
    for n in range(1, a.maks_halaman + 1):
        teks = ambil_url(url if n == 1 else url_halaman(url, n))
        peta, baris, judul = kenali(teks)
        if n == 1:
            judul0 = judul
            kurang = [w for w in WAJIB if w not in (peta or {})]
            if a.periksa or kurang:
                open(os.path.join(DIR, 'wkp_web_contoh.html'), 'w', encoding='utf-8').write(teks)
                print(json.dumps({'judul_kolom': judul, 'dikenali': peta, 'kurang': kurang, 'contoh_baris': baris[:3]}, ensure_ascii=False, indent=1))
                if kurang:
                    print('BERHENTI: kolom wajib tidak dikenali (%s). Tidak ada yang dikirim. Kirim wkp_web_contoh.html ke pengelola.' % ', '.join(kurang))
                    return 2
                if a.periksa: return 0
        c = catatan(peta or {}, baris, n)
        baru = [x for x in c if (x['tanggal'], x['wilayah'], x['kegiatan'], x['pm'], x['keterangan']) not in kunci]
        if not baru: break
        for x in baru: kunci.add((x['tanggal'], x['wilayah'], x['kegiatan'], x['pm'], x['keterangan']))
        semua += baru
        if min(x['tanggal'] for x in c) < bulan + '-01' and n > 1: break   # urutan terbaru dulu: sudah melewati bulan sasaran
    sasaran = [x for x in semua if x['tanggal'].startswith(bulan)]
    print('Halaman terbaca: %d catatan, bulan %s: %d catatan.' % (len(semua), bulan, len(sasaran)))
    if not sasaran:
        print('Tidak ada catatan untuk bulan %s; tidak ada yang dikirim.' % bulan); return 3
    if 'url_gas' not in k or 'token' not in k:
        print('wkp_web.ini belum berisi url_gas dan token; tidak dikirim.'); return 4
    hasil = []
    for i in range(0, len(sasaran), 1500):
        r = kirim(k['url_gas'], k['token'], sasaran[i:i + 1500], a.kering, {'url': url, 'diambil': dt.datetime.now().isoformat(timespec='seconds')})
        hasil.append(r); print(json.dumps(r, ensure_ascii=False))
        if not r.get('ok'): print('Server menolak kiriman; berhenti.'); return 5
    if not a.kering:
        status.setdefault('terkirim', {})[bulan] = dt.datetime.now().isoformat(timespec='seconds')
        json.dump(status, open(status_f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 0


if __name__ == '__main__':
    sys.exit(main())
