"""Convert selected 1996 CD resources into indexed PNG sheets and WAV clips."""
from film import *
import json,base64,io,wave
def uri(fmt,buf):return 'data:'+fmt+';base64,'+base64.b64encode(buf).decode('ascii')
out={'art':{},'sounds':{},'objects':{},'clips':{}}
def png(key,im):
 buf=io.BytesIO();im.save(buf,format='PNG',compress_level=7)
 out['art'][key]=uri('image/png',buf.getvalue())
def audio(key,raw):
 buf=io.BytesIO()
 with wave.open(buf,'wb') as w:
  w.setparams((1,1,22050,0,'NONE','none'));w.writeframes(raw)
 out['sounds'][key]=uri('audio/wav',buf.getvalue())
for f in Path('work/DATA/SNDS').glob('*.WAV'):
 out['sounds'][f.stem]=uri('audio/wav',f.read_bytes())
for i in range(1,15):
 f=Path(f'work/DATA/AMBNT{i}.WAV')
 if f.exists():out['sounds']['amb'+str(i)]=uri('audio/wav',f.read_bytes())
def seq(a,b):return list(range(a,b+1))
spec={
1:[0,3,*seq(4,11),16,18,21,*seq(25,28),30,31,32,33,34,37,40,41,42,51,67,68,71,73,74,75,92,93,94,96,98],
2:[*seq(0,8),*seq(13,37),42,47,51,52,53,55,56,57,59,60,79,*seq(82,88),90],
3:[*seq(0,14),*seq(18,160),163,164,165,168,169,170,*seq(173,181),185,186,188,190,192,194,*seq(199,206),232,255,257,258,259,260,263,269],
4:[0,1,2,3,4,5,6,7,8,16,18,20,22,24,26,27,28,29,30,31,32,33,34,35,36,37,49,50,51,52,53,54,55,56],
5:[2,5,*seq(6,14),25,27,29,31,33,36,39,42,48,50,53,56,60,64,66,69,73,75,77,79,80,81,83,84,85,86,110,121,123,128,129,130,131,132,133,140,144],
6:[2,3,4,5,6,*seq(12,18),20,22,24,26,34,35,36,37,43,46,49,52,55,57,59,61,64,77,84,85,86,87,96,101,103,105,107,*seq(108,111),137,162,173,174,175,176,177,178,179],
7:[*seq(0,20),22,30,31,32,33,34,35,48,67],
8:[*seq(10,13),15,17,19,*seq(33,38)],
9:[10,11,12,13,15,17,18,19,21,23,24,25,26,27,40],
10:[0,1,2,3,4,5,43],11:seq(0,11),12:[0,1,2],13:[0,1,2,3,4,*seq(6,13)],14:[*seq(0,15),63,64],15:[0,4],16:[0,2,3,4,24,30,31,32,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58],
57:seq(0,7),58:seq(0,7),59:seq(0,7),71:[0,13,14,16,28],81:[0,14,18],91:[0,41,42,43]}
films={1:[1,14,29],2:[9,10,11,12,38,45,49,50],3:[198],4:[15,17,19,25],5:[120,122],10:[10,11,12,13,14,20,21,22,23,24,32]}
for i in [*spec,*range(61,69)]:
 m=Module(i);bg=m.background()
 if i==10:bg.info['transparency']=15
 png('b'+str(i),bg)
 if i==14:
  for k in range(18,60):audio('page'+str(k-18),film(m,k)[1])
 if 61<=i<=68:
  for k in [2,3]:audio(f'{i}.{k}',film(m,k)[1])
 items=[]
 def add(im,offx,offy):
  box=im.getbbox() or (0,0,1,1)
  rec=[0,0,0,box[2]-box[0],box[3]-box[1],offx+box[0],offy+box[1]]
  items.append((im.crop(box),rec));return rec
 for j in spec.get(i,[]):
  n,s,w,h,x,y=info(m,j)
  assert not s,(i,j)
  ks=range(n)
  if (i,j)==(4,0):ks=[k*16+t for k in range(12) for t in [0,2,6,10,14]]
  if (i,j)==(3,0) or (i,j)==(2,2):ks=[k*8+1 for k in range(12)]
  if (i,j)==(1,0):ks=[k*8+t for k in range(12) for t in [1,2,5,6]]
  frames=[add(frame(m,j,k),-w//2,-(h//2)) for k in ks]
  out['objects'][f'{i}.{j}']=[x,y,w,h,frames]
 for j in films.get(i,[]):
  fs,a=film(m,j);k=f'{i}.{j}'
  if i==10 and j not in [21,22,23,24] or i==1 and j==1:audio(k,a)
  if i==10 and 21<=j<=24:
   x0,y0=info(m,j)[-2:];frames=[add(im,x+x0,y+y0) for im,x,y in fs]
  elif i==4 or i==5:
   w,h=fs[0][0].size;frames=[add(im,x-w//2,y-h//2) for im,x,y in fs]
  elif i==1 and j==1:
   frames=[add(im,x,y) for im,x,y in fs]
  elif i==10 and j in [10,11,12,13,14,20,32]:
   frames=[add(im,x-70,y-205) for im,x,y in fs]
  else:
   frames=[add(im,-im.width//2,-im.height//2) for im,x,y in fs]
  out['clips'][k]=frames
 if not items:continue
 # Every scene uses a shared 8-bit palette. Rebuild the exact palette index for each opaque pixel.
 pal=m.pal
 codes=pal.astype(np.int32)@np.array([65536,256,1],dtype=np.int32)
 ix=np.argsort(codes);rev=codes[ix]
 x=y=row=num=0
 def start():
  im=Image.new('P',(2048,2048),15);im.putpalette(pal.tobytes());im.info['transparency']=15
  return im
 sheet=start()
 for im,rec in sorted(items,key=lambda v:-v[0].height):
  w,h=im.size
  if x+w+2>2048:x=0;y+=row+2;row=0
  if y+h+2>2048:
   png(f'{i}_{num}',sheet.crop((0,0,2048,y)));num+=1;sheet=start();x=y=row=0
  arr=np.array(im);rgb=arr[:,:,:3].astype(np.int32)@np.array([65536,256,1],np.int32)
  idx=ix[np.searchsorted(rev,rgb)].astype(np.uint8);idx[arr[:,:,3]==0]=15
  tile=Image.fromarray(idx);tile.putpalette(pal.tobytes());sheet.paste(tile,(x,y))
  rec[:3]=[f'{i}_{num}',x,y];x+=w+2;row=max(row,h)
 png(f'{i}_{num}',sheet.crop((0,0,2048,y+row)))
 print(i,len(items),flush=True)
Path('work/assets.json').write_text(json.dumps(out,separators=(',',':')))





