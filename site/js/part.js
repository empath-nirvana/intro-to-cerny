/* Sensorless part orienting, as a toy.
 *
 * A block with one peg lies on a conveyor, seen from above. The peg points in
 * one of four directions and we do not know which. Every still-possible
 * orientation is drawn as a ghost peg. Each tool turns every ghost by a fixed
 * amount that depends only on where that ghost points; ghosts that end up
 * pointing the same way merge.
 *
 * Orientation index: 0 peg leads (points along the belt), 1 down, 2 trails, 3 up.
 *
 * Config:
 *   tools  { "g": { "name": "Gate", "turn": [0, 90, 0, -90], "rails": ["top","bottom"] },
 *            "t": { "name": "Turn", "turn": [90, 90, 90, 90], "spin": true } }
 *          turn[i] is the rotation in degrees (clockwise) applied to orientation i
 *   demo   "gtg"   word preloaded in the player
 *   view   "all" (default) or "one": which view opens first
 *
 * Two views of the same moment:
 *   "all"  every orientation the part might have, as ghost pegs that merge
 *   "one"  one real part with a randomly chosen orientation, under a cover
 *          until the reader reveals it
 * The real part is always one of the ghosts. Both views share one history.
 *
 * Markup:  <div data-part><script type="application/json">{...}</script></div>
 */
(function (root) {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var NAMES = ['leading', 'down', 'trailing', 'up'];
  var PHRASE = ['pointing forwards', 'pointing down', 'trailing behind', 'pointing up'];
  var SLOTS = { t: 0, g: 1, a: 0, b: 1 };
  var uid = 0;
  var MOVE_MS = 450;
  /* how a move is shown is shared with the other figures: see Automata.anim in automata.js */
  var AN = root.Automata && root.Automata.anim;
  function how() { return AN ? AN.motion() : (reduced() ? 'reduced' : 'full'); }
  function AN_SPEED() { return AN ? AN.speed() : 1; }
  function moveMs() { return MOVE_MS / (AN ? AN.speed() : 1); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function reduced() {
    return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function idx(angle) { return (((Math.round(angle / 90)) % 4) + 4) % 4; }

  function mount(host, cfg) {
    host.innerHTML = '';
    host.classList.add('am', 'pt');
    var id = 'pt' + (++uid);
    var tools = cfg.tools;
    var keys = Object.keys(tools);
    var ghosts = [0, 90, 180, 270];  // cumulative angles, one per possible orientation
    var history = [];                // [{ key, before, realBefore }]
    var view = cfg.view === 'one' ? 'one' : 'all';
    var realStart = Math.floor(Math.random() * 4);
    var real = realStart * 90;       // cumulative angle of the one real part
    var revealed = false;
    var busy = null;
    var loaded = typeof cfg.demo === 'string' ? cfg.demo : null;
    var playing = false, playToken = 0, quick = false, badgeTimer = null;

    if (cfg.title) {
      var head = el('div', 'am-head');
      head.appendChild(el('span', 'am-title', cfg.title));
      host.appendChild(head);
    }
    var body = el('div', 'am-body');
    var stage = el('div', 'am-stage');
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 320 210');
    svg.setAttribute('role', 'img');
    svg.style.maxWidth = '420px';
    stage.appendChild(svg);
    body.appendChild(stage);

    var side = el('div', 'am-side');
    var viewRow = el('div', 'pt-views');
    viewRow.setAttribute('role', 'group');
    viewRow.setAttribute('aria-label', 'View');
    var viewBtns = {};
    [['all', 'All possibilities'], ['one', 'One real part']].forEach(function (v) {
      var b = el('button', 'pt-view', v[1]);
      b.type = 'button';
      b.addEventListener('click', function () {
        if (busy) settle();
        view = v[0];
        draw();
      });
      viewBtns[v[0]] = b;
      viewRow.appendChild(b);
    });
    side.appendChild(viewRow);
    var keyRow = el('div', 'am-keys');
    var buttons = {};
    keys.forEach(function (k) {
      var b = el('button', 'am-key am-l' + (SLOTS[k] || 0), tools[k].name);
      b.type = 'button';
      b.addEventListener('click', function () { stopPlay(); press(k); });
      buttons[k] = b;
      keyRow.appendChild(b);
    });
    side.appendChild(keyRow);
    var toolRow = el('div', 'am-tools');
    var undoBtn = el('button', 'am-tool', 'Undo');
    undoBtn.type = 'button';
    undoBtn.addEventListener('click', function () { stopPlay(); undo(); });
    var resetBtn = el('button', 'am-tool', 'Start again');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', function () { stopPlay(); reset(); });
    toolRow.appendChild(undoBtn);
    toolRow.appendChild(resetBtn);
    side.appendChild(toolRow);

    var realRow = el('div', 'am-tools');
    var revealBtn = el('button', 'am-tool', 'Reveal');
    revealBtn.type = 'button';
    revealBtn.addEventListener('click', function () {
      if (busy) settle();
      revealed = !revealed;
      draw();
    });
    var newBtn = el('button', 'am-tool', 'New random part');
    newBtn.type = 'button';
    newBtn.addEventListener('click', function () {
      stopPlay();
      if (busy) settle();
      /* a fresh part, sent through the same tools as the one before */
      realStart = Math.floor(Math.random() * 4);
      real = realStart * 90;
      history.forEach(function (h) {
        h.realBefore = real;
        real += tools[h.key].turn[idx(real)];
      });
      revealed = false;
      draw();
    });
    realRow.appendChild(revealBtn);
    realRow.appendChild(newBtn);
    side.appendChild(realRow);
    var thumbs = el('div', 'pt-thumbs');
    side.appendChild(thumbs);
    var status = el('div', 'am-status');
    status.setAttribute('aria-live', 'polite');
    side.appendChild(status);
    var trail = el('div', 'am-trail');
    side.appendChild(trail);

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
    tSkip.addEventListener('click', function () {
      if (!loaded || progress() < 0) return;
      stopPlay();
      quick = true;
      for (var guard = loaded.length; progress() < loaded.length && guard > 0; guard--) press(loaded[progress()]);
      quick = false;
      renderTransport();
    });
    tRow.appendChild(tPlay); tRow.appendChild(tStep); tRow.appendChild(tSkip); tRow.appendChild(tCount);
    transport.appendChild(tWord); transport.appendChild(tRow);
    side.appendChild(transport);
    if (AN && cfg.animControls !== false) side.appendChild(AN.controls(function () { if (busy) settle(); }));
    body.appendChild(side);
    host.appendChild(body);

    /* ---- static drawing ---- */
    var CX = 160, CY = 105, HALF = 30;
    svg.innerHTML =
      '<rect class="pt-belt" x="0" y="35" width="320" height="140" rx="4"/>' +
      '<g class="pt-belt-marks">' + [20, 80, 140, 200, 260].map(function (x) {
        return '<path d="M' + x + ' 166l10 0m-4 -3.5l4 3.5l-4 3.5"/>';
      }).join('') + '</g>' +
      '<text class="pt-note" x="160" y="198">the belt carries the part to the right</text>' +
      '<g class="pt-rails"></g>' +
      '<g transform="translate(' + CX + ' ' + CY + ')">' +
        '<path class="pt-spin" d="M-52 -30A60 60 0 0 1 52 -30m-11 -3l11 3l-1 -11"/>' +
        '<g class="pt-ghosts"></g>' +
        '<rect class="pt-body" x="' + -HALF + '" y="' + -HALF + '" width="' + 2 * HALF + '" height="' + 2 * HALF + '" rx="5"/>' +
        '<g class="pt-cover"><rect x="-60" y="-60" width="120" height="120" rx="10"/><text x="0" y="0">?</text></g>' +
        '<g class="pt-merges"></g>' +
      '</g>';
    var ghostLayer = svg.querySelector('.pt-ghosts');
    var railLayer = svg.querySelector('.pt-rails');
    var spin = svg.querySelector('.pt-spin');
    var cover = svg.querySelector('.pt-cover');
    var mergeLayer = svg.querySelector('.pt-merges');

    /* the pegs to draw for given ghosts and real part, in a fixed order */
    function pegItems(gh, re) {
      var count = Object.keys(liveOf(gh)).length;
      if (view === 'one') return revealed ? [{ a: re, cls: 'pt-peg sure' }] : [];
      var out = gh.map(function (a) { return { a: a, cls: 'pt-peg' + (count === 1 ? ' sure' : '') }; });
      if (revealed) out.push({ a: re, cls: 'pt-realmark' });
      return out;
    }
    function liveOf(gh) {
      var seen = {};
      gh.forEach(function (a) { seen[idx(a)] = true; });
      return seen;
    }

    function pegMarkup(angle, cls) {
      return '<rect class="' + cls + '" x="' + (HALF - 4) + '" y="-9" width="26" height="18" rx="3" ' +
        'style="transform:rotate(' + angle + 'deg)"/>';
    }

    function live() { return liveOf(ghosts); }

    function word() { return history.map(function (h) { return h.key; }).join(''); }

    function draw() {
      var seen = live();
      var count = Object.keys(seen).length;
      ghostLayer.innerHTML = pegItems(ghosts, real).map(function (it) { return pegMarkup(it.a, it.cls); }).join('');
      var hidden = view === 'one' && !revealed;
      cover.style.display = hidden ? '' : 'none';
      viewBtns.one.setAttribute('aria-pressed', view === 'one');
      viewBtns.all.setAttribute('aria-pressed', view === 'all');
      realRow.style.display = view === 'one' ? '' : 'none';
      thumbs.style.display = view === 'all' ? '' : 'none';
      revealBtn.textContent = revealed ? 'Cover it again' : 'Reveal';

      var th = '';
      for (var i = 0; i < 4; i++) {
        th += '<span class="pt-thumb' + (seen[i] ? '' : ' off') + '" title="peg ' + NAMES[i] + '">' +
          '<svg viewBox="-30 -30 60 60" aria-hidden="true"><rect class="pt-peg sure" x="11" y="-5" width="13" height="10" rx="2" style="transform:rotate(' + (i * 90) + 'deg)"/>' +
          '<rect class="pt-body" x="-14" y="-14" width="28" height="28" rx="3"/></svg></span>';
      }
      thumbs.innerHTML = th;

      var k = history.length;
      undoBtn.disabled = k === 0;
      resetBtn.disabled = k === 0;
      status.className = 'am-status' + (count === 1 ? ' is-done' : '');
      var kTools = k === 0 ? 'no tools' : k + (k === 1 ? ' tool' : ' tools');
      var only = count === 1 ? +Object.keys(seen)[0] : null;
      if (view === 'all') {
        if (count === 1) {
          status.innerHTML = '<b>Oriented.</b> After ' + kTools +
            ' the peg is certainly ' + NAMES[only] + ', whichever way the part arrived.';
        } else {
          status.innerHTML = '<b>' + count + '</b> orientations are still possible after ' + kTools + '.';
        }
        if (revealed) status.innerHTML += ' The outlined peg is the real part.';
      } else if (!revealed) {
        if (count === 1) {
          status.innerHTML = '<b>Known without looking.</b> After ' + kTools + ' the peg must be ' + PHRASE[only] +
            '. Reveal the part to check, then try a new random part.';
        } else {
          status.innerHTML = 'The part is under the cover, as the robot sees it. After ' + kTools +
            ', <b>' + count + '</b> orientations are still possible.';
        }
      } else {
        status.innerHTML = 'This part arrived with its peg ' + PHRASE[realStart] + '. After ' + kTools +
          ' its peg is ' + PHRASE[idx(real)] + '.' +
          (count === 1 ? ' <b>Every part ends this way</b>, whatever its start.' : ' Other parts may lie differently.');
      }
      trail.innerHTML = history.map(function (h) {
        return '<span class="am-arrow am-l' + (SLOTS[h.key] || 0) + '">' + tools[h.key].name + '</span>';
      }).join('<span class="am-step">, </span>') || '<span>No tools used yet.</span>';
      svg.setAttribute('aria-label', hidden
        ? 'A block on a conveyor, hidden under a cover.'
        : (view === 'one' ? 'A block on a conveyor. Its peg is ' + PHRASE[idx(real)] + '.'
          : 'A block on a conveyor. Possible peg directions: ' +
            Object.keys(seen).map(function (i) { return NAMES[i]; }).join(', ') + '.'));
      renderTransport();
    }

    function settle() {
      clearTimeout(busy);
      busy = null;
      var seen = {}, out = [], mode = quick ? 'off' : how();
      ghosts.forEach(function (a) { if (!seen[idx(a)]) { out.push(a); } seen[idx(a)] = (seen[idx(a)] || 0) + 1; });
      var merged = out.length < ghosts.length;
      ghosts = out;
      railLayer.innerHTML = '';
      spin.classList.remove('on');
      draw();
      if (merged && mode === 'full') {
        var pegs = ghostLayer.querySelectorAll('.pt-peg');
        for (var i = 0; i < pegs.length; i++) if (view !== 'all' || seen[idx(ghosts[i])] > 1) pegs[i].classList.add('flash');
      }
      if (merged && mode !== 'off' && view === 'all') {   /* a badge says how many directions became one */
        mergeLayer.innerHTML = out.filter(function (a) { return seen[idx(a)] > 1; }).map(function (a) {
          var t = idx(a) * Math.PI / 2;
          return AN ? AN.badge(Math.round(72 * Math.cos(t)), Math.round(50 * Math.sin(t)), seen[idx(a)]) : '';
        }).join('');
        clearTimeout(badgeTimer);
        badgeTimer = setTimeout(function () { mergeLayer.innerHTML = ''; }, 1500);
      }
    }

    function press(k) {
      if (busy) settle();
      mergeLayer.innerHTML = '';
      var tool = tools[k];
      history.push({ key: k, before: ghosts.slice(), realBefore: real });
      var next = ghosts.map(function (a) { return a + tool.turn[idx(a)]; });
      var nextReal = real + tool.turn[idx(real)];
      if (AN && !quick) AN.flash(buttons[k]);
      if (quick || how() !== 'full') { ghosts = next; real = nextReal; settle(); return; }

      /* show the tool at work */
      if (tool.rails) {
        railLayer.innerHTML = tool.rails.map(function (r) {
          var y = r === 'top' ? CY - HALF - 15 : CY + HALF + 7;
          return '<rect class="pt-rail" x="330" y="' + y + '" width="120" height="8" rx="2"/>';
        }).join('');
      }
      if (tool.spin) spin.classList.add('on');
      draw();
      var pegs = ghostLayer.querySelectorAll('rect');
      var rails = railLayer.querySelectorAll('.pt-rail');
      svg.getBoundingClientRect(); // commit starting positions before moving
      var targets = pegItems(next, nextReal);
      ghosts = next;
      real = nextReal;
      var ms = moveMs();
      for (var i = 0; i < pegs.length; i++) { pegs[i].style.transitionDuration = ms + 'ms'; pegs[i].style.transform = 'rotate(' + targets[i].a + 'deg)'; }
      for (var j = 0; j < rails.length; j++) { rails[j].style.transitionDuration = ms + 'ms'; rails[j].style.transform = 'translateX(-460px)'; }
      busy = setTimeout(settle, ms + 60);
    }

    function undo() {
      if (busy) settle();
      clearTimeout(badgeTimer);
      mergeLayer.innerHTML = '';
      var h = history.pop();
      if (!h) return;
      ghosts = h.before;
      real = h.realBefore;
      draw();
    }

    function reset() {
      if (busy) settle();
      clearTimeout(badgeTimer);
      mergeLayer.innerHTML = '';
      history = [];
      ghosts = [0, 90, 180, 270];
      real = realStart * 90;
      draw();
    }

    /* ---- player ---- */
    function stopPlay() {
      playToken++;
      if (playing) { playing = false; renderTransport(); }
    }
    function progress() {
      var w = word();
      return loaded != null && loaded.slice(0, w.length) === w ? w.length : -1;
    }
    function stepLoaded() {
      if (loaded == null) return false;
      if (progress() < 0 || progress() >= loaded.length) reset();
      press(loaded[progress()]);
      return progress() < loaded.length;
    }
    function play() {
      if (!loaded) return;
      stopPlay();
      if (progress() < 0 || progress() >= loaded.length) reset();
      var token = playToken;
      playing = true;
      renderTransport();
      (function step() {
        if (token !== playToken) return;
        var more = stepLoaded();
        if (more) setTimeout(step, how() === 'full' ? moveMs() + 450 / AN_SPEED() : 700);
        else { playing = false; renderTransport(); }
      })();
    }
    function renderTransport() {
      if (!loaded) { transport.hidden = true; return; }
      transport.hidden = false;
      var done = progress(), html = '';
      for (var i = 0; i < loaded.length; i++) {
        html += '<span class="am-l' + (SLOTS[loaded[i]] || 0) + (done >= 0 && i < done ? ' done' : '') +
          (done >= 0 && i === done - 1 ? ' now' : '') + '">' + tools[loaded[i]].name + '</span> ';
      }
      tWord.innerHTML = html;
      tPlay.textContent = playing ? 'Pause' : (done > 0 && done < loaded.length ? 'Resume' : 'Play');
      tStep.disabled = playing;
      tSkip.hidden = !playing;
      tCount.textContent = done < 0 ? 'not following this sequence' : 'step ' + done + ' of ' + loaded.length;
    }

    draw();
  }

  function mountAll(scope) {
    var hosts = (scope || document).querySelectorAll('[data-part]');
    for (var i = 0; i < hosts.length; i++) {
      var host = hosts[i];
      if (host.getAttribute('data-mounted')) continue;
      try {
        var cfg = JSON.parse(host.querySelector('script[type="application/json"]').textContent);
        host.setAttribute('data-mounted', '1');
        mount(host, cfg);
      } catch (err) {
        host.textContent = 'This figure could not be drawn: its description is not valid.';
      }
    }
  }

  root.Parts = { mount: mount, mountAll: mountAll };
})(window);
