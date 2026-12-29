from disc import *
def decode(src):
 out=bytearray();i=0
 while i<len(src):
  tag=src[i];i+=1
  if tag>127:
   out+=src[i:i+1]*(257-tag);i+=1
  else:
   out+=src[i:i+tag+1];i+=tag+1
 return bytes(out)
def info(m,j):
 b=m.obj(j);kind,a,c,d,s,w,h=struct.unpack_from('<7H',b)
 x,y=struct.unpack_from('<hh',b,100)
 return a*c*d,s,w,h,x,y
def frame(m,j,k=0):
 n,s,w,h,x,y=info(m,j);b=m.obj(j)
 p=struct.unpack_from('<I',b,128+k*4)[0] if not s else m.p[j]+128
 w,h,sz,clen,alen=struct.unpack_from('<5I',m.d,p)
 if not s:alen=0
 if not 0<w<=3000 or not 0<h<=1000: raise ValueError((m.i,j,w,h))
 t=decode(m.d[p+24:p+24+clen])
 t=t[:sz]
 if len(t)!=sz:raise ValueError((m.i,j,len(t),sz,clen,alen))
 im=m.img(t,w)
 im.info['transparency']=15
 return im.convert('RGBA')
