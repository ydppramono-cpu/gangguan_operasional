"""Letak 1.404 JPL menurut km stasiun di lembar GAPEKA 2026 (tab titik_km basis data prasarana), dibantu petak tertulis, kabupaten, dan deret nomor JPL.
Pakai: python3 -I v5/alat/urai_jpl.py <folder ref.json & core.json> <tabs.json prasarana> <keluaran.json>. Keluaran kedua: <keluaran.json>.petak_km.csv (km di kedua ujung petak). Hasilnya disalin ke v5/data/jpl_petak.csv dan petak_km.csv.
Divre IV: kolom petak di daftar sumber tidak sebaris dengan km, maka hanya km yang dipakai. Dua calon = belum pasti, tidak dipilih."""
import json,re,sys,collections as C
r=json.load(open(sys.argv[1]+'/ref.json'));c=json.load(open(sys.argv[1]+'/core.json'))
n=lambda s:re.sub('[^A-Z0-9]','',s.upper())
st={s[0]:s for s in r['st']};N={}
for s in r['st']:N.setdefault(n(s[1]),[]).append(s[0])
adj=C.defaultdict(dict)
for p in r['pj']: adj[p[0]][p[1]]=p[2];adj[p[1]][p[0]]=p[2]
key=lambda a,b:'-'.join(sorted((a,b)))
def ends(t):
    b=[x for x in re.split(r'\s*[-–]\s*',t) if x]
    return b
AL={"KEDUNGGEDE":"KDH","BASOETTA":"BST","SOEKARNOHATTA":"BST","TUNTANG":"TTG","KAWUNGATEN":"KWG","BANDARKHALIPAH":"BAP","KUALABINGAI":"KBG","AEKLOBA":"AKB","MAMBANGMUDA":"MBM","PAMINGKE":"PME","ATR":"AT","X6":"PBRX6","X5":"PBRX5","PBRX5":"PBRX5","TJHHULUHILIR":"TJH","BTAHULUHILIR":"BTA","KMKHULUHILIR":"KMK","CILACAP":"CP","CLK":"CIK"}
def kode(t):
    x=n(t); 
    if x in AL:return AL[x]
    if x in st:return x
    return N[x][0] if len(N.get(x,[]))==1 else None
def path(a,z):
    Q=C.deque([[a]]);seen={a}
    while Q:
        p=Q.popleft()
        if p[-1]==z:return p
        if len(p)>14: continue
        for y in adj[p[-1]]:
            if y not in seen: seen.add(y);Q.append(p+[y])
t=json.load(open(sys.argv[2]))
bl=C.defaultdict(list)
for x in t['titik_km']:
    if x['stasiun_id'] and x['km'] is not None: bl[x['blok_id']].append((x['urut'],(x['kode'] or x['stasiun_id']).replace(' ',''),x['km'],x['wilayah']))
wl=lambda w:' '.join(w.split()[:2]).replace('III/IV','').replace('Divre I ','Divre 1 ')
IV=C.defaultdict(list);tak=[]
PB={'PPNNM':'PNM','BIIBB':'BIB','TM':'TMB'}   # ejaan hasil baca lembar
for v in bl.values():
    for i,(u,s_,km,w) in enumerate(v): v[i]=(u,PB.get(s_,s_),km,w)
pairs={key(p[0],p[1]):p for p in r['pj']}
for k,p in pairs.items():
    a,b=k.split('-')
    for B_,v in bl.items():
        d=C.defaultdict(list)
        for u,s,km,w in v:d[s].append(km)
        if a in d and b in d:
            for i in d[a]:
                for j in d[b]:
                    # panjang harus wajar terhadap jarak petak
                    if p[2] is None and abs(i-j)<20 or p[2] is not None and abs(abs(i-j)-p[2])<=max(.6,.12*p[2]): IV[k].append((min(i,j),max(i,j),B_))
    if k not in IV: tak.append((k,p[4],p[2]))
TAMBAH={'CSA-PON':[(48.491,52.352,'jarak LIST PETAK')],'CSA-SI':[(52.352,57.173,'jarak LIST PETAK')],'GR-SKN':[(0,2.05,'cabang Tarahan'),(3.0,6.784,'utama')],'CTA-PDRG':[(37.768,41.573,'jarak LIST PETAK')],'CBN-PDRG':[(41.573,44.5,'jarak LIST PETAK')],'BLW-UB':[(21.607,24.3,'lembar')]}
for k,v in TAMBAH.items(): IV[k]=v
pairs.setdefault('BLW-UB',['BLW','UB',2.693,'','Divre 1','']);adj['BLW']['UB']=adj['UB']['BLW']=2.693
nm={}
for s in r['st']: nm[s[0]]=s[1]
def opsi(t):
    x=n(t)
    if x in AL:return [AL[x]]
    if x in st:return [x]
    return N.get(x,[])
kab=C.defaultdict(set)
for j in r['jpl']:
    if j[11]=='Divre 4':continue
    b=ends(j[1])
    if len(b)==2 and j[4] is not None:
        for a in opsi(b[0]):
            for z in opsi(b[1]):
                k=key(a,z)
                if k in IV and any(p-.3<=j[4]<=q+.3 for p,q,_ in IV[k]): kab[k].add(j[6])
di=lambda k,x,t=.3:any(p-t<=x<=q+t for p,q,_ in IV.get(k,[]))
hasil=[]
KM={'1163':66.25,'1236':502.715}   # km tertulis sebagai rentang, dibaca ulang
KHUSUS={
 '131':('ST:JICT','petak Sungai Lagoa – JICT tidak ada di LIST PETAK; diletakkan di JICT'),
 '157':('ST:POO','petak Tanjungpriuk – Pasoso tidak ada di LIST PETAK; diletakkan di Pasoso'),
 '427':('ST:ABR','lintas wisata Tuntang – Ambarawa tidak ada di LIST PETAK; diletakkan di Ambarawa'),
 '438':('ST:CP','simpang Cilacap – Cilacap Pelabuhan (km 20,755 ke atas) tidak ada di LIST PETAK; diletakkan di Cilacap'),
 '594':('ST:MLK','simpang barang Malang Kotalama – Malang Jagalan – depo Pertamina tidak ada di LIST PETAK'),
 '789':('ST:PRA','simpang Perlanaan – Gunung Bayu tidak ada di LIST PETAK'),
 '1039':('ST:PRA','simpang Perlanaan – Sei Mangkei tidak ada di LIST PETAK'),
 '529':('NT-RJ','ruas tertulis Bangil – Kertosono; dipilih menurut km, kabupaten, dan deret nomor JPL (218 di km 138, 224 di km 141)'),
 '533':('SBL-TA','ruas tertulis Bangil – Kertosono; dipilih menurut km dan deret nomor JPL. Kabupaten di daftar tertulis Blitar'),
 '718':('GLM-SWD','petak tertulis MRW-KBR tidak memuat km itu; dipilih menurut km dan kabupaten'),
 '739':('KSL-SWD','petak tertulis MRW-KBR tidak memuat km itu; dipilih menurut km dan kabupaten'),
 '1336':('GR-SKN','KAI menutup perlintasan km 6+4/5 di petak Garuntang – Sukamenanti (2024); km JPL ini 6+443'),
 '1298':('SKN-THN','kejadian tertemper di perlintasan tidak dijaga km 5+4/5 tercatat di emplasemen Tarahan; perkiraan'),
 '1299':('SKN-THN','kejadian tertemper di perlintasan tidak dijaga km 5+4/5 tercatat di emplasemen Tarahan; perkiraan'),
 '457':('GDM-KWG','km tertulis 262+197 di luar petak (354,0–363,7); kemungkinan salah tulis 362+197'),
 '1242':('KOP-LLG','km 549+703 melewati as Lubuk Linggau (549,448); masih di ujung petak'),
}
for a,b in (('445','438'),('471','438'),('595','594'),('596','594'),('615','594'),('960','789'),('1037','789'),('1038','789')): KHUSUS[a]=KHUSUS[b]
for j in r['jpl']:
    w,x,b=j[11],KM.get(j[0],j[4]),ends(j[1]); a=opsi(b[0]) if b else []; z=opsi(b[1]) if len(b)==2 else []
    cand=[];cara='';ket=''
    nyata=[key(p,q) for p in a for q in z if q in adj[p]]
    dw=[k for k in IV if pairs[k][4]==w and x is not None and di(k,x,0)]
    if w!='Divre 4' and nyata and (x is None or any(di(k,x) for k in nyata)):
        cand=[k for k in nyata if x is None or di(k,x)];cara='petak tertulis, km cocok'
    if not cand and w!='Divre 4' and a and z:
        for p in a:
            for q in z:
                pt=path(p,q) if p!=q else None
                if pt and len(pt)<=8: cand+=[key(pt[i],pt[i+1]) for i in range(len(pt)-1) if x is not None and di(key(pt[i],pt[i+1]),x,0)]
        if cand:cara='petak tertulis melewati stasiun antara; dipilih menurut km'
    if not cand and w!='Divre 4' and nyata and not any(k in IV for k in nyata): cand=nyata;cara='petak tertulis (km petak tidak tercatat)'
    if not cand and w!='Divre 4' and len(b)==1 and x is not None:
        e=opsi(b[0].upper().replace('EMPLASEMEN','').replace('EMPL','').replace('.','')) 
        if e: cand=['ST:'+e[0]];cara='emplasemen'
    if not cand and dw and (w=='Divre 4' or not j[1] or a or z):
        cand=dw;cara='menurut km' 
        if a or z:
            if w!='Divre 4':
                d2=[k for k in dw if set(k.split('-'))&set(a+z)]
                cand=d2
    cand=list(dict.fromkeys(cand))
    if w=='Divre 4' and x<7:
        # dua lintas memakai km 0-6,8: utama (Panjang - KM3 - Garuntang) dan cabang Tarahan. Nomor JPL 10-26 = deret cabang; 2, 3, 15 dst = deret utama
        nj=int(re.match(r'\d+',j[2])[0]) if re.match(r'\d+',j[2]) else None
        cand=[]
        cb='GR-SKN' if x<2.05 else 'SKN-THN' if x<=6.533 else None
        ut=next((k for k in('PID-PJN','KM3-PID') if di(k,x,0)),None) if x<3 else 'GR-SKN'
        if x<2.05: cb=ut='';cand=['GR-SKN','PID-PJN']
        if cb=='' : cara='menurut km'
        elif nj and 10<=nj<=26: cand=[cb];cara='menurut km dan deret nomor JPL (cabang Tarahan)'
        elif nj and nj<=3: cand=[ut] if ut else [];cara='menurut km dan deret nomor JPL (lintas utama)'
        else: cand=[k for k in(cb,ut) if k];cara='menurut km'
    if j[0] in KHUSUS and not (len(cand)==1): cand=[KHUSUS[j[0]][0]];cara=KHUSUS[j[0]][1]
    if len(cand)>1 and w!='Divre 4':
        # petak panjang yang memuat petak pendek: ambil yang pendek
        lg=lambda k:min((q-p for p,q,_ in IV.get(k,[]) if p-.3<=x<=q+.3),default=99) if x is not None else 0
        m=min(cand,key=lg); iv=[(p,q) for p,q,_ in IV.get(m,[]) if p-.3<=x<=q+.3]
        if iv and all(any(p-.4<=iv[0][0] and iv[0][1]<=q+.4 for p,q,_ in IV.get(k,[])) for k in cand): cand=[m]
    if len(cand)>1 and x is not None:
        c2=[k for k in cand if j[6] in kab[k]]
        if len(c2)==1 : cand=c2;cara+=' dan kabupaten'
    hasil.append(dict(no=j[0],tulis=j[1],jpl=j[2],km=j[3],x=x,kab=j[6],w=w,petak=cand[0] if len(cand)==1 else '',cand=cand,cara=cara if cand else ''))
json.dump(hasil,open(sys.argv[3],'w'),ensure_ascii=False)
print(C.Counter(h['cara'] if h['petak'] else 'belum pasti' for h in hasil))

# km di ujung petak, berarah: kolom a = kode pertama pada kunci petak. f = bagian panjang petak yang dicakup ruas itu
import csv
UJUNG={'CSA-PON':[(52.352,48.491,0,1)],'CSA-SI':[(52.352,57.173,0,1)],'CTA-PDRG':[(37.768,41.573,0,1)],'CBN-PDRG':[(44.5,41.573,0,1)],'BLW-UB':[(21.607,24.3,0,1)],
 'GR-SKN':[(6.784,3.0,0,.6486),(0,2.05,.6486,1)]}   # GR-SKN pindah dari km lintas utama ke km cabang Tarahan di KM3
B=[]
for k in sorted(IV):
    if k in UJUNG: L=[u+('jarak LIST PETAK' if k!='BLW-UB' and k!='GR-SKN' else 'lembar GAPEKA 2026',) for u in UJUNG[k]]
    else:
        a,b=k.split('-');L=[]
        for lo,hi,bk in IV[k]:
            ka={round(km,3) for u,s_,km,w in bl[bk] if s_==a};kb={round(km,3) for u,s_,km,w in bl[bk] if s_==b}
            t=(lo,hi) if round(lo,3) in ka and round(hi,3) in kb else (hi,lo) if round(hi,3) in ka and round(lo,3) in kb else None
            if t is None: raise SystemExit('ujung petak tidak ditemukan '+k)
            L.append((round(t[0],3),round(t[1],3),0,1,'lembar GAPEKA 2026'))
    for r_ in dict.fromkeys(L): B.append([k,*r_])
with open(sys.argv[3]+'.petak_km.csv','w',newline='',encoding='utf-8') as fh:
    w=csv.writer(fh,lineterminator='\n');w.writerow(['petak','km_a','km_b','f_a','f_b','sumber']);w.writerows(B)
