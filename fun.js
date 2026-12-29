// Grappen, geheimen en prestaties.
import { EGGS } from '../../spellen/klus.js';
import { haak } from '../../engine/kern/haken.js';
import { puntLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import {
  G,
  U,
  rand,
  ground,
  grofT,
  cls,
  kaartKlas,
  collide,
  clamp,
  lerp,
  angDiff,
  hash2,
  patch,
  elk,
} from '../../engine/kern/core.js';
import { bij } from '../../engine/wereld/world.js';
import { GB, propMat, Scatter, TYPES } from '../../engine/bouw/geo.js';
import { pl, place } from '../../engine/speler/player.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { PLACES } from '../../spellen/game.js';
import { people, riders, moving, say, bubbles, drawHuman, outfit } from '../../engine/leven/actors.js';
import { things, seated, geese, stalls } from '../../engine/leven/life.js';
import { inside } from '../../engine/wereld/shops.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { setSign, trams, MODS } from '../../engine/ov/tram.js';
import { season, setWeather, daken } from '../../engine/beeld/sky.js';
import { navigate, streetAt } from '../../engine/wereld/net.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { puff, splash } from '../../engine/effect/fx.js';
import { tune, station } from '../../engine/geluid/radio.js';
import { EIGEN_GEHEIM, EIGEN_TEKST } from '../../spellen/grap/eigen.js';
import { bouwGrappen, updateGrappen, drawGrappen } from './grappen.js';
import { heatUp as polHeatUp, wanted as polWanted } from '../../spellen/actie/politie.js';
const $ = i => document.getElementById(i),
  pick = a => a[(Math.random() * a.length) | 0],
  PI = Math.PI;
let scene;
// [id, naam, hoe]
EGGS.push(
  ['radio', 'Alle zenders gehoord', 'Luister naar elke zender op de autoradio'],
  ['duif', 'Duivenmelker', 'Jaag een zwerm duiven op'],
  ['gans', 'Gans gewonnen', 'Ontmoet de boze gans in Park Oudegein'],
  ['eend', 'Badderdag', 'Knijp in de reuzenbadeend op de Doorslag'],
  ['ufo', 'Stadspas voor de ruimte', 'Zorg dat je om 3 uur ’s nachts in Park Oudegein bent'],
  ['ridder', 'De ridder van Geyn', 'Iemand spookt ’s nachts bij Huis Oudegein'],
  ['kabouter', 'Kabouterraad compleet', 'Vind de 15 gouden kabouters'],
  ['bekeurd', 'Bekeurd', 'Laat de BOA je te pakken krijgen'],
  ['ontsnapt', 'Te snel voor de scooter', 'Schud een BOA met drie sterren af'],
  ['flits', 'Lach eens naar het vogeltje', 'Word geflitst'],
  ['nat', 'Amfibievoertuig', 'Rijd een auto het water in'],
  ['sprong', 'Vliegende Nieuwegeiner', 'Spring met een auto van een schans, 12 meter of meer'],
  ['meeuw', 'Gestolen patat', 'Koop patat op de markt en wacht even'],
  ['markt', 'Marktkoopman', 'Koop iets bij vier verschillende kramen'],
  ['praat', 'Praatjesmaker', 'Groet tien mensen met H'],
  ['bestuurder', 'Opgepast, deuren sluiten', 'Bestuur de sneltram'],
  ['perfect', 'Op de centimeter', 'Stop perfect langs het perron'],
  ['ram', 'De tram heeft altijd voorrang', 'Duw met de tram een auto van het spoor'],
  ['1337', 'Elite', 'Er gebeurt iets om 13:37'],
  ['code', 'Hacker', 'Voer een geincode in (toets C)'],
  ['konami', 'Oude rot', 'Omhoog, omhoog, omlaag, omlaag…'],
  ['drie', 'Drie werelden', 'Speel in alle drie de beeldstijlen'],
  ['bord', 'Lezer van kleine letters', 'Lees acht informatieborden'],
  ['stil', 'Zen', 'Doe een minuut lang helemaal niets'],
  ['geraamte', 'Rood is rood', 'Zoek de fietser die al sinds 2009 op groen wacht'],
  ['bazuin', 'Vrij kaarten voor de Bazuinlaan', 'Praat met de bazuinist én met zijn buurman'],
  ['monster', 'Het bestaat dus toch', 'Kijk in de schemering of de mist over de Geinplas in Park Oudegein'],
  ['domtoren', 'Verkeerde stad', 'Wijs een verdwaalde Utrechter de weg. Probeer het tenminste'],
  ['slak', 'Sneltram verslagen', 'Kijk bij het tramspoor wie er eerder is dan de tram'],
  ['cel', 'Verkeerd verbonden', 'Neem op als er op Plein 1971 een telefoon rinkelt'],
  ['kast', 'Past wel', 'Vraag de fietser met de kledingkast of dat wel past'],
  ['praatpaal', 'Luisterend oor', 'Praat met de laatste praatpaal, en ga niet te snel weg'],
  ['plof', 'Nu dan toch', 'Druk bij de Plofsluis op de knop waar je niet op mag drukken'],
  ['paaltje', 'Paaltje 8075', 'Kijk goed achterom. Of juist even niet'],
  ['sneeuwpop', 'Warm onthaal', 'Zoek bij het zwembad iemand die de winter zat is'],
  ['metro', 'De ondergrondse', 'Volg de man die een metro graaft'],
  ['sloper', 'Gemeentewerken bedankt', 'Rijd tien lantaarnpalen of verkeersborden omver'],
  ['hotpursuit', 'Hot Pursuit Nieuwegein', 'Ontsnap aan een achtervolging met vijf sterren'],
  ['straatkoning', 'Koning van de Zuidstedeweg', 'Win een straatrace met de auto'],
  ['brandkraan', 'Gratis wasstraat', 'Rijd een rode brandkraan omver voor een geiser'],
  ['fontein', 'Muntje voor de duiven', 'Gooi een muntje in de wensfontein op het Stadsplein'],
  ['vuurwerk', 'Oud & Nieuw in juni', 'Start de vuurwerkshow bij het Stadshuis'],
  ['dino', 'Grote ganzen', 'Ontdek de twee dinosaurussen in Park Oudegein'],
  ['taxi', 'Geen licentie, wel snel', 'Breng een taxi-klant op tijd naar zijn bestemming'],
  ['spuit', 'Niets gebeurd, agent', 'Rijd door de Pay ’n’ Spray spuiterij'],
  ['dief', 'Vliegensvlugge autodief', 'Steel een rijdende auto midden op straat']
);
export function egg(id) {
  if (!strafbaar() || S.eggs.includes(id)) return false;
  const e = EGGS.find(q => q[0] === id);
  if (!e) return false;
  S.eggs.push(id);
  addMoney(8);
  save();
  sfx.win();
  const c = $('egg');
  c.children[0].textContent = `Geheim ${S.eggs.length} van ${EGGS.length}`;
  c.children[1].textContent = e[1];
  c.classList.add('on');
  clearTimeout(egg.t);
  egg.t = setTimeout(() => c.classList.remove('on'), 5200);
  return true;
}
export function big(t, sub, k = '') {
  const b = $('big-txt');
  b.className = 'on ' + k;
  b.children[0].textContent = t;
  b.children[1].textContent = sub;
  clearTimeout(big.t);
  big.t = setTimeout(() => (b.className = ''), 3400);
}
G.egg = egg;
G.big = big;
let bought = new Set(),
  views = new Set(['3d']),
  heard = new Set(),
  greet = 0,
  read = new Set();
G.ev = (n, a) => {
  if (n === 'markt') {
    bought.add(a);
    if (bought.size >= 4) egg('markt');
  } else if (n === 'schrik') oops(a);
  else if (n === 'nat') {
    big('NAT', pick(['Dit was geen boot', 'De Doorslag is geen doorgaande weg', 'Eenden: 1. Jij: 0']), 'nat');
    egg('nat');
  } else if (n === 'beeld') {
    views.add(a);
    if (views.size > 2) egg('drie');
  } else if (n === 'sprong') {
    if (a >= 5) {
      ui.toast(
        `Sprong van ${a.toFixed(0)} meter! ${a > 22 ? 'De brandweer zit al in je auto' : a > 12 ? 'Zelfs de duiven keken op' : 'De vering vraagt overplaatsing aan'}`
      );
      addMoney(Math.round(a / 2));
    }
    if (a >= 12) egg('sprong');
  } else egg(n);
};
// ---- praatjes
const HOI = [
    'Hoi!',
    'Goeiemorgen! Of middag. Ik ben de tel kwijt',
    'Môgge',
    'Ha die buur',
    'Hé, jij daar met dat gezicht',
  ],
  TERUG = [
    'Hoi! Ken ik jou? Nee? Mooi zo',
    'Sorry, ik loop al een uur rondjes. Het is ook wel erg rond hier',
    'Heb je even? Nee? Ik ook niet',
    'Goedemorgen! Ik ga naar de markt voor kaas en roddels',
    'Weet jij waar mijn auto staat? Ik zie je er net in',
    'Lekker weertje hè. Zeg ik altijd, ook als het hagelt',
    'Ik kom uit Nieuwegein. Het grapje zit al in de naam',
    'Niet zo hard praten, de duiven luisteren mee',
    'Dag! Ik ben een npc, maar vertel het niet door',
    'Mijn fiets is gestolen. Door mij. Ik was hem vergeten',
    'Als je straks een eend van tien meter ziet: die is van mij',
    'Ze zeggen dat er om drie uur ’s nachts iets in het park landt',
    'De sneltram is snel. Vandaar de naam. Dat hebben ze goed bedacht',
    'Ik tel paaltjes. Het zijn er 8074. Vraag maar na',
    'Mooi jasje! Zelf gebreid? Nee? Jammer',
  ];
const REGEN = [
    'Lekker, gratis douche',
    'Buienradar zei droog. Buienradar is een optimist',
    'Ik ben niet nat, ik ben vloeibaar gekleed',
  ],
  NACHT = ['Wat doe jij nog op straat? Ik? Ik ben een lantaarnpaal', 'Stil hè. Te stil', 'Ik laat mijn schaduw uit'],
  SNEEUW = ['Pas op, het is glad. Vraag maar aan mijn stuitje', 'Winterbanden onder de rollator, aanrader'],
  SCHRIK = [
    'HÉ! Dit is een stoep!',
    'Kijk uit, joh!',
    'Rijbewijs bij een pakje boter gehaald?',
    'Mijn kroket!',
    'Ik heb je kenteken! Nou ja, de helft',
    'Oei oei oei!',
    'Dit ga ik in de buurtapp zetten!',
  ],
  HONK = ['Ja ja, ik hoor je wel', 'Toeter toeter, op mijn waterscooter', 'Mooie claxon. Cadeautje?'],
  AUTO = ['Ik zoek een parkeerplek sinds 2019', 'Volgens mijn navigatie rijd ik op zee', 'Tuut!'];
const near = (L, r) => {
  let b = null,
    bd = r;
  for (const h of L) {
    const d = Math.hypot(h.x - pl.x, h.z - pl.z);
    if (d < bd && Math.abs(h.y - pl.y) < 3) {
      bd = d;
      b = h;
    }
  }
  return b;
};
const lines = () =>
  season.name === 'winter' && Math.random() < 0.3
    ? SNEEUW
    : G.rain > 0.4 && Math.random() < 0.5
      ? REGEN
      : G.night > 0.7 && Math.random() < 0.5
        ? NACHT
        : TERUG;
let chat = 6,
  oopsT = 0;
G.roep = () => {
  if (inside.on || pl.mode !== 'walk') return;
  say(pl, pick(HOI), 1.8);
  const h =
    near(people, 9) ||
    near(
      seated.filter(q => !q.off),
      9
    );
  if (!h) {
    setTimeout(() => ui.toast('Je echo groet beleefd terug'), 900);
    return;
  }
  setTimeout(() => say(h, pick(h.L || lines()), 4), 700);
  if (++greet >= 10) egg('praat');
};
function oops(h) {
  if (G.time < oopsT) return;
  oopsT = G.time + 2.5;
  say(h, pick(SCHRIK), 2.6);
  if (pl.mode === 'car' && Math.abs(pl.v) > 6) heatUp(0.6, 'bijna een voetganger');
}
// ---- BOA op een scooter
const boa = {
  rol: 'boa',
  on: false,
  x: 0,
  y: 0,
  z: 0,
  h: 0,
  v: 0,
  s: 1.02,
  c1: [0.02, 0.04, 0.1],
  c2: [0.02, 0.02, 0.03],
  c3: [0.03, 0.02, 0.02],
  sc: 1,
  bc: [0.75, 0.75, 0.73],
};
let heat = 0,
  trail = [],
  cool = 0,
  fl = 0,
  stil = 0,
  foto = 0,
  flits = [],
  sm,
  blue;
export const wanted = () => polWanted();
/** boetes, flitspalen en de BOA horen bij vrij spelen, niet bij een dienst of een wedstrijd */ const strafbaar = () =>
  !G.gameMode || G.gameMode === 'vrij' || G.gameMode === 'gta';
function heatUp(k, why) {
  if (!strafbaar()) return;
  polHeatUp(k, why);
  const o = Math.ceil(heat);
  heat = Math.min(3, heat + k);
  cool = 14;
  const n = Math.ceil(heat);
  if (n > o && n === 3) spawnBoa();
}
const stars = () => {};
function spawnBoa() {
  if (boa.on) return;
  const q = trail[0] || { x: pl.x + 30, z: pl.z, y: pl.y };
  Object.assign(boa, { on: true, x: q.x, y: q.y, z: q.z, v: 0, h: 0 });
}
function boaStep(dt) {
  if (!strafbaar()) {
    if (boa.on || heat) {
      boa.on = false;
      heat = 0;
      trail.length = 0;
      stil = 0;
    }
    return;
  }
  const v = Math.abs(pl.v || 0);
  if (!inside.on && pl.mode !== 'drone') {
    const l = trail[trail.length - 1];
    if (!l || Math.hypot(l.x - pl.x, l.z - pl.z) > 1.6) {
      trail.push({ x: pl.x, y: pl.y, z: pl.z });
      if (trail.length > 34 && !boa.on) trail.shift();
      if (trail.length > 260) trail.shift();
    }
  }
  if (pl.mode === 'car' && v > 22.5 && Math.random() < dt * 0.22) heatUp(0.35, 'veel te hard');
  if (pl.mode === 'car' && [5, 14, 6].includes(ground(pl.x, pl.z, pl.y + 0.5).c) && v > 9 && Math.random() < dt * 0.6)
    heatUp(0.4, 'rijden over de stoep');
  for (const f of flits) {
    const d = Math.hypot(f.x - pl.x, f.z - pl.z);
    if (d < 9 && pl.mode === 'car' && v > 16.8 && G.time > (f.t || 0)) {
      f.t = G.time + 20;
      const e = $('flash');
      e.style.transition = 'none';
      e.style.opacity = 0.95;
      requestAnimationFrame(() => {
        e.style.transition = 'opacity .6s';
        e.style.opacity = 0;
      });
      sfx.shutter();
      addMoney(-Math.min(S.euro, 5));
      ui.toast(`Geflitst met ${(v * 3.6) | 0} km/u. € 5 boete. Je haar zat wel goed`);
      egg('flits');
      heatUp(0.5, 'geflitst');
    }
  }
  cool -= dt;
  if (cool < 0 && heat > 0) {
    const far = !boa.on || Math.hypot(boa.x - pl.x, boa.z - pl.z) > 55 || pl.mode === 'tram' || inside.on;
    if (far) {
      const o = Math.ceil(heat);
      heat = Math.max(0, heat - dt * 0.12);
      if (Math.ceil(heat) !== o) stars();
      if (heat < 1.8 && boa.on) {
        boa.on = false;
        ui.toast('Afgeschud. De BOA schrijft uit frustratie een lantaarnpaal op');
        egg('ontsnapt');
      }
    }
  }
  if (!boa.on) {
    stil = 0;
    return;
  }
  const q = trail[0],
    d = Math.hypot(boa.x - pl.x, boa.z - pl.z);
  if (d < 26) cool = Math.max(cool, 6);
  if (q && d > 2.6) {
    const dx = q.x - boa.x,
      dz = q.z - boa.z,
      l = Math.hypot(dx, dz);
    boa.v = lerp(boa.v, 12.4, 1 - Math.exp(-dt * 0.9));
    const st = Math.min(l, boa.v * dt);
    if (l > 0.01) {
      boa.x += (dx / l) * st;
      boa.z += (dz / l) * st;
      boa.h += angDiff(boa.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 7);
    }
    if (l - st < 0.3) trail.shift();
    boa.y = lerp(boa.y, ground(boa.x, boa.z, (q.y ?? boa.y) + 1).h, Math.min(1, dt * 12));
  } else boa.v *= 0.9;
  if (Math.random() < dt * 0.22 && d < 35)
    say(
      boa,
      pick([
        'Halt! In naam der gemeente!',
        'Ik schrijf je op! Hoe spel je dat?',
        'Stop! Of ik bel mijn collega! Die is vrij',
        'Dit is een 30-zone in mijn hart!',
        'Wacht even, mijn scooter hapert',
      ]),
      2.6
    );
  if (d < 4 && v < 2.2) {
    stil += dt;
    if (stil > 0.7) {
      const b = Math.min(S.euro, 15);
      addMoney(-b);
      big(
        'Bekeurd',
        pick([
          `€ ${b} voor ${pick(['te hard rijden', 'fout bestaan', 'een stoep die niet van jou is', 'opzettelijk toeteren'])}`,
          `€ ${b}. De BOA wenst u nog een fijne dag`,
          `€ ${b} en een foldertje over verkeersregels`,
        ])
      );
      sfx.bad();
      egg('bekeurd');
      heat = 0;
      stars();
      boa.on = false;
      trail.length = 0;
    }
  } else stil = 0;
}
// ---- vaste geheimen in de stad
const gold = [];
let duck,
  ufo,
  beam,
  crop,
  rid,
  thief,
  hk = 0,
  boardN = 0,
  idle = 0,
  mode = {},
  ramps = [];
const BORD = [
  ['Bazuinlaan', 'Stilte a.u.b. De Fagotlaan oefent, de Tubalaan geeft antwoord en de Paukenlaan heeft hoofdpijn.'],
  ['Muntplein', 'Gevonden: een gulden. Af te halen aan de balie, tussen 1998 en 2001.'],
  ['Plofsluis', 'Is nooit ontploft. Bedankt voor het wachten.'],
  ['Vreeswijk', 'Schippers, let op: de kapitein is altijd degene met de koffie.'],
  ['Historische plek', 'Op deze plek gebeurde in 1987 helemaal niets. Dat wordt elk jaar uitgebreid herdacht.'],
  ['Rotondemuseum', 'Nu te zien: de binnenbocht. Audiotour van drie kwartier. Uitgang: derde afslag.'],
  ['Gezocht', 'Parkeerplaats, liefst dichtbij, eventueel in ruil voor een goed gesprek.'],
  ['Uitzichtpunt', 'Bij helder weer ziet u hier de overkant.'],
  ['Waarschuwing', 'Loslopende stoeptegels. Niet aaien.'],
  ['Kunstwerk zonder titel', 'De kunstenaar kwam niet op een titel. Of op een kunstwerk.'],
  ['Verboden', 'te lezen wat hier staat. U bent nu in overtreding.'],
  ['Vogelgids', 'Eend: kwak. Duif: roekoe. Gans: rennen.'],
  ['Natuurmonument', 'Dit is een struik. Hij doet zijn best.'],
  ['Omleiding', 'Volg de pijlen. Er zijn geen pijlen. Succes.'],
  ['Trimbaan', 'Oefening 7: loop naar huis en ga even zitten.'],
  ['Wist u dat?', 'De inwoners van Nieuwegein Nieuwegeiners heten? Wij ook niet.'],
];
const spot = (x, z, R, r, C) => {
  for (let q = 0; q < R; q += 1.6)
    for (let a = 0; a < 6.28; a += 0.6) {
      const X = x + Math.cos(a) * q,
        Z = z + Math.sin(a) * q;
      if (C.includes(cls(X, Z)) && !collide({ x: X, z: Z }, r, ground(X, Z).h)) return [X, Z];
    }
  return null;
};
export const dbg = {
  get duck() {
    return duck;
  },
  get ufo() {
    return ufo;
  },
  get rid() {
    return rid;
  },
  gold,
  get ramps() {
    return ramps;
  },
  get flits() {
    return flits;
  },
  heat: k => heatUp(k, 'test'),
  boa,
};
const KP = [
  [58, 4],
  [-160, -60],
  [-385, -95],
  [-170, 300],
  [160, 690],
  [-205, 700],
  [-390, 560],
  [370, -600],
  [470, 230],
  [90, 130],
  [40, -1560],
  [95, -1320],
  [-560, -1560],
  [905, -1075],
  [610, 2230],
];
/** waar het droog is: abri's, marktkramen, en alles op wielen met een dak */
function schuilen() {
  elk('abri', (x, y, z, h) => daken.vast.push([x, z, h, 0.85, 2.1, y + 2.5]));
  for (const s of stalls) daken.vast.push([s.x, s.z, s.h, 1.45, 2.05, s.y + 2.35]);
  daken.rijdt = zet => {
    for (const t of trams)
      if (Math.abs(t.m[3].x - G.eye.x) < 160 && Math.abs(t.m[3].z - G.eye.z) < 160)
        t.m.forEach((m, i) => m.on && zet(m.x, m.z, m.h, MODS[i] / 2 + 0.1, 1.33, m.y + 3.3));
    const c = pl.mode === 'car' && pl.car,
      T_ = c && TYPES[c.type];
    if (T_)
      zet(
        c.x - Math.cos(c.h) * T_.L * 0.06,
        c.z + Math.sin(c.h) * T_.L * 0.06,
        c.h,
        T_.L * (T_.big ? 0.5 : 0.3),
        T_.w,
        c.y + T_.H * 0.93
      );
  };
}
export function buildFun(sc) {
  scene = sc;
  schuilen();
  bouwGrappen(sc);
  const L = [10, 5, 6, 14, 11, 2, 20];
  let b;
  // gouden kabouters
  b = new GB();
  b.mat(0.22, 1).col([0.95, 0.62, 0.12]);
  b.at(0, 0.16, 0).cyl(0.08, 0.11, 0.22, 14);
  b.at(0, 0.32, 0).sph(0.075, 14, 10);
  b.at(0.03, 0.27, 0, 0, 0, 0.3).sph(0.07, 12, 9);
  b.at(0, 0.47, 0).add(new T.ConeGeometry(0.08, 0.24, 14));
  for (const s of [0.05, -0.05]) b.at(0.03, 0.03, s).box(0.12, 0.06, 0.06);
  const gg = b.build(),
    gm = propMat();
  KP.forEach(([x, z], i) =>
    bij(x, z, () => {
      const q = spot(x, z, 40, 0.5, L);
      if (!q) return;
      const m = new T.Mesh(gg, gm);
      m.scale.setScalar(1.7);
      m.position.set(q[0], ground(q[0], q[1]).h, q[1]);
      m.rotation.y = i * 2;
      m.castShadow = true;
      sc.add(m);
      gold.push({ m, i, x: q[0], z: q[1] });
    })
  );
  // badeend van tien meter
  b = new GB().mat(0.28).col([0.95, 0.62, 0.02]);
  b.at(0, 1.9, 0).add(new T.SphereGeometry(1, 36, 22).scale(3.5, 2.2, 2.7));
  b.at(-3.0, 3.1, 0, 0, 0, 0.7).add(new T.ConeGeometry(1.1, 2.4, 18));
  b.at(1.5, 5.2, 0).sph(1.75, 30, 20);
  for (const s of [1, -1])
    b.at(-0.5, 2.5, s * 2.35, 0.15 * s, 0, 0.2).add(new T.SphereGeometry(1, 20, 12).scale(1.7, 1.0, 0.5));
  b.col([0.9, 0.22, 0.02])
    .at(3.15, 4.95, 0)
    .add(new T.SphereGeometry(1, 20, 10).scale(0.95, 0.28, 0.85));
  b.at(3.05, 4.7, 0).add(new T.SphereGeometry(1, 20, 10).scale(0.75, 0.18, 0.7));
  for (const s of [1, -1]) {
    b.col([0.9, 0.9, 0.88])
      .at(2.65, 5.75, s * 0.85)
      .sph(0.34, 14, 10);
    b.col([0.01, 0.01, 0.01])
      .at(2.9, 5.8, s * 0.93)
      .sph(0.2, 12, 8);
  }
  duck = new T.Mesh(b.build(), propMat());
  duck.castShadow = duck.receiveShadow = true;
  const V = (G.vaar || []).filter(v => v.n === 'Doorslag').sort((p, q) => q.p.length - p.p.length)[0];
  if (V) {
    const B = V.p,
      n = B.length / 3;
    let o = ((n * 0.9) | 0) * 3;
    for (let k = (n * 0.6) | 0; k < n; k++)
      if (
        [0, 1, 2, 3, 4, 5].every(j => kaartKlas(B[k * 3] + Math.cos(j) * 4.5, B[k * 3 + 1] + Math.sin(j) * 4.5) === 17)
      ) {
        o = k * 3;
        break;
      }
    duck.position.set(B[o], B[o + 2], B[o + 1]);
    duck.y0 = B[o + 2];
    sc.add(duck);
    things.push({
      get x() {
        return duck.position.x;
      },
      get z() {
        return duck.position.z;
      },
      r: 14,
      txt: () => 'Knijpen in de badeend',
      go() {
        sfx.kwak?.();
        duck.sq = 1;
        splash(duck.position.x, duck.y0, duck.position.z, 40);
        say(
          { x: duck.position.x, y: duck.y0 + 6, z: duck.position.z, s: 1 },
          pick(['PIEP', 'PIIIEEEP', 'Kwak. Eh, piep']),
          2.4
        );
        egg('eend');
      },
    });
  }
  // ufo met graancirkel
  b = new GB().mat(0.25, 0.85).col([0.42, 0.45, 0.5]);
  b.at(0, 0, 0).add(new T.SphereGeometry(1, 40, 14).scale(6, 1.05, 6));
  b.mat(0.05)
    .col([0.1, 0.3, 0.32])
    .at(0, 0.7, 0)
    .add(new T.SphereGeometry(2.4, 26, 12, 0, 7, 0, PI / 2));
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 2 * PI;
    b.mat(0.4, 0, 3)
      .col(
        [
          [0.2, 1, 0.5],
          [1, 0.3, 0.8],
          [0.3, 0.6, 1],
        ][k % 3]
      )
      .at(Math.cos(a) * 5.2, -0.32, Math.sin(a) * 5.2)
      .sph(0.28, 10, 7);
  }
  b.mat(0.4, 0.3).col([0.12, 0.55, 0.16]).at(0, 1.35, 0).sph(0.55, 14, 10);
  for (const s of [0.22, -0.22]) b.col([0.01, 0.01, 0.01]).at(0.42, 1.45, s).sph(0.16, 10, 7);
  ufo = new T.Mesh(b.build(), propMat());
  ufo.frustumCulled = false;
  ufo.visible = false;
  sc.add(ufo);
  let U0 = [-40, 780],
    bs = 1e9;
  for (let x = -330; x < 250; x += 9)
    for (let z = 600; z < 930; z += 9) {
      let n = 0;
      if (kaartKlas(x, z) !== 10) continue;
      treeHash.near(x, z, 30, t => {
        if (Math.hypot(t.x - x, t.z - z) < 30) n++;
      });
      for (let k = 0; k < 8; k++) if (kaartKlas(x + Math.cos(k) * 11, z + Math.sin(k) * 11) !== 10) n += 0.6;
      if (n < bs) {
        bs = n;
        U0 = [x, z];
      }
    }
  ufo.g = { x: U0[0], z: U0[1], y: grofT(U0[0], U0[1]) };
  beam = new T.Mesh(
    new T.CylinderGeometry(1.2, 6, 26, 32, 1, true).translate(0, -13, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { t: U.uTime },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 u;uniform float t;void main(){gl_FragColor=vec4(vec3(.3,1.,.6)*(.10+.14*u.y)*(.8+.2*sin(u.y*60.+t*9.)),1.);}',
    })
  );
  beam.frustumCulled = false;
  ufo.add(beam);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  g.strokeStyle = g.fillStyle = 'rgba(70,72,20,.85)';
  g.lineWidth = 16;
  for (const r of [230, 150, 60]) {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
  }
  for (let k = 0; k < 6; k++) {
    const a = (k * PI) / 3;
    g.beginPath();
    g.arc(Math.cos(a) * 190, Math.sin(a) * 190, 26, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
    g.lineTo(Math.cos(a) * 150, Math.sin(a) * 150);
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, 14, 0, 7);
  g.fill();
  const ct = new T.CanvasTexture(c);
  ct.colorSpace = T.SRGBColorSpace;
  bij(...U0, () => {
    ufo.g.y = ground(...U0).h;
    const cg = new T.PlaneGeometry(22, 22, 26, 26).rotateX(-PI / 2),
      P = cg.attributes.position;
    for (let i = 0; i < P.count; i++)
      P.setXYZ(i, P.getX(i) + U0[0], ground(P.getX(i) + U0[0], P.getZ(i) + U0[1]).h + 0.05, P.getZ(i) + U0[1]);
    cg.computeVertexNormals();
    crop = new T.Mesh(
      cg,
      new T.MeshStandardMaterial({
        map: ct,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      })
    );
    crop.receiveShadow = true;
    sc.add(crop);
  });
  // spookridder
  b = new GB().mat(0.35, 0.3, 3).col([0.1, 0.22, 0.3]);
  b.at(0, 1.1, 0).cap(0.3, 0.55, 6, 14);
  b.at(0, 1.78, 0).sph(0.21, 14, 10);
  b.at(0, 1.98, 0).add(new T.ConeGeometry(0.13, 0.22, 10));
  b.at(0, 0.45, 0).add(new T.ConeGeometry(0.46, 0.95, 16, 1, true));
  for (const s of [1, -1]) {
    b.at(0.05, 1.25, s * 0.42).cap(0.1, 0.5, 4, 8);
    b.at(0, 1.45, s * 0.36).sph(0.17, 10, 8);
  }
  b.bar(0.35, 0.5, 0.46, 0.35, 2.2, 0.46, 0.025);
  b.at(0.05, 1.15, -0.55).add(new T.CylinderGeometry(0.34, 0.34, 0.05, 16).rotateX(PI / 2));
  rid = new T.Mesh(
    b.build(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  rid.visible = false;
  sc.add(rid);
  rid.c = [143, 690];
  bij(143, 690, () => {
    rid.c = spot(143, 690, 40, 3, [10, 5, 6, 2]) || rid.c;
  });
  // flitspalen
  b = new GB().mat(0.4, 0.4).col([0.3, 0.31, 0.32]).at(0, 1.1, 0).cyl(0.09, 0.09, 2.2, 12);
  b.col([0.18, 0.19, 0.2]).at(0, 2.45, 0).cyl(0.24, 0.24, 0.75, 18);
  b.col([0.02, 0.02, 0.025]).mat(0.05).at(0.13, 2.45, 0).box(0.24, 0.42, 0.26);
  const FS = new Scatter(sc, b.build(), [], { R: 260, cap: 10 });
  for (const [x, z] of [
    [-300, -40],
    [120, -190],
    [-420, 260],
    [260, 80],
    [-40, -420],
    [-60, 420],
    [230, -1290],
    [-700, -1180],
    [560, 1480],
    [900, -720],
    [-1150, 420],
  ]) {
    const r = navigate(x, z, x + 60, z + 60, k => k <= 4);
    if (!r) continue;
    const p = r[r.length >> 1],
      q = r[Math.max(0, (r.length >> 1) - 1)],
      dx = p[0] - q[0],
      dz = p[1] - q[1],
      l = Math.hypot(dx, dz) || 1;
    flits.push({ x: p[0], z: p[1] });
    bij(
      p[0],
      p[1],
      () => {
        let sx = 0,
          sz = 0;
        for (let k = 3; k < 9; k += 0.5) {
          sx = p[0] - (dz / l) * k;
          sz = p[1] + (dx / l) * k;
          if (![1, 26, 3, 2].includes(cls(sx, sz))) break;
        }
        FS.add([sx, ground(sx, sz).h, sz, Math.atan2(dz, -dx), 1]);
      },
      12
    );
  }
  G.flits = flits;
  boards(sc);
  schansen(sc);
  sm = puntLamp(0x2255ff, 18, 1.6);
  sc.add(sm);
}
function boards(sc) {
  const cv = document.createElement('canvas');
  cv.width = 1364;
  cv.height = 1024;
  const g = cv.getContext('2d'),
    t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  const draw = () => {
    BORD.forEach(([a, s], i) => {
      const x = (i % 4) * 341,
        y = ((i / 4) | 0) * 256;
      g.fillStyle = '#0b3f9e';
      g.fillRect(x, y, 341, 256);
      g.fillStyle = '#fff';
      g.fillRect(x + 10, y + 74, 321, 172);
      g.font = '800 34px Overpass,Arial';
      g.fillText(a, x + 18, y + 50, 305);
      g.fillStyle = '#132';
      g.font = '600 25px Overpass,Arial';
      let l = '',
        yy = y + 108;
      for (const w of s.split(' ')) {
        if (g.measureText(l + w).width > 300) {
          g.fillText(l, x + 20, yy);
          l = '';
          yy += 31;
        }
        l += w + ' ';
      }
      g.fillText(l, x + 20, yy);
    });
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  const WHERE = [
      [30, -1530],
      [-548, -1572],
      [1985, -735],
      [600, 2215],
      [96, 20],
      [-60, 70],
      [-330, 160],
      [-200, 340],
      [20, 300],
      [130, 640],
      [-120, 610],
      [-250, 750],
      [-370, 500],
      [300, -80],
      [360, -520],
      [-120, -260],
    ],
    b = new GB();
  b.mat(0.5, 0.3).col([0.05, 0.06, 0.07]);
  for (const k of [0.52, -0.52]) b.at(0, 0.8, k).cyl(0.03, 0.03, 1.6, 8);
  b.col([0.06, 0.1, 0.22]).at(-0.03, 1.25, 0).box(0.04, 0.86, 1.14);
  const paal = b.build(),
    fm = patch(new T.MeshStandardMaterial({ map: t, roughness: 0.5 }), {
      key: 'leesbord',
      snow: '0.',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.8);',
    });
  WHERE.forEach(([x, z], i) =>
    bij(x, z, () => {
      const q = spot(x, z, 45, 0.8, [5, 10, 14, 6, 2]);
      if (!q) return;
      const y = ground(...q).h,
        h = hash2(i, 3) * 6.28,
        m = new T.Mesh(paal, propMat()),
        f = new T.BufferGeometry(),
        u = (i % 4) / 4,
        v = ((i / 4) | 0) / 4;
      f.setAttribute(
        'position',
        new T.Float32BufferAttribute([0.002, 0.84, 0.55, 0.002, 0.84, -0.55, 0.002, 1.66, -0.55, 0.002, 1.66, 0.55], 3)
      );
      f.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
      f.setAttribute('uv', new T.Float32BufferAttribute([u, v + 0.25, u + 0.25, v + 0.25, u + 0.25, v, u, v], 2));
      f.setIndex([0, 1, 2, 0, 2, 3]);
      m.castShadow = true;
      m.add(new T.Mesh(f, fm));
      m.position.set(q[0], y, q[1]);
      m.rotation.y = h;
      sc.add(m);
      things.push({
        x: q[0],
        z: q[1],
        r: 2.2,
        txt: () => 'Bord lezen',
        go() {
          ui.toast(`${BORD[i][0]}: ${BORD[i][1]}`);
          sfx.tick();
          read.add(i);
          if (read.size >= 8) egg('bord');
        },
      });
    })
  );
}
const tree = (x, z) => {
  let n = false;
  treeHash.near(x, z, 2.6, t => {
    if (Math.hypot(t.x - x, t.z - z) < 2.6) n = true;
  });
  return n;
};
/** schansen: op een lege strook van vijftig meter, in elke richting gezocht */
function schansen(sc) {
  const OK = [1, 2, 5, 7, 10, 14, 6, 22, 0, 13],
    b = new GB(),
    sl = Math.atan2(1.9, 10.4);
  b.mat(0.85);
  for (let k = 0; k < 14; k++) {
    b.col([0.36 - 0.08 * hash2(k, 7), 0.25 - 0.05 * hash2(k, 3), 0.13]);
    b.at(-4.85 + k * 0.75, ((k * 0.75 + 0.35) / 10.4) * 1.9 - 0.06, 0, 0, 0, sl).box(0.72, 0.07, 3.8);
  }
  b.col([0.75, 0.04, 0.03]);
  for (const w of [1.93, -1.93]) b.at(0, 0.99, w, 0, 0, sl).box(10.6, 0.16, 0.07);
  b.col([0.25, 0.17, 0.09]);
  for (const u of [5.1, 2.5, 0])
    for (const w of [1.6, -1.6]) b.at(u, (((u + 5.2) / 10.4) * 1.9) / 2, w).box(0.12, ((u + 5.2) / 10.4) * 1.9, 0.12);
  const geo = b.build();
  for (const [x, z] of [
    [90, 20],
    [-90, 90],
    [-260, -120],
    [230, -20],
    [-10, 700],
    [420, 200],
    [-420, 330],
    [60, -330],
    [60, -1480],
    [-430, -1480],
    [790, -1180],
    [520, 2100],
  ])
    bij(
      x,
      z,
      function* () {
        for (let r = 0; r < 90; r += 6)
          for (let a = 0; a < 6.28; a += 0.7) {
            const X = x + Math.cos(a) * r,
              Z = z + Math.sin(a) * r;
            yield;
            if (rand(X, Z) < 50 || things.some(t => Math.hypot(t.x - X, t.z - Z) < 9)) continue;
            for (let h = 0; h < 6.28; h += PI / 8) {
              const c = Math.cos(h),
                s = -Math.sin(h),
                y = ground(X, Z).h;
              let ok = true;
              for (let k = -20; k <= 32 && ok; k += 2) {
                const u = X + c * k,
                  v = Z + s * k,
                  g = ground(u, v);
                if (!OK.includes(g.c) || Math.abs(g.h - y) > 0.8 || collide({ x: u, z: v }, 2.2, g.h) || tree(u, v))
                  ok = false;
              }
              if (!ok) continue;
              for (let k = 0; k < 2; k++) {
                const l = 2.6,
                  u = -2.6 + k * 5.2;
                G.plats.push({ x: X + c * u, z: Z + s * u, c, s, l, w: 1.9, h: y + k * 0.95 - 0.02, sl: 0.95 });
              }
              ramps.push({ x: X, z: Z });
              const m = new T.Mesh(geo, propMat());
              m.position.set(X, y, Z);
              m.rotation.y = h;
              m.castShadow = m.receiveShadow = true;
              sc.add(m);
              return;
            }
          }
      },
      90
    );
}
// ---- geincodes
const CODES = {
  VUURWERK: ['Kijk omhoog boven de Doorslag!', () => G.startVuurwerk?.()],
  KOFFIE: ['Dubbele espresso. Je hart rent alvast vooruit', () => (pl.boost = 240)],
  STROOPWAFEL: ['Stroop in je schoenen: springen gaat nu vanzelf', () => (mode.spring = !mode.spring)],
  BETON: ['Je auto is nu van beton. Niemand duwt jou nog weg', () => (mode.beton = !mode.beton)],
  DISCO: ['Heel Nieuwegein danst', () => (mode.disco = !mode.disco)],
  SNELTRAM: [
    'De sneltram is nu écht snel',
    () => {
      mode.snel = !mode.snel;
      G.tramTurbo = mode.snel ? 1.9 : 1;
      setSign(mode.snel ? '99 Naar de maan' : null);
    },
  ],
  MAAN: [
    'De zwaartekracht is even naar Utrecht',
    () => {
      mode.maan = !mode.maan;
      G.grav = mode.maan ? 0.22 : 1;
    },
  ],
  DWERG: ['Klein maar dapper', () => (pl.s = pl.s === 0.45 ? 1 : 0.45)],
  REUS: ['Kijk uit voor de bovenleiding', () => (pl.s = pl.s === 2.6 ? 1 : 2.6)],
  EEND: ['Kwak kwak kwak kwak kwak', () => (mode.eend = !mode.eend)],
  ROTONDE: ['Alles draait. Niet misselijk worden', () => (mode.rot = 7)],
  GEIN: ['Dat is precies hoeveel het waard is', () => addMoney(100)],
  SNEEUW: ['Kerstkaart aan', () => G.R && document.querySelector('[name=sz][value=winter]').click()],
  NACHT: ['Wie heeft het licht uitgedaan?', () => (G.hour = 23)],
  KAAS: ['De tram rijdt nu op kaas', () => setSign('Gouda via jong belegen')],
  UFO: ['Ze zijn vroeg vandaag', () => (mode.ufo = !mode.ufo)],
};
export const modes = (G.pret = mode);
export function code(s) {
  if (G.geheimeCode?.(s)) {
    sfx.win();
    return true;
  }
  s = s.toUpperCase().replace(/[^A-Z]/g, '');
  const c = CODES[s];
  if (!c) {
    sfx.bad();
    ui.toast(pick(['Die code kent de gemeente niet', 'Helaas. Wel een mooi woord', 'Probeer eens iets met koffie']));
    return false;
  }
  c[1]();
  sfx.win();
  ui.toast(c[0]);
  egg('code');
  return true;
}
const KON = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
];
let ki = 0;
addEventListener('keydown', e => {
  idle = 0;
  if (e.repeat) return;
  ki = e.code === KON[ki] ? ki + 1 : e.code === KON[0] ? 1 : 0;
  if (ki === KON.length) {
    ki = 0;
    egg('konami');
    mode.disco = true;
    addMoney(30);
    ui.toast('30 levens extra. Je had er al oneindig, maar toch');
  }
});
addEventListener('mousemove', () => (idle = 0));
// ---- bijwerken
const IDLE = [
  'Je personage vraagt of je er nog bent',
  'Als je stil blijft staan, verklaart de gemeente je tot kunstwerk',
  'Een duif overweegt op je te landen',
];
let li = 0,
  clock = -1;
export function updateFun(dt) {
  if (!scene) return;
  updateGrappen(dt);
  hk = (hk + 1) % 6;
  boaStep(dt);
  chat -= dt;
  if (chat < 0) {
    chat = 3 + Math.random() * 5;
    if (!inside.on && bubbles.length < 3 && (pl.mode === 'walk' || pl.mode === 'bike')) {
      const h = near(
        people.filter(p => !p.said || G.time - p.said > 40),
        8
      );
      if (h) {
        h.said = G.time;
        say(h, pick(lines()), 4);
      }
    } else if (pl.mode === 'car' && Math.abs(pl.v) < 1 && Math.random() < 0.3) {
      const c = near(moving, 12);
      if (c)
        say(
          {
            get x() {
              return c.x;
            },
            get y() {
              return c.y;
            },
            get z() {
              return c.z;
            },
            s: 1,
          },
          pick(AUTO),
          3
        );
    }
  }
  if (G.honkPl && G.time - G.honkPl < 0.1) {
    const h = near(people, 14);
    if (h && Math.random() < 0.5) say(h, pick(HONK), 2.6);
    G.honkPl = 0;
  }
  for (const g of gold) {
    const on = !(S.gold ||= []).includes(g.i);
    g.m.visible = on;
    if (!on) continue;
    g.m.rotation.y += dt * 1.2;
    if (Math.random() < dt * 1.5)
      puff(
        2,
        g.x + Math.random() * 0.5 - 0.25,
        g.m.position.y + 0.8 * Math.random(),
        g.z + Math.random() * 0.5 - 0.25,
        0,
        0.6,
        0,
        0.025,
        0.5,
        [6, 4, 1],
        0.8
      );
    if (!inside.on && pl.mode !== 'drone' && Math.hypot(pl.x - g.x, pl.z - g.z) < (pl.mode === 'walk' ? 1.5 : 2.6)) {
      S.gold.push(g.i);
      addMoney(12);
      sfx.win();
      ui.toast(
        S.gold.length >= KP.length
          ? 'De kabouterraad is compleet. Ze stemmen unaniem voor een langere pauze'
          : `Gouden kabouter ${S.gold.length} van ${KP.length}: "${pick(['Eindelijk, mijn tuin is op', 'Zet me bij de barbecue', 'Niet aan mijn muts zitten', 'Ik was even weg'])}"`
      );
      save();
      if (S.gold.length >= KP.length) egg('kabouter');
    }
  }
  if (duck?.parent) {
    duck.sq = Math.max(0, (duck.sq || 0) - dt * 1.4);
    const w = duck.sq * Math.sin(duck.sq * 22) * 0.18;
    duck.scale.set(1 + w, 1 - w * 1.3, 1 + w);
    duck.position.y = duck.y0 - 0.35 + Math.sin(G.time * 0.9) * 0.12;
    duck.rotation.set(Math.sin(G.time * 0.7) * 0.04, G.time * 0.06, Math.sin(G.time * 0.8) * 0.04);
  }
  // ufo om drie uur 's nachts
  {
    const on = mode.ufo || (G.hour > 2.8 && G.hour < 3.7),
      u = ufo.g;
    ufo.k = lerp(ufo.k || 0, on ? 1 : 0, 1 - Math.exp(-dt * 0.8));
    ufo.visible = ufo.k > 0.01;
    if (ufo.visible) {
      ufo.position.set(
        u.x + Math.sin(G.time * 0.4) * 3 * (1 - (ufo.lift || 0)),
        u.y + 22 + (1 - ufo.k) * 260 + Math.sin(G.time * 1.3) * 0.5,
        u.z + Math.cos(G.time * 0.3) * 3
      );
      ufo.rotation.y = G.time * 0.9;
      const d = Math.hypot(pl.x - ufo.position.x, pl.z - ufo.position.z);
      if (ufo.k > 0.95 && d < 5.5 && pl.mode === 'walk' && !inside.on) {
        ufo.lift = Math.min(1, (ufo.lift || 0) + dt * 0.3);
        pl.vy = 5.2;
        pl.air = 1;
        if (pl.y > u.y + 17) {
          ufo.lift = 0;
          const p = pick(PLACES);
          $('flash').style.opacity = 1;
          setTimeout(() => ($('flash').style.opacity = 0), 300);
          place(p[2], p[3]);
          ui.toast(`Je bent teruggezet bij ${p[1]}. In je zak zit een parkeerkaart voor Andromeda`);
          egg('ufo');
        }
      } else ufo.lift = 0;
    }
  }
  {
    const on = G.night > 0.8 && (G.hour > 23 || G.hour < 4.5),
      a = G.time * 0.1,
      [x, z] = rid.c,
      R = 7;
    rid.visible = on;
    if (on) {
      rid.position.set(
        x + Math.cos(a) * R,
        ground(x + Math.cos(a) * R, z + Math.sin(a) * R).h + 0.15 + Math.sin(G.time * 1.6) * 0.1,
        z + Math.sin(a) * R
      );
      rid.rotation.y = -a - PI / 2;
      rid.material.opacity = 0.32 + 0.14 * Math.sin(G.time * 3);
      if (Math.hypot(pl.x - rid.position.x, pl.z - rid.position.z) < 7 && G.time - (rid.t || -99) > 9) {
        rid.t = G.time;
        say(
          { x: rid.position.x, y: rid.position.y, z: rid.position.z, s: 1.1 },
          pick([
            'WIE WEKT RIDDER VAN GEYN?',
            'Sinds 1333 zoek ik mijn kasteel. En nu staat er een parkeerplaats',
            'Heeft gij wellicht een oplader?',
            'Mijn paard is door de APK gezakt',
          ]),
          5
        );
        egg('ridder');
      }
    }
  }
  // de meeuw en de patat
  if (G.steal > 0) {
    G.steal -= dt;
    if (G.steal <= 0) thief = { t: 0 };
  }
  if (thief) {
    thief.t += dt;
    if (thief.t > 1.4 && !thief.d) {
      thief.d = 1;
      sfx.gak();
      say(
        {
          get x() {
            return pl.x;
          },
          get y() {
            return pl.y;
          },
          get z() {
            return pl.z;
          },
          s: 1,
        },
        'MIJN PATAT!',
        2.4
      );
      ui.toast('Een meeuw heeft je patat gestolen. Je boost is er vandoor');
      pl.boost = 0;
      egg('meeuw');
    }
    if (thief.t > 3.4) thief = null;
  }
  // tijd, stilstaan en modi
  const m = (G.hour * 60) | 0;
  if (m !== clock && strafbaar()) {
    if (m === 817) {
      ui.toast('13:37. De stad draait nu op l33t. 733n!');
      egg('1337');
    } else if (m === 720) ui.toast('Twaalf uur. Tijd voor een boterham met uitzicht op een rotonde');
    else if (m === 0) ui.toast('Middernacht. De verkeerslichten knipperen nu voor niemand');
    clock = m;
  }
  if (pl.mode === 'walk' && Math.abs(pl.v) < 0.1 && !inside.on && (G.gameMode || 'vrij') === 'vrij') {
    idle += dt;
    const n = Math.floor(idle / 20);
    if (n > li) {
      li = n;
      if (n <= 2) ui.toast(IDLE[n - 1]);
      if (n === 3) egg('stil');
    }
  } else {
    idle = li = 0;
  }
  if (mode.rot > 0) {
    mode.rot -= dt;
    for (const c of moving) c.h += dt * 7;
    G.spin = mode.rot;
  }
  if (mode.spring && pl.mode === 'walk' && pl.air < 0.05 && Math.abs(pl.v) > 0.5) {
    pl.vy = 5.5;
    pl.air = 0.2;
  }
  if (boa.on) {
    sm.position.set(boa.x, boa.y + 1.6, boa.z);
    sm.intensity = Math.sin(G.time * 14) > 0 ? 26 : 0;
  } else sm.intensity = 0;
  if (station() >= 0 && pl.mode === 'car') {
    heard.add(station());
    if (heard.size > 3) egg('radio');
  }
  if (pl.mode !== 'car') G.spin = 0;
}
/** wat erbij getekend wordt, na de voorbijgangers */
export function drawFun(put) {
  drawGrappen(put, h => drawHuman(h, h.x, h.y, h.z, h.h, h.v ? h.ph : h.ph + G.time * 1.5, h.pose, h.v || 0));
  if (boa.on && !G.kartActive) {
    put.biker(boa, 0, boa.h, 0);
  }
  if (thief) {
    const k = thief.t / 1.4 - 1,
      y = pl.y + 1.5 + Math.abs(k) * 9;
    put.bird('meeuw', pl.x + k * 12, y, pl.z + k * 7, Math.atan2(-7, 12), G.time * 11);
    if (thief.d) put.bird('meeuw', pl.x + k * 12 + 1.5, y + 0.7, pl.z + k * 7, -0.5, G.time * 12);
  }
}

// ---- geheimen en leesteksten die alleen hier kloppen; de rest zit in elke stad (spellen/grap)
const inStraat = (...n) => n.indexOf(streetAt(pl.x, pl.z)),
  dichtBij = (id, r) => {
    const p = PLACES.find(q => q[0] === id);
    return !!p && Math.hypot(p[2] - pl.x, p[3] - pl.z) < r;
  },
  /** alle straten van een rijtje binnen zoveel tellen */
  rondje = (straten, tellen) => (c, m) => {
    const i = inStraat(...straten);
    if (i >= 0) m[i] = G.time;
    return straten.every((_, k) => m[k] && G.time - m[k] < tellen);
  };
EIGEN_GEHEIM.push(
  {
    id: 'ng-kwartet',
    naam: 'Kwartet',
    tip: 'Loop of rijd binnen vijf minuten door de Fagotlaan, de Tubalaan, de Paukenlaan en Triangel',
    zin: 'Vier instrumenten en niemand die speelde. Toch mooi.',
    euro: 12,
    toets: rondje(['Fagotlaan', 'Tubalaan', 'Paukenlaan', 'Triangel'], 300),
  },
  {
    id: 'ng-munt',
    naam: 'Klinkende straten',
    tip: 'In Batau-Noord klinken drie straten naar geld: Dukatenburg, Souvereinburg en Penningburg',
    zin: 'Er lag op straat ook echt iets. Een dukaat was het niet.',
    euro: 3,
    toets: rondje(['Dukatenburg', 'Souvereinburg', 'Penningburg'], 300),
  },
  {
    id: 'ng-hoogzand',
    naam: 'Toch even gekeken',
    tip: 'Hoogzandveld is niet hoog en er ligt geen zand. Spring er vijf keer om het zeker te weten',
    zin: 'Nog steeds niet hoog. Je hebt het nu zelf gemeten.',
    euro: 5,
    toets(c, m) {
      if (!dichtBij('hoogzandveld', 130)) return false;
      m.n = (m.n || 0) + c.sprongen;
      return m.n >= 5;
    },
  },
  {
    id: 'ng-overkant',
    naam: 'Zwaaien naar Vianen',
    tip: 'Aan de Lekboulevard kijk je zo naar de overkant. Neem er een halve minuut voor',
    zin: 'Er zwaaide iemand terug. Of er hing een was.',
    euro: 6,
    toets: c => pl.mode === 'walk' && dichtBij('lek', 140) && c.stil > 25,
  }
);
EIGEN_TEKST.push(
  ['park', 'verboden', ['Let op, ganzen', 'De ganzen zijn van het park. Het park is van de ganzen.']],
  ['molen', 'plaquette', 'De molen draait met zijn staart naar de wind. Doe dat zelf ook eens. Rustig.'],
  ['tramcentrum', 'briefje', 'Lijn 20 of 21? Kies de mooiste. Ze vertrekken allebei zonder u.'],
  ['fort', 'plaquette', 'De vijand kwam nooit. Hij schijnt nog wel te hebben gebeld.'],
  ['plofsluis', 'verboden', ['Niet op drukken', 'Er is geen knop. Wij zeggen het voor de zekerheid.']],
  ['zuid', 'briefje', 'Eindpunt. Verder dan dit is lopen, en dan is het al snel de Lek.'],
  ['oudesluis', 'plaquette', 'Hier wachtten schippers op hun beurt. Eentje had het naar zijn zin en deed alsof.'],
  ['hoogzandveld', 'verboden', ['Bergschoenen', 'zijn in Hoogzandveld niet verplicht.']]
);
