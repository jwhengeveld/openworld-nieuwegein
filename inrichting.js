// Inrichting van Cityplaza: planten, banken, borden, schermen, lampen en alles wat er in de gangen staat en hangt.
import { vloerObstakels as obstakels } from '../../engine/kern/core.js';
import * as T from 'three';
import { G, patch, Veel, Vrij, addSeg, taak, rng, lerp, clamp, texture } from '../../engine/kern/core.js';
import { GB } from '../../engine/bouw/geo.js';
import { logoVel, plek, ratio, heeftLogo, WK } from '../../engine/bouw/logo.js';
import { inSpiegel, inVloer } from '../../engine/beeld/spiegel.js';
import { season, kwads } from '../../engine/beeld/sky.js';
import { things } from '../../engine/leven/life.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
const { PI, sin, cos, hypot: hyp, abs, floor, sqrt, min, max } = Math,
  TAU = PI * 2,
  FL = 2.75,
  V1 = 7.15,
  KX = -184.6,
  KZ = -103.5;
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  eenh = a => {
    const l = hyp(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  dwars = D => eenh(kruis(abs(D[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], D));
/** plekken waar je kunt zitten: [x, hoogte van het zitvlak, z, kijkrichting] */ export const zitplekken = [];
/** wat er op de vloer staat, voor wie er langs wil: [x, z, straal] */ export { obstakels };
obstakels.y = 2.75;

// ================= bouwdoos: rondingen, buizen en omwikkelde vormen
/** omtrek van een rechthoek met ronde hoeken: [x, z, nx, nz]; met w = d = 2r een cirkel, met alles 0 een as */
const omtrek = (w, d, r, n = 6) => {
    const O = [],
      a = w / 2 - r,
      b = d / 2 - r;
    for (const [i, sx, sz] of [
      [0, 1, 1],
      [1, -1, 1],
      [2, -1, -1],
      [3, 1, -1],
    ])
      for (let j = 0; j <= n; j++) {
        if (j === n && !a && !b) continue;
        const t = ((i + j / n) * PI) / 2;
        O.push([sx * a + cos(t) * r, sz * b + sin(t) * r, cos(t), sin(t)]);
      }
    O.push(O[0]);
    return O;
  },
  AS = n => omtrek(0, 0, 0, n / 4);
/** doorsnede van onder naar boven: [uit, hoogte, ronding]; geeft punten met hun richting */
const prof = (K, m = 3) => {
  const U = [],
    N = (a, b) => {
      const l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    };
  K.forEach((p, i) => {
    const a = K[i - 1],
      b = K[i + 1];
    if (!a) return U.push([p[0], p[1], ...N(p, b)]);
    if (!b) return U.push([p[0], p[1], ...N(a, p)]);
    const q = N(a, p),
      s = N(p, b),
      f = p[2] || 0;
    if (!f) return U.push([p[0], p[1], ...q], [p[0], p[1], ...s]);
    const la = hyp(p[0] - a[0], p[1] - a[1]),
      lb = hyp(b[0] - p[0], b[1] - p[1]),
      t = min(f * Math.tan(Math.acos(clamp(q[0] * s[0] + q[1] * s[1], -1, 1)) / 2), la * 0.49, lb * 0.49),
      A = [0, 1].map(k => p[k] + ((a[k] - p[k]) / la) * t),
      B = [0, 1].map(k => p[k] + ((b[k] - p[k]) / lb) * t);
    for (let j = 0; j <= m; j++) {
      const u = j / m,
        v = 1 - u,
        nx = q[0] * v + s[0] * u,
        ny = q[1] * v + s[1] * u,
        l = hyp(nx, ny) || 1;
      U.push([
        A[0] * v * v + 2 * p[0] * u * v + B[0] * u * u,
        A[1] * v * v + 2 * p[1] * u * v + B[1] * u * u,
        nx / l,
        ny / l,
      ]);
    }
  });
  return U;
};
class Vorm extends GB {
  deel(k) {
    this.part = k;
    return this;
  }
  verf(c, r = 0.5, m = 0, e = 0, k = 0) {
    this.part = k;
    return this.col(c).mat(r, m, e);
  }
  hk(p, n) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.c.push(this.cc[0], this.cc[1], this.cc[2]);
    this.r.push(this.rm[0], this.rm[1], this.rm[2]);
    this.a.push(this.part);
    return this.p.length / 3 - 1;
  }
  /** vierhoek op volgorde, de goede kant komt vanzelf buiten */
  vier(a, b, c, d) {
    const P = this.p,
      N = this.n,
      q = k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]],
      A = q(a),
      n = kruis(plus(q(c), A, -1), plus(q(d), q(b), -1)),
      m = [0, 1, 2].map(k => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k] + N[d * 3 + k]);
    dot(n, m) >= 0 ? this.i.push(a, b, c, a, c, d) : this.i.push(a, c, b, a, d, c);
    return this;
  }
  vl(P, n) {
    const o = P.map(q => this.hk(q, n));
    for (let i = 1; i < o.length - 1; i++) {
      const k = kruis(plus(P[i], P[0], -1), plus(P[i + 1], P[0], -1));
      dot(k, n) >= 0 ? this.i.push(o[0], o[i], o[i + 1]) : this.i.push(o[0], o[i + 1], o[i]);
    }
    return this;
  }
  /** ronde buis langs punten, met straal r aan het begin en r1 aan het eind; spoed = lopende naad voor spiraalbuis */
  buis(K, r, s = 8, r1 = r, spoed = 0) {
    const n = K.length;
    let S = null,
      L = 0,
      vo = null;
    const o = this.p.length / 3,
      rm = this.rm;
    for (let i = 0; i < n; i++) {
      const D = eenh(plus(K[min(n - 1, i + 1)], K[max(0, i - 1)], -1));
      if (i) L += hyp(...plus(K[i], K[i - 1], -1));
      S = S ? eenh(plus(S, D, -dot(S, D))) : dwars(D);
      const W = kruis(D, S),
        q = lerp(r, r1, i / (n - 1));
      for (let j = 0; j <= s; j++) {
        const a = (j / s) * TAU,
          N = plus(
            S.map(v => v * cos(a)),
            W,
            sin(a)
          );
        if (spoed) this.rm = [rm[0], L / spoed + j / s, rm[2]];
        this.hk(plus(K[i], N, q), N);
      }
      if (i)
        for (let j = 0; j < s; j++) {
          const a = o + (i - 1) * (s + 1) + j,
            b = a + s + 1;
          this.i.push(a, a + 1, b, a + 1, b + 1, b);
        }
    }
    this.rm = rm;
    return this;
  }
  /** doorsnede L om een omtrek O wikkelen; dek = bovenkant dicht */
  wikkel(O, L, { x = 0, y = 0, z = 0, dek = true } = {}) {
    const m = O.length,
      o = this.p.length / 3;
    for (const [u, h, no, nh] of L)
      for (const q of O) this.hk([x + q[0] + q[2] * u, y + h, z + q[1] + q[3] * u], [q[2] * no, nh, q[3] * no]);
    for (let i = 1; i < L.length; i++)
      if (hyp(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) > 1e-5)
        for (let j = 0; j < m - 1; j++) {
          const a = o + (i - 1) * m + j;
          this.vier(a, a + 1, a + m + 1, a + m);
        }
    if (dek) {
      const [u, h] = L[L.length - 1],
        c = this.hk([x, y + h, z], [0, 1, 0]);
      let v = null;
      for (const q of O) {
        const w = this.hk([x + q[0] + q[2] * u, y + h, z + q[1] + q[3] * u], [0, 1, 0]);
        if (v !== null) this.i.push(c, w, v);
        v = w;
      }
    }
    return this;
  }
  draai(x, y, z, K, s = 24, m = 3) {
    const o = this.p.length / 3;
    this.wikkel(AS(s), prof(K, m), { x, y, z, dek: false });
    return this;
  }
  bol(x, y, z, r, a = 14, b = 10, sy = 1) {
    const o = this.p.length / 3;
    for (let i = 0; i <= b; i++)
      for (let j = 0; j <= a; j++) {
        const t = (i / b) * PI,
          f = (j / a) * TAU,
          n = [sin(t) * cos(f), cos(t), sin(t) * sin(f)];
        this.hk([x + n[0] * r, y + n[1] * r * sy, z + n[2] * r], eenh([n[0], n[1] / sy, n[2]]));
      }
    for (let i = 0; i < b; i++)
      for (let j = 0; j < a; j++) {
        const e = o + i * (a + 1) + j,
          f = e + a + 1;
        if (i) this.i.push(e, e + 1, f);
        if (i < b - 1) this.i.push(e + 1, f + 1, f);
      }
    return this;
  }
  blok(x, y, z, w, h, d, r = 0.02, n = 1, ry = 0) {
    return this.at(x, y, z, 0, ry, 0).rbox(w, h, d, r, n);
  }
  /** voorgebouwd deel neerzetten */
  leg(v, x = 0, y = 0, z = 0, h = 0, s = 1, kl = null) {
    const c = cos(h),
      d = sin(h),
      o = this.p.length / 3,
      m = v.p.length / 3,
      P = this.p,
      N = this.n,
      C = this.c,
      R = this.r;
    for (let i = 0; i < m; i++) {
      const q = i * 3,
        X = v.p[q] * s,
        Z = v.p[q + 2] * s,
        A = v.n[q],
        B = v.n[q + 2];
      P.push(x + X * c + Z * d, y + v.p[q + 1] * s, z - X * d + Z * c);
      N.push(A * c + B * d, v.n[q + 1], -A * d + B * c);
      if (kl) C.push(v.c[q] * kl[0], v.c[q + 1] * kl[1], v.c[q + 2] * kl[2]);
      else C.push(v.c[q], v.c[q + 1], v.c[q + 2]);
      R.push(v.r[q], v.a[i] === 1 ? v.r[q + 1] + h / PI : v.r[q + 1], v.r[q + 2]);
      this.a.push(v.a[i]);
    }
    for (const k of v.i) this.i.push(k + o);
    return this;
  }
}

// ================= planten: echte bladeren van een vel (tools/binnenplant.py), als gebogen stroken
/** plek op het vel in beeldpunten van 2048 [x, y, b, h] en breedte bij lengte 1; voet onder, punt boven (klim: steel boven) */
const BLAD = {
  strelitzia: [0, 0, 512, 1024, 0.44],
  varen: [512, 0, 512, 1024, 0.3],
  palm: [1024, 0, 512, 1024, 0.72],
  monstera: [1536, 0, 512, 512, 1],
  lob: [1536, 512, 512, 512, 0.86],
  ficus: [0, 1024, 512, 512, 1],
  geveerd: [512, 1024, 512, 512, 1],
  klim: [1024, 1024, 512, 512, 1],
  spar: [1536, 1024, 512, 512, 0.9],
  varen2: [0, 1536, 512, 512, 0.52],
  croton: [512, 1536, 256, 512, 0.42],
  nest: [768, 1536, 128, 512, 0.2],
};
class Groen {
  constructor(zaad = 1) {
    this.p = [];
    this.n = [];
    this.t = [];
    this.k = [];
    this.c = [];
    this.i = [];
    this.R = rng(zaad);
  }
  w(a = 1) {
    return (this.R() * 2 - 1) * a;
  } // toeval rond nul
  hk(p, n, u, v, ao, soort, zw, c) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.t.push(u, v);
    this.k.push(ao, soort, zw, 0);
    this.c.push(c[0], c[1], c[2]);
  }
  /** blad vanaf voet o in richting d met bovenkant op; buig = hoe ver de punt naar g zakt, vouw = V-vorm, bol = f(plek) voor de belichting als geheel */
  blad(
    o,
    d,
    op,
    l,
    naam,
    {
      buig = 1,
      vouw = 0.2,
      n = 3,
      kl = [1, 1, 1],
      a0 = 0.5,
      a1 = 1,
      bol = null,
      bk = 0.6,
      zw = 0,
      br = 1,
      g = [0, -1, 0],
      kort = 0,
    } = {}
  ) {
    const [x, y, w, h, B] = BLAD[naam],
      b = (l * B * br) / 2,
      om = naam === 'klim',
      i0 = this.p.length / 3;
    let P = o,
      D = eenh(d),
      O = eenh(plus(op, D, -dot(op, D)));
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        Z = kruis(D, O),
        v = (om ? y + 2 + (h - 4) * t : y + (h - 2) * (1 - t * (1 - kort))) / 2048,
        ao = a0 + (a1 - a0) * t;
      let N = O;
      if (bol)
        N = eenh(
          plus(
            bol(P).map(q => q * bk),
            O,
            1 - bk
          )
        );
      for (const e of [-1, 0, 1])
        this.hk(
          plus(plus(P, Z, b * e), O, vouw * b * abs(e)),
          eenh(plus(N, Z, -e * vouw * 0.8)),
          (x + 2 + (w - 4) * (0.5 + 0.5 * e)) / 2048,
          v,
          ao,
          0,
          zw * t,
          kl
        );
      if (j < n) {
        const a = i0 + j * 3;
        for (const q of [0, 1]) this.i.push(a + q, a + q + 1, a + q + 3, a + q + 1, a + q + 4, a + q + 3);
      }
      P = plus(P, D, l / n);
      D = eenh(plus(D, g, buig / n));
      O = eenh(plus(O, D, -dot(O, D)));
    }
    return this;
  }
  /** tak, stam of steel langs punten; soort 1 = schors, 2 = groene steel, 3 = donker binnenste */
  tak(K, r0, r1, s = 6, kl = [0.17, 0.115, 0.07], soort = 1, ao = 1) {
    const n = K.length,
      o = this.p.length / 3;
    let S = null,
      L = 0;
    for (let i = 0; i < n; i++) {
      const D = eenh(plus(K[min(n - 1, i + 1)], K[max(0, i - 1)], -1));
      if (i) L += hyp(...plus(K[i], K[i - 1], -1));
      S = S ? eenh(plus(S, D, -dot(S, D))) : dwars(D);
      const W = kruis(D, S),
        r = lerp(r0, r1, i / (n - 1));
      for (let j = 0; j <= s; j++) {
        const a = (j / s) * TAU,
          N = plus(
            S.map(v => v * cos(a)),
            W,
            sin(a)
          );
        this.hk(plus(K[i], N, r), N, (j / s) * TAU * r0, L, ao, soort, 0, kl);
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
  kern(C, r, a, b, kl = [0.012, 0.026, 0.009], sy = 1) {
    const o = this.p.length / 3;
    for (let i = 0; i <= b; i++)
      for (let j = 0; j <= a; j++) {
        const t = (i / b) * PI,
          f = (j / a) * TAU,
          n = [sin(t) * cos(f), cos(t), sin(t) * sin(f)];
        this.hk([C[0] + n[0] * r, C[1] + n[1] * r * sy, C[2] + n[2] * r], n, f, t, 0.5, 3, 0, kl);
      }
    for (let i = 0; i < b; i++)
      for (let j = 0; j < a; j++) {
        const e = o + i * (a + 1) + j,
          f = e + a + 1;
        this.i.push(e, e + 1, f, e + 1, f + 1, f);
      }
    return this;
  }
  build() {
    const g = new T.BufferGeometry(),
      z = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    z('position', this.p, 3);
    z('normal', this.n, 3);
    z('uv', this.t, 2);
    z('color', this.c, 3);
    z('aK', this.k, 4);
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
const groenTint = (R, a = 0.16, warm = 0.12) => {
  const l = 1 - a + R() * a * 2,
    w = (R() * 2 - 1) * warm;
  return [l * (1 + w), l, l * (1 - w * 0.8)];
};
/** ringen van een bol: gelijk verdeelde richtingen */ const richting = (i, n, R, r = 0.35) => {
  const y = 1 - (2 * (i + 0.5)) / n,
    a = i * 2.39996 + (R() - 0.5) * r,
    q = sqrt(max(0, 1 - y * y));
  return [q * cos(a), y, q * sin(a)];
};
/** hangende varenbol, straal ±.7: elk blad komt uit de kern en zakt langs de bol naar beneden */
function varenbol(fijn, soort) {
  const g = new Groen(11 + soort * 7),
    R = g.R,
    N = fijn ? 340 : 96,
    ver = fijn ? 1 : 1.42,
    L = soort
      ? ['lob', 'lob', 'varen2', 'croton', 'nest', 'monstera']
      : ['lob', 'lob', 'varen2', 'lob', 'varen2', 'varen'];
  g.kern([0, 0, 0], 0.43, fijn ? 14 : 8, fijn ? 10 : 6);
  for (let i = 0; i < N; i++) {
    const u = richting(i, N, R),
      nr = floor(R() * 5.6),
      nm = L[nr],
      neer = plus([0, -1, 0], u, u[1]),
      t0 = hyp(...neer) < 0.2 ? eenh([R() - 0.5, 0, R() - 0.5]) : eenh(neer),
      z = kruis(u, t0),
      f = g.w(1.25),
      t = plus(
        t0.map(v => v * cos(f)),
        z,
        sin(f)
      ),
      e = 0.62 + R() * 0.5,
      l = (nm === 'croton' ? 0.3 : nm === 'nest' ? 0.46 : nm === 'varen' ? 0.56 : 0.42) * (0.82 + R() * 0.4) * ver;
    g.blad(
      u.map(v => v * (0.33 + R() * 0.08)),
      plus(t, u, e),
      u,
      l,
      nm,
      {
        buig: 1.0 + R() * 0.9,
        vouw: 0.24,
        n: fijn ? 3 : 2,
        kl: groenTint(R, 0.24, 0.12).map((v, k) => v * (0.8 + 0.16 * u[1]) * (k === 1 ? 0.95 : 1)),
        a0: 0.1,
        a1: 1,
        bol: eenh,
        bk: 0.55,
        zw: 0.5,
      }
    );
  }
  return g.build();
}
/** strelitzia: lange stelen met grote bladeren, waaiervormig */
function strelitzia(zaad, hoog = 1) {
  const g = new Groen(zaad),
    R = g.R,
    n = 12;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + g.w(0.3),
      t = i / (n - 1),
      sch = 0.1 + 0.3 * t + R() * 0.1,
      hs = (1.15 - 0.75 * t + g.w(0.1)) * hoog,
      u = [cos(a), 0, sin(a)],
      P0 = u.map(v => v * 0.05),
      P1 = [u[0] * sch * 0.35, hs * 0.55, u[2] * sch * 0.35],
      P2 = [u[0] * sch, hs, u[2] * sch],
      gr = [0.075, 0.145, 0.03];
    g.tak([P0, P1, plus(P1, plus(P2, P1, -1), 0.55), P2], 0.014, 0.008, 6, gr, 2, 0.8);
    const d = eenh(plus(plus(P2, P1, -1), u, 0.16 + 0.3 * t));
    g.blad(
      P2,
      d,
      plus([0, 0.35, 0], u, -1).map(v => v),
      (0.66 + R() * 0.2) * (1 - 0.15 * t),
      'strelitzia',
      {
        buig: 0.25 + R() * 0.75,
        vouw: 0.22 + R() * 0.2,
        n: 6,
        kl: groenTint(R, 0.12, 0.08).map(v => v * 0.82),
        a0: 0.8,
        bol: null,
        zw: 0.8,
        br: 0.92,
      }
    );
  }
  return g;
}
/** kentiapalm: hoge boog van lange veren */
function palm(zaad, m = 1) {
  const g = new Groen(zaad),
    R = g.R,
    n = 17;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + g.w(0.25),
      t = i / (n - 1),
      u = [cos(a), 0, sin(a)],
      st = (0.42 + 0.25 * R()) * m,
      h = 1.25 - 0.95 * t,
      d = eenh(plus([0, 1, 0], u, 0.16 + 0.75 * t)),
      P0 = u.map(v => v * 0.06),
      P1 = plus(P0, d, st);
    g.tak([P0, plus(P0, d, st * 0.5), P1], 0.012, 0.007, 5, [0.1, 0.17, 0.045], 2, 0.75);
    g.blad(P1, d, plus([0, 0.3, 0], u, -1), (1.05 + 0.35 * R() + 0.25 * (1 - t)) * m, 'palm', {
      buig: 1.0 + 0.7 * R() + 0.3 * t,
      vouw: 0.34,
      n: 8,
      kl: groenTint(R, 0.14, 0.1).map(v => v * 1.02),
      a0: 0.62,
      zw: 1.4,
      br: 0.86,
    });
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    g.tak(
      [
        [cos(a) * 0.05, 0, sin(a) * 0.05],
        [cos(a) * 0.07, 0.34 * m, sin(a) * 0.07],
      ],
      0.02,
      0.014,
      6,
      [0.16, 0.19, 0.07],
      2,
      0.7
    );
  }
  return g;
}
/** gatenplant op stammetjes */
function gatenplant(zaad, m = 1) {
  const g = new Groen(zaad),
    R = g.R;
  for (let s = 0; s < 3; s++) {
    const a0 = s * 2.1 + 0.4,
      H = (1.35 - s * 0.28) * m,
      K = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      K.push([
        cos(a0) * (0.07 + 0.16 * t) + sin(i * 1.7 + s) * 0.025,
        H * t,
        sin(a0) * (0.07 + 0.16 * t) + cos(i * 1.3 + s) * 0.025,
      ]);
    }
    g.tak(K, 0.02, 0.009, 6, [0.15, 0.115, 0.06], 1, 0.8);
    const n = 11 - s * 2;
    for (let i = 0; i < n; i++) {
      const t = 0.22 + (0.78 * i) / (n - 1),
        q = t * 6,
        k = min(5, floor(q)),
        P = plus(K[k], plus(K[k + 1], K[k], -1), q - k),
        a = i * 2.4 + s,
        u = [cos(a), 0, sin(a)],
        d = eenh(plus([0, 0.75, 0], u)),
        l = 0.2 + R() * 0.12,
        E = plus(P, d, l);
      g.tak([P, plus(plus(P, d, l * 0.5), [0, 0.02, 0]), E], 0.005, 0.004, 4, [0.09, 0.16, 0.035], 2, 0.85);
      g.blad(
        E,
        plus(u, [0, -0.15 - 0.5 * R(), 0]),
        [u[0] * 0.5, 1, u[2] * 0.5],
        (0.3 + R() * 0.13) * (1.12 - 0.3 * t),
        'monstera',
        { buig: 0.55 + R() * 0.5, vouw: 0.1, n: 3, kl: groenTint(R, 0.14, 0.08), a0: 0.85, a1: 1, zw: 0.6 }
      );
    }
  }
  return g;
}
/** laag gemengd groen: nestvaren, varens en hangplanten over de rand */
function laaggroen(zaad, r = 0.42) {
  const g = new Groen(zaad),
    R = g.R;
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4,
      t = i / 19,
      u = [cos(a), 0, sin(a)];
    g.blad(
      u.map(v => v * 0.05),
      plus([0, 1.25 - 0.95 * t, 0], u),
      plus([0, 0.4, 0], u, -1),
      0.62 + R() * 0.22,
      'nest',
      {
        buig: 0.7 + R() * 0.5,
        vouw: 0.3,
        n: 5,
        kl: groenTint(R, 0.12, 0.06).map(v => v * 0.8),
        a0: 0.5,
        zw: 0.5,
        br: 1.15,
      }
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + 0.7,
      u = [cos(a), 0, sin(a)],
      o = [u[0] * r * 0.55, 0, u[2] * r * 0.55];
    g.blad(o, plus([0, 0.5 + R() * 0.5, 0], u), [-u[0], 1, -u[2]], 0.4 + R() * 0.16, i % 3 ? 'varen2' : 'lob', {
      buig: 1.5,
      vouw: 0.2,
      n: 4,
      kl: groenTint(R, 0.16, 0.1),
      a0: 0.5,
      zw: 0.5,
    });
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + g.w(0.2),
      u = [cos(a), 0, sin(a)];
    g.blad([u[0] * r * 0.86, 0.03, u[2] * r * 0.86], plus(u, [0, 0.25, 0]), [0, 1, 0], 0.5 + R() * 0.45, 'klim', {
      buig: 5.2,
      vouw: 0.05,
      n: 7,
      kl: groenTint(R, 0.14, 0.1),
      a0: 0.9,
      br: 0.62,
    });
  }
  return g;
}
/** boom binnen: stam die zich vertakt, twijgen aan de uiteinden binnen een afgeplatte kroon; geeft ook plekken voor lampjes terug */
function boom({
  zaad = 3,
  stam = 2.0,
  r = 0.11,
  kroon = 2.1,
  plat = 0.62,
  blad = 'ficus',
  maat = 0.56,
  stammen = 1,
  twijg = 3,
  schuin = 0.15,
  kl = [0.92, 0.96, 0.9],
  basis = [0.15, 0.105, 0.07],
} = {}) {
  const g = new Groen(zaad),
    R = g.R,
    top = [schuin * stam, stam + kroon * plat * 0.55, 0],
    eind = [],
    C = P => [(P[0] - top[0]) / kroon, (P[1] - top[1]) / (kroon * plat), (P[2] - top[2]) / kroon];
  const groei = (P, D, L, q, lv) => {
    const K = [P];
    let d = D;
    for (let i = 0; i < 4; i++) {
      d = eenh(plus(plus(d, [g.w(), g.w(0.6), g.w()], 0.24), [0, 1, 0], lv ? 0.02 : 0.1));
      P = plus(P, d, L / 4);
      K.push(P);
      if (lv > 1 || (lv === 1 && i > 1)) eind.push([P, d, lv]);
    }
    g.tak(K, q, q * 0.6, lv < 1 ? 10 : lv < 2 ? 7 : 5, basis, 1, lv > 1 ? 0.7 : 1);
    if (lv < 3) {
      const n = lv < 1 ? 5 : 3,
        a0 = R() * 6;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i * TAU) / n + g.w(0.35),
          S = dwars(d),
          W = kruis(d, S),
          sp = lv ? 0.75 : 1.05,
          u = plus(
            S.map(v => v * cos(a)),
            W,
            sin(a)
          );
        groei(
          K[lv ? 3 + (i & 1) : 4],
          eenh(
            plus(
              d.map(v => v * (lv ? 0.7 : 0.45)),
              u,
              sp
            )
          ),
          L * (lv ? 0.74 : 0) + (lv ? 0 : kroon * 0.52),
          q * 0.55,
          lv + 1
        );
      }
    }
  };
  for (let s = 0; s < stammen; s++) {
    const a = (s * TAU) / stammen,
      w = stammen > 1 ? r * 0.9 : 0,
      K = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9,
        d = a + t * (stammen > 1 ? 3.4 : 0);
      K.push([
        cos(d) * w * (1 - 0.3 * t) + schuin * stam * t * t + sin(t * 5 + s) * 0.03,
        stam * t,
        sin(d) * w * (1 - 0.3 * t) + cos(t * 4) * 0.03 - 0.03,
      ]);
    }
    K[0] = plus(K[0], [cos(a) * r * 0.3, -0.05, sin(a) * r * 0.3]);
    g.tak(K, r * (stammen > 1 ? 0.72 : 1.12), r * (stammen > 1 ? 0.5 : 0.72), 12, basis);
    if (s === 0 || stammen > 1) {
      const D = eenh([schuin * 0.8 + (stammen > 1 ? cos(a + 3.4) * 0.5 : 0), 1, stammen > 1 ? sin(a + 3.4) * 0.5 : 0]);
      if (stammen > 1)
        for (let e = 0; e < 2; e++) groei(K[9], eenh(plus(D, [g.w(0.6), 0, g.w(0.6)])), kroon * 0.5, r * 0.42, 1);
      else groei(K[9], D, kroon * 0.18, r * 0.72, 0);
    }
  }
  const bol = P => {
      const q = C(P);
      return eenh([q[0], q[1] * 1.1 + 0.15, q[2]]);
    },
    lamp = [];
  for (const [P, d, lv] of eind) {
    const q = C(P),
      m = hyp(...q);
    if (m > 1.16) continue;
    for (let i = 0; i < twijg; i++) {
      const u = eenh(plus(plus([g.w(), g.w(0.5) + 0.1, g.w()], d, 0.5), bol(P), 0.75));
      g.blad(P, u, plus([0, 1, 0], u, -0.5), maat * (0.78 + R() * 0.45), blad, {
        buig: 0.3 + R() * 0.5,
        vouw: 0.1,
        n: 2,
        kl: groenTint(R, 0.2, 0.1).map((v, k) => v * kl[k]),
        a0: clamp(0.28 + m * 0.5, 0.3, 0.9),
        a1: clamp(0.45 + m * 0.6, 0.5, 1),
        bol,
        bk: 0.7,
        zw: 0.8,
      });
    }
    if (R() < 0.35 && q[1] < 0.5) lamp.push(plus(P, bol(P), 0.22));
  }
  g.lamp = lamp;
  g.top = top;
  return g;
}

// ================= stoffen
let bladM, spulM, drukM, gloedM;
/** normaal uit een hoogte h (m) of uit een plaat (gN) in de stand van het vlak */
const REL = 'vec3 dp1=dFdx(vW),dp2=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz);',
  TERUG = 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);';
function stoffen(uni, tB, tBN) {
  bladM = patch(new T.MeshStandardMaterial({ vertexColors: true, alphaTest: 0.42, side: T.DoubleSide }), {
    key: 'binnenblad',
    snow: '0.',
    envK: '1.',
    uniforms: { tB: { value: tB }, tBN: { value: tBN } },
    vHead: 'attribute vec4 aK; varying vec2 vT; varying vec4 vK;',
    vBegin:
      'vT=uv; vK=aK; if(aK.z>.001){ float f=uTime*.9+position.x*2.3+position.z*3.1+position.y; transformed+=vec3(sin(f),sin(f*1.7+1.)*.5,cos(f*.83))*aK.z*.010; }',
    fHead: 'uniform sampler2D tB,tBN; varying vec2 vT; varying vec4 vK; float gRu;',
    schaduw: 'vK.y>.5||texture2D(tB,vT).a>.40',
    fColor: /* glsl */ `{ gRu=.6; if(vK.y<.5){ vec4 t=texture2D(tB,vT); vec2 mx=dFdx(vT)*2048.,my=dFdy(vT)*2048.; t.a*=1.05+.30*max(0.,.5*log2(max(dot(mx,mx),dot(my,my))+1e-6)-.8); diffuseColor=vec4(diffuseColor.rgb*t.rgb,t.a); gRu=clamp(texture2D(tBN,vT).b*.9+.06,.2,.8); if(!gl_FrontFacing)diffuseColor.rgb*=vec3(.84,.86,.50); }
 else if(vK.y<1.5){ float a=vn(vT*vec2(46.,7.)),b=vn(vT*vec2(110.,21.)+4.),r=smoothstep(.25,.75,a*.65+b*.35); diffuseColor.rgb*=.42+.95*r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.10),.25*smoothstep(.55,.8,vn(vT*9.))); gRu=.86; }
 else if(vK.y<2.5){ diffuseColor.rgb*=.82+.3*vn(vT*vec2(160.,3.)); gRu=.45; }
 else { float a=vn(vW.xz*37.+vW.y*29.)*vn(vW.zy*31.); diffuseColor.rgb*=.4+2.6*a; gRu=.95; }
 diffuseColor.rgb*=.20+.80*vK.x*vK.x; }`,
    fRough: 'roughnessFactor=gRu; metalnessFactor=0.;',
    fNormal: `normal=normalize(vNormal); if(vK.y<.5){ vec2 gN=texture2D(tBN,vT).rg*2.-1.; ${REL} vec2 d1=dFdx(vT),d2=dFdy(vT); vec3 q1=cross(dp2,wn),q0=cross(wn,dp1),tT=q1*d1.x+q0*d2.x,tQ=q1*d1.y+q0*d2.y; float dt=max(dot(tT,tT),dot(tQ,tQ)); if(dt>0.){ float sc=inversesqrt(dt)*(gl_FrontFacing?1.:-1.)*.8; wn=normalize(wn*sqrt(max(.05,1.-dot(gN,gN)))+(tT*gN.x+tQ*gN.y)*sc); ${TERUG} } }`,
    fMat: 'material.specularF90=.4;',
    fAo: 'reflectedLight.indirectSpecular*=vK.x*vK.x; reflectedLight.directSpecular*=vK.x; reflectedLight.indirectDiffuse*=.45+.55*vK.x;',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.2,.5)*lampLight(vW,.5);',
  });
  // soorten: 0 lak, 1 eik (aRM.y = nerfrichting/pi), 2 beton, 3 aarde, 4 geborsteld staal, 5 stof, 6 luipaard, 7 zebra, 8 spiraalbuis (aRM.y = naad), 9 paasei, 10 stro, 11 rubber, 12 rooster, 13 parasol, 14 zand
  spulM = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'inrichting',
    snow: '0.',
    envK: '1.',
    refl: 'smoothstep(.42,.12,gRu)*(.35+.65*gMe)',
    uniforms: { tA: uni.tA },
    vHead: 'attribute vec3 aRM; attribute float aP; varying vec3 vRM,vL,vNL; flat out float vP;',
    vBegin: 'vRM=aRM; vP=aP; vL=position; vNL=normal;',
    fHead: 'varying vec3 vRM,vL,vNL; flat in float vP; uniform sampler2DArray tA; float gRu,gMe,gH; vec3 gB;',
    fColor: /* glsl */ `{ float k=floor(vP+.5); vec3 N=normalize(vNL),P=vL,A=abs(N),c=diffuseColor.rgb; float px=max(length(dFdx(P)),length(dFdy(P))),fijn=smoothstep(.006,.0012,px); gRu=vRM.x; gMe=vRM.y; gH=0.; gB=vec3(0.); vec2 q=A.y>.6?P.xz:A.x>A.z?P.zy:P.xy;
 if(k==1.){ float a=vRM.y*3.14159265,ca=cos(a),sa=sin(a),L=P.x*ca-P.z*sa,D=A.y>.6?P.x*sa+P.z*ca:P.y*.9; if(A.y<=.6&&abs(N.x*ca-N.z*sa)>.8){ L=P.y*.3; D=P.x*sa+P.z*ca; } gMe=0.; float s=D/.062,i=floor(s),f=s-i,r=h11(i*1.7+3.); L+=r*3.7; float st=floor(L/.62+r*5.); r=h21(vec2(i,st)+.5); vec3 h=texture2D(tA,vec3((floor(r*7.99)+.14+.72*f)*.125,L*.62+r*7.,11.)).rgb; float l=lum(h)/.215; c*=vec3(1.02,1.,.97)*mix(1.,l,.85)*(.80+.36*r); float vg=min(f,1.-f)*.062; c*=1.-.34*smoothstep(.0014+px*.5,.0004,vg)*smoothstep(.012,.002,px); gRu=mix(.36,.58,clamp(1.4-l,0.,1.)); gH=(l-1.)*.0005; }
 else if(k==2.){ float l=lum(texture2D(tA,vec3(q*.55+N.xz*.3,8.)).rgb)/.244,f=fbm(q*1.9+N.xz),p=smoothstep(.78,.9,vn(q*74.))*fijn; c*=mix(.80,1.16,f)*mix(1.,l,.9); c=mix(c,c*vec3(.86,.83,.78),smoothstep(.5,.72,vn(q*vec2(2.3,.9)+5.))); c*=1.-.42*p; gRu=.80; gMe=0.; gH=(l-1.)*.0011-p*.0012; }
 else if(k==3.){ vec3 h=texture2D(tA,vec3(P.xz*1.9,5.)).rgb; float l=lum(h)/.155,r=vn(P.xz*31.); c*=(.35+.75*l)*(.6+.7*r); gRu=.92; gMe=0.; gH=l*.004; }
 else if(k==4.){ float b=vn(vec2(q.x*4.,q.y*420.))*.6+vn(vec2(q.x*9.,q.y*900.))*.4; c*=1.+(b-.5)*.22*fijn; gRu+=(b-.5)*.12*fijn; }
 else if(k==5.){ float w=sin(q.x*2600.)*sin(q.y*2600.); c*=(.94+.10*w*smoothstep(.0012,.0003,px))*(.86+.28*vn(q*7.+N.xz*3.)); gRu=.92; gH=(vn(q*vec2(17.,5.)+2.)-.5)*.006; }
 else if(k==6.){ vec2 u=q*27.+N.xz*4.,i=floor(u),f=fract(u); float d=9.,e=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)),o=h22(i+g); float m=length(g+o-f); if(m<d){ d=m; e=h21(i+g); } } float o=smoothstep(.20,.28,d)*smoothstep(.52,.43,d+.12*vn(u*3.)); c=mix(vec3(.62,.60,.58),vec3(.36,.35,.34),smoothstep(.26,.2,d)); c=mix(c,vec3(.018),o); gRu=.6; }
 else if(k==7.){ float s=q.y*72.+6.*vn(q*vec2(9.,5.)+N.xz*2.); float b=smoothstep(-.2,.2,sin(s)+.45*sin(q.x*33.+s*.2)-.1); c=mix(vec3(.02),vec3(.72,.71,.69),b); gRu=.62; }
 else if(k==8.){ float r=abs(fract(vRM.y)-.5)*.14; c*=1.-.40*smoothstep(.010+px,.003,r); c*=1.+.35*smoothstep(.016+px,.010,r)*smoothstep(.004,.010,r); gRu=vRM.x; gMe=.35; gH=smoothstep(.012,.0,r)*.004; }
 else if(k==9.){ float a=atan(N.z,N.x)*.159155,y=vRM.y,b=floor(y*9.),z=fract(y*9.),m=mod(b,3.); vec3 w=vec3(.86,.83,.74); float t=m<.5?smoothstep(.10,.06,abs(z-.5-.28*(abs(fract(a*9.)-.5)*4.-1.))):m<1.5?smoothstep(.26,.22,length(vec2((fract(a*14.)-.5)*1.3,z-.5))):smoothstep(.16,.10,abs(z-.5)); c=mix(c,w,t); c=mix(c,w*.92,smoothstep(.06,.03,min(z,1.-z))*.8); gMe=0.; }
 else if(k==10.){ float s=vn(vec2(q.x*9.+vn(q*6.)*3.,q.y*190.)),t=vn(vec2(q.x*170.,q.y*11.+vn(q*5.)*4.)); c*=.45+.9*max(s,t*.9); gRu=.9; gH=max(s,t)*.006; }
 else if(k==11.){ c*=.86+.3*vn(q*60.); gRu=.9; }
 else if(k==12.){ float r=abs(fract(q.y/.022)-.5)*2.; c*=mix(1.,.12+.88*smoothstep(.35,.75,r),smoothstep(.02,.006,px)); }
 else if(k==13.){ float s=step(.5,fract(atan(N.z,N.x)*1.27324)); c=mix(c,vec3(.80,.78,.72),s); gRu=.85; }
 else if(k==14.){ c*=.82+.30*vn(P.xz*9.)+.16*vn(P.xz*240.)*fijn; gRu=.95; gH=vn(P.xz*8.)*.02; }
 else { c*=.965+.07*vn(q*3.); }
 if(vRM.z>.5)gB+=vColor.rgb*(vRM.z>3.5?(.8+2.*uNight)*(.75+.5*vn(vec2(uTime*1.7,h11(floor(P.x*7.)+floor(P.z*7.)*13.)*90.))):vRM.z>2.5?1.6:vRM.z>1.5?5.:uNight*7.);
 diffuseColor.rgb=c; }`,
    fRough: 'roughnessFactor=clamp(gRu,.05,1.); metalnessFactor=gMe;',
    fNormal: `if(gH!=0.){ ${REL} float hx=dFdx(gH),hy=dFdy(gH); vec3 r1=cross(dp2,wn),r2=cross(wn,dp1); float de=dot(dp1,r1); vec3 g=sign(de)*(hx*r1+hy*r2); float w=length(dp1)+length(dp2); wn=normalize(abs(de)*wn-g*smoothstep(.02,.004,w)); ${TERUG} }`,
    fEmis: 'totalEmissiveRadiance+=gB+diffuseColor.rgb*lampLight(vW,.6);',
  });
}

// ================= herhaalde dingen: dichtbij het fijne model, verder weg het grove
const reeksen = [];
class Reeks {
  /** ding = [x, y, z, richting, maat, kleur, hoogtemaat]; uit = 1 verbergt het */
  constructor(groep, mat, fijn, grof, dingen, { D = 24, R = 100, schaduw = true, spiegel = true } = {}) {
    this.L = dingen;
    this.D = D;
    this.R = R;
    const mk = g => {
      const m = new Veel(g, mat, max(1, dingen.length), { kleur: true });
      m.castShadow = schaduw;
      if (spiegel) inVloer(m);
      groep.add(m);
      return m;
    };
    this.a = mk(fijn);
    this.b = grof ? mk(grof) : null;
    reeksen.push(this);
  }
  kies(x, z) {
    let a = 0,
      b = 0;
    const { D, R } = this;
    for (const q of this.L) {
      if (q.uit) continue;
      const d = hyp(q[0] - x, q[2] - z);
      if (d > R) continue;
      const v = this.b && d > D,
        m = v ? this.b : this.a,
        i = v ? b++ : a++;
      m.zet(i, q[0], q[1], q[2], q[3] || 0, q[4] || 1, (q[4] || 1) * (q[6] || 1));
      const c = q[5] || WIT;
      m.K[i * 3] = c[0];
      m.K[i * 3 + 1] = c[1];
      m.K[i * 3 + 2] = c[2];
    }
    this.a.klaar(a);
    this.b?.klaar(b);
  }
}
const WIT = [1, 1, 1];

// ================= voorgebouwde meubels (voet op y = 0, voorkant +x)
const ZWART = [0.018, 0.019, 0.021],
  ANTR = [0.045, 0.048, 0.053],
  EIK = [0.46, 0.285, 0.135],
  EIK2 = [0.4, 0.235, 0.105],
  GRIJS = [0.3, 0.305, 0.31],
  CHROOM = [0.62, 0.62, 0.61],
  KLEI = [0.335, 0.3, 0.25],
  KLEI2 = [0.42, 0.385, 0.33],
  AARDE = [0.052, 0.04, 0.03],
  WITG = [0.78, 0.77, 0.75];
const V = () => new Vorm(),
  rond = (r, n = 6) => omtrek(r * 2, r * 2, r, n);
/** eiken blad: omtrek O, onderkant y, dikte d */ const eikblad = (g, O, y, d = 0.032, ov = 0, k = EIK, a = 0) =>
  g.verf(k, 0.45, a, 0, 1).wikkel(
    O,
    prof([
      [ov - 0.03, y],
      [ov, y, 0.006],
      [ov, y + d, 0.008],
      [ov - 0.03, y + d],
    ])
  );
const maak = {
  /** betonnen bak: soort 0 recht met ronde onderrand (eetplein), 1 klein recht, 2 breed uitlopend (hal), 3 laag */
  bak(s) {
    const g = V(),
      [r0, r1, h] = [
        [0.5, 0.565, 0.78],
        [0.335, 0.375, 0.62],
        [0.66, 0.5, 0.74],
        [0.4, 0.36, 0.52],
      ][s],
      w = 0.045;
    g.verf(s > 1 ? KLEI2 : KLEI, 0.8, 0, 0, 2).draai(
      0,
      0,
      0,
      [
        [r0 - 0.1, 0],
        [r0 - 0.01, 0, 0.05],
        [r0 + (r1 - r0) * 0.12, h * 0.12, 0.3],
        [r1, h, 0.014],
        [r1 - w, h, 0.014],
        [r1 - w - 0.01, h - 0.13],
      ],
      36,
      4
    );
    g.verf(AARDE, 0.95, 0, 0, 3).wikkel(
      rond(r1 - w - 0.005, 8),
      [
        [-0.3, h - 0.06, 0, 1],
        [0, h - 0.075, 0, 1],
      ].reverse()
    );
    g.grond = h - 0.07;
    g.straal = max(r0, r1);
    return g;
  },
  /** zwarte trommelkruk met eiken zitting */
  trommel(r = 0.205, h = 0.45) {
    const g = V();
    g.verf(ZWART, 0.42, 0.25).draai(
      0,
      0,
      0,
      [
        [r - 0.03, 0],
        [r - 0.012, 0.004, 0.004],
        [r - 0.012, 0.02],
        [r, 0.022, 0.004],
        [r, h - 0.036, 0.006],
        [r - 0.02, h - 0.034],
      ],
      28
    );
    eikblad(g, rond(r - 0.004, 7), h - 0.034, 0.034);
    return g;
  },
  /** hoge kruk: ronde voet, buis, voetsteun */
  kruk() {
    const g = V(),
      h = 0.76;
    g.verf(ZWART, 0.4, 0.3).draai(
      0,
      0,
      0,
      [
        [0.205, 0],
        [0.205, 0.01, 0.005],
        [0.06, 0.018, 0.03],
        [0.026, 0.04, 0.02],
        [0.026, h - 0.05],
      ],
      26
    );
    g.buis(
      [
        [-0.13, 0.3, 0],
        [0.13, 0.3, 0],
      ],
      0.013,
      8
    )
      .buis(
        [
          [0.13, 0.3, -0.1],
          [0.13, 0.3, 0.1],
        ],
        0.013,
        8
      )
      .buis(
        [
          [-0.13, 0.3, -0.1],
          [-0.13, 0.3, 0.1],
        ],
        0.013,
        8
      )
      .draai(
        0,
        0,
        0,
        [
          [0.03, h - 0.06],
          [0.12, h - 0.035, 0.02],
          [0.12, h - 0.03],
        ],
        20
      );
    eikblad(g, rond(0.172, 7), h - 0.032, 0.034);
    return g;
  },
  /** statafel: eiken blad op een zwarte schijf en een beugel */
  statafel(L = 1.5, B = 0.66, h = 1.06) {
    const g = V(),
      O = omtrek(L, B, 0.03, 3);
    eikblad(g, O, h - 0.045, 0.045);
    g.verf(ZWART, 0.4, 0.3)
      .wikkel(
        omtrek(L - 0.06, B - 0.06, 0.02, 2),
        prof([
          [0, h - 0.075],
          [0, h - 0.045],
        ])
      )
      .blok(-L / 2 + 0.2, (h - 0.075) / 2, 0, 0.16, h - 0.075, B - 0.16, 0.012);
    for (const z of [-1, 1]) g.blok(L / 2 - 0.12, (h - 0.075) / 2, z * (B / 2 - 0.1), 0.04, h - 0.075, 0.04, 0.006);
    g.blok(L / 2 - 0.12, 0.02, 0, 0.05, 0.04, B - 0.16, 0.006).blok(0.05, 0.3, 0, L - 0.42, 0.035, 0.035, 0.006);
    return g;
  },
  /** ronde tafelbak om een boom: eiken blad met open hart, zwarte voet, aarde */
  boombak(R1 = 1.12, r = 0.5, h = 0.76) {
    const g = V(),
      s = 48;
    g.verf(ZWART, 0.42, 0.25).draai(
      0,
      0,
      0,
      [
        [r + 0.1, 0],
        [r + 0.1, 0.05, 0.004],
        [r + 0.16, 0.06, 0.01],
        [r + 0.16, h - 0.06],
        [R1 - 0.06, h - 0.055, 0.01],
        [R1 - 0.06, h - 0.042],
      ],
      s
    );
    g.verf(EIK, 0.42, 0, 0, 1).draai(
      0,
      0,
      0,
      [
        [R1 - 0.05, h - 0.042],
        [R1, h - 0.042, 0.01],
        [R1, h, 0.012],
        [r + 0.035, h, 0.006],
        [r + 0.035, h - 0.05],
      ],
      s
    );
    g.verf(ZWART, 0.4, 0.3).draai(
      0,
      0,
      0,
      [
        [r + 0.035, h - 0.05],
        [r + 0.035, h + 0.012, 0.003],
        [r + 0.02, h + 0.012, 0.003],
        [r + 0.02, h - 0.14],
      ],
      s
    );
    g.verf(AARDE, 0.95, 0, 0, 3).wikkel(rond(r + 0.025, 10), [
      [0, h - 0.1, 0, 1],
      [-r * 0.6, h - 0.05, 0, 1],
    ]);
    g.grond = h - 0.07;
    return g;
  },
  /** emaillen hanglamp, bovenkant van de fitting op 0 */
  lamp(k = GRIJS) {
    const g = V(),
      W = [
        [0.035, 0],
        [0.05, -0.012, 0.006],
        [0.052, -0.13, 0.01],
        [0.078, -0.145, 0.01],
        [0.088, -0.2, 0.02],
        [0.3, -0.335, 0.03],
        [0.318, -0.375, 0.006],
      ]
        .map(([r, h, f]) => [r, h, f])
        .reverse();
    g.verf(k, 0.24, 0.12).draai(0, 0, 0, W, 36, 4);
    g.verf([0.8, 0.79, 0.76], 0.5).draai(
      0,
      0,
      0,
      [
        [0.314, -0.374],
        [0.292, -0.335, 0.03],
        [0.085, -0.21, 0.02],
        [0.02, -0.19],
      ]
        .map(q => q)
        .reverse(),
      36,
      3
    );
    g.verf([1, 0.8, 0.5], 0.3, 0, 2).bol(0, -0.262, 0, 0.045, 14, 10);
    g.verf(CHROOM, 0.3, 0.9).draai(
      0,
      0,
      0,
      [
        [0.026, -0.225],
        [0.026, -0.185],
      ],
      12
    );
    return g;
  },
  /** bank: zwart lijf dat naar onder breder wordt, houten zitting */
  bank(L = 2.1, B = 0.52, h = 0.46, uit = 0.05, r = 0.1) {
    const g = V(),
      O = omtrek(L, B, r, 5);
    g.verf(ANTR, 0.5, 0.1).wikkel(
      O,
      prof([
        [uit - 0.04, 0],
        [uit - 0.02, 0.003, 0.003],
        [uit - 0.02, 0.03],
        [uit, 0.034, 0.006],
        [-0.012, h - 0.045, 0.006],
        [-0.03, h - 0.04],
      ])
    );
    eikblad(g, O, h - 0.04, 0.04, -0.004);
    return g;
  },
  /** rond zitblok */
  zitblok(r = 0.5, h = 0.45, uit = 0.05) {
    const g = V(),
      O = rond(r, 9);
    g.verf(ANTR, 0.5, 0.1).wikkel(
      O,
      prof([
        [uit - 0.04, 0],
        [uit - 0.02, 0.003, 0.003],
        [uit - 0.02, 0.03],
        [uit, 0.034, 0.006],
        [-0.012, h - 0.045, 0.006],
        [-0.03, h - 0.04],
      ])
    );
    eikblad(g, O, h - 0.04, 0.04, -0.004);
    return g;
  },
  /** afvalbak met drie vakken */
  prullenbak() {
    const g = V();
    g.verf(ANTR, 0.46, 0.2).wikkel(
      omtrek(1.02, 0.4, 0.05, 4),
      prof([
        [-0.03, 0],
        [-0.03, 0.05],
        [0, 0.055, 0.006],
        [0, 0.94, 0.012],
        [-0.05, 0.95],
      ])
    );
    eikblad(g, omtrek(1.02, 0.4, 0.05, 4), 0.95, 0.03, 0.004);
    for (const [i, k] of [
      [-1, [0.06, 0.19, 0.42]],
      [0, [0.62, 0.2, 0.03]],
      [1, [0.1, 0.1, 0.105]],
    ])
      for (const z of [-1, 1]) {
        g.verf(k, 0.4).blok(i * 0.325, 0.8, z * 0.199, 0.27, 0.17, 0.012, 0.005);
        g.verf([0.006, 0.006, 0.007], 0.9).blok(i * 0.325, 0.8, z * 0.205, 0.2, 0.085, 0.004, 0.002);
        g.verf([0.09, 0.095, 0.1], 0.5, 0.2).blok(i * 0.325, 0.38, z * 0.199, 0.29, 0.6, 0.006, 0.003);
      }
    return g;
  },
  /** koord: paaltje */
  paaltje(kl = CHROOM) {
    const g = V();
    g.verf(kl, 0.16, 0.95).draai(
      0,
      0,
      0,
      [
        [0.165, 0],
        [0.165, 0.014, 0.006],
        [0.1, 0.034, 0.04],
        [0.026, 0.058, 0.02],
        [0.026, 0.9],
        [0.04, 0.905, 0.006],
        [0.04, 0.955, 0.006],
        [0.026, 0.962],
        [0.03, 0.99, 0.012],
        [0, 1.0],
      ],
      24
    );
    return g;
  },
  /** schijnwerper op driepoot */
  schijnwerper() {
    const g = V();
    g.verf(ZWART, 0.5, 0.2);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.5;
      g.buis(
        [
          [cos(a) * 0.42, 0, sin(a) * 0.42],
          [cos(a) * 0.03, 0.82, sin(a) * 0.03],
        ],
        0.012,
        7
      );
    }
    g.buis(
      [
        [0, 0.6, 0],
        [0, 1.22, 0],
      ],
      0.014,
      8
    )
      .buis(
        [
          [0, 1.22, 0],
          [0, 1.24, -0.14],
          [0, 1.4, -0.15],
        ],
        0.01,
        6
      )
      .buis(
        [
          [0, 1.22, 0],
          [0, 1.24, 0.14],
          [0, 1.4, 0.15],
        ],
        0.01,
        6
      );
    const K = [
      [-0.2, 1.44, 0],
      [-0.18, 1.44, 0],
      [0.05, 1.4, 0],
      [0.16, 1.38, 0],
    ];
    g.buis([K[0], K[1]], 0.05, 18, 0.1).buis([K[1], K[2]], 0.1, 18).buis([K[2], K[3]], 0.1, 18, 0.125);
    g.verf([1, 0.93, 0.78], 0.3, 0, 3).buis(
      [
        [0.15, 1.382, 0],
        [0.151, 1.382, 0],
      ],
      0.11,
      18,
      0
    );
    g.verf(ZWART, 0.6, 0.2);
    for (const [y, z, a, b] of [
      [0.14, 0, 0.28, 0.01],
      [-0.14, 0, 0.28, 0.01],
      [0, 0.14, 0.01, 0.28],
      [0, -0.14, 0.01, 0.28],
    ])
      g.at(0.25, 1.36 + y * 1.25, z * 1.25, 0, 0, -0.17).box(0.19, b, a);
    return g;
  },
  /** winkelwagen, voorkant +x; schuift in de volgende */
  kar(k = [0.55, 0.56, 0.57]) {
    const g = V(),
      s = 5;
    g.verf(k, 0.28, 0.9);
    for (const z of [-1, 1]) {
      g.buis(
        [
          [-0.36, 1.02, z * 0.235],
          [-0.34, 0.56, z * 0.235],
          [-0.32, 0.2, z * 0.245],
          [0.36, 0.17, z * 0.18],
        ],
        0.011,
        s
      ).buis(
        [
          [-0.34, 0.56, z * 0.235],
          [0.4, 0.6, z * 0.17],
          [0.42, 0.92, z * 0.175],
          [-0.36, 1.0, z * 0.25],
        ],
        0.007,
        s
      );
      for (let i = 0; i < 9; i++) {
        const t = i / 8,
          x = -0.33 + 0.74 * t,
          zz = z * (0.245 - 0.072 * t);
        g.buis(
          [
            [x, 0.57 + 0.03 * t, zz * 0.96],
            [x, 0.99 - 0.07 * t, zz],
          ],
          0.0032,
          3
        );
      }
      for (let i = 1; i < 4; i++)
        g.buis(
          [
            [-0.35, 0.57 + i * 0.105, z * 0.245],
            [0.41, 0.6 + i * 0.08, z * 0.173],
          ],
          0.0032,
          3
        );
    }
    for (let i = 0; i < 6; i++) {
      const z = -0.19 + i * 0.076;
      g.buis(
        [
          [-0.34, 0.565, z * 1.2],
          [0.4, 0.6, z * 0.88],
          [0.42, 0.92, z * 0.9],
        ],
        0.0032,
        3
      );
    }
    for (let i = 0; i < 4; i++)
      g.buis(
        [
          [-0.15 + i * 0.18, 0.575 + i * 0.007, -0.21 + i * 0.012],
          [-0.15 + i * 0.18, 0.575 + i * 0.007, 0.21 - i * 0.012],
        ],
        0.0032,
        3
      );
    g.verf([0.0, 0.13, 0.42], 0.4).buis(
      [
        [-0.37, 1.03, -0.255],
        [-0.37, 1.03, 0.255],
      ],
      0.017,
      10
    );
    g.verf([0.72, 0.03, 0.03], 0.5).blok(-0.33, 0.8, 0, 0.015, 0.3, 0.36, 0.006);
    for (const [x, z] of [
      [-0.3, -0.24],
      [-0.3, 0.24],
      [0.33, -0.17],
      [0.33, 0.17],
    ]) {
      g.verf([0.02, 0.02, 0.021], 0.8)
        .at(x, 0.062, z, PI / 2)
        .cyl(0.06, 0.06, 0.028, 14);
      g.verf(k, 0.3, 0.9).buis(
        [
          [x, 0.062, z * 1.09],
          [x + 0.02, 0.18, z],
        ],
        0.009,
        5
      );
    }
    return g;
  },
};
const melding = t => ui.toast(t);

// ================= drukwerk en schermen: alles op een vel van 4096 x 2048 (zuinig: de helft)
const VEL = {},
  LEDN = 6,
  AFN = 8;
let velC, velT;
const tx = (g, t, x, y, m, kl, { k = 900, al = 'left', f = 'Overpass', br = 0, rand = 0, rk = '#000' } = {}) => {
  g.textAlign = al;
  g.textBaseline = 'alphabetic';
  const z = s => (g.font = `${f === 'Overpass' ? k : 400} ${s}px "${f}", "Overpass", sans-serif`);
  z(m);
  if (br) {
    const w = g.measureText(t).width;
    if (w > br) z((m * br) / w);
  }
  if (rand) {
    g.lineJoin = 'round';
    g.lineWidth = rand;
    g.strokeStyle = rk;
    g.strokeText(t, x, y);
  }
  g.fillStyle = kl;
  g.fillText(t, x, y);
};
const lg = (g, x0, y0, x1, y1, ...k) => {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    k.forEach((c, i) => q.addColorStop(i / (k.length - 1), c));
    return q;
  },
  rg = (g, x, y, r, ...k) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    k.forEach((c, i) => q.addColorStop(i / (k.length - 1), c));
    return q;
  };
const vk = (g, x, y, w, h, r, kl) => {
    g.fillStyle = kl;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  },
  rondje = (g, x, y, r, kl) => {
    g.fillStyle = kl;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  },
  pad = (g, P, kl, dicht = true) => {
    g.fillStyle = kl;
    g.beginPath();
    P.forEach((q, i) => (q.length > 2 ? g.bezierCurveTo(...q) : i ? g.lineTo(...q) : g.moveTo(...q)));
    if (dicht) g.closePath();
    g.fill();
  },
  streep = (g, P, b, kl) => {
    g.strokeStyle = kl;
    g.lineWidth = b;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    P.forEach((q, i) => (q.length > 2 ? g.bezierCurveTo(...q) : i ? g.lineTo(...q) : g.moveTo(...q)));
    g.stroke();
  };
const stralen = (g, x, y, r, n, kl) => {
    g.fillStyle = kl;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cos(a) * r, y + sin(a) * r);
      g.lineTo(x + cos(a + PI / n) * r, y + sin(a + PI / n) * r);
      g.fill();
    }
  },
  met = (g, x, y, a, s, f) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(s, s);
    f();
    g.restore();
  };
const poppetje = (g, x, y, h, kl) => {
  rondje(g, x, y - h * 0.9, h * 0.1, kl);
  vk(g, x - h * 0.13, y - h * 0.77, h * 0.26, h * 0.42, h * 0.1, kl);
  vk(g, x - h * 0.11, y - h * 0.42, h * 0.095, h * 0.42, h * 0.03, kl);
  vk(g, x + h * 0.015, y - h * 0.42, h * 0.095, h * 0.42, h * 0.03, kl);
};
const kroket = (g, L, D) => {
  const R = rng(5);
  g.save();
  g.beginPath();
  g.roundRect(-L / 2, -D / 2, L, D, D / 2);
  g.fillStyle = lg(g, 0, -D / 2, 0, D / 2, '#e9a24a', '#c06a1c', '#7c3a0c');
  g.fill();
  g.clip();
  for (let i = 0; i < 900; i++) {
    const x = (R() - 0.5) * L,
      y = (R() - 0.5) * D,
      r = 1 + R() * 3.4;
    rondje(g, x, y, r, R() < 0.5 ? 'rgba(255,205,120,.55)' : 'rgba(90,40,8,.40)');
  }
  g.fillStyle = lg(g, 0, -D / 2, 0, 0, 'rgba(255,240,200,.65)', 'rgba(255,240,200,0)');
  g.beginPath();
  g.ellipse(-L * 0.05, -D * 0.27, L * 0.38, D * 0.1, 0, 0, TAU);
  g.fill();
  g.restore();
};
const damp = (g, x, y, h, kl) => {
  for (const [d, s] of [
    [-34, 1],
    [0, -1],
    [34, 1],
  ])
    streep(
      g,
      [
        [x + d, y],
        [x + d + 26 * s, y - h * 0.3, x + d - 26 * s, y - h * 0.6, x + d + 6 * s, y - h],
      ],
      9,
      kl
    );
};
const blaadje = (g, x, y, a, l, kl, n = '#ffffff30') =>
  met(g, x, y, a, 1, () => {
    pad(
      g,
      [
        [0, 0],
        [l * 0.3, -l * 0.34, l * 0.75, -l * 0.3, l, 0],
        [l * 0.75, l * 0.3, l * 0.3, l * 0.34, 0, 0],
      ],
      kl
    );
    streep(
      g,
      [
        [0, 0],
        [l * 0.95, 0],
      ],
      l * 0.025,
      n
    );
    for (let i = 1; i < 6; i++)
      for (const e of [-1, 1])
        streep(
          g,
          [
            [l * i * 0.14, 0],
            [l * (i * 0.14 + 0.13), e * l * 0.17 * sin(i * 0.55)],
          ],
          l * 0.013,
          n
        );
  });
// ---- grote reclames 1024 x 480
const LED = [
  g => {
    g.fillStyle = lg(g, 0, 0, 1024, 480, '#ffc21a', '#f47a00');
    g.fillRect(0, 0, 1024, 480);
    stralen(g, 735, 250, 900, 22, 'rgba(255,255,255,.13)');
    damp(g, 735, 128, 105, 'rgba(255,255,255,.75)');
    met(g, 735, 268, -0.3, 1, () => {
      g.shadowColor = 'rgba(80,30,0,.5)';
      g.shadowBlur = 40;
      g.shadowOffsetY = 24;
      vk(g, -230, -78, 460, 156, 78, '#7c3a0c');
      g.shadowColor = 'transparent';
      kroket(g, 470, 160);
    });
    tx(g, 'DE KROKET', 54, 170, 112, '#fff', { rand: 16, rk: '#5a2300', br: 520 });
    tx(g, 'Nu ook van', 58, 262, 66, '#4a1c00', { k: 800 });
    tx(g, 'binnen warm.', 58, 332, 66, '#4a1c00', { k: 800 });
    rondje(g, 902, 392, 72, '#d3121b');
    tx(g, '€ 2,10', 902, 392, 46, '#fff', { al: 'center' });
    tx(g, 'geen servet: € 2,-', 902, 424, 18, '#ffe', { al: 'center', k: 700, br: 124 });
    tx(g, 'Voorzichtig: het servet is op.', 58, 428, 27, '#6b2c00', { k: 600 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 480, '#071b46', '#11508f');
    g.fillRect(0, 0, 1024, 480);
    for (let i = 0; i < 9; i++) {
      const x = 500 + i * 66,
        y = 470 - i * 46;
      g.fillStyle = lg(g, x, y, x, 480, '#c9d3de', '#5b6b7e');
      g.fillRect(x, y, 70, 480);
      g.fillStyle = '#ffd21f';
      g.fillRect(x, y, 70, 7);
    }
    for (const [i, h, k] of [
      [1, 120, '#ff6a3d'],
      [3, 132, '#35d0ba'],
      [4, 118, '#ffd21f'],
      [6, 128, '#ff4f7b'],
    ])
      poppetje(g, 535 + i * 66, 470 - i * 46, h, k);
    streep(
      g,
      [
        [470, 392],
        [1024, 6],
      ],
      13,
      'rgba(255,255,255,.85)'
    );
    tx(g, 'DE ROLTRAP', 50, 128, 92, '#fff', { br: 470 });
    tx(g, 'BESTAAT 50 JAAR', 50, 200, 58, '#ffd21f', { br: 440 });
    tx(g, 'Vier het mee.', 50, 314, 42, '#fff', { k: 700 });
    tx(g, 'Blijf vooral staan.', 50, 366, 42, '#fff', { k: 700, br: 370 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 1024, 480, '#1b0b3a', '#4b1d78');
    g.fillRect(0, 0, 1024, 480);
    const R = rng(9);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 9; i++) {
        const x = 420 + i * 88 - r * 26,
          y = 330 + r * 62,
          k = ['#7f8ba0', '#59657a', '#a3aab5', '#3f4a5e'][floor(R() * 4)],
          w = 74;
        vk(g, x, y - 22, w, 22, 6, k);
        pad(
          g,
          [
            [x + 12, y - 21],
            [x + 22, y - 38],
            [x + 52, y - 38],
            [x + 63, y - 21],
          ],
          k
        );
        vk(g, x + 25, y - 35, 24, 12, 2, '#1c2433');
        rondje(g, x + 17, y, 7, '#0a0a0f');
        rondje(g, x + 58, y, 7, '#0a0a0f');
      }
    vk(g, 800, 44, 168, 168, 26, '#0b63c4');
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(812, 56, 144, 144, 18);
    g.stroke();
    tx(g, 'P?', 884, 176, 124, '#fff', { al: 'center' });
    tx(g, 'WAAR STOND', 50, 118, 92, '#fff', { br: 700 });
    tx(g, 'DE AUTO?', 50, 206, 92, '#ffd21f', { br: 700 });
    tx(g, 'Geen zorgen.', 50, 326, 38, '#fff', { k: 600 });
    tx(g, 'Het tarief weet', 50, 374, 38, '#fff', { k: 600 });
    tx(g, 'het nog precies.', 50, 422, 38, '#fff', { k: 600 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 1024, 480, '#d9f2c4', '#7cc46a');
    g.fillRect(0, 0, 1024, 480);
    const R = rng(4);
    for (let i = 0; i < 26; i++)
      blaadje(
        g,
        760 + R() * 300,
        60 + R() * 420,
        -2.6 + R() * 2.4,
        120 + R() * 110,
        ['#1f6b35', '#2f8a3f', '#4aa84b', '#176035'][i % 4]
      );
    pad(
      g,
      [
        [800, 360],
        [980, 360],
        [956, 480],
        [824, 480],
      ],
      '#c8623a'
    );
    vk(g, 788, 340, 204, 30, 8, '#d97449');
    tx(g, 'GEZOCHT', 50, 122, 96, '#0f3d20');
    tx(g, 'plantenverzorger (m/v/x)', 54, 184, 44, '#0f3d20', { k: 700, br: 640 });
    tx(g, 'Je geeft elke dag water, praat', 54, 290, 32, '#184d29', { k: 600 });
    tx(g, 'met de ficus en merkt niet dat', 54, 334, 32, '#184d29', { k: 600 });
    tx(g, 'hij van plastic is.', 54, 378, 32, '#184d29', { k: 600 });
    vk(g, 54, 404, 300, 50, 25, '#0f3d20');
    tx(g, 'Solliciteer bij de boom', 204, 438, 24, '#fff', { al: 'center', k: 700 });
  },
  g => {
    g.fillStyle = '#e5173f';
    g.fillRect(0, 0, 1024, 480);
    g.fillStyle = 'rgba(255,255,255,.10)';
    for (let i = -4; i < 14; i++)
      pad(
        g,
        [
          [i * 110, 0],
          [i * 110 + 55, 0],
          [i * 110 + 295, 480],
          [i * 110 + 240, 480],
        ],
        'rgba(255,255,255,.09)'
      );
    const T1 = '#f4efe6';
    g.shadowColor = 'rgba(60,0,10,.45)';
    g.shadowBlur = 30;
    g.shadowOffsetY = 14;
    pad(
      g,
      [
        [650, 110],
        [715, 78],
        [752, 108, 800, 108, 838, 78],
        [905, 110],
        [905, 420],
        [650, 420],
      ],
      T1
    );
    pad(
      g,
      [
        [650, 110],
        [560, 300],
        [618, 330],
        [668, 220],
      ],
      '#ffd21f'
    );
    pad(
      g,
      [
        [905, 110],
        [990, 300],
        [934, 330],
        [890, 220],
      ],
      T1
    );
    g.shadowColor = 'transparent';
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#c9bfae';
      g.fillRect(655, 230 + i * 42, 246, 10);
    }
    g.save();
    g.setLineDash([14, 10]);
    streep(
      g,
      [
        [660, 116],
        [672, 224],
      ],
      5,
      '#7a0018'
    );
    g.restore();
    tx(g, '70%', 46, 214, 226, '#fff', { br: 480 });
    tx(g, 'KORTING', 52, 296, 76, '#ffd21f');
    tx(g, 'op de linkermouw', 52, 356, 46, '#fff', { k: 800, br: 470 });
    tx(g, 'De rest van de trui kost gewoon geld.', 52, 424, 26, '#ffe3e8', { k: 600 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 480, '#6fd0f5', '#d8f5ff', '#ffe9b8');
    g.fillRect(0, 0, 1024, 480);
    rondje(g, 850, 96, 58, '#fff3a8');
    g.fillStyle = lg(g, 0, 250, 0, 360, '#0d7fb5', '#38c3d2');
    g.fillRect(0, 250, 1024, 130);
    for (let i = 0; i < 26; i++)
      streep(
        g,
        [
          [i * 43 - 20 + (i % 3) * 9, 268 + ((i * 37) % 96)],
          [i * 43 + 14, 266 + ((i * 37) % 96)],
        ],
        4,
        'rgba(255,255,255,.55)'
      );
    pad(
      g,
      [
        [0, 372],
        [300, 340, 620, 410, 1024, 352],
        [1024, 480],
        [0, 480],
      ],
      '#f0cf8a'
    );
    pad(
      g,
      [
        [560, 256],
        [560, 176],
        [600, 120, 700, 120, 740, 176],
        [740, 256],
      ],
      '#eef3f6'
    );
    for (let i = 0; i < 6; i++)
      streep(
        g,
        [
          [560 + i * 36, 254],
          [650, 130],
        ],
        3,
        '#9fb2be'
      );
    vk(g, 545, 246, 210, 14, 4, '#8aa0ad');
    met(g, 850, 400, 0.12, 1, () => {
      streep(
        g,
        [
          [0, 60],
          [0, -110],
        ],
        8,
        '#fff'
      );
      for (let i = 0; i < 6; i++)
        pad(
          g,
          [
            [0, -120],
            [-120 + i * 40, -52],
            [-80 + i * 40, -52],
          ],
          i % 2 ? '#fff' : '#e5173f'
        );
    });
    tx(g, 'NIEUWEGEIN', 48, 110, 92, '#0b3e66', { br: 640 });
    tx(g, 'aan Zee', 52, 196, 86, '#e5173f', { f: 'Caveat Brush' });
    tx(g, 'Opening: 2099. Neem alvast een handdoek mee.', 48, 448, 30, '#5b3d10', { k: 700 });
  },
];
// ---- affiches 384 x 672
const AFF = [
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 672, '#0fb5a6', '#d7fff2');
    g.fillRect(0, 0, 384, 672);
    tx(g, 'IJSKOFFIE', 192, 92, 74, '#fff', { al: 'center', br: 340 });
    tx(g, 'met echte koffie', 192, 134, 40, '#063f3a', { al: 'center', f: 'Caveat Brush' });
    pad(
      g,
      [
        [96, 210],
        [288, 210],
        [262, 560],
        [122, 560],
      ],
      'rgba(255,255,255,.35)'
    );
    g.save();
    g.beginPath();
    g.moveTo(102, 262);
    g.lineTo(282, 262);
    g.lineTo(258, 550);
    g.lineTo(126, 550);
    g.clip();
    g.fillStyle = lg(g, 0, 262, 0, 550, '#f7e6cc', '#b06a2c', '#4a2209');
    g.fillRect(90, 250, 210, 310);
    for (const [x, y, a] of [
      [130, 280, 0.3],
      [196, 270, -0.2],
      [160, 340, 0.8],
      [226, 350, 0.1],
      [140, 400, -0.4],
    ])
      met(g, x, y, a, 1, () => {
        vk(g, 0, 0, 52, 52, 9, 'rgba(255,255,255,.55)');
        vk(g, 6, 6, 40, 16, 6, 'rgba(255,255,255,.6)');
      });
    g.restore();
    streep(
      g,
      [
        [236, 150],
        [206, 420],
      ],
      15,
      '#e5173f'
    );
    streep(
      g,
      [
        [236, 150],
        [206, 420],
      ],
      4,
      '#ff9aae'
    );
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(96, 210);
    g.lineTo(122, 560);
    g.lineTo(262, 560);
    g.lineTo(288, 210);
    g.stroke();
    tx(g, '€ 4,95', 192, 626, 54, '#063f3a', { al: 'center' });
    tx(g, 'ijs apart', 192, 654, 22, '#063f3a', { al: 'center', k: 600 });
  },
  g => {
    g.fillStyle = '#ffd21f';
    g.fillRect(0, 0, 384, 672);
    stralen(g, 192, 380, 600, 18, 'rgba(255,255,255,.22)');
    tx(g, 'SOKKEN', 192, 100, 88, '#1b1b1b', { al: 'center', br: 340 });
    tx(g, 'nu ook per stuk', 192, 146, 40, '#e5173f', { al: 'center', f: 'Caveat Brush' });
    met(g, 176, 200, 0.08, 1.12, () => {
      const S = [
        [0, 0],
        [104, 0],
        [104, 178],
        [108, 214, 190, 216, 188, 262],
        [184, 304, 90, 300, 40, 272],
        [2, 246, 0, 200, 0, 170],
      ];
      g.shadowColor = 'rgba(90,60,0,.4)';
      g.shadowBlur = 24;
      g.shadowOffsetY = 12;
      pad(g, S, '#1c56b8');
      g.shadowColor = 'transparent';
      g.save();
      g.beginPath();
      S.forEach((q, i) => (q.length > 2 ? g.bezierCurveTo(...q) : i ? g.lineTo(...q) : g.moveTo(...q)));
      g.clip();
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? '#fff' : '#e5173f';
        g.fillRect(-10, 46 + i * 22, 220, 11);
      }
      rondje(g, 24, 252, 42, '#ffd21f');
      rondje(g, 182, 262, 34, '#ffd21f');
      g.fillStyle = '#143f8a';
      g.fillRect(0, 0, 110, 30);
      g.restore();
    });
    tx(g, 'Die andere raakt', 192, 584, 34, '#1b1b1b', { al: 'center', k: 800 });
    tx(g, 'u toch kwijt.', 192, 624, 34, '#1b1b1b', { al: 'center', k: 800 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 672, '#22262d', '#4a4f57', '#2b2d31');
    g.fillRect(0, 0, 384, 672);
    vk(g, 92, 26, 200, 14, 5, '#f6fbff');
    g.fillStyle = lg(g, 0, 40, 0, 430, 'rgba(230,245,255,.55)', 'rgba(230,245,255,0)');
    g.beginPath();
    g.moveTo(96, 40);
    g.lineTo(288, 40);
    g.lineTo(380, 430);
    g.lineTo(4, 430);
    g.fill();
    tx(g, 'ZONVAKANTIE', 192, 118, 60, '#fff', { al: 'center', br: 344 });
    tx(g, 'in de kelder', 192, 164, 46, '#ffd21f', { al: 'center', f: 'Caveat Brush' });
    g.fillStyle = '#5c5f63';
    g.fillRect(0, 430, 384, 242);
    met(g, 206, 398, 0, 1, () => {
      streep(
        g,
        [
          [-120, 40],
          [40, 40],
          [104, -34],
        ],
        12,
        '#ff7a3d'
      );
      for (let i = 0; i < 8; i++)
        streep(
          g,
          [
            [-116 + i * 20, 34],
            [-116 + i * 20, 46],
          ],
          3,
          '#fff'
        );
      streep(
        g,
        [
          [-90, 42],
          [-104, 84],
        ],
        8,
        '#c9ccd0'
      );
      streep(
        g,
        [
          [30, 42],
          [44, 84],
        ],
        8,
        '#c9ccd0'
      );
      rondje(g, 78, -30, 20, '#f0bd95');
      vk(g, 62, -38, 34, 9, 4, '#101114');
      streep(
        g,
        [
          [54, 4],
          [-20, 26],
          [-96, 26],
        ],
        17,
        '#f0bd95'
      );
      streep(
        g,
        [
          [46, 8],
          [0, 26],
        ],
        20,
        '#1c86c9'
      );
    });
    streep(
      g,
      [
        [78, 480],
        [76, 300],
      ],
      11,
      '#7c5a34'
    );
    for (let i = 0; i < 7; i++) blaadje(g, 76, 300, -2.9 + i * 0.46, 78, '#2f8a3f');
    tx(g, '8 dagen verdieping -1', 192, 566, 31, '#fff', { al: 'center', k: 700, br: 340 });
    tx(g, 'Gegarandeerd niet verbrand', 192, 604, 25, '#d9dde2', { al: 'center', k: 600, br: 340 });
    tx(g, 'v.a. € 9,99', 192, 652, 40, '#ffd21f', { al: 'center' });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 672, '#5a2bd6', '#c04cf0');
    g.fillRect(0, 0, 384, 672);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = '#fff';
      g.lineWidth = 22;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(192, 300, 52 + i * 48, -2.25, -0.89);
      g.stroke();
    }
    pad(
      g,
      [
        [142, 430],
        [242, 430],
        [228, 520],
        [156, 520],
      ],
      '#f4efe6'
    );
    streep(
      g,
      [
        [192, 432],
        [192, 320],
      ],
      9,
      '#6b4a26'
    );
    for (let i = 0; i < 13; i++)
      blaadje(g, 192, 372 - (i % 4) * 18, -3.0 + i * 0.25, 72, i % 2 ? '#2fae57' : '#5fd36a');
    tx(g, 'GRATIS WIFI', 192, 96, 66, '#fff', { al: 'center', br: 340 });
    tx(g, 'Wachtwoord:', 192, 582, 30, '#fff', { al: 'center', k: 600 });
    tx(g, 'vraag het de ficus', 192, 630, 44, '#ffe95a', { al: 'center', f: 'Caveat Brush' });
  },
  g => {
    g.fillStyle = '#f3b301';
    g.fillRect(0, 0, 384, 672);
    g.fillStyle = '#7a2b0c';
    g.fillRect(0, 520, 384, 152);
    tx(g, 'MOSTERD', 192, 110, 84, '#7a2b0c', { al: 'center', br: 344 });
    g.shadowColor = 'rgba(90,40,0,.4)';
    g.shadowBlur = 26;
    g.shadowOffsetY = 14;
    vk(g, 106, 224, 172, 306, 26, '#ffe07a');
    g.shadowColor = 'transparent';
    g.fillStyle = lg(g, 106, 0, 278, 0, 'rgba(255,255,255,.5)', 'rgba(255,255,255,0)', 'rgba(120,70,0,.35)');
    g.beginPath();
    g.roundRect(106, 224, 172, 306, 26);
    g.fill();
    vk(g, 96, 178, 192, 58, 12, '#c4161c');
    vk(g, 106, 300, 172, 150, 4, '#fffaf0');
    tx(g, 'GROF', 192, 362, 46, '#7a2b0c', { al: 'center' });
    tx(g, 'net als de baas', 192, 402, 25, '#7a2b0c', { al: 'center', f: 'Caveat Brush' });
    tx(g, 'Ook voor na', 192, 584, 40, '#ffe07a', { al: 'center', k: 800 });
    tx(g, 'de maaltijd.', 192, 630, 40, '#ffe07a', { al: 'center', k: 800 });
  },
  g => {
    g.fillStyle = lg(g, 0, 0, 0, 672, '#bfe3f7', '#fdf3df');
    g.fillRect(0, 0, 384, 672);
    g.fillStyle = '#d9c7a3';
    g.fillRect(0, 498, 384, 174);
    tx(g, 'OPA KWIJT?', 192, 104, 70, '#12395c', { al: 'center', br: 344 });
    vk(g, 40, 402, 304, 20, 5, '#a8713a');
    vk(g, 40, 352, 304, 16, 5, '#a8713a');
    vk(g, 40, 322, 304, 16, 5, '#a8713a');
    for (const x of [66, 306]) vk(g, x, 318, 13, 186, 4, '#23272d');
    pad(
      g,
      [
        [150, 398],
        [118, 396],
        [120, 372, 262, 372, 266, 396],
        [238, 398],
      ],
      '#4a4236'
    );
    pad(
      g,
      [
        [152, 384],
        [154, 326, 232, 326, 236, 384],
      ],
      '#5d5344'
    );
    streep(
      g,
      [
        [152, 381],
        [236, 381],
      ],
      9,
      '#2c261e'
    );
    streep(
      g,
      [
        [286, 500],
        [286, 330],
        [286, 300, 322, 300, 322, 328],
      ],
      9,
      '#6b4422'
    );
    tx(g, 'Kijk eerst bij', 192, 576, 36, '#12395c', { al: 'center', k: 800 });
    tx(g, 'de bankjes.', 192, 618, 36, '#12395c', { al: 'center', k: 800 });
    tx(g, 'Oma staat bij de sale.', 192, 652, 21, '#5b4a2a', { al: 'center', k: 600 });
  },
  g => {
    g.fillStyle = '#101113';
    g.fillRect(0, 0, 384, 672);
    g.fillStyle = lg(g, 0, 0, 384, 672, 'rgba(255,79,123,.45)', 'rgba(20,20,30,0)', 'rgba(53,208,186,.35)');
    g.fillRect(0, 0, 384, 672);
    met(g, 192, 330, 0.5, 1.25, () => {
      for (const e of [1, -1]) {
        met(g, 0, 0, e * 0.3, 1, () => {
          pad(
            g,
            [
              [-9, 20],
              [-3, -170],
              [6, -170],
              [9, 20],
            ],
            '#e8ecef'
          );
          g.strokeStyle = e > 0 ? '#ff4f7b' : '#35d0ba';
          g.lineWidth = 13;
          g.beginPath();
          g.ellipse(e * -8, 72, 25, 36, 0, 0, TAU);
          g.stroke();
          streep(
            g,
            [
              [0, 14],
              [e * -2, 40],
            ],
            14,
            e > 0 ? '#ff4f7b' : '#35d0ba'
          );
        });
      }
      rondje(g, 0, 0, 6, '#555');
    });
    tx(g, 'KNIPPEN', 192, 92, 78, '#fff', { al: 'center', br: 344 });
    tx(g, 'zonder praten', 192, 138, 46, '#ffd21f', { al: 'center', f: 'Caveat Brush' });
    tx(g, '€ 5 extra', 192, 604, 58, '#fff', { al: 'center' });
    tx(g, 'Wij snappen het.', 192, 644, 26, '#cfd4da', { al: 'center', k: 600 });
  },
  g => {
    g.fillStyle = '#f5f2ec';
    g.fillRect(0, 0, 384, 672);
    vk(g, 28, 28, 328, 616, 10, '#1746c7');
    tx(g, 'DIT', 52, 176, 142, '#fff');
    tx(g, 'SCHERM', 52, 262, 92, '#fff', { br: 280 });
    tx(g, 'IS TE HUUR', 52, 326, 62, '#ffd21f', { br: 280 });
    tx(g, 'Bereik 40.000 mensen', 52, 420, 27, '#fff', { k: 700, br: 280 });
    tx(g, 'die eigenlijk zochten', 52, 456, 27, '#fff', { k: 700, br: 280 });
    tx(g, 'waar de wc is.', 52, 492, 27, '#fff', { k: 700, br: 280 });
    streep(
      g,
      [
        [200, 590],
        [306, 590],
      ],
      13,
      '#ffd21f'
    );
    streep(
      g,
      [
        [276, 560],
        [308, 590],
        [276, 620],
      ],
      13,
      '#ffd21f'
    );
    tx(g, 'wc', 52, 612, 64, '#fff', { f: 'Caveat Brush' });
  },
];
// ---- borden: witte logo's, pijlen, tekentjes en woorden op zwart
const WT = '#f4f4f2',
  PIJL = { op: 0, rechts: PI / 2, neer: PI, links: -PI / 2, ro: PI / 4, lo: -PI / 4 };
const pijl = (g, a) =>
  met(g, 48, 48, a, 1, () => {
    streep(
      g,
      [
        [0, 34],
        [0, -34],
      ],
      9,
      WT
    );
    streep(
      g,
      [
        [-25, -9],
        [0, -34],
        [25, -9],
      ],
      9,
      WT
    );
  });
const vrouw = (g, x, y, h, k) => {
  rondje(g, x, y - h * 0.9, h * 0.1, k);
  pad(
    g,
    [
      [x - h * 0.07, y - h * 0.77],
      [x + h * 0.07, y - h * 0.77],
      [x + h * 0.2, y - h * 0.28],
      [x - h * 0.2, y - h * 0.28],
    ],
    k
  );
  vk(g, x - h * 0.085, y - h * 0.3, h * 0.07, h * 0.3, 2, k);
  vk(g, x + h * 0.015, y - h * 0.3, h * 0.07, h * 0.3, 2, k);
};
const PIC = {
  wc: g => {
    vrouw(g, 31, 80, 62, WT);
    poppetje(g, 66, 80, 62, WT);
  },
  rolstoel: g => {
    rondje(g, 42, 20, 7, WT);
    streep(
      g,
      [
        [42, 32],
        [44, 54],
        [62, 54],
        [70, 74],
      ],
      7,
      WT
    );
    g.strokeStyle = WT;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(43, 62, 20, 0.3, 3.9);
    g.stroke();
  },
  baby: g => {
    rondje(g, 48, 30, 12, WT);
    streep(
      g,
      [
        [48, 48],
        [48, 62],
      ],
      16,
      WT
    );
    streep(
      g,
      [
        [42, 48],
        [26, 40],
      ],
      7,
      WT
    );
    streep(
      g,
      [
        [54, 48],
        [70, 40],
      ],
      7,
      WT
    );
    streep(
      g,
      [
        [44, 66],
        [34, 80],
      ],
      8,
      WT
    );
    streep(
      g,
      [
        [52, 66],
        [62, 80],
      ],
      8,
      WT
    );
  },
  fiets: g => {
    g.strokeStyle = WT;
    g.lineWidth = 5;
    for (const x of [26, 70]) {
      g.beginPath();
      g.arc(x, 60, 14, 0, TAU);
      g.stroke();
    }
    streep(
      g,
      [
        [26, 60],
        [40, 38],
        [62, 38],
        [48, 60],
        [26, 60],
      ],
      4.5,
      WT
    );
    streep(
      g,
      [
        [48, 60],
        [37, 31],
        [31, 31],
      ],
      4.5,
      WT
    );
    streep(
      g,
      [
        [70, 60],
        [60, 30],
        [68, 28],
      ],
      4.5,
      WT
    );
  },
  eten: g => {
    streep(
      g,
      [
        [36, 50],
        [36, 80],
      ],
      7,
      WT
    );
    for (const x of [28, 36, 44])
      streep(
        g,
        [
          [x, 18],
          [x, 40],
        ],
        4,
        WT
      );
    streep(
      g,
      [
        [28, 40],
        [31, 49],
        [41, 49],
        [44, 40],
      ],
      5,
      WT
    );
    streep(
      g,
      [
        [62, 80],
        [62, 20],
      ],
      6,
      WT
    );
    pad(
      g,
      [
        [62, 18],
        [76, 26, 74, 48, 62, 52],
      ],
      WT
    );
  },
  koffie: g => {
    pad(
      g,
      [
        [24, 42],
        [64, 42],
        [62, 68, 56, 74, 44, 74],
        [32, 74, 26, 68, 24, 42],
      ],
      WT
    );
    g.strokeStyle = WT;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(66, 53, 8, -1.5, 1.6);
    g.stroke();
    for (const x of [36, 50])
      streep(
        g,
        [
          [x, 34],
          [x + 6, 28, x - 6, 24, x, 17],
        ],
        4,
        WT
      );
    streep(
      g,
      [
        [20, 82],
        [70, 82],
      ],
      5,
      WT
    );
  },
  lift: g => {
    g.strokeStyle = WT;
    g.lineWidth = 4;
    g.strokeRect(22, 18, 52, 60);
    poppetje(g, 48, 74, 40, WT);
    pad(
      g,
      [
        [34, 32],
        [40, 24],
        [46, 32],
      ],
      WT
    );
    pad(
      g,
      [
        [50, 25],
        [62, 25],
        [56, 33],
      ],
      WT
    );
  },
  roltrap: g => {
    streep(
      g,
      [
        [18, 76],
        [32, 76],
        [66, 40],
        [80, 40],
      ],
      8,
      WT
    );
    poppetje(g, 47, 54, 38, WT);
  },
  geld: g => {
    vk(g, 18, 32, 60, 36, 5, WT);
    rondje(g, 48, 50, 11, '#0a0a0b');
    tx(g, '€', 48, 57, 20, WT, { al: 'center' });
  },
  cadeau: g => {
    vk(g, 22, 44, 52, 34, 3, WT);
    vk(g, 18, 32, 60, 11, 2, WT);
    g.fillStyle = '#0a0a0b';
    g.fillRect(45, 32, 6, 46);
    streep(
      g,
      [
        [48, 31],
        [32, 12, 26, 30, 48, 31],
      ],
      5,
      WT
    );
    streep(
      g,
      [
        [48, 31],
        [64, 12, 70, 30, 48, 31],
      ],
      5,
      WT
    );
  },
  tram: g => {
    vk(g, 28, 18, 40, 50, 9, WT);
    vk(g, 34, 26, 28, 18, 3, '#0a0a0b');
    rondje(g, 38, 56, 4, '#0a0a0b');
    rondje(g, 58, 56, 4, '#0a0a0b');
    streep(
      g,
      [
        [34, 72],
        [24, 82],
      ],
      5,
      WT
    );
    streep(
      g,
      [
        [62, 72],
        [72, 82],
      ],
      5,
      WT
    );
  },
  uit: g => {
    g.strokeStyle = WT;
    g.lineWidth = 5;
    g.strokeRect(46, 18, 30, 60);
    streep(
      g,
      [
        [14, 48],
        [54, 48],
      ],
      6,
      WT
    );
    streep(
      g,
      [
        [42, 36],
        [55, 48],
        [42, 60],
      ],
      6,
      WT
    );
  },
  info: g => {
    tx(g, 'i', 48, 74, 78, WT, { al: 'center' });
  },
};
const P_ = (t, k) => g => {
  vk(g, 0, 0, 128, 96, 0, '#0a0a0b');
  vk(g, 3, 5, 86, 86, 8, '#1c4fb4');
  tx(g, t, 46, 69, 56, '#fff', { al: 'center', br: 76 });
  vk(g, 95, 5, 26, 86, 4, k);
};
/** logo in wit: donkere delen van een logo met licht en donker, anders de hele vorm */
function witLogo(g, id, w, h) {
  const im = logoVel().image,
    [a, b, c, d] = plek(id),
    W = im.width,
    H = im.height,
    r = ratio(id),
    hh = Math.min(h, w / r),
    ww = hh * r,
    C = new OffscreenCanvas(Math.ceil(ww), Math.ceil(hh)),
    q = C.getContext('2d', { willReadFrequently: true });
  q.imageSmoothingQuality = 'high';
  q.drawImage(im, a * W, b * H, (c - a) * W, (d - b) * H, 0, 0, C.width, C.height);
  const D = q.getImageData(0, 0, C.width, C.height),
    p = D.data;
  let licht = 0,
    al = 0;
  const L = i => (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
  for (let i = 0; i < p.length; i += 4)
    if (p[i + 3] > 128) {
      al++;
      if (L(i) > 0.72) licht++;
    }
  const f = licht / (al || 1),
    soort = /^(dirk|intertoys|wibra|jumbo|lidl)$/.test(id) ? 2 : f > 0.04 && f < 0.9 ? 1 : 0;
  for (let i = 0; i < p.length; i += 4) {
    const l = L(i),
      m = soort === 1 ? 1 - clamp((l - 0.5) / 0.3, 0, 1) : soort === 2 ? clamp((l - 0.42) / 0.22, 0, 1) : 1;
    p[i + 3] *= m;
    p[i] = p[i + 1] = p[i + 2] = 244;
  }
  q.putImageData(D, 0, 0);
  g.drawImage(C, 0, 0, C.width, C.height, (w - ww) / 2, (h - hh) / 2, ww, hh);
}
/** plattegrond uit de echte omtrekken; hier = [x, z] van het bord */
function kaart(g, w, h, hier) {
  g.fillStyle = lg(g, 0, 0, w, h, '#1e6fa8', '#15507f');
  g.fillRect(0, 0, w, h);
  const x0 = -326,
    x1 = -58,
    z0 = -199,
    z1 = -66,
    s = min((w - 40) / (x1 - x0), (h - 118) / (z1 - z0)),
    X = x => 20 + (x - x0) * s,
    Z = z => 92 + (z - z0) * s,
    H = new Set(['gang', 'noord', 'eten', 'ah', 'west']);
  tx(g, 'cityplaza', 24, 62, 54, '#fff', { k: 800 });
  tx(g, 'begane grond', 290, 60, 24, '#cfe6f7', { k: 600 });
  const kl = ['#f5b22d', '#e8604c', '#63b77a', '#c987c9', '#7fc4d8', '#f0d58a'];
  for (const p of WK.puien) {
    const [nr, merk, stijl, ax, az, bx, bz, nx, nz, dd, W, o, vd, naam, srt, top, y] = p;
    if (!H.has(stijl) || abs(y - FL) > 0.3) continue;
    const D = min(dd || 12, 17);
    pad(
      g,
      [
        [X(ax), Z(az)],
        [X(bx), Z(bz)],
        [X(bx - nx * D), Z(bz - nz * D)],
        [X(ax - nx * D), Z(az - nz * D)],
      ],
      kl[(nr * 7) % 6]
    );
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1.4;
    g.stroke();
  }
  for (const k of ['passage', 'noord', 'link', 'kop', 'ah'])
    if (WK.gangen[k])
      pad(
        g,
        WK.gangen[k][0].map(q => [X(q[0]), Z(q[1])]),
        '#fbf6ea'
      );
  rondje(g, X(KX), Z(KZ - 4), 13 * s, '#fbf6ea');
  vk(g, X(-186), Z(-119.7), 3.6 * s, 5.7 * s, 1, '#8b97a3');
  for (const p of WK.puien) {
    const [nr, merk, stijl, ax, az, bx, bz, nx, nz, dd, W, o, vd, naam, srt, top, y] = p;
    if (!H.has(stijl) || abs(y - FL) > 0.3 || hyp(bx - ax, bz - az) < 9) continue;
    const x = X((ax + bx) / 2 - nx * 6),
      z = Z((az + bz) / 2 - nz * 6);
    met(g, x, z, abs(nx) > 0.7 ? 0 : -PI / 2, 1, () =>
      tx(g, naam || merk, 0, 4, 11.5, '#1a2733', { al: 'center', k: 700, br: 17 * s - 6 })
    );
  }
  const [hx, hz] = [X(hier[0]), Z(hier[1])];
  pad(
    g,
    [
      [hx, hz],
      [hx - 22, hz - 30, hx - 18, hz - 52, hx, hz - 52],
      [hx + 18, hz - 52, hx + 22, hz - 30, hx, hz],
    ],
    '#e5122a'
  );
  rondje(g, hx, hz - 34, 8, '#fff');
  vk(g, hx + 20, hz - 66, 178, 34, 6, '#e5122a');
  tx(g, 'U bent hier. Nog steeds.', hx + 29, hz - 43, 15, '#fff', { k: 700, br: 162 });
  tx(g, 'Verdwaald? Loop een rondje, dan komt u vanzelf weer langs dit bord.', 24, h - 16, 19, '#fff', {
    k: 600,
    br: w - 48,
  });
}
const LOSSE = {
  kaart1: [860, 540, (g, w, h) => kaart(g, w, h, [-164.6, -107])],
  kaart2: [860, 540, (g, w, h) => kaart(g, w, h, [-184.6, -180])],
  pin: [
    230,
    400,
    g => {
      g.fillStyle = '#ffd200';
      g.fillRect(0, 0, 230, 400);
      tx(g, 'geinomaat', 115, 46, 40, '#101010', { al: 'center', k: 800, br: 200 });
      vk(g, 22, 66, 124, 92, 6, '#15191f');
      vk(g, 29, 73, 110, 78, 3, lg(g, 0, 73, 0, 151, '#2a7fd0', '#12487f'));
      tx(g, 'Hoeveel denkt u', 84, 98, 12.5, '#fff', { al: 'center', k: 700 });
      tx(g, 'zelf dat u heeft?', 84, 115, 12.5, '#fff', { al: 'center', k: 700 });
      vk(g, 36, 124, 44, 18, 3, '#ffd200');
      vk(g, 88, 124, 44, 18, 3, '#fff');
      tx(g, 'te veel', 58, 137, 10, '#111', { al: 'center', k: 700 });
      tx(g, 'te weinig', 110, 137, 10, '#111', { al: 'center', k: 700, br: 40 });
      vk(g, 158, 70, 52, 30, 4, '#17c37b');
      vk(g, 164, 82, 40, 5, 2, '#06321f');
      tx(g, 'pas hier', 184, 114, 11, '#101010', { al: 'center', k: 700 });
      vk(g, 158, 124, 52, 32, 4, '#2b2f36');
      vk(g, 40, 178, 88, 74, 5, '#9aa3ad');
      for (let i = 0; i < 12; i++) {
        vk(
          g,
          46 + (i % 4) * 20,
          184 + floor(i / 4) * 22,
          16,
          17,
          2,
          i % 4 === 3 ? ['#d3222b', '#f0b400', '#1d9b4e'][floor(i / 4)] : '#e8ecef'
        );
        if (i % 4 < 3)
          tx(g, String(floor(i / 4) * 3 + (i % 4) + 1), 54 + (i % 4) * 20, 198 + floor(i / 4) * 22, 12, '#22262b', {
            al: 'center',
            k: 700,
          });
      }
      vk(g, 142, 196, 72, 22, 4, '#15191f');
      vk(g, 148, 203, 60, 6, 2, '#000');
      tx(g, 'bankbiljetten', 178, 234, 10.5, '#101010', { al: 'center', k: 700 });
      vk(g, 18, 276, 194, 56, 6, '#101010');
      tx(g, 'Scherm uw pincode af.', 115, 300, 14.5, '#ffd200', { al: 'center', k: 700 });
      tx(g, 'Vooral voor uzelf.', 115, 320, 14.5, '#ffd200', { al: 'center', k: 700 });
      met(g, 115, 366, 0, 1, () => {
        pad(
          g,
          [
            [0, -24],
            [27, 22],
            [-27, 22],
          ],
          '#d3222b'
        );
        pad(
          g,
          [
            [0, -13],
            [17, 16],
            [-17, 16],
          ],
          '#fff'
        );
        tx(g, '!', 0, 13, 25, '#111', { al: 'center' });
      });
    },
  ],

  toilet: [
    220,
    404,
    g => {
      g.fillStyle = '#1a100c';
      g.fillRect(0, 0, 220, 420);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${90 + ((i * 37) % 50)},${50 + ((i * 23) % 24)},34,${0.12 + (i % 5) * 0.05})`;
        g.fillRect((i * 53) % 220, 0, 3 + ((i * 7) % 6), 420);
      }
      met(g, 62, 14, 0, 1, () => PIC.wc(g));
      met(g, 62, 112, 0, 1, () => PIC.rolstoel(g));
      met(g, 62, 210, 0, 1, () => PIC.baby(g));
      tx(g, '€ 0,70', 110, 350, 40, WT, { al: 'center', k: 700 });
      tx(g, 'nadenken gratis', 110, 380, 21, '#d9d2c8', { al: 'center', k: 600 });
    },
  ],
  camera: [
    200,
    120,
    g => {
      g.fillStyle = '#ffd21f';
      g.fillRect(0, 0, 200, 120);
      vk(g, 18, 34, 58, 38, 5, '#111');
      rondje(g, 80, 53, 13, '#111');
      streep(
        g,
        [
          [36, 76],
          [36, 96],
        ],
        7,
        '#111'
      );
      tx(g, 'LACH!', 102, 56, 32, '#111', { br: 88 });
      tx(g, 'U staat', 102, 82, 19, '#111', { k: 700 });
      tx(g, 'op de band.', 102, 102, 17, '#111', { k: 700, br: 90 });
    },
  ],
  nood: [
    256,
    100,
    g => {
      g.fillStyle = lg(g, 0, 0, 0, 100, '#0fae5d', '#079049');
      g.fillRect(0, 0, 256, 100);
      const K = '#fff';
      g.strokeStyle = K;
      g.lineWidth = 6;
      g.strokeRect(20, 14, 44, 74);
      rondje(g, 96, 26, 9, K);
      streep(
        g,
        [
          [92, 42],
          [82, 62],
        ],
        14,
        K
      );
      streep(
        g,
        [
          [93, 40],
          [112, 50],
          [120, 42],
        ],
        6,
        K
      );
      streep(
        g,
        [
          [90, 42],
          [74, 46],
          [68, 58],
        ],
        6,
        K
      );
      streep(
        g,
        [
          [82, 64],
          [98, 72],
          [94, 90],
        ],
        8,
        K
      );
      streep(
        g,
        [
          [80, 64],
          [70, 78],
          [54, 80],
        ],
        8,
        K
      );
      streep(
        g,
        [
          [232, 50],
          [150, 50],
        ],
        13,
        K
      );
      streep(
        g,
        [
          [178, 24],
          [150, 50],
          [178, 76],
        ],
        13,
        K
      );
    },
  ],
  noodr: [
    256,
    100,
    g => {
      g.translate(256, 0);
      g.scale(-1, 1);
      LOSSE.nood[2](g);
    },
  ],
  rest: [
    96,
    60,
    g => {
      g.fillStyle = '#16181b';
      g.fillRect(0, 0, 96, 60);
      tx(g, 'Rest', 48, 28, 24, '#fff', { al: 'center', k: 800 });
      tx(g, 'ook ruzie', 48, 49, 15, '#c7ccd2', { al: 'center', k: 600 });
    },
  ],
  papier: [
    96,
    60,
    g => {
      g.fillStyle = '#0f3f88';
      g.fillRect(0, 0, 96, 60);
      tx(g, 'Papier', 48, 28, 24, '#fff', { al: 'center', k: 800 });
      tx(g, 'en bonnetjes', 48, 49, 14, '#d5e4fb', { al: 'center', k: 600 });
    },
  ],
  plastic: [
    96,
    60,
    g => {
      g.fillStyle = '#e0730f';
      g.fillRect(0, 0, 96, 60);
      tx(g, 'Plastic', 48, 28, 24, '#fff', { al: 'center', k: 800 });
      tx(g, 'geen pinpas', 48, 49, 14, '#ffe9d2', { al: 'center', k: 600 });
    },
  ],
  city: [
    256,
    64,
    g => {
      g.fillStyle = '#2b2d30';
      g.fillRect(0, 0, 256, 64);
      tx(g, 'city', 40, 43, 36, '#f2f2f0', { k: 800 });
      tx(g, 'plaza', 104, 43, 36, '#f2f2f0', { k: 300 });
    },
  ],
  mode: [
    200,
    270,
    g => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 200, 270);
      g.fillStyle = lg(g, 0, 0, 0, 150, '#e7b7c2', '#b9d3e6');
      g.fillRect(12, 12, 176, 138);
      tx(g, 'NIEUWE', 100, 74, 34, '#fff', { al: 'center' });
      tx(g, 'COLLECTIE', 100, 110, 34, '#fff', { al: 'center', br: 160 });
      tx(g, 'Staat beter bij', 100, 184, 21, '#222', { al: 'center', k: 700 });
      tx(g, 'mensen zonder', 100, 208, 21, '#222', { al: 'center', k: 700 });
      tx(g, 'gezicht.', 100, 232, 21, '#222', { al: 'center', k: 700 });
      vk(g, 70, 244, 60, 14, 2, '#d3121b');
    },
  ],
  auto: [
    200,
    120,
    g => {
      g.fillStyle = '#ffd21f';
      g.fillRect(0, 0, 200, 120);
      tx(g, 'BRUM BRUM', 100, 44, 32, '#c4161c', { al: 'center', br: 184 });
      tx(g, '€ 1 per rit', 100, 74, 23, '#111', { al: 'center', k: 800 });
      tx(g, 'Kinderen half geld, vaders dubbel', 100, 100, 13, '#111', { al: 'center', k: 600, br: 186 });
    },
  ],
  karren: [
    230,
    90,
    g => {
      g.fillStyle = '#00a0e2';
      g.fillRect(0, 0, 230, 90);
      tx(g, 'Winkelwagens', 115, 38, 28, '#fff', { al: 'center', k: 800, br: 210 });
      tx(g, 'met het wieltje dat u verdient', 115, 66, 17, '#fff', { al: 'center', k: 600, br: 210 });
    },
  ],
  podium: [
    260,
    60,
    g => {
      g.fillStyle = '#f7f7f5';
      g.fillRect(0, 0, 260, 60);
      tx(g, 'Niet aankleden. Dat is al gebeurd.', 130, 38, 18, '#333', { al: 'center', k: 700, br: 244 });
    },
  ],
  seizoen: [
    300,
    80,
    g => {
      g.fillStyle = '#fffdf6';
      g.fillRect(0, 0, 300, 80);
      tx(g, 'Kijken mag. Klimmen niet.', 150, 38, 26, '#a5141d', { al: 'center', f: 'Caveat Brush', br: 280 });
      tx(g, '(Vorig jaar: drie vaders en een wethouder.)', 150, 62, 14, '#555', { al: 'center', k: 600, br: 280 });
    },
  ],
  boom: [
    220,
    70,
    g => {
      g.fillStyle = '#2b2d30';
      g.fillRect(0, 0, 220, 70);
      tx(g, 'Deze boom is echt nep.', 110, 32, 20, '#fff', { al: 'center', k: 700, br: 200 });
      tx(g, 'Water geven maakt alleen de tafel nat.', 110, 54, 13, '#cfd3d8', { al: 'center', k: 600, br: 200 });
    },
  ],
};
const LOGOS =
    'ah hema starbucks intertoys wibra scapino dirk cena wefashion bruna etos primera thepoint hollandbarrett msmode boekenvoordeel vandal ziengs douglas rituals mango miniso strego maxxi roosters'.split(
      ' '
    ),
  WOORD = ['Markt', 'Raadstede', 'Boven', 'Kelder', 'Uitgang', 'Bus en tram', 'Toiletten', 'Geldautomaat'];
/** het vel vullen, in stukjes */
function* maakVel() {
  const k = G.mobile || G.qn === 'laag' ? 0.5 : 1;
  velC = new OffscreenCanvas(4096 * k, 2048 * k);
  const g = velC.getContext('2d');
  g.scale(k, k);
  g.fillStyle = '#0a0a0b';
  g.fillRect(0, 0, 4096, 2048);
  const doe = (x, y, w, h, f, id) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    try {
      f(g, w, h);
    } catch (e) {
      console.warn('vel', id, e.message);
    }
    g.restore();
  };
  for (let i = 0; i < LEDN; i++) {
    doe((i % 3) * 1024, floor(i / 3) * 480, 1024, 480, LED[i], 'led' + i);
    yield;
  }
  for (let i = 0; i < AFN; i++) {
    doe(i * 384, 960, 384, 672, AFF[i], 'aff' + i);
    if (i & 1) yield;
  }
  // de rest zo laag mogelijk in twee vrije stukken: rechts naast de reclames en daaronder
  const R = [
      [3076, 4, 4092, 1630],
      [4, 1638, 4092, 2046],
    ].map(r => ({ r, h: new Uint16Array((r[2] - r[0]) >> 2) })),
    leg = (naam, w, h, f) => {
      let best = null;
      const W = Math.ceil((w + 4) / 4);
      for (const q of R)
        for (let i = 0; i + W <= q.h.length; i++) {
          let y = 0;
          for (let j = i; j < i + W; j++) if (q.h[j] > y) y = q.h[j];
          if (q.r[1] + y + h <= q.r[3] && (!best || y < best.y)) best = { q, i, y };
        }
      if (!best) return console.warn('vel vol', naam);
      const { q, i, y } = best,
        X = q.r[0] + i * 4,
        Y = q.r[1] + y;
      doe(X, Y, w, h, f, naam);
      VEL[naam] = [X / 4096, Y / 2048, (X + w) / 4096, (Y + h) / 2048, w / h];
      q.h.fill(y + h + 4, i, i + W);
    };
  const S = Object.entries(LOSSE).sort((a, b) => b[1][1] - a[1][1]);
  for (const [n, [w, h, f]] of S) {
    leg(n, w, h, f);
    yield;
  }
  for (const n in PIC)
    leg(n, 96, 96, q => {
      q.strokeStyle = WT;
      q.lineWidth = 4;
      q.beginPath();
      q.roundRect(4, 4, 88, 88, 9);
      q.stroke();
      PIC[n](q);
    });
  leg('P1', 128, 96, P_('P1', '#f08a1d'));
  leg('P2', 128, 96, P_('P2', '#f3cf2b'));
  for (const n in PIJL) leg('p_' + n, 96, 96, q => pijl(q, PIJL[n]));
  yield;
  for (const id of LOGOS)
    if (heeftLogo(id)) {
      const r = ratio(id),
        w = Math.round(min(240, max(72, 80 * r)));
      leg('l_' + id, w, 82, q => witLogo(q, id, w, 82));
      if (w & 1) yield;
    }
  for (const t of WOORD) {
    g.font = '700 54px "Overpass"';
    const w = Math.ceil(g.measureText(t).width) + 12;
    leg('w_' + t, w, 82, q => tx(q, t, 6, 60, 54, WT, { k: 700 }));
  }
  velT = new T.CanvasTexture(velC);
  velT.flipY = false;
  velT.colorSpace = T.SRGBColorSpace;
  velT.anisotropy = 8;
  velT.generateMipmaps = true;
  velT.minFilter = T.LinearMipmapLinearFilter;
}

/** verzamelt bedrukte vlakken: soort 0 druk, 1 bord dat 's avonds oplicht, 2 affichescherm, 3 ledwand, 4 lichtbak, 5 gang van de toiletten */
class Druk {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.s = [];
    this.i = [];
  }
  /** hoeken linksboven, rechtsboven, rechtsonder, linksonder (van voren gezien) */
  vier(P, N, naam, soort = 0, a = 0, b = 0) {
    const u = VEL[naam] || [0, 0, 1, 1],
      o = this.p.length / 3,
      U = [
        [u[0], u[1]],
        [u[2], u[1]],
        [u[2], u[3]],
        [u[0], u[3]],
      ];
    P.forEach((q, i) => {
      this.p.push(...q);
      this.n.push(...N);
      this.t.push(...U[i]);
      this.s.push(soort, a[i] ?? a, b[i] ?? b);
    });
    this.i.push(o, o + 3, o + 2, o, o + 2, o + 1);
    return this;
  }
  /** plaat met midden (x, y, z), kijkend naar richting h, maat b x k; kantel = achterover */
  plaat(x, y, z, h, b, k, naam, soort = 0, a = 0, c = 0, kantel = 0) {
    const N0 = [cos(h), 0, -sin(h)],
      R = [-sin(h), 0, -cos(h)],
      U = eenh([-N0[0] * sin(kantel), cos(kantel), -N0[2] * sin(kantel)]),
      H = (i, j) => [0, 1, 2].map(q => [x, y, z][q] + (R[q] * i * b) / 2 + (U[q] * j * k) / 2);
    return this.vier([H(-1, 1), H(1, 1), H(1, -1), H(-1, -1)], kruis(R, U), naam, soort, a, c);
  }
  mesh() {
    const g = new T.BufferGeometry(),
      z = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    z('position', this.p, 3);
    z('normal', this.n, 3);
    z('uv', this.t, 2);
    z('aS', this.s, 3);
    g.setIndex(this.i);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, drukM);
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    return m;
  }
}
function schermStof() {
  drukM = patch(new T.MeshStandardMaterial({ roughness: 0.5 }), {
    key: 'drukwerk',
    snow: '0.',
    envK: '1.',
    refl: 'gRef',
    uniforms: { tV: { value: velT } },
    vHead: 'attribute vec3 aS; varying vec2 vT; varying vec3 vS;',
    vBegin: 'vT=uv; vS=aS;',
    fHead: /* glsl */ `varying vec2 vT; varying vec3 vS; uniform sampler2D tV; vec3 gB; float gRu,gRef;
vec2 plaatje(vec2 u,float n,float z,float led){ u=(u-.5)*(1.-.035*z)+.5; if(led>.5){ n=mod(n,6.); return (vec2(mod(n,3.),floor(n/3.))+clamp(u,.002,.998))*vec2(.25,.234375); } n=mod(n,8.); return vec2((n+clamp(u.x,.004,.996))*.09375,.46875+clamp(u.y,.002,.998)*.328125); }
vec3 toilet(vec2 q,vec3 d){ vec3 o=vec3(q,0.),g=vec3(1.36,2.34,7.),i=1./(d+vec3(1e-5)),a=max(-o*i,(g-o)*i); float t=min(a.x,min(a.y,a.z)); vec3 p=o+d*t,c; float l=.55+.75*exp(-1.1*length(vec2(p.x-.68,mod(p.z,1.75)-.9))),px=.004+.0016*t;
 if(t==a.z){ c=vec3(.50,.49,.47); float r=length(p.xy-vec2(.68,1.75)); c+=vec3(1.,.8,.55)*exp(-r*2.6)*.9; c=mix(c,vec3(.10,.075,.06),step(abs(p.x-.68),.40)*step(p.y,2.02)); }
 else if(t==a.y){ if(d.y<0.){ vec2 f=abs(fract(p.xz/vec2(.68,.60))-.5)*vec2(.68,.6); c=vec3(.42,.40,.37)*(.92+.12*h21(floor(p.xz/vec2(.68,.6)))); c*=1.-.35*smoothstep(.335-px,.34,f.x)-.35*smoothstep(.295-px,.30,f.y); l*=.95; } else { float s=abs(fract(p.x/.095)-.5)*.095; c=vec3(.50,.31,.15)*(.85+.25*h11(floor(p.x/.095)))*(1.-.7*smoothstep(.040-px,.045,s)); float r=length(vec2(p.x-.68,mod(p.z,1.75)-.9)); c=mix(c,vec3(3.2,2.7,2.),smoothstep(.055+px,.045,r)); l=.75; } }
 else if(d.x<0.){ float z=mod(p.z,1.9); c=vec3(.125,.085,.065)*(.8+.4*vn(vec2(p.z*40.,p.y*.8))); float k=step(.45,z)*step(z,1.33)*step(p.y,2.08); c=mix(c,vec3(.30,.29,.28),k); c=mix(c,vec3(.75),k*smoothstep(.13,.12,length(vec2(z-.89,p.y-1.55)))); }
 else { c=vec3(.53,.51,.48)*(.95+.08*step(.5,fract(p.z/1.2))); float m=step(1.2,p.z)*step(p.z,3.1); vec3 v=mix(vec3(.02,.055,.014),vec3(.11,.22,.05),vn(p.zy*13.)*vn(p.zy*31.+4.)*1.7); c=mix(c,v,m*step(.42,p.y)); c=mix(c,vec3(.30,.27,.24),m*step(p.y,.42)); }
 return c*l*vec3(1.,.95,.87); }`,
    fColor: /* glsl */ `{ float k=floor(vS.x+.5); vec3 c; gB=vec3(0.); gRu=.55; gRef=0.;
 if(k<1.5||k==4.){ c=texture2D(tV,vT).rgb; if(k==1.){ gB=c*(.10+.42*uNight); gRu=.38; } if(k==4.){ gB=c*(1.15+.35*uNight); c*=.2; } }
 else if(k==5.){ vec3 d=normalize(vW-cameraPosition); c=vec3(.02); gB=toilet(vec2(vS.y,vS.z),vec3(-d.x,d.y,d.z))*(.62+.12*uNight); gRu=.9; }
 else { float led=step(2.5,k),D=mix(9.,11.,led),t=uTime/D+vS.y,i=floor(t),f=fract(t),w=smoothstep(mix(.93,.90,led),1.,f); vec3 a=texture2D(tV,plaatje(vT,i,f,led),-.4).rgb,b=texture2D(tV,plaatje(vT,i+1.,0.,led),-.4).rgb; c=mix(a,b,w);
  if(led>.5){ vec2 r=vT*vec2(728.,342.),px=fwidth(r),s=abs(fract(r)-.5); float g=smoothstep(.50,.30,max(s.x,s.y)); c*=mix(1.,g*1.55,smoothstep(.55,.2,max(px.x,px.y))); float v=dot(vT,vec2(.8,.35))*3.-mod(uTime*.16,9.); c+=c*.25*smoothstep(.16,.0,abs(v)); gB=c*(1.25+.25*uNight); gRu=.62; c=vec3(.012); }
  else { gB=c*(1.0+.35*uNight); gRu=.07; gRef=.5; c=vec3(.010); } }
 diffuseColor.rgb=c; }`,
    fRough: 'roughnessFactor=gRu; metalnessFactor=0.;',
    fEmis: 'totalEmissiveRadiance+=gB+diffuseColor.rgb*lampLight(vW,.6);',
  });
}
/** hangend richtingbord: midden boven de gang, langs = breedterichting [x, z] van links naar rechts gezien van voren.
 *  kant = twee kanten, elk een lijst blokken [pijl, logo's, tekentjes, rechts?] */
function bord(z, x, y, zz, h, L, kanten, stang) {
  const H = 0.4,
    D = 0.055,
    { g, d } = z;
  g.verf([0.012, 0.0125, 0.0135], 0.38, 0.1).blok(x, y + H / 2, zz, D, H, L, 0.008, 1, h);
  g.verf([0.05, 0.052, 0.056], 0.4, 0.4);
  const R = [-sin(h), 0, -cos(h)],
    N = [cos(h), 0, -sin(h)];
  for (const s of [-1, 1])
    g.buis(
      [
        [x + R[0] * s * L * 0.36, y + H, zz + R[2] * s * L * 0.36],
        [x + R[0] * s * L * 0.36, y + H + stang, zz + R[2] * s * L * 0.36],
      ],
      0.007,
      6
    );
  kanten.forEach((B, k) => {
    if (!B) return;
    const e = k ? -1 : 1,
      hh = k ? h + PI : h,
      Q = (u, v, w, hg, n) =>
        d.plaat(
          x + R[0] * e * u + N[0] * e * (D / 2 + 0.003),
          y + v,
          zz + R[2] * e * u + N[2] * e * (D / 2 + 0.003),
          hh,
          w,
          hg,
          n,
          1
        );
    let li = -L / 2 + 0.03,
      re = L / 2 - 0.03;
    for (const [p, lo, pi, r] of B) {
      const s = r ? -1 : 1;
      let u0 = r ? re : li;
      Q(u0 + s * 0.16, H / 2, 0.26, 0.26, 'p_' + p);
      u0 += s * 0.315;
      const st = [x + R[0] * e * u0 + N[0] * e * (D / 2 + 0.002), zz + R[2] * e * u0 + N[2] * e * (D / 2 + 0.002)];
      g.verf([0.75, 0.75, 0.74], 0.5).blok(st[0], y + H / 2, st[1], 0.004, H - 0.09, 0.007, 0.001, 1, h);
      u0 += s * 0.055;
      const rij = (N_, v, hg, gat, pre) => {
        let u = u0;
        for (const n of N_) {
          const m = n in PIC || /^P\d$|^w_/.test(n) ? n : 'l_' + n,
            q = VEL[m];
          if (!q) continue;
          const w = q[4] * hg;
          Q(u + (s * w) / 2, v, w, hg, m);
          u += s * (w + gat);
        }
        return u;
      };
      const a = rij(lo, H * 0.685, 0.15, 0.06),
        b = rij(pi, H * 0.265, 0.132, 0.024);
      r ? (re = min(a, b)) : (li = max(a, b));
    }
  });
}
/** digitale reclamezuil, twee kanten; h = kijkrichting van de voorkant */
function zuil(z, x, zz, h, fase) {
  const { g, d } = z,
    N = [cos(h), -sin(h)],
    y = FL;
  g.verf([0.1, 0.103, 0.108], 0.46, 0.35).blok(x, y + 0.36, zz, 0.155, 0.7, 1.0, 0.012, 2, h);
  g.verf([0.01, 0.0105, 0.012], 0.16, 0.1).blok(x, y + 1.57, zz, 0.135, 1.72, 1.0, 0.014, 2, h);
  g.verf(ZWART, 0.5).blok(x, y + 0.012, zz, 0.21, 0.024, 1.06, 0.006, 1, h);
  for (const s of [1, -1]) {
    const hh = s > 0 ? h : h + PI,
      o = 0.0695;
    d.plaat(x + N[0] * s * o, y + 1.6, zz + N[1] * s * o, hh, 0.9, 1.575, '', 2, fase + (s > 0 ? 0 : 3.5));
    d.plaat(x + N[0] * s * 0.0795, y + 0.6, zz + N[1] * s * 0.0795, hh, 0.4, 0.1, 'city');
  }
  muur(x, zz, h, 0.2, 1.0, 2.4);
  obstakels.push([x, zz, 0.6]);
}
// ---- botsen
const seg = (ax, az, bx, bz, h, y = FL) => addSeg([ax, az, bx, bz, y - 0.3, y + h], 'inrichting');
/** rechthoek: maat a langs de kijkrichting h, b dwars erop */
const muur = (x, z, h, a, b, hoog, y) => {
  const N = [cos(h), -sin(h)],
    R = [sin(h), cos(h)],
    P = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ].map(([i, j]) => [x + (N[0] * i * a) / 2 + (R[0] * j * b) / 2, z + (N[1] * i * a) / 2 + (R[1] * j * b) / 2]);
  if (a < 0.3)
    return seg(...[0, 1].map(k => (P[0][k] + P[3][k]) / 2), ...[0, 1].map(k => (P[1][k] + P[2][k]) / 2), hoog, y);
  P.forEach((p, i) => seg(...p, ...P[(i + 1) % 4], hoog, y));
};
const kring = (x, z, r, hoog, y) => {
  if (r < 0.16) return seg(x - 0.01, z, x + 0.01, z, hoog, y);
  const n = r > 0.8 ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU;
    seg(x + cos(a) * r, z + sin(a) * r, x + cos(b) * r, z + sin(b) * r, hoog, y);
  }
};

// ================= grotere stukken
/** gestapelde ellipsen: [y, diepte x, breedte z, midden x, midden z] */
Vorm.prototype.ringen = function (L, s = 20, dek = false) {
  const o = this.p.length / 3,
    m = L.length;
  for (let i = 0; i < m; i++) {
    const [y, a, b, cx = 0, cz = 0] = L[i],
      p = L[max(0, i - 1)],
      q = L[min(m - 1, i + 1)],
      dy = q[0] - p[0] || 1e-3,
      da = (q[1] - p[1]) / dy,
      db = (q[2] - p[2]) / dy,
      dx = ((q[3] || 0) - (p[3] || 0)) / dy,
      dz = ((q[4] || 0) - (p[4] || 0)) / dy;
    for (let j = 0; j <= s; j++) {
      const t = (j / s) * TAU,
        c = cos(t),
        d = sin(t),
        A = max(a, 0.004),
        B = max(b, 0.004);
      this.hk(
        [cx + c * a, y, cz + d * b],
        eenh([c / A, -((c * c * da) / A + (d * d * db) / B) - ((c * dx) / A + (d * dz) / B), d / B])
      );
    }
    if (i)
      for (let j = 0; j < s; j++) {
        const e = o + (i - 1) * (s + 1) + j;
        this.vier(e, e + 1, e + s + 2, e + s + 1);
      }
  }
  return this;
};
/** paspop, kijkt naar +x; kleren: 0 luipaardblouse en broek, 1 pak, 2 zebrajurk, 3 wit truitje en rok */
function paspop(k) {
  const g = V(),
    W = [0.8, 0.79, 0.77],
    man = k === 1,
    m = man ? 1.04 : 1,
    lijf = () => g.verf(W, 0.22);
  const been = (z, r = 1) => [
      [0.05, 0.034 * r, 0.034 * r, 0.0, z],
      [0.12, 0.036 * r, 0.036 * r, 0, z],
      [0.3, 0.056 * r, 0.052 * r, -0.012, z],
      [0.46, 0.05 * r, 0.048 * r, 0.004, z],
      [0.52, 0.054 * r, 0.052 * r, 0.008, z],
      [0.75, 0.078 * r, 0.074 * r, 0.004, z * 0.96],
      [0.92, 0.092 * r, 0.088 * r, 0, z * 0.9],
    ],
    romp = [
      [0.86, 0.11, 0.15],
      [0.93, 0.12, 0.17],
      [1.0, 0.112, 0.162],
      [1.08, 0.094, 0.132],
      [1.15, 0.09, 0.124],
      [1.24, 0.106, 0.14],
      [1.32, 0.112, 0.158, 0.006],
      [1.39, 0.098, 0.172],
      [1.45, 0.07, 0.13],
      [1.48, 0.054, 0.062],
      [1.53, 0.046, 0.046, 0.006],
      [1.58, 0.046, 0.044, 0.012],
    ],
    arm = (z, e, r = 1) => [
      [0.88, 0.022 * r, 0.02 * r, 0.05 + e, z * 1.18],
      [0.98, 0.026 * r, 0.024 * r, 0.03 + e, z * 1.2],
      [1.08, 0.034 * r, 0.031 * r, 0, z * 1.19],
      [1.16, 0.034 * r, 0.033 * r, -0.012, z * 1.15],
      [1.3, 0.044 * r, 0.04 * r, -0.004, z * 1.08],
      [1.4, 0.046 * r, 0.044 * r, 0, z * 0.98],
      [1.455, 0.03, 0.036, 0, z * 0.84],
    ];
  lijf();
  for (const z of [-0.085, 0.085]) {
    if (k > 1) g.ringen(been(z), 14);
    g.blok(0.045, 0.045, z, 0.22, 0.055, 0.075, 0.026, 2);
  }
  g.ringen(romp, 24);
  for (const [z, e] of [
    [-0.175, 0.05],
    [0.175, -0.02],
  ]) {
    g.ringen(arm(z, e), 12).bol(0.055 + e, 0.83, z * 1.17, 0.034, 10, 8, 1.9);
  }
  g.bol(0.018, 1.7, 0, 0.088, 20, 14, 1.36).ringen(
    [
      [1.57, 0.045, 0.043, 0.012],
      [1.62, 0.05, 0.045, 0.014],
      [1.66, 0.062, 0.055, 0.016],
    ],
    14
  );
  if (k === 0 || k === 1) {
    const b = k ? [0.014, 0.017, 0.032] : [0.012, 0.012, 0.013];
    g.verf(b, 0.9, 0, 0, 5);
    for (const z of [-0.085, 0.085])
      g.ringen(
        [
          [0.07, 0.092, 0.088, 0.01, z],
          [0.09, 0.095, 0.09, 0.01, z],
          [0.35, 0.092, 0.088, 0.0, z],
          [0.6, 0.092, 0.086, 0, z * 0.98],
          [0.8, 0.102, 0.094, 0, z * 0.95],
          [0.94, 0.108, 0.098, 0, z * 0.85],
        ],
        16
      );
    g.ringen(
      [
        [0.86, 0.122, 0.165],
        [0.95, 0.128, 0.18],
        [1.03, 0.112, 0.166],
        [1.07, 0.106, 0.15],
      ],
      24
    );
  }
  if (k === 0) {
    g.verf([1, 1, 1], 0.6, 0, 0, 6).ringen(
      [
        [1.02, 0.112, 0.158],
        [1.1, 0.112, 0.15],
        [1.18, 0.11, 0.142],
        [1.27, 0.122, 0.154],
        [1.34, 0.124, 0.17],
        [1.4, 0.11, 0.182],
        [1.46, 0.08, 0.14],
        [1.485, 0.064, 0.078],
      ],
      26
    );
    for (const [z, e] of [
      [-0.175, 0.02],
      [0.175, -0.01],
    ])
      g.ringen(
        [
          [1.02, 0.05, 0.048, 0.01 + e, z * 1.2],
          [1.1, 0.052, 0.05, 0, z * 1.19],
          [1.24, 0.055, 0.052, -0.004, z * 1.12],
          [1.38, 0.058, 0.055, 0, z * 0.99],
          [1.46, 0.042, 0.046, 0, z * 0.82],
        ],
        14
      );
    g.verf([0.012, 0.012, 0.012], 0.35)
      .ringen(
        [
          [1.02, 0.117, 0.164],
          [1.022, 0.12, 0.167],
          [1.072, 0.115, 0.16],
          [1.074, 0.11, 0.154],
        ],
        26
      )
      .verf([0.7, 0.55, 0.2], 0.25, 0.9)
      .blok(0.118, 1.047, 0, 0.008, 0.05, 0.06, 0.003);
  }
  if (k === 1) {
    const p = [0.016, 0.021, 0.045];
    g.verf(p, 0.9, 0, 0, 5).ringen(
      [
        [0.74, 0.138, 0.196],
        [0.76, 0.14, 0.198],
        [0.95, 0.134, 0.19],
        [1.1, 0.12, 0.164],
        [1.25, 0.13, 0.178],
        [1.36, 0.128, 0.198],
        [1.42, 0.104, 0.196],
        [1.47, 0.076, 0.13],
        [1.5, 0.064, 0.08],
      ],
      26
    );
    for (const [z, e] of [
      [-0.185, 0.04],
      [0.185, -0.02],
    ])
      g.ringen(
        [
          [0.88, 0.044, 0.042, 0.045 + e, z * 1.19],
          [1.0, 0.048, 0.046, 0.02 + e, z * 1.2],
          [1.12, 0.052, 0.05, 0, z * 1.18],
          [1.28, 0.058, 0.055, 0, z * 1.1],
          [1.4, 0.06, 0.058, 0, z * 0.97],
          [1.47, 0.04, 0.046, 0, z * 0.8],
        ],
        14
      );
    g.verf([0.75, 0.75, 0.74], 0.8, 0, 0, 5).vl(
      [
        [0.128, 1.12, 0],
        [0.128, 1.4, -0.055],
        [0.092, 1.48, -0.045],
        [0.092, 1.48, 0.045],
        [0.128, 1.4, 0.055],
      ],
      [1, 0.1, 0]
    );
    g.verf([0.28, 0.02, 0.03], 0.6).vl(
      [
        [0.133, 1.13, 0],
        [0.133, 1.18, -0.024],
        [0.1, 1.475, -0.012],
        [0.1, 1.475, 0.012],
        [0.133, 1.18, 0.024],
      ],
      [1, 0.1, 0]
    );
  }
  if (k === 2) {
    g.verf([1, 1, 1], 0.6, 0, 0, 7).ringen(
      [
        [0.42, 0.215, 0.265],
        [0.44, 0.212, 0.262],
        [0.62, 0.18, 0.232],
        [0.82, 0.148, 0.2],
        [0.95, 0.132, 0.184],
        [1.06, 0.104, 0.146],
        [1.12, 0.098, 0.134],
        [1.24, 0.116, 0.15],
        [1.34, 0.122, 0.166],
        [1.4, 0.106, 0.176],
        [1.455, 0.076, 0.128],
        [1.475, 0.064, 0.078],
      ],
      28
    );
    for (const [z, e] of [
      [-0.175, 0.02],
      [0.175, -0.01],
    ])
      g.ringen(
        [
          [1.22, 0.054, 0.052, e, z * 1.12],
          [1.38, 0.058, 0.055, 0, z * 0.99],
          [1.46, 0.042, 0.046, 0, z * 0.82],
        ],
        14
      );
  }
  if (k === 3) {
    g.verf([0.012, 0.012, 0.013], 0.9, 0, 0, 5).ringen(
      [
        [0.24, 0.205, 0.245],
        [0.26, 0.203, 0.243],
        [0.55, 0.165, 0.212],
        [0.85, 0.136, 0.188],
        [0.98, 0.122, 0.176],
        [1.07, 0.102, 0.144],
      ],
      28
    );
    g.verf([0.62, 0.6, 0.56], 0.9, 0, 0, 5).ringen(
      [
        [1.03, 0.116, 0.162],
        [1.1, 0.108, 0.146],
        [1.24, 0.12, 0.154],
        [1.34, 0.124, 0.17],
        [1.41, 0.104, 0.18],
        [1.46, 0.08, 0.134],
        [1.5, 0.064, 0.076],
        [1.54, 0.058, 0.062],
      ],
      26
    );
    for (const [z, e] of [
      [-0.18, 0.04],
      [0.18, -0.02],
    ])
      g.ringen(
        [
          [0.95, 0.036, 0.034, 0.035 + e, z * 1.18],
          [1.1, 0.046, 0.044, 0, z * 1.17],
          [1.28, 0.054, 0.052, 0, z * 1.09],
          [1.4, 0.056, 0.054, 0, z * 0.97],
          [1.46, 0.04, 0.046, 0, z * 0.82],
        ],
        14
      );
    g.verf([0.5, 0.2, 0.06], 0.45)
      .buis(
        [
          [0.1, 1.42, 0.07],
          [0.135, 1.2, -0.05],
          [0.12, 0.98, -0.22],
        ],
        0.006,
        6
      )
      .blok(0.09, 0.93, -0.245, 0.2, 0.16, 0.07, 0.03, 2);
  }
  g.verf([0.55, 0.56, 0.57], 0.3, 0.8)
    .draai(
      0,
      0,
      0,
      [
        [0.17, 0],
        [0.17, 0.008, 0.003],
        [0, 0.012],
      ],
      28
    )
    .buis(
      [
        [-0.02, 0.01, 0.02],
        [-0.02, 0.42, 0.06],
      ],
      0.008,
      6
    );
  if (man) for (let i = 0; i < g.p.length; i++) g.p[i] *= m;
  return g;
}
/** koorden tussen paaltjes */
function koord(g, P, y = FL, m = 1, kl = [0.42, 0.008, 0.014], zak = 0.24) {
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      K = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      K.push([lerp(a[0], b[0], t), y + 0.925 * m - zak * 4 * t * (1 - t), lerp(a[1], b[1], t)]);
    }
    g.verf(kl, 0.95, 0, 0, 5).buis(K, 0.017, 9);
    for (const [q, w] of [
      [K[0], K[1]],
      [K[12], K[11]],
    ]) {
      const D = eenh(plus(w, q, -1));
      g.verf(CHROOM, 0.2, 0.95).buis([plus(q, D, 0.025), plus(q, D, 0.09)], 0.021, 10);
    }
  }
}
const geldautomaat = () => {
  const g = V(),
    Y = [0.8, 0.56, 0.004];
  g.verf(Y, 0.34)
    .blok(0, 1.02, 0, 0.44, 2.0, 0.96, 0.035, 3)
    .verf([0.05, 0.052, 0.056], 0.5)
    .blok(-0.01, 0.03, 0, 0.43, 0.06, 0.93, 0.01);
  g.verf([0.3, 0.31, 0.33], 0.4, 0.3)
    .blok(0.235, 0.865, 0.07, 0.1, 0.05, 0.46, 0.014, 2)
    .blok(0.232, 1.645, 0, 0.07, 0.03, 0.84, 0.012, 2);
  g.verf([0.02, 0.75, 0.3], 0.3, 0, 3).blok(0.222, 1.525, -0.252, 0.012, 0.018, 0.145, 0.004);
  g.verf(Y, 0.34).blok(0.06, 2.08, 0, 0.52, 0.14, 0.96, 0.05, 3);
  g.verf([1, 0.97, 0.9], 0.3, 0, 3).blok(0.2, 2.005, 0, 0.12, 0.012, 0.7, 0.003);
  return g;
};
/** autootje op muntjes, kijkt naar +x */
const autootje = () => {
  const g = V(),
    R = [0.62, 0.018, 0.015],
    z = 1;
  g.verf(R, 0.16);
  const L = [
    [-0.5, 0.2, 0.05],
    [-0.48, 0.3, 0.16],
    [-0.4, 0.37, 0.22],
    [-0.22, 0.4, 0.235],
    [0.02, 0.4, 0.24],
    [0.2, 0.42, 0.235],
    [0.36, 0.4, 0.215],
    [0.47, 0.36, 0.16],
    [0.51, 0.3, 0.06],
  ];
  for (const e of [1, -1]) {
    const G2 = L.map(([x, y, b]) => {
      const r = [];
      for (let j = 0; j <= 10; j++) {
        const a = ((j / 10) * PI) / 2;
        r.push([x, 0.22 + (y - 0.22 + 0.08) * sin(a) ** 0.8, e * b * cos(a) ** 0.55]);
      }
      return r;
    });
    g.at(0, 0.06, 0).grid(G2, e < 0);
  }
  g.blok(0, 0.25, 0, 0.98, 0.14, 0.4, 0.06, 3);
  for (const [x, e] of [
    [0.3, 1],
    [0.3, -1],
    [-0.3, 1],
    [-0.3, -1],
  ]) {
    g.verf(R, 0.16)
      .at(x, 0.25, e * 0.235)
      .add(new T.SphereGeometry(0.17, 18, 12, 0, TAU, 0, PI / 2).scale(1.05, 0.92, 0.62));
    g.verf([0.016, 0.016, 0.017], 0.8)
      .at(x, 0.185, e * 0.27, PI / 2)
      .cyl(0.125, 0.125, 0.1, 24)
      .verf([0.75, 0.74, 0.7], 0.25, 0.5)
      .at(x, 0.185, e * 0.322, PI / 2)
      .cyl(0.07, 0.075, 0.012, 20)
      .verf(R, 0.2)
      .at(x, 0.185, e * 0.33, PI / 2)
      .cyl(0.025, 0.03, 0.012, 14);
  }
  g.verf([0.03, 0.03, 0.032], 0.7).blok(-0.17, 0.47, 0, 0.34, 0.12, 0.34, 0.04, 2);
  g.verf([0.1, 0.055, 0.03], 0.5)
    .blok(-0.2, 0.55, 0, 0.26, 0.09, 0.3, 0.04, 3)
    .blok(-0.36, 0.7, 0, 0.09, 0.34, 0.32, 0.045, 3);
  g.verf(CHROOM, 0.18, 0.95)
    .buis(
      [
        [0.1, 0.5, -0.2],
        [0.02, 0.78, -0.18],
        [0.02, 0.78, 0.18],
        [0.1, 0.5, 0.2],
      ],
      0.012,
      8
    )
    .buis(
      [
        [0.1, 0.54, 0.06],
        [-0.02, 0.66, 0.06],
      ],
      0.01,
      6
    );
  g.verf([0.03, 0.03, 0.03], 0.5)
    .at(-0.03, 0.67, 0.06, 0, 0, 0.75)
    .add(new T.TorusGeometry(0.085, 0.011, 8, 22).rotateX(PI / 2));
  for (const e of [1, -1]) {
    g.verf(CHROOM, 0.16, 0.95)
      .at(0.46, 0.46, e * 0.135)
      .sph(0.062, 16, 12);
    g.verf([1, 0.93, 0.74], 0.2, 0, 3)
      .at(0.505, 0.468, e * 0.135)
      .sph(0.044, 14, 10);
    g.verf([0.78, 0.02, 0.02], 0.3, 0, 3)
      .at(-0.5, 0.36, e * 0.14)
      .sph(0.026, 10, 8);
  }
  g.verf([0.86, 0.85, 0.82], 0.25)
    .at(0.515, 0.34, 0, 0, 0, PI / 2)
    .cap(0.03, 0.15, 4, 10);
  g.verf([0.95, 0.95, 0.92], 0.3).at(0.36, 0.6, 0).sph(0.001, 4, 3);
  return g;
};
const voetstuk = () => {
  const g = V();
  g.verf([0.045, 0.048, 0.053], 0.5, 0.1).wikkel(
    omtrek(1.22, 0.66, 0.14, 6),
    prof([
      [0, 0],
      [0, 0.15, 0.02],
      [-0.05, 0.16],
    ])
  );
  g.verf([0.75, 0.52, 0.004], 0.35)
    .blok(0.52, 0.58, -0.22, 0.15, 0.86, 0.17, 0.03, 2)
    .verf(CHROOM, 0.2, 0.9)
    .blok(0.6, 0.82, -0.22, 0.012, 0.09, 0.07, 0.004)
    .verf([0.01, 0.01, 0.01], 0.6)
    .blok(0.607, 0.83, -0.22, 0.006, 0.035, 0.006, 0.001);
  g.verf([0.1, 0.1, 0.105], 0.35, 0.7).draai(
    0,
    0.15,
    0,
    [
      [0.1, 0],
      [0.07, 0.04, 0.02],
      [0.07, 0.1],
    ],
    20
  );
  return g;
};
const kaartbord = () => {
  const g = V(),
    W = [0.8, 0.8, 0.79];
  for (const s of [-1, 1])
    g.verf(W, 0.35, 0.3)
      .buis(
        [
          [0, 0, s * 0.82],
          [0, 2.16, s * 0.82],
        ],
        0.034,
        14
      )
      .draai(
        0,
        0,
        s * 0.82,
        [
          [0.13, 0],
          [0.13, 0.01, 0.003],
          [0.036, 0.014],
        ],
        20
      )
      .bol(0, 2.16, s * 0.82, 0.036, 12, 8);
  g.verf(W, 0.35, 0.3).blok(0, 1.52, 0, 0.05, 1.04, 1.6, 0.012, 2).blok(0, 0.55, 0, 0.03, 0.03, 1.62, 0.006);
  return g;
};
/** kleine dingen op tafel */
const beker = (kl = [0.55, 0.54, 0.51]) => {
  const g = V();
  g.verf(kl, 0.7)
    .draai(
      0,
      0,
      0,
      [
        [0.028, 0],
        [0.04, 0.1],
        [0.041, 0.102],
      ],
      16
    )
    .verf([0.32, 0.17, 0.07], 0.8)
    .draai(
      0,
      0,
      0,
      [
        [0.0335, 0.032],
        [0.0385, 0.075],
      ],
      16
    )
    .verf([0.03, 0.03, 0.03], 0.4)
    .draai(
      0,
      0,
      0,
      [
        [0.043, 0.1],
        [0.043, 0.108, 0.003],
        [0.036, 0.113, 0.003],
        [0, 0.114],
      ],
      16
    );
  return g;
};
const frietje = () => {
  const g = V(),
    R = rng(3);
  g.verf([0.62, 0.05, 0.04], 0.6).wikkel(
    omtrek(0.05, 0.09, 0.012, 2),
    prof([
      [0, 0],
      [0.012, 0.075],
    ]),
    { dek: false }
  );
  for (let i = 0; i < 26; i++) {
    g.verf([0.72, 0.46 + R() * 0.1, 0.11], 0.6).blok(
      (R() - 0.5) * 0.05,
      0.078 + R() * 0.03,
      (R() - 0.5) * 0.09,
      0.009,
      0.075,
      0.009,
      0.001,
      1,
      R() * 3
    );
  }
  g.verf([0.78, 0.74, 0.62], 0.4).at(0.0, 0.118, 0.01).sph(0.018, 10, 8);
  return g;
};
const dienblad = () => {
  const g = V();
  g.verf([0.06, 0.063, 0.068], 0.6).wikkel(
    omtrek(0.42, 0.3, 0.04, 4),
    prof([
      [-0.02, 0],
      [0, 0.004],
      [0.008, 0.022, 0.003],
      [0.002, 0.022, 0.002],
      [-0.008, 0.006],
      [-0.02, 0.005],
    ])
  );
  return g;
};
const melder = () => {
    const g = V();
    g.verf(WITG, 0.5).draai(
      0,
      0,
      0,
      [
        [0, -0.052],
        [0.03, -0.05, 0.006],
        [0.036, -0.03, 0.004],
        [0.052, -0.026, 0.006],
        [0.055, 0],
      ],
      20
    );
    g.verf([0.9, 0.03, 0.02], 0.3, 0, 3).at(0.03, -0.041, 0).sph(0.004, 6, 5);
    return g;
  },
  sproeier = () => {
    const g = V();
    g.verf(CHROOM, 0.22, 0.95).draai(
      0,
      0,
      0,
      [
        [0, -0.06],
        [0.018, -0.06, 0.001],
        [0.018, -0.057],
        [0.005, -0.054],
        [0.005, -0.034],
        [0.01, -0.03],
        [0.012, -0.01],
        [0.032, -0.004, 0.002],
        [0.034, 0],
      ],
      14
    );
    g.verf([0.6, 0.02, 0.02], 0.3).draai(
      0,
      0,
      0,
      [
        [0.0035, -0.052],
        [0.0035, -0.034],
      ],
      8
    );
    return g;
  },
  camera = () => {
    const g = V();
    g.verf(WITG, 0.4).draai(
      0,
      0,
      0,
      [
        [0.062, -0.055, 0.004],
        [0.07, -0.05, 0.01],
        [0.072, 0],
      ],
      24
    );
    g.verf([0.012, 0.012, 0.014], 0.08).draai(
      0,
      0,
      0,
      [
        [0, -0.112],
        [0.03, -0.104],
        [0.05, -0.082],
        [0.06, -0.052],
      ],
      22
    );
    return g;
  },
  rooster = () => {
    const g = V();
    g.verf([0.7, 0.69, 0.67], 0.55)
      .blok(0, -0.012, 0, 0.62, 0.024, 0.62, 0.006)
      .verf([0.55, 0.545, 0.53], 0.6, 0, 0, 12)
      .at(0, -0.026, 0)
      .box(0.54, 0.006, 0.54);
    return g;
  };

// ================= waar alles staat
const mid = x => (x < -292 ? -105.02 : x < -203 ? -105.15 : x > -96 ? -105.3 : x > -128 ? -105.4 : -105.43),
  zones = [],
  kisten = {};
const zone = (naam, x0, x1, z0, z1) => {
  const z = { naam, r: [x0, x1, z0, z1], g: new Vorm(), d: new Druk(), k: new Vorm() };
  zones.push(z);
  return z;
};
const bij = (naam, ...q) => {
  (kisten[naam] ||= []).push(q);
  return q;
};
const zit = (x, z, h, y = 0.46) => zitplekken.push([x, FL + y, z, h]);
let grond = {},
  tint = rng(77);
/** plantenbak met plant */
function pot(soort, x, z, plant, s = 1, kl = null, y = FL) {
  const [r, h, g] = grond['bak' + soort],
    a = tint() * TAU,
    q = tint();
  bij('bak' + soort, x, y, z, a, 1, kl || [0.92 + q * 0.16, 0.93 + q * 0.13, 0.93 + q * 0.1]);
  bij(plant, x, y + g, z, a * 3, s * (0.94 + tint() * 0.12), groenTint(tint, 0.14, 0.08));
  if (y === FL) {
    kring(x, z, r - 0.04, h + 0.6);
    obstakels.push([x, z, r + 0.1]);
  }
}
/** bank met de lange kant langs a */
function bank(x, z, a = 0) {
  bij('bank', x, FL, z, a, 1);
  muur(x, z, a, 2.0, 0.5, 0.46);
  obstakels.push([x, z, 1.1]);
  for (const s of [-1, 1])
    for (const u of [-0.55, 0.5])
      zit(x + cos(a) * u * s + sin(a) * 0.06 * s, z - sin(a) * u * s + cos(a) * 0.06 * s, a - (s * PI) / 2);
}
function blok(x, z, naar = null) {
  bij('zitblok', x, FL, z, tint() * 3, 1);
  kring(x, z, 0.5, 0.45);
  obstakels.push([x, z, 0.6]);
  const a = naar ?? tint() * TAU;
  zit(x + cos(a) * 0.12, z - sin(a) * 0.12, a);
  if (naar === null) zit(x - cos(a) * 0.14, z + sin(a) * 0.14, a + PI);
}
function tafel(x, z, a, n = 2) {
  bij('statafel', x, FL, z, a, 1);
  muur(x, z, a, 1.45, 0.6, 1.06);
  obstakels.push([x, z, 1.1]);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.62 + (tint() - 0.5) * 0.08,
        v = s * (0.56 + tint() * 0.08),
        X = x + cos(a) * u + sin(a) * v,
        Z = z - sin(a) * u + cos(a) * v;
      bij('kruk', X, FL, Z, tint() * 6, 1);
      kring(X, Z, 0.15, 0.76);
      zit(X, Z, a + (s * PI) / 2, 0.76);
    }
  const D = ['beker', 'frietje', 'dienblad'];
  bij('dienblad', x + cos(a) * 0.3, FL + 1.06, z - sin(a) * 0.3, a + 0.1, 1);
  bij('frietje', x + cos(a) * 0.26, FL + 1.066, z - sin(a) * 0.26, a, 1);
  bij('beker', x + cos(a) * 0.36 + sin(a) * 0.08, FL + 1.066, z - sin(a) * 0.36 + cos(a) * 0.08, 0, 1);
  bij('beker', x - cos(a) * 0.35, FL + 1.06, z + sin(a) * 0.35 - 0.12, 0, 1, [0.75, 0.3, 0.22]);
}
/** boom in een ronde tafelbak met trommelkrukken eromheen */
function boomtafel(z, x, zz, a, n = 6) {
  bij('boombak', x, FL, zz, 0, 1);
  bij('rob', x, FL + 0.69, zz, a, 1);
  kring(x, zz, 1.08, 0.8);
  obstakels.push([x, zz, 1.7]);
  for (let i = 0; i < 6; i++) {
    const t = i * 1.05 + 0.3;
    bij('laag', x + cos(t) * 0.3, FL + 0.7, zz + sin(t) * 0.3, t, 0.34, [0.9, 1, 0.85]);
  }
  for (let i = 0; i < n; i++) {
    const t = a + ((i + 0.5) * TAU) / n + (tint() - 0.5) * 0.3,
      r = 1.46 + tint() * 0.12,
      X = x + cos(t) * r,
      Z = zz + sin(t) * r;
    bij('trommel', X, FL, Z, tint() * 6, 1);
    kring(X, Z, 0.2, 0.45);
    zit(X, Z, Math.atan2(sin(t), -cos(t)), 0.45);
  }
  bij('beker', x + 0.8, FL + 0.76, zz + 0.1, 0, 1);
  bij('beker', x - 0.3, FL + 0.76, zz + 0.82, 0, 1, [0.75, 0.3, 0.22]);
  bij('frietje', x - 0.75, FL + 0.76, zz - 0.2, 1, 1);
  const c = cos(a),
    s = sin(a);
  for (const [px, py, pz] of grond.robLamp)
    bij('lampje', x + px * c + pz * s, FL + 0.69 + py, zz - px * s + pz * c, 0, 0.8);
  z.d.plaat(x, FL + 0.845, zz + 0.4, -PI / 2, 0.3, 0.095, 'boom', 1, 0, 0, 0.5);
}
/** snoer met lampjes tussen twee punten */
function snoer(g, A, B, zak = 0.5, om = 0.48, naam = 'lampje') {
  const L = hyp(...plus(B, A, -1)),
    n = max(4, Math.round(L / om)),
    K = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    K.push([lerp(A[0], B[0], t), lerp(A[1], B[1], t) - zak * 4 * t * (1 - t), lerp(A[2], B[2], t)]);
  }
  g.verf([0.012, 0.012, 0.013], 0.6).buis(K, 0.0045, 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    bij(naam, lerp(A[0], B[0], t), lerp(A[1], B[1], t) - zak * 4 * t * (1 - t) - 0.004, lerp(A[2], B[2], t), 0, 1);
  }
}
/** hanglamp met kabel */ const lamp = (g, x, z, h, top, kl) => {
  bij('lamp', x, FL + h, z, x, 1, kl);
  g.verf([0.012, 0.012, 0.013], 0.5).buis(
    [
      [x, FL + h - 0.02, z],
      [x, FL + top, z],
    ],
    0.006,
    5
  );
  (G.glow ||= []).push([x, -z, 0.5]);
};
const gewelfH = (x, z) => {
  const b = x < -292 ? 3.17 : 1.9,
    c = clamp((z - mid(x)) / b, -1, 1);
  return 5.65 + (x < -292 ? 2.2 : 1.9) * sqrt(max(0, 1 - c * c));
};
/** varenbol aan een kabel */ const bol = (g, x, y, z, soort, s, top) => {
  bij(soort ? 'bolB' : 'bolA', x, FL + y, z, tint() * TAU, s * (0.95 + tint() * 0.1), groenTint(tint, 0.1, 0.06));
  g.verf([0.3, 0.31, 0.32], 0.4, 0.8).buis(
    [
      [x, FL + y + 0.3, z],
      [x, FL + top, z],
    ],
    0.005,
    5
  );
};

/** zwarte spiraalbuis met flenzen, ophanging en uitblaasroosters */
function spiraal(g, K, r = 0.3) {
  const B = [];
  for (let i = 0; i < K.length; i++) {
    const a = K[max(0, i - 1)],
      p = K[i],
      b = K[i + 1];
    if (!i || !b) {
      B.push(p);
      continue;
    }
    const la = hyp(...plus(p, a, -1)),
      lb = hyp(...plus(b, p, -1)),
      t = min(0.62, la * 0.45, lb * 0.45),
      A = plus(p, plus(a, p, -1), t / la),
      C = plus(p, plus(b, p, -1), t / lb);
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      B.push([0, 1, 2].map(k => A[k] * (1 - u) ** 2 + 2 * p[k] * u * (1 - u) + C[k] * u * u));
    }
  }
  const F = [];
  for (let i = 0; i < B.length - 1; i++) {
    const l = hyp(...plus(B[i + 1], B[i], -1)),
      n = max(1, Math.round(l / 0.5));
    for (let j = 0; j < n; j++) F.push([0, 1, 2].map(k => lerp(B[i][k], B[i + 1][k], j / n)));
  }
  F.push(B[B.length - 1]);
  g.verf([0.022, 0.023, 0.025], 0.34, 0, 0, 8).buis(F, r, 28, r, 0.14);
  let s = 0;
  for (let i = 1; i < F.length - 1; i++) {
    s += hyp(...plus(F[i], F[i - 1], -1));
    if (s > 1.55) {
      s = 0;
      const D = eenh(plus(F[i + 1], F[i - 1], -1));
      g.verf([0.03, 0.031, 0.034], 0.3, 0.3).buis([plus(F[i], D, -0.03), plus(F[i], D, 0.03)], r + 0.014, 28);
    }
  }
  for (const [i, e] of [
    [0, 1],
    [F.length - 1, -1],
  ]) {
    const D = eenh(plus(F[i + e], F[i], -1)),
      S = dwars(D),
      W = kruis(D, S),
      P = [];
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * TAU;
      P.push(plus(plus(plus(F[i], D, 0.04), S, cos(a) * r), W, sin(a) * r));
    }
    g.verf([0.03, 0.031, 0.033], 0.6, 0, 0, 12).vl(
      P,
      D.map(v => -v)
    );
  }
  return F;
}

function* plattegrond() {
  // ---- west en eetplein: strook langs de noordkant, looppad langs de zuidkant
  const E = zone('eten', -318, -250, -110, -100);
  let g = E.g;
  pot(0, -309.6, -105.1, 'str');
  pot(1, -308.75, -104.5, 'laag', 0.74);
  bank(-306.9, -105.0);
  zuil(E, -304.0, -105.0, 0, 0);
  boomtafel(E, -299.3, -105.0, 0.4, 7);
  pot(0, -294.3, -106.2, 'palm', 0.86);
  blok(-293.2, -105.6);
  pot(0, -289.4, -107.35, 'gat');
  pot(
    1,
    -288.5,
    -107.1,
    'laag',
    0.74,
    KLEI.map(v => v * 2.6)
  );
  boomtafel(E, -280.9, -105.55, 2.2, 6);
  tafel(-273.5, -106.1, 0.05);
  pot(0, -267.2, -107.2, 'gat', 1.04);
  pot(1, -266.3, -106.95, 'str', 0.84);
  blok(-265.6, -105.9, -2);
  tafel(-260.0, -106.1, -0.06);
  boomtafel(E, -253.6, -105.55, 4.1, 6);
  yield;
  for (const [x, z, h] of [
    [-291.2, -104.6, 4.35],
    [-287.0, -105.8, 4.0],
    [-276.6, -104.7, 4.2],
    [-273.5, -106.0, 3.75],
    [-270.0, -105.0, 4.3],
    [-263.6, -105.6, 4.05],
    [-260.0, -106.0, 3.7],
    [-257.4, -104.6, 4.3],
  ])
    lamp(g, x, z, h, gewelfH(x, z));
  lamp(g, -306.9, -105.0, 4.0, 7.4);
  lamp(g, -294.0, -105.6, 4.2, 7.4);
  const bz = -107.27,
    zu = -103.03,
    hh = 4.7;
  for (const K of [
    [
      [-292.6, hh, bz],
      [-283.6, hh, bz],
      [-282.0, 6.12, -106.2],
      [-275.2, 6.12, -106.2],
    ],
    [
      [-272.6, hh, bz],
      [-259.4, hh, bz],
    ],
    [
      [-291.0, 6.1, -104.05],
      [-284.6, 6.1, -104.05],
      [-283.0, hh, zu],
      [-262.0, hh, zu],
    ],
    [
      [-317.2, 5.0, -108.0],
      [-303.5, 5.0, -108.0],
      [-301.8, 6.2, -106.3],
      [-296.0, 6.2, -106.3],
    ],
  ]) {
    const F = spiraal(
      g,
      K.map(q => [q[0], FL + q[1], q[2]])
    );
    g.verf([0.03, 0.03, 0.032], 0.5, 0.3);
    for (let i = 3; i < F.length - 2; i += 6) {
      const p = F[i];
      for (const e of [-1, 1])
        g.buis(
          [
            [p[0], p[1], p[2] + e * 0.31],
            [p[0], FL + max(gewelfH(p[0], p[2] + e * 0.31), 5.6), p[2] + e * 0.31],
          ],
          0.005,
          4
        );
      g.buis(
        [
          [p[0], p[1], p[2] - 0.31],
          [p[0], p[1] - 0.22, p[2] - 0.22],
          [p[0], p[1] - 0.31, p[2]],
          [p[0], p[1] - 0.22, p[2] + 0.22],
          [p[0], p[1], p[2] + 0.31],
        ],
        0.008,
        4
      );
    }
  }
  yield;
  {
    const N = -107.55,
      Z = -102.75,
      h = 4.55;
    for (const [a, b] of [
      [
        [-291.6, N],
        [-287.4, Z],
      ],
      [
        [-287.4, Z],
        [-282.4, N],
      ],
      [
        [-279.6, N],
        [-275.4, Z],
      ],
      [
        [-275.4, Z],
        [-271.2, N],
      ],
      [
        [-271.2, N],
        [-266.6, Z],
      ],
      [
        [-266.6, Z],
        [-262.0, N],
      ],
      [
        [-262.0, N],
        [-257.6, Z],
      ],
      [
        [-257.6, Z],
        [-255.6, N],
      ],
    ])
      snoer(g, [a[0], FL + h, a[1]], [b[0], FL + h, b[1]], 0.42, 0.42);
    for (const [a, b] of [
      [
        [-315.5, -108.6],
        [-309.5, -101.4],
      ],
      [
        [-309.5, -101.4],
        [-303.0, -108.6],
      ],
      [
        [-296.6, -101.4],
        [-293.2, -108.4],
      ],
    ])
      snoer(g, [a[0], FL + 4.5, a[1]], [b[0], FL + 4.5, b[1]], 0.5, 0.42);
  }
  bord(
    E,
    -313.0,
    FL + 3.0,
    -105.02,
    PI,
    3.4,
    [
      [
        ['op', ['cena', 'wefashion', 'bruna', 'hema', 'intertoys'], ['eten', 'koffie', 'lift', 'roltrap']],
        ['rechts', ['ah', 'maxxi'], ['wc', 'rolstoel'], 1],
      ],
      [
        ['links', ['w_Toiletten'], ['wc', 'rolstoel', 'baby']],
        ['op', ['w_Uitgang'], ['tram', 'fiets', 'P1'], 1],
      ],
    ],
    4.0
  );
  bord(
    E,
    -286.2,
    FL + 3.0,
    -104.9,
    PI,
    3.2,
    [
      [
        ['op', ['bruna', 'etos', 'hema', 'starbucks'], ['geld', 'lift', 'roltrap', 'P2']],
        ['rechts', ['ah', 'roosters'], ['eten'], 1],
      ],
      [
        ['op', ['maxxi', 'w_Uitgang'], ['wc', 'P1', 'tram', 'eten']],
        ['links', ['ah'], []],
      ],
    ],
    4.0
  );
  yield;
  // ---- passage tussen eetplein en hal
  const M = zone('midden', -250, -203, -110, -100);
  g = M.g;
  pot(0, -247.9, mid(-248), 'gat');
  bank(-246.1, mid(-246));
  pot(1, -244.6, mid(-244), 'laag', 0.74);
  zuil(M, -240.4, mid(-240), 0, 2);
  bij('prullenbak', -238.9, FL, mid(-239), PI / 2, 1);
  muur(-238.9, mid(-239), 0, 0.4, 1.0, 1);
  bank(-235.4, mid(-235));
  pot(0, -233.5, mid(-233), 'str');
  zuil(M, -221.0, mid(-221), 0, 5);
  bank(-216.6, mid(-216));
  pot(0, -214.7, mid(-214), 'palm', 0.9);
  bij('prullenbak', -210.6, FL, mid(-210), PI / 2, 1);
  muur(-210.6, mid(-210), 0, 0.4, 1.0, 1);
  modestand(M, -227.6, mid(-227));
  for (const x of [-243.0, -230.5, -217.0]) bol(g, x, 4.55, mid(x), 0, 1, 7.45);
  bol(g, -309.0, 4.7, mid(-309), 0, 1, 7.4);
  bord(
    M,
    -249.6,
    FL + 3.0,
    mid(-249),
    PI,
    3.2,
    [
      [['op', ['bruna', 'etos', 'hema', 'intertoys', 'dirk'], ['geld', 'lift', 'roltrap', 'koffie', 'P2']]],
      [['op', ['ah', 'cena', 'hollandbarrett', 'maxxi'], ['wc', 'eten', 'P1', 'tram', 'uit']]],
    ],
    4.0
  );
  bord(
    M,
    -208.4,
    FL + 3.0,
    mid(-208),
    PI,
    3.4,
    [
      [
        ['links', ['intertoys', 'wibra', 'scapino', 'dirk'], ['lift', 'roltrap', 'geld']],
        ['rechts', ['strego'], ['P2'], 1],
      ],
      [['op', ['thepoint', 'bruna', 'cena', 'ah', 'maxxi'], ['wc', 'eten', 'koffie', 'P1', 'tram']]],
    ],
    4.0
  );
  yield;
  // ---- koepelhal
  const H = zone('hal', -203, -164, -125, -98);
  g = H.g;
  pot(2, -197.0, -107.9, 'palm', 1.12);
  pot(3, -195.9, -108.65, 'laag', 0.8);
  blok(-195.55, -107.35, -1);
  bank(-196.8, -106.55);
  pot(2, -190.75, -113.3, 'ficus');
  {
    const a = kisten.ficus[0];
    for (const [px, py, pz] of grond.ficLamp) {
      const s = a[4],
        c = cos(a[3]),
        d = sin(a[3]);
      bij('lampje', a[0] + (px * c + pz * d) * s, a[1] + py * s, a[2] + (-px * d + pz * c) * s, 0, 0.75);
    }
  }
  blok(-190.2, -111.95, -PI / 2 - 0.3);
  pot(2, -178.2, -110.9, 'str', 1.25);
  pot(3, -177.15, -111.4, 'laag', 0.8);
  blok(-177.0, -110.35, 0);
  blok(-178.9, -109.75, 2.6);
  zuil(H, -184.35, -112.55, -PI / 2, 1);
  zuil(H, -204.6, mid(-204) + 2.2, 0, 4);
  bij('prullenbak', -192.3, FL, -102.75, 0, 1);
  muur(-192.3, -102.75, PI / 2, 0.4, 1.0, 1);
  bij('prullenbak', -174.3, FL, -102.75, 0, 1);
  muur(-174.3, -102.75, PI / 2, 0.4, 1.0, 1);
  bij('kaartbord', -164.4, FL, -107.5, -2.09, 1);
  H.d.plaat(-164.4 - 0.5 * 0.031, FL + 1.52, -107.5 + 0.866 * 0.031, -2.09, 1.52, 0.95, 'kaart1', 4);
  muur(-164.4, -107.5, -2.09, 0.1, 1.7, 2.2);
  obstakels.push([-164.4, -107.5, 1]);
  podium(H, -177.2, -106.1);
  ring(H, -184.4, -110.2);
  ledwand(H);
  yield;
  bord(
    H,
    -187.75,
    FL + 3.15,
    -104.5,
    -PI / 2,
    3.5,
    [
      [
        ['lo', ['starbucks', 'hema', 'primera'], ['lift', 'roltrap', 'wc', 'koffie']],
        ['op', ['dirk', 'msmode'], ['P1', 'geld'], 1],
      ],
      [
        ['op', ['strego', 'w_Markt'], ['tram', 'fiets']],
        ['ro', ['ah', 'cena', 'bruna'], ['eten'], 1],
      ],
    ],
    4.3
  );
  bord(
    H,
    -181.45,
    FL + 3.15,
    -104.5,
    -PI / 2,
    3.5,
    [
      [
        ['op', ['intertoys', 'wibra', 'scapino'], ['geld', 'P1', 'cadeau']],
        ['ro', ['ziengs', 'mango'], ['geld', 'P2'], 1],
      ],
      [
        ['lo', ['rituals', 'douglas', 'miniso'], ['geld', 'P2']],
        ['op', ['w_Markt'], ['uit'], 1],
      ],
    ],
    4.3
  );
  yield;
  // ---- oostelijke passage
  const O = zone('oost', -164, -64, -110, -100);
  g = O.g;
  pot(0, -155.6, mid(-155), 'str');
  bank(-153.7, mid(-153));
  zuil(O, -147.2, mid(-147), 0, 3);
  pot(0, -141.4, mid(-141), 'palm', 0.88);
  bank(-139.6, mid(-139));
  pot(1, -138.0, mid(-138), 'laag', 0.74);
  bij('prullenbak', -131.6, FL, mid(-131), PI / 2, 1);
  muur(-131.6, mid(-131), 0, 0.4, 1.0, 1);
  bank(-127.2, mid(-127));
  pot(0, -125.3, mid(-125), 'gat');
  zuil(O, -118.6, mid(-118), 0, 6);
  bank(-102.9, mid(-102));
  pot(1, -101.3, mid(-101), 'str', 0.8);
  bank(-92.4, mid(-92));
  pot(1, -90.8, mid(-90), 'laag', 0.7);
  bij('prullenbak', -87.2, FL, mid(-87), PI / 2, 0.9);
  muur(-87.2, mid(-87), 0, 0.36, 0.9, 1);
  bank(-81.6, mid(-81));
  pot(1, -80.0, mid(-80), 'gat', 0.72);
  for (const x of [-151.5, -137.5, -124.0, -110.5, -97.0, -84.0, -70.8]) bol(g, x, 4.55, mid(x), 0, 1, 7.4);
  bord(
    O,
    -160.2,
    FL + 3.0,
    mid(-160),
    PI,
    3.2,
    [
      [['op', ['hema', 'rituals', 'douglas', 'ziengs', 'miniso'], ['geld', 'P2', 'fiets', 'uit']]],
      [
        ['op', ['etos', 'bruna', 'ah', 'maxxi'], ['wc', 'eten', 'koffie', 'P1']],
        ['rechts', ['dirk', 'primera'], ['lift', 'roltrap'], 1],
      ],
    ],
    4.0
  );
  bord(
    O,
    -117.0,
    FL + 3.0,
    mid(-117),
    PI,
    3.2,
    [
      [
        ['links', ['w_Geldautomaat'], ['geld']],
        ['op', ['ziengs', 'mango', 'miniso'], ['uit', 'P2'], 1],
      ],
      [['op', ['hema', 'starbucks', 'etos', 'ah'], ['lift', 'roltrap', 'eten', 'geld']]],
    ],
    4.0
  );
  bord(
    O,
    -77.0,
    FL + 3.0,
    mid(-77),
    PI,
    3.0,
    [
      [['op', ['w_Raadstede', 'w_Uitgang'], ['P2', 'fiets', 'tram']]],
      [['op', ['ziengs', 'hema', 'starbucks', 'intertoys'], ['wc', 'lift', 'koffie', 'eten']]],
    ],
    4.0
  );
  yield;
  // ---- noordgang, doorgang naar de Markt en de hoek van de karretjes
  const N = zone('noord', -190, -176, -192, -124);
  g = N.g;
  const nx = -184.25;
  bank(nx, -137.2, PI / 2);
  pot(1, nx, -135.6, 'laag', 0.74);
  pot(1, nx, -138.8, 'str', 0.8);
  pot(2, nx, -149.4, 'palm', 1.1);
  bank(nx, -147.3, PI / 2);
  bank(nx, -151.5, PI / 2);
  zuil(N, nx, -160.9, PI / 2, 2.5);
  bank(nx, -168.0, PI / 2);
  pot(0, nx, -169.9, 'gat');
  bij('prullenbak', nx, FL, -174.6, 0, 1);
  muur(nx, -174.6, PI / 2, 0.4, 1, 1);
  pot(0, -186.6, -184.9, 'str');
  pot(0, -179.75, -184.5, 'palm', 0.84);
  bij('kaartbord', -186.75, FL, -182.6, 0, 1);
  N.d.plaat(-186.72, FL + 1.52, -182.6, 0, 1.52, 0.95, 'kaart2', 4);
  muur(-186.75, -182.6, 0, 0.1, 1.7, 2.2);
  bol(g, nx, 7.2, -145.2, 1, 1.05, 11.4);
  bol(g, nx, 7.6, -153.6, 1, 1.05, 11.4);
  automaten(N);
  bord(
    N,
    nx,
    FL + 3.0,
    -133.4,
    PI / 2,
    3.2,
    [
      [['op', ['w_Markt', 'starbucks', 'etos'], ['eten', 'koffie', 'lift', 'roltrap']]],
      [['op', ['msmode', 'hema', 'vandal', 'boekenvoordeel'], ['geld', 'uit', 'P1', 'fiets']]],
    ],
    0.52
  );
  bord(
    N,
    nx,
    FL + 3.0,
    -164.9,
    PI / 2,
    3.2,
    [
      [['op', ['hema', 'dirk', 'starbucks', 'primera'], ['geld', 'lift', 'wc', 'eten']]],
      [['op', ['w_Uitgang', 'w_Bus en tram'], ['tram', 'fiets', 'P1']]],
    ],
    0.8
  );
  const A = zone('ah', -292, -276, -100, -75);
  karren(A);
  toiletten(E);
  const L = zone('link', -188, -179, -99, -79);
  pot(1, -186.45, -81.7, 'str', 0.8);
  pot(1, -180.45, -81.7, 'str', 0.8);
  bord(
    L,
    -183.4,
    FL + 3.0,
    -94.6,
    -PI / 2,
    3.2,
    [
      [['op', ['intertoys', 'dirk', 'starbucks', 'hema'], ['lift', 'roltrap', 'wc', 'koffie']]],
      [['op', ['w_Markt', 'w_Uitgang'], ['fiets', 'P1', 'uit']]],
    ],
    0.7
  );
  yield;
  yield* kleinespul({ E, M, H, O, N, A, L });
}

// ================= bijzondere plekken
const popje = (z, k, x, y, zz, h) => bij('pop' + k, x, y, zz, h, 1);
/** modepresentatie in de passage: twee paspoppen, rood koord, schijnwerpers */
function modestand(z, x, zz) {
  const { g, d } = z;
  g.verf([0.33, 0.335, 0.345], 0.97, 0, 0, 5).blok(x, FL + 0.006, zz, 3.0, 0.012, 1.35, 0.004);
  popje(z, 0, x - 0.15, FL + 0.01, zz + 0.2, PI);
  popje(z, 1, x + 0.55, FL + 0.01, zz - 0.22, PI + 0.15);
  popje(z, 3, x + 0.9, FL + 0.01, zz + 0.32, 0.2);
  g.verf(ZWART, 0.4, 0.3);
  for (const [a, b] of [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ])
    g.blok(x - 0.95 + a * 0.17, FL + 0.42, zz + b * 0.17, 0.022, 0.84, 0.022, 0.003);
  for (const y of [0.03, 0.83])
    for (const e of [-1, 1])
      g.blok(x - 0.95, FL + y, zz + e * 0.17, 0.36, 0.02, 0.022, 0.003).blok(
        x - 0.95 + e * 0.17,
        FL + y,
        zz,
        0.022,
        0.02,
        0.36,
        0.003
      );
  g.blok(x - 0.95, FL + 0.845, zz, 0.37, 0.012, 0.37, 0.004).blok(x - 0.98, FL + 1.09, zz, 0.02, 0.46, 0.35, 0.006, 1);
  d.plaat(x - 0.992, FL + 1.09, zz, PI, 0.315, 0.425, 'mode');
  d.plaat(x - 0.968, FL + 1.09, zz, 0, 0.315, 0.425, 'mode');
  const P = [
    [x - 1.6, zz - 0.74],
    [x, zz - 0.78],
    [x + 1.6, zz - 0.74],
    [x + 1.6, zz + 0.74],
    [x, zz + 0.78],
    [x - 1.6, zz + 0.74],
  ];
  for (const [a, b] of P) bij('paaltje', a, FL, b, 0, 1);
  koord(g, P);
  bij('schijnwerper', x - 1.15, FL, zz + 0.52, 0.55, 1);
  bij('schijnwerper', x + 1.25, FL, zz - 0.48, 2.7, 1);
  P.forEach((p, i) => {
    const q = P[(i + 1) % 6];
    seg(p[0], p[1], q[0], q[1], 1);
  });
  obstakels.push([x, zz, 1.9]);
}
/** podium op wieltjes in de hal */
function podium(z, x, zz) {
  const { g, d } = z,
    L = 2.7,
    B = 1.7;
  g.verf([0.7, 0.695, 0.68], 0.42).wikkel(
    omtrek(L, B, 0.03, 3),
    prof([
      [-0.02, 0.11],
      [0, 0.115, 0.004],
      [0, 0.36, 0.006],
      [-0.02, 0.365],
    ]),
    { x, y: FL, z: zz }
  );
  g.verf([0.62, 0.62, 0.61], 0.3, 0.7);
  for (const [a, b] of [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ]) {
    g.verf([0.02, 0.02, 0.021], 0.7)
      .at(x + a * (L / 2 - 0.12), FL + 0.055, zz + b * (B / 2 - 0.1), PI / 2)
      .cyl(0.055, 0.055, 0.035, 16);
    g.verf([0.62, 0.62, 0.61], 0.3, 0.8).blok(
      x + a * (L / 2 - 0.12),
      FL + 0.1,
      zz + b * (B / 2 - 0.1),
      0.06,
      0.035,
      0.06,
      0.004
    );
  }
  popje(z, 2, x - 0.72, FL + 0.362, zz + 0.18, -PI / 2 + 0.25);
  popje(z, 0, x + 0.02, FL + 0.362, zz - 0.22, -PI / 2 - 0.1);
  popje(z, 3, x + 0.74, FL + 0.362, zz + 0.2, -PI / 2 - 0.35);
  const P = [
    [x - L / 2 + 0.14, zz - B / 2 + 0.14],
    [x + L / 2 - 0.14, zz - B / 2 + 0.14],
    [x + L / 2 - 0.14, zz + B / 2 - 0.14],
    [x, zz + B / 2 - 0.14],
    [x - L / 2 + 0.14, zz + B / 2 - 0.14],
  ];
  for (const [a, b] of P) bij('paaltje', a, FL + 0.362, b, 0, 0.92);
  koord(g, P, FL + 0.362, 0.92);
  d.plaat(x, FL + 0.24, zz + B / 2 + 0.003, -PI / 2, 0.78, 0.18, 'podium');
  muur(x, zz, 0, L, B, 1.6);
  obstakels.push([x, zz, 1.7]);
}
/** ring van staal met zes varenbollen onder het glazen dak */
function ring(z, x, zz) {
  const g = z.g,
    Y = 7.85,
    a = 0.3,
    c = cos(a),
    s = sin(a),
    P = (u, v, w = 0) => [x + u * c + w * s, FL + Y + v, zz - u * s + w * c],
    cirkel = (r, f, n = 72) => {
      const K = [];
      for (let i = 0; i <= n; i++) K.push(f(cos((i / n) * TAU) * r, sin((i / n) * TAU) * r));
      return K;
    };
  g.verf([0.6, 0.6, 0.59], 0.24, 0.92)
    .buis(
      cirkel(2.5, (u, v) => P(u, v)),
      0.021,
      10
    )
    .buis(
      cirkel(1.32, (u, v) => P(u + 0.15, 0.35 + v * 0.1, v)),
      0.017,
      9
    );
  for (const [u, v] of [
    [0, 2.5],
    [-1.17, 0.35],
    [1.47, 0.35],
  ])
    g.verf([0.4, 0.41, 0.42], 0.4, 0.8).buis([P(u, v), [x + u * c * 0.3, FL + 10.6, zz - u * s * 0.3]], 0.005, 5);
  [
    [0.12, 1.52, 0, 0.92, 0],
    [-0.42, 0.02, 0.15, 0.84, 1],
    [-1.28, -1.02, 0.0, 0.8, 0],
    [-1.86, -1.62, 0.12, 0.88, 1],
    [1.02, -1.18, 0.1, 0.8, 1],
    [1.74, -1.42, -0.1, 0.9, 0],
  ].forEach(([u, v, w, m, k]) => {
    const p = P(u, v, w);
    bij(k ? 'bolB' : 'bolA', p[0], p[1], p[2], tint() * TAU, m, groenTint(tint, 0.1, 0.06));
    g.verf([0.4, 0.41, 0.42], 0.4, 0.8).buis(
      [
        [p[0], p[1] + 0.3, p[2]],
        [p[0] * 0.8 + x * 0.2, FL + 10.5, p[2] * 0.8 + zz * 0.2],
      ],
      0.004,
      4
    );
  });
}
/** ledscherm boven Jones & Jones */
function ledwand(z) {
  const P = (s, o, h) => [-202.8 + 0.698 * s + 0.716 * o, FL + h, -108.8 - 0.716 * s + 0.698 * o],
    N = [0.716, 0, 0.698];
  z.d.vier([P(0.45, 0.32, 8.46), P(9.55, 0.32, 8.46), P(9.55, 0.32, 4.18), P(0.45, 0.32, 4.18)], N, '', 3);
  z.g.verf([0.02, 0.021, 0.023], 0.4, 0.4);
  const b = (a, c) => z.g.buis([a, c], 0.035, 6);
  b(P(0.42, 0.32, 4.15), P(9.58, 0.32, 4.15));
  b(P(0.42, 0.32, 8.49), P(9.58, 0.32, 8.49));
  b(P(0.42, 0.32, 4.15), P(0.42, 0.32, 8.49));
  b(P(9.58, 0.32, 4.15), P(9.58, 0.32, 8.49));
}
/** ingang van de toiletten met levende strook erboven */
function toiletten(z) {
  const { g, d } = z,
    A = [-314.7, -100.5],
    n = [0, -1],
    P = (s, y, o) => [A[0] - s, FL + y, A[1] - o - 0.07],
    h = PI / 2,
    B = (s0, s1, y0, y1, o0, o1, r = 0.008) => {
      const c = P((s0 + s1) / 2, (y0 + y1) / 2, (o0 + o1) / 2);
      g.blok(c[0], c[1], c[2], s1 - s0, y1 - y0, o1 - o0, r, 1);
    };
  g.verf([0.03, 0.032, 0.035], 0.4, 0.2);
  B(-0.21, -0.01, 0, 4, -0.07, 0.06);
  B(0, 0.22, 0, 2.62, -0.07, 0.2);
  B(2.78, 3.0, 0, 2.62, -0.07, 0.2);
  B(0, 3.0, 2.42, 2.68, -0.07, 0.22);
  g.verf([0.1, 0.058, 0.036], 0.5);
  B(0.22, 1.34, 0, 2.42, 0, 0.1, 0.004);
  d.vier(
    [P(0.27, 2.3, 0.105), P(1.29, 2.3, 0.105), P(1.29, 0.43, 0.105), P(0.27, 0.43, 0.105)],
    [n[0], 0, n[1]],
    'toilet',
    1
  );
  g.verf([0.03, 0.032, 0.035], 0.4, 0.2);
  B(1.34, 1.42, 0, 2.42, 0, 0.12);
  d.vier(
    [P(1.42, 2.34, 0.03), P(2.78, 2.34, 0.03), P(2.78, 0, 0.03), P(1.42, 0, 0.03)],
    [n[0], 0, n[1]],
    '',
    5,
    [0, 1.36, 1.36, 0],
    [2.34, 2.34, 0, 0]
  );
  {
    const c = P(2.1, 2.27, 0.14);
    d.plaat(c[0], c[1], c[2], h, 0.34, 0.133, 'nood', 4);
    g.verf([0.03, 0.032, 0.035], 0.5);
    B(1.92, 2.28, 2.19, 2.35, 0.1, 0.137, 0.004);
  }
  g.verf([0.02, 0.03, 0.015], 0.95);
  B(0, 3.0, 2.7, 3.4, -0.07, 0.08);
  z.strook = { P, n: [n[0], 0, n[1]], s0: 0, s1: 3.0, y0: 2.66, y1: 3.45 };
}
/** pinautomaat en autootje langs de dichte wand van de noordgang; het rode fotohokje staat er al (shops.js) */
function automaten(z) {
  const { g, d } = z,
    W = -181.05,
    zp = -155.98,
    za = -158.75;
  g.verf([0.075, 0.078, 0.084], 0.5, 0.15).blok(W - 0.05, FL + 1.26, zp, 0.1, 2.52, 1.46, 0.012, 2);
  g.verf([1, 0.97, 0.9], 0.3, 0, 3).blok(W - 0.104, FL + 2.4, zp, 0.012, 0.022, 1.3, 0.004, 1);
  g.leg(geldautomaat(), W - 0.33, FL, zp, PI);
  d.plaat(W - 0.556, FL + 1.1, zp, PI, 0.84, 1.46, 'pin', 1);
  muur(W - 0.28, zp, 0, 0.56, 1.46, 2.5);
  z.g.leg(voetstuk(), W - 0.64, FL, za, PI / 2);
  d.plaat(W - 0.64 - 0.215 - 0.09, FL + 0.78, za - 0.52, PI, 0.14, 0.084, 'auto', 1);
  muur(W - 0.64, za, PI / 2, 1.2, 0.64, 1.0);
  obstakels.push([W - 0.35, zp, 0.85], [W - 0.64, za, 0.9]);
  auto.plek = [W - 0.64, FL + 0.22, za, PI / 2];
  things.push(
    {
      x: W - 1.1,
      z: zp,
      r: 1.2,
      txt: () => 'Geld opnemen',
      go() {
        sfx.piep();
        melding(PIN[pinNr++ % PIN.length]);
      },
    },
    {
      x: W - 1.3,
      z: -154.1,
      r: 1.2,
      txt: () => 'Op de foto (€ 6)',
      go() {
        sfx.shutter();
        setTimeout(() => sfx.shutter(), 700);
        setTimeout(() => sfx.shutter(), 1400);
        melding(FOTO[fotoNr++ % FOTO.length]);
      },
    },
    {
      x: W - 1.4,
      z: za,
      r: 1.2,
      txt: () => 'Muntje in het autootje',
      go() {
        sfx.tick();
        sfx.ok();
        auto.t = 9;
        melding(RIT[ritNr++ % RIT.length]);
      },
    }
  );
}
const PIN = [
    'Uw saldo is vertrouwelijk. De automaat grinnikt.',
    'U kunt opnemen: 10, 20 of contact met uw moeder.',
    'Bonnetje? Dat maakt het alleen maar echter.',
    'Even geduld, wij tellen uw geld. Klaar.',
  ],
  FOTO = [
    "Vier foto's. Op alle vier knippert u.",
    'Paspoort geweigerd: u kijkt te vrolijk.',
    'Mooi. Het gordijn staat er goed op.',
    'De printer is op. De herinnering blijft.',
  ],
  RIT = [
    'Brum brum. U bent te groot, maar het autootje zegt niets.',
    'Rit voltooid: 0 km. Dat haalt u op de A2 niet.',
    'Het kind achter u in de rij is 6 en erg boos.',
  ];
let pinNr = 0,
  fotoNr = 0,
  ritNr = 0;
const auto = { t: 0 };
/** winkelwagens in de hoek van de supermarkt */
function karren(z) {
  const x0 = -277.32,
    z0 = -79.2;
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 9 - r * 3; i++) bij('kar', x0 - r * 0.72, FL, z0 + i * 0.27, PI / 2 + (tint() - 0.5) * 0.02, 1);
  z.g.verf([0.6, 0.6, 0.61], 0.3, 0.85);
  for (const x of [x0 + 0.36, x0 - 0.36, x0 - 1.08])
    z.g.buis(
      [
        [x, FL + 0.02, z0 - 0.7],
        [x, FL + 0.55, z0 - 0.7],
        [x, FL + 0.62, z0 - 0.5],
        [x, FL + 0.62, z0 + 2.9],
        [x, FL + 0.55, z0 + 3.1],
        [x, FL + 0.02, z0 + 3.1],
      ],
      0.022,
      10
    );
  {
    const w = -276.78,
      m = -77.54,
      L = 4.4;
    z.g.verf([0.22, 0.23, 0.245], 0.6).blok(w, FL + 1.98, m, 0.1, 3.96, L, 0.004, 1);
    for (let i = 0; i < 29; i++)
      z.g
        .verf(
          EIK.map(v => v * (0.86 + 0.24 * tint())),
          0.55,
          0.5,
          0,
          1
        )
        .blok(w - 0.068, FL + 1.52, m - L / 2 + 0.1 + i * 0.15, 0.036, 2.8, 0.118, 0.006, 1);
    z.g
      .verf(ANTR, 0.45, 0.2)
      .blok(w - 0.07, FL + 0.055, m, 0.05, 0.11, L, 0.006, 1)
      .blok(w - 0.08, FL + 2.97, m, 0.07, 0.1, L, 0.006, 1);
    z.g.verf([1, 0.93, 0.82], 0.3, 0, 3).blok(w - 0.098, FL + 2.915, m, 0.03, 0.012, L - 0.1, 0.003, 1);
    z.g.verf([0.0, 0.16, 0.45], 0.4).blok(w - 0.1, FL + 2.05, z0 + 1.5, 0.035, 0.66, 1.62, 0.012, 1);
    z.d.plaat(w - 0.1195, FL + 2.05, z0 + 1.5, PI, 1.54, 0.603, 'karren', 1);
    seg(-276.8, -79.74, -276.8, -75.34, 4);
  }
  muur(x0 - 0.36, z0 + 1.2, PI / 2, 3.8, 1.5, 1.1);
  obstakels.push([x0 - 0.36, z0 + 1.2, 1.9]);
  bij('kar', -280.9, FL, -81.2, 0.9, 1);
  kring(-280.9, -81.2, 0.3, 1);
}
/** sprinklers, rookmelders, camera's, roosters en nooduitgangen */
function* kleinespul({ E, M, H, O, N, A, L }) {
  const pr = { melder: melder(), sproeier: sproeier(), camera: camera(), rooster: rooster() },
    hang = (z, n, x, y, zz) => z.k.leg(pr[n], x, FL + y, zz, tint() * 6),
    vlakP = (z, x0, x1, z0, z1, y, stap) => {
      let i = 0;
      for (let x = x0; x <= x1; x += stap)
        for (let q = z0; q <= z1; q += stap)
          hang(z, ['sproeier', 'melder', 'sproeier', 'rooster', 'sproeier', 'camera'][i++ % 6], x, y, q);
    };
  vlakP(A, -290.2, -278, -97, -77, 3.82, 2.9);
  vlakP(N, -186.2, -182.2, -141, -132.4, 3.92, 2.9);
  vlakP(N, -186.2, -182.2, -183, -158.8, 4.2, 3.0);
  vlakP(L, -185.6, -181, -97, -81, 4.1, 2.9);
  yield;
  const arm = (z, x, zz, e) => {
    z.k.verf([0.03, 0.031, 0.034], 0.4, 0.3).buis(
      [
        [x, FL + 3.93, zz + e * 0.85],
        [x, FL + 3.93, zz + e * 0.1],
        [x, FL + 3.9, zz],
      ],
      0.014,
      8
    );
    hang(z, 'camera', x, 3.9, zz);
  };
  for (const x of [-300.5, -262.4, -238, -214]) arm(x < -250 ? E : M, x, mid(x) + 2.4, 1);
  for (const x of [-150, -121, -95, -74]) arm(O, x, mid(x) + (x > -96 ? 1.9 : 2.3), 1);
  const nood = (z, x, zz, h, y, st, a = 'nood') => {
    z.k.verf([0.62, 0.62, 0.61], 0.4, 0.2).blok(x, FL + y, zz, 0.045, 0.165, 0.4, 0.008, 1, h);
    const R = [-sin(h), -cos(h)];
    for (const e of [-1, 1])
      z.k.verf([0.5, 0.5, 0.5], 0.4, 0.6).buis(
        [
          [x + R[0] * e * 0.15, FL + y + 0.08, zz + R[1] * e * 0.15],
          [x + R[0] * e * 0.15, FL + y + 0.08 + st, zz + R[1] * e * 0.15],
        ],
        0.004,
        4
      );
    for (const s of [0, 1])
      z.d.plaat(
        x + cos(h) * (s ? -1 : 1) * 0.024,
        FL + y,
        zz - sin(h) * (s ? -1 : 1) * 0.024,
        h + s * PI,
        0.37,
        0.145,
        s ? (a === 'nood' ? 'noodr' : 'nood') : a,
        4
      );
  };
  nood(E, -315.6, -104.2, 0, 3.35, 3.6);
  nood(E, -268.4, -102.75, 0, 3.05, 2.1);
  nood(M, -226.0, -102.75, PI, 3.05, 2.1);
  nood(H, -199.5, -103.1, PI, 3.3, 3.2);
  nood(O, -168.2, -103.6, 0, 3.3, 3.2);
  nood(O, -145.0, -102.95, 0, 3.05, 2.1);
  nood(O, -106.0, -103.0, PI, 3.05, 2.1);
  nood(O, -70.5, -105.3, PI, 3.2, 4.2);
  nood(N, -184.25, -141.6, PI / 2, 3.52, 0.3);
  nood(N, -183.6, -184.9, PI / 2, 3.55, 0.4);
  nood(L, -183.4, -82.2, PI / 2, 3.5, 0.5);
  yield;
  for (const [z, x, zz, h] of [
    [H, -193.6 + 0.24, -102.7, 0],
    [H, -175.6 - 0.24, -102.7, PI],
    [N, -187.33, -159.6, 0],
  ])
    z.d.plaat(x, FL + 1.62, zz, h, 0.26, 0.156, 'camera');
}
/** groene wand hoog in de noordgang en de strook boven de toiletten */
function groenewand() {
  const g = new Groen(41),
    R = g.R,
    xm = -184.25,
    top = x => FL + 8.8 + 3.15 * sqrt(max(0, 1 - ((x + 184.25) / 3.17) ** 2)),
    N = 900,
    veld = (x, y) => sin(x * 1.3 + y * 0.9) + sin(x * 0.7 - y * 1.7 + 2) * 0.8 + sin(y * 2.3 + x * 0.4) * 0.4;
  let i = 0,
    n = 0;
  while (n < N && i++ < 4000) {
    const x = -187.28 + R() * 6.06,
      y = 7.05 + R() * 7.7;
    if (y > top(x) - 0.12) continue;
    n++;
    const v = veld(x, y),
      nm =
        v > 1.05
          ? 'varen2'
          : v > 0.35
            ? 'klim'
            : v > -0.35
              ? R() < 0.7
                ? 'lob'
                : 'varen'
              : v > -1.1
                ? 'ficus'
                : R() < 0.6
                  ? 'monstera'
                  : 'nest',
      kl = nm === 'klim' || nm === 'ficus',
      a = g.w(0.9),
      l =
        { varen2: 0.62, klim: 0.62, lob: 0.5, varen: 0.72, ficus: 0.52, monstera: 0.46, nest: 0.66 }[nm] *
        (0.8 + R() * 0.45);
    g.blad(
      [x, y + (kl ? 0.15 : 0), -156.84 + R() * 0.1],
      kl ? [g.w(0.3), -1, 0.35 + R() * 0.3] : [sin(a), 0.1 + g.w(0.5), 0.9 + R() * 0.5],
      kl ? [0, 0.25, 1] : [0, 1, 0.3],
      l,
      nm,
      {
        buig: kl ? 0.5 : 1.7,
        vouw: 0.16,
        n: 3,
        kl: groenTint(R, 0.18, 0.12).map(q => q * (v > 0.35 ? 1.12 : 0.95)),
        a0: 0.45,
        a1: 1,
        bol: () => [0, 0.25, 0.97],
        bk: 0.5,
        zw: 0.4,
      }
    );
  }
  return g.build();
}
function strook(S) {
  const g = new Groen(43),
    R = g.R,
    L = S.s1 - S.s0;
  for (let i = 0; i < 260; i++) {
    const s = S.s0 + 0.06 + R() * (L - 0.12),
      y = S.y0 + 0.05 + R() * (S.y1 - S.y0 - 0.06),
      hoog = y > S.y1 - 0.2,
      nm = hoog ? 'spar' : ['varen2', 'lob', 'klim', 'varen2', 'nest', 'lob', 'ficus'][floor(R() * 7)],
      a = g.w(1),
      d = plus([S.n[2] * sin(a), 0.15 + g.w(0.5) + (hoog ? 0.5 : 0), -S.n[0] * sin(a)], S.n, 0.9);
    nm === 'klim'
      ? g.blad(S.P(s, y, 0.1), [g.w(0.3), -1, 0.4 * S.n[2]], S.n, 0.34, nm, {
          buig: 0.4,
          n: 2,
          kl: groenTint(R),
          a0: 0.6,
        })
      : g.blad(S.P(s, y, 0.07), d, [0, 1, 0.2], (hoog ? 0.36 : 0.34) * (0.8 + R() * 0.5), nm, {
          buig: 1.3,
          vouw: 0.18,
          n: 3,
          kl: groenTint(R, 0.18, 0.12).map(q => q * (hoog ? 0.8 : 1.05)),
          a0: 0.4,
          bol: () => [S.n[0], 0.3, S.n[2]],
          bk: 0.45,
          zw: 0.3,
        });
  }
  return g.build();
}

// ================= seizoenen: het ronde podium in de hal en slingers in de passage
const SX = -190.2,
  SZ = -107.6,
  SY = FL + 0.24,
  toneel = {};
/** kerstboom van zeven meter */
function kerstboom() {
  const g = new Groen(61),
    R = g.R,
    H = 6.9,
    y0 = 0.55,
    breed = t => 1.62 * (1 - t) ** 0.86 + 0.05;
  g.tak(
    [
      [0, 0, 0],
      [0, H * 0.5, 0],
      [0, H, 0],
    ],
    0.12,
    0.02,
    10,
    [0.1, 0.065, 0.04]
  );
  g.kern([0, H * 0.3, 0], 0.62, 12, 10, [0.006, 0.016, 0.008], 3.1);
  const N = 1150;
  for (let i = 0; i < N; i++) {
    const t = 1 - sqrt(1 - (i + 0.5) / N),
      a = i * 2.39996 + g.w(0.2),
      r = breed(t),
      y = y0 + t * (H - y0),
      u = [cos(a), 0, sin(a)],
      q = 0.35 + R() * 0.42,
      l = (0.34 + r * 0.42) * (0.85 + R() * 0.3);
    g.blad(
      [u[0] * r * q, y + 0.1, u[2] * r * q],
      [u[0], 0.28 - 0.35 * (1 - t) + g.w(0.18), u[2]],
      [-u[0] * 0.4, 1, -u[2] * 0.4],
      l,
      'spar',
      {
        buig: 0.45 + R() * 0.5,
        vouw: 0.12,
        n: 2,
        kl: groenTint(R, 0.18, 0.06).map((v, k) => v * [0.8, 0.95, 0.92][k]),
        a0: 0.28 + q * 0.3,
        a1: 1,
        bol: () => eenh([u[0], 0.55, u[2]]),
        bk: 0.55,
        zw: 0.2,
      }
    );
  }
  g.breed = breed;
  g.H = H;
  g.y0 = y0;
  return g;
}
const geef = (g, v, x, y, z, h, s, kl) => g.leg(v, x, y, z, h, s, kl),
  KERST = [
    [0.62, 0.012, 0.016],
    [0.74, 0.46, 0.13],
    [0.7, 0.69, 0.66],
    [0.36, 0.008, 0.02],
  ];
function strik(g, x, y, z, w, h, d, a, k, lint) {
  g.verf(k, 0.42).blok(x, y + h / 2, z, w, h, d, 0.012, 1, a);
  g.verf(
    k.map(v => v * 0.92),
    0.42
  ).blok(x, y + h - 0.03, z, w + 0.02, 0.075, d + 0.02, 0.008, 1, a);
  g.verf(lint, 0.25, 0.35)
    .blok(x, y + h / 2 + 0.004, z, w * 0.14, h + 0.014, d + 0.026, 0.004, 1, a)
    .blok(x, y + h / 2 + 0.004, z, w + 0.026, h + 0.014, d * 0.14, 0.004, 1, a);
  for (const e of [0, 1, 2, 3])
    g.at(
      x + cos(a + (e * PI) / 2 + 0.6) * w * 0.13,
      y + h + 0.045,
      z - sin(a + (e * PI) / 2 + 0.6) * w * 0.13,
      0,
      a + (e * PI) / 2 + 0.6,
      0.5
    ).add(new T.TorusGeometry(w * 0.11, w * 0.028, 6, 14).scale(1, 0.62, 1));
}
const SEIZ = {
  *winter(z) {
    const { g, d, b } = z,
      t = kerstboom(),
      R = rng(8);
    const p0 = t.p.length;
    for (let i = 0; i < p0; i += 3) {
      t.p[i] += SX;
      t.p[i + 1] += SY;
      t.p[i + 2] += SZ;
    }
    b.push(t);
    yield;
    const L = [],
      B = [];
    for (let i = 0; i < 300; i++) {
      const q = 1 - sqrt(1 - (i + 0.5) / 300),
        a = i * 2.39996 * 1.37,
        r = t.breed(q) * 1.04 + 0.07;
      L.push([SX + cos(a) * r, SY + t.y0 + q * (t.H - t.y0) + 0.02, SZ + sin(a) * r, 0, 0.62]);
    }
    for (let i = 0; i < 128; i++) {
      const q = 1 - sqrt(1 - (i + 0.5) / 128),
        a = i * 2.39996 + 0.8,
        r = t.breed(q) * (1.0 + 0.08 * R()) + 0.05;
      B.push([
        SX + cos(a) * r,
        SY + t.y0 - 0.06 + q * (t.H - t.y0),
        SZ + sin(a) * r,
        R() * 6,
        0.075 + 0.045 * R() * (1.3 - q),
        KERST[[0, 1, 0, 2, 1, 3, 0][i % 7]],
      ]);
    }
    g.verf([1, 0.74, 0.36], 0.3, 0.2, 3);
    {
      const P = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5 + PI / 2,
          r = i & 1 ? 0.15 : 0.36;
        P.push([cos(a) * r, sin(a) * r]);
      }
      const c = [SX, SY + t.H + 0.3, SZ],
        w = 0.75;
      for (const e of [-1, 1])
        for (let i = 0; i < 10; i++) {
          const a = P[i],
            q = P[(i + 1) % 10],
            v = r => [c[0] + r[0] * cos(w), c[1] + r[1], c[2] + r[0] * sin(w)],
            m = [c[0] - sin(w) * e * 0.09, c[1], c[2] + cos(w) * e * 0.09],
            A = v(a),
            Q = v(q),
            n = eenh(kruis(plus(A, m, -1), plus(Q, m, -1))),
            s = dot(n, [-sin(w) * e, 0, cos(w) * e]) < 0 ? -1 : 1;
          g.vl(
            [m, A, Q],
            n.map(x => x * s)
          );
        }
    }
    const K = [
      [0.42, 0.012, 0.02],
      [0.05, 0.16, 0.09],
      [0.66, 0.63, 0.56],
      [0.58, 0.4, 0.12],
      [0.03, 0.06, 0.16],
    ];
    [
      [0.95, 0.5, 0.46, 0.4],
      [1.15, 1.35, 0.34, 0.3],
      [1.05, 2.3, 0.52, 0.36],
      [1.2, 3.1, 0.3, 0.42],
      [0.98, 4.0, 0.44, 0.52],
      [1.18, 4.75, 0.36, 0.28],
      [1.02, 5.6, 0.5, 0.34],
      [1.36, 1.9, 0.24, 0.2],
      [1.38, 5.15, 0.22, 0.24],
    ].forEach(([r, a, w, h], i) =>
      strik(
        g,
        SX + cos(a) * r,
        SY,
        SZ + sin(a) * r,
        w,
        h,
        w * (0.8 + (i % 3) * 0.15),
        a * 1.7,
        K[i % 5],
        i % 2 ? [0.7, 0.45, 0.13] : [0.68, 0.67, 0.64]
      )
    );
    // slingers: guirlande van dennengroen dwars over de passage
    const s = new Groen(62),
      l = [];
    const guir = (A, C, zak, dik = 0.17) => {
      const n = Math.round(hyp(...plus(C, A, -1)) * 21),
        P = t => [lerp(A[0], C[0], t), lerp(A[1], C[1], t) - zak * 4 * t * (1 - t), lerp(A[2], C[2], t)];
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          p = P(t),
          D = eenh(plus(P(min(1, t + 0.02)), P(max(0, t - 0.02)), -1)),
          S = dwars(D),
          W = kruis(D, S),
          a = i * 2.39996,
          u = plus(
            S.map(v => v * cos(a)),
            W,
            sin(a)
          );
        s.blad(p, plus(u, D, i & 1 ? 0.8 : -0.8), D, dik * (1.1 + s.R() * 0.5), 'spar', {
          buig: 0.5,
          vouw: 0.1,
          n: 1,
          kl: groenTint(s.R, 0.16, 0.05).map(v => v * 0.9),
          a0: 0.4,
          bol: () => u,
          bk: 0.5,
        });
        if (i % 6 === 2) L.push([p[0] + u[0] * dik * 0.8, p[1] + u[1] * dik * 0.8, p[2] + u[2] * dik * 0.8, 0, 0.62]);
        if (i % 14 === 5)
          B.push([
            p[0] + u[0] * dik * 0.7,
            p[1] - dik * 0.75,
            p[2] + u[2] * dik * 0.7,
            0,
            0.055,
            KERST[((i / 14) | 0) % 3],
          ]);
      }
    };
    for (const x of [-236.5, -223.8, -205.5, -161.5, -144.6, -130.8, -117.2, -103.8, -90.6, -77.4]) {
      const m = mid(x),
        w = x > -96 ? 1.95 : 2.35;
      for (const e of [-1, 1]) guir([x, FL + 5.0, m + e * w], [x, FL + 6.0, m], 0.55);
    }
    yield;
    for (let i = 0; i < 6; i++) guir([-315 + i * 3.6, FL + 5.3, -108.6], [-315 + (i + 1) * 3.6, FL + 5.3, -108.6], 0.5);
    const S = z.strook;
    if (S) {
      guir([S[0][0], S[0][1], S[0][2]], [S[1][0], S[1][1], S[1][2]], 0.05, 0.2);
      for (let i = 0; i < 34; i++) {
        const t = (i + 0.5) / 34;
        B.push([
          lerp(S[0][0], S[1][0], t),
          S[0][1] - 0.06 + R() * 0.22,
          S[0][2] + 0.22,
          0,
          0.045 + R() * 0.03,
          KERST[i % 3],
        ]);
      }
    }
    b.push(s);
    z.reeks = [
      ['kerstbal', B],
      ['lampje', L],
    ];
  },
  *lente(z) {
    const { g, d, b } = z,
      R = rng(21),
      n = new Groen(63);
    g.verf([0.1, 0.17, 0.035], 0.9, 0, 0, 10).bol(SX, SY - 0.55, SZ, 1.62, 32, 12, 0.42);
    for (let i = 0; i < 520; i++) {
      const a = R() * TAU,
        r = sqrt(R()) * 1.6,
        u = [cos(a), 0, sin(a)];
      n.blad(
        [SX + u[0] * r, SY - 0.55 + sqrt(max(0, 1 - (r / 1.62) ** 2)) * 0.68, SZ + u[2] * r],
        [u[0] * 0.4 + n.w(0.4), 1, u[2] * 0.4 + n.w(0.4)],
        u,
        0.16 + R() * 0.16,
        'nest',
        { buig: 0.9, vouw: 0.3, n: 2, kl: groenTint(R, 0.2, 0.1), a0: 0.5, br: 0.34 }
      );
    }
    const ei = (x, zz, y, h, kan, dr, k) => {
      const v = V();
      v.verf(k, 0.3, 0, 0, 9);
      const o = 0,
        a = 28,
        m = 20;
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= a; j++) {
          const t = (i / m) * PI,
            f = (j / a) * TAU,
            yy = cos(t),
            r = sin(t) * (0.72 - 0.1 * yy),
            nn = eenh([cos(f) * sin(t), yy * 0.72 + 0.1 * sin(t) ** 2, sin(f) * sin(t)]);
          v.rm = [0.3, 0.5 + yy * 0.5, 0];
          v.hk([(cos(f) * r * h) / 2, (yy * h) / 2, (sin(f) * r * h) / 2], nn);
          if (i && j) {
            const e = (i - 1) * (a + 1) + j - 1;
            v.vier(e, e + 1, e + a + 2, e + a + 1);
          }
        }
      const q = new T.Quaternion().setFromEuler(new T.Euler(kan, dr, 0)),
        w = new T.Vector3();
      for (let i = 0; i < v.p.length; i += 3) {
        for (const A of [v.p, v.n]) {
          w.set(A[i], A[i + 1], A[i + 2]).applyQuaternion(q);
          A[i] = w.x;
          A[i + 1] = w.y;
          A[i + 2] = w.z;
        }
      }
      g.leg(v, SX + x, SY + y, SZ + zz, 0, 1);
    };
    ei(-0.35, -0.25, 0.92, 1.75, 0.1, 0.4, [0.1, 0.34, 0.62]);
    ei(0.62, 0.1, 0.62, 1.18, -0.16, 1.2, [0.78, 0.16, 0.3]);
    ei(-0.72, 0.72, 0.44, 0.86, 0.22, 2.2, [0.8, 0.5, 0.05]);
    ei(0.25, 0.95, 0.36, 0.72, 1.25, 0.5, [0.16, 0.46, 0.22]);
    ei(-1.18, -0.35, 0.34, 0.66, -0.3, 3.0, [0.46, 0.2, 0.56]);
    ei(1.18, -0.62, 0.32, 0.62, 1.3, 2.1, [0.1, 0.52, 0.54]);
    yield;
    // paashaas van porselein
    {
      const W = [0.8, 0.79, 0.76],
        x = SX + 0.55,
        zz = SZ - 0.85,
        y = SY - 0.05;
      g.verf(W, 0.16);
      const h = V();
      h.verf(W, 0.16)
        .ringen(
          [
            [0, 0.1, 0.12],
            [0.05, 0.27, 0.3],
            [0.3, 0.34, 0.36],
            [0.62, 0.28, 0.3],
            [0.88, 0.18, 0.2],
            [0.98, 0.13, 0.15],
          ],
          26
        )
        .bol(0.05, 1.14, 0, 0.215, 24, 16, 1.0)
        .bol(0.19, 1.08, 0, 0.115, 18, 12, 0.85)
        .bol(0.26, 0.16, 0.2, 0.13, 16, 10, 0.62)
        .bol(0.26, 0.16, -0.2, 0.13, 16, 10, 0.62)
        .bol(0.24, 0.6, 0.16, 0.085, 14, 10, 1.3)
        .bol(0.24, 0.6, -0.16, 0.085, 14, 10, 1.3)
        .bol(-0.32, 0.24, 0, 0.13, 14, 10);
      for (const e of [-1, 1]) {
        h.ringen(
          [
            [1.26, 0.045, 0.055, -0.02, e * 0.09],
            [1.4, 0.055, 0.085, -0.05, e * 0.125],
            [1.62, 0.05, 0.085, -0.1, e * 0.155],
            [1.8, 0.034, 0.058, -0.15, e * 0.17],
            [1.88, 0.006, 0.008, -0.17, e * 0.172],
          ],
          16
        );
        h.verf([0.74, 0.38, 0.4], 0.4)
          .bol(0.27, 1.115, 0, 0.028, 10, 8)
          .verf([0.02, 0.02, 0.02], 0.1)
          .bol(0.2, 1.2, e * 0.095, 0.026, 10, 8)
          .verf(W, 0.16);
      }
      g.leg(h, x, y, zz, -PI / 2 + 0.5, 1.12);
    }
    const P = [
        [0.72, 0.03, 0.05],
        [0.8, 0.52, 0.03],
        [0.72, 0.22, 0.42],
        [0.8, 0.78, 0.7],
        [0.42, 0.06, 0.34],
      ],
      tu = [];
    for (let i = 0; i < 74; i++) {
      const a = R() * TAU,
        r = 1.0 + R() * 0.58;
      tu.push([
        SX + cos(a) * r,
        SY - 0.02 + (1.6 - r) * 0.22,
        SZ + sin(a) * r,
        R() * 6,
        0.82 + R() * 0.4,
        P[floor((a / TAU) * 9.99) % 5],
      ]);
    }
    b.push(n);
    z.reeks = [
      ['tulp', tu],
      ['steel', tu.map(q => [...q.slice(0, 5), [0.85 + R() * 0.3, 1, 0.9]])],
    ];
  },
  *zomer(z) {
    const { g, d, b } = z,
      R = rng(22);
    g.verf([0.62, 0.5, 0.32], 0.95, 0, 0, 14);
    {
      const O = [];
      for (let i = 0; i <= 14; i++) {
        const r = [];
        for (let j = 0; j <= 40; j++) {
          const a = (j / 40) * TAU,
            q = (i / 14) * 1.64;
          r.push([
            SX + cos(a) * q,
            SY + (0.09 + 0.05 * sin(cos(a) * q * 3.1) * cos(sin(a) * q * 2.7)) * clamp((1.66 - q) * 5, 0, 1),
            SZ + sin(a) * q,
          ]);
        }
        O.push(r);
      }
      g.at().grid(O, true);
    }
    yield;
    const wit = [0.8, 0.79, 0.77];
    g.verf(wit, 0.3).buis(
      [
        [SX + 0.15, SY, SZ - 0.3],
        [SX + 0.32, SY + 2.55, SZ - 0.42],
      ],
      0.024,
      10
    );
    {
      const c = [SX + 0.32, SY + 2.5, SZ - 0.42],
        v = V();
      v.verf([0.78, 0.04, 0.05], 0.85, 0, 0, 13);
      const G3 = [];
      for (let i = 0; i <= 6; i++) {
        const r = [];
        for (let j = 0; j <= 40; j++) {
          const a = (j / 40) * TAU,
            q = i / 6,
            sch = 1 + 0.035 * abs(cos(a * 4)) * q;
          r.push([cos(a) * 1.45 * q * sch, 0.1 - 0.52 * q * q - 0.05 * abs(sin(a * 4)) * q, sin(a) * 1.45 * q * sch]);
        }
        G3.push(r);
      }
      v.at()
        .grid(G3, true)
        .at()
        .grid(G3.map(r => r.map(p => [p[0], p[1] - 0.006, p[2]])));
      v.verf(wit, 0.3);
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) / 8) * TAU;
        v.buis(
          [
            [0, 0.06, 0],
            [cos(a) * 0.8, -0.09, sin(a) * 0.8],
            [cos(a) * 1.42, -0.45, sin(a) * 1.42],
          ],
          0.007,
          5
        );
      }
      v.bol(0, 0.14, 0, 0.035, 10, 8);
      g.leg(v, c[0], c[1], c[2], 0, 1);
    }
    // strandstoelen, bal, emmer en een opblaasflamingo
    const stoel = k => {
      const v = V(),
        h = [0.44, 0.27, 0.12];
      for (const e of [-1, 1])
        v.verf(h, 0.6)
          .buis(
            [
              [-0.55, 0, e * 0.29],
              [0.62, 0.52, e * 0.29],
            ],
            0.018,
            8
          )
          .buis(
            [
              [0.45, 0, e * 0.32],
              [-0.62, 1.05, e * 0.32],
            ],
            0.018,
            8
          );
      v.buis(
        [
          [-0.62, 1.05, -0.32],
          [-0.62, 1.05, 0.32],
        ],
        0.018,
        8
      ).buis(
        [
          [0.62, 0.52, -0.29],
          [0.62, 0.52, 0.29],
        ],
        0.018,
        8
      );
      for (const kant of [0, 1])
        for (let s = 0; s < 6; s++) {
          v.verf(s & 1 ? [0.78, 0.76, 0.7] : k, 0.92, 0, 0, 5);
          const r = [];
          for (let i = 0; i <= 12; i++) {
            const t = i / 12,
              x = lerp(-0.6, 0.6, t),
              y = lerp(1.03, 0.51, t) - 0.4 * 4 * t * (1 - t) * (1.15 - 0.3 * t) * 0.72;
            r.push([
              [x, y - kant * 0.004, -0.27 + s * 0.09],
              [x, y - kant * 0.004, -0.27 + (s + 1) * 0.09],
            ]);
          }
          v.at().grid(r, !kant);
        }
      return v;
    };
    g.leg(stoel([0.02, 0.18, 0.46]), SX - 0.62, SY + 0.08, SZ + 0.1, -PI / 2 - 0.35, 1);
    g.leg(stoel([0.7, 0.1, 0.05]), SX + 0.55, SY + 0.08, SZ + 0.42, -PI / 2 + 0.3, 1);
    {
      const v = V();
      for (let k = 0; k < 6; k++) {
        v.verf(
          [
            [0.8, 0.78, 0.74],
            [0.76, 0.03, 0.04],
            [0.8, 0.78, 0.74],
            [0.02, 0.22, 0.62],
            [0.8, 0.78, 0.74],
            [0.82, 0.56, 0.02],
          ][k],
          0.25
        );
        v.at().add(new T.SphereGeometry(0.21, 8, 14, (k * PI) / 3, PI / 3));
      }
      g.leg(v, SX - 1.15, SY + 0.3, SZ + 0.75, 0.5, 1);
    }
    g.verf([0.02, 0.3, 0.62], 0.35).draai(
      SX + 1.15,
      SY + 0.07,
      SZ + 0.02,
      [
        [0.085, 0],
        [0.115, 0.2],
        [0.122, 0.205, 0.004],
        [0.112, 0.206],
        [0.08, 0.03],
      ],
      22
    );
    g.verf([0.8, 0.52, 0.02], 0.4).buis(
      [
        [SX + 1.1, SY + 0.12, SZ + 0.25],
        [SX + 1.32, SY + 0.42, SZ + 0.3],
      ],
      0.01,
      8
    );
    {
      const v = V(),
        K = [0.8, 0.17, 0.3];
      v.verf(K, 0.16);
      v.at(0, 0.2, 0, PI / 2).add(new T.TorusGeometry(0.4, 0.19, 18, 40));
      v.buis(
        [
          [0.36, 0.3, 0],
          [0.52, 0.62, 0],
          [0.5, 0.92, 0],
          [0.34, 1.08, 0],
          [0.22, 1.02, 0],
        ],
        0.105,
        16,
        0.085
      );
      v.bol(0.24, 1.04, 0, 0.125, 18, 14);
      v.verf([0.8, 0.78, 0.75], 0.16)
        .bol(0.115, 1.0, 0, 0.062, 14, 10)
        .verf([0.012, 0.012, 0.013], 0.16)
        .buis(
          [
            [0.1, 0.99, 0],
            [0.02, 0.94, 0],
            [0.0, 0.87, 0],
          ],
          0.04,
          12,
          0.012
        );
      for (const e of [-1, 1]) v.verf([0.01, 0.01, 0.01], 0.1).bol(0.22, 1.08, e * 0.112, 0.018, 8, 6);
      v.verf(K, 0.16).bol(-0.44, 0.42, 0, 0.13, 14, 10, 1.3);
      g.leg(v, SX + 0.05, SY + 0.1, SZ + 1.02, PI + 0.35, 0.82);
    }
    b.push(palm(23, 0.95));
    z.palm = [SX - 0.75, SY + 0.05, SZ - 0.85];
  },
  *herfst(z) {
    const { g, d, b } = z,
      R = rng(24),
      n = new Groen(64),
      H = [0.46, 0.32, 0.11];
    g.verf(H, 0.95, 0, 0, 10);
    for (const [x, y, zz, a] of [
      [-0.55, 0.24, -0.55, 0.2],
      [0.5, 0.24, -0.75, -0.25],
      [-0.95, 0.24, 0.35, 1.4],
      [-0.05, 0.72, -0.68, 0.05],
    ]) {
      g.verf(H, 0.95, 0, 0, 10).blok(SX + x, SY + y, SZ + zz, 0.98, 0.47, 0.5, 0.05, 2, a);
      for (const e of [-0.24, 0.24])
        g.verf([0.5, 0.1, 0.04], 0.8).blok(
          SX + x + cos(a) * e,
          SY + y,
          SZ + zz - sin(a) * e,
          0.014,
          0.482,
          0.512,
          0.05,
          1,
          a
        );
    }
    yield;
    // vogelverschrikker met pompoenhoofd
    {
      const v = V();
      v.verf([0.26, 0.15, 0.07], 0.9)
        .buis(
          [
            [0, 0, 0],
            [0, 1.9, 0],
          ],
          0.03,
          8
        )
        .buis(
          [
            [0, 1.36, -0.72],
            [0, 1.36, 0.72],
          ],
          0.024,
          8
        );
      v.verf([0.3, 0.035, 0.03], 0.95, 0, 0, 5).ringen(
        [
          [0.7, 0.21, 0.3],
          [0.72, 0.22, 0.31],
          [1.0, 0.19, 0.27],
          [1.25, 0.17, 0.26],
          [1.42, 0.13, 0.24],
          [1.5, 0.07, 0.1],
        ],
        24
      );
      for (const e of [-1, 1])
        v.buis(
          [
            [0, 1.38, e * 0.16],
            [0.01, 1.35, e * 0.4],
            [0, 1.36, e * 0.62],
          ],
          0.085,
          12,
          0.1
        );
      v.verf([0.05, 0.075, 0.15], 0.95, 0, 0, 5).ringen(
        [
          [0.3, 0.17, 0.22],
          [0.32, 0.18, 0.23],
          [0.6, 0.17, 0.25],
          [0.76, 0.2, 0.28],
        ],
        22
      );
      for (let i = 0; i < 46; i++) {
        const e = i & 1 ? 1 : -1,
          w = R();
        v.verf(H, 0.9).buis(
          i < 30
            ? [
                [0, 1.36 + (R() - 0.5) * 0.1, e * 0.6],
                [(R() - 0.5) * 0.16, 1.3 + (R() - 0.5) * 0.22, e * (0.74 + R() * 0.1)],
              ]
            : [
                [(R() - 0.5) * 0.3, 0.32, (R() - 0.5) * 0.36],
                [(R() - 0.5) * 0.44, 0.14 + R() * 0.1, (R() - 0.5) * 0.5],
              ],
          0.005,
          3,
          0.002
        );
      }
      v.leg(pompoen(), 0, 1.5, 0, 0, 0.215, [0.8, 0.26, 0.03]);
      v.verf([0.01, 0.008, 0.006], 0.9);
      for (const e of [-1, 1])
        v.vl(
          [
            [0.205, 1.735, e * 0.1],
            [0.222, 1.735, e * 0.035],
            [0.212, 1.8, e * 0.065],
          ],
          [1, 0.1, 0]
        );
      v.vl(
        [
          [0.205, 1.65, -0.1],
          [0.222, 1.625, 0],
          [0.205, 1.65, 0.1],
          [0.216, 1.605, 0.05],
          [0.216, 1.605, -0.05],
        ],
        [1, 0, 0]
      );
      v.verf([0.42, 0.29, 0.11], 0.9, 0, 0, 10).draai(
        0,
        1.86,
        0,
        [
          [0.4, -0.015],
          [0.41, 0, 0.006],
          [0.18, 0.035, 0.03],
          [0.155, 0.2, 0.05],
          [0.03, 0.235],
        ],
        26
      );
      v.verf([0.25, 0.02, 0.02], 0.9, 0, 0, 5).draai(
        0,
        1.9,
        0,
        [
          [0.182, 0],
          [0.176, 0.05],
        ],
        24
      );
      g.leg(v, SX + 0.72, SY, SZ + 0.15, -PI / 2 + 0.35, 1);
    }
    const po = [],
      K = [
        [0.8, 0.26, 0.03],
        [0.74, 0.2, 0.02],
        [0.78, 0.34, 0.06],
        [0.7, 0.62, 0.46],
        [0.36, 0.3, 0.1],
      ];
    for (const [x, y, zz, s] of [
      [-0.95, 0, 1.12, 0.34],
      [-0.38, 0, 1.22, 0.27],
      [0.1, 0, 0.98, 0.22],
      [-0.55, 0, 0.82, 0.2],
      [-1.05, 0.47, 0.35, 0.24],
      [-0.42, 0.47, -0.4, 0.2],
      [-0.1, 0.95, -0.66, 0.27],
      [0.62, 0.47, -0.62, 0.22],
      [1.28, 0, 0.72, 0.26],
      [1.32, 0, -0.25, 0.2],
      [1.02, 0, 1.08, 0.17],
      [-1.42, 0, -0.3, 0.22],
      [0.42, 0, 1.36, 0.15],
      [-1.38, 0, 0.72, 0.16],
      [0.32, 0, 0.62, 0.15],
      [0.3, 0.95, -0.7, 0.14],
    ])
      po.push([SX + x, SY + y, SZ + zz, R() * 6, s, K[floor(R() * 5)]]);
    for (let i = 0; i < 190; i++) {
      const a = R() * TAU,
        r = sqrt(R()) * 1.62;
      n.blad(
        [SX + cos(a) * r, SY + 0.012, SZ + sin(a) * r],
        [cos(i), 0.1 + R() * 0.4, sin(i)],
        [0, 1, 0],
        0.11 + R() * 0.09,
        'croton',
        {
          buig: 0.4,
          vouw: 0.3,
          n: 2,
          kl: [
            [2.2, 1.1, 0.5],
            [1.7, 0.5, 0.3],
            [2.4, 1.6, 0.4],
            [1.3, 0.7, 0.4],
          ][i % 4],
          a0: 0.8,
        }
      );
    }
    b.push(n);
    z.reeks = [['pompoen', po]];
  },
};
const pompoen = () => {
    const v = V();
    v.verf(WIT, 0.38);
    const a = 48,
      m = 16;
    for (let i = 0; i <= m; i++)
      for (let j = 0; j <= a; j++) {
        const t = (i / m) * PI,
          f = (j / a) * TAU,
          rib = 1 - 0.1 * (1 - abs(cos(f * 5))) ** 2 * sin(t),
          r = sin(t) ** 0.8 * rib,
          y = 0.78 + cos(t) * 0.78 * (1 - 0.18 * exp6(sin(t)));
        v.hk([cos(f) * r, y, sin(f) * r], eenh([cos(f) * sin(t), cos(t) * 1.1, sin(f) * sin(t)]));
        if (i && j) {
          const e = (i - 1) * (a + 1) + j - 1;
          v.vier(e, e + 1, e + a + 2, e + a + 1);
        }
      }
    v.verf([0.24, 0.42, 0.12], 0.8).buis(
      [
        [0, 1.3, 0],
        [0.02, 1.52, 0],
        [0.1, 1.7, 0.03],
      ],
      0.1,
      9,
      0.075
    );
    return v;
  },
  exp6 = s => Math.exp(-6 * s);
const steel = () => {
  const v = V();
  v.verf([0.1, 0.24, 0.05], 0.6).buis(
    [
      [0, 0, 0],
      [0.01, 0.16, 0],
      [0, 0.32, 0.01],
    ],
    0.006,
    5
  );
  for (const e of [0, 2.4]) {
    v.verf([0.09, 0.24, 0.07], 0.55);
    v.blad([0, 0, 0], e, 1.25, 0.26, 0.035, 0.5, 0.3, 4);
  }
  return v;
};
const tulp = () => {
  const v = V();
  v.verf(WIT, 0.5);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3 + (i & 1) * 0.2,
      r = i & 1 ? 0.026 : 0.032,
      G4 = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5,
        w = 0.03 * sin(PI * (0.18 + 0.8 * t)) ** 0.8,
        q = r * sin(PI * (0.12 + 0.62 * t)) ** 0.7 * 1.1,
        y = 0.315 + t * 0.085,
        row = [];
      for (const e of [-1, 0, 1])
        row.push([cos(a) * q - sin(a) * w * e * (1 - 0.12 * abs(e)), y, sin(a) * q + cos(a) * w * e]);
      G4.push(row);
    }
    v.at().grid(G4).at().grid(G4, true);
  }
  return v;
};
/** podium per seizoen, pas gebouwd als het nodig is */
function* bouwSeizoen(naam) {
  const z = (toneel[naam] = { g: new Vorm(), d: new Druk(), b: [], strook: toneel.strook, groep: new T.Group() });
  const { g, d } = z;
  groep.add(z.groep);
  z.groep.visible = season.name === naam;
  g.verf([0.7, 0.69, 0.67], 0.4).draai(
    SX,
    FL,
    SZ,
    [
      [1.66, 0],
      [1.66, 0.05],
      [1.74, 0.055, 0.005],
      [1.74, 0.22, 0.015],
      [1.7, 0.235],
    ],
    64
  );
  g.verf(
    { winter: [0.4, 0.008, 0.014], lente: [0.12, 0.2, 0.05], zomer: [0.6, 0.48, 0.3], herfst: [0.34, 0.22, 0.09] }[
      naam
    ],
    0.96,
    0,
    0,
    naam === 'winter' ? 5 : 14
  ).wikkel(
    rond(1.705, 16),
    [
      [0, 0.234, 0, 1],
      [-0.6, 0.238, 0, 1],
    ],
    { x: SX, y: FL, z: SZ }
  );
  d.plaat(SX, FL + 0.137, SZ + 1.746, -PI / 2, 0.52, 0.139, 'seizoen');
  yield* SEIZ[naam](z);
  yield;
  const m = mes(g);
  z.groep.add(m, d.mesh());
  yield;
  z.b.forEach(q => {
    const k = new T.Mesh(q.build(), bladM);
    if (q instanceof Groen && z.palm && z.b.length === 1) k.position.set(...z.palm);
    k.castShadow = k.receiveShadow = true;
    z.groep.add(inVloer(k));
  });
  yield;
  for (const [n, L] of z.reeks || []) {
    const M = {
      kerstbal: () => [kerstbal(14, 10), kerstbal(7, 5)],
      lampje: () => [lampje(), lampje(1)],
      tulp: () => [tulp()],
      steel: () => [steel()],
      pompoen: () => [pompoen()],
    }
      [n]()
      .map(v => v.build());
    new Reeks(z.groep, spulM, M[0], M[1], L, { D: 14, R: 90, schaduw: n === 'pompoen' });
    if (n === 'lampje') gloedPunten.push(...L.map(q => [q[0], q[1], q[2], 0.1, naam]));
  }
  nieuwBeeld = true;
}
const kerstbal = (a, b) => {
    const v = V();
    v.verf(WIT, 0.13, 0.85).bol(0, 0, 0, 1, a, b);
    v.verf([0.7, 0.55, 0.25], 0.3, 0.9).draai(
      0,
      0.95,
      0,
      [
        [0.16, 0],
        [0.16, 0.14],
        [0, 0.16],
      ],
      8
    );
    return v;
  },
  lampje = ver => {
    const v = V();
    v.verf([1, 0.62, 0.27], 0.3, 0, 2).bol(0, -0.03, 0, 0.024, ver ? 6 : 10, ver ? 4 : 8, 1.25);
    if (!ver)
      v.verf([0.012, 0.012, 0.013], 0.6).draai(
        0,
        0,
        0,
        [
          [0.011, -0.012],
          [0.012, 0.012],
          [0, 0.014],
        ],
        8
      );
    return v;
  };

// ================= tekeningetjes van eten: wit krijt op zwart, herhaalt naadloos
let dood = null;
export function doodle() {
  if (dood) return dood;
  const N = 512,
    C = new OffscreenCanvas(N, N),
    g = C.getContext('2d'),
    R = rng(31),
    j = a => (R() * 2 - 1) * a;
  g.fillStyle = '#000';
  g.fillRect(0, 0, N, N);
  g.lineCap = g.lineJoin = 'round';
  const L = (P, b = 2.6) => {
      for (const [w, a] of [
        [b, 0.95],
        [b * 2.1, 0.16],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = `rgba(255,255,255,${a})`;
        g.beginPath();
        P.forEach((q, i) => (q.length > 2 ? g.bezierCurveTo(...q) : i ? g.lineTo(...q) : g.moveTo(...q)));
        g.stroke();
      }
    },
    O = (x, y, r, a0 = 0, a1 = TAU, ry = r) => {
      for (const [w, a] of [
        [2.6, 0.95],
        [5.4, 0.16],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = `rgba(255,255,255,${a})`;
        g.beginPath();
        g.ellipse(x, y, r, ry, 0, a0, a1);
        g.stroke();
      }
    };
  const D = {
    burger() {
      L([
        [-34, -4],
        [-36, -34, 36, -34, 34, -4],
        [-34, -4],
      ]);
      L([
        [-37, 4],
        [-24, 12, -16, -2, -6, 5],
        [6, 13, 14, -2, 24, 5],
        [30, 10, 36, 6, 38, 3],
      ]);
      L(
        [
          [-34, 11],
          [34, 11],
        ],
        4
      );
      L([
        [-34, 18],
        [34, 18],
        [34, 32, 24, 32, 20, 32],
        [-20, 32],
        [-34, 32, -34, 26, -34, 18],
      ]);
      for (const [x, y] of [
        [-14, -18],
        [0, -23],
        [14, -17],
        [4, -12],
      ])
        L([
          [x, y],
          [x + 4, y + 2],
        ]);
    },
    friet() {
      L([
        [-24, -4],
        [-18, 36],
        [18, 36],
        [24, -4],
        [12, 4, -12, 4, -24, -4],
      ]);
      for (let i = 0; i < 6; i++) {
        const x = -19 + i * 7.6,
          t = -30 - (i % 3) * 7;
        L([
          [x, -2],
          [x + j(3), t],
          [x + 6, t - 1],
          [x + 6, 0],
        ]);
      }
      L([
        [-8, 20],
        [-4, 26, 4, 26, 8, 20],
      ]);
    },
    cola() {
      L([
        [-18, -22],
        [-13, 36],
        [13, 36],
        [18, -22],
      ]);
      L([
        [-21, -22],
        [21, -22],
        [21, -28],
        [-21, -28],
        [-21, -22],
      ]);
      L([
        [4, -28],
        [8, -46],
        [18, -50],
      ]);
      L([
        [-16, -6],
        [-6, 0, 6, -12, 16, -6],
      ]);
      O(0, 14, 7);
    },
    pizza() {
      L([
        [-28, -28],
        [0, 38],
        [28, -28],
      ]);
      L([
        [-32, -28],
        [-20, -40, 20, -40, 32, -28],
        [20, -20, -20, -20, -32, -28],
      ]);
      O(-7, -8, 5.5);
      O(9, -11, 5);
      O(1, 8, 5);
      L([
        [12, -2],
        [13, 9],
      ]);
    },
    ijsje() {
      L([
        [-16, 0],
        [0, 42],
        [16, 0],
      ]);
      L(
        [
          [-10, 10],
          [8, 22],
        ],
        1.8
      );
      L(
        [
          [10, 10],
          [-7, 22],
        ],
        1.8
      );
      L([
        [-19, 0],
        [19, 0],
        [26, -14, 12, -20, 12, -20],
        [18, -34, 2, -40, 0, -42],
        [-6, -32, -18, -30, -12, -20],
        [-26, -16, -22, -2, -19, 0],
      ]);
      O(8, -44, 4.5);
    },
    koffie() {
      L([
        [-24, -8],
        [-22, 28, -10, 28, 0, 28],
        [10, 28, 18, 28, 20, -8],
        [-24, -8],
      ]);
      O(24, 6, 9, -1.4, 1.7);
      L([
        [-32, 35],
        [28, 35],
      ]);
      for (const x of [-12, 0, 12])
        L(
          [
            [x, -16],
            [x + 7, -23, x - 7, -28, x, -37],
          ],
          2
        );
    },
    sushi() {
      O(0, -8, 28, 0, TAU, 12);
      L([
        [-28, -8],
        [-28, 18],
        [-20, 32, 20, 32, 28, 18],
        [28, -8],
      ]);
      O(0, -8, 9, 0, TAU, 4.5);
      L([
        [-40, -30],
        [30, -44],
      ]);
      L([
        [-38, -36],
        [32, -50],
      ]);
    },
    kroket() {
      L([
        [-28, 6],
        [-40, -14, -20, -26, -10, -24],
        [22, -16],
        [38, -10, 36, 12, 20, 14],
        [-20, 10],
        [-24, 9, -27, 8, -28, 6],
      ]);
      for (const [x, y] of [
        [-18, -10],
        [-6, -14],
        [4, -4],
        [16, -6],
        [-10, 0],
        [20, 4],
        [8, 6],
      ])
        L([
          [x, y],
          [x + 3, y + 1.5],
        ]);
      L([
        [-36, 24],
        [-20, 34, 18, 34, 36, 22],
      ]);
    },
    vork() {
      L([
        [0, 40],
        [0, -2],
        [-10, -6, -10, -16, -10, -36],
      ]);
      L([
        [0, -2],
        [10, -6, 10, -16, 10, -36],
      ]);
      L([
        [0, -6],
        [0, -36],
      ]);
    },
    donut() {
      O(0, 0, 28);
      O(0, 0, 9);
      L([
        [-26, 6],
        [-16, 16, -10, 6, -2, 14],
        [8, 20, 14, 6, 26, 8],
      ]);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.4;
        L([
          [cos(a) * 17, sin(a) * 17 - 3],
          [cos(a) * 17 + 4, sin(a) * 17 - 1],
        ]);
      }
    },
  };
  const K = Object.keys(D),
    n = 5,
    vol = (x, y, a, s, f) => {
      for (const dx of [-N, 0, N])
        for (const dy of [-N, 0, N]) {
          if (abs(x + dx - N / 2) > N / 2 + 60 || abs(y + dy - N / 2) > N / 2 + 60) continue;
          g.save();
          g.translate(x + dx, y + dy);
          g.rotate(a);
          g.scale(s, s);
          f();
          g.restore();
        }
    };
  for (let i = 0; i < n * n; i++) {
    const x = (((i % n) + 0.5) * N) / n + j(5),
      y = ((floor(i / n) + 0.5) * N) / n + ((i % n) & 1 ? 22 : -14) + j(5),
      a = j(0.35),
      s = 1.02 + j(0.08),
      k = K[(i * 7 + floor(i / n) * 3) % K.length],
      r0 = R;
    vol(x, y, a, s, D[k]);
    const q = R() * 6;
    vol(x + N / n / 2, y + 30 + j(6), q, 0.8, () =>
      i % 3
        ? O(0, 0, 3 + (i % 4))
        : L([
            [-6, 0],
            [6, 0],
          ])
    );
    if (i % 2)
      vol(x + N / n / 2 + 6, y - 34, q, 0.8, () => {
        L([
          [-6, -6],
          [6, 6],
        ]);
        L([
          [6, -6],
          [-6, 6],
        ]);
      });
  }
  dood = new T.CanvasTexture(C);
  dood.wrapS = dood.wrapT = T.RepeatWrapping;
  dood.anisotropy = 8;
  dood.generateMipmaps = true;
  dood.minFilter = T.LinearMipmapLinearFilter;
  dood.colorSpace = T.NoColorSpace;
  return dood;
}

// ================= bouwen en bijhouden
const gloedPunten = [],
  mes = (g, m = spulM, o = {}) => {
    const k = new T.Mesh(g.build(), m);
    k.castShadow = o.schaduw !== false;
    k.receiveShadow = true;
    k.matrixAutoUpdate = false;
    if (o.vloer !== false) inVloer(k);
    if (o.spiegel) inSpiegel(k);
    return k;
  };
let groep = null,
  klaar = false,
  seizoen = '',
  nieuwBeeld = true,
  gloed = null;
G.doodle = doodle(); // plaza.js pakt hem hier bij het bouwen vanzelf op
export async function buildInrichting(scene, uni) {
  const [tB, tBN] = await Promise.all([
    texture('tex/plant.webp', { max: G.mobile ? 1024 : 2048 }),
    texture('tex/plant_n.webp', { linear: true, max: G.mobile ? 512 : 1024 }),
    ...[
      '900 40px Overpass',
      '800 40px Overpass',
      '700 40px Overpass',
      '600 40px Overpass',
      '300 40px Overpass',
      '400 40px "Caveat Brush"',
    ].map(f => document.fonts?.load(f).catch(() => 0)),
  ]);
  stoffen(uni, tB, tBN);
  groep = new T.Group();
  groep.matrixAutoUpdate = false;
  scene.add(groep);
  taak(bouw(), 'inrichting');
}
function* bouw() {
  yield* maakVel();
  schermStof();
  yield;
  const M = {},
    B = (n, f) => {
      const v = f();
      M[n] = v;
      return v;
    };
  for (const i of [0, 1, 2, 3]) {
    const v = B('bak' + i, () => maak.bak(i));
    grond['bak' + i] = [v.straal, max(...v.p.filter((_, k) => k % 3 === 1)), v.grond];
  }
  yield;
  for (const n of [
    'trommel',
    'kruk',
    'statafel',
    'boombak',
    'lamp',
    'bank',
    'zitblok',
    'prullenbak',
    'paaltje',
    'schijnwerper',
    'kar',
  ])
    B(n, maak[n]);
  yield;
  B('kaartbord', kaartbord);
  B('beker', beker);
  B('frietje', frietje);
  B('dienblad', dienblad);
  B('lampje', lampje);
  const ver = { lampje: lampje(1), bolA: varenbol(0, 0), bolB: varenbol(0, 1) };
  yield;
  for (const k of [0, 1, 2, 3]) {
    B('pop' + k, () => paspop(k));
    yield;
  }
  B('bolA', () => varenbol(1, 0));
  B('bolB', () => varenbol(1, 1));
  yield;
  B('str', () => strelitzia(3));
  B('palm', () => palm(5));
  B('gat', () => gatenplant(7));
  B('laag', () => laaggroen(9));
  yield;
  const RO = {
      zaad: 5,
      stam: 2.35,
      r: 0.13,
      kroon: 2.35,
      plat: 0.58,
      blad: 'geveerd',
      maat: 0.37,
      twijg: 7,
      kl: [0.74, 0.8, 0.68],
      basis: [0.13, 0.092, 0.062],
    },
    FI = {
      zaad: 8,
      stam: 2.5,
      r: 0.1,
      kroon: 1.65,
      plat: 0.92,
      blad: 'ficus',
      maat: 0.33,
      stammen: 3,
      twijg: 7,
      schuin: 0.04,
    },
    rob = B('rob', () => boom(RO)),
    fic = B('ficus', () => boom(FI));
  yield;
  ver.rob = boom({ ...RO, maat: 0.62, twijg: 2 });
  ver.ficus = boom({ ...FI, maat: 0.56, twijg: 2 });
  grond.robLamp = rob.lamp.filter((_, i) => i % 2 < 1).slice(0, 46);
  grond.ficLamp = fic.lamp.slice(0, 40);
  yield;
  yield* plattegrond();
  kring(SX, SZ, 1.72, 0.8);
  obstakels.push([SX, SZ, 2.3]);
  const zacht = new Set(['bolA', 'bolB', 'str', 'palm', 'gat', 'laag', 'rob', 'ficus']),
    R = { lampje: 80, beker: 22, frietje: 22, dienblad: 26, kar: 60, paaltje: 60 };
  const geo = v => (v.build ? v.build() : v);
  for (const n in kisten) {
    const d = kisten[n],
      gr = ver[n];
    new Reeks(groep, zacht.has(n) ? bladM : spulM, geo(M[n]), gr ? geo(gr) : null, d, {
      D: n === 'lampje' ? 12 : 30,
      R: R[n] || 105,
      schaduw: !/lampje|beker|frietje|dienblad/.test(n),
    });
    if (n === 'lampje') for (const q of d) gloedPunten.push([q[0], q[1] - 0.03, q[2], 0.13]);
    if (n === 'lamp') for (const q of d) gloedPunten.push([q[0], q[1] - 0.3, q[2], 0.55]);
    yield;
  }
  for (const z of zones) {
    z.m = [];
    if (z.g.i.length) z.m.push(mes(z.g, spulM, { spiegel: true }));
    yield;
    if (z.d.i.length) {
      const m = inVloer(z.d.mesh());
      inSpiegel(m);
      z.m.push(m);
    }
    if (z.k.i.length) {
      z.km = mes(z.k, spulM, { schaduw: false, vloer: false });
      groep.add(z.km);
    }
    for (const m of z.m) groep.add(m);
    if (z.strook) {
      const s = new T.Mesh(strook(z.strook), bladM);
      s.castShadow = s.receiveShadow = true;
      groep.add(inVloer(s));
      z.m.push(s);
      toneel.strook = [z.strook.P(0.05, z.strook.y1 - 0.06, 0.26), z.strook.P(2.95, z.strook.y1 - 0.06, 0.26)];
    }
    z.g = z.k = z.d = null;
    yield;
  }
  const kw = new T.Mesh(groenewand(), bladM);
  kw.receiveShadow = true;
  kw.castShadow = false;
  groep.add(inVloer(kw));
  zones.push({ r: [-188, -181, -157, -156], m: [kw] });
  yield;
  auto.m = mes(autootje());
  auto.m.matrixAutoUpdate = true;
  auto.m.position.set(...auto.plek);
  auto.m.rotation.order = 'YXZ';
  auto.m.rotation.y = auto.plek[3];
  groep.add(auto.m);
  zones.push({ r: [-182, -181, -159, -158], m: [auto.m], R: 60 });
  gloed = kwads(new Float32Array(4 * 1500), 4, {
    blending: T.AdditiveBlending,
    vertexShader:
      'attribute vec4 aP; varying vec2 q; void main(){ q=position.xy; vec4 m=viewMatrix*vec4(aP.xyz,1.); float s=aP.w*(.55+.75*uNight); m.xy+=position.xy*s; m.z+=.05; gl_Position=projectionMatrix*m; }',
    fragmentShader:
      'varying vec2 q; void main(){ float d=length(q),e=max(0.,1.-d),a=(e*e*e*.55+exp(-d*d*60.)*.9)*(.45+.55*uNight); gl_FragColor=vec4(vec3(1.,.60,.26)*a,1.); }',
  });
  gloed.renderOrder = 5;
  groep.add(gloed);
  klaar = true;
  nieuwBeeld = true;
  globalThis.INR = { groep, VEL, velC, dood, reeksen, kisten, zones, zitplekken, obstakels, toneel };
}
/** straatmeubilair uit de stadsgegevens dat binnen de gangen zou staan, weghalen */
function opruimen() {
  const P = Object.keys(WK.gangen)
      .filter(k => k !== 'poort' && k !== 'brug')
      .map(k => WK.gangen[k][0]),
    in_ = (x, z) =>
      P.some(p => {
        let c = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++)
          if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
            c = !c;
        return c;
      });
  for (const s of G.scatters || []) {
    let n = 0;
    for (const [x, z, r] of [
      [-285, -100, 45],
      [-190, -110, 48],
      [-100, -106, 48],
      [-184, -170, 35],
    ])
      s.near(x, z, r, q => {
        if (!q.uit && in_(q[0], q[2])) {
          q.uit = 1;
          n++;
        }
      });
    if (n) s.x = 1e9;
  }
}
let ox = 1e9,
  oz = 1e9,
  tik = 0;
export function updateInrichting(x, z) {
  if (!groep) return;
  const af = G.halAf ?? 0;
  groep.visible = af < 190 && (G.w3 > 0.5 || af < 90);
  if (!groep.visible || !klaar) return;
  if (seizoen !== season.name) {
    seizoen = season.name;
    for (const n in toneel) if (toneel[n].groep) toneel[n].groep.visible = n === seizoen;
    if (!toneel[seizoen]) taak(bouwSeizoen(seizoen), 'inrichting');
    nieuwBeeld = true;
  }
  if (nieuwBeeld || hyp(x - ox, z - oz) > 2) {
    ox = x;
    oz = z;
    nieuwBeeld = false;
    for (const r of reeksen) r.kies(x, z);
    for (const q of zones) {
      const d = hyp(max(q.r[0] - x, 0, x - q.r[1]), max(q.r[2] - z, 0, z - q.r[3]));
      for (const m of q.m) m.visible = d < (q.R || 130);
      if (q.km) q.km.visible = d < 45;
    }
    const A = gloed.geometry.attributes.aP,
      a = A.array;
    let n = 0;
    for (const p of gloedPunten) {
      if (n >= 1500) break;
      if (p[4] && p[4] !== seizoen) continue;
      if (hyp(p[0] - x, p[2] - z) > 75) continue;
      a.set(p.slice(0, 4), n++ * 4);
    }
    gloed.geometry.instanceCount = n;
    gloed.visible = n > 0;
    A.needsUpdate = true;
  }
  if (auto.t > 0) {
    auto.t -= 0.016;
    const k = min(1, auto.t) * min(1, 9 - auto.t + 0.2),
      t = G.time;
    auto.m.rotation.x = sin(t * 4.1) * 0.07 * k;
    auto.m.rotation.z = sin(t * 5.3) * 0.1 * k;
    auto.m.position.y = auto.plek[1] + abs(sin(t * 5.3)) * 0.035 * k;
  }
  if (tik++ % 150 === 40 && af < 70) opruimen();
}
