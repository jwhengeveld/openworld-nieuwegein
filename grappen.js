// Twaalf geheimen en drie opdrachten die je echt in de stad tegenkomt: een geraamte bij een rood licht, een bazuin op de Bazuinlaan, het monster van de Geinplas, een renslak, een telefooncel naar 1971 en meer.
// Alles is hier zelf geboetseerd; bouwen gebeurt pas als de tegels eronder er zijn en in kleine stukjes, zodat het beeld niet hapert.
import { KLUS, klusNu } from '../../spellen/klus.js';
import * as T from 'three';
import {
  G,
  rand,
  ground,
  cls,
  collide,
  clamp,
  lerp,
  angDiff,
  hash2,
  patch,
  variant,
  tegelOp,
  addSeg,
  taak,
} from '../../engine/kern/core.js';
import { bij } from '../../engine/wereld/world.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { GB, propMat, TYPES } from '../../engine/bouw/geo.js';
import { pl, place, leave, enterCar } from '../../engine/speler/player.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { game, setWay, stopJob } from '../../spellen/game.js';
import { nearest, navigate, CARS } from '../../engine/wereld/net.js';
import { on } from '../../engine/kern/input.js';
import { people, riders, say, outfit, moving, cars, makeCar } from '../../engine/leven/actors.js';
import { things, seated, geese } from '../../engine/leven/life.js';
import { inside } from '../../engine/wereld/shops.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { trams } from '../../engine/ov/tram.js';
import { season, setWeather, W } from '../../engine/beeld/sky.js';
import { BOT, botM, palm, gebaar } from '../../engine/leven/mensen.js';
import { puff, splash } from '../../engine/effect/fx.js';
import { egg, big } from './fun.js';
// ================= boetseren
const { PI, cos, sin, hypot, abs, min, max, sign, sqrt, floor } = Math,
  pick = a => a[(Math.random() * a.length) | 0],
  V3 = (x, y, z) => new T.Vector3(x, y, z);
/** zachte ruis 0..1 */ const wolk = (x, y, z = 0) => {
    const a = floor(x),
      b = floor(y),
      c = floor(z),
      u = x - a,
      v = y - b,
      w = z - c,
      f = t => t * t * (3 - 2 * t),
      h = (i, j, k) => hash2(a + i + (c + k) * 57.3, b + j + (c + k) * 23.1),
      U = f(u),
      S = f(v),
      R = f(w),
      p = k => (h(0, 0, k) * (1 - U) + h(1, 0, k) * U) * (1 - S) + (h(0, 1, k) * (1 - U) + h(1, 1, k) * U) * S;
    return p(0) * (1 - R) + p(1) * R;
  },
  mengK = (c, d, t) => {
    for (let i = 0; i < d.length; i++) c[i] += (d[i] - c[i]) * t;
  };
/** Vormen die in elkaar overlopen (afstandsfuncties), omgezet in een glad net met kleur, glans en schaduw in de plooien. Bouwt net als GB: eerst kleur en glans, dan de vormen. */
export class Klei {
  constructor() {
    this.d = [];
    this.s = { k: 0.02, kk: 0.01, c: [0.5, 0.5, 0.5], m: [0.6, 0, 0], t: 1, z: false };
  }
  smelt(k, kk = k * 0.5) {
    this.s.k = k;
    this.s.kk = max(kk, 1e-4);
    return this;
  }
  kleur(...c) {
    this.s.c = c;
    return this;
  }
  mat(r, m = 0, e = 0) {
    this.s.m = [r, m, e];
    return this;
  }
  weg() {
    this.s.t = -1;
    return this;
  }
  erbij() {
    this.s.t = 1;
    return this;
  }
  beide(z = true) {
    this.s.z = z;
    return this;
  }
  vorm(f, b) {
    const { z } = this.s;
    if (z) {
      const r = max(abs(b[2]), abs(b[5]));
      b = [b[0], b[1], -r, b[3], b[4], r];
    }
    this.d.push({ ...this.s, f: z ? (x, y, q) => f(x, y, abs(q)) : f, b });
    return this;
  }
  /** eivorm, eventueel gedraaid */
  bol(x, y, z, a, b = a, c = a, rx = 0, ry = 0, rz = 0) {
    const R = max(a, b, c),
      e = rx || ry || rz ? new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).elements : null;
    return this.vorm(
      (X, Y, Z) => {
        X -= x;
        Y -= y;
        Z -= z;
        if (e) {
          const p = X * e[0] + Y * e[1] + Z * e[2],
            q = X * e[4] + Y * e[5] + Z * e[6];
          Z = X * e[8] + Y * e[9] + Z * e[10];
          X = p;
          Y = q;
        }
        if (a === b && b === c) return sqrt(X * X + Y * Y + Z * Z) - a;
        const A = X / a,
          B = Y / b,
          C = Z / c,
          u = sqrt(A * A + B * B + C * C),
          v = sqrt((A * A) / (a * a) + (B * B) / (b * b) + (C * C) / (c * c));
        return v < 1e-9 ? -min(a, b, c) : (u * (u - 1)) / v;
      },
      [x - R, y - R, z - R, x + R, y + R, z + R]
    );
  }
  /** tak: van dik ra naar dik rb */
  tak(x, y, z, ra, X, Y, Z, rb = ra) {
    const dx = X - x,
      dy = Y - y,
      dz = Z - z,
      l = dx * dx + dy * dy + dz * dz || 1e-9;
    return this.vorm(
      (p, q, r) => {
        p -= x;
        q -= y;
        r -= z;
        let t = (p * dx + q * dy + r * dz) / l;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        p -= dx * t;
        q -= dy * t;
        r -= dz * t;
        return sqrt(p * p + q * q + r * r) - ra - (rb - ra) * t;
      },
      [
        min(x - ra, X - rb),
        min(y - ra, Y - rb),
        min(z - ra, Z - rb),
        max(x + ra, X + rb),
        max(y + ra, Y + rb),
        max(z + ra, Z + rb),
      ]
    );
  }
  /** slang door punten [x, y, z, dikte] */
  slang(P) {
    for (let i = 1; i < P.length; i++) this.tak(...P[i - 1], ...P[i]);
    return this;
  }
  /** blok met ronde randen */
  blok(x, y, z, w, h, d, r = 0.01, rx = 0, ry = 0, rz = 0) {
    const R = hypot(w, h, d) / 2,
      e = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).elements,
      a = w / 2 - r,
      b = h / 2 - r,
      c = d / 2 - r;
    return this.vorm(
      (X, Y, Z) => {
        X -= x;
        Y -= y;
        Z -= z;
        const p = abs(X * e[0] + Y * e[1] + Z * e[2]) - a,
          q = abs(X * e[4] + Y * e[5] + Z * e[6]) - b,
          s = abs(X * e[8] + Y * e[9] + Z * e[10]) - c;
        const P = p > 0 ? p : 0,
          M = q > 0 ? q : 0,
          S = s > 0 ? s : 0;
        return sqrt(P * P + M * M + S * S) + min(max(p, q, s), 0) - r;
      },
      [x - R, y - R, z - R, x + R, y + R, z + R]
    );
  }
  /** afstand tot het oppervlak; met `uit` ook kleur en glans */
  meet(x, y, z, uit, L = this.d) {
    let d = 1e9;
    for (const q of L) {
      const e = q.f(x, y, z);
      if (q.t > 0) {
        const h = clamp(0.5 + (0.5 * (d - e)) / q.k, 0, 1);
        if (uit) {
          const m = clamp(0.5 + (0.5 * (d - e)) / q.kk, 0, 1);
          for (let i = 0; i < 3; i++) {
            uit[i] += (q.c[i] - uit[i]) * m;
            uit[i + 3] += (q.m[i] - uit[i + 3]) * m;
          }
        }
        d = d + (e - d) * h - q.k * h * (1 - h);
      } else {
        const h = clamp(0.5 - (0.5 * (d + e)) / q.k, 0, 1);
        if (uit) {
          const m = clamp(0.5 - (0.5 * (d + e)) / q.kk, 0, 1);
          for (let i = 0; i < 3; i++) {
            uit[i] += (q.c[i] - uit[i]) * m;
            uit[i + 3] += (q.m[i] - uit[i + 3]) * m;
          }
        }
        d = d + (-e - d) * h + q.k * h * (1 - h);
      }
    }
    return d;
  }
  /** het net toevoegen aan een GB; `verf(x, y, z, k, n)` mag kleur en glans k = [r, g, b, ruw, metaal, licht] bijwerken. Werkt in stukjes (generator) */
  *net(gb, s, verf) {
    const D = this.d,
      B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const q of D)
      if (q.t > 0)
        for (let i = 0; i < 3; i++) {
          B[i] = min(B[i], q.b[i]);
          B[i + 3] = max(B[i + 3], q.b[i + 3]);
        }
    const N = [0, 1, 2].map(i => {
        B[i] -= s * 2.5;
        return Math.ceil((B[i + 3] - B[i]) / s) + 3;
      }),
      [nx, ny, nz] = N,
      W = new Float32Array(nx * ny * nz).fill(1),
      at = (i, j, k) => (k * ny + j) * nx + i,
      blad = new Map(),
      bk = (i, j, k) => ((k >> 2) * 4096 + (j >> 2)) * 4096 + (i >> 2);
    // van grof naar fijn: alleen waar het oppervlak dichtbij is, en met steeds minder vormen
    const vak = (a, b, c, Q, L, ruim) => {
      const h = Q * s * 1.12,
        m = (Q - 1) / 2,
        x = B[0] + (a + m) * s,
        y = B[1] + (b + m) * s,
        z = B[2] + (c + m) * s,
        E = [];
      let d = 1e9;
      for (const q of L) {
        const e = q.f(x, y, z);
        E.push(e);
        if (q.t > 0) d = min(d, e - q.k * 0.3);
      }
      if (d > h) return;
      L = L.filter((q, i) => (q.t > 0 ? E[i] < d + 2 * h + q.k * 1.3 : E[i] < 2 * h + q.k));
      if (Q === 16) ruim = L;
      if (Q > 4) {
        const q = Q / 2;
        for (let k = 0; k < 2; k++)
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < 2; i++)
              if (a + i * q < nx && b + j * q < ny && c + k * q < nz) vak(a + i * q, b + j * q, c + k * q, q, L, ruim);
        return;
      }
      blad.set(bk(a, b, c), [L, ruim]);
      for (let k = c; k < min(nz, c + 4); k++)
        for (let j = b; j < min(ny, b + 4); j++)
          for (let i = a; i < min(nx, a + 4); i++)
            W[at(i, j, k)] = this.meet(B[0] + i * s, B[1] + j * s, B[2] + k * s, null, L);
    };
    for (let c = 0; c < nz; c += 32)
      for (let b = 0; b < ny; b += 32)
        for (let a = 0; a < nx; a += 32) {
          vak(a, b, c, 32, D, D);
          yield;
        }
    // op elk vakje waar het oppervlak doorheen gaat een punt, en op elke doorgeprikte ribbe een vierkantje
    const ix = new Map(),
      P = [],
      o = gb.p.length / 3,
      R = [
        [0, 1],
        [0, 2],
        [0, 4],
        [1, 3],
        [1, 5],
        [2, 3],
        [2, 6],
        [3, 7],
        [4, 5],
        [4, 6],
        [5, 7],
        [6, 7],
      ],
      w = new Float32Array(8),
      yz = nx * ny;
    for (const key of [...blad.keys()]) {
      const a = (key % 4096) * 4,
        b = (Math.floor(key / 4096) % 4096) * 4,
        c = Math.floor(key / 16777216) * 4;
      for (let k = max(0, c - 1); k < min(nz - 1, c + 4); k++)
        for (let j = max(0, b - 1); j < min(ny - 1, b + 4); j++)
          for (let i = max(0, a - 1); i < min(nx - 1, a + 4); i++) {
            const q = at(i, j, k);
            if (ix.has(q)) continue;
            let n = 0;
            for (let c = 0; c < 8; c++) if ((w[c] = W[q + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * yz]) < 0) n++;
            if (!n || n === 8) continue;
            let x = 0,
              y = 0,
              z = 0,
              m = 0;
            for (const [a, b] of R)
              if (w[a] < 0 !== w[b] < 0) {
                const t = w[a] / (w[a] - w[b]);
                x += (a & 1) + ((b & 1) - (a & 1)) * t;
                y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
                z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
                m++;
              }
            ix.set(q, P.length);
            P.push([
              B[0] + (i + x / m) * s,
              B[1] + (j + y / m) * s,
              B[2] + (k + z / m) * s,
              blad.get(bk(i, j, k)) || blad.get(key),
            ]);
          }
    }
    yield;
    const v = V3(),
      nm = new T.Matrix3().getNormalMatrix(gb.m),
      h = s * 0.45;
    let t = 0;
    for (const p of P) {
      const [L, M] = p.pop(),
        g = [0, 0, 0];
      for (let r = 0; r < 2; r++) {
        const [x, y, z] = p;
        g[0] = this.meet(x + h, y, z, null, L) - this.meet(x - h, y, z, null, L);
        g[1] = this.meet(x, y + h, z, null, L) - this.meet(x, y - h, z, null, L);
        g[2] = this.meet(x, y, z + h, null, L) - this.meet(x, y, z - h, null, L);
        const l = hypot(...g) || 1,
          d = r ? 0 : this.meet(x, y, z, null, L);
        for (let i = 0; i < 3; i++) {
          g[i] /= l;
          p[i] -= g[i] * clamp(d, -s * 0.6, s * 0.6);
        }
      }
      let ao = 1;
      for (const [r, f] of [
        [2.5, 0.42],
        [6, 0.34],
        [14, 0.26],
      ])
        ao *=
          1 -
          f *
            (1 -
              clamp(this.meet(p[0] + g[0] * r * s, p[1] + g[1] * r * s, p[2] + g[2] * r * s, null, M) / (r * s), 0, 1));
      const c = [0.5, 0.5, 0.5, 0.6, 0, 0];
      this.meet(...p, c, L);
      verf?.(p[0], p[1], p[2], c, g);
      v.set(...p).applyMatrix4(gb.m);
      gb.p.push(v.x, v.y, v.z);
      v.set(...g)
        .applyMatrix3(nm)
        .normalize();
      gb.n.push(v.x, v.y, v.z);
      gb.c.push(c[0] * ao, c[1] * ao, c[2] * ao);
      gb.r.push(c[3], c[4], c[5]);
      gb.a.push(gb.part);
      if (++t % 200 === 0) yield;
    }
    const quad = (a, b, c, d, f) => {
        const [p, q, r, u] = [a, b, c, d].map(e => ix.get(e) + o);
        f ? gb.i.push(p, q, r, p, r, u) : gb.i.push(p, r, q, p, u, r);
      },
      X = 1,
      Y = nx,
      Z = nx * ny;
    for (const q of ix.keys()) {
      const a = W[q] < 0;
      if (a !== W[q + X] < 0 && ix.has(q - Y - Z)) quad(q - Y - Z, q - Z, q, q - Y, a);
      if (a !== W[q + Y] < 0 && ix.has(q - X - Z)) quad(q - X - Z, q - X, q, q - Z, a);
      if (a !== W[q + Z] < 0 && ix.has(q - X - Y)) quad(q - X - Y, q - Y, q, q - X, a);
    }
    return gb;
  }
  naar(gb, s, verf) {
    for (const _ of this.net(gb, s, verf));
    return gb;
  }
}

// ================= modellen (allemaal zelf geboetseerd; voorkant +x, maten in meters)
const BOT_K = [0.66, 0.6, 0.46],
  MOS = [0.1, 0.16, 0.04],
  MODEL = {},
  IJZER = [0.3, 0.31, 0.32];
/** kniepunt tussen a en b met botlengtes p en q, buigend richting d */
const knik = (a, b, p, q, d) => {
  const v = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    L = min(v.length(), p + q - 0.002),
    t = (p * p - q * q + L * L) / (2 * L),
    h = sqrt(max(0, p * p - t * t));
  v.normalize();
  const e = V3(...d);
  e.addScaledVector(v, -e.dot(v)).normalize();
  return [a[0] + v.x * t + e.x * h, a[1] + v.y * t + e.y * h, a[2] + v.z * t + e.z * h];
};
/** schedel zonder onderkaak: kijkt naar +x, draait om het achterhoofdsgat */
MODEL.schedel = function* () {
  const k = new Klei(),
    b = new GB(),
    D = [0.03, 0.021, 0.015];
  k.kleur(...BOT_K)
    .mat(0.62)
    .smelt(0.03)
    .bol(-0.026, 0.076, 0, 0.088, 0.07, 0.0695)
    .bol(0.036, 0.078, 0, 0.05, 0.056, 0.055)
    .bol(0.05, 0.01, 0, 0.036, 0.046, 0.04)
    .smelt(0.018)
    .bol(0.054, -0.02, 0, 0.037, 0.032, 0.034)
    .smelt(0.016)
    .bol(0.0, 0.008, 0, 0.05, 0.026, 0.038);
  k.beide()
    .smelt(0.018)
    .tak(0.077, 0.0405, 0.012, 0.008, 0.059, 0.0425, 0.048, 0.0085)
    .smelt(0.012)
    .bol(0.06, -0.006, 0.044, 0.02, 0.017, 0.014)
    .smelt(0.008)
    .slang([
      [0.05, -0.004, 0.055, 0.0085],
      [0.022, -0.002, 0.068, 0.006],
      [-0.012, 0.006, 0.066, 0.0062],
    ])
    .smelt(0.01)
    .bol(-0.03, 0.004, 0.056, 0.013, 0.024, 0.012);
  k.smelt(0.012);
  {
    const P = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 0.34;
      P.push([0.058 + 0.031 * cos(a), -0.043, 0.0295 * sin(a), 0.0085]);
    }
    k.slang(P);
  }
  k.beide(false).smelt(0.008).tak(0.086, 0.032, 0, 0.0085, 0.0975, 0.012, 0, 0.007);
  k.weg()
    .beide()
    .kleur(...D)
    .smelt(0.01, 0.008)
    .bol(0.09, 0.0165, 0.0315, 0.036, 0.019, 0.0205, 0, 0.22, 0.16)
    .kleur(...BOT_K)
    .smelt(0.02, 0.001)
    .bol(0.03, 0.036, 0.084, 0.03, 0.032, 0.017)
    .smelt(0.012, 0.001)
    .bol(0.04, -0.026, 0.052, 0.02, 0.013, 0.013)
    .kleur(...D)
    .smelt(0.005, 0.005)
    .bol(0.1, -0.013, 0.0062, 0.022, 0.0125, 0.007, 0.22)
    .beide(false)
    .bol(0.102, 0.0, 0, 0.02, 0.012, 0.005);
  k.erbij().smelt(0.003, 0.002).kleur(0.62, 0.54, 0.36).mat(0.35).beide();
  for (let i = 0; i < 7; i++) {
    const a = 0.135 + i * 0.262;
    k.blok(0.058 + 0.0335 * cos(a), -0.0585, 0.0325 * sin(a), 0.0085, i === 2 ? 0.0215 : 0.018, 0.008, 0.003, 0, -a, 0);
  }
  yield* k.net(b, 0.004, (x, y, z, c) => {
    const v = 0.82 + 0.3 * wolk(x * 40, y * 40, z * 40);
    c[0] *= v;
    c[1] *= v;
    c[2] *= v * v;
    mengK(c, MOS, clamp((y - 0.1) * 14, 0, 1) * clamp((wolk(x * 34 + 7, z * 34, y * 20) - 0.48) * 6, 0, 0.85));
  });
  return b;
};
MODEL.kaak = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(...BOT_K)
    .mat(0.62)
    .smelt(0.022)
    .beide()
    .slang([
      [-0.012, 0, 0.058, 0.0072],
      [-0.008, -0.044, 0.055, 0.0105],
      [0.022, -0.074, 0.043, 0.0115],
      [0.054, -0.0845, 0.026, 0.0125],
      [0.072, -0.087, 0, 0.013],
    ])
    .beide(false)
    .smelt(0.014)
    .bol(0.08, -0.093, 0, 0.012, 0.013, 0.019)
    .beide();
  k.smelt(0.01);
  {
    const P = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 0.34;
      P.push([0.054 + 0.029 * cos(a), -0.08, 0.0275 * sin(a), 0.0088]);
    }
    k.slang(P);
  }
  k.smelt(0.003, 0.002).kleur(0.62, 0.54, 0.36).mat(0.35);
  for (let i = 0; i < 7; i++) {
    const a = 0.13 + i * 0.262;
    k.blok(0.055 + 0.0305 * cos(a), -0.0685, 0.0305 * sin(a), 0.0078, 0.016, 0.0076, 0.0028, 0, -a, 0);
  }
  yield* k.net(b, 0.004);
  return b;
};
/** alles onder de nek, in fietsassen (grond = 0, vooruit = +x, rechts = +z) */
MODEL.geraamte = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(...BOT_K)
    .mat(0.68)
    .smelt(0.01);
  const R = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    R.push([lerp(-0.345, -0.15, u) + 0.035 * sin(u * PI * 1.9) - 0.02 * sin(u * PI), lerp(1.04, 1.585, u), 0]);
  } // wervels
  k.slang(R.map(p => [...p, 0.0095]));
  R.forEach((p, i) => {
    const r = lerp(0.021, 0.013, i / 20);
    k.bol(...p, r, r * 0.72, r * 1.05);
    k.tak(...p, 0.005, p[0] - 0.03 - (i < 8 ? 0.008 : 0), p[1] - 0.01, 0, 0.0035);
    k.tak(p[0], p[1], -0.026, 0.0035, p[0], p[1], 0.026, 0.0035);
  });
  k.beide().smelt(0.012);
  k.bol(-0.352, 1.075, 0.078, 0.018, 0.062, 0.052, 0.25, 0.3, 0.1)
    .bol(-0.325, 1.012, 0.062, 0.024, 0.034, 0.02)
    .tak(-0.325, 1.0, 0.058, 0.011, -0.265, 0.992, 0.012, 0.01); // bekken
  k.weg()
    .smelt(0.008)
    .kleur(0.1, 0.075, 0.05)
    .bol(-0.3, 0.985, 0.036, 0.017, 0.015, 0.012)
    .erbij()
    .kleur(...BOT_K);
  const sp = y => {
    const u = clamp((y - 1.04) / 0.545, 0, 1);
    return lerp(-0.345, -0.15, u) + 0.035 * sin(u * PI * 1.9) - 0.02 * sin(u * PI);
  };
  k.smelt(0.007);
  for (let r = 0; r < 9; r++) {
    const u = r / 8,
      y = 1.475 - u * 0.235,
      w = lerp(0.072, 0.128, sin(min(1, u * 1.35 + 0.12) * PI * 0.62)),
      d = lerp(0.06, 0.098, sin(min(1, u * 1.2 + 0.1) * PI * 0.6)),
      x0 = sp(y) + 0.004,
      n = r > 6 ? 5 : 8,
      P = [];
    for (let i = 0; i <= n; i++) {
      const a = PI - (i / 8) * PI * 0.93;
      P.push([
        x0 + d * (1 + cos(a)),
        y - (0.055 * (1 - cos(PI - a))) / 2 - 0.012 * sin(a),
        w * sin(a) ** 0.8 + 0.004,
        0.0072,
      ]);
    }
    k.slang(P);
  } // ribben
  k.beide(false)
    .smelt(0.012)
    .tak(sp(1.42) + 0.135, 1.445, 0, 0.013, sp(1.3) + 0.185, 1.285, 0, 0.01)
    .beide(); // borstbeen
  k.smelt(0.01).slang([
    [sp(1.44) + 0.135, 1.462, 0.012, 0.008],
    [-0.115, 1.492, 0.075, 0.0075],
    [-0.165, 1.487, 0.15, 0.009],
  ]);
  k.bol(-0.232, 1.4, 0.098, 0.009, 0.075, 0.04, 0.12, 0.5, -0.12).tak(
    -0.236,
    1.445,
    0.075,
    0.006,
    -0.185,
    1.478,
    0.15,
    0.009
  ); // sleutelbeen, schouderblad
  const pijp = (a, c, r) => {
    k.smelt(0.016)
      .tak(...a, r * 0.66, ...c, r * 0.62)
      .smelt(0.012);
    k.bol(...a, r * 1.18).bol(...c, r * 1.15);
  };
  k.beide(false);
  for (const s of [1, -1]) {
    // armen op het stuur
    const S = [-0.168, 1.468, s * 0.165],
      H = [0.052, 1.076, s * 0.205],
      E = knik(S, H, 0.285, 0.245, [-0.3, -1, s * 0.55]);
    pijp(S, E, 0.0165);
    const f = V3(H[0] - E[0], H[1] - E[1], H[2] - E[2]).normalize(),
      z = s * 0.0125;
    k.smelt(0.004)
      .tak(E[0], E[1], E[2] + z, 0.0072, H[0], H[1], H[2] + z, 0.0068)
      .tak(E[0], E[1] + 0.006, E[2] - z, 0.007, H[0], H[1], H[2] - z, 0.0066);
    k.smelt(0.008).bol(H[0] + 0.008, H[1] - 0.002, H[2], 0.019, 0.012, 0.02);
    for (let v = 0; v < 4; v++) {
      const q = H[2] + (v - 1.5) * 0.0135;
      k.smelt(0.004).slang([
        [H[0] + 0.014, H[1] + 0.001, q, 0.0055],
        [H[0] + 0.052, H[1] - 0.008, q, 0.0052],
        [H[0] + 0.07, H[1] - 0.028, q, 0.005],
        [H[0] + 0.058, H[1] - 0.05, q, 0.0046],
      ]);
    }
    k.slang([
      [H[0] + 0.01, H[1] - 0.006, H[2] - s * 0.022, 0.0055],
      [H[0] + 0.04, H[1] - 0.036, H[2] - s * 0.034, 0.005],
    ]);
    // benen: rechts op het pedaal, links aan de grond
    const h = [-0.322, 1.005, s * 0.098],
      a = s > 0 ? [0.055, 0.405, 0.15] : [-0.215, 0.082, -0.265],
      n = knik(h, a, 0.455, 0.435, [1, 0.1, s * 0.25]);
    k.smelt(0.012).tak(h[0], h[1], h[2] - s * 0.022, 0.012, h[0] + 0.004, h[1] - 0.02, h[2] + s * 0.018, 0.013);
    pijp([h[0] + 0.004, h[1] - 0.025, h[2] + s * 0.018], n, 0.0215);
    k.smelt(0.01).bol(n[0] + 0.024, n[1] + 0.004, n[2], 0.014, 0.018, 0.016);
    pijp([n[0], n[1] - 0.012, n[2]], a, 0.0185);
    k.smelt(0.006).tak(n[0] - 0.012, n[1] - 0.03, n[2] + s * 0.016, 0.0065, a[0], a[1], a[2] + s * 0.016, 0.006);
    const v = s > 0 ? -0.045 : 0;
    k.smelt(0.012)
      .bol(a[0] - 0.03, a[1] - 0.028, a[2], 0.026, 0.017, 0.016)
      .bol(a[0] + 0.018, a[1] - 0.022, a[2], 0.03, 0.016, 0.019);
    for (let t = 0; t < 5; t++) {
      const q = (t - 2) * 0.0135;
      k.smelt(0.005).slang([
        [a[0] + 0.03, a[1] - 0.03, a[2] + q * 0.8, 0.0065],
        [a[0] + 0.1 - abs(t - (s > 0 ? 1 : 3)) * 0.006, a[1] - 0.056 + v * 0.3, a[2] + q * 1.15, 0.0062],
        [a[0] + 0.14 - abs(t - (s > 0 ? 1 : 3)) * 0.01, a[1] - 0.062 + v * 0.4, a[2] + q * 1.25, 0.0055],
      ]);
    }
  }
  yield* k.net(b, 0.0072, (x, y, z, c) => {
    const v = 0.82 + 0.3 * wolk(x * 26, y * 26, z * 26);
    c[0] *= v;
    c[1] *= v;
    c[2] *= v * v;
    mengK(c, MOS, clamp((0.42 - y) * 3, 0, 0.8) * clamp((wolk(x * 22, y * 22, z * 22) - 0.35) * 4, 0, 1));
  });
  return b;
};
const omw = (b, P, s = 24, dicht = true) =>
    b.add(
      new T.LatheGeometry(
        P.map(([r, y]) => new T.Vector2(r, y)),
        s
      )
    ),
  buis = (b, P, r, n = 40, s = 8, lus = false) =>
    b.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          P.map(p => V3(...p)),
          lus
        ),
        n,
        r,
        s,
        lus
      )
    );
/** fietsverkeerslicht dat al jaren op rood staat; de lamp kijkt naar -x */
MODEL.stoplicht = () => {
  const b = new GB();
  b.mat(0.42, 0.55).col([0.4, 0.41, 0.41]).at(0, 1.42, 0).cyl(0.048, 0.056, 2.84, 18);
  b.at(0, 0.03, 0).cyl(0.13, 0.15, 0.06, 20);
  b.at(0, 2.86, 0).sph(0.05, 16, 8);
  b.mat(0.6).col([0.1, 0.16, 0.05]).at(0, 0.1, 0).cyl(0.057, 0.062, 0.16, 16);
  b.mat(0.45).col([0.018, 0.019, 0.02]).at(-0.115, 2.3, 0).rbox(0.15, 0.74, 0.27, 0.035, 3);
  b.at(-0.045, 2.3, 0).rbox(0.012, 0.92, 0.44, 0.03, 2);
  b.col([0.8, 0.8, 0.78]).at(-0.041, 2.3, 0).rbox(0.01, 0.96, 0.48, 0.04, 2);
  b.col([0.018, 0.019, 0.02]);
  for (const y of [2.52, 2.08]) b.at(-0.03, y, 0).box(0.1, 0.035, 0.05);
  [
    [2.525, [1, 0.018, 0.006], 1],
    [2.3, [0.16, 0.075, 0.008], 0],
    [2.075, [0.008, 0.085, 0.035], 0],
  ].forEach(([y, c, a]) => {
    b.col(c)
      .mat(a ? 0.35 : 0.12, 0, a ? 3 : 0)
      .at(-0.188, y, 0, 0, 0, PI / 2)
      .add(new T.SphereGeometry(0.088, 22, 8, 0, 7, 0, PI / 2).scale(1, 0.32, 1));
    b.col([0.018, 0.019, 0.02])
      .mat(0.5)
      .at(-0.255, y, 0, 0, 0, PI / 2)
      .add(new T.CylinderGeometry(0.1, 0.097, 0.15, 22, 1, true, -PI * 0.72 + PI / 2, PI * 1.44));
    b.at(-0.255, y, 0, 0, 0, PI / 2).add(
      new T.CylinderGeometry(0.1, 0.097, 0.15, 22, 1, true, -PI * 0.72 + PI / 2, PI * 1.44).scale(0.985, 1, 0.985)
    );
  });
  b.col([0.72, 0.46, 0.02]).mat(0.4).at(-0.075, 1.08, 0).rbox(0.1, 0.24, 0.125, 0.025, 3);
  b.col([0.05, 0.05, 0.05])
    .at(-0.126, 1.045, 0, 0, 0, PI / 2)
    .cyl(0.036, 0.036, 0.012, 20);
  b.col([0.75, 0.75, 0.73])
    .mat(0.25, 0.8)
    .at(-0.134, 1.045, 0, 0, 0, PI / 2)
    .cyl(0.026, 0.028, 0.012, 20);
  b.dubbel = true;
  return b;
};
/** bezorgtas: verschoten, bemost, deksel op een kier met een oude pizzadoos eruit */
MODEL.tas = () => {
  const b = new GB(),
    K = [0.2, 0.085, 0.115];
  b.mat(0.86).col(K).at(0, 0, 0).rbox(0.38, 0.44, 0.46, 0.045, 4);
  b.col([0.15, 0.062, 0.085]).at(-0.012, 0.232, 0, 0, 0, 0.13).rbox(0.4, 0.035, 0.48, 0.017, 3);
  b.col([0.62, 0.55, 0.38]).mat(0.8).at(0.02, 0.213, 0.02, 0.02, 0.1, 0.06).rbox(0.35, 0.026, 0.4, 0.006, 2);
  b.col([0.55, 0.53, 0.46]).mat(0.5);
  for (const z of [0.234, -0.234]) b.at(0, -0.03, z).rbox(0.33, 0.022, 0.006, 0.003, 1);
  for (const y of [-0.1, 0.06]) b.at(-0.192, y, 0).rbox(0.006, 0.02, 0.4, 0.003, 1);
  for (const z of [0.15, -0.15]) {
    b.col([0.03, 0.03, 0.032]).mat(0.85);
    b.at(-0.19, 0.02, z).rbox(0.012, 0.4, 0.034, 0.005, 1);
    buis(
      b.at(),
      [
        [0.19, 0.17, z],
        [0.27, 0.235, z * 0.92],
        [0.355, 0.16, z * 0.82],
        [0.375, -0.02, z * 0.86],
        [0.3, -0.17, z],
        [0.19, -0.18, z],
      ],
      0.0095,
      22,
      6
    );
  }
  b.col(MOS).mat(0.95);
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 1) * 6.28,
      r = 0.5 + 0.5 * hash2(i, 2);
    b.at(cos(a) * 0.19 * (i % 2 ? 1 : r), -0.205 + hash2(i, 3) ** 3 * 0.16, clamp(sin(a) * 0.33, -0.225, 0.225)).add(
      new T.SphereGeometry(0.018 + 0.024 * hash2(i, 4), 8, 5).scale(1, 0.55, 1)
    );
  }
  return b;
};
/** bazuin: lange rechte koperen buis; mondstuk in de oorsprong, wijst naar +x */
MODEL.bazuin = () => {
  const b = new GB(),
    P = [
      [0.004, -0.018],
      [0.0125, -0.016],
      [0.0135, -0.004],
      [0.01, 0.01],
      [0.0062, 0.035],
      [0.0062, 0.075],
    ];
  b.mat(0.16, 1).col([0.9, 0.6, 0.2]);
  const L = P.concat([
    [0.0085, 0.08],
    [0.0085, 0.55],
    [0.0125, 0.552],
    [0.0125, 0.6],
    [0.0095, 0.602],
    [0.0095, 1.08],
    [0.0135, 1.082],
    [0.0135, 1.13],
    [0.0105, 1.132],
    [0.0125, 1.3],
    [0.017, 1.44],
    [0.027, 1.56],
    [0.044, 1.65],
    [0.072, 1.715],
    [0.105, 1.752],
    [0.125, 1.764],
    [0.129, 1.768],
    [0.125, 1.77],
    [0.102, 1.758],
    [0.068, 1.718],
    [0.038, 1.645],
    [0.02, 1.55],
    [0.008, 1.42],
    [0.001, 1.36],
  ]);
  b.at(0, 0, 0, 0, 0, -PI / 2);
  omw(b, L, 40);
  b.col([0.8, 0.5, 0.15])
    .at(0.575, 0, 0, 0, PI / 2, 0)
    .tor(0.0135, 0.0032, 8, 22);
  for (const x of [0.552, 0.602, 1.082, 1.132]) b.at(x, 0, 0, 0, PI / 2, 0).tor(0.012, 0.0026, 8, 22);
  // rood koord met kwast
  b.col([0.42, 0.02, 0.025]).mat(0.8);
  buis(
    b.at(),
    [
      [0.575, -0.012, 0.004],
      [0.66, -0.085, 0.008],
      [0.8, -0.12, 0],
      [0.96, -0.095, -0.006],
      [1.105, -0.012, 0],
    ],
    0.0042,
    30,
    6
  );
  for (const x of [0.575, 1.105]) {
    buis(
      b.at(),
      [
        [x, -0.01, 0],
        [x + 0.008, -0.06, 0.006],
        [x - 0.004, -0.12, 0.004],
      ],
      0.0036,
      10,
      6
    );
    b.at(x - 0.004, -0.128, 0.004).sph(0.011, 10, 8);
    b.at(x - 0.004, -0.165, 0.004).add(new T.ConeGeometry(0.017, 0.07, 12, 1));
  }
  return b;
};
/** renslak van een halve meter, met zweetband */
MODEL.slak = function* () {
  const k = new Klei(),
    b = new GB(),
    H = [0.36, 0.27, 0.15];
  k.kleur(...H)
    .mat(0.24)
    .smelt(0.05)
    .bol(-0.02, 0.026, 0, 0.225, 0.034, 0.062)
    .tak(-0.27, 0.01, 0, 0.008, -0.1, 0.034, 0, 0.04)
    .tak(0.1, 0.045, 0, 0.046, 0.205, 0.095, 0, 0.036)
    .tak(0.205, 0.095, 0, 0.036, 0.262, 0.15, 0, 0.036)
    .smelt(0.03)
    .bol(0.285, 0.15, 0, 0.038, 0.034, 0.034)
    .beide()
    .smelt(0.012)
    .tak(0.292, 0.172, 0.016, 0.0085, 0.33, 0.268, 0.046, 0.0062)
    .tak(0.306, 0.134, 0.014, 0.0068, 0.345, 0.118, 0.024, 0.0045)
    .beide(false)
    .weg()
    .smelt(0.012)
    .kleur(0.1, 0.05, 0.03)
    .tak(0.322, 0.14, -0.018, 0.0035, 0.322, 0.14, 0.018, 0.0035)
    .erbij();
  k.beide()
    .smelt(0.004)
    .kleur(0.84, 0.82, 0.74)
    .mat(0.08)
    .bol(0.332, 0.28, 0.047, 0.0165)
    .kleur(0.01, 0.01, 0.01)
    .bol(0.3415, 0.283, 0.048, 0.0098)
    .beide(false); // steelogen
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = 2.2 - (1 - t) * PI * 2 * 2.7,
      r = 0.1005 * Math.exp(-(1 - t) * 2.55),
      q = 0.073 * Math.exp(-(1 - t) * 2.15),
      v = i % 2;
    k.smelt(i ? 0.003 : 0.02, 0.002)
      .kleur(v ? 0.3 : 0.36, v ? 0.135 : 0.185, v ? 0.04 : 0.07)
      .mat(0.16)
      .bol(-0.045 + r * cos(a) * 0.98, 0.152 - r * sin(a) * 0.98, 0, q * 0.92, q * 0.92, q * 1.02);
  } // huisje
  yield* k.net(b, 0.0056, (x, y, z, c) => {
    const s = c[3] < 0.2 && c[1] < c[0] * 0.62 && x < 0.2,
      r = Math.hypot(x + 0.045, y - 0.152);
    if (s) {
      const w = wolk(x * 60, y * 60, z * 9);
      mengK(c, [0.62, 0.42, 0.18], clamp((abs(z) / (0.02 + r * 0.55) - 0.55) * 3, 0, 0.75));
      c[0] *= 0.75 + 0.5 * w;
      c[1] *= 0.75 + 0.5 * w;
      c[2] *= 0.75 + 0.5 * w;
    } else if (c[3] > 0.2) {
      const w = 0.7 + 0.55 * wolk(x * 95, y * 95, z * 95);
      c[0] *= w;
      c[1] *= w;
      c[2] *= w;
      mengK(c, [0.52, 0.42, 0.27], clamp((0.018 - y) * 50, 0, 0.7));
    }
  });
  b.col([0.72, 0.03, 0.03])
    .mat(0.85)
    .at(0.268, 0.168, 0, 0, PI / 2, 0)
    .add(new T.TorusGeometry(0.0365, 0.0085, 8, 26).scale(1, 0.92, 1));
  return b;
};
const MON = [0.055, 0.115, 0.085],
  MOB = [0.34, 0.36, 0.2];
/** huid van het monster: donker van boven, licht van onderen, met vlekken */
const monsterhuid = (x, y, z, c, t) => {
  const v = wolk(x * 7, y * 7 + 3, z * 7),
    w = wolk(x * 26, y * 26, z * 26);
  mengK(c, MOB, t);
  const f = (0.72 + 0.5 * w) * (v > 0.56 ? 0.62 : 1);
  c[0] *= f;
  c[1] *= f;
  c[2] *= f;
};
MODEL.monsterkop = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(...MON)
    .mat(0.22)
    .smelt(0.1)
    .tak(-0.3, -0.26, 0, 0.185, -0.12, -0.02, 0, 0.2)
    .bol(0.02, 0.05, 0, 0.29, 0.215, 0.205)
    .bol(0.4, -0.015, 0, 0.29, 0.13, 0.16)
    .bol(0.36, -0.135, 0, 0.28, 0.066, 0.13)
    .smelt(0.05)
    .bol(0.6, 0.035, 0, 0.095, 0.07, 0.115)
    .beide()
    .smelt(0.03)
    .bol(0.655, 0.072, 0.062, 0.036, 0.026, 0.032)
    .beide(false);
  k.weg().smelt(0.015, 0.012).kleur(0.16, 0.03, 0.03);
  k.beide().slang([
    [0.72, -0.092, 0, 0.012],
    [0.655, -0.098, 0.095, 0.012],
    [0.5, -0.1, 0.152, 0.012],
    [0.33, -0.08, 0.18, 0.011],
    [0.21, -0.03, 0.196, 0.007],
  ]);
  k.kleur(0.012, 0.014, 0.012).smelt(0.012).bol(0.69, 0.078, 0.066, 0.022, 0.014, 0.017);
  k.erbij().beide(); // bek en neusgaten
  k.kleur(...MON)
    .smelt(0.05)
    .bol(0.155, 0.195, 0.122, 0.105, 0.092, 0.09);
  k.weg()
    .smelt(0.008, 0.006)
    .kleur(...MON)
    .bol(0.215, 0.18, 0.158, 0.095, 0.058, 0.078, 0, -0.55, 0.1)
    .erbij()
    .smelt(0.004, 0.003)
    .kleur(0.74, 0.66, 0.28)
    .mat(0.05)
    .bol(0.17, 0.186, 0.134, 0.076)
    .kleur(0.01, 0.01, 0.01)
    .bol(0.2085, 0.184, 0.1735, 0.0265, 0.04, 0.0265, 0, -0.75, 0); // ogen
  k.kleur(...MON)
    .mat(0.3)
    .smelt(0.03)
    .tak(-0.02, 0.22, 0.085, 0.036, -0.085, 0.385, 0.12, 0.022)
    .kleur(0.42, 0.25, 0.08)
    .smelt(0.02)
    .bol(-0.092, 0.405, 0.124, 0.042)
    .kleur(...MON)
    .smelt(0.03)
    .bol(-0.1, 0.1, 0.235, 0.07, 0.04, 0.022, 0, 0.5, 0.35)
    .beide(false); // voelhoorns en oren
  k.kleur(0.3, 0.19, 0.06).smelt(0.03);
  for (const [x, y, h] of [
    [-0.03, 0.24, 0.07],
    [-0.15, 0.2, 0.1],
    [-0.25, 0.1, 0.12],
    [-0.335, -0.03, 0.13],
  ])
    k.tak(x, y, 0, 0.042, x - h * 0.8, y + h * 0.75, 0, 0.008); // kam
  k.smelt(0.004, 0.002).kleur(0.75, 0.72, 0.6).mat(0.2).beide();
  for (const [x, z] of [
    [0.665, 0.07],
    [0.59, 0.118],
    [0.5, 0.143],
  ])
    k.tak(x, -0.085, z, 0.013, x + 0.004, -0.122, z + 0.003, 0.003); // tandjes
  yield* k.net(b, 0.0125, (x, y, z, c, g) => {
    if (c[3] > 0.15 && c[1] > c[0] * 1.3)
      monsterhuid(x, y, z, c, clamp((-0.06 - y) * 7, 0, 0.85) * clamp(1.2 - (x < 0 ? -x * 2.4 : 0), 0.5, 1));
  });
  return b;
};
/** bult die boven water steekt: boog in de lengte, met kam */
MODEL.bult = function* () {
  const k = new Klei(),
    b = new GB(),
    P = [];
  k.kleur(...MON)
    .mat(0.2)
    .smelt(0.05);
  for (let i = 0; i <= 12; i++) {
    const a = -0.35 + (i / 12) * (PI + 0.7);
    P.push([-cos(a) * 0.86, sin(a) * 0.62 - 0.12, 0, 0.25 + 0.1 * sin(clamp(a, 0, PI))]);
  }
  k.slang(P);
  k.kleur(0.3, 0.19, 0.06).smelt(0.04);
  for (let i = 1; i < 9; i++) {
    const a = (i / 9) * PI,
      r = 1 + 0.52 * sin(a) * 0.6;
    k.tak(
      -cos(a) * (0.86 + 0.24),
      sin(a) * (0.62 + 0.27) - 0.1,
      0,
      0.055,
      -cos(a) * (0.86 + 0.33) - 0.1 * sin(a),
      sin(a) * (0.62 + 0.27 + 0.16) - 0.1,
      0,
      0.008
    );
  }
  yield* k.net(b, 0.034, (x, y, z, c) => {
    if (c[1] > c[0]) monsterhuid(x, y, z, c, clamp(0.25 - y, 0, 0.5));
  });
  return b;
};
/** zwartbonte koe */
MODEL.koe = function* () {
  const k = new Klei(),
    b = new GB(),
    W = [0.74, 0.72, 0.66],
    R = [0.62, 0.36, 0.3],
    Z = [0.018, 0.017, 0.017];
  k.kleur(...W)
    .mat(0.82)
    .smelt(0.12)
    .bol(-0.08, 1.02, 0, 0.8, 0.36, 0.315)
    .bol(0.46, 1.0, 0, 0.33, 0.37, 0.25)
    .bol(-0.7, 1.06, 0, 0.27, 0.315, 0.285)
    .bol(-0.02, 0.84, 0, 0.6, 0.25, 0.295)
    .tak(0.6, 1.12, 0, 0.215, 1.0, 1.31, 0, 0.125)
    .smelt(0.07)
    .tak(0.99, 1.375, 0, 0.112, 1.36, 1.145, 0, 0.07)
    .tak(1.0, 1.3, 0, 0.1, 1.24, 1.13, 0, 0.065);
  k.beide()
    .smelt(0.05)
    .bol(-0.78, 1.31, 0.15, 0.08, 0.05, 0.05)
    .tak(0.44, 0.86, 0.15, 0.115, 0.46, 0.47, 0.155, 0.056)
    .tak(0.46, 0.47, 0.155, 0.053, 0.45, 0.135, 0.155, 0.04)
    .tak(-0.72, 0.92, 0.165, 0.165, -0.7, 0.62, 0.175, 0.085)
    .tak(-0.7, 0.62, 0.175, 0.083, -0.86, 0.455, 0.175, 0.052)
    .tak(-0.86, 0.455, 0.175, 0.05, -0.8, 0.135, 0.175, 0.04)
    .smelt(0.025)
    .bol(0.46, 0.47, 0.155, 0.062, 0.066, 0.06)
    .bol(-0.86, 0.465, 0.175, 0.06, 0.066, 0.052)
    .bol(0.455, 0.15, 0.155, 0.052, 0.042, 0.05)
    .bol(-0.795, 0.15, 0.175, 0.052, 0.042, 0.05);
  k.kleur(0.055, 0.045, 0.035)
    .mat(0.45)
    .smelt(0.015)
    .tak(0.47, 0.045, 0.155, 0.052, 0.475, 0.1, 0.155, 0.047)
    .tak(-0.78, 0.045, 0.175, 0.052, -0.785, 0.1, 0.175, 0.047);
  k.weg()
    .bol(0.45, -0.045, 0.155, 0.16, 0.046, 0.1)
    .bol(-0.78, -0.045, 0.175, 0.16, 0.046, 0.1)
    .smelt(0.006)
    .blok(0.54, 0.05, 0.155, 0.08, 0.14, 0.01, 0.002)
    .blok(-0.71, 0.05, 0.175, 0.08, 0.14, 0.01, 0.002)
    .erbij();
  k.kleur(...Z)
    .mat(0.8)
    .smelt(0.03)
    .bol(0.985, 1.415, 0.175, 0.03, 0.055, 0.11, 0.25, 0.35, 0)
    .weg()
    .smelt(0.02)
    .kleur(...R)
    .bol(1.02, 1.405, 0.185, 0.022, 0.036, 0.085, 0.25, 0.35, 0)
    .erbij()
    .kleur(0.6, 0.55, 0.42)
    .mat(0.4)
    .smelt(0.02)
    .slang([
      [0.975, 1.475, 0.075, 0.024],
      [0.985, 1.52, 0.145, 0.017],
      [1.015, 1.575, 0.165, 0.006],
    ]); // oren en hoorns
  k.kleur(0.012, 0.01, 0.01)
    .mat(0.06)
    .smelt(0.006, 0.004)
    .bol(1.128, 1.338, 0.101, 0.027, 0.026, 0.017)
    .kleur(...Z)
    .mat(0.8)
    .smelt(0.012)
    .tak(1.092, 1.37, 0.1, 0.01, 1.162, 1.356, 0.092, 0.008)
    .beide(false);
  k.kleur(...R)
    .mat(0.42)
    .smelt(0.04)
    .bol(1.385, 1.125, 0, 0.066, 0.07, 0.074)
    .beide()
    .weg()
    .kleur(0.05, 0.02, 0.02)
    .smelt(0.012, 0.008)
    .bol(1.435, 1.15, 0.034, 0.022, 0.016, 0.013)
    .beide(false)
    .tak(1.44, 1.092, -0.05, 0.005, 1.44, 1.092, 0.05, 0.005)
    .erbij(); // snuit
  k.kleur(...R)
    .mat(0.6)
    .smelt(0.05)
    .bol(-0.44, 0.665, 0, 0.175, 0.125, 0.15)
    .beide()
    .smelt(0.02)
    .tak(-0.36, 0.575, 0.062, 0.019, -0.355, 0.505, 0.066, 0.014)
    .tak(-0.5, 0.575, 0.062, 0.019, -0.505, 0.505, 0.066, 0.014)
    .beide(false); // uier
  k.kleur(...W)
    .mat(0.85)
    .smelt(0.025)
    .slang([
      [-0.93, 1.27, 0, 0.034],
      [-1.005, 1.16, 0, 0.026],
      [-1.02, 0.92, 0.01, 0.019],
      [-1.01, 0.7, 0.02, 0.016],
    ])
    .kleur(...Z)
    .bol(-1.01, 0.6, 0.022, 0.04, 0.115, 0.036);
  k.kleur(0.72, 0.52, 0.03)
    .mat(0.4)
    .smelt(0.002)
    .beide()
    .blok(0.99, 1.355, 0.262, 0.006, 0.062, 0.052, 0.003, 0.25, 0.35, 0);
  yield* k.net(b, 0.017, (x, y, z, c) => {
    if (c[3] < 0.7 || c[0] < 0.5) return;
    const v = wolk(x * 1.9 + 5.2, y * 1.7 + 1.3, z * 2.1 + 2.2),
      kop = x > 0.93,
      t = kop
        ? clamp((abs(z) - 0.03 + (1.42 - x) * 0.02) * 90, 0, 1)
        : clamp((v - 0.505 + (y < 0.5 ? -0.2 : 0)) * 60, 0, 1);
    mengK(c, Z, t);
    const w = 0.9 + 0.2 * wolk(x * 40, y * 40, z * 40);
    c[0] *= w;
    c[1] *= w;
    c[2] *= w;
    if (y < 0.55) mengK(c, [0.2, 0.15, 0.08], clamp((0.42 - y) * 1.3, 0, 0.4));
  });
  return b;
};
const CELG = [0.022, 0.115, 0.052],
  HOUT = [0.3, 0.165, 0.075];
/** groene telefooncel; de deur zit aan de voorkant (+x) en is een los model */
MODEL.cel = () => {
  const b = new GB(),
    q = 0.44;
  b.col([0.3, 0.3, 0.29]).mat(0.9).at(0, 0.05, 0).rbox(1.02, 0.1, 1.02, 0.02, 2);
  b.col([0.1, 0.1, 0.1]).mat(0.85).at(0, 0.105, 0).box(0.88, 0.012, 0.88);
  b.col(CELG).mat(0.34);
  for (const x of [q, -q]) for (const z of [q, -q]) b.at(x, 1.17, z).rbox(0.075, 2.14, 0.075, 0.018, 2);
  for (const [x, z, w, d] of [
    [-q, 0, 0.03, 0.84],
    [0, q, 0.84, 0.03],
    [0, -q, 0.84, 0.03],
  ]) {
    b.at(x, 0.3, z).rbox(w, 0.38, d, 0.008, 1);
    b.at(x * 1.02, 0.3, z * 1.02).rbox(w * (w > 0.1 ? 0.84 : 1), 0.27, d * (d > 0.1 ? 0.84 : 1), 0.012, 2);
    for (const y of [0.5, 0.93, 1.36, 1.79, 2.16])
      b.at(x, y, z).rbox(w > 0.1 ? 0.84 : 0.035, 0.036, d > 0.1 ? 0.84 : 0.035, 0.008, 1);
    if (x === 0) b.at(0, 1.33, z).rbox(0.03, 1.66, 0.03, 0.006, 1);
  }
  b.at(q, 2.16, 0).rbox(0.05, 0.05, 0.84, 0.01, 1);
  b.at(0, 2.305, 0).rbox(1.0, 0.235, 1.0, 0.045, 3);
  b.at(0, 2.435, 0).rbox(1.06, 0.045, 1.06, 0.02, 2);
  b.at(0, 2.468, 0).rbox(0.86, 0.05, 0.86, 0.024, 3);
  b.col([0.85, 0.82, 0.72]).mat(0.4, 0, 3).at(0, 2.178, 0).rbox(0.3, 0.03, 0.3, 0.01, 2);
  // toestel, haak, snoer, plankje met gids
  b.col([0.33, 0.35, 0.35]).mat(0.38, 0.55).at(-0.335, 1.36, 0.02).rbox(0.15, 0.5, 0.3, 0.022, 3);
  b.at(-0.325, 1.13, 0.02).rbox(0.17, 0.1, 0.3, 0.02, 2);
  b.col([0.05, 0.05, 0.055])
    .mat(0.25)
    .at(-0.253, 1.31, 0.02, 0, 0, PI / 2)
    .cyl(0.08, 0.084, 0.018, 30);
  b.col([0.75, 0.74, 0.7])
    .at(-0.241, 1.31, 0.02, 0, 0, PI / 2)
    .cyl(0.036, 0.036, 0.012, 22);
  b.col([0.62, 0.63, 0.62]).mat(0.18, 0.9);
  {
    const P = [];
    for (let i = 0; i < 10; i++) {
      const a = 0.75 + i * 0.525;
      b.at(-0.2425, 1.31 + cos(a) * 0.058, 0.02 + sin(a) * 0.058, 0, PI / 2, 0).tor(0.0098, 0.002, 6, 14);
    }
  }
  b.at(-0.256, 1.525, 0.095).rbox(0.012, 0.012, 0.055, 0.004, 1);
  b.at(-0.25, 1.09, -0.05, 0, 0, 0.2).rbox(0.02, 0.055, 0.075, 0.008, 2);
  b.col([0.018, 0.018, 0.02]).mat(0.22);
  for (const s of [1, -1]) {
    b.at(-0.245, 1.41 + s * 0.092, 0.215, 0, 0, PI / 2 - 0.1).cyl(0.03, 0.025, 0.034, 20);
    b.at(-0.268, 1.41 + s * 0.082, 0.215).sph(0.024, 14, 9);
  }
  b.at(-0.28, 1.41, 0.215).cap(0.0145, 0.145, 6, 12);
  b.col([0.5, 0.51, 0.52]).mat(0.3, 0.9);
  buis(
    b.at(),
    [
      [-0.262, 1.305, 0.215],
      [-0.24, 1.18, 0.23],
      [-0.22, 1.02, 0.19],
      [-0.25, 0.98, 0.1],
      [-0.3, 1.08, 0.06],
    ],
    0.0072,
    34,
    7
  );
  b.at(-0.29, 1.43, 0.175).rbox(0.05, 0.02, 0.05, 0.006, 1);
  b.col(CELG).mat(0.4).at(-0.3, 0.82, 0).rbox(0.24, 0.022, 0.8, 0.008, 1);
  b.col([0.6, 0.42, 0.06]).mat(0.8).at(-0.29, 0.85, -0.24, 0, 0.12, 0).rbox(0.17, 0.038, 0.24, 0.006, 2);
  b.col([0.8, 0.77, 0.66]).at(-0.286, 0.851, -0.236, 0, 0.12, 0).rbox(0.172, 0.028, 0.232, 0.002, 1);
  b.dubbel = true;
  return b;
};
/** deur van de cel: scharnier in de oorsprong, loopt naar -z */
MODEL.celdeur = () => {
  const b = new GB();
  b.col(CELG).mat(0.34);
  for (const z of [-0.03, -0.8]) b.at(0, 1.15, z).rbox(0.034, 2.02, 0.058, 0.01, 2);
  for (const [y, h] of [
    [0.185, 0.12],
    [0.5, 0.036],
    [0.93, 0.036],
    [1.36, 0.036],
    [1.79, 0.036],
    [2.13, 0.07],
  ])
    b.at(0, y, -0.415).rbox(0.034, h, 0.75, 0.008, 1);
  b.at(0, 0.34, -0.415).rbox(0.02, 0.3, 0.73, 0.004, 1);
  b.col([0.62, 0.63, 0.62]).mat(0.2, 0.95);
  buis(
    b.at(),
    [
      [0.012, 0.98, -0.765],
      [0.062, 0.99, -0.765],
      [0.066, 1.12, -0.765],
      [0.062, 1.25, -0.765],
      [0.012, 1.26, -0.765],
    ],
    0.009,
    20,
    8
  );
  return b;
};
/** glas van cel (en deur): platte ruiten */
MODEL.celglas = () => {
  const b = new GB();
  b.col([0.55, 0.62, 0.58]).mat(0.04);
  for (const [x, z, r] of [
    [-0.44, 0, 0],
    [0, 0.44, PI / 2],
    [0, -0.44, PI / 2],
  ])
    b.at(x, 1.33, z, 0, r, 0).box(0.006, 1.64, 0.8);
  return b;
};
MODEL.deurglas = () => {
  const b = new GB();
  b.col([0.55, 0.62, 0.58]).mat(0.04).at(0, 1.31, -0.415).box(0.006, 1.6, 0.72);
  return b;
};
/** oude linnenkast; deuren aan de achterkant (-x), linkerdeur is een los model */
MODEL.kast = () => {
  const b = new GB(),
    h = (v, k = 1) => b.col(HOUT.map((c, i) => c * k * (0.84 + 0.28 * hash2(v, 5) + 0.05 * hash2(v, 6 + i))));
  b.mat(0.42);
  const W = 1.02,
    D = 0.46,
    H = 1.62;
  h(1, 0.55)
    .at(0.0, 0.96, 0)
    .rbox(0.012, H - 0.14, W - 0.06, 0.003, 1);
  for (const s of [1, -1]) {
    h(3 + s)
      .at(0.012, 0.96, s * (W / 2 - 0.014))
      .rbox(D - 0.03, H - 0.12, 0.028, 0.006, 1);
    h(6 + s, 1.1)
      .at(-0.01, 0.96, s * (W / 2 - 0.001))
      .rbox(D - 0.14, H - 0.34, 0.014, 0.006, 2);
  }
  h(9, 1.05)
    .at(D / 2 - 0.012, 0.96, 0)
    .rbox(0.02, H - 0.12, W - 0.02, 0.005, 1);
  h(2).at(0, 0.175, 0).rbox(D, 0.03, W, 0.008, 1);
  h(4).at(0, 1.745, 0).rbox(D, 0.03, W, 0.008, 1);
  for (const [y, u, q] of [
    [0.115, 0.05, 0.1],
    [1.79, 0.035, 0.06],
    [1.832, 0.075, 0.032],
    [1.862, 0.11, 0.034],
  ])
    h(y * 9, 0.92)
      .at(0, y, 0)
      .rbox(D + u, q, W + u, min(0.016, q * 0.45), 3);
  for (const x of [0.17, -0.17])
    for (const z of [0.44, -0.44])
      h(11, 0.7)
        .at(x, 0.035, z)
        .add(new T.SphereGeometry(0.052, 16, 10).scale(1, 0.72, 1));
  {
    const s = new T.Shape();
    s.moveTo(-0.42, 0);
    s.quadraticCurveTo(-0.24, 0.02, -0.15, 0.085);
    s.quadraticCurveTo(0, 0.2, 0.15, 0.085);
    s.quadraticCurveTo(0.24, 0.02, 0.42, 0);
    s.lineTo(-0.42, 0);
    h(14)
      .at(-0.24, 1.875, 0, 0, PI / 2, 0)
      .add(
        new T.ExtrudeGeometry(s, {
          depth: 0.03,
          bevelEnabled: true,
          bevelSize: 0.008,
          bevelThickness: 0.008,
          bevelSegments: 3,
          curveSegments: 16,
        })
      );
    b.at(-0.262, 1.935, 0).add(new T.SphereGeometry(0.036, 16, 10).scale(0.5, 1, 1.5));
  }
  // vaste deur met paneel, middenstijl, roede met kleren
  h(21, 1.05)
    .at(-D / 2, 0.96, 0.255)
    .rbox(0.026, H - 0.13, 0.49, 0.008, 2);
  h(22, 0.82)
    .at(-D / 2 - 0.013, 1.31, 0.255)
    .rbox(0.014, 0.66, 0.36, 0.012, 3);
  h(23, 0.82)
    .at(-D / 2 - 0.013, 0.56, 0.255)
    .rbox(0.014, 0.58, 0.36, 0.012, 3);
  h(24, 1.12)
    .at(-D / 2 - 0.02, 1.31, 0.255)
    .rbox(0.012, 0.54, 0.24, 0.011, 3);
  h(25, 1.12)
    .at(-D / 2 - 0.02, 0.56, 0.255)
    .rbox(0.012, 0.46, 0.24, 0.011, 3);
  b.col([0.7, 0.48, 0.16])
    .mat(0.25, 0.9)
    .at(-D / 2 - 0.028, 0.97, 0.055)
    .sph(0.017, 12, 8);
  b.col([0.6, 0.6, 0.6]).mat(0.25, 0.9).bar(0, 1.62, -0.49, 0, 1.62, 0.49, 0.011, 10);
  [
    [0.05, 0.22, 0.42],
    [0.55, 0.06, 0.05],
    [0.75, 0.7, 0.58],
    [0.1, 0.3, 0.14],
    [0.65, 0.42, 0.04],
  ].forEach((c, i) => {
    const z = -0.42 + i * 0.095;
    b.col(c)
      .mat(0.9)
      .at(0, 1.21, z, 0.03 * (i % 2 ? 1 : -1), 0, 0)
      .rbox(0.36, 0.62 + (i % 3) * 0.1, 0.062, 0.028, 3);
    b.at(0.0, 1.505, z).rbox(0.26, 0.07, 0.05, 0.025, 3);
    b.col([0.6, 0.6, 0.6]).mat(0.3, 0.9);
    buis(
      b.at(),
      [
        [0, 1.535, z],
        [0, 1.575, z],
        [0.012, 1.6, z],
        [0, 1.632, z],
        [-0.014, 1.62, z],
      ],
      0.003,
      12,
      5
    );
  });
  b.dubbel = true;
  return b;
};
/** losse kastdeur: scharnier in de oorsprong, loopt naar +z; spiegel aan de binnenkant (+x) */
MODEL.kastdeur = () => {
  const b = new GB(),
    h = (v, k) => b.col(HOUT.map((c, i) => c * k * (0.84 + 0.28 * hash2(v, 5) + 0.05 * hash2(v, 6 + i)))).mat(0.42);
  h(31, 1.05).at(0, 0.96, 0.245).rbox(0.026, 1.49, 0.49, 0.008, 2);
  for (const [y, q] of [
    [1.31, 0.66],
    [0.56, 0.58],
  ]) {
    h(32 + y, 0.82)
      .at(-0.013, y, 0.245)
      .rbox(0.014, q, 0.36, 0.012, 3);
    h(33 + y, 1.12)
      .at(-0.02, y, 0.245)
      .rbox(0.012, q - 0.12, 0.24, 0.011, 3);
  }
  b.col([0.75, 0.78, 0.78]).mat(0.04, 1).at(0.0145, 1.05, 0.245).rbox(0.004, 1.05, 0.32, 0.002, 1);
  b.col([0.7, 0.48, 0.16]).mat(0.25, 0.9).at(-0.03, 0.97, 0.445).sph(0.017, 12, 8);
  b.at(-0.018, 0.97, 0.445, 0, 0, PI / 2).cyl(0.006, 0.006, 0.02, 8);
  return b;
};
/** spanbanden en rode vlag om de kast op de fiets */
MODEL.banden = () => {
  const b = new GB();
  b.mat(0.7);
  for (const y of [0.42, 1.18]) {
    b.col([0.8, 0.22, 0.02]);
    for (const [x, z, w, d] of [
      [0.243, 0, 0.006, 1.05],
      [-0.262, 0.255, 0.006, 0.53],
      [0, 0.524, 0.5, 0.006],
      [0, -0.524, 0.5, 0.006],
    ])
      b.at(x, y, z).box(w, 0.034, d);
    b.col([0.5, 0.5, 0.5]).mat(0.35, 0.8).at(0.252, y, 0.16).rbox(0.022, 0.055, 0.075, 0.006, 2);
    b.mat(0.7);
  }
  b.col([0.75, 0.02, 0.02]).mat(0.85);
  const R = [];
  for (let i = 0; i <= 8; i++) {
    const r = [];
    for (let j = 0; j <= 8; j++)
      r.push([
        -0.26 - 0.012 * i - 0.02 * sin(i * 0.9 + j * 0.5) * (i / 8),
        1.86 - i * 0.036 - j * 0.012,
        0.2 + j * 0.036 + 0.012 * sin(i * 0.8),
      ]);
    R.push(r);
  }
  b.at().grid(R);
  b.at().grid(R, true);
  return b;
};
/** eenzame praatpaal */
MODEL.praatpaal = () => {
  const b = new GB(),
    G_ = [0.78, 0.5, 0.012];
  b.col([0.28, 0.28, 0.27]).mat(0.92).at(0, 0.035, 0).rbox(0.5, 0.1, 0.46, 0.03, 3);
  b.col(G_).mat(0.36).at(0, 0.78, 0).rbox(0.225, 1.46, 0.27, 0.075, 5);
  b.at(0.012, 1.66, 0, 0, 0, -0.1).rbox(0.3, 0.5, 0.36, 0.095, 6);
  b.at(-0.01, 1.93, 0, 0, 0, -0.16).rbox(0.36, 0.055, 0.42, 0.027, 4);
  b.col([0.022, 0.023, 0.026]).mat(0.35).at(0.15, 1.665, 0, 0, 0, -0.1).rbox(0.045, 0.345, 0.265, 0.05, 5);
  b.col([0.6, 0.61, 0.61]).mat(0.24, 0.85);
  for (const s of [1, -1]) {
    b.at(0.182, 1.735, s * 0.064, 0, 0, PI / 2 - 0.1).cyl(0.038, 0.041, 0.018, 26);
    b.at(0.182, 1.735, s * 0.064, 0, PI / 2, 0).tor(0.04, 0.0045, 8, 26);
  }
  b.col([0.01, 0.01, 0.01]).mat(0.6);
  for (const s of [1, -1])
    for (let i = 0; i < 13; i++) {
      const r = i ? (i < 5 ? 0.013 : 0.026) : 0,
        a = i * (i < 5 ? 1.57 : 0.785);
      b.at(0.193, 1.734 + sin(a) * r, s * 0.064 + cos(a) * r, 0, 0, PI / 2 - 0.1).cyl(0.0036, 0.0036, 0.006, 7);
    } // luidsprekers = ogen
  b.col([0.06, 0.07, 0.08]).mat(0.2).at(0.118, 1.1, 0).rbox(0.012, 0.26, 0.19, 0.01, 2);
  b.col([0.05, 0.12, 0.3]).mat(0.4).at(-0.02, 2.02, 0).cyl(0.006, 0.006, 0.16, 6);
  b.col([0.9, 0.3, 0.02]).mat(0.2, 0, 1).at(-0.02, 2.11, 0).sph(0.02, 12, 8);
  b.col(MOS).mat(0.95);
  for (let i = 0; i < 22; i++) {
    const a = hash2(i, 11) * 6.28;
    b.at(cos(a) * 0.15, 0.09 + hash2(i, 12) ** 3 * 0.3, sin(a) * 0.16).add(
      new T.SphereGeometry(0.018 + 0.025 * hash2(i, 13), 8, 5).scale(1, 0.6, 1)
    );
  }
  return b;
};
/** mond van de praatpaal: glimlach om de oorsprong, met schaal y = -1 een pruillip */
MODEL.mond = () => {
  const b = new GB(),
    P = [];
  b.col([0.62, 0.03, 0.02]).mat(0.28);
  for (let i = 0; i <= 10; i++) {
    const a = PI * 1.16 + (i / 10) * PI * 0.68;
    P.push([0, sin(a) * 0.06 + 0.046, cos(a) * 0.08]);
  }
  buis(b.at(), P, 0.0125, 26, 10);
  for (const p of [P[0], P[10]]) b.at(...p).sph(0.0125, 10, 8);
  return b;
};
/** ontsteker met T-hendel (los) */
MODEL.plofkist = () => {
  const b = new GB();
  for (let i = 0; i < 5; i++)
    for (const s of [1, -1]) {
      b.col(HOUT.map(c => c * (1.0 + 0.35 * hash2(i, s + 3))))
        .mat(0.8)
        .at(0, 0.055 + i * 0.078, s * 0.15)
        .rbox(0.46, 0.074, 0.022, 0.005, 1);
      b.at(s * 0.22, 0.055 + i * 0.078, 0).rbox(0.022, 0.074, 0.29, 0.005, 1);
    }
  b.col([0.42, 0.26, 0.13]).at(0, 0.405, 0).rbox(0.48, 0.024, 0.34, 0.008, 2);
  b.col([0.2, 0.2, 0.2]).mat(0.4, 0.8);
  for (const x of [0.222, -0.222]) for (const z of [0.15, -0.15]) b.at(x, 0.21, z).rbox(0.04, 0.4, 0.04, 0.008, 1);
  b.col([0.48, 0.33, 0.12]).mat(0.3, 0.9).at(0, 0.424, 0).cyl(0.034, 0.042, 0.035, 20);
  for (const z of [0.1, -0.1]) {
    b.at(0.15, 0.43, z).cyl(0.012, 0.015, 0.03, 12);
    b.at(0.15, 0.45, z).cyl(0.018, 0.018, 0.012, 6);
  }
  b.col([0.02, 0.02, 0.02]).mat(0.6);
  buis(
    b.at(),
    [
      [0.15, 0.45, 0.1],
      [0.24, 0.48, 0.13],
      [0.34, 0.25, 0.18],
      [0.42, 0.03, 0.2],
      [0.7, 0.02, 0.1],
      [1.05, 0.02, 0.16],
      [1.45, 0.025, 0.02],
    ],
    0.0065,
    60,
    6
  );
  b.col([0.55, 0.03, 0.02]);
  buis(
    b.at(),
    [
      [0.15, 0.45, -0.1],
      [0.25, 0.46, -0.12],
      [0.36, 0.22, -0.14],
      [0.44, 0.03, -0.14],
      [0.75, 0.02, -0.04],
      [1.1, 0.02, 0.04],
      [1.45, 0.025, -0.02],
    ],
    0.0065,
    60,
    6
  );
  // drie rode staven met een strik
  for (const [y, z] of [
    [0.045, -0.045],
    [0.045, 0.045],
    [0.122, 0],
  ]) {
    b.col([0.62, 0.035, 0.025])
      .mat(0.55)
      .at(1.62, y, z, 0, 0, PI / 2)
      .cyl(0.042, 0.042, 0.34, 22);
    b.col([0.62, 0.55, 0.42])
      .at(1.448, y, z, 0, 0, PI / 2)
      .cyl(0.036, 0.036, 0.008, 20);
  }
  b.col([0.75, 0.72, 0.62]).mat(0.5);
  for (const x of [1.55, 1.7])
    b.at(x, 0.068, 0).add(new T.TorusGeometry(0.088, 0.008, 6, 30).scale(1, 0.92, 1).rotateY(PI / 2));
  b.dubbel = true;
  return b;
};
MODEL.hendel = () => {
  const b = new GB();
  b.col([0.55, 0.56, 0.57]).mat(0.22, 0.9).at(0, 0.02, 0).cyl(0.012, 0.012, 0.52, 14);
  b.col([0.6, 0.04, 0.025])
    .mat(0.4)
    .at(0, 0.285, 0, PI / 2, 0, 0)
    .cap(0.021, 0.27, 6, 14);
  b.at(0, 0.27, 0).cyl(0.02, 0.024, 0.04, 12);
  return b;
};
/** vlaggetje met PLOF, springt uit de kist */
MODEL.plofvlag = () => {
  const b = new GB(),
    P = [];
  b.col([0.6, 0.6, 0.62]).mat(0.3, 0.9);
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * PI * 14;
    P.push([cos(a) * 0.022, (i / 90) * 0.3, sin(a) * 0.022]);
  }
  buis(b.at(), P, 0.0032, 260, 5);
  b.at(0, 0.52, 0).cyl(0.005, 0.005, 0.46, 8);
  return b;
};
/** paaltje 8075: net als de andere, maar met laarsjes */
MODEL.paaltje = () => {
  const b = new GB();
  b.col([0.1, 0.1, 0.11]).mat(0.6, 0.2).at(0, 0.53, 0).cyl(0.055, 0.06, 0.8, 18);
  b.at(0, 0.93, 0).add(new T.SphereGeometry(0.055, 18, 7, 0, 7, 0, PI / 2).scale(1, 0.35, 1));
  b.col([0.75, 0.74, 0.7]).mat(0.5).at(0, 0.74, 0).cyl(0.061, 0.061, 0.1, 18);
  b.col([0.45, 0.03, 0.02]).at(0, 0.84, 0).cyl(0.061, 0.061, 0.06, 18);
  return b;
};
MODEL.laars = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(0.78, 0.48, 0.01)
    .mat(0.22)
    .smelt(0.02)
    .tak(0, 0.135, 0, 0.03, 0.002, 0.045, 0, 0.028)
    .tak(0, 0.034, 0, 0.03, 0.06, 0.03, 0, 0.029)
    .kleur(0.05, 0.05, 0.05)
    .smelt(0.003)
    .mat(0.7)
    .blok(0.03, 0.009, 0, 0.135, 0.018, 0.064, 0.008)
    .kleur(0.85, 0.6, 0.06)
    .mat(0.25)
    .smelt(0.004)
    .tak(0, 0.15, 0, 0.033, 0, 0.158, 0, 0.033);
  yield* k.net(b, 0.0052);
  return b;
};
const SNW = [0.8, 0.83, 0.88];
/** sneeuwpop in een ligstoel: zonnebril, strohoed, drankje; bij elkaar een model (kop los) */
MODEL.sneeuwpop = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(...SNW)
    .mat(0.78)
    .smelt(0.06)
    .bol(-0.02, 0.56, 0, 0.36, 0.33, 0.35)
    .bol(-0.2, 0.98, 0, 0.265, 0.255, 0.265)
    .smelt(0.03)
    .bol(0.3, 0.43, 0.15, 0.13, 0.1, 0.11)
    .bol(0.3, 0.43, -0.15, 0.13, 0.1, 0.11); // zitvlak, borst, bibberbeentjes
  k.kleur(0.03, 0.028, 0.028).mat(0.6).smelt(0.004);
  for (const [x, y, z] of [
    [0.036, 1.1, 0],
    [0.062, 0.99, 0.006],
    [0.058, 0.88, -0.004],
    [0.292, 0.76, 0],
  ])
    k.bol(x, y, z, 0.022, 0.022, 0.022);
  yield* k.net(b, 0.016, (x, y, z, c) => {
    if (c[0] > 0.5) {
      const w = 0.93 + 0.12 * wolk(x * 30, y * 30, z * 30);
      c[0] *= w;
      c[1] *= w;
      c[2] *= w;
    }
  });
  b.mat(0.9).col([0.14, 0.085, 0.05]);
  const tw = (P, r) => {
    for (let i = 1; i < P.length; i++) {
      b.bar(...P[i - 1], ...P[i], lerp(r, r * 0.55, i / P.length), 7);
      b.at(...P[i]).sph(lerp(r, r * 0.55, i / P.length), 7, 5);
    }
  };
  tw(
    [
      [-0.18, 1.06, -0.22],
      [-0.04, 0.98, -0.4],
      [0.17, 1.02, -0.46],
    ],
    0.014
  );
  tw(
    [
      [0.17, 1.02, -0.46],
      [0.24, 1.06, -0.45],
    ],
    0.008
  );
  tw(
    [
      [0.17, 1.02, -0.46],
      [0.22, 1.0, -0.5],
    ],
    0.008
  );
  tw(
    [
      [-0.18, 1.06, 0.22],
      [-0.3, 1.22, 0.42],
      [-0.34, 1.4, 0.28],
    ],
    0.014
  );
  tw(
    [
      [-0.34, 1.4, 0.28],
      [-0.33, 1.46, 0.2],
    ],
    0.008
  );
  tw(
    [
      [-0.34, 1.4, 0.28],
      [-0.38, 1.48, 0.25],
    ],
    0.008
  ); // een arm achter het hoofd
  // drankje met parasolletje en rietje
  b.col([0.95, 0.42, 0.05]).mat(0.08).at(0.215, 1.075, -0.455).cyl(0.036, 0.026, 0.1, 18);
  b.col([0.8, 0.86, 0.88])
    .mat(0.05)
    .at(0.215, 1.135, -0.455)
    .add(new T.CylinderGeometry(0.0385, 0.036, 0.022, 18, 1, true));
  b.at(0.215, 1.015, -0.455).cyl(0.005, 0.005, 0.03, 8);
  b.at(0.215, 1.0, -0.455).cyl(0.028, 0.03, 0.005, 18);
  b.col([0.85, 0.05, 0.05]).mat(0.4).bar(0.225, 1.07, -0.455, 0.262, 1.215, -0.47, 0.0036, 7);
  b.col([0.1, 0.35, 0.75])
    .mat(0.7)
    .at(0.195, 1.205, -0.448, 0.25, 0, 0.2)
    .add(new T.ConeGeometry(0.048, 0.026, 8, 1, true));
  b.col([0.6, 0.45, 0.25]).bar(0.205, 1.1, -0.45, 0.192, 1.215, -0.447, 0.0018, 5);
  b.dubbel = true;
  return b;
};
/** kop: nek in de oorsprong */
MODEL.popkop = function* () {
  const k = new Klei(),
    b = new GB();
  k.kleur(...SNW)
    .mat(0.78)
    .smelt(0.03)
    .bol(0, 0.165, 0, 0.19, 0.182, 0.186);
  k.kleur(0.03, 0.028, 0.028).mat(0.6).smelt(0.004);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.2;
    k.bol(cos(a) * 0.18, 0.092 + abs(i) * abs(i) * 0.0045, sin(a) * 0.178, 0.0125);
  }
  yield* k.net(b, 0.01, (x, y, z, c) => {
    if (c[0] > 0.5) {
      const w = 0.93 + 0.12 * wolk(x * 40, y * 40, z * 40);
      c[0] *= w;
      c[1] *= w;
      c[2] *= w;
    }
  });
  {
    const s = new Klei();
    s.kleur(0.85, 0.26, 0.02).mat(0.6).smelt(0.006);
    for (let i = 0; i < 9; i++)
      s.bol(
        0.18 + i * 0.017,
        0.158 - i * i * 0.0006,
        0.002 * sin(i * 2),
        0.015,
        lerp(0.026, 0.006, i / 8),
        lerp(0.026, 0.006, i / 8)
      );
    yield* s.net(b, 0.005);
  } // wortel
  for (const s of [1, -1]) {
    b.col([0.012, 0.012, 0.014])
      .mat(0.05)
      .at(0.172, 0.213, s * 0.066, 0, -s * 0.34, 0)
      .add(new T.SphereGeometry(1, 30, 16).scale(0.012, 0.036, 0.049));
    b.col([0.65, 0.04, 0.03])
      .mat(0.25)
      .add(new T.TorusGeometry(0.044, 0.0068, 10, 40).rotateY(PI / 2).scale(1, 0.84, 1.13));
    buis(
      b.at(),
      [
        [0.158, 0.222, s * 0.113],
        [0.12, 0.224, s * 0.146],
        [0.065, 0.224, s * 0.174],
        [0.005, 0.22, s * 0.188],
        [-0.03, 0.21, s * 0.188],
      ],
      0.0048,
      14,
      8
    );
  }
  b.col([0.65, 0.04, 0.03]).mat(0.25);
  buis(
    b.at(),
    [
      [0.182, 0.222, 0.02],
      [0.19, 0.226, 0],
      [0.182, 0.222, -0.02],
    ],
    0.0062,
    6,
    8
  ); // zonnebril
  // strohoed
  b.col([0.66, 0.47, 0.2]).mat(0.92);
  omw(
    b.at(-0.028, 0.275, 0, 0, 0, 0.2),
    [
      [0.355, -0.012],
      [0.35, 0.002],
      [0.26, 0.01],
      [0.176, 0.006],
      [0.168, 0.03],
      [0.16, 0.085],
      [0.13, 0.118],
      [0.07, 0.128],
      [0.0, 0.13],
    ],
    40
  );
  omw(
    b,
    [
      [0, 0.118],
      [0.12, 0.108],
      [0.15, 0.08],
      [0.16, 0.0],
      [0.26, -0.002],
      [0.35, -0.01],
      [0.355, -0.012],
    ],
    40
  );
  b.col([0.06, 0.22, 0.42]).mat(0.8);
  omw(
    b,
    [
      [0.1715, 0.006],
      [0.17, 0.03],
      [0.166, 0.052],
      [0.164, 0.052],
    ],
    40
  );
  b.col([0.5, 0.33, 0.12]).mat(0.92);
  for (const r of [0.21, 0.255, 0.3, 0.34])
    b.add(new T.TorusGeometry(r, 0.0034, 5, 46).rotateX(PI / 2).translate(0, 0.009, 0));
  b.dubbel = true;
  return b;
};
/** ligstoel met strepen */
MODEL.ligstoel = () => {
  const b = new GB();
  b.mat(0.55);
  const H = (...a) => {
    b.col([0.4 + 0.06 * hash2(a[0] * 9, a[1]), 0.235, 0.11]);
    b.bar(...a, 0.021, 9);
    for (const i of [0, 3]) b.at(a[i], a[i + 1], a[i + 2]).sph(0.021, 9, 6);
  };
  for (const s of [0.36, -0.36]) {
    H(-0.66, 1.22, s, 0.52, 0.04, s);
    H(-0.52, 0.04, s * 0.92, 0.62, 0.44, s * 0.92);
    H(-0.38, 0.92, s * 1.04, -0.62, 0.04, s * 1.04);
  }
  H(-0.66, 1.22, -0.36, -0.66, 1.22, 0.36);
  H(0.62, 0.44, -0.34, 0.62, 0.44, 0.34);
  H(-0.52, 0.06, -0.33, -0.52, 0.06, 0.33);
  H(0.5, 0.06, -0.36, 0.5, 0.06, 0.36);
  H(-0.62, 0.05, -0.38, -0.62, 0.05, 0.38);
  const S = [
    [-0.665, 1.245],
    [-0.6, 1.08],
    [-0.5, 0.86],
    [-0.36, 0.62],
    [-0.2, 0.42],
    [0, 0.285],
    [0.18, 0.245],
    [0.36, 0.27],
    [0.52, 0.36],
    [0.63, 0.465],
  ];
  for (let j = 0; j < 9; j++) {
    b.col(j % 2 ? [0.8, 0.78, 0.7] : [0.04, 0.24, 0.52]).mat(0.92);
    const z0 = -0.315 + j * 0.07,
      R = S.map(([x, y]) => [
        [x, y, z0],
        [x, y, z0 + 0.07],
      ]);
    b.at().grid(R);
    b.at(0, -0.006, 0).grid(R, true);
  }
  b.dubbel = true;
  return b;
};
/** parasol met schulpranden */
MODEL.parasol = () => {
  const b = new GB(),
    n = 16;
  b.col([0.8, 0.8, 0.78]).mat(0.3, 0.4).at(0, 1.08, 0).cyl(0.02, 0.02, 2.16, 14);
  b.at(0, 2.2, 0).sph(0.034, 12, 9);
  b.col([0.35, 0.35, 0.36])
    .mat(0.8)
    .at(0, 0.05, 0)
    .add(new T.CylinderGeometry(0.2, 0.25, 0.1, 26));
  b.at(0, 0.13, 0).cyl(0.035, 0.045, 0.12, 16);
  for (let i = 0; i < n; i++) {
    b.col(i % 2 ? [0.82, 0.8, 0.73] : [0.72, 0.05, 0.04]).mat(0.85);
    const R = [],
      a0 = (i / n) * 2 * PI,
      a1 = ((i + 1) / n) * 2 * PI;
    for (let r = 0; r <= 7; r++) {
      const q = [];
      for (let j = 0; j <= 4; j++) {
        const a = lerp(a0, a1, j / 4),
          u = r / 7,
          k = sin((j / 4) * PI),
          rr = 1.18 * (r > 6 ? 1.0 : u / (6 / 7));
        q.push([
          cos(a) * rr * (1 - 0.02 * k),
          r > 6 ? 1.735 - 0.085 - 0.035 * k : 2.17 - 0.44 * (rr / 1.18) ** 1.45 - 0.018 * k * u,
          sin(a) * rr * (1 - 0.02 * k),
        ]);
      }
      R.push(q);
    }
    b.at().grid(R, true);
    b.at(0, -0.008, 0).grid(R);
    b.col([0.7, 0.7, 0.7])
      .mat(0.3, 0.8)
      .bar(0, 1.84, 0, cos(a0) * 0.72, 1.965, sin(a0) * 0.72, 0.005, 5);
  }
  b.dubbel = true;
  return b;
};
MODEL.slippers = () => {
  const b = new GB();
  for (const [x, z, h] of [
    [0, 0, 0.2],
    [0.05, 0.17, -0.25],
  ]) {
    b.col([0.02, 0.35, 0.38])
      .mat(0.8)
      .at(x, 0.014, z, 0, h, 0)
      .add(new T.SphereGeometry(1, 20, 8).scale(0.145, 0.013, 0.055));
    b.col([0.85, 0.55, 0.05]).mat(0.5);
    const c = cos(h),
      s = -sin(h);
    for (const q of [1, -1])
      buis(
        b.at(),
        [
          [x + c * 0.075, 0.025, z + s * 0.075],
          [x + c * 0.03 + s * q * 0.02, 0.062, z + s * 0.03 - c * q * 0.02],
          [x - c * 0.02 + s * q * 0.048, 0.02, z - s * 0.02 - c * q * 0.048],
        ],
        0.0055,
        12,
        6
      );
  }
  return b;
};
/** opgegraven put: krans van aarde met tegels, donker gat */
MODEL.put = function* () {
  const k = new Klei(),
    b = new GB(),
    A = [0.115, 0.075, 0.043];
  k.kleur(...A)
    .mat(0.97)
    .smelt(0.13);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 2 * PI,
      r = 0.74 + 0.1 * (hash2(i, 1) - 0.5),
      q = 0.19 + 0.09 * hash2(i, 2);
    k.bol(cos(a) * r, 0.035 + 0.05 * hash2(i, 3), sin(a) * r, q * 1.15, q * 0.95, q * 1.15);
  }
  k.smelt(0.04);
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 5) * 6.28,
      r = 0.92 + 0.42 * hash2(i, 6);
    k.bol(cos(a) * r, 0.008, sin(a) * r, 0.055 * hash2(i, 7) + 0.025);
  }
  k.weg().smelt(0.05).tak(0, -0.3, 0, 0.455, 0, 0.8, 0, 0.5).smelt(0.001).blok(0, -0.52, 0, 4, 1, 4, 0.001);
  yield* k.net(b, 0.026, (x, y, z, c) => {
    const w = 0.62 + 0.75 * wolk(x * 22, y * 22, z * 22);
    c[0] *= w;
    c[1] *= w;
    c[2] *= w;
    if (hypot(x, z) < 0.52) mengK(c, [0.02, 0.014, 0.01], clamp((0.2 - y) * 6, 0, 0.9));
  });
  b.col([0.004, 0.004, 0.004])
    .mat(1)
    .at(0, 0.012, 0, -PI / 2, 0, 0)
    .add(new T.CircleGeometry(0.56, 36));
  b.mat(0.85);
  for (let i = 0; i < 7; i++) {
    const a = hash2(i, 21) * 6.28,
      r = 1.05 + 0.35 * hash2(i, 22);
    b.col([0.3, 0.29, 0.28].map(c => c * (0.8 + 0.4 * hash2(i, 23))))
      .at(cos(a) * r, 0.05 + 0.06 * hash2(i, 24), sin(a) * r, 0.5 * hash2(i, 25) - 0.2, a * 3, 0.6 * hash2(i, 26))
      .rbox(0.3, 0.055, 0.3, 0.01, 2);
  }
  // deksel met nokken, schuin tegen de berg
  const D = [0.95, 0.3, 0.55];
  b.col([0.085, 0.082, 0.08])
    .mat(0.55, 0.75)
    .at(...D, 0, -0.4, 1.05)
    .add(new T.CylinderGeometry(0.34, 0.34, 0.035, 40));
  const M0 = b.m.clone();
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++)
      if (i * i + j * j < 11) {
        b.m.copy(M0).multiply(new T.Matrix4().makeTranslation(i * 0.082, 0.022, j * 0.082));
        b.add(new T.BoxGeometry(0.05, 0.014, 0.05));
      }
  b.dubbel = true;
  return b;
};
MODEL.schep = () => {
  const b = new GB();
  b.col([0.42, 0.27, 0.13]).mat(0.6).at(0, 0.72, 0).cyl(0.016, 0.018, 1.05, 12);
  b.col([0.55, 0.04, 0.03])
    .mat(0.4)
    .at(0, 1.27, 0, PI / 2, 0, 0)
    .cap(0.017, 0.1, 5, 10);
  b.at(0, 1.245, 0).cyl(0.012, 0.016, 0.05, 10);
  b.col([0.36, 0.37, 0.38]).mat(0.32, 0.85);
  const R = [];
  for (let i = 0; i <= 8; i++) {
    const q = [],
      u = i / 8,
      w = 0.112 * (u < 0.75 ? 1 : sqrt(max(0, 1 - ((u - 0.75) / 0.25) ** 2)) * 0.92 + 0.08);
    for (let j = 0; j <= 6; j++) {
      const v = (j / 6) * 2 - 1;
      q.push([0.022 * v * v + 0.012 * sin(u * PI), 0.26 - u * 0.3, v * w]);
    }
    R.push(q);
  }
  b.at().grid(R);
  b.at(0.003, 0, 0).grid(R, true);
  b.at(0, 0.27, 0).cyl(0.02, 0.014, 0.1, 10);
  b.dubbel = true;
  return b;
};
MODEL.pylon = () => {
  const b = new GB();
  b.col([0.05, 0.05, 0.055]).mat(0.85).at(0, 0.018, 0).rbox(0.36, 0.036, 0.36, 0.012, 2);
  b.col([0.9, 0.17, 0.02]).mat(0.42);
  const P = y => lerp(0.14, 0.028, y / 0.7);
  omw(
    b.at(0, 0.03, 0),
    [
      [P(0), 0],
      [P(0.2), 0.2],
    ],
    28
  );
  omw(
    b,
    [
      [P(0.34), 0.34],
      [P(0.44), 0.44],
    ],
    28
  );
  omw(
    b,
    [
      [P(0.58), 0.58],
      [P(0.7), 0.7],
      [0.012, 0.705],
    ],
    28
  );
  b.col([0.85, 0.85, 0.83]).mat(0.3);
  omw(
    b,
    [
      [P(0.2), 0.2],
      [P(0.34), 0.34],
    ],
    28
  );
  omw(
    b,
    [
      [P(0.44), 0.44],
      [P(0.58), 0.58],
    ],
    28
  );
  return b;
};
/** houten bord op twee palen; de tekst komt los erop (vlak 1,9 x 1,05 m op x = .032, midden 1,55 hoog) */
MODEL.houtbord = () => {
  const b = new GB();
  for (const z of [0.72, -0.72]) {
    b.col([0.2, 0.14, 0.085]).mat(0.9).at(-0.045, 1.05, z).rbox(0.085, 2.12, 0.085, 0.012, 2);
  }
  for (let i = 0; i < 6; i++) {
    b.col([0.34, 0.25, 0.155].map(c => c * (0.82 + 0.3 * hash2(i, 41))))
      .mat(0.86)
      .at(0.012, 1.075 + i * 0.19, (hash2(i, 42) - 0.5) * 0.05)
      .rbox(0.034, 0.18, 2.06, 0.007, 2);
  }
  b.col([0.3, 0.22, 0.13]).at(-0.01, 2.17, 0, 0, 0, 0.25).rbox(0.24, 0.024, 2.2, 0.006, 2);
  return b;
};
/** finishboog voor een slak */
MODEL.boog = () => {
  const b = new GB();
  for (const z of [0.52, -0.52]) {
    b.col([0.75, 0.75, 0.73]).mat(0.35, 0.3).at(0, 0.4, z).cyl(0.013, 0.013, 0.8, 12);
    b.col([0.7, 0.05, 0.03]).at(0, 0.815, z).sph(0.026, 12, 8);
    b.col([0.3, 0.3, 0.3]).mat(0.8).at(0, 0.012, z).cyl(0.055, 0.065, 0.024, 18);
  }
  b.col([0.05, 0.1, 0.3]).mat(0.6).at(0, 0.66, 0).rbox(0.022, 0.235, 1.0, 0.008, 2);
  [
    [0.09, 0.62, 0],
    [0.055, 0.62, -0.24],
    [0.03, 0.62, 0.24],
  ].forEach(([h, x, z]) =>
    b
      .col([0.8, 0.79, 0.75])
      .mat(0.6)
      .at(x, h / 2, z)
      .rbox(0.22, h, 0.235, 0.01, 2)
  );
  return b;
};

// ================= drukwerk: alle teksten en plaatjes op een vel
const VB = 2048,
  VH = 1024,
  vel = [];
let velT,
  velG,
  velM,
  webM,
  glasM,
  sc,
  px_ = 0,
  py_ = 0,
  ph_ = 0;
const druk = (w, h, teken) => {
  const q = { x: 0, y: 0, w, h, teken };
  vel.push(q);
  return q;
};
/** hoogste eerst op planken leggen, dan past alles */ const legVel = () => {
  for (const q of [...vel].sort((a, b) => b.h - a.h)) {
    if (px_ + q.w > VB) {
      px_ = 0;
      py_ += ph_ + 4;
      ph_ = 0;
    }
    q.x = px_;
    q.y = py_;
    px_ += q.w + 4;
    ph_ = max(ph_, q.h);
  }
  if (py_ + ph_ > VH) console.warn('drukvel is te klein', py_ + ph_);
};
const teken1 = q => {
  const g = velG;
  g.save();
  g.beginPath();
  g.rect(q.x, q.y, q.w, q.h);
  g.clip();
  g.clearRect(q.x, q.y, q.w, q.h);
  g.translate(q.x, q.y);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  q.teken(g, q.w, q.h);
  g.restore();
};
const F1 = (n, d = 800) => `${d} ${n}px Overpass,Arial`,
  F2 = n => `${n}px "Caveat Brush",cursive`,
  regel = (g, t, x, y, f, k, b) => {
    g.font = f;
    g.fillStyle = k;
    b ? g.fillText(t, x, y, b) : g.fillText(t, x, y);
  };
/** plat vlak met een stuk van het vel, kijkt naar +x; `f(u, v)` mag het vlak krommen */
const plaat = (q, B, H, n = 1, f = null) => {
  const g = new T.BufferGeometry(),
    p = [],
    u = [],
    ix = [],
    N = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const a = i / n,
        b = j / n,
        d = f ? f(a, b) : 0;
      if (d.length) p.push(...d);
      else p.push(d, H * (0.5 - b), B * (0.5 - a));
      N.push(1, 0, 0);
      u.push((q.x + 0.5 + a * (q.w - 1)) / VB, (q.y + 0.5 + b * (q.h - 1)) / VH);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const o = j * (n + 1) + i;
      ix.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2);
    }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  if (f) g.computeVertexNormals();
  return g;
};
const D = {};
let slakN = 0;
function drukwerk() {
  D.tas = druk(400, 170, (g, w, h) => {
    regel(g, 'BINNEN 30', w / 2, 46, F1(66), 'rgba(222,212,178,.86)', w - 10);
    regel(g, 'MINUTEN', w / 2, 106, F1(66), 'rgba(222,212,178,.80)', w - 10);
    regel(g, 'of je geld terug (tot 2009)', w / 2, 152, F1(24, 600), 'rgba(222,212,178,.75)', w - 10);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) {
      g.beginPath();
      g.arc(hash2(i, 1) * w, hash2(i, 2) * h, 2 + 5 * hash2(i, 3), 0, 7);
      g.fill();
    }
  });
  D.web = druk(300, 300, (g, w) => {
    const n = 13,
      c = w / 2,
      A = i => (i / n) * 6.283 + 0.25 * hash2(i, 51),
      R = i => c * (0.82 + 0.17 * hash2(i, 52)),
      P = (i, r) => {
        const a = A(i % n) + (i >= n ? 6.283 : 0);
        return [c + cos(a) * r, c + sin(a) * r];
      };
    g.strokeStyle = 'rgba(240,244,248,.95)';
    g.lineWidth = 1.7;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(...P(i, R(i)));
      g.stroke();
    }
    g.lineWidth = 1.2;
    for (let k = 1; k < 13; k++)
      for (let i = 0; i < n; i++) {
        if (k > 5 && hash2(i, k) < 0.1) continue;
        const q = k / 13,
          r0 = q * R(i),
          r1 = q * R((i + 1) % n),
          a = P(i, r0),
          b = P(i + 1, r1),
          m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        g.beginPath();
        g.moveTo(...a);
        g.quadraticCurveTo(m[0] + (c - m[0]) * 0.17, m[1] + (c - m[1]) * 0.17, ...b);
        g.stroke();
      }
  });
  D.groen = druk(260, 110, (g, w, h) => {
    g.fillStyle = '#e9e7df';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#222';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    regel(g, 'Groen volgt', w / 2, 44, F1(40), '#1a1a1a', w - 24);
    regel(g, 'Nog heel even geduld', w / 2, 82, F1(21, 600), '#333', w - 24);
  });
  D.nr = druk(120, 120, (g, w, h) => {
    g.fillStyle = '#f6f4ea';
    g.beginPath();
    g.roundRect(3, 3, w - 6, h - 6, 14);
    g.fill();
    regel(g, '7', w / 2, 66, F1(98), '#111');
    regel(g, 'GEINLOOP', w / 2, 17, F1(15), '#c1121f', w - 16);
  });
  D.finish = druk(640, 150, (g, w, h) => {
    g.fillStyle = '#10204a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 2; j++)
        for (const y of [0, h - 32]) {
          g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
          g.fillRect(i * 20, y + j * 16, 20, 16);
        }
    regel(g, 'FINISH', w / 2, h / 2 + 4, F1(82), '#fff');
  });
  D.stand = druk(420, 130, (g, w, h) => {
    g.fillStyle = '#141a14';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#999';
    g.lineWidth = 5;
    g.strokeRect(3, 3, w - 6, h - 6);
    regel(g, 'SLAK', 78, 34, F1(30), '#ffe08a');
    regel(g, 'SNELTRAM', w - 108, 34, F1(30), '#ffe08a');
    regel(g, String(slakN), 78, 86, F1(66), '#fff');
    regel(g, '0', w - 108, 86, F1(66), '#fff');
    regel(g, '–', w / 2 - 14, 84, F1(50), '#aaa');
  });
  D.tel = druk(520, 84, (g, w, h) => {
    g.fillStyle = '#e8e2c8';
    g.fillRect(0, 0, w, h);
    regel(g, 'TELEFOON', w / 2, h / 2 + 4, F1(62), '#0c3a20', w - 60);
  });
  D.kaart = druk(420, 300, (g, w, h) => {
    g.fillStyle = '#efe6cd';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfe0b0';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse(hash2(i, 61) * w, hash2(i, 62) * h, 34, 22, i, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#7fb0d8';
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.33, h * 0.36, 0, 0, 7);
    g.stroke();
    g.beginPath();
    g.moveTo(w * 0.42, 0);
    g.bezierCurveTo(w * 0.46, h * 0.3, w * 0.38, h * 0.6, w * 0.47, h);
    g.stroke();
    g.strokeStyle = '#d98a3a';
    g.lineWidth = 5;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(hash2(i, 63) * w, 0);
      g.lineTo(hash2(i, 64) * w, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, hash2(i, 65) * h);
      g.lineTo(w, hash2(i, 66) * h);
      g.stroke();
    }
    g.fillStyle = '#8d2a1a';
    g.fillRect(w * 0.5 - 11, h * 0.5 - 34, 22, 62);
    g.beginPath();
    g.moveTo(w * 0.5 - 13, h * 0.5 - 34);
    g.lineTo(w * 0.5, h * 0.5 - 66);
    g.lineTo(w * 0.5 + 13, h * 0.5 - 34);
    g.fill();
    g.strokeStyle = '#d00';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5 - 18, 44, 62, 0, 0, 7);
    g.stroke();
    regel(g, 'HIER!', w * 0.5 + 84, h * 0.5 - 40, F2(38), '#d00000');
    regel(g, 'UTRECHT', 74, 24, F1(28), '#222');
    g.strokeStyle = 'rgba(120,105,70,.35)';
    g.lineWidth = 2;
    for (const x of [0.25, 0.5, 0.75]) {
      g.beginPath();
      g.moveTo(w * x, 0);
      g.lineTo(w * x, h);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
  });
  D.kaft = druk(420, 300, (g, w, h) => {
    g.fillStyle = '#efe6cd';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3201d';
    g.fillRect(w * 0.5, 0, w * 0.25, h);
    g.fillStyle = '#fff';
    g.fillRect(w * 0.5, h * 0.36, w * 0.25, 8);
    regel(g, 'STAD', w * 0.625, 34, F1(30), '#fff', 96);
    regel(g, 'UTRECHT', w * 0.625, 66, F1(24), '#fff', 96);
    regel(g, 'MET', w * 0.625, 140, F1(18, 600), '#fff');
    regel(g, 'DOMTOREN', w * 0.625, 164, F1(20), '#fff', 96);
    g.fillStyle = '#fff';
    g.fillRect(w * 0.625 - 8, 200, 16, 60);
    g.beginPath();
    g.moveTo(w * 0.625 - 9, 200);
    g.lineTo(w * 0.625, 178);
    g.lineTo(w * 0.625 + 9, 200);
    g.fill();
    g.strokeStyle = 'rgba(120,105,70,.4)';
    g.lineWidth = 2;
    for (const x of [0.25, 0.5, 0.75]) {
      g.beginPath();
      g.moveTo(w * x, 0);
      g.lineTo(w * x, h);
      g.stroke();
    }
    regel(g, 'Koffievlek', w * 0.24, h * 0.8, F2(22), '#8a6a3a');
    g.strokeStyle = 'rgba(110,70,20,.5)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w * 0.24, h * 0.52, 34, 0, 6.1);
    g.stroke();
  });
  D.stad = druk(720, 390, (g, w, h) => {
    regel(g, 'HIER KOMT', w / 2, 52, F1(56), '#1c2f1c');
    regel(g, 'NIEUWEGEIN', w / 2, 126, F1(92), '#1c2f1c', w - 40);
    regel(g, 'Oplevering: 1 juli 1971', w / 2, 204, F1(38, 600), '#2a2a2a');
    regel(g, 'Koeien graag voor die tijd verhuizen', w / 2, 256, F1(32, 600), '#2a2a2a', w - 40);
    regel(g, 'of toch een rotonde?', w / 2 + 40, 330, F2(50), '#a32015', w - 80);
  });
  D.monster = druk(460, 300, (g, w, h) => {
    g.fillStyle = '#0b3f9e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.fillRect(12, 78, w - 24, h - 90);
    regel(g, 'GEINPLAS', w / 2, 42, F1(48), '#fff');
    regel(g, 'Verboden het monster', w / 2, 114, F1(34), '#132');
    regel(g, 'te voeren.', w / 2, 152, F1(34), '#132');
    regel(g, 'Het bestaat niet.', w / 2, 200, F1(30, 600), '#132');
    regel(g, 'Gemeente Nieuwegein, afdeling Rustig Maar', w / 2, 262, F1(20, 600), '#456', w - 40);
  });
  D.praat = druk(150, 200, (g, w, h) => {
    g.fillStyle = '#101418';
    g.fillRect(0, 0, w, h);
    regel(g, 'PRAAT', w / 2, 40, F1(40), '#ffd23f', w - 14);
    regel(g, 'PAAL', w / 2, 80, F1(40), '#ffd23f', w - 14);
    regel(g, 'luisteren', w / 2, 132, F2(28), '#fff');
    regel(g, 'is gratis', w / 2, 160, F2(28), '#fff');
  });
  D.niet = druk(360, 230, (g, w, h) => {
    g.fillStyle = '#d9cba6';
    g.fillRect(0, 0, w, h);
    regel(g, 'NIET', w / 2, 58, F2(88), '#b3130b');
    regel(g, 'DRUKKEN', w / 2, 132, F2(80), '#b3130b', w - 30);
    regel(g, '(ook niet zachtjes)', w / 2, 194, F2(36), '#333', w - 20);
  });
  D.plof = druk(300, 200, (g, w, h) => {
    g.fillStyle = '#f4efe0';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b3130b';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    regel(g, 'plof.', w / 2, h / 2 + 2, F2(104), '#b3130b');
  });
  D.n8075 = druk(120, 56, (g, w, h) => {
    g.fillStyle = '#e8c21a';
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 8);
    g.fill();
    regel(g, '8075', w / 2, h / 2 + 3, F1(40), '#111');
  });
  D.metro = druk(300, 400, (g, w, h) => {
    g.fillStyle = '#f3d013';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#111';
    g.fillRect(0, 0, w, 96);
    regel(g, 'METRO', w / 2, 52, F1(66), '#f3d013');
    regel(g, 'NIEUWEGEIN', w / 2, 126, F1(40), '#111', w - 24);
    regel(g, 'Lijn 1', w / 2, 182, F1(34), '#111');
    regel(g, 'Houten – Houten', w / 2, 220, F1(30, 600), '#111');
    regel(g, 'via hier', w / 2, 254, F2(34), '#111');
    regel(g, 'Opening:', w / 2, 316, F1(28, 600), '#111');
    regel(g, 'als we er zijn', w / 2, 354, F2(42), '#b3130b');
  });
  D.vak = druk(300, 220, (g, w, h) => {
    const wi = season.name === 'winter';
    g.fillStyle = '#7a5a36';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4d371f';
    g.lineWidth = 3;
    for (const y of [55, 110, 165]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    regel(g, wi ? 'Aan het werk' : 'Op vakantie', w / 2, 62, F2(56), '#fff', w - 20);
    regel(g, wi ? 'terug in maart' : 'tot december', w / 2, 124, F2(48), '#fff', w - 20);
    regel(g, wi ? '(lekker weer!)' : '(te warm voor werk)', w / 2, 178, F2(34), '#ffe08a', w - 20);
  });
  D.taxi = druk(300, 104, (g, w, h) => regel(g, 'TAXI', w / 2, h / 2 + 5, F1(98), '#14110a', w - 24));
  D.water = druk(16, 16, (g, w, h) => {
    g.fillStyle = 'rgba(96,178,205,.42)';
    g.fillRect(0, 0, w, h);
  });
  D.kras = druk(180, 400, (g, w, h) => {
    for (let i = 0; i < 46; i++) {
      const x = w * (0.22 + 0.56 * hash2(i, 71)),
        a = h * 0.5 * hash2(i, 72),
        b = h * (0.55 + 0.45 * hash2(i, 73));
      g.strokeStyle = i % 3 ? 'rgba(196,146,62,.62)' : 'rgba(60,48,36,.55)';
      g.lineWidth = 1 + 2.4 * hash2(i, 74);
      g.beginPath();
      g.moveTo(x, a);
      g.bezierCurveTo(
        x + 10 * hash2(i, 75),
        lerp(a, b, 0.3),
        x - 12 * hash2(i, 76),
        lerp(a, b, 0.7),
        x + 14 * (hash2(i, 77) - 0.5),
        b
      );
      g.stroke();
    }
  });
  D.blad = druk(170, 240, (g, w, h) => {
    g.fillStyle = '#f7f3e4';
    g.fillRect(0, 0, w, h);
    regel(g, 'Concert in G', w / 2, 24, F1(22), '#222', w - 16);
    g.strokeStyle = '#444';
    g.lineWidth = 1;
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(10, 52 + r * 38 + i * 5);
        g.lineTo(w - 10, 52 + r * 38 + i * 5);
        g.stroke();
      }
    for (let i = 0; i < 38; i++) {
      const x = 16 + (i % 8) * 18 + 4 * hash2(i, 81),
        y = 52 + ((i / 8) | 0) * 38 + 22 * hash2(i, 82);
      g.fillStyle = '#111';
      g.beginPath();
      g.ellipse(x, y, 4, 3, -0.4, 0, 7);
      g.fill();
      g.fillRect(x + 3, y - 17, 1.4, 17);
    }
    g.strokeStyle = '#c00';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(w * 0.82, 24, 20, 15, 0, 0, 7);
    g.stroke();
    regel(g, 'te licht!', w * 0.7, 224, F2(26), '#c00000');
  });
  D.wacht = druk(200, 80, (g, w, h) => {
    g.fillStyle = '#0a0302';
    g.fillRect(0, 0, w, h);
    regel(g, 'WACHT', w / 2, h / 2 + 3, F1(56), '#ff3a1c', w - 16);
  });
  for (const n of ['tel', 'wacht']) D[n].fel = 1;
  legVel();
  const c = document.createElement('canvas');
  c.width = VB;
  c.height = VH;
  velG = c.getContext('2d');
  velT = new T.CanvasTexture(c);
  velT.colorSpace = T.SRGBColorSpace;
  velT.flipY = false;
  velT.anisotropy = 8;
  const alles = () => {
    vel.forEach(teken1);
    velT.needsUpdate = true;
  };
  alles();
  Promise.all([document.fonts?.load(F1(40)), document.fonts?.load(F2(40))])
    .then(alles)
    .catch(() => {});
  velM = patch(new T.MeshStandardMaterial({ map: velT, roughness: 0.6, alphaTest: 0.4, side: T.DoubleSide }), {
    key: 'grapvel',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  });
  webM = patch(
    new T.MeshStandardMaterial({ map: velT, roughness: 0.4, transparent: true, depthWrite: false, side: T.DoubleSide }),
    { key: 'grapweb', snow: '0.', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(lampLight(vW,.7)+.05);' }
  );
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
      key: 'grapglas',
      snow: '0.',
      envK: '1.',
      fColor: 'diffuseColor.rgb=vec3(.012,.018,.015);',
      fEmis:
        '{ float nv=abs(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW))); diffuseColor.a=.10+.55*pow(1.-nv,4.); }',
    }
  );
}
const herdruk = n => {
  if (velG) {
    teken1(D[n]);
    velT.needsUpdate = true;
  }
};

// ================= gereedschap
const los = [],
  straksL = [];
/** iets over een paar tellen (in speltijd) */ const straks = (t, f) => straksL.push({ t, f });
const dicht = (x, z, X = pl.x, Z = pl.z) => hypot(x - X, z - Z);
const L_ = [10, 5, 6, 14, 11, 2, 20, 15, 16];
/** geen boom, struik of plantenbak binnen r */
const kaal = (x, z, r) => {
  let ok = true;
  treeHash.near(x, z, r + 2, t => {
    if (dicht(x, z, t.x, t.z) < r + 0.5) ok = false;
  });
  const S = tegelOp(x, z)?.struik;
  if (S && ok)
    for (let i = 0; i < S.length; i += 5) if (abs(S[i] - x) < 4 && dicht(x, z, S[i], S[i + 2]) < r + 1.05) return false;
  return ok;
};
/** vrije plek op zachte of harde grond rond (x, z) */
export const plekje = (x, z, R = 14, r = 0.6, C = L_) => {
  for (let q = 0; q < R; q += 0.8)
    for (let a = 0; a < 6.28; a += q ? 0.5 : 7) {
      const X = x + cos(a) * q,
        Z = z + sin(a) * q;
      if (C.includes(cls(X, Z)) && kaal(X, Z, r) && !collide({ x: X, z: Z }, r, ground(X, Z).h)) return [X, Z];
    }
  return [x, z];
};
/** een grap met een vaste plek; `maak(q)` bouwt hem op en zet q.stap(dt, d) en q.teken(put, d) */
const grap = (x, z, R, maak, r = 40) => {
  const q = { x, z, R, g: new T.Group(), d: 1e9 };
  q.g.visible = false;
  los.push(q);
  bij(
    x,
    z,
    function* () {
      yield* maak(q);
      sc.add(q.g);
      q.klaar = true;
    },
    r
  );
  return q;
};
let tweeM;
const vorm = (b, mat) => {
    const m = new T.Mesh(
      b.build ? b.build() : b,
      mat || (b.dubbel ? (tweeM ||= variant(propMat(), { side: T.DoubleSide })) : propMat())
    );
    m.castShadow = m.receiveShadow = !mat || mat === velM;
    return m;
  },
  op = (o, m, x = 0, y = 0, z = 0, h = 0) => {
    m.position.set(x, y, z);
    m.rotation.y = h;
    o.add(m);
    return m;
  },
  groep = (o, x, y, z, h = 0) => op(o, new T.Group(), x, y, z, h);
const mens = o => {
  const p = { ...outfit(), ph: Math.random() * 6, pose: 2, act: 'praat', st: 1, L: ['Dag'], ...o };
  seated.push(p);
  return p;
};
/** gesprek in stappen: [tekst op de knop, wat jij zegt, antwoord, wat er dan gebeurt]; de laatste stap blijft herhalen als `na` een functie is */
const gesprek = (w, R, { r = 2.6, on = () => true, na = null, duur = 1.3 } = {}) => {
  const t = {
    i: 0,
    vrij: 0,
    r,
    get x() {
      return w.x;
    },
    get z() {
      return w.z;
    },
    on: () => G.time > t.vrij && !inside.on && abs((w.y ?? pl.y) - pl.y) < 3 && (t.i < R.length || !!na) && on(),
    txt: () => (t.i < R.length ? R[t.i][0] : (t.nu ||= na())[0]),
    go() {
      const s = t.i < R.length ? R[t.i++] : t.nu || na();
      t.nu = null;
      t.vrij = G.time + (s[1] ? duur + 1.3 : 1.2);
      if (s[1]) say(pl, s[1], 2.6);
      straks(s[1] ? duur : 0.15, () => {
        if (s[2]) say(w, s[2], 2.4 + s[2].length * 0.055);
        s[3]?.();
      });
    },
  };
  things.unshift(t);
  return t;
};
/** doek dicht, iets doen, doek open */ const doek = f => {
  const e = document.getElementById('fade');
  e.classList.add('on');
  const g = () => {
    f();
    e.classList.remove('on');
  };
  G.debug ? g() : setTimeout(g, 520);
};
const V0 = V3(),
  V1 = V3(),
  M0 = new T.Matrix4(),
  opBeeld = (x, y, z, r = 0.6) => {
    const c = G.R.cam;
    V0.set(x, y, z);
    if (V0.distanceTo(c.position) < 1.2) return false;
    V0.project(c);
    return V0.z < 1 && abs(V0.x) < 1 + r * 0.2 && abs(V0.y) < 1.1;
  };
/** punt in de assen van iets met x, z en richting h */ const naar = (o, a, b) => [
  o.x + cos(o.h) * a + sin(o.h) * b,
  o.z - sin(o.h) * a + cos(o.h) * b,
];

// ================= de twaalf
const MUZ = { x: 42.5, z: -1585.6, y: 1.34 }; // de bazuinist, ook nodig voor de verdwenen G
const SLAK = [-19.1, 188.0, -60.6, 173.4],
  PUTTEN = [
    [62, 58],
    [-34, 14],
    [-102, 5],
  ],
  plas = { x: -130, z: 1158, a: 16, b: 52 };
let cel71 = null,
  zee = null;
export const grappen = {
  los,
  plekje,
  get cel() {
    return cel71;
  },
  D,
  plaat,
  vorm,
};
export function bouwGrappen(scene) {
  sc = scene;
  drukwerk();
  // --- geraamte op de fiets voor een licht dat nooit groen wordt
  grap(93.8, -74.8, 150, function* (q) {
    const h = 1.265,
      y = ground(q.x, q.z).h,
      g = groep(q.g, q.x, y, q.z, h),
      lijf = yield* MODEL.geraamte(),
      sch = yield* MODEL.schedel(),
      kaak = yield* MODEL.kaak();
    op(g, vorm(lijf));
    const kop = groep(g, -0.15, 1.602, 0),
      kk = groep(kop, 0, 0, 0);
    op(kop, vorm(sch), 0.012, 0.012, 0);
    op(kk, vorm(kaak), 0.012, 0.01, 0);
    const tas = groep(g, -0.48, 1.265, 0);
    tas.rotation.z = -0.1;
    op(tas, vorm(MODEL.tas()));
    op(tas, vorm(plaat(D.tas, 0.252, 0.107), velM), -0.1925, -0.02, 0, PI).castShadow = false;
    op(g, vorm(MODEL.stoplicht()), 2.35, 0, 1.75);
    const wa = op(g, vorm(plaat(D.wacht, 0.098, 0.04), velM), 2.35 - 0.1275, 1.145, 1.75, PI);
    wa.castShadow = false;
    op(g, vorm(plaat(D.groen, 0.36, 0.152), velM), 2.35 - 0.062, 1.7, 1.75, PI).castShadow = false;
    const wb = (s, x, y, z, ry, rx = 0) => {
      const m = op(
        g,
        vorm(
          plaat(D.web, s, s, 6, (a, b) => {
            const u = a - 0.5,
              v = b - 0.5;
            return [0.1 * s * (0.5 - u * u * 2 - v * v * 2), -v * s, -u * s];
          }),
          webM
        ),
        x,
        y,
        z,
        ry
      );
      m.rotation.x = rx;
      m.renderOrder = 3;
      return m;
    };
    wb(0.52, 0.545, 0.36, 0.03, PI / 2);
    wb(0.4, -0.02, 1.24, 0.13, 0.9);
    wb(0.4, -0.02, 1.24, -0.13, 2.3);
    wb(0.3, -0.3, 1.6, 0.02, PI / 2, 0.3);
    wb(1.02, 1.16, 1.18, 0.92, -0.95);
    wb(0.62, -0.62, 0.55, 0.1, PI / 2);
    const d = new GB();
    d.col([0.75, 0.78, 0.8]).mat(0.4);
    for (const [a, b] of [
      [
        [2.35, 1.72, 1.72],
        [1.42, 1.52, 1.12],
      ],
      [
        [2.33, 0.86, 1.72],
        [1.42, 0.84, 1.12],
      ],
      [
        [0.07, 1.05, 0.28],
        [0.9, 1.52, 0.74],
      ],
      [
        [0.09, 0.96, 0.28],
        [0.9, 0.84, 0.72],
      ],
      [
        [-0.14, 1.72, 0.05],
        [2.3, 2.12, 1.7],
      ],
    ])
      d.bar(...a, ...b, 0.0011, 4);
    const dr = op(g, vorm(d));
    dr.castShadow = false;
    const sp = new Klei(),
      sb = new GB();
    sp.kleur(0.05, 0.035, 0.03)
      .mat(0.35)
      .smelt(0.008)
      .bol(0, 0, 0, 0.03, 0.034, 0.026)
      .bol(0, -0.042, 0, 0.017, 0.016, 0.015)
      .beide()
      .smelt(0.003);
    for (let i = 0; i < 4; i++) {
      const a = -0.95 + i * 0.62;
      sp.slang([
        [sin(a) * 0.01, -0.034, 0.01, 0.0032],
        [sin(a) * 0.05, -0.012 - 0.012 * cos(a), 0.05, 0.0028],
        [sin(a) * 0.078, -0.075, 0.078, 0.0018],
      ]);
    }
    sp.beide(false).kleur(0.75, 0.7, 0.55).bol(0.028, 0.006, 0, 0.006, 0.014, 0.004);
    yield* sp.net(sb, 0.0042);
    const spin = groep(g, 2.1, 1.8, 1.6);
    op(spin, vorm(sb));
    const dd = new GB();
    dd.col([0.8, 0.8, 0.8]).mat(0.4).bar(0, 0, 0, 0, 1, 0, 0.001, 4);
    const draad = op(g, vorm(dd), 2.1, 1.8, 1.6);
    draad.castShadow = false;
    const gr = new GB();
    gr.mat(0.8);
    for (let i = 0; i < 120; i++) {
      const w = i % 3 ? (i % 2 ? 0.545 : -0.545) : -0.28 + 0.9 * hash2(i, 3),
        a = hash2(i, 1) * 6.28,
        r = 0.16 * hash2(i, 2);
      gr.col([0.1 + 0.07 * hash2(i, 4), 0.2 + 0.1 * hash2(i, 5), 0.035]).blad(
        [w + cos(a) * r, 0, sin(a) * r * 0.8 + (i % 3 ? 0 : -0.2 * hash2(i, 8))],
        hash2(i, 6) * 6.28,
        1.25,
        0.14 + 0.26 * hash2(i, 7),
        0.012,
        0.9,
        0.3,
        3
      );
    }
    for (const [x, z, k] of [
      [0.42, 0.1, 0.2],
      [-0.62, -0.12, 0.17],
      [0.66, -0.09, 0.24],
      [-0.4, 0.14, 0.15],
    ]) {
      gr.col([0.14, 0.26, 0.05]).bar(x, 0, z, x + 0.01, k, z + 0.01, 0.0028, 5);
      gr.col([0.9, 0.62, 0.02])
        .at(x + 0.01, k + 0.006, z + 0.01)
        .add(new T.SphereGeometry(0.02, 12, 6).scale(1, 0.5, 1));
    }
    op(g, vorm(gr));
    const fiets = { x: q.x, y, z: q.z, soort: 'oma', bc: [0.15, 0.085, 0.05], v: 0, nr: 0.4 },
      w = { x: q.x, y: y + 0.25, z: q.z },
      [zx, zz] = naar({ x: q.x, z: q.z, h }, 2.3, 1.6);
    q.teken = put => put.biker(fiets, 4.15, h, 0, true);
    let doel = 0,
      klap = 0;
    q.stap = (dt, d) => {
      const a = Math.atan2(-(pl.z - q.z), pl.x - q.x),
        r = angDiff(h, a);
      doel = d < 14 && abs(r) < 1.9 ? clamp(r, -1.25, 1.25) : 0;
      kop.rotation.y = lerp(kop.rotation.y, doel, min(1, dt * 1.6));
      klap = max(0, klap - dt);
      kk.rotation.z = klap > 0 ? -0.1 - 0.1 * sin(G.time * 19) : lerp(kk.rotation.z, -0.02, 0.1);
      const t = 1.55 + 0.28 * sin(G.time * 0.33) + 0.02 * sin(G.time * 2.1);
      spin.position.y = t;
      spin.rotation.y = G.time * 0.3;
      draad.position.y = t;
      draad.scale.y = max(0.01, 2.18 - t);
    };
    const p = { x: q.x, y: y + 0.02, z: q.z },
      los_ = [
        [
          'Vragen hoe lang hij al wacht',
          'Sta je hier al lang?',
          'Nee hoor. Hij springt zo op groen. Dat zei ik in 2009 ook al',
        ],
        [
          'Op het knopje drukken',
          '',
          '',
          () => {
            sfx.tick();
            ui.toast('Klik. Er gebeurt niets. Er gebeurt al jaren niets');
          },
        ],
        [
          'In de bezorgtas kijken',
          'Mag ik even in je tas kijken?',
          'Afblijven! Dat is een warme maaltijd. Geweest',
          () => egg('geraamte'),
        ],
      ],
      praat = R =>
        R.map(s => [
          s[0],
          s[1],
          s[2],
          () => {
            klap = s[2] ? 2.4 : 0;
            if (s[2]) sfx.botten?.();
            s[3]?.();
          },
        ]);
    gesprek(p, praat(los_), {
      r: 2.9,
      na: () =>
        praat([
          pick([
            [
              'Zeggen dat hij gewoon door kan rijden',
              'Er komt niks aan. Rij door!',
              'Door rood? Weet je wel wat dat kost?',
            ],
            ['Vragen of hij honger heeft', 'Heb je geen trek?', 'Ik heb geen maag. Dat scheelt een hoop tijd'],
            ['Vragen naar zijn klant', 'Wacht er niet iemand op zijn eten?', 'Hij belt niet meer. Al een tijdje niet'],
            ['Een lift aanbieden', 'Zal ik je duwen?', 'Voorzichtig. Er zit niets meer omheen'],
          ]),
        ])[0],
    });
    things.unshift({
      x: zx,
      z: zz,
      r: 1.1,
      txt: () => 'Op het knopje drukken',
      go() {
        sfx.tick();
        ui.toast(
          pick([
            'WACHT, zegt het kastje. Dat zegt het tegen iedereen',
            'Klik. Het licht denkt er nog even over na',
            'Het knopje is niet aangesloten. Het is er voor de gezelligheid',
          ])
        );
      },
    });
  });
  // --- bazuin op de Bazuinlaan
  grap(42.5, -1585.6, 130, function* (q) {
    const [x, z] = plekje(42.5, -1585.6, 6, 0.5, [5, 6, 13, 14]),
      [bx, bz] = plekje(x + 5.2, z + 1.0, 5, 0.5, [5, 6, 13, 14]),
      y = ground(x, z).h;
    q.x = x;
    q.z = z;
    const h = -1.3,
      m = mens({
        x,
        z,
        y,
        h,
        fig: 'mb06',
        act: 'foto',
        L: [
          'Dat was geen valse noot. Dat was jazz',
          'Ik oefen voor het straatfeest. Van volgend jaar',
          'Hier woonde vroeger een fluitist. Hij is verhuisd. Heel stil',
        ],
      }),
      b = mens({
        x: bx,
        z: bz,
        y: ground(bx, bz).h,
        h: Math.atan2(-(z - bz), x - bx),
        fig: 'ma12',
        act: 'boos',
        L: [
          'Het is hier de Bazuinlaan, niet de Bazuinlawaai!',
          'Kan dat niet op de Fagotlaan?',
          'Ik heb hier gekocht voor de rust. De makelaar had oordopjes in',
          'Dit is geen muziek, dit is een verbouwing met toeters',
        ],
      });
    Object.assign(MUZ, { x, y, z, p: m });
    const bz_ = op(q.g, vorm(MODEL.bazuin()));
    let gehad = 0;
    const eis = k => {
      gehad |= k;
      if (gehad === 3) egg('bazuin');
    };
    q.teken = () => {
      const H = botM(m, BOT.hoofd, M0);
      if (!H) {
        bz_.visible = false;
        return;
      }
      bz_.visible = true;
      const kx = H.elements[12],
        ky = H.elements[13],
        kz = H.elements[14],
        c = cos(m.h),
        s = -sin(m.h),
        a = palm(m, 0, V0),
        b2 = palm(m, 1, V1);
      const mx = kx + c * 0.115,
        my = ky + 0.035,
        mz = kz + s * 0.115;
      let dx = c,
        dy = 0.1,
        dz = s;
      if (a && b2) {
        dx = (a.x + b2.x) / 2 - mx;
        dy = (a.y + b2.y) / 2 - my;
        dz = (a.z + b2.z) / 2 - mz;
      }
      const l = hypot(dx, dy, dz) || 1;
      bz_.position.set(mx, my, mz);
      bz_.rotation.set(0, Math.atan2(-dz, dx), Math.asin(clamp(dy / l, -1, 1)), 'YXZ');
    };
    // eigen wijsje: [toonhoogte, tel]; af en toe een noot ernaast
    const LIED = [
      [0, 1],
      [4, 1],
      [7, 1],
      [7, 2],
      [9, 1],
      [7, 1],
      [4, 2],
      [5, 1],
      [5, 1],
      [4, 1],
      [2, 2],
      [-5, 1],
      [0, 3],
      [null, 2],
    ];
    let i = 0,
      t = 1,
      mis = 0;
    q.stap = (dt, d) => {
      if ((t -= dt) > 0) return;
      const [n, l] = LIED[i++ % LIED.length],
        v = clamp(1.1 - d / 62, 0, 1) ** 2 * (inside.on ? 0 : 1);
      t = l * 0.34;
      if (n === null || G.night > 0.92) return;
      const fout = Math.random() < 0.13;
      if (v > 0.01) sfx.bazuin?.(174.6 * 2 ** ((n + (fout ? pick([1, -1, 6]) : 0)) / 12), l * 0.33, v);
      if (fout && d < 26 && G.time > mis) {
        mis = G.time + 9;
        straks(0.5, () =>
          say(
            b,
            pick(['DAT WAS EEN BES!', 'Au. Mijn trommelvlies', 'Die noot woont hier niet!', 'Ik bel de Tubalaan!']),
            2.6
          )
        );
      }
    };
    gesprek(
      m,
      [['Een verzoekje doen', 'Kent u ook iets zachts?', 'Zacht? Dat staat niet in de handleiding', () => eis(1)]],
      {
        on: () => dicht(m.x, m.z) < dicht(b.x, b.z),
        na: () =>
          pick([
            ['Applaudisseren', 'Bravo! Is het al afgelopen?', 'Afgelopen? Dit was het stemmen', () => eis(1)],
            [
              'Vragen wat het is',
              'Is dat een trompet?',
              'Een bazuin. Een trompet die zijn best heeft gedaan',
              () => eis(1),
            ],
          ]),
      }
    );
    gesprek(
      b,
      [
        [
          'Vragen of het gaat',
          'Gaat het een beetje?',
          'Al drie jaar tetter-de-tet. Mijn planten groeien van hem af',
          () => eis(2),
        ],
      ],
      {
        on: () => dicht(b.x, b.z) <= dicht(m.x, m.z),
        na: () =>
          pick([
            ['De buurman troosten', 'Misschien verhuist hij?', 'Naar de Stiltelaan zeker', () => eis(2)],
            ['Een tip geven', 'Zelf ook een instrument?', 'Ik heb me opgegeven voor pauken. Wacht maar', () => eis(2)],
          ]),
      }
    );
  });
  // --- het monster van de Geinplas
  zee = grap(
    plas.x,
    plas.z,
    420,
    function* (q) {
      const y = ground(plas.x, plas.z).h,
        g = groep(q.g, plas.x, y, plas.z),
        kop = op(new T.Group(), vorm(yield* MODEL.monsterkop())),
        bm = yield* MODEL.bult(),
        bg = bm.build(),
        bulten = [1, 0.84, 0.62].map(s => {
          const m = vorm(bg);
          m.scale.setScalar(s);
          g.add(m);
          return m;
        }),
        top = groep(g, 0, 0, 0);
      top.add(kop);
      yield;
      // hals: een buis die elk beeld opnieuw langs een golvende lijn wordt gelegd
      const NR = 26,
        NS = 18,
        hb = new GB(),
        rijen = [];
      hb.col(MON).mat(0.2);
      for (let i = 0; i <= NR; i++) {
        const r = [];
        for (let j = 0; j <= NS; j++) r.push([i, j, 0]);
        rijen.push(r);
      }
      hb.at().grid(rijen);
      const hg = hb.build(),
        P = hg.attributes.position,
        N = hg.attributes.normal,
        C = hg.attributes.color;
      for (let i = 0; i <= NR; i++)
        for (let j = 0; j <= NS; j++) {
          const a = (j / NS) * 2 * PI,
            k = [...MON],
            o = i * (NS + 1) + j;
          monsterhuid(i * 0.15, cos(a) * 0.3, sin(a) * 0.3, k, clamp(0.55 + cos(a) * 1.3, 0, 0.85));
          C.setXYZ(o, ...k);
        }
      P.usage = N.usage = T.DynamicDrawUsage;
      const hals = vorm(hg);
      hals.frustumCulled = false;
      g.add(hals);
      const L0 = [],
        L1 = [];
      const kam = new GB();
      kam.col([0.3, 0.19, 0.06]).mat(0.3);
      kam.at(0, 0.09, 0).add(new T.ConeGeometry(0.055, 0.2, 8));
      const kg = kam.build(),
        kammen = Array.from({ length: 9 }, () => {
          const m = vorm(kg);
          g.add(m);
          return m;
        });
      [
        [-139.5, 1081.5, -0.9],
        [-93, 1131, 1.9],
      ].forEach(([x, z, h]) => {
        const [bx, bz] = plekje(x, z, 6, 0.5, [10]),
          by = ground(bx, bz).h,
          b = new GB();
        b.mat(0.5, 0.3).col([0.05, 0.06, 0.07]);
        for (const k of [0.52, -0.52]) b.at(0, 0.8, k).cyl(0.03, 0.03, 1.6, 10);
        b.col([0.06, 0.1, 0.22]).at(-0.02, 1.3, 0).rbox(0.03, 0.8, 1.2, 0.01, 2);
        const p = groep(q.g, bx, by, bz, h);
        op(p, vorm(b));
        op(p, vorm(plaat(D.monster, 1.18, 0.77), velM), 0.0, 1.3, 0).castShadow = false;
        things.push({
          x: bx,
          z: bz,
          r: 2.2,
          txt: () => 'Bord lezen',
          go() {
            sfx.tick();
            ui.toast(
              pick([
                'Verboden het monster te voeren. Het bestaat niet',
                'Het monster komt alleen boven in de schemering of in de mist. Het bestaat verder niet',
              ])
            );
          },
        });
      });
      Object.assign(q, { op: 0, wil: 0, t: 2, mx: plas.x, mz: plas.z, h: 0, gezien: 0, kop: top });
      let vorig = 0,
        bub = 0;
      q.stap = (dt, d) => {
        const uur = G.hour,
          tijd = q.altijd || W.fog > 5 || (uur > 18.4 && uur < 22.6) || (uur > 5 && uur < 8),
          dp = dicht(q.mx, q.mz);
        q.t -= dt;
        if (!q.wil && q.op < 0.01 && q.t < 0) {
          q.t = 1;
          if (tijd && d < 260) {
            const a = Math.random() * 6.28,
              x = plas.x + cos(a) * plas.a * 0.8,
              z = plas.z + sin(a) * plas.b * 0.8;
            if (dicht(x, z) > 31) {
              q.mx = x;
              q.mz = z;
              q.wil = 1;
              q.t = 16 + Math.random() * 12;
              q.h = Math.random() * 6;
              sfx.monster?.(clamp(1.2 - dicht(x, z) / 130, 0, 1));
            }
          }
        }
        if (q.wil && (dp < 25 || q.t < 0 || !tijd)) {
          q.wil = 0;
          q.t = 7 + Math.random() * 9;
          if (dp < 25) {
            splash(q.mx, y, q.mz, 50);
            sfx.splash();
            if (q.gezien > 0.3)
              ui.toast(
                pick([
                  'Blub. Weg. Je kwam te dichtbij, het monster is verlegen',
                  'Alleen nog bubbels. En één gele zwemband',
                ])
              );
          }
        }
        q.op = clamp(q.op + (q.wil ? dt * 0.42 : -dt * (dp < 25 ? 1.1 : 0.5)), 0, 1);
        const u = q.op * q.op * (3 - 2 * q.op);
        g.visible = q.op > 0.002;
        if (!g.visible) return;
        const doel = Math.atan2(-(pl.z - q.mz), pl.x - q.mx);
        q.h += angDiff(q.h, doel + 0.9 * sin(G.time * 0.11)) * min(1, dt * 0.25);
        const c = cos(q.h),
          s = -sin(q.h),
          v = q.wil ? 0.5 : 0,
          nx = q.mx + c * v * dt,
          nz = q.mz + s * v * dt;
        if (((nx - plas.x) / plas.a) ** 2 + ((nz - plas.z) / plas.b) ** 2 < 1) {
          q.mx = nx;
          q.mz = nz;
        }
        g.position.set(q.mx, y, q.mz);
        g.rotation.y = q.h;
        const hoogte = lerp(-1.4, 3.1, u),
          zw = G.time * 0.8;
        for (let i = 0; i <= NR; i++) {
          const k = i / NR;
          L0[i] = [
            -0.95 * sin(k * PI * 0.95) * (0.6 + 0.4 * u) + 0.38 * k + 0.1 * sin(zw + k * 3),
            lerp(-1.9, hoogte, k ** 0.9),
            0.16 * sin(zw * 0.7 + k * 2.6) * k,
            lerp(0.46, 0.195, k ** 0.75),
          ];
        }
        for (let i = 0; i <= NR; i++) {
          const a = L0[max(0, i - 1)],
            b = L0[min(NR, i + 1)],
            l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1,
            tx = (b[0] - a[0]) / l,
            ty = (b[1] - a[1]) / l;
          L1[i] = [tx, ty];
          const nx = ty,
            ny = -tx,
            p = L0[i];
          for (let j = 0; j <= NS; j++) {
            const A = (j / NS) * 2 * PI,
              ca = cos(A),
              sa = sin(A),
              o = i * (NS + 1) + j;
            P.setXYZ(o, p[0] + nx * ca * p[3], p[1] + ny * ca * p[3], p[2] + sa * p[3]);
            N.setXYZ(o, nx * ca, ny * ca, sa);
          }
        }
        P.needsUpdate = N.needsUpdate = true;
        kammen.forEach((m, i) => {
          const k = 6 + i * 2.2,
            n = k | 0,
            p = L0[n],
            [tx, ty] = L1[n];
          m.position.set(p[0] - ty * p[3] * 0.92, p[1] + tx * p[3] * 0.92, p[2]);
          m.rotation.z = Math.atan2(tx, -ty) - PI / 2;
          m.scale.setScalar(1.25 - i * 0.06);
        });
        const e = L0[NR];
        top.position.set(e[0], e[1], e[2]);
        const kd = angDiff(q.h, doel);
        top.rotation.y = lerp(top.rotation.y, clamp(kd, -0.9, 0.9), min(1, dt * 0.8));
        kop.rotation.z = 0.1 + 0.06 * sin(zw * 0.9);
        kop.position.set(0.22, 0.22, 0);
        bulten.forEach((m, i) => {
          m.position.set(
            -2.5 - i * 1.95,
            lerp(-1.6, -0.1 + 0.16 * sin(zw * 1.1 - i * 1.1), u) - i * 0.06,
            0.22 * sin(zw * 0.5 + i)
          );
          m.rotation.y = 0.12 * sin(zw * 0.4 + i);
        });
        if (abs(u - vorig) > 0.0015 && (bub -= dt) < 0) {
          bub = 0.22;
          splash(q.mx + c * -1 + (Math.random() - 0.5) * 5, y, q.mz + s * -1 + (Math.random() - 0.5) * 5, 5);
        }
        vorig = u;
        if (u > 0.7 && d < 135 && !inside.on && opBeeld(q.mx, y + 2.5, q.mz)) {
          q.gezien += dt;
          if (q.gezien > 2.2) egg('monster');
        }
      };
    },
    70
  );
  // --- verdwaalde Utrechter
  grap(-331, -101.5, 130, function* (q) {
    const [x, z] = plekje(q.x, q.z, 6, 0.6, [5, 14, 6]),
      y = ground(x, z).h,
      m = mens({
        x,
        z,
        y,
        h: 2.5,
        fig: 'ma06',
        act: 'app',
        L: [
          'Pardon! De Domtoren?',
          'Ik loop al een uur rond deze gracht. Hij is wel erg recht',
          'Volgens de kaart sta ik nu ín de Dom',
        ],
      });
    q.x = x;
    q.z = z;
    const k = op(q.g, new T.Group()),
      kn = (u, v) => [
        0.012 * abs(((u * 4) % 2) - 1) + 0.01 * abs(((v * 2) % 2) - 1),
        0.43 * (0.5 - v),
        0.62 * (0.5 - u),
      ];
    k.rotation.order = 'YXZ';
    op(k, vorm(plaat(D.kaart, 0.62, 0.43, 8, kn), velM), 0, 0, 0, PI);
    op(k, vorm(plaat(D.kaft, 0.62, 0.43, 8, kn), velM), 0.004, 0, 0);
    q.teken = () => {
      const a = palm(m, 0, V0),
        b = palm(m, 1, V1);
      k.visible = !!(a && b);
      if (!a || !b) return;
      k.position.set((a.x + b.x) / 2 + cos(m.h) * 0.06, (a.y + b.y) / 2 + 0.1, (a.z + b.z) / 2 - sin(m.h) * 0.06);
      k.rotation.set(0, m.h, -0.42);
    };
    gesprek(
      m,
      [
        ['De weg wijzen', 'De Domtoren? Die staat in Utrecht', 'Ja. Hier toch? Ik ben in Utrecht'],
        ['Het uitleggen', 'Dit is Nieuwegein', 'Haha! Nee joh. Nieuwegein is een tramhalte'],
        ['Naar de tram wijzen', 'Neem lijn 20, dan ziet u hem vanzelf', 'Met de tram? Naar waar ik al ben?'],
        ['Volhouden', 'Het is echt nog tien kilometer', 'Dat zei die Domkapelaan van het stadhuis ook al'],
        [
          'Opgeven',
          'Goed dan. Daar achter staat hij',
          'Zie je wel! Wat is hij mooi vierkant geworden',
          () => {
            egg('domtoren');
            m.act = 'foto';
            straks(6, () => (m.act = 'app'));
          },
        ],
      ],
      {
        na: () =>
          pick([
            ['Nog eens proberen', 'U bent echt in Nieuwegein', 'Jij wilt mij gewoon niet vertellen waar hij staat'],
            ['Vragen hoe het gaat', 'En, gevonden?', 'Bijna. Ik voel het. Het ruikt hier naar toren'],
          ]),
      }
    );
  });
  // --- renslak met rugnummer 7 naast de tram
  grap((SLAK[0] + SLAK[2]) / 2, (SLAK[1] + SLAK[3]) / 2, 170, function* (q) {
    let [ax, az, bx, bz] = SLAK;
    const L = hypot(bx - ax, bz - az),
      ux = (bx - ax) / L,
      uz = (bz - az) / L;
    {
      let best = 9,
        bo = 0;
      for (const o of [0, 0.5, -0.5, 1, 1.5, 2, 2.5]) {
        let n = 0;
        for (let k = -1; k <= L + 2; k += 1) {
          const x = ax + ux * k - uz * o,
            z = az + uz * k + ux * o;
          if (!kaal(x, z, -0.1)) n++;
          if (![10, 5, 6, 23].includes(cls(x, z))) n += 0.3;
        }
        if (n < best) {
          best = n;
          bo = o;
        }
      }
      ax -= uz * bo;
      bx -= uz * bo;
      az += ux * bo;
      bz += ux * bo;
      q.baan = [best, bo];
    }
    const h = Math.atan2(-uz, ux),
      yy = (x, z) => ground(x, z).h,
      g = groep(q.g, ax, yy(ax, az), az, h),
      lijf = groep(g, 0, 0, 0),
      m = op(lijf, vorm(yield* MODEL.slak()));
    for (const s of [1, -1])
      op(
        lijf,
        vorm(
          plaat(D.nr, 0.115, 0.115, 5, (u, v) => {
            const a = u - 0.5,
              b = v - 0.5;
            return [0.082 - 0.06 * (a * a + b * b) * 2, -b * 0.115, -a * 0.115];
          }),
          velM
        ),
        -0.045,
        0.165,
        0,
        s > 0 ? -PI / 2 : PI / 2
      ).castShadow = false;
    const [fx, fz] = [bx + ux * 0.4, bz + uz * 0.4],
      b = groep(q.g, fx, yy(fx, fz), fz, h + PI);
    op(b, vorm(MODEL.boog()));
    for (const s of [1, -1])
      op(b, vorm(plaat(D.finish, 0.96, 0.215), velM), 0.0125 * s, 0.66, 0, s > 0 ? 0 : PI).castShadow = false;
    const [tx, tz] = [fx + uz * -1.35, fz + ux * 1.35],
      sb = groep(q.g, tx - ux * 0.2, yy(tx, tz), tz, h + PI + 0.35),
      pb = new GB();
    pb.col([0.3, 0.3, 0.31]).mat(0.5, 0.6);
    for (const k of [0.36, -0.36]) pb.at(-0.02, 0.45, k).cyl(0.014, 0.014, 0.9, 10);
    pb.col([0.08, 0.09, 0.08]).mat(0.6).at(-0.02, 0.78, 0).rbox(0.025, 0.3, 0.92, 0.008, 2);
    op(sb, vorm(pb));
    op(sb, vorm(plaat(D.stand, 0.88, 0.272), velM), 0.0, 0.78, 0).castShadow = false;
    const w = { x: ax, y: yy(ax, az) - 0.9, z: az };
    let p = 0,
      st = 0,
      t = 0,
      tr = null,
      v = 0;
    q.st = () => [st, p, slakN];
    q.stap = (dt, d) => {
      t += dt;
      const o = p;
      if (st === 0) {
        p = lerp(p, 0, min(1, dt * 3));
        for (const T_ of trams) {
          const k = T_.m[0],
            e = (k.x - ax) * ux + (k.z - az) * uz,
            l = abs(-(k.x - ax) * uz + (k.z - az) * ux);
          if (e > -26 && e < -2 && l < 13 && T_.v > 2.5 && cos(k.h) * ux - sin(k.h) * uz > 0.7) {
            tr = T_;
            st = 1;
            t = 0;
            if (d < 80) say(w, pick(['Klaar… af!', 'Uit de weg, traagkruiper!', 'Eet mijn slijm!']), 1.8);
            break;
          }
        }
      } else if (st === 1) {
        const k = tr.m[0],
          e = (k.x - ax) * ux + (k.z - az) * uz;
        p = clamp(max(p, e + lerp(2.6, 6.5, clamp(e / L, 0, 1)) * clamp(t * 1.3, 0, 1)), 0, L + 2.0);
        if (tr.v < 1 && e < L - 3) p = min(L + 2, p + dt * 5);
        if (p >= L && o < L) {
          slakN++;
          herdruk('stand');
          if (d < 95) {
            sfx.win();
            say(w, pick(['GEWONNEN!', 'En hij had voorrang!', 'Zeven rondjes te gaan!']), 2.6);
            if (pl.mode !== 'tram' || dicht(bx, bz) < 95) egg('slak');
            for (let i = 0; i < 26; i++)
              puff(
                4,
                fx,
                w.y + 1.6,
                fz,
                (Math.random() - 0.5) * 3,
                1.6 + Math.random() * 1.6,
                (Math.random() - 0.5) * 3,
                0.09,
                2.4,
                pick([
                  [0.9, 0.1, 0.1],
                  [0.1, 0.4, 0.9],
                  [0.95, 0.8, 0.1],
                  [0.1, 0.7, 0.3],
                ]),
                1
              );
          }
        }
        if (p >= L + 2) {
          st = 2;
          t = 0;
        }
      } else if (st === 2) {
        if (t > 7) {
          st = 3;
          t = 0;
        }
      } else {
        p = max(0, p - dt * (d > 60 ? 14 : 2.2));
        if (p <= 0) {
          st = 0;
          t = 0;
        }
      }
      v = (p - o) / max(dt, 0.001);
      const x = ax + ux * p,
        z = az + uz * p,
        sn = clamp(abs(v) / 14, 0, 1);
      w.x = x;
      w.z = z;
      w.y = yy(x, z) - 0.95;
      g.position.set(x, yy(x, z) + (st === 2 ? 0.02 : 0), z);
      g.rotation.y = h + (st === 3 ? PI : 0);
      const f = G.time * (6 + sn * 26);
      lijf.scale.set(
        1 + 0.3 * sn + 0.05 * sin(f),
        1 - 0.16 * sn + 0.05 * sin(f + 1.6) + (st === 2 ? 0.1 * abs(sin(t * 7)) : 0),
        1
      );
      lijf.rotation.z = 0.1 * sn * sin(f);
      lijf.position.y = st === 2 ? 0.1 * abs(sin(t * 5)) : 0;
      m.rotation.z = 0;
      if (sn > 0.2 && Math.random() < dt * 40)
        puff(1, x - ux * 0.3, w.y + 1.0, z - uz * 0.3, -ux * 2, 0.5, -uz * 2, 0.22, 0.7, [0.55, 0.5, 0.42], 0.5);
    };
    gesprek(
      w,
      [
        ['De slak aanmoedigen', 'Hup slak!', 'Rustig. Haast is voor trams'],
        ['Vragen hoe hij dat doet', 'Hoe win je van een sneltram?', 'Ik stop niet bij elke halte'],
      ],
      {
        r: 2.4,
        on: () => st === 0 || st === 3,
        na: () =>
          pick([
            ['Handtekening vragen', 'Mag ik een handtekening?', 'Kom morgen terug. Dan staat de S er'],
            ['Trainingstip vragen', 'Traint u veel?', 'Elke dag. Op sla'],
          ]),
      }
    );
  });
  bouwRest();
  taak(bouwKlus());
}
/** nog zeven, waaronder vijf uit eigen koker */
function bouwRest() {
  // --- telefooncel naar 1971
  const WEI = [176, 846],
    WH = 1.9;
  const bouwCel = (o, x, y, z, h) => {
    const g = groep(o, x, y, z, h);
    op(g, vorm(MODEL.cel()));
    const dg = groep(g, 0.44, 0, 0.415),
      dr = op(dg, vorm(MODEL.celdeur())),
      r = op(g, vorm(MODEL.celglas(), glasM)),
      r2 = op(dg, vorm(MODEL.deurglas(), glasM));
    r.renderOrder = r2.renderOrder = 2;
    dr.userData.d = 1;
    for (const [a, b, ry] of [
      [0.505, 0, 0],
      [-0.505, 0, PI],
      [0, 0.505, -PI / 2],
      [0, -0.505, PI / 2],
    ])
      op(g, vorm(plaat(D.tel, 0.84, 0.136), velM), a, 2.305, b, ry).castShadow = false;
    return { g, deur: dg };
  };
  let terug = null,
    tijd71 = 0,
    boer = null,
    koeien = [],
    wei = null,
    praatB = null;
  const cel = grap(-329.5, -97.2, 170, function* (q) {
    const [x, z] = plekje(q.x, q.z, 5, 0.75, [5, 6, 14]),
      y = ground(x, z).h,
      h = 2.65,
      C = bouwCel(q.g, x, y, z, h);
    q.x = x;
    q.z = z;
    Object.assign(q, C);
    const w = { x, y: y + 0.7, z };
    let bel = 4;
    q.stap = (dt, d) => {
      const n = d < 2.6 ? 1.25 : 0;
      C.deur.rotation.y = lerp(C.deur.rotation.y, n, min(1, dt * 3));
      bel -= dt;
      if (!terug && d < 34 && bel < 0) {
        bel = 3.2;
        sfx.belcel?.(clamp(1.1 - d / 34, 0, 1) ** 1.5);
        if (d < 15 && Math.random() < 0.4) say(w, 'RRRING RRRING', 1.6);
      }
      if (terug && !q.g.visible) q.g.visible = true;
    };
    things.unshift({
      x: x - sin(h) * 0 + cos(h) * 0.5,
      z: z - sin(h) * 0.5,
      r: 1.9,
      on: () => !terug && !inside.on,
      txt: () => 'De telefoon opnemen',
      go() {
        sfx.hoorn?.();
        say(pl, 'Hallo?', 1.4);
        straks(1.3, () => {
          say(w, 'Met 1971. Momentje, ik verbind u door', 2.4);
          straks(2.3, heen);
        });
        terug = { wacht: 1 };
      },
    });
  });
  /** oude foto: bruin beeld, witte rand en wat krassen */
  const oud = aan => {
    const c = G.R?.r?.domElement || document.getElementById('c');
    if (c) c.style.filter = aan ? 'sepia(.92) contrast(1.05) brightness(1.07) saturate(.85)' : '';
    let e = document.getElementById('oud71');
    if (!aan) {
      e?.remove();
      return;
    }
    if (e) return;
    e = document.createElement('div');
    e.id = 'oud71';
    const k = document.createElement('canvas');
    k.width = 512;
    k.height = 288;
    const g = k.getContext('2d');
    g.strokeStyle = 'rgba(255,244,214,.34)';
    for (let i = 0; i < 16; i++) {
      g.lineWidth = 0.5 + Math.random();
      const x = Math.random() * 512;
      g.beginPath();
      g.moveTo(x, Math.random() * 200);
      g.lineTo(x + Math.random() * 6 - 3, 60 + Math.random() * 228);
      g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(40,24,8,.28)' : 'rgba(255,246,222,.4)';
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 288, 0.4 + Math.random() * 1.3, 0, 7);
      g.fill();
    }
    e.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 52%,rgba(58,34,10,.62) 100%),url(${k.toDataURL()}) center/100% 100%;box-shadow:inset 0 0 0 max(10px,1.4vw) rgba(238,226,198,.96)`;
    document.body.appendChild(e);
  };
  function heen() {
    doek(() => {
      terug = {
        x: pl.x,
        z: pl.z,
        h: pl.h,
        uur: G.hour,
        W: { ...W },
        naam:
          W.rain > 0.5
            ? 'regen'
            : W.fog > 5
              ? 'mist'
              : W.clouds > 0.8
                ? 'bewolkt'
                : W.clouds > 0.45
                  ? 'wolken'
                  : 'helder',
      };
      bouwWei();
      setWeather('mist', 1);
      Object.assign(W, { fog: 9.5, wet: 0, rain: 0 });
      G.hour = 9.4;
      const [x, z] = naar({ x: WEI[0], z: WEI[1], h: WH }, 2.7, -2.1);
      place(x, z, WH - 0.12);
      oud(true);
      tijd71 = 95;
      sfx.koe?.(0.5);
      big('1971', 'Nieuwegein, vlak voor Nieuwegein');
    });
  }
  function weg(k, blijf) {
    if (!terug || terug.wacht || !tijd71) return;
    const t = terug;
    tijd71 = 0;
    sfx.hoorn?.();
    doek(() => {
      terug = null;
      oud(false);
      setWeather(t.naam, 1);
      Object.assign(W, t.W);
      G.hour = t.uur;
      if (!blijf) place(t.x, t.z, t.h);
      wei.g.visible = false;
      if (praatB) praatB.i = 0;
      ui.toast(k || 'Terug in het nu. Je beltegoed is op en je schoenen ruiken naar koe');
      egg('cel');
    });
  }
  cel71 = {
    heen,
    weg,
    get daar() {
      return !!(terug && tijd71);
    },
    get ver() {
      return dicht(WEI[0], WEI[1]) > 250;
    },
  };
  function bouwWei() {
    if (wei) {
      wei.g.visible = true;
      return;
    }
    wei = { g: new T.Group() };
    sc.add(wei.g);
    const [x, z] = WEI,
      y = ground(x, z).h,
      yy = (a, b) => ground(a, b).h;
    const C = bouwCel(wei.g, x, y, z, WH);
    C.deur.rotation.y = 1.25;
    const [bx, bz] = naar({ x, z, h: WH }, 11, -3.2),
      bo = groep(wei.g, bx, yy(bx, bz), bz, WH + PI - 0.25);
    op(bo, vorm(MODEL.houtbord()));
    op(bo, vorm(plaat(D.stad, 1.94, 1.05), velM), 0.032, 1.56, 0).castShadow = false;
    const kg = MODEL.koe().next
      ? (() => {
          const g = MODEL.koe();
          let r;
          while (!(r = g.next()).done);
          return r.value.build();
        })()
      : null;
    [
      [15, 5.5, 2.4, 1],
      [21, -9, 0.5, 0.96],
      [26, 2, 3.6, 1.03],
      [10.5, 9.5, 4.4, 0.74],
    ].forEach(([a, b, h, s], i) => {
      const [u, v] = naar({ x, z, h: WH }, a, b),
        m = op(wei.g, vorm(kg), u, yy(u, v), v, h);
      m.scale.setScalar(s);
      koeien.push({ m, h, i, x: u, z: v, y: yy(u, v), L: 0 });
    });
    const [fx, fz] = naar({ x, z, h: WH }, 8.4, 1.3),
      [ox, oz] = [WEI[0] - fx, WEI[1] - fz];
    boer = {
      ...outfit(),
      fig: 'mpet',
      old: 1,
      x: fx,
      z: fz,
      y: yy(fx, fz),
      h: Math.atan2(-oz, ox),
      ph: 2,
      pose: 2,
      act: 'schouders',
    };
    praatB = gesprek(
      boer,
      [
        [
          'De boer iets vertellen',
          'Hier komt een stad. Met zestigduizend mensen!',
          'Zestigduizend? En waar laten die hun koeien?',
        ],
        [
          'Over de tram vertellen',
          'Er komt ook een sneltram',
          'Een trein die op straat moet wachten? Wie verzint zoiets',
        ],
        [
          'Over Cityplaza vertellen',
          'Straks koop je hier op zondag sokken',
          'Op zondag? Jongen, ga even in de schaduw liggen',
        ],
        [
          'Afscheid nemen',
          'Ik moet terug. Mijn tijd is bijna op',
          'Neem een paraplu mee. En zeg tegen die lui: doe maar één rotonde',
          () => straks(3.6, () => weg()),
        ],
      ],
      {
        on: () => cel71.daar,
        na: () => ['Afscheid nemen', 'Dag!', 'Dag, meneer de toekomst', () => straks(2, () => weg())],
      }
    );
    for (const k of koeien)
      things.unshift({
        get x() {
          return k.x;
        },
        get z() {
          return k.z;
        },
        r: 2.1,
        on: () => cel71.daar,
        txt: () => 'Koe aaien',
        go() {
          sfx.koe?.(1);
          say({ x: k.x, y: k.y + 0.35, z: k.z }, pick(['Boe', 'Boe? Boe', 'Boe (bezwaarschrift ingediend)']), 2.4);
        },
      });
    const [cx, cz] = naar({ x, z, h: WH }, 0.5, 0);
    things.unshift({
      x: cx,
      z: cz,
      r: 1.3,
      on: () => cel71.daar,
      txt: () => 'Ophangen (terug naar nu)',
      go: () => weg('Je hangt op. 1971 blijft in gesprek'),
    });
  }
  los.push({
    x: WEI[0],
    z: WEI[1],
    R: 260,
    g: new T.Group(),
    klaar: true,
    stap(dt) {
      if (!cel71.daar) return;
      tijd71 -= dt;
      W.fog = 9.5;
      for (const k of koeien) {
        const a = G.time * 0.4 + k.i * 2;
        k.m.rotation.y = k.h + 0.05 * sin(a);
        k.m.rotation.z = 0.008 * sin(a * 1.7);
        if ((k.L -= dt) < 0) {
          k.L = 7 + Math.random() * 16;
          sfx.koe?.(clamp(1 - dicht(k.x, k.z) / 45, 0.06, 0.7));
        }
      }
      if (tijd71 <= 0 || dicht(WEI[0], WEI[1]) > 75) {
        tijd71 = 0.01;
        weg('De lijn wordt verbroken. Het was ook interlokaal');
      }
    },
    teken() {
      if (cel71.daar && boer) mensNu(boer);
    },
  });
  // --- kast op de fiets
  let kf = null;
  const K = { g: new T.Group(), deur: new T.Group() };
  K.g.visible = false;
  K.g.rotation.order = 'YZX';
  op(K.g, vorm(MODEL.kast()));
  op(K.g, vorm(MODEL.banden()));
  op(K.g, K.deur, -0.232, 0, -0.505);
  op(K.deur, vorm(MODEL.kastdeur()));
  sc.add(K.g);
  los.push({
    x: 0,
    z: 0,
    R: 1e9,
    g: new T.Group(),
    klaar: true,
    vast: 1,
    get kf() {
      return kf;
    },
    K,
    stap(dt) {
      if (kf && !riders.includes(kf)) {
        kf.kast = 0;
        kf = null;
      }
      if (!kf && G.time > (K.t || 6) && !inside.on) {
        K.t = G.time + 3;
        for (const b of riders) {
          const d = dicht(b.x, b.z);
          if (!b.sc && !b.L && d > 38 && d < 190 && !opBeeld(b.x, b.y + 1, b.z, 2)) {
            kf = b;
            Object.assign(b, {
              soort: 'oma',
              sp: 2.9,
              hat: 0,
              kit: null,
              kid: null,
              race: 0,
              kast: 1,
              bc: [0.28, 0.03, 0.03],
              L: [
                'Rechts houden! Kast op wielen!',
                'Hij paste niet in de lift. Wel op de fiets',
                'Aan de kant, brede vriend!',
                'Gratis af te halen, zeiden ze. Vijfhoog, zeiden ze niet',
              ],
            });
            break;
          }
        }
      }
      if (kf) {
        const d = dicht(kf.x, kf.z);
        kf.sp = d < 5 && pl.mode === 'walk' ? 1.5 : 2.9;
        if (d < 15 && G.time > (K.z || 0)) {
          K.z = G.time + 9 + Math.random() * 5;
          say(kf, pick(kf.L), 3);
        }
        if (d < 60) K.piep = (K.piep || 0) - dt;
        if (K.piep < 0 && d < 30) {
          K.piep = 1.5 + Math.random();
          sfx.piepdeur?.(clamp(1 - d / 30, 0, 1));
        }
      }
    },
    teken() {
      K.g.visible = !!kf && dicht(kf.x, kf.z, G.eye.x, G.eye.z) < 220 && !inside.on;
      if (!K.g.visible) return;
      const c = cos(kf.h),
        s = -sin(kf.h),
        le = kf.lean + 0.035 * sin(G.time * 2.3) * min(1, kf.v);
      K.g.position.set(kf.x - c * 0.855, kf.y + 0.795, kf.z - s * 0.855);
      K.g.rotation.set(le, kf.h, 0.035);
      K.deur.rotation.y = -(0.62 + 0.42 * sin(G.time * 1.9) + 0.18 * sin(G.time * 5.1)) * min(1, 0.35 + kf.v * 0.3);
    },
  });
  things.unshift({
    get x() {
      return kf?.x ?? 1e9;
    },
    get z() {
      return kf?.z ?? 1e9;
    },
    r: 3.6,
    on: () => !!kf && pl.mode === 'walk' && G.time > (K.w || 0),
    txt: () => 'Vragen of dat wel past',
    go() {
      K.w = G.time + 4;
      say(pl, 'Past dat wel, zo op de fiets?', 2.2);
      straks(1.5, () => {
        if (kf)
          say(
            kf,
            pick([
              'Tuurlijk. Alleen de bochten nog niet',
              'De kast wel. Ik ben er half af gevallen',
              'Vorige week had ik het bed. Dát was krap',
            ]),
            3.4
          );
        egg('kast');
      });
    },
  });
  // --- de laatste praatpaal
  grap(121, -106, 120, function* (q) {
    const [x, z] = plekje(q.x, q.z, 9, 0.6, [10, 5]),
      y = ground(x, z).h,
      h = 1.9,
      g = groep(q.g, x, y, z, h);
    q.x = x;
    q.z = z;
    op(g, vorm(MODEL.praatpaal()));
    op(g, vorm(plaat(D.praat, 0.18, 0.248), velM), 0.1255, 1.1, 0).castShadow = false;
    const mo = op(g, vorm(MODEL.mond()), 0.193, 1.605, 0);
    mo.rotation.z = -0.1;
    mo.scale.y = -1;
    const w = { x, y: y + 0.25, z };
    let blij = -1,
      psst = 3;
    yield;
    q.stap = (dt, d) => {
      mo.scale.y = lerp(mo.scale.y, blij, min(1, dt * 2));
      if (abs(mo.scale.y) < 0.04) mo.scale.y = 0.04 * sign(blij);
      g.rotation.z =
        d < 16 && t.i === 0 ? 0.025 * sin(G.time * 7) * max(0, sin(G.time * 0.9)) : lerp(g.rotation.z, 0, 0.1);
      if ((psst -= dt) < 0 && d < 17 && t.i === 0) {
        psst = 7;
        say(w, pick(['Psst! Heb je pech?', 'Hallo? Is daar iemand?', 'Ik doe het nog hoor!']), 2.6);
      }
    };
    const t = gesprek(
      w,
      [
        ['Praten met de praatpaal', 'Hallo?', 'EINDELIJK! Pech? Lekke band? Zeg dat je een lekke band hebt!'],
        [
          'Zeggen dat je geen pech hebt',
          'Nee, ik loop hier gewoon',
          'Ook goed! De laatste die belde was in 2017. Verkeerd verbonden',
        ],
        ['Ophangen', 'Nou, ik ga weer eens', 'Wacht! Ik weet een mop. Staat een auto op de vluchtstrook…'],
        ['Echt ophangen', 'Ik moet echt gaan', '…zegt de praatpaal: vertel. Hij is leuker als je pech hebt'],
        [
          'Heel echt ophangen',
          'Dag, praatpaal',
          'Bel je nog eens? Je hoeft niet te bellen. Je kunt ook gewoon komen',
          () => {
            blij = 1;
            egg('praatpaal');
          },
        ],
      ],
      {
        r: 2.3,
        na: () =>
          pick([
            ['Even kletsen', 'Hoe gaat het?', 'Er reed net een auto langs. Topdag'],
            ['De mop horen', 'Hoe liep die mop nou af?', 'Hij staat er nog steeds'],
            [
              'Raad vragen',
              'Mijn telefoon is leeg',
              'Mijn hart maakt een sprongetje. Ik heb een hart, het is een transistor',
            ],
          ]),
      }
    );
  });
  // --- niet drukken bij de Plofsluis
  grap(1990, -751, 150, function* (q) {
    const [x, z] = plekje(q.x, q.z, 26, 2.8, [10]),
      y = ground(x, z).h,
      h = 2.6,
      g = groep(q.g, x, y, z, h);
    q.x = x;
    q.z = z;
    op(g, vorm(MODEL.plofkist()));
    const he = op(g, vorm(MODEL.hendel()), 0, 0.6, 0),
      vl = groep(g, 0, 0.42, 0);
    op(vl, vorm(MODEL.plofvlag()));
    for (const s of [0, PI])
      op(
        vl,
        vorm(
          plaat(D.plof, 0.4, 0.27, 5, (a, b) => [
            s ? -0.02 * sin((1 - a) * 5 + 1) * (1 - a) : 0.02 * sin(a * 5 + 1) * a,
            0.27 * (0.5 - b),
            0.4 * (0.5 - a),
          ]),
          velM
        ),
        s ? -0.002 : 0.002,
        0.6,
        0.2,
        s
      ).castShadow = false;
    vl.visible = false;
    const bb = new GB();
    bb.col([0.24, 0.16, 0.09]).mat(0.9).at(0, 0.62, 0).rbox(0.05, 1.24, 0.05, 0.008, 1);
    const bo = groep(g, -0.62, 0, -0.42, 0.25);
    op(bo, vorm(bb));
    op(bo, vorm(plaat(D.niet, 0.58, 0.37), velM), 0.031, 1.06, 0);
    let n = 0,
      t = 0,
      v = 0;
    yield;
    q.stap = dt => {
      t -= dt;
      he.position.y = lerp(he.position.y, t > 0 ? 0.435 : 0.6, min(1, dt * 16));
      vl.visible = v > 0.01;
      v = clamp(v + (vl.op ? dt * 5 : -dt * 2), 0, 1);
      const k = v < 1 && vl.op ? v * 1.0 + 0.25 * sin(v * PI) : v;
      vl.scale.set(1, max(0.02, k * (1 + 0.04 * sin(G.time * 9) * max(0, 1 - (G.time - (vl.t || 0)) / 4))), 1);
      vl.rotation.z = 0.1 * sin(G.time * 6) * max(0, 1 - (G.time - (vl.t || 0)) / 5);
      if (vl.op && G.time - vl.t > 14) vl.op = 0;
    };
    things.unshift({
      x,
      z,
      r: 2.2,
      on: () => t <= 0 && !vl.op,
      txt: () => ['Toch even drukken', 'Nog een keer drukken', 'Heel hard drukken', 'Drukken'][min(n, 3)],
      go() {
        t = 1.1;
        n++;
        sfx.tick();
        if (n % 3) {
          straks(0.5, () => {
            sfx.bad();
            ui.toast(
              n % 3 === 1
                ? 'Klik. Niets. Er stond ook duidelijk: niet drukken'
                : 'Klik. In de verte zucht een ingenieur'
            );
          });
          return;
        }
        straks(0.7, () => {
          sfx.plof?.();
          vl.op = 1;
          vl.t = G.time;
          const [a, b] = naar({ x, z, h }, 1.62, 0);
          for (let i = 0; i < 4; i++)
            puff(
              0,
              a,
              y + 0.12,
              b,
              (Math.random() - 0.5) * 0.3,
              0.35 + Math.random() * 0.4,
              (Math.random() - 0.5) * 0.3,
              0.12,
              1.7,
              [0.5, 0.5, 0.5],
              0.42
            );
          big('plof', 'Tachtig jaar op gewacht. De sluis staat er nog');
          straks(1.6, () => egg('plof'));
        });
      },
    });
  });
  // --- paaltje 8075 loopt je achterna als je niet kijkt
  grap(-49, 12, 90, function* (q) {
    const [x0, z0] = plekje(q.x, q.z, 10, 0.5, [14, 5, 6]),
      g = groep(q.g, x0, ground(x0, z0).h, z0),
      p = groep(g, 0, 0, 0);
    op(p, vorm(MODEL.paaltje()));
    op(
      p,
      vorm(
        plaat(D.n8075, 0.085, 0.042, 5, (a, b) => [
          sqrt(max(0, 0.0596 ** 2 - (0.085 * (0.5 - a)) ** 2)),
          0.042 * (0.5 - b),
          0.085 * (0.5 - a),
        ]),
        velM
      ),
      0,
      0.62,
      0
    ).castShadow = false;
    const lg = (yield* MODEL.laars()).build(),
      L = [1, -1].map(s => op(g, vorm(lg), 0.005, 0, s * 0.036));
    const o = { x: x0, z: z0 },
      w = {
        get x() {
          return o.x;
        },
        get y() {
          return ground(o.x, o.z).h - 0.75;
        },
        get z() {
          return o.z;
        },
      };
    let af = 0,
      ph = 0,
      stil = 0,
      zeg = 0,
      v = 0;
    q.o = o;
    q.af = () => af;
    q.stap = (dt, d) => {
      q.x = o.x;
      q.z = o.z;
      const y = ground(o.x, o.z).h,
        dp = dicht(o.x, o.z),
        ziet = (opBeeld(o.x, y + 0.6, o.z, 1) && dp < 60) || (pl.mode === 'drone' && dp < 60);
      let wil = 0;
      if (!ziet && pl.mode === 'walk' && !inside.on && dp > 2.1 && dp < 46 && abs(pl.y - y) < 4)
        wil = dp > 9 ? 4.6 : 2.6;
      v = lerp(v, wil, min(1, dt * 5));
      if (v > 0.15 && wil) {
        const a = Math.atan2(-(pl.z - o.z), pl.x - o.x);
        g.rotation.y += angDiff(g.rotation.y, a) * min(1, dt * 6);
        const n = { x: o.x + cos(g.rotation.y) * v * dt, z: o.z - sin(g.rotation.y) * v * dt };
        collide(n, 0.22, y, 0.9);
        const s = hypot(n.x - o.x, n.z - o.z);
        if (cls(n.x, n.z) !== 17 && abs(ground(n.x, n.z).h - y) < 0.5) {
          o.x = n.x;
          o.z = n.z;
        }
        af += s;
        ph += dt * (5 + v * 3.2);
        if (sin(ph) > 0 !== sin(ph - dt * 14) > 0) sfx.stapje?.(clamp(1 - dp / 16, 0, 1));
        stil = 0;
      } else {
        stil += dt;
        if (!ziet && dp > 70 && af) {
          o.x = x0;
          o.z = z0;
          af = 0;
        }
      }
      const k = ziet ? 0 : min(1, v / 2);
      g.position.set(o.x, ground(o.x, o.z).h, o.z);
      p.position.y = 0.105 + 0.02 * k * abs(sin(ph));
      p.rotation.z = -0.14 * k;
      p.rotation.x = 0.1 * k * sin(ph);
      L.forEach((m, i) => {
        const f = ph + i * PI;
        m.position.x = 0.005 + 0.075 * k * sin(f);
        m.position.y = 0.05 * k * max(0, cos(f));
        m.rotation.z = -0.3 * k * sin(f);
      });
      if (ziet && dp < 7 && af > 12 && G.time > zeg) {
        zeg = G.time + 14;
        say(w, pick(['…', 'Ik stond hier al', 'Niks. Hoezo?', 'Paaltjes lopen niet. Weet iedereen']), 2.4);
        straks(1.2, () => egg('paaltje'));
      }
    };
    things.unshift({
      get x() {
        return o.x;
      },
      get z() {
        return o.z;
      },
      r: 1.5,
      txt: () => 'Paaltje bekijken',
      go() {
        sfx.tick();
        ui.toast(
          pick([
            'Nummer 8075. Nieuwegein heeft er 8074',
            'Dit paaltje draagt laarzen. Je besluit er niets van te zeggen',
            'Stond dat paaltje daar net ook al?',
          ])
        );
      },
    });
  });
  // --- sneeuwpop op vakantie
  grap(468.6, 239.6, 150, function* (q) {
    const [x, z] = plekje(q.x, q.z, 10, 1.3, [14, 5, 10, 6]),
      y = ground(x, z).h,
      h = -0.16,
      g = groep(q.g, x, y, z, h),
      P = groep(g, 0, 0, 0),
      a = new T.Matrix4();
    q.x = x;
    q.z = z;
    op(g, vorm(MODEL.ligstoel()));
    op(P, vorm(yield* MODEL.sneeuwpop()));
    const kop = groep(P, -0.27, 1.17, 0, 0);
    kop.rotation.z = 0.1;
    op(kop, vorm(yield* MODEL.popkop()));
    op(g, vorm(MODEL.parasol()), -0.55, 0, -0.95);
    op(P, vorm(MODEL.slippers()), 0.95, 0.0, 0.15);
    const pb = new GB();
    pb.col([0.045, 0.05, 0.055]).mat(0.035, 0);
    for (const [u, v, r] of [
      [0.05, 0, 0.62],
      [0.55, 0.25, 0.3],
      [-0.35, -0.35, 0.28],
    ])
      pb.at(u, 0.006, v).add(new T.CircleGeometry(r, 40).rotateX(-PI / 2));
    const plasje = op(P, vorm(pb));
    plasje.castShadow = false;
    const bb = new GB();
    bb.col([0.24, 0.16, 0.09]).mat(0.9).at(0, 0.38, 0).rbox(0.045, 0.76, 0.045, 0.008, 1);
    const bo = groep(g, 0.75, 0, 0.95, 0.35);
    op(bo, vorm(bb));
    op(bo, vorm(plaat(D.vak, 0.48, 0.35), velM), 0.026, 0.62, 0);
    let s0 = season.name;
    herdruk('vak');
    q.stap = (dt, d) => {
      if (season.name !== s0) {
        s0 = season.name;
        herdruk('vak');
      }
      P.visible = s0 !== 'winter';
      const sm = clamp((G.hour - 9) / 9, 0, 1);
      plasje.scale.set(0.6 + 0.8 * sm, 1, 0.6 + 0.8 * sm);
      const r = angDiff(h, Math.atan2(-(pl.z - z), pl.x - x));
      kop.rotation.y = lerp(kop.rotation.y, d < 9 ? clamp(r, -1.1, 1.1) : 0, min(1, dt * 1.5));
      if (P.visible && s0 === 'zomer' && Math.random() < dt * 0.7 && d < 25)
        puff(
          3,
          x + (Math.random() - 0.5) * 0.5,
          y + 0.32,
          z + (Math.random() - 0.5) * 0.5,
          0,
          -0.2,
          0,
          0.035,
          0.5,
          [0.8, 0.88, 0.95],
          0.7
        );
    };
    gesprek(
      { x, y: y + 0.1, z },
      [
        [
          'Vragen of het niet te warm is',
          'Is het niet een beetje warm voor jou?',
          'Welnee. Ik ben gewoon wat vlotter geworden',
        ],
        ['Vragen waarom hier', 'Waarom Nieuwegein?', 'De Noordpool zat vol. En hier heb je gratis parkeren'],
        ['Een ijsje aanbieden', 'Wil je een ijsje?', 'Dat is wel mijn neef, maar vooruit', () => egg('sneeuwpop')],
      ],
      {
        r: 2.8,
        on: () => P.visible,
        na: () =>
          pick([
            ['Vragen hoe laat het is', 'Hoe laat is het?', 'Half gesmolten'],
            ['Een fijne vakantie wensen', 'Fijne vakantie nog!', 'Dank je. Ik blijf tot ik op ben'],
          ]),
      }
    );
    things.unshift({
      x,
      z,
      r: 2.4,
      on: () => !P.visible,
      txt: () => 'Bordje lezen',
      go() {
        sfx.tick();
        ui.toast('Aan het werk, terug in maart. Ook sneeuwpoppen hebben een baan');
        egg('sneeuwpop');
      },
    });
  });
  // --- de graver van de Nieuwegeinse metro
  {
    const R = [
        [
          ['Vragen wat hij doet', 'Hallo? Wat doet u daar?', 'Metro graven. Is dit Houten?'],
          ['Eerlijk zijn', 'Nee, dit is Nieuwegein', 'Alweer. Momentje, ik ga even keren'],
        ],
        [
          ['Naar de graver roepen', 'Bent u er weer?', 'En dit? Dit is wél Houten, hè?'],
          ['Eerlijk zijn', 'Nog steeds Nieuwegein', 'Ik graaf al drie jaar rechtdoor!'],
        ],
        [
          ['Naar de graver roepen', 'Daar bent u weer!', 'Niet zeggen. Nieuwegein?'],
          [
            'Eerlijk zijn',
            'U graaft rondjes',
            'Rondjes? Dan is het een rotondemetro. Past hier prima',
            () => egg('metro'),
          ],
        ],
      ],
      S = { nr: 0, spoor: 0, x: 0, z: 0 },
      H = [];
    const G2 = {
      ...outfit(),
      rol: 'bouw',
      fig: 'mbouw',
      ph: 1,
      pose: 2,
      act: 'praat',
      x: 0,
      y: 0,
      z: 0,
      h: 0,
      diep: 1,
    };
    let T_ = [];
    PUTTEN.forEach(([px, pz], i) =>
      grap(px, pz, 120, function* (q) {
        const [x, z] = plekje(px, pz, 16, 1.5, [14, 5, 6, 10]),
          y = ground(x, z).h,
          g = groep(q.g, x, y, z, i * 2.1 + 0.6);
        q.x = x;
        q.z = z;
        H[i] = { x, y, z, g, h: i * 2.1 + 0.6 };
        (G.hindernis ||= []).push([x, z, 1.25]);
        op(g, vorm(yield* MODEL.put()));
        op(g, vorm(MODEL.schep()), -0.8, 0.12, 0.55, 1.2).rotation.z = 0.32;
        op(g, vorm(MODEL.pylon()), 1.05, 0, -1.05, 0.3);
        op(g, vorm(MODEL.pylon()), -0.55, 0, -1.45, 1.1);
        const bb = new GB();
        bb.col([0.05, 0.05, 0.05]).mat(0.5, 0.4);
        for (const s of [1, -1]) {
          bb.at(s * 0.14, 0.46, 0, 0, 0, s * 0.27).rbox(0.02, 0.98, 0.62, 0.008, 1);
        }
        const bo = groep(g, 1.25, 0, 0.75, -0.5);
        op(bo, vorm(bb));
        for (const s of [0, PI]) {
          const m = op(groep(bo, 0, 0, 0, s), vorm(plaat(D.metro, 0.56, 0.82), velM), 0.158, 0.47, 0);
          m.rotation.z = 0.27;
          m.castShadow = false;
        }
        let t = gesprek(
          {
            get x() {
              return x;
            },
            get y() {
              return y - 0.15;
            },
            get z() {
              return z;
            },
          },
          R[i].map((s, k) => [
            s[0],
            s[1],
            s[2],
            () => {
              s[3]?.();
              if (k === R[i].length - 1) straks(3.4, () => verder(i));
            },
          ]),
          { r: 3.1, on: () => S.nr === i && !S.spoor && G2.diep < 0.3 }
        );
        T_[i] = t;
      })
    );
    const verder = i => {
      S.van = H[i];
      S.nr = (i + 1) % PUTTEN.length;
      if (i === PUTTEN.length - 1) {
        for (const t of T_) if (t) t.i = 0;
        ui.toast('De graver duikt onder. Volgende halte: hier');
      } else ui.toast('Hij duikt weer onder. Volg het opspattende zand');
      S.spoor = 0.01;
      const n = PUTTEN[S.nr];
      S.L = hypot(n[0] - S.van.x, n[1] - S.van.z);
    };
    los.push({
      x: 0,
      z: 0,
      R: 1e9,
      vast: 1,
      g: new T.Group(),
      klaar: true,
      S,
      G2,
      stap(dt) {
        const p = H[S.nr];
        if (S.spoor) {
          const n = PUTTEN[S.nr],
            u = S.spoor / S.L,
            x = lerp(S.van.x, n[0], u),
            z = lerp(S.van.z, n[1], u),
            d = dicht(x, z);
          S.spoor += dt * (d > 14 && dicht(n[0], n[1]) > 24 ? 1.3 : 5.2);
          S.x = x;
          S.z = z;
          if (d < 70 && Math.random() < dt * 22)
            puff(
              1,
              x + (Math.random() - 0.5) * 0.7,
              ground(x, z).h + 0.05,
              z + (Math.random() - 0.5) * 0.7,
              (Math.random() - 0.5) * 0.8,
              1.3 + Math.random(),
              (Math.random() - 0.5) * 0.8,
              0.34,
              1.1,
              [0.3, 0.21, 0.13],
              0.75
            );
          if (d < 30 && (S.t = (S.t || 0) - dt) < 0) {
            S.t = 0.55;
            sfx.graaf?.(clamp(1 - d / 30, 0, 1));
          }
          if (S.spoor >= S.L) S.spoor = 0;
          G2.diep = min(1, G2.diep + dt * 1.6);
          return;
        }
        if (!p) return;
        const d = dicht(p.x, p.z),
          wil = d < 13 ? 0 : 1;
        G2.diep = clamp(G2.diep + (wil > G2.diep ? dt : -dt) * 1.1, wil ? 0 : 0, 1);
        G2.x = p.x;
        G2.z = p.z;
        G2.h = lerp(G2.h, G2.h + angDiff(G2.h, Math.atan2(-(pl.z - p.z), pl.x - p.x)), min(1, dt * 3));
        G2.y = p.y - 0.92 - G2.diep * 1.15;
        if (d < 34 && G2.diep > 0.5 && (S.t = (S.t || 0) - dt) < 0) {
          S.t = 1.4;
          sfx.graaf?.(clamp(0.7 - d / 45, 0, 1));
          puff(1, p.x, p.y + 0.25, p.z, 0, 1.6, 0, 0.5, 1.1, [0.3, 0.21, 0.13], 0.7);
        }
      },
      teken() {
        if (H.length && G2.diep < 0.97 && !inside.on && dicht(G2.x, G2.z, G.eye.x, G.eye.z) < 100) mensNu(G2);
      },
    });
  }
}
// ================= drie opdrachten: Taxi Gein, ganzen drijven en de verdwenen G (game.js roept ze aan)
const SK = () => (S.klus ||= {});
const klaar = (j, eur, t, sub) => {
  addMoney(eur);
  sfx.win();
  SK()[j.id] = max(SK()[j.id] || 0, j.score || 1);
  save();
  stopJob();
  big(t, sub);
};
/** laat een figuur zelf ergens heen lopen: o.naar = [x, z], daarna o.dan() */
const loopt = (o, dt) => {
  if (o.naar) {
    const dx = o.naar[0] - o.x,
      dz = o.naar[1] - o.z,
      l = hypot(dx, dz);
    if (l < 0.14) {
      o.naar = null;
      const f = o.dan;
      o.dan = null;
      f?.();
    } else {
      const s = min(l / dt, o.sp || 1.6);
      o.v = s;
      o.x += (dx / l) * s * dt;
      o.z += (dz / l) * s * dt;
      o.h += angDiff(o.h, Math.atan2(-dz, dx)) * min(1, dt * 9);
      o.ph += s * dt * (s > 2.5 ? 2.9 : 4.1);
    }
  }
  if (!o.naar) o.v = 0;
  o.pose = o.naar ? 0 : 2;
  o.y = ground(o.x, o.z, (o.y ?? 1e3) + 1).h;
};
const kijkNaar = (o, x, z, dt) => {
    o.h += angDiff(o.h, Math.atan2(-(z - o.z), x - o.x)) * min(1, dt * 4);
  },
  G_ = [5, 6, 14, 9, 13, 10, 3, 4],
  RIJ_ = k => k <= 6 || k === 9;
/** adres op rijafstand a tot b van (x, z), met een plek aan de weg */
const adres = (x, z, a, b, wel) => {
  let l = [];
  for (let f = 1; f < 9 && l.length < 3; f *= 1.6)
    l = game.addr.filter(q => {
      const d = dicht(q.x, q.z, x, z);
      return d > a && d < b * f && (!wel || wel(q));
    });
  for (let t = 0; t < 60 && l.length; t++) {
    const i = (Math.random() * l.length) | 0,
      q = l[i],
      p = nearest(q.x, q.z, RIJ_, 40);
    l[i] = l[l.length - 1];
    l.length--;
    if (!p) continue;
    const w = navigate(x, z, p.x, p.z, CARS);
    if (w && w.len < dicht(q.x, q.z, x, z) * 2.3 + 160) return { x: p.x, z: p.z, len: w.len, naam: `${q.s} ${q.n}` };
  }
  return { x, z, len: 0, naam: 'hier om de hoek' };
};

// ----- Taxi Gein: drie klanten met een wens
const WENS = {
  vis: {
    n: 'Een mevrouw met een vissenkom',
    fig: 'fa09',
    act: 'drink',
    hoi: a => `Naar ${a}. Bubbels mag op het dak, binnen wordt hij wagenziek. Rustig aan!`,
    start: k => {
      k.w = 100;
      k.zei = 0;
    },
    rij(k, dt, m) {
      if (m.g > 3.1) {
        k.w = max(0, k.w - (m.g - 3.1) * dt * 7);
        if ((k.klots = (k.klots || 0) - dt) < 0) {
          k.klots = 0.5;
          sfx.klots?.(clamp(m.g / 9, 0.3, 1));
        }
      }
      const n = k.w < 25 ? 3 : k.w < 50 ? 2 : k.w < 78 ? 1 : 0;
      if (n > k.zei) {
        k.zei = n;
        say(
          m.c,
          ['', 'Dat was een golf! In een kom!', 'Dat was zijn zwembad!', 'Hij kijkt nu heel droog uit zijn ogen'][n],
          3
        );
      }
    },
    bots(k, v) {
      k.w = max(0, k.w - v * 3.2);
      sfx.klots?.(1);
    },
    hud: k => `Water in de kom: ${Math.round(k.w)}%`,
    fooi: k => clamp((k.w - 15) / 75, 0, 1),
    uit: k =>
      k.w > 82
        ? 'Bubbels heeft niets gemerkt. Dat is bij Bubbels geen compliment'
        : k.w > 35
          ? 'Er zit nog een bodempje in. Net als bij mij op maandag'
          : 'Bubbels is vanaf vandaag een landdier',
  },
  jarig: {
    n: 'Een jarige met een ballon',
    fig: 'ma02',
    act: 'zwaai',
    hoi: a => `Naar ${a}! Maar ik ben jarig, dus eerst drie keer helemaal rond. Rotonde, parkeerplaats, mij best`,
    start: k => {
      k.r = 0;
      k.som = 0;
      k.zei = 0;
    },
    rij(k, dt, m) {
      k.som += m.dh;
      k.r = max(k.r, abs(k.som) / 6.283);
      const n = min(3, k.r | 0);
      if (n > k.zei) {
        k.zei = n;
        sfx.ok();
        say(
          m.c,
          ['', 'WIEEE! Nog twee!', 'Ik zie drie wegen. Neem de middelste!', 'Hoera! Nu naar huis. Welk huis dan ook'][
            n
          ],
          3
        );
      }
    },
    hud: k => `Rondjes: ${min(3, k.r).toFixed(1).replace('.', ',')} van 3`,
    fooi: k => clamp(k.r / 3, 0, 1),
    uit: k =>
      k.r >= 3
        ? 'Beste verjaardag ooit! Waar is de stoep? Allebei?'
        : 'Geen drie rondjes. Volgend jaar neem ik de draaimolen',
  },
  groet: {
    n: 'Een verlegen man',
    fig: 'ma08',
    act: 'app',
    hoi: a => `Naar ${a}. Ik ken hier iedereen, maar ik ben verlegen. Wilt u voor mij toeteren? Vijf mensen is genoeg`,
    start: k => {
      k.r = 0;
      k.wie = new Set();
    },
    toet(k, c) {
      const h = [...people, ...seated]
        .filter(p => !k.wie.has(p) && dicht(p.x, p.z) < 24)
        .sort((a, b) => dicht(a.x, a.z) - dicht(b.x, b.z))[0];
      if (!h) {
        say(c, 'Hier loopt niemand. Heerlijk eigenlijk', 2.4);
        return;
      }
      k.wie.add(h);
      k.r++;
      gebaar(h, 'zwaai');
      say(h, pick(['Hé! Wie was dat?', 'Hallo taxi!', 'Ken ik u?', 'Dag buurman!', 'Rustig, ik loop al!']), 2.6);
      if (k.r === 2) straks(1.4, () => say(c, 'Niet terugkijken! Hij kijkt!', 2.4));
      if (k.r === 5)
        straks(1.2, () => {
          sfx.ok();
          say(c, 'Vijf! Dat scheelt een heel jaar praten', 3);
        });
    },
    hud: k => `Gegroet: ${min(5, k.r)} van 5 (toeter met H)`,
    fooi: k => clamp(k.r / 5, 0, 1),
    uit: k =>
      k.r >= 5
        ? 'Zo, het hele jaar weer bijgepraat. Dag! Niet zwaaien'
        : 'Nu denken ze dat ik arrogant ben. Ook goed, dan groeten ze niet',
  },
  haast: {
    n: 'Een bruidegom met haast',
    fig: 'mb04',
    act: 'boos',
    hoi: a => `RIJDEN! Naar ${a}! Ik trouw over een paar minuten!`,
    start: k => {
      k.T = k.tijd = 24 + k.len / 8.5;
    },
    rij(k, dt, m) {
      const o = k.tijd;
      k.tijd -= dt;
      if (o > 0 && k.tijd <= 0) say(m.c, 'Nu staat ze er alleen voor! Letterlijk!', 3);
      else if ((k.pr = (k.pr ?? 7) - dt) < 0) {
        k.pr = 11;
        say(
          m.c,
          pick([
            'Harder! Ik heb al ja gezegd tegen de file!',
            'Links! Rechts! Het is een huwelijk, geen begrafenis!',
            'Heeft u een strikje? De mijne zit al vast aan de deur',
          ]),
          3
        );
      }
    },
    hud: () => 'Nog even tot het ja-woord',
    fooi: k => clamp(0.3 + (k.tijd / k.T) * 1.6, 0, 1),
    uit: k =>
      k.tijd > 0
        ? 'Gehaald! Even de kaart pakken… o. Het is pas volgend jaar'
        : 'Te laat! Wacht, op de kaart staat volgend jaar. Dan ben ik juist vroeg',
    einde() {
      sfx.klok?.(1);
    },
  },
};
const deur = (c, s) => naar(c, -0.55, s * 1.28),
  ballon = { on: 0 },
  kom = { on: 0 },
  blik = [],
  dakbord = {};
{
  const st = 'Taxi Gein';
  KLUS.push({
    id: 'taxi',
    n: st,
    x: 33,
    z: 111,
    knop: 'Taxi Gein: de dienst overnemen',
    wat: 'Drie klanten, drie rare wensen. De fooi hangt af van hoe je rijdt. De taxi staat klaar op de weg achter Theater DE KOM.',
    stand: () => (SK().taxi ? `Beste dienst: € ${SK().taxi}` : 'Nog niet gereden'),
    begin(j) {
      const p = nearest(33, 111, RIJ_, 50) || { x: 33, z: 111, h: 0 };
      if (j.q.auto) cars.del(j.q.auto);
      const c =
        (j.c =
        j.q.auto =
          makeCar({
            type: 'prius',
            kit: 'taxi',
            col: [0.03, 0.03, 0.035],
            x: p.x,
            z: p.z,
            h: p.h,
            y: ground(p.x, p.z).h,
            home: false,
          }));
      cars.add(c);
      if (pl.mode !== 'walk') leave(true);
      enterCar(c);
      c.y = ground(c.x, c.z).h;
      const W = ['vis', 'jarig', 'groet'];
      W.splice(matchMedia('(any-pointer: fine)').matches ? (Math.random() * 3) | 0 : 2, 1);
      /* zonder toetsen geen toeter */ if (j.q.wens) W.splice(0, 9, ...j.q.wens);
      else W.push('haast');
      j.W = W;
      j.eur = j.fooi = 0;
      j.n = 0;
      j.m = { c, g: 0, dh: 0 };
      j.uit = [];
      this.klant(j);
      big('Taxi Gein', 'Drie klanten. De klant is koning, jij bent de koets');
      ui.toast('Rijd naar de klant en stop ernaast. Goed rijden is meer fooi');
    },
    klant(j) {
      const w = WENS[j.W[j.n]],
        a = adres(j.c.x, j.c.z, j.n ? 90 : 60, j.n ? 330 : 260),
        k = (j.w = {
          q: w,
          a,
          f: 0,
          s: null,
          p: { ...outfit(), fig: w.fig, x: a.x, z: a.z, y: undefined, h: 0, ph: 0, v: 0, pose: 2, act: w.act },
        });
      setWay({ x: a.x, z: a.z });
      j.f = 0;
      return k;
    },
    stap(j, dt, T_) {
      const c = j.c,
        k = j.w,
        p = k.p,
        m = j.m,
        w = k.q,
        ink = pl.mode === 'car' && pl.car === c;
      if (cls(c.x, c.z) === 17 && ground(c.x, c.z, c.y + 1).c === 17) {
        stopJob('Een taxi is geen boot. De klant zwemt verder, de dienst is voorbij');
        return;
      }
      for (const u of j.uit) {
        u.t += dt;
        loopt(u, dt);
        if (!u.naar && u.t < 9) kijkNaar(u, c.x, c.z, dt);
      }
      if (!ink) {
        T_.push([c.x, c.z, 2.2, 0.8]);
        if (game.way?.x !== c.x || game.way?.z !== c.z) setWay({ x: c.x, z: c.z });
        j.weg = 1;
        return;
      }
      if (j.weg) {
        j.weg = 0;
        const d = k.f < 2 ? k.a : k.b;
        setWay({ x: d.x, z: d.z });
      }
      m.dh = angDiff(m.oh ?? pl.h, pl.h);
      const acc = (pl.v - (m.ov ?? pl.v)) / dt,
        lat = (pl.v * m.dh) / dt;
      m.oh = pl.h;
      m.ov = pl.v;
      m.g = lerp(m.g, min(14, hypot(acc, lat)), min(1, dt * 6));
      const v = abs(pl.v);
      if (k.f < 2) {
        // klant staat aan de weg, zwaait en loopt naar de deur
        const d = dicht(k.a.x, k.a.z);
        if (!k.s && d < 150) {
          k.s = plekje(k.a.x, k.a.z, 11, 0.4, G_);
          p.x = k.s[0];
          p.z = k.s[1];
          p.y = undefined;
        }
        T_.push([k.a.x, k.a.z, 3.4, 1]);
        if (!k.s) return;
        loopt(p, dt);
        if (!p.naar) kijkNaar(p, c.x, c.z, dt);
        if (k.f === 0) p.act = d < 45 && w.act !== 'drink' ? 'zwaai' : w.act;
        const dp = dicht(p.x, p.z);
        if (k.f === 0 && dp < 13 && v < 0.7) {
          k.f = 1;
          k.zij = sign((p.x - c.x) * sin(c.h) + (p.z - c.z) * cos(c.h)) || 1;
          p.sp = 2.1;
        }
        if (k.f === 1) {
          if (dp > 17) {
            k.f = 0;
            p.naar = k.s;
            say(p, 'Hé! Mét mij erin, graag!', 2.6);
            return;
          }
          p.naar = deur(c, k.zij);
          p.dan = null;
          if (dicht(p.x, p.z, ...p.naar) < 0.3) {
            sfx.door();
            k.f = 2;
            k.b = adres(c.x, c.z, 200, 520);
            if (j.W[j.n] === 'haast') {
              const K = [
                  [-361, 122, 'de Emmaüskerk'],
                  [604, -1118, 'de Dorpskerk van Jutphaas'],
                  [747, -1321, 'de Nikolaaskerk'],
                ]
                  .map(q => [dicht(q[0], q[1], c.x, c.z), ...q])
                  .filter(q => q[0] > 260)
                  .sort((a, b) => a[0] - b[0])[0],
                q = K && nearest(K[1], K[2], RIJ_, 90),
                r = q && navigate(c.x, c.z, q.x, q.z, CARS);
              if (r && K[0] < 1500) k.b = { x: q.x, z: q.z, len: r.len, naam: K[3] };
            }
            k.len = k.b.len;
            w.start(k);
            setWay({ x: k.b.x, z: k.b.z });
            say(c, w.hoi(k.b.naam), 6.5);
          }
        }
        return;
      }
      if (k.f === 3) return;
      T_.push([k.b.x, k.b.z, 3.8, 1]);
      w.rij?.(k, dt, m);
      if (klonk > (k.kl ?? G.time)) w.toet?.(k, c);
      k.kl = max(klonk, k.kl ?? G.time);
      if (dicht(k.b.x, k.b.z) < 8 && v < 0.8) {
        k.f = 3;
        const f = w.fooi(k),
          rit = 5 + Math.round(k.len / 150),
          tip = Math.round(f * 8);
        j.eur += rit + tip;
        j.fooi += tip;
        const s = plekje(k.b.x, k.b.z, 12, 0.4, G_),
          z = sign((s[0] - c.x) * sin(c.h) + (s[1] - c.z) * cos(c.h)) || 1,
          D_ = deur(c, z),
          u = { ...p, mn: null, x: D_[0], z: D_[1], y: c.y, h: c.h, naar: s, sp: 1.7, t: 0, act: 'zwaai' };
        delete u.mn;
        j.uit.push(u);
        sfx.door();
        w.einde?.();
        straks(0.7, () => say(u, w.uit(k), 5.5));
        ui.toast(`Rit € ${rit}, fooi € ${tip}${tip > 6 ? '. Royaal!' : tip < 2 ? '. Dat was het wisselgeld' : ''}`);
        sfx.kassa?.(1);
        if (++j.n >= j.W.length) {
          j.score = j.eur;
          const e = j.eur,
            fo = j.fooi;
          this.na = j.uit;
          klaar(j, e, 'Dienst klaar', `€ ${e} verdiend, waarvan € ${fo} fooi`);
          straks(4, () =>
            ui.toast(
              fo > 18
                ? 'Vijf sterren op Taxi Gein. Eén klant noemde je zelfs bijna op tijd'
                : fo > 9
                  ? 'Drie sterren. De auto rook wel lekker, schrijft een klant'
                  : 'Eén ster. En die was voor de stoelverwarming'
            )
          );
        } else
          straks(3, () => {
            if (klusNu === j) {
              this.klant(j);
              ui.toast(`Volgende klant: ${j.w.q.n.toLowerCase()}`);
            }
          });
      }
    },
    hud(j) {
      const k = j.w,
        m = `klant ${min(j.n + 1, j.W.length)} van ${j.W.length}`;
      if (pl.car !== j.c) return { t: `Taxi Gein, ${m}`, d: 'Stap weer in je taxi', s: '', dist: dicht(j.c.x, j.c.z) };
      if (k.f === 0) return { t: `Taxi Gein, ${m}`, d: k.q.n, s: `€ ${j.eur}`, dist: dicht(k.a.x, k.a.z) };
      if (k.f === 1) return { t: `Taxi Gein, ${m}`, d: 'Even stilstaan, de klant stapt in', s: `€ ${j.eur}` };
      if (k.f === 3) return { t: `Taxi Gein, ${m}`, d: 'Betaald. Even de stoel schoonvegen', s: `€ ${j.eur}` };
      const h = { t: `Taxi Gein, ${m}`, d: k.q.hud(k), dist: dicht(k.b.x, k.b.z) };
      if (k.tijd !== undefined) {
        h.time = max(0, k.tijd);
        h.low = k.tijd < 15;
      } else h.s = `€ ${j.eur}`;
      return h;
    },
    eind(j) {
      this.na = j.uit;
      const p = j.w?.p;
      if (p && j.w.f === 2 && pl.car) {
        const [x, z] = deur(j.c, 1);
        this.na.push({
          ...p,
          mn: undefined,
          x,
          z,
          y: j.c.y,
          naar: plekje(x, z, 9, 0.4, G_),
          sp: 1.7,
          t: 0,
          act: 'boos',
        });
      }
    },
    /** klanten en hun spullen tekenen */ teken(put, dt) {
      if (!ballon.g || !kom.v || blik.length < 4) return;
      const j = klusNu?.id === 'taxi' ? klusNu : null;
      ballon.g.visible = kom.g.visible = false;
      for (const b of blik) b.visible = false;
      const au = this.auto;
      if ((dakbord.g.visible = !!au && !inside.on && dicht(au.x, au.z, G.eye.x, G.eye.z) < 130)) {
        dakbord.g.position.set(au.x, au.y, au.z);
        dakbord.g.rotation.set(au.roll || 0, au.h, au.pitch || 0);
      }
      const uit = j ? j.uit : this.na || [];
      for (let i = uit.length - 1; i >= 0; i--) {
        const u = uit[i];
        if (!j) {
          u.t += dt;
          loopt(u, dt);
        }
        if (u.t > 25 && !opBeeld(u.x, u.y + 1, u.z)) uit.splice(i, 1);
        else mensNu(u);
      }
      if (!j) return;
      const k = j.w,
        p = k.p,
        c = j.c,
        w = j.W[j.n] ?? j.W.at(-1),
        M = j.m,
        q = [c.x, c.y, c.z];
      if (k.f < 2 && k.s) mensNu(p);
      if (k.f === 2) {
        const [x, z] = naar(c, -0.66, k.zij * 0.35);
        mensNu(
          Object.assign((k.z ||= { ...p, mn: undefined, act: null }), { x, z, y: c.y - 0.4, h: c.h, pose: 3, v: 0 })
        );
      }
      if (k.f > 2 || (k.f < 2 && !k.s)) return;
      const op_ = (a, b, h) => {
        const [x, z] = naar(c, a, b);
        return [x, c.y + h, z];
      };
      if (w === 'vis') {
        kom.g.visible = true;
        let P = null;
        if (k.f === 2) {
          P = op_(-0.42, 0.2, 1.49);
          kom.g.rotation.set(0, c.h, clamp(-(M.g || 0) * 0.006, -0.05, 0.05));
        } else {
          const a = palm(p, 0, V0),
            b = palm(p, 1, V1);
          if (a && b)
            P = [(a.x + b.x) / 2 + cos(p.h) * 0.12, (a.y + b.y) / 2 - 0.05, (a.z + b.z) / 2 - sin(p.h) * 0.12];
          else kom.g.visible = false;
        }
        if (P) kom.g.position.set(...P);
        const n = k.w === undefined ? 0.8 : clamp(k.w / 100, 0.05, 1) * 0.8;
        kom.w.scale.set(
          sqrt(clamp(1 - (n - 0.5) ** 2 * 2.6, 0.2, 1)),
          1,
          sqrt(clamp(1 - (n - 0.5) ** 2 * 2.6, 0.2, 1))
        );
        kom.w.position.y = 0.02 + n * 0.34;
        kom.w.rotation.set(
          sin(G.time * 7) * 0.05 * min(2, M.g || 0.3),
          0,
          cos(G.time * 6.1) * 0.05 * min(2, M.g || 0.3)
        );
        kom.v.position.set(cos(G.time * 1.3) * 0.08, 0.06 + n * 0.16, sin(G.time * 1.3) * 0.08);
        kom.v.rotation.set(n < 0.18 ? 1.5 : 0, -G.time * 1.3 - PI / 2, 0.1 * sin(G.time * 3));
      }
      if (w === 'jarig') {
        ballon.g.visible = true;
        let A = null;
        if (k.f === 2) A = op_(-0.75, 0.86, 1.12);
        else {
          const b = palm(p, 1, V1);
          if (b) A = [b.x, b.y, b.z];
          else ballon.g.visible = false;
        }
        if (A) {
          ballon.g.position.set(...A);
          const v = k.f === 2 ? pl.v : 0,
            hoek = clamp(v * 0.075, -1.15, 1.15),
            L = 1.05;
          ballon.sx = lerp(ballon.sx ?? 0, sin(hoek), 0.12);
          const bx = -ballon.sx * cos(c.h) * L + 0.05 * sin(G.time * 1.7),
            bz = ballon.sx * sin(c.h) * L + 0.05 * cos(G.time * 1.3),
            by = sqrt(max(0.05, L * L - ballon.sx ** 2 * L * L));
          ballon.b.position.set(bx, by, bz);
          V0.set(bx, by, bz);
          ballon.t.scale.y = V0.length();
          ballon.t.quaternion.setFromUnitVectors(V1.set(0, 1, 0), V0.normalize());
          ballon.b.quaternion.copy(ballon.t.quaternion);
        }
      }
      if (w === 'haast' && k.f === 2)
        blik.forEach((b, i) => {
          b.visible = true;
          const l = 1.0 + i * 0.34,
            sl = min(1, abs(pl.v) / 4),
            [x, z] = naar(c, -2.3 - l, (i % 2 ? 0.3 : -0.3) + 0.22 * sin(G.time * (3 + i) + i * 2) * sl);
          b.position.set(x, ground(x, z, c.y + 1).h + 0.05 + 0.07 * sl * abs(sin(G.time * (11 + i * 2.3) + i)), z);
          b.rotation.set(0, c.h + PI / 2 + sin(G.time * 5 + i) * 0.6 * sl, PI / 2 + sin(G.time * 13 + i) * 0.3 * sl);
          if (sl > 0.3 && Math.random() < dt * 5) sfx.blikje?.(sl);
        });
    },
  });
}

// ----- ganzen drijven: rustig lopen, dan lopen zij ook
{
  const M = { x: 341.5, z: 385.5 },
    N = 8,
    L = [];
  let man = null,
    bus = null,
    rust = 0,
    plaats = null;
  const NAAM = ['Gerda', 'Toos', 'Wim', 'Bep', 'Sjaan', 'Koos', 'Truus', 'Henk'];
  const nieuw = i => {
    const a = (i / N) * 6.28 + Math.random(),
      r = 1 + Math.random() * 2.6;
    return {
      i,
      x: M.x + cos(a) * r * 0.9,
      z: M.z + sin(a) * r * 1.5,
      y: 0,
      h: Math.random() * 6,
      v: 0,
      ph: Math.random() * 6,
      st: 'loop',
      schrik: 0,
      wg: 0,
    };
  };
  const Q = {
    id: 'gans',
    n: 'Ganzen drijven',
    x: 350.5,
    z: 379,
    knop: 'Ganzen drijven: acht ganzen van de weg jagen',
    wat: 'Een koppel ganzen houdt de weg Oudegein bezet. Drijf ze naar het water. Wie rent, ziet ze vliegen.',
    stand: () => (SK().gans ? `Beste koppel: ${SK().gans} van 8` : 'De bus wacht nog'),
    L,
    begin(j) {
      doek(() => {
        L.forEach((g, i) => Object.assign(g, nieuw(i)));
        if (!bus) {
          const p = nearest(331.5, 369.5, RIJ_, 14);
          if (p) {
            const h = cos(p.h) * (M.x - p.x) - sin(p.h) * (M.z - p.z) > 0 ? p.h : p.h + PI;
            bus = makeCar({ type: 'bus', x: p.x, z: p.z, h, y: ground(p.x, p.z).h, home: false });
            bus.nood = 1;
            cars.add(bus);
          }
        }
      });
      j.weg = 0;
      j.zij = 0;
      j.zeg = 6;
      big('Ganzen drijven', 'Acht ganzen, één weg, nul begrip');
      ui.toast('Loop er rustig achteraan, dan lopen ze voor je uit. Rennen of toeteren? Dan vliegen ze');
      straks(3.5, () => bus && say(bus, 'Vertraging door ganzen. Het staat gewoon in de app', 4));
    },
    stap(j, dt, T_) {
      let nat = 0,
        weg = 0,
        mx = 0,
        mz = 0,
        n = 0;
      for (const g of L) {
        if (g.st === 'water') nat++;
        else if (g.st === 'weg' || (g.st === 'vlieg' && g.voor)) weg++;
        else {
          mx += g.x;
          mz += g.z;
          n++;
        }
      }
      j.nat = nat;
      j.kwijt = weg;
      if (n) {
        mx /= n;
        mz /= n;
        j.d = dicht(mx, mz);
        if (j.d > 130) {
          stopJob('De ganzen zijn je uit het oog verloren. Ze staan weer op de weg');
          return;
        }
      }
      T_.push([361.8, 393, 3.2, 0.9]);
      if (klonk > (j.kl ?? G.time)) for (const g of L) if (dicht(g.x, g.z) < 14) g.schrik = 9;
      j.kl = max(klonk, j.kl ?? G.time);
      if ((j.zeg -= dt) < 0) {
        j.zeg = 8 + Math.random() * 6;
        const g = pick(L.filter(g => g.st === 'loop'));
        Math.random() < 0.3 && bus
          ? say(
              bus,
              pick(['Ik mis zo mijn pauze', 'Rijdt u door? Nee, u niet. Die gans', 'Instappen kan, vertrekken niet']),
              3.4
            )
          : g &&
            say(
              g,
              pick(['Gak', `Gak (${NAAM[g.i]} heeft voorrang)`, 'Gak gak? Gak', 'Gak. Dit is een zebrapad, vindt zij']),
              2.6
            );
      }
      if (!n) {
        const e = nat * 4 + (nat === N ? 12 : 0);
        j.score = nat;
        rust = 75;
        const g = L.find(g => g.st === 'water');
        klaar(
          j,
          e,
          nat === N ? 'Alle acht te water!' : `${nat} van de 8`,
          nat === N ? `€ ${e} en een nat koppel` : `€ ${e}. De rest zit nu op het stadhuis`
        );
        if (bus) straks(2.4, () => say(bus, 'Weg vrij? Mooi. Dan heb ik nu pauze', 4.5));
        if (g)
          straks(6.5, () => {
            g.st = 'terug';
            say(g, 'Gak!', 2);
            ui.toast(`${NAAM[g.i]} loopt alweer terug. Dat is morgen pas jouw probleem`);
          });
      }
    },
    hud: j => ({
      t: 'Ganzen drijven',
      d: `In het water: ${j.nat || 0} van 8`,
      s: j.kwijt ? `Ontsnapt: ${j.kwijt}` : '',
    }),
    eind() {
      if (rust <= 0) rust = 6;
    },
  };
  KLUS.push(Q);
  const stapG = (g, dt, werk) => {
    const dx = g.x - pl.x,
      dz = g.z - pl.z,
      d = hypot(dx, dz) || 1,
      vp = pl.mode === 'car' ? abs(pl.v) : hypot(pl.vx, pl.vz) || abs(pl.v);
    g.ph += dt * (1 + g.v * 3);
    if (g.st === 'vlieg') {
      g.t += dt;
      const k = min(1, g.t / g.T);
      g.x = lerp(g.x0, g.x1, k);
      g.z = lerp(g.z0, g.z1, k);
      const y1 = ground(g.x1, g.z1).h;
      g.y = lerp(g.y0, y1, k) + sin(k * PI) * 3.4;
      g.h += angDiff(g.h, Math.atan2(-(g.z1 - g.z0), g.x1 - g.x0)) * min(1, dt * 5);
      g.ph += dt * 9;
      if (k >= 1) {
        g.st = g.voor && werk ? 'weg' : 'loop';
        if (cls(g.x, g.z) === 17) g.st = 'water';
        g.v = 0;
      }
      return;
    }
    if (g.st === 'water') {
      const [cx, cz] = (g.doel ||= [g.x + (g.x > M.x ? 1.4 : -1.4), g.z + (Math.random() - 0.5) * 3]);
      g.v = 0.35;
      const h = Math.atan2(-(cz + 9 * sin(G.time * 0.07 + g.i) - g.z), cx - g.x),
        X = g.x + cos(g.h) * g.v * dt,
        Z = g.z - sin(g.h) * g.v * dt;
      g.h += angDiff(g.h, h) * min(1, dt * 1.5);
      if (cls(X, Z) === 17) {
        g.x = X;
        g.z = Z;
      } else g.h += dt * 2;
      g.y = ground(g.x, g.z).h - 0.13;
      return;
    }
    let vx = 0,
      vz = 0;
    const R = 6.4 + min(5, vp) * 0.5;
    if (g.st === 'terug') {
      const a = M.x - g.x,
        b = M.z - g.z,
        l = hypot(a, b);
      if (l > 2) {
        vx = (a / l) * 1.1;
        vz = (b / l) * 1.1;
      }
    }
    if (d < R) {
      const k = 2.5 * (1 - d / R) + 0.35;
      vx += (dx / d) * k;
      vz += (dz / d) * k;
      if (d < 1.5 || (vp > 3.4 && d < 5.5)) g.schrik += dt * (vp > 3.4 ? 2.6 : 1.5);
      else g.schrik = max(0, g.schrik - dt);
    } else g.schrik = max(0, g.schrik - dt * 0.5);
    let nx = 0,
      nz = 0,
      n = 0;
    for (const o of L)
      if (o !== g && (o.st === 'loop' || o.st === 'terug')) {
        const a = o.x - g.x,
          b = o.z - g.z,
          l = hypot(a, b) || 0.01;
        if (l < 0.95) {
          vx -= (a / l) * (0.95 - l) * 2.4;
          vz -= (b / l) * (0.95 - l) * 2.4;
        }
        if (l < 15) {
          nx += a;
          nz += b;
          n++;
        }
      }
    if (n) {
      nx /= n;
      nz /= n;
      const l = hypot(nx, nz);
      if (l > 1.6) {
        vx += (nx / l) * 0.42;
        vz += (nz / l) * 0.42;
      }
    }
    if (g.st === 'loop' && d > R) {
      const a = M.x - g.x,
        b = M.z - g.z,
        l = hypot(a, b);
      if (l > 3) {
        vx += (a / l) * 0.3;
        vz += (b / l) * 0.3;
      }
    }
    for (const c of moving)
      if (!werk) {
        const a = g.x - c.x,
          b = g.z - c.z,
          l = hypot(a, b);
        if (l < 8) {
          vx += (a / l) * 2.2;
          vz += (b / l) * 2.2;
        }
      }
    for (const t of trams) for (const m of t.m) if (t.v > 1 && dicht(g.x, g.z, m.x, m.z) < 6) g.schrik = 9;
    vx += 0.28 * sin(G.time * 0.31 + g.i * 2.1);
    vz += 0.28 * cos(G.time * 0.27 + g.i * 3.3);
    if (d > 30 && !werk) {
      vx *= 0.5;
      vz *= 0.5;
    }
    if (g.schrik > 0.55) {
      const f = d < 14 ? [dx / d, dz / d] : [cos(g.h), -sin(g.h)],
        l = 15 + Math.random() * 8,
        a = (Math.random() - 0.5) * 0.9,
        X = g.x + (f[0] * cos(a) - f[1] * sin(a)) * l,
        Z = g.z + (f[0] * sin(a) + f[1] * cos(a)) * l;
      Object.assign(g, {
        st: 'vlieg',
        t: 0,
        T: l / 7.5,
        x0: g.x,
        z0: g.z,
        y0: g.y,
        x1: X,
        z1: Z,
        voor: g.wg,
        schrik: 0,
      });
      if (g.voor && werk) {
        g.x1 = g.x + f[0] * 90;
        g.z1 = g.z + f[1] * 90;
        g.T = 11;
      }
      g.wg = werk ? 1 : 0;
      sfx.flap?.();
      sfx.gak?.();
      if (werk)
        ui.toast(
          g.voor
            ? `${NAAM[g.i]} is ontsnapt en komt vandaag niet meer terug`
            : `${NAAM[g.i]} schrok zich een veer. Nog een keer en ze is weg`
        );
      return;
    }
    const s = hypot(vx, vz),
      w = s < 0.12 ? 0 : min(2.6, s);
    g.v = lerp(g.v, w, min(1, dt * 4));
    if (g.v > 0.1) g.h += angDiff(g.h, Math.atan2(-vz, vx)) * min(1, dt * 5);
    const p = { x: g.x + cos(g.h) * g.v * dt, z: g.z - sin(g.h) * g.v * dt };
    collide(p, 0.25, g.y, 0.6);
    g.x = p.x;
    g.z = p.z;
    g.y = ground(g.x, g.z, g.y + 0.6).h;
    if (g.st === 'loop' && cls(g.x, g.z) === 17) {
      g.st = 'water';
      g.doel = null;
      splash(g.x, g.y, g.z, 9);
      sfx.plop?.();
      if (werk) {
        const k = L.filter(g => g.st === 'water').length;
        sfx.ok();
        if (k === 1) ui.toast('Eentje te water. Nog zeven');
      }
    }
  };
  Q.bouw = () => {
    for (let i = 0; i < N; i++) {
      const g = nieuw(i);
      L.push(g);
      const niks = () => {};
      geese.unshift(
        Object.defineProperties(
          {},
          {
            x: { get: () => g.x, set: niks },
            z: { get: () => g.z, set: niks },
            y: { get: () => (plaats ? (g.st === 'water' ? g.y - 0.05 : g.y) : undefined), set: niks },
            h: { get: () => g.h, set: niks },
            ph: { get: () => g.ph, set: niks },
            mad: { get: () => (g.st === 'vlieg' ? 1 : 0), set: niks },
            hx: { value: 1e6 },
            hz: { value: 1e6 },
          }
        )
      );
    }
    grap(M.x, M.z, 210, function* (q) {
      yield;
      plaats = plekje(Q.x, Q.z, 8, 0.8, [10, 5]);
      Q.x = plaats[0];
      Q.z = plaats[1];
      const [x, z] = plekje(Q.x + 1.7, Q.z - 1.2, 6, 0.5, [10, 5]),
        y = ground(x, z).h;
      man = mens({
        x,
        z,
        y,
        h: Math.atan2(-(M.z - z), M.x - x),
        fig: 'mbouw',
        act: 'schouders',
        L: [
          'Ze luisteren niet naar mij. Ik ben van de gemeente',
          'Vorig jaar waren het er zes. Ze hebben overlegd',
          'Ik heb een formulier. Zij hebben snavels',
        ],
      });
      for (const g of L) g.y = ground(g.x, g.z).h;
      q.stap = (dt, d) => {
        const w = klusNu?.id === 'gans';
        if (!w && rust > 0 && (d > 170 || (rust -= dt) <= 0)) {
          if (d > 60 || !L.some(g => opBeeld(g.x, g.y + 0.4, g.z))) {
            rust = 0;
            L.forEach((g, i) => {
              Object.assign(g, nieuw(i));
              g.y = ground(g.x, g.z).h;
            });
          } else rust = 5;
        }
        for (const g of L)
          if (g.st !== 'weg') stapG(g, dt, w);
          else g.y = -99;
        if (bus && !w && (d > 120 || (rust <= 0 && d > 55)) && !opBeeld(bus.x, bus.y + 1.5, bus.z, 6)) {
          cars.del(bus);
          bus = null;
        }
        if (w)
          for (const c of moving) {
            for (const g of L)
              if (g.st === 'loop') {
                const a = g.x - c.x,
                  b = g.z - c.z,
                  u = a * cos(c.h) - b * sin(c.h),
                  l = abs(a * sin(c.h) + b * cos(c.h));
                if (u > 0 && u < 22 && l < 3.5) {
                  c.look = 0.25;
                  c.gap = max(0, u - 6);
                  c.wait = 0;
                }
              }
          }
      };
    });
  };
}

// ----- het mysterie van de verdwenen G: grote letters op het Stadsplein, NIEUWE EIN
{
  const P0 = { x: 34.5, z: 49.6, h: Math.atan2(0.956, 0.294) },
    HL = 1.55,
    DK = 0.34,
    SP = 0.36;
  let g0 = null,
    G_G = null,
    gG = null,
    gN = null,
    gB = null,
    los_ = null,
    spelT = 0,
    valT = -1,
    getuige = null;
  const vormen = {
      I: w => [
        [0, 0],
        [w, 0],
        [w, HL],
        [0, HL],
      ],
      N: w => [
        [0, 0],
        [SP, 0],
        [SP, 0.9],
        [w - SP, 0],
        [w, 0],
        [w, HL],
        [w - SP, HL],
        [w - SP, 0.65],
        [SP, HL],
        [0, HL],
      ],
      E: w => [
        [0, 0],
        [w, 0],
        [w, SP * 0.92],
        [SP, SP * 0.92],
        [SP, HL / 2 - 0.155],
        [w - 0.12, HL / 2 - 0.155],
        [w - 0.12, HL / 2 + 0.155],
        [SP, HL / 2 + 0.155],
        [SP, HL - SP * 0.92],
        [w, HL - SP * 0.92],
        [w, HL],
        [0, HL],
      ],
      W: w => [
        [0, HL],
        [SP, HL],
        [0.545, 0.66],
        [w / 2 - 0.17, HL * 0.9],
        [w / 2 + 0.17, HL * 0.9],
        [w - 0.545, 0.66],
        [w - SP, HL],
        [w, HL],
        [w - 0.34, 0],
        [w - 0.69, 0],
        [w / 2, 0.8],
        [0.69, 0],
        [0.34, 0],
      ],
    },
    B_ = { N: 1.2, I: SP, E: 0.96, U: 1.16, W: 1.78, G: 1.3 };
  const letter = l => {
    const w = B_[l],
      s = new T.Shape();
    if (l === 'U') {
      const r = w / 2,
        q = r - SP;
      s.moveTo(0, HL);
      s.lineTo(0, r);
      s.absarc(r, r, r, PI, 2 * PI, false);
      s.lineTo(w, HL);
      s.lineTo(w - SP, HL);
      s.lineTo(w - SP, r);
      s.absarc(r, r, q, 0, -PI, true);
      s.lineTo(SP, HL);
    } else if (l === 'G') {
      const cx = w / 2,
        cy = HL / 2,
        a = 0.7;
      s.moveTo(cx + cos(a) * cx, cy + sin(a) * cy);
      s.absellipse(cx, cy, cx, cy, a, 2 * PI, false, 0);
      s.lineTo(w, cy + 0.1);
      s.lineTo(w * 0.5, cy + 0.1);
      s.lineTo(w * 0.5, cy - 0.2);
      s.lineTo(w - SP * 1.02, cy - 0.2);
      s.absellipse(cx, cy, cx - SP, cy - SP, -0.42, a + 0.06, true, 0);
    } else vormen[l](w).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const e = new T.ExtrudeGeometry(s, {
      depth: DK - 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.028,
      bevelOffset: -0.028,
      bevelSegments: 4,
      curveSegments: 26,
    });
    return e.translate(-w / 2, 0, -DK / 2 + 0.03).rotateY(PI / 2);
  };
  const kleurL = (b, n0) => {
    for (let i = n0; i < b.p.length / 3; i++) {
      const f = clamp((abs(b.n[i * 3]) - 0.55) * 4, 0, 1),
        k = f;
      const A = [0.012, 0.085, 0.3],
        W = [0.8, 0.8, 0.77];
      for (let j = 0; j < 3; j++) b.c[i * 3 + j] = lerp(A[j], W[j], k);
    }
    return b;
  };
  const zetL = (b, l, z) => {
    const n = b.p.length / 3;
    b.mat(0.22).at(0, 0, z).add(letter(l));
    kleurL(b, n);
  };
  const Q = {
    id: 'g',
    n: 'De verdwenen G',
    x: 0,
    z: 0,
    knop: 'Het mysterie van de verdwenen G',
    wat: 'Op het Stadsplein staat NIEUWE EIN. Iemand heeft de G meegenomen. Zoek de sporen, volg de toon en breng hem terug.',
    stand: () => (SK().g ? `${SK().g} keer opgelost` : 'Onopgelost'),
    get letters() {
      return { gG, gN, G_G, spelT, valT };
    },
    begin(j) {
      j.sp = [0, 0, 0];
      j.toon = 0;
      gG.visible = false;
      valT = -1;
      gN.rotation.set(0, 0, 0);
      gN.position.set(0, this.y0, gN.position.z);
      this.sporen();
      big('De verdwenen G', 'De stad heet nu Nieuwe Ein. Dat scheelt verf');
      ui.toast(
        SK().g
          ? 'Hij is alwéér weg. Zoek de drie sporen op het plein'
          : 'Iemand heeft de G meegenomen. Zoek drie sporen op het plein'
      );
      setWay(null);
    },
    sporen() {
      const { x, z, h } = P0,
        A = [naar(P0, 2.6, gG.position.z - 0.3), naar(P0, 4.6, -5.9), [getuige.x, getuige.z]];
      this.S = A.map(([a, b]) => ({ x: a, z: b }));
      los_.kras.visible = los_.blad.visible = true;
    },
    stap(j, dt, T_) {
      const E = (r, o, t, f) => {
        if (pl.mode !== 'tram' && dicht(o.x, o.z) < r && !(j.wacht > G.time))
          j.near = [
            t,
            () => {
              j.wacht = G.time + 1.2;
              f();
            },
          ];
      };
      if (j.f === 0) {
        const TX = [
          ['Krassen in de tegels bekijken', 'Koperen krassen. Iemand met iets zwaars, en met een slechte rug'],
          ['Het blaadje oprapen', 'Bladmuziek: Concert in G. Er staat “te licht!” bij gekrabbeld'],
          ['De getuige aanspreken', ''],
        ];
        this.S.forEach((s, i) => {
          if (j.sp[i]) return;
          T_.push([s.x, s.z, 1.1, 0.7]);
          E(2.3, s, TX[i][0], () => {
            j.sp[i] = 1;
            sfx.ok();
            if (i === 1) los_.blad.visible = false;
            if (i < 2) ui.toast(TX[i][1]);
            else {
              say(pl, 'Heeft u iets gezien?', 1.8);
              straks(1.5, () =>
                say(getuige, 'Een man met een toeter van twee meter. Hij had een G onder zijn arm. Ik dacht: kunst', 6)
              );
            }
            if (j.sp.every(Boolean))
              straks(i === 2 ? 6 : 2.6, () => {
                if (klusNu !== j) return;
                j.f = 1;
                this.naarM();
                ui.toast('Koper, bladmuziek en een toeter van twee meter. Op naar de Bazuinlaan!');
                sfx.win();
              });
          });
        });
      } else if (j.f === 1) {
        T_.push([MUZ.x, MUZ.z + 1.6, 2.2, 0.9]);
        const d = dicht(MUZ.x, MUZ.z);
        if (d < 11 && !j.zag) {
          j.zag = 1;
          ui.toast('Daar staat hij. Tegen de gevel, alsof er niets aan de hand is');
        }
        E(4.5, MUZ, 'Vragen naar de G', () => {
          j.f = 2;
          say(pl, 'Is dat onze G?', 2);
          straks(1.6, () =>
            say(MUZ.p ?? MUZ, 'Ik miste een G! In mijn hele toonladder! Geef me een andere, dan mag je deze terug', 6)
          );
          straks(4.5, () => ui.toast('Hij wil een G horen. Toeter er een voor hem'));
        });
      } else if (j.f === 2) {
        T_.push([MUZ.x, MUZ.z + 1.6, 2.2, 0.9]);
        if (!(j.wacht > G.time))
          E(4.5, MUZ, j.toon ? 'Nog een toon proberen' : 'Een G toeteren', () => {
            j.wacht = 0;
            klonk = G.time;
          });
        if (klonk > (j.kl ?? G.time) && dicht(MUZ.x, MUZ.z) < 22 && !(j.wacht > G.time)) {
          j.wacht = G.time + 2.2;
          const n = ++j.toon;
          sfx.bazuin?.([349.2, 370, 392][min(n, 3) - 1], 0.7, 0.7);
          if (n < 3)
            straks(0.9, () =>
              say(
                MUZ.p ?? MUZ,
                ['Dat is een F. Een beetje een vlakke', 'Fis! Bijna. Iets meer van beneden, uit de knieën'][n - 1],
                3
              )
            );
          else {
            straks(0.9, () => {
              say(MUZ.p ?? MUZ, 'JA! Een G! Hou vast! O nee, hij is alweer weg. Nou ja. Afspraak is afspraak', 5.5);
              if (klusNu !== j) return;
              j.f = 3;
              sfx.win();
              setWay({ x: Q.x, z: Q.z });
              straks(2.6, () => ui.toast('Breng de G naar het Stadsplein. Pas op je rug, het is een hoofdletter'));
            });
          }
        }
        j.kl = max(klonk, j.kl ?? G.time);
      } else if (j.f === 3) {
        const [x, z] = naar(P0, 1.5, gG.position.z);
        T_.push([x, z, 2.2, 0.9]);
        if (dicht(x, z) < 9 && pl.mode !== 'walk' && !j.uit) {
          j.uit = 1;
          ui.toast('Stap uit om de G terug te zetten');
        }
        if (pl.mode === 'walk')
          E(2.8, { x, z }, 'De G terugzetten', () => {
            j.f = 4;
            j.st = 1;
            gG.visible = true;
            sfx.schraap?.();
            this.stand_(1);
            straks(0.6, () => say(getuige, 'Is dat een 6?', 2.6));
            ui.toast('Hij staat op zijn kop. Een 6 met ambitie');
          });
      } else if (j.f === 4) {
        const [x, z] = naar(P0, 1.5, gG.position.z);
        T_.push([x, z, 1.4, 0.5]);
        E(3.6, { x, z }, j.st === 1 ? 'De G omdraaien' : 'Nog eens draaien', () => {
          j.st++;
          sfx.schraap?.();
          this.stand_(j.st);
          if (j.st === 2) ui.toast('Nu staat hij achterstevoren. Vanuit het stadhuis gezien klopt het');
          else {
            j.f = 5;
            SK().g = (SK().g || 0) + 1;
            j.score = SK().g;
            const [a, b] = naar(P0, 0.6, gG.position.z),
              y = g0.position.y;
            for (let i = 0; i < 60; i++)
              puff(
                4,
                a + (Math.random() - 0.5) * 2,
                y + 1.6,
                b + (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 4,
                2 + Math.random() * 2.4,
                (Math.random() - 0.5) * 4,
                0.1,
                3,
                pick([
                  [0.9, 0.1, 0.1],
                  [0.1, 0.3, 0.9],
                  [0.95, 0.8, 0.1],
                  [0.9, 0.9, 0.9],
                ]),
                1
              );
            for (const h of [...people, getuige]) if (dicht(h.x, h.z) < 28) gebaar(h, 'juich');
            sfx.klok?.(0.7);
            klaar(j, 35, 'NIEUWEGEIN', 'Weer helemaal compleet. Op één ding na');
            straks(3.6, () => {
              valT = 0;
              sfx.schraap?.();
            });
          }
        });
      }
    },
    stand_(n) {
      gG.userData.doel = [
        [PI, 0],
        [0, PI],
        [0, 0],
      ][n - 1];
      if (n === 1) {
        gG.rotation.set(PI, 0, 0);
        gG.position.y = this.y0 + HL;
        gG.userData.doel = null;
      }
    },
    naarM() {
      setWay({ x: MUZ.x, z: MUZ.z + 1.5 });
    },
    hud(j) {
      const n = j.sp.reduce((a, b) => a + b, 0),
        t = `De verdwenen G, deel ${j.f === 0 ? 1 : j.f < 3 ? 2 : 3} van 3`;
      return j.f === 0
        ? { t, d: `Zoek sporen op het plein: ${n} van 3` }
        : j.f === 1
          ? { t, d: 'Ga naar de man met de bazuin', dist: dicht(MUZ.x, MUZ.z) }
          : j.f === 2
            ? { t, d: 'Toeter een G voor de muzikant', s: `${j.toon} van 3` }
            : j.f === 3
              ? { t, d: 'Breng de G terug naar het Stadsplein', dist: dicht(Q.x, Q.z) }
              : { t, d: 'Zet de G goed neer' };
    },
    eind(j) {
      if (j.f < 4 && !SK().g) gG.visible = false;
      else if (j.f < 5) {
        gG.visible = !!SK().g;
        gG.userData.doel = null;
        gG.rotation.set(0, 0, 0);
        gG.position.y = this.y0;
      }
      los_.kras.visible = !SK().g;
      los_.blad.visible = false;
    },
    teken() {
      const j = klusNu?.id === 'g' ? klusNu : null;
      G_G.visible = !!j && j.f > 0 && j.f < 4 && !inside.on;
      if (!G_G.visible) return;
      if (j.f < 3) {
        G_G.position.set(MUZ.x - 1.55, MUZ.y + 0.02, MUZ.z - 0.35);
        G_G.rotation.set(0, -1.45, 0.16);
        return;
      }
      if (pl.mode === 'car') {
        const c = pl.car,
          H = TYPES[c.type]?.H || 1.5;
        const [x, z] = naar(c, -0.35 + HL / 2, 0);
        G_G.position.set(x, c.y + H + DK / 2 + 0.03, z);
        G_G.rotation.set(0, c.h, PI / 2);
      } else if (pl.mode === 'bike') {
        const [x, z] = naar(pl, -0.78, 0);
        G_G.position.set(x, pl.y + 0.82, z);
        G_G.rotation.set(0, pl.h + PI / 2, 0);
      } else if (pl.mode === 'walk') {
        const l = sin(G.time * 7) * min(1, hypot(pl.vx, pl.vz) * 0.3),
          [x, z] = naar(pl, -0.42, 0);
        G_G.position.set(x, pl.y + 0.42 + 0.025 * abs(l), z);
        G_G.rotation.set(0.05 * l, pl.h + PI, -0.1);
        G_G.visible = !pl.fp;
      } else G_G.visible = false;
    },
  };
  KLUS.push(Q);
  Q.bouw = () => {
    G_G = new T.Group();
    G_G.visible = false;
    sc.add(G_G);
    {
      const b = new GB();
      zetL(b, 'G', 0);
      gB = b.build();
      G_G.add(vorm(gB));
    }
    {
      const [x, z] = naar(P0, 3.4, 1.1);
      Q.x = x;
      Q.z = z;
    }
    grap(
      P0.x,
      P0.z,
      320,
      function* (q) {
        const y = ground(P0.x, P0.z).h;
        q.g.position.set(0, 0, 0);
        g0 = groep(q.g, P0.x, y, P0.z, P0.h);
        const W = 'NIEUWEGEIN',
          gat = 0.2;
        let len = -gat;
        for (const l of W) len += B_[l] + gat;
        let z = len / 2;
        const b = new GB();
        Q.y0 = 0.24;
        b.col([0.36, 0.355, 0.34])
          .mat(0.85)
          .at(0, 0.12, 0)
          .rbox(0.92, 0.24, len + 0.7, 0.035, 3);
        b.col([0.05, 0.05, 0.055])
          .mat(0.6)
          .at(0, 0.02, 0)
          .rbox(0.86, 0.05, len + 0.62, 0.01, 1);
        yield;
        [...W].forEach((l, i) => {
          const w = B_[l],
            c = z - w / 2;
          z -= w + gat;
          if (l === 'G') {
            gG = op(g0, vorm(gB), 0, Q.y0, c);
            b.mat(0.35, 0.8).col([0.42, 0.3, 0.1]);
            for (const [a, e] of [
              [0.09, 0.35],
              [-0.09, 0.35],
              [0.09, -0.35],
              [-0.09, -0.35],
            ])
              b.at(a, 0.27, c + e).cyl(0.016, 0.016, 0.07, 10);
          } else if (i === 9) {
            const n = new GB();
            zetL(n, 'N', 0);
            gN = op(g0, vorm(n), 0, Q.y0, c);
          } else {
            const n = b.p.length / 3;
            b.mat(0.22).at(0, Q.y0, c).add(letter(l));
            kleurL(b, n);
          }
        });
        op(g0, vorm(b));
        yield;
        for (const s of [0.36, -0.36]) {
          const A = naar(P0, s, len / 2 + 0.2),
            B = naar(P0, s, -len / 2 - 0.2);
          addSeg([...A, ...B, y - 0.5, y + 1.7], q);
        }
        for (const s of [1, -1]) {
          const A = naar(P0, 0.36, s * (len / 2 + 0.2)),
            B = naar(P0, -0.36, s * (len / 2 + 0.2));
          addSeg([...A, ...B, y - 0.5, y + 1.7], q);
        }
        const plat = (D_, B, H, a, c, r) => {
          const m = op(g0, vorm(plaat(D_, B, H), webM), a, 0, c, 0);
          m.rotation.set(0, r, PI / 2, 'YXZ');
          const [u, v] = naar(P0, a, c);
          m.position.y = ground(u, v).h - y + 0.012;
          m.renderOrder = 2;
          return m;
        };
        const kras = plat(D.kras, 1.5, 3.4, 2.4, gG.position.z - 0.1, 0.12),
          blad = new T.Group();
        g0.add(blad);
        const bl = plat(D.blad, 0.32, 0.45, 4.6, -5.9, 0.5);
        blad.add(bl);
        const st = new GB();
        st.col([0.22, 0.21, 0.2])
          .mat(0.9)
          .at(4.52, bl.position.y + 0.02, -5.84)
          .add(new T.SphereGeometry(0.055, 12, 8).scale(1.2, 0.6, 0.9));
        blad.add(vorm(st));
        los_ = { kras, blad };
        blad.visible = false;
        kras.visible = gG.visible = false;
        gG.visible = !!SK().g;
        kras.visible = !SK().g;
        const [gx, gz] = plekje(...naar(P0, 6.3, 6.2), 6, 0.6, [14, 5, 6]);
        getuige = mens({
          x: gx,
          z: gz,
          y: ground(gx, gz).h,
          h: Math.atan2(-(P0.z - gz), P0.x - gx),
          fig: 'mpet',
          act: 'krant',
          L: [
            'Nieuwe Ein. Klinkt als een slaapmiddel',
            'Vroeger stonden hier meer letters',
            'Ik kom hier elke dag. Voor de spelling',
          ],
        });
        q.stap = (dt, d) => {
          if (gG.userData.doel) {
            const [a, b] = gG.userData.doel;
            gG.rotation.x = lerp(gG.rotation.x, a, min(1, dt * 5));
            gG.rotation.y = lerp(gG.rotation.y, b, min(1, dt * 5));
            gG.position.y = Q.y0 + HL / 2 - (cos(gG.rotation.x) * HL) / 2 + 0.1 * abs(sin(gG.rotation.x));
          }
          if (valT >= 0) {
            const o = valT;
            valT += dt;
            const t = min(1, valT / 0.75),
              a =
                1.72 * t * t - (valT > 0.75 ? 0.16 * abs(sin((valT - 0.75) * 11)) * Math.exp(-(valT - 0.75) * 3.4) : 0);
            gN.rotation.z = -a;
            gN.position.set((DK / 2) * (1 - cos(a)), Q.y0 + (DK / 2) * sin(a), gN.position.z);
            if (o < 0.75 && valT >= 0.75) {
              sfx.hit(0.8);
              const [x, z] = naar(P0, 1.2, gN.position.z);
              for (let i = 0; i < 8; i++)
                puff(
                  1,
                  x + (Math.random() - 0.5) * 1.4,
                  y + 0.1,
                  z + (Math.random() - 0.5) * 1.4,
                  (Math.random() - 0.5) * 2,
                  0.6,
                  (Math.random() - 0.5) * 2,
                  0.4,
                  1.4,
                  [0.6, 0.57, 0.5],
                  0.5
                );
              straks(0.9, () => {
                say(getuige, 'Nieuwegei. Klinkt ook gezellig', 4);
              });
              straks(2.2, () =>
                ui.toast('De N is omgevallen. De gemeente komt kijken in week 42. Welk jaar, dat volgt')
              );
            }
            if (valT > 60 && d > 110) {
              valT = -1;
              gN.rotation.z = 0;
              gN.position.set(0, Q.y0, gN.position.z);
            }
          }
        };
      },
      60
    );
  };
}

let klonk = -1;
on('KeyH', () => {
  klonk = G.time;
});
/** spullen die bij een klant horen: vissenkom, ballon en blikjes */
function* bouwKlus() {
  {
    const g = (kom.g = new T.Group());
    g.visible = false;
    sc.add(g);
    const b = new GB();
    b.col([0.9, 0.95, 1]).mat(0.05);
    b.add(
      new T.LatheGeometry(
        [
          [0.0, 0.004],
          [0.09, 0.004],
          [0.15, 0.05],
          [0.185, 0.13],
          [0.188, 0.2],
          [0.165, 0.275],
          [0.128, 0.325],
          [0.136, 0.345],
          [0.142, 0.35],
        ].map(p => new T.Vector2(...p)),
        36
      )
    );
    op(g, vorm(b, glasM)).renderOrder = 4;
    kom.w = op(g, new T.Group());
    const s = new T.CircleGeometry(0.172, 36).rotateX(-PI / 2),
      U_ = s.attributes.uv,
      q = D.water;
    for (let i = 0; i < U_.count; i++) U_.setXY(i, (q.x + 8) / VB, (q.y + 8) / VH);
    op(kom.w, vorm(s, webM)).renderOrder = 3;
    const o = new T.LatheGeometry(
        [
          [0, -0.27],
          [0.09, -0.265],
          [0.145, -0.22],
          [0.176, -0.13],
          [0.172, 0],
        ].map(p => new T.Vector2(...p)),
        30
      ),
      V_ = o.attributes.uv;
    for (let i = 0; i < V_.count; i++) V_.setXY(i, (q.x + 8) / VB, (q.y + 8) / VH);
    const wl = op(kom.w, vorm(o, webM));
    wl.renderOrder = 2;
    kom.wl = wl;
    const k = new Klei(),
      v = new GB();
    k.kleur(0.95, 0.24, 0.015)
      .mat(0.25)
      .smelt(0.012)
      .bol(0, 0, 0, 0.044, 0.026, 0.018)
      .bol(0.02, 0.002, 0, 0.024, 0.02, 0.015)
      .smelt(0.008)
      .blok(-0.052, 0.012, 0, 0.034, 0.012, 0.004, 0.002, 0, 0, -0.6)
      .blok(-0.052, -0.012, 0, 0.034, 0.012, 0.004, 0.002, 0, 0, 0.6)
      .blok(-0.002, 0.028, 0, 0.03, 0.014, 0.004, 0.002, 0, 0, -0.3)
      .beide()
      .blok(0.004, -0.01, 0.02, 0.02, 0.009, 0.003, 0.0015, 0, 0.7, -0.3)
      .kleur(0.8, 0.8, 0.75)
      .smelt(0.001)
      .bol(0.031, 0.007, 0.0125, 0.0062, 0.0062, 0.004)
      .kleur(0.01, 0.01, 0.01)
      .mat(0.05)
      .bol(0.033, 0.007, 0.0155, 0.0036, 0.0036, 0.0022)
      .beide(false);
    yield* k.net(v, 0.0042);
    kom.v = op(g, vorm(v));
    const gr = new GB();
    gr.mat(0.6);
    for (let i = 0; i < 26; i++) {
      const a = hash2(i, 91) * 6.28,
        r = 0.1 * sqrt(hash2(i, 92));
      gr.col(
        pick([
          [0.1, 0.3, 0.55],
          [0.55, 0.55, 0.5],
          [0.6, 0.2, 0.3],
        ])
      )
        .at(cos(a) * r, 0.014, sin(a) * r)
        .add(new T.SphereGeometry(0.012, 7, 5));
    }
    op(g, vorm(gr));
  }
  {
    const g = (dakbord.g = new T.Group()),
      y = 1.55 + TYPES.prius.H - 1.47;
    g.visible = false;
    g.rotation.order = 'YZX';
    sc.add(g);
    for (const s of [0, PI]) {
      const m = op(groep(g, 0, y, 0, s), vorm(plaat(D.taxi, 0.39, 0.135), webM), 0.0725, 0, 0);
      m.castShadow = false;
      m.renderOrder = 3;
    }
  }
  {
    const g = (ballon.g = new T.Group());
    g.visible = false;
    sc.add(g);
    const b = new GB();
    b.col([0.62, 0.012, 0.02])
      .mat(0.16)
      .add(new T.SphereGeometry(0.2, 28, 20).scale(1, 1.18, 1).translate(0, 0.23, 0));
    b.add(new T.ConeGeometry(0.022, 0.035, 12).translate(0, -0.012, 0));
    ballon.b = op(g, vorm(b));
    const d = new GB();
    d.col([0.8, 0.8, 0.8]).mat(0.5).bar(0, 0, 0, 0, 1, 0, 0.0022, 4);
    ballon.t = op(g, vorm(d));
    ballon.t.castShadow = false;
  }
  for (let i = 0; i < 4; i++) {
    const b = new GB();
    b.mat(0.28, 0.85).col([0.62, 0.62, 0.6]).cyl(0.036, 0.036, 0.108, 18);
    b.mat(0.4, 0.2)
      .col(
        [
          [0.6, 0.04, 0.03],
          [0.05, 0.22, 0.5],
          [0.1, 0.35, 0.1],
          [0.7, 0.45, 0.04],
        ][i]
      )
      .cyl(0.0365, 0.0365, 0.08, 18);
    const m = vorm(b);
    m.visible = false;
    sc.add(m);
    blik.push(m);
  }
  yield;
  for (const k of KLUS) k.bouw?.();
  {
    const p = nearest(33, 111, RIJ_, 50);
    if (p) {
      const s = plekje(p.x, p.z, 9, 0.5, [5, 6, 9, 14, 10]);
      KLUS[0].x = s[0];
      KLUS[0].z = s[1];
    }
  }
}

let mensNu = () => {},
  tekT = 0;
export function updateGrappen(dt) {
  if (!sc) return;
  for (let i = straksL.length - 1; i >= 0; i--) {
    const s = straksL[i];
    if ((s.t -= dt) <= 0) {
      straksL.splice(i, 1);
      s.f();
    }
  }
  for (const q of los) {
    q.d = q.vast ? 0 : min(dicht(q.x, q.z), dicht(q.x, q.z, G.eye.x, G.eye.z));
    if (!q.klaar) continue;
    const v = q.d < q.R && !inside.on;
    if (q.g.visible !== v) q.g.visible = v;
    if (v) q.stap?.(dt, q.vast ? 0 : dicht(q.x, q.z));
  }
  if (cel71?.daar && cel71.ver) cel71.weg('Je bent 1971 uit gereisd. Dat lukte toen nog niemand', true);
}
export function drawGrappen(put, mens) {
  if (!sc || (G.w3 < 0.5 && G.rainK > 3)) return;
  mensNu = mens;
  for (const q of los) if (q.klaar && q.teken && (q.vast || q.g.visible)) q.teken(put);
  const dt = clamp(G.time - tekT, 0, 0.1);
  tekT = G.time;
  for (const k of KLUS) k.teken?.(put, dt);
}
