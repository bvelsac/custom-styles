# Vintage 80s cijfers

Amberkleurige dot-matrix-cijfers in de stijl van oude monochrome CRT-schermen, in HTML, CSS en een klein beetje JavaScript.

Open [`index.html`](index.html) rechtstreeks in een browser: de pagina toont de getallen 1 tot 100.

## Opbouw

- Elk cijfer is een **5×5-raster** van losse pixels (`.digit` met 25 × `.dot`).
- Elke pixel is iets hoger dan breed: **5 × 7 px** (4 × 6 px onder 768 px schermbreedte).
- Actieve pixels (`.dot.on`) zijn amber `#FF9500` met een lichte gloed; uitgeschakelde pixels blijven als donkerbruin raster zichtbaar.
- Tussen de cijfers van een meercijferig getal staat een smalle spacer (`.digit-spacer`).
- Over de hele kaart ligt een subtiel scanline-effect (`.container::after`).

De patronen voor 0–9 staan in het object `dotPatterns` in het script: telkens 25 waarden (`1` = aan, `0` = uit), rij per rij van boven naar onder.

## Hergebruik

`createNumber(n)` geeft een kant-en-klaar element terug voor elk geheel getal; `createDigit(c)` voor één cijfer. De CSS-klassen `.dot-matrix`, `.digit`, `.dot`, `.dot.on` en `.digit-spacer` kun je zo overnemen in een andere pagina.

*Oorsprong: gesprek "Vintage 80s cijfers in HTML en CSS" (januari 2026), laatste versie met amber kleur en spacer.*
