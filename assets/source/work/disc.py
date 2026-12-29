from pathlib import Path
import struct,re
from PIL import Image,ImageDraw
import numpy as np
class Module:
 def __init__(self,i):
  self.i=i;self.d=d=Path('work/DATA/MODULE%02d.DAT'%i).read_bytes()
  self.n=n=struct.unpack_from('<H',d)[0];self.p=p=list(struct.unpack_from('<%dI'%n,d,2))+[len(d)]
  h=2+n*4
  self.name=d[h+16:h+165].split(b'\x00')[0]
  self.pal=np.frombuffer(d[h+176:h+1200],np.uint8).reshape(-1,4)[:,2::-1]
  self.bg=d[h+1224:p[0]]
 def obj(self,j):return self.d[self.p[j]:self.p[j+1]]
 def img(self,b,w):
  im=Image.frombytes('P',(w,len(b)//w),b);im.putpalette(self.pal.tobytes());return im
 def background(self):return self.img(self.bg,len(self.bg)//480)
