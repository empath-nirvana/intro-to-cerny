/* Link and cross-reference check of the book, after the restructure of 2026-11-30.
 * Run: node explainer/checks/links_check.js
 *
 * Reads the chapter list of site/js/book.js and every chapter file, and checks that
 *   - every section of the list is in its file, with the same title and the number the reader sees;
 *   - every internal link (#id) leads to a section, and none leads to a merged section;
 *   - every linked "Section x.y" or "side trip x.y" shows the number of the section it links to;
 *   - every unlinked "Section x.y", in the chapters and in the blurbs, names a section that exists;
 *   - figures are numbered in order within their chapter, every "Figure x.y" names a figure that
 *     exists, and a linked one links to the section that holds it;
 *   - every "Chapter n" is 1, 2 or 3, every "puzzle n" is a puzzle of the list, and every embedded
 *     puzzle is in the data;
 *   - every bonus question (a card that leads to a side trip) links to the side trip it names, every side trip
 *     has one, and the side trips are not called optional again and again;
 *   - the redirects of book.js lead to sections.
 * A reference that names a title is printed with the title of its section, to be read by eye. */
'use strict';
const fs = require('fs'), path = require('path');
const SITE = path.join(__dirname, '..', 'site');
const book = fs.readFileSync(path.join(SITE, 'js', 'book.js'), 'utf8');
const DATA = require(path.join(SITE, 'js', 'puzzles-data.js'));
let fails = 0;
const fail = m => { fails++; console.log('FAIL ' + m); };

function grab(name) {
  const a = book.indexOf('var ' + name + ' = '), open = book[a + name.length + 7], close = open === '[' ? ']' : '}';
  let depth = 0, i = a + name.length + 7;
  for (; i < book.length; i++) { if (book[i] === open) depth++; else if (book[i] === close && --depth === 0) break; }
  return new Function('S', 'return ' + book.slice(a + name.length + 7, i + 1))((id, title, typed) => ({ id, title, typed: !!typed }));
}
const CHAPTERS = grab('CHAPTERS').filter(c => c.file), MOVED = grab('MOVED'), MOVED_NAMES = grab('MOVED_NAMES'), LEGACY = grab('LEGACY'), LEGACY_NAMES = grab('LEGACY_NAMES');

const num = {}, title = {}, fileOf = {}, chapterOf = {};
CHAPTERS.forEach(c => c.sections.forEach((s, i) => { num[s.id] = c.num + '.' + (i + 1); title[s.id] = s.title; fileOf[s.id] = c.file; chapterOf[s.id] = c; }));
const numbers = new Set(Object.values(num));
const strip = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

/* sections and figures */
const figAt = {};   /* "2.3" -> section id */
const text = {};
CHAPTERS.forEach(c => {
  const html = fs.readFileSync(path.join(SITE, c.file), 'utf8');
  text[c.file] = html;
  const label = c.label || 'Chapter ' + c.num;
  const cn = (html.match(/<p class="chapter-num">([^<]*)<\/p>/) || [])[1];
  if (cn !== label) fail(c.file + ': chapter label "' + cn + '", contents say "' + label + '"');
  const h1 = (html.match(/<h1>([^<]*)<\/h1>/) || [])[1];
  if (h1 !== c.title) fail(c.file + ': title "' + h1 + '", contents say "' + c.title + '"');
  const secs = [...html.matchAll(/<section class="section" data-id="([^"]+)" data-title="([^"]+)">\s*<h2><span class="sec">([^<]+)<\/span>([^<]+)<\/h2>/g)];
  if (secs.length !== (html.match(/<section /g) || []).length) fail(c.file + ': a section without the usual heading');
  if (secs.map(m => m[1]).join() !== c.sections.map(s => s.id).join()) fail(c.file + ': sections ' + secs.map(m => m[1]).join() + ', contents say ' + c.sections.map(s => s.id).join());
  secs.forEach(m => {
    if (m[2] !== title[m[1]] || m[4] !== title[m[1]]) fail(m[1] + ': titles differ: "' + m[2] + '" / "' + m[4] + '" / "' + title[m[1]] + '"');
    if (m[3] !== num[m[1]]) fail(m[1] + ': heading says ' + m[3] + ', contents say ' + num[m[1]]);
  });
  let k = 0;
  const parts = html.split(/<section class="section" data-id="/).slice(1);
  parts.forEach(part => {
    const id = part.slice(0, part.indexOf('"'));
    [...part.matchAll(/<b>Figure ([A-DP0-9]+\.\d+)\.<\/b>/g)].forEach(m => {
      k++;
      if (m[1] !== c.num + '.' + k) fail(id + ': figure numbered ' + m[1] + ', expected ' + c.num + '.' + k);
      figAt[m[1]] = id;
    });
    [...part.matchAll(/data-puzzle="([^"]+)"/g)].forEach(m => { if (!DATA.some(p => p.id === m[1])) fail(id + ': unknown puzzle ' + m[1]); });
  });
});

/* references */
let links = 0, secRefs = 0, figRefs = 0, puzzleRefs = 0;
const sources = Object.assign({}, text, { 'index.html': fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), 'js/book.js (texts)': CHAPTERS.map(c => c.blurb).join('\n') + '\n' + book.slice(book.indexOf('function showContents')) });
Object.keys(sources).forEach(file => {
  const html = sources[file];
  [...html.matchAll(/href="#([^"]+)"/g)].forEach(m => {
    links++;
    if (m[1] === 'contents' || m[1][0] === "'") return;   /* a link built by the script */
    if (MOVED[m[1]]) fail(file + ': link to merged section #' + m[1]);
    else if (!num[m[1]]) fail(file + ': link to #' + m[1] + ', which is not a section');
  });
  [...html.matchAll(/<a href="#([^"]+)">([^<]*)<\/a>/g)].forEach(m => {
    const t = m[2];
    let r = t.match(/^(?:Section|side trip) ([A-DPR0-9]+\.\d+)$/);
    if (r) { secRefs++; if (r[1] !== num[m[1]]) fail(file + ': "' + t + '" links to #' + m[1] + ', which is ' + num[m[1]]); return; }
    r = t.match(/^side trip ([A-D])$/);
    if (r) { secRefs++; if (!chapterOf[m[1]] || chapterOf[m[1]].num !== r[1]) fail(file + ': "' + t + '" links to #' + m[1]); return; }
    r = t.match(/^Figure ([A-DP0-9]+\.\d+)$/);
    if (r) { figRefs++; if (figAt[r[1]] !== m[1]) fail(file + ': "' + t + '" links to #' + m[1] + ', but the figure is in ' + figAt[r[1]]); return; }
    if (t === 'Take the side trip →') return;   /* a bonus question: checked below */
    if (/Section|Figure|side trip|Chapter/.test(t)) fail(file + ': unusual reference text "' + t + '"');
  });
  const plain = strip(html.replace(/<a href="#[^"]+">[^<]*<\/a>/g, ' LINK '));
  [...plain.matchAll(/Sections? ([A-DPR0-9]+\.\d+)(?:(?:,| and| to) ([A-DPR0-9]+\.\d+))?(?: and ([A-DPR0-9]+\.\d+))?/g)].forEach(m => {
    m.slice(1).filter(Boolean).forEach(x => { secRefs++; if (!numbers.has(x)) fail(file + ': "' + m[0] + '": there is no section ' + x); });
    console.log('by eye  ' + file + ': unlinked "' + m[0] + '" = ' + m.slice(1).filter(Boolean).map(x => '"' + title[Object.keys(num).filter(k => num[k] === x)[0]] + '"').join(', ') + ': …' + plain.slice(Math.max(0, m.index - 70), m.index + m[0].length + 30).replace(/\s+/g, ' '));
  });
  [...plain.matchAll(/Figures? ([A-DP0-9]+\.\d+)/g)].forEach(m => { figRefs++; if (!figAt[m[1]]) fail(file + ': there is no Figure ' + m[1]); });
  [...plain.matchAll(/Chapters? (\d+)(?: and (\d+))?/g)].forEach(m => { m.slice(1).filter(Boolean).forEach(x => { if (!/^[123]$/.test(x)) fail(file + ': "' + m[0] + '": there is no Chapter ' + x); }); });
  [...plain.matchAll(/[Ss]ide trips? ([A-Z])\b/g)].forEach(m => { if (!/[A-D]/.test(m[1])) fail(file + ': there is no side trip ' + m[1]); });
  [...plain.matchAll(/[Pp]uzzle (\d+)([^.]{0,60})/g)].forEach(m => {
    puzzleRefs++;
    const p = DATA[+m[1] - 1];
    if (!p) fail(file + ': there is no puzzle ' + m[1]);
    else console.log('by eye  ' + file + ': "puzzle ' + m[1] + m[2].trim() + '" is ' + p.id + ', "' + p.title + '"');
  });
});

/* references that carry a title: print them next to the real title */
Object.keys(text).forEach(file => {
  [...text[file].matchAll(/([^.>]{0,70})<a href="#([^"]+)">((?:Section|side trip) [^<]+)<\/a>/g)].forEach(m => {
    const words = title[m[2]].toLowerCase().split(/\W+/).filter(w => w.length > 4);
    const before = strip(m[1]).toLowerCase();
    if (/["“]/.test(m[1]) && !words.some(w => before.indexOf(w) >= 0)) console.log('by eye  ' + file + ': …' + strip(m[1]).trim() + ' [' + m[3] + ' = "' + title[m[2]] + '"]');
  });
});

/* bonus questions: a card in a main chapter that leads to a side trip. Its link opens a section of the side trip
   it names, the name under the link is that section's or that side trip's, and no card stands in a side trip. */
let bonus = 0;
Object.keys(text).forEach(file => {
  const cards = [...text[file].matchAll(/<aside class="bonus" data-trip="([A-D])">([\s\S]*?)<\/aside>/g)];
  if ((text[file].match(/class="bonus"/g) || []).length !== cards.length) fail(file + ': a bonus question is not written in the usual form');
  cards.forEach(m => {
    bonus++;
    const a = m[2].match(/<p class="bonus-go"><a href="#([^"]+)">Take the side trip →<\/a> <span class="bonus-where">Side trip ([A-D])(?:\.(\d))? · ([^<]+)<\/span><\/p>/);
    if (!a) { fail(file + ': bonus question without the link "Take the side trip →"'); return; }
    const ch = chapterOf[a[1]];
    if (!ch || ch.num !== m[1] || a[2] !== m[1]) fail(file + ': bonus question for side trip ' + m[1] + ' links to #' + a[1]);
    else if (a[3] ? num[a[1]] !== m[1] + '.' + a[3] || a[4].replace(/&amp;/g, '&') !== title[a[1]] : a[1] !== ch.sections[0].id || a[4].replace(/&amp;/g, '&') !== ch.title) fail(file + ': bonus question names "' + a[4] + '" and links to #' + a[1]);
    if (/^chapters\/side-/.test(file)) fail(file + ': a bonus question stands in a side trip');
    if (!/\?<\/p>/.test(m[2])) fail(file + ': a bonus question does not end with a question');
  });
});
['A', 'B', 'C', 'D'].forEach(t => { if (!Object.keys(text).some(f => text[f].includes('<aside class="bonus" data-trip="' + t + '"'))) fail('no bonus question leads to side trip ' + t); });
if (/part: '[^']*(?:[Oo]ptional|complete without)|blurb: 'Optional/.test(book)) fail('contents: a side trip is called optional');
Object.keys(text).forEach(file => { if (/side trip is optional|complete without (?:it|them)|optional <a href="#[^"]+">side trip|If you skipped/.test(text[file])) fail(file + ': the text says again that a side trip is optional'); });

/* redirects */
const all = Object.assign({}, LEGACY, LEGACY_NAMES, MOVED_NAMES, MOVED);
Object.keys(all).forEach(k => { const to = MOVED[all[k]] || all[k]; if (!num[to]) fail('redirect ' + k + ' leads to ' + to + ', which is not a section'); });
Object.keys(MOVED).forEach(k => { if (num[k]) fail('merged id ' + k + ' is still a section'); });
DATA.forEach(p => { if (!num[p.stage]) fail('puzzle ' + p.id + ': stage ' + p.stage + ' is not a section'); });

console.log(Object.keys(num).length + ' sections in ' + CHAPTERS.length + ' chapters, ' + Object.keys(figAt).length + ' numbered figures, ' + links + ' internal links, ' +
  secRefs + ' section references, ' + figRefs + ' figure references, ' + puzzleRefs + ' puzzle references, ' + bonus + ' bonus questions, ' + Object.keys(all).length + ' redirects.');
console.log(fails ? fails + ' FAILURE(S)' : 'All links and cross-references resolve.');
process.exit(fails ? 1 : 0);
