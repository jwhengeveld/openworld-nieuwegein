// Cityplaza vanbinnen: de passage met houten panelen en glazen gewelf, de koepelhal met verdieping, roltrappen en kelder. Nagebouwd naar foto's, de winkelplattegrond en hoogtemetingen.
import * as T from 'three';
import { G, U, patch, addSeg, clamp, lerp, taak } from '../../engine/kern/core.js';
import { GB } from '../../engine/bouw/geo.js';
import { inSpiegel, inVerte, inVloer, VL, VT } from '../../engine/beeld/spiegel.js';
import { puien, balk, Bak, bakMat, kleurStof } from '../../engine/wereld/shops.js';
import { WK, Letters, heeftLogo, ratio } from '../../engine/bouw/logo.js';
import { ONDERVLOER } from './dak.js';
export const FL = 2.75,
  V1 = 7.15,
  VK = -1.55;
const KX = -184.6,
  KZ = -103.5,
  KR = 25.4,
  PI = Math.PI,
  sin = Math.sin,
  cos = Math.cos,
  hyp = Math.hypot;
const WIT = [0.78, 0.78, 0.76],
  CREME = [0.8, 0.745, 0.64],
  ANTR = [0.03, 0.032, 0.036],
  ZWART = [0.012, 0.012, 0.014],
  BAND = [0.2, 0.245, 0.295],
  STAAL = [0.6, 0.61, 0.62],
  WARM = [1, 0.93, 0.82];
/** soorten oppervlak in de shader */ const VERF = 0,
  KERS = 1,
  DOODLE = 2,
  ALU = 3,
  BETON = 4,
  TREE = 5,
  GROEN = 6,
  TEGELW = 7,
  DAK = 8,
  EIK = 9,
  TRAAN = 10,
  SPIRO = 11,
  GRIJST = 12,
  STUC = 13,
  RUIT = 14,
  MAT = 15;
const kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  min = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  eenh = a => {
    const l = hyp(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
class Bouw extends GB {
  deel(c) {
    this.part = c;
    return this;
  }
  /** veelhoek met richting n (een normaal of een per hoek); de draairichting komt vanzelf goed */
  vl(P, n) {
    const o = this.p.length / 3,
      per = Array.isArray(n[0]),
      k = kruis(min(P[1], P[0]), min(P[P.length - 1], P[0])),
      om = dot(k, per ? n[0] : n) < 0;
    P.forEach((q, i) => {
      this.p.push(...q);
      this.n.push(...(per ? n[i] : n));
      this.c.push(...this.cc);
      this.r.push(...this.rm);
      this.a.push(this.part);
    });
    for (let i = 1; i < P.length - 1; i++) om ? this.i.push(o, o + i + 1, o + i) : this.i.push(o, o + i, o + i + 1);
    return this;
  }
  vl2(P, n) {
    return this.vl(P, n).vl(
      P,
      n.map(v => -v)
    );
  }
  balk(A, B, b, d, N) {
    balk(this, A, B, b, d, N);
    return this;
  }
  kist(x0, x1, y0, y1, z0, z1) {
    return this.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(
      Math.abs(x1 - x0),
      Math.abs(y1 - y0),
      Math.abs(z1 - z0)
    );
  }
  /** gebogen balk: middelpunten K, dwarsrichting N per punt (dikte d), vaste breedterichting B (breedte b) */
  veeg(K, N, B, b, d) {
    const p = (j, u, v) => K[j].map((c, k) => c + (B[k] * u * b) / 2 + (N[j][k] * v * d) / 2),
      nB = B.map(v => -v);
    for (let i = 0; i < K.length - 1; i++) {
      const j = i + 1,
        nN = N[i].map(v => -v),
        mN = N[j].map(v => -v);
      this.vl([p(i, 1, 1), p(j, 1, 1), p(j, -1, 1), p(i, -1, 1)], [N[i], N[j], N[j], N[i]]);
      this.vl([p(i, 1, -1), p(j, 1, -1), p(j, -1, -1), p(i, -1, -1)], [nN, mN, mN, nN]);
      this.vl([p(i, 1, 1), p(j, 1, 1), p(j, 1, -1), p(i, 1, -1)], B);
      this.vl([p(i, -1, 1), p(j, -1, 1), p(j, -1, -1), p(i, -1, -1)], nB);
    }
    return this;
  }
  /** ronde buis langs een lijn van punten */
  buis(K, r, s = 7) {
    const o = this.p.length / 3,
      n = K.length;
    let U = null;
    for (let i = 0; i < n; i++) {
      const D = eenh(min(K[Math.min(n - 1, i + 1)], K[Math.max(0, i - 1)]));
      if (!U) U = eenh(kruis(D, Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      else {
        const q = dot(U, D);
        U = eenh(U.map((v, k) => v - q * D[k]));
      }
      const W = kruis(D, U);
      for (let j = 0; j <= s; j++) {
        const a = (j / s) * 2 * PI,
          N = U.map((v, k) => v * cos(a) + W[k] * sin(a));
        this.p.push(...K[i].map((v, k) => v + N[k] * r));
        this.n.push(...N);
        this.c.push(...this.cc);
        this.r.push(...this.rm);
        this.a.push(this.part);
      }
      if (i)
        for (let j = 0; j < s; j++) {
          const a = o + (i - 1) * (s + 1) + j,
            b = a + s + 1;
          this.i.push(a, a + 1, b, a + 1, b + 1, b);
        }
    }
    return this;
  }
  /** omwentelingslichaam rond een staande as: [straal, hoogte]; oplopend = buitenkant zichtbaar */
  draai(x, y, z, L, s = 20) {
    const o = this.p.length / 3,
      m = L.length;
    for (let i = 0; i < m; i++) {
      const [r, h] = L[i],
        a = L[Math.max(0, i - 1)],
        b = L[Math.min(m - 1, i + 1)],
        dr = b[0] - a[0],
        dh = b[1] - a[1],
        l = hyp(dr, dh) || 1;
      for (let j = 0; j <= s; j++) {
        const t = (j / s) * 2 * PI;
        this.p.push(x + cos(t) * r, y + h, z + sin(t) * r);
        this.n.push((cos(t) * dh) / l, -dr / l, (sin(t) * dh) / l);
        this.c.push(...this.cc);
        this.r.push(...this.rm);
        this.a.push(this.part);
      }
      if (i)
        for (let j = 0; j < s; j++) {
          const e = o + (i - 1) * (s + 1) + j,
            f = e + s + 1;
          this.i.push(e, f, e + 1, e + 1, f, f + 1);
        }
    }
    return this;
  }
  /** plat vlak uit een veelhoek [x, z] (met gaten) op hoogte y */
  vlak(P, y, op = true, gaten = []) {
    const v = L => L.map(q => new T.Vector2(q[0], q[1])),
      A = v(P),
      H = gaten.map(v),
      f = T.ShapeUtils.triangulateShape(A, H),
      al = [...A, ...H.flat()],
      o = this.p.length / 3,
      n = [0, op ? 1 : -1, 0];
    for (const q of al) {
      this.p.push(q.x, y, q.y);
      this.n.push(...n);
      this.c.push(...this.cc);
      this.r.push(...this.rm);
      this.a.push(this.part);
    }
    for (const [a, b, c] of f) {
      const s = (al[b].x - al[a].x) * (al[c].y - al[a].y) - (al[b].y - al[a].y) * (al[c].x - al[a].x);
      s < 0 === op ? this.i.push(o + a, o + b, o + c) : this.i.push(o + a, o + c, o + b);
    }
    return this;
  }
  /** opstaande rand langs een lijn [x, z]; kant +1 = zichtbaar vanaf rechts van de looprichting */
  rand(L, y0, y1, uit = 0, kant = 1) {
    for (let i = 0; i < L.length - 1; i++) {
      const [ax, az] = L[i],
        [bx, bz] = L[i + 1],
        l = hyp(bx - ax, bz - az);
      if (l < 0.01) continue;
      const n = [((az - bz) / l) * kant, 0, ((bx - ax) / l) * kant],
        e = (x, y, z) => [x + n[0] * uit, y, z + n[2] * uit];
      this.vl([e(ax, y0, az), e(bx, y0, bz), e(bx, y1, bz), e(ax, y1, az)], n);
    }
    return this;
  }
}
/** gangen: f(langs, dwars, hoog boven de vloer) -> plek in de wereld, f.v draait een richting mee */
const OW = zc => {
    const f = (s, c, h) => [s, FL + h, zc + c];
    f.v = (s, c, h) => [s, h, c];
    return f;
  },
  NZ = xc => {
    const f = (s, c, h) => [xc + c, FL + h, s];
    f.v = (s, c, h) => [c, h, s];
    return f;
  };
/** tongewelf: spanten, gordingen, nok met lampen en het glas. b = halve breedte, h0 = voet, st = hoogte van de boog */
function gewelf(d, f, s0, s1, b, h0, st, { stap = 1.2, n = 14, gor = 13, lamp = true, glas = [0.1, 0.16] } = {}) {
  const g = d.g,
    L = s1 - s0,
    P = (s, a, u = 0) => f(s, -(b + u) * cos(a), h0 + (st + u) * sin(a)),
    N = a => {
      const x = -cos(a) / b,
        y = sin(a) / st,
        l = hyp(x, y);
      return f.v(0, x / l, y / l);
    },
    B = f.v(1, 0, 0),
    m = Math.max(1, Math.round(Math.abs(L) / stap)),
    A = [...Array(n + 1)].map((_, i) => (i / n) * PI);
  g.deel(VERF).col(WIT).mat(0.42);
  for (let i = 0; i <= m; i++) {
    const s = s0 + (L * i) / m;
    g.veeg(
      A.map(a => P(s, a, 0.03)),
      A.map(N),
      B,
      0.065,
      0.13
    );
  }
  for (let i = 1; i <= gor; i++) {
    const a = (i / (gor + 1)) * PI;
    if (Math.abs(a - PI / 2) < 0.05) continue;
    g.balk(P(s0, a, 0.05), P(s1, a, 0.05), 0.035, 0.05, N(a));
  }
  g.balk(f(s0, 0, h0 + st - 0.06), f(s1, 0, h0 + st - 0.06), 0.2, 0.24, [0, 1, 0]);
  for (const e of [-1, 1]) g.balk(f(s0, e * b, h0 - 0.04), f(s1, e * b, h0 - 0.04), 0.16, 0.2, [0, 1, 0]);
  if (lamp)
    for (let i = 0; i < m; i++) {
      const s = s0 + (L * (i + 0.5)) / m;
      g.col([0.55, 0.56, 0.57]).mat(0.35, 0.8);
      const [x, y, z] = f(s, 0, h0 + st - 0.19);
      g.at(x, y - 0.05, z).cyl(0.075, 0.1, 0.14, 12, true);
      g.col(WARM).mat(0.3, 0, 2);
      g.at(x, y - 0.115, z).cyl(0.092, 0.092, 0.006, 12);
    }
  const q = d.gl.col([1, 1, 1]).mat(...glas),
    k = 24;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * PI,
      c = ((i + 1) / k) * PI;
    q.vl([P(s0, a, 0.1), P(s1, a, 0.1), P(s1, c, 0.1), P(s0, c, 0.1)], [N(a), N(a), N(c), N(c)]);
  }
}
/** een stuk passage: panelen vanaf de puien schuin naar het gewelf, spots, dakranden. c0/c1 = lijn van de puien aan weerszijden */
function passage(
  d,
  f,
  s0,
  s1,
  c0,
  c1,
  vb,
  { soort = KERS, st = 1.9, spot = 1.8, kanten = [-1, 1], v0 = s0, v1 = s1, boog = true } = {}
) {
  const g = d.g,
    H0 = 3.86,
    H1 = 5.55,
    mid = (c0 + c1) / 2,
    F = f;
  f = Object.assign((s, c, h) => F(s, c + mid, h), { v: f.v });
  for (const e of kanten) {
    const cf = (e < 0 ? c0 : c1) - mid,
      cv = e * vb,
      l = hyp(cf - cv, H1 - H0),
      n = f.v(0, (-e * (H1 - H0)) / l, -Math.abs(cf - cv) / l);
    g.deel(soort)
      .col([1, 1, 1])
      .mat(0.45)
      .vl([f(s0, cf, H0), f(s1, cf, H0), f(s1, cv, H1), f(s0, cv, H1)], n);
    g.deel(VERF).col(WIT).mat(0.6);
    for (const s of [s0 + Math.sign(s1 - s0) * 0.05, s1 - Math.sign(s1 - s0) * 0.05])
      g.vl2([f(s, cf, H0), f(s, cv, H1), f(s, cv, H1 + 0.1), f(s, cf, H1 + 0.1)], f.v(1, 0, 0));
    g.deel(DAK)
      .col([0.42, 0.42, 0.41])
      .mat(0.95)
      .vl(
        [f(s0, cf, H1 + 0.1), f(s1, cf, H1 + 0.1), f(s1, cv - e * 0.02, H1 + 0.1), f(s0, cv - e * 0.02, H1 + 0.1)],
        [0, 1, 0]
      );
    g.deel(ALU)
      .col([0.55, 0.56, 0.57])
      .mat(0.45)
      .vl([f(s0, cf, 3.5), f(s1, cf, 3.5), f(s1, cf, H1 + 0.22), f(s0, cf, H1 + 0.22)], f.v(0, e, 0))
      .vl(
        [
          f(s0, cf - e * 0.12, H1 + 0.1),
          f(s1, cf - e * 0.12, H1 + 0.1),
          f(s1, cf - e * 0.12, H1 + 0.22),
          f(s0, cf - e * 0.12, H1 + 0.22),
        ],
        f.v(0, -e, 0)
      )
      .vl(
        [f(s0, cf, H1 + 0.22), f(s1, cf, H1 + 0.22), f(s1, cf - e * 0.12, H1 + 0.22), f(s0, cf - e * 0.12, H1 + 0.22)],
        [0, 1, 0]
      );
    g.deel(VERF)
      .col(ANTR)
      .mat(0.4, 0.1)
      .balk(f(s0, cf - e * 0.065, 3.83), f(s1, cf - e * 0.065, 3.83), 0.13, 0.06, [0, 1, 0]);
    if (spot)
      for (let i = Math.ceil(Math.min(s0, s1) / spot); i * spot < Math.max(s0, s1); i++) {
        const s = i * spot,
          A = f(s, cf - e * 0.02, 4.0),
          B = f(s, cf - e * 0.66, 4.0);
        g.deel(VERF).col(ZWART).mat(0.45, 0.2).balk(A, B, 0.125, 0.11, [0, 1, 0]);
        g.col(WARM)
          .mat(0.3, 0, 2)
          .balk(f(s, cf - e * 0.3, 3.941), f(s, cf - e * 0.62, 3.941), 0.07, 0.006, [0, 1, 0]);
      }
  }
  if (boog) gewelf(d, f, v0, v1, vb, H1 + 0.1, st);
}
/** kopse kant tussen twee profielen van een gang */
const profiel = (c0, c1, vb, st, H1 = 5.65) => {
  const m = (c0 + c1) / 2,
    L = [
      [c0, 0],
      [c0, 3.86],
      [m - vb, H1],
    ];
  for (let i = 1; i < 16; i++) {
    const a = (i / 16) * PI;
    L.push([m - vb * cos(a), H1 + st * sin(a)]);
  }
  L.push([m + vb, H1], [c1, 3.86], [c1, 0]);
  return L;
};
function kop(g, f, s, A, B, kleur = WIT) {
  g.deel(VERF).col(kleur).mat(0.6);
  for (let i = 0; i < A.length - 1; i++)
    g.vl2([f(s, ...A[i]), f(s, ...A[i + 1]), f(s, ...B[i + 1]), f(s, ...B[i])], f.v(1, 0, 0));
}

/** dak van de koepelhal boven de vloer, uit de hoogtemeting: r = afstand tot het midden, a = hoek (noord = PI/2) */
const HOOG = [
  [0, 0],
  [4, 0.8],
  [14, 5.1],
  [18, 7],
  [20, 7.7],
  [24, 8.5],
  [25.4, 8.7],
];
export const koepelH = (r, a) => {
  let i = 1;
  while (i < HOOG.length - 1 && HOOG[i][0] < r) i++;
  const [r0, h0] = HOOG[i - 1],
    [r1, h1] = HOOG[i];
  return 9.5 + (h0 + (h1 - h0) * clamp((r - r0) / (r1 - r0), 0, 1)) * Math.max(0, sin(a)) ** 1.2;
};
const PK = (r, a, h) => [KX + r * cos(a), FL + h, KZ - r * sin(a)];
/** gesloten vloeiende lijn door punten */
const vloei = (P, n = 6) => {
  const L = P.length,
    o = [];
  for (let i = 0; i < L; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + L) % L]);
    for (let j = 0; j < n; j++) {
      const t = j / n,
        t2 = t * t,
        t3 = t2 * t;
      o.push(
        [0, 1].map(
          k =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)
        )
      );
    }
  }
  return o;
};
const spiegelX = P => P.map(([x, z]) => [2 * KX - x, z]);

/** koepelhal: vakwerkliggers die uit een schuine schijf komen, glazen dak met gordingen, hoge glaswand achter en gebogen glas aan de zuidkant */
function koepel(d) {
  const g = d.g,
    gl = d.gl,
    up = [0, 1, 0],
    schijf = (a, k = 1) => [KX + 5.2 * k * cos(a), FL + 7.35 + 2.25 * k * sin(a), -103.2 - 4.1 * k * sin(a)],
    lus = (r0, r1, n) => [...Array(n + 1)].map((_, i) => lerp(r0, r1, i / n));
  g.deel(VERF).col(WIT).mat(0.4);
  for (let k = 0; k < 13; k++) {
    const a = (lerp(9, 171, k / 12) * PI) / 180,
      W = [sin(a), 0, cos(a)],
      S0 = schijf(a),
      r0 = hyp(S0[0] - KX, S0[2] - KZ) + 0.5,
      M = 12,
      R = lus(r0, 25.2, M),
      pl = (r, w, z) => PK(r, a, koepelH(r, a) - z).map((v, i) => v + W[i] * w),
      D = r => 0.55 + 0.75 * Math.sin(clamp((r - r0) / (25.2 - r0), 0, 1) * PI),
      B = R.slice(0, -1).map((r, i) => pl((r + R[i + 1]) / 2, 0, 0.34 + D((r + R[i + 1]) / 2)));
    for (const e of [-1, 1])
      g.buis(
        R.map(r => pl(r, e * 0.52, 0.34)),
        0.06,
        7
      );
    g.buis([S0, ...B, pl(25.2, 0, 0.5)], 0.078, 7);
    for (let i = 0; i <= M; i++) {
      const T1 = pl(R[i], 0.52, 0.34),
        T2 = pl(R[i], -0.52, 0.34);
      g.buis([T1, T2], 0.03, 5);
      if (i < M) {
        const n = R[i + 1];
        for (const e of [-1, 1]) g.buis([pl(R[i], e * 0.52, 0.34), B[i], pl(n, e * 0.52, 0.34)], 0.034, 5);
        g.buis([pl(R[i], 0.52, 0.34), pl(n, -0.52, 0.34)], 0.024, 4);
      }
      if (!i) for (const T_ of [T1, T2]) g.buis([S0, T_], 0.06, 6);
    }
    // klokvormige lampen onder de liggers
    for (const i of [1, 4, 7, 10]) {
      const [x, y, z] = B[i],
        L = y - 0.55;
      g.col([0.05, 0.05, 0.05])
        .mat(0.5)
        .buis(
          [
            [x, y, z],
            [x, L, z],
          ],
          0.012,
          4
        );
      g.col([0.5, 0.51, 0.52])
        .mat(0.28, 0.85)
        .draai(
          x,
          L - 0.42,
          z,
          [
            [0.25, 0.0],
            [0.2, 0.1],
            [0.12, 0.28],
            [0.09, 0.4],
            [0.05, 0.44],
          ],
          14
        )
        .draai(
          x,
          L - 0.42,
          z,
          [
            [0.02, 0.24],
            [0.19, 0.1],
            [0.24, 0.0],
          ],
          14
        );
      g.col(WARM)
        .mat(0.3, 0, 2)
        .draai(
          x,
          L - 0.42,
          z,
          [
            [0.0, 0.03],
            [0.17, 0.06],
          ],
          12
        );
      g.col(WIT).mat(0.4);
    }
  }
  // gordingen, roeden en zonwering
  const boogH = (r, dz, n = 54, a0 = 0, a1 = PI) => lus(a0, a1, n).map(a => PK(r, a, koepelH(r, a) + dz));
  for (let r = 5.6; r < 25.3; r += 1.225) g.buis(boogH(r, -0.13), 0.046, 5);
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * PI;
    g.buis(
      lus(k % 2 ? 11.7 : 5.6, 25.3, 9).map(r => PK(r, a, koepelH(r, a) - 0.06)),
      0.026,
      4
    );
  }
  g.col([0.8, 0.775, 0.71]).mat(0.6);
  for (let r = 5.9; r < 13.2; r += 0.408) {
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI,
        b = ((i + 1) / n) * PI,
        q = (rr, aa, dz) => PK(rr, aa, koepelH(rr, aa) + dz);
      g.vl2([q(r, a, -0.3), q(r, b, -0.3), q(r + 0.22, b, -0.2), q(r + 0.22, a, -0.2)], up);
    }
  }
  const RR = [4.4, 7, 10, 12.5, 14, 16, 18, 20, 22.5, 25.4],
    n = 48;
  gl.col([1, 1, 1]).mat(0.08, 0.05);
  for (let i = 0; i < RR.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = (j / n) * PI,
        b = ((j + 1) / n) * PI,
        P = [
          PK(RR[i], a, koepelH(RR[i], a)),
          PK(RR[i + 1], a, koepelH(RR[i + 1], a)),
          PK(RR[i + 1], b, koepelH(RR[i + 1], b)),
          PK(RR[i], b, koepelH(RR[i], b)),
        ];
      let N = eenh(kruis(min(P[1], P[0]), min(P[3], P[0])));
      if (N[1] < 0) N = N.map(v => -v);
      gl.vl(P, N);
    }
  // glaswand langs de rand, met een opening voor het gewelf van de noordgang
  const poort = asin(3.35 / KR),
    IN = a => [-cos(a), 0, sin(a)];
  g.col(WIT).mat(0.4);
  g.buis(boogH(KR, 0.0, 60), 0.17, 8);
  for (const h of [8.95, 11.25, 13.55, 15.85]) {
    const L = [];
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * PI;
      if (koepelH(KR, a) > h + 0.1 && !(h < 12 && Math.abs(a - PI / 2) < poort)) L.push([k, a]);
      else L.push(null);
    }
    let c = [];
    for (const q of [...L, null]) {
      if (q) c.push(PK(KR - 0.1, q[1], h));
      else {
        if (c.length > 1) g.buis(c, h < 9 ? 0.13 : 0.085, 7);
        c = [];
      }
    }
  }
  for (let k = 1; k < 96; k++) {
    const a = (k / 96) * PI,
      top = koepelH(KR, a),
      voet = Math.abs(a - PI / 2) < poort ? 12.15 : 8.8,
      zwaar = k % 8 === 0;
    if (top - voet < 0.25) continue;
    g.buis([PK(KR, a, voet), PK(KR, a, top)], zwaar ? 0.11 : 0.032, zwaar ? 8 : 4);
  }
  gl.mat(0.1, 0.04);
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * PI,
      b = ((k + 1) / 64) * PI,
      m = (a + b) / 2,
      v = Math.abs(m - PI / 2) < poort ? 12.15 : 8.8,
      t0 = koepelH(KR, a),
      t1 = koepelH(KR, b);
    if (Math.min(t0, t1) - v < 0.1) continue;
    gl.vl(
      [PK(KR, a, v), PK(KR, b, v), PK(KR, b, t1), PK(KR, a, t0)],
      [IN(a), IN(b), IN(b), IN(a)].map(q => q.map(e => -e))
    );
  }
  // de schijf
  const nd = eenh([0, 4.1, 2.25]),
    DS = 56;
  g.col(CREME).mat(0.62);
  {
    const L = [
        [0, -0.17],
        [0.93, -0.17],
        [0.975, -0.13],
        [1, 0],
        [0.975, 0.13],
        [0.93, 0.17],
        [0, 0.17],
      ],
      Q = (a, [k, o]) => schijf(a, k).map((v, i) => v + nd[i] * o),
      rad = a => eenh(min(schijf(a), schijf(0, 0))),
      NN = [nd.map(v => -v), nd.map(v => -v), null, null, null, nd, nd];
    for (let i = 0; i < DS; i++) {
      const a = (i / DS) * 2 * PI,
        b = ((i + 1) / DS) * 2 * PI;
      for (let k = 0; k < 6; k++) {
        const nq = (k, a) => NN[k] || eenh(rad(a).map((v, i) => v + nd[i] * (L[k][1] / 0.17) * 0.8));
        g.vl(
          [Q(a, L[k]), Q(b, L[k]), Q(b, L[k + 1]), Q(a, L[k + 1])],
          [nq(k, a), nq(k, b), nq(k + 1, b), nq(k + 1, a)]
        );
      }
    }
  }
  // zuidkant: gebogen glas boven de puien van de passage
  const Z = (x, t, u = 0) => [x, FL + 5.2 + (4.3 + u) * cos(t), KZ + (2.1 + u) * sin(t)],
    ZN_ = t => eenh([0, cos(t) / 4.3, sin(t) / 2.1]);
  for (const [x0, x1] of [
    [-210, -190.4],
    [-178.8, -159.2],
  ]) {
    g.deel(VERF).col(WIT).mat(0.4);
    const m = Math.round((x1 - x0) / 1.2),
      T_ = lus(0, PI / 2, 9);
    for (let i = 0; i <= m; i++) {
      const x = lerp(x0, x1, i / m);
      g.veeg(
        T_.map(t => Z(x, t, 0.02)),
        T_.map(ZN_),
        [1, 0, 0],
        0.07,
        0.13
      );
    }
    for (const t of [0, 0.3, 0.6, 0.9, 1.2, 1.57]) g.balk(Z(x0, t, 0.03), Z(x1, t, 0.03), 0.05, 0.06, ZN_(t));
    gl.mat(0.1, 0.1);
    for (let i = 0; i < 8; i++) {
      const a = ((i / 8) * PI) / 2,
        b = (((i + 1) / 8) * PI) / 2;
      gl.vl([Z(x0, a, 0.08), Z(x1, a, 0.08), Z(x1, b, 0.08), Z(x0, b, 0.08)], [ZN_(a), ZN_(a), ZN_(b), ZN_(b)]);
    }
    g.deel(DAK)
      .col([0.42, 0.42, 0.41])
      .mat(0.95)
      .vl(
        [
          [x0, FL + 5.2, KZ + 1.6],
          [x1, FL + 5.2, KZ + 1.6],
          [x1, FL + 5.2, KZ + 2.25],
          [x0, FL + 5.2, KZ + 2.25],
        ],
        up
      );
    g.deel(ALU)
      .col([0.72, 0.73, 0.73])
      .mat(0.45)
      .vl2(
        [
          [x0, FL + 3.7, KZ + 2.12],
          [x1, FL + 3.7, KZ + 2.12],
          [x1, FL + 5.3, KZ + 2.12],
          [x0, FL + 5.3, KZ + 2.12],
        ],
        [0, 0, 1]
      );
  }
  g.deel(VERF).col(WIT).mat(0.4);
  for (const x of [-190.4, -178.8]) {
    const L = lus(0, PI / 2, 8).map(t => Z(x, t));
    g.vl2(
      [
        [x, FL + 9.5, -99.2],
        ...L.slice()
          .reverse()
          .map(q => [x, q[1], q[2]])
          .reverse(),
        [x, FL + 5.2, -99.2],
      ],
      [1, 0, 0]
    );
  }
  gl.mat(0.1, 0.08)
    .vl(
      [
        [-190.4, FL + 9.5, KZ],
        [-178.8, FL + 9.5, KZ],
        [-178.8, FL + 9.5, -99.2],
        [-190.4, FL + 9.5, -99.2],
      ],
      up
    )
    .vl(
      [
        [-190.4, FL + 5.4, -99.2],
        [-178.8, FL + 5.4, -99.2],
        [-178.8, FL + 9.5, -99.2],
        [-190.4, FL + 9.5, -99.2],
      ],
      [0, 0, 1]
    );
  for (let i = 0; i <= 10; i++) {
    const x = lerp(-190.4, -178.8, i / 10);
    g.buis(
      [
        [x, FL + 5.4, -99.2],
        [x, FL + 9.5, -99.2],
        [x, FL + 9.5, KZ],
      ],
      i % 5 ? 0.035 : 0.09,
      i % 5 ? 5 : 8
    );
  }
  for (const h of [6.8, 8.15])
    g.buis(
      [
        [-190.4, FL + h, -99.2],
        [-178.8, FL + h, -99.2],
      ],
      0.05,
      6
    );
  // buizenligger dwars door de hal
  const zb = -102.7,
    X0 = -194.6,
    nb = 7,
    sb = 20 / nb;
  g.buis(
    [
      [X0, FL + 4.45, zb],
      [X0 + 20, FL + 4.45, zb],
    ],
    0.11,
    10
  ).buis(
    [
      [X0, FL + 6.75, zb],
      [X0 + 20, FL + 6.75, zb],
    ],
    0.085,
    9
  );
  for (let i = 0; i <= nb; i++) {
    const x = X0 + i * sb;
    g.buis(
      [
        [x, FL + 4.45, zb],
        [x, FL + 6.75, zb],
      ],
      0.055,
      7
    );
    if (i < nb) {
      g.buis(
        [
          [x, FL + 4.45, zb],
          [x + sb, FL + 6.75, zb],
        ],
        0.045,
        6
      );
      if (i > 1 && i < 5)
        g.buis(
          [
            [x, FL + 6.75, zb],
            [x + sb, FL + 4.45, zb],
          ],
          0.045,
          6
        );
    }
  }
  for (const x of [X0 + sb * 0.35, X0 + 20 - sb * 0.35]) {
    g.buis(
      [
        [x, FL, zb],
        [x, FL + 9.45, zb],
      ],
      0.2,
      14
    );
    g.col([0.45, 0.46, 0.47])
      .mat(0.3, 0.8)
      .draai(
        x,
        FL,
        zb,
        [
          [0.23, 0],
          [0.23, 1.1],
        ],
        18
      )
      .draai(
        x,
        FL + 1.1,
        zb,
        [
          [0.23, 0],
          [0.2, 0],
        ],
        18
      );
    g.col(WIT).mat(0.4);
  }
}
const asin = Math.asin;

/** de verdieping: galerijen links en rechts, brug met Wibra, borstweringen, zwarte plafonds met schijven, luifels, schermwand */
const WG = [
    [-196.5, -117.5],
    [-189, -117.5],
    [-187.5, -124.2],
    [-187.4, -129.2],
    [-196.5, -129.2],
  ],
  EG = [
    [-181.05, -129.2],
    [-181.05, -124.1],
    [-179.7, -117.35],
    [-173.5, -116.4],
    [-172.3, -117.6],
    [-172.3, -129.2],
  ],
  BRUG = [
    [-189.7, -131],
    [-178.9, -131],
    [-178.9, -129.2],
    [-189.7, -129.2],
  ],
  WL = [
    [-196.5, -117.5],
    [-195.4, -116.4],
    [-194.03, -115.07],
    [-192.4, -115.5],
    [-192.4, -117.5],
  ],
  EL = [
    [-177.9, -117.08],
    [-175.98, -113.57],
    [-173.2, -116.3],
    [-173.5, -116.4],
  ],
  CP = [
    [-173.5, -116.4],
    [-173.2, -116.3],
    [-165.9, -108.85],
    [-159.4, -108.8],
    [-159.4, -110.3],
    [-165.3, -110.3],
    [-172.3, -117.6],
  ];
function verdieping(d) {
  const g = d.g,
    gl = d.gl,
    up = [0, 1, 0],
    H = V1 - FL;
  g.deel(STUC).col([0.8, 0.79, 0.76]).mat(0.8);
  for (const P of [WG, EG, BRUG, WL, EL, CP]) g.vlak(P, FL + 3.92, false);
  // de twee hoeken naast de brug
  g.deel(STUC).col([0.8, 0.79, 0.76]).mat(0.75);
  for (const [a, b, c, e] of [
    [-189.7, -187.4, -189.7, 1],
    [-181.1, -178.9, -178.9, -1],
  ]) {
    g.vl2(
      [
        [a, FL + 4.4, -130.98],
        [b, FL + 4.4, -130.98],
        [b, FL + 8.3, -130.98],
        [a, FL + 8.3, -130.98],
      ],
      [0, 0, 1]
    ).vl2(
      [
        [c, FL + 4.4, -131],
        [c, FL + 4.4, -129.1],
        [c, FL + 8.3, -129.1],
        [c, FL + 8.3, -131],
      ],
      [e, 0, 0]
    );
    g.deel(VERF)
      .col(ZWART)
      .mat(0.9)
      .vlak(
        [
          [a, -131],
          [b, -131],
          [b, -129.15],
          [a, -129.15],
        ],
        FL + 8.29,
        false
      );
    g.deel(DAK)
      .col([0.44, 0.44, 0.43])
      .mat(0.95)
      .vlak(
        [
          [a, -131],
          [b, -131],
          [b, -129.15],
          [a, -129.15],
        ],
        FL + 9.16
      );
    g.deel(STUC).col([0.8, 0.79, 0.76]).mat(0.75);
  }
  // rand met borstwering; null = open voor roltrap, trap of lift
  const R1 = [
      [-196.5, -117.5],
      [-195.4, -116.4],
    ],
    lijn = [
      [
        [-192.4, -115.5],
        [-192.4, -117.5],
        [-189, -117.5],
        [-187.5, -124.2],
        [-187.4, -129.2],
        [-181.05, -129.2],
        [-181.05, -124.1],
        [-179.7, -117.35],
        [-177.9, -117.08],
        [-175.98, -113.57],
      ],
      [
        [-173.2, -116.3],
        [-165.9, -108.85],
        [-159.5, -108.8],
      ],
    ],
    alles = [[-195.4, -116.4], [-194.03, -115.07], ...lijn[0], ...lijn[1]];
  g.deel(ALU)
    .col(BAND)
    .mat(0.42)
    .rand(alles, FL + 3.8, FL + 4.56, 0.07);
  g.deel(VERF)
    .col([0.1, 0.115, 0.13])
    .mat(0.4, 0.3)
    .rand(alles, FL + 4.52, FL + 4.58, 0.085);
  g.rand(alles, FL + 3.76, FL + 3.82, 0.085);
  for (let i = 0; i < alles.length - 1; i++) {
    const [a, b] = [alles[i], alles[i + 1]],
      l = hyp(b[0] - a[0], b[1] - a[1]),
      n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
    for (const [y, e] of [
      [4.58, 1],
      [3.76, -1],
    ])
      g.vl(
        [
          [a[0] - n[0] * 0.1, FL + y, a[1] - n[1] * 0.1],
          [b[0] - n[0] * 0.1, FL + y, b[1] - n[1] * 0.1],
          [b[0] + n[0] * 0.085, FL + y, b[1] + n[1] * 0.085],
          [a[0] + n[0] * 0.085, FL + y, a[1] + n[1] * 0.085],
        ],
        [0, e, 0]
      );
  }
  for (const L of lijn)
    hekglas(
      d,
      L.map(q => [q[0], FL + 4.58, q[1]]),
      0.94,
      'verd'
    );
  addSeg([-196.5, -117.5, -195.4, -116.4, V1 - 0.3, V1 + 3], 'verd');
  // witte dakranden, zwarte plafonds met lichte schijven, kolommen en de strook met winkelnamen
  const rand = (L, dicht) => {
    g.deel(VERF)
      .col([0.82, 0.815, 0.79])
      .mat(0.6)
      .rand(L, FL + 7.93, FL + 9.18, 0);
    const I = L.map(q => [KX + (q[0] - KX) * 1 + (q[0] < KX ? -0.0 : 0.0), q[1]]),
      b = I.map((q, i) => {
        const a = I[Math.max(0, i - 1)],
          c = I[Math.min(I.length - 1, i + 1)],
          l = hyp(c[0] - a[0], c[1] - a[1]) || 1;
        return [q[0] - ((a[1] - c[1]) / l) * 0.35, q[1] - ((c[0] - a[0]) / l) * 0.35];
      });
    for (let i = 0; i < L.length - 1; i++) {
      g.vl(
        [
          [L[i][0], FL + 7.93, L[i][1]],
          [L[i + 1][0], FL + 7.93, L[i + 1][1]],
          [b[i + 1][0], FL + 7.93, b[i + 1][1]],
          [b[i][0], FL + 7.93, b[i][1]],
        ],
        [0, -1, 0]
      );
      g.vl(
        [
          [b[i][0], FL + 7.93, b[i][1]],
          [b[i + 1][0], FL + 7.93, b[i + 1][1]],
          [b[i + 1][0], FL + 8.3, b[i + 1][1]],
          [b[i][0], FL + 8.3, b[i][1]],
        ],
        [-(L[i][1] - L[i + 1][1]), 0, -(L[i + 1][0] - L[i][0])].map((v, _, q) => v / hyp(...q))
      );
    }
  };
  rand([
    [-196.6, -117.75],
    [-189.25, -117.75],
    [-187.78, -124.25],
    [-187.66, -129.3],
  ]);
  rand([
    [-180.8, -129.3],
    [-180.8, -124.15],
    [-179.5, -117.6],
    [-173.4, -116.65],
  ]);
  for (const [P, xs, zs, bi] of [
    [WG, [-196.5, -187.4], [-129.2, -117.8], (x, z) => x < -189.5 + (z < -122 ? 1 : 0)],
    [EG, [-181.05, -172.3], [-129.2, -117], (x, z) => x > -179.4 - (z < -122 ? 1 : 0)],
  ]) {
    g.deel(VERF)
      .col(ZWART)
      .mat(0.9)
      .vlak(P, FL + 8.29, false);
    g.deel(DAK)
      .col([0.44, 0.44, 0.43])
      .mat(0.95)
      .vlak(P, FL + 9.16, true);
    g.deel(VERF);
    for (let i = 0, x = xs[0] + 1; x < xs[1] - 0.6; x += 1.72, i++)
      for (let z = zs[0] + 1 + (i % 2) * 0.85; z < zs[1] - 0.8; z += 1.7)
        if (bi(x, z)) {
          g.col([0.8, 0.8, 0.78])
            .mat(0.6, 0, 3)
            .draai(
              x,
              FL + 8.05,
              z,
              [
                [0.0, 0],
                [0.46, 0],
                [0.46, 0.05],
                [0, 0.05],
              ],
              22
            );
          g.col([0.02, 0.02, 0.02])
            .mat(0.8)
            .buis(
              [
                [x, FL + 8.09, z],
                [x, FL + 8.29, z],
              ],
              0.012,
              4
            );
        }
  }
  g.deel(VERF);
  for (const [x, z] of [
    [-189.7, -118.35],
    [-196, -118.3],
    [-188.2, -124.6],
    [-188.1, -128.7],
    [-179.1, -118.2],
    [-174.1, -117.4],
    [-180.4, -124.5],
    [-180.4, -128.7],
  ]) {
    g.col(WIT)
      .mat(0.45)
      .buis(
        [
          [x, V1, z],
          [x, FL + 7.95, z],
        ],
        0.24,
        20
      );
    g.col([0.5, 0.51, 0.52])
      .mat(0.3, 0.8)
      .draai(
        x,
        V1,
        z,
        [
          [0.27, 0],
          [0.27, 0.06],
        ],
        20
      );
  }
  {
    const naam = (x0, x1, z0, z1, L) => {
      const l = hyp(x1 - x0, z1 - z0),
        t = [(x1 - x0) / l, (z1 - z0) / l],
        n = [-t[1], t[0]],
        at = (q, v, o) => [x0 + t[0] * q + n[0] * o, FL + v, z0 + t[1] * q + n[1] * o],
        m = l / L.length;
      L.forEach((id, i) => {
        const R = WK?.merken?.[id];
        if (!R || !heeftLogo(id)) return;
        const k = kleurStof(R[3]),
          r = ratio(id),
          H_ = Math.min(0.4, (m * 0.84) / r);
        d.b.bak(
          at,
          [t[0], t[1], n[0], n[1]],
          i * m + 0.02,
          (i + 1) * m - 0.02,
          7.34,
          7.92,
          0,
          0.1,
          [k[1] ? [0.86, 0.86, 0.85] : k[0], 6],
          [id, (i + 0.5) * m, 7.63, (H_ * r) / 2, H_ / 2]
        );
      });
    };
    naam(-196, -189.95, -117.72, -117.72, ['intertoys', 'wibra']);
    naam(-178.9, -174.3, -117.48, -116.78, ['scapino', 'lafuente', 'intertoys']);
  }
  // schermwand boven Jones & Jones, luifels en de donkere pui rechts
  const D = [0.698, -0.716],
    n = [0.716, 0.698],
    P0 = [-202.8, -108.8],
    W = (s, o, h) => [P0[0] + D[0] * s + n[0] * o, FL + h, P0[1] + D[1] * s + n[1] * o],
    NW = [n[0], 0, n[1]];
  g.deel(VERF)
    .col([0.8, 0.79, 0.76])
    .mat(0.7)
    .vl([W(-3, 0, 3.8), W(10.6, 0, 3.8), W(10.6, 0, 8.8), W(-3, 0, 8.8)], NW);
  g.col([0.03, 0.032, 0.036])
    .mat(0.4, 0.2)
    .balk(W(5, 0.15, 4.02), W(5, 0.15, 8.62), 9.5, 0.3, NW);
  d.scherm = { p: [W(0.45, 0.305, 4.18), W(9.55, 0.305, 4.18), W(9.55, 0.305, 8.46), W(0.45, 0.305, 8.46)], n: NW };
  g.deel(VERF)
    .col([0.8, 0.79, 0.76])
    .mat(0.7)
    .rand(
      [
        [-212, -108.42],
        [-205.4, -108.42],
        [-202.8, -108.82],
      ],
      FL + 3.8,
      FL + 8.8,
      0
    );
  {
    const C = [
        [-172.45, -117.45],
        [-164.9, -110.0],
        [-159.4, -109.98],
      ],
      in_ = i => hyp(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]);
    for (let i = 0; i < 2; i++) {
      const l = in_(i),
        t = [(C[i + 1][0] - C[i][0]) / l, (C[i + 1][1] - C[i][1]) / l],
        N = [-t[1], 0, t[0]],
        q = (s, h, o = 0) => [C[i][0] + t[0] * s + N[0] * o, FL + h, C[i][1] + t[1] * s + N[2] * o],
        m = Math.round(l / 1.85);
      g.deel(VERF)
        .col([0.075, 0.08, 0.088])
        .mat(0.35, 0.3)
        .vl([q(0, 7.55), q(l, 7.55), q(l, 8.8), q(0, 8.8)], N);
      for (let k = 0; k <= m; k++) g.balk(q((l * k) / m, 4.4, 0.03), q((l * k) / m, 7.6, 0.03), 0.075, 0.1, N);
      g.balk(q(0, 4.47, 0.03), q(l, 4.47, 0.03), 0.1, 0.14, up);
      g.balk(q(0, 6.75, 0.03), q(l, 6.75, 0.03), 0.07, 0.1, up);
      (d.ruiten ||= []).push([q(0, 4.4), q(l, 4.4), 3.15, N, l]);
    }
    g.deel(VERF).col([0.07, 0.074, 0.08]).mat(0.35, 0.2);
    for (const [x, z] of [
      [-171.4, -115.3],
      [-168.2, -112.2],
      [-165.6, -109.6],
      [-161.6, -109.4],
    ])
      g.buis(
        [
          [x, V1, z],
          [x, FL + 8.75, z],
        ],
        0.21,
        18
      );
  }
  const LW = [
    [-209.5, -106.9],
    [-204.6, -105.9],
    [-199.2, -107.6],
    [-194.6, -111.4],
    [-192.6, -115.6],
    [-193.4, -119.4],
    [-197.5, -121],
    [-203, -116.5],
    [-208.5, -111],
  ];
  for (const P of [LW, spiegelX(LW)]) {
    const L = vloei(P, 7),
      c = [L.reduce((a, q) => a + q[0], 0) / L.length, L.reduce((a, q) => a + q[1], 0) / L.length],
      kl = (k, y) =>
        L.map(q => {
          const l = hyp(q[0] - c[0], q[1] - c[1]);
          return [q[0] + ((q[0] - c[0]) / l) * k, FL + y, q[1] + ((q[1] - c[1]) / l) * k];
        }),
      R = [
        [-0.35, 8.72],
        [-0.12, 8.74],
        [0, 8.86],
        [0, 9.02],
        [-0.12, 9.14],
        [-0.35, 9.16],
      ].map(q => kl(...q));
    g.deel(VERF)
      .col(CREME)
      .mat(0.62)
      .vlak(
        R[0].map(q => [q[0], q[2]]),
        FL + 8.72,
        false
      );
    g.col([0.62, 0.6, 0.55])
      .mat(0.9)
      .vlak(
        R[5].map(q => [q[0], q[2]]),
        FL + 9.16,
        true
      );
    g.col(CREME).mat(0.62);
    for (let k = 0; k < 5; k++)
      for (let i = 0; i < L.length; i++) {
        const j = (i + 1) % L.length,
          uit = q => {
            const l = hyp(q[0] - c[0], q[2] - c[1]);
            return [(q[0] - c[0]) / l, 0, (q[2] - c[1]) / l];
          },
          nn = (q, k) => {
            const u = uit(q),
              y = [-1, -0.6, 0, 0, 0.6, 1][k],
              x = [0, 0.8, 1, 1, 0.8, 0][k];
            return [u[0] * x, y, u[2] * x];
          };
        g.vl(
          [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]],
          [nn(R[k][i], k), nn(R[k][j], k), nn(R[k + 1][j], k + 1), nn(R[k + 1][i], k + 1)]
        );
      }
    // groepjes van drie inbouwspots
    for (const t of [0.14, 0.2, 0.27, 0.34, 0.41]) {
      const q = L[Math.floor(t * L.length)],
        l = hyp(q[0] - c[0], q[1] - c[1]),
        u = [(q[0] - c[0]) / l, (q[1] - c[1]) / l];
      for (let k = 0; k < 3; k++) {
        const x = q[0] - u[0] * (0.85 + k * 0.3),
          z = q[1] - u[1] * (0.85 + k * 0.3),
          y = FL + 8.715;
        g.col([0.4, 0.4, 0.39])
          .mat(0.4, 0.4)
          .draai(
            x,
            y,
            z,
            [
              [0.095, 0.01],
              [0.095, -0.012],
              [0.125, -0.012],
              [0.125, 0.01],
            ],
            16
          );
        g.col([0.05, 0.05, 0.05])
          .mat(0.6)
          .draai(
            x,
            y - 0.001,
            z,
            [
              [0.0, 0],
              [0.095, 0],
            ],
            16
          );
        g.col(WARM)
          .mat(0.3, 0, 2)
          .draai(
            x,
            y - 0.004,
            z,
            [
              [0.0, 0],
              [0.045, 0],
            ],
            12
          );
      }
    }
  }
  // dak buiten de hal, tot aan de rand en daarbuiten
  const boog = (a0, a1, r, n = 26) =>
      [...Array(n + 1)].map((_, i) => {
        const a = lerp(a0, a1, i / n);
        return [KX + r * cos(a), KZ - r * sin(a)];
      }),
    ZW = [
      [-187.4, -129.2],
      [-196.5, -129.2],
      [-196.5, -117.5],
      [-195.4, -116.4],
      [-202.8, -108.8],
      [-205.4, -108.4],
      [-213.8, -108.4],
    ],
    hk = (x, z) => Math.atan2(-(z - KZ), x - KX),
    W_ = [...ZW, ...boog(hk(-213.8, -108.4), hk(-187.4, -132.85), 29.45)];
  g.deel(DAK)
    .col([0.4, 0.4, 0.39])
    .mat(0.95)
    .vlak(W_, FL + 8.8, true);
  g.deel(VERF)
    .col([0.78, 0.77, 0.74])
    .mat(0.8)
    .vlak(W_, FL + 8.7, false);
  const E_ = [
    [-181.1, -129.2],
    [-172.3, -129.2],
    [-172.3, -117.6],
    [-173.2, -116.3],
    [-165.9, -108.8],
    [-155.4, -108.8],
    ...boog(hk(-155.4, -108.8), hk(-181.1, -132.75), 29.45),
  ];
  g.deel(DAK)
    .col([0.4, 0.4, 0.39])
    .mat(0.95)
    .vlak(E_, FL + 8.8, true);
  g.deel(VERF)
    .col([0.78, 0.77, 0.74])
    .mat(0.8)
    .vlak(E_, FL + 8.7, false);
  for (const S of [
    [
      [-196.5, -129.2],
      [-196.5, -117.5],
    ],
    [
      [-187.4, -129.2],
      [-196.5, -129.2],
    ],
    [
      [-172.3, -117.6],
      [-172.3, -129.2],
    ],
    [
      [-172.3, -129.2],
      [-181.1, -129.2],
    ],
  ])
    g.rand(S, FL + 8.0, FL + 8.75, 0.02, -1);
}
/** glazen borstwering met leuning; ook als botsing */
function hekglas(d, K, h = 0.95, wie, paal = 1.4) {
  const g = d.g;
  for (let i = 0; i < K.length - 1; i++) {
    const A = K[i],
      B = K[i + 1],
      l = hyp(B[0] - A[0], B[2] - A[2]),
      n = [(A[2] - B[2]) / l, 0, (B[0] - A[0]) / l],
      O = v => [A, B].map(q => [q[0], q[1] + v, q[2]]),
      [a, b] = O(0.03),
      [e, f] = O(h - 0.06);
    d.gl.col([0.72, 0.92, 0.86]).mat(0.12, 0.03).vl([a, b, f, e], n);
    g.deel(VERF).col([0.62, 0.63, 0.64]).mat(0.22, 0.92).buis(O(h), 0.024, 9);
    for (let q = 0, m = Math.max(1, Math.round(l / paal)); q <= m; q++) {
      const P = mix(A, B, q / m);
      g.balk(P, [P[0], P[1] + h - 0.02, P[2]], 0.012, 0.045, [n[0], 0, n[2]]);
    }
    g.deel(VERF).col([0.34, 0.35, 0.36]).mat(0.35, 0.8).balk(O(0.02)[0], O(0.02)[1], 0.05, 0.05, [0, 1, 0]);
    if (wie) addSeg([A[0], A[2], B[0], B[2], Math.min(A[1], B[1]) - 0.8, Math.max(A[1], B[1]) + 1.3], wie);
  }
}

/** roltrap van B (onder) naar E (boven): bewegende treden, glazen wangen, rubberen leuningen. op = 1 omhoog, -1 omlaag */
function roltrap(d, B, E, op, { zij = WIT, voet = B[1], wie = 'rol', knip = 0 } = {}) {
  const g = d.g,
    L = hyp(E[0] - B[0], E[2] - B[2]),
    H = E[1] - B[1],
    u = [(E[0] - B[0]) / L, (E[2] - B[2]) / L],
    v = [-u[1], u[0]],
    P = (s, o, h) => [B[0] + u[0] * s + v[0] * o, B[1] + h, B[2] + u[1] * s + v[1] * o],
    hh = s => clamp(s / L, 0, 1) * H,
    n = Math.round(H / 0.2),
    dx = L / n,
    dy = H / n,
    V = [v[0], 0, v[1]],
    nV = [-v[0], 0, -v[1]],
    rug = [-u[0], 0, -u[1]],
    up = [0, 1, 0],
    sl = eenh([-u[0] * H, L, -u[1] * H]);
  g.deel(TREE)
    .col([u[0] * 0.5 + 0.5, u[1] * 0.5 + 0.5, op * 0.5 + 0.5])
    .mat(dx, dy);
  for (let i = -1; i < n; i++) {
    const s = i * dx,
      h = i * dy;
    g.vl([P(s, -0.5, h), P(s, 0.5, h), P(s + dx, 0.5, h), P(s + dx, -0.5, h)], up).vl(
      [P(s + dx, -0.5, h), P(s + dx, 0.5, h), P(s + dx, 0.5, h + dy), P(s + dx, -0.5, h + dy)],
      rug
    );
  }
  g.deel(VERF).col([0.42, 0.43, 0.44]).mat(0.35, 0.85);
  g.vl([P(-0.95, -0.72, 0.012), P(-0.95, 0.72, 0.012), P(0.02, 0.72, 0.012), P(0.02, -0.72, 0.012)], up).vl(
    [
      P(L - 0.02, -0.72, H + 0.012),
      P(L - 0.02, 0.72, H + 0.012),
      P(L + 0.95, 0.72, H + 0.012),
      P(L + 0.95, -0.72, H + 0.012),
    ],
    up
  );
  g.col([0.75, 0.6, 0.05]).mat(0.6);
  for (const [s, h] of [
    [0.02, 0.014],
    [L - 0.05, H + 0.014],
  ])
    g.vl([P(s, -0.5, h), P(s, 0.5, h), P(s + 0.04, 0.5, h), P(s + 0.04, -0.5, h)], up);
  const S = [-0.95, 0, L, L + 0.95];
  for (const e of [-1, 1]) {
    const N = e > 0 ? V : nV,
      M = e > 0 ? nV : V;
    for (let i = 0; i < 3; i++) {
      const a = S[i],
        b = S[i + 1],
        ha = hh(a),
        hb = hh(b),
        k = i === 1 ? sl : up;
      g.deel(VERF)
        .col([0.55, 0.56, 0.57])
        .mat(0.3, 0.85)
        .vl([P(a, e * 0.5, ha - 0.25), P(b, e * 0.5, hb - 0.25), P(b, e * 0.5, hb + 0.2), P(a, e * 0.5, ha + 0.2)], M)
        .vl([P(a, e * 0.5, ha + 0.2), P(b, e * 0.5, hb + 0.2), P(b, e * 0.72, hb + 0.2), P(a, e * 0.72, ha + 0.2)], k);
      const y0 = voet - B[1];
      g.col(zij)
        .mat(0.45)
        .vl(
          [
            P(a, e * 0.72, Math.min(y0, ha - 0.3)),
            P(b, e * 0.72, Math.min(y0, hb - 0.3)),
            P(b, e * 0.72, hb + 0.2),
            P(a, e * 0.72, ha + 0.2),
          ],
          N
        );
      d.gl
        .col([0.72, 0.92, 0.86])
        .mat(0.12, 0.03)
        .vl(
          [
            P(a + (i ? 0 : 0.2), e * 0.61, ha + 0.2),
            P(b - (i > 1 ? 0.2 : 0), e * 0.61, hb + 0.2),
            P(b - (i > 1 ? 0.2 : 0), e * 0.61, hb + 0.98),
            P(a + (i ? 0 : 0.2), e * 0.61, ha + 0.98),
          ],
          N
        );
    }
    const K = [
      [-0.3, 0.24],
      [-0.6, 0.27],
      [-0.8, 0.4],
      [-0.88, 0.6],
      [-0.8, 0.82],
      [-0.6, 0.96],
      [-0.3, 1.0],
      [0, 1.0],
      [L, 1.0],
      [L + 0.3, 1.0],
      [L + 0.6, 0.96],
      [L + 0.8, 0.82],
      [L + 0.88, 0.6],
      [L + 0.8, 0.4],
      [L + 0.6, 0.27],
      [L + 0.3, 0.24],
    ].map(([s, h]) => P(s, e * 0.61, hh(s) + h));
    g.deel(VERF).col([0.014, 0.014, 0.015]).mat(0.55).buis(K, 0.036, 8);
    for (const [s, h] of [
      [-0.95, 0],
      [L + 0.95, H],
    ])
      g.deel(VERF)
        .col([0.55, 0.56, 0.57])
        .mat(0.3, 0.85)
        .vl(
          [P(s, e * 0.5, h - 0.25), P(s, e * 0.72, h - 0.25), P(s, e * 0.72, h + 0.2), P(s, e * 0.5, h + 0.2)],
          s < 0 ? rug : rug.map(q => -q)
        );
    const a = P(-0.95, e * 0.66, 0),
      b = P(L + 0.95, e * 0.66, 0);
    if (knip) {
      const m = P(knip, e * 0.66, 0);
      addSeg([a[0], a[2], m[0], m[2], B[1] - 0.4, 2], wie);
      addSeg([m[0], m[2], b[0], b[2], B[1] - 0.4, E[1] + 1.2], wie);
    } else addSeg([a[0], a[2], b[0], b[2], B[1] - 0.4, E[1] + 1.2], wie);
  }
  if (voet === B[1]) {
    g.col(zij)
      .mat(0.45)
      .vl(
        [P(L + 0.95, -0.72, 0), P(L + 0.95, 0.72, 0), P(L + 0.95, 0.72, H - 0.3), P(L + 0.95, -0.72, H - 0.3)],
        rug.map(q => -q)
      );
    const a = P(L + 0.9, -0.7, 0),
      b = P(L + 0.9, 0.7, 0);
    if (wie) addSeg([a[0], a[2], b[0], b[2], B[1] - 0.4, E[1] - 1], wie);
  }
  const rol = [u[0] * op * 0.5, u[1] * op * 0.5],
    top = P(L + 0.5, 0, 0),
    plat = (a, b, max) => {
      const M = P((a + b) / 2, 0, 0);
      G.plats.push({
        x: M[0],
        z: M[2],
        c: u[0],
        s: u[1],
        l: (b - a) / 2,
        w: 0.66,
        h: B[1] + hh(a),
        sl: hh(b) - hh(a),
        rol,
        max,
      });
    };
  if (knip) {
    plat(0, knip, 1.9);
    plat(knip, L);
  } else plat(0, L);
  if (voet === B[1]) G.plats.push({ x: top[0], z: top[2], c: u[0], s: u[1], l: 0.5, w: 0.7, h: E[1] });
  return { u, v, P };
}
/** vaste trap naast de roltrap, met glazen leuning aan beide kanten */
function trap(d, B, E, w, kleur, wie) {
  const g = d.g,
    L = hyp(E[0] - B[0], E[2] - B[2]),
    H = E[1] - B[1],
    u = [(E[0] - B[0]) / L, (E[2] - B[2]) / L],
    v = [-u[1], u[0]],
    P = (s, o, h) => [B[0] + u[0] * s + v[0] * o, B[1] + h, B[2] + u[1] * s + v[1] * o],
    n = Math.round(H / 0.172),
    dx = L / n,
    dy = H / n,
    h2 = w / 2,
    rug = [-u[0], 0, -u[1]];
  for (let i = 0; i < n; i++) {
    const s = i * dx,
      h = (i + 1) * dy;
    g.deel(STUC)
      .col(kleur)
      .mat(0.34)
      .vl([P(s, -h2, h), P(s, h2, h), P(s + dx, h2, h), P(s + dx, -h2, h)], [0, 1, 0])
      .vl([P(s, -h2, h - dy), P(s, h2, h - dy), P(s, h2, h), P(s, -h2, h)], rug);
    g.deel(VERF)
      .col([0.05, 0.05, 0.052])
      .mat(0.8)
      .vl(
        [
          P(s + 0.02, -h2 + 0.06, h + 0.003),
          P(s + 0.02, h2 - 0.06, h + 0.003),
          P(s + 0.06, h2 - 0.06, h + 0.003),
          P(s + 0.06, -h2 + 0.06, h + 0.003),
        ],
        [0, 1, 0]
      );
    for (const e of [-1, 1])
      g.deel(STUC)
        .col([0.8, 0.79, 0.77])
        .mat(0.5)
        .vl([P(s, e * h2, 0), P(s + dx, e * h2, 0), P(s + dx, e * h2, h), P(s, e * h2, h)], [v[0] * e, 0, v[1] * e]);
  }
  for (const e of [-1, 1]) hekglas(d, [P(-0.05, e * (h2 - 0.05), 0.1), P(L, e * (h2 - 0.05), H + 0.1)], 0.95, null);
  for (const e of [-1, 1]) {
    const a = P(-0.05, e * h2, 0),
      b = P(L, e * h2, 0);
    addSeg([a[0], a[2], b[0], b[2], B[1] - 0.4, E[1] + 1.2], wie);
  }
  {
    const a = P(L, -h2, 0),
      b = P(L, h2, 0);
    g.deel(STUC)
      .col([0.8, 0.79, 0.77])
      .vl([P(L, -h2, 0), P(L, h2, 0), P(L, h2, H - 0.3), P(L, -h2, H - 0.3)], [u[0], 0, u[1]]);
    addSeg([a[0], a[2], b[0], b[2], B[1] - 0.4, E[1] - 1], wie);
  }
  const M = P(L / 2, 0, 0);
  G.plats.push({ x: M[0], z: M[2], c: u[0], s: u[1], l: L / 2, w: h2, h: B[1], sl: H });
}
/** liftschacht: donkere onderbouw, glazen toren met stalen frame */
const LIFT = [-193.25, -114.05, 1.06];
function lift(d) {
  const g = d.g,
    [x, z, r] = LIFT,
    R = [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ];
  g.deel(VERF)
    .col([0.035, 0.037, 0.042])
    .mat(0.35, 0.3)
    .kist(x - r, x + r, FL, FL + 4.45, z - r, z + r);
  g.col([0.6, 0.66, 0.64]).mat(0.35, 0.3);
  for (const [a, b] of R) g.kist(x + a - 0.055, x + a + 0.055, FL + 4.4, FL + 9.3, z + b - 0.055, z + b + 0.055);
  for (const h of [4.5, 6.9, 9.25])
    for (let i = 0; i < 4; i++) {
      const [a, b] = R[i],
        [c, e] = R[(i + 1) % 4];
      g.balk([x + a, FL + h, z + b], [x + c, FL + h, z + e], 0.1, 0.1, [0, 1, 0]);
    }
  for (let i = 0; i < 4; i++) {
    const [a, b] = R[i],
      [c, e] = R[(i + 1) % 4],
      n = [(a + c) / 2 / r, 0, (b + e) / 2 / r];
    d.gl
      .col([0.62, 0.86, 0.78])
      .mat(0.22, 0.05)
      .vl(
        [
          [x + a, FL + 4.5, z + b],
          [x + c, FL + 4.5, z + e],
          [x + c, FL + 9.2, z + e],
          [x + a, FL + 9.2, z + b],
        ],
        n
      );
    g.buis(
      [
        [x + (a + c) / 2, FL + 4.5, z + (b + e) / 2],
        [x + (a + c) / 2, FL + 9.2, z + (b + e) / 2],
      ],
      0.02,
      5
    );
    addSeg([x + a, z + b, x + c, z + e, FL - 0.3, FL + 9], 'lift');
  }
  g.deel(VERF)
    .col([0.5, 0.51, 0.52])
    .mat(0.4, 0.6)
    .kist(x - r, x + r, FL + 9.28, FL + 9.36, z - r, z + r);
  const b = new Bouw(),
    q = r - 0.16;
  b.col([0.55, 0.56, 0.57])
    .mat(0.3, 0.8)
    .kist(-q, q, 0, 0.06, -q, q)
    .kist(-q, q, 2.28, 2.36, -q, q)
    .col([1, 0.96, 0.9])
    .mat(0.3, 0, 3)
    .kist(-q + 0.1, q - 0.1, 2.262, 2.278, -q + 0.1, q - 0.1)
    .col([0.5, 0.51, 0.52])
    .mat(0.3, 0.8);
  for (const [a, c] of R)
    b.kist(Math.sign(a) * q - 0.03, Math.sign(a) * q + 0.03, 0, 2.3, Math.sign(c) * q - 0.03, Math.sign(c) * q + 0.03);
  b.buis(
    [
      [-q + 0.04, 0.95, -q],
      [-q + 0.04, 0.95, q],
    ],
    0.02,
    6
  )
    .buis(
      [
        [q - 0.04, 0.95, -q],
        [q - 0.04, 0.95, q],
      ],
      0.02,
      6
    )
    .buis(
      [
        [0, 2.36, 0],
        [0, 7, 0],
      ],
      0.012,
      4
    );
  return b;
}
/** kelder met Dirk en Pets Place, bereikbaar via de roltrappen midden in de hal */
const PUT = [-186.15, -182.55, -119.7, -114.0];
function kelder(d) {
  const g = d.g,
    [x0, x1, z0, z1] = PUT,
    X0 = -192,
    X1 = -175.6,
    Z0 = -128.6,
    Z1 = -113,
    H = 2.42,
    up = [0, 1, 0],
    gat = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ];
  g.deel(GRIJST)
    .col([0.52, 0.51, 0.49])
    .mat(0.32)
    .vlak(
      [
        [X0, Z0],
        [X1, Z0],
        [X1, Z1],
        [X0, Z1],
      ],
      VK
    );
  g.deel(STUC)
    .col([0.8, 0.8, 0.78])
    .mat(0.8)
    .vlak(
      [
        [X0, Z0],
        [X1, Z0],
        [X1, Z1],
        [X0, Z1],
      ],
      H,
      false,
      [gat]
    );
  const w = (a, b, n) => {
    g.deel(TEGELW)
      .col([0.78, 0.78, 0.75])
      .mat(0.22)
      .vl(
        [
          [a[0], VK, a[1]],
          [b[0], VK, b[1]],
          [b[0], H, b[1]],
          [a[0], H, a[1]],
        ],
        n
      );
    addSeg([a[0], a[1], b[0], b[1], VK - 0.3, H], 'kelder');
    g.deel(VERF)
      .col([0.1, 0.11, 0.12])
      .mat(0.5)
      .vl(
        [
          [a[0] + n[0] * 0.012, VK, a[1] + n[2] * 0.012],
          [b[0] + n[0] * 0.012, VK, b[1] + n[2] * 0.012],
          [b[0] + n[0] * 0.012, VK + 0.12, b[1] + n[2] * 0.012],
          [a[0] + n[0] * 0.012, VK + 0.12, a[1] + n[2] * 0.012],
        ],
        n
      );
  };
  w([X0, Z0], [X0, Z1], [1, 0, 0]);
  w([X0, Z1], [-188, Z1], [0, 0, -1]);
  w([-180, Z1], [X1, Z1], [0, 0, -1]);
  w([X1, Z1], [X1, -117.6], [-1, 0, 0]);
  w([X1, -127.6], [X1, Z0], [-1, 0, 0]);
  w([-177.4, Z0], [X1, Z0], [0, 0, 1]);
  // latei en kozijn van doorgang naar Parkeergarage P1
  g.deel(VERF)
    .col([0.06, 0.24, 0.58])
    .mat(0.35, 0.1)
    .kist(-188.1, -179.9, 2.08, H, Z1 - 0.14, Z1 + 0.14);
  g.col([0.14, 0.15, 0.16])
    .mat(0.4, 0.5)
    .kist(-188.15, -187.95, VK, 2.1, Z1 - 0.12, Z1 + 0.12)
    .kist(-180.05, -179.85, VK, 2.1, Z1 - 0.12, Z1 + 0.12);
  g.deel(STUC).col([0.8, 0.8, 0.78]).mat(0.7);
  for (const [a, b, n] of [
    [gat[0], gat[1], [0, 0, 1]],
    [gat[1], gat[2], [-1, 0, 0]],
    [gat[2], gat[3], [0, 0, -1]],
    [gat[3], gat[0], [1, 0, 0]],
  ])
    g.vl(
      [
        [a[0], H, a[1]],
        [b[0], H, b[1]],
        [b[0], FL, b[1]],
        [a[0], FL, a[1]],
      ],
      n
    );
  g.deel(VERF).col([1, 0.98, 0.94]).mat(0.3, 0, 3);
  for (let x = X0 + 1.6; x < X1; x += 2.6)
    for (let z = Z0 + 1.4; z < Z1 - 0.5; z += 2.4)
      if (!(x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 0.8))
        g.kist(x - 0.62, x + 0.62, H - 0.012, H - 0.002, z - 0.09, z + 0.09);
  g.col([0.8, 0.8, 0.78]).mat(0.4);
  for (const x of [-188.6, -180])
    for (const z of [-123.6, -116.4]) {
      g.buis(
        [
          [x, VK, z],
          [x, H, z],
        ],
        0.24,
        18
      );
      addSeg([x - 0.2, z, x + 0.2, z, VK - 0.3, H], 'kelder');
    }
  // twee roltrappen, leuningen om het gat en de vloer beneden
  const zt = -114.95,
    L = 7.45;
  for (const [x, op] of [
    [-185.24, -1],
    [-183.46, 1],
  ])
    roltrap(d, [x, VK, zt - L], [x, FL, zt], op, {
      voet: VK + 0.001,
      wie: 'kelder',
      zij: [0.62, 0.63, 0.64],
      knip: z0 - (zt - L),
    });
  g.deel(VERF)
    .col([0.45, 0.46, 0.47])
    .mat(0.35, 0.8)
    .vl(
      [
        [x0, FL + 0.013, zt - 0.02],
        [x1, FL + 0.013, zt - 0.02],
        [x1, FL + 0.013, z1],
        [x0, FL + 0.013, z1],
      ],
      up
    );
  const y = FL;
  for (const K of [
    [
      [x0 - 0.06, y, z1],
      [x0 - 0.06, y, z0 - 0.06],
      [x1 + 0.06, y, z0 - 0.06],
      [x1 + 0.06, y, z1],
    ],
  ])
    hekglas(d, K, 0.98, 'put');
  g.deel(VERF).col([0.018, 0.018, 0.02]).mat(0.4, 0.2);
  for (const x of [x0 - 0.06, (x0 + x1) / 2, x1 + 0.06])
    g.buis(
      [
        [x, FL, z1 + 0.1],
        [x, FL + 0.92, z1 + 0.1],
        [x, FL + 1.0, z1 - 0.05],
      ],
      0.085,
      12
    );
  G.plats.push({ x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, c: 1, s: 0, l: (X1 - X0) / 2, w: (Z1 - Z0) / 2, h: VK, max: 1.9 });
}

/** glazen deurwand van A naar B met openstaande schuifdeuren; n = naar buiten */
function deurwand(d, A, B, h, { open = 2.7, wie = 'deur', k = [0.035, 0.037, 0.042], y = FL } = {}) {
  const g = d.g,
    gl = d.gl,
    l = hyp(B[0] - A[0], B[1] - A[1]),
    t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l],
    n = [-t[1], 0, t[0]],
    P = (s, v, o = 0) => [A[0] + t[0] * s + n[0] * o, y + v, A[1] + t[1] * s + n[2] * o],
    m0 = (l - open) / 2,
    m1 = m0 + open,
    T2 = 2.55,
    up = [0, 1, 0];
  g.deel(VERF).col(k).mat(0.38, 0.3);
  const paal = (s, v0, v1, b = 0.07) => g.balk(P(s, v0), P(s, v1), b, 0.13, n),
    bk = Math.max(1, Math.round(m0 / 1.25));
  for (let i = 0; i <= bk; i++) {
    paal(Math.max(0.035, (m0 * i) / bk), 0, h);
    paal(Math.min(l - 0.035, m1 + (m0 * i) / bk), 0, h);
  }
  for (let i = 1; i < 3; i++) paal(m0 + (open * i) / 3, T2, h, 0.05);
  g.balk(P(0, T2), P(l, T2), 0.13, 0.15, up)
    .balk(P(0, h - 0.05), P(l, h - 0.05), 0.13, 0.1, up)
    .balk(P(m0, T2 + 0.08, 0.1), P(m1, T2 + 0.08, 0.1), 0.16, 0.16, up);
  for (const [a, b] of [
    [0, m0],
    [m1, l],
  ])
    g.balk(P(a, 0.05), P(b, 0.05), 0.12, 0.1, up);
  gl.col([1, 1, 1])
    .mat(0.1, 0.02)
    .vl([P(0, 0.1), P(m0, 0.1), P(m0, h), P(0, h)], n)
    .vl([P(m1, 0.1), P(l, 0.1), P(l, h), P(m1, h)], n)
    .vl([P(m0, T2), P(m1, T2), P(m1, h), P(m0, h)], n);
  for (const [a, b] of [
    [m0 - open / 2 + 0.06, m0 - 0.02],
    [m1 + 0.02, m1 + open / 2 - 0.06],
  ]) {
    gl.vl([P(a, 0.06, 0.11), P(b, 0.06, 0.11), P(b, T2 - 0.08, 0.11), P(a, T2 - 0.08, 0.11)], n);
    for (const s of [a, b]) g.balk(P(s, 0.02, 0.11), P(s, T2 - 0.04, 0.11), 0.045, 0.045, n);
    g.balk(P(a, 0.05, 0.11), P(b, 0.05, 0.11), 0.045, 0.07, up).balk(
      P(a, T2 - 0.09, 0.11),
      P(b, T2 - 0.09, 0.11),
      0.045,
      0.06,
      up
    );
    g.col([0.8, 0.1, 0.05])
      .mat(0.5)
      .vl(
        [
          P((a + b) / 2 - 0.25, 1.45, 0.116),
          P((a + b) / 2 + 0.25, 1.45, 0.116),
          P((a + b) / 2 + 0.25, 1.49, 0.116),
          P((a + b) / 2 - 0.25, 1.49, 0.116),
        ],
        n
      )
      .col(k)
      .mat(0.38, 0.3);
  }
  g.deel(MAT)
    .col([0.025, 0.025, 0.027])
    .mat(0.95)
    .vl([P(m0 - 0.3, 0.008, -1.6), P(m1 + 0.3, 0.008, -1.6), P(m1 + 0.3, 0.008, 1.4), P(m0 - 0.3, 0.008, 1.4)], up);
  for (const [a, b] of [
    [0, m0],
    [m1, l],
  ]) {
    const p = P(a, 0),
      q = P(b, 0);
    addSeg([p[0], p[2], q[0], q[2], y - 0.3, y + h], wie);
  }
  return { P, n, t, l };
}
/** ingebouwde plafondspots op een raster binnen een veelhoek */
const binnenin = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
function spots(g, P, y, stap = 2.1, r = 0.075) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const [x, z] of P) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  g.deel(VERF);
  for (let x = x0 + stap / 2; x < x1; x += stap)
    for (let z = z0 + stap / 2; z < z1; z += stap)
      if (binnenin(P, x - 0.3, z) && binnenin(P, x + 0.3, z) && binnenin(P, x, z + 0.3) && binnenin(P, x, z - 0.3)) {
        g.col([0.55, 0.55, 0.55])
          .mat(0.35, 0.6)
          .draai(
            x,
            y,
            z,
            [
              [r, 0.01],
              [r, -0.008],
              [r + 0.02, -0.008],
              [r + 0.02, 0.01],
            ],
            14
          );
        g.col(WARM)
          .mat(0.3, 0, 2)
          .draai(
            x,
            y - 0.002,
            z,
            [
              [0, 0],
              [r, 0],
            ],
            12
          );
      }
}

/** noordgang: brug met zaak erboven, hoog gewelf, groene wand, lage hal onder de flats en de ingang met trap */
function noord(d) {
  const g = d.g,
    gl = d.gl,
    xw = -187.42,
    xo = -181.08,
    f = NZ((xw + xo) / 2),
    b = (xo - xw) / 2,
    up = [0, 1, 0];
  g.deel(STUC)
    .col([0.82, 0.81, 0.78])
    .mat(0.8)
    .vlak(
      [
        [xw, -142],
        [xo, -142],
        [xo, -131],
        [xw, -131],
      ],
      FL + 3.92,
      false
    );
  spots(
    g,
    [
      [xw, -142],
      [xo, -142],
      [xo, -131],
      [xw, -131],
    ],
    FL + 3.92,
    1.9
  );
  g.deel(STUC)
    .col([0.82, 0.81, 0.78])
    .mat(0.8)
    .vl(
      [
        [xw, FL + 3.86, -142.02],
        [xo, FL + 3.86, -142.02],
        [xo, FL + 8.9, -142.02],
        [xw, FL + 8.9, -142.02],
      ],
      [0, 0, -1]
    );
  g.deel(ALU)
    .col([0.62, 0.63, 0.64])
    .mat(0.42)
    .balk([xw, FL + 3.94, -142.08], [xo, FL + 3.94, -142.08], 0.3, 0.14, up);
  g.deel(DAK)
    .col([0.42, 0.42, 0.41])
    .mat(0.95)
    .vlak(
      [
        [xw, -142],
        [xo, -142],
        [xo, -130.9],
        [xw, -130.9],
      ],
      FL + 8.5
    );
  g.deel(VERF)
    .col([0.8, 0.79, 0.76])
    .mat(0.7)
    .vl(
      [
        [xw, FL + 8.1, -130.95],
        [xo, FL + 8.1, -130.95],
        [xo, FL + 8.8, -130.95],
        [xw, FL + 8.8, -130.95],
      ],
      [0, 0, 1]
    );
  for (const e of [-1, 1]) {
    const x = e < 0 ? xw : xo,
      n = [-e, 0, 0];
    g.deel(KERS)
      .col([1, 1, 1])
      .mat(0.45)
      .vl(
        [
          [x, FL + 3.86, -157],
          [x, FL + 3.86, -142],
          [x - e * 0.55, FL + 5.55, -142],
          [x - e * 0.55, FL + 5.55, -157],
        ],
        eenh([-e * 1.69, -0.55, 0])
      );
    g.deel(STUC)
      .col([0.8, 0.79, 0.76])
      .mat(0.75)
      .vl(
        [
          [x, FL + 5.55, -157],
          [x, FL + 5.55, -142],
          [x, FL + 8.85, -142],
          [x, FL + 8.85, -157],
        ],
        n
      )
      .vl(
        [
          [x, FL + 8.0, -142],
          [x, FL + 8.0, -129],
          [x, FL + 8.85, -129],
          [x, FL + 8.85, -142],
        ],
        n
      )
      .vlak(
        [
          [x, -157],
          [x, -142],
          [x - e * 0.56, -142],
          [x - e * 0.56, -157],
        ],
        FL + 5.56
      );
    g.deel(ALU)
      .col([0.55, 0.56, 0.57])
      .mat(0.45)
      .vl(
        [
          [x + e * 0.02, FL + 8.6, -157],
          [x + e * 0.02, FL + 8.6, -129],
          [x + e * 0.02, FL + 9.1, -129],
          [x + e * 0.02, FL + 9.1, -157],
        ],
        [e, 0, 0]
      );
    g.deel(VERF)
      .col(ANTR)
      .mat(0.4, 0.1)
      .balk([x - e * 0.065, FL + 3.83, -186], [x - e * 0.065, FL + 3.83, -142], 0.13, 0.06, up);
    for (let z = -156.6; z < -142; z += 1.8) {
      g.col(ZWART)
        .mat(0.45, 0.2)
        .balk([x - e * 0.02, FL + 4, z], [x - e * 0.66, FL + 4, z], 0.125, 0.11, up);
      g.col(WARM)
        .mat(0.3, 0, 2)
        .balk([x - e * 0.3, FL + 3.941, z], [x - e * 0.62, FL + 3.941, z], 0.07, 0.006, up);
    }
    // smalle ramen hoog in de wand
    for (let z = -155.4; z < -143; z += 2.6) {
      g.deel(VERF)
        .col([0.05, 0.055, 0.06])
        .mat(0.1, 0.2)
        .vl(
          [
            [x - e * 0.012, FL + 6.5, z],
            [x - e * 0.012, FL + 6.5, z + 1.7],
            [x - e * 0.012, FL + 7.9, z + 1.7],
            [x - e * 0.012, FL + 7.9, z],
          ],
          n
        );
      g.col(WIT).mat(0.5);
      for (const [a, c, y0, y1] of [
        [z - 0.05, z, 6.45, 7.95],
        [z + 1.7, z + 1.75, 6.45, 7.95],
        [z, z + 1.7, 6.45, 6.5],
        [z, z + 1.7, 7.9, 7.95],
      ])
        g.kist(x - e * 0.05, x, FL + y0, FL + y1, a, c);
    }
  }
  gewelf(d, f, -157, -128.95, b, 8.8, 3.25, { glas: [0.1, 0.1] });
  {
    const K = [...Array(23)].map((_, i) => {
      const a = (i / 22) * PI;
      return f(-128.92, -b * cos(a) * 1.02, 8.8 + 3.33 * sin(a));
    });
    g.deel(VERF)
      .col(WIT)
      .mat(0.4)
      .buis([f(-128.92, -b * 1.02, 8.0), ...K, f(-128.92, b * 1.02, 8.0)], 0.13, 9);
  }
  // groene wand
  const W = [f(-156.9, -b, 4.3), f(-156.9, b, 4.3)];
  for (let i = 24; i >= 0; i--) {
    const a = (i / 24) * PI;
    W.push(f(-156.9, -b * cos(a), 8.8 + 3.2 * sin(a)));
  }
  g.deel(GROEN)
    .col([1, 1, 1])
    .mat(0.7)
    .vl([[(xw + xo) / 2, FL + 8, -156.9], ...W, W[0]], [0, 0, 1]);
  g.deel(VERF)
    .col(WIT)
    .mat(0.6)
    .vl(
      W.map(q => [q[0], q[1], -157.05]),
      [0, 0, -1]
    );
  d.klim = {
    z: -156.85,
    x0: xw + 0.1,
    x1: xo - 0.1,
    y0: FL + 4.35,
    top: x => FL + 8.8 + 3.15 * Math.sqrt(Math.max(0, 1 - ((x - (xw + xo) / 2) / b) ** 2)),
  };
  // lage hal onder de flats
  const Q = [
    [-187.42, -186.2],
    [-178.5, -186.2],
    [-181.05, -173.9],
    [-181.05, -157],
    [-187.42, -157],
  ];
  g.deel(STUC)
    .col([0.82, 0.81, 0.78])
    .mat(0.8)
    .vlak(Q, FL + 4.2, false)
    .vl(
      [
        [xw, FL + 4.2, -157],
        [xo, FL + 4.2, -157],
        [xo, FL + 4.36, -157],
        [xw, FL + 4.36, -157],
      ],
      [0, 0, 1]
    );
  g.deel(KERS).col([1, 1, 1]).mat(0.45);
  for (let z = -184.5; z < -158; z += 3.0) {
    const r = z < -173.9 ? xo + (-173.9 - z) * 0.207 : xo;
    g.deel(EIK)
      .col([0.42, 0.16, 0.06])
      .mat(0.5)
      .kist(xw + 0.25, r - 0.25, FL + 4.06, FL + 4.18, z - 0.55, z + 0.55);
    g.deel(VERF)
      .col([1, 0.97, 0.9])
      .mat(0.3, 0, 3)
      .kist(xw + 0.5, r - 0.5, FL + 4.05, FL + 4.062, z - 0.05, z + 0.05);
  }
  // ingang noord
  const D = deurwand(d, [-187.15, -186.05], [-178.6, -186.05], 4.2);
  const K = [
    [-187.6, -186],
    [-178.3, -186],
    [-176.1, -191.4],
    [-182.8, -194.6],
    [-187.6, -190.5],
  ];
  g.deel(STUC)
    .col([0.82, 0.81, 0.78])
    .mat(0.8)
    .vlak(K, FL + 3.75, false);
  spots(g, K, FL + 3.75, 1.9);
  g.deel(ALU)
    .col([0.62, 0.63, 0.64])
    .mat(0.42)
    .rand([...K.slice(1), K[0]], FL + 3.62, FL + 4.3, 0.05, -1);
  g.deel(DAK)
    .col([0.42, 0.42, 0.41])
    .mat(0.95)
    .vlak(K, FL + 4.3);
  return D;
}

/** doorgang naar de Markt: laag wit plafond, witte balk, deuren */
function zuid(d) {
  const g = d.g,
    P = [
      [-190.2, -99],
      [-178.3, -99.4],
      [-179.9, -92.5],
      [-179.8, -79.6],
      [-187.1, -79.6],
      [-186.8, -92],
    ];
  g.deel(STUC)
    .col([0.82, 0.81, 0.78])
    .mat(0.8)
    .vlak(P, FL + 4.1, false);
  spots(g, P, FL + 4.1, 1.95);
  g.deel(DAK)
    .col([0.42, 0.42, 0.41])
    .mat(0.95)
    .vlak(P, FL + 4.6);
  const n = eenh([-0.4, 0, -11.9]);
  g.deel(VERF)
    .col([0.8, 0.785, 0.74])
    .mat(0.6)
    .vl(
      [
        [-190.45, FL + 3.8, -99.0],
        [-178.0, FL + 3.8, -99.42],
        [-178.0, FL + 5.5, -99.42],
        [-190.45, FL + 5.5, -99.0],
      ],
      n
    )
    .vl(
      [
        [-190.45, FL + 3.8, -98.7],
        [-178.0, FL + 3.8, -99.1],
        [-178.0, FL + 5.5, -99.1],
        [-190.45, FL + 5.5, -98.7],
      ],
      [0, 0, 1]
    )
    .vl(
      [
        [-190.45, FL + 3.8, -99.0],
        [-178.0, FL + 3.8, -99.42],
        [-178.0, FL + 3.8, -99.1],
        [-190.45, FL + 3.8, -98.7],
      ],
      [0, -1, 0]
    );
  g.deel(VERF).col(ANTR).mat(0.4, 0.1);
  for (const [x, e] of [
    [-186.95, 1],
    [-179.75, -1],
  ])
    g.balk([x + e * 0.05, FL + 3.86, -92], [x + e * 0.05, FL + 3.86, -79.7], 0.12, 0.14, [0, 1, 0]);
  return deurwand(d, [-187.1, -80.0], [-179.8, -80.0], 4.1, { open: 3.4 });
}

/** hoek bij Albert Heijn: laag plafond, blauwe zuilen met traanplaat, slanke witte zuilen langs de passage */
function ahHoek(d) {
  const g = d.g,
    C = [
      [-294.5, -100.5],
      [-292, -101.88],
      [-253.8, -101.88],
      [-253.8, -100.6],
      [-276.7, -100.6],
      [-281.6, -100.5],
      [-284.55, -97.9],
      [-284.55, -91.6],
      [-280.1, -87.3],
      [-276.8, -87.3],
      [-276.8, -75.35],
      [-291.6, -75.35],
      [-291.6, -97.9],
    ];
  g.deel(STUC)
    .col([0.83, 0.82, 0.8])
    .mat(0.8)
    .vlak(C, FL + 3.82, false);
  spots(g, C, FL + 3.82, 1.75);
  g.deel(DAK)
    .col([0.42, 0.42, 0.41])
    .mat(0.95)
    .vlak(C, FL + 4.4);
  const zuil = (x, z, r, k, plaat) => {
    g.deel(VERF)
      .col(k)
      .mat(0.42)
      .buis(
        [
          [x, FL, z],
          [x, FL + 3.82, z],
        ],
        r,
        r > 0.2 ? 26 : 14
      );
    if (plaat)
      g.deel(TRAAN)
        .col([0.62, 0.63, 0.64])
        .mat(0.34, 0.85)
        .draai(
          x,
          FL,
          z,
          [
            [r + 0.012, 0],
            [r + 0.012, 1.36],
          ],
          26
        )
        .draai(
          x,
          FL + 1.36,
          z,
          [
            [r + 0.012, 0],
            [r, 0],
          ],
          26
        );
    else
      g.deel(VERF)
        .col([0.55, 0.56, 0.57])
        .mat(0.3, 0.85)
        .draai(
          x,
          FL,
          z,
          [
            [r + 0.012, 0],
            [r + 0.012, 0.16],
          ],
          14
        );
    addSeg([x - r * 0.7, z, x + r * 0.7, z, FL - 0.3, FL + 3.8], 'zuil');
  };
  const AHB = [0.0, 0.165, 0.47];
  for (const [x, z] of [
    [-288.2, -99.0],
    [-282.9, -101.35],
    [-288.2, -91.2],
    [-284.0, -82.6],
    [-288.2, -82.6],
  ])
    zuil(x, z, 0.36, AHB, true);
  for (const x of [-291.9, -276.9, -270.4, -263.9, -257.4]) zuil(x, -101.72, 0.085, WIT);
  // band met lichtbakken boven de open hoek
  const at = (q, v, o) => [-276.8 - q, FL + v, -101.82 - o],
    ALUK = [[0.72, 0.725, 0.73], 1],
    L = [
      ['roosters', 2.2],
      ['ah', 8.0],
    ];
  d.b.bak(at, [-1, 0, 0, -1], 0, 4.4, 2.95, 3.61, 0, 0.1, ALUK, logoVlak('roosters', 2.2, 3.28, 3.2, 0.46));
  d.b.bak(at, [-1, 0, 0, -1], 4.4, 15.2, 2.95, 3.61, 0, 0.1, ALUK, logoVlak('ah', 9.6, 3.28, 4, 0.5));
  for (const [id, q] of L)
    if (heeftLogo(id)) {
      const r = ratio(id),
        h = Math.min(0.5, 3.4 / r);
      d.l.zet(
        id,
        h,
        (X, Y, o) => at((id === 'ah' ? 9.6 : 2.2) + X, 3.28 + Y, 0.1 + o),
        [
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, -1],
        ],
        0.018,
        0.068
      );
    }
  g.deel(VERF)
    .col(ANTR)
    .mat(0.4, 0.1)
    .kist(-292, -276.8, FL + 3.61, FL + 3.8, -101.82, -101.95)
    .kist(-292, -276.8, FL + 2.86, FL + 2.95, -101.7, -101.95);
  g.deel(STUC)
    .col([0.83, 0.82, 0.8])
    .mat(0.8)
    .vl(
      [
        [-292, FL + 2.95, -101.7],
        [-276.8, FL + 2.95, -101.7],
        [-276.8, FL + 3.82, -101.7],
        [-292, FL + 3.82, -101.7],
      ],
      [0, 0, 1]
    );
  for (const [id, x] of [
    ['ah', -285.2],
    ['roosters', -278.4],
  ])
    uithang(d, id, [x, FL + 2.86, -101.95], [0, -1], [1, 0]);
}
const logoVlak = (id, x, y, b, h) => {
  if (!heeftLogo(id)) return null;
  const r = ratio(id),
    H = Math.min(h, b / r);
  return [id, x, y, (H * r) / 2, H / 2];
};
/** haaks uithangbord: aan de gevel op P, uitstekend langs uit, vlakken langs t */
function uithang(d, id, P, uit, t, m = 0.7, o0 = 0.3) {
  const R = WK?.merken?.[id];
  if (!R || !heeftLogo(id)) return;
  /* zonder winkelgegevens geen bord */ const k0 = kleurStof(R[3]),
    k = k0[1] ? [0.86, 0.86, 0.85] : k0[0],
    r = ratio(id),
    H = Math.min(m * 0.84, (m * 0.84) / r),
    Q = (o, v, s) => [P[0] + uit[0] * o + t[0] * s, P[1] + v, P[2] + uit[1] * o + t[1] * s];
  for (const s of [1, -1]) {
    const rechts = [uit[0], uit[1]],
      n = [t[0] * s, 0, t[1] * s],
      kr = n[0] * rechts[1] - n[2] * rechts[0] < 0 ? 1 : -1,
      a = kr > 0 ? o0 : o0 + m,
      b = kr > 0 ? o0 + m : o0;
    d.b.quad(
      [Q(a, 0, s * 0.045), Q(b, 0, s * 0.045), Q(b, m, s * 0.045), Q(a, m, s * 0.045)],
      n,
      [
        [-m / 2, -m / 2],
        [m / 2, -m / 2],
        [m / 2, m / 2],
        [-m / 2, m / 2],
      ],
      [k, 6],
      [id, 0, 0, (H * r) / 2, H / 2]
    );
  }
  const g = d.g;
  g.deel(VERF).col([0.03, 0.031, 0.034]).mat(0.4, 0.4);
  for (const [a, b, v0, v1] of [
    [o0 - 0.015, o0 + m + 0.015, m, m + 0.02],
    [o0 - 0.015, o0 + m + 0.015, -0.02, 0],
    [o0 - 0.015, o0, 0, m],
    [o0 + m, o0 + m + 0.015, 0, m],
  ])
    g.balk(Q((a + b) / 2, v0, 0), Q((a + b) / 2, v1, 0), Math.abs(b - a), 0.098, [t[0], 0, t[1]]);
  for (const v of [m * 0.28, m * 0.8]) g.balk(Q(0, v, 0), Q(o0, v, 0), 0.03, 0.03, [0, 1, 0]);
}

// ================= stoffen
const HOOFD = 'attribute vec3 aRM; attribute float aP; attribute vec3 color; varying vec3 vRM; flat out float vP;',
  FH0 = 'varying vec3 vRM; flat in float vP; uniform sampler2DArray tA; uniform sampler2D tD; float gRu,gMe; vec3 gB;';
let plazaM, glasM, vloerM;
/** alles wat niet van glas is: gelakt staal, houten panelen, pleister, aluminium, roltraptreden, dakbedekking ... */
function stoffen(uni, tD) {
  plazaM = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'plaza',
    hal: 'gHal',
    snow: 'step(7.5,vP)*step(vP,8.5)',
    refl: 'step(.6,gMe)*.85+step(13.5,vP)*step(vP,14.5)',
    envK: '1.',
    uniforms: { tA: uni.tA, tD },
    vHead: HOOFD,
    fHead: FH0 + 'float gHal;',
    vBegin:
      'vRM=aRM; vP=aP; if(abs(aP-5.)<.5){ float q=fract(uTime*.5/max(aRM.x,.01)*(color.b*2.-1.)); transformed+=vec3((color.r*2.-1.)*aRM.x,aRM.y,(color.g*2.-1.)*aRM.x)*q; }',
    fColor: /* glsl */ `{ float k=floor(vP+.5); vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz),c=diffuseColor.rgb; vec3 tg=abs(N.y)>.999?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),N)),bt=cross(N,tg); float u=dot(vW,tg),v=dot(vW,bt),px=length(vec2(fwidth(u),fwidth(v))); gRu=vRM.x; gMe=vRM.y; gB=vec3(0.); gHal=k==8.?0.:1.;
 if(k==1.||k==2.){ float s=abs(fract(u/1.8+.5)-.5)*1.8,kol=floor(u/.24),fu=(fract(u/.24)-.5)*.24,w=v/.46+mod(kol,2.)*.5,fv=abs(fract(w)-.5)*.46,wis=smoothstep(.09,.02,px); float gv=smoothstep(.115+px,.100,fv)*smoothstep(.02,.03,s),gr=smoothstep(.0052+px*.8,.0018,abs(fu))*gv,gd=smoothstep(.0050+px*.8,.0018,abs(fu-.0088))*gv; float led=smoothstep(.0075+px,.003,s); float pl=floor(u/1.8);
  if(k==1.){ vec3 h=texture2D(tA,vec3(u*.42+h11(pl)*5.,v*.60+h11(pl+3.)*7.,11.)).rgb; float l=lum(h)/.23; c=vec3(.415,.150,.072)*mix(1.,l,.62)*(.90+.20*h11(pl*1.7+floor(v/.92)*3.1)); c=mix(c,vec3(.70,.36,.20),gr*.75*wis); c*=1.-.55*gd*wis; c*=1.-.09*(.5+.5*sin(v*210.))*smoothstep(.012,.004,px); c*=1.-.6*smoothstep(.022+px,.010,s); gRu=.40+.14*l*.5; }
  else { float t=(vW.y-6.61)/1.69,m=texture2D(tD,vec2(u,-t*1.69)/1.62).r*smoothstep(.70,.56,t); c=vec3(.017,.018,.020)*(.85+.3*vn(vec2(u*9.,v*9.))); c=mix(c,vec3(.60,.225,.055),gr*wis*(1.-m)); c=mix(c,vec3(.72,.71,.67),m); gRu=.46; }
  gB+=vec3(1.,.95,.86)*led*(.7+1.1*uNight); c=mix(c,vec3(.8),led); }
 else if(k==3.){ float b=vn(vec2(u*2.3,v*310.))*.6+vn(vec2(u*7.,v*620.))*.4; c*=1.+(b-.5)*.20*smoothstep(.012,.002,px); float nd=.61-abs(fract(u/1.22)-.5)*1.22; c*=1.-.5*smoothstep(.004+px,.001,nd)*step(px,.03); gRu=.36+.10*(b-.5); gMe=.82; }
 else if(k==4.){ c*=lum(texture2D(tA,vec3(vec2(u,v)*.5,8.)).rgb)/.33; gRu=.78; }
 else if(k==5.){ float q=dot(vW.xz,vec2(-(vColor.g*2.-1.),vColor.r*2.-1.)); float r=.5+.5*sin(q*698.),w=smoothstep(.007,.002,px); c=vec3(.40,.41,.42)*mix(.62,.35+.65*r,w); gRu=.42; gMe=.55; }
 else if(k==6.){ float a=fbm(vec2(u,v)*2.1),b=vn(vec2(u,v)*13.),d=vn(vec2(u+v*.4,v)*37.); c=mix(vec3(.012,.030,.008),vec3(.070,.155,.030),smoothstep(.30,.75,a*.5+b*.35+d*.25)); c=mix(c,vec3(.14,.22,.05),smoothstep(.72,.86,d)*.6); gRu=.62; }
 else if(k==7.){ vec2 q=vec2(u/.30,v/.15),f=abs(fract(q)-.5)*vec2(.30,.15); float r=h21(floor(q)),j=min(.15-f.x,.075-f.y); c*=.92+.12*r; c=mix(c,c*.62,smoothstep(.0022+px,.0008,j)); gRu=mix(.16,.6,smoothstep(.0022+px,.0008,j)); }
 else if(k==8.){ c*=lum(texture2D(tA,vec3(vW.xz*.22,5.)).rgb)/.30*(.80+.4*fbm(vW.xz*.31)); gRu=.95; }
 else if(k==9.){ vec3 h=texture2D(tA,vec3(u*.9,v*.5,11.)).rgb; c*=lum(h)/.23; }
 else if(k==10.){ vec2 q=vec2(u,v)/.034,cl=floor(q),f=fract(q)-.5; float s=mod(cl.x+cl.y,2.)*2.-1.; float a=dot(f,vec2(.707,.707*s)),b=dot(f,vec2(-.707*s,.707)); float h=smoothstep(.44,.34,abs(a))*smoothstep(.15,.07,abs(b))*smoothstep(.02,.006,px); c*=.82+.42*h; gRu=mix(.42,.24,h); gMe=.8; }
 else if(k==11.){ float a=vRM.z>.05?atan(N.y,N.x)*.0239+vW.z:atan(N.y,N.z)*.0239+vW.x; float r=abs(fract(a/.15)-.5)*.15; c*=1.-.45*smoothstep(.006+px,.002,r); gRu=.42; gMe=.55; }
 else if(k==12.){ vec2 q=vW.xz/.60,f=(.5-abs(fract(q)-.5))*.60; float r=h21(floor(q)),j=smoothstep(.0028+px,.001,min(f.x,f.y)); c*=(.90+.16*r)*(.90+.2*fbm(vW.xz*4.)); c=mix(c,c*.55,j); gRu=mix(.24,.7,j); }
 else if(k==13.){ c*=.965+.07*fbm(vec2(u,v)*1.3); }
 else if(k==14.){ c=vec3(.010,.013,.016); gRu=.04; gMe=0.; }
 else if(k==15.){ c*=.6+.8*step(.5,fract(u/.035)); gRu=.95; }
 else { c*=.955+.09*vn(vec2(u,v)*3.); }
 if(vRM.z>.5)gB+=vColor.rgb*(vRM.z>2.5?1.5:vRM.z>1.5?5.:uNight*7.);
 diffuseColor.rgb=c; }`,
    fRough: 'roughnessFactor=gRu; metalnessFactor=gMe;',
    fEmis: 'totalEmissiveRadiance+=gB+diffuseColor.rgb*lampLight(vW,.6);',
  });
  glasM = patch(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
    }),
    {
      refl: '1.',
      key: 'plazaglas',
      snow: '0.',
      envK: '1.',
      vHead: 'attribute vec3 aRM; varying vec3 vRM;',
      vBegin: 'vRM=aRM;',
      fHead: 'varying vec3 vRM;',
      fColor: `{ vec3 V=normalize(cameraPosition-vW),N=normalize((vec4(normal,0.)*viewMatrix).xyz); float f=pow(1.-abs(dot(V,N)),4.),a=clamp(vRM.x+vRM.y+.62*f,0.,.94); vec3 vuil=vec3(.60,.62,.60)*(.75+.5*fbm(vW.xz*1.7+vW.y*2.1)); diffuseColor.rgb=(vec3(.018,.026,.024)*vRM.x*4.+vuil*vRM.y)*vColor.rgb; diffuseColor.a=a; }`,
      fRough: 'roughnessFactor=.05;',
    }
  );
}
/** gepolijste kalksteen in rijen van 40 cm, met voegen, wolken en putjes; spiegelt de hal */
function vloerStof() {
  vloerM = patch(new T.MeshStandardMaterial(), {
    key: 'plazavloer',
    snow: '0.',
    envK: '1.',
    refl: '1.',
    omgf: 'vloerbeeld(vW,R_,r_,gl_FragCoord.xy*uPx*.5)',
    uniforms: { tSp: VT, uSp: VL },
    fHead: /* glsl */ `uniform sampler2D tSp; uniform vec4 uSp; float gRu; vec2 gV;
float jt(float i,float r){ return (h21(vec2(i*1.37+3.1,r*2.11+7.7))-.5)*.5; }
vec3 vloerbeeld(vec3 w,vec3 R,float r,vec2 s){ vec3 k=omg(w,R,r); if(uSp.z<.5||w.y>4.)return k; vec2 d=(vec2(vn(w.xz*2.1),vn(w.xz*2.3+9.))-.5)*.004; vec3 c=textureLod(tSp,clamp(vec2(s.x,1.-s.y)+d,.001,.999),1.2+r*7.).rgb; float l=lum(c); c=mix(c,l*vec3(1.04,1.,.94),.80); return c/(1.+max(0.,l-.8)*.62); }`,
    fColor: /* glsl */ `{ vec2 p=vW.xz; bool hal=p.x>-203.2&&p.x<-165.6; vec2 q=hal?p:p.yx; float px=length(fwidth(p)),rij=floor(q.y/.40),fy=fract(q.y/.40)*.40,x=q.x/.68+h11(rij*7.3+3.)*9.,i=floor(x),f=x-i; if(f<jt(i,rij))i-=1.; else if(f>1.+jt(i+1.,rij))i+=1.; float d0=(x-i-jt(i,rij))*.68,d1=(i+1.+jt(i+1.,rij)-x)*.68,vg=min(min(d0,d1),min(fy,.40-fy)); float t=h21(vec2(i,rij)+.5),t2=h21(vec2(rij*3.1,i*1.7)+2.); vec2 e=q+h22(vec2(i,rij))*40.;
 vec3 c=mix(vec3(.475,.375,.258),vec3(.645,.545,.405),t); c=mix(c,c*vec3(1.05,.97,.90),step(.72,t2)); c=mix(c,vec3(.50,.455,.38),step(t2,.14)*.7); float wo=fbm(e*vec2(1.6,4.3)),ad=abs(vn(e*vec2(2.2,6.)+wo*2.)-.5); c*=.83+.34*wo; c*=1.-.16*smoothstep(.05,.0,ad); float dp=smoothstep(.012,.003,px); c*=1.-.30*dp*smoothstep(.70,.80,vn(e*61.))*vn(e*9.); c*=1.+.10*dp*(vn(e*170.)-.5);
 gRu=.13+.07*wo; bool grijs=p.x<-292.6&&p.y>-104.6||p.y>-99.2&&mod(rij,8.)<1.&&hal; if(grijs){ float l=lum(c); c=vec3(.105,.103,.100)*(.7+l); }
 float vo=smoothstep(.0024+px*.7,.0006,vg)*smoothstep(.05,.008,px)*.8; c=mix(c,vec3(.27,.215,.15),vo); float dl=min(abs(fract(q.x/5.44)-.5)*5.44,hal?9.:abs(fract(p.y/3.2+.35)-.5)*9.); dl=min(dl,min(abs(p.x+203.2),abs(p.x+165.6))); float dk=smoothstep(.008+px,.003,dl)*min(1.,.012/px); c=mix(c,vec3(.035,.032,.030),dk); gRu=mix(gRu,.5,max(vo,dk)); gRu=mix(gRu,.17,smoothstep(.01,.05,px)); diffuseColor.rgb=c; }`,
    fRough: 'roughnessFactor=gRu; metalnessFactor=0.;',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.6);',
  });
}

// ================= bouwen
let groep,
  delen = [],
  LB = null;
const deel = naam => {
  const d = { naam, g: new Bouw(), gl: new Bouw(), b: new Bak(), l: new Letters() };
  delen.push(d);
  return d;
};
/** glas dat een profiel boven de deuren dichtzet, met stijlen */
function kopglas(d, f, s, P, h, uit) {
  const N = f.v(uit, 0, 0),
    L = P.filter(q => q[1] >= h - 0.01),
    c0 = L[0][0],
    c1 = L[L.length - 1][0],
    R = [f(s, c0, h), ...L.map(q => f(s, ...q)), f(s, c1, h)],
    m = f(s, (c0 + c1) / 2, h);
  d.gl.col([1, 1, 1]).mat(0.1, 0.04);
  for (let i = 0; i < R.length - 1; i++) d.gl.vl([m, R[i], R[i + 1]], N);
  d.g.deel(VERF).col(WIT).mat(0.4);
  const top = c => {
    for (let i = 0; i < L.length - 1; i++) {
      const [a, b] = [L[i], L[i + 1]];
      if ((c - a[0]) * (c - b[0]) <= 0 && Math.abs(b[0] - a[0]) > 0.001)
        return a[1] + ((b[1] - a[1]) * (c - a[0])) / (b[0] - a[0]);
    }
    return h;
  };
  for (let i = 1, n = Math.round((c1 - c0) / 1.15); i < n; i++) {
    const c = lerp(c0, c1, i / n);
    d.g.balk(f(s, c, h), f(s, c, top(c)), 0.06, 0.11, N);
  }
  for (const y of [h + 0.02, 5.65])
    d.g.balk(f(s, Math.max(c0, y > 5 ? -1e9 : c0), y), f(s, c1, y), 0.09, 0.12, [0, 1, 0]);
}
/** boven de lichtbakken door tot het plafond, waar geen houten panelen hangen */
function boven(d) {
  for (const S of puien) {
    if (Math.abs(S.gz - FL) > 0.3) continue;
    const x = S.x,
      z = S.z,
      H =
        z > -99.6 && z < -79 && x > -192 && x < -177
          ? 4.12
          : x < -275 && x > -293 && z > -101
            ? 3.84
            : z < -156.5 && z > -187 && x > -190 && x < -176
              ? 4.22
              : z > -142.5 && z < -130 && x > -190 && x < -179
                ? 3.94
                : 0;
    if (!H) continue;
    const A = [x - (S.tx * S.w) / 2 + S.nx * 0.05, z - (S.tz * S.w) / 2 + S.nz * 0.05],
      B = [x + (S.tx * S.w) / 2 + S.nx * 0.05, z + (S.tz * S.w) / 2 + S.nz * 0.05];
    d.g
      .deel(STUC)
      .col([0.8, 0.79, 0.76])
      .mat(0.75)
      .vl(
        [
          [A[0], FL + 3.5, A[1]],
          [B[0], FL + 3.5, B[1]],
          [B[0], FL + H, B[1]],
          [A[0], FL + H, A[1]],
        ],
        [S.nx, 0, S.nz]
      );
  }
}
/** wanden langs de gangen waar geen winkel zit */
function randen(d) {
  const WG_ = WK.gangen,
    P = puien.filter(S => Math.abs(S.gz - FL) < 0.3),
    bij = (x, z) =>
      P.some(S => {
        const h = S.w / 2 + 0.18,
          dx = x - S.x,
          dz = z - S.z;
        return Math.abs(dx * S.tx + dz * S.tz) < h && Math.abs(dx * S.nx + dz * S.nz) < 0.42;
      }),
    N_ = ['passage', 'noord', 'link', 'ah'],
    open = (x, z) =>
      x < -317.6 || (x > -68.2 && z > -107.7) || z < -185.6 || z > -79.8 || (x > -181.2 && x < -178 && z < -185);
  for (const k of N_) {
    const L = WG_[k][0];
    let opp = 0;
    L.forEach((q, i) => {
      const r = L[(i + 1) % L.length];
      opp += q[0] * r[1] - r[0] * q[1];
    });
    const o = opp > 0 ? 1 : -1;
    for (let i = 0; i < L.length; i++) {
      const [ax, az] = L[i],
        [bx, bz] = L[(i + 1) % L.length],
        l = hyp(bx - ax, bz - az),
        tx = (bx - ax) / l,
        tz = (bz - az) / l,
        n = [-tz * o, tx * o],
        m = Math.ceil(l / 0.1);
      let st = -1;
      for (let q = 0; q <= m; q++) {
        const s = (q / m) * l,
          x = ax + tx * s,
          z = az + tz * s,
          vrij =
            q < m &&
            !bij(x, z) &&
            !open(x, z) &&
            !N_.some(e => e !== k && binnenin(WG_[e][0], x - n[0] * 0.25, z - n[1] * 0.25));
        if (vrij && st < 0) st = s;
        if (!vrij && st >= 0) {
          if (s - st > 0.12) {
            const A = [ax + tx * st, az + tz * st],
              B = [ax + tx * s, az + tz * s],
              V = (p, h) => [p[0] + n[0] * 0.02, FL + h, p[1] + n[1] * 0.02],
              H = k === 'link' ? 4.12 : k === 'noord' ? 4.24 : 3.86;
            d.g
              .deel(ALU)
              .col([0.6, 0.61, 0.62])
              .mat(0.4)
              .vl([V(A, 0), V(B, 0), V(B, H), V(A, H)], [n[0], 0, n[1]]);
            d.g
              .deel(VERF)
              .col(ANTR)
              .mat(0.4)
              .balk(
                [A[0] + n[0] * 0.03, FL + 0.06, A[1] + n[1] * 0.03],
                [B[0] + n[0] * 0.03, FL + 0.06, B[1] + n[1] * 0.03],
                0.12,
                0.04,
                [0, 1, 0]
              );
            addSeg([...A, ...B, FL - 0.3, FL + 4], 'rand');
          }
          st = -1;
        }
      }
    }
  }
}
function* bouwen(scene) {
  {
    const d = deel('west'),
      f = OW(0),
      A = profiel(-109.55, -100.5, 3.17, 2.2),
      B = profiel(-108.4, -101.9, 1.9, 1.9);
    passage(d, f, -318, -292, -109.55, -100.5, 3.17, { st: 2.2 });
    yield;
    passage(d, f, -292, -259.2, -108.4, -101.9, 1.9, { soort: DOODLE });
    yield;
    passage(d, f, -259.2, -210, -108.4, -101.9, 1.9, {});
    yield;
    {
      const g = d.g,
        zA = profiel(-109.55, -100.5, 3.17, 2.2),
        zB = profiel(-109.55, -100.5, 1.9, 1.9).map((q, i) =>
          i < 2 ? [Math.max(q[0], -108.4), q[1]] : [B[i][0], B[i][1]]
        );
      g.deel(VERF).col(WIT).mat(0.6);
      const n = zA.length;
      for (let i = 2; i < n - 3; i++)
        g.vl2([f(-292, ...zA[i]), f(-292, ...zA[i + 1]), f(-292, ...B[i + 1]), f(-292, ...B[i])], [1, 0, 0]);
      for (const [a, b, c] of [
        [zA[1], zA[2], B[2]],
        [zA[1], B[2], [-108.4, 3.86]],
        [zA[n - 2], zA[n - 3], B[n - 3]],
        [zA[n - 2], B[n - 3], [-101.9, 3.86]],
      ])
        g.vl2([f(-292, ...a), f(-292, ...b), f(-292, ...c)], [1, 0, 0]);
    }
    d.g
      .deel(STUC)
      .col([0.82, 0.81, 0.78])
      .mat(0.8)
      .vlak(
        [
          [-318, -112.6],
          [-317.4, -112.55],
          [-314.7, -109.5],
          [-318, -109.5],
        ],
        FL + 3.86,
        false
      );
    deurwand(d, [-317.95, -100.5], [-317.95, -112.5], 3.3);
    kopglas(d, f, -317.95, A, 3.3, -1);
    const KA = profiel(-108.4, -101.9, 1.9, 1.9);
    kop(
      d.g,
      f,
      -210,
      KA.slice(2, -2).map(q => [q[0], q[1] + 0.02]),
      KA.slice(2, -2).map(q => [q[0] * 1 + (q[0] < -105.15 ? -0.02 : 0.02), q[1] + 0.22])
    );
    yield;
    ahHoek(d);
  }
  {
    const d = deel('oost'),
      f = OW(0),
      V = [
        [-159.4, -128, -108.62, -102.25],
        [-128, -96, -108.38, -102.42],
        [-96, -66.4, -108.02, -102.58],
      ];
    for (const [a, b, c0, c1] of V) {
      passage(d, f, a, b, c0, c1, 1.9, {});
      yield;
    }
    const E = profiel(-108.02, -102.58, 1.9, 1.9);
    deurwand(d, [-66.4, -108.0], [-66.4, -102.5], 3.3);
    kopglas(d, f, -66.4, E, 3.3, 1);
  }
  {
    const d = deel('koepel');
    koepel(d);
    yield;
    for (const [a, b] of [
      [-210, -190.5],
      [-178.7, -159.2],
    ])
      passage(d, OW(0), a, b, -108.4, -101.9, 1.9, { kanten: [1], boog: false });
    yield;
    verdieping(d);
    yield;
    for (const [B, E, op] of [
      [[-201.28, FL, -109.0], [-194.72, V1, -115.73], 1],
      [[-167.3, FL, -108.9], [-173.88, V1, -115.63], -1],
    ])
      roltrap(d, B, E, op, { zij: [0.74, 0.74, 0.73] });
    trap(d, [-168.7, FL, -107.55], [-175.27, V1, -114.27], 1.75, [0.6, 0.47, 0.4], 'trap');
    d.cabine = lift(d);
    d.g
      .deel(STUC)
      .col([0.82, 0.81, 0.78])
      .mat(0.7)
      .vlak(
        [
          [-210, -101.95],
          [-190.4, -101.95],
          [-190.4, -101.3],
          [-210, -101.3],
        ],
        FL + 3.8
      )
      .vlak(
        [
          [-178.8, -102.2],
          [-159.2, -102.2],
          [-159.2, -101.3],
          [-178.8, -101.3],
        ],
        FL + 3.8
      );
  }
  yield;
  {
    const d = deel('noord');
    noord(d);
  }
  yield;
  {
    const d = deel('zuid');
    zuid(d);
    randen(d);
    boven(d);
  }
  yield;
  {
    const d = deel('kelder');
    d.onder = true;
    kelder(d);
  }
  // begane grond, verdieping en gangen als loopvlak; hogere vloeren eerst
  const R = (x0, x1, z0, z1, h, max) => ({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    c: 1,
    s: 0,
    l: (x1 - x0) / 2,
    w: (z1 - z0) / 2,
    h,
    max,
  });
  G.plats.push(
    R(-196.5, -187.45, -129.2, -117.5, V1),
    R(-181.1, -172.3, -129.2, -116.6, V1),
    R(-187.45, -181.1, -131, -129.2, V1),
    R(-196.4, -192.4, -117.5, -115.05, V1),
    R(-177.9, -173.2, -117.2, -113.6, V1)
  );
  for (const q of [
    [-172.8, -115.9, -165.9, -108.9],
    [-165.9, -109.6, -159.4, -109.6],
  ]) {
    const l = hyp(q[2] - q[0], q[3] - q[1]);
    G.plats.push({
      x: (q[0] + q[2]) / 2,
      z: (q[1] + q[3]) / 2,
      c: (q[2] - q[0]) / l,
      s: (q[3] - q[1]) / l,
      l: l / 2,
      w: 0.9,
      h: V1,
    });
  }
  const [px0, px1, pz0, pz1] = PUT;
  G.plats.push(
    R(-318, -196, -112.6, -100.4, FL),
    R(-196, px0, -118.5, -99, FL),
    R(px1, -160, -118.5, -99, FL),
    R(px0, px1, pz1, -99, FL),
    R(-187.6, px0, -186.2, -118.5, FL),
    R(px1, -178.4, -186.2, -118.5, FL),
    R(px0, px1, -186.2, pz0, FL),
    R(-160, -64, -109, -101, FL),
    R(-190.4, -178, -99, -79.4, FL),
    R(-291.7, -276.7, -100.4, -75.3, FL),
    R(-187.7, -176, -194.7, -186.2, FL)
  );
  yield;
  const zet = (g, m, sch, laag3) => {
    const o = new T.Mesh(g, m);
    o.castShadow = sch;
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    inVerte(inSpiegel(o));
    if (laag3) inVloer(o);
    groep.add(o);
    return o;
  };
  for (const d of delen) {
    zet(d.g.build(), plazaM, true, !d.onder);
    yield;
    if (d.gl.i.length) zet(d.gl.build(), glasM, false, !d.onder).renderOrder = 3;
    if (d.b.i.length) zet(d.b.geo(), bakMat(), false, true);
    if (!d.l.leeg) {
      const m = d.l.mesh();
      inVloer(m);
      groep.add(m);
    }
    if (d.cabine) {
      const c = zet(d.cabine.build(), plazaM, true, true);
      c.matrixAutoUpdate = true;
      c.position.set(LIFT[0], FL, LIFT[1]);
      LB = c;
      G.lift = {
        x: LIFT[0],
        z: LIFT[1],
        lagen: [VK, FL, V1],
        y: FL,
        zet(y) {
          this.y = y;
          LB.position.y = y;
        },
      };
    }
    d.g = d.gl = d.b = d.l = null;
    yield;
  }
  // de kale ondervloer eerst, zodat er ook zonder de gepolijste steen nooit een gat onder je zit
  {
    const g = new Bouw(),
      hoek = ([x0, z0, x1, z1]) => [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ];
    g.col(0x8d877c).mat(0.85, 0);
    for (const v of ONDERVLOER.vlakken) {
      const gaten = ONDERVLOER.gaten.filter(([x0, z0, x1, z1]) => x0 > v[0] && z0 > v[1] && x1 < v[2] && z1 < v[3]);
      g.vlak(hoek(v), ONDERVLOER.y, true, gaten.map(hoek));
    }
    const o = new T.Mesh(g.build(), plazaM);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    groep.add(o);
  }
  // de vloer
  {
    const g = new Bouw(),
      GG = WK.gangen,
      gat = [
        [px0, pz0],
        [px1, pz0],
        [px1, pz1],
        [px0, pz1],
      ];
    for (const k of ['passage', 'noord', 'link', 'kop', 'ah'])
      g.vlak(
        GG[k][0],
        FL,
        true,
        k === 'passage'
          ? [
              gat,
              [
                [-194.31, -115.11],
                [-192.19, -115.11],
                [-192.19, -112.99],
                [-194.31, -112.99],
              ],
            ]
          : []
      );
    for (const P of [WG, EG, BRUG, WL, EL, CP]) g.vlak(P, V1);
    const q = g.build();
    for (const n of ['color', 'aRM', 'aP']) q.deleteAttribute(n);
    const o = new T.Mesh(q, vloerM);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    inSpiegel(o);
    groep.add(o);
  }
  G.halKlaar = true;
  G.schaduwNu = 1;
}
export const plazaDelen = () => delen;
const LEEGT = () => {
  const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
export async function buildPlaza(scene, uni) {
  groep = new T.Group();
  groep.matrixAutoUpdate = false;
  scene.add(groep);
  G.hal = groep;
  stoffen(uni, { value: G.doodle || LEEGT() });
  vloerStof();
  taak(bouwen(scene));
}
/** licht in de hal: daglicht door het glas en warme lampen; na sluitingstijd gaat het grootste deel uit */
const onderDak = (x, y, z) => {
  if (y < 2.15 && x > -262.5 && x < -107.5 && z > -113.5 && z < -17.5) return 1;
  if (y > 18 || y < -2) return 0;
  const m = Math.max,
    a = Math.abs,
    d = Math.min(
      m(a(x + 191.2) - 126.4, a(z + 105.1) - 4.9),
      m(hyp(x + 184.6, z + 103.5) - 25.6, z + 99),
      m(a(x + 183.6) - 4.9, a(z + 155) - 31),
      m(a(x + 184.2) - 6, a(z + 89.6) - 10),
      m(a(x + 284.2) - 7.7, a(z + 88.6) - 13.4)
    );
  return clamp(0.5 - d / 3, 0, 1);
};
let oogX = 1e9,
  oogT = 0;
/** het oog went aan het licht binnen: buiten wordt dan feller */
function wennen() {
  const c = G.eye,
    q = c && G.w3 > 0.5 ? onderDak(c.x, c.y, c.z) : 0,
    t = performance.now() / 1000,
    dt = Math.min(0.1, t - oogT);
  oogT = t;
  if (c && Math.abs(c.x - oogX) > 15) G.halIn = q;
  if (c) oogX = c.x;
  G.halIn = (G.halIn || 0) + (q - (G.halIn || 0)) * (1 - Math.exp(-dt * 1.6));
}
export function updatePlaza(x, z) {
  wennen();
  const dx = Math.max(-318 - x, 0, x + 64),
    dz = Math.max(-195 - z, 0, z + 75),
    a = hyp(dx, dz);
  G.halAf = a;
  if (groep) groep.visible = a < 700 || G.w3 < 0.6;
  const h = G.hour,
    open = h > 7 && h < 22.5 ? 1 : 0.34,
    L = lerp(0.46, 0.6, G.night) * open;
  U.uHal.value.set(L, L * 0.905, L * 0.765, lerp(0.95, 0.6, G.night));
}
