# Weather Web Components (`weather-widget`, `weather-forecast` & `weather-history`)

Eine Sammlung eigenständiger, framework-freier Web Components auf Basis nativer Browser-APIs (Custom Elements, Shadow DOM, Fetch API und SVG). Alle Komponenten kommen **ohne API-Key** aus und nutzen offene Schnittstellen von Open-Meteo.

## Überblick der Komponenten

- `weather-widget`: Zeigt das aktuelle Wetter inklusive Temperatur, vollständiger WMO-Wetterbeschreibung (Codes 0–99), Luftfeuchtigkeit, Windgeschwindigkeit und aktivem Niederschlag.
- `weather-forecast`: Zeigt eine mehrtägige Wettervorhersage (Standard: 7 Tage) mit Wochentag/Datum, Wetter-Icon, Regenwahrscheinlichkeit sowie Tageshöchst- und Tagestiefsttemperatur.
- `weather-history`: Ruft historische Wetterdaten ab und visualisiert wahlweise einen Tagesrückblick (`days`) oder einen Monatsrückblick mit Monatsdurchschnitten (`months`) als SVG-Diagramm.

---

## Genutzte APIs

- **Open-Meteo Geocoding API** (`https://geocoding-api.open-meteo.com/v1/search`): Löst Städtenamen automatisch in Breiten- und Längengrade (`latitude`, `longitude`) auf, wenn keine Koordinaten übergeben werden.
- **Open-Meteo Weather Forecast API** (`https://api.open-meteo.com/v1/forecast`): Liefert aktuelle Wetterdaten (`current`) für `weather-widget` sowie mehrtägige Vorhersagedaten (`daily` inklusive `precipitation_probability_max`) für `weather-forecast`.
- **Open-Meteo Historical Weather Archive API** (`https://archive-api.open-meteo.com/v1/archive`): Liefert vergangene Tageswerte (`temperature_2m_max`, `temperature_2m_min`, `weather_code`) für `weather-history`.

---

## Projektstruktur & Start in VS Code

```text
weather-widget/
├── index.html
├── weather-widget.js
├── weather-forecast.js
├── weather-history.js
└── README.md
```

1. Dateien im Projektordner anlegen.
2. In VS Code die Erweiterung **Live Server** starten, damit ES-Module und `fetch()`-Aufrufe sauber über HTTP ausgeliefert werden.

---

## Nutzung: `weather-widget` (Aktuelles Wetter)

Skript einbinden:

```html
<script type="module" src="weather-widget.js" defer></script>
```

Suche über Städtenamen (automatisches Geocoding):

```html
<weather-widget city="Karlsruhe"></weather-widget>
```

Direkte Übergabe von GPS-Koordinaten (spart den Geocoding-Aufruf):

```html
<weather-widget lat="49.0069" lng="8.4037"></weather-widget>
```

### Attribute von `weather-widget`

- `city`: Name des gewünschten Ortes (Standard-Fallback: `Berlin`).
- `lat` und `lng`: Breiten- und Längengrad für direkte Koordinatenabfragen.
- `units`: Vorgesehenes Attribut zur Steuerung der Einheiten.

---

## Nutzung: `weather-forecast` (Mehrtägige Vorhersage)

Skript einbinden:

```html
<script type="module" src="weather-forecast.js" defer></script>
```

Standard-Vorhersage für 7 Tage:

```html
<weather-forecast city="Karlsruhe"></weather-forecast>
```

Vorhersage mit angepasster Tagesanzahl (1 bis 16 Tage):

```html
<weather-forecast city="Tokio" days="10"></weather-forecast>
```

### Attribute von `weather-forecast`

- `city`: Name des gewünschten Ortes (Standard-Fallback: `Berlin`).
- `lat` und `lng`: Optionale direkte GPS-Koordinaten.
- `days`: Anzahl der Vorhersagetage (Bereich: `1` bis `16`, Standard: `7`).

---

## Nutzung: `weather-history` (Tages- & Monatsrückblick)

Skript einbinden:

```html
<script type="module" src="weather-history.js" defer></script>
```

Jahresrückblick mit Monatsdurchschnitten (Ø Tageshöchstwert, Ø Monatsmittel, Ø Tagestiefstwert und häufigstes Wetter-Icon pro abgeschlossenem Monat):

```html
<weather-history city="Karlsruhe" months="12"></weather-history>
```

Tagesrückblick für die letzten X Tage bis gestern (wird genutzt, wenn `months` nicht gesetzt ist):

```html
<weather-history city="Berlin" days="7"></weather-history>
```

### Attribute von `weather-history`

- `city`: Name des Ortes für die historische Auswertung (Standard-Fallback: `Berlin`).
- `lat` und `lng`: Optionale direkte GPS-Koordinaten.
- `months`: Anzahl der abgeschlossenen vergangenen Monate für die Monatsdurchschnittsansicht (Bereich: `2` bis `24`, z. B. `12` für ein Jahr). Hat Vorrang vor `days`.
- `days`: Anzahl der vergangenen Tage bis gestern für die Tagesansicht (Bereich: `3` bis `30`, Standard: `7`).

---

## Positionierung & Layout

Alle drei Komponenten nutzen Shadow DOM für gekapselte Innen-Stile und verhalten sich nach außen wie Block-Elemente (`display: block`). Anordnung und Positionierung erfolgen über das Layout der Elternseite (z. B. CSS Grid, Flexbox oder `position: fixed`).

---

## Unterstützte Wetter- & Regencodes (WMO)

`weather-widget` deckt die vollständige WMO-Tabelle von `0` bis `99` ab (`weather-forecast` und `weather-history` gruppieren diese Codes für kompakte Icon-Darstellungen):

- `0`: Klarer Himmel
- `1`: Überwiegend klar
- `2`: Teilweise bewölkt
- `3`: Bedeckt
- `4`–`19`: Dunst, Staub, Sand, Wetterleuchten, Windböen und Niederschlag in Sichtweite
- `20`–`29`: Vorangegangene Niederschlags-, Nebel- oder Gewitterereignisse
- `30`–`39`: Staub-/Sandstürme und Schneetreiben
- `40`–`49`: Nebel und Eisnebel
- `50`–`59`: Nieselregen (leicht bis stark, teils gefrierend)
- `60`–`69`: Regen und Schneeregen (leicht bis stark, teils gefrierend)
- `70`–`79`: Schneefall, Eisnadeln, Schneegriesel und Graupel
- `80`–`90`: Regen-, Schnee-, Graupel- und Hagelschauer
- `91`–`99`: Gewitter (leicht bis stark, teils mit Regen, Schnee, Hagel oder Staub)

---

## Lizenz & Datenquelle

Wetter- und Archivdaten bereitgestellt durch Open-Meteo.com unter **CC BY 4.0**
