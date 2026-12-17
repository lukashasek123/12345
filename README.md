# VR projekt – Meta Quest 3 + A-Frame

Šablona má hotovou scénu, hráče a ovládání rukama. 

## Ovládání v brýlích (bez ovladačů)
| Co hráč udělá                                           | Jak se to zapíše v HTML | Událost               |
|---------------------------------------------------------|-------------------------|-----------------------|
| Namíří na objekt paprskem z ruky (paprsek zezelená) a štípne prsty | `class="clickable"`     | `click`               |
| Chytí objekt rukou (štípnutí přímo na objektu)          | `grabbable`             | `uchopeno`, `pusteno` |
| Dotkne se objektu prstem                                | `dotyk`                 | `dotyk`               |
| Zmáčkne tlačítko prstem nebo paprskem (zajede a vyjede) | `tlacitko`              | `dotyk`               |

Na PC: rozhlížení tažením myší, pohyb WASD, klik myší na objekt = štípnutí (nad klikatelným objektem se kurzor změní na ručičku; v brýlích se míří paprskem z ruky). Chytání jde vyzkoušet jen v brýlích.

## Soubory
- `index.html` – scéna. Měňte jen část **SCÉNA**.
- `js/main.js` – vaše komponenty.
- `js/interakce.js` – ovládání rukama, **neupravovat**.
- `.github/copilot-instructions.md` – pravidla, která Copilot dostane automaticky ke každé zprávě.
- `modely/` – sem případně dejte vlastní `.glb` modely.
