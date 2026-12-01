/* Consistency check of the panels "Show Me The Math" (one <details class="maths"> per section).
 * Run: node explainer/checks/panels_check.js
 *
 * For every section of the book:
 *   - it has exactly one panel, at its end, with a glossary table, and with references;
 *     the puzzle room has none;
 *   - terms: every entry of the column "In the book" appears word for word in the main text of that
 *     section (the text outside the panel; capitals are ignored);
 *   - numbers: every number in a panel is tagged <span class="mval" data-f="..."> and is recomputed here
 *     from its formula or by a search on the machine; unless it is marked data-main="no" it must also
 *     appear in the main text of the section (as digits or spelled out). A <span class="mquote"> is a
 *     list of numbers quoted from the main text and must appear there word for word. A number in a panel
 *     that is not tagged fails the check, so a panel cannot disagree with its section unnoticed;
 *   - formulas: the canonical formulas ((n-1)^2, 2^n - n - 1, (n^3 - n)/6, ...) are written the same way
 *     in every panel that tags a value of that formula, and no TeX holds a number with two or more digits
 *     or a decimal point (such numbers must be tagged values outside TeX);
 *   - sources: every reference (title, DOI, arXiv number) and every "Name (year)" is in SOURCES.md, and
 *     every external link is one that SOURCES.md lists;
 *   - main text: outside the panels no sentence joins the name of a person to a year, except the two
 *     sentences that say whom the conjecture is named after; and no panel names the author or the
 *     regular-cluster theorem. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SITE = path.join(ROOT, 'site');
/* Optional local list of terms that must not appear in any panel (one per line; kept out of git). */
const FORBIDDEN_FILE = path.join(__dirname, 'forbidden-terms.txt');
const FORBIDDEN = fs.existsSync(FORBIDDEN_FILE) ? new RegExp(fs.readFileSync(FORBIDDEN_FILE, 'utf8').split('\n').map(l => l.trim()).filter(Boolean).join('|'), 'i') : null;
const DATA = require(path.join(SITE, 'js', 'puzzles-data.js'));
/* a wrapped line of SOURCES.md is read as one line */
const SOURCES = fs.readFileSync(path.join(ROOT, 'SOURCES.md'), 'utf8').replace(/\n {2,}(?=\S)/g, ' ');
let fails = 0, checked = { panels: 0, terms: 0, values: 0, quotes: 0, refs: 0, years: 0 };
const fail = m => { fails++; console.log('FAIL ' + m); };

/* ---- text helpers */
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
const strip = (h, sep) => decode(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<\/?(?:td|th|tr|p|li|div|h\d|caption|summary|figcaption|table|ul|ol|details|aside|figure)\b[^>]*>/g, sep || ' ').replace(/<[^>]+>/g, '')).replace(/[\s   ]+/g, ' ').trim();
const joinDigits = s => s.replace(/(\d)[    ](?=\d{3}(?!\d))/g, '$1');
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, 'ninety-nine': 99 };
function numbersOf(text) {
  const set = new Set(joinDigits(text).match(/\d+(?:\.\d+)?/g) || []);
  Object.keys(WORDS).forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(text)) set.add(String(WORDS[w])); });
  return set;
}

/* ---- machines */
function rt(maps) {
  const n = maps[0].length, full = (1 << n) - 1, dist = new Map([[full, 0]]); let layer = [full];
  const single = m => (m & (m - 1)) === 0;
  while (layer.length) {
    const next = [];
    for (const s of layer) {
      if (single(s)) return dist.get(s);
      for (const map of maps) { let t = 0; for (let i = 0; i < n; i++) if (s >> i & 1) t |= 1 << map[i]; if (!dist.has(t)) { dist.set(t, dist.get(s) + 1); next.push(t); } }
    }
    layer = next;
  }
  return null;
}
/* least number of moves after which at most r states are possible ("get down to r rooms") */
function rankTo(maps, r) {
  const n = maps[0].length, full = (1 << n) - 1, dist = new Map([[full, 0]]); let layer = [full];
  const size = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  while (layer.length) {
    const next = [];
    for (const s of layer) {
      if (size(s) <= r) return dist.get(s);
      for (const map of maps) { let t = 0; for (let i = 0; i < n; i++) if (s >> i & 1) t |= 1 << map[i]; if (!dist.has(t)) { dist.set(t, dist.get(s) + 1); next.push(t); } }
    }
    layer = next;
  }
  return null;
}
const cerny = n => [Array.from({ length: n }, (_, i) => (i + 1) % n), Array.from({ length: n }, (_, i) => i === n - 1 ? 0 : i)];
const big = (b, e) => { let x = 1n; for (let i = 0; i < e; i++) x *= BigInt(b); return x.toString(); };

/* ---- formulas a tagged value may name; tex is how the formula must be written wherever a panel writes it */
const F = {
  cerny: { tex: '(n-1)^2', f: a => { const v = (a.n - 1) ** 2; if (a.n <= 7 && rt(cerny(+a.n)) !== v) fail('search disagrees with (n-1)^2 for n = ' + a.n); return v; } },
  sets: { tex: '2^n - n - 1', f: a => 2 ** a.n - a.n - 1 },
  nonempty: { f: a => 2 ** a.n - 1 },
  pairs: { tex: '\\binom{n}{2}', f: a => a.n * (a.n - 1) / 2 },
  pairrounds: { tex: 'n(n-1)^2/2', f: a => a.n * (a.n - 1) ** 2 / 2 },
  fp: { tex: '(n^3 - n)/6', f: a => (a.n ** 3 - a.n) / 6 },
  diff: { tex: '\\binom{n-1}{3}', f: a => { const d = (a.n - 1) * (a.n - 2) * (a.n - 3) / 6; if (d !== (a.n ** 3 - a.n) / 6 - (a.n - 1) ** 2) fail('difference formula'); return d; } },
  tables: { f: a => big(a.n, a.n * a.k) },
  words: { f: a => big(a.k, a.l) },
  payoff: { f: a => a.n - 1 },
  setup: { tex: '(n-1)(n-2)', f: a => { const v = (a.n - 1) * (a.n - 2); if (v + a.n - 1 !== (a.n - 1) ** 2) fail('setup + payoff'); return v; } },
  rtmaps: { f: a => rt(JSON.parse(a.maps)) },
  rankmaps: { f: a => rankTo(JSON.parse(a.maps), +a.r) },
  rank: { f: a => new Set(JSON.parse(a.maps)[0]).size },
  defect: { f: a => { const m = JSON.parse(a.maps)[0]; return m.length - new Set(m).size; } },
  puzzle: { f: a => { const p = DATA.filter(x => x.id === a.id)[0]; if (!p) return 'no such puzzle'; const v = rt(p.moves.map(m => m.map)); if (v !== p.par) fail('puzzle ' + a.id + ': par ' + p.par + ', search ' + v); return v; } },
  /* leading constants of the cubic bounds, from the formulas recorded in SOURCES.md, rows W15 and W16 */
  szykula: { f: () => (85059 / 511104).toFixed(4) },
  shitov: { f: () => (7 / 48 + 15625 / 798768).toFixed(4) },
  sixth: { f: () => (1 / 6).toFixed(4) },
  /* a value taken from the literature: it must stand in the named row of SOURCES.md */
  lit: { f: (a, shown) => { const row = SOURCES.split('\n').filter(l => l.startsWith('| ' + a.src + ' |'))[0] || ''; return new RegExp('\\b' + shown + '\\b').test(row) ? shown : 'not in SOURCES.md row ' + a.src; } }
};
['85059', '511104', '15625/798768'].forEach(s => { if (!SOURCES.includes(s)) fail('SOURCES.md no longer holds the constant ' + s); });

/* ---- sections */
const book = fs.readFileSync(path.join(SITE, 'js', 'book.js'), 'utf8');
const files = [...book.matchAll(/file: '(chapters\/[^']+)'/g)].map(m => m[1]);
const sourceLinks = new Set();
(SOURCES.match(/https?:\/\/[^\s|]+/g) || []).forEach(u => { sourceLinks.add(u); sourceLinks.add(u.replace(/[).,;]+$/, '')); });
const ALLOWED_NAME_YEAR = [/named after (the mathematician )?Ján Černý/, /In 1964 he described/];
const SURNAME = '[A-ZČŠ][\\p{L}]+';
const nameYear = new RegExp('(' + SURNAME + ')(?:,? (?:and )?' + SURNAME + ')*,? \\(?((?:19|20)\\d\\d)\\)?', 'gu');

files.forEach(file => {
  const html = fs.readFileSync(path.join(SITE, file), 'utf8');
  const secs = [...html.matchAll(/<section class="section" data-id="([^"]+)" data-title="([^"]+)">([\s\S]*?)<\/section>/g)];
  secs.forEach(m => {
    const id = m[1], body = m[3];
    const panels = [...body.matchAll(/<details class="maths" data-panel="([^"]+)">([\s\S]*?)<\/details>/g)];
    if (id === 'puzzles') { if (panels.length) fail(id + ': the puzzle room should have no panel'); return; }
    if (panels.length !== 1) { fail(id + ': ' + panels.length + ' panels, expected 1'); return; }
    if (panels[0][1] !== id) fail(id + ': panel is marked ' + panels[0][1]);
    if (!/<\/details>\s*<!-- maths panel: end -->\s*$/.test(body)) fail(id + ': the panel is not the last thing in the section');
    checked.panels++;
    const panel = panels[0][2];
    const mainHtml = body.replace(panels[0][0], ' ');
    const main = strip(mainHtml), mainLow = main.toLowerCase(), mainNums = numbersOf(strip(mainHtml, ' | '));   /* table cells stay apart */

    /* main text: no attribution */
    main.split(/(?<=[.?!])\s+/).forEach(sentence => {
      const hit = [...sentence.matchAll(/\b(?:19|20)\d\d\b/g)].length && new RegExp('\\b(?:[A-Z]\\. )+' + SURNAME + '|' + SURNAME + '(?:\'s)? (?:paper|showed|proved|studied|obtained|improved)|(?:by|after) (?:the mathematician )?' + SURNAME + ' ' + SURNAME, 'u').test(sentence);
      if (hit && !ALLOWED_NAME_YEAR.some(r => r.test(sentence))) fail(id + ': main text joins a name to a year: ' + sentence.slice(0, 120));
    });
    if (FORBIDDEN && FORBIDDEN.test(panel)) fail(id + ': panel contains a term listed in checks/forbidden-terms.txt');

    /* terms */
    const rows = [...panel.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
    if (!/<table class="gloss">/.test(panel) || rows.length < 3) fail(id + ': glossary table missing or shorter than 3 rows');
    rows.forEach(r => {
      const term = strip(r[1]);
      checked.terms++;
      if (/[$\\]|\d{4}/.test(r[1])) fail(id + ': notation or a year in the column "In the book": ' + term);
      if (!mainLow.includes(term.toLowerCase())) fail(id + ': "' + term + '" is not in the main text of the section');
    });

    /* references and sources */
    const refs = (panel.match(/<ul class="maths-refs">([\s\S]*?)<\/ul>/) || [])[1];
    if (!refs) fail(id + ': no references');
    [...(refs || '').matchAll(/<li>([\s\S]*?)<\/li>/g)].forEach(li => {
      checked.refs++;
      const t = li[1];
      [...t.matchAll(/<i>([^<]+)<\/i>/g)].forEach(x => { if (!SOURCES.includes(x[1])) fail(id + ': title not in SOURCES.md: ' + x[1]); });
      [...t.matchAll(/doi:([^<\s]+)/g)].forEach(x => { if (!SOURCES.includes(x[1])) fail(id + ': DOI not in SOURCES.md: ' + x[1]); });
      [...t.matchAll(/arXiv:([\d.]+\d)/g)].forEach(x => { if (!SOURCES.includes(x[1])) fail(id + ': arXiv number not in SOURCES.md: ' + x[1]); });
      const title = (t.match(/<i>([^<]+)<\/i>/) || [])[1];
      if (title) {
        const lines = SOURCES.split('\n').filter(l => l.includes(title)).join('\n') + '\n' + SOURCES.split('\n').filter((l, i, a) => i && a[i - 1].includes(title)).join('\n');
        (strip(t.replace(/<a [\s\S]*?<\/a>/g, ' ')).match(/\b(?:19|20)\d\d\b/g) || []).forEach(y => { if (!lines.includes(y)) fail(id + ': year ' + y + ' of "' + title + '" is not beside that title in SOURCES.md'); });
      }
    });
    [...panel.matchAll(/href="(https?:[^"]+)"/g)].forEach(x => {
      const u = x[1];
      if (/^https:\/\/doi\.org\//.test(u)) { if (!SOURCES.includes(u.slice(16))) fail(id + ': DOI link not in SOURCES.md: ' + u); }
      else if (!sourceLinks.has(u)) fail(id + ': link not listed in SOURCES.md: ' + u);
    });

    /* the part of the panel that makes claims: the glossary and the statements */
    const claims = panel.replace(/<ul class="maths-refs">[\s\S]*?<\/ul>/, ' ').replace(/<summary>[\s\S]*?<\/summary>/, ' ').replace(/<td>[\s\S]*?<\/td><td>/g, '<td>');
    const prose = strip(claims.replace(/<span class="m(?:val|quote)"[^>]*>[^<]*<\/span>/g, ' ').replace(/\$[^$]*\$/g, ' '));
    [...prose.matchAll(nameYear)].forEach(x => {
      checked.years++;
      const names = x[0].match(new RegExp(SURNAME, 'gu')).filter(w => w !== 'In' && w !== 'On');
      const ok = SOURCES.split('\n').some(l => l.includes(x[2]) && names.every(nm => l.includes(nm)));
      if (!ok) fail(id + ': "' + x[0] + '" has no line in SOURCES.md with these names and this year');
    });
    const bare = prose.replace(nameYear, ' ').replace(/\b(?:Section|Figure|Theorem|exercise|exercises) [A-DP]?\.?[\d.]+/gi, ' ').replace(/\bin (?:19|20)\d\d\b/g, m2 => {
      if (!SOURCES.includes(m2.slice(3))) fail(id + ': year ' + m2 + ' not in SOURCES.md'); return ' '; }).match(/\d+(?:\.\d+)?/g) || [];
    bare.filter(x => !/^[01]$/.test(x)).forEach(x => fail(id + ': number ' + x + ' in the panel is not tagged'));

    /* tagged values */
    const texAll = [...claims.matchAll(/\$([^$]*)\$/g)].map(x => decode(x[1]));
    [...claims.matchAll(/<span class="mval"([^>]*)>([^<]*)<\/span>/g)].forEach(x => {
      checked.values++;
      const a = {}; [...x[1].matchAll(/data-([a-z-]+)="([^"]*)"/g)].forEach(y => { a[y[1]] = /^\d+$/.test(y[2]) ? +y[2] : decode(y[2]); });
      const shown = joinDigits(x[2]).trim(), def = F[a.f];
      if (!def) { fail(id + ': unknown formula ' + a.f); return; }
      const value = String(def.f(a, shown));
      if (value !== shown) fail(id + ': ' + a.f + ' ' + JSON.stringify(a) + ' is ' + value + ', the panel says ' + shown);
      if (a.main !== 'no' && !mainNums.has(shown)) fail(id + ': ' + shown + ' (' + a.f + ') is in the panel and not in the main text');
      if (def.tex && !texAll.some(t => t.replace(/\s+/g, '').includes(def.tex.replace(/\s+/g, '')))) fail(id + ': a value of ' + a.f + ' is given, and the formula ' + def.tex + ' is not written in the panel');
    });
    [...claims.matchAll(/<span class="mquote">([^<]*)<\/span>/g)].forEach(x => {
      checked.quotes++;
      if (!main.includes(x[1])) fail(id + ': the list "' + x[1] + '" is not in the main text');
    });
    /* TeX holds formulas, not worked numbers */
    texAll.forEach(t => {
      const rest = t.replace(/(?:n|k|i|\\ell)\s*(?:=|\\le|\\ge|\\ne|<|>)\s*[\d,\s]+(?:\\dots,?\s*\d+)?/g, ' ');
      const bad = rest.match(/\d+\.\d+|\d{2,}/g);
      if (bad) fail(id + ': worked number ' + bad.join(', ') + ' inside TeX: $' + t + '$');
    });
  });
});

/* ---- the same formula is written the same way everywhere */
console.log(checked.panels + ' panels, ' + checked.terms + ' terms found in their sections, ' + checked.values + ' tagged numbers recomputed, ' +
  checked.quotes + ' quoted lists, ' + checked.refs + ' references and ' + checked.years + ' name-and-year pairs checked against SOURCES.md.');
console.log(fails ? fails + ' failures' : 'All panels agree with their sections and with SOURCES.md.');
process.exit(fails ? 1 : 0);
