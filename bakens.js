// Bakens: wat je van ver ziet en waaraan je Nieuwegein herkent. Windmolens, hoogspanningsmasten, de Galecopperbrug, de boogbruggen over het
// Amsterdam-Rijnkanaal en de Gerbrandytoren in IJsselstein, op hun echte plek en met maten uit de hoogtemeting en de luchtfoto.
import * as T from 'three';
import { G, U, grofT, addSeg, tk } from '../../engine/kern/core.js';
import { opTegel } from '../../engine/wereld/world.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { Veel } from '../../engine/beeld/mat.js';
import { inSpiegel, inVerte } from '../../engine/beeld/spiegel.js';
import { season, kwads } from '../../engine/beeld/sky.js';
const h11 = p => {
    const s = Math.sin(p * 127.1 + 3.7) * 43758.5;
    return s - Math.floor(s);
  },
  PI = Math.PI,
  V = T.Vector3,
  STAAL = [0.74, 0.76, 0.77],
  ZINK = [0.4, 0.42, 0.43];
/** plekken in meters vanaf het Stadshuis: oost, noord */
export const WIND = [
    [2184, -1885],
    [2323, -1590],
    [2543, -1155],
    [2719, -851],
    [2893, -548],
    [3324, -374],
  ],
  MAST = [
    [-1674, 3127],
    [-1410, 3051],
    [-1146, 2975],
    [-829, 2885],
    [-511, 2794],
    [-193, 2703],
    [100, 2619],
    [419, 2529],
    [736, 2438],
    [1053, 2348],
    [1287, 2371],
    [1553, 2399],
    [1824, 2426],
    [2136, 2457],
    [2479, 2487],
  ],
  TOREN = [-2158, -1964];
const GALECOP = [
    [778.7, 3692.2, 1],
    [957, 3664.5, -1],
    [801.4, 3651.2, 1],
    [980.3, 3623.3, -1],
  ],
  BOOG = [
    { x: 1325.7, n: 2779.3, a: 20.5, v: [3.25, -7.75], m: [-1.5, -2.6], L: 90, dek: 11, top: 23.7, k: 9 },
    { x: 1904.7, n: 704.8, a: 15.5, v: [2.25, -5.25], m: [5.4, 5.4], L: 81, dek: 10.7, top: 23.8, k: 9 },
  ];
let rotors = [],
  kerst = null,
  rood = null,
  kerstAan = 0;
export const ster = { x: TOREN[0], y: 368, z: -TOREN[1] };

// ---- windmolen: buistoren van 103 m, gondel, drie bladen van 44 m
function torenGeo() {
  const b = new GB(),
    P = [
      [2.16, -1],
      [2.14, 2],
      [2.0, 26],
      [1.84, 53],
      [1.6, 80],
      [1.28, 102.6],
      [1.22, 103.2],
    ],
    r = (s, y) => {
      const o = [];
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * 2 * PI;
        o.push([Math.cos(a) * s, y, Math.sin(a) * s]);
      }
      return o;
    };
  b.col(STAAL)
    .mat(0.4, 0.05)
    .at()
    .grid(
      P.map(([s, y]) => r(s, y)),
      true
    );
  for (const y of [26, 53, 80]) {
    const s = y === 26 ? 2.02 : y === 53 ? 1.86 : 1.62;
    b.at(0, y, 0).cyl(s, s, 0.1, 36, true);
  }
  b.col([0.46, 0.45, 0.43]).mat(0.9).at(0, 0.12, 0).cyl(3.6, 3.7, 0.5, 40);
  b.col([0.33, 0.35, 0.36]).mat(0.5, 0.3).at(2.12, 3.35, 0).rbox(0.12, 2.2, 0.95, 0.05);
  b.col(ZINK).mat(0.45, 0.7).at(2.75, 2.2, 0).box(1.25, 0.06, 1.3);
  for (let k = 0; k < 8; k++) b.at(3.45 + k * 0.26, 2.05 - k * 0.25, 0).box(0.28, 0.04, 1.1);
  for (const s of [-0.6, 0.6]) {
    b.bar(2.2, 3.25, s, 3.35, 3.25, s, 0.022)
      .bar(3.35, 3.25, s, 5.35, 1.3, s, 0.022)
      .bar(3.35, 2.2, s, 3.35, 3.25, s, 0.022)
      .bar(5.35, 0.3, s, 5.35, 1.3, s, 0.022);
  }
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 2 * PI;
    if (k > 37 || k < 2) continue;
    b.bar(Math.cos(a) * 6.8, -0.3, Math.sin(a) * 6.8, Math.cos(a) * 6.8, 1.25, Math.sin(a) * 6.8, 0.028, 5);
  }
  for (const y of [0.55, 0.9, 1.22])
    b.at(0, y, 0, PI / 2, 0, 0.16).add(new T.TorusGeometry(6.8, 0.018, 4, 80, 2 * PI - 0.47));
  return b.build();
}
function gondelGeo() {
  const b = new GB();
  b.col(STAAL).mat(0.38, 0.04).at(-1.2, 1.95, 0).rbox(9.6, 3.7, 3.5, 0.55, 4);
  b.at(3.9, 1.85, 0, 0, 0, PI / 2).cyl(1.45, 1.6, 0.9, 32);
  b.at(-5.1, 4.1, 0).rbox(1.6, 0.9, 3.0, 0.12);
  b.col([0.12, 0.13, 0.14]).mat(0.6).at(-5.95, 4.1, 0).box(0.06, 0.7, 2.6).at(-6.02, 1.9, 0).box(0.05, 1.8, 1.9);
  b.col(STAAL).mat(0.4).at(-1.2, 0.0, 0).cyl(1.5, 1.32, 0.5, 32);
  b.col(ZINK)
    .mat(0.4, 0.7)
    .bar(-3.6, 3.8, 0.7, -3.6, 5.5, 0.7, 0.035)
    .bar(-3.6, 3.8, -0.7, -3.6, 5.5, -0.7, 0.035)
    .bar(-3.6, 5.4, -0.7, -3.6, 5.4, 0.7, 0.03);
  return b.build();
}
function wiekGeo() {
  const b = new GB(),
    N = 14,
    prof = (r, h) => {
      const u = r / 45,
        rond = Math.max(0, 1 - (r - 1.2) / 6.5),
        koorde =
          r < 9
            ? 0.95 + (3.45 - 0.95) * Math.sin((Math.min(1, (r - 1.2) / 7.8) * PI) / 2)
            : 3.45 * Math.pow(1 - (r - 9) / 36.4, 0.86) + 0.16,
        dik = 0.95 * rond ** 1.5 + koorde * (0.26 - 0.13 * u) * (1 - rond ** 1.5),
        tw = ((13 * Math.pow(1 - u, 1.7) + 2) * PI) / 180,
        c = Math.cos(tw),
        s = Math.sin(tw),
        buig = 1.6 * u * u,
        L = [];
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * 2 * PI,
          e = Math.cos(a),
          f = Math.sin(a),
          z = koorde * (0.5 * e + (rond < 0.95 ? 0.18 * (1 - rond) : 0)),
          x = dik * 0.5 * f * (1 - 0.55 * Math.max(0, e) * (1 - rond));
        const X = x * c - z * s + buig,
          Z = x * s + z * c;
        L.push([X, r * Math.cos(h) - Z * Math.sin(h), r * Math.sin(h) + Z * Math.cos(h)]);
      }
      return L;
    };
  b.col([0.8, 0.81, 0.81]).mat(0.32, 0.02);
  for (let k = 0; k < 3; k++) {
    const h = (k * 2 * PI) / 3,
      R = [];
    for (const r of [1.2, 2, 3, 4.5, 6, 7.5, 9, 12, 16, 21, 27, 33, 39, 42.5, 44.4, 45]) R.push(prof(r, h));
    b.at().grid(R, false);
  }
  const S = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10,
      r = 1.62 * Math.sqrt(Math.max(0, 1 - u ** 2.4)),
      L = [];
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * 2 * PI;
      L.push([-1.1 + u * 3.3, Math.cos(a) * r, Math.sin(a) * r]);
    }
    S.push(L);
  }
  b.col(STAAL).at().grid(S, false);
  return b.build();
}

// ---- hoogspanningsmast (hamerkop, verzinkt vakwerk): dwarsarm langs x, 30 m hoog
function mastGeo() {
  const b = new GB().col(ZINK).mat(0.5, 0.65),
    w = y => (y < 21 ? 2.0 - ((2.0 - 0.62) * y) / 21 : 0.62),
    H = [0, 4.6, 8.6, 12.1, 15.2, 18.2, 21, 23.4, 25.6, 27.4],
    hoek = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ],
    P = (y, k) => [hoek[k][0] * w(y), y, hoek[k][1] * w(y)];
  for (let k = 0; k < 4; k++) {
    b.bar(...P(-0.4, k), ...P(21, k), 0.085, 4).bar(...P(21, k), ...P(27.4, k), 0.07, 4);
    for (let i = 0; i + 1 < H.length; i++) {
      b.bar(...P(H[i], k), ...P(H[i + 1], (k + 1) % 4), 0.036, 4).bar(
        ...P(H[i], (k + 1) % 4),
        ...P(H[i + 1], k),
        0.036,
        4
      );
      if (i) b.bar(...P(H[i], k), ...P(H[i], (k + 1) % 4), 0.036, 4);
    }
    b.col([0.5, 0.5, 0.48]).mat(0.9).at(P(0, k)[0], -0.1, P(0, k)[2]).cyl(0.42, 0.48, 0.7, 10);
    b.col(ZINK).mat(0.5, 0.65);
  }
  for (const s of [-1, 1]) {
    const A = 10.9,
      n = 9,
      q = (i, y, z) => [s * (0.62 + ((A - 0.62) * i) / n), y, z];
    for (const z of [-0.62, 0.62]) {
      b.bar(...q(0, 25.6, z), ...q(n, 25.6, z), 0.06, 4).bar(...q(0, 27.4, z), ...q(n, 26.5, z), 0.06, 4);
      for (let i = 0; i < n; i++) {
        const t = y => 27.4 - (0.9 * y) / n;
        b.bar(...q(i, 25.6, z), ...q(i + 1, t(i + 1), z), 0.03, 4).bar(
          ...q(i + 1, 25.6, z),
          ...q(i + 1, t(i + 1), z),
          0.03,
          4
        );
      }
    }
    for (let i = 0; i < n; i++)
      b.bar(...q(i, 25.6, i % 2 ? 0.62 : -0.62), ...q(i + 1, 25.6, i % 2 ? -0.62 : 0.62), 0.03, 4)
        .bar(...q(i + 1, 25.6, -0.62), ...q(i + 1, 25.6, 0.62), 0.03, 4)
        .bar(
          ...q(i, 27.4 - (0.9 * i) / n, i % 2 ? 0.62 : -0.62),
          ...q(i + 1, 27.4 - (0.9 * (i + 1)) / n, i % 2 ? -0.62 : 0.62),
          0.03,
          4
        );
  }
  for (let k = 0; k < 4; k++) b.bar(...P(27.4, k), 0, 30.2, 0, 0.055, 4);
  for (const s of [-1, 1])
    b.bar(s * 6.2, 26.9, -0.5, s * 6.2, 29.3, 0, 0.04, 4).bar(s * 6.2, 26.9, 0.5, s * 6.2, 29.3, 0, 0.04, 4);
  for (const x of DRAAD) {
    b.col([0.2, 0.1, 0.06]).mat(0.25).at(x, 24.4, 0).cyl(0.05, 0.05, 2.2, 6);
    for (let k = 0; k < 11; k++) b.at(x, 23.45 + k * 0.19, 0).cyl(0.13, 0.14, 0.06, 10);
    b.col(ZINK)
      .mat(0.5, 0.65)
      .at(x, 23.25, 0, PI / 2)
      .cyl(0.05, 0.05, 0.5, 6);
  }
  return b.build();
}
const DRAAD = [-10.5, -7.2, -3.9, 3.9, 7.2, 10.5];

// ---- Galecopperbrug: petrolkleurige pylonen in de middenberm met aan weerszijden twee paar tuien
function galecop() {
  const b = new GB(),
    [A, B] = GALECOP,
    a = Math.atan2(B[1] - A[1], B[0] - A[0]),
    c = Math.cos(a),
    s = Math.sin(a),
    D = 13.45,
    P = (g, l, y, d) => [g[0] + c * l - s * d, y, -(g[1] + s * l + c * d)];
  for (const g of GALECOP) {
    const o = P(g, 0, 0, 0);
    b.col([0.05, 0.125, 0.14]).mat(0.45, 0.15);
    b.at(o[0], 23.5, o[2], 0, a, 0).rbox(2.0, 40.6, 2.5, 0.1, 2);
    for (const y of [D + 7, D + 14, D + 21, D + 27]) b.at(o[0], y, o[2], 0, a, 0).box(2.06, 0.14, 2.56);
    b.at(o[0], D + 0.5, o[2], 0, a, 0).rbox(2.5, 1.1, 3.0, 0.12);
    b.at(o[0], 43.95, o[2], 0, a, 0).rbox(2.3, 0.5, 2.8, 0.1);
    for (const [u, v] of [
      [-0.55, -0.65],
      [0.55, -0.65],
      [-0.55, 0.65],
      [0.55, 0.65],
    ]) {
      const q = P(g, u, 44.1, v);
      b.at(...q, 0, a, 0).box(0.75, 0.55, 0.9);
    }
    b.at(o[0], D - 2.2, o[2], 0, a, 0).rbox(3.4, 3.2, 5.2, 0.2);
    for (const r of [-1, 1])
      for (const [h, l] of [
        [41.2, 61],
        [37.0, 33],
      ]) {
        b.col([0.05, 0.125, 0.14]).mat(0.45, 0.15);
        const q = P(g, r * l, D + 0.25, 0);
        b.at(...q, 0, a, 0).rbox(2.6, 0.7, 1.9, 0.12);
        b.at(...P(g, r * 1.1, h, 0), 0, a, 0).rbox(0.7, 0.9, 1.7, 0.1);
        b.col([0.72, 0.73, 0.72]).mat(0.35, 0.1);
        for (const d of [-0.5, 0.5]) {
          b.bar(...P(g, r * 1.2, h, d), ...P(g, r * l, D + 0.3, d), 0.115, 8);
          const t = 3 / l,
            m = P(g, r * (1.2 + (l - 1.2) * (1 - t)), h + (D + 0.3 - h) * (1 - t), d),
            e = P(g, r * l, D + 0.3, d);
          b.col([0.1, 0.11, 0.12]);
          b.bar(...m, ...e, 0.17, 8);
          b.col([0.72, 0.73, 0.72]);
        }
      }
  }
  return b.build();
}

// ---- boogbrug: twee stalen bogen met hangers, bovenin aan elkaar gekoppeld met kruisen
function boog(q) {
  const b = new GB().col([0.8, 0.81, 0.79]).mat(0.42, 0.05),
    a = (q.a * PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    P = (l, d, y) => [q.x + c * l - s * d, y, -(q.n + s * l + c * d)],
    y = (l, m) => q.dek + (q.top - q.dek) * Math.max(0, 1 - ((l - m) / (q.L / 2)) ** 2),
    balk = (A, B, w, h) => {
      const p = new V(...A),
        r = new V(...B),
        d = r.clone().sub(p),
        L = d.length();
      b.m.compose(
        p.add(r).multiplyScalar(0.5),
        new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().makeBasis(
            d.clone().normalize(),
            new V().crossVectors(new V().crossVectors(d, new V(0, 1, 0)), d).normalize(),
            new V().crossVectors(d, new V(0, 1, 0)).normalize()
          )
        ),
        new V(1, 1, 1)
      );
      b.add(new T.BoxGeometry(L + 0.06, h, w));
    };
  q.v.forEach((d, i) => {
    const m = q.m[i],
      n = 36;
    for (let k = 0; k < n; k++) {
      const l0 = m - q.L / 2 + (q.L * k) / n,
        l1 = m - q.L / 2 + (q.L * (k + 1)) / n;
      balk(P(l0, d, y(l0, m) - 0.1), P(l1, d, y(l1, m) - 0.1), 0.72, 0.92);
    }
    balk(P(m - q.L / 2 - 1, d, q.dek - 0.1), P(m + q.L / 2 + 1, d, q.dek - 0.1), 0.5, 1.1);
    b.col([0.66, 0.67, 0.66]);
    for (let l = m - q.L / 2 + 6; l < m + q.L / 2 - 5; l += 5.1)
      if (y(l, m) > q.dek + 2) b.bar(...P(l, d, q.dek + 0.3), ...P(l, d, y(l, m) - 0.4), 0.045, 6);
    b.col([0.8, 0.81, 0.79]);
    for (const e of [-1, 1]) b.at(...P(m + e * (q.L / 2 + 0.3), d, q.dek - 0.3), 0, a, 0).rbox(2.4, 1.7, 0.95, 0.15);
  });
  const m = (q.m[0] + q.m[1]) / 2,
    half = (q.L / 2) * Math.sqrt(1 - 5.6 / (q.top - q.dek)),
    st = (2 * half) / q.k,
    H = l => y(l, m) - 0.15,
    [u, v] = q.v;
  for (let k = 0; k <= q.k; k++) {
    const l = m - half + k * st;
    balk(P(l, u, H(l)), P(l, v, H(l)), 0.34, k % q.k ? 0.4 : 0.75);
    if (k < q.k) {
      const r = l + st,
        z = (l + r) / 2,
        t = (u + v) / 2;
      for (const [A, B] of [
        [
          [l, u],
          [r, v],
        ],
        [
          [l, v],
          [r, u],
        ],
      ]) {
        balk(P(A[0], A[1], H(A[0])), P(z, t, H(z)), 0.24, 0.24);
        balk(P(z, t, H(z)), P(B[0], B[1], H(B[0])), 0.24, 0.24);
      }
    }
  }
  return b.build();
}

// ---- Prinses Beatrixsluis (1938): twee hefpoorten met betonnen torens, een gestroomlijnde machinekamer en stalen hefdeuren van 21 m breed
const SLUIS = [
    { x: 1719.7, n: -1415.3, top: 26.6, g: 6.4, d: 10.6, w: [-0.33, -0.33], op: [0, 1] },
    { x: 1654, n: -1639.5, top: 33.3, g: 7.6, d: 12.2, w: [0.84, 0.84], op: [1, 0] },
  ],
  SLUISA = (-16.4 * PI) / 180;
function sluis(q) {
  const b = new GB(),
    BT = [0.6, 0.595, 0.56],
    DR = [0.085, 0.15, 0.185],
    R = 3.6,
    H = 31.9,
    K = q.top - 5.4,
    n = 16,
    glas = [0.03, 0.045, 0.055],
    wit = [0.7, 0.71, 0.69],
    om = (d, y) => {
      const o = [];
      for (const s of [1, -1])
        for (let k = 0; k <= n; k++) {
          const a = (s * PI) / 2 - (k / n) * PI;
          o.push([s * H + Math.cos(a) * (R + d), y, Math.sin(a) * (R + d)]);
        }
      o.push([...o[0]]);
      return o;
    },
    schil = L =>
      b.at().grid(
        L.map(([d, y]) => om(d, y)),
        true
      ),
    kap = (d, y, op) => b.at().grid([om(d, y), om(d, y).map(p => [Math.max(-H, Math.min(H, p[0])), y, 0])], !op);
  b.col(BT).mat(0.86);
  schil([
    [0, K],
    [0, q.top - 0.5],
  ]);
  schil([
    [0.42, q.top - 0.5],
    [0.42, q.top],
  ]);
  kap(0.42, q.top - 0.5, true);
  schil([
    [0.14, K + 1.55],
    [0.14, K + 1.8],
  ]);
  kap(0.14, K + 1.8, false);
  kap(0.14, K + 1.55, true);
  schil([
    [0.14, K - 0.02],
    [0.14, K + 0.3],
  ]);
  kap(0.14, K - 0.02, true);
  kap(0.14, K + 0.3, false);
  b.col([0.17, 0.17, 0.18]).mat(0.92);
  kap(0.42, q.top + 0.01, false);
  b.col([0.45, 0.46, 0.45]).mat(0.5, 0.4);
  schil([
    [0.46, q.top - 0.06],
    [0.46, q.top + 0.07],
  ]);
  let nr = 0;
  const raam = (x, z, a) => {
    const aan = (++nr * 7) % 5 === 0;
    b.col(wit)
      .mat(0.5, 0.1)
      .at(x, K + 3.15, z, 0, a, 0)
      .box(1.62, 1.72, 0.14);
    b.col(aan ? [0.22, 0.17, 0.1] : glas)
      .mat(aan ? 0.3 : 0.06, 0, aan ? 1 : 0)
      .at(x + Math.sin(a) * 0.05, K + 3.15, z + Math.cos(a) * 0.05, 0, a, 0)
      .box(1.46, 1.56, 0.08);
    b.col(wit).mat(0.5, 0.1);
    for (const e of [-0.24, 0.24])
      b.at(x + Math.sin(a) * 0.09 + Math.cos(a) * e, K + 3.15, z + Math.cos(a) * 0.09 - Math.sin(a) * e, 0, a, 0).box(
        0.045,
        1.56,
        0.03
      );
    b.at(x + Math.sin(a) * 0.09, K + 3.5, z + Math.cos(a) * 0.09, 0, a, 0).box(1.46, 0.045, 0.03);
  };
  for (let u = -H + 1.2; u <= H - 1.1; u += 2.4583) for (const s of [1, -1]) raam(u, s * (R + 0.03), s > 0 ? 0 : PI);
  for (const s of [1, -1])
    for (let k = 0; k < 4; k++) {
      const a = (k - 1.5) * 0.68;
      raam(s * (H + Math.cos(a) * (R + 0.03)), Math.sin(a) * (R + 0.03), s * (PI / 2) - s * a);
    }
  for (const u of [-24.5, -10.5, 3.5, 17.5, 28])
    b.col([0.42, 0.43, 0.43])
      .mat(0.6, 0.3)
      .at(u, q.top + 0.45, 0.6)
      .rbox(1.5, 0.9, 1.3, 0.12);
  // torens: buiten 4,5 bij 5,6 m, het midden iets breder; raamstrook voor het trappenhuis en geleiderails voor de deuren
  for (const [u, w] of [
    [-28.2, 4.5],
    [0, 5.3],
    [28.2, 4.5],
  ]) {
    b.col(BT)
      .mat(0.86)
      .at(u, (q.g - 1.5 + K) / 2, 0)
      .rbox(w, K - q.g + 1.6, 5.6, 0.32);
    b.at(u, q.g + 0.2, 0).rbox(w + 0.4, 0.9, 6, 0.08);
    b.col([0.5, 0.495, 0.465])
      .at(u, K - 0.28, 0)
      .box(w - 0.3, 0.6, 5.3);
    b.col(BT);
    for (const s of [1, -1]) {
      b.col([0.5, 0.495, 0.465])
        .mat(0.9)
        .at(u, (q.g + 1.6 + K - 2.6) / 2, s * 2.79)
        .box(1.3, K - q.g - 4.2, 0.06);
      for (let y = q.g + 4.4; y < K - 3.2; y += 2.5) {
        b.col(wit)
          .mat(0.5, 0.1)
          .at(u, y, s * 2.83)
          .box(0.98, 1.5, 0.06);
        b.col(glas)
          .mat(0.07)
          .at(u, y, s * 2.85)
          .box(0.84, 1.36, 0.06);
        b.col(wit)
          .mat(0.5, 0.1)
          .at(u, y + 0.2, s * 2.89)
          .box(0.84, 0.05, 0.03);
      }
    }
    b.col([0.2, 0.25, 0.27])
      .mat(0.5, 0.2)
      .at(u, q.g + 2, 2.86)
      .box(1.05, 2.2, 0.1);
    for (const s of [1, -1]) {
      if (Math.abs(u) > 1 && s * u > 0) continue;
      for (const z of [-0.95, 0.95])
        b.col([0.24, 0.26, 0.27])
          .mat(0.45, 0.5)
          .at(u + s * (w / 2 + 0.1), (q.w[0] - 1 + K) / 2, z)
          .box(0.34, K - q.w[0] + 1, 0.22);
    }
  }
  // hefdeuren: gladde plaat aan de ene kant, liggers en schotten aan de andere; omhoog hangen ze vlak onder de machinekamer
  [-14, 14].forEach((u, i) => {
    const o = q.op[i],
      y0 = o ? K - 0.7 - q.d : q.w[i] - 4.6,
      y1 = y0 + q.d;
    b.col(DR)
      .mat(0.55, 0.15)
      .at(u, (y0 + y1) / 2, -0.62)
      .box(21.3, q.d, 0.1);
    for (let k = 0; k <= 6; k++) {
      const y = y0 + 0.15 + ((q.d - 0.3) * k) / 6;
      b.at(u, y, 0.05).box(21.3, 0.1, 1.3).at(u, y, 0.68).box(21.3, 0.42, 0.06);
    }
    for (let k = 0; k <= 10; k++)
      b.at(u - 10.6 + 2.12 * k, (y0 + y1) / 2, k % 10 ? -0.12 : 0.05).box(
        k % 10 ? 0.07 : 0.14,
        q.d,
        k % 10 ? 0.92 : 1.36
      );
    b.col([0.55, 0.5, 0.1])
      .mat(0.6)
      .at(u, y0 + 0.06, 0.73)
      .box(21.3, 0.14, 0.02);
    b.col([0.45, 0.46, 0.46])
      .mat(0.5, 0.5)
      .at(u, y1 + 0.06, 0.05)
      .box(21.3, 0.05, 1.5);
    for (const z of [-0.65, 0.75]) {
      b.bar(u - 10.6, y1 + 1.08, z, u + 10.6, y1 + 1.08, z, 0.025, 5).bar(
        u - 10.6,
        y1 + 0.6,
        z,
        u + 10.6,
        y1 + 0.6,
        z,
        0.018,
        5
      );
      for (let k = 0; k <= 10; k++) b.bar(u - 10.6 + 2.12 * k, y1, z, u - 10.6 + 2.12 * k, y1 + 1.08, z, 0.025, 5);
    }
    b.col([0.12, 0.12, 0.12]).mat(0.5, 0.4);
    for (const e of [-9.2, -8.6, 8.6, 9.2])
      for (const z of [-0.3, 0.3]) b.bar(u + e, y1, z, u + e, K + 0.1, z, 0.045, 6);
  });
  return b.build();
}

// ---- Plofsluis (1937): betonnen bakken met puin boven het oude kanaal, die in oorlogstijd in het water moesten vallen
const PLOF = { x: 2066.65, n: 760.95, a: (39.6 * PI) / 180 };
function plofsluis() {
  const b = new GB(),
    BT = [0.44, 0.43, 0.4],
    DK = [0.36, 0.355, 0.33],
    U0 = -33.5,
    U1 = 36.5,
    L = U1 - U0,
    um = (U0 + U1) / 2,
    dz = (v0, v1, y0, y1, u0 = U0, u1 = U1) =>
      b.at((u0 + u1) / 2, (y0 + y1) / 2, -(v0 + v1) / 2).box(u1 - u0, y1 - y0, v1 - v0),
    n = 9,
    st = L / n;
  b.col(BT).mat(0.93);
  dz(-18.7, 21.1, 7.7, 8.7);
  dz(-18.7, -17.9, 8.7, 19);
  dz(-10.4, -9.7, 8.7, 19);
  dz(-2.8, -2.0, 8.7, 19.2);
  dz(20.4, 21.1, 8.7, 19.3);
  dz(-18.7, 21.1, 8.7, 19, U0, U0 + 0.8);
  dz(-18.7, 21.1, 8.7, 19, U1 - 0.8, U1);
  for (let k = 1; k < n; k++) dz(-18, -2, 8.7, 18.9, U0 + k * st - 0.3, U0 + k * st + 0.3);
  // steunberen, randbalken en stortnaden op de lange kanten, waterstrepen onder de rand
  for (const [v, s] of [
    [-18.7, -1],
    [21.1, 1],
  ]) {
    for (let k = 0; k <= n; k++) {
      b.col(BT);
      dz(v + (s < 0 ? -0.55 : 0), v + (s < 0 ? 0 : 0.55), 7.7, 18.5, U0 + k * st - 0.55, U0 + k * st + 0.55);
      if (k < n)
        for (let q = 1; q < 4; q++) {
          const u = U0 + (k + q / 4) * st;
          b.col(DK);
          dz(
            v + (s < 0 ? -0.04 : 0),
            v + (s < 0 ? 0 : 0.04),
            9.4 + ((k * 5 + q * 3) % 4),
            18.6,
            u - 0.1 - 0.12 * ((k + q) % 3),
            u + 0.12
          );
        }
    }
    b.col(BT);
    dz(v + (s < 0 ? -0.7 : -0.3), v + (s < 0 ? 0.3 : 0.7), 18.5, 19.25, U0 - 0.4, U1 + 0.4);
    dz(v + (s < 0 ? -0.6 : 0), v + (s < 0 ? 0 : 0.6), 7.5, 8.9, U0, U1);
    b.col(DK);
    for (const y of [11.4, 13.8, 16.2]) dz(v + (s < 0 ? -0.03 : 0), v + (s < 0 ? 0 : 0.03), y - 0.03, y + 0.03);
  }
  for (const u of [U0, U1])
    for (const v of [-14.2, -6.2, 1.8, 9.4, 17]) {
      b.col(BT);
      dz(v - 0.5, v + 0.5, 7.7, 18.5, u + (u < 0 ? -0.5 : 0), u + (u < 0 ? 0 : 0.5));
    }
  // drie dichte daken van betonplaten, twee rijen open bakken met water en puin
  for (const [v0, v1] of [
    [-2, 4.7],
    [5.2, 12.2],
    [12.7, 20.5],
  ]) {
    for (let k = 0; k < 15; k++) {
      b.col([0.56 + 0.05 * h11(k + v0), 0.555 + 0.05 * h11(k + v0), 0.52 + 0.05 * h11(k + v0)]).mat(0.9);
      dz(v0, v1, 18.9, 19.45, U0 + 0.8 + (k * (L - 1.6)) / 15 + 0.02, U0 + 0.8 + ((k + 1) * (L - 1.6)) / 15 - 0.02);
    }
    b.col(DK);
    dz(v1, v1 + 0.5, 18.4, 18.9);
  }
  for (let k = 0; k < n; k++)
    for (const v of [-14, -6]) {
      b.col([0.03, 0.045, 0.05]).mat(0.06);
      dz(v - 3.9, v + 3.9, 12.6, 12.9, U0 + k * st + 0.3, U0 + (k + 1) * st - 0.3);
      for (let q = 0; q < 7; q++) {
        const h = h11(k * 13 + q * 3.1 + v),
          g = h11(q * 7.7 + k + v * 2);
        b.col([0.3 + 0.1 * h, 0.28 + 0.1 * h, 0.25 + 0.08 * h])
          .mat(0.95)
          .at(U0 + (k + 0.12 + 0.76 * h) * st, 12.75, -(v - 3.2 + 6.4 * g), h * 6, g * 6, 0)
          .sph(0.35 + 0.75 * g * h + 0.2, 6, 5);
      }
    }
  // middenpijler en landhoofden: twee doorvaarten van 32 m
  b.col(BT).mat(0.9);
  dz(-20, 23, -4, 7.8, -1, 3.9);
  for (const v of [-20, 23]) b.at(1.45, 1.9, -v).cyl(2.45, 2.45, 11.8, 24);
  dz(-21.8, 25, -4, 1.2, -1.4, 4.3);
  for (const [u0, u1] of [
    [U0 - 2.4, U0 + 0.4],
    [U1 - 0.4, U1 + 2.4],
  ])
    dz(-19.4, 29, -4, 8, u0, u1);
  b.col(DK);
  for (const v of [-13, -5, 3, 11, 19]) dz(v - 0.45, v + 0.45, 6.5, 7.7);
  // hekje op de rand, trap en scheepvaartborden: twee gele ruiten per doorvaart
  b.col(ZINK).mat(0.5, 0.6);
  for (let k = 0; k <= 46; k++) {
    const u = U0 + 0.5 + (k * (L - 1)) / 46;
    b.bar(u, 19.2, 18.4, u, 20.3, 18.4, 0.022, 4).bar(u, 19.2, -20.8, u, 20.3, -20.8, 0.022, 4);
  }
  for (const z of [18.4, -20.8]) for (const y of [19.75, 20.3]) b.bar(U0 + 0.5, y, z, U1 - 0.5, y, z, 0.022, 5);
  for (const [u, z] of [
    [-16, 19.35],
    [20, 19.35],
    [-16, -21.75],
    [20, -21.75],
  ])
    for (const e of [-0.75, 0.75]) {
      b.col([0.75, 0.56, 0.02])
        .mat(0.5)
        .at(u + e, 8.6, z, 0, 0, PI / 4)
        .box(0.95, 0.95, 0.06);
    }
  return b.build();
}

// ---- Gerbrandytoren: betonnen schacht van 100 m, stalen buismast tot 367 m, getuid op vier hoogtes
const TUI = [155, 226, 297, 350],
  TUIH = [2.65, 0.56, 4.75],
  ANKER = 208;
function toren(y0) {
  const b = new GB(),
    [X, N] = TOREN,
    Z = -N,
    ring = (r, y, h = 1.1) => {
      b.col([0.55, 0.56, 0.55]).mat(0.5, 0.4);
      for (const t of [0.45, h]) b.at(X, y + t, Z, PI / 2).add(new T.TorusGeometry(r, 0.035, 4, 48));
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * 2 * PI;
        b.bar(X + Math.cos(a) * r, y, Z + Math.sin(a) * r, X + Math.cos(a) * r, y + h, Z + Math.sin(a) * r, 0.03, 4);
      }
    },
    vloer = (r, y, d = 0.7) => {
      b.col([0.4, 0.41, 0.4])
        .mat(0.9)
        .at(X, y, Z)
        .cyl(r, r * 0.97, d, 48);
      ring(r - 0.15, y + d / 2);
    };
  b.col([0.6, 0.62, 0.6])
    .mat(0.85)
    .at(X, y0 + 38, Z)
    .cyl(5.0, 5.25, 78, 48, true);
  for (let k = 0; k < 20; k++)
    for (const e of [0.4, 0.4 + PI / 2, 0.4 + PI, 0.4 + 1.5 * PI])
      b.col([0.1, 0.12, 0.14])
        .mat(0.2, 0.1)
        .at(X + Math.cos(e) * 5.06, y0 + 6 + k * 3.5, Z - Math.sin(e) * 5.06, 0, e, 0)
        .box(0.24, 1.5, 0.7);
  b.col([0.6, 0.62, 0.6]).mat(0.85);
  for (let k = 0; k < 16; k++) {
    const e = (k / 16) * 2 * PI;
    b.at(X + Math.cos(e) * 5.1, y0 + 38, Z - Math.sin(e) * 5.1, 0, e, 0).box(0.22, 77, 0.35);
  }
  vloer(9.2, y0 + 73);
  b.col([0.2, 0.21, 0.22])
    .mat(0.6)
    .at(X, y0 + 76.3, Z)
    .cyl(6.6, 6.6, 6, 40);
  vloer(9.4, y0 + 79.6);
  b.col([0.24, 0.25, 0.25])
    .at(X, y0 + 83, Z)
    .cyl(6.2, 6.2, 6, 40);
  vloer(9.0, y0 + 86.2);
  b.col([0.55, 0.57, 0.55])
    .mat(0.85)
    .at(X, y0 + 90.5, Z)
    .cyl(4.6, 5.4, 8.2, 40);
  vloer(6.4, y0 + 94.6);
  b.col([0.55, 0.57, 0.55])
    .at(X, y0 + 98, Z)
    .cyl(2.2, 3.6, 6.2, 32);
  b.col([0.72, 0.73, 0.72]).mat(0.5);
  for (const [h, r, n] of [
    [75.6, 8.6, 7],
    [82, 8.7, 8],
    [88.4, 8.3, 6],
  ])
    for (let k = 0; k < n; k++) {
      const e = (k / n) * 2 * PI + h;
      b.at(X + Math.cos(e) * r, y0 + h, Z - Math.sin(e) * r, 0, e, PI / 2).cyl(
        0.35 + (0.5 * ((k * 7) % 3)) / 3,
        0.95,
        0.6,
        18
      );
    }
  b.col([0.66, 0.69, 0.7])
    .mat(0.45, 0.15)
    .at(X, y0 + 224, Z)
    .cyl(1.0, 1.0, 246, 20, true);
  b.at(X, y0 + 357, Z).cyl(0.42, 0.55, 20, 14);
  for (let h = 119; h < 346; h += 35.5) {
    b.col([0.45, 0.46, 0.46])
      .mat(0.6, 0.3)
      .at(X, y0 + h, Z)
      .cyl(2.0, 2.0, 0.16, 24);
    ring(1.95, y0 + h + 0.1);
  }
  b.col([0.32, 0.33, 0.34]).mat(0.6, 0.4);
  for (const e of [0, 1.2, 2.6, 3.9, 5.1])
    for (let h = 304; h < 340; h += 5)
      b.at(X + Math.cos(e) * 1.35, y0 + h, Z - Math.sin(e) * 1.35, 0, e, 0).box(0.5, 3.6, 0.5);
  for (const e of TUIH) {
    const ax = X + Math.cos(e) * ANKER,
      az = Z - Math.sin(e) * ANKER;
    b.col([0.5, 0.5, 0.48])
      .mat(0.9)
      .at(ax, y0 + 1, az, 0, e, 0)
      .rbox(9, 3.4, 5.5, 0.3);
  }
  return b.build();
}
/** hoe hoog een tui hangt op deel t van de mast naar het anker */ const tuiPunt = (y0, h, e, t) => {
  const s = (5.5 * 4 * t * (1 - t) * h) / 350;
  return [
    TOREN[0] + Math.cos(e) * (1 + (ANKER - 1) * t),
    y0 + h + (2.5 - h) * t - s,
    -TOREN[1] - Math.sin(e) * (1 + (ANKER - 1) * t),
  ];
};

export function buildBakens(scene) {
  const m = propMat(),
    zet = (g, naam) => {
      const o = new T.Mesh(g, m);
      o.name = naam;
      o.castShadow = o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      scene.add(inVerte(inSpiegel(o)));
      return o;
    },
    los = new Map(),
    bots = (x, z, r, y0, y1) => {
      const L = los.get(tk2(x, z)) || [];
      L.push([x, z, r, y0, y1]);
      los.set(tk2(x, z), L);
    },
    lijn = [];
  // windmolens: gezicht naar het zuidwesten, waar de wind meestal vandaan komt
  const tg = torenGeo(),
    gg = gondelGeo(),
    wg = wiekGeo(),
    yaw = -2.42,
    R = [];
  WIND.forEach(([x, n], i) => {
    const y = grofT(x, -n) - 0.1,
      t = zet(tg, 'windmolen');
    t.position.set(x, y, -n);
    t.rotation.y = yaw + 0.3;
    t.updateMatrix();
    const h = new T.Group();
    h.position.set(x, y + 103.1, -n);
    h.rotation.y = yaw + ((i % 3) - 1) * 0.05;
    const g = new T.Mesh(gg, m),
      w = new T.Mesh(wg, m);
    w.position.set(5.45, 2.1, 0);
    w.rotation.x = i * 1.9;
    for (const o of [g, w]) {
      o.castShadow = o.receiveShadow = true;
      h.add(inVerte(inSpiegel(o)));
    }
    h.name = 'gondel';
    scene.add(h);
    rotors.push({ w, v: 0.92 + 0.05 * ((i * 7) % 5) });
    R.push([x + Math.cos(h.rotation.y) * -2.5, y + 108.9, -n - Math.sin(h.rotation.y) * -2.5, 1.5, i * 0.0]);
    bots(x, -n, 2.6, y - 2, y + 40);
  });
  // hoogspanning: elke mast haaks op de deellijn van zijn twee spanvelden, draden hangen door
  const hm = new Veel(mastGeo(), m, MAST.length);
  inVerte(inSpiegel(hm));
  hm.name = 'hoogspanning';
  scene.add(hm);
  const M = MAST.map(([x, n], i) => {
    const a = MAST[Math.max(0, i - 1)],
      c = MAST[Math.min(MAST.length - 1, i + 1)],
      h = Math.atan2(c[1] - a[1], c[0] - a[0]) - PI / 2,
      y = grofT(x, -n) - 0.2;
    hm.zet(i, x, y, -n, h);
    if (i) bots(x, -n, 2.1, y - 2, y + 30);
    return { x, y, z: -n, h };
  });
  hm.klaar(MAST.length);
  hm.geometry.boundingSphere = null;
  const P = (q, o, y) => [q.x + Math.cos(q.h) * o, q.y + y, q.z - Math.sin(q.h) * o];
  for (let i = 0; i + 1 < M.length; i++)
    for (const [o, y, d] of [...DRAAD.map(o => [o, 23.2, 6.5]), [-6.2, 29.3, 4.5], [6.2, 29.3, 4.5]]) {
      const A = P(M[i], o, y),
        B = P(M[i + 1], o, y),
        L = Math.hypot(B[0] - A[0], B[2] - A[2]),
        s = d * (L / 320) ** 2;
      let v = A;
      for (let k = 1; k <= 18; k++) {
        const t = k / 18,
          q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 4 * s * t * (1 - t), A[2] + (B[2] - A[2]) * t];
        lijn.push(...v, ...q);
        v = q;
      }
    }
  {
    const q = M.at(-1),
      e = [2493, grofT(2493, -2540) + 8, -2540];
    for (const o of DRAAD) lijn.push(...P(q, o, 23.2), e[0] + o * 0.9, e[1], e[2]);
  }
  zet(galecop(), 'galecopperbrug');
  for (const [x, n] of GALECOP) bots(x, -n, 1.5, 8, 44);
  BOOG.forEach(q => {
    zet(boog(q), 'boogbrug');
    const a = (q.a * PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    q.v.forEach((d, i) => {
      const p = l => [q.x + c * l - s * d, -(q.n + s * l + c * d)],
        A = p(q.m[i] - q.L / 2 - 1),
        B = p(q.m[i] + q.L / 2 + 1),
        k = tk2((A[0] + B[0]) / 2, (A[1] + B[1]) / 2),
        L = los.get(k) || [];
      L.push([...A, ...B, q.dek - 0.6, q.dek + 2.4]);
      los.set(k, L);
    });
  });
  for (const q of SLUIS) {
    const o = zet(sluis(q), 'beatrixsluis'),
      c = Math.cos(SLUISA),
      s = Math.sin(SLUISA),
      P = (u, v) => [q.x + c * u + s * v, -q.n - s * u + c * v];
    o.position.set(q.x, 0, -q.n);
    o.rotation.y = SLUISA;
    o.updateMatrix();
    const doos = (u, w, d, y0, y1) => {
      const h = [
          [-w, -d],
          [w, -d],
          [w, d],
          [-w, d],
        ].map(([i, j]) => P(u + i, j)),
        k = tk2(...P(u, 0)),
        L = los.get(k) || [];
      h.forEach((p, i) => L.push([...p, ...h[(i + 1) % 4], y0, y1]));
      los.set(k, L);
    };
    for (const [u, w] of [
      [-28.2, 2.4],
      [0, 2.8],
      [28.2, 2.4],
    ])
      doos(u, w, 3, q.g - 3, q.top);
    [-14, 14].forEach((u, i) => {
      if (!q.op[i]) doos(u, 10.65, 0.75, q.w[i] - 4, q.w[i] + q.d - 4.6);
    });
  }
  {
    const o = zet(plofsluis(), 'plofsluis'),
      c = Math.cos(PLOF.a),
      s = Math.sin(PLOF.a),
      P = (u, v) => [PLOF.x + c * u - s * v, -(PLOF.n + s * u + c * v)],
      ring = (h, y0, y1) =>
        h.forEach((q, i) => {
          const A = P(...q),
            B = P(...h[(i + 1) % h.length]),
            k = tk2((A[0] + B[0]) / 2, (A[1] + B[1]) / 2),
            L = los.get(k) || [];
          L.push([...A, ...B, y0, y1]);
          los.set(k, L);
        });
    o.position.set(PLOF.x, 0, -PLOF.n);
    o.rotation.y = PLOF.a;
    o.updateMatrix();
    ring(
      [
        [-33.5, -18.7],
        [1.5, -18.7],
        [36.5, -18.7],
        [36.5, 21.1],
        [1.5, 21.1],
        [-33.5, 21.1],
      ],
      7,
      20.3
    );
    ring(
      [
        [-1, -22],
        [3.9, -22],
        [3.9, 25],
        [-1, 25],
      ],
      -4,
      8
    );
  }
  const nh = lijn.length,
    y0 = grofT(TOREN[0], -TOREN[1]);
  zet(toren(y0), 'gerbrandytoren');
  const K = [];
  TUIH.forEach((e, j) =>
    TUI.forEach((h, i) => {
      let v = tuiPunt(y0, h, e, 0);
      for (let k = 1; k <= 24; k++) {
        const q = tuiPunt(y0, h, e, k / 24);
        lijn.push(...v, ...q);
        v = q;
      }
      for (let k = 1; k < 15; k++) K.push(...tuiPunt(y0, h, e, k / 15.5), 0.9);
    })
  );
  for (let k = 0; k < 7; k++) K.push(TOREN[0], y0 + 350 + k * 2.4, -TOREN[1], 1.2);
  const lg = new T.BufferGeometry(),
    dik = new Float32Array(lijn.length / 3).fill(0.034);
  dik.fill(0.075, nh / 3);
  lg.setAttribute('position', new T.Float32BufferAttribute(lijn, 3));
  lg.setAttribute('aW', new T.BufferAttribute(dik, 1)); // een draad is dunner dan een beeldpunt: hoe verder weg, hoe doorzichtiger
  const ln = new T.LineSegments(
    lg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'attribute float aW; varying float a; void main(){ vec4 m=viewMatrix*vec4(position,1.); a=clamp(aW/(max(1.,-m.z)*.0012),0.,.85); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.035,.04,.045),a); }',
    })
  );
  ln.renderOrder = 2;
  ln.matrixAutoUpdate = false;
  ln.frustumCulled = false;
  scene.add(ln);
  // lampen: 's nachts rood op de hoge dingen, in de winter wordt de toren de grootste kerstboom ter wereld
  for (const h of [100, 155, 226, 297, 367])
    for (const e of h === 367 ? [0] : [0, 2.1, 4.2])
      R.push([TOREN[0] + Math.cos(e) * 2, y0 + h, -TOREN[1] + Math.sin(e) * 2, 1.7, 1]);
  const lamp = (A, kl) => {
    const o = kwads(new Float32Array(A), 4, {
      blending: T.AdditiveBlending,
      uniforms: { sterk: { value: 0 } },
      vertexShader:
        'attribute vec4 aP; varying vec2 q; varying float ver; void main(){ q=position.xy; vec4 m=viewMatrix*vec4(aP.xyz,1.); float d=max(1.,-m.z); float s=max(aP.w,d*.0034); ver=aP.w/s; m.xy+=position.xy*s; gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform float sterk; varying vec2 q; varying float ver; void main(){ float d=length(q); float e=max(0.,1.-d); float a=(e*e*e*.5+exp(-d*d*22.)*1.6)*sterk*(.35+.65*ver); gl_FragColor=vec4(vec3(${kl})*a,1.); }`,
    });
    o.renderOrder = 5;
    o.visible = false;
    scene.add(o);
    return o;
  };
  rood = lamp(
    R.flatMap(q => q.slice(0, 4)),
    '1.,.06,.03'
  );
  kerst = lamp(K, '1.,.74,.42');
  opTegel.push(t => {
    for (const q of los.get(t.k) || [])
      if (q.length === 5) {
        const [x, z, r, a, b] = q;
        for (let k = 0; k < 6; k++) {
          const e = (k * PI) / 3,
            f = e + PI / 3;
          addSeg([x + Math.cos(e) * r, z + Math.sin(e) * r, x + Math.cos(f) * r, z + Math.sin(f) * r, a, b], t.k);
        }
      } else addSeg(q, t.k);
  });
}
const tk2 = (x, z) => tk(Math.floor(x / 250), Math.floor(-z / 250));
export function updateBakens(dt) {
  const w = U.uWind.value;
  for (const r of rotors) r.w.rotation.x -= dt * r.v * (0.55 + 0.8 * w);
  const n = G.night || 0;
  if (rood) {
    const s = rood.material.uniforms.sterk;
    s.value = n * 3.2;
    rood.visible = n > 0.02;
  }
  if (kerst) {
    const s = season.kerst ? n : 0;
    kerstAan = s;
    kerst.material.uniforms.sterk.value = s * 4.2;
    kerst.visible = s > 0.02;
  }
}
/** ziet de speler de grootste kerstboom ter wereld? */ export const kerstboomAan = () => kerstAan > 0.5;
/** voor de proefpagina */ export const vormen = {
  torenGeo,
  gondelGeo,
  wiekGeo,
  mastGeo,
  galecop,
  boog,
  toren,
  BOOG,
  sluis,
  SLUIS,
  plofsluis,
};
