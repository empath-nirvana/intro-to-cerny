/* The designer's workshop.
 *
 * The reader designs a puzzle: some rooms, two or three buttons, and one arrow out of every room
 * for every button. The computer is the perfect solver: a breadth-first search over sets of rooms
 * (Automata.shortestReset) finds the fewest moves after which the room is certain. The score of a
 * design is that number of moves. The record line for n rooms is (n − 1) × (n − 1).
 *
 * This file draws with the geometry of automata.js, searches with its breadth-first search, and
 * plays the solver's answer in the puzzle engine of puzzles.js (All possibilities, with the switch
 * Picture / Dots and arrows / Sets). It needs automata.js before it; puzzles.js is optional.
 *
 * Markup (either form):
 *   <div class="workshop" data-config='{"min": 3, "max": 8}'></div>
 *   <div class="workshop"><script type="application/json">{...}</script></div>
 * Then Workshop.mountAll(root). The file also mounts every placeholder that appears in the page
 * later, so a chapter loaded by book.js needs no extra call.
 *
 * Config fields (all optional):
 *   min, max     allowed numbers of rooms, within 3 to 10            default 3 and 10
 *   n            number of rooms at the start                          default 4 (inside the range)
 *   buttons      allowed numbers of buttons, from [2, 3]               default [2, 3]
 *   k            number of buttons at the start                        default the first allowed
 *   presets      shown, from ["scratch", "random", "round"]            default all three
 *   roundLocked  false: the round building is offered at once          default true (it unlocks
 *                after the reader's first working design)
 *   start        "scratch" | "random" | "round" | a share code         default "scratch"
 *   goal         a number of moves to reach, or "line"                 default "line" (the record line)
 *   target       the solver must get down to this many possible rooms  default 1 (be sure of the room)
 *                With target r > 1 the score is the fewest moves after which at most r rooms are
 *                possible, and the line is (n − r) × (n − r): "16 for losing four rooms".
 *   targetPick   true: the reader can change the target                default false
 *   hints        a list of hints, shown one at a time
 *   showMe       { "code": a share code, "note": text } loads a design on request
 *   title, intro text above the bench
 *   board, share, table   false hides the record board, the share code, the table editor
 *   store        false: nothing is kept in this browser
 *
 * Share code: the number of rooms, then one group of digits for each button; digit i of a group
 * is the room that the button leads to from room i. Example: 4-1230-0120.
 */
(function (root) {
  'use strict';

  var A = root.Automata || (typeof require === 'function' ? require('./automata.js') : null);
  var HARD_MIN = 3, HARD_MAX = 10;
  var KEYS = ['a', 'b', 'c'], NAMES = ['A', 'B', 'C'];
  var WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var STORE_KEY = 'reset-word-workshop';

  /* ------------------------------------------------------------------ core */

  /* The line for n rooms when the solver must get down to r rooms: lose n − r rooms in (n − r) × (n − r) moves. */
  function line(n, r) { r = r || 1; return (n - r) * (n - r); }

  function lettersOf(d) {
    var out = {};
    for (var k = 0; k < d.k; k++) out[KEYS[k]] = d.maps[k];
    return out;
  }

  function blank(n, k) {
    var maps = [];
    for (var b = 0; b < k; b++) { maps.push([]); for (var i = 0; i < n; i++) maps[b].push(i); }
    return { n: n, k: k, maps: maps };
  }

  function round(n, k) {
    var d = blank(n, k), c = A.cerny(n);
    d.maps[0] = c.a;
    d.maps[1] = c.b;
    return d;
  }

  /* A random design. It tries a few times to find one that can be solved. */
  function random(n, k, rng) {
    rng = rng || Math.random;
    var d = null;
    for (var t = 0; t < 40; t++) {
      d = blank(n, k);
      for (var b = 0; b < k; b++) for (var i = 0; i < n; i++) d.maps[b][i] = Math.floor(rng() * n) % n;
      if (solve(d).moves != null) break;
    }
    return d;
  }

  /* Change the size of a design and keep what fits: new rooms and new buttons stay put. */
  function resize(d, n, k) {
    var out = blank(n, k);
    for (var b = 0; b < Math.min(k, d.k); b++) for (var i = 0; i < Math.min(n, d.n); i++) {
      if (d.maps[b][i] < n) out.maps[b][i] = d.maps[b][i];
    }
    return out;
  }

  /* A pair of rooms that no word brings together, or null. */
  function stuckPair(d) {
    var L = lettersOf(d);
    for (var i = 0; i < d.n; i++) for (var j = i + 1; j < d.n; j++) {
      if (A.shortestReset(L, d.n, (1 << i) | (1 << j)).word == null) return [i, j];
    }
    return null;
  }

  /* The perfect solver for "get down to r rooms": the fewest moves after which at most r rooms are possible.
   * { moves, word, rooms } or { moves: null, least } where least is the smallest number of rooms it can reach. */
  function solveTo(d, r) {
    var n = d.n, full = (1 << n) - 1, size = 1 << n;
    var from = new Int32Array(size), by = new Int8Array(size), queue = new Int32Array(size), head = 0, tail = 0, least = n;
    for (var i = 0; i < size; i++) from[i] = -2;
    function count(S) { var c = 0; while (S) { S &= S - 1; c++; } return c; }
    function done(S) {
      var word = '', rooms = [], T = S;
      while (from[T] >= 0) { word = KEYS[by[T]] + word; T = from[T]; }
      for (var q = 0; q < n; q++) if (S >> q & 1) rooms.push(q);
      return { moves: word.length, word: word, rooms: rooms };
    }
    from[full] = -1; queue[tail++] = full;
    if (n <= r) return done(full);
    while (head < tail) {
      var S = queue[head++];
      for (var b = 0; b < d.k; b++) {
        var m = d.maps[b], T2 = 0;
        for (var q2 = 0; q2 < n; q2++) if (S >> q2 & 1) T2 |= 1 << m[q2];
        if (from[T2] !== -2) continue;
        from[T2] = S; by[T2] = b;
        var c = count(T2);
        if (c < least) least = c;
        if (c <= r) return done(T2);
        queue[tail++] = T2;
      }
    }
    return { moves: null, word: null, least: least };
  }

  /* Kari's puzzle: six rooms, button a shuffles them in two loops of three, button b swaps one room of
   * each loop and sends one more room into the swap. A design is Kari-like if six of its rooms carry
   * this puzzle (every button acts there as a, as b, or stays put; a and b both occur) and every button
   * only shuffles the other rooms among themselves. Returns the six rooms in Kari's order, or null. */
  var K6A = [1, 3, 5, 0, 2, 4], K6B = [0, 1, 2, 4, 3, 3];
  function kariLike(d) {
    var n = d.n, E, b, i;
    if (n < 6) return null;
    function closed(E) {
      for (var b = 0; b < d.k; b++) {
        var hit = 0, m = d.maps[b];
        for (var i = 0; i < n; i++) {
          var inE = E >> i & 1, to = E >> m[i] & 1;
          if (inE !== to) return false;
          if (!inE) { if (hit >> m[i] & 1) return false; hit |= 1 << m[i]; }
        }
      }
      return true;
    }
    function fits(e) {
      var hasA = false, hasB = false;
      for (var b = 0; b < d.k; b++) {
        var m = d.maps[b], isA = true, isB = true, isI = true;
        for (var i = 0; i < 6; i++) {
          if (m[e[i]] !== e[K6A[i]]) isA = false;
          if (m[e[i]] !== e[K6B[i]]) isB = false;
          if (m[e[i]] !== e[i]) isI = false;
        }
        if (!isA && !isB && !isI) return false;
        hasA = hasA || isA; hasB = hasB || isB;
      }
      return hasA && hasB;
    }
    function search(rooms, e, used) {
      if (e.length === 6) return fits(e) ? e.slice() : null;
      for (var j = 0; j < 6; j++) if (!(used >> j & 1)) {
        e.push(rooms[j]);
        var r = search(rooms, e, used | 1 << j);
        e.pop();
        if (r) return r;
      }
      return null;
    }
    for (E = 0; E < 1 << n; E++) {
      var rooms = [];
      for (i = 0; i < n; i++) if (E >> i & 1) rooms.push(i);
      if (rooms.length !== 6 || !closed(E)) continue;
      var e = search(rooms, [], 0);
      if (e) return e;
    }
    return null;
  }

  /* Where a score stands: 'stuck', 'below', 'line', 'kari' (above the line and Kari-like, possible only
   * when four rooms are lost) or 'new' (above the line and not Kari-like: nobody has seen such a design). */
  function standing(moves, L, lost, isKariLike) {
    if (moves == null) return 'stuck';
    if (moves < L) return 'below';
    if (moves === L) return 'line';
    return lost === 4 && isKariLike ? 'kari' : 'new';
  }
  function classify(d, r) {
    var sol = solve(d, r), L = line(d.n, r);
    return standing(sol.moves, L, d.n - (r || 1), sol.moves != null && sol.moves > L && d.n - (r || 1) === 4 && !!kariLike(d));
  }

  /* Sizes in which computers have tried every design (Kisielewicz, Kowalski and Szykuła 2016, Table 2;
   * see SOURCES.md W24 and W39). Full reset: 2 buttons up to 12 rooms, 3 buttons up to 8.
   * Getting down to r rooms: 2 buttons up to 10 rooms, 3 buttons up to 8. */
  function checked(d, r) {
    if ((r || 1) > 1) return (d.k === 2 && d.n <= 10) || (d.k === 3 && d.n <= 8);
    return (d.k === 2 && d.n <= 12) || (d.k === 3 && d.n <= 8);
  }

  /* A link that opens a new report with the design filled in. It carries the design and nothing else. */
  var REPORT = 'https://github.com/empath-nirvana/intro-to-cerny/issues/new';
  function reportUrl(d, r, word) {
    r = r || 1;
    var code = encode(d);
    var body = ['Design code: ' + code, 'Rooms: ' + d.n, 'Buttons: ' + d.k,
      'Goal: get down to ' + r + (r === 1 ? ' room' : ' rooms'),
      'Line: ' + line(d.n, r), 'Moves the solver needs: ' + word.length,
      "The solver's word: " + word.split('').map(function (c) { return NAMES[KEYS.indexOf(c)]; }).join('')].join('\n');
    return REPORT + '?title=' + encodeURIComponent('A design above the line: ' + code + (r > 1 ? ' (down to ' + r + ' rooms)' : '')) +
      '&body=' + encodeURIComponent(body);
  }

  /* The perfect solver. { moves, word, room } or { moves: null, pair }. With r > 1 see solveTo. */
  function solve(d, r) {
    if (r > 1) return solveTo(d, r);
    var res = A.shortestReset(lettersOf(d), d.n, (1 << d.n) - 1);
    if (res.word == null) return { moves: null, word: null, pair: stuckPair(d) };
    return { moves: res.word.length, word: res.word, room: res.state };
  }

  function encode(d) {
    return d.n + '-' + d.maps.map(function (m) { return m.join(''); }).join('-');
  }

  /* Read a share code. Returns { design } or { error: 'empty' | 'format' | 'rooms' | 'buttons' | 'length' | 'digit' }.
   * lim = { min, max, buttons } narrows what is accepted; the hard limits always hold. */
  function decode(text, lim) {
    lim = lim || {};
    if (typeof text !== 'string' || !text.trim()) return { error: 'empty' };
    var t = text.trim();
    if (t.length > 60 || !/^\d{1,2}(?:[-\s.,\/:]+\d+)+$/.test(t)) return { error: 'format' };
    var parts = t.split(/[-\s.,\/:]+/);
    var n = parseInt(parts[0], 10), groups = parts.slice(1);
    var min = Math.max(HARD_MIN, lim.min || HARD_MIN), max = Math.min(HARD_MAX, lim.max || HARD_MAX);
    if (!(n >= min && n <= max)) return { error: 'rooms', min: min, max: max };
    var allowed = lim.buttons || [2, 3];
    if (allowed.indexOf(groups.length) < 0 || groups.length > KEYS.length) return { error: 'buttons', allowed: allowed };
    var maps = [];
    for (var b = 0; b < groups.length; b++) {
      if (groups[b].length !== n) return { error: 'length', n: n };
      var m = [];
      for (var i = 0; i < n; i++) {
        var v = groups[b].charCodeAt(i) - 48;
        if (!(v >= 0 && v < n)) return { error: 'digit', n: n };
        m.push(v);
      }
      maps.push(m);
    }
    return { design: { n: n, k: groups.length, maps: maps } };
  }

  var core = { line: line, blank: blank, round: round, random: random, resize: resize, solve: solve, solveTo: solveTo,
    kariLike: kariLike, standing: standing, classify: classify, checked: checked, reportUrl: reportUrl,
    stuckPair: stuckPair, encode: encode, decode: decode, lettersOf: lettersOf, HARD_MIN: HARD_MIN, HARD_MAX: HARD_MAX };

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = core;
    return;
  }

  /* ----------------------------------------------------------------- store */

  var memory = { tried: false, best: {} };
  function loadStore() {
    try {
      var s = JSON.parse(root.localStorage.getItem(STORE_KEY) || 'null');
      if (s && typeof s === 'object') {
        if (s.tried) memory.tried = true;
        if (s.best && typeof s.best === 'object') {
          Object.keys(s.best).forEach(function (key) {
            var r = s.best[key];
            if (r && typeof r.moves === 'number' && typeof r.code === 'string' && (!memory.best[key] || memory.best[key].moves < r.moves)) {
              memory.best[key] = { moves: r.moves, code: r.code };
            }
          });
        }
      }
    } catch (e) { /* the workshop works without a store */ }
    return memory;
  }
  function saveStore() {
    try { root.localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, tried: memory.tried, best: memory.best })); } catch (e) { /* kept for this visit only */ }
  }

  /* ---------------------------------------------------------------- helpers */

  var G = A.geo, uid = 0;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function el(tag, cls, text) { return G.el(tag, cls, text); }
  function button(cls, text, fn) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function nWord(n) { return WORDS[n] || String(n); }
  function movesText(m) { return m + (m === 1 ? ' move' : ' moves'); }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  function readConfig(host) {
    var raw = host.getAttribute('data-config');
    if (raw == null) {
      var src = host.querySelector('script[type="application/json"]');
      raw = src ? src.textContent : '{}';
    }
    return raw.trim() ? JSON.parse(raw) : {};
  }

  /* ----------------------------------------------------------------- widget */

  function mount(host, cfg) {
    cfg = cfg || {};
    host.innerHTML = '';
    host.classList.add('ws');
    var id = 'ws' + (++uid);

    var min = clamp(cfg.min || HARD_MIN, HARD_MIN, HARD_MAX), max = clamp(cfg.max || HARD_MAX, min, HARD_MAX);
    var allowedK = (Array.isArray(cfg.buttons) ? cfg.buttons : [2, 3]).filter(function (x) { return x === 2 || x === 3; });
    if (!allowedK.length) allowedK = [2];
    var presets = Array.isArray(cfg.presets) ? cfg.presets : ['scratch', 'random', 'round'];
    var useStore = cfg.store !== false;
    var store = useStore ? loadStore() : { tried: false, best: {} };
    var lim = { min: min, max: max, buttons: allowedK };

    var d = blank(clamp(cfg.n || 4, min, max), allowedK.indexOf(cfg.k) >= 0 ? cfg.k : allowedK[0]);
    var counts = true;          /* the design is the reader's own: it may go on the record board */
    var active = 0;             /* the button whose arrows are being moved */
    var sel = null;             /* the room tapped first */
    var sol = null, showPair = false, news = '';
    var playToken = 0, watching = false, solverApi = null;
    var target = clamp(cfg.target || 1, 1, HARD_MAX - 1);   /* the wish; goalRooms() is what fits the size */
    var hintsShown = 0;
    function goalRooms() { return Math.min(target, d.n - 1); }
    function roomsText(x) { return x === 1 ? 'one room' : nWord(x) + ' rooms'; }
    function bestKey(n, k) { var r = Math.min(target, n - 1); return n + 'x' + k + (r > 1 ? 'r' + r : ''); }

    if (cfg.start === 'random') d = random(d.n, d.k);
    else if (cfg.start === 'round') { d = round(d.n, d.k); counts = false; }
    else if (typeof cfg.start === 'string' && cfg.start !== 'scratch') {
      var first = decode(cfg.start, lim);
      if (first.design) { d = first.design; counts = false; }
    }

    /* ---- head */
    var head = el('div', 'ws-head');
    head.appendChild(el('div', 'ws-title', cfg.title || 'The designer’s workshop'));
    head.appendChild(el('p', 'ws-intro', cfg.intro || (target > 1
      ? 'You design the puzzle. The solver does not have to be sure of the room: it only has to get down to a few possible rooms, in the fewest moves. Make it work as hard as you can.'
      : 'You design the puzzle. The computer is the perfect solver: it always finds the fewest moves. Make it work as hard as you can.')));
    host.appendChild(head);

    /* ---- toolbox */
    var toolbox = el('div', 'ws-toolbox');
    var sizeRow = el('div', 'ws-row');
    var roomsBox = el('div', 'ws-field');
    roomsBox.setAttribute('role', 'group');
    roomsBox.setAttribute('aria-label', 'Number of rooms');
    roomsBox.appendChild(el('span', 'ws-field-label', 'Rooms'));
    var fewer = button('am-tool ws-step', '−', function () { setSize(d.n - 1, d.k); });
    fewer.setAttribute('aria-label', 'One room fewer');
    var roomsOut = el('output', 'ws-n');
    var more = button('am-tool ws-step', '+', function () { setSize(d.n + 1, d.k); });
    more.setAttribute('aria-label', 'One more room');
    roomsBox.appendChild(fewer); roomsBox.appendChild(roomsOut); roomsBox.appendChild(more);
    if (min < max) sizeRow.appendChild(roomsBox);

    var kBox = el('div', 'ws-field');
    kBox.appendChild(el('span', 'ws-field-label', 'Buttons'));
    var kRow = el('div', 'pt-views');
    kRow.setAttribute('role', 'group');
    kRow.setAttribute('aria-label', 'Number of buttons');
    var kBtns = {};
    allowedK.forEach(function (k) {
      kBtns[k] = button('pt-view', String(k), function () { setSize(d.n, k); });
      kBtns[k].setAttribute('aria-label', k + ' buttons');
      kRow.appendChild(kBtns[k]);
    });
    kBox.appendChild(kRow);
    if (allowedK.length > 1) sizeRow.appendChild(kBox);

    var goalBox = el('div', 'ws-field');
    goalBox.setAttribute('role', 'group');
    goalBox.setAttribute('aria-label', 'Number of rooms the solver must get down to');
    goalBox.appendChild(el('span', 'ws-field-label', 'Get down to'));
    var goalFewer = button('am-tool ws-step', '−', function () { setTarget(goalRooms() - 1); });
    goalFewer.setAttribute('aria-label', 'Get down to one room fewer');
    var goalOut = el('output', 'ws-n');
    var goalMore = button('am-tool ws-step', '+', function () { setTarget(goalRooms() + 1); });
    goalMore.setAttribute('aria-label', 'Get down to one more room');
    var goalUnit = el('span', 'ws-field-label', 'rooms');
    goalBox.appendChild(goalFewer); goalBox.appendChild(goalOut); goalBox.appendChild(goalMore); goalBox.appendChild(goalUnit);
    if (cfg.targetPick) sizeRow.appendChild(goalBox);
    if (sizeRow.childNodes.length) toolbox.appendChild(sizeRow);

    var presetRow = el('div', 'ws-row ws-presets');
    var roundBtn = null, lockNote = null;
    if (presets.indexOf('scratch') >= 0) {
      presetRow.appendChild(button('am-tool', 'Start from scratch', function () { replace(blank(d.n, d.k), true, ''); }));
    }
    if (presets.indexOf('random') >= 0) {
      presetRow.appendChild(button('am-tool', 'Random', function () { replace(random(d.n, d.k), true, ''); }));
    }
    if (presets.indexOf('round') >= 0) {
      roundBtn = button('am-tool ws-round', 'The round building', function () {
        replace(round(d.n, d.k), false, goalRooms() > 1 ? 'This is the round building.'
          : 'This is the round building. Nobody has ever found a design that makes the solver work harder, and for small sizes computers have checked that none exists.');
      });
      presetRow.appendChild(roundBtn);
      lockNote = el('span', 'ws-lock', 'A famous design unlocks after your first working design.');
      presetRow.appendChild(lockNote);
    }
    if (presetRow.childNodes.length) toolbox.appendChild(presetRow);

    /* hints, one at a time, and a design to show on request */
    var hintList = Array.isArray(cfg.hints) ? cfg.hints : [];
    var helpRow = el('div', 'ws-row ws-help'), hintBtn = null, hintBox = el('ol', 'ws-hints');
    hintBox.setAttribute('aria-live', 'polite');
    if (hintList.length) {
      hintBtn = button('am-tool', 'Hint', function () {
        if (hintsShown >= hintList.length) return;
        hintBox.appendChild(el('li', null, hintList[hintsShown++]));
        drawHelp();
      });
      helpRow.appendChild(hintBtn);
    }
    if (cfg.showMe && typeof cfg.showMe.code === 'string') {
      helpRow.appendChild(button('am-tool ws-showme', 'Show me', function () {
        var r = decode(cfg.showMe.code, lim);
        if (r.design) replace(r.design, false, cfg.showMe.note || '');
      }));
    }
    function drawHelp() {
      if (!hintBtn) return;
      hintBtn.textContent = hintsShown === 0 ? 'Hint' : hintsShown < hintList.length ? 'Next hint (' + hintsShown + ' of ' + hintList.length + ' shown)' : 'No more hints';
      hintBtn.disabled = hintsShown >= hintList.length;
    }
    if (helpRow.childNodes.length) { toolbox.appendChild(helpRow); toolbox.appendChild(hintBox); drawHelp(); }
    host.appendChild(toolbox);

    /* ---- bench: the drawing and the verdict */
    var bench = el('div', 'ws-bench');
    var stage = el('div', 'ws-stage');
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('class', 'ws-svg');
    stage.appendChild(svg);
    bench.appendChild(stage);

    var side = el('div', 'ws-side');
    var pick = el('div', 'ws-pick');
    pick.setAttribute('role', 'group');
    pick.setAttribute('aria-label', 'Button whose arrows you are moving');
    var pickLabel = el('span', 'ws-field-label', 'Move the arrows of button');
    var pickKeys = el('div', 'am-keys');
    var hint = el('p', 'ws-hint');
    hint.setAttribute('aria-live', 'polite');
    side.appendChild(pick);
    side.appendChild(hint);

    var verdict = el('div', 'ws-verdict');
    verdict.setAttribute('aria-live', 'polite');
    side.appendChild(verdict);
    bench.appendChild(side);
    host.appendChild(bench);

    /* ---- table editor */
    var tableBox = el('details', 'ws-table');
    tableBox.appendChild(el('summary', null, 'Edit the arrows as a table'));
    var tableWrap = el('div', 'am-table-wrap');
    tableBox.appendChild(tableWrap);
    if (cfg.table !== false) host.appendChild(tableBox);
    var cells = [];

    /* ---- the solver at work, the pair test */
    var solverBox = el('div', 'ws-solver');
    solverBox.hidden = true;
    solverBox.addEventListener('click', function (e) { if (e.isTrusted && watching) stopWatch(); });
    host.appendChild(solverBox);

    /* ---- record board */
    var board = el('div', 'ws-board');
    if (cfg.board !== false) host.appendChild(board);

    /* ---- share code */
    var share = el('div', 'ws-share');
    var codeOut = el('input', 'ws-code');
    codeOut.type = 'text';
    codeOut.readOnly = true;
    codeOut.id = id + '-code';
    var codeLab = el('label', 'ws-field-label', 'Code of this design');
    codeLab.setAttribute('for', codeOut.id);
    var copyBtn = button('am-tool', 'Copy', function () {
      codeOut.select();
      var done = function () { shareNote.textContent = 'Copied. Send it to a friend.'; };
      try {
        if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
          root.navigator.clipboard.writeText(codeOut.value).then(done, function () { shareNote.textContent = 'Select the code and copy it by hand.'; });
        } else if (document.execCommand('copy')) done();
      } catch (e) { shareNote.textContent = 'Select the code and copy it by hand.'; }
    });
    var codeIn = el('input', 'ws-code');
    codeIn.type = 'text';
    codeIn.id = id + '-load';
    codeIn.setAttribute('autocomplete', 'off');
    codeIn.setAttribute('autocapitalize', 'none');
    codeIn.setAttribute('spellcheck', 'false');
    codeIn.setAttribute('inputmode', 'text');
    codeIn.maxLength = 60;
    codeIn.placeholder = '4-1230-0120';
    var inLab = el('label', 'ws-field-label', 'Load a friend’s design');
    inLab.setAttribute('for', codeIn.id);
    var loadForm = el('form', 'ws-share-row');
    var loadBtn = el('button', 'am-tool', 'Load');
    loadBtn.type = 'submit';
    loadForm.addEventListener('submit', function (e) { e.preventDefault(); loadCode(codeIn.value, false); });
    var shareNote = el('p', 'ws-share-note');
    shareNote.setAttribute('aria-live', 'polite');
    var outRow = el('div', 'ws-share-row');
    outRow.appendChild(codeLab); outRow.appendChild(codeOut); outRow.appendChild(copyBtn);
    loadForm.appendChild(inLab); loadForm.appendChild(codeIn); loadForm.appendChild(loadBtn);
    share.appendChild(outRow); share.appendChild(loadForm); share.appendChild(shareNote);
    if (cfg.share !== false) host.appendChild(share);

    /* ---- editing */

    function tapRoom(i) {
      if (sel == null) { sel = i; drawStage(); return; }
      var from = sel;
      sel = null;
      setArrow(active, from, i);
    }

    function setArrow(k, from, to) {
      if (d.maps[k][from] === to) { drawStage(); return; }
      d.maps[k][from] = to;
      counts = true;
      changed('', true);
    }

    function setSize(n, k) {
      n = clamp(n, min, max);
      if (allowedK.indexOf(k) < 0 || (n === d.n && k === d.k)) return;
      d = resize(d, n, k);
      if (active >= d.k) active = 0;
      buildParts();
      changed('', false);
    }

    function setTarget(r) {
      r = clamp(r, 1, d.n - 1);
      if (r === goalRooms()) return;
      target = r;
      changed('', false);
    }

    function replace(design, own, note) {
      d = design;
      counts = own;
      if (active >= d.k) active = 0;
      buildParts();
      changed(note, false);
    }

    var CODE_ERRORS = {
      empty: function () { return 'Type or paste a code first. A code looks like 4-1230-0120.'; },
      format: function () { return 'That is not a design code. A code looks like 4-1230-0120.'; },
      rooms: function (r) {
        return r.min === r.max ? 'This workshop builds designs with ' + nWord(r.min) + ' rooms only.'
          : 'This workshop builds designs with ' + nWord(r.min) + ' to ' + nWord(r.max) + ' rooms.';
      },
      buttons: function (r) { return 'This workshop builds designs with ' + r.allowed.join(' or ') + ' buttons.'; },
      length: function (r) { return 'With ' + nWord(r.n) + ' rooms, every button needs exactly ' + nWord(r.n) + ' digits. Check the code for a missing digit.'; },
      digit: function (r) { return 'With ' + nWord(r.n) + ' rooms, the rooms are 0 to ' + (r.n - 1) + '. This code names a room that is not there.'; }
    };

    function loadCode(text, own) {
      var r = decode(text, lim);
      if (!r.design) { shareNote.textContent = CODE_ERRORS[r.error](r); shareNote.classList.add('bad'); return false; }
      codeIn.value = '';
      replace(r.design, own, '');
      shareNote.textContent = own ? '' : 'Loaded. Change an arrow to make it your own.';
      return true;
    }

    /* Everything that follows a change of the design. */
    function changed(note, byHand) {
      stopWatch();
      solverBox.hidden = true;
      solverBox.innerHTML = '';
      shareNote.textContent = '';
      shareNote.classList.remove('bad');
      sel = null;
      showPair = false;
      sol = solve(d, goalRooms());
      news = note || '';
      if (sol.moves != null) {
        if (byHand && !store.tried) { store.tried = true; if (useStore) saveStore(); }
        if (counts) {
          var key = bestKey(d.n, d.k), old = store.best[key];
          if (!old || sol.moves > old.moves) {
            store.best[key] = { moves: sol.moves, code: encode(d) };
            if (useStore) saveStore();
            if (old) news = 'A new best for ' + nWord(d.n) + ' rooms.';
          }
        }
      }
      drawAll();
    }

    /* ---- drawing */

    function buildParts() {
      /* the chooser of the button to move */
      pick.innerHTML = '';
      pickKeys.innerHTML = '';
      pick.appendChild(pickLabel);
      for (var k = 0; k < d.k; k++) (function (k) {
        var b = button('am-key am-l' + k, NAMES[k], function () { active = k; sel = null; drawStage(); });
        b.setAttribute('data-k', k);
        pickKeys.appendChild(b);
      })(k);
      pick.appendChild(pickKeys);

      /* the table */
      tableWrap.innerHTML = '';
      cells = [];
      var tbl = el('table', 'am-table'), hr = el('tr'), i;
      hr.appendChild(el('th', null, 'room'));
      for (k = 0; k < d.k; k++) hr.appendChild(el('th', 'am-l' + k, 'button ' + NAMES[k]));
      tbl.appendChild(hr);
      for (i = 0; i < d.n; i++) (function (i) {
        var tr = el('tr');
        tr.appendChild(el('th', null, String(i)));
        for (var k2 = 0; k2 < d.k; k2++) (function (k2) {
          var td = el('td'), s = el('select', 'ws-cell am-l' + k2);
          s.setAttribute('aria-label', 'Button ' + NAMES[k2] + ' leads from room ' + i + ' to');
          for (var j = 0; j < d.n; j++) {
            var o = el('option', null, j === i ? i + ' (stay)' : String(j));
            o.value = j;
            s.appendChild(o);
          }
          s.addEventListener('change', function () { setArrow(k2, i, parseInt(s.value, 10)); });
          cells.push({ k: k2, i: i, s: s });
          td.appendChild(s);
          tr.appendChild(td);
        })(k2);
        tbl.appendChild(tr);
      })(i);
      tableWrap.appendChild(tbl);
    }

    function drawStage() {
      var n = d.n, R = G.R, f = G.f, pos = G.layoutPositions({}, n), i, k;
      var pad = R + 44, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      pos.forEach(function (p) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      });
      var vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad];
      svg.setAttribute('viewBox', vb.map(f).join(' '));
      svg.style.maxWidth = f(Math.min(440, vb[2] * 1.35)) + 'px';

      /* arrows with the same start and end are drawn once */
      var groups = {}, order = [];
      for (k = 0; k < d.k; k++) for (i = 0; i < n; i++) {
        var key = i + '>' + d.maps[k][i];
        if (!groups[key]) { groups[key] = { i: i, j: d.maps[k][i], ks: [] }; order.push(key); }
        groups[key].ks.push(k);
      }
      var labelAll = n * d.k <= 16, out = '', front = '';
      order.forEach(function (key) {
        var g = groups[key], mine = g.ks.indexOf(active) >= 0;
        var geo = g.i === g.j ? G.loopGeometry(pos[g.i], Math.atan2(pos[g.i].y, pos[g.i].x)) : G.edgeGeometry(pos[g.i], pos[g.j]);
        var cls = mine ? 'am-l' + active : g.ks.length === 1 ? 'am-l' + g.ks[0] + ' ws-dim' : 'am-lmix ws-dim';
        var part = '<g class="am-edge ' + cls + '"><path class="am-edge-line" d="' + geo.line + '"/><path class="am-edge-head" d="' + geo.head + '"/>';
        if (labelAll || g.ks.length > 1) {
          part += '<text class="am-edge-label ws-edge-label" x="' + f(geo.lx) + '" y="' + f(geo.ly) + '">' +
            g.ks.map(function (x) { return NAMES[x]; }).join(' ') + '</text>';
        }
        part += '</g>';
        if (mine) front += part; else out += part;
      });
      out += front;
      var ring = {};
      if (sel != null) ring[sel] = 'sel';
      if (showPair && sol && sol.pair) { ring[sol.pair[0]] = 'stuck'; ring[sol.pair[1]] = 'stuck'; }
      for (i = 0; i < n; i++) {
        if (ring[i]) out += '<circle class="ws-ring ' + ring[i] + '" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + (R + 5) + '"/>';
        out += '<circle class="am-node ws-room" data-i="' + i + '" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + R + '"/>' +
          '<text class="am-label" x="' + f(pos[i].x) + '" y="' + f(pos[i].y) + '">' + i + '</text>';
      }
      svg.innerHTML = out;
      svg.setAttribute('aria-label', 'Your design: ' + nWord(n) + ' rooms in a ring, numbered 0 to ' + (n - 1) + '. ' +
        d.maps.map(function (m, b) { return 'Button ' + NAMES[b] + ': ' + m.map(function (j, a) { return a + ' to ' + j; }).join(', ') + '.'; }).join(' '));
      svg.__pos = pos;

      var keys = pickKeys.childNodes;
      for (k = 0; k < keys.length; k++) {
        keys[k].setAttribute('aria-pressed', k === active);
        keys[k].classList.toggle('on', k === active);
      }
      hint.textContent = sel == null
        ? 'To move an arrow, tap a room. Then tap the room it should lead to.'
        : 'Button ' + NAMES[active] + ', room ' + sel + ': now tap the room it should lead to. Tap room ' + sel + ' again to stay put.';
      cells.forEach(function (c) { c.s.value = d.maps[c.k][c.i]; });
    }

    svg.addEventListener('click', function (e) {
      var m = svg.getScreenCTM(), pos = svg.__pos;
      if (!m || !pos) return;
      var pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var q = pt.matrixTransform(m.inverse()), best = -1, bd = Infinity;
      for (var i = 0; i < pos.length; i++) {
        var dx = pos[i].x - q.x, dy = pos[i].y - q.y, dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best >= 0 && bd <= (G.R + 12) * (G.R + 12)) tapRoom(best);
      else if (sel != null) { sel = null; drawStage(); }
    });

    function wordChips(word) {
      var box = el('div', 'ws-word');
      box.setAttribute('aria-label', 'The solver presses ' + word.split('').map(function (c) { return NAMES[KEYS.indexOf(c)]; }).join(', '));
      for (var i = 0; i < word.length; i++) {
        var k = KEYS.indexOf(word[i]);
        box.appendChild(el('span', 'ws-chip am-l' + k, NAMES[k]));
      }
      return box;
    }

    function goalOf() { return typeof cfg.goal === 'number' ? cfg.goal : line(d.n, goalRooms()); }

    function reportLink() {
      var a = el('a', 'am-tool ws-report', 'Report this design');
      a.href = reportUrl(d, goalRooms(), sol.word);
      a.target = '_blank';
      a.rel = 'noopener';
      return a;
    }

    function drawVerdict() {
      var r = goalRooms(), lost = d.n - r, L = line(d.n, r), goal = goalOf(), p;
      verdict.innerHTML = '';
      verdict.className = 'ws-verdict';
      if (sol.moves == null) {
        verdict.classList.add('is-stuck');
        verdict.appendChild(el('p', 'ws-needs', r > 1 ? 'The solver can never get down to ' + roomsText(r) + '.' : 'The solver can never be sure.'));
        verdict.appendChild(el('p', null, r > 1
          ? 'Whatever it presses, at least ' + nWord(sol.least) + ' rooms stay possible, so this design doesn’t count. Move an arrow and try again.'
          : 'Puzzles must be solvable, so this design doesn’t count. Move an arrow and try again.'));
        if (sol.pair) {
          if (!showPair) {
            verdict.appendChild(button('am-tool', 'Why can it not be solved?', function () { showPair = true; drawAll(); }));
          } else {
            var a = sol.pair[0], b = sol.pair[1];
            verdict.appendChild(el('p', 'ws-why', 'Look at rooms ' + a + ' and ' + b + ', the two ringed rooms. Put a robot in each. ' +
              'Whatever the solver presses, the two robots never land in the same room. So the solver can never tell which of the two it is steering.'));
            verdict.appendChild(el('p', 'ws-why', 'This is the pair test: a design can be solved exactly when every two rooms can be brought together.'));
            verdict.appendChild(button('am-tool', 'Try it with two robots', function () { tryPair(a, b); }));
          }
        }
        return;
      }
      p = el('p', 'ws-needs');
      p.appendChild(document.createTextNode('The solver needs '));
      p.appendChild(el('b', 'ws-score', String(sol.moves)));
      p.appendChild(document.createTextNode((sol.moves === 1 ? ' move' : ' moves') + (r > 1 ? ' to get down to ' + roomsText(r) + '.' : '.')));
      verdict.appendChild(p);
      verdict.appendChild(wordChips(sol.word));

      var meter = el('div', 'ws-meter');
      meter.setAttribute('role', 'img');
      meter.setAttribute('aria-label', 'Your score ' + sol.moves + '. The ' + (r > 1 ? 'line' : 'record line') + ' is ' + L + '.');
      var bar = el('div', 'ws-meter-bar');
      bar.style.width = Math.min(100, Math.round(100 * sol.moves / L)) + '%';
      meter.appendChild(bar);
      verdict.appendChild(meter);

      var text, report = false, done = checked(d, r);
      var where = standing(sol.moves, L, lost, sol.moves > L && lost === 4 && !!kariLike(d));
      var losing = L + ' for losing ' + roomsText(lost);
      if (where === 'kari') {
        verdict.classList.add('is-record');
        verdict.classList.add('is-kari');
        var same = cfg.showMe && encode(d) === cfg.showMe.code;
        text = sol.moves + ' moves for losing four rooms. The famous guess said ' + L + ' are always enough. ' +
          (!counts ? 'This is Kari’s puzzle' + (same ? '.' : ', in disguise.')
            : 'You found Kari’s puzzle' + (same ? '!' : ' (in disguise)!')) +
          (d.n === 6 && d.k === 2 ? ' With six rooms and two buttons, no other design does this: only copies with the rooms and buttons renamed.'
            : d.n === 6 ? '' : ' Its heart is Kari’s six rooms. The buttons only shuffle the other rooms.');
      } else if (where === 'new') {
        verdict.classList.add('is-over');
        report = true;
        text = r > 1
          ? 'Stop and look at this. ' + sol.moves + ' is above the line of ' + losing + '. This may be something nobody has seen: a puzzle that beats the famous guess and is not Kari’s. Copy its share code, check it again, and report it.'
          : 'Stop and look at this. ' + sol.moves + ' is above the record line of ' + L + ' for ' + nWord(d.n) +
            ' rooms. Nobody has ever found such a design with ' + nWord(d.k) + ' buttons and ' + nWord(d.n) + ' rooms, and most mathematicians believe there is none. ' +
            'Copy the code of this design, check it again, and report it.';
      } else if (where === 'line' && r > 1) {
        verdict.classList.add('is-record');
        text = losing + '. That is exactly what the famous guess allows.' +
          (lost === 4 && d.n === 6 && d.k === 2 ? ' One design needs one move more. Can you find it?'
            : lost === 4 ? ''
            : done ? ' No design with this many rooms and buttons does better: computers have checked them all.' : '');
      } else if (where === 'line') {
        verdict.classList.add('is-record');
        text = !counts ? L + ' for ' + nWord(d.n) + ' rooms. This is the record line: the best design anyone has ever found.'
          : done ? L + ' for ' + nWord(d.n) + ' rooms. No design with this many rooms and buttons does better: computers have checked them all.'
          : L + ' for ' + nWord(d.n) + ' rooms. You matched the best design anyone has ever found.';
      } else {
        text = r > 1 ? 'Your score: ' + sol.moves + '. The famous guess allows ' + losing + '.'
          : 'Your score: ' + sol.moves + '. The record line is ' + L + ' for ' + nWord(d.n) + ' rooms.';
      }
      verdict.appendChild(el('p', 'ws-line', text));
      if (report) verdict.appendChild(reportLink());
      if (typeof cfg.goal === 'number' && goal !== L) {
        verdict.appendChild(el('p', 'ws-goal', sol.moves >= goal ? 'Goal reached: the solver needs ' + movesText(goal) + ' or more.'
          : 'Goal: make the solver need ' + movesText(goal) + '.'));
      }
      if (news) verdict.appendChild(el('p', 'ws-news', news));
      verdict.appendChild(button('am-tool am-play ws-watch', watching ? 'Stop the solver' : 'Watch the solver', function () {
        if (watching) stopWatch(); else watch();
      }));
    }

    function drawBoard() {
      if (cfg.board === false) return;
      board.innerHTML = '';
      board.appendChild(el('div', 'ws-board-title', 'Your record board, ' + d.k + ' buttons' + (target > 1 ? ', down to ' + roomsText(target) : '')));
      var wrap = el('div', 'am-table-wrap'), tbl = el('table', 'am-table ws-board-table'), hr = el('tr');
      ['rooms', 'your best', target > 1 ? 'the famous guess' : 'record line', ''].forEach(function (t) { hr.appendChild(el('th', null, t)); });
      tbl.appendChild(hr);
      for (var n = min; n <= max; n++) (function (n) {
        var rr = Math.min(target, n - 1), r = store.best[bestKey(n, d.k)], tr = el('tr');
        if (n === d.n) tr.className = 'here';
        tr.appendChild(el('th', null, String(n)));
        var td = el('td', null, r ? String(r.moves) : '–');
        if (r && r.moves >= line(n, rr)) { td.className = 'ws-top'; td.appendChild(document.createTextNode(' ★')); }
        tr.appendChild(td);
        tr.appendChild(el('td', 'ws-muted', String(line(n, rr)) + (rr !== target ? ' (down to ' + roomsText(rr) + ')' : '')));
        var last = el('td');
        if (r) {
          var b = button('am-tool ws-back', 'Bring back', function () { loadCode(r.code, true); });
          b.setAttribute('aria-label', 'Bring back your best design with ' + nWord(n) + ' rooms');
          last.appendChild(b);
        }
        tr.appendChild(last);
        tbl.appendChild(tr);
      })(n);
      wrap.appendChild(tbl);
      board.appendChild(wrap);
    }

    /* The round building also unlocks once the reader has opened its section. */
    function sawRound() {
      try { return (JSON.parse(root.localStorage.getItem('reset-word-seen') || '[]') || []).indexOf('s6-2') >= 0; } catch (e) { return false; }
    }

    function drawAll() {
      roomsOut.textContent = d.n;
      fewer.disabled = d.n <= min;
      more.disabled = d.n >= max;
      goalOut.textContent = goalRooms();
      goalUnit.textContent = goalRooms() === 1 ? 'room' : 'rooms';
      goalFewer.disabled = goalRooms() <= 1;
      goalMore.disabled = goalRooms() >= d.n - 1;
      allowedK.forEach(function (k) {
        kBtns[k].setAttribute('aria-pressed', k === d.k);
        kBtns[k].classList.toggle('on', k === d.k);
      });
      if (roundBtn) {
        var locked = cfg.roundLocked !== false && !store.tried && !sawRound();
        roundBtn.hidden = locked;
        lockNote.hidden = !locked;
      }
      drawStage();
      drawVerdict();
      drawBoard();
      codeOut.value = encode(d);
    }

    /* ---- the solver at work */

    function stopWatch() {
      playToken++;
      if (watching) {
        watching = false;
        var b = verdict.querySelector('.ws-watch');
        if (b) b.textContent = 'Watch the solver';
      }
    }

    function reduced() { return G.reducedMotion(); }

    function watch() {
      if (!sol || sol.moves == null) return;
      stopWatch();
      solverBox.innerHTML = '';
      solverBox.hidden = false;
      var inner = el('div'), word = sol.word, token = ++playToken, i = 0, press;
      solverBox.appendChild(inner);
      if (root.Puzzles && root.Puzzles.mount) {
        solverApi = root.Puzzles.mount(inner, {
          id: 'workshop', number: '', title: 'The solver at work', setting: 'Workshop', level: 1, stage: 'workshop',
          scene: { type: 'ring', art: 'rooms' }, sprite: 'robot',
          thing: 'The robot', unit: 'rooms', sure: 'The robot is in room {s}.',
          story: 'A robot is somewhere in your ' + nWord(d.n) + ' rooms, and the solver cannot see it. The figure shows every room where the robot might still be.',
          goal: goalRooms() > 1 ? 'Get down to ' + roomsText(goalRooms()) + ' where the robot might be.' : 'Be sure which room the robot is in.',
          states: d.maps[0].map(function (_, r) { return String(r); }),
          moves: d.maps.map(function (m, k) {
            return { key: KEYS[k], name: NAMES[k], rule: 'the robot follows the arrow of this colour out of its room.', map: m.slice() };
          }),
          par: sol.moves, solution: word, hints: [], after: 'The solver is perfect: no shorter list of moves works for this design.', idea: ''
        }, { diagram: 'on', rep: 'dots', input: 'buttons' });
        press = function (c) { solverApi.press(c); };
      } else {
        solverApi = A.mount(inner, { mode: 'subset', title: 'The solver at work', letters: lettersOf(d), names: { a: 'A', b: 'B', c: 'C' }, arrows: 'all', watch: true });
        press = function (c) { solverApi.press(c, true); };
      }
      watching = true;
      var wb = verdict.querySelector('.ws-watch');
      if (wb) wb.textContent = 'Stop the solver';
      try { solverBox.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' }); } catch (e) { /* older browsers */ }
      (function next() {
        if (token !== playToken) return;
        if (i >= word.length) { stopWatch(); return; }
        setTimeout(function () {
          if (token !== playToken) return;
          press(word[i++]);
          next();
        }, i === 0 ? 700 : reduced() ? 500 : 950);
      })();
    }

    function tryPair(a, b) {
      stopWatch();
      solverBox.innerHTML = '';
      solverBox.hidden = false;
      var inner = el('div');
      solverBox.appendChild(inner);
      A.mount(inner, { mode: 'subset', title: 'Two robots, in rooms ' + a + ' and ' + b + '. Can you bring them together?',
        letters: lettersOf(d), names: { a: 'A', b: 'B', c: 'C' }, arrows: 'all', start: [a, b] });
      try { solverBox.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' }); } catch (e) { /* older browsers */ }
    }

    buildParts();
    sol = solve(d, goalRooms());
    drawAll();

    var api = {
      design: function () { return JSON.parse(JSON.stringify(d)); },
      code: function () { return encode(d); },
      load: function (code) { return loadCode(code, false); },
      set: function (k, from, to) { setArrow(k, from, to); },
      result: function () { return sol; },
      target: function () { return goalRooms(); },
      setTarget: setTarget,
      standing: function () { return standing(sol.moves, line(d.n, goalRooms()), d.n - goalRooms(), sol.moves != null && sol.moves > line(d.n, goalRooms()) && d.n - goalRooms() === 4 && !!kariLike(d)); },
      watch: watch,
      stop: stopWatch,
      watching: function () { return watching; },
      solverState: function () { return solverApi && solverApi.state ? solverApi.state() : null; }
    };
    host.workshop = api;
    return api;
  }

  function mountAll(scope) {
    var hosts = (scope || document).querySelectorAll('.workshop');
    for (var i = 0; i < hosts.length; i++) {
      var host = hosts[i];
      if (host.getAttribute('data-mounted')) continue;
      host.setAttribute('data-mounted', '1');
      try { mount(host, readConfig(host)); }
      catch (err) { host.textContent = 'The workshop could not be opened: its description is not valid.'; }
    }
  }

  core.mount = mount;
  core.mountAll = mountAll;
  root.Workshop = core;

  /* Mount the placeholders in the page now, and those that a chapter brings later. */
  function start() {
    mountAll(document);
    if (!root.MutationObserver) return;
    new root.MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var added = list[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node.nodeType !== 1 || (node.closest && node.closest('.ws'))) continue;
          if ((node.classList && node.classList.contains('workshop')) || (node.querySelector && node.querySelector('.workshop'))) {
            mountAll(node.parentNode || document);
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof window !== 'undefined' ? window : this);
