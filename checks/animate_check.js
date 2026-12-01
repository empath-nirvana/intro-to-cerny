/* Browser check of the animation of state changes, driven over the Chrome DevTools protocol (no packages needed).
 *
 * Start a server on the folder explainer and a headless Chrome first:
 *   python3 -m http.server 8791 --bind 127.0.0.1 --directory explainer
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
 *       --remote-debugging-port=9361 --user-data-dir=<empty dir> about:blank
 * Then:  node explainer/checks/animate_check.js [modes] [rapid] [figures] [layout] [speed] [frames]
 *        (other ports: ANIMATE_BASE=http://127.0.0.1:8791 ANIMATE_DEBUG=http://127.0.0.1:9361)
 *
 * The page under test is explainer/animate-test.html. It mounts all 32 puzzles, or the figures of the
 * chapters, with css/animate.css linked. The part that runs inside the page is animate_page.js.
 *
 * modes    every puzzle, in every input mode (buttons only, typed word only, the reader's choice of the two),
 *          with animation on, switched off, and with prefers-reduced-motion. After every move the picture,
 *          the dots, the Sets view (chips, map of sets, pairs) and the counter must show the state of the
 *          game, and the game must agree with a plain model. The end result (state, status, stars, trail,
 *          token positions) must be the same in all three animation modes. Also: Show me and a pasted word
 *          are played step by step and can be skipped; Show me gives no stars; the switch
 *          Animation on / off and Speed is stored and shared.
 * rapid    18 quick actions in every puzzle (keys, Undo, the three drawings, the two views) with 0 to 150 ms
 *          between them: the game never differs from the model, a new press finishes the move being shown,
 *          and when things come to rest the display is the game state, with nothing left over. Light and dark.
 * figures  the automaton, belt, NFA, product, landscape and lock figures of the chapters: the same presses
 *          give the same result with animation on, off and reduced, also when pressed quickly
 * layout   no sideways overflow at 360, 400 and 1000 px, at rest and while every puzzle on the page is moving;
 *          and the same in the book itself (index.html with the stylesheet added by the check)
 * speed    frame times while a 9-room puzzle animates in the Sets view, on a 360 px phone with the processor
 *          slowed four times
 * frames   screen captures of key moments, slowed down, written to checks/animate-frames/
 * Script errors and console errors are collected throughout. Exit code 1 if anything fails. */
'use strict';
const fs = require('fs'), path = require('path');
const BASE = process.env.ANIMATE_BASE || 'http://127.0.0.1:8791', DEBUG = process.env.ANIMATE_DEBUG || 'http://127.0.0.1:9361';
const PAGE = BASE + '/animate-test.html', BOOK = BASE + '/site/index.html';
const PUZZLES = require(path.join(__dirname, '..', 'site', 'js', 'puzzles-data.js'));
const LIB = fs.readFileSync(path.join(__dirname, 'animate_page.js'), 'utf8');
const FRAMES = path.join(__dirname, 'animate-frames');
const want = process.argv.slice(2);
const run = name => !want.length || want.includes(name);

let ws, nextId = 1; const pending = new Map(); const errors = []; const fails = [];
let where = '';
function send(method, params) {
  return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function fail(msg) { fails.push(where + ': ' + msg); console.log('FAIL ' + where + ': ' + msg); }

/* anim: 'on' | 'off' | 'reduced'; opts: { width, fast, dark, query } */
async function open(anim, opts) {
  opts = opts || {};
  const width = opts.width || 1000;
  where = (opts.query || 'puzzles') + ' [' + anim + (opts.fast ? ', fast' : '') + (opts.dark ? ', dark' : '') + ', ' + width + ' px]';
  await send('Emulation.setDeviceMetricsOverride', { width, height: opts.height || 900, deviceScaleFactor: opts.scale || 1, mobile: width < 600 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: anim === 'reduced' ? 'reduce' : 'no-preference' },
    { name: 'prefers-color-scheme', value: opts.dark ? 'dark' : 'light' }] });
  await send('Page.navigate', { url: BASE + '/checks/animate_page.js' });   /* same origin, to set the stored choices before the page loads */
  for (let i = 0; i < 50; i++) { await sleep(60); if (await evaluate(`location.href.indexOf('animate_page.js') > 0 && document.readyState === 'complete'`)) break; }
  await evaluate(`(function () { localStorage.clear(); localStorage.setItem('reset-word-anim', ${JSON.stringify(anim === 'off' ? 'off' : 'on')});
    localStorage.setItem('reset-word-anim-speed', ${JSON.stringify(opts.fast ? 'fast' : 'normal')}); })()`);
  await send('Page.navigate', { url: PAGE + '?' + (opts.query || 'input=choice') });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    if (await evaluate(`!!(window.TEST && window.TEST.ready)`)) { await evaluate(LIB + ';1'); await sleep(200); return; }
  }
  throw new Error('test page did not load: ' + where);
}

const IDS = PUZZLES.map(p => p.id);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function modes() {
  const sigs = {};   /* input mode -> puzzle -> animation mode -> signature */
  let runs = 0;
  for (const anim of ['off', 'reduced', 'on']) {
    for (const input of ['buttons', 'type', 'choice']) {
      /* animation on: normal speed where there are buttons only, fast elsewhere, to keep the check short */
      const fast = anim === 'on' && input !== 'buttons';
      const gap = anim !== 'on' ? 25 : fast ? 275 : 485;
      await open(anim, { query: 'input=' + input, fast });
      for (const id of IDS) {
        const p = PUZZLES.find(x => x.id === id), short = !p.impossible && p.par <= 4;
        const res = await evaluate(`(async function () {
          var out = [], sig = {}, r;
          out = out.concat(await __a.showMe(${JSON.stringify(id)}, ${anim === 'on' ? (fast ? 475 : 950) : 500}, ${short && input === 'buttons'}));
          ${input === 'choice' ? `__a.btn(TEST.host[${JSON.stringify(id)}].querySelector('.pz-inputs'), 'Buttons').click();` : ''}
          ${input !== 'type' ? `r = await __a.play(${JSON.stringify(id)}, 'buttons', ${gap}); out = out.concat(r.out); sig.buttons = r.sig;` : ''}
          ${input === 'choice' ? `__a.btn(TEST.host[${JSON.stringify(id)}].querySelector('.pz-inputs'), 'Type a word').click();` : ''}
          ${input !== 'buttons' ? `r = await __a.play(${JSON.stringify(id)}, 'typed', ${gap}); out = out.concat(r.out); sig.typed = r.sig;
            out = out.concat(await __a.paste(${JSON.stringify(id)}, ${anim === 'on' ? (fast ? 300 : 600) : 250}, ${short && input === 'type'}));` : ''}
          return { out: out, sig: sig };
        })()`);
        res.out.forEach(m => fail(id + ': ' + m));
        ((sigs[input] = sigs[input] || {})[id] = sigs[input][id] || {})[anim] = res.sig;
        runs++;
      }
    }
    console.log('modes: animation ' + anim + ': ' + runs + ' puzzle runs so far');
  }
  /* the switch Animation on / off and Speed, from a fresh page */
  for (const anim of ['on', 'reduced']) {
    await open(anim, { query: 'input=choice' });
    (await evaluate(`__a.toggles('corridor-4')`)).forEach(m => fail('switch: ' + m));
  }
  console.log('modes: the switch Animation on / off and Speed is stored and shared, also with reduced motion');
  where = 'modes';
  let compared = 0;
  for (const input of Object.keys(sigs)) for (const id of IDS) {
    const s = sigs[input][id];
    for (const kind of Object.keys(s.off)) {
      compared++;
      for (const anim of ['on', 'reduced']) {
        if (!same(s[anim][kind], s.off[kind])) fail(id + ' (' + input + ', ' + kind + '): result with animation ' + anim + ' differs from no animation:\n    ' +
          JSON.stringify(s[anim][kind]) + '\n    ' + JSON.stringify(s.off[kind]));
      }
    }
  }
  console.log('modes: ' + compared + ' end results equal with animation on, off and reduced');
}

async function rapid() {
  const sigs = {};
  for (const mode of [['off', false], ['reduced', false], ['on', false], ['on', true]]) {
    const key = mode[0] + (mode[1] ? '-dark' : '');
    await open(mode[0], { dark: mode[1] });
    for (let i = 0; i < IDS.length; i++) {
      const res = await evaluate(`__a.rapid(${JSON.stringify(IDS[i])}, ${1000 + 77 * i}, ${mode[0] !== 'on'})`);
      res.out.forEach(m => fail(IDS[i] + ': ' + m));
      (sigs[IDS[i]] = sigs[IDS[i]] || {})[key] = res.sig;
    }
    console.log('rapid: animation ' + key + ': ' + IDS.length + ' puzzles');
  }
  where = 'rapid';
  for (const id of IDS) for (const k of ['reduced', 'on', 'on-dark']) {
    if (!same(sigs[id][k], sigs[id].off)) fail(id + ': after rapid presses, animation ' + k + ' differs from no animation:\n    ' + JSON.stringify(sigs[id][k]) + '\n    ' + JSON.stringify(sigs[id].off));
  }
  console.log('rapid: end results equal with animation on (light and dark), off and reduced');
}

async function figures() {
  const sigs = {};
  for (const mode of [['off', 25], ['reduced', 25], ['on', 290], ['on', 20]]) {
    await open(mode[0], { query: 'figs=1', fast: true });
    where += mode[1] === 20 ? ' quick presses' : '';
    const res = await evaluate(`__a.figures(${mode[1]})`);
    res.out.forEach(fail);
    if (res.toggles < 10) fail('only ' + res.toggles + ' figures carry the animation switch');
    await sleep(900);
    const rest = await evaluate(`(function () { return Array.prototype.map.call(document.querySelectorAll('#stage [data-mounted]'), function (h) { return h.querySelectorAll('.an-walker, .an-wait').length; }).reduce(function (a, b) { return a + b; }, 0); })()`);
    if (rest) fail(rest + ' leftovers in the figures');
    sigs[mode[0] + mode[1]] = res.sigs;
    console.log('figures: animation ' + mode[0] + (mode[1] === 20 ? ', quick presses' : '') + ': ' + res.n + ' figures');
  }
  where = 'figures';
  const ref = sigs.off25;
  /* quick presses are compared after everything has come to rest, so only where the figure does not depend on timing */
  for (const k of ['reduced25', 'on290']) ref.forEach((s, i) => { if (s !== sigs[k][i]) fail('figure ' + i + ': ' + k + ' differs from no animation:\n    ' + sigs[k][i] + '\n    ' + s); });
  console.log('figures: ' + ref.filter(s => !/random/.test(s)).length + ' figures give the same result with animation on, off and reduced');
}

async function layout() {
  for (const width of [360, 400, 1000]) {
    for (const input of ['choice', 'type']) {
      await open('on', { width, query: 'input=' + input });
      const rest = await evaluate(`__a.overflow()`);
      const moving = input === 'choice' ? await evaluate(`__a.overflowMoving()`) : [];
      [rest].concat(moving).forEach((r, i) => {
        if (r.sw > r.w + 1) fail((i ? 'while moving: ' : '') + 'page is ' + r.sw + ' px wide in a ' + r.w + ' px window');
        if (r.wide.length) fail((i ? 'while moving: ' : '') + 'elements stick out: ' + r.wide.join('; '));
      });
    }
    await open('on', { width, query: 'figs=1' });
    const f = await evaluate(`__a.overflow()`);
    if (f.sw > f.w + 1 || f.wide.length) fail('figures: page is ' + f.sw + ' px wide; ' + f.wide.join('; '));
    /* the book itself, with the stylesheet that index.html will link */
    for (const route of ['sp-1', 'sp-3', 's2-3', 's5-2', 's6-1', 'puzzles']) {
      where = 'book #' + route + ' [' + width + ' px]';
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: BOOK + '#' + route });
      let ready = false;
      for (let i = 0; i < 100 && !ready; i++) {
        await sleep(100);
        ready = await evaluate(`!!(window.Puzzles && document.querySelector('#view') && !document.querySelector('#view .loading') && document.querySelector('#view .section'))`);
      }
      if (!ready) { fail('section did not load'); continue; }
      const r = await evaluate(`(async function () {
        if (!document.querySelector('link[href$="animate.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/animate.css'; document.head.appendChild(l); }
        if (location.hash === '#puzzles') { var b = document.querySelector('.pz-item button'); if (b) b.click(); }
        await new Promise(function (r) { setTimeout(r, 400); });
        ${LIB};
        var keys = document.querySelectorAll('#view .am-keys .am-key'), pressed = 0;
        for (var i = 0; i < keys.length; i++) if (__a.vis(keys[i]) && !keys[i].disabled) { keys[i].click(); pressed++; }
        var a = __a.overflow();
        await __a.sleep(200);
        var b2 = __a.overflow();
        await __a.sleep(700);
        return { a: a, b: b2, c: __a.overflow(), pressed: pressed, toggles: document.querySelectorAll('#view .an-toggle').length };
      })()`);
      [r.a, r.b, r.c].forEach(o => { if (o.sw > o.w + 1 || o.wide.length) fail('page is ' + o.sw + ' px wide in a ' + o.w + ' px window; ' + o.wide.join('; ')); });
      if (!r.toggles) fail('no animation switch in this section');
    }
    console.log('layout ' + width + ' px: test pages and 6 sections of the book, at rest and moving');
  }
}

async function speed() {
  await open('on', { width: 360, query: 'input=buttons&only=tilt-walls' });
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const r = await evaluate(`__a.frames('tilt-walls', 10)`);
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('speed: 9-room puzzle, Sets view, 360 px, processor slowed 4 times: ' + r.frames + ' frames, median ' + r.median.toFixed(1) +
    ' ms, 95th percentile ' + r.p95.toFixed(1) + ' ms, worst ' + r.worst.toFixed(1) + ' ms, ' + r.over33 + ' frames over 34 ms');
  if (r.median > 18) fail('median frame time ' + r.median.toFixed(1) + ' ms');
  if (r.p95 > 34) fail('95th percentile of the frame time is ' + r.p95.toFixed(1) + ' ms');
}

/* A move is slowed to about 3 seconds and photographed at even steps. */
async function frames() {
  fs.mkdirSync(FRAMES, { recursive: true });
  const SHOTS = [
    { name: 'merge-picture', id: 'corridor-4', rep: 'Picture', keys: ['Left'], note: 'Corridor, picture: Left. The robot in room 1 bumps the wall; the robots of rooms 1 and 2 merge (badge 2→1).' },
    { name: 'merge-dots', id: 'corridor-4', rep: 'Dots and arrows', keys: ['Left'], note: 'Corridor, dots and arrows: the tokens follow the blue arrows; the dot with a loop stays.' },
    { name: 'sets-morph', id: 'train-5', rep: 'Sets', keys: ['Express'], note: 'Train, Sets view: the chips fly to the stations where the train stops, and the ring walks down the map of sets.' },
    { name: 'tube-dark', id: 'hamster-1', rep: 'Picture', keys: ['Blue bell'], dark: true, note: 'Hamster, dark mode: every hamster runs through its blue tube.' },
    { name: 'chute', id: 'round-4', rep: 'Picture', keys: ['Walk', 'Chute'], note: 'Round building: the second move is Chute. The robot of room 3 slides down the chute and merges with the robot of room 0.' },
    { name: 'belt', id: 'belt-gate', rep: 'Picture', keys: ['Gate'], note: 'Belt: Gate drags the pegs that stick out sideways round to the back.' },
    { name: 'frog', id: 'frog-ring-5', rep: 'Picture', keys: ['Snake'], note: 'Frog: the frogs on pads 1 and 2 leap to pad 3.' }
  ];
  let html = '<!DOCTYPE html><meta charset="utf-8"><title>Animation frames</title><style>body{font-family:system-ui;margin:1.5rem;max-width:1200px}img{width:260px;border:1px solid #ccc;margin:2px}h2{font-size:1rem;margin-top:2rem}</style>\n' +
    '<h1>Frames of the puzzle animations</h1><p>Written by checks/animate_check.js frames. Each row is one move, slowed down, in 8 pictures from start to end.</p>\n';
  for (const shot of SHOTS) {
    await open('on', { width: 440, height: 1300, scale: 2, dark: !!shot.dark, query: 'input=buttons&only=' + shot.id });
    const clip = await evaluate(`(async function () {
      var host = TEST.host[${JSON.stringify(shot.id)}];
      __a.rep(host, ${JSON.stringify(shot.rep)});
      var keys = ${JSON.stringify(shot.keys)};
      for (var i = 0; i < keys.length - 1; i++) { __a.btn(host, keys[i]).click(); await __a.sleep(700); }
      var stage = host.querySelector('.am-stage');
      stage.scrollIntoView({ block: 'start' });
      await __a.sleep(500);
      Automata.anim.speed = function () { return 0.14; };
      var r = stage.getBoundingClientRect();
      return { x: Math.max(0, r.left + window.scrollX - 6), y: Math.max(0, r.top + window.scrollY - 6), width: r.width + 12, height: Math.min(r.height + 12, 760) };
    })()`);
    await evaluate(`__a.btn(TEST.host[${JSON.stringify(shot.id)}], ${JSON.stringify(shot.keys[shot.keys.length - 1])}).click()`);
    const t0 = Date.now();
    html += '<h2>' + shot.name + '</h2><p>' + shot.note + '</p><div>';
    for (let i = 0; i < 8; i++) {
      const due = t0 + 120 + i * 480;   /* the move lasts 3 s; the last pictures show the merge */
      if (Date.now() < due) await sleep(due - Date.now());
      const png = await send('Page.captureScreenshot', { format: 'png', clip: Object.assign({ scale: 1 }, clip) });
      const file = shot.name + '-' + (i + 1) + '.png';
      fs.writeFileSync(path.join(FRAMES, file), Buffer.from(png.data, 'base64'));
      html += '<img src="' + file + '" alt="' + shot.name + ', picture ' + (i + 1) + '">';
    }
    html += '</div>\n';
    console.log('frames: ' + shot.name + ' (8 pictures)');
  }
  fs.writeFileSync(path.join(FRAMES, 'index.html'), html);
}

(async function main() {
  const tab = await (await fetch(DEBUG + '/json/new?about:blank', { method: 'PUT' })).json();
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(where + ': ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(where + ': console: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  ws.onclose = () => { console.log('FAIL the browser closed the connection at ' + where); process.exit(1); };
  await send('Page.enable');
  await send('Runtime.enable');
  try {
    if (run('modes')) await modes();
    if (run('rapid')) await rapid();
    if (run('figures')) await figures();
    if (run('layout')) await layout();
    if (run('speed')) await speed();
    if (run('frames')) await frames();
  } catch (e) {
    fails.push('check stopped: ' + e.message);
    console.log('FAIL check stopped at ' + where + ': ' + e.message);
  }
  errors.forEach(e => console.log('SCRIPT ERROR ' + e));
  console.log(fails.length + ' failures, ' + errors.length + ' script errors');
  ws.onclose = null;
  try { await fetch(DEBUG + '/json/close/' + tab.id); } catch (e) { /* ignore */ }
  ws.close();
  process.exit(fails.length || errors.length ? 1 : 0);
})();
