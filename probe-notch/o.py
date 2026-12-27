import sys,os,time,asyncio,subprocess,ctypes,tempfile
sys.path.insert(0,'.')
from pathlib import Path
import httpx
from friday.system import WindowsSystem
from friday.datenbank import Datenbank
from friday.befehle import Kontext
from friday.befehle_klug import KlugeBefehle
from friday.sicherheit import Freigaben
from friday.wissen import Wissen
from friday.gehirn import Gehirn
from friday.cloud import Claude
from friday.kosten import Kosten
from friday.gedaechtnis import Gedaechtnis
from friday.routinen import Routinen
from friday.extern import Extern
for p in (r'D:\Ablage\3D\Modelle',r'D:\Ablage\Tief\a\b\c\Zielordner',r'C:\Projekte\Mein Test'):os.makedirs(p,exist_ok=True)
Path(r'D:\Ablage\3D\Notizzettel.txt').write_text('x');Path(r'D:\Ablage\3D\tut nichts.bat').write_text('exit')
s=WindowsSystem();print('LAUFWERKE',s.laufwerke());print('ORDNER',s.bekannte_ordner())
u=ctypes.windll.user32
def vorn():
    b=ctypes.create_unicode_buffer(300);u.GetWindowTextW(u.GetForegroundWindow(),b,300);return b.value
async def los():
    db=Datenbank(Path(tempfile.mkdtemp())/'t.db');h=httpx.AsyncClient()
    b=KlugeBefehle(s,db,Freigaben(db),Wissen(h),Gehirn(h,Claude(Kosten(db),h)),Gedaechtnis(db),Routinen(db),Extern(h))
    gem=[];b.melde=gem.append
    subprocess.Popen(['notepad.exe']);await asyncio.sleep(3)
    for satz in ('Öffne Laufwerk D: und suche den Ordner 3d.','Öffne Laufwerk D','Öffne Laufwerk C','Öffne den Ordner Zielordner','Öffne den Ordner Mein Test',r'Öffne C:\Projekte','Öffne den Ordner Dokumente','Öffne die Datei Notizzettel','Suche die Datei Notizzettel','Öffne die Datei tut nichts','Nein','Öffne den Ordner 3D','Öffne 3D','Öffne den Papierkorb','Öffne den Ordner System32','Öffne Laufwerk X','Öffne den Ordner Quatschkram'):
        e=[f for f in s.fenster() if 'otepad' in f.titel and 'Untitled' in f.titel]
        if e:s.nach_vorn(e[0]);await asyncio.sleep(.6)
        v0=vorn();t=time.monotonic();a=await b.verarbeite(satz,Kontext());d=time.monotonic()-t;await asyncio.sleep(1)
        print(f'{satz:46} {d:5.1f} s | {a.stimmung if a else None} | {a.text if a else None} | davor {v0!r} | vorn {vorn()!r}',flush=True)
    t=time.monotonic()
    while not gem and time.monotonic()-t<250:await asyncio.sleep(.5)
    print('SPAETER',round(time.monotonic()-t,1),gem and gem[0].text)
asyncio.run(los())
