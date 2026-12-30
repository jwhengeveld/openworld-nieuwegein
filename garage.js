// Parkeergarage P1 Cityplaza (ondergronds, 2 inritten met slagbomen, 4 kleurzones, betaalautomaten,
// 36 geparkeerde auto's, doorloop naar Dirk/Pets Place/Koepelhal-lift), werkende 2e glazen lift naar Markt,
// en de overdekte fietsenstallingen Cityplaza Zuid & De Fietspomp (Lantaarnstede).
import * as T from 'three';
import { G, patch, addSeg, clamp, lerp, ground } from '../../engine/kern/core.js';
import { GB, propMat, carColors } from '../../engine/bouw/geo.js';
import { poles } from '../../engine/wereld/props.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { kies } from '../../engine/leven/wagens.js';
import { things } from '../../engine/leven/life.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { inSpiegel } from '../../engine/beeld/spiegel.js';
import { signMesh, bordTex } from '../../engine/bouw/bordtekst.js';
import { Glaslift, beeldGlasliften } from '../../engine/wereld/glaslift.js';
import { t as tekst } from './taal/index.js';

const Y_GAR = -1.55,
  Y_CEIL = 2.25,
  Y_MARKT = 2.75,
  PI = Math.PI;
const GX0 = -266,
  GX1 = -108,
  GZ0 = -112,
  GZ1 = -18;
const L2X = -175,
  L2Z = -72; // 2e glazen lift: P1 Garage <-> Markt / Cityplaza Zuid

export const garageInfo = {
  parkedCars: 0,
  bikesAdded: 0,
  ramps: [
    { naam: 'P1 Cityplaza (Schakelstede)', x: -125, z: -8, entryZ: 2 },
    { naam: 'P1 Cityplaza West (Weverstede)', x: -258, z: -7.5, entryZ: 3 },
  ],
  lift2: { x: L2X, z: L2Z, floor: -1, y: Y_GAR },
  fietsenstallingen: [{ naam: 'Fietsenstalling Cityplaza Zuid', x: -111, z: -2.0, y: 0.96 }],
};

let garageMat = null,
  barrierPivots = [];

export function maakSlagboom(sc, x, y, z, rotY, openDir = 1) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // behuizing
  const box = new GB().mat(0.4, 0.35).col([0.06, 0.3, 0.68]).at(0, 0.52, 0).box(0.34, 1.04, 0.34);
  box.col([0.14, 0.15, 0.16]).at(0, 1.07, 0).box(0.38, 0.06, 0.38);
  const base = new T.Mesh(box.build(), propMat());
  base.castShadow = true;
  g.add(base);
  // scharnierende rood-witte arm
  const piv = new T.Group();
  piv.position.set(0, 0.92, 0);
  const arm = new GB().mat(0.35, 0.1);
  for (let i = 0; i < 8; i++) {
    arm
      .col(i & 1 ? [0.92, 0.92, 0.92] : [0.86, 0.06, 0.04])
      .at(openDir * (0.22 + i * 0.36), 0, 0)
      .box(0.36, 0.085, 0.045);
  }
  arm
    .col([1, 0.15, 0.1])
    .mat(0.2, 0, 2.2)
    .at(openDir * 1.6, 0.05, 0)
    .box(0.24, 0.03, 0.05);
  piv.add(new T.Mesh(arm.build(), propMat()));
  g.add(piv);
  sc.add(g);
  barrierPivots.push({ piv, x, z, y, open: 0, openDir, ding: false });
}

function bouwKiosk(sc, x, y, z, rotY) {
  const b = new GB().mat(0.38, 0.35).col([0.12, 0.16, 0.22]).at(0, 0.65, 0).box(0.52, 1.3, 0.42);
  b.col([0.04, 0.48, 0.88]).mat(0.25, 0, 1.1).at(0, 0.96, 0.215).box(0.34, 0.22, 0.01);
  b.col([0.1, 0.85, 0.36]).mat(0.25, 0, 1.4).at(0, 0.68, 0.215).box(0.22, 0.08, 0.01);
  const m = new T.Mesh(b.build(), propMat());
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  sc.add(m);
}

export function bouwBetaalautomaat(sc, x, y, z, rotY, naam) {
  const b = new GB().mat(0.38, 0.3).col([0.05, 0.28, 0.66]).at(0, 0.85, 0).box(0.68, 1.7, 0.46);
  b.col([0.92, 0.94, 0.96]).at(0, 1.56, 0.235).box(0.62, 0.22, 0.02);
  b.col([0.06, 0.18, 0.36]).mat(0.2, 0, 1.4).at(0, 1.16, 0.235).box(0.44, 0.3, 0.015);
  b.col([0.75, 0.78, 0.82]).mat(0.4, 0.8).at(0, 0.78, 0.24).box(0.48, 0.12, 0.03);
  const m = new T.Mesh(b.build(), garageMat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  sc.add(m);
  poles.add({ x, z, y, r: 0.42 });
  things.push({
    x: x + Math.sin(rotY) * 0.9,
    z: z + Math.cos(rotY) * 0.9,
    y,
    r: 2.0,
    txt: () => tekst('garage.betaal', { naam: typeof naam === 'function' ? naam() : naam }),
    go() {
      sfx.ok?.();
      ui.toast(tekst('garage.herkend'), 'park');
    },
  });
}

function bouwParkeergarage(sc) {
  const b = new GB();
  // --- vloer (strak donker gevlinderd beton zodat witte vakken, gele pijlen & kleurzones knallen)
  b.col([0.11, 0.12, 0.13])
    .mat(0.62, 0.05)
    .at((GX0 + GX1) / 2, Y_GAR - 0.08, (GZ0 + GZ1) / 2)
    .box(GX1 - GX0, 0.16, GZ1 - GZ0);
  // rijbanen (donker asfaltachtig beton op z=-95, -65, -35)
  b.col([0.075, 0.082, 0.092]).mat(0.52, 0.04);
  for (const az of [-95, -65, -35]) b.at((GX0 + GX1) / 2, Y_GAR + 0.005, az).box(GX1 - GX0 - 4, 0.01, 7.6);
  // plafondplaat (gat van 2.8 x 2.8 rond Lift 2 op x=-175, z=-72; onderkant beton, bovenkant sluit aan op Markt 2.75 m)
  const ceilSlab = (x0, x1, z0, z1) => {
    const w = x1 - x0,
      d = z1 - z0;
    if (w < 0.1 || d < 0.1) return;
    b.col([0.2, 0.21, 0.23])
      .mat(0.88, 0)
      .at((x0 + x1) / 2, Y_CEIL + 0.12, (z0 + z1) / 2)
      .box(w, 0.24, d);
    b.col([0.32, 0.32, 0.31])
      .mat(0.82, 0)
      .at((x0 + x1) / 2, Y_CEIL + 0.27, (z0 + z1) / 2)
      .box(w, 0.06, d); // blijft onder het plein en de winkelvloer (2,75 m): op gelijke hoogte schemert het beton door de tegels heen
  };
  const h0 = L2X - 1.4,
    h1 = L2X + 1.4,
    k0 = L2Z - 1.4,
    k1 = L2Z + 1.4;
  ceilSlab(GX0, GX1, GZ0, k0);
  ceilSlab(GX0, GX1, k1, GZ1);
  ceilSlab(GX0, h0, k0, k1);
  ceilSlab(h1, GX1, k0, k1);
  // plafondbalken voor realistisch betonritme
  b.col([0.28, 0.29, 0.31]).mat(0.88, 0);
  for (let x = GX0 + 10; x < GX1; x += 12) {
    if (Math.abs(x - L2X) < 3.0) continue;
    b.at(x, Y_CEIL - 0.16, (GZ0 + GZ1) / 2).box(0.48, 0.32, GZ1 - GZ0);
  }
  // felle lineaire TL LED-bakken langs de rijbanen
  b.col([1, 0.98, 0.92]).mat(0.2, 0, 2.5);
  for (const az of [-95, -65, -35]) {
    for (let x = GX0 + 8; x < GX1 - 4; x += 10) {
      if (Math.abs(x - L2X) < 2.2 && Math.abs(az - L2Z) < 2.2) continue;
      b.at(x, Y_CEIL - 0.03, az).box(3.2, 0.05, 0.2);
    }
  }
  // omtrek-muren (openingen: P1 Schakelstede x=-129.5..-120.5, P1 Weverstede West x=-262..-254, kelderpassage x=-188..-180)
  const wall = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      w = Math.abs(x1 - x0) || 0.38,
      d = Math.abs(z1 - z0) || 0.38;
    b.col([0.38, 0.39, 0.41])
      .mat(0.85, 0)
      .at(cx, (Y_GAR + Y_CEIL) / 2, cz)
      .box(w, Y_CEIL - Y_GAR, d);
    // gele/zwarte stootband onderaan muur
    b.col([0.78, 0.62, 0.06])
      .mat(0.6, 0)
      .at(cx, Y_GAR + 0.55, cz)
      .box(w + (w < 1 ? 0.04 : 0), 0.24, d + (d < 1 ? 0.04 : 0));
    addSeg([x0, z0, x1, z1, Y_GAR - 0.2, Y_CEIL + 0.2], 'garage');
  };
  wall(GX0, GZ0, GX0, GZ1); // west
  wall(GX1, GZ0, GX1, GZ1); // oost
  wall(GX0, GZ1, -262, GZ1); // zuid uiterst links
  wall(-254, GZ1, -129.5, GZ1); // zuid midden
  wall(-120.5, GZ1, GX1, GZ1); // zuid rechts van Schakelstede-inrit
  wall(GX0, GZ0, -188, GZ0); // noord links van kelder
  wall(-180, GZ0, GX1, GZ0); // noord rechts van kelder (gesloten, geen Ringstede-inrit)

  // 4 kleurgecodeerde zones (A blauw, B groen, C oranje, D rood) met kolommen & stootbanden
  const ZONES = [
    { x0: -262, x1: -222, col: [0.04, 0.34, 0.82], naam: 'A' },
    { x0: -222, x1: -182, col: [0.08, 0.52, 0.26], naam: 'B' },
    { x0: -182, x1: -144, col: [0.9, 0.35, 0.04], naam: 'C' },
    { x0: -144, x1: -108, col: [0.76, 0.12, 0.12], naam: 'D' },
  ];
  const zoneCol = x => (ZONES.find(z => x >= z.x0 && x < z.x1) || ZONES[3]).col;
  for (let x = -250; x <= -118; x += 13) {
    if (Math.abs(x - L2X) < 4.5 || Math.abs(x + 184) < 4.0) continue;
    for (const pz of [-103, -80, -50, -27]) {
      const zc = zoneCol(x);
      b.col([0.46, 0.47, 0.49])
        .mat(0.78, 0)
        .at(x, (Y_GAR + Y_CEIL) / 2, pz)
        .box(0.56, Y_CEIL - Y_GAR, 0.56);
      b.col(zc)
        .mat(0.45, 0.05)
        .at(x, Y_GAR + 1.55, pz)
        .box(0.58, 1.35, 0.58);
      b.col([0.86, 0.7, 0.05])
        .mat(0.5, 0)
        .at(x, Y_GAR + 0.45, pz)
        .box(0.59, 0.32, 0.59);
      b.col([0.06, 0.06, 0.06])
        .mat(0.5, 0)
        .at(x, Y_GAR + 0.22, pz)
        .box(0.595, 0.14, 0.595);
      poles.add({ x, z: pz, y: Y_GAR, r: 0.42 });
    }
  }

  // witte parkeervakbelijning + gele pijlen + zebrapaden naar liften
  b.col([0.82, 0.83, 0.82]).mat(0.72, 0);
  const bayRows = [
    [-109.5, -101.5, -1],
    [-88.5, -80.5, 1],
    [-79.5, -71.5, -1],
    [-58.5, -50.5, 1],
    [-49.5, -41.5, -1],
    [-28.5, -20.5, 1],
  ];
  const freeBays = [];
  for (let rIdx = 0; rIdx < bayRows.length; rIdx++) {
    const [zA, zB] = bayRows[rIdx],
      zm = (zA + zB) / 2,
      zLen = Math.abs(zB - zA);
    for (let x = -256; x <= -120; x += 2.75) {
      if (Math.abs(x - L2X) < 5.5 || Math.abs(x + 184) < 5.0 || Math.abs(x + 112) < 6.0) continue;
      b.at(x, Y_GAR + 0.012, zm).box(0.09, 0.01, 5.2);
      if (x + 2.75 <= -120 && Math.abs(x + 1.375 - L2X) >= 5.5 && Math.abs(x + 1.375 + 184) >= 5.0) {
        freeBays.push({ x: x + 1.375, z: zm, h: zA < -60 ? PI / 2 : -PI / 2, row: rIdx });
      }
    }
  }
  // gele richtingpijlen over de rijbanen
  b.col([0.88, 0.72, 0.06]).mat(0.6, 0);
  for (const az of [-95, -65, -35]) {
    for (let x = -246; x <= -124; x += 22) {
      b.at(x, Y_GAR + 0.014, az).box(3.0, 0.01, 0.26);
      b.at(x + 1.6, Y_GAR + 0.014, az - 0.45, 0, 0.78, 0).box(1.3, 0.01, 0.24);
      b.at(x + 1.6, Y_GAR + 0.014, az + 0.45, 0, -0.78, 0).box(1.3, 0.01, 0.24);
    }
  }
  // zebrapad richting Lift 1 (Dirk / Koepelhal) en Lift 2 (Markt)
  b.col([0.88, 0.89, 0.88]).mat(0.65, 0);
  for (let i = -2; i <= 2; i++) {
    b.at(-184 + i * 0.9, Y_GAR + 0.015, -108).box(0.48, 0.01, 2.8);
    b.at(L2X + i * 0.9, Y_GAR + 0.015, -68).box(0.48, 0.01, 2.8);
  }

  // groene/rode bezettings-LED's boven parkeerrijen + ~36 echte geparkeerde auto's
  let spawned = 0;
  freeBays.forEach((bay, i) => {
    const busy = (i % 3 === 1 || i % 7 === 0) && spawned < 38;
    b.col(busy ? [0.95, 0.08, 0.06] : [0.06, 0.92, 0.24])
      .mat(0.2, 0, 2.6)
      .at(bay.x, Y_CEIL - 0.06, bay.z)
      .box(0.16, 0.06, 0.16);
    if (busy) {
      const type = kies((i * 0.37) % 1);
      const col = carColors[(i * 5) % carColors.length];
      cars.add(
        makeCar({
          type,
          col,
          x: bay.x,
          y: Y_GAR,
          z: bay.z,
          h: bay.h,
          state: 'park',
          home: true,
          id: ((i * 0.193) % 0.95) + 0.02,
        })
      );
      spawned++;
    }
  });
  garageInfo.parkedCars = spawned;

  // --- Inrit 1: P1 Cityplaza aan Schakelstede (x=-125, z=+2 -> -18)
  const yS = ground(-125, 2, 1.8).h || 0.96;
  const r1Len = Math.hypot(20, yS - Y_GAR),
    r1Ang = Math.atan2(yS - Y_GAR, 20);
  b.col([0.18, 0.19, 0.21])
    .mat(0.58, 0.04)
    .at(-125, (yS + Y_GAR) / 2 - 0.06, -8, -r1Ang, 0, 0)
    .box(9.0, 0.14, r1Len);
  b.col([0.86, 0.68, 0.06])
    .mat(0.6, 0)
    .at(-125, (yS + Y_GAR) / 2 + 0.02, -8, -r1Ang, 0, 0)
    .box(0.16, 0.02, r1Len - 1.5);
  for (const s of [-4.68, 4.68]) {
    b.col([0.34, 0.36, 0.39])
      .mat(0.68, 0.15)
      .at(-125 + s, 0.6, -8)
      .box(0.36, 4.4, 20.6);
    b.col([0.78, 0.62, 0.06])
      .mat(0.5, 0)
      .at(-125 + s * 0.94, 0.05, -8, -r1Ang, 0, 0)
      .box(0.12, 0.22, r1Len);
    addSeg([-125 + s, 2.2, -125 + s, -18.2, Y_GAR - 0.3, 3.2], 'garage');
  }
  // modern donkergrijs portaal zoals op Schakelstede Street View
  b.col([0.2, 0.22, 0.25])
    .mat(0.34, 0.58)
    .at(-129.7, yS + 1.65, 1.8)
    .box(0.44, 3.7, 0.48)
    .at(-120.3, yS + 1.65, 1.8)
    .box(0.44, 3.7, 0.48);
  b.col([0.22, 0.24, 0.27])
    .mat(0.34, 0.55)
    .at(-125, yS + 3.28, 1.8)
    .box(10.0, 1.18, 0.56);
  b.col([0.92, 0.72, 0.05])
    .mat(0.5, 0)
    .at(-125, yS + 2.3, -1.2)
    .box(8.8, 0.2, 0.14); // hoogtebalk 2,10m

  // --- Inrit 2: P1 Cityplaza West aan Weverstede (x=-258, z=+3 -> -18)
  const yW = ground(-258, 3, 1.8).h || 1.22;
  const r2Len = Math.hypot(21, yW - Y_GAR),
    r2Ang = Math.atan2(yW - Y_GAR, 21);
  b.col([0.18, 0.19, 0.21])
    .mat(0.58, 0.04)
    .at(-258, (yW + Y_GAR) / 2 - 0.06, -7.5, -r2Ang, 0, 0)
    .box(8.0, 0.14, r2Len);
  b.col([0.86, 0.68, 0.06])
    .mat(0.6, 0)
    .at(-258, (yW + Y_GAR) / 2 + 0.02, -7.5, -r2Ang, 0, 0)
    .box(0.16, 0.02, r2Len - 1.5);
  for (const s of [-4.18, 4.18]) {
    b.col([0.38, 0.39, 0.41])
      .mat(0.78, 0.05)
      .at(-258 + s, 0.6, -7.5)
      .box(0.36, 4.4, 21.6);
    b.col([0.78, 0.62, 0.06])
      .mat(0.5, 0)
      .at(-258 + s * 0.94, 0.05, -7.5, -r2Ang, 0, 0)
      .box(0.12, 0.22, r2Len);
    addSeg([-258 + s, 3.2, -258 + s, -18.2, Y_GAR - 0.3, 3.2], 'garage');
  }
  b.col([0.08, 0.14, 0.24])
    .mat(0.4, 0.5)
    .at(-262.2, yW + 1.65, 2.8)
    .box(0.42, 3.6, 0.42)
    .at(-253.8, yW + 1.65, 2.8)
    .box(0.42, 3.6, 0.42);
  b.col([0.06, 0.28, 0.66])
    .mat(0.35, 0.25)
    .at(-258, yW + 3.28, 2.8)
    .box(8.9, 1.12, 0.52);
  b.col([0.92, 0.72, 0.05])
    .mat(0.5, 0)
    .at(-258, yW + 2.3, -0.2)
    .box(7.8, 0.2, 0.14);

  // donkere tunnel-latei boven de inritten zodat het plafond niet direct als losse balkjes zichtbaar is
  b.col([0.14, 0.15, 0.17])
    .mat(0.55, 0.15)
    .at(-125, yS + 1.45, -18.0)
    .box(9.1, 1.35, 0.45);
  b.col([0.14, 0.15, 0.17])
    .mat(0.55, 0.15)
    .at(-258, yW + 1.45, -18.0)
    .box(8.1, 1.35, 0.45);

  const mesh = new T.Mesh(b.build(), garageMat);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  sc.add(mesh);

  // Portaalborden (scherp CanvasTexture, FrontSide zodat tekst nooit gespiegeld verschijnt)
  const s1 = signMesh(
    bordTex(
      '#0b3f9e',
      '#ffffff',
      [
        ['P1  CITYPLAZA', 54, 900, 56],
        ['MAX 2,10 m   ·   VRIJ', 30, 700, 114, '#7ef5a2'],
      ],
      640,
      160,
      '#ffd24a'
    ),
    9.2,
    1.1,
    0.65
  );
  s1.position.set(-125, yS + 3.28, 2.11);
  sc.add(s1);
  const s1b = signMesh(
    bordTex('#0b3f9e', '#ffffff', [['UITRIT  →  SCHAKELSTEDE', 38, 800, 82]], 640, 160, '#ffd24a'),
    8.8,
    0.95,
    0.5
  );
  s1b.position.set(-125, yS + 3.28, 1.49);
  s1b.rotation.y = PI;
  sc.add(s1b);

  const s2 = signMesh(
    bordTex(
      '#0b3f9e',
      '#ffffff',
      [
        ['P1  CITYPLAZA WEST', 48, 900, 56],
        ['WEVERSTEDE   ·   2,10 m', 28, 700, 114, '#7ef5a2'],
      ],
      640,
      160,
      '#ffd24a'
    ),
    8.4,
    1.04,
    0.65
  );
  s2.position.set(-258, yW + 3.28, 3.09);
  sc.add(s2);
  const s2b = signMesh(
    bordTex('#0b3f9e', '#ffffff', [['UITRIT  →  WEVERSTEDE', 38, 800, 82]], 640, 160, '#ffd24a'),
    8.0,
    0.95,
    0.5
  );
  s2b.position.set(-258, yW + 3.28, 2.51);
  s2b.rotation.y = PI;
  sc.add(s2b);

  // Richtingborden binnen de garage
  const dirLift = signMesh(
    bordTex('#0b5ed7', '#ffffff', [['↑  CITYPLAZA  ·  DIRK  ·  LIFT', 34, 800, 62]], 560, 110),
    4.6,
    0.75,
    0.6
  );
  dirLift.position.set(-184, 2.02, -111.7);
  sc.add(dirLift);
  const dirExit = signMesh(
    bordTex('#198754', '#ffffff', [['UITGANG  →  SCHAKELSTEDE', 34, 800, 62]], 560, 110),
    4.6,
    0.75,
    0.6
  );
  dirExit.position.set(-125, 1.85, -18.5);
  dirExit.rotation.y = PI;
  sc.add(dirExit);

  // Zone-bordjes A/B/C/D
  for (const z of ZONES) {
    const hex = '#' + new T.Color(...z.col).getHexString();
    const zm = signMesh(bordTex(hex, '#ffffff', [[`ZONE ${z.naam}`, 68, 900, 80]], 256, 160), 1.6, 0.95, 0.45);
    zm.position.set((z.x0 + z.x1) / 2, 1.9, -65);
    sc.add(zm);
  }

  // Slagbomen & kaartlezers bij beide inritten
  maakSlagboom(sc, -128.9, -0.95, -14.2, 0, 1);
  maakSlagboom(sc, -121.1, -0.95, -14.2, 0, -1);
  bouwKiosk(sc, -129.0, -1.05, -13.3, 0);
  bouwKiosk(sc, -121.0, -1.05, -13.3, PI);

  maakSlagboom(sc, -261.4, -0.95, -14.2, 0, 1);
  maakSlagboom(sc, -254.6, -0.95, -14.2, 0, -1);
  bouwKiosk(sc, -261.5, -1.05, -13.3, 0);

  // 2 interactieve betaalautomaten nabij de liften
  bouwBetaalautomaat(sc, -181.2, Y_GAR, -109.6, 0, () => tekst('garage.koepel'));
  bouwBetaalautomaat(sc, -178.1, Y_GAR, -72.0, PI / 2, () => tekst('garage.liftMarkt'));

  // Rij- en loopvlakken in G.plats (let op: `cl` i.p.v. `c` zodat cosinus c=0 behouden blijft!)
  G.plats.push(
    {
      x: (GX0 + GX1) / 2,
      z: (GZ0 + GZ1) / 2,
      c: 1,
      s: 0,
      l: (GX1 - GX0) / 2,
      w: (GZ1 - GZ0) / 2,
      h: Y_GAR,
      max: 1.9,
      cl: 1,
    },
    { x: -184, z: -112.5, c: 1, s: 0, l: 4.5, w: 1.5, h: Y_GAR, max: 1.9, cl: 14 },
    { x: -125, z: -8, c: 0, s: -1, l: 10, w: 4.5, h: yS, sl: Y_GAR - yS, max: 2.2, cl: 1 },
    { x: -258, z: -7.5, c: 0, s: -1, l: 10.5, w: 4.0, h: yW, sl: Y_GAR - yW, max: 2.2, cl: 1 }
  );
}

// ---------- Overdekte Fietsenstallingen (Cityplaza Zuid & De Fietspomp aan Lantaarnstede)
export function bouwFietsenstalling(sc, cfg) {
  const { x, z, y, w, d, rotY, titel, sub, bikes } = cfg;
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const b = new GB();

  // strakke betonnen vloerplaat + gele fietsgeleiding
  b.col([0.26, 0.27, 0.28]).mat(0.65, 0.04).at(0, 0.03, 0).box(w, 0.06, d);
  // stalen kolommen
  b.col([0.14, 0.16, 0.2]).mat(0.38, 0.75);
  for (const sx of [-w / 2 + 0.25, 0, w / 2 - 0.25]) {
    for (const sz of [-d / 2 + 0.25, d / 2 - 0.25]) {
      b.at(sx, 1.55, sz).box(0.16, 3.1, 0.16);
    }
  }
  // houten lattenplafond + overkapping + LED-strips
  b.col([0.46, 0.3, 0.16])
    .mat(0.68, 0)
    .at(0, 3.04, 0)
    .box(w + 0.4, 0.08, d + 0.4);
  b.col([0.18, 0.2, 0.24])
    .mat(0.42, 0.65)
    .at(0, 3.16, 0)
    .box(w + 0.5, 0.18, d + 0.5);
  b.col([1, 0.97, 0.88]).mat(0.2, 0, 2.4);
  for (const sz of [-d * 0.22, d * 0.22]) b.at(0, 2.98, sz).box(w - 1.4, 0.04, 0.16);

  // dubbellaags Nederlandse fietsenrekken (stalen wielgoten + rode bovenhendels)
  const rekRows = d >= 9 ? [-d / 2 + 1.5, d / 2 - 2.3] : [-d / 2 + 1.5];
  for (let ri = 0; ri < rekRows.length; ri++) {
    const rz = rekRows[ri],
      dir = ri === 0 ? 1 : -1;
    const xEnd = ri === 0 ? w / 2 - 3.0 : w / 2 - 1.6;
    const xStart = ri === 0 ? -w / 2 + 1.6 : -w / 2 + 2.6;
    for (let rx = xStart; rx <= xEnd; rx += 1.05) {
      b.col([0.52, 0.54, 0.56]).mat(0.35, 0.82);
      b.at(rx, 0.2, rz).box(0.08, 0.34, 1.75); // ondergoot
      b.at(rx, 1.38, rz).box(0.08, 0.08, 1.75); // bovengoot
      b.at(rx, 0.79, rz - 0.8 * dir).box(0.06, 1.24, 0.06);
      b.at(rx, 0.79, rz + 0.62 * dir).box(0.06, 1.24, 0.06);
      b.col([0.86, 0.14, 0.1])
        .mat(0.35, 0.15)
        .at(rx, 1.36, rz + 0.92 * dir)
        .box(0.14, 0.06, 0.08); // rode hendel
    }
  }

  // kluisjes & e-bike laadpalen
  b.col([0.12, 0.26, 0.48])
    .mat(0.42, 0.45)
    .at(w / 2 - 0.55, 0.95, -d / 2 + 1.2)
    .box(0.65, 1.9, 1.9);
  b.col([0.18, 0.22, 0.26])
    .mat(0.4, 0.5)
    .at(-w / 2 + 0.55, 0.85, -d / 2 + 0.7)
    .box(0.32, 1.7, 0.32);
  b.col([0.12, 0.92, 0.32])
    .mat(0.2, 0, 2.6)
    .at(-w / 2 + 0.72, 1.35, -d / 2 + 0.7)
    .box(0.04, 0.12, 0.12);

  // interactieve Fietspomp-zuil
  b.col([0.06, 0.44, 0.76])
    .mat(0.35, 0.3)
    .at(-w / 2 + 1.4, 0.65, d / 2 - 0.65)
    .box(0.24, 1.3, 0.22);
  b.col([0.92, 0.72, 0.05])
    .mat(0.3, 0, 1.2)
    .at(-w / 2 + 1.4, 1.18, d / 2 - 0.53)
    .box(0.18, 0.12, 0.02);

  const m = new T.Mesh(b.build(), garageMat);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);

  // glazen achter- en zijwanden
  const glM = new T.MeshStandardMaterial({
    color: 0xb6d8ea,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const backG = new T.Mesh(new T.PlaneGeometry(w, 2.9), glM);
  backG.position.set(0, 1.5, -d / 2 + 0.08);
  g.add(backG);

  // verlicht dakbord op alle vier de zijden zodat de stalling vanuit elke aanrijrichting herkenbaar is
  const sTex = bordTex(
    '#0b5e40',
    '#ffffff',
    [
      [titel, 50, 900, 56],
      [sub, 26, 700, 114, '#b8ffd6'],
    ],
    640,
    152,
    '#ffd24a'
  );
  const sZ = signMesh(sTex, Math.min(w - 1, 7.6), 0.95, 0.65);
  sZ.position.set(0, 3.22, d / 2 + 0.27);
  g.add(sZ);
  const sZb = sZ.clone();
  sZb.position.z = -(d / 2 + 0.27);
  sZb.rotation.y = PI;
  g.add(sZb);
  const sX = signMesh(sTex, Math.min(d - 1, 7.6), 0.95, 0.65);
  sX.position.set(w / 2 + 0.27, 3.22, 0);
  sX.rotation.y = PI / 2;
  g.add(sX);
  const sXb = sX.clone();
  sXb.position.x = -(w / 2 + 0.27);
  sXb.rotation.y = -PI / 2;
  g.add(sXb);

  sc.add(g);

  // echte meeneembare fietsen in G.bikeScatter
  if (G.bikeScatter) {
    const BC = [
      [0.05, 0.06, 0.08],
      [0.28, 0.04, 0.04],
      [0.04, 0.16, 0.34],
      [0.06, 0.28, 0.16],
      [0.42, 0.44, 0.46],
      [0.68, 0.48, 0.06],
    ];
    const co = Math.cos(rotY),
      si = Math.sin(rotY);
    for (let i = 0; i < bikes; i++) {
      const ri = rekRows.length > 1 ? i % 2 : 0;
      const col = Math.floor(i / rekRows.length);
      const xStart = ri === 0 ? -w / 2 + 1.6 : -w / 2 + 2.6;
      const xSpan = Math.max(4, Math.floor((w - (ri === 0 ? 4.4 : 4.0)) / 1.05));
      const lx = xStart + (col % xSpan) * 1.05;
      const dir = ri === 0 ? 1 : -1;
      const lz = rekRows[ri] + (Math.floor(col / xSpan) ? 0.82 * dir : 0.12 * dir);
      const wx = x + lx * co + lz * si,
        wz = z - lx * si + lz * co;
      G.bikeScatter.add([wx, y + 0.06, wz, rotY + (dir > 0 ? PI / 2 : -PI / 2), 1, BC[i % BC.length]]);
      garageInfo.bikesAdded++;
    }
    G.bikeScatter.x = 1e9;
  }

  // interactieve Fietspomp
  const co = Math.cos(rotY),
    si = Math.sin(rotY);
  const plx = -w / 2 + 1.4,
    plz = d / 2 - 0.65;
  const px = x + plx * co + plz * si,
    pz = z - plx * si + plz * co;
  things.push({
    x: px,
    z: pz,
    y,
    r: 2.0,
    txt: () => tekst('garage.pomp'),
    go() {
      sfx.spray?.();
      G.pl.boost = 90;
      ui.toast(tekst('garage.gepompt'), 'pomp');
    },
  });
}

function ruimInritObstakels() {
  const zones = [
    { x: -125, z: -8, rx: 5.8, rz: 12.5 }, // P1 Schakelstede inrit
    { x: -258, z: -7.5, rx: 5.2, rz: 13.0 }, // P1 Weverstede West inrit
    { x: 82.4, z: -40.5, rx: 11.8, rz: 7.1, tot: 3 }, // onderdoorgang Lantaarnstede: alleen wat op straat stond
    { x: -111, z: -2.0, rx: 5.8, rz: 2.9 }, // Fietsenstalling Cityplaza Zuid (blinde gevel oost van P1)
  ];
  const inZone = (x, z, y = 0) => zones.some(o => Math.abs(x - o.x) < o.rx && Math.abs(z - o.z) < o.rz && !(y > o.tot));
  for (const s of G.scatters || []) {
    if (s === G.bikeScatter) continue;
    let dirty = false;
    for (const o of zones) {
      s.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, q => {
        if (inZone(q[0], q[2], q[1])) {
          q.uit = 1;
          dirty = true;
        }
      });
    }
    if (dirty) s.x = 1e9;
  }
  if (G.bikeScatter) {
    let bd = false;
    for (const o of zones) {
      G.bikeScatter.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, q => {
        if (inZone(q[0], q[2], q[1])) {
          q.uit = 1;
          bd = true;
        }
      });
    }
    if (bd) G.bikeScatter.x = 1e9;
  }
  const wegP = [];
  for (const o of zones) {
    poles.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, p => {
      if (!p.breek && inZone(p.x, p.z, p.y) && p.r > 0.2) wegP.push(p);
    });
  }
  for (const p of wegP) poles.del(p);
  const wegT = [];
  for (const o of zones) {
    treeHash?.near?.(o.x, o.z, Math.hypot(o.rx, o.rz) + 1.5, tr => {
      if (!o.tot && inZone(tr.x, tr.z)) wegT.push(tr);
    });
  }
  for (const tr of wegT) treeHash.del(tr);
}

/** `lantaarnstede` bouwt de garage ernaast; die gebruikt onderdelen van hier, en een pakket kan geen bestanden laden die elkaar invoeren */
export function buildGarage(sc, lantaarnstede) {
  garageMat = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'garage',
    snow: '0.',
    envK: '.06',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?vRM.z:0.)+diffuseColor.rgb*.34;',
  });

  ruimInritObstakels();
  lantaarnstede(sc, garageMat);
  bouwParkeergarage(sc);
  const lift2 = new Glaslift(sc, {
    x: L2X,
    z: L2Z,
    titel: 'LIFT  P1 GARAGE',
    sub: 'CITYPLAZA  MARKT',
    lagen: [
      {
        y: Y_GAR,
        get naam() {
          return tekst('garage.p1');
        },
        kort: '-1',
        kanten: [1],
      },
      {
        y: Y_MARKT,
        get naam() {
          return tekst('garage.markt');
        },
        kort: '0',
        kanten: [1],
      },
    ],
  });

  const yFZ = ground(-111, -2.0, 2.0).h || 0.96;
  garageInfo.fietsenstallingen[0].y = yFZ;

  bouwFietsenstalling(sc, {
    x: -111,
    z: -2.0,
    y: yFZ,
    w: 10.5,
    d: 4.2,
    rotY: 0,
    titel: 'FIETSENSTALLING CITYPLAZA',
    sub: 'GRATIS  ·  OVERDEKT  ·  E-BIKE LADEN',
    bikes: 14,
  });
  inSpiegel(lift2.kooi);
}

export function updateGarage(dt, pl) {
  beeldGlasliften(dt);
  // automatische slagbomen gaan soepel open als speler of auto in de buurt is
  for (const b of barrierPivots) {
    let want = 0;
    if (Math.hypot(pl.x - b.x, pl.z - b.z) < 11) want = 1;
    if (!want) {
      cars.near(b.x, b.z, 9, c => {
        if (c.state === 'ai' || c.state === 'cop' || c.driven) want = 1;
      });
    }
    if (want && !b.ding && b.open < 0.2) {
      b.ding = true;
      sfx.tick?.();
    }
    if (!want) b.ding = false;
    b.open = lerp(b.open, want, 1 - Math.exp(-dt * 4.5));
    b.piv.rotation.z = b.openDir * b.open * 1.36;
  }
}
