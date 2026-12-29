// Ondertitels onder in beeld, en de omroep van Cityplaza met berichten waar niemand op zat te wachten.
import { G, overdekt } from '../../engine/kern/core.js';
import { sfx, speak } from '../../engine/geluid/audio.js';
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
export function ondertitel(t, wie = 'Omroep', s) {
  if (!el) maak();
  el.firstChild.textContent = wie;
  el.lastChild.textContent = t;
  el.classList.add('on');
  tot = G.time + (s || 2.6 + t.length * 0.062);
}
export const praatNog = () => G.time < tot;
/** een echt omroepbericht: drie tonen, de stem en de ondertitel */
export function roepOm(t, wie = 'Omroep Cityplaza') {
  sfx.omroep();
  ondertitel(t, wie, 3.6 + t.length * 0.066);
  if (G.w3 !== 0) setTimeout(() => speak(t), 1150);
  omT = 50 + Math.random() * 50;
}
const ALTIJD = [
  'De roltrap doet het weer. Geniet ervan zolang het duurt.',
  'Er is een paraplu gevonden. Hij is ongedeerd, maar wel binnenstebuiten.',
  'De eigenaar van een grijze auto wordt verzocht zich te melden. Het zijn er driehonderdveertig.',
  'Wegens succes is de rij bij kassa twee verlengd.',
  'Beste klanten, rennen in de Passage is niet nodig. Alles ligt er straks ook nog.',
  'Bij de balie ligt één handschoen. Links. Leer. Eenzaam.',
  'Over tien minuten is het tien minuten later. Dank u voor uw aandacht.',
  'De lift is niet kapot. Hij denkt na.',
  'Er is een tas vol tassen gevonden. De eigenaar weet zelf wel waarom.',
  'De gratis wifi heet Gratis Wifi. Het wachtwoord is minder gratis.',
  'De collega die hier normaal omroept is met vakantie. Ik ben eigenlijk van de schoenen.',
  'Dank aan de meneer die net de deur openhield. Het is een schuifdeur, maar het gebaar telt.',
  'Let op de afstap. En op de opstap. Eigenlijk op alles wat stapt.',
  'In de Passage staat een winkelwagen zonder eigenaar. Loop rustig door en maak geen oogcontact.',
  'Op de verdieping: het Museum van de Ene Sok. Toegang gratis, tweede sok welkom.',
  'De eigenaar van de fiets met het blauwe slot: het slot staat er nog.',
  'Dit is een test. U bent geslaagd.',
  'Wie de laatste roomsoes heeft: wij zijn niet boos, alleen teleurgesteld.',
  'Het plafond is van hout. Dat wilden we gewoon even zeggen.',
  'De beveiliger op het karretje heeft gelijk. Altijd. Dat scheelt een gesprek.',
];
const lijst = () => {
  const L = [...ALTIJD],
    h = G.hour;
  if (G.rain > 0.3)
    L.push(
      'Buiten regent het. Binnen niet. Verder niets.',
      'De paraplubak is vol. De paraplubak was een plantenbak.',
      'Buiten regent het. Binnen niet. Verder niets.'
    );
  if (G.snow > 0.5) L.push('Wie zijn sneeuwpop mee naar binnen neemt, dweilt zelf.');
  if (h < 10.5)
    L.push(
      'Goedemorgen. De winkels zijn open. De winkeliers nog niet helemaal.',
      'Goedemorgen. De koffie loopt, wij nog niet.'
    );
  if (h > 11.8 && h < 13.8) L.push('Het is lunchtijd. De broodjes zijn op de hoogte gebracht.');
  if (h > 16.5 && h < 19) L.push('Weet u al wat u eet? Wij ook niet.');
  if (h > 20.8)
    L.push(
      'Wij sluiten straks. Dat is een belofte, geen dreigement.',
      'Wij sluiten straks. Pakt u rustig uw spullen. Van wie ze ook zijn.'
    );
  return L;
};
let omT = 13,
  vorig = '',
  wacht = [];
export const omroepLijst = lijst;
/** zet een bericht vooraan in de rij */ export const omroepStraks = t => {
  if (!wacht.includes(t)) wacht.push(t);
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
    while (t === vorig);
  }
  vorig = t;
  roepOm(t);
}
