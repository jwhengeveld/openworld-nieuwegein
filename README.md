<!-- gemaakt met uitgeven; haal deze regel weg als je het zelf wilt bijhouden -->
# Nieuwegein

Heel Nieuwegein op ware grootte met Cityplaza, Fort Jutphaas, Vreeswijk, tram 20/21 en live data.

[![Speel deze stad](knop.svg)](https://jwhengeveld.github.io/openworld-engine/spel/?pakket=jwhengeveld/openworld-nieuwegein)

Versie 2.2.0, 101 MB. Gemaakt door Jan Willem Hengeveld voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine).

## Spelen

Klik op de knop, of open het spel en kies bij Instellingen "Bijwerken of iets toevoegen", dan "Stad of spel van iemand anders toevoegen". Vul `jwhengeveld/openworld-nieuwegein` in.

Dit pakket bevat eigen code. Die draait in het spel bij de speler en kan alles wat het spel kan. De speler ziet dat voor het toevoegen en kan de code bij Instellingen uitzetten.

## Hoe dit met de engine werkt

Deze repository bevat alleen de stad. Het spel zelf, de Openworld Engine, staat ergens anders en verandert hier niet door.

In `pack.json` staat van elk bestand de grootte en een controlegetal (SHA-256). Het spel leest eerst die lijst en haalt daarna alleen op wat het nog niet heeft. Elk bestand wordt nagekeken en dan op het apparaat van de speler bewaard. Er zit geen server tussen: de bestanden komen rechtstreeks van hier.

Staat er in `pack.json` een hoger nummer bij `versie`, dan biedt het spel de nieuwe versie aan wie dit pakket al heeft. Alleen de bestanden die veranderd zijn worden opnieuw opgehaald.

`engineMin` (hier 2.4.1) is de laagste versie van de engine waarmee dit werkt. Een ouder spel weigert het pakket en zegt waarom.

Iedereen kan dit pakket toevoegen door in het spel `jwhengeveld/openworld-nieuwegein` in te vullen. In de lijst van goedgekeurde steden en spellen, die het spel zelf laat zien, komt het pas als de maker van de engine het in `aanbod.json` van de engine zet.

Meer hierover: [het formaat van een pakket](https://github.com/jwhengeveld/openworld-engine/blob/main/docs/STADSPAKKET.md) en [het aanbod](https://github.com/jwhengeveld/openworld-engine/blob/main/docs/AANBOD.md).

## Voor de maker

1. Wijzig wat je wilt en hoog `versie` op in `pack.json` en `stad.json`.
2. Draai in de map van de engine `node tools/compileer.mjs uitgeven <deze map>` en daarna `node tools/compileer.mjs nakijken <deze map>`. Zonder de eerste stap kloppen de controlegetallen niet meer.
3. Push. Zet eenmalig GitHub Pages aan: Settings, Pages, Deploy from a branch, `main`, `/ (root)`. Het pakket staat dan op `https://jwhengeveld.github.io/openworld-nieuwegein/`.
4. Zet eenmalig bij About (het tandwiel op de voorpagina van de repository) het onderwerp `openworld-stad`. Dan verschijnt het vanzelf in het spel in de lijst van anderen. Goedkeuring is niet nodig.

## Bronnen en licentie

- BGT, BAG, AHN en luchtfoto: Kadaster, PDOK en Het Waterschapshuis
- Kaartgegevens: © OpenStreetMap-bijdragers (ODbL)

- gegevens: zie bronvermelding
- code: zie LICENSE
- beelden: zie LICENSE

Zie ook `LICENSE`. Kaartgegevens houden de licentie van hun bron.
