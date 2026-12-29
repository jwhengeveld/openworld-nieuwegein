// De Oudegeinse molen in Park Oudegein: een wipwatermolen uit 1667. Vierkante ondertoren in riet, houten bovenhuis dat met de staart op de wind wordt gezet,
// wieken van bijna 24 meter en een scheprad in de molensloot. Plek, maat en hoogte komen uit de BAG en de hoogtemeting.
import * as T from 'three';
import { U, addSeg, tk, patch } from '../../engine/kern/core.js';
import { opTegel } from '../../engine/wereld/world.js';
import { GB } from '../../engine/bouw/geo.js';
import { inSpiegel, inVerte } from '../../engine/beeld/spiegel.js';
const PI = Math.PI,
  HP = PI / 2,
  GROEN = [0.018, 0.062, 0.036],
  WIT = [0.7, 0.7, 0.66],
  TEER = [0.03, 0.027, 0.025],
  HOUT = [0.15, 0.105, 0.066],
  ROOD = [0.3, 0.045, 0.028],
  IJZER = [0.055, 0.057, 0.06];
export const MOLEN = { x: -222.8, z: 709.7, y: 0.8, draai: -0.529, wind: -2.36 }; // draai: stand van de ondertoren, wind: waar de wieken naartoe kijken (zuidwest)
const RIET = 1,
  PLANK = 2,
  STEEN = 3,
  DOEK = 4,
  DAK = 5;
/** vierkant met ronde hoeken op hoogte y: halve maat h, hoekstraal r */
const ring = (h, r, y, n = 7) => {
  const o = [];
  for (let k = 0; k < 4; k++)
    for (let i = 0; i <= n; i++) {
      const a = (k + i / n) * HP,
        c = Math.cos(k * HP + PI / 4) > 0 ? 1 : -1,
        s = Math.sin(k * HP + PI / 4) > 0 ? 1 : -1;
      o.push([c * (h - r) + Math.cos(a) * r, y, s * (h - r) + Math.sin(a) * r]);
    }
  o.push(o[0].slice());
  return o;
};
/** balk met rechthoekige doorsnede van a naar b; w is de maat dwars, d de dikte */
const balk = (b, x0, y0, z0, x1, y1, z1, w, d = w) => {
  const A = new T.Vector3(x0, y0, z0),
    B = new T.Vector3(x1, y1, z1),
    r = B.clone().sub(A),
    L = r.length();
  r.divideScalar(L);
  const s = Math.abs(r.y) > 0.99 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(r).normalize(),
    u = r.clone().cross(s);
  b.m.compose(
    A.add(B).multiplyScalar(0.5),
    new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(s, u, r)),
    new T.Vector3(1, 1, 1)
  );
  return b.box(w, d, L);
};

/** raam of deur in een schuin rieten vlak: kozijn met een eigen rieten lip; (d, y) = voorkant en onderkant, w x h = maat, ra = kant van de molen */
function gat(b, ra, d, y, w, h, diep, deur) {
  const c = Math.cos(ra),
    s = Math.sin(ra),
    P = (u, v, e) => [c * u + s * e, v, -s * u + c * e],
    doos = (u, v, e, a, g, q) => b.at(...P(u, v, e), 0, ra, 0).box(a, g, q);
  b.part = 0;
  b.col(WIT).mat(0.55);
  for (const e of [-1, 1]) doos(d - diep / 2, y + h / 2, e * (w / 2 + 0.04), diep, h + 0.1, 0.09);
  doos(d - diep / 2, y + h + 0.05, 0, diep, 0.1, w + 0.18);
  doos(d - diep / 2 + 0.02, y - 0.02, 0, diep + 0.06, 0.07, w + 0.2);
  if (deur) {
    b.part = PLANK;
    b.col(GROEN).mat(0.5);
    doos(d - 0.1, y + h / 2, 0, 0.06, h, w);
    b.part = 0;
    b.col(WIT).mat(0.5);
    for (const v of [0.18, 0.82]) doos(d - 0.06, y + h * v, 0, 0.02, 0.09, w * 0.92);
    b.col(IJZER).mat(0.4, 0.8);
    doos(d - 0.05, y + h * 0.5, w * 0.36, 0.05, 0.16, 0.035);
    b.at(...P(d - 0.02, y + h * 0.5, w * 0.3), 0, ra, 0).box(0.03, 0.025, 0.15);
    b.col([0.3, 0.29, 0.27]).mat(0.9);
    doos(d + 0.28, y - 0.1, 0, 0.62, 0.18, w + 0.4);
  } else {
    b.col([0.05, 0.06, 0.065]).mat(0.08, 0, 0);
    doos(d - 0.1, y + h / 2, 0, 0.02, h, w);
    b.col([0.42, 0.27, 0.12]).mat(0.2, 0, 1);
    doos(d - 0.092, y + h / 2, 0, 0.008, h * 0.94, w * 0.94);
    b.col(WIT).mat(0.5);
    doos(d - 0.07, y + h / 2, 0, 0.04, h, 0.035);
    for (const v of [0.33, 0.66]) doos(d - 0.07, y + h * v, 0, 0.04, 0.03, w);
    b.part = PLANK;
    b.col(GROEN).mat(0.5);
    for (const e of [-1, 1]) doos(d + 0.01, y + h / 2, e * (w * 0.75 + 0.1), 0.035, h + 0.06, w * 0.5);
  }
  // rieten lip: een zadeltje dat in het vlak overloopt
  b.part = RIET;
  b.col([0.24, 0.195, 0.135]).mat(0.95);
  const R = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5,
      L = [],
      uit = d + 0.16 - u * (diep + 0.55),
      op = y + h + 0.1 + u * 0.62,
      br = (w / 2 + 0.34) * (1 - 0.3 * u * u);
    for (let k = 0; k <= 12; k++) {
      const e = -1 + k / 6,
        bol = (1 - e * e) * 0.24 * (1 - u * 0.35);
      L.push(P(uit - Math.abs(e) ** 3 * 0.05, op + bol - Math.abs(e) ** 4 * 0.26 * (1 - u * 0.6), e * br));
    }
    R.push(L);
  }
  const V = R[0].map((q, k) => {
    const e = -1 + k / 6;
    const p = P(d + 0.06, y + h + 0.02 + (1 - e * e) * 0.1 - Math.abs(e) ** 4 * 0.3, e * (w / 2 + 0.3));
    return p;
  });
  b.at().grid([V, R[0]], false);
  b.at().grid(R, false);
  b.part = 0;
}

function onder() {
  const b = new GB();
  b.part = STEEN;
  b.col([0.235, 0.098, 0.066]).mat(0.9).at(0, 0.2, 0).box(6.12, 1.4, 6.12);
  b.part = RIET;
  b.col([0.255, 0.205, 0.14])
    .mat(0.96)
    .at()
    .grid(
      [
        [0.92, 3.0, 0.3],
        [0.74, 3.36, 0.5],
        [0.8, 3.46, 0.55],
        [0.98, 3.47, 0.58],
        [1.3, 3.36, 0.58],
        [1.9, 3.12, 0.56],
        [2.8, 2.76, 0.52],
        [3.8, 2.36, 0.48],
        [4.7, 2.02, 0.44],
        [5.5, 1.75, 0.4],
        [6.05, 1.6, 0.36],
        [6.12, 1.48, 0.3],
      ].map(([y, h, r]) => ring(h, r, y)),
      false
    );
  b.part = 0;
  b.col(GROEN).mat(0.5).at(0, 6.2, 0).box(3.36, 0.22, 3.36);
  b.col(WIT).at(0, 6.34, 0).box(3.46, 0.06, 3.46);
  b.col(TEER).mat(0.8).at(0, 6.5, 0).box(2.5, 0.5, 2.5);
  gat(b, PI, 3.62, 0.32, 1.02, 1.98, 1.0, 1);
  gat(b, HP, 3.2, 1.75, 0.74, 0.86, 0.72);
  gat(b, -HP, 3.2, 1.75, 0.74, 0.86, 0.72);
  for (const a of [PI, HP, -HP]) gat(b, a, 2.34, 4.05, 0.5, 0.55, 0.6);
  // scheprad: gemetselde waterloop met houten kast en de as
  b.part = STEEN;
  b.col([0.21, 0.1, 0.072]).mat(0.92);
  for (const u of [3.34, 4.14]) b.at(u, -0.45, 0).box(0.2, 1.5, 6.6);
  b.part = 0;
  b.col([0.32, 0.31, 0.29]).mat(0.9);
  for (const u of [3.34, 4.14]) b.at(u, 0.33, 0).box(0.26, 0.09, 6.7);
  b.part = PLANK;
  b.col(TEER).mat(0.8);
  for (const u of [3.47, 4.01]) {
    const R = [[], []];
    for (let k = 0; k <= 16; k++) {
      const a = -0.12 + (k / 16) * (PI + 0.24);
      R[0].push([u, 1.0 + Math.sin(a) * 1.55, Math.cos(a) * 1.55]);
      R[1].push([u, 1.0 + Math.sin(a) * 2.42, Math.cos(a) * 2.42]);
    }
    b.at().grid(R, true).grid(R, false);
  }
  {
    const R = [[], []];
    for (let k = 0; k <= 16; k++) {
      const a = -0.12 + (k / 16) * (PI + 0.24);
      for (const [i, u] of [
        [0, 3.44],
        [1, 4.04],
      ])
        R[i].push([u, 1.0 + Math.sin(a) * 2.44, Math.cos(a) * 2.44]);
    }
    b.at().grid(R, true).grid(R, false);
  }
  b.part = 0;
  // kruipalen rond de molen, hekje op de waterloop, molenstenen tegen de gevel
  b.col([0.2, 0.185, 0.16]).mat(0.9);
  for (const a of [150, 180, 210, 240, 270, 300, 330, 0, 30]) {
    const e = (a * PI) / 180 - MOLEN.draai;
    b.at(Math.cos(e) * 10.9, 0.3, -Math.sin(e) * 10.9).cyl(0.11, 0.13, 1.5, 9);
    b.col(IJZER)
      .at(Math.cos(e) * 10.9, 0.86, -Math.sin(e) * 10.9)
      .cyl(0.125, 0.125, 0.05, 9)
      .col([0.2, 0.185, 0.16]);
  }
  b.col(WIT).mat(0.55);
  for (const z of [-3.1, 3.1]) {
    for (const u of [3.34, 4.14]) b.at(u, 0.85, z).box(0.09, 1.05, 0.09);
    for (const y of [0.8, 1.3]) b.at(3.74, y, z).box(0.9, 0.08, 0.05);
  }
  b.col([0.36, 0.345, 0.32]).mat(0.93);
  for (const [z, r, k] of [
    [2.15, 0.62, 0.24],
    [1.0, 0.5, 0.3],
  ]) {
    b.at(-3.52, r + 0.0, z, 0, 0, HP + k).cyl(r, r, 0.22, 28);
    b.col([0.1, 0.09, 0.08])
      .at(-3.6, r + 0.02, z, 0, 0, HP + k)
      .cyl(0.11, 0.11, 0.24, 12)
      .col([0.36, 0.345, 0.32]);
  }
  return b.build();
}

function huis() {
  const b = new GB(),
    X0 = -2.35,
    X1 = 2.45,
    W = 1.55,
    Y0 = 6.62,
    Y1 = 10.6,
    N = 13.9;
  b.part = PLANK;
  b.col(GROEN).mat(0.46);
  for (const s of [-1, 1]) b.at((X0 + X1) / 2, (Y0 + Y1) / 2, s * W).box(X1 - X0, Y1 - Y0, 0.07);
  const kap = s => {
    const L = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      L.push([s * ((W + 0.2) * (1 - u)), Y1 - 0.28 + (N - Y1 + 0.28) * u + Math.sin(u * PI) * 0.16]);
    }
    return L;
  };
  for (const [x, e] of [
    [X0, 1],
    [X1, 0],
  ]) {
    b.at(x, (Y0 + Y1) / 2, 0).box(0.07, Y1 - Y0, W * 2);
    const L = kap(-1),
      R = kap(1);
    b.at().grid(
      [
        L.map(q => [x, Math.max(q[1] - 0.06, Y1), q[0] * 0.96]),
        R.map(q => [x, Math.max(q[1] - 0.06, Y1), q[0] * 0.96]),
      ],
      !e
    );
  }
  b.part = DAK;
  b.col([0.052, 0.046, 0.042]).mat(0.78);
  for (const s of [-1, 1]) {
    const L = kap(s),
      o = 0.06;
    b.at().grid([L.map(q => [X0 - 0.22, q[1] + o, q[0]]), L.map(q => [X1 + 0.3, q[1] + o, q[0]])], s < 0);
    b.grid([L.map(q => [X0 - 0.22, q[1] - 0.03, q[0]]), L.map(q => [X1 + 0.3, q[1] - 0.03, q[0]])], s > 0);
  }
  // witte windveren, nok, hoeklijsten en onderrand
  b.part = 0;
  b.col(WIT).mat(0.5);
  for (const x of [X0 - 0.22, X1 + 0.3])
    for (const s of [-1, 1]) {
      const L = kap(s);
      for (let i = 0; i < 8; i++) balk(b, x, L[i][1] + 0.0, L[i][0], x, L[i + 1][1] + 0.0, L[i + 1][0], 0.05, 0.24);
    }
  balk(b, X0 - 0.24, N + 0.07, 0, X1 + 0.32, N + 0.07, 0, 0.22, 0.07);
  for (const x of [X0, X1]) for (const s of [-1, 1]) b.at(x, (Y0 + Y1) / 2, s * W).box(0.13, Y1 - Y0, 0.13);
  for (const y of [Y0 + 0.05, Y1 - 0.1]) {
    for (const s of [-1, 1]) b.at((X0 + X1) / 2, y, s * (W + 0.02)).box(X1 - X0, 0.1, 0.08);
    b.at(X1 + 0.02, y, 0).box(0.08, 0.1, W * 2);
    b.at(X0 - 0.02, y, 0).box(0.08, 0.1, W * 2);
  }
  b.col(GROEN);
  for (const s of [-1, 1]) {
    b.at(0.05, Y0 - 0.16, s * 0.92).box(5.9, 0.32, 0.3);
    b.col(WIT);
    for (const x of [-2.93, 3.03]) b.at(x, Y0 - 0.16, s * 0.92).box(0.06, 0.34, 0.32);
    b.col(GROEN);
  }
  b.part = PLANK;
  for (const [x, k] of [
    [1.62, 0.36],
    [-1.55, -0.36],
  ])
    b.at(x, Y0 - 0.55, 0, 0, 0, k).box(0.08, 1.15, 2.7);
  b.part = 0;
  // voorkant: opening voor de as, windpeluw en de baard met het jaartal
  b.col([0.012, 0.012, 0.012])
    .mat(0.95)
    .at(X1 + 0.045, 11.95, 0)
    .box(0.03, 1.05, 1.15);
  b.col(WIT).mat(0.5);
  balk(b, X1 + 0.1, 11.35, -1.42, X1 + 0.1, 11.35, 1.42, 0.3, 0.3);
  b.col(ROOD)
    .at(X1 + 0.28, 11.35, 0)
    .box(0.05, 0.16, 2.5);
  b.col(WIT);
  for (const s of [-1, 1]) balk(b, X1 + 0.06, 11.4, s * 0.66, X1 + 0.06, 12.5, s * 0.52, 0.09, 0.09);
  {
    const B = [],
      C = [];
    for (let k = 0; k <= 20; k++) {
      const e = -1 + k / 10,
        z = e * 1.22;
      B.push([X1 + 0.1, 11.2, z]);
      C.push([X1 + 0.1, 10.6 - 0.16 * Math.cos(e * PI * 2.5) - 0.14 * (1 - e * e), z]);
    }
    b.col(GROEN).mat(0.42).at().grid([B, C], false).grid([B, C], true);
    b.col(WIT);
    for (let k = 0; k < 20; k++) balk(b, ...C[k], ...C[k + 1], 0.05, 0.05);
    b.col([0.74, 0.52, 0.1]).mat(0.35, 0.3);
    const cijf = {
      1: [[0, 0.5, 0, -0.5]],
      6: [
        [0.5, 0.5, -0.4, 0.2],
        [-0.4, 0.2, -0.5, -0.4],
        [-0.5, -0.4, 0, -0.5],
        [0, -0.5, 0.5, -0.3],
        [0.5, -0.3, 0.4, 0],
        [0.4, 0, -0.45, -0.02],
      ],
      7: [
        [-0.5, 0.5, 0.5, 0.5],
        [0.5, 0.5, -0.2, -0.5],
      ],
    };
    [...'1667'].forEach((c, i) => {
      for (const [a, e, f, g] of cijf[c])
        b.bar(
          X1 + 0.14,
          10.86 + e * 0.26,
          0.48 - i * 0.32 - a * 0.19,
          X1 + 0.14,
          10.86 + g * 0.26,
          0.48 - i * 0.32 - f * 0.19,
          0.017,
          5
        );
    });
  }
  // zijraampjes, achterdeur, bordes
  for (const s of [-1, 1])
    for (const x of [-1.0, 1.15]) {
      b.col(WIT)
        .mat(0.5)
        .at(x, 8.75, s * (W + 0.04))
        .box(0.72, 0.86, 0.08);
      b.col([0.05, 0.06, 0.065])
        .mat(0.08)
        .at(x, 8.75, s * (W + 0.075))
        .box(0.58, 0.72, 0.03);
      b.col([0.42, 0.27, 0.12])
        .mat(0.2, 0, 1)
        .at(x, 8.75, s * (W + 0.088))
        .box(0.55, 0.69, 0.008);
      b.col(WIT)
        .mat(0.5)
        .at(x, 8.75, s * (W + 0.1))
        .box(0.035, 0.74, 0.03)
        .at(x, 8.75, s * (W + 0.1))
        .box(0.6, 0.03, 0.03);
    }
  b.part = PLANK;
  b.col([0.052, 0.13, 0.085])
    .mat(0.45)
    .at(X0 - 0.06, 7.72, 0)
    .box(0.05, 1.92, 0.92);
  b.part = 0;
  b.col(WIT).mat(0.5);
  for (const s of [-1, 1]) b.at(X0 - 0.07, 7.72, s * 0.5).box(0.07, 2.0, 0.09);
  b.at(X0 - 0.07, 8.74, 0).box(0.07, 0.09, 1.1);
  b.col(IJZER)
    .mat(0.4, 0.8)
    .at(X0 - 0.11, 7.7, 0.33)
    .box(0.05, 0.16, 0.04);
  // staart met trap, spruiten en schoren, onderaan het kruirad
  const t = (u, z = 0, op = 0) => [X0 - 0.25 - u * 6.7, 6.72 - u * 6.45 + op, z];
  b.col([0.4, 0.39, 0.36]).mat(0.7);
  for (const s of [-1, 1]) balk(b, ...t(0, s * 0.56), ...t(1, s * 0.56), 0.07, 0.26);
  b.col([0.3, 0.27, 0.22]).mat(0.85);
  for (let k = 0; k <= 25; k++) {
    const q = t(k / 26, 0, 0.06);
    b.at(...q).box(0.27, 0.045, 1.08);
  }
  b.col(WIT).mat(0.55);
  for (const s of [-1, 1]) {
    for (const u of [0, 0.2, 0.4, 0.6, 0.8, 0.985]) balk(b, ...t(u, s * 0.6), ...t(u, s * 0.6, 1.05), 0.055, 0.055);
    balk(b, ...t(0, s * 0.6, 1.05), ...t(1, s * 0.6, 1.05), 0.06, 0.05);
    balk(b, ...t(0, s * 0.6, 0.58), ...t(1, s * 0.6, 0.58), 0.045, 0.04);
  }
  b.col(WIT).mat(0.55);
  balk(b, X0 + 0.1, 10.95, 0, -10.75, 1.25, 0, 0.24, 0.28);
  balk(b, -1.35, 10.78, -4.15, -1.35, 10.78, 4.15, 0.26, 0.28);
  balk(b, 1.35, 10.78, -2.75, 1.35, 10.78, 2.75, 0.24, 0.26);
  for (const s of [-1, 1]) {
    balk(b, -1.35, 10.75, s * 4.0, -9.9, 2.25, s * 0.16, 0.15, 0.17);
    balk(b, 1.35, 10.75, s * 2.6, -9.5, 2.75, s * 0.16, 0.13, 0.15);
    b.col(GROEN);
    b.at(-1.35, 10.78, s * 4.1).box(0.28, 0.3, 0.14);
    b.at(1.35, 10.78, s * 2.7).box(0.26, 0.28, 0.14);
    b.col(WIT);
  }
  balk(b, -9.75, 2.1, 0, -9.75, 0.55, 0, 0.16, 0.16);
  b.col(HOUT).mat(0.75).at(-10.25, 1.72, 0, HP).cyl(0.1, 0.1, 1.0, 10);
  b.at(-10.25, 1.72, 0.52).tor(0.74, 0.035, 6, 30);
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4;
    b.bar(-10.25, 1.72, 0.52, -10.25 + Math.cos(a) * 0.92, 1.72 + Math.sin(a) * 0.92, 0.52, 0.025, 5);
  }
  b.col(IJZER).mat(0.5, 0.8).bar(-10.25, 1.62, -0.2, -10.75, 0.75, -1.9, 0.014, 4);
  // vangbalk en vangtouw
  b.col(WIT).mat(0.55);
  balk(b, X0 + 0.4, 12.55, 0.55, -5.4, 12.0, 0.55, 0.13, 0.15);
  b.col([0.42, 0.36, 0.25]).mat(0.9).bar(-5.3, 12.0, 0.55, -5.0, 5.2, 0.75, 0.014, 5);
  // as
  {
    const a = 0.18;
    b.col([0.17, 0.13, 0.09])
      .mat(0.7)
      .at(1.9, 11.95, 0, 0, 0, a - HP)
      .cyl(0.3, 0.3, 1.9, 14);
  }
  return b.build();
}

/** wieken: as langs +x (naar de wind), draaien tegen de klok in; elke wiek met hekwerk, windborden en een zeil dat voor twee derde staat */
function wieken() {
  const b = new GB(),
    R = 11.85,
    r0 = 2.1;
  b.col(IJZER).mat(0.45, 0.6).at(-0.35, 0, 0, 0, 0, HP).cyl(0.27, 0.3, 1.3, 16);
  b.at(0.12, 0, 0).rbox(1.02, 0.72, 0.72, 0.05);
  b.col(ROOD).mat(0.4).at(0.66, 0, 0, 0, 0, HP).cyl(0.17, 0.22, 0.1, 16);
  b.col(WIT).at(0.72, 0, 0, 0, 0, HP).cyl(0.09, 0.09, 0.05, 12);
  const NL = 24,
    B = 1.95,
    hoek = r => ((3 + 21 * Math.pow(1 - (r - r0) / (R - r0), 1.35)) * PI) / 180;
  for (let k = 0; k < 4; k++) {
    const w = k * HP,
      c = Math.cos(w),
      s = Math.sin(w),
      dx = k % 2 ? 0.24 : -0.14,
      P = (r, q, x = 0) => [dx + x + q * Math.tan(hoek(Math.max(r, r0))), r * c - q * s, r * s + q * c],
      L = (q0, q1, x, f) => {
        for (let i = 0; i < 12; i++) f(P(r0 + ((R - r0) * i) / 12, q0, x), P(r0 + ((R - r0) * (i + 1)) / 12, q1, x));
      };
    b.part = 0;
    b.col([0.115, 0.118, 0.125]).mat(0.42, 0.25);
    for (let i = 0; i < 6; i++) {
      const u = i / 6,
        v = (i + 1) / 6,
        d = 0.34 - (0.19 * (u + v)) / 2;
      balk(b, dx, (R + 0.05) * u * c, (R + 0.05) * u * s, dx, (R + 0.05) * v * c, (R + 0.05) * v * s, d, d);
    }
    b.col(WIT)
      .at(dx, (R + 0.06) * c, (R + 0.06) * s, -w)
      .box(0.165, 0.5, 0.165);
    b.col([0.21, 0.155, 0.1]).mat(0.8);
    for (let i = 0; i <= NL; i++) {
      const r = r0 + ((R - r0) * i) / NL;
      b.bar(...P(r, 0.3), ...P(r, -B), 0.024, 4);
    }
    for (const q of [-0.68, -1.32, -B]) L(q, q, 0, (a, e) => b.bar(...a, ...e, 0.022, 4));
    L(0.3, 0.3, 0, (a, e) => b.bar(...a, ...e, 0.02, 4));
    // windborden aan de voorkant
    b.part = PLANK;
    b.col([0.6, 0.6, 0.56]).mat(0.55);
    {
      const A = [],
        C = [],
        D = [];
      for (let i = 0; i <= 12; i++) {
        const r = r0 + ((R - r0) * i) / 12;
        A.push(P(r, 0.12, 0.1));
        C.push(P(r, 0.46, 0.03));
        D.push(P(r, 0.46, 0.0));
      }
      b.at().grid([A, C], false).grid([A, C], true);
      b.part = 0;
    }
    // zeil: bol tussen de latten, de rest opgerold tegen de roede
    b.part = DOEK;
    b.col([0.235, 0.072, 0.036]).mat(0.9);
    {
      const R1 = 9.0,
        M = [],
        n = 26;
      for (let i = 0; i <= n; i++) {
        const r = r0 + 0.1 + ((R1 - r0) * i) / n,
          rij = [];
        for (let j = 0; j <= 8; j++) {
          const q = -0.02 - ((B - 0.02) * j) / 8,
            bol =
              Math.sin((j / 8) * PI) * 0.07 + 0.035 * Math.abs(Math.sin((i / n) * PI * 8.5)) * Math.sin((j / 8) * PI);
          rij.push(P(r, q * (i === n ? 0.92 : 1), 0.05 - bol * 0.35));
        }
        M.push(rij);
      }
      const M2 = M.map(q => q.map(p => [p[0] - 0.012, p[1], p[2]]));
      b.at().grid(M, true).grid(M2, false);
      for (let i = 0; i < 6; i++) {
        const u = R1 + ((R - 0.3 - R1) * i) / 6,
          v = R1 + ((R - 0.3 - R1) * (i + 1)) / 6;
        b.bar(...P(u, -0.2, 0.09), ...P(v, -0.2, 0.09), 0.085 - i * 0.006, 7);
      }
    }
    b.part = 0;
    b.col([0.4, 0.35, 0.25]).mat(0.9);
    for (const r of [9.5, 10.3, 11.1]) b.at(...P(r, -0.2, 0.09), -w).cyl(0.1, 0.1, 0.04, 8);
    for (const r of [3.4, 5.6, 7.8]) b.bar(...P(r, -B, 0.03), ...P(r + 0.6, 0.1, 0.1), 0.01, 4);
  }
  return b.build();
}

/** scheprad: 24 schoepen tussen twee houten velgen */
function rad() {
  const b = new GB().col([0.085, 0.066, 0.048]).mat(0.75);
  for (const x of [-0.17, 0.17]) {
    b.at(x, 0, 0, 0, HP).tor(1.62, 0.06, 5, 40);
    b.at(x, 0, 0, 0, HP).tor(1.12, 0.05, 5, 32);
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3;
      balk(b, x, 0, 0, x, Math.sin(a) * 1.62, Math.cos(a) * 1.62, 0.1, 0.12);
    }
  }
  b.part = PLANK;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 2 * PI,
      e = a + 0.42,
      P = (r, q) => [Math.sin(q) * r, Math.cos(q) * r],
      A = P(1.55, a),
      B = [A[0] + Math.sin(e) * 0.74, A[1] + Math.cos(e) * 0.74];
    balk(b, 0, ...A, 0, ...B, 0.42, 0.035);
  }
  b.part = 0;
  b.col(IJZER).mat(0.5, 0.7).at(-0.35, 0, 0, 0, 0, HP).cyl(0.1, 0.1, 1.4, 12);
  return b.build();
}

const SCH = /* glsl */ `varying vec3 vRM,vL,vLN; varying float vP; float gHg,gDr;
float rietH(vec2 p){ return vn(vec2(p.x*52.,p.y*2.6))*.55+vn(vec2(p.x*23.+p.y*.8,p.y*1.2))*.45; }
float laag(float y){ float q=fract(y/1.05+.2); return smoothstep(0.,.10,q)*(1.-.25*q); }
float hoogte(vec2 p,float s){ if(s<1.5)return rietH(p)*.016+laag(p.y+.10*vn(vec2(p.x*2.2,3.)))*.035; if(s<2.5){ float f=fract(p.x/.17); return smoothstep(0.,.05,f)*smoothstep(1.,.95,f)*.010+vn(vec2(p.x*70.,p.y*3.))*.0010; } if(s<3.5){ vec2 q=p/vec2(.22,.068); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); return smoothstep(0.,.07,f.x)*smoothstep(0.,.20,f.y)*.007; } if(s<4.5)return vn(p*vec2(1.4,2.2))*.05+vn(p*9.)*.004; float f=fract(p.y/.20); return (1.-f)*.022; }`;
let mt;
const molenMat = () =>
  (mt ||= patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'molen',
    vHead: 'attribute vec3 aRM; attribute float aP; varying vec3 vRM,vL,vLN; varying float vP;',
    vBegin: 'vRM=aRM; vP=aP; vL=position; vLN=normal;',
    fHead: SCH,
    fColor: /* glsl */ `vec3 ln=normalize(vLN); vec3 lt=normalize(vec3(ln.z+1e-5,0.,-ln.x)); vec2 lp=vec2(dot(vL,lt),vL.y); float af=smoothstep(70.,16.,length(vW-cameraPosition)); gHg=1.; if(vP>.5){ float s=vP; gHg=hoogte(lp,s);
 if(s<1.5){ float h=rietH(lp)*af+.5*(1.-af),g=fbm(vL.xz*.9+vL.y*.7); diffuseColor.rgb*=mix(.55,1.32,h)*mix(1.,laag(lp.y+.10*vn(vec2(lp.x*2.2,3.)))*.45+.6,.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.21,.18)*(.7+.6*h),.45*smoothstep(1.,5.5,vL.y)*g*1.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.038)*(.6+.8*h),.62*smoothstep(.50,.66,g)*smoothstep(5.2,1.,vL.y)); }
 else if(s<2.5){ float i=floor(lp.x/.17),f=fract(lp.x/.17); diffuseColor.rgb*=(.80+.40*h11(i+7.3))*mix(1.,mix(.28,1.,smoothstep(0.,.05,f)*smoothstep(1.,.95,f)),af)*(.90+.2*vn(vec2(lp.x*60.,lp.y*3.))); }
 else if(s<3.5){ vec2 q=lp/vec2(.22,.068); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float v=smoothstep(0.,.07,f.x)*smoothstep(0.,.20,f.y); diffuseColor.rgb=mix(vec3(.30,.28,.25),diffuseColor.rgb*(.62+.76*h21(floor(q))),mix(.8,v,af)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.09,.04),.5*smoothstep(.55,.0,vL.y)*fbm(lp*2.)); }
 else if(s<4.5){ diffuseColor.rgb*=.80+.45*fbm(lp*1.3+vL.zx*.4); }
 else { float q=vL.y/.20,f=fract(q); diffuseColor.rgb*=(.78+.44*h21(vec2(floor(q),floor(vL.x/1.7+.5*mod(floor(q),2.)))))*mix(1.,mix(.35,1.,smoothstep(0.,.14,f)),af); } }
 else diffuseColor.rgb*=.90+.18*fbm(vL.xz*2.3+vL.y*1.9);`,
    fRough: 'roughnessFactor=mix(vRM.x,vRM.x*.55,uWet);',
    fNormal: /* glsl */ `if(vP>.5&&af>.01){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz),tw=normalize(vec3(nw.z+1e-5,0.,-nw.x)),bw=cross(tw,nw); float e=vP<1.5?.006:.004; float hx=hoogte(lp+vec2(e,0.),vP)-gHg,hy=hoogte(lp+vec2(0.,e),vP)-gHg; vec2 g=clamp(vec2(hx,hy)/e,-1.6,1.6)*af; nw=normalize(nw-tw*g.x-bw*g.y*sign(bw.y+1e-5)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`,
    fEmis:
      'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?uNight*2.6:0.); totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  }));

let W = null,
  S = null;
export const spinMolen = dt => {
  if (!W) return;
  const v = dt * (0.32 + 0.75 * U.uWind.value);
  W.rotation.x += v;
  S.rotation.x -= v * 0.45;
};
export function buildMolen(scene) {
  const m = molenMat(),
    M = MOLEN,
    g = new T.Group(),
    h = new T.Group(),
    zet = (geo, o, f) => {
      const q = new T.Mesh(geo, m);
      q.castShadow = q.receiveShadow = true;
      inVerte(inSpiegel(q));
      f?.(q);
      o.add(q);
      return q;
    };
  g.position.set(M.x, M.y, M.z);
  g.rotation.y = M.draai;
  h.rotation.y = M.wind - M.draai;
  g.add(h);
  g.name = 'molen';
  zet(onder(), g);
  zet(huis(), h);
  const a = new T.Group();
  a.position.set(3.25, 12.2, 0);
  a.rotation.z = 0.18;
  h.add(a);
  W = zet(wieken(), a, q => {
    q.rotation.x = 0.5;
  });
  S = zet(rad(), g, q => {
    q.position.set(3.74, 1.0, 0);
  });
  scene.add(g);
  // muren en trap waar je tegenaan loopt
  const c = Math.cos(M.draai),
    s = Math.sin(M.draai),
    P = (u, v) => [M.x + c * u + s * v, M.z - s * u + c * v],
    ch = Math.cos(M.wind),
    sh = Math.sin(M.wind),
    Q = (u, v) => [M.x + ch * u + sh * v, M.z - sh * u + ch * v],
    L = [],
    doos = (F, u0, u1, v0, v1, y0, y1) => {
      const h = [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)];
      h.forEach((p, i) => L.push([...p, ...h[(i + 1) % 4], y0, y1]));
    };
  doos(P, -3.3, 3.3, -3.3, 3.3, -1, M.y + 4);
  doos(P, 3.3, 4.3, -3.4, 3.4, -1, M.y + 3.2);
  doos(Q, -9.4, -5.2, -0.65, 0.65, -1, M.y + 3);
  doos(Q, -10.6, -9.4, -0.3, 0.3, -1, M.y + 2.4);
  const k = tk(Math.floor(M.x / 250), Math.floor(-M.z / 250));
  opTegel.push(t => {
    if (t.k === k) for (const q of L) addSeg(q, k);
  });
  return g;
}
/** voor de proefpagina */ export const vormen = { onder, huis, wieken, rad };
