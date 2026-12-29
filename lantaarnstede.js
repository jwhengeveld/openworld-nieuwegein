// Lantaarnstede: de straat duikt onder het Stadsplein door. Rechts de inrit van de parkeergarage onder het Stadshuis, links
// een glazen pui met de lift, die beneden aan twee kanten opengaat (straat en fietsenstalling De Fietspomp), en daarnaast
// een stalen trap. Op het plein staat boven de lift een geel lifthuisje.
import * as T from 'three';
import { G, addSeg } from '../../engine/kern/core.js';
import { GB, propMat, carColors } from '../../engine/bouw/geo.js';
import { opTegel, straatvlak, straatkleur } from '../../engine/wereld/world.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { kies } from '../../engine/leven/wagens.js';
import { signMesh, bordTex, letters } from '../../engine/bouw/bordtekst.js';
import { Glaslift } from '../../engine/wereld/glaslift.js';
import { bouwFietsenstalling, bouwBetaalautomaat, maakSlagboom } from './garage.js';
import { t as tekst } from './taal/index.js';

const X0 = 70.6,
  X1 = 87.7,
  ZV = -46.6,
  ZA = -24,
  Y0 = 0.93,
  Y1 = 4.8,
  PLAF = 4.15,
  GX = 80.9,
  TX = 94.2; // voorgevel, achterwand, straat, plein, plafond, scheiding garage en stalling, voet van de trap
const STEEN = [0.105, 0.11, 0.115],
  DONKER = [0.17, 0.18, 0.19],
  ZINK = [0.46, 0.48, 0.5],
  GEEL = [0.92, 0.68, 0.03],
  WIT = [0.8, 0.8, 0.78];

// de bestrating hoort bij de tegel en komt en gaat daarmee mee; dit moet dus klaarstaan voor de eerste tegel er is
opTegel.push(t => {
  if (t.ix || t.iy) return;
  const plein = straatkleur(t, 78, -39, 14),
    stoep = straatkleur(t, 90, -50, 5),
    weg = straatkleur(t, 78, -50, 2),
    gras = straatkleur(t, 85, -31, 10),
    v = (x0, x1, z0, z1, h, s) => ({ x0, x1, z0, z1, h, ...s });
  straatvlak(t, [
    v(X0, 83.4, ZV, -39.5, Y1, plein),
    v(86, X1, ZV, -39.5, Y1, plein),
    v(83.4, 86, -43.98, -39.5, Y1, plein),
    v(X0, 77, -39.5, -36, Y1 - 0.07, plein),
    v(84.5, X1, -39.5, -33.4, Y1, plein),
    v(84.5, X1, -33.4, -27.5, Y1 - 0.03, gras),
    v(84.5, X1, -27.5, -12, Y1 - 0.04, plein),
    v(X0, 72.6, -47.6, ZV, Y0, stoep),
    v(72.6, 80.4, -47.6, ZV, Y0 - 0.02, weg),
    v(80.4, TX, -47.6, ZV, Y0, stoep),
    v(X1, TX, ZV, -33.4, Y0, stoep),
  ]);
});

export function bouwLantaarnstede(sc, binnenMat) {
  const b = new GB(),
    blok = (x0, x1, y0, y1, z0, z1) => b.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0);
  // voorgevel van donkere natuursteen in tegels, drie inritten met stalen stijlen en daarnaast de glazen pui
  const steen = (x0, x1, y0, y1, z0, z1) => {
    b.col(STEEN).mat(0.62, 0.05);
    blok(x0, x1, y0, y1, z0, z1);
    b.col([0.09, 0.095, 0.1]).mat(0.8);
    for (let y = y0 + 0.45; y < y1 - 0.1; y += 0.45) blok(x0, x1, y - 0.008, y + 0.008, z0 - 0.004, z0 + 0.02);
    let r = 0;
    for (let y = y0; y < y1 - 0.1; y += 0.45, r++)
      for (let x = x0 + (r % 2 ? 0.45 : 0.9); x < x1 - 0.05; x += 0.9)
        blok(x - 0.007, x + 0.007, y, Math.min(y1, y + 0.45), z0 - 0.004, z0 + 0.02);
  };
  steen(X0 - 0.2, 72.6, 0.4, 3.6, ZV - 0.2, ZV + 0.2);
  steen(80.4, 81.5, 0.4, 3.6, ZV - 0.2, ZV + 0.2);
  steen(87.2, X1 + 0.25, 0.4, 3.6, ZV - 0.2, ZV + 0.2);
  steen(X0 - 0.2, X1 + 0.25, 3.6, 4.8, ZV - 0.22, ZV + 0.2);
  b.col(STEEN).mat(0.7);
  blok(X1, X1 + 0.25, 0.4, 4.8, ZV, -33.4);
  b.col([0.1, 0.105, 0.11]).mat(0.5, 0.4);
  blok(X0 - 0.3, X1 + 0.32, 4.8, 4.92, ZV - 0.3, ZV + 0.3);
  for (const x of [75.2, 77.8]) blok(x - 0.16, x + 0.16, Y0, 3.6, ZV - 0.25, ZV + 0.25);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 8; i++) {
      b.col(i % 2 ? [0.75, 0.03, 0.03] : [0.9, 0.9, 0.9]).mat(0.5);
      b.at(72.6 + k * 2.6 + 0.3 + i * 0.285, 3.25, ZV - 0.3).box(0.285, 0.14, 0.05);
    }
  // balustrade van schuine donkere lamellen langs de straat, stalen hek met gaas aan de kant van de trap
  b.col([0.055, 0.06, 0.065]).mat(0.45, 0.5);
  for (let x = X0; x < X1 + 0.2; x += 0.16) b.at(x, 5.42, ZV, 0, 0.5, 0.05).box(0.02, 1, 0.13);
  blok(X0 - 0.1, X1 + 0.2, 5.9, 5.96, ZV - 0.05, ZV + 0.05);
  addSeg([X0, ZV, X1 + 0.1, ZV, 4.2, 6], 'lantaarnstede');
  const LT = 90.6,
    ZD = -45,
    ZL = -52,
    n = 23,
    buis = (x0, y0, z0, x1, y1, z1) => b.bar(x0, y0, z0, x1, y1, z1, 0.03); // de trap: buitenkant, einde van het bordes, onderste tree
  const gaas = (x0, y0, z0, x1, y1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      m = Math.max(1, Math.round(L / 1.6));
    b.col(ZINK).mat(0.42, 0.7);
    buis(x0, y0 + 1.05, z0, x1, y1 + 1.05, z1);
    buis(x0, y0 + 0.1, z0, x1, y1 + 0.1, z1);
    for (let i = 0; i <= m; i++) {
      const u = i / m,
        x = x0 + (x1 - x0) * u,
        y = y0 + (y1 - y0) * u,
        z = z0 + (z1 - z0) * u;
      b.at(x, y + 0.53, z).box(0.05, 1.06, 0.05);
    }
    const q = Math.round(L / 0.14);
    for (let i = 1; i < q; i++)
      for (const s of [-1, 1]) {
        const u = i / q,
          w = Math.min(1, Math.max(0, u + (s * 0.5) / L));
        b.bar(
          x0 + (x1 - x0) * u,
          y0 + (y1 - y0) * u + 0.12,
          z0 + (z1 - z0) * u,
          x0 + (x1 - x0) * w,
          y0 + (y1 - y0) * w + 1.02,
          z0 + (z1 - z0) * w,
          0.0035,
          3
        );
      }
    addSeg([x0, z0, x1, z1, Math.min(y0, y1) - 0.5, Math.max(y0, y1) + 1.1], 'lantaarnstede');
  };
  gaas(X1 + 0.1, Y1, -37.55, X1 + 0.1, Y1, -33.4);
  gaas(X1 + 0.1, Y1, ZD, X1 + 0.1, Y1, -40.75);
  gaas(LT, Y1, -37.6, LT, Y1, ZD);
  gaas(X1 + 0.15, Y1, -37.55, LT, Y1, -37.55);
  gaas(X1 + 0.35, Y1, ZD, X1 + 0.35, Y0, ZL);
  gaas(LT, Y1, ZD, LT, Y0, ZL);
  b.col([0.36, 0.37, 0.38]).mat(0.5, 0.6);
  blok(X1 + 0.2, LT + 0.06, Y1 - 0.12, Y1, ZD, -37.5);
  for (let i = 0; i < n; i++) {
    const h = Y1 - ((Y1 - Y0) * (i + 0.5)) / n,
      z = ZD + ((ZL - ZD) * (i + 0.5)) / n;
    b.at((X1 + 0.35 + LT) / 2, h - 0.02, z).box(LT - X1 - 0.4, 0.04, 0.33);
  }
  b.col(ZINK).mat(0.42, 0.7);
  for (const x of [X1 + 0.32, LT + 0.03]) {
    b.bar(x, Y1 - 0.12, ZD, x, Y0 + 0.04, ZL, 0.12, 4);
    for (const z of [-38, ZD + 0.1]) b.at(x, (Y0 + Y1) / 2, z).box(0.16, Y1 - Y0 - 0.1, 0.16);
  }
  b.col([0.93, 0.75, 0.1]).mat(0.6);
  for (const i of [0, n - 1])
    b.at((X1 + 0.35 + LT) / 2, Y1 - ((Y1 - Y0) * (i + 0.5)) / n + 0.005, ZD + ((ZL - ZD) * (i + 0.95)) / n).box(
      LT - X1 - 0.45,
      0.01,
      0.05
    );
  // glaspui met links de deur van de stalling en in het midden de lift; rode bloembakken op het plein
  b.col([0.1, 0.11, 0.12]).mat(0.4, 0.6);
  for (const x of [81.55, 83.2, 86.2, 87.15]) b.at(x, 2.27, ZV - 0.1).box(0.09, 2.7, 0.1);
  b.at(84.35, 3.28, ZV - 0.1).box(5.7, 0.1, 0.1);
  for (const x of [73.4, 76.2, 79]) {
    b.col([0.42, 0.05, 0.04]).mat(0.55);
    b.at(x, 5.15, -45.1).rbox(1.15, 0.72, 1.15, 0.06);
    b.col([0.05, 0.035, 0.02]).mat(1);
    b.at(x, 5.5, -45.1).box(1, 0.04, 1);
    b.col([0.1, 0.2, 0.05]).mat(0.9);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 0.08 + (i % 7) * 0.055;
      b.blad([x + Math.cos(a) * r, 5.5, -45.1 + Math.sin(a) * r], a, 1.15 - r, 0.55 + (i % 5) * 0.09, 0.1);
    }
    addSeg([x - 0.55, -45.1, x + 0.55, -45.1, 4.8, 5.5], 'lantaarnstede');
  }
  const buiten = new T.Mesh(b.build(), propMat());
  buiten.castShadow = buiten.receiveShadow = true;
  sc.add(buiten);
  const ruit = new T.MeshStandardMaterial({
      color: 0xaedbf0,
      transparent: true,
      opacity: 0.22,
      roughness: 0.05,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    glas = (x0, x1, y0, y1, z, dw) => {
      const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), ruit);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      if (dw) {
        m.rotation.y = Math.PI / 2;
        m.position.set(z, (y0 + y1) / 2, (x0 + x1) / 2);
      }
      sc.add(m);
    };
  glas(86.2, 87.15, 1, 3.25, ZV - 0.1);
  glas(81.55, 87.15, 3.3, 3.6, ZV - 0.1);
  glas(ZV, ZA, Y0, PLAF, GX, 1);

  // binnen: vloer, plafond, wanden, kolommen, vakken en licht
  const d = new GB(),
    vak = (x0, x1, y0, y1, z0, z1) => d.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0);
  d.col([0.12, 0.125, 0.135]).mat(0.6, 0.05);
  vak(X0, GX, Y0 - 0.2, Y0, ZV, ZA);
  d.col([0.3, 0.31, 0.31]);
  vak(GX, X1, Y0 - 0.2, Y0 + 0.005, ZV, ZA);
  d.col([0.26, 0.27, 0.28]).mat(0.9);
  vak(X0, 83.3, PLAF, PLAF + 0.3, ZV + 0.2, ZA);
  vak(86.1, X1, PLAF, PLAF + 0.3, ZV + 0.2, ZA);
  vak(83.3, 86.1, PLAF, PLAF + 0.3, ZV + 2.75, ZA);
  d.col(WIT).mat(0.85);
  vak(X0 - 0.1, X0 + 0.05, Y0, PLAF, ZV, ZA);
  vak(X0, X1, Y0, PLAF, ZA - 0.05, ZA + 0.1);
  vak(X1 - 0.05, X1 + 0.1, Y0, PLAF, ZV, ZA);
  d.col([0.05, 0.24, 0.58]).mat(0.7);
  vak(X0 + 0.05, X0 + 0.07, Y0, Y0 + 1.1, ZV, ZA);
  vak(X0, GX, Y0, Y0 + 1.1, ZA - 0.07, ZA - 0.05);
  d.col(DONKER).mat(0.5, 0.4);
  for (let z = ZV; z <= ZA; z += 2.26) d.at(GX, (Y0 + PLAF) / 2, z).box(0.07, PLAF - Y0, 0.07);
  d.at(GX, Y0 + 1.05, (ZV + ZA) / 2).box(0.05, 0.06, ZA - ZV);
  d.col([1, 0.97, 0.9]).mat(0.2, 0, 2.6);
  for (const x of [74, 78.6, 84.2]) for (let z = -44; z < -25; z += 4.4) d.at(x, PLAF - 0.05, z).box(0.18, 0.06, 2.4);
  d.col([0.9, 0.9, 0.88]).mat(0.6);
  const vakken = [];
  for (let i = 0; i <= 6; i++) {
    const z = -41.5 + i * 2.6;
    d.at(X0 + 2.6, Y0 + 0.008, z).box(4.9, 0.012, 0.1);
    if (i < 6) vakken.push([X0 + 2.5, z + 1.3]);
  }
  d.col(GEEL);
  for (const z of [-43, -36, -29]) {
    d.at(78.3, Y0 + 0.008, z).box(0.16, 0.012, 1.6);
    d.at(78.05, Y0 + 0.008, z + 0.75, 0, 0.7).box(0.14, 0.012, 0.7);
    d.at(78.55, Y0 + 0.008, z + 0.75, 0, -0.7).box(0.14, 0.012, 0.7);
  }
  const binnen = new T.Mesh(d.build(), binnenMat);
  sc.add(binnen);
  vakken.forEach(([x, z], i) => {
    if (i !== 1 && i !== 4) {
      const type = kies((i * 0.37) % 1);
      cars.add(
        makeCar({
          type,
          col: carColors[(i * 5) % carColors.length],
          x,
          y: Y0,
          z,
          h: i % 3 ? 0 : Math.PI,
          state: 'park',
          home: true,
          id: ((i * 0.193) % 0.95) + 0.02,
        })
      );
    }
  });

  // borden
  const zet = (m, x, y, z, r = 0) => {
    m.position.set(x, y, z);
    m.rotation.y = r;
    sc.add(m);
  };
  letters(sc, 'PARKEREN STADSHUIS', 76.5, 4.18, ZV - 0.25, 6.6, 0.62);
  zet(
    signMesh(
      bordTex('#16181a', '#ffffff', [['De Fietspomp   fietsenstalling', 78, 700, 74]], 1024, 128),
      4.4,
      0.5,
      0.5
    ),
    84.3,
    3.9,
    ZV - 0.24,
    Math.PI
  );
  maakSlagboom(sc, 72.9, Y0, -44.9, 0, 1);
  bouwBetaalautomaat(sc, 79.9, Y0, -25.2, Math.PI, 'Stadshuis');
  bouwFietsenstalling(sc, {
    x: 84.2,
    z: -34.4,
    y: Y0,
    w: 15,
    d: 5.6,
    rotY: Math.PI / 2,
    titel: 'De Fietspomp',
    sub: 'Gratis fietsenstalling',
    bikes: 20,
  });
  new Glaslift(sc, {
    x: 84.7,
    z: ZV + 1.32,
    huis: GEEL,
    lagen: [
      {
        y: Y0,
        get naam() {
          return tekst('stede.laag');
        },
        namen: {
          '-1': 'Lantaarnstede',
          get 1() {
            return tekst('stede.stalling');
          },
        },
        kort: '0',
        kanten: [-1, 1],
      },
      {
        y: Y1,
        get naam() {
          return tekst('stede.plein');
        },
        namen: { 1: 'Stadsplein' },
        kort: '1',
        kanten: [1],
      },
    ],
  });

  // waar je kunt lopen, en waar niet
  const zij = (x0, z0, x1, z1, y0 = 0.4, y1 = PLAF + 0.5) => addSeg([x0, z0, x1, z1, y0, y1], 'lantaarnstede');
  zij(X0, ZV, 72.6, ZV);
  zij(80.4, ZV, 81.6, ZV);
  zij(83.2, ZV, 83.4, ZV);
  zij(86, ZV, X1, ZV);
  zij(X0, ZV, X0, ZA);
  zij(X0, ZA, X1, ZA);
  zij(X1, ZV, X1, ZA);
  zij(GX, ZV, GX, ZA);
  zij(X1 + 0.1, ZV, X1 + 0.1, -33.4, 0.4, 4.2);
  G.plats.push(
    { x: (X0 + TX) / 2, z: -40.5, c: 1, s: 0, l: (TX - X0) / 2, w: 7.1, h: Y0, max: 2.9, cl: 5 },
    { x: (X0 + X1) / 2, z: (ZA - 33.4) / 2, c: 1, s: 0, l: (X1 - X0) / 2, w: (ZA + 33.4) / 2, h: Y0, max: 2.9, cl: 1 },
    { x: (X0 + X1) / 2, z: (ZV - 39.5) / 2, c: 1, s: 0, l: (X1 - X0) / 2 + 0.2, w: (-39.5 - ZV) / 2, h: Y1, cl: 14 },
    { x: 86.1, z: -27, c: 1, s: 0, l: 1.75, w: 15, h: Y1, cl: 14 },
    { x: (X1 + LT) / 2, z: (ZD - 37.5) / 2, c: 1, s: 0, l: (LT - X1) / 2, w: (-37.5 - ZD) / 2, h: Y1, cl: 14 },
    {
      x: (X1 + 0.35 + LT) / 2,
      z: (ZD + ZL) / 2,
      c: 0,
      s: -1,
      l: (ZD - ZL) / 2,
      w: (LT - X1 - 0.35) / 2,
      h: Y1,
      sl: Y0 - Y1,
      cl: 14,
    }
  );
}
