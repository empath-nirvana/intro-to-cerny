/* Automaton playground.
 *
 * One widget, two modes, configured by a small JSON description.
 *
 *   mode "run"    one marked state moves as letters are pressed (a DFA reading a word)
 *   mode "subset" a set of occupied states moves (start: all states); a single
 *                 remaining state means the word pressed so far is a reset word
 *
 * Config fields (all optional except letters or family):
 *   mode       "run" | "subset"                      default "subset"
 *   title      string shown above the figure
 *   states     number of states, or an array of short labels
 *   letters    { "a": [1,2,3,0], "b": [0,1,2,0] }    image of each state; null = no arrow
 *   names      { "c": "coin" }                       button text for a letter
 *   family     "cerny"  with  n  and  sizes: [3,4,5,6]   builds the Černý automaton C_n
 *   layout     "circle" | "line" | [[x,y], ...]      positions in SVG units
 *   start      run: start state index; subset: array of occupied states
 *   accept     run: array of accepting state indices
 *   arrows     "all" | "selected"                    default: all in run mode, selected in subset mode
 *   solver     true to offer the shortest-reset-word search (subset mode)
 *   input      true to offer a "type a word" field
 *   typed      true: no letter buttons; the reader types the word into a box, each letter is
 *              applied as it is typed, and deleting letters takes them back. This is the default
 *              for every figure of Chapter 1 from the section "Words" on
 *              (an article with data-chapter="c1" and data-words="in"; see book.js).
 *   examples   ["abab", ...]                         words offered as one-click runs
 *   demo       "baaabaaab"                           word preloaded in the player (play, pause, step)
 *   startDir   degrees, direction the start arrow comes from
 *   loopDir    { "0": 90 }                           degrees, direction of a state's self-loop
 *   moves      true: mark each letter of the trail as a setup move (↻, the set keeps its size)
 *              or a payoff move (✦, the set shrinks); subset mode
 *   pick       true | 2: the reader chooses the starting tokens by clicking states (2: a pair)
 *   edit       true: an editable transition table under the figure; editNull allows empty cells;
 *              editAccept lets the reader mark accepting states (run mode)
 *   readout    "rt" (live reset threshold, with goalRt) | "repeat" (first repeated state, run mode)
 *   target     { letters, start, accept, yes, no }: a reference DFA; "Check my machine" compares
 *   pairs      "explore" | "mark": a grid of all pairs of states (subset mode)
 *   greedy     true: offer the pair-by-pair (greedy) reset word
 *   watch      true: no letter buttons and no Undo; the figure only searches (solver) and plays the answer
 *
 * Markup:  <div data-automaton><script type="application/json">{...}</script></div>
 * Then:    Automata.mountAll(rootElement)
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ core */

  function cerny(n) {
    var a = [], b = [];
    for (var i = 0; i < n; i++) {
      a.push((i + 1) % n);
      b.push(i === n - 1 ? 0 : i);
    }
    return { a: a, b: b };
  }

  function maskOf(states) {
    var m = 0;
    for (var i = 0; i < states.length; i++) m |= 1 << states[i];
    return m;
  }

  function statesOf(mask, n) {
    var out = [];
    for (var i = 0; i < n; i++) if (mask & (1 << i)) out.push(i);
    return out;
  }

  function image(mask, map, n) {
    var out = 0;
    for (var i = 0; i < n; i++) {
      if ((mask & (1 << i)) && map[i] != null) out |= 1 << map[i];
    }
    return out;
  }

  function isSingleton(mask) {
    return mask !== 0 && (mask & (mask - 1)) === 0;
  }

  /* Breadth-first search on subsets. Returns the shortest word taking
   * startMask to a single state, or word: null if there is none. */
  function shortestReset(letters, n, startMask) {
    var keys = Object.keys(letters);
    var full = (1 << n) - 1;
    if (startMask == null) startMask = full;
    var size = 1 << n;
    var parent = new Int32Array(size).fill(-1);
    var via = new Int8Array(size);
    var queue = new Int32Array(size);
    var head = 0, tail = 0, visited = 1, goal = -1;
    parent[startMask] = startMask;
    queue[tail++] = startMask;
    if (isSingleton(startMask)) goal = startMask;
    while (goal < 0 && head < tail) {
      var s = queue[head++];
      for (var k = 0; k < keys.length; k++) {
        var t = image(s, letters[keys[k]], n);
        if (t === 0 || parent[t] !== -1) continue;
        parent[t] = s;
        via[t] = k;
        visited++;
        if (isSingleton(t)) { goal = t; break; }
        queue[tail++] = t;
      }
    }
    if (goal < 0) return { word: null, visited: visited };
    var word = [];
    for (var c = goal; c !== startMask; c = parent[c]) word.push(keys[via[c]]);
    return { word: word.reverse().join(''), visited: visited, state: statesOf(goal, n)[0] };
  }

  /* Greedy reset word: while more than one state is occupied, take the pair of
   * occupied states with the shortest merging word (first such pair in the
   * order 01, 02, ..., 12, ...) and apply that word. Returns { word, steps }
   * or { word: null } if some remaining pair cannot be merged. */
  function greedyReset(letters, n, startMask) {
    var cur = startMask == null ? (1 << n) - 1 : startMask;
    var word = '', steps = [];
    while (!isSingleton(cur)) {
      var best = null, st = statesOf(cur, n);
      for (var i = 0; i < st.length; i++) {
        for (var j = i + 1; j < st.length; j++) {
          var r = shortestReset(letters, n, (1 << st[i]) | (1 << st[j]));
          if (r.word != null && (best == null || r.word.length < best.word.length)) {
            best = { word: r.word, pair: [st[i], st[j]] };
          }
        }
      }
      if (best == null) return { word: null, steps: steps };
      for (var c = 0; c < best.word.length; c++) cur = image(cur, letters[best.word[c]], n);
      word += best.word;
      steps.push(best);
    }
    return { word: word, steps: steps };
  }

  /* Compare two DFAs (null arrow = the word is rejected from there on).
   * Returns the shortest word on which they disagree, or null. */
  function difference(A, B) {
    var keys = Object.keys(B.letters);
    var accA = maskOf(A.accept || []), accB = maskOf(B.accept || []);
    var seen = {}, queue = [[A.start || 0, B.start || 0, '']];
    seen[queue[0][0] + ',' + queue[0][1]] = true;
    for (var h = 0; h < queue.length; h++) {
      var p = queue[h][0], q = queue[h][1], w = queue[h][2];
      var a = p >= 0 && (accA & (1 << p)) !== 0, b = q >= 0 && (accB & (1 << q)) !== 0;
      if (a !== b) return { word: w, mine: a };
      for (var k = 0; k < keys.length; k++) {
        var mp = A.letters[keys[k]];
        var p2 = p < 0 || !mp || mp[p] == null ? -1 : mp[p];
        var q2 = q < 0 || B.letters[keys[k]][q] == null ? -1 : B.letters[keys[k]][q];
        var id = p2 + ',' + q2;
        if (!seen[id]) { seen[id] = true; queue.push([p2, q2, w + keys[k]]); }
      }
    }
    return null;
  }

  /* ---------------------------------------------------------------- helpers */

  var uid = 0;
  var LETTER_SLOTS = 4;

  /* One colour per letter, the same in every figure and in the running text. */
  var BOOK_SLOTS = { a: 0, b: 1, c: 2, d: 3, '0': 0, '1': 1, p: 3, t: 0, g: 1 };
  function slotOf(letter, keys) {
    if (BOOK_SLOTS[letter] != null) return BOOK_SLOTS[letter];
    return keys ? keys.indexOf(letter) % LETTER_SLOTS : 0;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function f(x) { return (Math.round(x * 10) / 10).toString(); }

  function reducedMotion() {
    return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* -------------------------------------------------------------- animation
   * Shared by every figure of the book (Automata.anim). A move is shown in about 0.4 s.
   *   motion()  'full'     animate
   *             'reduced'  the device asks for reduced motion: show the result at once, with a short fade
   *             'off'      the reader switched animation off: show the result at once
   * The reader's choices (on or off, normal or fast) are kept in this browser only. */
  var ANIM_KEY = 'reset-word-anim', SPEED_KEY = 'reset-word-anim-speed';
  var animMem = {}, animListeners = [];
  function stored(key, fallback) {
    if (animMem[key] != null) return animMem[key];
    try { return root.localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    animMem[key] = value;
    try { root.localStorage.setItem(key, value); } catch (e) { /* kept for this visit only */ }
    animListeners = animListeners.filter(function (l) { return l.node.isConnected; });
    animListeners.forEach(function (l) { try { l.fn(); } catch (e) { /* ignore */ } });
  }
  function animOn() { return stored(ANIM_KEY, 'on') !== 'off'; }
  function animFast() { return stored(SPEED_KEY, 'normal') === 'fast'; }
  function motion() { return !animOn() ? 'off' : reducedMotion() ? 'reduced' : 'full'; }
  function speed() { return animFast() ? 2 : 1; }

  /* Calls frame(e, t) on every animation frame for ms milliseconds (t runs from 0 to 1, e is t eased),
   * then done(). finish() jumps to the end at once; cancel() stops without calling anything.
   * A timer ends the run if frames do not arrive, as in a hidden tab. */
  function run(ms, frame, done) {
    var h = { active: true }, t0 = null, raf = null, timer = null;
    function end() {
      if (!h.active) return;
      h.active = false;
      if (raf != null) root.cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (done) done();
    }
    function tick(now) {
      if (!h.active) return;
      if (t0 == null) t0 = now;
      var t = Math.min(1, (now - t0) / ms);
      frame(ease(t), t);
      if (t < 1) raf = root.requestAnimationFrame(tick);
      else { raf = null; end(); }
    }
    h.finish = end;
    h.cancel = function () {
      h.active = false;
      if (raf != null) root.cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    raf = root.requestAnimationFrame(tick);
    timer = setTimeout(end, ms + 300);
    return h;
  }

  /* The pressed button flashes in its own colour, the colour of the arrows that the move follows. */
  function flash(node) {
    if (!node || !node.animate || motion() === 'off') return;
    try {
      var c = root.getComputedStyle(node).color, m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
      var soft = m ? 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',0.4)' : c;
      node.animate([{ backgroundColor: soft, boxShadow: '0 0 0 4px ' + soft }, { boxShadow: '0 0 0 0 transparent' }],
        { duration: 380, easing: 'ease-out' });
    } catch (e) { /* no flash */ }
  }

  /* SVG for the badge that says how many possibilities became one. It fades by itself (css/animate.css). */
  function badge(x, y, count) {
    return '<g class="an-badge" transform="translate(' + f(x) + ' ' + f(y) + ')"><g class="an-badge-in">' +
      '<rect x="-15" y="-8.5" width="30" height="17" rx="8.5" fill="#1c7c54"/>' +
      '<text x="0" y="3.8" fill="#fff" font-size="10.5" font-weight="700" text-anchor="middle">' + count + '→1</text></g></g>';
  }

  /* The small switch "Animation: on / off" and "Speed: normal / fast". before() runs before a change,
   * so that a figure can finish the move it is showing. */
  function controls(before) {
    var row = el('div', 'am-tools an-row');
    var tog = el('button', 'am-tool an-toggle'), spd = el('button', 'am-tool an-speed');
    tog.type = spd.type = 'button';
    function draw() {
      tog.textContent = 'Animation: ' + (animOn() ? 'on' : 'off');
      tog.setAttribute('aria-pressed', animOn());
      tog.title = reducedMotion() ? 'Your device asks for reduced motion, so every move is shown at once.' : 'Show how every move happens, or show its result at once';
      spd.textContent = 'Speed: ' + (animFast() ? 'fast' : 'normal');
      spd.hidden = motion() !== 'full';
    }
    tog.addEventListener('click', function () { if (before) before(); store(ANIM_KEY, animOn() ? 'off' : 'on'); });
    spd.addEventListener('click', function () { if (before) before(); store(SPEED_KEY, animFast() ? 'normal' : 'fast'); });
    row.appendChild(tog);
    row.appendChild(spd);
    animListeners.push({ node: row, fn: draw });
    draw();
    return row;
  }

  /* --------------------------------------------------------------- geometry */

  var R = 17; // state radius

  function layoutPositions(cfg, n) {
    var pos = [], i;
    if (Array.isArray(cfg.layout)) {
      for (i = 0; i < n; i++) pos.push({ x: cfg.layout[i][0], y: cfg.layout[i][1] });
      return pos;
    }
    if (cfg.layout === 'line') {
      for (i = 0; i < n; i++) pos.push({ x: i * 96, y: 0 });
      return pos;
    }
    var rad = n <= 3 ? 58 : n === 4 ? 68 : n <= 6 ? 84 : 84 + (n - 6) * 9;
    for (i = 0; i < n; i++) {
      var t = -Math.PI / 2 + (2 * Math.PI * i) / n;
      pos.push({ x: rad * Math.cos(t), y: rad * Math.sin(t) });
    }
    return pos;
  }

  function arrowHead(tipX, tipY, ux, uy) {
    var bx = tipX - ux * 8, by = tipY - uy * 8;
    return 'M' + f(tipX) + ' ' + f(tipY) +
      'L' + f(bx - uy * 4) + ' ' + f(by + ux * 4) +
      'L' + f(bx + uy * 4) + ' ' + f(by - ux * 4) + 'Z';
  }

  function edgeGeometry(p, q) {
    var dx = q.x - p.x, dy = q.y - p.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / dist, uy = dy / dist;
    var nx = uy, ny = -ux;
    var bend = Math.min(40, 6 + 0.16 * dist);
    var cx = (p.x + q.x) / 2 + nx * bend, cy = (p.y + q.y) / 2 + ny * bend;
    var a = unit(cx - p.x, cy - p.y), b = unit(cx - q.x, cy - q.y);
    var sx = p.x + a.x * (R + 2), sy = p.y + a.y * (R + 2);
    var tipX = q.x + b.x * (R + 3), tipY = q.y + b.y * (R + 3);
    var ex = tipX + b.x * 7, ey = tipY + b.y * 7;
    return {
      line: 'M' + f(sx) + ' ' + f(sy) + 'Q' + f(cx) + ' ' + f(cy) + ' ' + f(ex) + ' ' + f(ey),
      head: arrowHead(tipX, tipY, -b.x, -b.y),
      lx: (p.x + q.x) / 2 + nx * (bend / 2 + 13),
      ly: (p.y + q.y) / 2 + ny * (bend / 2 + 13)
    };
  }

  function loopGeometry(p, theta) {
    var a1 = theta - 0.5, a2 = theta + 0.5;
    var sx = p.x + Math.cos(a1) * (R + 2), sy = p.y + Math.sin(a1) * (R + 2);
    var tipX = p.x + Math.cos(a2) * (R + 3), tipY = p.y + Math.sin(a2) * (R + 3);
    var c1x = p.x + Math.cos(theta - 0.8) * (R + 34), c1y = p.y + Math.sin(theta - 0.8) * (R + 34);
    var c2x = p.x + Math.cos(theta + 0.8) * (R + 34), c2y = p.y + Math.sin(theta + 0.8) * (R + 34);
    var d = unit(tipX - c2x, tipY - c2y);
    var ex = tipX - d.x * 7, ey = tipY - d.y * 7;
    return {
      line: 'M' + f(sx) + ' ' + f(sy) + 'C' + f(c1x) + ' ' + f(c1y) + ' ' + f(c2x) + ' ' + f(c2y) +
        ' ' + f(ex) + ' ' + f(ey),
      head: arrowHead(tipX, tipY, d.x, d.y),
      lx: p.x + Math.cos(theta) * (R + 36),
      ly: p.y + Math.sin(theta) * (R + 36)
    };
  }

  /* Point at time t on the centre-to-centre curve that a token follows. */
  function travel(p, q, theta, t) {
    var u = 1 - t;
    if (p === q) {
      var c1x = p.x + Math.cos(theta - 0.8) * (R + 34), c1y = p.y + Math.sin(theta - 0.8) * (R + 34);
      var c2x = p.x + Math.cos(theta + 0.8) * (R + 34), c2y = p.y + Math.sin(theta + 0.8) * (R + 34);
      var w = 3 * u * t;
      return { x: p.x * (u * u * u + t * t * t) + w * (u * c1x + t * c2x),
               y: p.y * (u * u * u + t * t * t) + w * (u * c1y + t * c2y) };
    }
    var dx = q.x - p.x, dy = q.y - p.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var bend = Math.min(40, 6 + 0.16 * dist);
    var cx = (p.x + q.x) / 2 + (dy / dist) * bend, cy = (p.y + q.y) / 2 - (dx / dist) * bend;
    return { x: u * u * p.x + 2 * u * t * cx + t * t * q.x, y: u * u * p.y + 2 * u * t * cy + t * t * q.y };
  }

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function unit(x, y) {
    var d = Math.sqrt(x * x + y * y) || 1;
    return { x: x / d, y: y / d };
  }

  /* ----------------------------------------------------------------- widget */

  function mount(host, cfg) {
    host.innerHTML = '';
    host.classList.add('am');
    var id = 'am' + (++uid);

    var mode = cfg.mode === 'run' ? 'run' : 'subset';
    var maps = cfg.letters ? JSON.parse(JSON.stringify(cfg.letters)) : null;
    var n;
    if (cfg.family === 'cerny') {
      n = cfg.n || 4;
      maps = cerny(n);
    } else {
      n = Array.isArray(cfg.states) ? cfg.states.length : (cfg.states || maps[Object.keys(maps)[0]].length);
    }
    var labels = Array.isArray(cfg.states) ? cfg.states : statesOf((1 << n) - 1, n).map(String);
    var keys = Object.keys(maps);
    var names = cfg.names || {};
    var accept = cfg.accept ? maskOf(cfg.accept) : null;
    var orig = JSON.stringify(maps), origAccept = accept;
    var showMoves = !!cfg.moves && cfg.mode !== 'run';
    var pos = layoutPositions(cfg, n);
    var isLine = cfg.layout === 'line';
    var typed = cfg.typed != null ? !!cfg.typed : !!(host.closest && host.closest('[data-chapter="c1"][data-words="in"]'));
    var showAll = (cfg.arrows || (mode === 'run' || typed ? 'all' : 'selected')) === 'all';
    var fromBox = false, typeBox = null, typeNote = null;
    var startState = mode === 'run' ? (cfg.start || 0) : null;
    var startMask = mode === 'subset' ? (cfg.start ? maskOf(cfg.start) : (1 << n) - 1) : null;

    var cur = mode === 'run' ? startState : startMask; // run: state index; subset: bitmask
    var stuck = null;                                   // run mode: { state, letter }
    var history = [];                                   // [{ letter, prev }]
    var active = keys[0];
    var playToken = 0;
    var animTimer = null;
    var animFrame = null;
    var MOVE_MS = 420;                                  // one move, at normal speed
    var badgeTimer = null, mergeCount = {};

    /* centre of the drawing, for outward directions */
    var cx0 = 0, cy0 = 0;
    pos.forEach(function (p) { cx0 += p.x / n; cy0 += p.y / n; });

    function outward(i) {
      var dx = pos[i].x - cx0, dy = pos[i].y - cy0;
      if (isLine || dx * dx + dy * dy < 1) return Math.PI / 2;
      return Math.atan2(dy, dx);
    }
    var startDir = cfg.startDir != null ? (cfg.startDir * Math.PI) / 180
      : (mode === 'run' ? (isLine ? Math.PI : outward(startState)) : null);

    function loopDir(i) {
      if (cfg.loopDir && cfg.loopDir[i] != null) return (cfg.loopDir[i] * Math.PI) / 180;
      var t = outward(i);
      if (mode === 'run' && i === startState) {
        var d = Math.atan2(Math.sin(t - startDir), Math.cos(t - startDir));
        if (Math.abs(d) < 0.9) t += 1.35;
      }
      return t;
    }

    /* bounds */
    var pad = R + 46;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pos.forEach(function (p) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    var vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad];

    /* words of the figure: "unit": "rooms" (and "unitMove": "moves") replaces states and letters in the texts */
    var U = cfg.unit ? { one: cfg.unit.replace(/s$/, ''), many: cfg.unit,
      move: (cfg.unitMove || 'moves').replace(/s$/, ''), moves: cfg.unitMove || 'moves' } : null;
    function nMoves(k) { return k + ' ' + (k === 1 ? U.move : U.moves); }

    /* ---- DOM ---- */
    var head = el('div', 'am-head');
    if (cfg.title) head.appendChild(el('span', 'am-title', cfg.title));
    if (cfg.family === 'cerny' && cfg.sizes) {
      var pick = el('label', 'am-pick');
      pick.setAttribute('for', id + '-n');
      pick.appendChild(document.createTextNode(U ? U.many.charAt(0).toUpperCase() + U.many.slice(1) + ' ' : 'States '));
      var sel = el('select');
      sel.id = id + '-n';
      cfg.sizes.forEach(function (s) {
        var o = el('option', null, String(s));
        o.value = s;
        if (s === n) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () {
        var next = {};
        for (var k in cfg) next[k] = cfg[k];
        next.n = parseInt(sel.value, 10);
        if (cfg.titleFor) next.title = cfg.titleFor.replace('{n}', next.n);
        clearTimeout(animTimer);
        playToken++;
        mount(host, next);
      });
      pick.appendChild(sel);
      head.appendChild(pick);
    }
    if (head.childNodes.length) host.appendChild(head);

    var body = el('div', 'am-body');
    var stage = el('div', 'am-stage');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', vb.map(f).join(' '));
    svg.setAttribute('role', 'img');
    svg.style.maxWidth = f(vb[2] * 1.3) + 'px';
    stage.appendChild(svg);
    body.appendChild(stage);

    var side = el('div', 'am-side');
    var keyRow = el('div', 'am-keys');
    var keyButtons = {};
    keys.forEach(function (k, idx) {
      var b = el('button', 'am-key am-l' + slotOf(k, keys), names[k] || k);
      b.type = 'button';
      b.setAttribute('aria-label', 'Apply letter ' + (names[k] || k));
      b.addEventListener('click', function () { stopPlay(); press(k, true); });
      b.addEventListener('mouseenter', function () { preview(k); });
      b.addEventListener('focus', function () { preview(k); });
      keyButtons[k] = b;
      keyRow.appendChild(b);
    });
    side.appendChild(keyRow);
    if (cfg.watch) keyRow.hidden = true;
    var legendItems = {};

    if (typed) {
      keyRow.hidden = true;
      var typeWrap = el('div', 'am-type');
      var typeLab = el('label', 'pz-type-label', 'Type a word. Each letter acts as you type it.');
      typeLab.setAttribute('for', id + '-typed');
      var legend = el('div', 'pz-legend');
      legend.appendChild(el('span', 'pz-legend-label', 'Letters:'));
      keys.forEach(function (k) {
        var item = el('span', 'pz-legend-item am-l' + slotOf(k, keys));
        item.appendChild(el('kbd', null, k));
        if (names[k]) item.appendChild(document.createTextNode(' ' + names[k]));
        item.addEventListener('mouseenter', function () { preview(k); });
        legendItems[k] = item;
        legend.appendChild(item);
      });
      typeBox = el('input', 'pz-word');
      typeBox.type = 'text';
      typeBox.id = id + '-typed';
      typeBox.setAttribute('autocomplete', 'off');
      typeBox.setAttribute('autocapitalize', 'none');
      typeBox.setAttribute('autocorrect', 'off');
      typeBox.setAttribute('spellcheck', 'false');
      typeBox.addEventListener('input', onType);
      typeNote = el('p', 'pz-type-note');
      typeNote.setAttribute('aria-live', 'polite');
      typeWrap.appendChild(typeLab);
      typeWrap.appendChild(legend);
      typeWrap.appendChild(typeBox);
      typeWrap.appendChild(typeNote);
      side.appendChild(typeWrap);
    }

    var tools = el('div', 'am-tools');
    var undoBtn = el('button', 'am-tool', 'Undo');
    undoBtn.type = 'button';
    undoBtn.addEventListener('click', function () { stopPlay(); undo(); });
    undoBtn.hidden = typed || !!cfg.watch;
    var resetBtn = el('button', 'am-tool', 'Start again');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', function () { stopPlay(); reset(); });
    tools.appendChild(undoBtn);
    tools.appendChild(resetBtn);
    if (keys.length > 1) {
      var allLab = el('label', 'am-check');
      var allBox = el('input');
      allBox.type = 'checkbox';
      allBox.id = id + '-all';
      allBox.checked = showAll;
      allLab.setAttribute('for', allBox.id);
      allBox.addEventListener('change', function () { showAll = allBox.checked; render(); });
      allLab.appendChild(allBox);
      allLab.appendChild(document.createTextNode(' all arrows'));
      tools.appendChild(allLab);
    }
    side.appendChild(tools);

    var status = el('div', 'am-status');
    status.setAttribute('aria-live', 'polite');
    side.appendChild(status);
    var trail = el('div', 'am-trail');
    side.appendChild(trail);

    var msg = el('div', 'am-msg');

    if ((cfg.input || cfg.examples) && !typed) {
      var form = el('form', 'am-run');
      if (cfg.input) {
        var lab = el('label', 'am-run-label', 'Run a whole word');
        lab.setAttribute('for', id + '-word');
        var inp = el('input');
        inp.type = 'text';
        inp.id = id + '-word';
        inp.setAttribute('autocomplete', 'off');
        inp.setAttribute('autocapitalize', 'off');
        inp.setAttribute('spellcheck', 'false');
        inp.placeholder = keys.join('') + keys[0];
        var go = el('button', 'am-tool', 'Run');
        go.type = 'submit';
        var rowI = el('div', 'am-run-row');
        rowI.appendChild(inp);
        rowI.appendChild(go);
        form.appendChild(lab);
        form.appendChild(rowI);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var w = inp.value.replace(/\s+/g, '');
          for (var i = 0; i < w.length; i++) {
            if (keys.indexOf(w[i]) < 0) {
              msg.textContent = 'This machine only reads the letters ' + keys.join(', ') + '.';
              return;
            }
          }
          play(w);
        });
      }
      if (cfg.examples) {
        var chips = el('div', 'am-chips');
        cfg.examples.forEach(function (w) {
          var c = el('button', 'am-chip', w === '' ? 'empty word' : w);
          c.type = 'button';
          c.addEventListener('click', function () { play(w); });
          chips.appendChild(c);
        });
        form.appendChild(chips);
      }
      side.appendChild(form);
    }

    var loaded = typeof cfg.demo === 'string' ? cfg.demo : null;
    var playing = false;
    var transport = el('div', 'am-transport');
    var tWord = el('div', 'am-transport-word');
    var tRow = el('div', 'am-transport-row');
    var tPlay = el('button', 'am-tool am-play', 'Play');
    tPlay.type = 'button';
    tPlay.addEventListener('click', function () { if (playing) stopPlay(); else play(); });
    var tStep = el('button', 'am-tool', 'Step');
    tStep.type = 'button';
    tStep.addEventListener('click', function () { stopPlay(); stepLoaded(); });
    var tCount = el('span', 'am-transport-count');
    var tSkip = el('button', 'am-tool an-skip', 'Skip to the end');
    tSkip.type = 'button';
    tSkip.hidden = true;
    tSkip.addEventListener('click', skipToEnd);
    tRow.appendChild(tPlay);
    tRow.appendChild(tStep);
    tRow.appendChild(tSkip);
    tRow.appendChild(tCount);
    transport.appendChild(tWord);
    transport.appendChild(tRow);
    side.appendChild(transport);

    var solveOut = null;
    if (cfg.solver && mode === 'subset') {
      var solveBox = el('div', 'am-solve');
      var solveBtn = el('button', 'am-tool am-solve-btn', 'Find a shortest reset word');
      solveBtn.type = 'button';
      solveOut = el('div', 'am-solve-out');
      solveBtn.addEventListener('click', solve);
      solveBox.appendChild(solveBtn);
      solveBox.appendChild(solveOut);
      side.appendChild(solveBox);
    }
    side.appendChild(msg);
    if (cfg.animControls) side.appendChild(controls(function () { render(); }));
    body.appendChild(side);
    host.appendChild(body);

    var extra = el('div', 'am-extra');
    var editCells = {}, acceptBoxes = [], readoutBox = null, checkOut = null, bestRt = -1;
    var pairsBox = null, pairCells = {}, pairBest = {}, pairMarks = {}, pairReveal = false, pairMin = null, pairMsg = null, markRound = 0;
    if (cfg.edit) buildEditor();
    if (cfg.pairs && mode === 'subset') buildPairs();
    if (cfg.greedy && mode === 'subset') buildGreedy();
    if (extra.childNodes.length) host.appendChild(extra);

    if (cfg.pick && mode === 'subset') {
      svg.addEventListener('click', function (e) {
        var t = e.target && e.target.getAttribute ? e.target.getAttribute('data-i') : null;
        if (t == null) return;
        var bit = 1 << (+t);
        var base = history.length ? 0 : startMask;
        if (cfg.pick === 2 && statesOf(base, n).length >= 2 && !(base & bit)) base = 0;
        var next = base ^ bit;
        if (next === 0) next = bit;
        stopPlay();
        setStart(next);
      });
    }

    function setStart(mask) {
      startMask = mask;
      loaded = null;
      reset();
    }

    /* ---- editable transition table ---- */

    function cellText(v) { return v == null ? '–' : labels[v]; }

    function buildEditor() {
      var wrap = el('div', 'am-edit');
      wrap.appendChild(el('div', 'am-extra-label', cfg.editLabel || 'Transition table: press a cell to change where that arrow goes'));
      var tbl = el('table', 'am-table');
      var hr = el('tr');
      hr.appendChild(el('th', null, U ? U.one : 'state'));
      var canEdit = function (k) { return !cfg.editKeys || cfg.editKeys.indexOf(k) >= 0; };
      keys.forEach(function (k) {
        var th = el('th', 'am-l' + slotOf(k, keys), names[k] || k);
        hr.appendChild(th);
      });
      if (cfg.editAccept) hr.appendChild(el('th', null, 'accepts'));
      tbl.appendChild(hr);
      for (var i = 0; i < n; i++) (function (i) {
        var tr = el('tr');
        tr.appendChild(el('th', null, labels[i]));
        keys.forEach(function (k) {
          var td = el('td');
          if (!canEdit(k)) {   /* a fixed column: plain text, not a button */
            td.appendChild(el('span', 'am-cell-fixed am-l' + slotOf(k, keys), cellText(maps[k][i])));
            tr.appendChild(td);
            return;
          }
          var b = el('button', 'am-cell am-l' + slotOf(k, keys), cellText(maps[k][i]));
          b.type = 'button';
          b.setAttribute('aria-label', 'Arrow ' + (names[k] || k) + ' from state ' + labels[i] + ': press to change');
          b.addEventListener('click', function () {
            var v = maps[k][i];
            var nx = v == null ? 0 : v + 1;
            if (nx >= n) nx = cfg.editNull ? null : 0;
            maps[k][i] = nx;
            afterEdit();
          });
          editCells[k + i] = b;
          td.appendChild(b);
          tr.appendChild(td);
        });
        if (cfg.editAccept) {
          var tda = el('td');
          var cb = el('input');
          cb.type = 'checkbox';
          cb.checked = accept != null && (accept & (1 << i)) !== 0;
          cb.setAttribute('aria-label', 'State ' + labels[i] + ' is accepting');
          cb.addEventListener('change', function () {
            accept = (accept || 0) & ~(1 << i);
            if (cb.checked) accept |= 1 << i;
            afterEdit();
          });
          acceptBoxes.push(cb);
          tda.appendChild(cb);
          tr.appendChild(tda);
        }
        tbl.appendChild(tr);
      })(i);
      var tw = el('div', 'am-table-wrap');
      tw.appendChild(tbl);
      wrap.appendChild(tw);
      var row = el('div', 'am-tools');
      var back = el('button', 'am-tool', 'Restore the original table');
      back.type = 'button';
      back.addEventListener('click', function () {
        maps = JSON.parse(orig);
        accept = origAccept;
        afterEdit();
      });
      row.appendChild(back);
      if (cfg.target) {
        var chk = el('button', 'am-tool am-play', 'Check my machine');
        chk.type = 'button';
        chk.addEventListener('click', checkTarget);
        row.appendChild(chk);
      }
      wrap.appendChild(row);
      if (cfg.target) { checkOut = el('div', 'am-solve-out'); wrap.appendChild(checkOut); }
      if (cfg.readout) { readoutBox = el('div', 'am-readout'); readoutBox.setAttribute('aria-live', 'polite'); wrap.appendChild(readoutBox); }
      extra.appendChild(wrap);
    }

    function afterEdit() {
      stopPlay();
      loaded = null;
      keys.forEach(function (k) {
        for (var i = 0; i < n; i++) if (editCells[k + i]) editCells[k + i].textContent = cellText(maps[k][i]);
      });
      acceptBoxes.forEach(function (cb, i) { cb.checked = accept != null && (accept & (1 << i)) !== 0; });
      if (checkOut) checkOut.innerHTML = '';
      if (solveOut) solveOut.innerHTML = '';
      pairMin = null; pairMarks = {}; pairBest = {}; markRound = 0;
      if (pairMsg) pairMsg.textContent = '';
      reset();
      renderReadout();
    }

    function renderReadout() {
      if (!readoutBox) return;
      if (cfg.readout === 'rt') {
        var res = shortestReset(maps, n, (1 << n) - 1);
        if (res.word == null) {
          readoutBox.innerHTML = U ? '<b>No answer.</b> This puzzle cannot be solved.' : '<b>No reset word.</b> This machine cannot be synchronized.';
        } else if (U) {
          if (res.word.length > bestRt) bestRt = res.word.length;
          readoutBox.innerHTML = 'The solver needs <b>' + nMoves(res.word.length) + '</b>: <span class="am-word">' + wordHTML(res.word) + '</span>.' +
            (cfg.goalRt != null && res.word.length >= cfg.goalRt ? ' <span class="am-pill yes">the largest possible</span>' : '');
        } else {
          if (res.word.length > bestRt) bestRt = res.word.length;
          readoutBox.innerHTML = 'Shortest reset word: <span class="am-word">' + (res.word ? wordHTML(res.word) : 'the empty word') +
            '</span>, length <b>' + res.word.length + '</b>.' +
            (cfg.goalRt != null && res.word.length >= cfg.goalRt ? ' <span class="am-pill yes">the largest possible</span>' : '');
        }
        if (bestRt >= 0) readoutBox.innerHTML += (U ? '<br>Your best score so far: <b>' : '<br>Slowest machine you have built so far: <b>') + bestRt + '</b>.';
      } else if (cfg.readout === 'repeat') {
        var seen = {}, q = startState, path = [];
        while (q != null && seen[q] == null) { seen[q] = path.length; path.push(q); q = maps[keys[0]][q]; }
        if (q == null) { readoutBox.innerHTML = 'The token gets stuck after ' + (path.length - 1) + ' presses.'; return; }
        var j = path.length, i0 = seen[q];
        readoutBox.innerHTML = 'From state ' + esc(labels[startState]) + ' the token visits <b>' +
          path.concat([q]).map(function (s) { return esc(labels[s]); }).join(' → ') + '</b>.<br>First repeat at press <b>' + j +
          '</b>: state ' + esc(labels[q]) + ' was already visited after ' + i0 + (i0 === 1 ? ' press' : ' presses') +
          '. Run-up ' + i0 + ', loop of length ' + (j - i0) + '.' +
          (j === n ? ' <span class="am-pill yes">the latest possible</span>' : '');
      }
    }

    function checkTarget() {
      var T = cfg.target;
      var d = difference({ letters: maps, start: startState, accept: statesOf(accept || 0, n) }, T);
      checkOut.innerHTML = '';
      if (d == null) {
        checkOut.appendChild(el('p', null, 'Correct. Your machine accepts exactly the words it should' + (T.yes ? ': ' + T.yes : '') + '.'));
        return;
      }
      var p = el('p');
      p.innerHTML = 'Not yet. Take ' + (d.word === '' ? 'the empty word' : 'the word <span class="am-word">' + wordHTML(d.word) + '</span>') +
        ': your machine ' + (d.mine ? 'accepts' : 'rejects') + ' it, but it should be ' + (d.mine ? 'rejected' : 'accepted') + '.';
      checkOut.appendChild(p);
      if (d.word !== '') {
        var b = el('button', 'am-tool', 'Run that word');
        b.type = 'button';
        b.addEventListener('click', function () { play(d.word); });
        checkOut.appendChild(b);
      }
    }

    /* ---- the grid of pairs ---- */

    function pairKey(i, j) { return i < j ? i + '-' + j : j + '-' + i; }

    function minima() {
      if (pairMin) return pairMin;
      pairMin = {};
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
        pairMin[pairKey(i, j)] = shortestReset(maps, n, (1 << i) | (1 << j)).word;
      }
      return pairMin;
    }

    function buildPairs() {
      pairsBox = el('div', 'am-pairs');
      pairsBox.appendChild(el('div', 'am-extra-label', cfg.pairs === 'mark'
        ? 'All pairs of states. Press a pair to colour it.'
        : 'All pairs of states. Press a pair to put the two tokens there.'));
      var grid = el('div', 'am-pairgrid');
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) (function (i, j) {
        var b = el('button', 'am-pair');
        b.type = 'button';
        b.addEventListener('click', function () { stopPlay(); clickPair(i, j); });
        pairCells[pairKey(i, j)] = b;
        grid.appendChild(b);
      })(i, j);
      pairsBox.appendChild(grid);
      var row = el('div', 'am-tools');
      if (cfg.pairs === 'mark') {
        var rb = el('button', 'am-tool', 'Colour every pair that is allowed now');
        rb.type = 'button';
        rb.addEventListener('click', markRoundAll);
        var cl = el('button', 'am-tool', 'Clear the colours');
        cl.type = 'button';
        cl.addEventListener('click', function () { pairMarks = {}; markRound = 0; pairMsg.textContent = ''; renderPairs(); });
        row.appendChild(rb); row.appendChild(cl);
      } else {
        var rv = el('button', 'am-tool', 'Show the fewest letters for each pair');
        rv.type = 'button';
        rv.addEventListener('click', function () {
          pairReveal = !pairReveal;
          rv.textContent = pairReveal ? 'Hide the fewest letters' : 'Show the fewest letters for each pair';
          renderPairs();
        });
        var allb = el('button', 'am-tool', 'Put a token on every state');
        allb.type = 'button';
        allb.addEventListener('click', function () { stopPlay(); setStart((1 << n) - 1); });
        row.appendChild(rv); row.appendChild(allb);
      }
      pairsBox.appendChild(row);
      pairMsg = el('div', 'am-readout');
      pairMsg.setAttribute('aria-live', 'polite');
      pairsBox.appendChild(pairMsg);
      extra.appendChild(pairsBox);
    }

    function pairLetters(i, j) {
      var direct = [], via = [], where = [];
      keys.forEach(function (k) {
        var a = maps[k][i], b = maps[k][j];
        if (a == null || b == null) return;
        if (a === b) direct.push(k);
        else {
          if (pairMarks[pairKey(a, b)]) via.push([k, a, b]);
          where.push((names[k] || k) + ' sends it to {' + labels[Math.min(a, b)] + ', ' + labels[Math.max(a, b)] + '}');
        }
      });
      return { direct: direct, via: via, where: where };
    }

    function clickPair(i, j) {
      var key = pairKey(i, j);
      setStart((1 << i) | (1 << j));
      if (cfg.pairs !== 'mark' || pairMarks[key]) return;
      var info = pairLetters(i, j), name = '{' + labels[i] + ', ' + labels[j] + '}';
      if (info.direct.length) {
        pairMarks[key] = 1;
        pairMsg.textContent = 'Yes: ' + (names[info.direct[0]] || info.direct[0]) + ' merges ' + name + ' at once.';
      } else if (info.via.length) {
        var v = info.via[0];
        pairMarks[key] = 1;
        pairMsg.textContent = 'Yes: ' + (names[v[0]] || v[0]) + ' sends ' + name + ' to the green pair {' +
          labels[Math.min(v[1], v[2])] + ', ' + labels[Math.max(v[1], v[2])] + '}.';
      } else {
        pairMsg.textContent = 'Not yet. No letter merges ' + name + ', and ' + info.where.join(', ') + '. None of these is green.';
      }
      renderPairs();
      finishMarks(false);
    }

    function markRoundAll() {
      var add = [];
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
        if (pairMarks[pairKey(i, j)]) continue;
        var info = pairLetters(i, j);
        if (info.direct.length || info.via.length) add.push(pairKey(i, j));
      }
      if (add.length) {
        markRound++;
        add.forEach(function (k) { pairMarks[k] = 1; });
        pairMsg.textContent = 'Coloured ' + add.length + (add.length === 1 ? ' pair.' : ' pairs.');
      }
      renderPairs();
      finishMarks(add.length === 0);
    }

    function finishMarks(stalled) {
      var total = n * (n - 1) / 2, done = Object.keys(pairMarks).length;
      if (done === total) {
        pairMsg.textContent += ' All ' + total + ' pairs are green. Every pair can be merged, so this machine has a reset word.';
      } else if (stalled) {
        pairMsg.textContent = 'Nothing more can be coloured. The ' + (total - done) + ' white ' + (total - done === 1 ? 'pair' : 'pairs') +
          ' can never be merged, so this machine has no reset word.';
      }
    }

    function renderPairs() {
      var sm = statesOf(startMask, n);
      if (cfg.pairs === 'explore' && sm.length === 2 && history.length && isSingleton(cur)) {
        var key0 = pairKey(sm[0], sm[1]);
        if (pairBest[key0] == null || history.length < pairBest[key0]) pairBest[key0] = history.length;
      }
      var min = pairReveal ? minima() : null;
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
        var key = pairKey(i, j), b = pairCells[key];
        var html = '<span class="am-pair-name">' + esc(labels[i]) + ' ' + esc(labels[j]) + '</span>';
        var cls = 'am-pair';
        if (cfg.pairs === 'mark') {
          if (pairMarks[key]) { cls += ' marked'; html += '<span class="am-pair-sub">✓</span>'; }
        } else {
          if (min) html += '<span class="am-pair-sub">' + (min[key] == null ? 'never' : 'fewest ' + min[key].length) + '</span>';
          if (pairBest[key] != null) { cls += ' marked'; html += '<span class="am-pair-sub">you ' + pairBest[key] + '</span>'; }
        }
        if (sm.length === 2 && sm[0] === i && sm[1] === j) cls += ' current';
        b.className = cls;
        b.innerHTML = html;
      }
    }

    function buildGreedy() {
      var box = el('div', 'am-solve');
      var gb = el('button', 'am-tool am-solve-btn', 'Build a reset word pair by pair');
      gb.type = 'button';
      var out = el('div', 'am-solve-out');
      gb.addEventListener('click', function () {
        stopPlay();
        var g = greedyReset(maps, n);
        out.innerHTML = '';
        if (g.word == null) { out.appendChild(el('p', null, 'Some pair cannot be merged, so there is no reset word.')); return; }
        var best = shortestReset(maps, n, (1 << n) - 1);
        var p = el('p');
        p.innerHTML = 'Pair by pair: ' + g.steps.map(function (s) {
          return 'merge {' + labels[s.pair[0]] + ', ' + labels[s.pair[1]] + '} with <span class="am-word">' + wordHTML(s.word) + '</span>';
        }).join('; then ') + '. Total length <b>' + g.word.length + '</b>. The shortest reset word has length <b>' + best.word.length + '</b>.';
        out.appendChild(p);
        var pb = el('button', 'am-tool', 'Load it into the player');
        pb.type = 'button';
        pb.addEventListener('click', function () { startMask = (1 << n) - 1; play(g.word); });
        out.appendChild(pb);
      });
      box.appendChild(gb);
      box.appendChild(out);
      extra.appendChild(box);
    }

    /* ---- behaviour ---- */

    function occupied() {
      if (mode === 'run') return stuck ? [] : [cur];
      return statesOf(cur, n);
    }

    function word() {
      return history.map(function (h) { return h.letter; }).join('');
    }

    function preview(k) {
      if (active === k) return;
      active = k;
      if (!showAll) render();
    }

    function press(k, animate) {
      msg.textContent = '';
      if (animate && !(mode === 'run' && stuck)) { flash(keyButtons[k]); flash(legendItems[k]); }
      if (mode === 'run') {
        if (stuck) return;
        var t = maps[k][cur];
        history.push({ letter: k, prev: cur });
        active = k;
        if (t == null) { stuck = { state: cur, letter: k }; render(); return; }
        var from = cur;
        cur = t;
        render(animate ? [[from, t]] : null);
      } else {
        var before = statesOf(cur, n);
        history.push({ letter: k, prev: cur });
        active = k;
        cur = image(cur, maps[k], n);
        var moves = [];
        before.forEach(function (s) { if (maps[k][s] != null) moves.push([s, maps[k][s]]); });
        render(animate ? moves : null);
      }
    }

    function undo() {
      var h = history.pop();
      if (!h) return;
      cur = h.prev;
      stuck = null;
      msg.textContent = '';
      render();
    }

    function reset() {
      history = [];
      stuck = null;
      cur = mode === 'run' ? startState : startMask;
      msg.textContent = '';
      render();
    }

    /* ---- player: a loaded word that can be played, paused and stepped ---- */

    /* The typed word is the list of letters applied: a new letter is applied,
     * and a changed or deleted letter takes back everything from that letter on. */
    function onType() {
      stopPlay();
      var raw = typeBox.value, clean = raw.toLowerCase().replace(/\s+/g, '');
      if (clean !== raw) {
        var at = typeBox.selectionStart;
        typeBox.value = clean;
        if (clean.length === raw.length && at != null) { try { typeBox.setSelectionRange(at, at); } catch (e) { /* ignore */ } }
      }
      var good = 0;
      while (good < clean.length && keys.indexOf(clean.charAt(good)) >= 0) good++;
      var target = clean.slice(0, good), bad = good < clean.length ? clean.charAt(good) : null;
      var w = word(), c = 0;
      while (c < w.length && c < target.length && w.charAt(c) === target.charAt(c)) c++;
      fromBox = true;
      if (c < w.length) {
        while (history.length > c) { cur = history.pop().prev; }
        stuck = null;
        render();
      }
      typeBox.classList.toggle('bad', !!bad);
      typeNote.textContent = bad ? (/[a-z]/.test(bad) ? 'The letter ' + bad : '"' + bad + '"') + ' is not a letter of this machine. It reads only ' +
        keys.join(keys.length > 2 ? ', ' : ' and ') + '.' : '';
      var token = playToken;
      (function next() {
        if (token !== playToken || stuck || history.length >= target.length) return;
        press(target.charAt(history.length), true);
        setTimeout(next, motion() !== 'full' ? 250 : (MOVE_MS + 120) / speed());
      })();
    }

    function stopPlay() {
      fromBox = false;
      playToken++;
      if (playing) { playing = false; renderTransport(); }
    }

    /* how many letters of the loaded word have been applied; -1 if the reader has left it */
    function progress() {
      var w = word();
      return loaded != null && loaded.slice(0, w.length) === w ? w.length : -1;
    }

    function stepLoaded() {
      if (loaded == null || loaded.length === 0) return false;
      if (progress() < 0 || progress() >= loaded.length) reset();
      press(loaded[progress()], true);
      return progress() < loaded.length && !stuck;
    }

    function load(w) {
      stopPlay();
      loaded = w;
      reset();
    }

    function play(w) {
      if (w != null) load(w);
      if (loaded == null || loaded.length === 0) { renderTransport(); return; }
      stopPlay();
      if (progress() < 0 || progress() >= loaded.length) reset();
      var token = playToken;
      playing = true;
      renderTransport();
      (function step() {
        if (token !== playToken) return;
        var more = stepLoaded();
        if (token !== playToken) return;
        if (more) setTimeout(step, motion() !== 'full' ? 700 : (MOVE_MS + 300) / speed());
        else { playing = false; renderTransport(); }
      })();
    }

    /* the rest of the loaded word, applied at once */
    function skipToEnd() {
      if (loaded == null || progress() < 0) return;
      stopPlay();
      var guard = loaded.length;
      while (progress() >= 0 && progress() < loaded.length && !stuck && guard-- > 0) press(loaded[progress()], false);
      renderTransport();
    }

    function renderTransport() {
      if (loaded == null || loaded.length === 0) { transport.hidden = true; return; }
      transport.hidden = false;
      tSkip.hidden = !playing;
      var done = progress();
      var html = '', tm = startMask;
      for (var i = 0; i < loaded.length; i++) {
        var mvc = '';
        if (showMoves && done >= 0 && i < done && maps[loaded[i]]) {
          var szb = statesOf(tm, n).length;
          tm = image(tm, maps[loaded[i]], n);
          mvc = statesOf(tm, n).length < szb ? ' mvp' : ' mvs';
        }
        html += '<span class="am-l' + slotOf(loaded[i], keys) + mvc + (done >= 0 && i < done ? ' done' : '') +
          (done >= 0 && i === done - 1 ? ' now' : '') + '">' + esc(loaded[i]) + '</span>';
      }
      tWord.innerHTML = html;
      tPlay.textContent = playing ? 'Pause' : (done > 0 && done < loaded.length ? 'Resume' : 'Play');
      tStep.disabled = playing;
      tCount.textContent = done < 0 ? 'not following this word' : 'step ' + done + ' of ' + loaded.length;
    }

    function solve() {
      if (n > 16) {
        solveOut.textContent = 'This automaton is too large for an exhaustive search in the browser.';
        return;
      }
      var res = shortestReset(maps, n, startMask);
      solveOut.innerHTML = '';
      if (res.word == null) {
        solveOut.appendChild(el('p', null, U
          ? 'No list of ' + U.moves + ' works. The search followed every set of ' + U.many + ' that can come up (' +
            res.visited + ' of them) and never arrived at a single ' + U.one + '.'
          : 'No reset word exists. The search followed every reachable set of states (' +
            res.visited + ' of them) and never arrived at a single state.'));
        return;
      }
      var p = el('p');
      p.innerHTML = U
        ? 'The solver needs <b>' + nMoves(res.word.length) + '</b>: <span class="am-word">' + wordHTML(res.word) +
          '</span>. Every start ends in ' + U.one + ' ' + esc(labels[res.state]) + '.'
        : 'A shortest reset word is <span class="am-word">' + wordHTML(res.word) +
          '</span>, of length <b>' + res.word.length + '</b>. It sends every state to state ' +
          esc(labels[res.state]) + '. The search visited ' + res.visited + ' sets of states.';
      solveOut.appendChild(p);
      var playBtn = el('button', 'am-tool', 'Load it into the player');
      playBtn.type = 'button';
      playBtn.addEventListener('click', function () { play(res.word); });
      solveOut.appendChild(playBtn);
    }

    function wordHTML(w) {
      var out = '';
      for (var i = 0; i < w.length; i++) {
        out += '<span class="am-l' + slotOf(w[i], keys) + '">' + esc(names[w[i]] ? names[w[i]] + ' ' : w[i]) + '</span>';
      }
      return out;
    }

    function setText(mask) {
      return '{' + statesOf(mask, n).map(function (s) { return labels[s]; }).join(', ') + '}';
    }

    /* ---- drawing ---- */

    function edgesSVG() {
      var shown = showAll ? keys : [active];
      var groups = {};
      var order = [];
      shown.forEach(function (k) {
        for (var i = 0; i < n; i++) {
          var j = maps[k][i];
          if (j == null) continue;
          var key = i + '>' + j;
          if (!groups[key]) { groups[key] = { i: i, j: j, ks: [] }; order.push(key); }
          groups[key].ks.push(k);
        }
      });
      var out = '';
      order.forEach(function (key) {
        var g = groups[key];
        var geo = g.i === g.j ? loopGeometry(pos[g.i], loopDir(g.i)) : edgeGeometry(pos[g.i], pos[g.j]);
        var cls = g.ks.length === 1 ? 'am-l' + slotOf(g.ks[0], keys) : 'am-lmix';
        out += '<g class="am-edge ' + cls + '"><path class="am-edge-line" d="' + geo.line + '"/>' +
          '<path class="am-edge-head" d="' + geo.head + '"/>';
        if (showAll) {
          out += '<text class="am-edge-label" x="' + f(geo.lx) + '" y="' + f(geo.ly) + '">' +
            esc(g.ks.join(', ')) + '</text>';
        }
        out += '</g>';
      });
      return out;
    }

    function mergesOf(moves) {
      var hits = {}, out = [];
      moves.forEach(function (m) { if (!hits[m[1]]) hits[m[1]] = {}; hits[m[1]][m[0]] = true; });
      mergeCount = {};
      Object.keys(hits).forEach(function (s) {
        var c = Object.keys(hits[s]).length;
        if (c > 1) { out.push(+s); mergeCount[s] = c; }
      });
      return out;
    }

    function render(moves, merged) {
      clearTimeout(animTimer);
      clearTimeout(badgeTimer);
      if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
      var how = moves && moves.length ? motion() : 'off';
      if (how === 'reduced' && !merged) merged = mergesOf(moves);   /* no movement, but the merge is still marked */
      var occ = occupied();
      var occMask = maskOf(occ);
      var out = edgesSVG();

      if (mode === 'run') {
        var p = pos[startState];
        var ux = Math.cos(startDir), uy = Math.sin(startDir);
        out += '<g class="am-start"><path class="am-edge-line" d="M' + f(p.x + ux * (R + 30)) + ' ' +
          f(p.y + uy * (R + 30)) + 'L' + f(p.x + ux * (R + 10)) + ' ' + f(p.y + uy * (R + 10)) + '"/>' +
          '<path class="am-edge-head" d="' + arrowHead(p.x + ux * (R + 3), p.y + uy * (R + 3), -ux, -uy) + '"/></g>';
      }

      var i;
      for (i = 0; i < n; i++) {
        if (accept != null && (accept & (1 << i))) {
          out += '<circle class="am-accept" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + (R + 4.5) + '"/>';
        }
        out += '<circle class="am-node' + (cfg.pick ? ' pickable' : '') + '" data-i="' + i + '" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + R + '"/>';
      }

      var animate = how === 'full';
      var tokens = animate ? moves.map(function (m) { return m[0]; }) : occ;
      tokens.forEach(function (s) {
        out += '<circle class="am-token" r="' + (R - 3.5) + '" style="transform:translate(' +
          f(pos[s].x) + 'px,' + f(pos[s].y) + 'px)"/>';
      });

      var labelOn = animate ? 0 : occMask;
      for (i = 0; i < n; i++) {
        out += '<text class="am-label' + (labelOn & (1 << i) ? ' on' : '') + '" x="' + f(pos[i].x) +
          '" y="' + f(pos[i].y) + '">' + esc(labels[i]) + '</text>';
      }
      if (merged) {
        merged.forEach(function (s) {
          out += '<circle class="am-pulse" cx="' + f(pos[s].x) + '" cy="' + f(pos[s].y) + '" r="' + (R + 2) + '"/>';
          if (mergeCount[s]) {   /* how many possibilities became one */
            out += badge(pos[s].x + R + 4, pos[s].y - R - 2, mergeCount[s]);
          }
        });
        badgeTimer = setTimeout(function () {
          var old = svg.querySelectorAll('.an-badge');
          for (var b = 0; b < old.length; b++) old[b].parentNode.removeChild(old[b]);
        }, 1400);
      }
      svg.innerHTML = out;
      svg.setAttribute('aria-label', describe());

      if (animate) {
        /* every token slides along its own arrow; tokens that share a target merge there */
        var nodes = svg.querySelectorAll('.am-token');
        var mergedNow = mergesOf(moves), ms = MOVE_MS / speed();
        var t0 = null;
        var frame = function (now) {
          if (t0 == null) t0 = now;
          var t = Math.min(1, (now - t0) / ms);
          var e = ease(t);
          for (var j = 0; j < nodes.length; j++) {
            var a = moves[j][0], b = moves[j][1];
            var pt = travel(pos[a], pos[b], loopDir(a), e);
            nodes[j].style.transform = 'translate(' + f(pt.x) + 'px,' + f(pt.y) + 'px)';
          }
          if (t < 1) animFrame = requestAnimationFrame(frame);
          else { animFrame = null; render(null, mergedNow); }
        };
        animFrame = requestAnimationFrame(frame);
        /* fallback if the tab is hidden and frames do not run */
        animTimer = setTimeout(function () { render(null, mergedNow); }, ms + 400);
      }
      renderStatus();
    }

    function describe() {
      if (mode === 'run') {
        return stuck ? 'Automaton diagram. The machine is stuck.' : 'Automaton diagram. Current state ' + labels[cur] + '.';
      }
      return 'Automaton diagram. Occupied states ' + setText(cur) + '.';
    }

    function renderStatus() {
      renderTransport();
      var w = word();
      if (typeBox && !fromBox) {
        if (typeBox.value !== w) typeBox.value = w;
        typeBox.classList.remove('bad');
        typeNote.textContent = w ? '' : 'To take a letter back, delete it.';
      }
      var k = w.length;
      undoBtn.disabled = k === 0;
      resetBtn.disabled = k === 0;
      keys.forEach(function (key) { keyButtons[key].disabled = !!stuck; });
      status.className = 'am-status';

      if (mode === 'run') {
        if (stuck) {
          status.classList.add('is-stuck');
          status.innerHTML = '<b>Stuck.</b> State ' + esc(labels[stuck.state]) + ' has no arrow for ' +
            esc(names[stuck.letter] || stuck.letter) + '. Press Undo to step back.';
        } else {
          var verdict = '';
          if (accept != null) {
            var ok = (accept & (1 << cur)) !== 0;
            verdict = ' <span class="am-pill ' + (ok ? 'yes' : 'no') + '">' + (ok ? 'accepted' : 'not accepted') + '</span>';
            if (ok) status.classList.add('is-done');
          }
          status.innerHTML = (k === 0 ? 'At the start, in state <b>' : 'Now in state <b>') + esc(labels[cur]) +
            '</b> after ' + (k === 0 ? 'the empty word' : k + (k === 1 ? ' letter' : ' letters')) + '.' + verdict;
        }
        var t = '<span class="am-step">' + esc(labels[startState]) + '</span>';
        var q = startState;
        history.forEach(function (h, idx) {
          var nxt = maps[h.letter][h.prev];
          t += arrowHTML(h.letter) + '<span class="am-step">' + (nxt == null ? '?' : esc(labels[nxt])) + '</span>';
          q = nxt;
        });
        trail.innerHTML = t;
      } else {
        var count = statesOf(cur, n).length;
        if (count === 1 && k > 0) {
          status.classList.add('is-done');
          status.innerHTML = U
            ? '<b>Done.</b> <span class="am-word">' + wordHTML(w) + '</span> is a reset word of <b>' + nMoves(k) +
              '</b>: every start ends in ' + U.one + ' ' + esc(labels[statesOf(cur, n)[0]]) + '.'
            : '<b>Synchronized.</b> <span class="am-word">' + wordHTML(w) +
              '</span> is a reset word of length <b>' + k + '</b>: every start ends in state ' +
              esc(labels[statesOf(cur, n)[0]]) + '.';
        } else if (count === 0) {
          status.innerHTML = 'No state is occupied.';
        } else {
          status.innerHTML = U
            ? '<b>' + count + '</b> ' + (count === 1 ? U.one : U.many) + ' possible after ' + (k === 0 ? 'no ' + U.moves : nMoves(k)) + '.'
            : '<b>' + count + '</b> ' + (count === 1 ? 'state' : 'states') + ' occupied after ' +
              (k === 0 ? 'no letters' : k + (k === 1 ? ' letter' : ' letters')) + '.';
        }
        var s = '<span class="am-step">' + esc(setText(startMask)) + '</span>';
        var m = startMask, nSetup = 0, nPay = 0;
        history.forEach(function (h) {
          var before = statesOf(m, n).length;
          m = image(m, maps[h.letter], n);
          var pay = statesOf(m, n).length < before;
          if (pay) nPay++; else nSetup++;
          s += arrowHTML(h.letter, showMoves ? (pay ? 'pay' : 'setup') : null) + '<span class="am-step">' + esc(setText(m)) + '</span>';
        });
        if (showMoves && k > 0) {
          s += '<span class="am-tally"><span class="mv mv-setup">↻ ' + nSetup + ' setup</span> · <span class="mv mv-pay">✦ ' + nPay + ' payoff</span></span>';
        }
        trail.innerHTML = s;
        if (pairsBox) renderPairs();
      }
    }

    function arrowHTML(k, mark) {
      return '<span class="am-arrow am-l' + slotOf(k, keys) + '">' +
        '<span class="am-arrow-letter">' + esc(names[k] || k) + '</span>→</span>' +
        (mark ? '<span class="mv mv-' + mark + '" title="' + (mark === 'pay' ? 'payoff move: two tokens merged' : 'setup move: nothing merged') + '">' +
          (mark === 'pay' ? '✦' : '↻') + '</span>' : '');
    }

    render();
    renderReadout();
    return { press: press, reset: reset, undo: undo, play: play, word: word };
  }

  /* A letter drawn as a function: one column of states before, one after.
   *   { "letter": "b", "map": [0,1,2,0], "states": [...], "occupied": [0,1,2,3] }
   * With "occupied", the chosen states are filled on the left and their images on the right. */
  function mountMap(host, cfg) {
    var map = cfg.map, n = map.length;
    var labels = cfg.states || map.map(function (_, i) { return String(i); });
    var r = 14, x1 = 46, x2 = 190, gap = 40, top = 44;
    var occ = cfg.occupied ? maskOf(cfg.occupied) : 0;
    var img = cfg.occupied ? image(occ, map, n) : 0;
    var slot = slotOf(cfg.letter, null);
    var h = top + (n - 1) * gap + 30;
    var out = '<svg class="fig-svg am-map" viewBox="0 0 236 ' + h + '" style="max-width:' + (cfg.occupied ? 300 : 280) + 'px" role="img" aria-label="' +
      esc('Letter ' + cfg.letter + ' as a function: ' + map.map(function (j, i) { return labels[i] + ' goes to ' + labels[j]; }).join(', ')) + '">';
    out += '<text class="am-map-head" x="' + x1 + '" y="16">' + esc(cfg.before || 'before') + '</text>' +
      '<text class="am-map-head" x="' + x2 + '" y="16">' + esc(cfg.after || 'after') + '</text>' +
      '<text class="am-map-head am-l' + slot + '" x="' + (x1 + x2) / 2 + '" y="16">' + esc(cfg.letter) + '</text>';
    var i;
    for (i = 0; i < n; i++) {
      var y1 = top + i * gap, y2 = top + map[i] * gap;
      var d = unit(x2 - x1, y2 - y1);
      var tipX = x2 - d.x * (r + 3), tipY = y2 - d.y * (r + 3);
      var faded = cfg.occupied && !(occ & (1 << i));
      out += '<g class="am-edge am-l' + slot + (faded ? ' faded' : '') + '"><path class="am-edge-line" d="M' + f(x1 + d.x * (r + 2)) + ' ' + f(y1 + d.y * (r + 2)) +
        'L' + f(tipX - d.x * 7) + ' ' + f(tipY - d.y * 7) + '"/><path class="am-edge-head" d="' + arrowHead(tipX, tipY, d.x, d.y) + '"/></g>';
    }
    for (i = 0; i < n; i++) {
      var y = top + i * gap;
      [[x1, occ], [x2, img]].forEach(function (c) {
        var on = c[1] & (1 << i);
        out += '<circle class="am-node" cx="' + c[0] + '" cy="' + y + '" r="' + r + '"/>' +
          (on ? '<circle class="am-token" cx="' + c[0] + '" cy="' + y + '" r="' + (r - 3) + '"/>' : '') +
          '<text class="am-label' + (on ? ' on' : '') + '" x="' + c[0] + '" y="' + y + '">' + esc(labels[i]) + '</text>';
      });
    }
    host.innerHTML = out + '</svg>';
  }

  function mountAll(scope) {
    var maps = (scope || document).querySelectorAll('[data-map]');
    for (var m = 0; m < maps.length; m++) {
      if (maps[m].getAttribute('data-mounted')) continue;
      try {
        var mc = JSON.parse(maps[m].querySelector('script[type="application/json"]').textContent);
        maps[m].setAttribute('data-mounted', '1');
        mountMap(maps[m], mc);
      } catch (err) {
        maps[m].textContent = 'This figure could not be drawn: its description is not valid.';
      }
    }

    var hosts = (scope || document).querySelectorAll('[data-automaton]');
    for (var i = 0; i < hosts.length; i++) {
      var host = hosts[i];
      if (host.getAttribute('data-mounted')) continue;
      var src = host.querySelector('script[type="application/json"]');
      try {
        var cfg = JSON.parse(src.textContent);
        host.setAttribute('data-mounted', '1');
        if (cfg.animControls == null) cfg.animControls = true;   /* the figures of the book carry the animation switch */
        mount(host, cfg);
      } catch (err) {
        host.textContent = 'This figure could not be drawn: its description is not valid.';
      }
    }
  }

  var api = {
    greedyReset: greedyReset,
    difference: difference,
    geo: { R: R, layoutPositions: layoutPositions, edgeGeometry: edgeGeometry, loopGeometry: loopGeometry,
      arrowHead: arrowHead, f: f, el: el, esc: esc, slotOf: slotOf, reducedMotion: reducedMotion, travel: travel, ease: ease },
    anim: { motion: motion, speed: speed, run: run, flash: flash, controls: controls, badge: badge, on: animOn, fast: animFast,
      set: function (on) { store(ANIM_KEY, on ? 'on' : 'off'); }, setFast: function (fast) { store(SPEED_KEY, fast ? 'fast' : 'normal'); } },
    mount: mount,
    mountAll: mountAll,
    cerny: cerny,
    image: image,
    maskOf: maskOf,
    statesOf: statesOf,
    shortestReset: shortestReset
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Automata = api;
})(typeof window !== 'undefined' ? window : this);
