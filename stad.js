// Nieuwegein: alles wat de kaart niet weet. Gebouwen die met de hand zijn nagebouwd, de bewoners van Cityplaza en de grappen.
import './stadtekst.js';
import { G } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { EGGS } from '../../spellen/klus.js';
import { buildPlaza, updatePlaza } from './plaza.js';
import { buildInrichting, updateInrichting, doodle } from './inrichting.js';
import { buildPlein, updatePlein } from './plein.js';
import { updateGasten, drawGasten } from './gasten.js';
import { liftThing, liftSpeler, inCabine } from './lift.js';
import { buildGarage, updateGarage, garageInfo } from './garage.js';
import { bouwLantaarnstede } from './lantaarnstede.js';
import { bouwFort, stapFort } from './fort.js';
import { buildMolen, spinMolen } from './molen.js';
import { buildBakens, updateBakens } from './bakens.js';
import { buildBuurt } from './buurt.js';
import { dbg, buildFun, updateFun, drawFun, code, egg, wanted } from './fun.js';

// Cityplaza en het Stadsplein
haak('bouwWinkels', async (sc, uni) => {
  G.doodle = doodle();
  await buildPlaza(sc, uni);
  await buildInrichting(sc, uni);
  await buildPlein(sc, uni);
});
haak('trek', (x, z) => {
  updatePlaza(x, z);
  updateInrichting(x, z);
  updatePlein(x, z);
});
haak('leven', updateGasten);
haak('mensen', drawGasten);
haak('ding', liftThing);
haak('meerijden', liftSpeler);
haak('binnenin', inCabine);

// gebouwen
haak('bouw', sc => {
  buildGarage(sc, bouwLantaarnstede);
  bouwFort(sc);
});
haak('bouwLaat', sc => {
  buildFun(sc);
  buildMolen(sc);
  buildBakens(sc);
  buildBuurt(sc);
});
haak('omgeving', dt => {
  spinMolen(dt);
  updateBakens(dt);
});
haak('stap', (dt, pl) => {
  updateGarage(dt, pl);
  stapFort(dt, pl);
});

// grappen en geheimen
haak('pret', updateFun);
haak('teken', drawFun);
haak('code', code);
G.proef = { dbg, egg, wanted, garageInfo, EGGS };
