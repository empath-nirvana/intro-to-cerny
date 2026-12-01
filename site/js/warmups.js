/* Small figures for the book (Chapters 1 to 3 and the side trips). Each is configured by JSON, like
 * the automaton playground, and reuses its drawing helpers (Automata.geo).
 *
 *   <div data-mapplay>    one map of a finite set, rewired by the reader        (old s1-1; not in the book now, see attic/cut-2026-11-30)
 *   <div data-lock>       a lock that opens on one word of a given length       (s2-1)
 *   <div data-oracle>     a hidden machine that answers yes or no               (s3-1)
 *   <div data-nfa>        a nondeterministic machine: mode "choose" | "tokens"  (s3-4, s4-3)
 *   <div data-product>    two machines reading the same word, and their grid    (s4-2)
 *   <div data-landscape>  the subsets of the states as a landscape; pairs view  (s5-2, s5-3)
 *   <div data-bounds>     the bounds on the reset threshold, for a chosen n     (s6-3)
 *
 * Then: Warmups.mountAll(rootElement)
 */
(function (root) {
  'use strict';

  var A = root.Automata || (typeof require !== 'undefined' ? require('./automata.js') : null);
  var G = A.geo, el = G.el, esc = G.esc, f = G.f, R = G.R;
  var AN = A.anim;   /* how a move is shown: see automata.js */
  var MOVE_MS = 420;
  var uid = 0;

  function button(cls, text, fn) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  function slot(k, keys) { return G.slotOf(k, keys); }
  function wordHTML(w, keys) {
    var out = '';
    for (var i = 0; i < w.length; i++) out += '<span class="am-l' + slot(w[i], keys) + '">' + esc(w[i]) + '</span>';
    return out;
  }
  function bits(mask, n) { return A.statesOf(mask, n); }
  function count(mask) { var c = 0; while (mask) { c += mask & 1; mask >>= 1; } return c; }
  function head(host, title) {
    host.innerHTML = '';
    host.classList.add('am');
    if (title) {
      var h = el('div', 'am-head');
      h.appendChild(el('span', 'am-title', title));
      host.appendChild(h);
    }
  }

  /* ----------------------------------------------- a diagram with many arrows */

  /* trans: { letter: [ [targets of state 0], [targets of state 1], ... ] } */
  function normalise(letters) {
    var out = {};
    Object.keys(letters).forEach(function (k) {
      out[k] = letters[k].map(function (t) { return t == null ? [] : (Array.isArray(t) ? t : [t]); });
    });
    return out;
  }

  function Diagram(cfg) {
    var trans = normalise(cfg.letters);
    var keys = Object.keys(trans);
    var n = Array.isArray(cfg.states) ? cfg.states.length : trans[keys[0]].length;
    var labels = Array.isArray(cfg.states) ? cfg.states : bits((1 << n) - 1, n).map(String);
    var pos = G.layoutPositions(cfg, n);
    var isLine = cfg.layout === 'line';
    var cx = 0, cy = 0;
    pos.forEach(function (p) { cx += p.x / n; cy += p.y / n; });
    var accept = A.maskOf(cfg.accept || []);
    var pad = R + 46, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    pos.forEach(function (p) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    var vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad];
    function loopDir(i) {
      if (cfg.loopDir && cfg.loopDir[i] != null) return cfg.loopDir[i] * Math.PI / 180;
      var dx = pos[i].x - cx, dy = pos[i].y - cy;
      if (isLine || dx * dx + dy * dy < 1) return -Math.PI / 2;
      return Math.atan2(dy, dx);
    }
    function svg(tokens, ghosts) {
      var groups = {}, order = [], out = '';
      keys.forEach(function (k) {
        for (var i = 0; i < n; i++) trans[k][i].forEach(function (j) {
          var id = i + '>' + j;
          if (!groups[id]) { groups[id] = { i: i, j: j, ks: [] }; order.push(id); }
          groups[id].ks.push(k);
        });
      });
      order.forEach(function (id) {
        var g = groups[id];
        var geo = g.i === g.j ? G.loopGeometry(pos[g.i], loopDir(g.i)) : G.edgeGeometry(pos[g.i], pos[g.j]);
        out += '<g class="am-edge ' + (g.ks.length === 1 ? 'am-l' + slot(g.ks[0], keys) : 'am-lmix') + '">' +
          '<path class="am-edge-line" d="' + geo.line + '"/><path class="am-edge-head" d="' + geo.head + '"/>' +
          '<text class="am-edge-label" x="' + f(geo.lx) + '" y="' + f(geo.ly) + '">' + esc(g.ks.join(', ')) + '</text></g>';
      });
      if (cfg.start != null) {
        var starts = Array.isArray(cfg.start) ? cfg.start : [cfg.start];
        starts.forEach(function (s) {
          var p = pos[s], ux = isLine ? -1 : (p.x - cx) / (Math.hypot(p.x - cx, p.y - cy) || 1), uy = isLine ? 0 : (p.y - cy) / (Math.hypot(p.x - cx, p.y - cy) || 1);
          if (cfg.startDir != null) { ux = Math.cos(cfg.startDir * Math.PI / 180); uy = Math.sin(cfg.startDir * Math.PI / 180); }
          out += '<g class="am-start"><path class="am-edge-line" d="M' + f(p.x + ux * (R + 30)) + ' ' + f(p.y + uy * (R + 30)) +
            'L' + f(p.x + ux * (R + 10)) + ' ' + f(p.y + uy * (R + 10)) + '"/><path class="am-edge-head" d="' +
            G.arrowHead(p.x + ux * (R + 3), p.y + uy * (R + 3), -ux, -uy) + '"/></g>';
        });
      }
      for (var i = 0; i < n; i++) {
        if (accept & (1 << i)) out += '<circle class="am-accept" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + (R + 4.5) + '"/>';
        out += '<circle class="am-node" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + R + '"/>';
        if (ghosts & (1 << i)) out += '<circle class="wu-ghost" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + (R - 4) + '"/>';
        if (tokens & (1 << i)) out += '<circle class="am-token" cx="' + f(pos[i].x) + '" cy="' + f(pos[i].y) + '" r="' + (R - 3.5) + '"/>';
        out += '<text class="am-label' + (tokens & (1 << i) ? ' on' : '') + '" x="' + f(pos[i].x) + '" y="' + f(pos[i].y) + '">' + esc(labels[i]) + '</text>';
      }
      return '<svg viewBox="' + vb.map(f).join(' ') + '" role="img" style="max-width:' + f(vb[2] * 1.3) + 'px" aria-label="Machine diagram">' + out + '</svg>';
    }
    function step(mask, k) {
      var out = 0;
      for (var i = 0; i < n; i++) if (mask & (1 << i)) trans[k][i].forEach(function (j) { out |= 1 << j; });
      return out;
    }
    /* the arrows that the tokens of a set follow on letter k, as pairs [from, to] */
    function moves(mask, k) {
      var out = [];
      for (var i = 0; i < n; i++) if (mask & (1 << i)) trans[k][i].forEach(function (j) { out.push([i, j]); });
      return out;
    }
    /* Draws the diagram into a stage. glide() first shows every token travelling along its arrow;
     * tokens that arrive at the same state merge there, with a ring and a badge. */
    function draw(stage, tokens, ghosts) {
      if (stage.wuGlide) { stage.wuGlide.cancel(); stage.wuGlide = null; }
      clearTimeout(stage.wuBadge);
      stage.innerHTML = svg(tokens, ghosts);
    }
    function glide(stage, mv, tokens, ghosts) {
      draw(stage, tokens, ghosts);
      var how = AN.motion();
      if (how === 'off' || !mv || !mv.length) return;
      var hits = {}, extra = '';
      mv.forEach(function (m) { hits[m[1]] = (hits[m[1]] || 0) + 1; });
      Object.keys(hits).forEach(function (j) {
        if (hits[j] < 2) return;
        extra += '<circle class="am-pulse" cx="' + f(pos[j].x) + '" cy="' + f(pos[j].y) + '" r="' + (R + 2) + '"/>' + AN.badge(pos[j].x + R + 4, pos[j].y - R - 2, hits[j]);
      });
      function finish() {
        stage.wuGlide = null;
        stage.innerHTML = svg(tokens, ghosts).replace('</svg>', extra + '</svg>');
        if (extra) stage.wuBadge = setTimeout(function () {
          var old = stage.querySelectorAll('.an-badge');
          for (var b = 0; b < old.length; b++) old[b].parentNode.removeChild(old[b]);
        }, 1400);
      }
      if (how === 'reduced') { finish(); return; }
      stage.innerHTML = svg(0, ghosts);
      var sv = stage.querySelector('svg'), dots = mv.map(function (m) {
        var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('class', 'am-token');
        c.setAttribute('r', R - 3.5);
        c.style.transform = 'translate(' + f(pos[m[0]].x) + 'px,' + f(pos[m[0]].y) + 'px)';
        sv.appendChild(c);
        return c;
      });
      stage.wuGlide = AN.run(MOVE_MS / AN.speed(), function (e) {
        for (var j = 0; j < dots.length; j++) {
          var pt = G.travel(pos[mv[j][0]], pos[mv[j][1]], loopDir(mv[j][0]), e);
          dots[j].style.transform = 'translate(' + f(pt.x) + 'px,' + f(pt.y) + 'px)';
        }
      }, finish);
    }
    function setText(mask) {
      return '{' + bits(mask, n).map(function (s) { return labels[s]; }).join(', ') + '}';
    }
    return { n: n, keys: keys, labels: labels, trans: trans, accept: accept, svg: svg, step: step, setText: setText, moves: moves, draw: draw, glide: glide,
      startMask: A.maskOf(Array.isArray(cfg.start) ? cfg.start : [cfg.start || 0]) };
  }

  /* ------------------------------------------------------------- one map */

  function mountMapPlay(host, cfg) {
    head(host, cfg.title);
    var n = cfg.n || 4;
    var map = (cfg.map || [0, 1, 2, 3]).slice(0, n);
    var labels = cfg.states || map.map(function (_, i) { return String(i); });
    var sel = 0, done = {};
    var goals = [
      ['bij', 'Every state on the right receives exactly one arrow.'],
      ['hit', 'Two arrows arrive at the same state.'],
      ['const', 'All arrows arrive at one state.'],
      ['odd', 'Two arrows collide, and yet no state on the right is missed.']
    ];
    var body = el('div', 'am-body'), stage = el('div', 'am-stage'), side = el('div', 'am-side');
    var status = el('div', 'am-status'), list = el('ul', 'wu-goals');
    status.setAttribute('aria-live', 'polite');
    side.appendChild(el('div', 'am-extra-label', 'Press a state on the left, then the state on the right where its arrow should go.'));
    side.appendChild(status);
    side.appendChild(list);
    body.appendChild(stage); body.appendChild(side); host.appendChild(body);
    var r = 15, x1 = 46, x2 = 190, gap = 44, top = 44, h = top + (n - 1) * gap + 30;

    function draw() {
      var hits = [], i, out = '<svg class="fig-svg am-map" viewBox="0 0 236 ' + h + '" style="max-width:300px" role="img" aria-label="A map of a set of ' + n + ' states">';
      for (i = 0; i < n; i++) hits.push(0);
      map.forEach(function (j) { hits[j]++; });
      out += '<text class="am-map-head" x="' + x1 + '" y="16">before</text><text class="am-map-head" x="' + x2 + '" y="16">after</text>';
      for (i = 0; i < n; i++) {
        var y1 = top + i * gap, y2 = top + map[i] * gap;
        var d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
        var tx = x2 - ux * (r + 3), ty = y2 - uy * (r + 3);
        out += '<g class="am-edge ' + (hits[map[i]] > 1 ? 'am-l1' : 'am-l0') + '"><path class="am-edge-line" d="M' + f(x1 + ux * (r + 2)) + ' ' + f(y1 + uy * (r + 2)) +
          'L' + f(tx - ux * 7) + ' ' + f(ty - uy * 7) + '"/><path class="am-edge-head" d="' + G.arrowHead(tx, ty, ux, uy) + '"/></g>';
      }
      for (i = 0; i < n; i++) {
        var y = top + i * gap;
        out += '<circle class="am-node wu-click' + (i === sel ? ' wu-sel' : '') + '" data-l="' + i + '" cx="' + x1 + '" cy="' + y + '" r="' + r + '" tabindex="0" role="button" aria-label="state ' + esc(labels[i]) + ' before"/>' +
          '<text class="am-label" x="' + x1 + '" y="' + y + '">' + esc(labels[i]) + '</text>' +
          '<circle class="am-node wu-click' + (hits[i] === 0 ? ' wu-missed' : '') + '" data-r="' + i + '" cx="' + x2 + '" cy="' + y + '" r="' + r + '" tabindex="0" role="button" aria-label="state ' + esc(labels[i]) + ' after"/>' +
          '<text class="am-label" x="' + x2 + '" y="' + y + '">' + esc(labels[i]) + '</text>';
      }
      stage.innerHTML = out + '</svg>';
      var img = [], missed = [], coll = [];
      for (i = 0; i < n; i++) {
        if (hits[i]) img.push(labels[i]); else missed.push(labels[i]);
        if (hits[i] > 1) coll.push(map.map(function (j, q) { return j === i ? labels[q] : null; }).filter(function (x) { return x != null; }).join(' and ') + ' both go to ' + labels[i]);
      }
      if (!coll.length) done.bij = true;
      if (coll.length) done.hit = true;
      if (img.length === 1) done.const = true;
      status.innerHTML = 'The arrows arrive at <b>{' + img.join(', ') + '}</b>: ' + img.length + (img.length === 1 ? ' state.' : ' states.') + '<br>' +
        (coll.length ? 'Collisions: ' + coll.join('; ') + '.' : 'No collisions.') + '<br>' +
        (missed.length ? 'Missed: ' + missed.join(', ') + '.' : 'No state is missed.');
      list.innerHTML = goals.map(function (g) {
        return '<li class="' + (done[g[0]] ? 'done' : '') + '">' + (done[g[0]] ? '✓ ' : '○ ') + g[1] + '</li>';
      }).join('');
    }
    function act(t) {
      if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-l') != null) { sel = +t.getAttribute('data-l'); draw(); }
      else if (t.getAttribute('data-r') != null) { map[sel] = +t.getAttribute('data-r'); sel = (sel + 1) % n; draw(); }
    }
    stage.addEventListener('click', function (e) { act(e.target); });
    stage.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e.target); } });
    draw();
  }

  /* ---------------------------------------------------------------- lock */

  function mountLock(host, cfg) {
    head(host, cfg.title);
    var keys = (cfg.letters || 'ab').split('');
    var len = cfg.length || 3, lengths = cfg.lengths || [3, 4, 5];
    var secret, typed, tried, open;
    var id = 'wu' + (++uid);
    var side = el('div', 'wu-col');
    var pickRow = el('div', 'am-tools');
    var lab = el('label', 'am-pick', 'Letters in the code ');
    lab.setAttribute('for', id);
    var sel = el('select');
    sel.id = id;
    lengths.forEach(function (L) { var o = el('option', null, String(L)); o.value = L; if (L === len) o.selected = true; sel.appendChild(o); });
    sel.addEventListener('change', function () { len = +sel.value; fresh(); });
    lab.appendChild(sel);
    pickRow.appendChild(lab);
    pickRow.appendChild(button('am-tool', 'New lock', function () { fresh(); }));
    var strip = el('div', 'wu-strip'), keyRow = el('div', 'am-keys');
    var status = el('div', 'am-status'), log = el('div', 'wu-log');
    status.setAttribute('aria-live', 'polite');
    keys.forEach(function (k) {
      keyRow.appendChild(button('am-key am-l' + slot(k, keys), k, function () { press(k); }));
    });
    /* where words are typed (Chapter 1 from "Words" on) the code is typed, not pressed */
    var typedIn = cfg.typed != null ? !!cfg.typed : !!(host.closest && host.closest('[data-chapter="c1"][data-words="in"]'));
    var typeWrap = el('div', 'am-type'), box = el('input', 'pz-word'), note = el('p', 'pz-type-note');
    var typeLab = el('label', 'pz-type-label', 'Type the letters ' + keys.join(' and ') + '. The lock tries your code when it is long enough.');
    box.type = 'text';
    box.id = id + '-code';
    typeLab.setAttribute('for', box.id);
    ['autocomplete:off', 'autocapitalize:none', 'autocorrect:off', 'spellcheck:false'].forEach(function (a) { box.setAttribute(a.split(':')[0], a.split(':')[1]); });
    note.setAttribute('aria-live', 'polite');
    box.addEventListener('input', function () {
      var text = box.value.toLowerCase().replace(/\s+/g, ''), bad = null;
      box.value = '';
      if (!open) typed = '';
      for (var i = 0; i < text.length; i++) {
        if (keys.indexOf(text.charAt(i)) < 0) { bad = text.charAt(i); break; }
        press(text.charAt(i));
      }
      box.value = open ? '' : typed;
      note.textContent = bad ? 'This lock has only the letters ' + keys.join(' and ') + '.' : '';
    });
    typeWrap.appendChild(typeLab); typeWrap.appendChild(box); typeWrap.appendChild(note);
    keyRow.hidden = typedIn; typeWrap.hidden = !typedIn;
    side.appendChild(pickRow); side.appendChild(strip); side.appendChild(keyRow); side.appendChild(typeWrap); side.appendChild(status); side.appendChild(log);
    host.appendChild(side);

    function fresh() {
      secret = '';
      for (var i = 0; i < len; i++) secret += keys[Math.floor(Math.random() * keys.length)];
      typed = ''; tried = []; open = false;
      draw();
    }
    function press(k) {
      if (open) return;
      typed += k;
      if (typed.length === len) {
        if (tried.indexOf(typed) < 0) tried.push(typed);
        if (typed === secret) open = true;
        typed = open ? typed : '';
      }
      draw();
      var tile = typed.length ? strip.children[typed.length - 1] : null;   /* the new letter drops into its tile */
      if (tile && tile.animate && AN.motion() === 'full') {
        try { tile.animate([{ transform: 'scale(0.6)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 180, easing: 'ease-out' }); } catch (e) { /* no pop */ }
      }
    }
    function draw() {
      var html = '';
      for (var i = 0; i < len; i++) {
        html += '<span class="wu-tile' + (i < typed.length ? ' am-l' + slot(typed[i], keys) + ' full' : '') + '">' + (i < typed.length ? esc(typed[i]) : '') + '</span>';
      }
      strip.innerHTML = html;
      var total = Math.pow(keys.length, len);
      status.className = 'am-status' + (open ? ' is-done' : '');
      status.innerHTML = open
        ? '<b>Open.</b> The code was <span class="am-word">' + wordHTML(secret, keys) + '</span>. You needed ' + tried.length + (tried.length === 1 ? ' try' : ' tries') +
          '. There are only ' + total + ' words of length ' + len + ', so ' + total + ' tries are always enough.'
        : 'Locked. Words tried: <b>' + tried.length + '</b>.';
      log.innerHTML = tried.map(function (w) {
        return '<span class="am-chip wu-tried' + (w === secret ? ' yes' : '') + '">' + wordHTML(w, keys) + '</span>';
      }).join(' ');
    }
    fresh();
  }

  /* -------------------------------------------------------------- oracle */

  function mountOracle(host, cfg) {
    head(host, cfg.title);
    var keys = Object.keys(cfg.letters), acc = A.maskOf(cfg.accept || []);
    var typed = '', asked = [];
    var col = el('div', 'wu-col');
    var strip = el('div', 'wu-strip wu-strip-free'), keyRow = el('div', 'am-keys'), tools = el('div', 'am-tools');
    var log = el('div', 'wu-log'), status = el('div', 'am-status');
    status.setAttribute('aria-live', 'polite');
    keys.forEach(function (k) { keyRow.appendChild(button('am-key am-l' + slot(k, keys), k, function () { if (typed.length < 16) { typed += k; draw(); } })); });
    tools.appendChild(button('am-tool am-play', 'Ask the box', ask));
    tools.appendChild(button('am-tool', 'Clear', function () { typed = ''; draw(); }));
    col.appendChild(strip); col.appendChild(keyRow); col.appendChild(tools); col.appendChild(status); col.appendChild(log);
    if (cfg.rule) {
      var det = el('details', 'answer'), sum = el('summary', null, 'I think I know the rule: show it');
      det.appendChild(sum);
      det.appendChild(el('p', null, cfg.rule));
      col.appendChild(det);
    }
    host.appendChild(col);
    function verdict(w) {
      var q = cfg.start || 0;
      for (var i = 0; i < w.length; i++) q = cfg.letters[w[i]][q];
      return (acc & (1 << q)) !== 0;
    }
    function ask() {
      var w = typed, v = verdict(w);
      asked = asked.filter(function (x) { return x[0] !== w; });
      asked.unshift([w, v]);
      status.className = 'am-status' + (v ? ' is-done' : '');
      status.innerHTML = (w === '' ? 'The empty word' : '<span class="am-word">' + wordHTML(w, keys) + '</span>') + ': the box says <b>' + (v ? 'yes' : 'no') + '</b>.';
      typed = '';
      draw(true);
    }
    function draw(keep) {
      strip.innerHTML = typed === '' ? '<span class="wu-hint">the empty word</span>' : '<span class="am-word">' + wordHTML(typed, keys) + '</span>';
      if (!keep && !asked.length) status.innerHTML = 'Build a word with the keys, then ask.';
      log.innerHTML = asked.map(function (x) {
        return '<span class="am-chip wu-tried' + (x[1] ? ' yes' : '') + '">' + (x[0] === '' ? 'empty' : wordHTML(x[0], keys)) + ' ' + (x[1] ? '✓' : '✗') + '</span>';
      }).join(' ');
    }
    draw();
  }

  /* ----------------------------------------------------------------- NFA */

  function mountNfa(host, cfg) {
    head(host, cfg.title);
    var D = Diagram(cfg), keys = D.keys, n = D.n;
    var mode = cfg.mode === 'choose' ? 'choose' : 'tokens';
    var body = el('div', 'am-body'), stage = el('div', 'am-stage'), side = el('div', 'am-side');
    var status = el('div', 'am-status'), trail = el('div', 'am-trail'), keyRow = el('div', 'am-keys'), tools = el('div', 'am-tools');
    status.setAttribute('aria-live', 'polite');
    body.appendChild(stage); body.appendChild(side); host.appendChild(body);

    if (mode === 'tokens') {
      var cur = D.startMask, hist = [], found = {};
      keys.forEach(function (k) {
        keyRow.appendChild(button('am-key am-l' + slot(k, keys), k, function () {
          var mv = D.moves(cur, k);
          AN.flash(this);
          hist.push([k, cur]); cur = D.step(cur, k); draw(mv);
        }));
      });
      var undo = button('am-tool', 'Undo', function () { var h = hist.pop(); if (h) { cur = h[1]; draw(); } });
      var again = button('am-tool', 'Start again', function () { hist = []; cur = D.startMask; draw(); });
      tools.appendChild(undo); tools.appendChild(again);
      var foundBox = el('div', 'am-readout');
      side.appendChild(keyRow); side.appendChild(tools); side.appendChild(status); side.appendChild(trail); side.appendChild(foundBox);
      side.appendChild(AN.controls(function () { draw(); }));
      var draw = function (mv) {
        found[cur] = true;
        D.glide(stage, mv, cur, 0);
        var yes = (cur & D.accept) !== 0;
        status.className = 'am-status' + (yes ? ' is-done' : '');
        status.innerHTML = cur === 0 ? 'No token is left: every branch has died.'
          : 'Tokens on <b>' + esc(D.setText(cur)) + '</b> after ' + hist.length + (hist.length === 1 ? ' letter' : ' letters') + '.' +
            (cfg.accept ? ' <span class="am-pill ' + (yes ? 'yes' : 'no') + '">' + (yes ? 'accepted' : 'not accepted') + '</span>' : '');
        var t = '<span class="am-step">' + esc(D.setText(D.startMask)) + '</span>';
        hist.forEach(function (h, i) {
          var next = i + 1 < hist.length ? hist[i + 1][1] : cur;
          t += '<span class="am-arrow am-l' + slot(h[0], keys) + '"><span class="am-arrow-letter">' + esc(h[0]) + '</span>→</span><span class="am-step">' + esc(D.setText(next)) + '</span>';
        });
        trail.innerHTML = t;
        var list = Object.keys(found).map(Number).sort(function (a, b) { return a - b; });
        foundBox.innerHTML = 'Different token patterns you have seen: <b>' + list.length + '</b><br>' +
          list.map(function (m) { return '<span class="am-chip wu-tried">' + esc(m === 0 ? 'none' : D.setText(m)) + '</span>'; }).join(' ');
        undo.disabled = again.disabled = hist.length === 0;
      };
      draw();
      return;
    }

    /* choose mode: one token, the reader picks an arrow at every letter */
    var words = cfg.words || [], word = words[0] || '', at = D.startMask, k = 0, dead = false, ghosts = false, picks = [];
    var chips = el('div', 'am-chips'), choice = el('div', 'am-keys'), wordBox = el('div', 'am-transport-word');
    words.forEach(function (w) { chips.appendChild(button('am-chip', w, function () { word = w; restart(); })); });
    var ghostLab = el('label', 'am-check'), ghostBox = el('input');
    ghostBox.type = 'checkbox';
    ghostBox.id = 'wu' + (++uid);
    ghostLab.setAttribute('for', ghostBox.id);
    ghostBox.addEventListener('change', function () { ghosts = ghostBox.checked; drawC(); });
    ghostLab.appendChild(ghostBox);
    ghostLab.appendChild(document.createTextNode(' show every place a token could be'));
    tools.appendChild(button('am-tool', 'Start this word again', function () { restart(); }));
    tools.appendChild(ghostLab);
    side.appendChild(el('div', 'am-extra-label', 'Choose a word to read'));
    side.appendChild(chips); side.appendChild(wordBox); side.appendChild(choice); side.appendChild(status); side.appendChild(tools);
    side.appendChild(AN.controls(function () { drawC(); }));
    function restart() { at = D.startMask; k = 0; dead = false; picks = []; drawC(); }
    function possible() {
      var m = D.startMask;
      for (var i = 0; i < k; i++) m = D.step(m, word[i]);
      return m;
    }
    function drawC(mv) {
      D.glide(stage, mv, dead ? 0 : at, ghosts ? possible() : 0);
      var html = '';
      for (var i = 0; i < word.length; i++) html += '<span class="am-l' + slot(word[i], keys) + (i < k ? ' done' : '') + (i === k ? ' now' : '') + '">' + esc(word[i]) + '</span>';
      wordBox.innerHTML = html;
      choice.innerHTML = '';
      var here = bits(at, n)[0];
      status.className = 'am-status';
      if (dead) {
        status.classList.add('is-stuck');
        status.innerHTML = '<b>This branch dies.</b> State ' + esc(D.labels[here]) + ' has no arrow for ' + esc(word[k]) + '. Try other choices.';
      } else if (k >= word.length) {
        var yes = (at & D.accept) !== 0;
        if (yes) status.classList.add('is-done');
        status.innerHTML = yes ? '<b>Accepted.</b> Your choices end in the double circle, so the machine accepts <span class="am-word">' + wordHTML(word, keys) + '</span>.'
          : 'This branch ends in state ' + esc(D.labels[here]) + ', which is not accepting. Other choices may do better, or perhaps none can.';
      } else {
        var opts = D.trans[word[k]][here];
        status.innerHTML = 'In state <b>' + esc(D.labels[here]) + '</b>. Next letter: <b class="am-l' + slot(word[k], keys) + '">' + esc(word[k]) + '</b>. ' +
          (opts.length > 1 ? 'There is a choice.' : opts.length === 1 ? 'Only one arrow.' : 'No arrow at all.');
        if (!opts.length) choice.appendChild(button('am-key', 'no arrow', function () { dead = true; drawC(); }));
        opts.forEach(function (j) {
          choice.appendChild(button('am-key am-l' + slot(word[k], keys), 'go to ' + D.labels[j], function () { at = 1 << j; k++; drawC([[here, j]]); }));
        });
      }
    }
    restart();
  }

  /* -------------------------------------------------------------- product */

  function mountProduct(host, cfg) {
    head(host, cfg.title);
    var D1 = Diagram(cfg.left), D2 = Diagram(cfg.right), keys = D1.keys;
    var p0 = cfg.left.start || 0, q0 = cfg.right.start || 0;
    var p = p0, q = q0, hist = [], seen = {}, either = false;
    var row = el('div', 'wu-two'), s1 = el('div', 'wu-mach'), s2 = el('div', 'wu-mach');
    var c1 = el('div', 'wu-cap'), c2 = el('div', 'wu-cap'), d1 = el('div'), d2 = el('div');
    s1.appendChild(c1); s1.appendChild(d1); s2.appendChild(c2); s2.appendChild(d2);
    row.appendChild(s1); row.appendChild(s2);
    var body = el('div', 'am-body'), gridBox = el('div', 'am-stage wu-gridbox'), side = el('div', 'am-side');
    var keyRow = el('div', 'am-keys'), tools = el('div', 'am-tools'), status = el('div', 'am-status'), trail = el('div', 'am-trail');
    status.setAttribute('aria-live', 'polite');
    keys.forEach(function (k) {
      keyRow.appendChild(button('am-key am-l' + slot(k, keys), k, function () {
        var was = [p, q];
        AN.flash(this);
        hist.push([k, p, q]);
        p = D1.trans[k][p][0]; q = D2.trans[k][q][0];
        draw(was);
      }));
    });
    var undo = button('am-tool', 'Undo', function () { var h = hist.pop(); if (h) { p = h[1]; q = h[2]; draw(); } });
    var again = button('am-tool', 'Start again', function () { hist = []; p = p0; q = q0; draw(); });
    var tog = button('am-tool', '', function () { either = !either; draw(); });
    tools.appendChild(undo); tools.appendChild(again); tools.appendChild(tog);
    side.appendChild(keyRow); side.appendChild(tools); side.appendChild(status); side.appendChild(trail);
    side.appendChild(AN.controls(function () { draw(); }));
    body.appendChild(gridBox); body.appendChild(side);
    host.appendChild(row); host.appendChild(body);

    function ok(i, j) {
      var a = (D1.accept & (1 << i)) !== 0, b = (D2.accept & (1 << j)) !== 0;
      return either ? (a || b) : (a && b);
    }
    function draw(was) {
      seen[p + ',' + q] = true;
      c1.textContent = cfg.left.title || 'Left machine';
      c2.textContent = cfg.right.title || 'Right machine';
      D1.glide(d1, was ? [[was[0], p]] : null, 1 << p, 0);
      D2.glide(d2, was ? [[was[1], q]] : null, 1 << q, 0);
      var html = '<table class="wu-grid"><caption>One cell for every pair (left state, right state)</caption><tr><th></th>';
      D2.labels.forEach(function (l) { html += '<th>' + esc(l) + '</th>'; });
      html += '</tr>';
      for (var i = 0; i < D1.n; i++) {
        html += '<tr><th>' + esc(D1.labels[i]) + '</th>';
        for (var j = 0; j < D2.n; j++) {
          var next = keys.map(function (k) {
            return D1.trans[k][p][0] === i && D2.trans[k][q][0] === j ? '<span class="wu-next am-l' + slot(k, keys) + '">' + esc(k) + '</span>' : '';
          }).join('');
          html += '<td class="' + (ok(i, j) ? 'acc ' : '') + (seen[i + ',' + j] ? 'seen ' : '') + (i === p && j === q ? 'cur' : '') + '">' +
            (i === p && j === q ? '<span class="wu-dot"></span>' : '') + next + '</td>';
        }
        html += '</tr>';
      }
      gridBox.innerHTML = html + '</table>';
      var dot = gridBox.querySelector('.wu-dot');   /* the dot glides from the old cell to the new one */
      if (was && dot && dot.animate && AN.motion() === 'full' && (was[0] !== p || was[1] !== q)) {
        var trs = gridBox.querySelectorAll('tr'), r0 = trs[was[0] + 1].children[was[1] + 1].getBoundingClientRect(), r1 = trs[p + 1].children[q + 1].getBoundingClientRect();
        try {
          dot.animate([{ transform: 'translate(' + f(r0.left - r1.left) + 'px,' + f(r0.top - r1.top) + 'px)' }, { transform: 'translate(0,0)' }],
            { duration: MOVE_MS / AN.speed(), easing: 'ease-in-out' });
        } catch (e) { /* no glide */ }
      }
      var a = (D1.accept & (1 << p)) !== 0, b = (D2.accept & (1 << q)) !== 0, w = hist.map(function (h) { return h[0]; }).join('');
      status.className = 'am-status' + (ok(p, q) ? ' is-done' : '');
      status.innerHTML = 'Word so far: ' + (w ? '<span class="am-word">' + wordHTML(w, keys) + '</span>' : 'the empty word') + '.<br>Left says <b>' + (a ? 'yes' : 'no') +
        '</b>, right says <b>' + (b ? 'yes' : 'no') + '</b>. Cell (' + esc(D1.labels[p]) + ', ' + esc(D2.labels[q]) + ').' +
        ' <span class="am-pill ' + (ok(p, q) ? 'yes' : 'no') + '">' + (either ? 'at least one accepts' : 'both accept') + ': ' + (ok(p, q) ? 'yes' : 'no') + '</span>';
      trail.innerHTML = 'Cells visited: <b>' + Object.keys(seen).length + '</b> of ' + (D1.n * D2.n) + '. The small letters show where each key leads next.';
      tog.textContent = either ? 'Shade: at least one accepts' : 'Shade: both accept';
      undo.disabled = again.disabled = hist.length === 0;
    }
    draw();
  }

  /* ------------------------------------------------------------ landscape */

  function mountLandscape(host, cfg) {
    head(host, cfg.title);
    var maps = cfg.family === 'cerny' ? A.cerny(cfg.n || 4) : cfg.letters;
    var keys = Object.keys(maps), n = maps[keys[0]].length;
    var labels = cfg.states || bits((1 << n) - 1, n).map(String);
    var pairsOnly = !!cfg.pairs, full = (1 << n) - 1;
    var rows = [], where = {}, W = 372, rowH = 52, nodeH = 24, m, sz;
    for (sz = pairsOnly ? 2 : n; sz >= 1; sz--) {
      var r = [];
      for (m = 1; m <= full; m++) if (count(m) === sz) r.push(m);
      rows.push(r);
    }
    var maxRow = 0;
    rows.forEach(function (r) { maxRow = Math.max(maxRow, r.length); });
    var nodeW = Math.min(54, (W - 4) / maxRow - 4);
    rows.forEach(function (r, ri) {
      r.forEach(function (mask, i) {
        where[mask] = { x: W / 2 + (i - (r.length - 1) / 2) * (nodeW + 4), y: 22 + ri * rowH };
      });
    });
    var H = 22 + (rows.length - 1) * rowH + 26;
    var start = pairsOnly ? (cfg.start ? A.maskOf(cfg.start) : rows[0][0]) : full;
    var cur = start, hist = [], showDist = false, dist = null;

    function img(mask, k) { return A.image(mask, maps[k], n); }
    function distances() {
      if (dist) return dist;
      dist = {};
      var q, h, k;
      if (!pairsOnly) {           /* letters needed to reach each set from the top */
        q = [full]; dist[full] = 0;
        for (h = 0; h < q.length; h++) for (k = 0; k < keys.length; k++) {
          var t = img(q[h], keys[k]);
          if (dist[t] == null) { dist[t] = dist[q[h]] + 1; q.push(t); }
        }
      } else {                    /* letters needed to merge each pair */
        rows[0].forEach(function (mask) {
          var res = A.shortestReset(maps, n, mask);
          dist[mask] = res.word == null ? Infinity : res.word.length;
        });
      }
      return dist;
    }
    var reach = {};
    (function () {
      var q = [full], h, k;
      reach[full] = true;
      for (h = 0; h < q.length; h++) for (k = 0; k < keys.length; k++) {
        var t = img(q[h], keys[k]);
        if (!reach[t]) { reach[t] = true; q.push(t); }
      }
    })();

    var stage = el('div', 'wu-ls'), side = el('div', 'wu-col');
    var keyRow = el('div', 'am-keys'), tools = el('div', 'am-tools'), status = el('div', 'am-status'), trail = el('div', 'am-trail');
    status.setAttribute('aria-live', 'polite');
    keys.forEach(function (k) {
      keyRow.appendChild(button('am-key am-l' + slot(k, keys), k, function () {
        if (count(cur) === 1 && pairsOnly) return;
        var from = cur;
        AN.flash(this);
        hist.push([k, cur]); cur = img(cur, k); draw();
        walk(from, cur, keys.indexOf(k) % 2 ? 1 : -1);
      }));
    });
    var undo = button('am-tool', 'Undo', function () { var h = hist.pop(); if (h) { cur = h[1]; draw(); } });
    var again = button('am-tool', 'Start again', function () { hist = []; cur = start; draw(); });
    var dbtn = button('am-tool', '', function () { showDist = !showDist; draw(); });
    tools.appendChild(undo); tools.appendChild(again); tools.appendChild(dbtn);
    side.appendChild(keyRow); side.appendChild(tools); side.appendChild(status); side.appendChild(trail);
    side.appendChild(AN.controls(function () { draw(); }));
    host.appendChild(stage); host.appendChild(side);
    stage.addEventListener('click', function (e) {
      var t = e.target && e.target.getAttribute ? e.target.getAttribute('data-m') : null;
      if (t == null || !pairsOnly || count(+t) !== 2) return;
      start = +t; hist = []; cur = start; draw();
    });

    function name(mask) { return bits(mask, n).map(function (s) { return labels[s]; }).join(''); }
    function curve(a, b, bendSign) {
      var p = where[a], q = where[b];
      var x1 = p.x, y1 = p.y, x2 = q.x, y2 = q.y;
      if (y2 > y1 + 1) { y1 += nodeH / 2; y2 -= nodeH / 2; }
      else if (y2 < y1 - 1) { y1 -= nodeH / 2; y2 += nodeH / 2; }
      else { y1 += bendSign * nodeH / 2; y2 += bendSign * nodeH / 2; }
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (Math.abs(q.y - p.y) < 1 ? bendSign * 20 : 0);
      var d = Math.hypot(x2 - mx, y2 - my) || 1, ux = (x2 - mx) / d, uy = (y2 - my) / d;
      return { line: 'M' + f(x1) + ' ' + f(y1) + 'Q' + f(mx) + ' ' + f(my) + ' ' + f(x2 - ux * 6) + ' ' + f(y2 - uy * 6), head: G.arrowHead(x2, y2, ux, uy) };
    }
    /* the marker of the current set walks along the arrow of the letter */
    var walking = null;
    function walk(a, b, bendSign) {
      if (a === b || !where[a] || !where[b] || AN.motion() !== 'full') return;
      var sv = stage.querySelector('svg'), node = sv.querySelector('rect[data-m="' + b + '"]'), lab = node.nextSibling;
      var P = where[a], Q = where[b], mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2 + (Math.abs(Q.y - P.y) < 1 ? bendSign * (20 + nodeH / 2) : 0);
      var w = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      w.setAttribute('class', 'an-walker');
      w.innerHTML = '<rect class="wu-ls-node cur" x="' + f(-nodeW / 2) + '" y="' + f(-nodeH / 2) + '" width="' + f(nodeW) + '" height="' + nodeH + '" rx="5"/>' +
        '<text class="wu-ls-label on" x="0" y="0" style="font-size:' + (nodeW < 36 ? 10.5 : 12.5) + 'px">' + esc(name(a)) + '</text>';
      w.setAttribute('transform', 'translate(' + f(P.x) + ' ' + f(P.y) + ')');
      node.classList.add('an-wait'); lab.classList.add('an-wait');
      sv.appendChild(w);
      walking = AN.run(MOVE_MS / AN.speed(), function (e) {
        var u = 1 - e;
        w.setAttribute('transform', 'translate(' + f(u * u * P.x + 2 * u * e * mx + e * e * Q.x) + ' ' + f(u * u * P.y + 2 * u * e * my + e * e * Q.y) + ')');
      }, function () {
        walking = null;
        if (w.parentNode) w.parentNode.removeChild(w);
        node.classList.remove('an-wait'); lab.classList.remove('an-wait');
      });
    }
    function draw() {
      if (walking) { walking.cancel(); walking = null; }
      var out = '', visited = {}, D = showDist ? distances() : null, i;
      visited[start] = true;
      hist.forEach(function (h, i) {
        var a = h[1], b = i + 1 < hist.length ? hist[i + 1][1] : cur;
        visited[b] = true;
        if (a !== b && where[a] && where[b]) { var c = curve(a, b, -1); out += '<path class="wu-ls-path" d="' + c.line + '"/>'; }
      });
      if (!(pairsOnly && count(cur) === 1)) keys.forEach(function (k, ki) {
        var t = img(cur, k);
        if (t === cur || !where[t]) return;
        var c = curve(cur, t, ki % 2 ? 1 : -1);
        out += '<g class="am-edge am-l' + slot(k, keys) + '"><path class="am-edge-line" d="' + c.line + '"/><path class="am-edge-head" d="' + c.head + '"/></g>';
      });
      rows.forEach(function (r) {
        r.forEach(function (mask) {
          var p = where[mask];
          var cls = 'wu-ls-node' + (mask === cur ? ' cur' : visited[mask] ? ' seen' : '') + (!pairsOnly && !reach[mask] ? ' dim' : '') +
            (pairsOnly && count(mask) === 2 ? ' wu-click' : '');
          out += '<rect class="' + cls + '" data-m="' + mask + '" x="' + f(p.x - nodeW / 2) + '" y="' + f(p.y - nodeH / 2) + '" width="' + f(nodeW) + '" height="' + nodeH + '" rx="5"/>' +
            '<text class="wu-ls-label' + (mask === cur ? ' on' : '') + (!pairsOnly && !reach[mask] ? ' dim' : '') + '" x="' + f(p.x) + '" y="' + f(p.y) + '" style="font-size:' + (nodeW < 36 ? 10.5 : 12.5) + 'px">' + esc(name(mask)) + '</text>';
          if (D && D[mask] != null && (pairsOnly ? count(mask) === 2 : true)) {
            out += '<text class="wu-ls-dist" x="' + f(p.x) + '" y="' + f(p.y + nodeH / 2 + 9) + '">' + (D[mask] === Infinity ? 'never' : D[mask]) + '</text>';
          }
        });
      });
      stage.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (pairsOnly ? 'The pairs of states and the single states' : 'All sets of states, largest at the top') + '">' + out + '</svg>';
      var sizeNow = count(cur), k = hist.length, nS = 0, nP = 0;
      var t = '<span class="am-step">{' + bits(start, n).map(function (s) { return labels[s]; }).join(', ') + '}</span>';
      hist.forEach(function (h, i) {
        var b = i + 1 < hist.length ? hist[i + 1][1] : cur, pay = count(b) < count(h[1]);
        if (pay) nP++; else nS++;
        t += '<span class="am-arrow am-l' + slot(h[0], keys) + '"><span class="am-arrow-letter">' + esc(h[0]) + '</span>→</span>' +
          '<span class="mv mv-' + (pay ? 'pay' : 'setup') + '">' + (pay ? '✦' : '↻') + '</span><span class="am-step">{' + bits(b, n).map(function (s) { return labels[s]; }).join(', ') + '}</span>';
      });
      if (k) t += '<span class="am-tally"><span class="mv mv-setup">↻ ' + nS + ' setup</span> · <span class="mv mv-pay">✦ ' + nP + ' payoff</span></span>';
      trail.innerHTML = t;
      status.className = 'am-status' + (sizeNow === 1 && k ? ' is-done' : '');
      status.innerHTML = sizeNow === 1 && k
        ? '<b>' + (pairsOnly ? 'Merged' : 'Bottom row reached') + '</b> after ' + k + (k === 1 ? ' letter.' : ' letters.')
        : 'At {' + bits(cur, n).map(function (s) { return labels[s]; }).join(', ') + '}, after ' + k + (k === 1 ? ' letter.' : ' letters.') +
          (pairsOnly ? ' Press a pair in the picture to start from it.' : '');
      dbtn.textContent = showDist ? 'Hide the numbers' : (pairsOnly ? 'Show the fewest letters to merge each pair' : 'Show the fewest letters to reach each set');
      undo.disabled = again.disabled = k === 0;
    }
    draw();
  }

  /* --------------------------------------------------------------- bounds */

  function mountBounds(host, cfg) {
    head(host, cfg.title);
    var id = 'wu' + (++uid), n = cfg.n || 4;
    var lab = el('label', 'am-pick', 'Number of ' + (cfg.unit || 'states') + ': ');
    lab.setAttribute('for', id);
    var range = el('input');
    range.type = 'range'; range.min = 2; range.max = cfg.max || 30; range.value = n; range.id = id;
    var val = el('b', null, String(n));
    lab.appendChild(val);
    var box = el('div', 'wu-bounds');
    range.addEventListener('input', function () { n = +range.value; draw(); });
    var col = el('div', 'wu-col');
    col.appendChild(lab); col.appendChild(range); col.appendChild(box);
    host.appendChild(col);
    function fmt(x) { return x >= 1e15 ? x.toExponential(2).replace('e+', ' × 10^') : String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
    function draw() {
      val.textContent = String(n);
      var rowsB = [
        ['conjectured', '(n − 1)²', (n - 1) * (n - 1), 'wu-b0'],
        ['proved: a sharper count', '(n³ − n) / 6', (n * n * n - n) / 6, 'wu-b1'],
        ['proved: pair by pair', 'n(n − 1)² / 2', n * (n - 1) * (n - 1) / 2, 'wu-b2'],
        ['proved: all sets', '2ⁿ − n − 1', Math.pow(2, n) - n - 1, 'wu-b3']
      ];
      if (cfg.rows === 2) {   /* the gap only: the conjectured number against the best guarantee */
        var sum = [];
        for (var j = 1, t = 0; j < n; j++) { t += j; sum.push(t); }
        rowsB = [['needed by the round building, conjectured to be enough', (cfg.unit || 'states') + ' minus one, times itself', rowsB[0][2], 'wu-b0'],
          ['proved to be enough: the price-list guarantee', n <= 8 && n > 2 ? sum.join(' + ') + ' = ' + rowsB[1][2] : 'the price list 1, 3, 6, 10, … added up', rowsB[1][2], 'wu-b1']];
        box.innerHTML = rowsB.map(function (r) {
          return '<div class="wu-brow"><span class="wu-bname">' + r[0] + '<span>' + r[1] + '</span></span>' +
            '<span class="wu-bbar"><span class="' + r[3] + '" style="width:' + f(Math.max(1.5, 100 * r[2] / rowsB[1][2])) + '%"></span></span><span class="wu-bval">' + fmt(r[2]) + '</span></div>';
        }).join('') + '<p class="wu-bnote">The price-list guarantee is <b>' + (rowsB[1][2] / rowsB[0][2]).toFixed(2).replace(/\.00$/, '') +
          '</b> times the conjectured one. The longer bar always fills the row.</p>';
        return;
      }
      var top = Math.log(Math.pow(2, +range.max));
      box.innerHTML = rowsB.map(function (r) {
        var w = Math.max(1.5, 100 * Math.log(r[2] + 1) / top);
        return '<div class="wu-brow"><span class="wu-bname">' + r[0] + '<span>' + r[1] + '</span></span>' +
          '<span class="wu-bbar"><span class="' + r[3] + '" style="width:' + f(w) + '%"></span></span><span class="wu-bval">' + fmt(r[2]) + '</span></div>';
      }).join('') + '<p class="wu-bnote">Best proved number divided by conjectured number: <b>' + (rowsB[1][2] / rowsB[0][2]).toFixed(2) +
        '</b>. The bars are squeezed so that all four fit: each equal step to the right multiplies the number by the same factor.</p>';
    }
    draw();
  }

  /* ----------------------------------------------------------------- mount */

  var KINDS = [['data-mapplay', mountMapPlay], ['data-lock', mountLock], ['data-oracle', mountOracle], ['data-nfa', mountNfa],
    ['data-product', mountProduct], ['data-landscape', mountLandscape], ['data-bounds', mountBounds]];

  function mountAll(scope) {
    KINDS.forEach(function (kind) {
      var hosts = (scope || document).querySelectorAll('[' + kind[0] + ']');
      for (var i = 0; i < hosts.length; i++) {
        if (hosts[i].getAttribute('data-mounted')) continue;
        try {
          var cfg = JSON.parse(hosts[i].querySelector('script[type="application/json"]').textContent);
          hosts[i].setAttribute('data-mounted', '1');
          kind[1](hosts[i], cfg);
        } catch (err) {
          hosts[i].textContent = 'This figure could not be drawn: its description is not valid.';
        }
      }
    });
  }

  var api = { mountAll: mountAll, Diagram: Diagram };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Warmups = api;
})(typeof window !== 'undefined' ? window : this);
