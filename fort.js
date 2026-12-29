// Fort Jutphaas: het bomvrije wachthuis met restaurant Céline, koffiehuis Bij de Fortwachter, de bomvrije remises in de
// wal en de toegangsbrug. Maten en ligging uit de kaart, vormen naar de beschrijving in het Monumentenregister (531550-531557).
import * as T from 'three';
import { G, U, addSeg, ground, patch, hash2, clamp, lerp, angDiff } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { Veel } from '../../engine/beeld/mat.js';
import { bij } from '../../engine/wereld/world.js';
import { things, seated } from '../../engine/leven/life.js';
import { outfit } from '../../engine/leven/actors.js';
import { signMesh, bordTex } from '../../engine/bouw/bordtekst.js';
import { puntLamp } from '../../engine/beeld/licht.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';

const PI = Math.PI,
  VLOER = 1.98,
  MAAI = 1.9,
  TOP = 7.35,
  DEK = 7.95;
const STEEN = [0.15, 0.098, 0.074],
  ROOD = [0.235, 0.105, 0.068],
  KALK = [0.46, 0.44, 0.39],
  WIT = [0.8, 0.79, 0.75],
  GROEN = [0.018, 0.085, 0.045],
  ZWART = [0.022, 0.024, 0.026],
  HOUT = [0.24, 0.125, 0.058],
  IJZER = [0.05, 0.055, 0.055],
  GRAS = [0.12, 0.148, 0.045],
  GRIND = [0.52, 0.5, 0.45];
/** omtrek van het wachthuis, zo dat buiten steeds rechts van de looprichting ligt; te beginnen bij de westgevel */
const RAND = [
  [1038.8, -1091.8],
  [1039.1, -1081.8],
  [1040.6, -1079.9],
  [1044.1, -1079.6],
  [1053.8, -1071.94],
  [1055.96, -1074.3],
  [1057.64, -1078],
  [1058.27, -1080.7],
  [1058.2, -1086.6],
  [1057.7, -1094.2],
  [1056.5, -1098.4],
  [1053.3, -1102.5],
  [1043.2, -1094.4],
  [1040.6, -1094.5],
];
const ZAAL = { x0: 1047.6, x1: 1056.6, z0: -1095, z1: -1078, veer: 4.3, top: 6.3 },
  BAR = { x0: 1040.4, x1: 1046.8, z0: -1092.5, z1: -1081, veer: 4.3, top: 5.9 };
const LAMP = [
  [1052.1, 4.5, -1081.5],
  [1052.1, 4.5, -1086.6],
  [1052.1, 4.5, -1091.8],
  [1043.6, 4.2, -1084.2],
  [1043.6, 4.2, -1089.6],
]; // hangende bollen: hier komt het warme licht binnen vandaan

// ---- metselwerk: strekken in halfsteensverband uit de plek in de wereld, met verwering; binnen licht van de lampen
const steenMat = binnen =>
  patch(new T.MeshStandardMaterial({ vertexColors: true, side: binnen ? T.DoubleSide : T.FrontSide }), {
    key: binnen ? 'fortbinnen' : 'fort',
    snow: binnen ? '0.' : '1.',
    envK: binnen ? '.05' : undefined,
    cut: !binnen,
    vHead: 'attribute vec3 aRM; varying vec3 vRM; varying vec3 vWn;',
    vBegin: 'vRM=aRM; vWn=normal;',
    fHead: 'varying vec3 vRM; varying vec3 vWn;',
    fColor: `if(vRM.y>1.5){ float pl=step(.75,abs(vWn.y)); vec2 q=vRM.y>9.?vec2(vW.z,vRM.y):mix(vec2(dot(vW.xz,vec2(-vWn.z,vWn.x)),vW.y),vW.xz,pl); float fv=fwidth(q.y)+fwidth(q.x)*.3; float ry=floor(q.y/.066); float ux=q.x/.225+.5*mod(ry,2.);
      vec2 id=vec2(floor(ux),ry); float h=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5), dichtbij=1.-smoothstep(.02,.07,fv); vec2 f=vec2(fract(ux),fract(q.y/.066)); float voeg=max(smoothstep(.10,.02,min(f.x,1.-f.x)*3.4),smoothstep(.17,.05,min(f.y,1.-f.y)));
      diffuseColor.rgb*=mix(1.,.62+.76*h,dichtbij); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.21,.185),voeg*.55*dichtbij);
      ${binnen ? '' : `float vlek=fbm(q*vec2(.35,.22)), streep=fbm(vec2(q.x*2.6,q.y*.18)); diffuseColor.rgb*=.60+.75*vlek; diffuseColor.rgb*=1.-.55*smoothstep(4.6,7.4,vW.y)*smoothstep(.35,.7,streep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.385,.34),smoothstep(.62,.80,fbm(q*.9+7.))*.32); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.10,.035),smoothstep(3.1,1.7,vW.y)*smoothstep(.40,.66,fbm(q*1.3+3.))*.65);`} }
    else diffuseColor.rgb*=.86+.28*fbm(vW.xz*2.+vW.y*1.7);`,
    fRough: 'roughnessFactor=vRM.x;' + (binnen ? '' : 'roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,uWet);'),
    fAo: binnen ? 'reflectedLight.indirectDiffuse*=.24; reflectedLight.indirectSpecular*=.3;' : '',
    fEmis:
      `metalnessFactor=vRM.y>1.5?0.:vRM.y; totalEmissiveRadiance+=vColor.rgb*vRM.z;` +
      (binnen
        ? ` { vec3 li=vec3(0.),d; ${LAMP.map(l => `d=vW-vec3(${l.map(v => v.toFixed(2)).join()}); li+=vec3(1.,.70,.42)*(.30/(1.+dot(d,d)*.46));`).join(' ')} totalEmissiveRadiance+=diffuseColor.rgb*(li+vec3(.022,.020,.020)); }`
        : ''),
  });

/** gevelstuk van a naar b met gaten: [midden, onder, breedte, hoogte, boog]; levert een plek op de gevel terug: (langs, hoogte, naar buiten) */
function gevel(b, a, c, y0, y1, dik, gaten = []) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]),
    tx = (c[0] - a[0]) / L,
    tz = (c[1] - a[1]) / L,
    ry = Math.atan2(-tz, tx),
    s = new T.Shape();
  s.moveTo(0, y0);
  s.lineTo(L, y0);
  s.lineTo(L, y1);
  s.lineTo(0, y1);
  s.closePath();
  for (const [u, o, w, h, boog] of gaten) {
    const p = new T.Path(),
      r = w / 2,
      q = boog ? h - r * boog : h;
    p.moveTo(u - r, o);
    p.lineTo(u - r, o + q);
    if (boog)
      for (let k = 1; k < 14; k++) {
        const t = PI - (PI * k) / 14;
        p.lineTo(u + Math.cos(t) * r, o + q + Math.sin(t) * r * boog);
      }
    p.lineTo(u + r, o + q);
    p.lineTo(u + r, o);
    p.closePath();
    s.holes.push(p);
  }
  b.at(a[0] + tz * dik, 0, a[1] - tx * dik, 0, ry).add(
    new T.ExtrudeGeometry(s, { depth: dik, bevelEnabled: false, curveSegments: 8 })
  );
  const f = (u, y, d = 0) => [a[0] + tx * u - tz * d, y, a[1] + tz * u + tx * d];
  f.ry = ry;
  f.L = L;
  f.blok = (g, u, y, d, w, h, t, rz = 0) => {
    const p = f(u, y, d);
    g.at(p[0], p[1], p[2], 0, ry, rz).box(w, h, t);
    return f;
  };
  return f;
}
/** rand van staande stenen rond een boog of rechthoek */
function omlijsting(b, f, u, o, w, h, boog, dik = 0.16, uit = 0.05) {
  const r = w / 2,
    q = boog ? h - r * boog : h;
  for (const s of [-1, 1]) f.blok(b, u + s * (r + dik / 2), o + q / 2, uit / 2, dik, q, uit);
  if (!boog) {
    f.blok(b, u, o + h + dik / 2, uit / 2, w + dik * 2, dik, uit);
    return;
  }
  const n = Math.max(7, Math.round(w * 6));
  for (let k = 0; k < n; k++) {
    const t = (PI * (k + 0.5)) / n,
      x = u + Math.cos(t) * (r + dik / 2),
      y = o + q + Math.sin(t) * (r * boog + dik / 2);
    f.blok(b, x, y, uit / 2, (PI * r) / n + 0.02, dik, uit, t - PI / 2);
  }
}
/** halve boogdeur van planken met gehengen, opengeslagen tegen de gevel of dicht */
function boogdeur(b, f, u, o, w, h, boog, d, kleur, helft = 0) {
  const n = Math.round((helft ? w / 2 : w) / 0.16),
    r = w / 2,
    q = h - r * boog;
  for (let i = 0; i < n; i++) {
    const e = ((i + 0.5) / n) * (helft ? r : w) - (helft < 0 ? 0 : helft ? 0 : r),
      x = helft < 0 ? -r + ((i + 0.5) / n) * r : helft ? ((i + 0.5) / n) * r : e,
      top = q + Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * boog;
    b.col(kleur).mat(0.55, 0.05);
    f.blok(b, u + x, o + top / 2, d, (helft ? r : w) / n - 0.012, top, 0.06);
  }
  b.col(IJZER).mat(0.5, 0.6);
  for (const y of [0.45, q * 0.92])
    f.blok(b, helft < 0 ? u - r / 2 : helft ? u + r / 2 : u, o + y, d + 0.035, (helft ? r : w) * 0.92, 0.06, 0.02);
}

function wachthuis(sc) {
  const b = new GB(),
    g = new GB(),
    P = i => RAND[i % RAND.length],
    F = [];
  b.col(STEEN).mat(0.93, 2);
  g.mat(0.8);
  const DEUR = 3.4,
    west = [5, 1.75, 1.35, 2.45, 0.9],
    gat = { 0: [west], 3: [[DEUR, MAAI, 1.9, 2.75, 1]] };
  // schietgaten: grote met een boog en kleine rechte, wit gekalkt aan de binnenkant
  const oost = [];
  for (let i = 4; i < 11; i++) {
    const L = Math.hypot(P(i + 1)[0] - P(i)[0], P(i + 1)[1] - P(i)[1]),
      l = (gat[i] = []);
    const n = Math.max(1, Math.round(L / 2.1));
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) * L) / n,
        groot = (i + k) % 3 === 0;
      l.push(groot ? [u, 3.0, 0.95, 1.15, 0.35] : [u, 3.15, 0.42, 0.78, 0]);
      if (groot) oost.push([i, u]);
    }
  }
  gat[3].push([7.4, 4.3, 0.3, 0.55, 0], [8.2, 4.3, 0.3, 0.55, 0], [9, 4.3, 0.3, 0.55, 0]);
  gat[11] = [
    [4, 4.3, 0.3, 0.55, 0],
    [5, 4.3, 0.3, 0.55, 0],
  ];
  for (let i = 0; i < RAND.length; i++) {
    b.col(STEEN).mat(0.93, 2);
    const f = (F[i] = gevel(b, P(i), P(i + 1), 1, TOP, i > 3 && i < 11 ? 0.8 : 1.05, gat[i] || []));
    g.col(KALK).mat(0.9);
    f.blok(g, f.L / 2, TOP + 0.05, -0.32, f.L + 0.3, 0.14, 0.85);
    for (const [u, o, w, h, boog] of i === 0 ? [] : gat[i] || []) {
      if (w > 1.5) continue;
      g.col(WIT).mat(0.9);
      f.blok(g, u, o + h / 2, -0.62, w + 0.1, h + 0.1, 0.06);
      g.col(ZWART).mat(0.3, 0.2);
      f.blok(g, u, o + h / 2, -0.56, w * 0.52, h * 0.6, 0.06);
      g.col(WIT);
      f.blok(g, u, o + 0.02, -0.28, w, 0.04, 0.56);
      if (i > 3 && i < 11) {
        b.col([0.055, 0.05, 0.048]).mat(0.9, 2);
        omlijsting(b, f, u, o, w, h, boog, 0.13, 0.03);
      }
    }
  }
  // keldergaten onder de grote schietgaten en regenpijpen langs de ronde kant
  for (const [i, u] of oost) {
    g.col(ZWART).mat(0.8);
    F[i].blok(g, u, MAAI + 0.22, 0.02, 0.7, 0.34, 0.04);
    b.col([0.055, 0.05, 0.048]).mat(0.9, 2);
    omlijsting(b, F[i], u, MAAI + 0.02, 0.72, 0.42, 0.3, 0.12, 0.05);
  }
  g.col([0.3, 0.31, 0.32]).mat(0.5, 0.5);
  for (const i of [5, 7, 8, 9]) {
    const p = F[i](0.3, 0, 0.09);
    g.bar(p[0], MAAI, p[2], p[0], TOP - 0.1, p[2], 0.045, 8);
    F[i].blok(g, 0.3, TOP - 0.1, 0.1, 0.22, 0.2, 0.18);
  }
  // begroeid dak
  const mid = [1049, -1087],
    ring = (k, y) => [...RAND, RAND[0]].map(([x, z]) => [lerp(x, mid[0], k), y, lerp(z, mid[1], k)]);
  g.col(GRAS).mat(1);
  g.at(0, 0, 0).grid(
    [ring(0.03, TOP + 0.08), ring(0.1, TOP + 0.42), ring(0.3, DEK - 0.06), ring(0.62, DEK + 0.02), ring(1, DEK + 0.03)],
    true
  );
  for (let k = 0; k < 900; k++) {
    const u = hash2(k, 3) * RAND.length,
      i = u | 0,
      q = P(i),
      r = P(i + 1),
      w = u - i,
      m = 0.05 + hash2(k, 8) ** 1.6 * 0.8,
      x = lerp(lerp(q[0], r[0], w), mid[0], m),
      z = lerp(lerp(q[1], r[1], w), mid[1], m);
    if (x < 1046 && x > 1039.5 && z > -1093.4 && z < -1080.2) continue;
    const y =
        m < 0.1 ? lerp(TOP + 0.08, TOP + 0.42, (m - 0.03) / 0.07) : lerp(TOP + 0.42, DEK, Math.min(1, (m - 0.1) / 0.2)),
      t = hash2(k, 5);
    g.col([0.13 + 0.16 * t, 0.19 + 0.1 * t, 0.05 + 0.03 * t]).mat(1);
    for (let j = 0; j < 3; j++)
      g.blad(
        [x, y - 0.05, z],
        hash2(k, j + 20) * 6.28,
        0.2 + hash2(k, j + 30) * 0.45,
        0.28 + 0.45 * hash2(k, j + 40),
        0.035,
        0.5,
        0.2,
        2
      );
  }
  g.col([0.17, 0.085, 0.055]).mat(0.9);
  for (const [x, z] of [
    [1050.5, -1078.6],
    [1051.9, -1079.4],
    [1049, -1097.5],
  ]) {
    g.at(x, DEK + 0.35, z).box(0.55, 0.95, 0.55);
    g.col([0.12, 0.06, 0.04])
      .at(x, DEK + 0.95, z)
      .cyl(0.12, 0.14, 0.3, 10);
    g.col([0.17, 0.085, 0.055]);
  }
  // uitkijkplek op het dak met een ijzeren hek van gekruiste staven
  g.col([0.3, 0.24, 0.17]).mat(0.85);
  for (let x = 1039.75; x < 1045.6; x += 0.2) g.at(x, DEK - 0.03, -1086.8).box(0.185, 0.07, 12.4);
  g.col(IJZER).mat(0.45, 0.6);
  const hek = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(L / 1.15));
    g.bar(x0, DEK + 1.08, z0, x1, DEK + 1.08, z1, 0.025).bar(x0, DEK + 0.14, z0, x1, DEK + 0.14, z1, 0.018);
    for (let i = 0; i <= n; i++) {
      const p = [lerp(x0, x1, i / n), lerp(z0, z1, i / n)],
        q = [lerp(x0, x1, (i + 1) / n), lerp(z0, z1, (i + 1) / n)];
      g.at(p[0], DEK + 0.55, p[1]).box(0.05, 1.12, 0.05);
      if (i < n) {
        g.bar(p[0], DEK + 0.14, p[1], q[0], DEK + 1.08, q[1], 0.012, 4).bar(
          q[0],
          DEK + 0.14,
          q[1],
          p[0],
          DEK + 1.08,
          p[1],
          0.012,
          4
        );
        g.at((p[0] + q[0]) / 2, DEK + 0.61, (p[1] + q[1]) / 2).sph(0.05, 8, 6);
      }
    }
    addSeg([x0, z0, x1, z1, DEK - 0.3, DEK + 1.1], 'fort');
  };
  hek(1039.7, -1082, 1039.7, -1091.6);
  hek(1045.7, -1080.6, 1045.7, -1093);
  hek(1041.2, -1080.6, 1045.7, -1080.6);
  hek(1041.2, -1093, 1045.7, -1093);
  g.col([0.75, 0.76, 0.77]).mat(0.35, 0.6);
  g.at(1046.6, DEK + 3.6, -1081.4).cyl(0.035, 0.06, 7.4, 10);
  // twee trappen langs de westgevel, met pijlers waarin onderin een groene poort zit
  for (const s of [1, -1]) {
    const zm = -1086.8,
      ZP = zm + s * 6.1,
      k = 18,
      BH = 4.9;
    b.col(STEEN).mat(0.93, 2);
    b.at(1037.75, 2.95, zm + s * 5.8).box(2.9, 3.8, 2.9);
    g.col(KALK).mat(0.9);
    g.at(1037.75, BH - 0.02, zm + s * 5.8).box(3.1, 0.1, 3.04);
    for (let i = 0; i < k; i++) {
      const z = zm + s * (1.15 + ((i + 0.5) * 3.2) / k),
        h = 1.55 + ((i + 1) * 3.35) / k;
      b.at(1038.35, (h + 1) / 2 - 0.04, z).box(1.35, h - 1, 3.2 / k + 0.002);
      g.at(1038.32, h - 0.02, z).box(1.45, 0.06, 3.2 / k + 0.02);
    }
    for (let i = 0; i < 15; i++) {
      const x = 1037.7 + ((i + 0.5) * 2.8) / 15,
        h = BH + ((i + 1) * 3.05) / 15;
      b.at(x, (h + 4.5) / 2, ZP).box(2.8 / 15 + 0.002, h - 4.5, 1.4);
      g.at(x, h - 0.02, ZP).box(2.8 / 15 + 0.02, 0.06, 1.46);
    }
    g.col(IJZER).mat(0.45, 0.6);
    const leun = (x0, y0, z0, x1, y1, z1) => {
      g.bar(x0, y0 + 0.95, z0, x1, y1 + 0.95, z1, 0.025).bar(x0, y0 + 0.5, z0, x1, y1 + 0.5, z1, 0.014);
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        g.at(lerp(x0, x1, u), lerp(y0, y1, u) + 0.47, lerp(z0, z1, u)).box(0.035, 0.95, 0.035);
      }
      addSeg([x0, z0, x1, z1, Math.min(y0, y1) - 0.2, Math.max(y0, y1) + 1], 'fort');
    };
    leun(1037.68, 1.55, zm + s * 1.15, 1037.68, BH, zm + s * 4.35);
    leun(1037.68, BH, zm + s * 4.35, 1036.4, BH, zm + s * 4.35);
    leun(1036.4, BH, zm + s * 4.35, 1036.4, BH, zm + s * 7.15);
    leun(1036.4, BH, zm + s * 7.15, 1037.7, BH, zm + s * 7.15);
    leun(1037.7, BH, zm + s * 6.85, 1040.9, DEK, zm + s * 6.85);
    leun(1038.5, 5.8, zm + s * 5.38, 1040.6, DEK, zm + s * 5.38);
    const f = Object.assign((u, y, d) => [1036.3 - d, y, ZP + u], {
      ry: -PI / 2,
      blok(q, u, y, d, w, h, t, rz = 0) {
        q.at(1036.3 - d, y, ZP + u, 0, -PI / 2, rz).box(w, h, t);
        return f;
      },
    });
    boogdeur(g, f, 0, 1.35, 1.05, 2.1, 1, 0.03, GROEN);
    b.col([0.055, 0.05, 0.048]).mat(0.9, 2);
    omlijsting(b, f, 0, 1.35, 1.05, 2.1, 1, 0.18, 0.06);
    for (const q of [
      [1036.3, 4.35, 1036.3, 7.25],
      [1036.3, 7.25, 1039.4, 7.25],
      [1036.3, 4.35, 1037.68, 4.35],
    ])
      addSeg([q[0], zm + s * q[1], q[2], zm + s * q[3], 1, BH - 0.1], 'fort');
    G.plats.push(
      { x: 1038.35, z: zm + s * 2.75, c: 0, s, l: 1.6, w: 0.68, h: 1.55, sl: BH - 1.55, cl: 14 },
      { x: 1037.75, z: zm + s * 5.8, c: 1, s: 0, l: 1.45, w: 1.45, h: BH, cl: 14 },
      { x: 1039.1, z: ZP, c: 1, s: 0, l: 1.4, w: 0.72, h: BH, sl: DEK - BH, cl: 14 }
    );
  }
  G.plats.push(
    { x: 1042.7, z: -1086.8, c: 1, s: 0, l: 3.05, w: 6.3, h: DEK, cl: 14 },
    { x: 1048.2, z: -1086.4, c: 1, s: 0, l: 9, w: 9.4, h: VLOER, max: 5.4, cl: 14 }
  );
  // deuren: hout met glas aan de tuinkant, twee opengeslagen luiken; ijzeren deur naar het terras; dichte poort aan de noordkant
  const A = F[3],
    N = F[11];
  b.col([0.055, 0.05, 0.048]).mat(0.9, 2);
  omlijsting(b, A, DEUR, MAAI, 1.9, 2.75, 1, 0.24, 0.06);
  omlijsting(b, F[0], 5, 1.75, 1.35, 2.45, 0.9, 0.2, 0.06);
  omlijsting(b, N, N.L - 2.4, MAAI, 1.9, 2.75, 1, 0.24, 0.06);
  boogdeur(g, A, DEUR - 1.98, MAAI + 0.03, 1.86, 2.7, 1, 0.09, ZWART, 1);
  boogdeur(g, A, DEUR + 1.98, MAAI + 0.03, 1.86, 2.7, 1, 0.09, ZWART, -1);
  boogdeur(g, N, N.L - 2.4, MAAI, 1.9, 2.75, 1, 0.03, ZWART);
  g.col([0.3, 0.035, 0.04]).mat(0.5, 0.2);
  F[0].blok(g, 5 - 0.72, 2.75, 0.32, 0.07, 2, 0.62);
  g.col(HOUT).mat(0.5);
  for (const s of [-1, 1]) {
    const p = A(DEUR + s * 0.92, 0, -0.5),
      c = [p[0] - Math.sin(A.ry) * 0.42, p[2] - Math.cos(A.ry) * 0.42];
    g.at(c[0], MAAI + 1.05, c[1], 0, A.ry + PI / 2).box(0.84, 0.12, 0.06);
    for (const y of [0.12, 1.02, 2.0]) g.at(c[0], MAAI + y, c[1], 0, A.ry + PI / 2).box(0.86, 0.13, 0.055);
    for (const e of [-0.39, 0, 0.39])
      g.at(c[0] - Math.sin(A.ry) * e, MAAI + 1.05, c[1] - Math.cos(A.ry) * e, 0, 0).box(0.07, 2.0, 0.07);
  }
  // muren waar je tegenaan loopt
  for (let i = 0; i < RAND.length; i++) {
    const f = F[i],
      y1 = i === 1 || i === 13 ? 4.8 : TOP,
      zet = (a, c) => {
        const p = f(a, 0),
          q = f(c, 0);
        if (c - a > 0.05) addSeg([p[0], p[2], q[0], q[2], 1, y1], 'fort');
      },
      d = i === 3 ? [DEUR, 1.8] : i === 0 ? [5, 1.25] : null;
    if (d) {
      zet(0, d[0] - d[1] / 2);
      zet(d[0] + d[1] / 2, f.L);
    } else zet(0, f.L);
  }
  // lantaarns naast de deuren
  for (const [f, u] of [
    [A, DEUR - 3.1],
    [A, DEUR + 3.1],
    [F[0], 3.9],
    [N, N.L - 4],
  ]) {
    const p = f(u, 4.35, 0.28);
    g.col(IJZER).mat(0.5, 0.5);
    f.blok(g, u, 4.62, 0.14, 0.04, 0.04, 0.3);
    g.at(p[0], 4.6, p[2]).cyl(0.03, 0.15, 0.1, 8);
    g.col([1, 0.72, 0.38]).mat(0.3, 0, 1.6);
    g.at(p[0], 4.42, p[2]).cyl(0.09, 0.07, 0.24, 8);
  }
  const m1 = new T.Mesh(b.build(), steenMat(false)),
    m2 = new T.Mesh(g.build(), propMat());
  for (const m of [m1, m2]) {
    m.castShadow = m.receiveShadow = true;
    sc.add(m);
  }
  // naambord op de gevel en een vlag
  const p = A(DEUR, 5.35, 0.08),
    bord = signMesh(
      bordTex(
        '#171412',
        '#e9d8b4',
        [
          ['Céline', 118, 512, 104],
          ['restaurant in het fort', 44, 512, 192],
        ],
        1024,
        256
      ),
      2.6,
      0.65,
      0.45
    );
  bord.position.set(...p);
  bord.rotation.y = A.ry;
  sc.add(bord);
  const v = new T.Mesh(
    new T.PlaneGeometry(1.7, 1.1, 14, 4).translate(0.85, 0, 0),
    patch(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8 }), {
      key: 'fortvlag',
      vHead: 'varying float vV;',
      vBegin:
        'vV=position.y; transformed.z+=sin(position.x*3.2-uTime*4.2)*.16*position.x; transformed.y-=position.x*.12;',
      fHead: 'varying float vV;',
      fColor: 'diffuseColor.rgb=vV>.18?vec3(.42,.02,.03):vV>-.18?vec3(.75):vec3(.015,.05,.24);',
    })
  );
  v.position.set(1046.66, DEK + 6.6, -1081.4);
  v.castShadow = true;
  sc.add(v);
  return { A, DEUR };
}

/** tongewelf over een zaal, met de lengte langs z */
function gewelf(b, Z) {
  const n = 18,
    m = (Z.x0 + Z.x1) / 2,
    r = (Z.x1 - Z.x0) / 2,
    rij = [];
  for (let k = 0; k <= n; k++) {
    const t = (PI * k) / n,
      x = m - Math.cos(t) * r,
      y = Z.veer + Math.sin(t) * (Z.top - Z.veer),
      l = [];
    for (let i = 0; i <= 8; i++) l.push([x, y, lerp(Z.z0, Z.z1, i / 8)]);
    rij.push(l);
  }
  const i0 = b.r.length;
  b.at(0, 0, 0).grid(rij, false);
  let s = 10;
  for (let k = 0; k <= n; k++) {
    if (k) s += Math.hypot(rij[k][0][0] - rij[k - 1][0][0], rij[k][0][1] - rij[k - 1][0][1]);
    for (let i = 0; i <= 8; i++) b.r[i0 + (k * 9 + i) * 3 + 1] = s;
  }
} // de booglengte gaat mee, zodat de stenen in het gewelf niet uitrekken

function restaurant(sc, A, DEUR) {
  const b = new GB(),
    M = [0.2, 0.125, 0.092],
    blok = (x0, x1, y0, y1, z0, z1) => b.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0),
    wand = (x0, z0, x1, z1, y0 = VLOER, y1 = 6.4) => {
      b.col(M).mat(0.9, 2);
      blok(Math.min(x0, x1) - 0.04, Math.max(x0, x1) + 0.04, y0, y1, Math.min(z0, z1) - 0.04, Math.max(z0, z1) + 0.04);
      if (y0 < 3) addSeg([x0, z0, x1, z1, 1.2, 5.6], 'fort');
    };
  b.col(M).mat(0.9, 2);
  gewelf(b, ZAAL);
  gewelf(b, BAR);
  wand(ZAAL.x1, ZAAL.z0, ZAAL.x1, ZAAL.z1);
  wand(ZAAL.x0, ZAAL.z0, ZAAL.x1, ZAAL.z0);
  wand(1049.9, ZAAL.z1, ZAAL.x1, ZAAL.z1);
  wand(1047.6, ZAAL.z1, 1049.9, ZAAL.z1, 4.35);
  for (const x of [ZAAL.x0, BAR.x1]) {
    wand(x, -1080.5, x, -1085.4);
    wand(x, -1087.8, x, -1095);
    wand(x, -1085.4, x, -1087.8, 4.5);
  }
  wand(ZAAL.x0, -1078, ZAAL.x0, -1080.5, 4.35);
  for (const z of [-1085.4, -1087.8]) wand(BAR.x1, z, ZAAL.x0, z);
  b.col(M).mat(0.9, 2);
  blok(BAR.x1, ZAAL.x0, 4.5, 4.7, -1087.8, -1085.4);
  wand(BAR.x0, BAR.z0, BAR.x1, BAR.z0);
  wand(BAR.x0, BAR.z1, BAR.x1, BAR.z1);
  wand(BAR.x0, BAR.z1, BAR.x0, -1086.15);
  wand(BAR.x0, -1087.45, BAR.x0, BAR.z0);
  wand(BAR.x0, -1086.15, BAR.x0, -1087.45, 4.2);
  for (const z of [-1086.13, -1087.47]) wand(1039.1, z, BAR.x0, z);
  b.col(M).mat(0.9, 2);
  blok(1039, BAR.x0, 4.15, 4.3, -1087.5, -1086.1);
  // schuine gang van de voordeur naar de zaal
  for (const s of [-1, 1]) {
    const p = A(DEUR + s * 0.95, 0, 0),
      q = A(DEUR + s * 0.95, 0, s < 0 ? -3.4 : -1.7);
    b.col(M).mat(0.9, 2);
    const L = Math.hypot(q[0] - p[0], q[2] - p[2]);
    b.at((p[0] + q[0]) / 2, 3.2, (p[2] + q[2]) / 2, 0, A.ry + PI / 2).box(L, 2.6, 0.08);
    addSeg([p[0], p[2], q[0], q[2], 1.2, 5.6], 'fort');
  }
  {
    const p = A(DEUR, 0, -1.3);
    b.at(p[0], 4.42, p[2], 0, A.ry).box(1.95, 0.1, 2.4);
  }
  // vloer van gebakken tegels met kleden
  b.col([0.2, 0.095, 0.06]).mat(0.7, 2);
  {
    const v = new T.Shape();
    RAND.forEach(([x, z], i) => {
      const q = [lerp(x, 1049, 0.06), -lerp(z, -1087, 0.06)];
      i ? v.lineTo(...q) : v.moveTo(...q);
    });
    b.at(0, VLOER - 0.12, 0, -PI / 2).add(new T.ExtrudeGeometry(v, { depth: 0.12, bevelEnabled: false }));
    blok(1039, 1040.6, VLOER - 0.12, VLOER, -1087.5, -1086.1);
  }
  {
    const p = A(DEUR, 0, -0.9);
    b.at(p[0], VLOER - 0.06, p[2], 0, A.ry).box(1.95, 0.121, 2.2);
  }
  const kleed = (x, z, w, l) => {
    b.col([0.22, 0.03, 0.035]).mat(1);
    b.at(x, VLOER + 0.008, z).box(w, 0.014, l);
    b.col([0.42, 0.3, 0.17]);
    b.at(x, VLOER + 0.012, z).box(w - 0.3, 0.014, l - 0.3);
    b.col([0.17, 0.025, 0.035]);
    b.at(x, VLOER + 0.016, z).box(w - 0.42, 0.014, l - 0.42);
    for (let i = 0; i < Math.round(l / 0.9); i++)
      for (const s of [-1, 0, 1]) {
        b.col((i + s) % 2 ? [0.45, 0.33, 0.2] : [0.06, 0.1, 0.17]);
        b.at(x + s * w * 0.26, VLOER + 0.02, z + (i + 0.5 - Math.round(l / 0.9) / 2) * 0.86, 0, PI / 4).box(
          0.36,
          0.014,
          0.36
        );
      }
  };
  kleed(1052.1, -1081.6, 5.4, 3.7);
  kleed(1052.1, -1086.6, 5.4, 3.7);
  kleed(1052.1, -1091.7, 5.4, 3.7);
  kleed(1043.4, -1089.4, 2.8, 3.8);
  // ramen in de dikke muur, schilderijen, planten
  for (let i = 0; i < 5; i++) {
    const z = -1080 - i * 3.3;
    b.col(WIT).mat(0.8);
    b.at(ZAAL.x1 - 0.06, 3.55, z).box(0.04, 0.95, 0.62);
    b.col([0.42, 0.62, 0.85]).mat(0.2, 0, 0.85);
    b.at(ZAAL.x1 - 0.07, 3.55, z).box(0.04, 0.72, 0.4);
    b.col(ZWART).mat(0.5);
    b.at(ZAAL.x1 - 0.08, 3.55, z).box(0.04, 0.74, 0.03);
    b.at(ZAAL.x1 - 0.08, 3.6, z).box(0.04, 0.03, 0.42);
  }
  const doek = (x, y, z, ry, k) => {
    b.col([0.36, 0.22, 0.07]).mat(0.4, 0.4);
    b.at(x, y, z, 0, ry).box(1.05, 0.78, 0.05);
    b.col([0.05, 0.045, 0.04]).mat(0.8);
    b.at(x + Math.sin(ry) * 0.02, y, z + Math.cos(ry) * 0.02, 0, ry).box(0.93, 0.66, 0.05);
    for (let i = 0; i < 9; i++) {
      b.col(
        [
          [0.55, 0.12, 0.06],
          [0.62, 0.42, 0.12],
          [0.12, 0.22, 0.16],
          [0.65, 0.56, 0.44],
        ][(i + k) % 4]
      );
      const u = (hash2(i, k) - 0.5) * 0.6,
        v = (hash2(k, i + 5) - 0.5) * 0.4;
      b.at(
        x + Math.cos(ry) * u + Math.sin(ry) * 0.045,
        y + v,
        z - Math.sin(ry) * u + Math.cos(ry) * 0.045,
        0,
        ry,
        hash2(i, 9) * 3
      ).box(0.1 + 0.2 * hash2(i, k + 3), 0.08 + 0.1 * hash2(k, i), 0.012);
    }
  };
  doek(1047.68, 3.6, -1083, PI / 2, 1);
  doek(1047.68, 3.6, -1090.6, PI / 2, 2);
  doek(1052.1, 3.75, -1094.92, 0, 3);
  doek(1050.9, 3.6, -1078.08, PI, 4);
  doek(1043.6, 3.6, -1081.08, PI, 5);
  const plant = (x, z) => {
    b.col([0.09, 0.085, 0.08]).mat(0.6);
    b.at(x, VLOER + 0.24, z).cyl(0.24, 0.17, 0.48, 14);
    b.col([0.05, 0.15, 0.045]).mat(0.7);
    for (let i = 0; i < 22; i++)
      b.blad([x, VLOER + 0.45, z], i * 2.4, 0.15 + 0.7 * hash2(i, x | 0), 0.8 + 0.7 * hash2(i, 7), 0.11, 0.9, 0.2, 4);
  };
  plant(1056, -1078.6);
  plant(1048.2, -1094.4);
  plant(1056, -1094.4);
  plant(1046.2, -1081.6);
  // tafels met fluwelen stoelen, kaarsen en glazen
  const stoel = (x, z, h, k) => {
    const c = Math.cos(h),
      s = Math.sin(h),
      op = (u, w) => [x + u * c + w * s, z - u * s + w * c];
    b.col(k).mat(0.95);
    b.at(x, VLOER + 0.45, z, 0, h).rbox(0.5, 0.13, 0.5, 0.05);
    const r = op(-0.24, 0);
    b.at(r[0], VLOER + 0.76, r[1], 0, h, -0.12).rbox(0.1, 0.56, 0.52, 0.045);
    for (const w of [-0.27, 0.27]) {
      const q = op(-0.06, w);
      b.at(q[0], VLOER + 0.6, q[1], 0, h).rbox(0.4, 0.22, 0.07, 0.03);
    }
    b.col([0.06, 0.045, 0.035]).mat(0.4, 0.4);
    for (const [u, w] of [
      [-0.19, -0.19],
      [-0.19, 0.19],
      [0.19, -0.19],
      [0.19, 0.19],
    ]) {
      const q = op(u, w);
      b.at(q[0], VLOER + 0.2, q[1]).cyl(0.014, 0.011, 0.4, 6);
    }
  };
  const TAF = [],
    KL = [
      [0.17, 0.026, 0.034],
      [0.27, 0.14, 0.12],
      [0.045, 0.085, 0.075],
    ];
  const tafel = (x, z, n, k) => {
    b.col([0.075, 0.042, 0.024]).mat(0.35);
    b.at(x, VLOER + 0.74, z).cyl(0.52, 0.52, 0.035, 26);
    b.col([0.03, 0.03, 0.03]).mat(0.4, 0.6);
    b.at(x, VLOER + 0.38, z).cyl(0.035, 0.05, 0.72, 10);
    b.at(x, VLOER + 0.015, z).cyl(0.3, 0.32, 0.03, 18);
    b.col([0.85, 0.8, 0.68]).mat(0.5);
    b.at(x, VLOER + 0.8, z).cyl(0.03, 0.03, 0.09, 8);
    b.col([1, 0.62, 0.22]).mat(0.3, 0, 5);
    b.at(x, VLOER + 0.87, z).sph(0.017, 8, 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + k;
      stoel(x + Math.cos(a) * 0.88, z - Math.sin(a) * 0.88, a + PI, KL[((k * 7) | 0) % 3]);
      b.col([0.78, 0.78, 0.74]).mat(0.25);
      b.at(x + Math.cos(a) * 0.32, VLOER + 0.762, z - Math.sin(a) * 0.32).cyl(0.12, 0.1, 0.012, 18);
      b.col([0.55, 0.62, 0.64]).mat(0.08);
      b.at(x + Math.cos(a + 0.55) * 0.36, VLOER + 0.86, z - Math.sin(a + 0.55) * 0.36).cyl(0.034, 0.02, 0.09, 9);
      b.at(x + Math.cos(a + 0.55) * 0.36, VLOER + 0.79, z - Math.sin(a + 0.55) * 0.36).cyl(0.004, 0.004, 0.06, 5);
    }
    TAF.push([x, z, n, k]);
    addSeg([x - 0.3, z, x + 0.3, z, 1.5, 3], 'fort');
  };
  for (const [i, z] of [-1081.6, -1086.6, -1091.7].entries()) {
    tafel(1050.4, z + 0.3, 2 + (i % 2), 0.4 + i);
    tafel(1054.1, z - 0.3, 3 - (i % 2), 1.1 + i);
  }
  tafel(1043.4, -1090.3, 3, 0.3);
  // hangende bollen
  for (const [k, [x, y, z]] of LAMP.entries()) {
    const top = k < 3 ? ZAAL.top : BAR.top;
    b.col([0.12, 0.09, 0.05]).mat(0.35, 0.8);
    b.bar(x, top, z, x, y + 0.1, z, 0.012);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + k,
        r = 0.16 + 0.3 * hash2(i, k),
        dy = -0.18 + 0.42 * hash2(k, i + 3);
      b.col([0.12, 0.09, 0.05])
        .mat(0.35, 0.8)
        .bar(x, y + 0.1, z, x + Math.cos(a) * r, y + dy, z + Math.sin(a) * r, 0.008, 5);
      b.col([1, 0.8, 0.52]).mat(0.2, 0, 2.6);
      b.at(x + Math.cos(a) * r, y + dy, z + Math.sin(a) * r).sph(0.075, 12, 9);
    }
  }
  // bar met flessenwand
  b.col([0.095, 0.05, 0.028]).mat(0.45);
  blok(1041.6, 1044.9, VLOER, VLOER + 1.04, -1083.6, -1083.05);
  b.col([0.05, 0.05, 0.052]).mat(0.18, 0.1);
  blok(1041.5, 1045, VLOER + 1.04, VLOER + 1.09, -1083.75, -1082.95);
  b.col([0.32, 0.21, 0.06]).mat(0.3, 0.8);
  for (let x = 1041.8; x < 1044.9; x += 0.28) b.at(x, VLOER + 0.52, -1083.61).box(0.012, 0.84, 0.012);
  addSeg([1041.6, -1083.3, 1044.9, -1083.3, 1.5, 3.1], 'fort');
  addSeg([1041.6, -1081.4, 1045, -1081.4, 1.5, 5], 'fort');
  for (const y of [0.95, 1.35, 1.75, 2.15]) {
    b.col([0.095, 0.05, 0.028]).mat(0.5);
    blok(1041.6, 1045, VLOER + y, VLOER + y + 0.035, -1081.35, -1081.05);
    for (let x = 1041.7; x < 1044.95; x += 0.105) {
      const q = hash2((x * 40) | 0, (y * 20) | 0);
      if (q < 0.12) continue;
      b.col(
        [
          [0.02, 0.1, 0.04],
          [0.2, 0.08, 0.015],
          [0.35, 0.3, 0.2],
          [0.1, 0.02, 0.02],
        ][(q * 4) | 0]
      ).mat(0.12);
      b.at(x, VLOER + y + 0.15, -1081.2).cyl(0.032, 0.034, 0.21, 8);
      b.at(x, VLOER + y + 0.29, -1081.2).cyl(0.012, 0.014, 0.09, 6);
    }
  }
  b.col([0.55, 0.56, 0.57]).mat(0.25, 0.9);
  b.at(1044.2, VLOER + 1.29, -1083.4).rbox(0.75, 0.4, 0.42, 0.04);
  b.col([0.02, 0.02, 0.02]).mat(0.4);
  b.at(1044.2, VLOER + 1.2, -1083.63).box(0.6, 0.1, 0.04);
  // oude waterpomp in de hoek
  b.col([0.55, 0.52, 0.47]).mat(0.9);
  b.at(1041, VLOER + 0.24, -1091.9).box(0.9, 0.48, 0.8);
  b.col([0.02, 0.03, 0.028]).mat(0.4, 0.6);
  b.at(1041, VLOER + 0.98, -1092.2).cyl(0.075, 0.085, 1.0, 12);
  b.at(1041, VLOER + 1.5, -1092.2).cyl(0.11, 0.09, 0.12, 12);
  b.bar(1041, VLOER + 1.2, -1092.2, 1041, VLOER + 1.12, -1091.85, 0.03);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 1.9,
      c = ((i + 1) / 8) * 1.9,
      q = t => [1041.12 + Math.sin(t) * 0.42, VLOER + 1.56 + Math.cos(t) * 0.3 - t * 0.22, -1092.2];
    b.bar(...q(a), ...q(c), 0.017);
  }
  const m = new T.Mesh(b.build(), steenMat(true));
  m.castShadow = m.receiveShadow = true;
  sc.add(m);
  const l = puntLamp(0xffa95c, 12, 1.4);
  l.position.set(1052, 4.2, -1086);
  l.intensity = 2.2;
  sc.add(l);
  const l2 = puntLamp(0xffa95c, 10, 1.4);
  l2.position.set(1043.6, 4, -1086);
  l2.intensity = 1.6;
  sc.add(l2);
  lampen.push(l, l2);
  G.opFort = TAF;
  return m;
}
const lampen = [];

/** bomvrije remise: bakstenen front in de wal met schuine vleugels, een groene poort en aarde erop. a, c = de voet van het front */
function remise(sc, b, g, a, c, diep, letter, klein) {
  const y0 = Math.max(
      ...[0.1, 0.6, 1.4, 2.4].map(
        d =>
          ground(
            (a[0] + c[0]) / 2 - ((c[1] - a[1]) / Math.hypot(c[0] - a[0], c[1] - a[1])) * d,
            (a[1] + c[1]) / 2 + ((c[0] - a[0]) / Math.hypot(c[0] - a[0], c[1] - a[1])) * d,
            30
          ).h
      )
    ),
    L = Math.hypot(c[0] - a[0], c[1] - a[1]),
    tx = (c[0] - a[0]) / L,
    tz = (c[1] - a[1]) / L,
    nx = -tz,
    nz = tx,
    ry = Math.atan2(-tz, tx),
    h = 4.1,
    sch = 2.6,
    W = L + 1.6;
  const f = (u, y, d) => [a[0] + tx * (u - 0.8) + nx * d, y, a[1] + tz * (u - 0.8) + nz * d];
  f.ry = ry;
  f.L = W;
  f.blok = (q, u, y, d, w, hh, t, rz = 0) => {
    const p = f(u, y, d);
    q.at(p[0], p[1], p[2], 0, ry, rz).box(w, hh, t);
    return f;
  };
  const s = new T.Shape();
  s.moveTo(0, y0 - 1.4);
  s.lineTo(W, y0 - 1.4);
  s.lineTo(W, y0 + 0.5);
  s.lineTo(W - sch, y0 + h);
  s.lineTo(sch, y0 + h);
  s.lineTo(0, y0 + 0.5);
  s.closePath();
  const w = klein ? 1.7 : 3,
    hh = klein ? 2.4 : 2.9,
    p0 = f(0, 0, -0.7);
  b.col(STEEN).mat(0.93, 2);
  b.at(p0[0], 0, p0[2], 0, ry).add(new T.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }));
  g.col(KALK).mat(0.85);
  f.blok(g, W / 2, y0 + h + 0.07, -0.32, W - sch * 2 + 0.2, 0.16, 0.86);
  const sl = Math.hypot(sch, h - 0.5),
    hk = Math.atan2(h - 0.5, sch);
  f.blok(g, sch / 2, y0 + h / 2 + 0.33, -0.32, sl + 0.1, 0.16, 0.86, hk);
  f.blok(g, W - sch / 2, y0 + h / 2 + 0.33, -0.32, sl + 0.1, 0.16, 0.86, -hk);
  if (klein)
    for (const s of [-1, 1]) {
      const x = W / 2 + s * 2.9,
        q = f(x - 0.3, 0, 0),
        v = new T.Shape();
      v.moveTo(0, y0 - 1.2);
      v.lineTo(3.8, y0 - 1.2);
      v.lineTo(3.8, y0 + 0.5);
      v.lineTo(0, y0 + h);
      v.closePath();
      b.col(STEEN).mat(0.93, 2);
      b.at(q[0], 0, q[2], 0, ry - PI / 2).add(
        new T.ExtrudeGeometry(v, { depth: 0.6, bevelEnabled: false }).translate(0, 0, -0.6)
      );
      const k = Math.atan2(h - 0.5, 3.8),
        m = f(x, y0 + h / 2 + 0.33, 1.9);
      g.col(KALK).mat(0.85);
      g.m.compose(
        new T.Vector3(...m),
        new T.Quaternion().setFromEuler(new T.Euler(k, ry, 0, 'YXZ')),
        new T.Vector3(1, 1, 1)
      );
      g.box(0.8, 0.16, Math.hypot(3.8, h - 0.5) + 0.1);
      const e = f(x, 0, 0),
        t = f(x, 0, 3.8);
      addSeg([e[0], e[2], t[0], t[2], y0 - 1, y0 + 3], 'fort');
    }
  boogdeur(g, f, W / 2, y0, w, hh, klein ? 0.6 : 0.85, 0.035, GROEN);
  g.col(IJZER).mat(0.5, 0.5);
  f.blok(g, W / 2, y0 + hh / 2 - 0.1, 0.07, 0.03, hh - 0.3, 0.02);
  b.col([0.06, 0.052, 0.048]).mat(0.9, 2);
  omlijsting(b, f, W / 2, y0, w, hh, klein ? 0.6 : 0.85, 0.26, 0.05);
  if (klein)
    for (const u of [-1.55, 1.55])
      for (const y of [0.5, 1.35]) {
        g.col(KALK).mat(0.9);
        f.blok(g, W / 2 + u, y0 + y + 0.25, 0.03, 0.34, 0.62, 0.06);
        g.col(GROEN).mat(0.5);
        f.blok(g, W / 2 + u, y0 + y + 0.25, 0.05, 0.16, 0.44, 0.06);
      }
  // aarden dek
  g.col(GRAS).mat(1);
  const rij = [];
  for (let i = 0; i <= 8; i++) {
    const v = i / 8,
      r = [];
    for (let j = 0; j <= 14; j++) {
      const u = j / 14,
        x = lerp(-1.6, W + 1.6, u),
        voor = Math.min(h - 0.04, Math.max(0, (Math.min(x, W - x) / sch) * (h - 0.5) + 0.46)),
        d = -0.1 - v * (diep + 4),
        rug = v < 0.55 ? voor + 0.35 * Math.sin((v / 0.55) * PI) : voor * Math.cos((((v - 0.55) / 0.45) * PI) / 2),
        q = f(x, 0, d);
      r.push([q[0], Math.max(y0 + rug, ground(q[0], q[2], 30).h - 0.1), q[2]]);
    }
    rij.push(r);
  }
  g.at(0, 0, 0).grid(rij, true);
  for (let k = 0; k < 420; k++) {
    const i = Math.min(7, (hash2(k, 11) * 8) | 0),
      j = Math.min(13, (hash2(k, 12) * 14) | 0),
      u = hash2(k, 13),
      v = hash2(k, 14),
      p = rij[i][j],
      q = rij[i][j + 1],
      r = rij[i + 1][j],
      t = hash2(k, 15);
    g.col([0.11 + 0.13 * t, 0.18 + 0.09 * t, 0.045 + 0.03 * t]).mat(1);
    for (let m = 0; m < 3; m++)
      g.blad(
        [
          p[0] + (q[0] - p[0]) * u + (r[0] - p[0]) * v,
          p[1] + (q[1] - p[1]) * u + (r[1] - p[1]) * v - 0.06,
          p[2] + (q[2] - p[2]) * u + (r[2] - p[2]) * v,
        ],
        hash2(k, m + 20) * 6.28,
        0.2 + hash2(k, m + 30) * 0.5,
        0.25 + 0.4 * hash2(k, m + 40),
        0.035,
        0.5,
        0.2,
        2
      );
  }
  {
    const p = f(0, 0, 0),
      q = f(W, 0, 0);
    addSeg([p[0], p[2], q[0], q[2], y0 - 2, y0 + 3.6], 'fort');
  }
  const m = signMesh(bordTex('#101113', '#f2f2ee', [[letter, 190, 128, 134]], 256, 256), 0.55, 0.55, 0.3),
    p = f(W / 2, y0 + (klein ? 3.35 : 3.55), 0.04);
  m.position.set(...p);
  m.rotation.y = ry;
  sc.add(m);
  infobord(
    sc,
    g,
    f(W / 2 + (klein ? 4.6 : 2.9), 0, 3.4),
    ry + 0.25,
    klein ? 'Bergplaats ' + letter : 'Remise ' + letter,
    klein
      ? ['Hier lagen munitie en gereedschap,', 'droog en veilig onder een dikke laag aarde.']
      : ['Stalling voor geschut, gebouwd rond 1872.', 'Door de aarde erop was hij bomvrij.']
  );
}
function infobord(sc, g, p, ry, kop, regels) {
  const y = ground(p[0], p[2], 30).h;
  g.col([0.42, 0.3, 0.18]).mat(0.8);
  for (const s of [-0.5, 0.5]) g.at(p[0] + Math.cos(ry) * s, y + 0.7, p[2] - Math.sin(ry) * s).box(0.09, 1.4, 0.09);
  const m = signMesh(
    bordTex(
      '#f1efe6',
      '#22403a',
      [
        [kop, 74, 512, 96],
        [regels[0], 44, 512, 190],
        [regels[1], 44, 512, 252],
      ],
      1024,
      340
    ),
    1.2,
    0.4,
    0.2
  );
  m.position.set(p[0] + Math.sin(ry) * 0.06, y + 1.2, p[2] + Math.cos(ry) * 0.06);
  m.rotation.y = ry;
  sc.add(m);
  g.col([0.75, 0.74, 0.7]).mat(0.7);
  g.at(p[0], y + 1.2, p[2], 0, ry).box(1.26, 0.46, 0.04);
  addSeg(
    [
      p[0] - Math.cos(ry) * 0.5,
      p[2] + Math.sin(ry) * 0.5,
      p[0] + Math.cos(ry) * 0.5,
      p[2] - Math.sin(ry) * 0.5,
      y,
      y + 1.4,
    ],
    'fort'
  );
}

/** toegangsbrug: groene leuningen van gekruiste staven en het hek met punten */
function brug(g) {
  const LN = [
    [
      [1013.82, -1059.47],
      [1016.35, -1059.96],
      [1018.97, -1060.45],
      [1022.61, -1059.16],
      [1026.25, -1057.87],
      [1029.89, -1056.58],
    ],
    [
      [1016.37, -1066.37],
      [1017.85, -1064.95],
      [1019.39, -1063.49],
      [1022.27, -1062.47],
      [1025.15, -1061.45],
      [1028.03, -1060.43],
      [1030.91, -1059.41],
    ],
  ];
  for (const L of LN)
    for (let i = 0; i + 1 < L.length; i++) {
      const [a, c] = [L[i], L[i + 1]],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]),
        n = Math.max(1, Math.round(l / 1.3)),
        hg = (x, z) => ground(x, z, 30).h,
        op = u => [lerp(a[0], c[0], u), lerp(a[1], c[1], u)],
        y0 = hg(...op(0.02)),
        y1 = hg(...op(0.98)),
        H = u => Math.max(lerp(y0, y1, u), 1.2);
      g.col(GROEN).mat(0.45, 0.3);
      for (let k = 0; k < n; k++) {
        const p = op(k / n),
          q = op((k + 1) / n),
          yp = H(k / n),
          yq = H((k + 1) / n),
          m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
          ym = (yp + yq) / 2,
          d = [(q[0] - p[0]) * 0.22, (q[1] - p[1]) * 0.22];
        g.at(p[0], yp + 0.55, p[1]).box(0.075, 1.12, 0.075);
        if (k === n - 1) g.at(q[0], yq + 0.55, q[1]).box(0.075, 1.12, 0.075);
        g.bar(p[0], yp + 1.08, p[1], q[0], yq + 1.08, q[1], 0.035).bar(
          p[0],
          yp + 0.2,
          p[1],
          q[0],
          yq + 0.2,
          q[1],
          0.026
        );
        const Y = 0.64,
          r = 0.018,
          z = (x, y, X, Z) => g.bar(...x, ...y, r, 5);
        /* honingraat: een ruit in het midden met staven naar de hoeken */ const A = [m[0] - d[0], ym + Y, m[1] - d[1]],
          B = [m[0] + d[0], ym + Y, m[1] + d[1]];
        z(A, [p[0], yp + 1.06, p[1]]);
        z(A, [p[0], yp + 0.22, p[1]]);
        z(B, [q[0], yq + 1.06, q[1]]);
        z(B, [q[0], yq + 0.22, q[1]]);
        z(A, B);
      }
      addSeg([a[0], a[1], c[0], c[1], 0.6, 2.4], 'fort');
    }
  g.col([0.3, 0.25, 0.19]).mat(0.88);
  for (let k = 0; k < 66; k++) {
    const s = k * 0.175,
      x = 1019.3 + s * 0.943,
      z = -1061.95 + s * 0.333,
      h = ground(x, z, 30).h;
    g.col([0.26 + 0.07 * hash2(k, 3), 0.215 + 0.06 * hash2(k, 3), 0.16 + 0.05 * hash2(k, 4)]);
    g.at(x, Math.max(h, 1) - 0.01, z, 0, Math.atan2(-0.333, 0.943)).box(0.162, 0.07, 3.12);
  }
  // hek met punten, de vleugels staan open en steken naast de brug uit
  for (const [x, z, s] of [
    [1026.0, -1057.96, 1],
    [1027.4, -1060.65, -1],
  ]) {
    const y = 1.75,
      dx = -0.333 * -s,
      dz = 0.943 * s;
    g.col(GROEN).mat(0.45, 0.3);
    g.at(x, y + 0.9, z).box(0.13, 2.1, 0.13);
    g.at(x, y + 2.0, z).cyl(0.01, 0.09, 0.22, 4);
    for (let k = 1; k < 9; k++) {
      const h = 1.25 + 0.5 * Math.sin((k / 9) * PI),
        r = k * 0.16,
        a = -0.1 * k;
      g.bar(
        x + dx * r,
        y - 0.1 + k * 0.06,
        z + dz * r,
        x + dx * (r + 0.1 * k * 0.5),
        y + h,
        z + dz * (r + 0.1 * k * 0.5),
        0.014,
        5
      );
    }
    g.bar(x, y + 0.25, z, x + dx * 1.5, y + 0.55, z + dz * 1.5, 0.022).bar(
      x,
      y + 1.05,
      z,
      x + dx * 1.7,
      y + 1.15,
      z + dz * 1.7,
      0.022
    );
  }
}

/** koffiehuis Bij de Fortwachter: laag huis van een laag met zadeldak en een wit aanbouwsel, tuin met terras en speelplek */
function fortwachter(sc) {
  const b = new GB(),
    g = new GB(),
    H0 = 1.9,
    a = [1062.37, -1023.24],
    u = [0.977, 0.213],
    v = [-0.213, 0.977],
    L = 14.2,
    D = 7.1,
    ry = Math.atan2(-u[1], u[0]),
    op = (x, z) => [a[0] + u[0] * x + v[0] * z, a[1] + u[1] * x + v[1] * z],
    P = (x, y, z, q = g, rx = 0, rz = 0) => {
      const p = op(x, z);
      q.m.compose(
        new T.Vector3(p[0], H0 + y, p[1]),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
        new T.Vector3(1, 1, 1)
      );
      return q;
    },
    goot = 2.95,
    nok = 6.3; // x langs het huis, z van de voorkant (noord) naar achter
  // muren: lange gevels en topgevels
  b.col(ROOD).mat(0.92, 2);
  const lang = (z, gt, uit) => {
    const p = uit > 0 ? op(0, z) : op(L, z),
      q = uit > 0 ? op(L, z) : op(0, z);
    return gevel(b, p, q, H0 - 0.6, H0 + goot, 0.3, gt);
  };
  const ram = (x, w = 0.95, h = 1.35, o = 0.85) => [x, H0 + o, w, h, 0];
  const achter = [1.6, 4.1, 6.6, 9.4, 12.2].map(x => ram(x));
  achter[2] = [6.6, H0 + 0.05, 1.1, 2.2, 0];
  const fA = lang(D, achter, 1),
    voor = [1.5, 4.0].map(x => ram(L - x));
  const fV = lang(
    0,
    voor.map(r => [r[0], ...r.slice(1)]),
    -1
  );
  for (const s of [0, 1]) {
    const p = s ? op(L, D) : op(0, 0),
      sh = new T.Shape();
    sh.moveTo(0, H0 - 0.6);
    sh.lineTo(D, H0 - 0.6);
    sh.lineTo(D, H0 + goot);
    sh.lineTo(D / 2, H0 + nok);
    sh.lineTo(0, H0 + goot);
    sh.closePath();
    const t = s ? [-v[0], -v[1]] : v,
      r = Math.atan2(-t[1], t[0]),
      gaten = [
        [D / 2 - 1.5, 0.85, 0.9, 1.35],
        [D / 2 + 1.5, 0.85, 0.9, 1.35],
        [D / 2, 3.55, 0.8, 1.1],
      ];
    for (const [x, y, w, h] of gaten) {
      const q = new T.Path();
      q.moveTo(x - w / 2, H0 + y);
      q.lineTo(x - w / 2, H0 + y + h);
      q.lineTo(x + w / 2, H0 + y + h);
      q.lineTo(x + w / 2, H0 + y);
      q.closePath();
      sh.holes.push(q);
    }
    b.col(ROOD).mat(0.92, 2);
    const d = 0.3;
    b.at(p[0] + t[1] * d, 0, p[1] - t[0] * d, 0, r).add(new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }));
    const f = Object.assign(() => 0, {
      ry: r,
      blok(q, uu, y, dd, w, h, dk, rz = 0) {
        q.at(p[0] + t[0] * uu - t[1] * dd, y, p[1] + t[1] * uu + t[0] * dd, 0, r, rz).box(w, h, dk);
        return f;
      },
    });
    for (const [x, y, w, h] of gaten) kozijn(g, f, x, H0 + y, w, h, y < 2);
  }
  for (const [x, o, w, h] of achter) kozijn(g, fA, x, o, w, h, h < 2, h > 2);
  for (const [x, o, w, h] of voor) kozijn(g, fV, x, o, w, h, true);
  // dak met gesmoorde pannen, windveren en goten in groen, twee schoorstenen
  const hk = Math.atan2(nok - goot, D / 2),
    sl = Math.hypot(nok - goot, D / 2) + 0.5;
  for (const s of [-1, 1]) {
    const mz = D / 2 + s * (D / 4 + 0.16),
      my = (goot + nok) / 2 - 0.11;
    P(L / 2, my, mz, g, s * hk)
      .col([0.095, 0.1, 0.105])
      .mat(0.75);
    g.box(L + 0.7, 0.09, sl);
    g.col([0.115, 0.12, 0.125]);
    for (let k = 0; k < 11; k++) {
      const e = (k + 0.5) / 11 - 0.5;
      P(L / 2, my + 0.07 - e * sl * Math.sin(hk) * 1, mz + s * e * sl * Math.cos(hk), g, s * (hk - 0.05));
      g.box(L + 0.7, 0.05, sl / 11 + 0.03);
    }
    g.col([0.075, 0.08, 0.085]);
    for (let x = -0.2; x < L + 0.3; x += 0.235) P(x, my + 0.105, mz, g, s * hk).box(0.05, 0.05, sl);
    g.col(GROEN).mat(0.45);
    for (const x of [-0.37, L + 0.37]) P(x, my + 0.02, mz, g, s * hk).box(0.06, 0.24, sl + 0.05);
    P(L / 2, goot - 0.08, D / 2 + s * (D / 2 + 0.32)).box(L + 0.7, 0.16, 0.16);
  }
  g.col([0.08, 0.085, 0.09]).mat(0.75);
  P(L / 2, nok + 0.13, D / 2, g, 0, PI / 2).cyl(0.13, 0.13, L + 0.7, 10);
  b.col(ROOD).mat(0.92, 2);
  for (const x of [3.6, 10.6]) {
    P(x, nok + 0.35, D / 2, b).box(0.62, 1.3, 0.62);
    g.col(KALK).mat(0.9);
    P(x, nok + 1.02, D / 2).box(0.74, 0.08, 0.74);
    g.col([0.24, 0.1, 0.06]);
    P(x, nok + 1.18, D / 2).cyl(0.11, 0.13, 0.28, 10);
  }
  g.col(ZWART).mat(0.15, 0.3);
  for (const x of [5.6, 8.0]) P(x, 4.75, D / 2 - 1.75, g, -hk).box(0.62, 0.06, 0.95);
  // wit aanbouwsel met groene deur en luik waar je koffie haalt
  const AX = 2.2,
    AW = 6.6,
    AD = 2.0;
  g.col(WIT).mat(0.85);
  for (const [x, y, z, bw, h, d] of [
    [1.275, 1.2, -AD / 2, 2.55, 2.5, AD],
    [5.525, 1.2, -AD / 2, 2.15, 2.5, AD],
    [3.5, 0.44, -AD + 0.15, 1.9, 0.98, 0.3],
    [3.5, 2.24, -AD + 0.15, 1.9, 0.42, 0.3],
  ])
    P(AX + x, y, z).box(bw, h, d);
  g.col([0.3, 0.2, 0.12]).mat(0.8);
  P(AX + 3.5, 1.2, -0.08).box(1.9, 2.5, 0.1);
  for (const y of [1.25, 1.62, 1.98]) {
    g.col(HOUT).mat(0.6);
    P(AX + 3.5, y, -0.24).box(1.86, 0.03, 0.24);
    for (let k = 0; k < 13; k++) {
      g.col(
        [
          [0.75, 0.72, 0.66],
          [0.1, 0.25, 0.16],
          [0.42, 0.22, 0.1],
        ][(k * 7) % 3]
      ).mat(0.5);
      P(AX + 2.65 + k * 0.14, y + 0.07, -0.24).cyl(0.045, 0.038, 0.11, 9);
    }
  }
  g.col([1, 0.74, 0.42]).mat(0.4, 0, 1.4);
  P(AX + 3.5, 2.4, -1).box(1.5, 0.04, 0.3);
  g.col([0.09, 0.095, 0.1]).mat(0.8);
  P(AX + AW / 2, 2.62, -AD / 2, g, -0.1).box(AW + 0.4, 0.1, AD + 0.45);
  g.col(GROEN).mat(0.45);
  P(AX + AW / 2, 2.46, -AD - 0.2).box(AW + 0.4, 0.2, 0.06);
  const w = Object.assign(() => 0, {
    ry: ry + PI,
    blok(q, x, y, d, ww, h, t, rz = 0) {
      const p = op(AX + x, -AD - d);
      q.at(p[0], y, p[1], 0, ry + PI, rz).box(ww, h, t);
      return w;
    },
  });
  kozijn(g, w, 1.15, H0 + 0.85, 0.95, 1.25, true);
  kozijn(g, w, 5.75, H0 + 0.02, 1.0, 2.1, false, true); // luik
  g.col(HOUT).mat(0.6);
  w.blok(g, 3.5, H0 + 0.95, 0.2, 2.15, 0.06, 0.5);
  g.col(GROEN).mat(0.45);
  w.blok(g, 3.5, H0 + 2.12, 0.42, 2.0, 0.05, 0.9);
  for (const [x, c] of [
    [2.8, [0.75, 0.72, 0.66]],
    [2.98, [0.75, 0.72, 0.66]],
    [3.16, [0.75, 0.72, 0.66]],
    [4.1, [0.62, 0.36, 0.14]],
    [4.3, [0.55, 0.28, 0.1]],
  ]) {
    g.col(c).mat(0.5);
    const p = op(AX + x, -AD - 0.2);
    g.at(p[0], H0 + 1.04, p[1]).cyl(0.05, 0.04, 0.11, 10);
  }
  const m1 = new T.Mesh(b.build(), steenMat(false));
  m1.castShadow = m1.receiveShadow = true;
  sc.add(m1);
  const s = signMesh(
      bordTex(
        '#1c4a33',
        '#f4efdf',
        [
          ['Bij de Fortwachter', 92, 512, 88],
          ['koffiehuis en buitenplaats', 46, 512, 158],
        ],
        1024,
        200
      ),
      3.4,
      0.66,
      0.25
    ),
    sp = op(AX + AW / 2, -AD - 0.26);
  s.position.set(sp[0], H0 + 2.98, sp[1]);
  s.rotation.y = ry + PI;
  sc.add(s);
  g.col([0.05, 0.12, 0.08]).mat(0.6);
  g.at(sp[0] + v[0] * 0.035, H0 + 2.98, sp[1] + v[1] * 0.035, 0, ry + PI).box(3.5, 0.76, 0.04);
  // muren om tegenaan te lopen
  const hoek = [
    [0, 0],
    [AX, 0],
    [AX, -AD],
    [AX + AW, -AD],
    [AX + AW, 0],
    [L, 0],
    [L, D],
    [0, D],
  ].map(q => op(...q));
  hoek.forEach((p, i) => {
    const q = hoek[(i + 1) % 8];
    addSeg([p[0], p[1], q[0], q[1], H0 - 1, H0 + 6], 'fort');
  });
  // tuin: krijtbord, bloembakken, speeltoestellen
  {
    const p = op(AX - 0.9, -3.6),
      y = ground(p[0], p[1], 30).h;
    g.col([0.3, 0.18, 0.09]).mat(0.7);
    for (const s of [-1, 1]) g.at(p[0], y + 0.5, p[1] + s * 0.16, s * -0.28, ry + PI).box(0.66, 1.05, 0.04);
    const m = signMesh(
      bordTex(
        '#20241f',
        '#efeadb',
        [
          ['Vandaag', 90, 256, 100],
          ['Appeltaart', 74, 256, 230],
          ['Pompoensoep', 74, 256, 330],
          ['Verse munt', 74, 256, 430],
          ['Taart is ook lunch', 48, 256, 560],
        ],
        512,
        640
      ),
      0.56,
      0.8,
      0.15
    );
    m.position.set(p[0], y + 0.54, p[1] - 0.19);
    m.rotation.set(0.28, PI, 0, 'YXZ');
    sc.add(m);
    addSeg([p[0] - 0.3, p[1], p[0] + 0.3, p[1], y, y + 1], 'fort');
  }
  for (const [x, z] of [
    [AX - 0.2, -2.5],
    [AX + 2.2, -2.5],
    [AX + 4.95, -2.5],
    [AX + 6.75, -2.5],
  ]) {
    const p = op(x, z),
      y = ground(p[0], p[1], 30).h;
    g.col([0.17, 0.1, 0.055]).mat(0.85);
    g.at(p[0], y + 0.24, p[1]).cyl(0.33, 0.28, 0.48, 14);
    g.col(IJZER).mat(0.5, 0.5);
    for (const e of [0.12, 0.38]) g.at(p[0], y + e, p[1]).cyl(0.335, 0.33, 0.035, 14);
    for (let k = 0; k < 26; k++) {
      const t = k * 2.4,
        r = 0.05 + 0.28 * Math.sqrt(k / 26);
      g.col([0.06, 0.16, 0.04]).mat(0.8);
      g.blad([p[0] + Math.cos(t) * r, y + 0.46, p[1] + Math.sin(t) * r], t, 0.3, 0.34, 0.05, 0.7, 0.2, 2);
      g.col(
        [
          [0.62, 0.04, 0.12],
          [0.75, 0.52, 0.06],
          [0.72, 0.7, 0.66],
          [0.32, 0.06, 0.4],
        ][k % 4]
      ).mat(0.7);
      g.at(p[0] + Math.cos(t) * r * 1.1, y + 0.7 + 0.1 * hash2(k, 2), p[1] + Math.sin(t) * r * 1.1).sph(0.048, 6, 5);
    }
  }
  speeltuin(g);
  const wie = op(AX + 3.7, -1.05);
  seated.push({
    ...outfit(),
    x: wie[0],
    y: H0,
    z: wie[1],
    h: Math.atan2(v[1], -v[0]),
    ph: 5,
    pose: 2,
    act: 'praat',
    L: ['Koffie? De appeltaart is nog warm', 'Zullen de konijnen je brood pikken? Alleen als je niet oplet'],
  });
  return { g, luik: op(AX + 3.5, -AD - 1.0) };
}
function kozijn(g, f, x, o, w, h, luiken, deur) {
  g.col(deur ? GROEN : WIT).mat(0.5);
  for (const s of [-1, 1]) f.blok(g, x + s * (w / 2 - 0.04), o + h / 2, -0.06, 0.08, h, 0.12);
  f.blok(g, x, o + h - 0.04, -0.06, w, 0.08, 0.12);
  f.blok(g, x, o + 0.04, -0.06, w, 0.08, 0.12);
  if (deur) {
    f.blok(g, x, o + 0.5, -0.09, w - 0.12, 0.95, 0.06);
    f.blok(g, x, o + 1.04, -0.07, w - 0.1, 0.1, 0.09);
    g.col([1, 0.7, 0.38]).mat(0.12, 0, 0.22);
    f.blok(g, x, o + 1.55, -0.11, w - 0.16, 0.95, 0.03);
    g.col(GROEN).mat(0.5);
    f.blok(g, x, o + 1.55, -0.08, 0.035, 0.95, 0.05);
    g.col([0.6, 0.5, 0.25]).mat(0.3, 0.9);
    f.blok(g, x + w * 0.36, o + 1.02, 0.02, 0.03, 0.14, 0.06);
    return;
  }
  g.col([1, 0.74, 0.44]).mat(0.1, 0, 0.16);
  f.blok(g, x, o + h / 2, -0.12, w - 0.1, h - 0.1, 0.03);
  g.col(WIT).mat(0.5);
  f.blok(g, x, o + h * 0.62, -0.08, w, 0.05, 0.08);
  f.blok(g, x, o + h / 2, -0.08, 0.04, h, 0.06);
  g.col(KALK).mat(0.85);
  f.blok(g, x, o - 0.04, 0.04, w + 0.16, 0.08, 0.16);
  if (luiken)
    for (const s of [-1, 1]) {
      g.col(GROEN).mat(0.5);
      f.blok(g, x + s * (w * 0.75 + 0.04), o + h / 2, 0.035, w / 2, h, 0.05);
      g.col([0.75, 0.73, 0.66]);
      f.blok(g, x + s * (w * 0.75 + 0.04), o + h * 0.5, 0.063, w * 0.3, h * 0.36, 0.012);
    }
}

const SPEEL = [1083, -1027];
function speeltuin(g) {
  const [X, Z] = SPEEL,
    y = ground(X, Z, 30).h,
    paal = (x, z, h, r = 0.06) =>
      g
        .col([0.42, 0.27, 0.14])
        .mat(0.85)
        .at(x, y + h / 2, z)
        .cyl(r, r * 1.1, h, 10); // robuust speelgoed van rondhout
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    paal(X + x * 0.85, Z + z * 0.85, 2.9, 0.075);
  g.col([0.4, 0.26, 0.14]).mat(0.85);
  g.at(X, y + 1.45, Z).box(1.85, 0.08, 1.85);
  for (const s of [-1, 1]) g.at(X, y + 1.9, Z + s * 0.85).box(1.7, 0.5, 0.05);
  g.col(GROEN).mat(0.6);
  for (const s of [-1, 1]) g.at(X + s * 0.52, y + 3.15, Z, 0, 0, -s * 0.72).box(1.45, 0.06, 2.1);
  g.col([0.68, 0.7, 0.72]).mat(0.22, 0.85);
  g.at(X + 2.25, y + 0.8, Z, 0, 0, -0.53).box(3.0, 0.04, 0.56);
  g.col([0.6, 0.05, 0.04]).mat(0.5);
  for (const s of [-1, 1]) g.at(X + 2.25, y + 0.88, Z + s * 0.3, 0, 0, -0.53).box(3.0, 0.22, 0.05);
  g.col([0.42, 0.27, 0.14]).mat(0.85);
  for (let k = 0; k < 5; k++) g.at(X - 1.05 - (4 - k) * 0.1, y + 0.25 + k * 0.29, Z).box(0.1, 0.05, 0.7);
  for (const s of [-0.36, 0.36]) g.bar(X - 1.5, y, Z + s, X - 0.95, y + 1.6, Z + s, 0.035);
  for (const x of [-1, 1])
    for (const s of [-1, 1]) g.bar(X + 0.2 + x * 1.9, y, Z + 4 + s * 0.9, X + 0.2 + x * 1.75, y + 2.5, Z + 4, 0.06, 8);
  g.bar(X - 1.7, y + 2.5, Z + 4, X + 2.1, y + 2.5, Z + 4, 0.07, 8);
  addSeg([X - 0.95, Z - 0.95, X + 0.95, Z - 0.95, y, y + 2], 'fort');
  addSeg([X - 0.95, Z + 0.95, X + 0.95, Z + 0.95, y, y + 2], 'fort');
}

// ---- dieren: konijntjes die weghuppen en vlinders boven het gras
const KONIJN = [],
  VLIN = [];
let konijnen = null,
  vlinders = null,
  schommels = [];
function konijnGeo() {
  const b = new GB();
  b.col([0.27, 0.2, 0.135]).mat(1);
  b.at(-0.03, 0.115, 0, 0, 0, 0.18, 1).add(new T.SphereGeometry(0.115, 12, 9).scale(1.25, 0.95, 0.85));
  b.at(0.13, 0.19, 0).add(new T.SphereGeometry(0.068, 10, 8).scale(1.2, 1, 0.9));
  for (const s of [-1, 1]) {
    b.col([0.24, 0.17, 0.12]);
    b.at(0.1, 0.295, s * 0.03, s * 0.12, 0, 0.28).add(new T.SphereGeometry(0.03, 7, 7).scale(0.55, 2.5, 0.8));
    b.col([0.42, 0.26, 0.22]);
    b.at(0.108, 0.29, s * 0.031, s * 0.12, 0, 0.28).add(new T.SphereGeometry(0.02, 6, 6).scale(0.8, 2.6, 0.8));
    b.col([0.27, 0.2, 0.135]);
    b.at(-0.1, 0.06, s * 0.07).add(new T.SphereGeometry(0.06, 8, 6).scale(1.5, 0.9, 0.7));
    b.at(0.09, 0.03, s * 0.04).add(new T.SphereGeometry(0.026, 6, 5).scale(1.6, 0.9, 0.9));
    b.col([0.01, 0.01, 0.01]).mat(0.1);
    b.at(0.165, 0.205, s * 0.052).sph(0.011, 6, 5);
    b.mat(1);
  }
  b.col([0.75, 0.73, 0.69]);
  b.at(-0.175, 0.13, 0).sph(0.04, 8, 6);
  return b.build();
}
function vlinderGeo() {
  const p = [],
    n = [],
    ix = [];
  for (const s of [-1, 1])
    for (const [a, l, w] of [
      [0.5, 0.055, 0.035],
      [-0.7, 0.04, 0.032],
    ]) {
      const i = p.length / 3,
        c = Math.cos(a),
        d = Math.sin(a);
      p.push(
        0,
        0,
        0,
        d * l * 0.5 + 0.018,
        0,
        s * (c * l * 0.5),
        d * l,
        0,
        s * c * l,
        d * l * 0.5 - 0.018,
        0,
        s * (c * l * 0.9)
      );
      for (let k = 0; k < 4; k++) n.push(0, 1, 0);
      ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setIndex(ix);
  return g;
}
function dieren(sc) {
  konijnen = new Veel(konijnGeo(), propMat(), 9);
  sc.add(konijnen);
  [
    [1052, -1021],
    [1055, -1014],
    [1080, -1036],
    [1086, -1018],
    [1090, -1032],
    [1058, -1034],
    [1096, -1150],
    [1090, -1160],
    [1099, -1015],
  ].forEach(([x, z], i) => KONIJN.push({ x, z, x0: x, z0: z, h: i * 2.1, t: hash2(i, 4) * 3, sp: 0, u: 1, L: 0.3 }));
  vlinders = new Veel(
    vlinderGeo(),
    patch(new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide }), {
      key: 'vlinder',
      vBegin: 'transformed.y+=abs(position.z)*sin(uTime*17.+float(gl_InstanceID)*1.7)*1.1;',
    }),
    16,
    { kleur: true }
  );
  vlinders.castShadow = false;
  sc.add(vlinders);
  const K = [
    [0.85, 0.82, 0.7],
    [0.8, 0.33, 0.05],
    [0.85, 0.68, 0.08],
    [0.2, 0.33, 0.72],
    [0.6, 0.12, 0.05],
  ];
  for (let i = 0; i < 16; i++) {
    VLIN.push({ x0: 1057 + hash2(i, 1) * 34, z0: -1036 + hash2(i, 2) * 28, f: hash2(i, 3) * 40 });
    vlinders.K.set(K[i % 5], i * 3);
  }
}
function stapDieren(dt, pl) {
  KONIJN.forEach((k, i) => {
    const dx = k.x - pl.x,
      dz = k.z - pl.z,
      d = Math.hypot(dx, dz),
      bang = d < 7;
    if (k.u >= 1) {
      k.t -= dt * (bang ? 12 : 1);
      if (k.t <= 0) {
        const thuis = Math.hypot(k.x0 - k.x, k.z0 - k.z),
          h = bang
            ? Math.atan2(-dz, dx) + (Math.random() - 0.5) * 0.9
            : thuis > 7
              ? Math.atan2(-(k.z0 - k.z), k.x0 - k.x)
              : k.h + (Math.random() - 0.5) * 2.4,
          L = bang ? 0.95 : 0.32;
        const nx = k.x + Math.cos(h) * L,
          nz = k.z - Math.sin(h) * L,
          q = ground(nx, nz);
        if (q.c === 10 || q.c === 13) {
          k.h = h;
          k.ax = k.x;
          k.az = k.z;
          k.bx = nx;
          k.bz = nz;
          k.L = L;
          k.u = 0;
        } else k.h += 1.3;
        k.t = bang ? 0.04 : Math.random() < 0.3 ? 0.12 : 1 + Math.random() * 4;
      }
    } else {
      k.u = Math.min(1, k.u + dt / (k.L > 0.5 ? 0.24 : 0.3));
      k.x = lerp(k.ax, k.bx, k.u);
      k.z = lerp(k.az, k.bz, k.u);
    }
    const s = Math.sin(k.u * PI);
    konijnen.zet(
      i,
      k.x,
      ground(k.x, k.z).h + s * k.L * 0.34,
      k.z,
      k.h,
      1,
      1 + s * 0.12 + (k.u >= 1 ? Math.sin(G.t * 3 + i) * 0.012 : 0)
    );
  });
  konijnen.klaar(KONIJN.length);
  const aan = G.night < 0.5 && !(U.uWet.value > 0.4);
  VLIN.forEach((v, i) => {
    const t = G.t * 0.35 + v.f,
      x = v.x0 + Math.sin(t) * 2.6 + Math.sin(t * 2.7) * 0.9,
      z = v.z0 + Math.cos(t * 1.13) * 2.6 + Math.sin(t * 3.1) * 0.8;
    vlinders.zet(
      i,
      x,
      ground(x, z).h + 0.75 + 0.35 * Math.sin(t * 5.3) + 0.3 * Math.sin(t * 1.9),
      z,
      Math.atan2(-(Math.cos(t + 0.1) - Math.cos(t)), Math.sin(t + 0.1) - Math.sin(t)),
      1.5
    );
  });
  vlinders.klaar(aan ? VLIN.length : 0);
}

/** gemetselde keermuren van het plateau en de kade, in de lijn van de kaart */
const KADE = [
  [
    [1036.4, -1080],
    [1033.55, -1080.55],
    [1028.1, -1081.68],
    [1026.93, -1083.15],
    [1026.61, -1089.71],
    [1027.79, -1091.21],
    [1036.1, -1092.68],
  ],
  [
    [1037.32, -1068.05],
    [1038.66, -1079.6],
  ],
  [
    [1038.56, -1094],
    [1036.28, -1105.5],
  ],
];
function kade(b, g) {
  for (const [n, L] of KADE.entries())
    for (let i = 0; i + 1 < L.length; i++) {
      const [p, q] = n ? [L[i + 1], L[i]] : [L[i], L[i + 1]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        tx = (q[0] - p[0]) / l,
        tz = (q[1] - p[1]) / l,
        ry = Math.atan2(-tz, tx),
        y1 = n ? 2.55 : 2.3,
        x = (p[0] + q[0]) / 2 - tz * -0.42,
        z = (p[1] + q[1]) / 2 + tx * -0.42;
      b.col(STEEN).mat(0.93, 2);
      b.at(x, y1 / 2 - 0.7, z, 0, ry).box(l + 0.5, y1 + 1.4, 1);
      g.col(KALK).mat(0.9);
      g.at(x, y1 + 0.05, z, 0, ry).box(l + 0.62, 0.11, 1.12);
      addSeg([p[0], p[1], q[0], q[1], -1.5, y1 + 0.4], 'fort');
    }
}

let klaar = false,
  zaal = null;
export function bouwFort(sc) {
  bij(
    1066,
    -1075,
    function* () {
      G.t ??= 0;
      const { A, DEUR } = wachthuis(sc);
      yield;
      zaal = restaurant(sc, A, DEUR);
      yield;
      const { g, luik } = fortwachter(sc);
      yield;
      brug(g);
      const b = new GB();
      kade(b, g);
      remise(sc, b, g, [1119.39, -1184.54], [1121.37, -1173.44], 7.7, 'B');
      yield;
      remise(sc, b, g, [1103.5, -1005.95], [1101.2, -995.46], 7.3, 'E', true);
      yield;
      remise(sc, b, g, [1080.94, -979.48], [1070.28, -988.23], 7.2, 'C');
      yield;
      // terras van Céline op het grind en op het plateau boven de gracht
      const TER = [];
      const tafel = (x, z, h) => {
          const y = ground(x, z, 5).h;
          g.col([0.1, 0.1, 0.1]).mat(0.5, 0.5);
          g.at(x, y + 0.72, z).cyl(0.4, 0.4, 0.03, 20);
          g.at(x, y + 0.36, z).cyl(0.03, 0.03, 0.72, 8);
          g.at(x, y + 0.02, z).cyl(0.22, 0.24, 0.03, 14);
          for (const s of [1, -1]) {
            const cx = x + Math.sin(h) * s * 0.74,
              cz = z + Math.cos(h) * s * 0.74,
              r = h + (s > 0 ? PI / 2 : -PI / 2),
              c = Math.cos(r),
              d = Math.sin(r);
            g.at(cx, y + 0.44, cz, 0, r).box(0.42, 0.035, 0.42);
            g.at(cx - c * 0.2, y + 0.72, cz + d * 0.2, 0, r, -0.12).box(0.03, 0.46, 0.42);
            for (const [p, q] of [
              [-0.18, -0.18],
              [-0.18, 0.18],
              [0.18, -0.18],
              [0.18, 0.18],
            ])
              g.at(cx + p * c + q * d, y + 0.22, cz - p * d + q * c).box(0.025, 0.44, 0.025);
          }
          g.col([0.85, 0.8, 0.68]).mat(0.5, 0, 0.1);
          g.at(x, y + 0.79, z).cyl(0.035, 0.03, 0.1, 8);
          TER.push([x, y + 0.46, z, h]);
        },
        scherm = (x, z, k) => {
          const y = ground(x, z, 5).h;
          g.col([0.25, 0.16, 0.09]).mat(0.7);
          g.at(x, y + 1.3, z).cyl(0.03, 0.03, 2.6, 8);
          g.col(k).mat(0.9);
          g.at(x, y + 2.45, z).cyl(0.04, 1.5, 0.5, 8, true);
          g.at(x, y + 2.44, z).cyl(0.03, 1.48, 0.48, 8, true);
          g.col([0.3, 0.3, 0.29]).mat(0.9);
          g.at(x, y + 0.06, z).cyl(0.28, 0.3, 0.12, 14);
        };
      for (const [i, [x, z]] of [
        [1051.4, -1069.6],
        [1048.2, -1070.8],
        [1054.6, -1067.8],
        [1050.2, -1066.8],
        [1053.6, -1064.6],
      ].entries())
        tafel(x, z, i * 1.3);
      scherm(1049.7, -1068.8, [0.55, 0.5, 0.42]);
      scherm(1054.9, -1066.1, [0.55, 0.5, 0.42]);
      for (const [i, [x, z]] of [
        [1034.6, -1084.2],
        [1034.6, -1087],
        [1034.6, -1089.8],
        [1031.2, -1084.4],
        [1031.2, -1087],
        [1031.2, -1089.4],
      ].entries())
        tafel(x, z, i % 2 ? 0.3 : 1.2);
      scherm(1032.9, -1085.6, [0.32, 0.035, 0.045]);
      scherm(1032.9, -1088.4, [0.32, 0.035, 0.045]);
      // picknickweide van de Fortwachter
      for (const [x, z, r] of [
        [1056, -1028.4, 0.3],
        [1060.6, -1030.2, -0.2],
        [1079, -1034.5, 0.8],
        [1064.8, -1032.4, 0.1],
      ]) {
        const y = ground(x, z, 30).h,
          c = Math.cos(r),
          s = Math.sin(r),
          op = (u, w) => [x + u * c + w * s, z - u * s + w * c];
        g.col([0.36, 0.24, 0.13]).mat(0.85);
        g.at(x, y + 0.74, z, 0, r).box(1.8, 0.05, 0.72);
        for (const e of [-0.68, 0.68]) {
          const q = op(0, e);
          g.at(q[0], y + 0.45, q[1], 0, r).box(1.8, 0.045, 0.27);
          TER.push([...[op(0, 0)[0], y + 0.46, op(0, 0)[1]], r]);
          TER.pop();
        }
        for (const u of [-0.65, 0.65]) {
          const q = op(u, 0);
          g.at(q[0], y + 0.42, q[1], 0, r).box(0.07, 0.06, 1.5);
          for (const e of [-1, 1]) {
            const p1 = op(u, e * 0.28),
              p2 = op(u, e * 0.62);
            g.bar(p1[0], y + 0.72, p1[1], p2[0], y, p2[1], 0.035);
          }
        }
        addSeg([op(-0.9, 0)[0], op(-0.9, 0)[1], op(0.9, 0)[0], op(0.9, 0)[1], y, y + 0.8], 'fort');
        TER.push([x, y + 0.46, z, r]);
      }
      const m1 = new T.Mesh(b.build(), steenMat(false)),
        m2 = new T.Mesh(g.build(), propMat());
      for (const m of [m1, m2]) {
        m.castShadow = m.receiveShadow = true;
        sc.add(m);
      }
      yield;
      dieren(sc);
      G.opTerras?.('fort', [...TER]);
      const PRAAT = [
        'Proef je dat? Dat is vakmanschap',
        'Bomvrij dineren. Je weet maar nooit',
        'Mijn telefoon heeft hier geen bereik. Heerlijk',
        'Neem jij ook een toetje, of proef je straks van dat van mij?',
      ];
      for (const [x, z, n, k] of G.opFort)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 2 * PI + k;
          if (hash2((x * 9 + i) | 0, (z * 5) | 0) < 0.62)
            seated.push({
              ...outfit(),
              x: x + Math.cos(a) * 0.86,
              y: VLOER + 0.07,
              z: z - Math.sin(a) * 0.86,
              h: a + PI,
              ph: i * 7 + k,
              pose: 3,
              ter: 1,
              L: PRAAT,
            });
        }
      seated.push({
        ...outfit(),
        x: 1043.2,
        y: VLOER,
        z: -1082.3,
        h: PI / 2,
        ph: 3,
        pose: 2,
        act: 'praat',
        L: ['Welkom bij Céline! Zoekt u een tafel?', 'De keuken is open, de poort ook'],
      });
      // schommels
      const [X, Z] = SPEEL,
        y = ground(X, Z, 30).h;
      for (const s of [-0.7, 0.7]) {
        const q = new GB();
        q.col([0.3, 0.3, 0.31]).mat(0.4, 0.7);
        for (const e of [-0.2, 0.2]) q.bar(e, 0, 0, e, -1.95, 0, 0.009, 4);
        q.col([0.05, 0.05, 0.05]).mat(0.8);
        q.at(0, -1.96, 0).box(0.5, 0.04, 0.2);
        const m = new T.Mesh(q.build(), propMat());
        m.position.set(X + 0.2 + s, y + 2.45, Z + 4);
        m.castShadow = true;
        sc.add(m);
        schommels.push(m);
      }
      const KOFFIE = [
          'Koffie van de Fortwachter. De konijnen kijken jaloers',
          'Appeltaart met uitzicht op een gracht van bijna twee eeuwen oud',
          'Verse munt, zo uit de tuin. De slak zat er al niet meer op',
        ],
        KAART = [
          'Vandaag bij Céline: soep, een verrassing en een toetje dat je niet deelt',
          'De kok zegt: laat je verrassen. De muren zijn toch bomvrij',
          'Kaarslicht, een glas wijn en een gewelf van baksteen. Meer heb je niet nodig',
        ];
      let k = 0,
        c = 0;
      things.push(
        {
          x: luik[0],
          z: luik[1],
          r: 2.2,
          txt: () => 'Koffie met appeltaart halen',
          go() {
            sfx.ok?.();
            ui.toast(KOFFIE[k++ % 3]);
          },
        },
        {
          x: 1043.2,
          z: -1084.4,
          y: VLOER,
          r: 1.8,
          txt: () => 'Bestellen bij Céline',
          go() {
            sfx.ok?.();
            ui.toast(KAART[c++ % 3]);
          },
        }
      );
      klaar = true;
    },
    130
  );
}
export function stapFort(dt, pl) {
  G.t = (G.t || 0) + dt;
  if (!klaar) return;
  const d = Math.hypot(pl.x - 1066, pl.z + 1060);
  const bin = pl.x > 1039 && pl.x < 1057.5 && pl.z > -1096 && pl.z < -1076 && pl.y < 5;
  for (const l of lampen) l.visible = d < 60 && (bin || d < 35);
  zaal.visible = d < 120;
  if (d > 160) {
    konijnen.klaar(0);
    vlinders.klaar(0);
    return;
  }
  stapDieren(dt, pl);
  schommels.forEach((m, i) => {
    m.rotation.x = Math.sin(G.t * 1.7 + i * 1.4) * (0.1 + 0.1 * Math.sin(G.t * 0.21 + i));
  });
}
