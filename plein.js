// Raadstede ("De Kuil") in Nieuwegein: verlaagd amfitheater-plein met trappenpartij, zitbanken,
// plantenbakken, donkergeperforeerde voronoi-balustrade, lagere winkelpui-galerij en glazen lift.
import * as T from 'three';
import { G, addSeg, clamp } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { opTegel, straatvlak, straatkleur } from '../../engine/wereld/world.js';
import { Glaslift } from '../../engine/wereld/glaslift.js';

const X_W = -18.0; // westelijke rand (bovenplein ~2,72 m)
const X_SW = -16.6; // bovenkant westtrap
const X_L0 = -8.0; // voet westtrap / westrand lagere kuil
const X_L1 = 14.8; // oostelijke keerwand / balustrade
const X_E = 16.0; // oostelijke rand (bovenplein ~3,76 m)

const Z_N = -70.0; // noordelijke rand (bovenplein 2,72 -> 3,74 m)
const Z_SN = -68.2; // bovenkant noordtrap
const Z_L0 = -58.5; // voet noordtrap / noordrand lagere kuil
const Z_L1 = -40.4; // zuidelijke keerwand / winkelpui beneden / balustrade
const Z_S = -38.0; // zuidelijke rand (bovenplein 2,80 -> 3,76 m, vrij van de winkel op -35,6)

const Y_LOW = -0.96; // vloer van de kuil (exact uit AHN)
const Y_WEST = 2.72;
const Y_EAST = 3.76;
const Y_TOP = 2.72; // noord- en westtrap sluiten hier direct op aan

const STEEN_LICHT = [0.27, 0.28, 0.3];
const STEEN_TEGEL2 = [0.33, 0.34, 0.36];
const STEEN_TEGEL3 = [0.21, 0.22, 0.24];
const STEEN_TREDE = [0.46, 0.46, 0.45];
const STEEN_STOOT = [0.27, 0.28, 0.29];
const BETON = [0.4, 0.41, 0.43];
const BETON_DONKER = [0.19, 0.2, 0.22];
const HOUT = [0.4, 0.25, 0.13];
const STAAL = [0.11, 0.12, 0.13];
const GROEN = [0.09, 0.22, 0.06];
const GROEN2 = [0.14, 0.29, 0.09];
const AARDE = [0.11, 0.075, 0.045];

const lerp = (a, b, t) => a + (b - a) * t;
const yNoord = x => lerp(Y_WEST, Y_EAST - 0.02, clamp((x - X_W) / (X_E - X_W), 0, 1));
const yZuid = x => lerp(2.8, Y_EAST, clamp((x - X_W) / (X_E - X_W), 0, 1));

// Bestrating op beide tegels (-1,0 voor x<=0 en 0,0 voor x>=0); straatvlak wordt nooit door gaten.grond weggeknipt
opTegel.push(t => {
  if (t.iy !== 0 || (t.ix !== -1 && t.ix !== 0)) return;
  const plein = straatkleur(t, t.ix === -1 ? -24 : 20, -52, 14);
  const v = (x0, x1, z0, z1, h, s = plein) => ({ x0, x1, z0, z1, h, ...s });
  const V = [];
  if (t.ix === -1) {
    // Westelijke helft van de lage kuil
    V.push(v(X_L0 - 0.6, 0.0, Z_L0 - 0.6, Z_L1, Y_LOW));
    // Westelijk bovenplein-aansluitvlak
    V.push(v(X_W - 0.3, X_SW, Z_SN, Z_L1, Y_WEST));
  } else {
    // Oostelijke helft van de lage kuil
    V.push(v(0.0, X_L1 + 0.05, Z_L0 - 0.6, Z_L1, Y_LOW));
    // Oostelijk bovenplein-aansluitvlak
    V.push(v(X_L1, X_E + 0.3, Z_N - 0.3, Z_S + 0.3, Y_EAST));
  }
  straatvlak(t, V);
});

/** Genereer de kenmerkende donkergrijze voronoi-/bladpatroon balustrade als transparante CanvasTexture. */
function voronoiBalustradeTex() {
  const w = 512,
    h = 256;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  // Vol donkerstaal vlak
  ctx.fillStyle = '#2d3136';
  ctx.fillRect(0, 0, w, h);

  // Subtiele lichte rand langs boven- en onderregel
  ctx.fillStyle = '#3c4147';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 14, w, 14);

  // Organische voronoi-achtige uitsparingen (destination-out)
  ctx.globalCompositeOperation = 'destination-out';
  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const cols = 10,
    rows = 5;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = ((c + 0.5 + (rnd() - 0.5) * 0.42) / cols) * w;
      const cy = 22 + ((r + 0.5 + (rnd() - 0.5) * 0.35) / rows) * (h - 46);
      const rx = 14 + rnd() * 10;
      const ry = 12 + rnd() * 9;
      ctx.beginPath();
      const n = 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.35;
        const k = 0.78 + rnd() * 0.32;
        const px = cx + Math.cos(a) * rx * k;
        const py = cy + Math.sin(a) * ry * k;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  return tex;
}

/** Schuinlopend verbindingsvlak (quad) tussen vier hoekpunten voor naadloze aansluiting op het bovenplein. */
function schuinVlak(b, p0, p1, p2, p3, col, rough = 0.85) {
  b.col(col)
    .mat(rough)
    .at()
    .grid(
      [
        [p0, p1],
        [p3, p2],
      ],
      false
    );
}

/** Voeg een plantenbak met groenstruik toe op hoogte y; voet = zo ver loopt de bak naar beneden door, voor een bak op de treden */
function voegPlanter(
  b,
  x,
  y,
  z,
  w = 1.6,
  d = 1.6,
  h = 0.72,
  houtBak = true,
  struikH = 1.05,
  zaad = 1,
  voet = houtBak ? 0.5 : 0
) {
  b.col(houtBak ? HOUT : STEEN_STOOT)
    .mat(0.8)
    .at(x, y + (h - voet) / 2, z)
    .box(w, h + voet, d);
  b.col(houtBak ? [0.28, 0.18, 0.1] : STEEN_LICHT)
    .mat(0.75)
    .at(x, y + h + 0.03, z)
    .box(w + 0.08, 0.07, d + 0.08);
  b.col(AARDE)
    .mat(0.95)
    .at(x, y + h + 0.01, z)
    .box(w - 0.14, 0.04, d - 0.14);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i * 2.39996 + zaad) % (Math.PI * 2);
    const rr = 0.08 + (((i * 37) % 100) / 100) * (Math.min(w, d) * 0.36);
    b.col(i % 2 ? GROEN : GROEN2).mat(0.88);
    b.blad(
      [x + Math.cos(a) * rr, y + h + 0.02, z + Math.sin(a) * rr],
      a,
      struikH * (0.72 + ((i * 17) % 10) * 0.05),
      0.46 + ((i * 13) % 7) * 0.045,
      0.16
    );
  }
}

/** houten zitbank zonder leuning op zithoogte, langs een trede of op de vloer */
function voegTrapBank(b, x, y, z, len, langs = 'x') {
  const zet = (u, h, v) => (langs === 'x' ? b.at(x + u, y + h, z + v) : b.at(x + v, y + h, z + u)),
    maat = (l, h, d) => (langs === 'x' ? [l, h, d] : [d, h, l]);
  b.col(HOUT).mat(0.68);
  for (const v of [-0.14, 0, 0.14]) zet(0, 0.43, v).box(...maat(len, 0.05, 0.12));
  b.col(STAAL).mat(0.45, 0.5);
  for (const u of [-len / 2 + 0.3, 0, len / 2 - 0.3]) {
    zet(u, 0.38, 0).box(...maat(0.06, 0.05, 0.38));
    for (const v of [-0.14, 0.14]) zet(u, 0.18, v).box(...maat(0.05, 0.36, 0.05));
  }
}

let built = false;

export async function buildPlein(sc) {
  if (built) return;
  built = true;

  const b = new GB();
  const blok = (x0, x1, y0, y1, z0, z1) =>
    b.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0);

  // 1. Sluitranden bovenplein (noord- en zuidstrook hellen vloeiend van west 2,72/2,80 m naar oost 3,76 m, met tegelpatroon)
  const N_SEG = 24;
  const tegelKleur = (i, j) => ((i + j) % 3 === 0 ? STEEN_TEGEL2 : (i + j) % 3 === 1 ? STEEN_LICHT : STEEN_TEGEL3);
  for (let i = 0; i < N_SEG; i++) {
    const x0 = lerp(X_W - 0.3, X_E + 0.3, i / N_SEG);
    const x1 = lerp(X_W - 0.3, X_E + 0.3, (i + 1) / N_SEG);
    // Noord-overgangsstrook (2 rijen stenen)
    const yn0 = yNoord(x0),
      yn1 = yNoord(x1);
    const yn0i = lerp(Y_TOP, Y_EAST, clamp((x0 - X_W) / (X_E - X_W), 0, 1));
    const yn1i = lerp(Y_TOP, Y_EAST, clamp((x1 - X_W) / (X_E - X_W), 0, 1));
    const zmN = (Z_N - 0.3 + Z_SN) / 2;
    schuinVlak(
      b,
      [x0, yn0, Z_N - 0.3],
      [x1, yn1, Z_N - 0.3],
      [x1, (yn1 + yn1i) / 2, zmN],
      [x0, (yn0 + yn0i) / 2, zmN],
      tegelKleur(i, 0),
      0.86
    );
    schuinVlak(
      b,
      [x0, (yn0 + yn0i) / 2, zmN],
      [x1, (yn1 + yn1i) / 2, zmN],
      [x1, yn1i, Z_SN],
      [x0, yn0i, Z_SN],
      tegelKleur(i, 1),
      0.86
    );
    // Stevige randonderkant noord zodat er nooit een kier onderdoor schijnt
    b.col(BETON)
      .mat(0.9)
      .at((x0 + x1) / 2, (yn0 + Y_LOW) / 2 - 0.2, Z_SN)
      .box(x1 - x0 + 0.04, yn0 - Y_LOW + 0.4, 0.28);

    // Zuid-overgangsstrook (boven de winkelpui in de kuil, 3 rijen donkere Raadstede-tegels)
    const yz0 = yZuid(x0),
      yz1 = yZuid(x1);
    const zR = [Z_L1, lerp(Z_L1, Z_S + 0.3, 1 / 3), lerp(Z_L1, Z_S + 0.3, 2 / 3), Z_S + 0.3];
    for (let j = 0; j < 3; j++) {
      schuinVlak(
        b,
        [x0, yz0, zR[j]],
        [x1, yz1, zR[j]],
        [x1, yz1, zR[j + 1]],
        [x0, yz0, zR[j + 1]],
        tegelKleur(i, j),
        0.86
      );
    }
    // Dikke betonnen dekplaat-rand op z = Z_L1
    b.col(BETON_DONKER)
      .mat(0.8)
      .at((x0 + x1) / 2, yz0 - 0.14, Z_L1 + 0.18)
      .box(x1 - x0 + 0.04, 0.3, 0.46);
  }
  // Westelijke dikte onder het bovenplein
  b.col(BETON)
    .mat(0.9)
    .at(X_SW - 0.12, (Y_WEST + Y_LOW) / 2, (Z_SN + Z_L1) / 2)
    .box(0.32, Y_WEST - Y_LOW + 0.3, Z_L1 - Z_SN + 0.6);

  // 2. Oostelijke verticale keerwand (x = X_L1, van z = Z_SN tot Z_L1)
  b.col(BETON).mat(0.84);
  blok(X_L1, X_L1 + 0.45, Y_LOW - 0.3, Y_EAST - 0.02, Z_SN - 0.4, Z_L1 + 0.4);
  // Decoratieve verticale voegen in de oostwand
  b.col(BETON_DONKER).mat(0.8);
  for (let z = Z_SN + 2.0; z < Z_L1 - 0.5; z += 3.2) {
    b.at(X_L1 - 0.01, (Y_LOW + Y_EAST) / 2, z).box(0.04, Y_EAST - Y_LOW, 0.06);
  }
  // Afdekband langs de oostelijke bovenrand
  b.col(BETON_DONKER)
    .mat(0.65)
    .at(X_L1 + 0.22, Y_EAST - 0.08, (Z_SN + Z_L1) / 2)
    .box(0.56, 0.18, Z_L1 - Z_SN + 0.6);

  // 3. Zuidelijke keerwand met lagere winkelpui-galerij
  // Westelijke helft van zuidwand (dicht beton met reliëf-voegen naast de westtrap)
  b.col(BETON).mat(0.84);
  blok(X_W - 0.3, X_L0, Y_LOW - 0.3, 2.86, Z_L1, Z_L1 + 0.45);
  // Lagere winkelfaçade van x = X_L0 (-8) tot x = 10.6 (vrij van glazen lift rechts)
  const F_Y0 = Y_LOW;
  const F_Y1 = 2.65;
  // Donkere pui-achterwand
  b.col([0.14, 0.15, 0.17])
    .mat(0.7)
    .at(1.3, (F_Y0 + F_Y1) / 2, Z_L1 + 0.42)
    .box(19.0, F_Y1 - F_Y0, 0.2);
  // Warme etalage-panelen met donker kozijnritme
  const puiKleuren = [
    [0.72, 0.13, 0.11], // rode accentpui (Pets Place stijl)
    [0.86, 0.84, 0.78], // lichte etalage
    [0.88, 0.83, 0.72], // warme winkelpui
    [0.18, 0.42, 0.32], // groen accent
    [0.85, 0.85, 0.84], // neutrale etalage
  ];
  const BAY = 3.7;
  for (let i = 0; i < 5; i++) {
    const bx0 = X_L0 + 0.25 + i * BAY;
    const bxc = bx0 + (BAY - 0.2) / 2;
    const col = puiKleuren[i % puiKleuren.length];
    // Verlichte etalage-achtergrond
    b.col(col)
      .mat(0.45, 0, 0.22)
      .at(bxc, F_Y0 + 1.45, Z_L1 + 0.26)
      .box(BAY - 0.48, 2.45, 0.08);
    // Donker aluminium glasframe
    b.col(STAAL).mat(0.42, 0.55);
    b.at(bx0, F_Y0 + 1.8, Z_L1 + 0.16).box(0.14, 3.6, 0.22);
    b.at(bxc, F_Y0 + 2.75, Z_L1 + 0.16).box(BAY, 0.16, 0.24);
    b.at(bxc, F_Y0 + 0.12, Z_L1 + 0.16).box(BAY, 0.24, 0.22);
    // Middenstijl
    b.at(bxc, F_Y0 + 1.45, Z_L1 + 0.18).box(0.06, 2.45, 0.1);
  }
  b.at(X_L0 + 0.25 + 5 * BAY, F_Y0 + 1.8, Z_L1 + 0.16).box(0.14, 3.6, 0.22);
  // Betonwand rechts van de winkelpui achter de glazen lift
  b.col(BETON).mat(0.84);
  blok(10.6, X_L1 + 0.45, Y_LOW - 0.3, Y_EAST, Z_L1, Z_L1 + 0.45);
  // Sluitende luifel/betonbalk boven de etalages tot aan het zuidelijk bovenplein
  b.col(BETON)
    .mat(0.82)
    .at(1.3, 2.95, Z_L1 + 0.24)
    .box(19.0, 0.72, 0.5);

  // 4. Grote amfitheater-trappenpartij ("de zittrap") aan West- en Noordzijde
  const N_ST = 19;
  const stY = i => lerp(Y_LOW, Y_TOP, (i + 1) / N_ST);
  const stDY = (Y_TOP - Y_LOW) / N_ST;
  const dxW = (X_L0 - X_SW) / N_ST; // ~0.453 m
  const dzN = (Z_L0 - Z_SN) / N_ST; // ~0.511 m

  for (let i = 0; i < N_ST; i++) {
    const yTop = stY(i);
    const h = yTop - Y_LOW;
    const xFront = X_L0 - i * dxW;
    const xBack = i === N_ST - 1 ? X_SW - 0.1 : X_L0 - (i + 1) * dxW;
    const zFront = Z_L0 - i * dzN;
    const zBack = i === N_ST - 1 ? Z_SN - 0.1 : Z_L0 - (i + 1) * dzN;

    // Westelijke trapvleugel (inclusief vloeiende L-hoek met noordtrap)
    b.col(STEEN_STOOT).mat(0.84);
    b.at((xFront + xBack) / 2, Y_LOW + h / 2, (zBack + Z_L1) / 2).box(xFront - xBack + 0.02, h, Z_L1 - zBack);
    b.col(STEEN_TREDE).mat(0.76);
    b.at((xFront + xBack) / 2, yTop - 0.025, (zBack + Z_L1) / 2).box(xFront - xBack + 0.06, 0.06, Z_L1 - zBack);

    // Noordelijke trapvleugel (van xFront tot oostelijke keerwand X_L1)
    if (xFront < X_L1) {
      b.col(STEEN_STOOT).mat(0.84);
      b.at((xFront + X_L1) / 2, Y_LOW + h / 2, (zFront + zBack) / 2).box(
        X_L1 - xFront + 0.04,
        h,
        zFront - zBack + 0.02
      );
      b.col(STEEN_TREDE).mat(0.76);
      b.at((xFront + X_L1) / 2, yTop - 0.025, (zFront + zBack) / 2).box(
        X_L1 - xFront + 0.04,
        0.06,
        zFront - zBack + 0.06
      );
    }
  }
  // Extra 5 bovenste treden op de oostelijke helft van de noordtrap (waar het bovenplein oploopt naar 3,74 m)
  const N_EX = 5;
  for (let j = 0; j < N_EX; j++) {
    const xStart = lerp(2.0, X_L1 - 4.0, j / N_EX);
    const yT = lerp(Y_TOP, Y_EAST - 0.04, (j + 1) / N_EX);
    const zBack = Z_SN - 0.05;
    const zFront = Z_SN + (N_EX - j) * 0.42;
    b.col(STEEN_STOOT)
      .mat(0.84)
      .at((xStart + X_L1) / 2, (Y_TOP + yT) / 2 - 0.05, (zFront + zBack) / 2)
      .box(X_L1 - xStart, yT - Y_TOP + 0.1, zFront - zBack);
    b.col(STEEN_TREDE)
      .mat(0.76)
      .at((xStart + X_L1) / 2, yT - 0.025, (zFront + zBack) / 2)
      .box(X_L1 - xStart, 0.06, zFront - zBack + 0.05);
  }

  // Geïntegreerde houten zitbanken langs de treden
  voegTrapBank(b, 1.5, stY(4), Z_L0 - 4 * dzN - 0.25, 4.6, 'x');
  voegTrapBank(b, 6.2, stY(9), Z_L0 - 9 * dzN - 0.25, 4.6, 'x');
  voegTrapBank(b, X_L0 - 5 * dxW - 0.22, stY(5), -48.1, 3.0, 'z');
  voegTrapBank(b, X_L0 - 11 * dxW - 0.22, stY(11), -52.5, 3.8, 'z');

  // Strakke zwarte stalen trapleuningen (west, hoek en noord)
  b.col(STAAL).mat(0.4, 0.6);
  const leuning = (x0, y0, z0, x1, y1, z1) => {
    b.bar(x0, y0 + 0.96, z0, x1, y1 + 0.96, z1, 0.032, 8);
    b.bar(x0, y0 + 0.48, z0, x1, y1 + 0.48, z1, 0.018, 6);
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      b.at(lerp(x0, x1, u), lerp(y0, y1, u) + 0.48, lerp(z0, z1, u)).box(0.045, 0.96, 0.045);
    }
  };
  leuning(X_SW, Y_TOP, -41.0, X_L0, Y_LOW, -41.0);
  leuning(X_SW, Y_TOP, -50.0, X_L0, Y_LOW, -50.0);
  leuning(-2.0, Y_TOP, Z_SN, -2.0, Y_LOW, Z_L0);
  leuning(9.0, Y_TOP, Z_SN, 9.0, Y_LOW, Z_L0);

  // Plantenbakken op de traptreden + groot verhoogd groenperk in het midden van de kuil (zoals center_W.jpg)
  voegPlanter(b, -11.4, stY(7), -45.2, 1.8, 1.8, 0.65, true, 1.35, 11);
  voegPlanter(b, -3.5, stY(10), -63.4, 1.9, 1.6, 0.65, true, 1.25, 23);
  voegPlanter(b, 5.2, stY(6), -61.2, 1.7, 1.7, 0.65, true, 1.15, 37);
  // Centraal perk op de verlaagde vloer
  voegPlanter(b, 2.2, Y_LOW, -49.8, 5.4, 3.4, 0.48, false, 1.15, 53);

  // Enkele rechte bankjes op het onderste plein
  voegTrapBank(b, 2.2, Y_LOW, -47.4, 3.2, 'x');
  voegTrapBank(b, 9.2, Y_LOW, -53.2, 3.2, 'z');

  // Brugdekje vanaf glazen lift op bovenverdieping (+3,76 m) naar oostelijk bovenplein (x=14,8)
  b.col(BETON_DONKER)
    .mat(0.6)
    .at(14.3, Y_EAST - 0.14, -43.2)
    .box(1.5, 0.28, 3.0);

  // Stalen stijlen en boven-/onderregel voor de voronoi-balustrades
  const railZ0 = Z_SN,
    railZ1 = Z_L1;
  const railX0 = X_L0,
    railX1 = X_L1;
  b.col(STAAL).mat(0.42, 0.55);
  // Oostelijke rand (met opening bij liftbrug tussen z = -44.5 en -41.9)
  for (const [za, zb] of [
    [railZ0, -44.5],
    [-41.9, railZ1],
  ]) {
    b.at(X_L1 + 0.06, Y_EAST + 1.12, (za + zb) / 2).box(0.08, 0.07, zb - za);
    b.at(X_L1 + 0.06, Y_EAST + 0.08, (za + zb) / 2).box(0.08, 0.08, zb - za);
    const nP = Math.max(2, Math.round((zb - za) / 2.8));
    for (let k = 0; k <= nP; k++) {
      b.at(X_L1 + 0.06, Y_EAST + 0.58, lerp(za, zb, k / nP)).box(0.075, 1.16, 0.075);
    }
    addSeg([X_L1 + 0.06, za, X_L1 + 0.06, zb, Y_EAST - 0.2, Y_EAST + 1.4], 'raadstede');
  }
  // Zuidelijke rand
  for (let i = 0; i <= 8; i++) {
    const px = lerp(railX0, railX1, i / 8);
    const py = yZuid(px);
    b.at(px, py + 0.58, Z_L1 + 0.06).box(0.075, 1.16, 0.075);
  }
  b.at((railX0 + railX1) / 2, (yZuid(railX0) + yZuid(railX1)) / 2 + 1.12, Z_L1 + 0.06).box(railX1 - railX0, 0.07, 0.08);
  addSeg([railX0, Z_L1 + 0.06, railX1, Z_L1 + 0.06, 2.8, Y_EAST + 1.4], 'raadstede');

  const mesh = new T.Mesh(b.build(), propMat());
  mesh.name = 'nieuwegein-raadstede-kuil';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  sc.add(mesh);

  // 5. Perforated Voronoi steel balustrade panels (alphaTest zodat licht & zicht erdoorheen vallen!)
  const vTex = voronoiBalustradeTex();
  const makeBal = (len, h, rep) => {
    const t = vTex.clone();
    t.needsUpdate = true;
    t.repeat.set(rep, 1);
    const mat = new T.MeshStandardMaterial({
      map: t,
      alphaTest: 0.45,
      side: T.DoubleSide,
      roughness: 0.48,
      metalness: 0.55,
    });
    return new T.Mesh(new T.PlaneGeometry(len, h), mat);
  };
  // Oostelijke panelen
  for (const [za, zb] of [
    [railZ0, -44.5],
    [-41.9, railZ1],
  ]) {
    const len = zb - za;
    const m = makeBal(len, 1.04, Math.max(1, Math.round(len / 2.2)));
    m.position.set(X_L1 + 0.06, Y_EAST + 0.6, (za + zb) / 2);
    m.rotation.y = Math.PI / 2;
    m.castShadow = true;
    sc.add(m);
  }
  // Zuidelijk paneel (tussen x=-8 en x=14.8, meelopend met helling van het bovenplein)
  const sLen = railX1 - railX0;
  const sAng = Math.atan2(yZuid(railX1) - yZuid(railX0), sLen);
  const sPanel = makeBal(Math.hypot(sLen, yZuid(railX1) - yZuid(railX0)), 1.04, Math.round(sLen / 2.2));
  sPanel.position.set((railX0 + railX1) / 2, (yZuid(railX0) + yZuid(railX1)) / 2 + 0.6, Z_L1 + 0.06);
  sPanel.rotation.z = sAng;
  sPanel.castShadow = true;
  sc.add(sPanel);

  // 6. Werkende glazen lift in de zuidoosthoek (Raadstede beneden -0.96 m <-> boven +3.76 m)
  new Glaslift(sc, {
    x: 12.6,
    z: -43.2,
    rot: Math.PI / 2, // kant -1 = west (benedenplein), kant +1 = oost (brug naar bovenplein)
    titel: 'Raadstede',
    sub: 'Lift',
    huis: null,
    lagen: [
      { y: Y_LOW, naam: 'Raadstede beneden', kort: '0', kanten: [-1], namen: { '-1': 'Kuil' } },
      { y: Y_EAST, naam: 'Raadstede boven', kort: '1', kanten: [1], namen: { 1: 'Bovenplein' } },
    ],
  });

  // 7. Botsingen op de verticale keerwanden & plantenbakken
  addSeg([X_L1 + 0.05, Z_SN, X_L1 + 0.05, Z_L1, Y_LOW - 0.5, Y_EAST + 0.2], 'raadstede');
  addSeg([X_L0, Z_L1 + 0.05, 10.6, Z_L1 + 0.05, Y_LOW - 0.5, 2.8], 'raadstede');
  addSeg([10.6, Z_L1 + 0.05, X_L1, Z_L1 + 0.05, Y_LOW - 0.5, Y_EAST + 0.2], 'raadstede');
  // Centrale plantenbak
  addSeg([-0.5, -51.5, 4.9, -51.5, Y_LOW, Y_LOW + 0.7], 'raadstede');
  addSeg([4.9, -51.5, 4.9, -48.1, Y_LOW, Y_LOW + 0.7], 'raadstede');
  addSeg([4.9, -48.1, -0.5, -48.1, Y_LOW, Y_LOW + 0.7], 'raadstede');
  addSeg([-0.5, -48.1, -0.5, -51.5, Y_LOW, Y_LOW + 0.7], 'raadstede');

  // 8. Loopvlakken (G.plats) zodat speler en voetgangers vloeiend lopen over kuil, trappen en bovenranden
  G.plats.push(
    // Lage kuil
    {
      x: (X_L0 + X_L1) / 2,
      z: (Z_L0 + Z_L1) / 2,
      c: 1,
      s: 0,
      l: (X_L1 - X_L0) / 2 + 0.4,
      w: (Z_L1 - Z_L0) / 2 + 0.4,
      h: Y_LOW,
      max: 2.0,
      cl: 14,
    },
    // Westelijke traphelling (x = -16.6 -> -8.0: omhoog richting -X => c=-1, s=0)
    {
      x: (X_SW + X_L0) / 2,
      z: (Z_L0 + Z_L1) / 2,
      c: -1,
      s: 0,
      l: (X_L0 - X_SW) / 2,
      w: (Z_L1 - Z_L0) / 2,
      h: Y_LOW,
      sl: Y_TOP - Y_LOW,
      max: 3.4,
      cl: 14,
    },
    // Noordelijke traphelling (z = -68.2 -> -58.5: omhoog richting -Z => c=0, s=-1)
    {
      x: (X_L0 + X_L1) / 2,
      z: (Z_SN + Z_L0) / 2,
      c: 0,
      s: -1,
      l: (Z_L0 - Z_SN) / 2,
      w: (X_L1 - X_L0) / 2,
      h: Y_LOW,
      sl: Y_TOP - Y_LOW,
      max: 4.1,
      cl: 14,
    },
    // NW-hoek-overgang (diagonalen ondervangen door vlakke west/noord traphelling)
    {
      x: (X_SW + X_L0) / 2,
      z: (Z_SN + Z_L0) / 2,
      c: -0.7071,
      s: -0.7071,
      l: 5.5,
      w: 6.8,
      h: Y_LOW,
      sl: Y_TOP - Y_LOW,
      max: 3.4,
      cl: 14,
    },
    // Oostelijk bovenplein & liftbrug
    {
      x: (X_L1 + X_E) / 2,
      z: (Z_N + Z_S) / 2,
      c: 1,
      s: 0,
      l: (X_E - X_L1) / 2 + 0.4,
      w: (Z_S - Z_N) / 2 + 0.4,
      h: Y_EAST,
      cl: 14,
    },
    { x: 14.3, z: -43.2, c: 1, s: 0, l: 0.9, w: 1.5, h: Y_EAST, cl: 14 },
    // Westelijk bovenplein
    {
      x: (X_W + X_SW) / 2,
      z: (Z_N + Z_S) / 2,
      c: 1,
      s: 0,
      l: (X_SW - X_W) / 2 + 0.4,
      w: (Z_S - Z_N) / 2 + 0.4,
      h: Y_WEST,
      cl: 14,
    },
    // Noordelijk hellend bovenplein
    {
      x: (X_W + X_E) / 2,
      z: (Z_N + Z_SN) / 2,
      c: 1,
      s: 0,
      l: (X_E - X_W) / 2 + 0.4,
      w: (Z_SN - Z_N) / 2 + 0.4,
      h: Y_WEST,
      sl: Y_EAST - Y_WEST,
      cl: 14,
    },
    // Zuidelijk hellend bovenplein
    {
      x: (X_W + X_E) / 2,
      z: (Z_L1 + Z_S) / 2,
      c: 1,
      s: 0,
      l: (X_E - X_W) / 2 + 0.4,
      w: (Z_S - Z_L1) / 2 + 0.4,
      h: 2.8,
      sl: Y_EAST - 2.8,
      cl: 14,
    }
  );
}

export function updatePlein() {}
