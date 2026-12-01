# Viewmaster-keuzewiel

Een keuzelijst voor invoervelden in de geest van de oude viewmaster. De actieve waarde staat in het veld, op de 21-uurpositie. De andere waarden staan op een halve draaischijf die over het veld uitklapt. Het veld kan alleen een waarde uit de lijst bevatten of leeg zijn.

- [`index.html`](index.html): demo die je rechtstreeks in de browser opent, met vier manieren om een lijst op te geven
- [`voorbeelden/extern.html`](voorbeelden/extern.html): configuratie uit een apart JSON-bestand, lijsten via URL, velden die later worden toegevoegd (alleen via een webserver)

Er is geen build-stap en er zijn geen afhankelijkheden: twee bestanden, `viewmaster.js` en `viewmaster.css`.

## Snel aan de slag

```html
<link rel="stylesheet" href="viewmaster.css">
<script src="viewmaster.js" defer></script>

<input class="viewmaster" data-vm-items="Vraag|Antwoord|Repliek">
```

Elk `<input>` met de klasse `viewmaster` wordt automatisch een wiel. Dat geldt ook voor velden die pas later in de pagina komen (bv. via XHR of een editor); die worden opgepikt via een MutationObserver. Velden die uit de pagina verdwijnen, ruimen hun wiel op.

## Waar komt de lijst vandaan?

Er zijn vier bronnen. Ze zijn per veld te combineren met de configuratielagen hieronder.

| Bron | Voorbeeld |
| --- | --- |
| **Waarden** (`items`) | `data-vm-items="Vraag\|Antwoord\|Repliek"` of als JSON: `data-vm-items='[{"label":"Frans","value":"fr"}]'` |
| **Getallenreeks** (`range`) | `data-vm-range="0 50 0.125"`: min, max, stap. Weergave volgens de taal van de pagina (`49,75`), opgeslagen waarde met punt (`49.75`) |
| **URL** (`src`) | `data-vm-src="/api/sprekers.json"`: elk endpoint dat JSON teruggeeft, bv. een XQuery in eXist-db. Antwoorden worden per URL gecachet, dus twintig sprekervelden doen één request |
| **`<datalist>`** | `<input class="viewmaster" list="talen">`: wordt gebruikt als geen andere bron is opgegeven. De native suggesties van de browser worden uitgeschakeld |

Een lijst is een array van strings, of van objecten `{ "label": "Frans", "value": "fr" }`. Een object `{ "items": [...] }` mag ook. Het **label** is wat in het veld staat. De **value** is wat je opslaat (zie `valueTarget`). Zonder `value` zijn ze gelijk.

## Configureren

Opties komen uit vijf lagen. Elke laag overschrijft de vorige:

1. ingebouwde standaardwaarden
2. `defaults` in de configuratie
3. een **benoemde lijst** in de configuratie, opgeroepen met `data-vm="naam"`
4. `data-vm-*`-attributen op het veld
5. opties in JavaScript (`Viewmaster.attach(veld, {...})`)

De bron (`items`, `range` of `src`) komt altijd in zijn geheel uit de hoogste laag die er een opgeeft.

### Configuratiebestand

Het handigste voor een toepassing met veel formulieren: definieer de lijsten één keer en verwijs ernaar met een naam.

```json
{
  "defaults": { "wrap": false },
  "lists": {
    "spreker": { "src": "sprekers.json", "valueTarget": "#spreker-id" },
    "taal":    { "items": [{ "label": "Nederlands", "value": "nl" }, { "label": "Frans", "value": "fr" }], "wrap": true },
    "minuut":  { "range": [0, 59, 1], "wrap": true, "radius": 150 },
    "type":    ["Vraag", "Antwoord", "Repliek"]
  }
}
```

```html
<input class="viewmaster" data-vm="spreker">
```

Een lijst kan ook gewoon een array zijn (zoals `type` hierboven). Een relatieve `src` in een configuratiebestand verwijst naar een plek naast dat bestand.

Er zijn drie manieren om de configuratie te laden:

```html
<!-- 1. als bestand (via een webserver) -->
<script src="viewmaster.js" data-config="viewmaster.config.json" defer></script>

<!-- 2. inline in de pagina (werkt ook als je het HTML-bestand rechtstreeks opent) -->
<script type="application/json" id="viewmaster-config">{ "lists": { ... } }</script>

<!-- 3. in JavaScript -->
<script>Viewmaster.configure({ lists: { ... } });</script>
```

### Opties

| Optie | Attribuut | Standaard | Betekenis |
| --- | --- | --- | --- |
| `wrap` | `data-vm-wrap` | `false` | De schijf draait door: na de laatste waarde volgt de eerste |
| `items` | `data-vm-items` | | Bron: waarden, gescheiden door `\|` of als JSON |
| `range` | `data-vm-range` | | Bron: `"min max stap"` of `[min, max, stap]` |
| `src` | `data-vm-src` | | Bron: URL die JSON teruggeeft |
| `valueTarget` | `data-vm-value-target` | | CSS-selector van een veld (bv. `<input type="hidden">`) dat de `value` van de keuze krijgt. Bij het laden werkt het ook omgekeerd: staat daar al een waarde, dan toont het wiel het bijhorende label |
| `step` | `data-vm-step` | `auto` | Graden tussen twee waarden. `auto` leidt dit af van lettergrootte en straal |
| `visible` | `data-vm-visible` | `72` | Hoeveel graden boven en onder 21 uur nog zichtbaar zijn |
| `radius` | `data-vm-radius` | `190` | Straal van de schijf in px |
| `inset` | `data-vm-inset` | `26` | Afstand van de waarden tot de rand van de schijf in px |
| `decor` | `data-vm-decor` | `true` | Memphis-confetti op de schijf |
| `fold` | `data-vm-fold` | `true` | Accentongevoelig zoeken: `noel` vindt `Noël` |
| `clearable` | `data-vm-clearable` | `true` | Backspace of Delete in een leeg, open veld maakt het veld leeg |
| `locale` | `data-vm-locale` | taal van de pagina | Getalnotatie voor `range` |
| `grouping` | `data-vm-grouping` | `false` | Duizendtallen groeperen voor `range` |
| `emptyText` | `data-vm-empty-text` | `geen overeenkomst` | Melding als niets overeenkomt |
| `loadingText` | `data-vm-loading-text` | `laden…` | Melding terwijl een `src` laadt |

Booleaanse attributen mogen leeg zijn (`data-vm-wrap`). `false`, `0`, `nee` en `off` zetten ze uit.

## Gedrag

- **Openen**: klikken in het veld, een teken typen, een pijltjestoets, of scrollen terwijl het veld de focus heeft. Met Tab naar het veld gaan opent het wiel niet, zodat je vlot door een formulier kunt tabben.
- **Draaien**: pijltjes (↓ → volgende, ↑ ← vorige), PageUp/PageDown, Home/End, het scrollwiel, slepen op de schijf, of klikken op een waarde.
- **Typen** filtert op het begin van de string. Wat je typt staat in een zwart kadertje, de aanvulling tot de eerste treffer erachter. Zonder treffer blijft je invoer staan, met de melding eronder.
- **Kiezen**: Enter, Tab, klikken op de actieve waarde, of het veld verlaten. **Esc** zet de vorige waarde terug.
- **Leegmaken**: Backspace of Delete in een leeg veld.
- Een beginwaarde die niet in de lijst staat, wordt bij het laden gewist en in de console gemeld.
- Scrollen boven een veld zonder focus scrollt gewoon de pagina.
- Een formulier-reset wordt gevolgd.

## Events

Op het invoerveld, allemaal bubbelend:

| Event | Wanneer | `detail` |
| --- | --- | --- |
| `input`, `change` | er is een andere waarde gekozen of het veld is leeggemaakt | |
| `viewmaster:select` | idem | `{ label, value, item }`; `item` is het oorspronkelijke lijstelement |
| `viewmaster:open` / `viewmaster:close` | het wiel gaat open of dicht | |

```js
document.addEventListener('viewmaster:select', e => console.log(e.target.name, e.detail.value));
```

## JavaScript-API

```js
await Viewmaster.ready;                       // klaar met configuratie laden en velden koppelen

Viewmaster.configure({ defaults, lists });    // configuratie toevoegen; gekoppelde velden laden opnieuw
Viewmaster.load('pad/config.json');           // configuratiebestand laden (Promise)
const wiel = Viewmaster.attach(veld, { wrap: true, items: [...] });
Viewmaster.get(veld);                         // controller van een veld, of null
Viewmaster.detach(veld);                      // wiel verwijderen, veld wordt weer gewoon
Viewmaster.init(container);                   // alle .viewmaster-velden in container koppelen
Viewmaster.selector = 'input.kies';           // andere klassennaam, vóór het laden van de pagina

wiel.value;          // opgeslagen waarde van de keuze
wiel.label;          // zichtbaar label
wiel.setValue('fr'); // op label of value; false als die niet in de lijst staat
wiel.setItems([...]);
wiel.open(); wiel.close(); wiel.reload(); wiel.destroy();
```

Automatisch koppelen uitzetten: `<script src="viewmaster.js" data-auto="false">`. Gebruik dan zelf `attach` of `init`.

## Stijl

Alle kleuren zijn CSS-variabelen in `viewmaster.css`. Je kunt ze op `:root` of op een container overschrijven:

| Variabele | Voor |
| --- | --- |
| `--vm-active-bg`, `--vm-active-ink`, `--vm-active-border` | actieve waarde en het open veld (pastelrood) |
| `--vm-item-bg`, `--vm-item-ink` | overige waarden (lichtgeel) |
| `--vm-far-ink` | uiterste waarden als er nog meer volgen |
| `--vm-typed-border` | kadertje rond de getypte tekst |
| `--vm-arrow` | aanwijsdriehoekje |
| `--vm-disc-bg`, `--vm-edge` | schijf en randen |
| `--vm-none-bg`, `--vm-none-ink` | melding "geen overeenkomst" |
| `--vm-c1` … `--vm-c5` | Memphis-confetti |
| `--vm-z` | z-index van het wiel (standaard 1000) |

Donkere modus: `<html data-theme="dark">`, of `<html data-theme="auto">` om de systeeminstelling te volgen. Zonder dat attribuut blijft het wiel licht, ook als het systeem donker staat. Zo past het in toepassingen die zelf geen donkere modus hebben.

Het wiel hangt als overlay aan `<body>`. Containers met `overflow: hidden` knippen het dus niet af. Lettertype en lettergrootte neemt het over van het veld.

## Browsers

Recente versies van Chrome, Edge, Firefox en Safari (ES2017, Pointer Events, `Intl.NumberFormat`). Slepen werkt ook met aanraking.
