// Tiefe: macht aus dem flachen Bild eine plastische Oberfläche. Die Helligkeit des Bildes dient in drei Größen als Höhe:
// fein für Haut und Haare, mittel für Lippen, Lider und Strähnen, grob für Wangen, Stirn und Hals. Kein neues Bild, keine neuen Farben.
const tiefe={
 // Große Formen: Schläfen, Augenhöhlen, Nasenflanken, Wangen und Hals liegen tiefer, Stirn, Jochbein, Nasenrücken und Kinn höher.
 // x, y in Gesichtspunkten wie in mimik.js. dreh: Kopfdrehung, die Schattenseite wird dabei dunkler
 FORM:`float form(float x,float y,vec2 dreh){float ax=abs(x),l=.045*gB(x/150.,(y-50.)/170.);
  l-=.085*gB((ax-134.)/26.,(y+52.)/62.)+.075*gB((ax-30.)/13.,(y+6.)/22.)+.06*gB((ax-29.)/9.,(y-52.)/34.)+.05*gB((ax-104.)/26.,(y-126.)/40.);
  l-=.085*gB((ax-132.)/22.,(y-60.)/80.)+.05*gB(x/30.,(y-177.)/8.);
  l+=.055*gB(x/52.,(y+92.)/36.)+.06*gB((ax-86.)/28.,(y-52.)/18.)+.05*gB(x/7.,(y-40.)/42.)+.05*gB(x/24.,(y-201.)/14.);
  float unter=y-(229.5-.0052*ax*ax);l-=.2*smoothstep(-1.,5.,unter)*exp(-max(0.,unter)/30.)*gE((112.-ax)/30.); // Schatten des Kinns auf dem Hals
  float gesicht=gB(x/170.,(y-60.)/190.);l-=clamp(dreh.x*x/150.,-1.,1.)*.95*gesicht+dreh.y*(y-60.)/190.*.5*gesicht;       // abgewandte Seite dunkler
  return l*.92;}`,
 FRAG:`varying vec2 lichtW;
 const vec3 HELL=vec3(.3,.5,.2);
 float hoehe(vec2 p){return dot(tex(p),HELL);}
 vec3 plastisch(vec3 b,vec2 p,float frei,float gesicht){ // gesicht: 1 mitten im Gesicht
  vec2 e=vec2(1./1024.,1./1536.);float m=hoehe(p);
  float a=hoehe(p+vec2(e.x*1.3,0.)),c=hoehe(p-vec2(e.x*1.3,0.)),d=hoehe(p+vec2(0.,e.y*1.3)),f=hoehe(p-vec2(0.,e.y*1.3));
  float a2=hoehe(p+vec2(e.x*5.,e.y*2.)),c2=hoehe(p-vec2(e.x*5.,e.y*2.)),d2=hoehe(p+vec2(-e.x*2.,e.y*5.)),f2=hoehe(p-vec2(-e.x*2.,e.y*5.));
  float a3=hoehe(p+vec2(e.x*16.,-e.y*6.)),c3=hoehe(p-vec2(e.x*16.,-e.y*6.)),d3=hoehe(p+vec2(e.x*6.,e.y*16.)),f3=hoehe(p-vec2(e.x*6.,e.y*16.));
  float fein=clamp(m-.25*(a+c+d+f),-.05,.05),mittel=clamp(m-.25*(a2+c2+d2+f2),-.08,.08),grob=clamp(m-.25*(a3+c3+d3+f3),-.12,.12);
  // Vertiefungen werden dunkler, Kuppen heller. Weich begrenzt, damit helle Haarspitzen nicht ausfressen
  float haut=1.-smoothstep(.06,.17,abs(a3-c3)+abs(d3-f3));       // glatte Haut nicht körnig machen
  float kante=smoothstep(.10,.24,abs(a3-c3)+abs(d3-f3));haut=max(haut,gesicht*(1.-kante));   // Glitzer auf Stirn und Wangen bleibt, wie er war. Brauen und Wimpern sind Kanten
  fein=mix(fein,clamp(fein,-.05,.0),gesicht*(1.-kante));mittel=mix(mittel,min(mittel,.012),gesicht*(1.-kante));
  float s=fein*(1.05-.85*haut)+mittel*(.42-.3*haut)+grob*(.3-.06*haut);s*=1.-smoothstep(.72,1.,m)*step(0.,s);
  b*=1.+frei*clamp(s/(m+.12),-.34,.30);
  // Licht aus einer festen Richtung im Raum: Dreht sie den Kopf, wandert es über Haut und Haar
  vec2 g=vec2(a2-c2,d2-f2)*.9+vec2(a3-c3,d3-f3)*.75;float l=-dot(g,lichtW)*(1.-.8*haut);
  b*=1.+frei*.8*l/(1.+4.2*abs(l));
  return b;
 }`
}
if(typeof module!=='undefined')module.exports=tiefe
