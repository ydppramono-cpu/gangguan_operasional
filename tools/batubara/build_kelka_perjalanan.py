"""KELKA (laporan harian kinerja operasi angkutan barang Divre III, satu lembar per tanggal 01..31) -> baris REAL_PERJALANAN DB Batubara.

Aturan (sama dengan isi REAL_PERJALANAN Jan-Sep 2026):
- hanya grup A.-G. (KA batubara PT BA & swasta); SMBR, BBM, semen, pulp tidak diambil (tidak ada di M_KA).
- asal/tujuan dari judul relasi (stasiun pertama & terakhir), muatan dari "(KA ISI|KOSONG)".
- jam "HH:MM"; teks "BATAL ..." = tidak berjalan -> batal "Ya" bila realisasi berangkat & tiba kosong.
- lambat_brk = realisasi - program dibungkus ke (-720, 720]; lama_prog/lama_real dalam menit (lama_real pakai kolom
  Lama Perjalanan bila cocok modulo 1440 -> perjalanan > 24 jam tetap benar); lambat_tiba = lambat_brk + (lama_real - lama_prog).
  Kolom LAMBAT tiba di KELKA (sebagian dikurangi 180 menit) TIDAK dipakai.
- baris identik ganda dibuang. Lembar tanggal yang tidak ada di bulan itu (mis. 31 Nov) dilewati.
Keluaran CSV -> unggah sebagai staging -> tempel nilai di bawah REAL_PERJALANAN (cadangkan dulu; cek bulan belum ada).
"""
import openpyxl,datetime,re,collections,json
import sys,csv
BULAN={'JANUARI':1,'FEBRUARI':2,'MARET':3,'APRIL':4,'MEI':5,'JUNI':6,'JULI':7,'AGUSTUS':8,'SEPTEMBER':9,'OKTOBER':10,'NOVEMBER':11,'DESEMBER':12}
if len(sys.argv)<3: sys.exit('Pemakaian: python3 -I build_kelka_perjalanan.py <KELKA.xlsx> <keluaran.csv>')
wb=openpyxl.load_workbook(sys.argv[1],read_only=True,data_only=True)
CODE={'TANJUNG ENIM BARU':'TMB','TANJUNG ENIM':'TMB','TARAHAN':'THN','KERTAPATI':'KPT','SIMPANG':'SIG','SUKACINTA':'SCT','BANJARSARI':'BJI','MUARALAWAI':'MLI','MUARA LAWAI':'MLI','MERAPI':'MRP','SERDANG':'SDN','GUNUNG MEGANG':'GNM','TIGA GAJAH':'TJH'}
def tmin(x):
    if x is None or x=='' or (isinstance(x,str) and not x.strip()): return None
    if isinstance(x,datetime.time): return x.hour*60+x.minute+(1 if x.second>=30 else 0)
    if isinstance(x,datetime.datetime): return x.hour*60+x.minute+(1 if x.second>=30 else 0)
    if isinstance(x,datetime.timedelta): s=round(x.total_seconds()/60); return s%1440
    if isinstance(x,(int,float)): return round(x*1440)%1440
    if isinstance(x,str):
        m=re.match(r'^\s*(\d{1,2})[:.](\d{2})',x); 
        if m: return int(m.group(1))*60+int(m.group(2))
    return 'BAD:'+repr(x)
def hhmm(m): return '' if m is None else '%02d:%02d'%divmod(m%1440,60)
def wrap(d): 
    d=d%1440
    return d-1440 if d>720 else d
out=[];issues=[];info=collections.Counter()
for sh in wb.sheetnames[:31]:
    ws=wb[sh]; rows=list(ws.iter_rows(values_only=True))
    hdr=' '.join(str(x) for x in rows[2] if x)
    day=int(sh)
    mb=re.search(r'([A-Z]+)\s+TH\.?\s*(\d{4})',hdr.upper())
    if not mb or mb.group(1) not in BULAN: issues.append((sh,'header',hdr)); continue
    try: date=datetime.date(int(mb.group(2)),BULAN[mb.group(1)],day)
    except ValueError: issues.append((sh,'tanggal tidak ada')); continue
    grup=None; asal=tujuan=muatan=None
    for i,r in enumerate(rows,1):
        b=r[1] if len(r)>1 else None
        if isinstance(b,str) and b.strip():
            s=re.sub(r'\s+',' ',b.strip())
            if re.match(r'^[A-G]\. KA BATUBARA',s): grup=s; continue
            if re.match(r'^[H-Z]\. ',s) or s.startswith('KA BATUBARA SMBR'): grup=None; continue
            m=re.search(r'RELASI (.+?) \(KA (ISI|KOSONG)',s.upper())
            if m and grup:
                st=[x.strip() for x in m.group(1).split(' - ')]
                asal=CODE.get(st[0]); tujuan=CODE.get(st[-1]); muatan='Isi' if m.group(2)=='ISI' else 'Kosong'
                if not asal or not tujuan: issues.append((sh,i,'relasi tak dikenal',s))
                continue
        if not grup: continue
        if not isinstance(b,(int,float)): continue
        ka=r[2]
        if ka is None or str(ka).strip()=='' : info['nomor kosong']+=1; continue
        ka=str(ka).strip().replace(' ','')
        if isinstance(r[2],float) and r[2].is_integer(): ka=str(int(r[2]))
        def tx(v):
            if isinstance(v,str) and re.search(r'BATAL',v.upper()): info['teks batal']+=1; return None
            return tmin(v)
        bp,br,tp,tr=tx(r[3]),tx(r[4]),tx(r[6]),tx(r[7])
        for x in (bp,br,tp,tr):
            if isinstance(x,str): issues.append((sh,i,ka,x))
        if any(isinstance(x,str) for x in (bp,br,tp,tr)): continue
        lb=wrap(br-bp) if br is not None and bp is not None else None
        lt=wrap(tr-tp) if tr is not None and tp is not None else None
        lp=(tp-bp)%1440 if tp is not None and bp is not None else None
        lr=(tr-br)%1440 if tr is not None and br is not None else None
        K=r[10]
        if lr is not None and isinstance(K,(int,float)) and K>=0 and round(K)%1440==lr: lr=round(K)
        if lb is not None and lr is not None and lp is not None: lt=lb+(lr-lp)
        # compare with sheet values
        for nm,mine,col in (('lama_real',lr,10),):
            sv=r[col]
            if mine is not None and isinstance(sv,(int,float)) and abs(round(sv)-mine)>1: info['beda '+nm]+=1; issues.append((sh,i,ka,nm,'sheet',round(sv),'hitung',mine))
        batal='Ya' if br is None and tr is None else ''
        if (br is None) != (tr is None): info['realisasi sebagian']+=1
        row=[date.isoformat(),ka,asal,tujuan,muatan,grup,hhmm(bp),hhmm(br),hhmm(tp),hhmm(tr),'' if lb is None else lb,'' if lt is None else lt,'' if lp is None else lp,'' if lr is None else lr,batal]
        if out and row in out[-300:]: info['baris identik dibuang']+=1; continue
        out.append(row)
print(len(out)); print(info)
print(collections.Counter(o[0] for o in out))
print(collections.Counter(o[5] for o in out))
k=collections.Counter((o[0],o[1]) for o in out); print('dup',[x for x,n in k.items() if n>1][:20])
for x in issues[:40]: print(x)
print(len(issues))
with open(sys.argv[2],'w',newline='') as f:
    w=csv.writer(f); w.writerow(['tanggal','no_ka','asal','tujuan','muatan','grup','brk_prog','brk_real','tiba_prog','tiba_real','lambat_brk','lambat_tiba','lama_prog','lama_real','batal']); w.writerows(out)
