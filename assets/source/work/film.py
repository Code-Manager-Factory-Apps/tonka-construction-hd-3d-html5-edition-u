from sprites import *
def film(m,j):
 b=m.obj(j);p=128;aud=b'';frames=[]
 for k in range(struct.unpack_from('<H',b,6)[0]):
  if p==len(b):break
  w,h,sz,c,a,x,y=struct.unpack_from('<5Ihh',b,p);p+=24
  assert w*h==sz and 0<=w<=1920 and h<=800
  a*=2 if k==0 else 1
  aud+=b[p:p+a];p+=a
  if sz:
   t=decode(b[p:p+c]);im=m.img(t[:sz],w);im.info['transparency']=15
   frames.append((im.convert('RGBA'),x,y))
  p+=c
 assert p==len(b),(j,p,len(b))
 return frames,aud
