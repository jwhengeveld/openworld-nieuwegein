// Cityplaza als gebouw om in te lopen: de winkelpuien als muur, en een loopnet over drie verdiepingen met roltrappen, trap en lift ertussen.
import { G, addSeg, muren, ground, clamp } from '../../engine/kern/core.js';
import * as winkels from '../../engine/wereld/shops.js';
import { poles } from '../../engine/wereld/props.js';
import { WK } from '../../engine/bouw/logo.js';
export const BG = 2.75,
  V1 = 7.15,
  VK = -1.55,
  PUT = [-186.15, -182.55, -119.7, -114.0];
/** de vier uitgangen: deur, buitenpunt en de naam zoals mensen hem noemen */
export const UIT = [
  { n: 'west', x: -317.95, z: -106.5, bx: -336, bz: -106.6 },
  { n: 'oost', x: -66.4, z: -105.2, bx: -48, bz: -105 },
  { n: 'noord', x: -182.8, z: -186.05, bx: -175.6, bz: -201 },
  { n: 'zuid', x: -183.4, z: -80, bx: -183.6, bz: -62 },
];
const deur = [];
let klaar = false;
export const halKlaar = () => klaar;
/** puien zijn muren; bij een zaak waar je echt in kunt (S.echt) is de deur open. Doet niets als shops.js dat zelf al regelt (puiMuur) */
function puiMuren() {
  if (winkels.puiMuur) return;
  for (const S of winkels.puien) {
    if (!winkels.HAL[S.stijl]) continue;
    const h2 = S.w / 2,
      y0 = S.gz - 0.3,
      y1 = S.stijl === 'onder' ? 2.42 : S.gz + 4,
      P = d => [S.x + S.tx * d, S.z + S.tz * d],
      muur = (a, b) => {
        if (b - a < 0.05) return null;
        const s = [...P(a), ...P(b), y0, y1];
        addSeg(s, 'pui');
        return s;
      },
      D = S.deur - h2,
      w = S.dw ? Math.max(S.dw, 1.1) / 2 : 0;
    if (!w) {
      muur(-h2, h2);
      continue;
    }
    muur(-h2, D - w);
    muur(D + w, h2);
    const s = muur(D - w, D + w);
    if (s) deur.push([s, S, y1]);
  }
}
export const deuren = () => {
  for (const [s, S, y1] of deur) s[5] = S.echt ? -99 : y1;
};
export function bouwHal() {
  if (klaar || !G.halKlaar || !winkels.puien.length) return klaar;
  klaar = true;
  puiMuren();
  G.plats.push(
    { x: -184.35, z: -114.45, c: 1, s: 0, l: 1.8, w: 0.5, h: BG },
    { x: -188.5, z: -130, c: 1, s: 0, l: 1.2, w: 0.98, h: V1 },
    { x: -180, z: -130, c: 1, s: 0, l: 1.1, w: 0.98, h: V1 }
  );
  for (const [a, b, c, e] of [
    [-189.7, -131, -189.7, -129.2],
    [-189.7, -131, -187.4, -131],
    [-181.1, -131, -178.9, -131],
    [-178.9, -131, -178.9, -129.2],
    [-190, -129.2, -189.6, -129.2],
    [-196.5, -129.2, -196.5, -127.4],
    [-196.5, -129.2, -196.1, -129.2],
    [-172.3, -129.2, -172.3, -127.4],
    [-172.6, -129.2, -172.3, -129.2],
    [-196.5, -118, -196.5, -117.5],
    [-172.3, -118, -172.3, -117.4],
    [-179.1, -129.2, -178.9, -129.2],
  ])
    addSeg([a, b, c, e, V1 - 0.3, V1 + 4], 'pui');
  addSeg([-185.9, -114.9, -182.8, -114.9, VK - 0.3, 1.2], 'kelder'); // het stukje vloer boven aan de kelderroltrap, de hoeken van de brug, en niemand hoeft onder de roltrap te kruipen
  muren(-184, -116, 34, s => {
    if (['verd', 'rol', 'trap', 'put'].includes(s.wie) || (s.wie === 'kelder' && s[5] !== 2.42)) s.dun = 1;
  });
  return true;
}

// ---- het loopnet: vakjes van een halve meter, per laag 0 kelder, 1 begane grond, 2 verdieping
export const C = 0.5,
  X0 = -340,
  Z0 = -206,
  NX = 594,
  NZ = 292,
  LH = [VK, BG, V1];
const NC = NX * NZ;
export let id = null,
  KX,
  KZ,
  KL,
  KY,
  KR;
export let N = 0; // vakje → knoop, en per knoop kolom, rij, laag, hoogte en ruimte tot de muur
export const poorten = []; // { a, b, soort, L, pad:[[x,y,z]…] } enkele richting van a naar b
/** ligt (x, z) in de veelhoek P? Eerst kijken of het binnen de rechthoek eromheen valt, dat scheelt bij het loopnet meer dan een seconde */
const inP = (P, x, z) => {
  const r = (P.rh ||= [
    Math.min(...P.map(p => p[0])),
    Math.max(...P.map(p => p[0])),
    Math.min(...P.map(p => p[1])),
    Math.max(...P.map(p => p[1])),
  ]);
  if (x < r[0] || x > r[1] || z < r[2] || z > r[3]) return false;
  let b = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[i],
      [bx, bz] = P[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) b = !b;
  }
  return b;
};
export const vak = (x, z, l) => {
  const i = Math.floor((x - X0) / C),
    j = Math.floor((z - Z0) / C);
  return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : id[l * NC + j * NX + i];
};
export const laagVan = y => (y < 0.8 ? 0 : y < 5.4 ? 1 : 2);
/** dichtstbijzijnde vakje waar je kunt staan */
export function bijVak(x, z, l, r = 4) {
  let k = vak(x, z, l);
  if (k >= 0) return k;
  let bd = 1e9;
  const n = Math.ceil(r / C);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const q = vak(x + i * C, z + j * C, l);
      if (q >= 0) {
        const d = i * i + j * j;
        if (d < bd) {
          bd = d;
          k = q;
        }
      }
    }
  return k;
}
export const midX = k => X0 + (KX[k] + 0.5) * C,
  midZ = k => Z0 + (KZ[k] + 0.5) * C;
export function bouwNet() {
  const vrij = new Uint8Array(NC * 3),
    GG = WK.gangen,
    buiten = [
      [-340, -318, -109, -103.4],
      [-66.4, -45, -108, -102.4],
      [-187.2, -179.8, -80.2, -61],
      [-184.4, -181.3, -187, -185],
    ],
    noord = [
      [-187, -186.3],
      [-178.4, -186.3],
      [-176.6, -188.4],
      [-176.6, -191],
      [-176.4, -194.6],
      [-173, -201],
      [-173, -206],
      [-178.6, -206],
      [-179.6, -199.4],
      [-182.6, -193.8],
      [-186.6, -190.6],
    ];
  const R = [
    [-196.3, -187.45, -129, -117.7],
    [-181.1, -172.5, -129, -116.8],
    [-189.5, -179.1, -130.8, -129.1],
    [-196.2, -192.6, -117.7, -115.3],
    [-177.7, -173.4, -117.2, -113.8],
  ];
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const x = X0 + (i + 0.5) * C,
        z = Z0 + (j + 0.5) * C,
        k = j * NX + i,
        rr = q => x > q[0] && x < q[1] && z > q[2] && z < q[3];
      if (
        ['passage', 'noord', 'link', 'kop', 'ah'].some(n => inP(GG[n][0], x, z)) ||
        buiten.some(rr) ||
        inP(noord, x, z)
      ) {
        if (!(x > PUT[0] - 0.3 && x < PUT[1] + 0.3 && z > PUT[2] - 0.4 && z < PUT[3] + 0.2)) vrij[NC + k] = 1;
      }
      if (
        R.some(rr) ||
        ['ax'].some(() => {
          const s = [
            [-172.8, -115.9, -165.9, -108.9],
            [-165.9, -109.6, -159.4, -109.6],
          ];
          return s.some(q => {
            const l = Math.hypot(q[2] - q[0], q[3] - q[1]),
              c = (q[2] - q[0]) / l,
              e = (q[3] - q[1]) / l,
              a = (x - q[0]) * c + (z - q[1]) * e,
              b = -(x - q[0]) * e + (z - q[1]) * c;
            return a > 0 && a < l && Math.abs(b) < 0.8;
          });
        })
      )
        vrij[NC * 2 + k] = 1;
      if (x > -191.8 && x < -175.8 && z > -128.4 && z < -113.2 && !(x > -186.1 && x < -182.6 && z > -122.9))
        vrij[k] = 1;
    }
  // muren en palen eruit
  const weg = (l, x, z, r) => {
    for (let i = Math.floor((x - r - X0) / C); i <= Math.floor((x + r - X0) / C); i++)
      for (let j = Math.floor((z - r - Z0) / C); j <= Math.floor((z + r - Z0) / C); j++)
        if (i >= 0 && j >= 0 && i < NX && j < NZ && Math.hypot(X0 + (i + 0.5) * C - x, Z0 + (j + 0.5) * C - z) < r)
          vrij[l * NC + j * NX + i] = 0;
  };
  muren(-192, -133, 165, s => {
    for (let l = 0; l < 3; l++) {
      const y = LH[l];
      if (y + 1.7 < s[4] || y + 0.35 > s[5] || (!l && s.wie > 0)) continue;
      const n = Math.hypot(s[2] - s[0], s[3] - s[1]),
        m = Math.ceil(n / 0.2) || 1;
      for (let q = 0; q <= m; q++) weg(l, s[0] + ((s[2] - s[0]) * q) / m, s[1] + ((s[3] - s[1]) * q) / m, 0.42);
    }
  });
  for (let x = X0; x < X0 + NX * C; x += 9)
    for (let z = Z0; z < Z0 + NZ * C; z += 9)
      poles.near(x, z, 5, o => {
        for (let l = 0; l < 3; l++) if (Math.abs((o.y ?? BG) - LH[l]) < 1.6) weg(l, o.x, o.z, o.r + 0.34);
      });
  for (let l = 0; l < 3; l++)
    for (let x = -205.75; x < -163; x += C)
      for (let z = -126.75; z < -106; z += C) {
        const k = l * NC + Math.floor((z - Z0) / C) * NX + Math.floor((x - X0) / C);
        if (vrij[k] && Math.abs(ground(x, z, LH[l] + 0.6).h - LH[l]) > 0.3) vrij[k] = 0;
      }
  // knopen: alleen wat vanaf de hal te bereiken is
  id = new Int32Array(NC * 3).fill(-1);
  const st = [],
    uit = [];
  const zaad = (x, z, l) => {
    const k = l * NC + Math.floor((z - Z0) / C) * NX + Math.floor((x - X0) / C);
    if (vrij[k] && id[k] < 0) {
      id[k] = uit.length;
      uit.push(k);
      st.push(k);
    }
  };
  zaad(-184.3, -106, 1);
  zaad(-193.9, -122, 2);
  zaad(-175, -122, 2);
  zaad(-189, -120, 0);
  zaad(-178, -120, 0);
  while (st.length) {
    const k = st.pop(),
      l = Math.floor(k / NC),
      r = k - l * NC,
      j = Math.floor(r / NX),
      i = r - j * NX;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const u = i + a,
        v = j + b;
      if (u < 0 || v < 0 || u >= NX || v >= NZ) continue;
      const q = l * NC + v * NX + u;
      if (vrij[q] && id[q] < 0) {
        id[q] = uit.length;
        uit.push(q);
        st.push(q);
      }
    }
  }
  N = uit.length;
  KX = new Int16Array(N);
  KZ = new Int16Array(N);
  KL = new Uint8Array(N);
  KY = new Float32Array(N);
  KR = new Uint8Array(N);
  for (let n = 0; n < N; n++) {
    const k = uit[n],
      l = Math.floor(k / NC),
      r = k - l * NC;
    KL[n] = l;
    KZ[n] = Math.floor(r / NX);
    KX[n] = r - KZ[n] * NX;
    KY[n] = ground(midX(n), midZ(n), LH[l] + 0.6).h;
  }
  for (let n = 0; n < N; n++) {
    let r = 0;
    for (; r < 6; r++) {
      const q = r + 1;
      let ok = true;
      for (const [a, b] of [
        [q, 0],
        [-q, 0],
        [0, q],
        [0, -q],
        [q, q],
        [q, -q],
        [-q, q],
        [-q, -q],
      ]) {
        const u = KX[n] + a,
          v = KZ[n] + b;
        if (u < 0 || v < 0 || u >= NX || v >= NZ || id[KL[n] * NC + v * NX + u] < 0) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
    }
    KR[n] = r;
  }
  // poorten tussen de lagen: twee roltrappen naar boven en beneden, de trap, twee kelderroltrappen
  const P = (soort, A, B, rol, terug) => {
    const f = (a, b, r) => {
      const na = bijVak(a[3] ?? a[0], a[4] ?? a[2], laagVan(a[1]), 3),
        nb = bijVak(b[3] ?? b[0], b[4] ?? b[2], laagVan(b[1]), 3);
      if (na < 0 || nb < 0) {
        G.halFout = (G.halFout || '') + soort + ' ';
        return;
      }
      poorten.push({
        a: na,
        b: nb,
        soort,
        rol: r,
        A: a.slice(0, 3),
        B: b.slice(0, 3),
        L: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      });
    };
    f(A, B, rol);
    if (terug) f(B, A, rol);
  };
  P('rol', [-201.55, BG, -108.72, -202.6, -107.6], [-194.3, V1, -116.15, -193.9, -117.2], 0.5);
  P('rol', [-174.3, V1, -116.05, -175.2, -117.2], [-167.0, BG, -108.6, -166, -107.4], 0.5);
  P('trap', [-168.4, BG, -107.25, -167.7, -106.4], [-175.6, V1, -114.6, -176.2, -115.4], 0, true);
  P('rol', [-185.24, BG, -114.6, -185.24, -113.2], [-185.24, VK, -122.8, -185.24, -123.6], 0.5);
  P('rol', [-183.46, VK, -122.8, -183.46, -123.6], [-183.46, BG, -114.6, -183.46, -113.2], 0.5);
  if (G.lift) {
    const L = G.lift,
      h = [
        [L.x + 1.9, L.z],
        [L.x, L.z + 1.9],
        [L.x, L.z - 1.9],
      ].map(([x, z], l) => bijVak(x, z, l, 3));
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++)
        if (a !== b && h[a] >= 0 && h[b] >= 0)
          poorten.push({ a: h[a], b: h[b], soort: 'lift', van: a, naar: b, L: 26 });
  }
  velden.clear();
  buren = null;
  return N;
}
let buren = null;
const NB = [
  [1, 0, 10],
  [-1, 0, 10],
  [0, 1, 10],
  [0, -1, 10],
  [1, 1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [-1, -1, 14],
];
function maakBuren() {
  buren = new Int32Array(N * 8).fill(-1);
  for (let n = 0; n < N; n++)
    for (let q = 0; q < 8; q++) {
      const [a, b] = NB[q],
        u = KX[n] + a,
        v = KZ[n] + b,
        l = KL[n] * NC;
      if (u < 0 || v < 0 || u >= NX || v >= NZ) continue;
      if (q > 3 && (id[l + KZ[n] * NX + u] < 0 || id[l + v * NX + KX[n]] < 0)) continue;
      buren[n * 8 + q] = id[l + v * NX + u];
    }
}
const velden = new Map(); // doelknoop → afstand voor elke knoop (tienden van vakjes), de laatste 90 bewaard
const DUUR = [16, 7, 3, 1, 0, 0, 0]; // langs de muur lopen kost meer
export const heeftVeld = (doel, lift) => velden.has(doel * 2 + (lift ? 1 : 0));
/** looptijd naar een doel; met lift = true alleen langs de lift (rollator, kinderwagen), anders over roltrap en trap */
export function veld(doel, lift = false) {
  const key = doel * 2 + (lift ? 1 : 0);
  let V = velden.get(key);
  if (V) {
    velden.delete(key);
    velden.set(key, V);
    return V;
  }
  if (!buren) maakBuren();
  if (velden.size > 120) velden.delete(velden.keys().next().value);
  V = new Uint16Array(N).fill(65535);
  const M = 1200,
    B = Array.from({ length: M }, () => []);
  let over = 1,
    d = 0;
  V[doel] = 0;
  B[0].push(doel);
  const terug = new Map();
  for (const p of poorten) {
    if ((p.soort === 'lift') !== !!lift) continue;
    const c = Math.min(M - 1, Math.round(p.soort === 'trap' ? p.L * 24 : p.soort === 'lift' ? 900 : p.L * 14));
    let l = terug.get(p.b);
    if (!l) terug.set(p.b, (l = []));
    l.push([p.a, c]);
  }
  while (over && d < 65000) {
    const l = B[d % M];
    while (l.length) {
      const n = l.pop();
      over--;
      if (V[n] !== d) continue;
      for (let q = 0; q < 8; q++) {
        const m = buren[n * 8 + q];
        if (m < 0) continue;
        const e = d + NB[q][2] + DUUR[KR[m]];
        if (e < V[m]) {
          V[m] = e;
          B[e % M].push(m);
          over++;
        }
      }
      const t = terug.get(n);
      if (t)
        for (const [m, c] of t)
          if (d + c < V[m]) {
            V[m] = d + c;
            B[(d + c) % M].push(m);
            over++;
          }
    }
    d++;
  }
  velden.set(key, V);
  return V;
}
/** beste volgende stap: { n } naar een buurvakje of { p } door een poort */
export function volgende(V, n, lift) {
  let b = -1,
    bd = V[n];
  for (let q = 0; q < 8; q++) {
    const m = buren[n * 8 + q];
    if (m >= 0 && V[m] < bd) {
      bd = V[m];
      b = m;
    }
  }
  for (const p of poorten)
    if (p.a === n && V[p.b] < bd && (p.soort === 'lift') === !!lift) {
      bd = V[p.b];
      b = p;
    }
  return b;
}
/** kun je in een rechte lijn van (x, z) naar (u, w) op laag l */
export function zicht(x, z, u, w, l) {
  const n = Math.ceil(Math.hypot(u - x, w - z) / 0.3);
  for (let i = 1; i <= n; i++) if (vak(x + ((u - x) * i) / n, z + ((w - z) * i) / n, l) < 0) return false;
  return true;
}
