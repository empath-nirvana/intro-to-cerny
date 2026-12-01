/* Browser check of the designer's workshop on explainer/workshop-test.html, over the Chrome DevTools
 * protocol (no packages needed).
 *
 * Start a server and a headless Chrome first:
 *   python3 -m http.server 8771 --directory explainer
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
 *       --remote-debugging-port=9341 --user-data-dir=<empty dir> about:blank
 * Then:  node explainer/checks/workshop_browser_check.js
 *
 * At 360, 400 and 1000 px, in light and in dark mode: the four workshops mount; nothing overflows
 * sideways in any state; a design is built by real taps on the rooms and scores 9; the round
 * building unlocks; the solver's answer is played in the puzzle engine (All possibilities, with the
 * switch Picture / Dots and arrows / Sets); a design that cannot be solved shows a pair of rooms;
 * ten rooms and three buttons fit; the table editor, the share code and the record board work, and
 * the record survives a reload. Script errors and console errors are collected throughout.
 * Exit code 1 if anything fails. */
'use strict';
const BASE = 'http://127.0.0.1:8771/workshop-test.html', DEBUG = 'http://127.0.0.1:9341';
let ws, nextId = 1; const pending = new Map(); const errors = []; let fails = 0, where = '';
function send(method, params) {
  return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
}
async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL ' + where + ': ' + msg); } };

async function open(width, theme, keep) {
  where = width + ' px ' + theme;
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.navigate', { url: BASE });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    if (await ev(`document.readyState === 'complete' && !!window.Workshop && document.querySelectorAll('.workshop[data-mounted]').length === 4`)) break;
    if (i === 99) throw new Error('the test page did not load');
  }
  if (!keep) {
    await ev(`localStorage.clear()`);
    await send('Page.navigate', { url: BASE });
    await sleep(500);
  }
  await ev(`document.documentElement.setAttribute('data-theme', '${theme}')`);
  await ev(PAGE_LIB);
}

const PAGE_LIB = `
window.__t = {
  btn: function (host, text) { return Array.prototype.filter.call(document.querySelector(host).querySelectorAll('button'), function (b) { return b.textContent.trim() === text; })[0]; },
  click: function (host, text) { var b = this.btn(host, text); if (!b) throw new Error('no button ' + text + ' in ' + host); b.click(); },
  shown: function (e) { return !!e && !e.hidden && e.getClientRects().length > 0; },
  room: function (host, i) {
    var c = document.querySelector(host + ' .ws-svg [data-i="' + i + '"]'); c.scrollIntoView({ block: 'center' });
    var r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width };
  },
  overflow: function () {
    var w = document.documentElement.clientWidth, wide = [];
    Array.prototype.forEach.call(document.querySelectorAll('.ws, .ws *'), function (e) {
      if (!e.getClientRects().length || (e.closest('.am-table-wrap, .pz-pairs, .ws-word, svg') && !e.matches('.am-table-wrap, .pz-pairs, .ws-word, svg'))) return;
      var r = e.getBoundingClientRect();
      if (r.right > w + 1 || r.left < -1) wide.push(e.tagName + '.' + (e.getAttribute('class') || '') + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    });
    return { sw: document.documentElement.scrollWidth, w: w, wide: wide.slice(0, 4) };
  },
  text: function (sel) { var e = document.querySelector(sel); return e ? e.textContent : ''; }
};`;

async function noOverflow(state) {
  const o = await ev(`__t.overflow()`);
  ok(o.sw <= o.w && !o.wide.length, `sideways overflow (${state}): page ${o.sw} of ${o.w}; ${o.wide.join(' | ')}`);
}
async function tap(host, i) {
  const p = await ev(`__t.room('${host}', ${i})`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
  await sleep(30);
  return p;
}

async function runAt(width, theme) {
  await open(width, theme);
  const bg = await ev(`getComputedStyle(document.querySelector('#full')).backgroundColor`);
  ok(theme === 'dark' ? bg === 'rgb(25, 33, 42)' : bg === 'rgb(251, 252, 250)', 'panel colour ' + bg);
  await noOverflow('start');

  /* the start: four rooms, every arrow stays put, so the design does not count */
  ok(await ev(`document.querySelector('#full').workshop.code()`) === '4-0123-0123', 'start design');
  ok(/can never be sure/.test(await ev(`__t.text('#full .ws-verdict')`)) && /doesn’t count/.test(await ev(`__t.text('#full .ws-verdict')`)), 'the kind message for a design that cannot be solved');
  ok(await ev(`!__t.shown(__t.btn('#full', 'The round building')) && __t.shown(document.querySelector('#full .ws-lock'))`), 'the round building is hidden at first');
  await ev(`__t.click('#full', 'Why can it not be solved?')`);
  ok(await ev(`document.querySelectorAll('#full .ws-ring.stuck').length`) === 2 && /pair test/.test(await ev(`__t.text('#full .ws-verdict')`)), 'the pair test with two ringed rooms');
  await ev(`__t.click('#full', 'Try it with two robots')`);
  ok(await ev(`document.querySelectorAll('#full .ws-solver .am-token').length`) === 2, 'the figure with two robots');
  await noOverflow('pair test');

  /* build the round building with four rooms by tapping rooms */
  let size = 0;
  for (const [from, to] of [[0, 1], [1, 2], [2, 3]]) { size = (await tap('#full', from)).size; await tap('#full', to); }
  ok(size >= 24, 'a room is ' + Math.round(size) + ' px wide: too small to tap');
  await tap('#full', 3);
  ok(await ev(`document.querySelectorAll('#full .ws-ring.sel').length`) === 1 && /Button A, room 3/.test(await ev(`__t.text('#full .ws-hint')`)), 'the first tap selects a room');
  await tap('#full', 0);
  await ev(`document.querySelector('#full .ws-pick [data-k="1"]').click()`);
  await tap('#full', 3); await tap('#full', 0);
  ok(await ev(`document.querySelector('#full').workshop.code()`) === '4-1230-0120', 'design after the taps: ' + await ev(`document.querySelector('#full').workshop.code()`));
  const v = await ev(`__t.text('#full .ws-verdict')`);
  ok(/The solver needs 9 moves\./.test(v) && /9 for four rooms\. No design with this many rooms and buttons does better: computers have checked them all\./.test(v), 'verdict: ' + v);
  ok(await ev(`document.querySelectorAll('#full .ws-word .ws-chip').length`) === 9, 'the word in button names');
  ok(await ev(`__t.shown(__t.btn('#full', 'The round building'))`), 'the round building unlocks after the first working design');
  ok(/4\s*9 ★\s*9/.test(await ev(`__t.text('#full .ws-board tr.here')`)), 'record board: ' + await ev(`__t.text('#full .ws-board tr.here')`));
  ok(await ev(`document.querySelector('#full .ws-code').value`) === '4-1230-0120', 'share code shown');
  await noOverflow('record reached');

  /* the solver at work, in the puzzle engine */
  await ev(`__t.click('#full', 'Watch the solver')`);
  await sleep(400);
  ok(await ev(`!!__t.btn('#full .ws-solver', 'Picture') && !!__t.btn('#full .ws-solver', 'Dots and arrows') && !!__t.btn('#full .ws-solver', 'Sets')`), 'the switch Picture / Dots and arrows / Sets');
  ok(await ev(`__t.btn('#full .ws-solver', 'All possibilities').getAttribute('aria-pressed')`) === 'true', 'the view All possibilities');
  ok(await ev(`!__t.shown(__t.btn('#full .ws-solver', 'Hint'))`), 'no Hint button in the workshop');
  await noOverflow('solver, dots and arrows');
  await sleep(1500);
  const mid = await ev(`document.querySelector('#full').workshop.solverState()`);
  ok(mid && mid.moves >= 1 && mid.moves < 9, 'the solver plays step by step: ' + JSON.stringify(mid));
  await ev(`__t.click('#full .ws-solver', 'Sets')`);
  await noOverflow('solver, sets');
  await ev(`__t.click('#full .ws-solver', 'Picture')`);
  for (let i = 0; i < 80 && await ev(`document.querySelector('#full').workshop.watching()`); i++) await sleep(100);
  await sleep(300);
  const end = await ev(`document.querySelector('#full').workshop.solverState()`);
  ok(end && end.moves === 9 && (end.mask & (end.mask - 1)) === 0, 'the solver ends with one room after 9 moves: ' + JSON.stringify(end));
  ok(/Solved in 9 moves/.test(await ev(`__t.text('#full .ws-solver .am-status')`)), 'status of the solver: ' + await ev(`__t.text('#full .ws-solver .am-status')`));
  await noOverflow('solver, picture, done');

  /* ten rooms, three buttons, the round building, the table */
  await ev(`for (var i = 0; i < 8; i++) __t.btn('#full', '+').click(); __t.btn('#full', '3 buttons') || 0; document.querySelector('#full [aria-label="3 buttons"]').click()`);
  ok(await ev(`__t.btn('#full', '+').disabled && __t.text('#full .ws-n')`) === '10', 'ten rooms at most');
  ok(await ev(`!document.querySelector('#full .ws-solver').children.length`), 'a change of the design removes the solver');
  await ev(`__t.click('#full', 'The round building')`);
  const big = await ev(`__t.text('#full .ws-verdict')`);
  ok(/needs 81 moves/.test(big) && /81 for ten rooms\. This is the record line/.test(big), 'ten rooms: ' + big);
  ok(await ev(`!/81/.test(__t.text('#full .ws-board tr.here td'))`), 'the preset does not go on the record board');
  await ev(`document.querySelector('#full .ws-table').open = true`);
  ok(await ev(`document.querySelectorAll('#full .ws-table select').length`) === 30, 'table editor: 30 cells');
  await noOverflow('ten rooms, three buttons, table open');
  const t0 = Date.now();
  await ev(`__t.click('#full', 'Random')`);
  await noOverflow('random design with ten rooms');
  await ev(`__t.click('#full', 'Watch the solver')`);
  await sleep(300);
  await noOverflow('solver with ten rooms');
  await ev(`__t.click('#full .ws-solver', 'Sets')`);
  await noOverflow('solver with ten rooms, sets');
  await ev(`document.querySelector('#full').workshop.stop()`);
  const ms = await ev(`(function () { var d = Workshop.round(10, 3), t = performance.now(); for (var i = 0; i < 50; i++) Workshop.solve(d); return (performance.now() - t) / 50; })()`);
  ok(ms < 20, 'one search with ten rooms took ' + ms.toFixed(2) + ' ms');
  runAt.ms = Math.max(runAt.ms || 0, ms);

  /* share codes */
  await ev(`(function () { var f = document.querySelector('#full form.ws-share-row'); f.querySelector('input').value = '4-1234-0120'; f.querySelector('button').click(); })()`);
  ok(/names a room that is not there/.test(await ev(`__t.text('#full .ws-share-note')`)) && await ev(`__t.text('#full .ws-n')`) === '10', 'a bad code is refused');
  await ev(`(function () { var f = document.querySelector('#full form.ws-share-row'); f.querySelector('input').value = ' 5-12340-01230 '; f.querySelector('button').click(); })()`);
  ok(/needs 16 moves/.test(await ev(`__t.text('#full .ws-verdict')`)) && await ev(`__t.text('#full .ws-n')`) === '5', 'a friend’s code is loaded');
  await noOverflow('code loaded');

  /* the small workshop: fixed size, goal 4, edited through the table */
  ok(await ev(`!document.querySelector('#small .ws-n') && !document.querySelector('#small .ws-board') && !document.querySelector('#small .ws-share')`), 'small workshop: no size chooser, board or share code');
  await ev(`(function () { var s = document.querySelectorAll('#small .ws-table select'); [[0, 1], [2, 2], [4, 0], [5, 0]].forEach(function (c) { s[c[0]].value = c[1]; s[c[0]].dispatchEvent(new Event('change')); }); })()`);
  const sm = await ev(`__t.text('#small .ws-verdict')`);
  ok(await ev(`document.querySelector('#small').workshop.code()`) === '3-120-010' && /needs 4 moves/.test(sm) && /computers have checked them all/.test(sm), 'small workshop after table edits: ' + sm);
  ok(/needs 16 moves/.test(await ev(`__t.text('#coded .ws-verdict')`)) && await ev(`__t.shown(__t.btn('#coded', 'The round building'))`), 'workshop opened on a code');
  await noOverflow('small workshop solved');

  /* the challenge: get down to two rooms */
  const kv = () => ev(`__t.text('#kari .ws-verdict')`);
  ok(/needs 12 moves to get down to two rooms/.test(await kv()) && /The famous guess allows 16 for losing four rooms/.test(await kv()), 'challenge at the start: ' + await kv());
  ok(await ev(`document.querySelector('#kari').workshop.target()`) === 2 && await ev(`document.querySelectorAll('#kari .ws-hints li').length`) === 0, 'challenge: goal 2, no hint shown');
  await ev(`__t.click('#kari', 'Hint')`);
  ok(await ev(`document.querySelectorAll('#kari .ws-hints li').length`) === 1 && /only shuffle/.test(await ev(`__t.text('#kari .ws-hints')`)), 'first hint');
  await ev(`(function () { var b = document.querySelector('#kari .ws-help button'); b.click(); b.click(); b.click(); b.click(); })()`);
  ok(await ev(`document.querySelectorAll('#kari .ws-hints li').length`) === 4 && await ev(`document.querySelector('#kari .ws-help button').disabled`), 'four hints, one at a time, then no more');
  await noOverflow('challenge with hints');
  await ev(`__t.click('#kari', 'Show me')`);
  ok(/needs 17 moves to get down to two rooms/.test(await kv()) && /This is Kari’s puzzle\./.test(await kv()) && await ev(`document.querySelector('#kari .ws-verdict').classList.contains('is-kari')`), 'Show me: ' + await kv());
  ok(await ev(`document.querySelector('#kari').workshop.standing()`) === 'kari' && !await ev(`!!document.querySelector('#kari .ws-report')`), 'Show me: Kari, no report link');
  await noOverflow('challenge, Kari shown');
  /* the reader builds it: a copy with the rooms renamed, set arrow by arrow */
  await ev(`(function () { var w = document.querySelector('#kari').workshop; __t.click('#kari', 'Start from scratch');
    var p = [3, 5, 0, 4, 1, 2], a = [], b = []; [1, 2, 0, 5, 3, 4].forEach(function (to, i) { a[p[i]] = p[to]; }); [0, 1, 3, 2, 2, 5].forEach(function (to, i) { b[p[i]] = p[to]; }); a.forEach(function (to, i) { w.set(0, i, to); }); b.forEach(function (to, i) { w.set(1, i, to); }); })()`);
  ok(/needs 17 moves/.test(await kv()) && /You found Kari’s puzzle \(in disguise\)!/.test(await kv()), 'a renamed copy built by hand: ' + await kv());
  await ev(`(function () { var w = document.querySelector('#kari').workshop; [1, 2, 0, 5, 3, 4].forEach(function (to, i) { w.set(0, i, to); }); [0, 1, 3, 2, 2, 5].forEach(function (to, i) { w.set(1, i, to); }); })()`);
  ok(/You found Kari’s puzzle!/.test(await kv()), 'the same design built by hand: ' + await kv());
  /* the goal can be changed: one room is the full reset, with the record line */
  await ev(`document.querySelector('#kari [aria-label="Get down to one room fewer"]').click()`);
  ok(/needs 25 moves\./.test(await kv()) && /25 for six rooms/.test(await kv()) && await ev(`document.querySelector('#kari').workshop.target()`) === 1, 'goal one room: ' + await kv());
  await ev(`(function () { var m = document.querySelector('#kari [aria-label="Get down to one more room"]'); m.click(); m.click(); })()`);
  ok(/needs 9 moves to get down to three rooms/.test(await kv()) && /exactly what the famous guess allows/.test(await kv()), 'goal three rooms: ' + await kv());
  await ev(`document.querySelector('#kari [aria-label="Get down to one room fewer"]').click()`);
  /* more rooms: the two new rooms stay put, so it is still Kari, in disguise, for losing four */
  await ev(`(function () { var w = document.querySelector('#kari'); w.querySelector('[aria-label="One more room"]').click(); w.querySelector('[aria-label="One more room"]').click(); var m = w.querySelector('[aria-label="Get down to one more room"]'); m.click(); m.click(); })()`);
  ok(/needs 17 moves to get down to four rooms/.test(await kv()) && /Kari’s puzzle \(in disguise\)/.test(await kv()), 'Kari with two more rooms: ' + await kv());
  await ev(`__t.click('#kari', 'Watch the solver')`);
  await sleep(1500);
  ok(await ev(`__t.shown(document.querySelector('#kari .ws-solver'))`), 'challenge: the solver plays');
  await noOverflow('challenge, solver at work');
  await ev(`document.querySelector('#kari').workshop.stop()`);
  await ev(`__t.click('#kari', 'Start from scratch')`);
  ok(/can never get down to four rooms/.test(await kv()), 'challenge, a design that cannot do it: ' + await kv());
  await noOverflow('challenge, stuck');

  /* the record survives a reload and can be brought back */
  await open(width, theme, true);
  ok(/4\s*9 ★\s*9/.test(await ev(`__t.text('#full .ws-board tr.here')`)), 'record after reload: ' + await ev(`__t.text('#full .ws-board tr.here')`));
  ok(await ev(`__t.shown(__t.btn('#full', 'The round building'))`), 'the round building stays unlocked after reload');
  await ev(`document.querySelector('#full .ws-board tr.here .ws-back').click()`);
  ok(await ev(`document.querySelector('#full').workshop.code()`) === '4-1230-0120', 'Bring back restores the best design');
  await noOverflow('after reload');
  console.log(where + ': ok so far, ' + fails + ' failures');
}

(async () => {
  const target = await (await fetch(DEBUG + '/json/new?about:blank', { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(where + ': ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(where + ': console.error ' + m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) errors.push(where + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  try {
    for (const width of [360, 400, 1000]) for (const theme of ['light', 'dark']) await runAt(width, theme);
  } catch (e) { fails++; console.log('FAIL ' + where + ': ' + e.message); }
  errors.forEach(e => console.log('SCRIPT ERROR ' + e));
  console.log('one exact search with ten rooms and three buttons, in the browser: at most ' + (runAt.ms || 0).toFixed(2) + ' ms');
  console.log(fails + ' failures, ' + errors.length + ' script errors');
  await fetch(DEBUG + '/json/close/' + target.id);
  ws.close();
  process.exit(fails || errors.length ? 1 : 0);
})();
