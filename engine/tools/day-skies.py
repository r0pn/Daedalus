# The six skies of a day, assets/day-*.jpg (view/daySky.js), made from the game's own sky photos: the sun's disc is taken out of each
# (the moving sun is drawn by the shader), golden hour, dusk and night are regraded from them. Run from engine/: python3 tools/day-skies.py
from PIL import Image, ImageFilter
import numpy as np
A='assets/'; L=lambda n: np.asarray(Image.open(A+f'sky-{n}.jpg').convert('RGB')).astype(float)/255
W,H=1024,256; SUNX=313
yy,xx=np.mgrid[0:H,0:W].astype(float)
def nosun(im,cx,cy,r): # the hole is filled smoothly from its own edge
    m=np.hypot(xx-cx,yy-cy)<r; o=im.copy(); o[m]=np.median(im[(~m)&(np.hypot(xx-cx,yy-cy)<r*1.3)],axis=0)
    for _ in range(4000):
        p=np.pad(o,((1,1),(1,1),(0,0)),'edge'); o[m]=((p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/4)[m]
    return o
lum=lambda x:(x@np.array([.3,.55,.15]))[...,None]
def blur(im,s):
    p=np.concatenate([im[:,-100:],im,im[:,:100]],1); return np.asarray(Image.fromarray((np.clip(p,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(s))).astype(float)[:,100:-100]/255
up=(1-yy/H)[...,None]; az=np.cos((xx-SUNX)/W*2*np.pi)[...,None]*.5+.5
morning=nosun(L('dawn'),313,246,13); noon=np.roll(nosun(L('noon'),339,92,62),SUNX-339,1); sunset=nosun(L('dusk'),311,246,14)
cloud=np.clip((lum(noon)-.45)/.5,0,1)*np.clip((noon[...,:1]-.36)/.4,0,1)*(1-np.exp(-((xx-SUNX)**2+(yy-92)**2)/(2*40**2)))[...,None]
sky=np.array([.36,.50,.68])*up**.6+np.array([1.,.74,.42])*(1-up**.6); sky=sky*(1-.25*(1-az))+np.array([.16,.08,-.02])*az*(1-up)
golden=sky*(1-cloud)+(np.array([1.,.83,.58])*(.55+.5*az)+np.array([0,.02,.1])*(1-az))*cloud
g=lum(sunset); ember=np.clip(1-(H-yy)[...,None]/90,0,1)*az**2
dusk=np.array([.20,.27,.47])*(.5+.9*g)*(1-.35*up)+np.array([.62,.25,.10])*ember*(.5+.7*g)
c=np.clip((lum(blur(L('rain'),3))-.38)/.35,0,1); night=np.array([.018,.028,.07])*(1+1.2*(1-up))+np.array([.13,.16,.24])*c**1.5
rng=np.random.default_rng(7); st=np.zeros((H,W,3))
for _ in range(260):
    x=rng.integers(0,W);y=int(H*(rng.random()**1.3)*.92); b=rng.random()**3*.9+.25; t=rng.random(); s=np.array([1,.93+.07*t,min(1,.82+.3*t)])*b
    st[y,x]+=s
    if b>.5: st[y,(x+1)%W]+=s; st[min(y+1,H-1),x]+=s; st[min(y+1,H-1),(x+1)%W]+=s*.6
night+=st*(1-c)
for n,im in dict(morning=morning,noon=noon,golden=golden,sunset=sunset,dusk=dusk,night=night).items():
    Image.fromarray((np.clip(im,0,1)*255).astype('uint8')).save(A+f'day-{n}.jpg',quality=82)
