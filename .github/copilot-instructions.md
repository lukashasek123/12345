# Pravidla projektu: VR aplikace pro Meta Quest 3 (bez ovladačů, ovládání rukama)

- Vanilla JavaScript + A-Frame 1.8.0 (už je načtený v `index.html`). Žádný npm, build, framework ani další knihovny.
- Upravuj jen část `SCÉNA` v `index.html` a soubor `js/main.js`. Část `NEMĚNIT` a soubor `js/interakce.js` neměň a nečti, jejich použití je popsané tady:
  - `class="clickable"`: událost `click` (hráč namíří paprskem z ruky a štípne prsty; na PC klik myší přímo na objekt). Na cíli vznikají i `mouseenter` / `mouseleave` (najetí paprskem nebo myší).
  - atribut `grabbable`: objekt jde chytit rukou (štípnutí na objektu), na objektu vznikají události `uchopeno` a `pusteno`. Funguje jen v brýlích. Puštěný objekt zůstane viset ve vzduchu (žádná gravitace).
  - atribut `dotyk`: událost `dotyk`, když se objektu dotkne kterýkoli prst; na PC se simuluje kliknutím.
  - atribut `tlacitko`: totéž co `dotyk` (událost `dotyk`), v brýlích jde zmáčknout i paprskem z ruky se štípnutím; při zmáčknutí lehce zajede dolů a vyjede zpět jako skutečné tlačítko. Nastavení: `tlacitko="hloubka: 0.015"` (metry). `dotyk` k němu už nepřidávej.
- Hráč (`#hrac`) je posunutý o 0,4 m dolů, aby byl pohled blíž ke stolu: stojí v bodě 0 -0.4 0, dívá se ve směru -Z, oči má ve scéně cca ve výšce 1,2 m (na PC i v brýlích). Objekty pro ruce (`grabbable`, `dotyk`, `tlacitko`) dávej 0,3–0,6 m před hráče ve výšce 0,6–1,0 m, nejmenší rozměr aspoň 0,06 m. Ostatní objekty 1–5 m od hráče.
- Výkon: jen primitiva (`a-box`, `a-sphere`, `a-cylinder`, `a-cone`, `a-torus`…), světla už ve scéně jsou (nepřidávej další), bez stínů, bez textur z internetu. Vlastní 3D modely (`gltf-model`) jen ze složky `modely/` a jen když je zadání zmiňuje.
- Texty jen přes `a-text` (aspoň `width: 2`, aby šly v brýlích přečíst). HTML prvky mimo scénu ve VR nejsou vidět.
- Logiku piš jako komponenty `AFRAME.registerComponent` v `js/main.js`, komentáře česky.
- Šetři tokeny: neprohledávej workspace, nespouštěj terminál, nic neinstaluj, nehledej na webu, odpovídej stručně.
