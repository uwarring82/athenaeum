# The Athenaeum

[Enter the Garden Room](https://uwarring82.github.io/athenaeum/)

Six cases hold **309 readable books** on 30 shelves, with 261 texts in English and 48 in German. Every binding belongs to a distinct text. The brass nameplate on the first case and the red ledger on the desk both open the catalogue.

## A first visit

Drag to look around. Tap the floor to walk or hold to move forwards. Tap wood on a case to step closer. Pick any spine or cover, then tap the book in hand to read at the desk. You can also tap the desk while carrying a book. Swipe sideways to turn a page, or tap the left or right side. Swipe down to close the book and put it back.

Try searching the catalogue for **Einstein**, **Opticks**, **Curie** or **Goethe**. It accepts a title, author, Gutenberg number or language. Select an entry to take the book. The two numbers in the margin identify the case and row, counting rows from the bottom. Cases 1 and 2 line the left wall from the window, 3 and 4 the right, and 5 and 6 the rear wall from left to right as seen from the garden.

| Action | Keyboard |
|---|---|
| Walk and look | WASD and arrow keys |
| Open catalogue in room | / or C |
| Browse the featured shelf | B |
| Pick a featured volume | 1–9 |
| Read the selected book | Enter |
| Turn pages | Left or right arrow |
| Return to title | Home |
| Find text inside a book | / |
| Change type size | + or − |
| Read one page or continue across pages | Space or Shift+Space |
| Stop narration | Space |
| Open the original text or archive entry | L or G |
| Return a book | Escape |

Hold a page to read aloud with the browser's speech engine. The device and browser determine voice availability and whether that service uses a network. Speech starts only by request. No API credentials, analytics or Speechify proxy are included. Reading positions stay in local browser storage.

## Editions and sources

The [catalogue](docs/catalogue.json) links every volume to its source, language, physical location and text checksum. The original nine books stay in their display bay. Eight use covers supplied with their digital editions. All other bindings are original designs for this room. The pages are typeset from full text and adapt to the screen. They do not reproduce the page numbers, plates or typesetting of a print edition. For equations or illustrations consult the linked archive edition. See [source credits](docs/sources.txt).

The books include the [Project Gutenberg licence](https://www.gutenberg.org/policy/license.html) in each source. Check local copyright rules before redistributing. The historical reference works reflect the knowledge and language of their eras.

## Build and verification

GitHub Pages serves the static `docs/` directory on `main`. To test locally, run `python3 -m http.server --directory docs 8000` and open [localhost](http://localhost:8000/). The scene uses Three.js with a software fallback for browsers without WebGL.

- `python3 tools/audit.py` checks the catalogue, locations, byte ranges, content, identifiers, language, licence text and SHA-256 digests using the Python standard library.
- `python3 tools/smoke.py` requires Playwright with Firefox. It loads the site on a temporary loopback port, opens every compressed text, checks the new shelf slots by raycasting, and exercises the reader and catalogue at desktop and phone widths.
- `python3 tools/pack.py DIRECTORY` rebuilds the additional volumes from a local collection of UTF-8 files named by Gutenberg number with a matching `list.json` array of id, title, author, lang and url records. Each row file contains consecutive independent gzip streams. Only the relevant row is fetched when a reader selects one of its books.
