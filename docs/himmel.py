"""Eigener Sternenhimmel für das Galaxy-Design, vollständig berechnet: kein fremdes Bild als Vorlage."""
# pip install opencv-python-headless numpy, dann: python docs/himmel.py. Ergebnis: himmel_neu.jpg
import numpy as np,cv2
W,H=2560,1440;r=np.random.default_rng(2612);f4=np.float32
def rausch(start,okt,ab=.5,grat=False):
    s=np.zeros((H,W),f4);g=1.;n=0
    for o in range(okt):
        k=start*2**o;a=r.random((max(3,int(k*H/W))+3,k+3)).astype(f4);x=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC)
        if grat:x=1-np.abs(2*x-1)
        s+=g*x;n+=g;g*=ab
    return s/n
yy,xx=np.mgrid[0:H,0:W].astype(f4)
def verzerrt(x,sx,sy,st):return cv2.remap(x,xx+(sx-.5)*st,yy+(sy-.5)*st,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
a,b,c,d=[rausch(3,5) for _ in range(4)]
wolke=verzerrt(rausch(4,8,.55),a,b,900);faser=verzerrt(rausch(5,7,.55,True),c,d,700);staub=verzerrt(rausch(6,7,.6),b,c,600)
def st(x,u,o):t=np.clip((x-u)/(o-u),0,1);return t*t*(3-2*t)
X,Y=xx/W,yy/H;fleck=lambda px,py,rx,ry:np.exp(-((X-px)/rx)**2-((Y-py)/ry)**2)
q=lambda x:(x-x.mean())/x.std()
w,fa,sb=q(wolke),q(faser),q(staub)
links=fleck(.13,.4,.22,.5)+.7*fleck(.36,.78,.2,.3);mitte=fleck(.47,.42,.19,.42)+.6*fleck(.6,.12,.15,.2);rechts=fleck(.8,.4,.22,.5)+.6*fleck(.68,.85,.2,.25)
dicht=st(w,-1.0,2.2);fein=st(fa,-.2,2.4)
B=np.zeros((H,W,3),f4);farbe=lambda m,rgb:B.__iadd__(m[...,None]*np.array(rgb,f4))
farbe(np.ones((H,W),f4),(6,8,20))
farbe(links*dicht,(14,120,138));farbe(links*fein*.55,(40,170,180));farbe(mitte*dicht,(26,104,196));farbe(mitte*fein*.7,(60,150,235))
farbe(rechts*dicht,(104,44,170));farbe(rechts*fein*.75,(168,96,220));farbe(fleck(.86,.2,.16,.25)*dicht,(130,20,84));farbe(fleck(.2,.75,.14,.18)*fein,(120,60,190))
kern=st(w+fa*.6,1.4,3.6)*(mitte+rechts+.6*links);farbe(kern,(130,140,190))
B*=(1-.82*st(sb,.25,1.9))[...,None]                                       # dunkle Staubbänder
def sterne(n,g0,g1,hell,warm):
    for x,y,g,h,t in zip(r.integers(0,W,n),r.integers(0,H,n),r.uniform(g0,g1,n),hell*r.power(.55,n),r.random(n)):
        k=max(2,int(g*4));y0,y1,x0,x1=max(0,y-k),min(H,y+k+1),max(0,x-k),min(W,x+k+1);u,v=xx[y0:y1,x0:x1]-x,yy[y0:y1,x0:x1]-y
        z=np.exp(-(u*u+v*v)/(2*g*g))*h;B[y0:y1,x0:x1]+=z[...,None]*(np.array((255,214,170) if t<warm else (205,222,255),f4))/255
sterne(16000,.45,.75,170,.35);sterne(1500,.8,1.3,260,.4);sterne(130,1.6,2.8,330,.45)
for x,y,g in zip(r.integers(80,W-80,26),r.integers(60,H-60,26),r.uniform(5,11,26)):
    k=int(g*6);y0,y1,x0,x1=max(0,y-k),min(H,y+k),max(0,x-k),min(W,x+k);R=np.hypot(xx[y0:y1,x0:x1]-x,yy[y0:y1,x0:x1]-y)
    B[y0:y1,x0:x1]+=(np.exp(-R/g*1.5)*75+np.exp(-(R/2)**2)*230)[...,None]*np.array((1,.95,.92),f4)
B=255*(1-np.exp(-B/175));B+=r.normal(0,1.2,(H,W,1))
cv2.imwrite('himmel_neu.jpg',np.clip(B,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,92])
