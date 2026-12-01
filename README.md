# The Reset Word

An interactive puzzle book about synchronizing automata and the Černý conjecture, for
readers with no background beyond school mathematics.

You press buttons on a machine you cannot see inside, and try to put it into a known state.
The book starts from puzzles like that, builds up the idea of a reset word, shows why some
machines cannot be reset, and ends with an open problem: how long can the shortest reset
word be? Every section has a folded panel, "For the mathematically curious", that maps the
book's plain words to the standard definitions and gives references.

Read it online: see the GitHub Pages link of this repository.

## Contents

- `site/`: the book. A static site with no build step. Open `site/index.html` through any
  local web server, for example `python3 -m http.server -d site`.
- `checks/`: scripts that check the puzzles (every quoted number and par is recomputed),
  the internal links and cross-references, and the pages in a headless browser.
- `workshop-test.html`, `animate-test.html`: test pages for two widgets.

## Checks

```bash
node checks/puzzles_check.js
node checks/links_check.js
node checks/browser_check.js     # needs a local Chrome or Chromium
```

## Licence

- Text, puzzles and figures: [CC BY 4.0](LICENSE-CONTENT).
- Code (JavaScript, CSS, HTML structure, check scripts): [MIT](LICENSE).
- KaTeX in `site/vendor/katex/`: MIT, see `site/vendor/katex/LICENSE`.
