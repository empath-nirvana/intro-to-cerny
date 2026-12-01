/* Puzzle engine.
 *
 * Every puzzle is a small machine in disguise: some hidden thing is in one of a
 * few states, each move sends every state to a fixed state, and the reader must
 * find moves after which only one state is possible. The data is the JSON list
 * in puzzles-data.js; this file draws it and runs it.
 *
 * Two views of the same moment, as in part.js:
 *   "all"  every state the thing might be in, as ghosts that merge
 *   "one"  one real thing, placed at random, in the dark until the reader peeks
 * Both views share one history. The puzzle is solved when one possibility is left.
 *
 * Markup
 *   <div data-puzzle="corridor-4"></div>
 *     (every puzzle opens in the "all possibilities" view; data-view="one" is still honoured but the book does not use it)
 *     data-diagram="on"     offer the switch Picture / Dots and arrows / Sets (default: only once
 *                           the reader has opened the section that introduces the diagram)
 *     data-diagram="off"    never offer it here
 *     data-rep="dots|sets"  which representation opens first (if the switch is offered)
 *     data-sets="pairs"     the Sets view opens on the grid of pairs instead of the landscape
 *     data-input="buttons|type|choice"   how moves are entered; by default this follows the chapter:
 *                           buttons before words are introduced (prologue, Section 1.1), a typed word
 *                           in the rest of Chapter 1, and the reader's choice of the two after it
 * The three representations show the same live state: a move made in one is made in all.
 * A move is animated (about 0.4 s): tokens follow the arrow or the path of the story, possibilities that
 * land on the same place merge with a badge, and in the Sets view the chips fly and the ring walks along
 * the map. The game state changes at once; the animation only shows it, and a new press finishes it.
 * The switch "Animation: on / off" is shared with the other figures (Automata.anim); styles in css/animate.css.
 *     opts.animControls = false   (Puzzles.mount only) leave out the row with that switch
 *   <div data-puzzle-room></div>   the list of all puzzles with the stars earned
 *
 * Scene types (field "scene" of a puzzle)
 *   row   {art: rooms | cups | tiles | tv, mark: [states]}     places in a row
 *   col   {art: lift}                                          floors, lowest first
 *   ring  {art: track | rooms | pads | dial | mats, mark, chute}  places round a circle, clockwise from the top
 *   grid  {art: rooms | maze, w, h, walls: ["x,y,E" | "x,y,S"], roll}
 *   graph {pos: [[x, y], ...]}      dens joined by one tube per move
 *   spin  {}                        one block on a belt; the state is a direction
 *   cards {lamps: 2 | 3}            each state is a pattern of lamps on a card
 */
(function (root) {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var DATA = root.PUZZLE_DATA || [];
  var BY = {};
  DATA.forEach(function (p, i) { BY[p.id] = p; p.number = i + 1; });

  var STAR_KEY = 'reset-word-stars', SEEN_KEY = 'reset-word-seen', DIAGRAM_SECTION = 's0-3';
  /* Words are introduced in Chapter 1, from Section 1.2 (s2-1) on. Section 1.1 (s1-2) comes before them and
   * keeps its buttons. s2-2 was merged into s2-1; it stays in the list for readers who opened it before. */
  var INPUT_KEY = 'reset-word-input', WORDS_CHAPTER = 'c1', WORDS_SECTIONS = ['s2-1', 's2-2', 's2-3', 's2-4'];
  var AFTER_WORDS = { c5: true, c6: true, ta: true, tb: true, tc: true, td: true };   /* Chapters 2 and 3, side trips A to D */
  var MOVE_MS = 420, SHOW_MS = 950, TYPE_MS = 600;
  /* How a move is shown is shared with the other figures (Automata.anim in automata.js):
   * 'full' animates, 'reduced' and 'off' show the result at once. Without that file nothing is animated. */
  var AN = (root.Automata && root.Automata.anim) || {
    motion: function () { return 'off'; }, speed: function () { return 1; }, run: null, flash: function () {}, controls: null
  };
  var boxCount = 0;
  var W = 320, H = 200;
  var listeners = [];

  /* ------------------------------------------------------------ helpers */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function button(cls, text, fn) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function s(tag, attrs, parent, text) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(x) { return Math.round(x * 10) / 10; }
  function reduced() { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function single(m) { return m !== 0 && (m & (m - 1)) === 0; }
  function bits(m) { var c = 0; while (m) { c += m & 1; m >>= 1; } return c; }
  function members(m, n) { var out = []; for (var i = 0; i < n; i++) if (m >> i & 1) out.push(i); return out; }
  function image(m, map) { var o = 0; for (var i = 0; i < map.length; i++) if (m >> i & 1) o |= 1 << map[i]; return o; }

  /* Stars live in this browser only. The book works without them. */
  function loadStars() {
    try { return JSON.parse(localStorage.getItem(STAR_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  var memoryStars = {};
  function starsOf(id) { var st = loadStars(); return Math.max(st[id] || 0, memoryStars[id] || 0); }
  function saveStars(id, n) {
    if (n <= starsOf(id)) return;
    memoryStars[id] = n;
    try { var st = loadStars(); st[id] = n; localStorage.setItem(STAR_KEY, JSON.stringify(st)); } catch (e) { /* kept for this visit only */ }
    listeners.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
  }
  function diagramKnown() {
    try { return (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') || []).indexOf(DIAGRAM_SECTION) >= 0; } catch (e) { return false; }
  }
  function seenSections() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function wordsKnown() {
    var seen = seenSections();
    return WORDS_SECTIONS.some(function (r) { return seen.indexOf(r) >= 0; });
  }
  /* How moves are entered depends on where the puzzle stands in the book:
   *   buttons  before words are introduced: the prologue and Section 1.1
   *   type     in the rest of Chapter 1, from "Words" on: the reader types the word, and there are no move buttons
   *   choice   after it: buttons or a typed word, as the reader prefers
   * The puzzle room counts as "after" once the reader has opened a section in which words are typed. */
  function contextInput(host) {
    var art = host.closest ? host.closest('[data-chapter]') : null;
    var ch = art ? art.getAttribute('data-chapter') : null;
    if (ch === WORDS_CHAPTER) return art.getAttribute('data-words') === 'in' || WORDS_SECTIONS.indexOf(art.getAttribute('data-section')) >= 0 ? 'type' : 'buttons';
    if (AFTER_WORDS[ch]) return 'choice';
    if (ch === 'cr') return wordsKnown() ? 'choice' : 'buttons';
    return 'buttons';
  }
  /* The reader's choice between buttons and typing is kept in this browser only. */
  var memoryInput = null, inputListeners = [];
  function savedInput() {
    if (memoryInput) return memoryInput;
    try { return localStorage.getItem(INPUT_KEY) === 'type' ? 'type' : 'buttons'; } catch (e) { return 'buttons'; }
  }
  function saveInput(mode) {
    memoryInput = mode;
    try { localStorage.setItem(INPUT_KEY, mode); } catch (e) { /* kept for this visit only */ }
    inputListeners = inputListeners.filter(function (l) { return l.host.isConnected; });
    inputListeners.forEach(function (l) { try { l.fn(mode); } catch (e) { /* ignore */ } });
  }
  function starText(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  function starsFor(count, par) {
    if (count <= par) return 3;
    return count <= par + Math.max(2, Math.floor(par / 2)) ? 2 : 1;
  }

  /* ------------------------------------------------------------- layout */

  function ringPoint(i, n, r) {
    var a = (-90 + i * 360 / n) * Math.PI / 180;
    return { x: 160 + r * Math.cos(a), y: 100 + r * Math.sin(a) };
  }
  function ringRadius(sc) { return sc.art === 'dial' ? 46 : sc.art === 'mats' ? 60 : 66; }
  function gridCell(sc) { return Math.min(54, 168 / sc.h, 250 / sc.w); }

  function layout(p) {
    var sc = p.scene, n = p.states.length, pos = [], i, c;
    if (sc.type === 'row') {
      var step = Math.min(64, 268 / n);
      var y = sc.art === 'cups' ? 129 : sc.art === 'tv' ? 152 : sc.art === 'tiles' ? 104 : 108;
      for (i = 0; i < n; i++) pos.push({ x: 160 + (i - (n - 1) / 2) * step, y: y, step: step });
    } else if (sc.type === 'col') {
      var st = Math.min(36, 150 / (n - 1));
      for (i = 0; i < n; i++) pos.push({ x: 172, y: 100 + ((n - 1) / 2 - i) * st, step: st });
    } else if (sc.type === 'ring') {
      for (i = 0; i < n; i++) pos.push(ringPoint(i, n, ringRadius(sc)));
    } else if (sc.type === 'grid') {
      c = gridCell(sc);
      for (i = 0; i < n; i++) {
        pos.push({ x: 160 + ((i % sc.w) - (sc.w - 1) / 2) * c, y: 100 + (Math.floor(i / sc.w) - (sc.h - 1) / 2) * c + (sc.art === 'rooms' ? 4 : 0) });
      }
    } else if (sc.type === 'graph') {
      for (i = 0; i < n; i++) pos.push({ x: sc.pos[i][0], y: sc.pos[i][1] });
    } else if (sc.type === 'spin') {
      for (i = 0; i < n; i++) pos.push({ x: 160, y: 100, rot: i * 90 });
    } else { /* cards */
      for (i = 0; i < n; i++) {
        if (sc.lamps === 3) pos.push({ x: 46 + (i % 4) * 76, y: i < 4 ? 54 : 146 });
        else pos.push({ x: 46 + i * 76, y: 100 });
      }
    }
    return pos;
  }

  /* -------------------------------------------------------------- scenes */

  function label(g, x, y, text, cls) { return s('text', { x: f(x), y: f(y), 'class': 'pz-label' + (cls ? ' ' + cls : '') }, g, text); }
  function marked(sc, i) { return sc.mark && sc.mark.indexOf(i) >= 0; }

  function drawScene(p, pos, under, over, refs) {
    var sc = p.scene, n = p.states.length, i, q, c;
    refs = refs || {};
    refs.wheel = {}; refs.tube = {};

    if (sc.type === 'row' && sc.art === 'rooms') {
      var hw = pos[0].step / 2;
      for (i = 0; i < n; i++) {
        s('rect', { x: f(pos[i].x - hw), y: 70, width: f(2 * hw), height: 66, 'class': 'pz-room' }, under);
        label(under, pos[i].x - hw + 9, 84, p.states[i], 'small');
        if (i) s('line', { x1: f(pos[i].x - hw), y1: 70, x2: f(pos[i].x - hw), y2: 96, 'class': 'pz-wall thin' }, under);
      }
      s('rect', { x: f(pos[0].x - hw), y: 70, width: f(2 * hw * n), height: 66, 'class': 'pz-wall box' }, under);
    }

    if (sc.type === 'row' && sc.art === 'cups') {
      s('line', { x1: 24, y1: 139, x2: 296, y2: 139, 'class': 'pz-wall' }, under);
      for (i = 0; i < n; i++) {
        s('path', { d: 'M' + f(pos[i].x - 21) + ' 138 L' + f(pos[i].x - 13) + ' 92 Q' + f(pos[i].x) + ' 86 ' + f(pos[i].x + 13) + ' 92 L' + f(pos[i].x + 21) + ' 138 Z', 'class': 'pz-cup' }, over);
        label(over, pos[i].x, 158, p.states[i]);
      }
    }

    if (sc.type === 'row' && sc.art === 'tiles') {
      for (i = 0; i < n; i++) {
        s('rect', { x: f(pos[i].x - 22), y: 120, width: 44, height: 13, rx: 3, 'class': 'pz-tile' + (i === 0 || i === n - 1 ? ' mark' : '') }, under);
        label(under, pos[i].x, 150, p.states[i]);
      }
    }

    if (sc.type === 'row' && sc.art === 'tv') {
      s('rect', { x: 102, y: 22, width: 116, height: 76, rx: 8, 'class': 'pz-tvbox' }, under);
      s('rect', { x: 110, y: 30, width: 100, height: 60, rx: 4, 'class': 'pz-screen' }, under);
      s('path', { d: 'M140 98 L134 110 M180 98 L186 110 M124 110 L196 110', 'class': 'pz-wall thinline' }, under);
      label(under, 160, 64, 'no picture', 'onscreen');
      for (i = 0; i < n; i++) {
        s('rect', { x: f(pos[i].x - 15), y: f(pos[i].y - 14), width: 30, height: 28, rx: 6, 'class': 'pz-chan' + (marked(sc, i) ? ' mark' : '') }, under);
        label(over, pos[i].x, pos[i].y + 4.5, p.states[i], 'strong');
        if (marked(sc, i)) label(under, pos[i].x, pos[i].y + 28, 'adverts', 'small');
      }
      label(under, 160, 128, 'channel', 'small');
    }

    if (sc.type === 'col') {
      var st = pos[0].step, top = pos[n - 1].y - st / 2, bot = pos[0].y + st / 2;
      s('rect', { x: 150, y: f(top), width: 44, height: f(bot - top), 'class': 'pz-room' }, under);
      for (i = 0; i < n; i++) {
        if (i) s('line', { x1: 150, y1: f(pos[i].y + st / 2), x2: 158, y2: f(pos[i].y + st / 2), 'class': 'pz-wall thin' }, under);
        s('line', { x1: 96, y1: f(pos[i].y + st / 2), x2: 150, y2: f(pos[i].y + st / 2), 'class': 'pz-wall thinline' }, under);
        label(under, 122, pos[i].y + 5, i === 0 && p.states[0] === 'G' ? 'ground' : 'floor ' + p.states[i]);
      }
      s('rect', { x: 150, y: f(top), width: 44, height: f(bot - top), 'class': 'pz-wall box' }, under);
    }

    if (sc.type === 'ring') {
      var R = ringRadius(sc);
      if (sc.art === 'track') {
        s('circle', { cx: 160, cy: 100, r: R, 'class': 'pz-track' }, under);
        s('circle', { cx: 160, cy: 100, r: R, 'class': 'pz-sleepers' }, under);
        s('path', { d: 'M150 100 A10 10 0 1 1 160 110 M160 110 l-1 -5 M160 110 l5 -2', 'class': 'pz-wall thinline' }, under);
        for (i = 0; i < n; i++) {
          q = ringPoint(i, n, R + 22);
          s('circle', { cx: f(q.x), cy: f(q.y), r: marked(sc, i) ? 12 : 9, 'class': 'pz-station' + (marked(sc, i) ? ' mark' : '') }, under);
          label(under, q.x, q.y + 4, p.states[i], marked(sc, i) ? 'strong' : '');
          if (marked(sc, i)) label(under, q.x + 13, q.y - 7, '★', 'star');
        }
      }
      if (sc.art === 'rooms') {
        s('circle', { cx: 160, cy: 100, r: R, 'class': 'pz-corridor' }, under);
        for (i = 0; i < n; i++) {
          s('circle', { cx: f(pos[i].x), cy: f(pos[i].y), r: n > 5 ? 19 : 21, 'class': 'pz-room round' }, under);
          q = ringPoint(i, n, R + (n > 5 ? 26 : 28));
          label(under, q.x, q.y + 4.5, p.states[i], 'strong');
        }
        if (sc.chute) {
          var am = ringPoint(n - 0.5, n, R + (n > 4 ? 26 : n > 3 ? 34 : 50));
          s('path', { d: 'M' + f(pos[n - 1].x) + ' ' + f(pos[n - 1].y) + ' Q' + f(am.x) + ' ' + f(am.y) + ' ' + f(pos[0].x) + ' ' + f(pos[0].y), 'class': 'pz-chute' }, under);
          q = ringPoint(n - 0.5, n, R + (n > 4 ? 24 : n > 3 ? 30 : 38));
          label(under, q.x - 4, q.y + 2, 'chute', 'small warm');
        }
      }
      if (sc.art === 'pads') {
        s('ellipse', { cx: 160, cy: 100, rx: 132, ry: 94, 'class': 'pz-pond' }, under);
        for (i = 0; i < n; i++) {
          s('circle', { cx: f(pos[i].x), cy: f(pos[i].y + 3), r: 19, 'class': 'pz-pad' + (marked(sc, i) ? ' mark' : '') }, under);
          q = ringPoint(i, n, R + 28);
          label(under, q.x, q.y + 6, p.states[i], 'strong');
        }
        if (sc.mark && sc.mark.length === 2) {
          q = ringPoint((sc.mark[0] + sc.mark[1]) / 2, n, R - 30);
          s('path', { d: 'M' + f(q.x - 12) + ' ' + f(q.y) + ' q4 -7 8 0 t8 0 t8 0', 'class': 'pz-snake' }, under);
        }
      }
      if (sc.art === 'dial') {
        s('circle', { cx: 160, cy: 100, r: 92, 'class': 'pz-room round' }, under);
        s('circle', { cx: 160, cy: 100, r: 22, 'class': 'pz-wall box' }, under);
        for (i = 0; i < n; i++) {
          q = ringPoint(i, n, 76);
          if (marked(sc, i)) s('circle', { cx: f(q.x), cy: f(q.y), r: 11, 'class': 'pz-spring' }, under);
          label(under, q.x, q.y + 5, p.states[i], 'strong');
        }
      }
      if (sc.art === 'mats') {
        for (i = 0; i < n; i++) {
          s('ellipse', { cx: f(pos[i].x), cy: f(pos[i].y + 12), rx: 27, ry: 11, 'class': 'pz-mat m' + i }, under);
          label(under, pos[i].x, pos[i].y + 36, p.states[i]);
        }
      }
    }

    if (sc.type === 'grid') {
      c = gridCell(sc);
      var x0 = 160 - sc.w * c / 2, y0 = 100 - sc.h * c / 2, x, y;
      s('rect', { x: f(x0), y: f(y0), width: f(sc.w * c), height: f(sc.h * c), 'class': sc.art === 'maze' ? 'pz-tray' : 'pz-room' }, under);
      for (y = 0; y < sc.h; y++) for (x = 0; x < sc.w; x++) {
        if (x) s('line', { x1: f(x0 + x * c), y1: f(y0 + y * c + 5), x2: f(x0 + x * c), y2: f(y0 + (y + 1) * c - 5), 'class': 'pz-wall thin' }, under);
        if (y) s('line', { x1: f(x0 + x * c + 5), y1: f(y0 + y * c), x2: f(x0 + (x + 1) * c - 5), y2: f(y0 + y * c), 'class': 'pz-wall thin' }, under);
        label(under, x0 + x * c + 9, y0 + y * c + 13, p.states[y * sc.w + x], 'small');
      }
      (sc.walls || []).forEach(function (wl) {
        var t = wl.split(','), wx = +t[0], wy = +t[1];
        if (t[2] === 'E') s('line', { x1: f(x0 + (wx + 1) * c), y1: f(y0 + wy * c), x2: f(x0 + (wx + 1) * c), y2: f(y0 + (wy + 1) * c), 'class': 'pz-wall' }, over);
        else s('line', { x1: f(x0 + wx * c), y1: f(y0 + (wy + 1) * c), x2: f(x0 + (wx + 1) * c), y2: f(y0 + (wy + 1) * c), 'class': 'pz-wall' }, over);
      });
      s('rect', { x: f(x0), y: f(y0), width: f(sc.w * c), height: f(sc.h * c), 'class': 'pz-wall box' }, over);
    }

    if (sc.type === 'graph') {
      var cx = 0, cy = 0;
      pos.forEach(function (q0) { cx += q0.x / n; cy += q0.y / n; });
      p.moves.forEach(function (mv, k) {
        for (var a = 0; a < n; a++) {
          var b = mv.map[a], A = pos[a], B = pos[b];
          if (a === b) {
            var out = Math.atan2(A.y - cy, A.x - cx) + (k * 2 - (p.moves.length - 1)) * 0.5;
            if (Math.abs(A.x - cx) + Math.abs(A.y - cy) < 2) out = -Math.PI / 2 + (k * 2 - 1) * 0.5;
            var wx2 = A.x + 27 * Math.cos(out), wy2 = A.y + 27 * Math.sin(out);
            s('circle', { cx: f(wx2), cy: f(wy2), r: 8, 'class': 'pz-wheel am-l' + k }, under);
            refs.wheel[k + '-' + a] = { x: wx2, y: wy2,
              el: s('path', { d: 'M' + f(wx2 - 8) + ' ' + f(wy2) + ' h16 M' + f(wx2) + ' ' + f(wy2 - 8) + ' v16', 'class': 'pz-wheel spoke am-l' + k }, under) };
            continue;
          }
          var dx = B.x - A.x, dy = B.y - A.y, len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len;
          var off = 16 + 12 * k, mx = (A.x + B.x) / 2 - uy * off, my = (A.y + B.y) / 2 + ux * off;
          refs.tube[k + '-' + a] = { x: mx, y: my,
            el: s('path', { d: 'M' + f(A.x) + ' ' + f(A.y) + ' Q' + f(mx) + ' ' + f(my) + ' ' + f(B.x) + ' ' + f(B.y), 'class': 'pz-tube am-l' + k }, under) };
          /* an arrowhead at the middle of the curve, pointing along it */
          var hx = (A.x + B.x) / 4 + mx / 2, hy = (A.y + B.y) / 4 + my / 2;
          s('path', { d: 'M' + f(hx + ux * 7) + ' ' + f(hy + uy * 7) + ' L' + f(hx - ux * 5 - uy * 6) + ' ' + f(hy - uy * 5 + ux * 6) + ' L' + f(hx - ux * 5 + uy * 6) + ' ' + f(hy - uy * 5 - ux * 6) + ' Z', 'class': 'pz-tube-head am-l' + k }, under);
        }
      });
      for (i = 0; i < n; i++) {
        s('circle', { cx: f(pos[i].x), cy: f(pos[i].y), r: 18, 'class': 'pz-room round' }, under);
        s('circle', { cx: f(pos[i].x - 17), cy: f(pos[i].y - 15), r: 8, 'class': 'pz-badge' }, over);
        label(over, pos[i].x - 17, pos[i].y - 11, p.states[i], 'small strong');
      }
    }

    if (sc.type === 'spin') {
      s('rect', { x: 16, y: 58, width: 288, height: 84, rx: 4, 'class': 'pz-belt' }, under);
      for (i = 0; i < 6; i++) s('path', { d: 'M' + (36 + i * 50) + ' 66 l8 34 l-8 34', 'class': 'pz-belt-mark' }, under);
      label(under, 160, 162, 'the belt runs this way →', 'small');
      s('rect', { x: 145, y: 85, width: 30, height: 30, rx: 3, 'class': 'pz-block' }, over);
    }

    if (sc.type === 'cards') {
      for (i = 0; i < n; i++) {
        s('rect', { x: f(pos[i].x - 30), y: f(pos[i].y - 34), width: 60, height: 68, rx: 8, 'class': 'pz-card' }, under);
        var spots = sc.lamps === 3 ? [[-14, -9, 1], [14, -9, 2], [0, 15, 4]] : [[-12, 2, 2], [12, 2, 1]];
        if (sc.lamps === 3) s('circle', { cx: f(pos[i].x), cy: f(pos[i].y), r: 27, 'class': 'pz-turntable' }, under);
        spots.forEach(function (sp) {
          s('circle', { cx: f(pos[i].x + sp[0]), cy: f(pos[i].y + sp[1]), r: 7.5, 'class': 'pz-bulb' + (i & sp[2] ? ' on' : '') }, under);
        });
      }
    }
  }

  /* -------------------------------------------------------------- sprites */

  function sprite(kind, g) {
    if (kind === 'robot') {
      s('path', { d: 'M0 -9 V-14', 'class': 'pz-ink-line' }, g);
      s('circle', { cx: 0, cy: -15, r: 2, 'class': 'pz-f-warm' }, g);
      s('rect', { x: -10, y: -9, width: 20, height: 17, rx: 4, 'class': 'pz-f-cool pz-ink' }, g);
      s('circle', { cx: -4, cy: -2, r: 2.6, 'class': 'pz-f-paper' }, g);
      s('circle', { cx: 4, cy: -2, r: 2.6, 'class': 'pz-f-paper' }, g);
      s('circle', { cx: -6, cy: 10, r: 3, 'class': 'pz-f-ink' }, g);
      s('circle', { cx: 6, cy: 10, r: 3, 'class': 'pz-f-ink' }, g);
    } else if (kind === 'lift') {
      s('rect', { x: -14, y: -12, width: 28, height: 24, rx: 2, 'class': 'pz-f-gold pz-ink' }, g);
      s('path', { d: 'M0 -12 V12', 'class': 'pz-ink-line' }, g);
    } else if (kind === 'ball') {
      s('circle', { cx: 0, cy: 0, r: 7.5, 'class': 'pz-f-warm pz-ink' }, g);
    } else if (kind === 'marble') {
      s('circle', { cx: 0, cy: 0, r: 9, 'class': 'pz-f-cool pz-ink' }, g);
      s('circle', { cx: -3, cy: -3, r: 2.4, 'class': 'pz-f-paper' }, g);
    } else if (kind === 'train') {
      s('rect', { x: 4, y: -14, width: 5, height: 7, 'class': 'pz-f-ink' }, g);
      s('rect', { x: -12, y: -8, width: 24, height: 13, rx: 3, 'class': 'pz-f-warm pz-ink' }, g);
      s('rect', { x: -8, y: -5, width: 6, height: 5, rx: 1, 'class': 'pz-f-paper' }, g);
      s('circle', { cx: -6, cy: 7, r: 3.2, 'class': 'pz-f-ink' }, g);
      s('circle', { cx: 6, cy: 7, r: 3.2, 'class': 'pz-f-ink' }, g);
    } else if (kind === 'frog') {
      s('ellipse', { cx: 0, cy: 3, rx: 11, ry: 7.5, 'class': 'pz-f-green pz-ink' }, g);
      s('circle', { cx: -5, cy: -5, r: 4, 'class': 'pz-f-green pz-ink' }, g);
      s('circle', { cx: 5, cy: -5, r: 4, 'class': 'pz-f-green pz-ink' }, g);
      s('circle', { cx: -5, cy: -5, r: 1.5, 'class': 'pz-f-ink' }, g);
      s('circle', { cx: 5, cy: -5, r: 1.5, 'class': 'pz-f-ink' }, g);
    } else if (kind === 'hamster') {
      s('circle', { cx: -6, cy: -8, r: 3.2, 'class': 'pz-f-gold pz-ink' }, g);
      s('circle', { cx: 6, cy: -8, r: 3.2, 'class': 'pz-f-gold pz-ink' }, g);
      s('ellipse', { cx: 0, cy: 0, rx: 10.5, ry: 9, 'class': 'pz-f-gold pz-ink' }, g);
      s('circle', { cx: -3.5, cy: -2, r: 1.4, 'class': 'pz-f-ink' }, g);
      s('circle', { cx: 3.5, cy: -2, r: 1.4, 'class': 'pz-f-ink' }, g);
      s('ellipse', { cx: 0, cy: 3, rx: 2, ry: 1.4, 'class': 'pz-f-warm' }, g);
    } else if (kind === 'kid') {
      s('path', { d: 'M-7 15 V3 Q-7 -3 0 -3 Q7 -3 7 3 V15 Z', 'class': 'pz-f-violet pz-ink' }, g);
      s('circle', { cx: 0, cy: -9, r: 6, 'class': 'pz-f-gold pz-ink' }, g);
    } else if (kind === 'pointer') {
      s('circle', { cx: 0, cy: 0, r: 9, 'class': 'pz-f-warm pz-ink' }, g);
      s('circle', { cx: 0, cy: 0, r: 2.5, 'class': 'pz-f-paper' }, g);
    } else if (kind === 'glow') {
      s('rect', { x: -15, y: -14, width: 30, height: 28, rx: 6, 'class': 'pz-f-glow' }, g);
    } else if (kind === 'peg') {
      s('rect', { x: 15, y: -5.5, width: 17, height: 11, rx: 2.5, 'class': 'pz-f-token' }, g);
    } else { /* frame */
      s('rect', { x: -30, y: -34, width: 60, height: 68, rx: 8, 'class': 'pz-frame' }, g);
    }
  }

  /* --------------------------------------------------------------- mount */

  function mount(host, p, opts) {
    opts = opts || {};
    host.innerHTML = '';
    host.className = 'am pz pz-' + p.scene.type + (p.scene.art ? ' pz-art-' + p.scene.art : '');
    var n = p.states.length, full = (1 << n) - 1;
    var keyOf = {};
    p.moves.forEach(function (mv, k) { keyOf[mv.key] = { mv: mv, slot: k % 4 }; });
    var open = !!p.views;                     /* nothing is hidden (Simon says) */
    var viewNames = p.views || ['One hidden ' + p.thing.replace(/^(The|A) /, ''), 'All possibilities'];
    var pos = layout(p);

    var mask = full, hist = [];
    var realStart = Math.floor(Math.random() * n), real = realStart;
    var view = opts.view === 'one' ? 'one' : 'all';
    var peeked = false, assisted = false, claimed = false, hintAt = 0, timer = null, showToken = 0;
    var inputRule = opts.input === 'type' || opts.input === 'choice' || opts.input === 'buttons' ? opts.input : contextInput(host);
    var inputMode = inputRule === 'type' ? 'type' : inputRule === 'choice' ? savedInput() : 'buttons';
    var fromBox = false;                      /* the moves on show were typed into the word box */
    var angles = {};                          /* drawn rotation of each token, for the belt */
    var anim = null;                          /* the move being shown: { run, clean } */
    var queue = null;                         /* letters waiting to be played: a typed word, or Show me */
    var instant = false;                      /* the rest of a queue is being played at once */
    var sceneRefs = {}, arrowRefs = {}, badgeTimer = null, stepNow = false;

    /* ---- head */
    var head = el('div', 'am-head pz-head');
    var title = el('span', 'am-title');
    title.appendChild(el('span', 'pz-num', 'Puzzle ' + p.number));
    title.appendChild(document.createTextNode(' ' + p.title));
    head.appendChild(title);
    var starBox = el('span', 'pz-stars');
    head.appendChild(starBox);
    host.appendChild(head);

    var story = el('div', 'pz-story');
    story.appendChild(el('p', null, p.story));
    var rules = el('ul', 'pz-rules');
    p.moves.forEach(function (mv, k) {
      var li = el('li');
      li.appendChild(el('b', 'am-l' + (k % 4), mv.name));
      li.appendChild(document.createTextNode(': ' + mv.rule));
      rules.appendChild(li);
    });
    story.appendChild(rules);
    story.appendChild(el('p', 'pz-goal', 'Goal: ' + p.goal));
    host.appendChild(story);

    /* ---- stage */
    var body = el('div', 'am-body');
    var stage = el('div', 'am-stage');
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    svg.style.maxWidth = '440px';
    var under = s('g', {}, svg), tokens = s('g', { 'class': 'pz-tokens' }, svg), over = s('g', { 'class': 'pz-over' }, svg);
    var veil = s('g', { 'class': 'pz-veil' }, svg);
    s('rect', { x: 0, y: 0, width: W, height: H, rx: 8 }, veil);
    s('text', { x: 300, y: 26, 'class': 'pz-veil-q' }, veil, '?');
    var flashes = s('g', {}, svg);
    drawScene(p, pos, under, over, sceneRefs);
    stage.appendChild(svg);
    body.appendChild(stage);

    /* ---- controls */
    var side = el('div', 'am-side');
    var viewRow = el('div', 'pt-views');
    viewRow.setAttribute('role', 'group');
    viewRow.setAttribute('aria-label', 'View');
    var viewBtns = {};
    [['all', viewNames[1]], ['one', viewNames[0]]].forEach(function (v) {
      viewBtns[v[0]] = button('pt-view', v[1], function () { settle(); view = v[0]; draw(); });
      viewRow.appendChild(viewBtns[v[0]]);
    });
    side.appendChild(viewRow);

    var keyRow = el('div', 'am-keys');
    var keyBtns = {};
    p.moves.forEach(function (mv, k) {
      keyBtns[mv.key] = button('am-key am-l' + (k % 4), mv.name, function () { stopShow(); press(mv.key); });
      keyBtns[mv.key].title = mv.name + ': ' + mv.rule;
      ['mouseenter', 'focus'].forEach(function (ev) { keyBtns[mv.key].addEventListener(ev, function () { host.setAttribute('data-hl', k); }); });
      ['mouseleave', 'blur'].forEach(function (ev) { keyBtns[mv.key].addEventListener(ev, function () { host.removeAttribute('data-hl'); }); });
      keyRow.appendChild(keyBtns[mv.key]);
    });
    side.appendChild(keyRow);

    /* ---- a typed word: one letter for each move */
    var inputRow = el('div', 'pt-views pz-inputs');
    inputRow.setAttribute('role', 'group');
    inputRow.setAttribute('aria-label', 'How to enter moves');
    var inputBtns = {};
    [['buttons', 'Buttons'], ['type', 'Type a word']].forEach(function (v) {
      inputBtns[v[0]] = button('pt-view', v[1], function () { stopShow(); settle(); saveInput(v[0]); });
      inputRow.appendChild(inputBtns[v[0]]);
    });
    side.insertBefore(inputRow, keyRow);
    inputListeners.push({ host: host, fn: function (mode) { if (inputRule === 'choice') { stopShow(); inputMode = mode; draw(); } } });

    var typeBox = el('div', 'pz-type');
    var boxId = 'pz-word-' + (++boxCount);
    var typeLabel = el('label', 'pz-type-label', 'Type your word. One letter is one move.');
    typeLabel.setAttribute('for', boxId);
    var legend = el('div', 'pz-legend'), legendItems = {};
    legend.appendChild(el('span', 'pz-legend-label', 'Letters:'));
    p.moves.forEach(function (mv, k) {
      var item = el('span', 'pz-legend-item am-l' + (k % 4));
      item.appendChild(el('kbd', null, mv.key));
      item.appendChild(document.createTextNode(' ' + mv.name));
      item.title = mv.name + ': ' + mv.rule;
      item.addEventListener('mouseenter', function () { host.setAttribute('data-hl', k); });
      item.addEventListener('mouseleave', function () { host.removeAttribute('data-hl'); });
      legendItems[mv.key] = item;
      legend.appendChild(item);
    });
    var wordBox = el('input', 'pz-word');
    wordBox.type = 'text';
    wordBox.id = boxId;
    wordBox.setAttribute('autocomplete', 'off');
    wordBox.setAttribute('autocapitalize', 'none');
    wordBox.setAttribute('autocorrect', 'off');
    wordBox.setAttribute('spellcheck', 'false');
    wordBox.setAttribute('aria-describedby', boxId + '-note');
    wordBox.addEventListener('input', onType);
    var typeNote = el('p', 'pz-type-note');
    typeNote.id = boxId + '-note';
    typeNote.setAttribute('aria-live', 'polite');
    typeBox.appendChild(typeLabel);
    typeBox.appendChild(legend);
    typeBox.appendChild(wordBox);
    typeBox.appendChild(typeNote);
    side.appendChild(typeBox);

    var toolRow = el('div', 'am-tools');
    var undoBtn = button('am-tool', 'Undo', function () { stopShow(); undo(); });
    var againBtn = button('am-tool', 'Start again', function () { stopShow(); restart(); });
    var counter = el('span', 'pz-count');
    toolRow.appendChild(undoBtn);
    toolRow.appendChild(againBtn);
    toolRow.appendChild(counter);
    side.appendChild(toolRow);

    var realRow = el('div', 'am-tools');
    var peekBtn = button('am-tool', 'Peek', function () { settle(); peeked = !peeked; draw(); });
    var hideBtn = button('am-tool', 'Hide it somewhere new', function () {
      stopShow(); settle();
      realStart = Math.floor(Math.random() * n);
      real = realStart;
      hist.forEach(function (h) { h.realBefore = real; real = keyOf[h.key].mv.map[real]; });
      peeked = false;
      draw();
    });
    realRow.appendChild(peekBtn);
    realRow.appendChild(hideBtn);
    side.appendChild(realRow);

    var status = el('div', 'am-status');
    status.setAttribute('aria-live', 'polite');
    side.appendChild(status);
    var trail = el('div', 'pz-trail');
    side.appendChild(trail);

    var helpRow = el('div', 'am-tools pz-help');
    var hintBtn = button('am-tool', 'Hint', function () {
      hintAt = Math.min(p.hints.length, hintAt + 1);
      draw();
    });
    var showBtn = button('am-tool', 'Show me', showMe);
    var claimBtn = button('am-tool pz-claim', 'It cannot be done', claim);
    helpRow.appendChild(hintBtn);
    helpRow.appendChild(showBtn);
    if (p.ask) helpRow.appendChild(claimBtn);
    side.appendChild(helpRow);
    var hintBox = el('div', 'pz-hints');
    side.appendChild(hintBox);
    /* animation: on or off, normal or fast; and, while a word is being played, a way to skip to its end */
    var animRow = opts.animControls !== false && AN.controls ? AN.controls(function () { settle(); draw(); }) : null;
    var skipBtn = button('am-tool an-skip', 'Skip to the end', skipQueue);
    skipBtn.hidden = true;
    if (animRow) { animRow.appendChild(skipBtn); side.appendChild(animRow); }
    body.appendChild(side);
    host.appendChild(body);

    /* ---- three linked representations of the same live state:
     *   scene  the picture of the puzzle
     *   dots   the same machine as dots and arrows, drawn on top of the faded picture, dot for place
     *   sets   dots and arrows, plus the set of possibilities and the landscape of sets (or the pair grid)
     * They share mask and hist, so a move made in one view is made in all. */
    var diagramMode = opts.diagram || 'auto';
    var rep = 'scene';
    var setsMode = opts.sets === 'pairs' ? 'pairs' : 'land';
    var dpos = pos.map(function (q, i) {
      if (q.rot == null) return { x: q.x, y: q.y };
      var a2 = q.rot * Math.PI / 180;
      return { x: 160 + 64 * Math.cos(a2), y: 100 + 64 * Math.sin(a2) };
    });
    var longNames = p.states.some(function (name) { return name.length > 3; });
    var shortNames = p.states.map(function (name, i2) { return longNames ? String(i2 + 1) : name; });
    var diag = s('g', { 'class': 'pz-diag' });
    svg.insertBefore(diag, tokens);
    (function drawDiag() {
      var i, k;
      p.moves.forEach(function (mv, k2) {
        for (var a3 = 0; a3 < n; a3++) {
          var b3 = mv.map[a3], A = dpos[a3], B = dpos[b3], cls = 'pz-arrow k' + k2 + ' am-l' + (k2 % 4);
          if (a3 === b3) {
            var ang = (-90 + k2 * 90 + (p.scene.type === 'ring' || p.scene.type === 'spin' ? Math.atan2(A.y - 100, A.x - 160) * 180 / Math.PI + 90 : 0)) * Math.PI / 180;
            var lx = A.x + 17 * Math.cos(ang), ly = A.y + 17 * Math.sin(ang);
            arrowRefs[k2 + '-' + a3] = { loop: true, els: [s('circle', { cx: f(lx), cy: f(ly), r: 6, 'class': cls + ' loop' }, diag)] };
            continue;
          }
          var dx = B.x - A.x, dy = B.y - A.y, len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len;
          var off = Math.min(26, 7 + 5 * k2 + len * 0.1), mx = (A.x + B.x) / 2 - uy * off, my = (A.y + B.y) / 2 + ux * off;
          var sx = A.x + ux * 12, sy = A.y + uy * 12, ex = B.x - ux * 15, ey = B.y - uy * 15;
          arrowRefs[k2 + '-' + a3] = { x: mx, y: my, els: [s('path', { d: 'M' + f(sx) + ' ' + f(sy) + ' Q' + f(mx) + ' ' + f(my) + ' ' + f(ex) + ' ' + f(ey), 'class': cls }, diag)] };
          var tx = ex - mx, ty = ey - my, tl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
          arrowRefs[k2 + '-' + a3].els.push(s('path', { d: 'M' + f(ex + tx * 4) + ' ' + f(ey + ty * 4) + ' L' + f(ex - tx * 4 - ty * 3.5) + ' ' + f(ey - ty * 4 + tx * 3.5) + ' L' + f(ex - tx * 4 + ty * 3.5) + ' ' + f(ey - ty * 4 - tx * 3.5) + ' Z', 'class': cls + ' head' }, diag));
        }
      });
      for (i = 0; i < n; i++) {
        s('circle', { cx: f(dpos[i].x), cy: f(dpos[i].y), r: 11, 'class': 'pz-node', 'data-node': i }, diag);
        s('text', { x: f(dpos[i].x), y: f(dpos[i].y + 4), 'class': 'pz-node-label', 'data-node-label': i }, diag, shortNames[i]);
      }
      k = 0;
    })();
    var marks = s('g', { 'class': 'pz-marks' }, svg);
    function allowedReps() { return diagramMode === 'on' || (diagramMode !== 'off' && diagramKnown()); }

    var repRow = el('div', 'pt-views pz-reps');
    repRow.setAttribute('role', 'group');
    repRow.setAttribute('aria-label', 'How to draw the puzzle');
    var repBtns = {};
    [['scene', 'Picture'], ['dots', 'Dots and arrows'], ['sets', 'Sets']].forEach(function (v) {
      repBtns[v[0]] = button('pt-view', v[1], function () { setRep(v[0]); });
      repRow.appendChild(repBtns[v[0]]);
    });
    stage.insertBefore(repRow, svg);
    var keyLine = el('p', 'pz-note pz-key');
    stage.appendChild(keyLine);

    /* the set of possibilities, the landscape of sets and the grid of pairs */
    var setsBox = el('div', 'pz-sets');
    var strip = el('div', 'pz-strip');
    var modeRow = el('div', 'pt-views pz-setmode');
    var modeBtns = {};
    [['land', 'Landscape of sets'], ['pairs', 'Pairs']].forEach(function (v) {
      modeBtns[v[0]] = button('pt-view', v[1], function () { setsMode = v[0]; draw(true); });
      modeRow.appendChild(modeBtns[v[0]]);
    });
    var landHost = el('div', 'pz-land'), pairHost = el('div', 'pz-pairs'), setsNote = el('p', 'pz-note');
    setsBox.appendChild(strip);
    setsBox.appendChild(modeRow);
    setsBox.appendChild(landHost);
    setsBox.appendChild(pairHost);
    setsBox.appendChild(setsNote);
    stage.appendChild(setsBox);

    function setName(m) { return '{' + members(m, n).map(function (i) { return p.states[i]; }).join(', ') + '}'; }
    function pointAt(i, on) {
      while (marks.firstChild) marks.removeChild(marks.firstChild);
      if (on) s('circle', { cx: f(cur()[i].x), cy: f(cur()[i].y), r: 17, 'class': 'pz-point' }, marks);
    }
    /* every set reachable from the full set, in rows by size */
    var land = null;
    function buildLand() {
      var order = [full], idx = {}, i, k2;
      idx[full] = 0;
      for (i = 0; i < order.length; i++) for (k2 = 0; k2 < p.moves.length; k2++) {
        var o = image(order[i], p.moves[k2].map);
        if (idx[o] == null) { idx[o] = order.length; order.push(o); }
      }
      var rows = {}, sizes = [];
      order.forEach(function (m) { var b2 = bits(m); if (!rows[b2]) { rows[b2] = []; sizes.push(b2); } rows[b2].push(m); });
      sizes.sort(function (x, y) { return y - x; });
      var hgt = Math.max(70, sizes.length * 34 + 12), at = {};
      var lsvg = s('svg', { viewBox: '0 0 320 ' + hgt, role: 'img', 'class': 'pz-land-svg' });
      var eg = s('g', {}, lsvg), ng = s('g', {}, lsvg);
      sizes.forEach(function (sz, r) {
        var row = rows[sz], y = 18 + r * 34;
        s('text', { x: 4, y: y + 3.5, 'class': 'pz-land-size' }, lsvg, String(sz));
        row.forEach(function (m, c) { at[m] = { x: 28 + (c + 0.5) * 286 / row.length, y: y + (row.length > 14 ? (c % 2 ? 6 : -6) : 0) }; });
      });
      var rad = order.length > 40 ? 3.5 : order.length > 16 ? 5 : 7, nodes = {};
      order.forEach(function (m) {
        p.moves.forEach(function (mv, k3) {
          var o = image(m, mv.map);
          if (o !== m) {
            /* steps inside a row are drawn as arcs, so that they do not hide one another */
            var flat = Math.abs(at[m].y - at[o].y) < 13, bow = flat ? 9 + Math.abs(at[m].x - at[o].x) * 0.07 : 0, up = at[o].x > at[m].x ? -1 : 1;
            s('path', { d: 'M' + f(at[m].x) + ' ' + f(at[m].y) + ' Q' + f((at[m].x + at[o].x) / 2) + ' ' + f((at[m].y + at[o].y) / 2 + up * bow) + ' ' + f(at[o].x) + ' ' + f(at[o].y),
              'class': 'pz-land-edge am-l' + (k3 % 4), 'data-edge': m + '-' + o, 'data-k': k3 }, eg);
          }
        });
        var c2 = s('circle', { cx: f(at[m].x), cy: f(at[m].y), r: rad, 'class': 'pz-land-node' + (single(m) ? ' goal' : ''), 'data-set': m }, ng);
        s('title', {}, c2, setName(m));
        nodes[m] = c2;
      });
      land = { svg: lsvg, nodes: nodes, count: order.length, goal: order.some(single), edges: eg, rad: rad };
      landHost.appendChild(lsvg);
    }
    /* for every pair of states: the fewest moves that bring it together, or null if none do */
    var pairDist = null;
    function buildPairs() {
      pairDist = {};
      var i, j;
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var start = (1 << i) | (1 << j), seen = {}, layer = [start], d = 0, found = null;
        seen[start] = true;
        while (layer.length && found === null) {
          var next = [];
          d++;
          layer.forEach(function (m) {
            p.moves.forEach(function (mv) {
              var o = image(m, mv.map);
              if (single(o)) { if (found === null) found = d; } else if (!seen[o]) { seen[o] = true; next.push(o); }
            });
          });
          layer = next;
        }
        pairDist[start] = found;
      }
    }
    var chips = null;
    function paintStrip(m) { chips.forEach(function (c, i) { c.classList.toggle('on', !!(m >> i & 1)); }); }
    function drawSets() {
      var i, j;
      if (!chips) {   /* the chips are made once and repainted, so that a move can be shown as chips in flight */
        chips = [];
        strip.appendChild(el('span', 'pz-strip-label', 'Possible now:'));
        for (i = 0; i < n; i++) (function (i2) {
          var chip = el('span', 'pz-strip-dot', p.states[i2]);
          chip.setAttribute('data-state', i2);
          chip.tabIndex = 0;
          chip.addEventListener('mouseenter', function () { pointAt(i2, true); });
          chip.addEventListener('mouseleave', function () { pointAt(i2, false); });
          chip.addEventListener('focus', function () { pointAt(i2, true); });
          chip.addEventListener('blur', function () { pointAt(i2, false); });
          strip.appendChild(chip);
          chips.push(chip);
        })(i);
      }
      paintStrip(mask);
      modeBtns.land.setAttribute('aria-pressed', setsMode === 'land');
      modeBtns.pairs.setAttribute('aria-pressed', setsMode === 'pairs');
      modeBtns.land.classList.toggle('on', setsMode === 'land');
      modeBtns.pairs.classList.toggle('on', setsMode === 'pairs');
      landHost.hidden = setsMode !== 'land';
      pairHost.hidden = setsMode !== 'pairs';
      if (setsMode === 'land' && !land) buildLand();
      if (land) {   /* keep the map in step even while the pair grid is shown */
        var been = {};
        hist.forEach(function (h) { been[h.before] = true; been[h.before + '-' + h.after] = true; });
        Object.keys(land.nodes).forEach(function (m) {
          land.nodes[m].setAttribute('class', 'pz-land-node' + (single(+m) ? ' goal' : '') + (+m === mask ? ' here' : been[m] ? ' been' : ''));
        });
        var es = land.edges.childNodes;
        for (i = 0; i < es.length; i++) es[i].classList.toggle('been', !!been[es[i].getAttribute('data-edge')]);
      }
      if (setsMode === 'land') {
        setsNote.textContent = 'Each circle is a set of ' + p.unit + ' that can come up: ' + land.count + ' sets in all. The number on the left is the size of the sets in that row. ' +
          'You are at the ringed circle, the set ' + setName(mask) + '. A move is a step along a line of its colour. ' +
          (land.goal ? 'The green circles are sets with one member: reach one and you have won.' : 'No circle has only one member, so this puzzle cannot be won.');
      } else {
        if (!pairDist) buildPairs();
        var html = '<table class="pz-pair-table"><tr><th></th>', stuck = 0;
        var was = stepNow && hist.length ? hist[hist.length - 1].before : 0;   /* pairs that this move has just closed fade out */
        for (j = 1; j < n; j++) html += '<th>' + shortNames[j] + '</th>';
        html += '</tr>';
        for (i = 0; i < n - 1; i++) {
          html += '<tr><th>' + shortNames[i] + '</th>';
          for (j = 1; j < n; j++) {
            if (j <= i) { html += '<td class="none"></td>'; continue; }
            var pm = (1 << i) | (1 << j), dd = pairDist[pm];
            if (dd === null) stuck++;
            html += '<td class="' + ((mask & pm) === pm ? 'in' : (was & pm) === pm ? 'an-left' : '') + (dd === null ? ' stuck' : '') + '" data-pair="' + i + '-' + j + '" title="' + p.states[i] + ' and ' + p.states[j] + '">' + (dd === null ? 'never' : dd) + '</td>';
          }
          html += '</tr>';
        }
        pairHost.innerHTML = html + '</table>';
        setsNote.textContent = 'Each square is a pair of ' + p.unit + '. The number is the fewest moves that bring that pair together. ' +
          'A filled square is a pair in which both are still possible. ' +
          (stuck ? stuck + (stuck === 1 ? ' pair says' : ' pairs say') + ' "never": no moves bring them together, so this puzzle cannot be won.' : 'Every pair can be brought together, so this puzzle can be won.');
      }
    }
    function setRep(r) {
      if (r !== 'scene' && !allowedReps()) r = 'scene';
      if (r === rep) return;
      settle();
      var from = rep;
      rep = r;
      angles = {};
      draw();
      /* "this is that": ring every place as the picture turns into dots, or back */
      if ((from === 'scene') !== (r === 'scene') && !reduced() && AN.motion() !== 'off') {
        for (var i = 0; i < n; i++) s('circle', { cx: f(cur()[i].x), cy: f(cur()[i].y), r: 16, 'class': 'pz-flash' }, flashes);
      }
    }
    function drawReps() {
      var ok = allowedReps();
      if (!ok && rep !== 'scene') rep = 'scene';
      repRow.hidden = !ok;
      host.classList.toggle('pz-rep-dots', rep !== 'scene');
      ['scene', 'dots', 'sets'].forEach(function (r) {
        repBtns[r].classList.toggle('on', rep === r);
        repBtns[r].setAttribute('aria-pressed', rep === r);
      });
      keyLine.hidden = rep === 'scene';
      if (rep !== 'scene') {
        var key = shortNames.join() === p.states.join() ? 'Each dot is one of the ' + n + ' ' + p.unit + ', with the same name and in the same place as in the picture. '
          : 'Each dot is one of the ' + n + ' ' + p.unit + ': ' + p.states.map(function (nm, i) { return shortNames[i] + ' is ' + nm; }).join(', ') + '. ';
        keyLine.textContent = key + 'A solid dot is still possible. Each move has arrows of its own colour, one out of every dot.';
      }
      setsBox.hidden = rep !== 'sets';
      if (rep === 'sets') drawSets();
    }
    if (opts.rep && allowedReps()) rep = opts.rep === 'sets' ? 'sets' : opts.rep === 'dots' ? 'dots' : 'scene';


    /* ---- drawing */
    function cur() { return rep === 'scene' ? pos : dpos; }
    function pose(i, angle) {
      return 'translate(' + f(cur()[i].x) + 'px,' + f(cur()[i].y) + 'px) rotate(' + (rep === 'scene' ? angle || 0 : 0) + 'deg)';
    }
    function poseAt(x, y, angle, scale) {
      return 'translate(' + f(x) + 'px,' + f(y) + 'px) rotate(' + f(angle || 0) + 'deg)' + (scale ? ' scale(' + Math.round(scale * 1000) / 1000 + ')' : '');
    }

    /* ---- how a move looks: the path that a token follows from one place to the next */
    var rotBy = p.moves.map(function (mv) {      /* the move turns a ring by this many places; 0 if it is not a turn */
      var c = mv.map[0];
      for (var i = 0; i < n; i++) if (mv.map[i] !== (i + c) % n) return 0;
      return c;
    });
    var pushDir = p.moves.map(function (mv) {    /* the one direction in which the move pushes everything; null if there is none */
      var sx = 0, sy = 0, vs = [], i;
      for (i = 0; i < n; i++) if (mv.map[i] !== i) {
        var dx = pos[mv.map[i]].x - pos[i].x, dy = pos[mv.map[i]].y - pos[i].y, l = Math.sqrt(dx * dx + dy * dy) || 1;
        vs.push([dx / l, dy / l]); sx += dx / l; sy += dy / l;
      }
      var L = Math.sqrt(sx * sx + sy * sy);
      if (!vs.length || L < 1e-6) return null;
      sx /= L; sy /= L;
      return vs.every(function (v) { return v[0] * sx + v[1] * sy > 0.7; }) ? { x: sx, y: sy } : null;
    });
    function line(A, B) { return function (e) { return { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e }; }; }
    function quad(A, M, B) {
      return function (e) { var u = 1 - e; return { x: u * u * A.x + 2 * u * e * M.x + e * e * B.x, y: u * u * A.y + 2 * u * e * M.y + e * e * B.y }; };
    }
    function arc(i, steps, r) { return function (e) { return ringPoint(i + steps * e, n, r); }; }
    function hop(path) { return function (e) { var q = path(e); q.scale = 1 + 0.28 * Math.sin(Math.PI * e); return q; }; }
    function signed(d) { d = ((d % n) + n) % n; return d > n / 2 ? d - n : d; }   /* the shorter way round a ring */
    /* The path of a token from one place to another under move k, as a function of time from 0 to 1.
     * null: the token stays where it is. In the diagram the path is the drawn arrow; in the picture
     * it is what the story says: along the track, through the tube, down the chute, across the pond. */
    function route(from, to, k) {
      var A = cur()[from], B = cur()[to], sc = p.scene, ref;
      if (rep !== 'scene') {
        ref = arrowRefs[k + '-' + from];
        return from === to || !ref ? null : quad(A, ref, B);
      }
      if (from === to) {
        ref = sc.type === 'graph' ? sceneRefs.wheel[k + '-' + from] : null;
        if (ref) return function (e) { var t = 0.4 * Math.sin(Math.PI * e); return { x: A.x + (ref.x - A.x) * t, y: A.y + (ref.y - A.y) * t }; };   /* a run in the wheel */
        var d = sc.type === 'row' || sc.type === 'col' || sc.type === 'grid' ? pushDir[k] : null;
        if (!d) return null;
        return function (e) { var t = 5 * Math.sin(Math.PI * e); return { x: A.x + d.x * t, y: A.y + d.y * t }; };   /* it bumps the wall */
      }
      if (sc.type === 'row' && Math.abs(to - from) > 1) {   /* a jump, or the way round from one end to the other */
        return quad(A, { x: (A.x + B.x) / 2, y: A.y - Math.min(52, 16 + 9 * Math.abs(to - from)) }, B);
      }
      if (sc.type === 'ring') {
        var R = ringRadius(sc), c = rotBy[k];
        if (sc.art === 'track') return arc(from, ((to - from) % n + n) % n, R);   /* a train only runs forwards */
        if (sc.art === 'rooms' && !c && sc.chute && from === n - 1 && to === 0) {
          return quad(A, ringPoint(n - 0.5, n, R + (n > 4 ? 26 : n > 3 ? 34 : 50)), B);
        }
        if (sc.art === 'pads') return hop(c ? arc(from, signed(c), R) : line(A, B));
        if (sc.art === 'mats' && (c ? 2 * c === n : Math.abs(signed(to - from)) > 1)) return line(A, B);   /* straight across the circle */
        return arc(from, signed(c || to - from), R);
      }
      if (sc.type === 'graph') {
        ref = sceneRefs.tube[k + '-' + from];
        if (ref) return quad(A, ref, B);
      }
      return line(A, B);
    }
    /* the arrow, tube or wheel that a token uses is picked out while it moves */
    function light(from, to, k, lit) {
      var ref;
      if (rep !== 'scene') {
        ref = arrowRefs[k + '-' + from];
        if (ref) ref.els.forEach(function (e2) { lit.push([e2, 'go']); });
      } else if (p.scene.type === 'graph') {
        ref = sceneRefs.tube[k + '-' + from];
        if (ref) lit.push([ref.el, 'go']);
        ref = sceneRefs.wheel[k + '-' + from];
        if (ref) lit.push([ref.el, 'an-spin']);
      }
    }
    /* where to write that possibilities have merged at place t */
    function anchor(t) {
      if (rep === 'scene' && pos[t].rot != null) {
        var a = pos[t].rot * Math.PI / 180;
        return { x: 160 + 46 * Math.cos(a), y: 100 + 46 * Math.sin(a) };
      }
      return { x: Math.min(300, cur()[t].x + 15), y: Math.max(12, cur()[t].y - 17) };
    }

    function shown() {
      if (view === 'all') return members(mask, n);
      return (open || peeked || single(mask)) ? [real] : [];
    }
    function drawTokens() {
      while (tokens.firstChild) tokens.removeChild(tokens.firstChild);
      var list = shown(), solid = list.length === 1;
      list.forEach(function (i) {
        var g = s('g', { 'class': 'pz-tok' + (solid ? ' sure' : ''), 'data-state': i }, tokens);
        if (pos[i].rot != null && angles[i] == null) angles[i] = pos[i].rot;
        g.style.transition = 'none';   /* the position is set frame by frame */
        g.style.transform = pose(i, pos[i].rot != null ? angles[i] : 0);
        var inner = s('g', { 'class': 'pz-tok-in' }, g);
        if (rep === 'scene') sprite(p.sprite, inner);
        else {
          s('circle', { cx: 0, cy: 0, r: 11, 'class': 'pz-dot' }, inner);
          s('text', { x: 0, y: 4, 'class': 'pz-dot-label' }, inner, shortNames[i]);
        }
      });
    }
    function solved() { return single(mask); }
    function count() { return hist.length; }

    function draw(keepTokens) {
      var done = solved(), k = bits(mask), i;
      host.classList.toggle('pz-view-one', view === 'one');
      host.classList.toggle('pz-dark', view === 'one' && !open && !peeked && !done);
      host.classList.toggle('pz-done', done);
      viewBtns.one.classList.toggle('on', view === 'one');
      viewBtns.all.classList.toggle('on', view === 'all');
      viewBtns.one.setAttribute('aria-pressed', view === 'one');
      viewBtns.all.setAttribute('aria-pressed', view === 'all');
      realRow.hidden = view !== 'one' || open;
      peekBtn.textContent = peeked ? 'Cover it again' : 'Peek';
      peekBtn.disabled = done;
      if (!keepTokens) drawTokens();

      var best = starsOf(p.id);
      starBox.textContent = starText(best);
      starBox.setAttribute('aria-label', best + ' of 3 stars');
      starBox.title = p.ask && !best ? 'Stars: solve it, or show that it cannot be done' : 'Three stars for the shortest possible answer';
      counter.textContent = 'Moves: ' + count() + (p.impossible || (p.ask && !best && !done) ? '' : ' · shortest possible: ' + p.par);
      undoBtn.disabled = !hist.length;
      againBtn.disabled = !hist.length && !claimed;
      for (i = 0; i < p.moves.length; i++) keyBtns[p.moves[i].key].disabled = done;

      var typing = inputMode === 'type';
      host.classList.toggle('pz-typing', typing);
      inputRow.hidden = inputRule !== 'choice';
      inputBtns.buttons.classList.toggle('on', !typing);
      inputBtns.type.classList.toggle('on', typing);
      inputBtns.buttons.setAttribute('aria-pressed', !typing);
      inputBtns.type.setAttribute('aria-pressed', typing);
      keyRow.hidden = typing;
      typeBox.hidden = !typing;
      undoBtn.hidden = typing;
      wordBox.disabled = claimed;
      if (!fromBox) {   /* moves made by a button, by Show me or by Start again are written into the box */
        if (wordBox.value !== wordNow()) wordBox.value = wordNow();
        wordBox.classList.remove('bad');
        typeNote.textContent = hist.length || claimed ? '' : 'To take a move back, delete its letter.';
      }

      /* the moves so far, each with the number of possibilities it left */
      trail.innerHTML = '';
      hist.forEach(function (h) {
        var chip = el('span', 'pz-chip am-l' + keyOf[h.key].slot + (h.after < h.before ? ' pay' : ' set'));
        chip.appendChild(document.createTextNode(keyOf[h.key].mv.name));
        chip.appendChild(el('span', 'pz-chip-n', String(bits(h.after))));
        chip.title = keyOf[h.key].mv.name + ': ' + bits(h.before) + ' → ' + bits(h.after) + ' possibilities';
        if (stepNow && h === hist[hist.length - 1]) chip.classList.add('an-new');
        trail.appendChild(chip);
      });

      status.className = 'am-status' + (done || claimed ? ' is-done' : '');
      status.innerHTML = '';
      var line;
      if (claimed) {
        status.appendChild(el('p', null, 'Right. It cannot be done. ' + (assisted ? '' : starText(3))));
        status.appendChild(el('p', null, p.why));
      } else if (done) {
        var name = p.states[members(mask, n)[0]];
        line = p.sure.replace('{s}', name) + ' ';
        if (assisted) line += 'That was a shortest answer: ' + count() + ' moves. Press Start again and do it yourself to earn stars.';
        else {
          var got = starsFor(count(), p.par);
          line += 'Solved in ' + count() + (count() === 1 ? ' move. ' : ' moves. ') + starText(got) + ' ';
          line += got === 3 ? 'No shorter answer exists.' : 'The shortest answer has ' + p.par + (p.par === 1 ? ' move.' : ' moves.');
        }
        status.appendChild(el('p', null, line));
        status.appendChild(el('p', null, p.after));
      } else {
        if (view === 'one' && !open) {
          line = peeked ? 'You peeked. A real ' + p.thing.replace(/^(The|A) /, '').toLowerCase() + ' would not let you.' :
            'It is dark. ' + p.thing + ' is in there somewhere.';
          line += ' ' + k + ' ' + p.unit + ' are still possible.';
        } else if (open) {
          line = 'There are players on ' + k + ' ' + p.unit + '.';
        } else {
          line = k + ' ' + p.unit + ' are still possible.';
        }
        status.appendChild(el('p', null, line));
      }

      hintBtn.disabled = hintAt >= p.hints.length || done || claimed;
      hintBtn.textContent = hintAt ? 'Another hint (' + hintAt + ' of ' + p.hints.length + ')' : 'Hint';
      showBtn.disabled = claimed;
      claimBtn.disabled = claimed || done;
      hintBox.innerHTML = '';
      for (i = 0; i < hintAt; i++) hintBox.appendChild(el('p', null, 'Hint ' + (i + 1) + '. ' + p.hints[i]));
      svg.setAttribute('aria-label', p.title + '. ' + (done ? p.sure.replace('{s}', p.states[members(mask, n)[0]]) : k + ' ' + p.unit + ' are still possible.'));
      drawReps();
    }

    /* ---- moves */
    function settle() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (anim) { anim.run.cancel(); anim.clean(); anim = null; }
      clearTimeout(badgeTimer);
      while (flashes.firstChild) flashes.removeChild(flashes.firstChild);
    }
    /* The Sets view of a move: every member that moves flies from its chip to the chip of the place where
     * it lands, and the ring on the map of sets walks along the line of the move. */
    function setsStep(before, map, k) {
      if (rep !== 'sets' || !chips) return null;
      var after = image(before, map), ghosts = [], stay = 0, walker = null, edge = null, len = 0, here = null;
      var box = strip.getBoundingClientRect(), rects = chips.map(function (c) { return c.getBoundingClientRect(); });
      members(before, n).forEach(function (a) {
        var b = map[a];
        if (a === b) { stay |= 1 << a; return; }
        var g = el('span', 'pz-strip-dot on pz-strip-ghost', p.states[a]);
        g.setAttribute('aria-hidden', 'true');
        g.style.cssText = 'position:absolute;margin:0;pointer-events:none;will-change:transform;left:' + f(rects[a].left - box.left) + 'px;top:' + f(rects[a].top - box.top) + 'px;';
        ghosts.push({ el: g, dx: rects[b].left + rects[b].width / 2 - rects[a].left - rects[a].width / 2, dy: rects[b].top - rects[a].top });
      });
      strip.style.position = 'relative';
      ghosts.forEach(function (g) { strip.appendChild(g.el); });
      paintStrip(stay);
      if (setsMode === 'land' && land && after !== before) {
        edge = land.edges.querySelector('[data-edge="' + before + '-' + after + '"][data-k="' + k + '"]');
        if (edge) {
          len = edge.getTotalLength();
          here = land.nodes[after];
          here.classList.add('an-wait');
          edge.classList.add('go');
          walker = s('circle', { r: land.rad + 1, cx: here.getAttribute('cx'), cy: here.getAttribute('cy'), 'class': 'pz-land-node here pz-land-walker' }, land.svg);
        }
      }
      return {
        frame: function (e) {
          ghosts.forEach(function (g) { g.el.style.transform = 'translate(' + f(g.dx * e) + 'px,' + f(g.dy * e) + 'px)'; });
          if (walker) { var q = edge.getPointAtLength(len * e); walker.setAttribute('cx', f(q.x)); walker.setAttribute('cy', f(q.y)); }
        },
        clean: function () {
          ghosts.forEach(function (g) { if (g.el.parentNode) g.el.parentNode.removeChild(g.el); });
          if (walker) { land.svg.removeChild(walker); here.classList.remove('an-wait'); edge.classList.remove('go'); }
        }
      };
    }
    /* Merged possibilities: a ring, the fused token swells for a moment, and a badge says how many became one. */
    function markMerges(hit, how) {
      var any = false;
      Object.keys(hit).forEach(function (t) {
        if (hit[t] < 2) return;
        any = true;
        s('circle', { cx: f(cur()[t].x), cy: f(cur()[t].y), r: 20, 'class': 'pz-flash' }, flashes);
        var at = anchor(+t), g = s('g', { 'class': 'an-badge-in' }, s('g', { 'class': 'an-badge pz-merge', transform: 'translate(' + f(at.x) + ' ' + f(at.y) + ')' }, flashes));
        s('rect', { x: -15, y: -8.5, width: 30, height: 17, rx: 8.5, fill: '#1c7c54' }, g);
        s('text', { x: 0, y: 3.8, fill: '#fff', 'font-size': 10.5, 'font-weight': 700, 'text-anchor': 'middle' }, g, hit[t] + '→1');
        var tok = tokens.querySelector('[data-state="' + t + '"]');
        if (tok && how === 'full') tok.classList.add('fused');
        if (how === 'full' && rep === 'sets' && chips && chips[t].animate) {
          try { chips[t].animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); } catch (e) { /* no pulse */ }
        }
      });
      if (any) badgeTimer = setTimeout(function () { while (flashes.firstChild) flashes.removeChild(flashes.firstChild); }, 1500);
    }
    function press(key) {
      if (solved() || claimed || !keyOf[key]) return;
      settle();
      drawTokens();
      var map = keyOf[key].mv.map, before = mask, i, k = p.moves.indexOf(keyOf[key].mv);
      var how = instant || !AN.run ? 'off' : AN.motion();
      var hit = {};
      members(mask, n).forEach(function (a) { hit[map[a]] = (hit[map[a]] || 0) + 1; });
      /* every token that is drawn goes where the move sends it, along the path of the move */
      var nodes = tokens.childNodes, newAngles = {}, plan = [], lit = [];
      for (i = 0; i < nodes.length; i++) {
        var from = +nodes[i].getAttribute('data-state'), to = map[from], item = { el: nodes[i], from: from, to: to };
        if (rep === 'scene' && pos[from].rot != null) {
          var d = ((pos[to].rot - pos[from].rot) % 360 + 540) % 360 - 180;
          if (d === -180) d = 180;
          newAngles[to] = (angles[from] || 0) + d;
          item.a0 = angles[from] || 0;
          item.a1 = newAngles[to];
        } else if (how === 'full') {
          item.path = route(from, to, k);
          light(from, to, k, lit);
        }
        plan.push(item);
      }
      hist.push({ key: key, before: before, after: image(before, map), realBefore: real, angles: angles });
      mask = image(before, map);
      real = map[real];
      angles = newAngles;
      if (solved() && !assisted) saveStars(p.id, starsFor(count(), p.par));
      var finish = function () {
        anim = null;
        draw();
        if (how !== 'off' && (view === 'all' || solved())) markMerges(hit, how);
        if (how === 'reduced') for (var j = 0; j < tokens.childNodes.length; j++) tokens.childNodes[j].classList.add('an-in');
      };
      if (how !== 'off') { AN.flash(keyBtns[key]); AN.flash(legendItems[key]); }
      if (how !== 'full') { finish(); return; }
      stepNow = true;
      draw(true);   /* refresh everything but the tokens while they move */
      stepNow = false;
      var sets = setsStep(before, map, k);
      host.setAttribute('data-go', k);
      lit.forEach(function (l) { l[0].classList.add(l[1]); });
      var clean = function () {
        host.removeAttribute('data-go');
        lit.forEach(function (l) { l[0].classList.remove(l[1]); });
        if (sets) sets.clean();
      };
      anim = { clean: clean, run: AN.run(MOVE_MS / AN.speed(), function (e) {
        for (var j = 0; j < plan.length; j++) {
          var it = plan[j], q;
          if (it.a0 != null) it.el.style.transform = poseAt(160, 100, it.a0 + (it.a1 - it.a0) * e);
          else if (it.path) { q = it.path(e); it.el.style.transform = poseAt(q.x, q.y, 0, q.scale); }
        }
        if (sets) sets.frame(e);
      }, function () { clean(); finish(); }) };
    }
    function undo() {
      settle();
      var h = hist.pop();
      if (!h) return;
      mask = h.before;
      real = h.realBefore;
      angles = h.angles;
      draw();
    }

    /* ---- the word box. The word in the box is the list of moves made: a new letter is a move,
     * and a changed or deleted letter takes back every move from that letter on. */
    function wordNow() { return hist.map(function (h) { return h.key; }).join(''); }
    function moveList() {
      return p.moves.map(function (mv) { return mv.key + ' for ' + mv.name; }).join(p.moves.length > 2 ? ', ' : ' or ').replace(/, ([^,]*)$/, ' or $1');
    }
    function rewind(to) {
      settle();
      while (hist.length > to) {
        var h = hist.pop();
        mask = h.before;
        real = h.realBefore;
        angles = h.angles;
      }
      if (!hist.length) assisted = false;   /* an empty box is a fresh start */
      draw();
    }
    function onType() {
      stopShow();
      if (claimed) return;
      var raw = wordBox.value, clean = raw.toLowerCase().replace(/\s+/g, '');
      if (clean !== raw) {
        var at = wordBox.selectionStart;
        wordBox.value = clean;
        if (clean.length === raw.length && at != null) { try { wordBox.setSelectionRange(at, at); } catch (e) { /* ignore */ } }
      }
      var good = 0;
      while (good < clean.length && keyOf[clean.charAt(good)]) good++;
      var target = clean.slice(0, good), bad = good < clean.length ? clean.charAt(good) : null;
      var w = wordNow(), c = 0;
      while (c < w.length && c < target.length && w.charAt(c) === target.charAt(c)) c++;
      fromBox = true;
      if (c < w.length) rewind(c);
      function note() {
        var text = '';
        if (bad) {
          text = (/[a-z]/.test(bad) ? 'The letter ' + bad : '"' + bad + '"') + ' is not a move in this puzzle. Use ' + moveList() + '.' +
            (good < clean.length - 1 ? ' The letters after it are waiting.' : '');
        } else if (solved() && target.length > hist.length) {
          text = 'Your word already works after ' + hist.length + (hist.length === 1 ? ' letter' : ' letters') + '. The rest is not needed and is not counted.';
        } else if (!hist.length) {
          text = 'To take a move back, delete its letter.';
        }
        typeNote.textContent = text;
        wordBox.classList.toggle('bad', !!bad);
      }
      startQueue({
        more: function () { return hist.length < target.length && !solved(); },
        key: function () { return target.charAt(hist.length); },
        gap: function () { return AN.motion() === 'full' ? TYPE_MS / AN.speed() : 250; },
        after: note
      });
    }
    /* A queue plays its letters one at a time. A press on anything else stops it; Skip plays the rest at once. */
    function startQueue(q) {
      queue = q;
      stepQueue();
    }
    function stepQueue() {
      var q = queue;
      if (!q) return;
      q.timer = null;
      if (q.more()) press(q.key());
      if (q.more()) q.timer = setTimeout(stepQueue, q.gap());
      else queue = null;
      skipBtn.hidden = !queue;
      if (q.after) q.after();
    }
    function stopQueue() {
      if (queue) clearTimeout(queue.timer);
      queue = null;
      skipBtn.hidden = true;
    }
    function skipQueue() {
      var q = queue, guard = 200;
      if (!q) return;
      stopQueue();
      instant = true;
      while (q.more() && guard-- > 0) press(q.key());
      instant = false;
      if (q.after) q.after();
    }
    function restart() {
      settle();
      hist = [];
      mask = full;
      real = realStart;
      angles = {};
      assisted = false;
      claimed = false;
      peeked = false;
      draw();
    }
    function stopShow() { showToken++; stopQueue(); fromBox = false; }
    function showMe() {
      stopShow();
      if (p.impossible) {
        settle();
        assisted = true;
        claimed = true;
        draw();
        return;
      }
      restart();
      assisted = true;
      view = 'all';
      draw();
      var i = 0;
      startQueue({
        more: function () { return i < p.solution.length; },
        key: function () { return p.solution[i++]; },
        gap: function () { return AN.motion() === 'full' ? SHOW_MS / AN.speed() : 500; }
      });
    }
    function claim() {
      stopShow(); settle();
      if (p.impossible) {
        claimed = true;
        if (!assisted) saveStars(p.id, 3);
        draw();
      } else {
        draw();
        status.innerHTML = '';
        status.appendChild(el('p', null, 'This one can be done. Keep looking, or ask for a hint.'));
      }
    }

    draw();
    return { press: press, restart: restart, setRep: setRep, state: function () { return { mask: mask, rep: rep, moves: hist.length }; } };
  }

  /* ---------------------------------------------------------- puzzle room */

  function mountRoom(host) {
    host.innerHTML = '';
    host.className = 'pz-room-list';
    var total = el('p', 'pz-room-total');
    host.appendChild(total);
    var list = el('ol', 'pz-list');
    host.appendChild(list);
    var rows = [], openId = null;
    DATA.forEach(function (p) {
      var li = el('li', 'pz-item');
      var row = el('div', 'pz-item-row');
      var info = el('div', 'pz-item-info');
      info.appendChild(el('span', 'pz-item-title', p.number + '. ' + p.title));
      info.appendChild(el('span', 'pz-item-meta', p.setting + ' · ' + p.states.length + ' ' + p.unit + ' · level ' + p.level + ' of 5'));
      var stars = el('span', 'pz-stars');
      var slot = el('div', 'pz-item-slot');
      var play = button('am-tool', 'Play', function () {
        var was = openId === p.id;
        rows.forEach(function (r) { r.slot.innerHTML = ''; r.play.textContent = 'Play'; r.li.classList.remove('open'); });
        openId = was ? null : p.id;
        if (!was) {
          var inner = el('div');
          slot.appendChild(inner);
          mount(inner, p, { diagram: 'auto' });
          play.textContent = 'Close';
          li.classList.add('open');
        }
      });
      row.appendChild(info);
      row.appendChild(stars);
      row.appendChild(play);
      li.appendChild(row);
      li.appendChild(slot);
      list.appendChild(li);
      rows.push({ p: p, li: li, stars: stars, slot: slot, play: play });
    });
    function refresh() {
      var sum = 0;
      rows.forEach(function (r) {
        var n = starsOf(r.p.id);
        sum += n;
        r.stars.textContent = starText(n);
        r.stars.setAttribute('aria-label', n + ' of 3 stars');
      });
      total.textContent = 'Stars earned: ' + sum + ' of ' + 3 * DATA.length + '. Three stars for a shortest answer, or for showing that a puzzle cannot be done.';
    }
    listeners = listeners.filter(function (l) { return l.host.isConnected; });
    refresh.host = host;
    listeners.push(refresh);
    refresh();
  }

  function mountAll(scope) {
    var nodes = (scope || document).querySelectorAll('[data-puzzle]'), i;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-mounted')) continue;
      var p = BY[nodes[i].getAttribute('data-puzzle')];
      if (!p) { nodes[i].textContent = 'This puzzle could not be loaded.'; continue; }
      nodes[i].setAttribute('data-mounted', '1');
      mount(nodes[i], p, { view: nodes[i].getAttribute('data-view'), diagram: nodes[i].getAttribute('data-diagram'),
        rep: nodes[i].getAttribute('data-rep'), sets: nodes[i].getAttribute('data-sets'), input: nodes[i].getAttribute('data-input') });
    }
    nodes = (scope || document).querySelectorAll('[data-puzzle-room]');
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-mounted')) continue;
      nodes[i].setAttribute('data-mounted', '1');
      mountRoom(nodes[i]);
    }
  }

  root.Puzzles = { mount: mount, mountAll: mountAll, data: DATA, starsOf: starsOf };
})(window);
