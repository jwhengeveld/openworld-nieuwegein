// Ondertitels onder in beeld, en de omroep van Cityplaza met berichten waar niemand op zat te wachten.
import { G, overdekt } from '../../engine/kern/core.js';
import { sfx, speak } from '../../engine/geluid/audio.js';
import { t as tekst } from './taal/index.js';
import nl from './taal/nl.js';
let el,
  tot = 0;
const maak = () => {
  const st = document.createElement('style');
  st.textContent =
    '#ondertitel{position:absolute;left:50%;bottom:12px;transform:translate(-50%,10px);max-width:min(600px,calc(100vw - 32px));width:max-content;background:rgba(6,28,72,.86);border-radius:8px;padding:7px 18px 4px;text-align:center;text-shadow:none;font-size:17px;line-height:1.28;font-weight:600;opacity:0;transition:opacity .3s,transform .3s;pointer-events:none;text-wrap:balance}#ondertitel.on{opacity:1;transform:translate(-50%,0)}#ondertitel small{display:block;font-size:13px;font-weight:400;opacity:.85;line-height:1.15}@media(min-width:761px){#ondertitel{max-width:min(600px,calc(100vw - 560px))}}@media(max-width:760px),(max-height:520px){#ondertitel{bottom:calc(17% + 62px);font-size:16px}}';
  document.head.append(st);
  el = document.createElement('p');
  el.id = 'ondertitel';
  el.style.margin = '0';
  el.setAttribute('role', 'status');
  el.append(document.createElement('small'), document.createElement('span'));
  (document.getElementById('hud') || document.body).append(el);
};
/** laat een gesproken zin zien; wie = wie er praat */
export function ondertitel(t, wie = tekst('omroepNaam.kort'), s) {
  if (!el) maak();
  el.firstChild.textContent = wie;
  el.lastChild.textContent = t;
  el.classList.add('on');
  tot = G.time + (s || 2.6 + t.length * 0.062);
}
export const praatNog = () => G.time < tot;
/** een echt omroepbericht: drie tonen, de stem en de ondertitel. De stem is Nederlands, dus die leest altijd de Nederlandse zin; de ondertitel volgt de speler */
export function roepOm([groep, i], wie = tekst('omroepNaam.cityplaza')) {
  const t = nl.omroep[groep][i],
    zin = tekst.lijst('omroep.' + groep)[i] ?? t;
  sfx.omroep();
  ondertitel(zin, wie, 3.6 + zin.length * 0.066);
  if (G.w3 !== 0) setTimeout(() => speak(t), 1150);
  omT = 50 + Math.random() * 50;
}
/** welke berichten nu kunnen, als [groep, nummer] onder omroep in taal/ */
const lijst = () => {
  const L = [],
    h = G.hour,
    erbij = k => nl.omroep[k].forEach((_, i) => L.push([k, i]));
  erbij('altijd');
  if (G.rain > 0.3) erbij('regen');
  if (G.snow > 0.5) erbij('sneeuw');
  if (h < 10.5) erbij('ochtend');
  if (h > 11.8 && h < 13.8) erbij('lunch');
  if (h > 16.5 && h < 19) erbij('eten');
  if (h > 20.8) erbij('sluit');
  return L;
};
let omT = 13,
  vorig = '',
  wacht = [];
export const omroepLijst = lijst;
/** zet een bericht vooraan in de rij */ export const omroepStraks = t => {
  if (!wacht.some(w => w.join() === t.join())) wacht.push(t);
  omT = Math.min(omT, 5);
};
export function updateOmroep(dt, pl) {
  if (el && G.time > tot) el.classList.remove('on');
  if (!G.halOpen || G.time < tot) return;
  const e = G.eye;
  if (!(e.x > -318 && e.x < -64 && overdekt(e.x, e.z, e.y)) || pl.lift) return;
  if ((omT -= dt) > 0) return;
  let t = wacht.shift();
  if (!t) {
    const L = lijst();
    do t = L[(Math.random() * L.length) | 0];
    while (nl.omroep[t[0]][t[1]] === vorig);
  }
  vorig = nl.omroep[t[0]][t[1]];
  roepOm(t);
}
