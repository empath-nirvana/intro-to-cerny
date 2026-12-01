/* Browser check of the book, driven over the Chrome DevTools protocol (no packages needed).
 *
 * Start a server and a headless Chrome first:
 *   python3 -m http.server 8765 --directory explainer/site
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
 *       --remote-debugging-port=9333 --user-data-dir=<empty dir> about:blank
 * Then:  node explainer/checks/browser_check.js [layout] [panels] [sidebar] [puzzles] [figures] [routes]
 *
 * layout   every section at 360, 400 and 1000 px with all answers open: no sideways overflow
 * panels   the panel "Show Me The Math" of every section at 360, 400 and 1000 px: closed at first,
 *          opens, its maths is rendered by KaTeX with no error and no raw $, nothing sticks out or scrolls
 *          sideways, light and dark; the choice is remembered per section; the switch in the top bar
 *          opens and closes all panels; the bonus questions are part of the text at these widths
 * sidebar  at 1280 and 1600 px the panel stands beside its section (from 1120 px on): to the right of the page,
 *          level with the start of the section, the page not squeezed, nothing covered (text, puzzles,
 *          figures, with all answers open), no sideways overflow, closed and open, glossary in pairs, KaTeX,
 *          heading and body stay in view while the section scrolls; light and dark; the remembered choice
 *          and the switch in the top bar; the bonus questions (cards that lead to the side trips) stand above
 *          the panel in that column and are never covered; screenshots at 1440 px in checks/sidebar-shots/
 * puzzles  every embedded puzzle and all 35 in the puzzle room, in every input mode the place offers
 *          (buttons before words are introduced: the prologue and Section 1.1; a typed word in
 *          Sections 1.2 to 1.4; both after that), with the
 *          switch Picture / Dots and arrows / Sets used in the middle of the solution
 * figures  the figure of Section 1.1 (buttons), the typed figures of Sections 1.2 and 1.3
 *          (lock, robot, round building), and the search-only figure of Section 3.2
 * routes   redirects of merged sections and old chapter names; the saved place, the list of
 *          read sections and the stars survive the restructure of 2026-11-30
 * Script errors and console errors are collected throughout. Exit code 1 if anything fails. */
'use strict';
const BASE = 'http://127.0.0.1:8765/index.html', DEBUG = 'http://127.0.0.1:9333';
const want = process.argv.slice(2);
const run = name => !want.length || want.includes(name);

/* reading order: prologue, Chapter 1 (s1-2, s2-*), Chapter 2 (s5-*), Chapter 3 (s6-*), puzzle room, side trips A to D */
const ROUTES = ['contents', 'sp-1', 's0-1', 'sp-2', 'sp-3', 's0-3', 's1-2', 's2-1', 's2-3', 's2-4',
  's5-1', 's5-2', 's5-3', 's5-4', 's5-6', 's6-1', 's6-2', 's6-5', 's6-3', 's6-6', 'puzzles', 's3-1', 's3-2', 's3-3', 's3-4', 's4-1', 's4-2', 's4-3', 's5-5'];
const EXPECT = r => r === 'puzzles' ? 'choice' : /^s2-/.test(r) ? 'type' : /^s[3-6]-/.test(r) ? 'choice' : 'buttons';
/* bonus questions: the cards that lead to the side trips, by section */
const BONUS = { 's1-2': 1, 's2-3': 1, 's5-2': 1, 's5-3': 1, 's5-4': 1 };
const REDIRECTS = { 's0-2': 's0-1', 's1-1': 's1-2', 's1-3': 's1-2', 's2-2': 's2-1', 'c2': 's2-1', 'c3': 's3-1', 'c4': 's4-1',
  'c1': 's1-2', 'c5': 's5-1', 'c6': 's6-1', 'ta': 's3-1', 'td': 's5-5' };   /* the last five are chapter names: the address stays, the section opens */

let ws, nextId = 1; const pending = new Map(); const errors = [];
function send(method, params) {
  return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let where = '';
async function open(route, width) {
  where = route + (width ? '@' + width : '');
  if (width) await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: BASE + '#' + route });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    const ready = await evaluate(`!!(window.Puzzles && document.querySelector('#view') && !document.querySelector('#view .loading') && (document.querySelector('#view .section') || document.querySelector('#view .contents')))`);
    if (ready) { await sleep(350); return; }
  }
  throw new Error('section did not load: ' + route);
}

/* runs inside the page */
const PAGE_LIB = `
window.__t = (function () {
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function vis(e) { return !!e && !e.hidden && e.getClientRects().length > 0; }
  function btn(host, text) { return Array.prototype.filter.call(host.querySelectorAll('button'), function (b) { return b.textContent.trim() === text; })[0]; }
  function type(box, text) { box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })); }
  function parts(host) {
    return { keys: host.querySelector('.am-keys'), typeBox: host.querySelector('.pz-type'), word: host.querySelector('.pz-word'), inputs: host.querySelector('.pz-inputs'),
      reps: host.querySelector('.pz-reps'), status: host.querySelector('.am-status'), note: host.querySelector('.pz-type-note'), count: host.querySelector('.pz-count') };
  }
  function stars(id) { return Puzzles.starsOf(id); }   /* the engine also keeps stars in memory, so a second run does not write again */
  function clearStars() { try { localStorage.removeItem('reset-word-stars'); } catch (e) {} }
  function rep(host, name) { var b = btn(host.querySelector('.pz-reps') || host, name); if (b && vis(b)) { b.click(); return true; } return false; }
  var REPS = ['Dots and arrows', 'Sets', 'Picture'];

  async function playButtons(host, p, out) {
    var q = parts(host), i, word = p.impossible ? p.moves.map(function (m) { return m.key; }).join('').repeat(2) : p.solution;
    btn(host, 'Start again').click();
    for (i = 0; i < word.length; i++) {
      var mv = p.moves.filter(function (m) { return m.key === word[i]; })[0], b = btn(q.keys, mv.name);
      if (!b || b.disabled) { out.push('button ' + mv.name + ' missing or disabled at step ' + i); return; }
      b.click();
      if (vis(q.reps) && i < 3) { if (!rep(host, REPS[i])) out.push('cannot switch to ' + REPS[i]); if (REPS[i] === 'Sets' && !vis(host.querySelector('.pz-sets'))) out.push('Sets view did not open'); }
      await sleep(30);
    }
    await finish(host, p, out, 'buttons');
  }
  async function playTyped(host, p, out) {
    var q = parts(host), i, word = p.impossible ? p.moves.map(function (m) { return m.key; }).join('').repeat(2) : p.solution;
    btn(host, 'Start again').click();
    if (q.word.value !== '') out.push('box not empty after Start again');
    /* an invalid letter gets a friendly note and makes no move */
    type(q.word, '?');
    if (!/is not a move in this puzzle/.test(q.note.textContent)) out.push('no message for an invalid letter: ' + q.note.textContent);
    if (!/Moves: 0/.test(q.count.textContent)) out.push('invalid letter counted as a move');
    type(q.word, '');
    for (i = 0; i < word.length; i++) {
      type(q.word, word.slice(0, i + 1).toUpperCase());   /* capitals are accepted */
      if (!new RegExp('Moves: ' + (i + 1) + '\\\\b').test(q.count.textContent)) { out.push('typed letter ' + (i + 1) + ' not played: ' + q.count.textContent); return; }
      if (vis(q.reps) && i < 3) { if (!rep(host, REPS[i])) out.push('cannot switch to ' + REPS[i]); if (q.word.value !== word.slice(0, i + 1)) out.push('word lost on switching the drawing'); }
      await sleep(30);
    }
    if (!p.impossible && word.length > 1) {
      /* editing the word is undo: delete the last letter, then put it back */
      type(q.word, word.slice(0, -1));
      if (host.classList.contains('pz-done')) out.push('still solved after deleting a letter');
      if (!new RegExp('Moves: ' + (word.length - 1) + '\\\\b').test(q.count.textContent)) out.push('delete did not undo: ' + q.count.textContent);
      type(q.word, word);
      /* extra letters after the answer are not counted */
      type(q.word, word + word[0]);
      if (!/already works/.test(q.note.textContent)) out.push('no note for extra letters: ' + q.note.textContent);
      if (!new RegExp('Moves: ' + word.length + '\\\\b').test(q.count.textContent)) out.push('extra letter counted');
      type(q.word, word);
    }
    await finish(host, p, out, 'typed');
  }
  async function finish(host, p, out, mode) {
    var q = parts(host);
    await sleep(60);
    if (p.impossible) {
      if (host.classList.contains('pz-done')) out.push(mode + ': impossible puzzle reported solved');
      btn(host, 'It cannot be done').click();
      if (!/^Right\\. It cannot be done/.test(q.status.textContent)) out.push(mode + ': claim not accepted: ' + q.status.textContent.slice(0, 60));
    } else {
      if (!host.classList.contains('pz-done')) out.push(mode + ': not solved by its solution');
      if (!new RegExp('Solved in ' + p.par + ' move').test(q.status.textContent)) out.push(mode + ': status: ' + q.status.textContent.slice(0, 80));
      if (!/No shorter answer exists/.test(q.status.textContent)) out.push(mode + ': par not recognised');
    }
    if (stars(p.id) !== 3) out.push(mode + ': stars ' + stars(p.id));
    clearStars();
    rep(host, 'Picture');
    btn(host, 'Start again').click();
  }
  /* a whole word put into the box at once is played one letter at a time */
  async function playPaste(host, p, out) {
    var q = parts(host);
    btn(host, 'Start again').click();
    type(q.word, p.solution);
    var first = q.count.textContent;
    await sleep(700 * p.solution.length + 400);
    if (!/Moves: 1\\b/.test(first)) out.push('paste: not step by step: ' + first);
    if (!host.classList.contains('pz-done')) out.push('paste: not solved');
    clearStars();
    btn(host, 'Start again').click();
  }
  async function puzzle(host, p, expect) {
    var out = [], q = parts(host);
    if (!q.word) return ['no word box'];
    var all = host.querySelector('.am-side > .pt-views:not(.pz-inputs) .pt-view');   /* the first side of the view switch */
    if (!all || !all.classList.contains('on')) out.push('All possibilities is not the default view');
    if (expect === 'buttons') {
      if (vis(q.typeBox) || vis(q.inputs) || !vis(q.keys)) out.push('expected buttons only');
      await playButtons(host, p, out);
    } else if (expect === 'type') {
      if (!vis(q.typeBox) || vis(q.inputs) || vis(q.keys)) out.push('expected typing only');
      if (host.querySelectorAll('.pz-legend-item').length !== p.moves.length) out.push('legend incomplete');
      await playTyped(host, p, out);
      if (!p.impossible && p.par <= 4) await playPaste(host, p, out);
    } else {
      if (!vis(q.inputs)) return ['expected the switch Buttons / Type a word'];
      btn(q.inputs, 'Buttons').click();
      if (!vis(q.keys) || vis(q.typeBox)) out.push('Buttons side wrong');
      await playButtons(host, p, out);
      btn(q.inputs, 'Type a word').click();
      if (vis(q.keys) || !vis(q.typeBox)) out.push('Type side wrong');
      var saved = null; try { saved = localStorage.getItem('reset-word-input'); } catch (e) {}
      if (saved !== 'type') out.push('choice not remembered: ' + saved);
      await playTyped(host, p, out);
      btn(q.inputs, 'Buttons').click();
    }
    return out;
  }
  return { sleep: sleep, vis: vis, btn: btn, type: type, puzzle: puzzle };
})();`;

const fails = [];
function fail(msg) { fails.push(where + ': ' + msg); console.log('FAIL ' + where + ': ' + msg); }

async function layout() {
  for (const width of [360, 400, 1000]) {
    let n = 0;
    for (const r of ROUTES) {
      await open(r, width);
      const res = await evaluate(`(async function () {
        document.querySelectorAll('details').forEach(function (d) { d.open = true; });
        if (location.hash === '#puzzles') { var b = document.querySelector('.pz-item button'); if (b) b.click(); }
        await new Promise(function (r) { setTimeout(r, 250); });
        var w = window.innerWidth, wide = [];
        document.querySelectorAll('#view *').forEach(function (e) {
          var r = e.getBoundingClientRect();
          if (r.width && r.right > w + 1) {
            for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) { var o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return; }
            if (e.closest('svg') || e.closest('.katex')) return;
            wide.push(e.tagName + '.' + e.className + ' right=' + Math.round(r.right));
          }
        });
        return { sw: document.documentElement.scrollWidth, w: w, wide: wide.slice(0, 4), figs: document.querySelectorAll('[data-mounted]').length,
          bad: Array.prototype.map.call(document.querySelectorAll('#view [data-puzzle], #view [data-automaton], #view [data-part]'), function (e) { return e.textContent; }).filter(function (t) { return /could not be (loaded|drawn)/.test(t); }).length,
          raw: (document.querySelector('#view').innerText.match(/\\$[^$\\n]{1,40}\\$/g) || []).length };
      })()`);
      if (res.sw > res.w + 1) fail('page is ' + res.sw + ' px wide in a ' + res.w + ' px window');
      if (res.wide.length) fail('elements stick out: ' + res.wide.join('; '));
      if (res.bad) fail(res.bad + ' figures failed to mount');
      if (res.raw) fail(res.raw + ' unrendered $...$');
      n++;
    }
    console.log('layout ' + width + ' px: ' + n + ' sections checked');
  }
}

async function panels() {
  const SECTIONS = ROUTES.filter(r => r !== 'contents' && r !== 'puzzles');
  await open('contents', 1000);
  await evaluate(`(function () { try { localStorage.removeItem('reset-word-maths'); } catch (e) {} })()`);
  for (const width of [360, 400, 1000]) {
    let n = 0;
    for (const r of SECTIONS) {
      await open(r, width);
      const res = await evaluate(`(async function () {
        var out = [], w = window.innerWidth, ps = document.querySelectorAll('#view details.maths');
        if (ps.length !== 1) return ['panels: ' + ps.length];
        var p = ps[0], body = p.querySelector('.maths-body'), sum = p.querySelector('summary'), t = document.getElementById('maths-toggle');
        if (p.open) out.push('open before the reader opened it');
        /* bonus questions are part of the text at these widths: in the reading column, before the panel */
        var cards = p.parentElement.querySelectorAll('.bonus'), want = ${JSON.stringify(BONUS)}[${JSON.stringify(r)}] || 0;
        if (cards.length !== want) out.push(cards.length + ' bonus questions, expected ' + want);
        Array.prototype.forEach.call(cards, function (c) {
          var cr = c.getBoundingClientRect(), prev = c.previousElementSibling.getBoundingClientRect(), next = c.nextElementSibling.getBoundingClientRect(), a = c.querySelector('.bonus-go a');
          if (getComputedStyle(c).position !== 'static' || cr.right > w + 1 || cr.left < 0 || cr.width > 546 || cr.width < 300) out.push('bonus question is not in the reading column');
          if (cr.top < prev.bottom || cr.bottom > next.top || cr.bottom > p.getBoundingClientRect().top) out.push('bonus question is not between its neighbours');
          if (!a || a.textContent !== 'Take the side trip →' || a.getBoundingClientRect().right > cr.right) out.push('bonus question: link');
        });
        if (body.checkVisibility ? body.checkVisibility() : body.getClientRects().length) out.push('body visible while closed');
        if (!t || !t.getClientRects().length || t.textContent !== 'Show Me The Math' || t.getAttribute('aria-pressed') !== 'false') out.push('switch in the top bar missing or wrong');
        if (t && t.getBoundingClientRect().right > w + 1) out.push('switch sticks out');
        if (document.documentElement.scrollWidth > w + 1) out.push('closed: page is ' + document.documentElement.scrollWidth + ' px wide');
        if (sum.getBoundingClientRect().right > w + 1 || sum.getBoundingClientRect().width < 200) out.push('summary badly sized');
        sum.click();
        await new Promise(function (r) { setTimeout(r, 120); });
        if (!p.open || !body.getClientRects().length || (body.checkVisibility && !body.checkVisibility())) out.push('did not open');
        if (!body.querySelectorAll('.katex').length) out.push('no rendered maths');
        if (body.querySelectorAll('.katex-error').length) out.push(body.querySelectorAll('.katex-error').length + ' KaTeX errors: ' + body.querySelector('.katex-error').textContent.slice(0, 60));
        if (/\\$/.test(body.innerText)) out.push('raw $ in the panel');
        if (body.scrollWidth > body.clientWidth + 1) out.push('panel scrolls sideways: ' + body.scrollWidth + ' > ' + body.clientWidth);
        if (document.documentElement.scrollWidth > w + 1) out.push('open: page is ' + document.documentElement.scrollWidth + ' px wide');
        if (p.getBoundingClientRect().right > w + 1) out.push('panel sticks out');
        body.querySelectorAll('td, p, li').forEach(function (e) { var r = e.getBoundingClientRect(), b = body.getBoundingClientRect(); if (r.right > b.right + 1) out.push('sticks out of the panel: ' + e.textContent.slice(0, 40)); });
        var stacked = getComputedStyle(body.querySelector('.gloss td')).display === 'block';
        if (stacked !== (w <= 560 || w >= 1120)) out.push('glossary ' + (stacked ? 'stacked' : 'in two columns') + ' at ' + w + ' px');
        if (body.querySelectorAll('.gloss tbody tr').length < 3 || !body.querySelector('.maths-refs li')) out.push('glossary or references missing');
        /* text can be read against its background */
        function lum(c) { var m = c.match(/[\\d.]+/g).map(Number); return [0, 1, 2].map(function (i) { var v = m[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
        var bg = lum(getComputedStyle(p).backgroundColor);
        [body.querySelector('.gloss td'), body.querySelector('.gloss td:last-child'), body.querySelector('.maths-refs li'), body.querySelector('.maths-refs a')].forEach(function (e) {
          var f = lum(getComputedStyle(e).color), c = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05);
          if (c < 4.5) out.push('low contrast ' + c.toFixed(2) + ' in ' + e.tagName);
        });
        sum.click();
        await new Promise(function (r) { setTimeout(r, 60); });
        if (p.open) out.push('did not close');
        return out;
      })()`);
      res.forEach(fail);
      n++;
    }
    console.log('panels ' + width + ' px: ' + n + ' sections, closed and open');
  }
  /* dark mode: the panel follows the colours of the page */
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  for (const r of ['s6-3', 's5-3', 's6-2']) {
    await open(r, 360);
    const res = await evaluate(`(function () {
      var out = [], p = document.querySelector('details.maths'); p.open = true;
      function lum(c) { var m = c.match(/[\\d.]+/g).map(Number); return [0, 1, 2].map(function (i) { var v = m[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
      var bg = lum(getComputedStyle(p).backgroundColor);
      if (bg > 0.1) out.push('dark mode: panel background is light');
      [p.querySelector('.box-label'), p.querySelector('.maths-sub'), p.querySelector('.gloss td'), p.querySelector('.gloss td:last-child'), p.querySelector('.katex'), p.querySelector('.maths-refs li'), p.querySelector('.maths-refs a')].forEach(function (e) {
        var f = lum(getComputedStyle(e).color), c = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05);
        if (c < 4.5) out.push('dark mode: low contrast ' + c.toFixed(2) + ' in ' + e.tagName + '.' + e.className);
      });
      p.open = false;
      return out; })()`);
    res.forEach(fail);
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
  /* the choice is remembered per section */
  await evaluate(`(function () { localStorage.removeItem('reset-word-maths'); })()`);
  await open('s6-3', 1000);
  await evaluate(`(async function () { document.querySelector('details.maths > summary').click(); await new Promise(function (r) { setTimeout(r, 120); }); })()`);
  await open('s6-2', 1000);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('a panel opened in 3.4 is open in 3.2');
  await open('s6-3', 1000);
  if (!await evaluate(`document.querySelector('details.maths').open`)) fail('the open panel of 3.4 was not remembered');
  /* the switch in the top bar */
  let st = await evaluate(`(async function () { var t = document.getElementById('maths-toggle'); t.click(); await new Promise(function (r) { setTimeout(r, 120); });
    return { open: document.querySelector('details.maths').open, text: t.textContent, pressed: t.getAttribute('aria-pressed'), saved: localStorage.getItem('reset-word-maths') }; })()`);
  if (!st.open || st.text !== 'Hide The Math' || st.pressed !== 'true' || st.saved !== '{"all":true,"sec":{}}') fail('switch on: ' + JSON.stringify(st));
  for (const r of ['sp-1', 's5-3', 's5-5']) {
    await open(r, 400);
    st = await evaluate(`({ open: document.querySelector('details.maths').open, text: document.getElementById('maths-toggle').textContent, errors: document.querySelectorAll('.maths .katex-error').length, maths: document.querySelectorAll('.maths .katex').length })`);
    if (!st.open || st.text !== 'Hide The Math' || st.errors || !st.maths) fail('switch on, section ' + r + ': ' + JSON.stringify(st));
  }
  /* a panel closed by hand stays closed while the switch is on */
  await evaluate(`(async function () { document.querySelector('details.maths > summary').click(); await new Promise(function (r) { setTimeout(r, 120); }); })()`);
  await open('s5-5', 400);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('a panel closed by hand reopened');
  await open('s5-3', 400);
  st = await evaluate(`(async function () { var t = document.getElementById('maths-toggle'); t.click(); await new Promise(function (r) { setTimeout(r, 120); });
    return { open: document.querySelector('details.maths').open, text: t.textContent, saved: localStorage.getItem('reset-word-maths') }; })()`);
  if (st.open || st.text !== 'Show Me The Math' || st.saved !== '{"all":false,"sec":{}}') fail('switch off: ' + JSON.stringify(st));
  await open('s5-5', 400);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('switch off: a panel is still open');
  /* the contents page and the puzzle room have no panel, and the switch is still there */
  for (const r of ['contents', 'puzzles']) {
    await open(r, 360);
    st = await evaluate(`({ n: document.querySelectorAll('details.maths').length, t: !!document.getElementById('maths-toggle').getClientRects().length, sw: document.documentElement.scrollWidth, w: window.innerWidth })`);
    if (st.n || !st.t || st.sw > st.w + 1) fail(r + ': ' + JSON.stringify(st));
  }
  await evaluate(`(function () { localStorage.removeItem('reset-word-maths'); })()`);
  console.log('panels: dark mode, remembered choice and the switch in the top bar checked');
}

async function sidebar() {
  const SECTIONS = ROUTES.filter(r => r !== 'contents' && r !== 'puzzles');
  await open('contents', 1280);
  await evaluate(`(function () { try { localStorage.removeItem('reset-word-maths'); } catch (e) {} })()`);
  for (const width of [1280, 1600]) {
    let n = 0;
    for (const r of SECTIONS) {
      await open(r, width);
      const res = await evaluate(`(async function () {
        var out = [], w = window.innerWidth, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
        var p = document.querySelector('#view details.maths'), sec = p.parentElement, sum = p.querySelector('summary'), body = p.querySelector('.maths-body');
        var rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        function beside(when) {
          /* nothing of the page reaches into the column of the panel, and the page is not wider than the window */
          var left = sum.getBoundingClientRect().left, hit = [];
          document.querySelectorAll('#view *').forEach(function (e) {
            if (p.contains(e) || e.closest('.bonus')) return;
            var r = e.getBoundingClientRect();
            if (r.width && r.height && r.right > left - 8) {
              for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) { var o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return; }
              if (e.closest('svg') || e.closest('.katex')) return;
              hit.push(e.tagName + '.' + e.className + ' right=' + Math.round(r.right));
            }
          });
          if (hit.length) out.push(when + ': reaches the panel (left ' + Math.round(left) + '): ' + hit.slice(0, 3).join('; '));
          if (document.documentElement.scrollWidth > w + 1) out.push(when + ': page is ' + document.documentElement.scrollWidth + ' px wide');
          var pr = (p.open ? body : sum).getBoundingClientRect();
          if (pr.right > w - 8 || sum.getBoundingClientRect().right > w - 8) out.push(when + ': panel sticks out on the right');
        }
        if (p.open) out.push('open before the reader opened it');
        if (getComputedStyle(p).position !== 'absolute') return ['the panel is not beside the section'];
        var sr = sec.getBoundingClientRect(), mr = sum.getBoundingClientRect();
        /* bonus questions stand in the same column, above the panel, one under the other */
        var cards = sec.querySelectorAll('.bonus'), want = ${JSON.stringify(BONUS)}[${JSON.stringify(r)}] || 0, low = sr.top;
        if (cards.length !== want) out.push(cards.length + ' bonus questions, expected ' + want);
        Array.prototype.forEach.call(cards, function (c) {
          var cr = c.getBoundingClientRect(), a = c.querySelector('.bonus-go a');
          if (getComputedStyle(c).position !== 'absolute' || Math.abs(cr.left - mr.left) > 1 || Math.abs(cr.width - mr.width) > 1) out.push('bonus question is not in the column of the panel');
          if (cr.top < low - 1 || cr.height < 80 || cr.height > 320) out.push('bonus question from ' + Math.round(cr.top) + ' to ' + Math.round(cr.bottom) + ', expected to start at ' + Math.round(low) + ' or lower');
          if (!a || a.textContent !== 'Take the side trip →' || !/^#s[345]-\\d$/.test(a.getAttribute('href')) || c.scrollWidth > c.clientWidth + 1) out.push('bonus question: link or width');
          low = cr.bottom + 8;
        });
        if (cards.length) { if (mr.top < low - 1 || mr.top > low + 16) out.push('panel starts at ' + Math.round(mr.top) + ', the bonus questions end at ' + Math.round(low - 8)); sr = { top: mr.top, right: sr.right, width: sr.width }; }
        function clear(when) {
          var b = (p.open ? p.querySelector('.maths-body') : sum).getBoundingClientRect(), t = sum.getBoundingClientRect();
          Array.prototype.forEach.call(cards, function (c) { var cr = c.getBoundingClientRect(); if (cr.bottom > t.top + 1 && cr.top < b.bottom - 1) out.push(when + ': the panel covers a bonus question'); });
        }
        if (Math.abs(sr.width - 34 * rem) > 1) out.push('the text is ' + Math.round(sr.width) + ' px wide, expected ' + 34 * rem);
        var fig = sec.querySelector('.fig, .puzzle-fig');
        if (fig && Math.abs(fig.getBoundingClientRect().width - 34 * rem) > 1) out.push('a figure is ' + Math.round(fig.getBoundingClientRect().width) + ' px wide, expected ' + 34 * rem + ' as at 1000 px');
        if (mr.left < sr.right + 24) out.push('panel starts at ' + Math.round(mr.left) + ', the text ends at ' + Math.round(sr.right));
        if (Math.abs(mr.top - sr.top) > 2) out.push('panel is not level with the start of the section: ' + Math.round(mr.top) + ' and ' + Math.round(sr.top));
        if (mr.width < 300 || mr.width > 400) out.push('panel is ' + Math.round(mr.width) + ' px wide');
        if (mr.height > 110) out.push('closed panel is ' + Math.round(mr.height) + ' px high');
        if (sum.querySelector('.box-label').textContent !== 'Show Me The Math') out.push('heading: ' + sum.querySelector('.box-label').textContent);
        if (body.checkVisibility ? body.checkVisibility() : body.getClientRects().length) out.push('body visible while closed');
        /* the page with everything in it open */
        document.querySelectorAll('#view details').forEach(function (d) { if (d !== p) d.open = true; });
        await wait(200);
        beside('closed'); clear('closed');
        /* heading stays in view while the section scrolls */
        var tall = sec.getBoundingClientRect().height > 2 * window.innerHeight;
        if (tall) {
          window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY + window.innerHeight); await wait(80);
          var t = sum.getBoundingClientRect().top;
          if (t < 0 || t > 40) out.push('closed, scrolled: heading at ' + Math.round(t));
          clear('closed, scrolled');
          window.scrollTo(0, 0); await wait(40);
        }
        sum.click(); await wait(150);
        if (!p.open || !body.getClientRects().length || (body.checkVisibility && !body.checkVisibility())) out.push('did not open');
        var br = body.getBoundingClientRect(); mr = sum.getBoundingClientRect();
        if (Math.abs(br.left - mr.left) > 1 || Math.abs(br.width - mr.width) > 1 || Math.abs(br.top - mr.bottom) > 1) out.push('body is not under its heading');
        if (mr.height + br.height > window.innerHeight - 20) out.push('open: the panel is ' + Math.round(mr.height + br.height) + ' px high in a window of ' + window.innerHeight);
        if (!body.querySelectorAll('.katex').length) out.push('no rendered maths');
        if (body.querySelectorAll('.katex-error').length) out.push(body.querySelectorAll('.katex-error').length + ' KaTeX errors');
        if (/\\$/.test(body.innerText)) out.push('raw $ in the panel');
        if (body.scrollWidth > body.clientWidth + 1) out.push('panel scrolls sideways: ' + body.scrollWidth + ' > ' + body.clientWidth);
        body.querySelectorAll('td, p, li').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.right > br.right + 1 || r.left < br.left - 1) out.push('sticks out of the panel: ' + e.textContent.slice(0, 40)); });
        if (getComputedStyle(body.querySelector('.gloss td')).display !== 'block') out.push('glossary is not in pairs');
        if (getComputedStyle(body.querySelector('.gloss td'), '::before').content.indexOf('In the book') < 0) out.push('glossary pairs have no labels');
        if (body.querySelectorAll('.gloss tbody tr').length < 3 || !body.querySelector('.maths-refs li')) out.push('glossary or references missing');
        beside('open'); clear('open');
        function lum(c) { var m = c.match(/[\\d.]+/g).map(Number); return [0, 1, 2].map(function (i) { var v = m[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
        var bg = lum(getComputedStyle(body).backgroundColor);
        [sum.querySelector('.box-label'), sum.querySelector('.maths-sub'), body.querySelector('.gloss td'), body.querySelector('.gloss td:last-child'), body.querySelector('.maths-refs li'), body.querySelector('.maths-refs a')].forEach(function (e) {
          var f = lum(getComputedStyle(e).color), c = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05);
          if (c < 4.5) out.push('low contrast ' + c.toFixed(2) + ' in ' + e.tagName + '.' + e.className);
        });
        if (tall) {
          window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY + window.innerHeight); await wait(80);
          mr = sum.getBoundingClientRect(); br = body.getBoundingClientRect();
          if (mr.top < 0 || mr.top > 40) out.push('open, scrolled: heading at ' + Math.round(mr.top));
          if (Math.abs(br.top - mr.bottom) > 1 || br.bottom > window.innerHeight + 1) out.push('open, scrolled: body from ' + Math.round(br.top) + ' to ' + Math.round(br.bottom) + ', heading ends at ' + Math.round(mr.bottom));
          beside('open, scrolled'); clear('open, scrolled');
          /* at the end of the section the panel does not run below it more than a short section forces */
          window.scrollTo(0, document.documentElement.scrollHeight); await wait(80);
          beside('open, at the end'); clear('open, at the end');
          window.scrollTo(0, 0); await wait(40);
        }
        sum.click(); await wait(60);
        if (p.open) out.push('did not close');
        return out;
      })()`);
      res.forEach(fail);
      n++;
    }
    console.log('sidebar ' + width + ' px: ' + n + ' sections, closed and open, at the top and scrolled');
  }
  /* just below the breakpoint the panel is at the end of the section, as on a phone */
  await open('s5-3', 1100);
  let st = await evaluate(`(function () { var p = document.querySelector('details.maths'), s = p.parentElement; return { pos: getComputedStyle(p).position, last: s.lastElementChild === p, below: p.getBoundingClientRect().top > s.getBoundingClientRect().top + 500, w: Math.round(p.getBoundingClientRect().width) }; })()`);
  if (st.pos !== 'static' || !st.last || !st.below || st.w > 546) fail('1100 px: the panel is not at the end of the section: ' + JSON.stringify(st));
  /* pages without a panel keep their width */
  for (const r of ['contents', 'puzzles']) {
    await open(r, 1280);
    st = await evaluate(`({ n: document.querySelectorAll('details.maths').length, main: Math.round(document.querySelector('main').getBoundingClientRect().width), bar: Math.round(document.querySelector('.bar').getBoundingClientRect().width), sw: document.documentElement.scrollWidth, w: window.innerWidth })`);
    if (st.n || st.main !== 744 || st.bar !== 744 || st.sw > st.w + 1) fail(r + ': ' + JSON.stringify(st));
  }
  /* dark mode */
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  for (const r of ['s6-3', 's5-3', 's6-2']) {
    await open(r, 1280);
    const res = await evaluate(`(async function () {
      var out = [], p = document.querySelector('details.maths'), sum = p.querySelector('summary'), body = p.querySelector('.maths-body');
      function lum(c) { var m = c.match(/[\\d.]+/g).map(Number); return [0, 1, 2].map(function (i) { var v = m[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
      if (getComputedStyle(p).position !== 'absolute') out.push('dark mode: the panel is not beside the section');
      if (lum(getComputedStyle(sum).backgroundColor) > 0.1) out.push('dark mode: closed heading is light');
      sum.click(); await new Promise(function (r) { setTimeout(r, 120); });
      var bg = lum(getComputedStyle(body).backgroundColor);
      if (bg > 0.1) out.push('dark mode: panel background is light');
      [p.querySelector('.box-label'), p.querySelector('.maths-sub'), p.querySelector('.gloss td'), p.querySelector('.gloss td:last-child'), p.querySelector('.katex'), p.querySelector('.maths-refs li'), p.querySelector('.maths-refs a')].forEach(function (e) {
        var f = lum(getComputedStyle(e).color), c = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05);
        if (c < 4.5) out.push('dark mode: low contrast ' + c.toFixed(2) + ' in ' + e.tagName + '.' + e.className);
      });
      if (body.querySelectorAll('.katex-error').length || !body.querySelectorAll('.katex').length) out.push('dark mode: KaTeX');
      sum.click(); await new Promise(function (r) { setTimeout(r, 60); });
      return out; })()`);
    res.forEach(fail);
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
  /* the choice is remembered per section, and the switch in the top bar works, as below the breakpoint */
  await evaluate(`(function () { localStorage.removeItem('reset-word-maths'); })()`);
  await open('s6-3', 1280);
  await evaluate(`(async function () { document.querySelector('details.maths > summary').click(); await new Promise(function (r) { setTimeout(r, 120); }); })()`);
  await open('s6-2', 1280);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('a panel opened in 3.4 is open in 3.2');
  await open('s6-3', 1280);
  if (!await evaluate(`document.querySelector('details.maths').open`)) fail('the open panel of 3.4 was not remembered');
  const toggle = `(async function () { var t = document.getElementById('maths-toggle'); t.click(); await new Promise(function (r) { setTimeout(r, 120); });
    var p = document.querySelector('details.maths'), b = p.querySelector('.maths-body');
    return { open: p.open, shown: b.checkVisibility(), beside: getComputedStyle(p).position === 'absolute', text: t.textContent, pressed: t.getAttribute('aria-pressed'), saved: localStorage.getItem('reset-word-maths'),
      inBar: t.getBoundingClientRect().right <= window.innerWidth, sw: document.documentElement.scrollWidth <= window.innerWidth + 1 }; })()`;
  st = await evaluate(toggle);
  if (!st.open || !st.shown || !st.beside || st.text !== 'Hide The Math' || st.pressed !== 'true' || st.saved !== '{"all":true,"sec":{}}' || !st.inBar || !st.sw) fail('switch on: ' + JSON.stringify(st));
  for (const r of ['sp-1', 's5-3', 's5-5']) {
    await open(r, 1600);
    st = await evaluate(`({ open: document.querySelector('details.maths').open, text: document.getElementById('maths-toggle').textContent, errors: document.querySelectorAll('.maths .katex-error').length, maths: document.querySelectorAll('.maths .katex').length })`);
    if (!st.open || st.text !== 'Hide The Math' || st.errors || !st.maths) fail('switch on, section ' + r + ': ' + JSON.stringify(st));
  }
  await evaluate(`(async function () { document.querySelector('details.maths > summary').click(); await new Promise(function (r) { setTimeout(r, 120); }); })()`);
  await open('s5-5', 1280);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('a panel closed by hand reopened');
  await open('s5-3', 1280);
  st = await evaluate(toggle);
  if (st.open || st.shown || st.text !== 'Show Me The Math' || st.pressed !== 'false' || st.saved !== '{"all":false,"sec":{}}') fail('switch off: ' + JSON.stringify(st));
  await open('s5-5', 1280);
  if (await evaluate(`document.querySelector('details.maths').open`)) fail('switch off: a panel is still open');
  await evaluate(`(function () { localStorage.removeItem('reset-word-maths'); })()`);
  /* a bonus question leads to its side trip */
  await open('s5-4', 1280);
  await evaluate(`(async function () { document.querySelector('.bonus .bonus-go a').click(); await new Promise(function (r) { setTimeout(r, 600); }); })()`);
  st = await evaluate(`({ sec: (document.querySelector('article.chapter') || { getAttribute: function () {} }).getAttribute('data-section'), cards: document.querySelectorAll('.bonus').length, ready: !!document.querySelector('.side-ready') })`);
  if (st.sec !== 's5-5' || st.cards || st.ready) fail('the bonus question of 2.4 opened ' + JSON.stringify(st));
  /* dark mode: the card follows the colours of the page */
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  for (const width of [400, 1280]) {
    await open('s5-3', width);
    const res = await evaluate(`(function () { var out = [], c = document.querySelector('.bonus');
      function lum(x) { var m = x.match(/[\\d.]+/g).map(Number); return [0, 1, 2].map(function (i) { var v = m[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
      var bg = lum(getComputedStyle(c).backgroundColor);
      if (bg > 0.1) out.push('dark mode: bonus question is light');
      [c.querySelector('.box-label'), c.querySelector('p'), c.querySelector('a'), c.querySelector('.bonus-where')].forEach(function (e) { var f = lum(getComputedStyle(e).color), k = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05); if (k < 4.5) out.push('dark mode: bonus question, low contrast ' + k.toFixed(2) + ' in ' + e.className); });
      return out; })()`);
    res.forEach(fail);
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
  /* screenshots for the author */
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'sidebar-shots');
  fs.mkdirSync(dir, { recursive: true });
  const shot = async name => fs.writeFileSync(path.join(dir, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await open('s5-3', 1440);
  await shot('1440-collapsed.png');
  await evaluate(`(async function () { document.querySelector('details.maths > summary').click(); await new Promise(function (r) { setTimeout(r, 200); }); })()`);
  await shot('1440-expanded.png');
  await evaluate(`(async function () { window.scrollTo(0, 1600); await new Promise(function (r) { setTimeout(r, 200); }); })()`);
  await shot('1440-expanded-scrolled.png');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await evaluate(`(async function () { window.scrollTo(0, 0); await new Promise(function (r) { setTimeout(r, 200); }); })()`);
  await shot('1440-expanded-dark.png');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await open('s5-3', 400);
  await evaluate(`(async function () { document.querySelector('.bonus').scrollIntoView({ block: 'center' }); await new Promise(function (r) { setTimeout(r, 200); }); })()`);
  await shot('400-bonus-inline.png');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await evaluate(`(function () { localStorage.removeItem('reset-word-maths'); })()`);
  console.log('sidebar: breakpoint, pages without a panel, dark mode, remembered choice, the switch in the top bar, bonus questions; 4 screenshots at 1440 px and 1 at 400 px');
}

async function puzzles() {
  let count = 0;
  for (const width of [1000, 360]) {
    for (const r of ROUTES) {
      await open(r, width);
      await evaluate(PAGE_LIB + ';1');
      const ids = await evaluate(`Array.prototype.map.call(document.querySelectorAll('#view [data-puzzle]'), function (e) { return e.getAttribute('data-puzzle'); })`);
      for (let i = 0; i < ids.length; i++) {
        const out = await evaluate(`(async function () {
          var host = document.querySelectorAll('#view [data-puzzle]')[${i}], p = Puzzles.data.filter(function (x) { return x.id === ${JSON.stringify(ids[i])}; })[0];
          return __t.puzzle(host, p, ${JSON.stringify(EXPECT(r))});
        })()`);
        count++;
        out.forEach(m => fail('puzzle ' + ids[i] + ': ' + m));
      }
      if (r === 'puzzles') {
        /* before the chapter on words has been opened the room offers buttons only */
        const first = await evaluate(`(function () { var s = []; try { s = JSON.parse(localStorage.getItem('reset-word-seen') || '[]'); } catch (e) {} return s.some(function (x) { return /^s2-/.test(x); }); })()`);
        if (!first) fail('test order: Sections 1.2 to 1.4 should have been opened before the room');
        const total = await evaluate(`Puzzles.data.length`);
        for (let i = 0; i < total; i++) {
          const out = await evaluate(`(async function () {
            var rows = document.querySelectorAll('.pz-item'), row = rows[${i}], p = Puzzles.data[${i}];
            __t.btn(row, 'Play').click();
            await __t.sleep(60);
            var host = row.querySelector('.pz');
            if (!host) return ['did not open'];
            var out = await __t.puzzle(host, p, 'choice');
            __t.btn(row, 'Close').click();
            return out;
          })()`);
          count++;
          out.forEach(m => fail('room puzzle ' + (i + 1) + ': ' + m));
        }
      }
    }
    console.log('puzzles at ' + width + ' px: ' + count + ' puzzle runs so far');
  }
  /* a fresh profile that has not opened the sections on words: the room offers buttons only */
  await evaluate(`(function () { try { localStorage.clear(); } catch (e) {} })()`);
  await open('puzzles', 1000);
  await evaluate(PAGE_LIB + ';1');
  const fresh = await evaluate(`(async function () { var row = document.querySelector('.pz-item'); __t.btn(row, 'Play').click(); await __t.sleep(60);
    var h = row.querySelector('.pz'); return __t.vis(h.querySelector('.pz-inputs')) || __t.vis(h.querySelector('.pz-type')) || !__t.vis(h.querySelector('.am-keys')); })()`);
  if (fresh) fail('room offers typing before the sections on words have been opened');
}

async function figures() {
  /* Section 1.1 comes before words: its figure has letter buttons and no word box */
  await open('s1-2', 1000);
  await evaluate(PAGE_LIB + ';1');
  let out = await evaluate(`(async function () {
    var out = [], art = document.querySelector('article.chapter'), h = document.querySelector('[data-automaton]');
    if (art.getAttribute('data-chapter') !== 'c1' || art.getAttribute('data-words')) out.push('1.1: article marked as typed');
    if (!__t.vis(h.querySelector('.am-keys')) || h.querySelector('.pz-word')) out.push('1.1: expected buttons and no word box');
    return out; })()`);
  out.forEach(fail);
  await open('s2-1', 1000);
  await evaluate(PAGE_LIB + ';1');
  out = await evaluate(`(async function () {
    var out = [], host = document.querySelector('[data-lock]'), box = host.querySelector('.pz-word');
    if (document.querySelector('article.chapter').getAttribute('data-words') !== 'in') out.push('1.2: article not marked as typed');
    if (!__t.vis(box) || __t.vis(host.querySelector('.am-keys'))) out.push('lock: expected a box and no buttons');
    ['aaa', 'aab', 'aba', 'abb', 'baa', 'bab', 'bba', 'bbb'].forEach(function (w) { for (var i = 1; i <= 3; i++) __t.type(box, w.slice(0, i)); });
    if (!/Open\\./.test(host.querySelector('.am-status').textContent)) out.push('lock did not open: ' + host.querySelector('.am-status').textContent);
    var hosts = document.querySelectorAll('[data-automaton]'), h = hosts[0];
    box = h.querySelector('.pz-word');
    if (!box || __t.vis(h.querySelector('.am-keys'))) return out.concat(['figure 1.4: expected a box and no buttons']);
    __t.type(box, 'a'); await __t.sleep(50); __t.type(box, 'ab'); await __t.sleep(900);
    if (!/state 0/.test(h.querySelector('.am-status').textContent)) out.push('1.4 ab: ' + h.querySelector('.am-status').textContent);
    __t.type(box, 'a'); await __t.sleep(100);
    if (!/state 3/.test(h.querySelector('.am-status').textContent)) out.push('1.4 delete: ' + h.querySelector('.am-status').textContent);
    __t.type(box, 'ax'); await __t.sleep(100);
    if (!/is not a letter of this machine/.test(h.querySelector('.pz-type-note').textContent)) out.push('1.4 no message for x');
    var h2 = hosts[1], b2 = h2.querySelector('.pz-word');
    __t.type(b2, 'ba'); await __t.sleep(1800);
    if (!/state 1/.test(h2.querySelector('.am-status').textContent)) out.push('1.5 ba: ' + h2.querySelector('.am-status').textContent);
    return out; })()`);
  out.forEach(fail);
  await open('s2-3', 1000);
  await evaluate(PAGE_LIB + ';1');
  out = await evaluate(`(async function () {
    var out = [], h = document.querySelector('[data-automaton]'), box = h.querySelector('.pz-word'), w = 'baaabaaab';
    for (var i = 1; i <= w.length; i++) { __t.type(box, w.slice(0, i)); await __t.sleep(40); }
    await __t.sleep(900);
    if (!/Synchronized|reset word/.test(h.querySelector('.am-status').textContent)) out.push('1.6: ' + h.querySelector('.am-status').textContent);
    __t.type(box, w.slice(0, 8)); await __t.sleep(100);
    if (!/2<\\/b> states|2 states/.test(h.querySelector('.am-status').innerHTML)) out.push('1.6 delete: ' + h.querySelector('.am-status').textContent);
    __t.btn(h, 'Start again').click();
    if (box.value !== '') out.push('1.6 Start again did not clear the box');
    return out; })()`);
  out.forEach(fail);
  /* Section 3.2: the figure only searches and plays; it has no letter buttons */
  await open('s6-2', 1000);
  await evaluate(PAGE_LIB + ';1');
  out = await evaluate(`(async function () {
    var out = [], h = document.querySelector('[data-automaton]');
    if (__t.vis(h.querySelector('.am-keys')) || __t.vis(__t.btn(h, 'Undo'))) out.push('3.2: letter buttons or Undo are visible');
    var sel = h.querySelector('select'); sel.value = '5'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await __t.sleep(200);
    h = document.querySelector('[data-automaton]');
    if (__t.vis(h.querySelector('.am-keys'))) out.push('3.2: letter buttons came back after a change of size');
    __t.btn(h, 'Find a shortest reset word').click();
    await __t.sleep(600);
    if (!/16/.test(h.querySelector('.am-solve-out').textContent)) out.push('3.2 search for 5 rooms: ' + h.querySelector('.am-solve-out').textContent.slice(0, 80));
    return out; })()`);
  out.forEach(fail);
  /* Section 3.1: the designer's workshop mounts from its placeholder, scores a design, unlocks the round
     building, plays the solver's answer in the puzzle engine, and fits at every width. The solver's run
     is kept under the id "workshop" in the stars; the puzzle room must not count it. */
  for (const width of [360, 400, 1000]) {
    await open('s6-1', width);
    await evaluate(PAGE_LIB + ';1');
    out = await evaluate(`(async function () {
      var out = [], h = document.querySelector('#view .workshop'), w = h && h.workshop;
      if (!w) return ['3.1: the workshop did not mount'];
      if (w.code() !== '3-120-002' || w.result().moves !== 3) out.push('3.1: start design ' + w.code() + ' scores ' + w.result().moves);
      if (!__t.vis(h.querySelector('.ws-board')) || !__t.vis(h.querySelector('.ws-share'))) out.push('3.1: record board or share code is missing');
      if (h.querySelectorAll('.ws-toolbox .pt-view').length !== 2) out.push('3.1: expected the choice of 2 or 3 buttons');
      w.set(1, 1, 1); w.set(1, 2, 0);
      if (w.result().moves !== 4 || w.result().word !== 'baab') out.push('3.1: the round building with three rooms scores ' + w.result().moves);
      if (!/4 for three rooms/.test(h.querySelector('.ws-line').textContent)) out.push('3.1: record line text: ' + h.querySelector('.ws-line').textContent);
      if (!__t.vis(__t.btn(h, 'The round building'))) out.push('3.1: the round building did not unlock');
      for (var i = 0; i < 7; i++) __t.btn(h, '+').click();
      if (w.design().n !== 10 || !__t.btn(h, '+').disabled) out.push('3.1: expected a limit of ten rooms');
      __t.btn(h, 'The round building').click();
      if (w.result().moves !== 81) out.push('3.1: ten rooms score ' + w.result().moves);
      w.load('3-120-200');
      w.watch();
      await __t.sleep(4200);
      if (w.watching() || !h.querySelector('.ws-solver .pz')) out.push('3.1: the solver did not play its answer in the puzzle engine');
      var W = window.innerWidth;
      if (document.documentElement.scrollWidth > W + 1) out.push('3.1: page is ' + document.documentElement.scrollWidth + ' px wide in a ' + W + ' px window');
      if (Puzzles.data.some(function (p) { return p.id === 'workshop'; })) out.push('3.1: "workshop" is listed as a puzzle');
      try { localStorage.removeItem('reset-word-workshop'); } catch (e) {}
      return out; })()`);
    out.forEach(fail);
  }
  console.log('figures of Sections 1.1 to 1.3 and 3.2 and the workshop of Section 3.1 checked');
}

async function routes() {
  for (const from of Object.keys(REDIRECTS)) {
    await open(from, 1000);
    const got = await evaluate(`({ hash: location.hash.slice(1), sec: document.querySelector('article.chapter') ? document.querySelector('article.chapter').getAttribute('data-section') : null })`);
    if (got.sec !== REDIRECTS[from]) fail('route ' + from + ' opened ' + got.sec + ', expected ' + REDIRECTS[from]);
    if (/^s/.test(from) && got.hash !== REDIRECTS[from]) fail('address of ' + from + ' not replaced: #' + got.hash);
  }
  /* a reader of the book as it was this morning: place in a merged section, stars earned */
  await open('contents', 1000);
  await evaluate(`(function () { localStorage.clear();
    localStorage.setItem('reset-word-ids', 'curriculum');
    localStorage.setItem('reset-word-place', 's2-2');
    localStorage.setItem('reset-word-seen', JSON.stringify(['sp-1', 's0-2', 's1-1', 's2-2', 's5-5']));
    localStorage.setItem('reset-word-stars', JSON.stringify({ 'belt-gate': 3, 'hamster-1': 2, 'belt-kick': 1, 'round-6': 3, 'workshop': 3 })); })()`);   /* "workshop" is the solver's run of Section 3.1: the total below must stay 9 of 96 */
  await open('contents', 1000);
  const got = await evaluate(`({ place: localStorage.getItem('reset-word-place'), seen: JSON.parse(localStorage.getItem('reset-word-seen')),
    stars: ['belt-gate', 'hamster-1', 'belt-kick', 'round-6'].map(function (id) { return Puzzles.starsOf(id); }).join(','),
    cont: (document.querySelector('a.start') || {}).textContent, ticks: document.querySelectorAll('.contents .sections li.seen, .contents .sections li.here').length,
    room: (document.querySelector('a.start.alt') || {}).textContent })`);
  if (got.place !== 's2-1') fail('saved place s2-2 became ' + got.place);
  ['sp-1', 's0-1', 's1-2', 's2-1', 's5-5'].forEach(r => { if (got.seen.indexOf(r) < 0) fail('read section lost: ' + r); });
  if (got.stars !== '3,2,1,3') fail('stars lost: ' + got.stars);
  if (!/1\.2 Words/.test(got.cont)) fail('contents does not offer to continue at 1.2 Words: ' + got.cont);
  if (got.ticks !== 5) fail('contents marks ' + got.ticks + ' sections as read, expected 5');
  if (!/9 of 105 stars/.test(got.room)) fail('star total: ' + got.room);
  /* the room offers typing to this reader, who had opened a section on words */
  await evaluate(`(function () { localStorage.clear(); })()`);
  console.log('routes: ' + Object.keys(REDIRECTS).length + ' redirects, saved place, read sections and stars checked');
}

(async function main() {
  const target = await (await fetch(DEBUG + '/json/new?about:blank', { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(where + ': ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(where + ': console.error ' + m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) errors.push(where + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  if (run('layout')) await layout();
  if (run('panels')) await panels();
  if (run('sidebar')) await sidebar();
  if (run('puzzles')) await puzzles();
  if (run('figures')) await figures();
  if (run('routes')) await routes();
  errors.forEach(e => console.log('SCRIPT ERROR ' + e));
  console.log(fails.length + ' failures, ' + errors.length + ' script errors');
  await fetch(DEBUG + '/json/close/' + target.id);
  process.exit(fails.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
