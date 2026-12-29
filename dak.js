// Het overdekte Cityplaza: waar het dak ligt, hoe hoog, en hoe het licht er valt. main.js zet dit in STAD.hal voordat het spel laadt,
// want het licht wordt in de shaders gebakken. Een stad zonder overdekte winkelstraat heeft dit bestand niet nodig.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t;
const BG = 2.75,
  GEWELF = [
    [-318, -292, -105.025, 4.525, 3.17, 2.2],
    [-292, -209, -105.15, 3.25, 1.9, 1.9],
    [-160, -128, -105.435, 3.185, 1.9, 1.9],
    [-128, -96, -105.4, 2.98, 1.9, 1.9],
    [-96, -66.4, -105.3, 2.72, 1.9, 1.9],
  ]; // x0, x1, midden, halve breedte, half gewelf, steek
/** De kale ondervloer onder heel Cityplaza, net onder de winkelvloer en het plein. De gepolijste steen ligt alleen in de gangen;
 *  daarnaast (achter een wand, naast een ingang) was niets getekend en keek je met het dak open in een leeg gat. De gaten zijn de kelder met de roltrap en de lift */
export const ONDERVLOER = {
  y: BG - 0.15, // onder de stoep buiten, die tot 0,1 m onder het plein ligt
  vlakken: [
    [-330, -134, -198, -91],
    [-198, -130, -170, -99],
    [-198, -202, -170, -130],
    [-198, -99, -170, -75],
    [-170, -134, -56, -91],
    [-300, -91, -268, -75],
  ], // x0, z0, x1, z1
  gaten: [
    [-192.8, -129.8, -174.8, -111.8], // de kelder: daar kijk je van boven in
    [-194.31, -115.11, -192.9, -112.99], // de lift
  ],
};
export default {
  /** het hele gebouw, ruim genomen */ bereik: (x, z) => x > -318.5 && x < -64 && z > -195 && z < -75,
  /** hier wordt alleen gelopen */ voet: ([x, , z]) =>
    (x > -320 && x < -64 && Math.abs(z + 105.1) < 5) ||
    (z < -100 && Math.hypot(x + 184.6, z + 103.5) < 25) ||
    (Math.abs(x + 184) < 4 && z > -188 && z < -79) ||
    (Math.abs(x + 284) < 8 && z > -102 && z < -75),
  /** toiletten onder het Atrium */ kelder: (x, z, y) =>
    y < 1.7 && x > -192.1 && x < -175.5 && z > -128.7 && z < -112.9,
  plafond(x, z, y) {
    if (this.kelder(x, z, y) && !(x > -186.15 && x < -182.55 && z > -119.7 && z < -114)) return 2.42;
    const r = Math.hypot(x + 184.6, z + 103.5);
    if ((r < 25.4 && z < -101.2) || (y > 6 && x > -196.6 && x < -172.2 && z > -131.1 && z < -116))
      return y > 6 ? BG + 7.9 : BG + (z > -106 ? lerp(9.5, 5.2, (z + 106) / 4.8) : 9.5);
    if (z > -113 && z < -100.2 && x > -318 && x < -66.4) {
      for (const [a, b, m, w, v, st] of GEWELF)
        if (x >= a && x < b) {
          const q = Math.abs(z - m);
          return (
            BG + (q > w ? 3.86 : q > v ? lerp(5.55, 3.86, (q - v) / (w - v)) : 5.65 + st * Math.sqrt(1 - (q / v) ** 2))
          );
        }
      return BG + 3.86;
    }
    if (x > -188 && x < -178 && z < -118) {
      if (z < -186) return z > -194.4 ? BG + 3.75 : null;
      const q = Math.min(x + 187.42, -181.08 - x);
      return BG + (z < -157 ? 4.06 : z < -142 ? (q < 0.55 ? lerp(3.86, 5.55, clamp(q / 0.55, 0, 1)) : 8.8) : 3.92);
    }
    if (x > -190.6 && x < -177.8 && z >= -101.4 && z < -80) return BG + 4.1;
    if (x > (z < -97.8 ? -294.6 : -291.9) && x < -276.6 && z >= -100.4 && z < -75.5) return BG + 3.82;
    return null;
  },
  glsl: /* glsl */ `/* hoeveel een plek onder het dak van Cityplaza ligt, en het licht daar */
float hal(vec3 w){ if(w.x<-321.||w.x>-61.||w.z<-190.||w.z>-74.||w.y>19.||w.y<-2.)return 0.; vec2 p=w.xz; float d=max(abs(p.x+191.2)-126.4,abs(p.y+105.1)-4.9); d=min(d,max(length(p-vec2(-184.6,-103.5))-25.6,p.y+99.)); d=min(d,max(abs(p.x+183.6)-4.9,abs(p.y+155.)-31.)); d=min(d,max(abs(p.x+184.2)-6.,abs(p.y+89.6)-10.)); d=min(d,max(abs(p.x+284.2)-7.7,abs(p.y+88.6)-13.4)); return smoothstep(1.4,.4,d)*smoothstep(19.,15.,w.y); }
/* daglicht door het gewelf, licht uit de etalages, plafondspots en wat de vloer terugkaatst */
vec3 halLicht(vec3 w,vec3 n){ float y=w.y-2.75; vec3 la=uHal.rgb,dg=uAmb*uHal.w; if(y<-.5)return la*(.95+.25*n.y)*3.14159;
 bool no=w.z<-128.9&&abs(w.x+184.2)<6.,lk=w.z>-99.3&&w.x>-192.,ah=w.z>-101.8&&w.x<-276.; vec2 p=vec2(w.z+105.15,y); vec3 m=vec3(n.z,n.y,abs(n.x)); float hw=w.x<-292.?4.5:3.25,vb=w.x<-292.?3.17:1.9,hs=5.6,t=1.,dl=0.,lg=0.;
 if(no){ p.x=w.x+184.25; m=vec3(n.x,n.y,abs(n.z)); hw=3.17; vb=3.1; hs=8.8; t=smoothstep(-160.,-153.,w.z)*smoothstep(-138.,-146.,w.z); dl=exp((w.z+129.)*.2)+exp(-(w.z+186.)*.25); lg=1.-t; }
 if(lk){ p.x=w.x+183.4; m=vec3(n.x,n.y,abs(n.z)); hw=3.6; t=0.; dl=exp(-(w.z+99.3)*.22)+exp((w.z+80.)*.28); lg=1.; }
 if(ah){ t=0.; dl=exp(-(w.z+101.8)*.22)*.8+exp((w.z+75.3)*.3); lg=1.; hw=7.; }
 float bo=vak(p,m,vec2(-vb,hs),vec2(vb,hs))*t, vl=vak(p,m,vec2(-hw,-.03),vec2(hw,-.03)), ra=ah?.15:vak(p,m,vec2(-hw-.03,.1),vec2(-hw-.03,2.8))+vak(p,m,vec2(hw+.03,.1),vec2(hw+.03,2.8));
 vec3 et=la*vec3(1.02,1.,.98), vk=vec3(.50,.43,.35)*(dg*(.92*t+.42*min(dl,1.))+la*.85);
 vec3 e=dg*(3.0*bo+.62*min(dl,1.)*(.6+.4*n.y))+la*(.40+.20*n.y+lg*(.46+.10*n.y))+et*ra*.85+vk*vl; e=mix(e,dg*(1.45+.35*n.y)+la*.25,smoothstep(hs-.3,hs+.7,y)*t);
 vec2 rd=w.xz-vec2(-184.6,-103.5); float rk=length(rd),kw=smoothstep(27.5,22.5,rk)*step(w.z,-98.9)*(no?smoothstep(-134.,-128.,w.z):1.);
 if(kw>.001){ float gl=smoothstep(-116.8,-122.5,w.z)*step(y,8.25)*step(2.9,abs(w.x+184.25)),o=(.62+.38*n.y)*(1.-.26*smoothstep(8.,25.,rk))-.16*dot(n.xz,rd/max(rk,.1))*smoothstep(4.,22.,rk); o*=1.-.74*gl;
  vec3 k=dg*1.62*o+la*(.34+.18*n.y+gl*(.42+.25*n.y))+vec3(.50,.43,.35)*(dg*(1.25-.7*gl)+la*.6)*(.5-.5*n.y)*.85; e=mix(e,k,kw); }
 return e*3.14159; }
`,
};
