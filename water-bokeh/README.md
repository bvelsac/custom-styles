# Water-bokeh

Een rustige, geanimeerde achtergrond: onscherpe lichtvlekken die schitteren zoals zonlicht op water, gezien door een lens die niet scherpgesteld is. Monochroom of licht getint, met filmkorrel en een zachte vignettering.

Open [`index.html`](index.html) rechtstreeks in een browser. Rechtsonder staan de knoppen **Instellingen** (toets `H` toont of verbergt het paneel) en **JS Config & Code**.

## Instellingen

| Groep | Wat |
| --- | --- |
| Basiskleur | De kleur van de waterdiepte, met voorkeuzes Zwart, Donker, Grijs, Warm en Blauw |
| Oppervlakte | Volledig scherm, of een vlak met een eigen breedte en hoogte |
| Bokeh | Aantal vlekken, vlekgrootte, onscherpte, snelheid van de schittering, contrast |
| Filmkorrel en camera | Sterkte en grofheid van de korrel, een lichte trilling zoals bij een telelens |

De grootte van een vlek volgt uit de oppervlakte en het aantal vlekken (straal ∝ √(oppervlakte / aantal)), zodat het beeld bij elke schermgrootte even vol blijft. De vlekken liggen op een rooster met willekeurige verschuiving, zodat ze egaal verdeeld zijn.

## Hergebruik

De klasse `BokehShimmerBackground` in het script heeft zelf geen afhankelijkheden; alleen het bedieningspaneel van de demo gebruikt Tailwind (CDN) en Google Fonts.

```js
const achtergrond = new BokehShimmerBackground({
  container: '#mijn-achtergrond',  // element of selector
  baseColor: '#141414',
  count: 120,
  sizeMultiplier: 1.1,
  blur: 55,           // 0-100
  speed: 1.0,         // 0.1-3
  contrast: 1.2,      // 0.5-2
  grainOpacity: 0.15, // 0-1
  grainScale: 1.5,    // 1-4
  cameraShake: 0      // 0-100
});
achtergrond.updateConfig({ baseColor: '#101824' }); // live aanpassen
achtergrond.destroy();                               // opruimen
```

De knop **JS Config & Code** geeft dezelfde code, ingevuld met de instellingen van het moment.

Zuinig: het tekent op een verkleind canvas met vooraf gemaakte, al vervaagde sprites, de filmkorrel is een vaste laag, en de animatie pauzeert als het vlak buiten beeld is of het tabblad niet zichtbaar.
