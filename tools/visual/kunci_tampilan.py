"""Kunci tampilan (keputusan pemilik 9 Des 2026): tampilan yang sudah disetujui tidak boleh berubah diam-diam.

Acuan = gambar kecil (lebar 360 px, PNG) dari tangkapan layar emulator setiap menu dan tab (desktop 1440 px & ponsel 400 px),
disimpan di tests/visual/acuan/ + acuan.json (ukuran asli). Data emulator = data sintetis dari seed repo, bukan data asli.

Pemakaian (sesudah `npm run test:emu`, yang mengisi tests/emulator/shots/):
  python3 tools/visual/kunci_tampilan.py            # bandingkan; gagal (kode 1) bila ada menu berubah melebihi ambang
  python3 tools/visual/kunci_tampilan.py --setujui  # perubahan tampilan SUDAH DISETUJUI pemilik -> jadikan acuan baru
  python3 tools/visual/kunci_tampilan.py --setujui kelambatan-1440 kelambatan-400   # setujui menu tertentu saja

Ambang: tinggi halaman berubah > 3 % ATAU > 0,8 % piksel berbeda nyata (selisih rata-rata kanal > 24/255).
Hasil perbandingan juga ditulis ke tests/visual/laporan/ (gambar acuan | sekarang | beda) untuk ditinjau.
"""
import json, os, sys
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHOTS = os.path.join(ROOT, 'tests', 'emulator', 'shots')
ACUAN = os.path.join(ROOT, 'tests', 'visual', 'acuan')
LAPOR = os.path.join(ROOT, 'tests', 'visual', 'laporan')
MAN = os.path.join(ACUAN, 'acuan.json')
LEBAR = 360
AMBANG_TINGGI, AMBANG_PIKSEL, AMBANG_KANAL = 0.03, 0.008, 24


def kecil(path):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    return im.resize((LEBAR, max(1, round(h * LEBAR / w))), Image.LANCZOS), (w, h)


def nama(fn):
    return fn[:-4]


def setujui(pilih):
    os.makedirs(ACUAN, exist_ok=True)
    man = json.load(open(MAN)) if os.path.exists(MAN) else {}
    shots = sorted(f for f in os.listdir(SHOTS) if f.endswith('.png'))
    if pilih: shots = [f for f in shots if nama(f) in pilih]
    for f in shots:
        im, size = kecil(os.path.join(SHOTS, f))
        im.quantize(colors=96, method=Image.Quantize.MEDIANCUT).save(os.path.join(ACUAN, f), optimize=True)   # PNG berpalet: kecil untuk repo
        man[nama(f)] = {'w': size[0], 'h': size[1]}
    json.dump(man, open(MAN, 'w'), indent=1, sort_keys=True)
    print('Acuan disetujui:', len(shots), 'gambar')


def banding():
    if not os.path.exists(MAN): sys.exit('Belum ada acuan. Jalankan dulu --setujui dari tampilan yang disetujui pemilik.')
    man = json.load(open(MAN)); os.makedirs(LAPOR, exist_ok=True)
    ubah, hilang = [], []
    for k, meta in sorted(man.items()):
        p = os.path.join(SHOTS, k + '.png')
        if not os.path.exists(p): hilang.append(k); continue
        cur, size = kecil(p)
        cur = cur.quantize(colors=96, method=Image.Quantize.MEDIANCUT).convert('RGB')   # perlakuan sama dengan acuan
        ref = Image.open(os.path.join(ACUAN, k + '.png')).convert('RGB')
        dt = abs(size[1] - meta['h']) / max(1, meta['h'])
        h = min(ref.size[1], cur.size[1])
        d = ImageChops.difference(ref.crop((0, 0, LEBAR, h)), cur.crop((0, 0, LEBAR, h))).convert('L')
        frac = sum(d.histogram()[AMBANG_KANAL + 1:]) / float(LEBAR * h)
        if dt > AMBANG_TINGGI or frac > AMBANG_PIKSEL:
            ubah.append((k, dt, frac))
            H = max(ref.size[1], cur.size[1]); out = Image.new('RGB', (LEBAR * 3 + 20, H), 'white')
            out.paste(ref, (0, 0)); out.paste(cur, (LEBAR + 10, 0)); out.paste(d.point(lambda v: 255 if v > AMBANG_KANAL else 0).convert('RGB'), (2 * LEBAR + 20, 0))
            out.save(os.path.join(LAPOR, k + '.png'))
    baru = sorted(nama(f) for f in os.listdir(SHOTS) if f.endswith('.png') and nama(f) not in man)
    for k, dt, fr in ubah: print('BERUBAH  %-34s tinggi %+.1f%%  piksel %.2f%%' % (k, dt * 100, fr * 100))
    for k in hilang: print('HILANG  ', k)
    for k in baru: print('BARU    ', k, '(belum ada acuan)')
    print('Ringkas: %d acuan, %d berubah, %d hilang, %d baru. Laporan gambar: tests/visual/laporan/' % (len(man), len(ubah), len(hilang), len(baru)))
    if ubah or hilang:
        print('Tampilan berubah. Bila perubahan ini MEMANG diminta & disetujui pemilik: python3 tools/visual/kunci_tampilan.py --setujui <nama…>')
        sys.exit(1)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == '--setujui': setujui(set(a[1:]))
    else: banding()
