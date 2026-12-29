// De bezoekers van Cityplaza: winkelen, kijken, zitten, hangen, de roltrap en de lift.
import { droogte } from '../../engine/beeld/sky.js';
import { G, clamp, lerp, angDiff, ground, rayWalls, muren } from '../../engine/kern/core.js';
import {
  bouwHal,
  bouwNet,
  deuren,
  veld,
  heeftVeld,
  volgende,
  vak,
  bijVak,
  midX,
  midZ,
  zicht,
  UIT,
  N,
  KL,
  KY,
  KR,
  LH,
  laagVan,
} from './hal.js';
import { lift, PLEK, voor, bouwLift, stapLift, roepLift, isOpen, houdOpen } from './lift.js';
import { updateOmroep } from './omroep.js';
import * as inr from './inrichting.js';
import { puien, HAL } from '../../engine/wereld/shops.js';
import { dress } from '../../engine/leven/life.js';
import { outfit, say, bubbles, loopVerder, drawHuman } from '../../engine/leven/actors.js';
import { gebaar } from '../../engine/leven/mensen.js';
import { sfx } from '../../engine/geluid/audio.js';
const PI = Math.PI,
  H2 = Math.hypot,
  rnd = Math.random,
  pick = a => a[(rnd() * a.length) | 0],
  KIJKUIT = [0, -PI / 2, PI / 2];
/** obst: wat er verder over de vloer rijdt of loopt { x, z, vx, vz, l, r } */
export const gasten = [],
  obst = [];
export const meet = { vast: 0, gered: 0, weg: 0, in: 0, lift: 0, rol: 0 };
let klaar = 0,
  oogX = 0,
  oogZ = 0,
  deurT = 0,
  veldT = 0,
  zaken = [],
  zitten = [],
  reling = [],
  nInr = -1,
  inrT = 0,
  spT = 0,
  praatT = 4,
  nr = 0,
  vol = 0,
  drukT = 0,
  schuifT = 0,
  acc = 0;
const ZEG = {
  loop: [
    'Eén ding, zeiden we. Eén ding',
    'Het lijstje ligt thuis. Op tafel. Zichtbaar',
    'Achtduizend stappen. Vooral verkeerd om',
    'Ik ruik patat. Dit is geen toeval',
    'We zouden alleen even kijken. Dat was vanochtend',
    'Waar was de uitgang ook alweer?',
    'Had ik de auto op P1, of was dat vorig jaar?',
    'Ik loop al een uur achter dezelfde jas aan',
    'Als we hier links gaan, komen we weer bij de kaas uit',
    'Nog één winkel. En dan nog één',
  ],
  kijk: [
    'Mooi. Maar waar laat ik het?',
    'Van duur voor best duur',
    'Ik heb er al drie. Vier is een collectie',
    'Dat past nooit door de voordeur',
    'Ik kijk alleen. Dat kan ik heel goed',
    'Zelfde trui, maar nu met korting',
    'Dat had ik vroeger ook. Toen heette het oud',
    'Wie koopt zoiets? O. Ik',
    'Laatste stuks. Dat stond er in maart ook',
    'Als ik lang genoeg kijk, wordt het vanzelf goedkoper',
  ],
  poort: [
    'Rechts staan, links zuchten',
    'Dit is mijn sport voor vandaag',
    'Eindelijk iets dat vanzelf gaat',
    'Kijk, ik ga vooruit in het leven',
    'Vroeger moest je dit zelf doen',
  ],
  wacht: [
    'Vijf minuten, zei ze. Welke vijf zei ze niet',
    'Ik ben hier de tassendrager',
    'Ik tel de tegels. Ik ben bij 412',
    'Dit is mijn vaste pilaar',
    'Hij past iets. Al sinds de lunch',
    'Ik wacht. Ik ben er goed in geworden',
  ],
  zit: [
    'Even zitten, dacht ik. Dat was om tien uur',
    'Van hier zie je iedereen verkeerd lopen',
    'Mijn voeten hebben ontslag genomen',
    'Dit bankje is beter dan mijn bank',
    'Ik zit hier voor de sfeer. En voor de stekker',
  ],
  leun: [
    'Van boven is het net een mierenhoop met pinpas',
    'Daar loopt mijn man. Hij weet het nog niet',
    'Als je lang kijkt, zie je iedereen drie keer',
    'Ik zoek onze auto. Ja, van hieruit',
  ],
  uit: [
    'Geslaagd. Nu de bon nog kwijtraken',
    'Ik kwam voor brood. Dit is een lamp',
    'Twee halen, één begrijpen',
    'Het was een aanbieding, dus eigenlijk heb ik verdiend',
    'Tasje erbij? Ja. Voor in de la met tasjes',
  ],
  lift: [
    'Hij komt vast zo. Dat zei hij gisteren ook',
    'Ik druk nog een keer. Dat helpt niet, maar toch',
    'De trap is voor mensen met haast',
    'Als we allemaal inademen, past het',
  ],
  praat: [
    'En toen zei ik: doe mij die andere maar',
    'Nee, jij was aan de beurt om te betalen',
    'We lopen al een uur en we staan er weer',
    'Zullen we iets drinken? Dat is ook winkelen',
  ],
  weg: ['Portemonnee leeg, dus klaar', 'Buiten is het gratis', 'Volgende week weer. Zelfde tijd, zelfde tas'],
  sluit: [
    'Ze doen het licht zo uit. Kom',
    'Wat, nu al? Ik was net aan het twijfelen',
    'De laatste ronde. Net als vroeger',
  ],
  pardon: [
    'Pardon. U staat op de looproute',
    'Neem de tijd hoor, ik heb tot sluiting',
    'Mag ik er even langs? Of samen, kan ook',
  ],
};

// ---------- plekken: deuren, etalages, zitplaatsen en de reling boven
const bij = (S, d, u) => [S.x + S.tx * (d - S.w / 2) + S.nx * u, S.z + S.tz * (d - S.w / 2) + S.nz * u];
function plekken() {
  zaken = [];
  zitten = [];
  reling = [];
  for (const S of puien) {
    if (!HAL[S.stijl] || S.leeg) continue;
    const l = laagVan(S.gz + 0.4),
      q = { S, l, ramen: [], deur: null, bezet: null };
    if (S.dw > 0) {
      let [x, z] = bij(S, S.deur, 1.05);
      const k = bijVak(x, z, l, 0.8);
      if (vak(x, z, l) < 0) {
        x = midX(k);
        z = midZ(k);
      }
      if (k >= 0) q.deur = { x, z, k };
    }
    for (let d = 0.7; d < S.w - 0.5; d += 0.95) {
      if (S.dw > 0 && Math.abs(d - S.deur) < S.dw / 2 + 0.75) continue;
      const [x, z] = bij(S, d, 1.15 + ((d * 7) % 1) * 0.3),
        k = vak(x, z, l);
      if (k >= 0) q.ramen.push({ x, z, h: Math.atan2(S.nz, -S.nx), k, wie: null });
    }
    if (!q.deur && !q.ramen.length) continue;
    const p = q.deur || q.ramen[0];
    q.x = p.x;
    q.z = p.z;
    q.k = p.k;
    zaken.push(q);
  }
  for (const [x, y, z, h] of inr.zitplekken || []) {
    const l = laagVan(y);
    let fx = x + Math.cos(h) * 0.8,
      fz = z - Math.sin(h) * 0.8;
    const k = bijVak(fx, fz, l, 0.9);
    if (k < 0) continue;
    if (vak(fx, fz, l) < 0) {
      fx = midX(k);
      fz = midZ(k);
    }
    if ((fx - x) * Math.cos(h) - (fz - z) * Math.sin(h) > 0.4 && y - LH[l] < 1.1)
      zitten.push({ x, z, h, l, y: LH[l] - 0.41, zt: y - LH[l], fx, fz, k, wie: null });
  }
  muren(-184.4, -120, 22, s => {
    if (s.wie !== 'verd' || !s.dun) return;
    const n = H2(s[2] - s[0], s[3] - s[1]),
      nx = -(s[3] - s[1]) / n,
      nz = (s[2] - s[0]) / n;
    for (let a = 0.8; a < n - 0.4; a += 1.4)
      for (const e of [1, -1]) {
        const x = lerp(s[0], s[2], a / n) + nx * e * 0.5,
          z = lerp(s[1], s[3], a / n) + nz * e * 0.5,
          k = vak(x + nx * e * 0.3, z + nz * e * 0.3, 2);
        if (k >= 0) {
          reling.push({ x, z, l: 2, h: Math.atan2(nz * e, -nx * e), k, wie: null });
          break;
        }
      }
  });
}

// ---------- bewegen
const stil = (b, dt) => {
  const k = Math.exp(-dt * 7);
  b.vx *= k;
  b.vz *= k;
  b.vis = (b.vis || 0) * k;
  if (b.vis < 0.06) b.vis = 0;
};
const kijkNaar = (b, h, dt, s = 5) => {
  b.h += angDiff(b.h, h) * Math.min(1, dt * s);
};
const hoog = (b, dt) => {
  const k = vak(b.x, b.z, b.l),
    y = k >= 0 ? KY[k] : LH[b.l];
  b.y += (y - b.y) * Math.min(1, dt * 9);
};
/** rechtstreeks naar een punt, zonder uitwijken: door een deur, de lift in, op een bank */
function pad(b, x, z, v, dt, draai = true) {
  const dx = x - b.x,
    dz = z - b.z,
    d = H2(dx, dz),
    s = Math.min(d, v * dt);
  if (d > 0.001) {
    b.x += (dx / d) * s;
    b.z += (dz / d) * s;
    if (draai && d > 0.05) kijkNaar(b, Math.atan2(-dz, dx), dt, 8);
  }
  b.vx = b.vz = 0;
  b.vis = lerp(b.vis || 0, d > 0.05 ? v : 0, Math.min(1, dt * 8));
  b.ph += v * dt * 4;
  return d < 0.04;
}
/** lopen naar (tx, tz): kijk wie er de komende twee seconden in de weg komt en ga er netjes rechts langs */
function stuur(b, dt, tx, tz, sp, einde) {
  const dx = tx - b.x,
    dz = tz - b.z,
    d = H2(dx, dz) || 1e-6,
    v = sp * (einde ? clamp(d / 0.7, 0.22, 1) : 1),
    ux = (dx / d) * v,
    uz = (dz / d) * v;
  let ax = 0,
    az = 0,
    rem = 1;
  const kn = vak(b.x, b.z, b.l),
    smal = (b.glip = (b.glip || 0) - dt) > 0 ? 0.28 : kn < 0 ? 0.5 : 0.44 + KR[kn] * 0.22;
  /* glip: wie vastzit, wringt zich er even langs */ const buur = (q, R, vx, vz) => {
    const rx = q.x - b.x,
      rz = q.z - b.z,
      r2 = rx * rx + rz * rz;
    if (r2 > 10 || r2 < 1e-8) return;
    const wx = ux - vx,
      wz = uz - vz,
      ww = wx * wx + wz * wz,
      t = ww > 1e-4 ? clamp((rx * wx + rz * wz) / ww, 0, 2.2) : 0,
      cx = rx - wx * t,
      cz = rz - wz * t,
      cd = H2(cx, cz),
      r = Math.sqrt(r2);
    R = Math.min(R, smal);
    if (cd < R) {
      const k = (1 - cd / R) * (1 - t / 2.4) * 2.1;
      let nx = -uz / v,
        nz = ux / v;
      if (cd > 0.1 && -cx * nx - cz * nz < -0.25 * cd) {
        nx = -nx;
        nz = -nz;
      }
      ax += nx * k;
      az += nz * k;
      if (t > 0.02 && r < 1.05 && rx * ux + rz * uz > 0.6 * r * v)
        rem = Math.min(rem, clamp((r - 0.42) / 0.6, 0.25, 1));
    }
    const hard = Math.min(0.56, smal);
    if (r < hard) {
      const k = (hard - r) * 5;
      ax -= (rx / r) * k;
      az -= (rz / r) * k;
    }
  };
  for (const q of gasten)
    if (q !== b && q.l === b.l && !q.dicht && q.st !== 'poort')
      buur(
        q,
        q.bij === b || b.bij === q || (b.bij && q.bij === b.bij)
          ? 0.46
          : q.kit === 'kinderwagen' || q.kid
            ? 0.95
            : 0.72,
        q.vx,
        q.vz
      );
  for (const o of obst) if (o.l === b.l) buur(o, (o.r || 0.5) + 0.4, o.vx || 0, o.vz || 0);
  const pl = G.pl;
  if (pl.mode === 'walk' && laagVan(pl.y) === b.l && Math.abs(pl.y - b.y) < 1.4) {
    buur(pl, 0.85, pl.vx || 0, pl.vz || 0);
    if (rem < 0.5 && H2(pl.x - b.x, pl.z - b.z) < 1) {
      b.pech = (b.pech || 0) + dt;
      if (b.pech > 2.4 && bubbles.length < 3) {
        b.pech = -20;
        b.said = G.time;
        say(b, pick(ZEG.pardon), 3);
      }
    }
  }
  let wx = ux * rem + ax,
    wz = uz * rem + az;
  const w = H2(wx, wz),
    m = sp * 1.25;
  if (w > m) {
    wx *= m / w;
    wz *= m / w;
  }
  const k = Math.min(1, dt * 5);
  b.vx += (wx - b.vx) * k;
  b.vz += (wz - b.vz) * k;
  const nx = b.x + b.vx * dt,
    nz = b.z + b.vz * dt,
    l = b.l;
  if (vak(b.x, b.z, l) < 0 || vak(nx, nz, l) >= 0) {
    b.x = nx;
    b.z = nz;
  } else if (vak(nx, b.z, l) >= 0) {
    b.x = nx;
    b.vz *= 0.5;
  } else if (vak(b.x, nz, l) >= 0) {
    b.z = nz;
    b.vx *= 0.5;
  } else {
    b.vx *= 0.3;
    b.vz *= 0.3;
  }
  const s = H2(b.vx, b.vz);
  if (s > 0.1) kijkNaar(b, Math.atan2(-b.vz, b.vx), dt, 6);
  b.vis = lerp(b.vis || 0, s < 0.09 ? 0 : s, Math.min(1, dt * 7));
  b.ph += s * dt * 4;
  hoog(b, dt);
  return d;
}
let staan = []; /** staat er iemand stil op de lijn van b naar (x, z)? */
const bezet = (b, x, z) => {
  const dx = x - b.x,
    dz = z - b.z,
    l = H2(dx, dz) || 1;
  for (const q of staan) {
    if (q === b || q.l !== b.l || q === b.bij || q.bij === b || (b.bij && q.bij === b.bij)) continue;
    const rx = q.x - b.x,
      rz = q.z - b.z,
      a = (rx * dx + rz * dz) / l;
    if (a > 0.15 && a < l + 0.2 && Math.abs(rx * dz - rz * dx) / l < 0.56) return true;
  }
  return false;
};
/** kies het volgende zichtbare punt op weg naar het doel */
function kies(b) {
  const l = b.l,
    n = vak(b.x, b.z, l);
  b.p = null;
  b.recht = 0;
  if (n < 0) {
    const q = bijVak(b.x, b.z, l, 4);
    if (q < 0) {
      b.vast = 9;
      return;
    }
    b.tx = midX(q);
    b.tz = midZ(q);
    return;
  }
  if (l === b.gl) {
    const d = H2(b.gx - b.x, b.gz - b.z);
    if (d < 0.3 || (d < 10 && zicht(b.x, b.z, b.gx, b.gz, l)) || (d < 1.6 && b.V[n] < 14)) {
      b.tx = b.gx;
      b.tz = b.gz;
      b.recht = 1;
      return;
    }
  }
  if (b.V[n] === 65535) {
    b.vast = 9;
    return;
  }
  if (b.V[n] < 12) {
    const e = bijVak(b.gx, b.gz, b.gl, 3);
    if (e >= 0 && e !== b.anker) {
      b.anker = e;
      b.V = null;
      b.kt = 0;
    } else {
      b.tx = b.gx;
      b.tz = b.gz;
      b.recht = 1;
    }
    return;
  }
  let m = n,
    t = n;
  for (let i = 0; i < 15; i++) {
    const q = volgende(b.V, m, b.viaLift);
    if (q === -1) break;
    if (typeof q === 'object') {
      b.p = q;
      break;
    }
    m = q;
    if (!zicht(b.x, b.z, midX(m), midZ(m), l)) break;
    t = m;
  }
  if (b.p && t !== b.p.a) b.p = null;
  let x = midX(t),
    z = midZ(t);
  if (!b.p) {
    const dx = x - b.x,
      dz = z - b.z,
      d = H2(dx, dz) || 1,
      o = Math.min(KR[t] * 0.5, 2.8) * b.zij * clamp(d / 3, 0, 1);
    let vast = null;
    for (const f of [o, o * 0.5, 0, o + 1.1, o - 1.1, o + 2.1, o - 2.1]) {
      const u = x - (dz / d) * f,
        w = z + (dx / d) * f;
      if (!zicht(b.x, b.z, u, w, l)) continue;
      vast ??= [u, w];
      if (!bezet(b, u, w)) {
        vast = [u, w];
        break;
      }
    }
    if (vast) [x, z] = vast;
  }
  b.tx = x;
  b.tz = z;
}
/** wie niet vooruitkomt, stapt opzij; lukt dat ook niet, dan een ander plan */
function bewaak(b, dt) {
  if ((b.wt = (b.wt ?? 1.8) - dt) > 0) return;
  b.wt = 1.8;
  const d = H2(b.x - (b.ox ?? 1e6), b.z - (b.oz ?? 0));
  b.ox = b.x;
  b.oz = b.z;
  if (d > 0.45) {
    b.vast = 0;
    return;
  }
  b.vast = (b.vast || 0) + 1;
  if (b.vast < 2) return;
  meet.vast++;
  b.glip = 3;
  if (G.debug)
    (meet.log ??= []).push(
      [
        b.dan,
        b.l,
        b.x.toFixed(1),
        b.z.toFixed(1),
        't',
        b.tx.toFixed(1),
        b.tz.toFixed(1),
        'g',
        b.gx | 0,
        b.gz | 0,
        b.recht,
        b.bij ? 1 : 0,
        b.p ? b.p.soort : '-',
        b.V ? b.V[vak(b.x, b.z, b.l)] : 'x',
        'b',
        gasten
          .filter(q => q !== b && !q.dicht && q.l === b.l && H2(q.x - b.x, q.z - b.z) < 1)
          .map(q => q.st)
          .join('+'),
      ].join(' ')
    );
  if (b.vast > 5) {
    b.vast = 0;
    if (!b.zicht) {
      const k = b.anker;
      b.x = midX(k);
      b.z = midZ(k);
      b.l = KL[k];
      b.y = KY[k];
      meet.gered++;
      b.kt = 0;
    } else plan(b);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.3,
      x = b.x + Math.cos(a) * 1.6,
      z = b.z + Math.sin(a) * 1.6;
    if (zicht(b.x, b.z, x, z, b.l)) {
      b.tx = x;
      b.tz = z;
      b.p = null;
      b.recht = 0;
      b.kt = 1.3;
      break;
    }
  }
}

// ---------- plannen
/** laat plekken los die je bezet hield */
function los(b) {
  if (b.win) {
    b.win.wie = null;
    b.win = null;
  }
  if (b.q && b.q.bezet === b) b.q.bezet = null;
  const i = lift.plek.indexOf(b);
  if (i >= 0) lift.plek[i] = null;
  b.act = null;
  b.pose = 0;
  b.zt = undefined;
}
function naar(b, x, z, l, k, dan) {
  b.st = 'loop';
  b.gx = x;
  b.gz = z;
  b.gl = l;
  b.anker = k;
  b.dan = dan;
  b.V = null;
  b.p = null;
  b.kt = 0;
  b.recht = 0;
  b.viaLift = (b.wiel || b.lui) && l !== b.l;
  b.tx = b.x;
  b.tz = b.z;
}
let dun = [0, 0, 0]; // lagen waar het te stil is
const kiesUit = (b, L, ok) => {
  let r = null,
    bd = 1e9;
  const ver = rnd() < 0.5;
  for (let i = 0; i < 6; i++) {
    const q = pick(L);
    if (!q || q === b.vorig || !ok(q)) continue;
    const d =
      (ver ? 0 : H2(q.x - b.x, q.z - b.z)) +
      (q.l !== b.l ? (b.wiel ? 90 : 34) : 0) +
      rnd() * 130 -
      (dun[q.l] ? 55 : 0) -
      (H2(q.x - G.pl.x, q.z - G.pl.z) < 42 ? 40 : 0);
    /* en het liefst waar iemand ze ziet */ if (d < bd) {
      bd = d;
      r = q;
    }
  }
  return r;
};
/** nieuw plan: etalage, winkel, bankje, reling of naar huis */
function plan(b, hier) {
  los(b);
  b.vast = 0;
  b.lui = !b.wiel && !b.mee && rnd() < 0.07;
  if (b.bij) {
    b.st = 'volg';
    return;
  }
  let r = rnd();
  const te = gasten.length > doelN() + 2;
  if (!G.halOpen || r < (te ? 0.6 : 0.09)) return naarHuis(b);
  r = rnd();
  if (b.mee && rnd() < 0.14 && KR[vak(b.x, b.z, b.l)] > 3) {
    b.st = 'praat';
    b.t = 7 + rnd() * 13;
    b.beurt = 0;
    b.bt = 0;
    return;
  }
  const op = q => !hier || q.l === b.l;
  if (r < 0.2 && zitten.length) {
    const s = kiesUit(b, zitten, q => !q.wie && op(q));
    if (s) {
      b.win = s;
      s.wie = b;
      if (b.mee)
        for (const f of b.mee) {
          f.stoel = zitten.filter(q => !q.wie && q.l === s.l && H2(q.x - s.x, q.z - s.z) < 1.7)[0];
          if (f.stoel) f.stoel.wie = f;
        }
      return naar(b, s.fx, s.fz, s.l, s.k, 'zit');
    }
  }
  if (r < 0.26 && reling.length) {
    const s = kiesUit(b, reling, q => !q.wie && op(q));
    if (s) {
      b.win = s;
      s.wie = b;
      return naar(b, s.x, s.z, 2, s.k, 'leun');
    }
  }
  if (r < 0.64) {
    const q = kiesUit(b, zaken, q => op(q) && q.ramen.some(w => !w.wie));
    if (q) {
      const w = pick(q.ramen.filter(w => !w.wie));
      b.vorig = q;
      b.q = q;
      b.win = w;
      w.wie = b;
      return naar(b, w.x, w.z, q.l, w.k, 'kijk');
    }
  }
  const q = kiesUit(b, zaken, q => q.deur && op(q));
  if (!q) {
    b.st = 'sta';
    b.t = 2 + rnd() * 4;
    return;
  }
  b.vorig = q;
  b.q = q;
  naar(b, q.deur.x, q.deur.z, q.l, q.deur.k, 'deur');
}
function naarHuis(b) {
  let u = UIT[0],
    bd = 1e9;
  for (const q of UIT) {
    const d = H2(q.x - b.x, q.z - b.z) + rnd() * 60;
    if (d < bd) {
      bd = d;
      u = q;
    }
  }
  const k = bijVak(u.bx, u.bz, 1, 6);
  b.uit = u;
  naar(b, midX(k), midZ(k), 1, k, 'weg');
  if (b.wiel) b.viaLift = b.l !== 1;
}
function weg(b) {
  los(b);
  if (b.stoel) {
    b.stoel.wie = null;
    b.stoel = null;
  }
  b.dood = 1;
  const i = gasten.indexOf(b);
  if (i >= 0) gasten.splice(i, 1);
  if (b.mee) for (const f of b.mee) f.bij = null;
  meet.weg++;
}

// ---------- wat iemand aan het doen is
const DOE = {
  sta(b, dt) {
    stil(b, dt);
    if ((b.t -= dt) < 0) plan(b);
  },
  loop(b, dt) {
    if (!b.V) {
      if (!heeftVeld(b.anker, b.viaLift)) {
        if (veldT) return stil(b, dt);
        veldT = 1;
      }
      b.V = veld(b.anker, b.viaLift);
    }
    if ((b.kt -= dt) < 0) {
      b.kt = 0.2 + rnd() * 0.16;
      if (
        b.dan === 'volg' &&
        b.bij &&
        b.bij.l === b.l &&
        H2(b.bij.x - b.x, b.bij.z - b.z) < 6 &&
        zicht(b.x, b.z, b.bij.x, b.bij.z, b.l)
      ) {
        b.st = 'volg';
        return;
      }
      if (!b.V) return;
      kies(b);
      if (!b.V) return;
    }
    const d = stuur(b, dt, b.tx, b.tz, b.sp * (b.dan === 'volg' ? 1.3 : 1), b.recht);
    if (b.recht && d < 0.24 + Math.min(0.9, (b.vast || 0) * 0.3)) return kom(b);
    if (b.p && H2(midX(b.p.a) - b.x, midZ(b.p.a) - b.z) < 2.6) {
      if (b.p.soort === 'lift') {
        b.st = 'lift';
        b.ls = 0;
        b.lt = 0;
        b.t = 0;
        b.rij = gasten.filter(q => q !== b && q.st === 'lift' && q.l === b.l && q.ls < 2).length;
      } else {
        if (!b.bij && b.dan !== 'weg' && gasten.filter(q => q.p === b.p && q.st === 'aan').length > 2 && rnd() < 0.7)
          return plan(b, 1);
        b.st = 'aan';
        b.t = 25;
      }
      return;
    }
    bewaak(b, dt);
  },
  /** aansluiten in de rij voor de roltrap */
  aan(b, dt) {
    const p = b.p,
      [x, , z] = p.A,
      r = p.soort === 'trap' ? 0.4 : 0.14,
      dx = (p.B[0] - x) / p.L,
      dz = (p.B[2] - z) / p.L,
      m = H2(dx, dz),
      tx = x - (dz / m) * r,
      tz = z + (dx / m) * r,
      d = H2(tx - b.x, tz - b.z);
    let wacht = 0;
    for (const q of gasten) {
      if (q === b || q.p !== p) continue;
      if (q.st === 'poort' && q.s < 0.78 && d < 0.5) wacht = 1;
      else if (q.st === 'aan' && H2(tx - q.x, tz - q.z) < d - 0.05 && H2(q.x - b.x, q.z - b.z) < 0.85) wacht = 1;
    }
    if (wacht) stil(b, dt);
    else if (d < 0.34) {
      b.st = 'poort';
      b.s = 0;
      b.sx = b.x;
      b.sz = b.z;
      b.haast = rnd() < 0.3;
      meet.rol++;
      return;
    } else if (d < 1.1) {
      pad(b, tx, tz, b.sp * 0.8, dt);
      hoog(b, dt);
    } else stuur(b, dt, tx, tz, b.sp);
    if ((b.t -= dt) < 0) {
      b.p = null;
      if (b.bij || rnd() < 0.5) plan(b);
      else {
        b.st = 'loop';
        b.kt = 0;
        b.V = null;
      }
    }
  },
  poort(b, dt) {
    const p = b.p,
      trap = p.soort === 'trap',
      L = p.L,
      dx = (p.B[0] - p.A[0]) / L,
      dz = (p.B[2] - p.A[2]) / L,
      m = H2(dx, dz),
      o = trap ? 0.4 : 0.14;
    let v = trap ? b.sp * 0.62 : p.rol + (b.haast ? 0.5 : 0);
    for (const q of gasten)
      if (q !== b && q.st === 'poort' && q.p === p && q.s > b.s && q.s - b.s < 0.78)
        v = Math.min(v, q.s - b.s < 0.62 ? 0 : trap ? 0 : p.rol);
    if (trap || v > p.rol || b.s < 0.25 || b.s > L - 0.25) {
      b.vis = lerp(b.vis || 0, trap ? v : Math.max(0.5, v - p.rol), Math.min(1, dt * 6));
      b.ph += b.vis * dt * 4;
    } else b.vis = Math.max(0, (b.vis || 0) - dt * 2);
    b.s += v * dt;
    const s = Math.min(1, b.s / L),
      k = clamp(1 - b.s / 0.5, 0, 1),
      y = lerp(p.A[1], p.B[1], s);
    b.x = lerp(p.A[0], p.B[0], s) - (dz / m) * o + (k ? (b.sx - p.A[0] + (dz / m) * o) * k : 0);
    b.z = lerp(p.A[2], p.B[2], s) + (dx / m) * o + (k ? (b.sz - p.A[2] - (dx / m) * o) * k : 0);
    const g = ground(b.x, b.z, y + 0.7).h;
    b.y = lerp(b.y, Math.abs(g - y) < 0.8 ? g : y, Math.min(1, dt * 14));
    kijkNaar(b, Math.atan2(-dz, dx), dt, 6);
    b.vx = dx * v;
    b.vz = dz * v;
    if (s >= 1) {
      b.l = KL[p.b];
      b.p = null;
      b.kt = 0;
      b.st = b.bij && b.dan === 'volg' ? 'volg' : 'loop';
      if (b.st === 'loop' && b.tx === undefined) plan(b);
    }
  },
  lift(b, dt) {
    const L = lift,
      l = b.l,
      to = b.p.naar;
    b.lt += dt;
    b.t -= dt;
    const nee = () => {
      if (b.bij) b.bij = null;
      b.lui = 0;
      b.lt = 0;
      plan(b, 1);
    };
    if (b.ls === 0) {
      const q = voor(l, 1.35 + b.rij * 0.8, b.rij % 2 ? 0.45 : -0.35);
      if (stuur(b, dt, q[0], q[1], b.sp, 1) < 0.3 || b.lt > 7) {
        b.ls = 1;
        b.lt = 0;
        b.t = 0.4 + rnd();
      }
    } else if (b.ls === 1) {
      stil(b, dt);
      hoog(b, dt);
      kijkNaar(b, KIJKUIT[l] + PI, dt, 4);
      if (
        isOpen(l) &&
        G.pl.lift !== 1 &&
        G.pl.lift !== 3 &&
        !gasten.some(q => q !== b && q.st === 'lift' && (q.ls === 4 || q.ls === 2))
      ) {
        const i = L.plek.indexOf(null);
        if (i >= 0) {
          L.plek[i] = b;
          b.sl = i;
          b.ls = 2;
          b.s = 0;
          meet.lift++;
        }
      } else if (b.t < 0) {
        b.t = 2.5;
        if (!isOpen(l)) {
          roepLift(l);
          if (H2(G.eye.x - b.x, G.eye.z - b.z) < 9) sfx.knop();
        }
      }
      if (b.lt > 70) nee();
    } else if (b.ls === 2) {
      houdOpen(1.2);
      b.y = lerp(b.y, L.y + 0.05, Math.min(1, dt * 8));
      if (!b.s) {
        if (pad(b, ...voor(l, 0.15), 0.85, dt)) b.s = 1;
      } else if (pad(b, G.lift.x + PLEK[b.sl][0], G.lift.z + PLEK[b.sl][1], 0.7, dt)) {
        b.ls = 3;
        b.t = 0;
        b.lt = 0;
      }
    } else if (b.ls === 3) {
      stil(b, dt);
      b.y = L.y + 0.05;
      b.l = laagVan(L.y + 0.5);
      kijkNaar(b, KIJKUIT[to], dt, 3);
      if (isOpen(to)) {
        b.ls = 4;
        b.s = 0;
      } else if (b.t < 0) {
        b.t = 1;
        if (L.stand !== 'rijdt') roepLift(to);
      }
    } else {
      houdOpen(1.2);
      if (!b.s) {
        if (pad(b, ...voor(to, 0.15), 0.8, dt)) b.s = 1;
      } else if (pad(b, ...voor(to, 1.35), 0.85, dt)) {
        L.plek[b.sl] = null;
        b.l = to;
        b.y = LH[to];
        b.st = 'loop';
        b.p = null;
        b.viaLift = b.gl !== to;
        b.V = null;
        b.kt = 0;
      }
    }
  },
  /** door de winkeldeur naar binnen */
  deur(b, dt) {
    const q = b.q,
      S = q.S;
    if (q.bezet && q.bezet !== b) {
      stil(b, dt);
      if ((b.t -= dt) < 0) plan(b);
      return;
    }
    if (!q.bezet) {
      q.bezet = b;
      if (b.mee) for (const f of b.mee) f.inmee = rnd() < 0.6;
    }
    const [x, z] = bij(S, S.deur, -1.8),
      u = (b.x - S.x) * S.nx + (b.z - S.z) * S.nz;
    pad(b, x, z, b.sp * 0.9, dt);
    if (u < (S.echt ? -1.6 : -0.55)) {
      q.bezet = null;
      b.dicht = 1;
      b.st = 'binnen';
      b.t = 8 + rnd() * 34;
      b.uitstel = 0;
      meet.in++;
      b.vis = 0;
    }
  },
  binnen(b, dt) {
    b.t -= dt;
    if (!G.halOpen) b.t = Math.min(b.t, 3);
    const L = b.bij;
    if (L) {
      if (L.q === b.q && (L.st === 'binnen' || L.st === 'deur')) b.t = Math.max(b.t, 0.8 * b.slot);
      else b.t = Math.min(b.t, 0.8 * b.slot);
    }
    if (b.t > 0 || b.q.bezet) return;
    const S = b.q.S;
    if (S.echt && b.uitstel < 6 && H2(G.pl.x - b.q.x, G.pl.z - b.q.z) < 11) {
      b.uitstel++;
      b.t = 2;
      return;
    }
    [b.x, b.z] = bij(S, S.deur, -1.0);
    b.l = b.q.l;
    b.y = LH[b.l];
    b.h = Math.atan2(-S.nz, S.nx);
    b.dicht = 0;
    b.zicht = 1;
    b.zt_ = 0.3;
    b.st = 'uit';
    b.q.bezet = b;
    if ((!b.kit || b.kit === 'tas') && !b.wiel) b.kit = rnd() < 0.75 ? 'tas' : b.kit;
    b.net = G.time;
  },
  uit(b, dt) {
    const S = b.q.S;
    if (pad(b, ...bij(S, S.deur, 1.1), b.sp, dt)) {
      b.q.bezet = null;
      b.vx = S.nx * 0.6;
      b.vz = S.nz * 0.6;
      if (b.bij) b.st = 'volg';
      else plan(b);
    }
  },
  kijk(b, dt) {
    stil(b, dt);
    if (b.win) {
      const w = b.win;
      if (H2(w.x - b.x, w.z - b.z) > 0.06) {
        b.x += (w.x - b.x) * Math.min(1, dt * 2);
        b.z += (w.z - b.z) * Math.min(1, dt * 2);
      }
      kijkNaar(b, w.h + Math.sin(b.t * 0.5 + b.id) * 0.16, dt, 4);
    }
    if (!b.geb && b.t < 5) {
      b.geb = 1;
      const r = rnd();
      if (r < 0.1) b.act = 'app';
      else if (r < 0.16) b.act = 'foto';
      else if (r < 0.3 && b.zicht) gebaar(b, 'schouders');
    }
    if ((b.t -= dt) < 0) {
      b.geb = 0;
      b.act = null;
      if (rnd() < 0.42 && b.q?.deur && !b.bij && G.halOpen) {
        const q = b.q;
        los(b);
        naar(b, q.deur.x, q.deur.z, q.l, q.deur.k, 'deur');
      } else plan(b);
    }
  },
  zitop(b, dt) {
    const s = b.bij ? b.stoel : b.win;
    if (!s) return plan(b);
    const k = Math.min(1, (b.s += dt / 1.1));
    kijkNaar(b, s.h, dt, 7);
    b.vis = k < 0.5 ? 0.3 : 0;
    if (k > 0.35) {
      const u = (k - 0.35) / 0.65;
      b.x = lerp(b.sx ?? s.fx, s.x, u);
      b.z = lerp(b.sz ?? s.fz, s.z, u);
    }
    if (k >= 1) {
      b.st = 'zit';
      b.x = s.x;
      b.z = s.z;
      b.h = s.h;
      b.y = s.y;
      b.zt = s.zt;
      b.pose = 3;
      b.vis = 0;
      b.t = 14 + rnd() * 50;
    }
  },
  zit(b, dt) {
    b.vis = 0;
    b.vx = b.vz = 0;
    b.t -= dt;
    const L = b.bij;
    if (!G.halOpen || (L && L.st !== 'zit' && L.st !== 'zitop')) b.t = Math.min(b.t, 1);
    if (b.t < 0) {
      const s = L ? b.stoel : b.win;
      b.pose = 0;
      if (!s) {
        b.y = LH[b.l];
        return plan(b);
      }
      b.y = LH[s.l];
      b.x = lerp(s.x, s.fx, 0.3);
      b.z = lerp(s.z, s.fz, 0.3);
      b.st = 'opstaan';
    }
  },
  opstaan(b, dt) {
    const s = b.bij ? b.stoel : b.win;
    if (!s || pad(b, s.fx, s.fz, 0.6, dt, false)) {
      if (b.stoel) {
        b.stoel.wie = null;
        b.stoel = null;
      }
      plan(b);
    }
  },
  leun(b, dt) {
    stil(b, dt);
    const w = b.win;
    if (!w) return plan(b);
    b.x += (w.x - b.x) * Math.min(1, dt * 2);
    b.z += (w.z - b.z) * Math.min(1, dt * 2);
    kijkNaar(b, w.h + Math.sin(b.t * 0.3 + b.id) * 0.25, dt, 3);
    if ((b.t -= dt) < 0) plan(b);
  },
  /** met een groepje staan kletsen */
  praat(b, dt) {
    stil(b, dt);
    if ((b.bt -= dt) < 0) {
      b.bt = 2.5 + rnd() * 4;
      b.beurt = (rnd() * (b.mee.length + 1)) | 0;
      [b, ...b.mee].forEach((q, i) => {
        if (q === b || q.st === 'volg') q.act = i === b.beurt ? 'praat' : rnd() < 0.2 ? 'lach' : 'luister';
      });
    }
    const f = b.mee[0];
    kijkNaar(b, Math.atan2(-(f.z - b.z), f.x - b.x), dt, 3);
    if ((b.t -= dt) < 0) {
      for (const q of b.mee) q.act = null;
      plan(b);
    }
  },
  /** meelopen met iemand: ernaast, en als dat niet past erachter */
  volg(b, dt) {
    const L = b.bij;
    if (!L || L.dood) {
      b.bij = null;
      return plan(b);
    }
    const t = L.st;
    if (b.stoel && t !== 'zit' && t !== 'zitop' && L.dan !== 'zit') {
      b.stoel.wie = null;
      b.stoel = null;
    }
    if ((t === 'aan' || t === 'poort') && L.p && KL[L.p.a] === b.l) {
      b.p = L.p;
      b.dan = 'volg';
      b.st = 'aan';
      b.t = 25;
      return;
    }
    if (t === 'zit' && b.stoel) {
      b.dan = 'zit';
      const s = b.stoel;
      return naar(b, s.fx, s.fz, s.l, s.k, 'zit');
    }
    if ((t === 'deur' || t === 'binnen') && b.inmee && L.q.deur) {
      b.q = L.q;
      const q = L.q;
      return naar(b, q.deur.x, q.deur.z, q.l, q.deur.k, 'deur');
    }
    const d = H2(L.x - b.x, L.z - b.z);
    if (L.l !== b.l || (d > 9 && t !== 'binnen')) {
      const k = L.V && L.gl !== undefined ? L.anker : bijVak(L.x, L.z, L.l, 4);
      if (k < 0) return stil(b, dt);
      if (L.V && L.st !== 'kijk') naar(b, L.gx, L.gz, L.gl, k, 'volg');
      else naar(b, midX(k), midZ(k), KL[k], k, 'volg');
      return;
    }
    let x,
      z,
      h = null;
    if (t === 'binnen' || t === 'deur' || t === 'uit') {
      const S = L.q.S,
        e = b.slot % 2 ? 1 : -1;
      [x, z] = bij(S, S.deur + e * (S.dw / 2 + 1.1 + b.slot * 0.4), 1.7);
      if (vak(x, z, b.l) < 0) [x, z] = bij(S, S.deur - e * (S.dw / 2 + 1.1), 1.7);
      if (vak(x, z, b.l) < 0) [x, z] = bij(S, S.deur, 2.6);
      h = Math.atan2(-S.nz, S.nx) + e * 0.3;
      if (!b.act && b.wachtT > 2) b.act = pick(['app', 'app', 'schouders', 'bel']);
    } else if (t === 'praat') {
      const a = (L.pr ??= rnd() * 6.3),
        q = a + (b.slot - 1) * 1.5;
      x = L.x + Math.cos(q) * 0.95;
      z = L.z + Math.sin(q) * 0.95;
      h = Math.atan2(-(L.z - z), L.x - x);
    } else {
      const e = b.slot % 2 ? 1 : -1,
        c = Math.cos(L.h),
        q = -Math.sin(L.h),
        W = b.slot > 2 ? 1.2 : L.kit === 'kinderwagen' || (L.kid && e < 0) ? 0.95 : 0.66;
      x = L.x - q * e * W - c * 0.1;
      z = L.z + c * e * W - q * 0.1;
      if (vak(x, z, b.l) < 0 && L.vis > 0.2) {
        x = L.x - c * 0.95;
        z = L.z - q * 0.95;
      }
      if (L.vis < 0.15) h = L.h;
    }
    const m = H2(x - b.x, z - b.z);
    if (m < 0.3 && L.vis < 0.2) {
      stil(b, dt);
      hoog(b, dt);
      b.wachtT = (b.wachtT || 0) + dt;
      if (h !== null) kijkNaar(b, h, dt, 4);
    } else {
      if (b.act && t !== 'praat') b.act = null;
      b.wachtT = 0;
      stuur(b, dt, x, z, m > 1.2 || L.vis > 0.2 ? clamp((L.vis || 0) * 0.92 + m * 0.9, 0.3, L.sp * 1.6) : 0.5, 1);
    }
  },
};
/** aangekomen: doe waarvoor je kwam */
function kom(b) {
  const f = b.dan;
  b.V = null;
  if (f === 'kijk') {
    b.st = 'kijk';
    b.t = 4 + rnd() * 12;
    b.geb = 0;
  } else if (f === 'deur') {
    b.st = 'deur';
    b.t = 6;
  } else if (f === 'zit') {
    b.st = 'zitop';
    b.s = 0;
    b.sx = b.x;
    b.sz = b.z;
  } else if (f === 'leun') {
    b.st = 'leun';
    b.t = 8 + rnd() * 20;
  } else if (f === 'volg') b.st = 'volg';
  else if (f === 'weg') vertrek(b);
  else plan(b);
}
/** buiten aangekomen: gewoon verder lopen over de stoep, samen als je samen was */
function vertrek(b) {
  const u = b.uit || UIT[0],
    dx = u.bx - u.x,
    dz = u.bz - u.z,
    d = H2(dx, dz);
  const G_ = [b, ...(b.mee || []).filter(f => f.l === 1 && H2(f.x - b.x, f.z - b.z) < 6)];
  for (const f of b.mee || [])
    if (!G_.includes(f)) {
      f.bij = null;
      f.st = 'loop';
      naarHuis(f);
    }
  for (const q of G_) {
    const m = q.mee;
    q.mee = null;
    weg(q);
    q.mee = null;
    q.bij = null;
    q.zij = 0;
    q.st = null;
    if (!loopVerder(q, dx / d, dz / d) && q.zicht) {
      q.dood = 0;
      gasten.push(q);
      q.st = 'loop';
      naarHuis(q);
      q.dan = 'terug';
    }
  }
}

// ---------- komen en gaan
const doelN = () => {
  const h = G.hour,
    K = [
      [7.2, 0],
      [8, 0.22],
      [9.5, 0.5],
      [11, 0.85],
      [12.5, 1],
      [16.5, 1],
      [18, 0.8],
      [19.5, 0.5],
      [21, 0.34],
      [22.2, 0.12],
      [22.4, 0],
    ];
  let f = 0;
  for (let i = 1; i < K.length; i++)
    if (h >= K[i - 1][0] && h < K[i][0]) f = lerp(K[i - 1][1], K[i][1], (h - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
  return Math.round((G.qn === 'laag' ? 54 : G.qn === 'middel' ? 80 : 110) * clamp(G.crowd ?? 1, 0, 1.4) * f);
}; // ongeveer een op de vijf is in een winkel
function maak(L, slot) {
  const b = dress({
    ...outfit(),
    x: 0,
    y: 0,
    z: 0,
    h: rnd() * 6.3,
    ph: rnd() * 9,
    v: 0,
    vis: 0,
    vx: 0,
    vz: 0,
    sp: 0.78 + rnd() * 0.42,
    pose: 0,
  });
  b.dog = null;
  b.id = ++nr;
  if (L) {
    b.bij = L;
    b.slot = slot;
    b.kid = null;
    if (b.kit === 'rollator' || b.kit === 'kinderwagen') {
      b.kit = null;
      b.old = L.old;
    }
    b.sp = L.sp * 1.05;
    (L.mee ??= []).push(b);
  }
  if (!b.kit && rnd() < 0.25) b.kit = 'tas';
  b.wiel = b.kit === 'rollator' || b.kit === 'kinderwagen';
  b.zij = (0.1 + rnd() * 0.9) * (rnd() < 0.14 ? -1 : 1);
  b.st = 'sta';
  b.t = rnd();
  b.zicht = 1;
  b.zt_ = rnd() * 0.3;
  gasten.push(b);
  return b;
}
const zetNeer = (b, x, z, l) => {
  b.x = x;
  b.z = z;
  b.l = l;
  const k = bijVak(x, z, l, 3);
  b.y = k >= 0 ? KY[k] : LH[l];
};
function groep(b, max = 9) {
  if (b.wiel || b.kid || max < 1) return;
  const r = rnd(),
    n = Math.min(max, r < 0.3 ? 1 : r < 0.38 ? 2 : r < 0.41 ? 3 : 0);
  for (let i = 1; i <= n; i++) {
    const f = maak(b, i);
    f.st = 'volg';
    f.dicht = b.dicht;
    f.q = b.q;
    if (b.dicht) {
      f.st = 'binnen';
      f.t = 99;
      f.uitstel = 0;
      f.inmee = 1;
    }
    zetNeer(f, b.x + (rnd() - 0.5), b.z + (rnd() - 0.5), b.l);
  }
}
/** de hal is nog leeg: zet iedereen meteen ergens neer */
function vul(n) {
  while (gasten.length < n) {
    const b = maak(),
      r = rnd();
    zetNeer(b, -184, -106, 1);
    if (r < 0.28) {
      const q = pick(zaken.filter(q => q.ramen.some(w => !w.wie)));
      if (q) {
        const w = pick(q.ramen.filter(w => !w.wie));
        w.wie = b;
        b.win = w;
        b.q = b.vorig = q;
        zetNeer(b, w.x, w.z, q.l);
        b.h = w.h;
        b.st = 'kijk';
        b.t = rnd() * 14;
      }
    } else if (r < 0.46) {
      const q = pick(zaken.filter(q => q.deur));
      if (q) {
        b.q = b.vorig = q;
        zetNeer(b, q.x, q.z, q.l);
        b.dicht = 1;
        b.st = 'binnen';
        b.t = rnd() * 40;
        b.uitstel = 0;
      }
    } else if (r < 0.56 && zitten.length) {
      const s = pick(zitten.filter(q => !q.wie));
      if (s) {
        s.wie = b;
        b.win = s;
        b.l = s.l;
        b.st = 'zitop';
        b.s = 1;
        b.x = s.x;
        b.z = s.z;
      }
    } else if (r < 0.6 && reling.length) {
      const s = pick(reling.filter(q => !q.wie));
      if (s) {
        s.wie = b;
        b.win = s;
        zetNeer(b, s.x, s.z, 2);
        b.st = 'leun';
        b.t = rnd() * 20;
      }
    }
    if (b.st === 'sta') {
      for (let i = 0; i < 40; i++) {
        const k = (rnd() * N) | 0,
          x = midX(k),
          z = midZ(k);
        if (KR[k] < 2 || x < -314 || x > -70 || z > -82 || z < -186) continue;
        zetNeer(b, x, z, KL[k]);
        break;
      }
      b.t = rnd() * 0.8;
    }
    groep(b, b.st === 'zitop' ? 0 : n - gasten.length);
  }
}
const achter = (x, z) => {
  const e = G.eye,
    d = H2(x - e.x, z - e.z),
    pl = G.pl;
  return (
    d > 85 ||
    (d > 5 && (x - e.x) * -Math.sin(pl.yaw) + (z - e.z) * -Math.cos(pl.yaw) < 0) ||
    (d > 14 && rayWalls(e.x, e.y, e.z, x, 4.3, z) < 0.98)
  );
};
/** er komt iemand bij: door een deur van buiten, of uit een winkel */
function erbij() {
  const b = maak(),
    U = UIT.filter(u => achter(u.bx, u.bz));
  if (U.length && rnd() < 0.55) {
    const u = pick(U),
      k = bijVak(u.bx, u.bz, 1, 6);
    zetNeer(b, midX(k), midZ(k), 1);
    b.st = 'sta';
    b.t = 0;
  } else {
    const q = pick(zaken.filter(q => q.deur));
    b.q = b.vorig = q;
    zetNeer(b, q.x, q.z, q.l);
    b.dicht = 1;
    b.st = 'binnen';
    b.t = rnd() * 3;
    b.uitstel = 0;
  }
  groep(b);
}
function leeg() {
  for (const b of gasten) {
    b.dood = 1;
    los(b);
  }
  gasten.length = 0;
  vol = 0;
  lift.plek.fill(null);
  for (const q of zaken) {
    q.bezet = null;
    for (const w of q.ramen) w.wie = null;
  }
  for (const s of zitten) s.wie = null;
  for (const s of reling) s.wie = null;
}
function zie(b) {
  const e = G.eye,
    d = H2(b.x - e.x, b.z - e.z);
  if (d < 9) return 1;
  if (d > (G.qn === 'laag' ? 110 : 165)) return 0;
  const dx = (b.x - e.x) / d,
    dz = (b.z - e.z) / d;
  for (const s of [0, 0.8, -0.8]) if (rayWalls(e.x, e.y, e.z, b.x - dz * s, b.y + 1.4, b.z + dx * s) > 0.98) return 1;
  return 0;
}
/** wat zou deze bezoeker zeggen */
export const zin = b => {
  if (!G.halOpen) return pick(ZEG.sluit);
  if (b.net && G.time - b.net < 9) return pick(ZEG.uit);
  const t = b.st;
  return pick(
    ZEG[
      t === 'volg'
        ? ['binnen', 'deur'].includes(b.bij?.st)
          ? 'wacht'
          : b.bij?.st === 'praat'
            ? 'praat'
            : 'loop'
        : t === 'loop' && b.dan === 'weg'
          ? 'weg'
          : t === 'aan'
            ? 'poort'
            : t === 'zitop'
              ? 'zit'
              : t
    ] || ZEG.loop
  );
};
export const telStand = () => {
  const s = {},
    l = [0, 0, 0];
  let in_ = 0,
    uit = 0;
  for (const b of gasten) {
    s[b.st] = (s[b.st] || 0) + 1;
    l[b.l]++;
    if (b.dicht) in_++;
    if (
      !b.dicht &&
      vak(b.x, b.z, b.l) < 0 &&
      !['poort', 'lift', 'deur', 'uit', 'zit', 'zitop', 'opstaan', 'leun'].includes(b.st)
    )
      uit++;
  }
  return {
    n: gasten.length,
    doel: doelN(),
    s,
    l,
    binnen: in_,
    naastNet: uit,
    zaken: zaken.length,
    zitten: zitten.length,
    reling: reling.length,
    ...meet,
  };
};
export function updateGasten(dt, pl, scene) {
  if (!klaar) {
    if (!bouwHal()) return;
    klaar = 1;
    bouwNet();
    nInr = (inr.obstakels || []).length;
    plekken();
    bouwLift(scene);
  }
  if ((inrT -= dt) < 0) {
    inrT = 2;
    const n = (inr.obstakels || []).length;
    if (n !== nInr) {
      nInr = n;
      leeg();
      bouwNet();
      plekken();
    }
  } // er staan nieuwe banken en bakken: loopnet opnieuw
  if ((deurT -= dt) < 0) {
    deurT = 0.5;
    deuren();
  }
  G.halOpen = G.hour > 7 && G.hour < 22.5 ? 1 : 0;
  stapLift(dt, pl);
  updateOmroep(dt, pl);
  const af = G.halAf ?? 999;
  if (af > 230) {
    if (gasten.length) leeg();
    return;
  }
  if (!vol && af < 170) {
    vol = 1;
    vul(doelN());
  }
  if (!vol) return;
  acc += dt;
  if (af > 45 && acc < 0.045) return;
  dt = Math.min(acc, 0.1);
  acc = 0;
  veldT = 0;
  schuifT -= dt;
  if ((spT -= dt) < 0) {
    spT = 0.5 + rnd() * 1.3;
    const n = doelN();
    if (gasten.length < n) erbij();
    else if (!n) for (let i = gasten.length - 1; i >= 0; i--) if (!gasten[i]?.zicht || gasten[i]?.dicht) weg(gasten[i]);
  }
  if (H2(G.eye.x - oogX, G.eye.z - oogZ) > 6) for (const b of gasten) b.zicht = 1;
  oogX = G.eye.x;
  oogZ = G.eye.z;
  staan = gasten.filter(q => !q.dicht && q.st !== 'poort' && (q.vis || 0) < 0.15);
  for (let i = gasten.length - 1; i >= 0; i--) {
    const b = gasten[i];
    if (!b) continue;
    DOE[b.st](b, dt);
    if (b.dood) continue;
    if ((b.zt_ -= dt) < 0) {
      b.zt_ = 0.16 + rnd() * 0.1;
      b.zicht = zie(b);
      if (schuifT < 0 && b.st === 'loop' && b.l === 1 && (b.x < -314 || b.x > -70 || b.z > -84 || b.z < -183))
        for (const u of UIT)
          if (H2(u.x - b.x, u.z - b.z) < 2) {
            const a = H2(u.x - G.eye.x, u.z - G.eye.z);
            if (a < 26) {
              schuifT = 3;
              sfx.schuif(1 - a / 28);
            }
          }
    }
  }
  if ((drukT -= dt) < 0) {
    drukT = 0.4;
    let s = 0;
    const op = [0, 0, 0];
    for (const b of gasten) {
      op[b.st === 'loop' ? b.gl : b.l]++;
      if (!b.dicht) s += clamp(1.2 - H2(b.x - G.eye.x, b.z - G.eye.z) / 26, 0, 1);
    }
    G.halDruk = s;
    dun = [op[0] < gasten.length * 0.05, 0, op[2] < gasten.length * 0.2];
  }
  if ((praatT -= dt) < 0) {
    praatT = 2.5 + rnd() * 5;
    if (pl.mode === 'walk' && bubbles.length < 3) {
      let b = null,
        bd = 7.5;
      for (const q of gasten) {
        const d = H2(q.x - pl.x, q.z - pl.z);
        if (d < bd && !q.dicht && q.zicht && Math.abs(q.y - pl.y) < 2 && (!q.said || G.time - q.said > 45)) {
          bd = d;
          b = q;
        }
      }
      if (b) {
        b.said = G.time;
        say(b, zin(b), 4);
      }
    }
  }
}
export function drawGasten() {
  for (const b of gasten)
    if (!b.dicht && b.zicht) {
      const um = b.um;
      /* paraplu dicht onder een dak */ if (um && G.rain > 0.35 && droogte(b.x, b.z) > b.y + 1.9) b.um = 0;
      drawHuman(b, b.x, b.y, b.z, b.h, b.ph, b.pose, b.vis);
      b.um = um;
    }
}
