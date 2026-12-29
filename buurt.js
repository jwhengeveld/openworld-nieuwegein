// Herkenbare buurten, winkelcentra en historische kernen buiten Cityplaza:
// Winkelcentrum Galecop, Muntplein, Hoogzandveld/Ratelaar, Oude Sluis & Kippenbrug (Vreeswijk),
// Handelskade, torenspitsen/uurwerken van de kerken en pleinaccenten op het Stadsplein.
import * as T from 'three';
import { ground, addSeg, tk } from '../../engine/kern/core.js';
import { bij } from '../../engine/wereld/world.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { inSpiegel, inVerte } from '../../engine/beeld/spiegel.js';
import { poles } from '../../engine/wereld/props.js';

const PI = Math.PI;
const STAAL = [0.045, 0.05, 0.056],
  LICHT = [0.66, 0.66, 0.63],
  WIT = [0.76, 0.76, 0.73],
  GOUD = [0.72, 0.52, 0.08],
  GROEN = [0.032, 0.078, 0.042],
  MAGENTA = [0.24, 0.016, 0.065],
  ORANJE = [0.78, 0.24, 0.025],
  ROOD = [0.42, 0.045, 0.035],
  GRANIET = [0.22, 0.22, 0.21];

/** organische struik in een plantenbak (meerdere donkere/lichte bladclusters in plaats van een gladde bol) */
function struikje(b, x, y, z, r = 0.62) {
  const tints = [
    [0.024, 0.065, 0.022],
    [0.038, 0.092, 0.03],
    [0.048, 0.112, 0.036],
    [0.02, 0.055, 0.026],
  ];
  for (let k = 0; k < 14; k++) {
    const a = k * 2.399,
      d = (k % 3) * r * 0.28,
      h = 0.15 + (k % 4) * r * 0.18;
    b.col(tints[k % tints.length])
      .mat(0.92)
      .at(x + Math.cos(a) * d, y + h, z + Math.sin(a) * d, a, k, 0.3)
      .sph(r * (0.34 + (k % 3) * 0.09), 7, 5);
  }
}

let glasM;
const glasMat = () =>
  (glasM ||= new T.MeshPhysicalMaterial({
    color: 0x263844,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.48,
    side: T.DoubleSide,
  }));

function bordMat(tekst, sub, bg, fg, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  if (accent) {
    g.fillStyle = accent;
    g.fillRect(0, 114, 512, 14);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 54px Overpass, Arial, sans-serif';
  g.fillText(tekst, 256, sub ? 48 : 64);
  if (sub) {
    g.font = '600 22px Overpass, Arial, sans-serif';
    g.fillText(sub, 256, 94);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return new T.MeshStandardMaterial({
    map: t,
    roughness: 0.35,
    emissive: new T.Color(0xffffff),
    emissiveMap: t,
    emissiveIntensity: 0.35,
  });
}

function plaatsMesh(scene, geo, x, y, z, rot = 0, naam = 'buurt', mat = null, ver = false) {
  const m = new T.Mesh(geo, mat || propMat());
  m.name = naam;
  m.position.set(x, y, z);
  m.rotation.y = rot;
  m.castShadow = !mat;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  inSpiegel(m);
  if (ver) inVerte(m);
  scene.add(m);
  return m;
}

/** ronde wijzerplaat met gouden rand en wijzers, op vier kanten rond de toren */
function klokken(b, y, r, maat = 0.78) {
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2,
      cx = Math.cos(a) * r,
      cz = -Math.sin(a) * r;
    b.col([0.025, 0.028, 0.032])
      .mat(0.35, 0.2)
      .at(cx, y, cz, 0, a, PI / 2)
      .cyl(maat, maat, 0.09, 20);
    b.col(GOUD)
      .mat(0.28, 0.85)
      .at(cx + Math.cos(a) * 0.045, y, cz - Math.sin(a) * 0.045, 0, a + PI / 2, 0)
      .tor(maat * 0.96, 0.045, 6, 20);
    // wijzers (10 voor 2) en 12 uuraanduidingen
    b.at(cx + Math.cos(a) * 0.06, y + maat * 0.18, cz - Math.sin(a) * 0.06, 0, a, -0.35).box(0.03, maat * 0.62, 0.055);
    b.at(cx + Math.cos(a) * 0.06, y + maat * 0.1, cz - Math.sin(a) * 0.06, 0, a, 0.95).box(0.03, maat * 0.44, 0.065);
  }
}

/** kerktorenspits (naald + kruis + weerhaan) en optionele uurwerken op echte BAG-tophoogte */
function kerktoren(scene, x, z, yTop, klokY, klokR, spitsH, naam) {
  const b = new GB();
  // ranke leigrijze spitsbekroning met gouden bol, kruis en weerhaan
  b.col([0.055, 0.06, 0.068])
    .mat(0.55, 0.25)
    .at(0, yTop + spitsH * 0.5 - 0.4, 0)
    .cyl(0.06, 0.75, spitsH, 8);
  b.col(GOUD)
    .mat(0.25, 0.9)
    .at(0, yTop + spitsH - 0.3, 0)
    .sph(0.18, 10, 8);
  b.at(0, yTop + spitsH + 0.65, 0).cyl(0.035, 0.045, 1.9, 8);
  b.at(0, yTop + spitsH + 0.95, 0).box(0.95, 0.07, 0.07);
  // weerhaan
  b.at(0.22, yTop + spitsH + 1.55, 0).box(0.44, 0.22, 0.04);
  if (klokY) klokken(b, klokY, klokR, klokR > 2.2 ? 0.95 : 0.68);
  plaatsMesh(scene, b.build(), x, 0, z, 0, naam, null, true);
}

/** Winkelcentrum Galecop: gebogen glazen hoofdentree + zwart-oranje G-logo + lichtbak + hagen & fietsnietjes */
function galecopEntree(scene, x, z) {
  const y = ground(x, z).h;
  const b = new GB();
  // donker stalen portaalframe voor de oostentree (kijkt naar +x)
  const W = 10.6,
    D = 4.4,
    H = 4.1;
  b.col(STAAL).mat(0.4, 0.6);
  for (const s of [-W / 2, -W / 4, W / 4, W / 2]) {
    b.at(D, H / 2, s).box(0.18, H, 0.18);
    b.bar(0, H, s, D, H, s, 0.08, 6);
  }
  b.at(D, H, 0)
    .box(0.22, 0.24, W + 0.3)
    .at(0.15, H, 0)
    .box(0.22, 0.24, W + 0.3);
  // gebogen stalen boogspanten van de tonvormige glazen luifel (exact dezelfde boog als het glasdak)
  const boogPt = k => {
    const u = k / 10,
      a = -PI * 0.34 + u * PI * 0.68;
    return [D * 0.5 + Math.sin(a) * ((D * 0.52) / Math.sin(PI * 0.34)), H + (Math.cos(a) - Math.cos(PI * 0.34)) * 2.15];
  };
  for (const s of [-W / 2, -W / 4, 0, W / 4, W / 2]) {
    for (let k = 0; k < 10; k++) {
      const [x0, y0] = boogPt(k),
        [x1, y1] = boogPt(k + 1);
      b.bar(x0, y0, s, x1, y1, s, 0.045, 5);
    }
  }
  // opvallend rond zwart-met-oranje 'G'-logo boven de luifel
  b.col([0.03, 0.032, 0.036])
    .mat(0.35, 0.3)
    .at(D + 0.05, H + 1.55, 0, 0, 0, PI / 2)
    .cyl(1.02, 1.02, 0.16, 24);
  b.col(ORANJE)
    .mat(0.35, 0.1, 3)
    .at(D + 0.14, H + 1.55, 0, 0, PI / 2, 0)
    .tor(0.72, 0.13, 8, 22);
  b.col([0.03, 0.032, 0.036])
    .mat(0.35, 0.3)
    .at(D + 0.16, H + 1.72, 0.52)
    .box(0.22, 0.34, 0.42);
  b.col(ORANJE)
    .mat(0.35, 0.1, 3)
    .at(D + 0.16, H + 1.5, 0.36)
    .box(0.14, 0.16, 0.48);
  // warme luifelspots
  b.col([1, 0.86, 0.62]).mat(0.2, 0, 1);
  for (const s of [-3.6, -1.2, 1.2, 3.6]) b.at(D * 0.55, H - 0.14, s).cyl(0.12, 0.12, 0.04, 10);
  // fietsnietjes + magenta prullenbak + strakke lage parkeerhagen
  b.col([0.48, 0.5, 0.52]).mat(0.35, 0.8);
  for (let k = 0; k < 5; k++) {
    const pz = -W / 2 - 2.0 - k * 0.95;
    b.bar(2.4, 0, pz, 2.4, 0.78, pz, 0.025, 6)
      .bar(3.15, 0, pz, 3.15, 0.78, pz, 0.025, 6)
      .bar(2.4, 0.78, pz, 3.15, 0.78, pz, 0.025, 6);
  }
  b.col(MAGENTA)
    .mat(0.45, 0.2)
    .at(D + 0.8, 0.5, W / 2 + 1.1)
    .cyl(0.21, 0.19, 0.88, 12);
  b.col(STAAL)
    .at(D + 0.8, 0.96, W / 2 + 1.1)
    .cyl(0.13, 0.22, 0.1, 12);
  // geknipte groene parkeerhagen aan weerszijden van de rijlaan
  b.col(GROEN).mat(0.92);
  for (const dz of [-16, 15]) b.at(12.5, 0.52, dz).rbox(1.1, 1.04, 14, 0.12);
  plaatsMesh(scene, b.build(), x, y, z, 0, 'galecop_entree');
  for (let k = 0; k < 5; k++) poles.add({ x: x + 2.78, z: z - W / 2 - 2.0 - k * 0.95, y, r: 0.45 });
  poles.add({ x: x + D + 0.8, z: z + W / 2 + 1.1, y, r: 0.25 });
  for (const dz of [-16, 15])
    for (let hz = -6; hz <= 6; hz += 1.2) poles.add({ x: x + 12.5, z: z + dz + hz, y, r: 0.62 });

  // gebogen glazen dakvlak exact over de boogspanten heen
  const gb = new GB(),
    R0 = [],
    R1 = [];
  for (let k = 0; k <= 10; k++) {
    const [px, py] = boogPt(k);
    R0.push([px, py + 0.03, -W / 2]);
    R1.push([px, py + 0.03, W / 2]);
  }
  gb.col([0.14, 0.22, 0.27]).mat(0.08, 0.1).at().grid([R0, R1], false);
  const gm = new T.Mesh(gb.build(), glasMat());
  gm.position.set(x, y, z);
  gm.matrixAutoUpdate = false;
  gm.updateMatrix();
  scene.add(gm);

  // verlicht gevelbord "GALECOP WINKELCENTRUM"
  const sm = new T.Mesh(
    new T.BoxGeometry(0.14, 0.78, 5.4),
    bordMat('GALECOP', 'WINKELCENTRUM', '#1d2126', '#f2f3f4', '#e86a17')
  );
  sm.position.set(x + D + 0.08, y + H + 0.22, z);
  sm.matrixAutoUpdate = false;
  sm.updateMatrix();
  scene.add(sm);
}

/** Winkelcentrum Muntplein: stenen puntboogsculptuur + doorlopende glazen luifels met trekstangen */
function muntplein(scene, x, z) {
  const y = ground(x, z).h;
  const b = new GB();
  // vrijstaande lichtgrijze stenen puntboog-/poortsculptuur op het plein (strakke gevormde boog)
  b.col([0.54, 0.54, 0.52]).mat(0.88);
  for (const s of [-1.45, 1.45]) b.at(s, 1.55, 0).rbox(0.64, 3.1, 0.74, 0.05);
  const boogR = [];
  for (let k = 0; k <= 16; k++) {
    const a = PI - (k / 16) * PI,
      cx = Math.cos(a) * 1.45,
      cy = 3.05 + Math.sin(a) * 1.85,
      nx = Math.cos(a),
      ny = Math.sin(a);
    boogR.push([
      [cx - nx * 0.32, cy - ny * 0.32, -0.36],
      [cx + nx * 0.32, cy + ny * 0.32, -0.36],
      [cx + nx * 0.32, cy + ny * 0.32, 0.36],
      [cx - nx * 0.32, cy - ny * 0.32, 0.36],
      [cx - nx * 0.32, cy - ny * 0.32, -0.36],
    ]);
  }
  b.at().grid(boogR, false);
  b.at(0, 0.14, 0).rbox(4.2, 0.28, 1.6, 0.06);
  // grijze betonnen plantenbakken met organische struiken + magenta prullenbakken rond het plein
  for (const [px, pz] of [
    [-5.5, -3.5],
    [5.5, -3.5],
    [-5.5, 4.5],
    [5.5, 4.5],
  ]) {
    b.col([0.44, 0.44, 0.42]).mat(0.88).at(px, 0.32, pz).rbox(1.5, 0.64, 1.5, 0.05);
    struikje(b, px, 0.6, pz, 0.62);
  }
  for (const [px, pz] of [
    [-3.8, 2.2],
    [4.2, -1.8],
  ]) {
    b.col(MAGENTA).mat(0.45, 0.2).at(px, 0.46, pz).cyl(0.2, 0.18, 0.86, 12);
    b.col(STAAL).at(px, 0.92, pz).cyl(0.12, 0.21, 0.1, 12);
  }
  // doorlopende glazen winkel-luifel aan stalen trekstangen langs de noordelijke winkelrij
  const lw = 22,
    lz = -9.5;
  b.col(STAAL).mat(0.4, 0.65);
  for (let u = -lw / 2; u <= lw / 2; u += 3.6) {
    b.at(u, 1.65, lz + 2.8).cyl(0.065, 0.075, 3.3, 8);
    b.bar(u, 3.35, lz, u, 3.15, lz + 3.0, 0.055, 6);
    b.bar(u, 4.55, lz, u, 3.18, lz + 2.75, 0.024, 5); // schuine trekstang naar gevel
  }
  b.at(0, 3.16, lz + 2.95)
    .box(lw + 0.4, 0.12, 0.14)
    .at(0, 3.36, lz + 0.08)
    .box(lw + 0.4, 0.14, 0.14);
  plaatsMesh(scene, b.build(), x, y, z, 0, 'muntplein_plein');

  const g = new T.Mesh(new T.PlaneGeometry(lw, 3.0), glasMat());
  g.rotation.x = -PI / 2 + 0.065;
  g.position.set(x, y + 3.28, z + lz + 1.5);
  g.matrixAutoUpdate = false;
  g.updateMatrix();
  scene.add(g);

  // botsing voor de boogpijlers, plantenbakken en prullenbakken
  const k = tk(Math.floor(x / 250), Math.floor(-z / 250));
  for (const s of [-1.45, 1.45]) addSeg([x + s - 0.35, z - 0.4, x + s + 0.35, z + 0.4, y, y + 3.4], k);
  for (const [px, pz] of [
    [-5.5, -3.5],
    [5.5, -3.5],
    [-5.5, 4.5],
    [5.5, 4.5],
  ])
    poles.add({ x: x + px, z: z + pz, y, r: 0.9 });
  for (const [px, pz] of [
    [-3.8, 2.2],
    [4.2, -1.8],
  ])
    poles.add({ x: x + px, z: z + pz, y, r: 0.25 });
}

/** Winkelcentrum Hoogzandveld + Ratelaar: getinte glazen luifel, zwart stalen parkeerportaal en schanskorf-eiland */
function hoogzandveld(scene, x, z) {
  const y = ground(x, z).h;
  const b = new GB();
  // getinte glazen buitenluifel langs het voorplein (kijkt naar +x)
  const W = 15,
    D = 4.2,
    H = 3.75;
  b.col(STAAL).mat(0.42, 0.6);
  for (const pz of [-W / 2, -W / 6, W / 6, W / 2]) {
    b.at(D, H / 2, pz).box(0.18, H, 0.18);
    b.bar(0, H + 0.15, pz, D + 0.2, H - 0.1, pz, 0.08, 6);
  }
  b.at(D, H - 0.08, 0)
    .box(0.24, 0.22, W + 0.6)
    .at(D * 0.5, H + 0.06, 0)
    .box(D, 0.08, W);
  b.col([1, 0.86, 0.62]).mat(0.2, 0, 1);
  for (let pz = -6; pz <= 6; pz += 3) b.at(D * 0.55, H - 0.02, pz).box(0.22, 0.03, 0.22);
  // zwarte beugel-fietsenrekken voor de ingang
  b.col([0.04, 0.042, 0.046]).mat(0.4, 0.7);
  for (let k = 0; k < 6; k++) {
    const pz = -3.2 + k * 1.25;
    b.bar(D + 2.6, 0, pz, D + 2.6, 0.76, pz, 0.024, 6)
      .bar(D + 3.3, 0, pz, D + 3.3, 0.76, pz, 0.024, 6)
      .bar(D + 2.6, 0.76, pz, D + 3.3, 0.76, pz, 0.024, 6);
  }
  plaatsMesh(scene, b.build(), x, y, z, 0, 'hoogzandveld_luifel');
  for (let k = 0; k < 6; k++) poles.add({ x: x + D + 2.95, z: z - 3.2 + k * 1.25, y, r: 0.45 });
  for (const pz of [-W / 2, -W / 6, W / 6, W / 2]) poles.add({ x: x + D, z: z + pz, y, r: 0.25 });

  const sm = new T.Mesh(
    new T.BoxGeometry(0.14, 0.68, 5.8),
    bordMat('HOOGZANDVELD', 'WINKELCENTRUM', '#262a30', '#f4f5f6', '#e86a17')
  );
  sm.position.set(x + D + 0.12, y + H + 0.38, z);
  sm.matrixAutoUpdate = false;
  sm.updateMatrix();
  scene.add(sm);

  // Ratelaar parkeerterrein (-14, 2422): zwart stalen portaal over de rijbaan + schanskorf-eiland met 4 afvalcontainers
  const rx = -14,
    rz = 2422,
    ry = ground(rx, rz).h;
  const p = new GB();
  p.col([0.032, 0.035, 0.04]).mat(0.42, 0.65);
  for (const dx of [-5.2, 5.2]) {
    p.at(dx, 2.55, 0).box(0.24, 5.1, 0.24);
    p.at(dx, 2.55, 11).box(0.24, 5.1, 0.24);
    p.bar(dx, 5.0, 0, dx, 5.0, 11, 0.11, 6);
  }
  for (const dz of [0, 5.5, 11]) {
    p.at(0, 5.05, dz).box(10.8, 0.26, 0.22);
    p.col([1, 0.84, 0.56]).mat(0.2, 0, 1).at(0, 4.9, dz).box(1.1, 0.04, 0.18);
    p.col([0.032, 0.035, 0.04]).mat(0.42, 0.65);
  }
  // verhoogd betoneiland + lage schanskorven met grijze keien + 4 ondergrondse containers
  p.col([0.38, 0.38, 0.36]).mat(0.9).at(-7.5, 0.1, 5.5).rbox(2.6, 0.2, 9.6, 0.06);
  p.col([0.3, 0.31, 0.31]).mat(0.92);
  for (const dz of [1.2, 9.8]) p.at(-7.5, 0.52, dz).rbox(2.1, 0.68, 1.35, 0.05);
  for (let k = 0; k < 4; k++) {
    const cz = 2.8 + k * 1.8;
    p.col([0.09, 0.1, 0.11]).mat(0.48, 0.4).at(-7.5, 0.72, cz).rbox(0.72, 1.08, 0.68, 0.05);
    p.col([0.52, 0.54, 0.55]).mat(0.32, 0.75).at(-7.16, 0.92, cz, 0, 0, -0.18).rbox(0.12, 0.34, 0.44, 0.03);
    p.col(k === 0 ? [0.04, 0.32, 0.08] : k === 1 ? ORANJE : [0.26, 0.28, 0.3])
      .mat(0.4)
      .at(-7.5, 1.28, cz)
      .box(0.68, 0.06, 0.64);
  }
  plaatsMesh(scene, p.build(), rx, ry, rz, 0, 'ratelaar_portaal');
  for (const dx of [-5.2, 5.2]) for (const dz of [0, 11]) poles.add({ x: rx + dx, z: rz + dz, y: ry, r: 0.25 });
  for (let dz = 1.2; dz <= 9.8; dz += 1.4) poles.add({ x: rx - 7.5, z: rz + dz, y: ry, r: 0.85 });
}

/** Historisch Vreeswijk: witte Nederlandse ophaalbrug (Kippenbrug) over de Oude Sluis + houten sluisdeuren */
function ophaalbrug(scene, x, z, rot) {
  const y = ground(x, z).h;
  const b = new GB();
  const S = 5.6,
    B = 3.4,
    H = 5.4; // overspanning S langs x, breedte B langs z, hameipoort hoogte H
  // witte dubbele hameipoort aan de westzijde (x = -S/2) — slanke authentieke Nederlandse verhoudingen
  b.col(WIT).mat(0.46, 0.08);
  for (const s of [-B / 2, B / 2]) {
    b.at(-S / 2, H / 2, s).rbox(0.19, H, 0.19, 0.025);
    b.bar(-S / 2, H - 0.9, s, -S / 2 - 1.1, 0, s, 0.08, 6); // schoor naar landhoofd
  }
  b.at(-S / 2, H - 0.2, 0).rbox(0.22, 0.26, B + 0.45, 0.03);
  b.at(-S / 2, H + 0.08, 0).rbox(0.16, 0.16, B + 0.22, 0.025);
  // schuine witte balansarmen (priemen) bovenop de poort met bovenkruis
  for (const s of [-B / 2, B / 2]) {
    b.bar(-S / 2 - 3.6, H - 1.05, s, S / 2 - 0.5, H + 1.05, s, 0.1, 6);
    // ijzeren trekstang/ketting van voorkant balans naar brugklep
    b.col([0.06, 0.065, 0.07]).mat(0.4, 0.75);
    b.bar(S / 2 - 0.6, H + 1.0, s, S / 2 - 0.6, 0.22, s, 0.028, 6);
    b.col(WIT).mat(0.46, 0.08);
  }
  // achterste ballastkist en kruisverband tussen de balansarmen
  b.at(-S / 2 - 3.55, H - 1.05, 0).rbox(0.55, 0.42, B + 0.3, 0.04);
  b.bar(-S / 2 - 2.6, H - 0.75, -B / 2, S / 2 - 1.6, H + 0.72, B / 2, 0.07, 5);
  b.bar(-S / 2 - 2.6, H - 0.75, B / 2, S / 2 - 1.6, H + 0.72, -B / 2, 0.07, 5);
  b.at(S / 2 - 0.6, H + 1.02, 0).rbox(0.22, 0.22, B + 0.35, 0.03);
  // brugleuningen aan weerszijden (wit hout met verticale spijlen)
  for (const s of [-B / 2, B / 2]) {
    b.at(0, 1.02, s).box(S, 0.08, 0.08).at(0, 0.55, s).box(S, 0.05, 0.05);
    for (let u = -S / 2 + 0.4; u <= S / 2 - 0.3; u += 0.65) b.at(u, 0.52, s).box(0.06, 1.02, 0.06);
  }
  // donkere houten puntdeuren in de sluiskolk eronder
  b.col([0.055, 0.045, 0.038]).mat(0.82);
  b.at(-0.2, -1.1, -2.5, 0, 0.28, 0).box(2.7, 2.2, 0.24);
  b.at(0.2, -1.1, -2.5, 0, -0.28, 0).box(2.7, 2.2, 0.24);
  // zwart-groen metalen kadehek langs de sluismuur ten noorden en zuiden
  b.col([0.025, 0.042, 0.032]).mat(0.45, 0.65);
  for (const dz of [-8.5, 8.5]) {
    b.at(S / 2 + 0.6, 0.52, dz)
      .box(0.06, 0.06, 10.5)
      .at(S / 2 + 0.6, 0.98, dz)
      .box(0.08, 0.06, 10.5);
    for (let q = -5; q <= 5; q += 1.25) b.at(S / 2 + 0.6, 0.5, dz + q).box(0.05, 1.0, 0.05);
  }
  plaatsMesh(scene, b.build(), x, y, z, rot, 'kippenbrug_vreeswijk', null, true);
}

/** Handelskade Vreeswijk: karakteristieke granieten kadebanken + zwart-ijzeren bolders langs het Merwedekanaal */
function handelskade(scene) {
  const punten = [
    [701, 1885, -0.68],
    [678, 1928, -0.66],
    [653, 1974, -0.64],
    [625, 2022, -0.62],
    [598, 2068, -0.58],
    [574, 2112, -0.55],
    [553, 2158, -0.46],
    [538, 2206, -0.34],
    [527, 2258, -0.2],
  ];
  for (const [x, z, rot] of punten) {
    bij(
      x,
      z,
      () => {
        const y = ground(x, z).h;
        const b = new GB();
        // lage brede granieten kadebank (gezien op Handelskade #1)
        b.col(GRANIET).mat(0.72).at(0, 0.24, 0).rbox(3.2, 0.48, 0.85, 0.05);
        b.col([0.32, 0.32, 0.3]).mat(0.65).at(0, 0.49, 0).rbox(3.28, 0.06, 0.92, 0.02);
        // zwart-ijzeren scheepsbolder naast de bank
        b.col([0.025, 0.027, 0.03])
          .mat(0.45, 0.6)
          .at(2.3, 0.22, 0.42)
          .cyl(0.11, 0.14, 0.44, 10)
          .at(2.3, 0.45, 0.42)
          .cyl(0.17, 0.12, 0.09, 10);
        plaatsMesh(scene, b.build(), x, y, z, rot, 'handelskade_kade');
        const co = Math.cos(rot),
          si = Math.sin(rot);
        for (const s of [-1.0, 0, 1.0]) poles.add({ x: x + co * s, z: z - si * s, y, r: 0.52 });
        poles.add({ x: x + co * 2.3 + si * 0.42, z: z - si * 2.3 + co * 0.42, y, r: 0.22 });
      },
      20
    );
  }
}

/** Emmaüskerk (Merelplein): schuin oplopende antraciet entreeluifel, rode deuren en gevelkruis */
function emmausEntree(scene, x, z) {
  const y = ground(x, z).h;
  const b = new GB();
  b.col(STAAL).mat(0.45, 0.4).at(0, 3.3, 0, 0, 0, 0.18).box(3.6, 0.22, 5.2);
  for (const s of [-2.3, 2.3]) b.at(1.4, 1.75, s).box(0.16, 3.5, 0.16);
  // kenmerkende rode entreedeuren
  b.col(ROOD).mat(0.42, 0.05).at(-1.45, 1.15, -0.55).box(0.12, 2.3, 0.98).at(-1.45, 1.15, 0.55).box(0.12, 2.3, 0.98);
  b.col([0.62, 0.64, 0.65])
    .mat(0.3, 0.8)
    .at(-1.38, 1.05, -0.14)
    .cyl(0.018, 0.018, 0.6, 8)
    .at(-1.38, 1.05, 0.14)
    .cyl(0.018, 0.018, 0.6, 8);
  // subtiel verlicht kruis boven de luifel
  b.col([0.75, 0.74, 0.7])
    .mat(0.3, 0.2, 1)
    .at(-1.55, 5.3, 0)
    .box(0.12, 2.2, 0.16)
    .at(-1.55, 5.75, 0)
    .box(0.12, 0.16, 1.3);
  plaatsMesh(scene, b.build(), x, y, z, 0.35, 'emmaus_entree');
}

/** Stadsplein / DE KOM: vierkante houten plantenbakken en opvallende oranje bloempotten */
function stadspleinAccenten(scene, x, z) {
  const y = ground(x, z).h;
  const b = new GB();
  for (const [dx, dz] of [
    [-9, -6],
    [-4, -9],
    [5, -8],
    [10, -4],
  ]) {
    b.col([0.24, 0.15, 0.08]).mat(0.78).at(dx, 0.38, dz).rbox(1.5, 0.76, 1.5, 0.04);
    struikje(b, dx, 0.72, dz, 0.65);
  }
  for (const [dx, dz] of [
    [-1.5, -5.5],
    [2.5, -5.5],
    [7.2, -1.8],
  ]) {
    b.col(ORANJE).mat(0.45).at(dx, 0.32, dz).cyl(0.36, 0.26, 0.64, 14);
    struikje(b, dx, 0.6, dz, 0.36);
  }
  plaatsMesh(scene, b.build(), x, y, z, 0, 'stadsplein_potten');
  for (const [dx, dz] of [
    [-9, -6],
    [-4, -9],
    [5, -8],
    [10, -4],
  ])
    poles.add({ x: x + dx, z: z + dz, y, r: 0.92 });
  for (const [dx, dz] of [
    [-1.5, -5.5],
    [2.5, -5.5],
    [7.2, -1.8],
  ])
    poles.add({ x: x + dx, z: z + dz, y, r: 0.42 });
}

export function buildBuurt(scene) {
  // Kerktorens met spits, kruis/weerhaan en wijzerplaten (meteen zichtbaar op afstand)
  kerktoren(scene, 762.59, -1328.21, 33.53, 25.2, 2.6, 8.5, 'nikolaaskerk_spits');
  kerktoren(scene, 630.58, 2664.59, 24.04, 17.6, 2.1, 6.2, 'dorpskerk_vreeswijk_spits');
  kerktoren(scene, 623.29, -1126.3, 11.4, 0, 0, 5.4, 'dorpskerk_jutphaas_spits');

  // Buurtwinkelcentra, historische kernen en pleinaccenten zodra de tegel geladen is
  bij(-144.5, -2840, () => galecopEntree(scene, -144.5, -2840), 30);
  bij(-534, -1507, () => muntplein(scene, -534, -1507), 30);
  bij(16.8, 2447, () => hoogzandveld(scene, 16.8, 2447), 45);
  bij(736.2, 2546.5, () => ophaalbrug(scene, 736.2, 2546.5, -0.22), 25);
  handelskade(scene);
  bij(-375, 108, () => emmausEntree(scene, -375, 108), 25);
  bij(54, 72, () => stadspleinAccenten(scene, 54, 72), 25);
}
