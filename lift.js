// De lift in de koepelhal: roepen, instappen, kiezen, en een muziekje waar niemand om gevraagd heeft.
import * as T from 'three';
import { G, patch, addSeg, muren, clamp, lerp, angDiff } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ondertitel } from './omroep.js';
import { input } from '../../engine/kern/input.js';
import { say } from '../../engine/leven/actors.js';
const H = [-1.55, 2.75, 7.15],
  NAAM = ['Parkeergarage P1 / Kelder', 'Begane grond', 'Verdieping'],
  NR = ['-1', '0', '1'],
  WAT = ['P1 Garage, Dirk, Pets Place', 'Passage en koepelhal', 'Speelgoed, schoenen, eten'],
  PI = Math.PI;
const ZEGT = [
  ['Kelder en Parkeergarage P1. Boodschappen, dierenvoer en uw auto.', 'Kelder en P1. Lager gaan wij niet.'],
  ['Begane grond. Hier was u al.', 'Begane grond. De uitgang is overal om u heen.'],
  ['Eerste verdieping. Speelgoed, schoenen en pannenkoeken.', 'Eerste verdieping. Tevens de laatste.'],
];
/** deur: hoe ver elke deur open is; roep: gevraagde lagen; plek: wie er in de cabine staat */
export const lift = {
  laag: 1,
  y: 2.75,
  v: 0,
  deur: [0, 0, 0],
  stand: 'stil',
  t: 0,
  doel: 1,
  roep: new Set(),
  plek: [null, null, null, null],
  kies: 1,
  ritten: 0,
  klaar: false,
};
export const PLEK = [
  [-0.52, -0.52],
  [0.52, -0.52],
  [-0.52, 0.52],
  [0.52, 0.52],
];
let X = 0,
  Z = 0,
  deuren = [],
  bord,
  bordC,
  wijzer = '',
  vis,
  paneel;
/** punt voor (d > 0) of in de cabine (d < 0), gezien vanaf de deur van een laag */
export const voor = (l, d, s = 0) =>
  l === 0 ? [X + 1.25 + d, Z - s] : l === 1 ? [X + s, Z + 1.08 + d] : [X - s, Z - 1.08 - d];
const HOEK = [PI / 2, 0, PI],
  kijkUit = [0, -PI / 2, PI / 2]; // draaiing van de deur, en de looprichting naar buiten
export function bouwLift(scene) {
  const L = G.lift;
  X = L.x;
  Z = L.z;
  lift.klaar = true;
  lift.y = L.y;
  const g = new GB(),
    blad = () => {
      const b = new GB();
      b.col([0.5, 0.51, 0.525])
        .mat(0.27, 0.88)
        .at(0, 1.1, 0)
        .box(0.548, 2.2, 0.028)
        .col([0.3, 0.31, 0.32])
        .mat(0.4, 0.7);
      for (const y of [0.02, 2.18]) b.at(0, y, 0.003).box(0.548, 0.03, 0.03);
      return b.build();
    },
    bg = blad();
  bordC = document.createElement('canvas');
  bordC.width = 128;
  bordC.height = 56;
  bord = new T.CanvasTexture(bordC);
  bord.colorSpace = T.SRGBColorSpace;
  const bm = new T.ShaderMaterial({
    uniforms: { m: { value: bord } },
    vertexShader:
      'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'uniform sampler2D m; varying vec2 u; void main(){ vec3 c=texture2D(m,u).rgb; gl_FragColor=vec4(c*c*2.6+.004,1.); }',
  });
  // de cabine door de open deur: een doos die in de shader wordt uitgerekend
  const cm = new T.ShaderMaterial({
    uniforms: { k: { value: 1 } },
    vertexShader:
      'varying vec3 o,d; void main(){ o=position; d=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 o,d; uniform float k; void main(){ vec3 r=normalize(d),b=vec3(.90,1.14,.90),p=o-vec3(0.,1.14,-1.0),t=(sign(r)*b-p)/r; float a=min(t.x,min(t.y,t.z)); vec3 h=p+r*a,c; float l=.62+.38*smoothstep(-1.14,1.05,h.y);
   if(a==t.y){ if(r.y>0.){ float s=max(abs(h.x)-.60,abs(h.z)-.60); c=mix(vec3(2.6,2.4,2.1),vec3(.30,.29,.28),smoothstep(-.01,.015,s)); l=1.; } else { vec2 g=fract(h.xz*13.)-.5; c=vec3(.050,.050,.054)*(1.+1.1*smoothstep(.24,.15,length(g))); c+=vec3(.05,.047,.042)*smoothstep(.75,.1,length(h.xz)); } }
   else { bool z=a==t.z; vec2 w=z?h.xy:h.zy; float br=.93+.07*sin(w.y*640.+sin(w.x*3.)*2.); c=vec3(.40,.395,.385)*br; if(z&&w.y>-.16){ vec3 m=reflect(r,vec3(0.,0.,1.)); c=mix(vec3(.20,.21,.22),vec3(.62,.60,.56),smoothstep(-.35,.55,m.y+w.y*.25)); c+=vec3(1.6,1.5,1.3)*smoothstep(.05,.0,abs(w.y-.98))*step(abs(w.x),.62)*.5; } c*=1.-.45*smoothstep(.010,.004,abs(fract(w.x/.6+.5)-.5)*.6); float s=abs(w.y+.22); c=mix(c,vec3(.80,.78,.74)*(1.1-s*14.),smoothstep(.030,.022,s)); c*=1.-.35*smoothstep(-1.02,-1.06,w.y); }
   vec3 e=b-abs(h); float ao=min(max(e.x,e.y),min(max(e.y,e.z),max(e.x,e.z))); gl_FragColor=vec4(c*l*(.60+.40*smoothstep(0.,.40,ao))*k,1.); }`,
  });
  lift.licht = cm.uniforms.k;
  for (let l = 0; l < 3; l++) {
    const G_ = new T.Group(),
      [x, z] = l ? voor(l, 0) : [-191.99, Z];
    G_.position.set(x, H[l], z);
    G_.rotation.y = HOEK[l];
    const b = new GB();
    b.col([0.56, 0.57, 0.58]).mat(0.3, 0.85);
    for (const e of [-1, 1]) b.at(e * 0.605, 1.15, 0.035).box(0.09, 2.3, 0.11);
    b.at(0, 2.27, 0.035)
      .box(1.3, 0.11, 0.11)
      .col([0.42, 0.43, 0.44])
      .mat(0.45, 0.7)
      .at(0, 0.008, 0.06)
      .box(1.12, 0.016, 0.17);
    b.col([0.02, 0.02, 0.022]).mat(0.25, 0.1).at(0, 2.43, 0.02).box(0.36, 0.17, 0.04);
    if (l !== 1) {
      b.col([0.62, 0.63, 0.64]).mat(0.3, 0.85).at(0.86, 1.12, 0.008).box(0.1, 0.25, 0.014);
      b.col([1, 0.42, 0.06])
        .mat(0.3, 0, 2)
        .at(0.86, 1.16, 0.018, PI / 2)
        .cyl(0.017, 0.017, 0.008, 18);
      b.col([0.1, 0.1, 0.1])
        .mat(0.4)
        .at(0.86, 1.08, 0.018, PI / 2)
        .cyl(0.017, 0.017, 0.008, 18);
    }
    const m = new T.Mesh(b.build(), propMat());
    m.castShadow = m.receiveShadow = true;
    G_.add(m);
    const br = new T.Mesh(new T.PlaneGeometry(0.32, 0.14), bm);
    br.position.set(0, 2.43, 0.0415);
    G_.add(br);
    let gat = null;
    if (l < 2) {
      gat = new T.Mesh(new T.PlaneGeometry(1.12, 2.21).translate(0, 1.105, 0), cm);
      gat.position.z = 0.036;
      gat.visible = false;
      G_.add(gat);
    }
    const pn = [-1, 1].map(e => {
      const q = new T.Mesh(bg, propMat());
      q.position.set(e * 0.276, 0, 0.068);
      q.castShadow = true;
      q.receiveShadow = true;
      G_.add(q);
      return q;
    });
    G_.matrixAutoUpdate = true;
    scene.add(G_);
    deuren.push({ g: G_, gat, pn });
  }
  // schacht onder de vloer: beton, alleen van binnen te zien, met een opening naar de kelder
  {
    const r = 1.03,
      y0 = -1.68,
      y1 = 2.7,
      v = (A, B, C, D, n) => {
        const q = new T.BufferGeometry();
        q.setAttribute('position', new T.Float32BufferAttribute([...A, ...B, ...C, ...D], 3));
        q.setAttribute('normal', new T.Float32BufferAttribute([...n, ...n, ...n, ...n], 3));
        const e1 = B.map((w, i) => w - A[i]),
          e2 = D.map((w, i) => w - A[i]),
          c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        q.setIndex(c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
        g.add(q);
      },
      muur = (a, b, n, o0 = y0, o1 = y1) =>
        v([a[0], o0, a[1]], [b[0], o0, b[1]], [b[0], o1, b[1]], [a[0], o1, a[1]], n);
    g.at();
    g.col([0.34, 0.335, 0.32]).mat(0.92);
    muur([X - r, Z - r], [X + r, Z - r], [0, 0, 1]);
    muur([X - r, Z + r], [X + r, Z + r], [0, 0, -1]);
    muur([X - r, Z - r], [X - r, Z + r], [1, 0, 0]);
    muur([X + r, Z - r], [X + r, Z - 0.56], [-1, 0, 0]);
    muur([X + r, Z + 0.56], [X + r, Z + r], [-1, 0, 0]);
    muur([X + r, Z - 0.56], [X + r, Z + 0.56], [-1, 0, 0], 0.67);
    v([X - r, y0, Z - r], [X + r, y0, Z - r], [X + r, y0, Z + r], [X - r, y0, Z + r], [0, 1, 0]);
    for (const e of [-1, 1])
      v(
        [X + r, y0, Z + e * 0.56],
        [-192, y0, Z + e * 0.56],
        [-192, 0.67, Z + e * 0.56],
        [X + r, 0.67, Z + e * 0.56],
        [0, 0, -e]
      );
    v([X + r, 0.67, Z - 0.56], [-192, 0.67, Z - 0.56], [-192, 0.67, Z + 0.56], [X + r, 0.67, Z + 0.56], [0, -1, 0]);
    v(
      [X + r, -1.55, Z - 0.56],
      [-191.9, -1.55, Z - 0.56],
      [-191.9, -1.55, Z + 0.56],
      [X + r, -1.55, Z + 0.56],
      [0, 1, 0]
    );
    g.col([0.2, 0.2, 0.21]).mat(0.5, 0.6);
    for (const e of [-1, 1]) g.at(X - 0.98, 0.5, Z + e * 0.5).box(0.05, 4.3, 0.06);
    g.col([1, 0.93, 0.8]).mat(0.3, 0, 3);
    for (const y of [-0.4, 1.4]) g.at(X, y, Z - 1.02).box(0.5, 0.05, 0.02);
    const m = new T.Mesh(g.build(), propMat());
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    scene.add(m);
    lift.schacht = m;
    m.visible = false;
  }
  // muur van de kelder: opening voor de deur, die zelf dicht is voor wie niet instapt
  muren(X, Z, 12, s => {
    if (s.wie === 'kelder' && s[0] === -192 && s[2] === -192 && s[3] === -113) lift.muur = s;
  });
  bord_(true);
}
const pijl = () => (lift.stand === 'rijdt' ? (lift.doel > lift.laag || H[lift.doel] > lift.y ? '▲' : '▼') : '');
function bord_(nu) {
  const l = H.reduce((b, h, i) => (Math.abs(h - lift.y) < Math.abs(H[b] - lift.y) ? i : b), 0),
    t = NR[l] + pijl();
  if (t === wijzer && !nu) return;
  wijzer = t;
  const g = bordC.getContext('2d');
  g.fillStyle = '#050505';
  g.fillRect(0, 0, 128, 56);
  g.fillStyle = '#ff7a1a';
  g.font = '700 46px Overpass, Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const p = t.slice(NR[l].length);
  g.fillText(NR[l], p ? 44 : 64, 31);
  if (p) {
    g.beginPath();
    const s = p === '▲' ? 1 : -1;
    g.moveTo(92, 28 - 15 * s);
    g.lineTo(108, 28 + 12 * s);
    g.lineTo(76, 28 + 12 * s);
    g.fill();
  }
  bord.needsUpdate = true;
}
/** vraag de lift op een laag */ export function roepLift(l) {
  if (lift.stand === 'stil' && lift.laag === l) open();
  else if (lift.stand === 'sluit' && lift.laag === l) lift.stand = 'open';
  else if (!(lift.stand === 'open' && lift.laag === l)) lift.roep.add(l);
}
const open = () => {
  lift.stand = 'open';
  lift.t = 4.5;
  sfx.liftdeur();
};
export const isOpen = l => lift.stand === 'open' && lift.laag === l && lift.deur[l] > 0.8;
export const houdOpen = (s = 1.5) => {
  lift.t = Math.max(lift.t, s);
};
export function stapLift(dt, pl) {
  const L = lift;
  if (!L.klaar) return;
  const in_ = pl.lift === 2;
  if (L.stand === 'open') {
    L.t -= dt;
    if (L.t < 0 && !(pl.lift === 1 || pl.lift === 3)) {
      if (L.roep.has(L.laag)) L.roep.delete(L.laag);
      if (L.roep.size || !in_) {
        L.stand = 'sluit';
        sfx.liftdeur();
      }
    }
  } else if (L.stand === 'sluit') {
    if (L.deur[L.laag] <= 0.001) {
      L.roep.delete(L.laag);
      if (L.roep.size) {
        let b = -1,
          bd = 9;
        for (const l of L.roep) {
          const d = l === L.voorrang ? -1 : Math.abs(l - L.laag);
          if (d < bd) {
            bd = d;
            b = l;
          }
        }
        L.doel = b;
        L.stand = 'rijdt';
      } else L.stand = 'stil';
    }
  } else if (L.stand === 'stil') {
    if (L.roep.size) {
      if (L.roep.has(L.laag)) {
        L.roep.delete(L.laag);
        open();
      } else {
        L.doel = [...L.roep].sort((a, b) => Math.abs(a - L.laag) - Math.abs(b - L.laag))[0];
        L.stand = 'rijdt';
      }
    }
  } else if (L.stand === 'rijdt') {
    const d = H[L.doel] - L.y,
      s = Math.sign(d),
      rest = Math.abs(d),
      vm = Math.min(1.05, Math.sqrt(2 * 0.55 * rest) + 0.03);
    L.v = Math.min(L.v + 0.55 * dt, vm);
    L.y += s * Math.min(rest, L.v * dt);
    if (rest < 0.004) {
      L.y = H[L.doel];
      L.v = 0;
      L.laag = L.doel;
      L.roep.delete(L.laag);
      if (L.voorrang === L.laag) L.voorrang = -1;
      sfx.lift();
      open();
      if (in_) {
        const z = ZEGT[L.laag];
        ondertitel(z[L.ritten++ % z.length], 'Lift', 3.4);
        L.kies = L.laag;
      }
    }
  }
  for (let l = 0; l < 3; l++) {
    const w = L.stand === 'open' && L.laag === l ? 1 : 0;
    L.deur[l] = clamp(L.deur[l] + (w ? dt : -dt) / 1.05, 0, 1);
    const u = L.deur[l],
      k = u * u * (3 - 2 * u),
      D = deuren[l];
    D.pn[0].position.x = -0.276 - 0.5 * k;
    D.pn[1].position.x = 0.276 + 0.5 * k;
    if (D.gat) D.gat.visible = u > 0.01 && !inCabine(pl);
    D.g.visible = G.halAf === undefined || G.halAf < 160;
  }
  L.schacht.visible = !!pl.lift;
  L.licht.value = 1;
  G.lift.zet(L.y);
  G.liftV = L.v > 0.05 && Math.hypot(G.eye.x - X, G.eye.z - Z) < 14 ? 1 : 0;
  bord_();
  updVis(dt, pl);
  paneel_(in_);
}
// ---------- de speler
let stT = 0,
  van,
  naar,
  yT = 0; /** wat kan de speler hier met de lift? */
export function liftThing(pl) {
  const L = lift;
  if (!L.klaar) return null;
  if (pl.lift === 2) {
    if (L.stand === 'rijdt' || (L.stand === 'sluit' && L.roep.size))
      return { t: 'wacht', txt: 'De lift gaat ' + (H[L.doel] > L.y ? 'omhoog' : 'omlaag') };
    return {
      t: 'ding',
      o: { go: kiesNu },
      txt: L.kies === L.laag ? 'Uitstappen' : 'Naar ' + NAAM[L.kies].toLowerCase(),
    };
  }
  if (pl.lift) return { t: 'wacht', txt: pl.lift === 1 ? 'Instappen' : 'Uitstappen' };
  for (let l = 0; l < 3; l++) {
    if (Math.abs(pl.y - H[l]) > 1) continue;
    const [x, z] = voor(l, 0.75);
    if (Math.hypot(pl.x - x, pl.z - z) > 1.35) continue;
    if (L.laag === l && (L.stand === 'open' || L.stand === 'stil' || L.stand === 'sluit'))
      return { t: 'ding', o: { go: () => stapIn(l) }, txt: 'Lift instappen' };
    return L.roep.has(l) || (L.doel === l && L.stand === 'rijdt')
      ? { t: 'wacht', txt: 'De lift komt eraan' }
      : {
          t: 'ding',
          o: {
            go: () => {
              sfx.knop();
              roepLift(l);
            },
          },
          txt: 'Lift roepen',
        };
  }
  return null;
}
let P = null;
function stapIn(l) {
  P = G.pl;
  if (lift.stand !== 'open') {
    roepLift(l);
    if (lift.stand !== 'open') open();
  }
  P.lift = 1;
  stT = 0;
  van = [P.x, P.z];
  naar = [X, Z];
  lift.kies = l === 1 ? 2 : 1;
  houdOpen(6);
}
function kiesNu() {
  const L = lift;
  sfx.knop();
  if (L.kies === L.laag) {
    if (L.stand !== 'open') open();
    uitstappen();
    return;
  }
  L.roep.add(L.kies);
  L.voorrang = L.kies;
  L.t = 0;
  if (L.stand === 'stil') {
    L.doel = L.kies;
    L.stand = 'rijdt';
  }
}
function uitstappen() {
  P = G.pl;
  P.lift = 3;
  stT = 0;
  van = [P.x, P.z];
  naar = voor(lift.laag, 1.05);
  houdOpen(4);
}
/** beweging van de speler rond en in de lift: instappen, meerijden, uitstappen */
export function liftSpeler(dt, pl) {
  const L = lift;
  stT += dt;
  pl.vx = pl.vz = pl.vy = 0;
  pl.air = 0;
  const loop = (a, b, h) => {
    const t = clamp(stT / 1.25, 0, 1),
      k = t * t * (3 - 2 * t),
      via = voor(L.laag, 0.1),
      q =
        k < 0.5
          ? [lerp(a[0], via[0], k * 2), lerp(a[1], via[1], k * 2)]
          : [lerp(via[0], b[0], k * 2 - 1), lerp(via[1], b[1], k * 2 - 1)],
      dx = q[0] - pl.x,
      dz = q[1] - pl.z,
      v = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    pl.x = q[0];
    pl.z = q[1];
    pl.v = pl.vis = Math.min(2, v);
    if (v > 0.1) pl.h += angDiff(pl.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 10);
    pl.ph += pl.vis * dt * 4;
    return t >= 1;
  };
  if (pl.lift === 1) {
    if (L.deur[L.laag] < 0.6) {
      stT = 0;
      pl.vis = 0;
      return;
    }
    if (stT < 0.05) pl.yawIn = pl.yaw;
    if (loop(van, naar)) {
      pl.lift = 2;
      stT = 0;
      pl.h = pl.yaw + PI / 2;
      visMee(pl);
    }
    pl.y = lerp(pl.y, L.y + (stT > 0.6 ? 0.06 : 0), 0.3);
    if (stT > 0.55) pl.yaw += angDiff(pl.yaw, kijkUit[L.laag] - PI / 2) * Math.min(1, dt * 5);
  } else if (pl.lift === 2) {
    pl.x = X;
    pl.z = Z;
    pl.y = L.y + 0.06;
    pl.vis = pl.v = 0;
    const y = input.y > 0.6 ? 1 : input.y < -0.6 ? -1 : 0;
    if (y && y !== yT && L.stand !== 'rijdt') {
      L.kies = clamp(L.kies + y, 0, 2);
      sfx.tick();
    }
    yT = y;
    pl.h = pl.yaw + PI / 2;
    pl.droom = 1;
  } else {
    if (loop(van, naar)) {
      pl.lift = 0;
      pl.y = H[L.laag];
      pl.yaw = pl.h - PI / 2;
      pl.camWeg = 1;
    } else pl.y = H[L.laag] + 0.06 * (1 - clamp(stT, 0, 1));
  }
}
// ---------- knoppenpaneel
function paneel_(aan) {
  if (!aan) {
    if (paneel) paneel.hidden = true;
    return;
  }
  if (!paneel) {
    const st = document.createElement('style');
    st.textContent =
      '#liftpaneel{position:absolute;right:24px;top:50%;transform:translateY(-50%);display:grid;gap:6px;padding:14px;border-radius:12px;background:linear-gradient(100deg,#8d9296,#c6cacd 30%,#a3a8ac 62%,#d3d6d8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.5),0 6px 24px rgba(0,0,0,.4);text-shadow:none;pointer-events:auto}#liftpaneel[hidden]{display:none}#liftpaneel button{all:unset;display:grid;grid-template-columns:50px 1fr;gap:0 12px;align-items:center;cursor:pointer;color:#14181b;padding:4px 12px 4px 4px;border-radius:30px;font-weight:700;font-size:17px;line-height:1.15}#liftpaneel i{grid-row:1/3;width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font:700 21px/1 Overpass,Arial;padding-top:3px;box-sizing:border-box;background:#23282c;color:#fff;box-shadow:inset 0 0 0 3px #e8eaec,0 1px 3px rgba(0,0,0,.5)}#liftpaneel small{font-weight:400;font-size:14px}#liftpaneel .kies{background:rgba(255,255,255,.55)}#liftpaneel .kies i{box-shadow:inset 0 0 0 3px #ff7a1a,0 0 14px #ff7a1a}#liftpaneel .hier i{background:#ff7a1a;color:#1c0d00}#liftpaneel button:focus-visible{outline:3px solid #0b3f9e}@media(max-width:760px){#liftpaneel{right:12px;top:36%;padding:8px}#liftpaneel small{display:none}}';
    document.head.append(st);
    paneel = document.createElement('div');
    paneel.id = 'liftpaneel';
    for (const l of [2, 1, 0]) {
      const b = document.createElement('button'),
        i = document.createElement('i'),
        n = document.createElement('span'),
        w = document.createElement('small');
      i.textContent = NR[l];
      n.textContent = NAAM[l];
      w.textContent = WAT[l];
      b.append(i, n, w);
      b.dataset.l = l;
      b.addEventListener('click', () => {
        if (lift.stand === 'rijdt') return;
        lift.kies = l;
        kiesNu();
      });
      paneel.append(b);
    }
    document.getElementById('hud').append(paneel);
  }
  paneel.hidden = false;
  for (const b of paneel.children) {
    const l = +b.dataset.l;
    b.classList.toggle('kies', l === lift.kies);
    b.classList.toggle('hier', l === lift.laag);
  }
}
// ---------- de goudvis: rijdt af en toe mee, want lopen gaat zo moeizaam
function visMee(pl) {
  if (vis?.aan || lift.visWeg) return;
  if (lift.ritten < 1 && Math.random() > 0.4 && !G.debug) return;
  if (!vis) maakVis();
  vis.aan = 1;
  vis.t = 0;
  vis.g.visible = true;
  vis.g.position.set(X + 0.55, lift.y + 0.06, Z - 0.52);
  vis.zei = 0;
}
function maakVis() {
  const g = new T.Group(),
    b = new GB();
  b.col([0.46, 0.3, 0.16]).mat(0.6).at(0, 0.075, 0).rbox(0.3, 0.022, 0.3, 0.01, 2);
  b.col([0.05, 0.05, 0.055]).mat(0.7);
  for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) b.at(x, 0.032, z, PI / 2).cyl(0.032, 0.032, 0.022, 16);
  b.col([0.62, 0.56, 0.46]).mat(0.9);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4,
      r = 0.105 * Math.sqrt(i / 46);
    b.at(Math.cos(a) * r, 0.102 + (i % 3) * 0.005, Math.sin(a) * r).sph(0.01 + (i % 4) * 0.002, 7, 5);
  }
  b.col([0.1, 0.38, 0.14]).mat(0.7);
  for (let i = 0; i < 3; i++) b.blad([-0.05 + i * 0.02, 0.105, 0.04], i * 2, 1.35, 0.13, 0.014, 0.35, 0.2, 6);
  const m = new T.Mesh(b.build(), propMat());
  m.castShadow = true;
  g.add(m);
  const f = new GB();
  f.col([0.95, 0.27, 0.02]).mat(0.32, 0.1);
  const lijf = new T.SphereGeometry(0.036, 20, 14).scale(1.35, 0.82, 0.58);
  f.at().add(lijf);
  f.col([1, 0.42, 0.06]).mat(0.4);
  for (const e of [-1, 1]) f.blad([-0.042, 0, 0], PI + e * 0.1, e * 0.55, 0.062, 0.045, 0.3 * e, 0.05, 5);
  f.blad([-0.004, 0.024, 0], PI, 0.85, 0.038, 0.03, 0.4, 0.02, 4);
  for (const e of [-1, 1]) {
    f.blad([0.01, -0.012, e * 0.017], PI + e * 0.9, -0.5, 0.028, 0.017, 0.3, 0.05, 4);
    f.col([0.98, 0.95, 0.88])
      .at(0.032, 0.008, e * 0.015)
      .sph(0.0085, 10, 8)
      .col([0.01, 0.01, 0.01])
      .at(0.0345, 0.008, e * 0.0195)
      .sph(0.0052, 8, 6)
      .col([1, 0.42, 0.06]);
  }
  const vm = new T.Mesh(f.build(), propMat());
  vm.position.y = 0.19;
  g.add(vm);
  const glas = (r, o, c, geo) => {
    const m = new T.Mesh(
      geo,
      patch(
        new T.MeshStandardMaterial({
          color: new T.Color(...c),
          transparent: true,
          opacity: o,
          roughness: r,
          metalness: 0,
          depthWrite: false,
          side: T.DoubleSide,
        }),
        { key: 'kom' }
      )
    );
    m.renderOrder = 4;
    g.add(m);
    return m;
  };
  const kom = [];
  for (let i = 0; i <= 18; i++) {
    const a = -PI / 2 + (i / 18) * (PI * 0.8);
    kom.push(new T.Vector2(Math.max(0.001, Math.cos(a) * 0.15), Math.sin(a) * 0.135 + 0.225));
  }
  glas(0.03, 0.2, [0.8, 0.92, 0.95], new T.LatheGeometry(kom, 40));
  const w = kom.slice(0, 13).map(q => new T.Vector2(q.x * 0.965, q.y + 0.004));
  w.push(new T.Vector2(0.001, w[w.length - 1].y));
  glas(0.02, 0.22, [0.3, 0.62, 0.7], new T.LatheGeometry(w, 36));
  g.visible = false;
  g.scale.setScalar(1.15);
  lift.schacht.parent.add(g);
  vis = { g, f: vm, aan: 0, t: 0 };
}
const VISPAD = [
  [-192.7, -114.57],
  [-192.2, -114.1],
  [-191, -114],
  [-178, -114],
  [-177.4, -122.6],
  [-174.9, -122.6],
];
function updVis(dt, pl) {
  if (!vis?.aan) return;
  vis.t += dt;
  if (!vis.zei && vis.t > 0.7) {
    vis.zei = 1;
    ondertitel('Kelder, graag. Ik moet voer halen, en lopen gaat zo moeizaam.', 'Goudvis', 5);
  }
  const a = vis.t * 1.5,
    s = Math.sin(vis.t * 0.7);
  vis.f.position.set(Math.cos(a) * 0.062, 0.215 + s * 0.022, Math.sin(a) * 0.062);
  vis.f.rotation.set(0, -a - PI / 2 + Math.sin(vis.t * 9) * 0.16, s * 0.12);
  if (vis.aan === 1) {
    vis.g.position.y = lift.y + 0.06;
    if (isOpen(0) && lift.laag === 0 && vis.t > 2) {
      vis.aan = 2;
      vis.uit = 0;
      G.ev?.('goudvis');
      ondertitel('Dank u. Als u ooit in het water ligt: ik ben er voor u.', 'Goudvis', 5);
      lift.visWeg = 1;
    }
    if (!pl.lift && lift.stand === 'stil') {
      vis.aan = 0;
      vis.g.visible = false;
    }
  } else {
    vis.uit += dt * 1.15;
    let u = vis.uit,
      i = 0;
    while (i < VISPAD.length - 1) {
      const [a, b] = VISPAD[i],
        [c, d] = VISPAD[i + 1],
        l = Math.hypot(c - a, d - b);
      if (u < l) {
        vis.g.position.set(lerp(a, c, u / l), -1.55 + (i < 2 ? 0.03 : 0), lerp(b, d, u / l));
        vis.g.rotation.y += angDiff(vis.g.rotation.y, Math.atan2(-(d - b), c - a)) * Math.min(1, dt * 4);
        break;
      }
      u -= l;
      i++;
    }
    if (i >= VISPAD.length - 1) {
      vis.aan = 0;
      vis.g.visible = false;
    }
  }
}
/** zit de camera in de cabine? */ export const inCabine = pl =>
  pl.lift && Math.abs(pl.x - X) < 0.92 && Math.abs(pl.z - Z) < 0.92;
