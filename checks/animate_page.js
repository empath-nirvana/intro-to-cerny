/* The part of animate_check.js that runs inside the page (explainer/animate-test.html).
 * It plays the puzzles and figures through their buttons and word boxes, as a reader would,
 * and compares what is shown with a plain model of the game. */
window.__a = (function () {
  'use strict';
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var REPS = ['Picture', 'Dots and arrows', 'Sets'];
  function vis(e) { return !!e && !e.hidden && e.getClientRects().length > 0; }
  function btn(scope, text) { return Array.prototype.filter.call(scope.querySelectorAll('button'), function (b) { return b.textContent.trim() === text; })[0]; }
  function btnLike(scope, re) { return Array.prototype.filter.call(scope.querySelectorAll('button'), function (b) { return re.test(b.textContent.trim()); })[0]; }
  function type(box, text) { box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })); }
  function image(m, map) { var o = 0; for (var i = 0; i < map.length; i++) if (m >> i & 1) o |= 1 << map[i]; return o; }
  function single(m) { return m !== 0 && (m & (m - 1)) === 0; }
  function members(m, n) { var out = []; for (var i = 0; i < n; i++) if (m >> i & 1) out.push(i); return out; }
  function starsFor(count, par) { return count <= par ? 3 : count <= par + Math.max(2, Math.floor(par / 2)) ? 2 : 1; }
  function puzzle(id) { return Puzzles.data.filter(function (x) { return x.id === id; })[0]; }
  function mapOf(p, key) { return p.moves.filter(function (m) { return m.key === key; })[0]; }
  function clearStars() { try { localStorage.removeItem('reset-word-stars'); } catch (e) { /* ignore */ } }
  function rep(host, name) { var b = btn(host.querySelector('.pz-reps'), name); if (b && vis(b)) b.click(); }
  function wordFor(p) { return p.impossible ? p.moves.map(function (m) { return m.key; }).join('').repeat(2) : p.solution; }

  /* ---- what the reader sees */
  function tokenStates(host) {
    return Array.prototype.map.call(host.querySelectorAll('.pz-tokens .pz-tok'), function (g) { return +g.getAttribute('data-state'); }).sort(function (a, b) { return a - b; });
  }
  function leftovers(host) {
    return host.querySelectorAll('.pz-strip-ghost, .pz-land-walker, .an-wait, .pz-arrow.go, .pz-tube.go, .pz-land-edge.go, .an-spin').length + (host.hasAttribute('data-go') ? 1 : 0);
  }
  /* the displayed state must be the state of the game: tokens, counter, and in the Sets view the chips, the map and the pairs */
  function shownIs(host, p, mask, moves, out, tag) {
    var n = p.states.length, want = members(mask, n).join(), got = tokenStates(host).join();
    if (got !== want) out.push(tag + ': tokens on ' + got + ', game on ' + want);
    var c = host.querySelector('.pz-count').textContent;
    if (!new RegExp('^Moves: ' + moves + '\\b').test(c)) out.push(tag + ': counter "' + c + '", game has ' + moves);
    if (vis(host.querySelector('.pz-sets'))) {
      var on = 0;
      Array.prototype.forEach.call(host.querySelectorAll('.pz-strip > .pz-strip-dot:not(.pz-strip-ghost)'), function (ch) { if (ch.classList.contains('on')) on |= 1 << +ch.getAttribute('data-state'); });
      if (on !== mask) out.push(tag + ': strip shows ' + on + ', game on ' + mask);
      var here = host.querySelectorAll('.pz-land-node.here');
      if (vis(host.querySelector('.pz-land')) && (here.length !== 1 || +here[0].getAttribute('data-set') !== mask)) out.push(tag + ': map of sets not at the game set');
      if (vis(host.querySelector('.pz-pairs'))) {
        Array.prototype.forEach.call(host.querySelectorAll('.pz-pair-table td[data-pair]'), function (td) {
          var ij = td.getAttribute('data-pair').split('-'), pm = (1 << +ij[0]) | (1 << +ij[1]);
          if (td.classList.contains('in') !== ((mask & pm) === pm)) out.push(tag + ': pair ' + td.getAttribute('data-pair') + ' wrongly shown');
        });
      }
    }
    var left = leftovers(host);
    if (left) out.push(tag + ': ' + left + ' leftovers of an animation');
    if (host.classList.contains('pz-done') !== single(mask)) out.push(tag + ': solved state shown wrongly');
  }
  function signature(host, id) {
    rep(host, 'Picture');
    return {
      state: JSON.stringify(TEST.api[id].state()),
      status: host.querySelector('.am-status').textContent,
      count: host.querySelector('.pz-count').textContent,
      trail: host.querySelector('.pz-trail').textContent,
      word: host.querySelector('.pz-word').value,
      stars: Puzzles.starsOf(id),
      done: host.classList.contains('pz-done'),
      tokens: Array.prototype.map.call(host.querySelectorAll('.pz-tokens .pz-tok'), function (g) { return g.getAttribute('data-state') + '@' + g.style.transform + (g.classList.contains('sure') ? ' sure' : ' ghost'); }).join(' ')   /* not the classes of a passing effect */
    };
  }

  /* ---- Show me: the solver plays, the reader may skip; no stars */
  async function showMe(id, gap, playOut) {
    var host = TEST.host[id], api = TEST.api[id], p = puzzle(id), out = [], skip = host.querySelector('.an-skip');
    clearStars();
    btn(host, 'Show me').click();
    if (p.impossible) {
      if (!/It cannot be done/.test(host.querySelector('.am-status').textContent)) out.push('show me: no verdict');
    } else {
      if (api.state().moves !== 1) out.push('show me: first move not made at once');
      if (p.par > 1 && !vis(skip)) out.push('show me: no Skip button while the solver plays');
      if (playOut) {
        await sleep(gap * (p.par - 1) + 700);
        if (vis(skip)) out.push('show me: Skip still shown after the last move');
      } else {
        await sleep(40);
        if (p.par > 1) skip.click();
        if (vis(skip)) out.push('show me: Skip still shown after skipping');
      }
      var st = api.state();
      if (!single(st.mask) || st.moves !== p.par) out.push('show me: ended at ' + JSON.stringify(st));
      if (!/That was a shortest answer/.test(host.querySelector('.am-status').textContent)) out.push('show me: status ' + host.querySelector('.am-status').textContent.slice(0, 60));
      await sleep(playOut ? 0 : 30);
    }
    if (Puzzles.starsOf(id) !== 0) out.push('show me: gave ' + Puzzles.starsOf(id) + ' stars');
    btn(host, 'Start again').click();
    if (api.state().moves !== 0) out.push('show me: Start again did not clear');
    return out;
  }

  /* ---- the solution, one move at a time, in all three drawings */
  async function play(id, mode, gap) {
    var host = TEST.host[id], api = TEST.api[id], p = puzzle(id), out = [], n = p.states.length, word = wordFor(p);
    var box = host.querySelector('.pz-word'), keys = host.querySelector('.am-keys'), mask = (1 << n) - 1, moves = 0, i;
    if (mode === 'typed' ? !vis(box) : !vis(keys)) return { out: [mode + ': input not offered'], sig: null };
    btn(host, 'Start again').click();
    if (mode === 'typed') type(box, '');
    for (i = 0; i < word.length; i++) {
      rep(host, REPS[i % 3]);
      if (i % 6 === 5) { var pb = btn(host, 'Pairs'); if (pb && vis(pb)) pb.click(); }
      if (i % 6 === 2) { var lb = btn(host, 'Landscape of sets'); if (lb && vis(lb)) lb.click(); }
      if (mode === 'typed') type(box, word.slice(0, i + 1));
      else {
        var b = btn(keys, mapOf(p, word[i]).name);
        if (!b || b.disabled) { out.push(mode + ': button missing or disabled at step ' + i); break; }
        b.click();
      }
      mask = image(mask, mapOf(p, word[i]).map); moves++;
      var st = api.state();
      if (st.mask !== mask || st.moves !== moves) out.push(mode + ' step ' + i + ': game is ' + JSON.stringify(st) + ', model ' + mask + '/' + moves);
      await sleep(gap);
      shownIs(host, p, mask, moves, out, mode + ' step ' + i + ' (' + REPS[i % 3] + ')');
    }
    if (!p.impossible) {
      if (!single(mask)) out.push(mode + ': model not solved');
      if (!new RegExp('Solved in ' + p.par + ' move').test(host.querySelector('.am-status').textContent)) out.push(mode + ': status ' + host.querySelector('.am-status').textContent.slice(0, 70));
      if (Puzzles.starsOf(id) !== 3) out.push(mode + ': stars ' + Puzzles.starsOf(id));
    } else if (host.classList.contains('pz-done')) out.push(mode + ': impossible puzzle shown solved');
    return { out: out, sig: signature(host, id) };
  }

  /* ---- a whole word put into the box: played one letter at a time; Skip plays the rest at once */
  async function paste(id, gap, playOut) {
    var host = TEST.host[id], api = TEST.api[id], p = puzzle(id), out = [], word = wordFor(p), n = p.states.length;
    var box = host.querySelector('.pz-word'), skip = host.querySelector('.an-skip'), mask = (1 << n) - 1, moves = 0, i;
    if (!vis(box)) return ['paste: no word box'];
    for (i = 0; i < word.length && !single(mask); i++) { mask = image(mask, mapOf(p, word[i]).map); moves++; }
    btn(host, 'Start again').click();
    type(box, '');
    type(box, word);
    if (api.state().moves !== 1) out.push('paste: not step by step, ' + api.state().moves + ' moves at once');
    if (moves > 1 && !vis(skip)) out.push('paste: no Skip button');
    if (playOut) await sleep(gap * (moves - 1) + 700);
    else { await sleep(35); if (moves > 1) skip.click(); }
    var st = api.state();
    if (st.mask !== mask || st.moves !== moves) out.push('paste: ended at ' + JSON.stringify(st) + ', model ' + mask + '/' + moves);
    if (vis(skip)) out.push('paste: Skip still shown at the end');
    if (box.value !== word) out.push('paste: word in the box changed to ' + box.value);
    await sleep(playOut ? 0 : 20);
    rep(host, 'Dots and arrows');
    shownIs(host, p, mask, moves, out, 'paste');
    rep(host, 'Picture');
    btn(host, 'Start again').click();
    return out;
  }

  /* ---- rapid presses: keys, Undo, the three drawings and the two views, with almost no time between them */
  async function rapid(id, seed, calm) {
    var host = TEST.host[id], api = TEST.api[id], p = puzzle(id), out = [], n = p.states.length, full = (1 << n) - 1;
    var keys = host.querySelector('.am-keys'), mask = full, hist = [], best = 0, i, viewAll = true;
    var s = seed >>> 0, rnd = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    var GAPS = [0, 0, 12, 35, 0, 80, 5, 150];
    var one = host.querySelectorAll('.am-side > .pt-views:not(.pz-inputs) .pt-view');
    clearStars();
    if (!vis(keys)) btn(host.querySelector('.pz-inputs'), 'Buttons').click();
    btn(host, 'Start again').click();
    for (i = 0; i < 18; i++) {
      var r = rnd(), what;
      if (r < 0.66) {
        var mv = p.moves[Math.floor(rnd() * p.moves.length)], b = btn(keys, mv.name), before = mask;
        what = 'key ' + mv.key;
        b.click();
        if (!single(mask)) {
          hist.push(mask); mask = image(mask, mv.map);
          if (single(mask) && !p.impossible) best = Math.max(best, starsFor(hist.length, p.par));
          /* the press finished the move that was being shown: every token started from the state before this press */
          if (viewAll && !calm) {
            var from = tokenStates(host).join(), want = members(before, n).join(), after = members(mask, n).join();
            if (from !== want && from !== after) out.push('rapid ' + i + ' ' + what + ': tokens start from ' + from + ', not from ' + want);
          }
        }
      } else if (r < 0.76) {
        what = 'undo';
        var u = btn(host, 'Undo');
        if (hist.length && vis(u)) { u.click(); mask = hist.pop(); }
      } else if (r < 0.9) {
        what = 'drawing';
        rep(host, REPS[Math.floor(rnd() * 3)]);
        if (rnd() < 0.4) { var pb = btn(host, rnd() < 0.5 ? 'Pairs' : 'Landscape of sets'); if (pb && vis(pb)) pb.click(); }
      } else {
        what = 'view';
        viewAll = !viewAll;
        one[viewAll ? 0 : 1].click();
      }
      var st = api.state();
      if (st.mask !== mask || st.moves !== hist.length) out.push('rapid ' + i + ' ' + what + ': game ' + JSON.stringify(st) + ', model ' + mask + '/' + hist.length);
      await sleep(calm ? 30 : GAPS[i % GAPS.length]);
    }
    one[0].click();
    await sleep(calm ? 60 : 650);
    shownIs(host, p, mask, hist.length, out, 'rapid end');
    if (Puzzles.starsOf(id) !== best) out.push('rapid: stars ' + Puzzles.starsOf(id) + ', model ' + best);
    return { out: out, sig: signature(host, id) };
  }

  /* ---- the switch Animation on / off and Speed, shared by all figures */
  async function toggles(id) {
    var host = TEST.host[id], out = [], p = puzzle(id), keys = host.querySelector('.am-keys');
    var tog = host.querySelector('.an-toggle'), spd = host.querySelector('.an-speed'), all = document.querySelectorAll('.an-toggle');
    if (!vis(tog)) return ['no animation switch'];
    if (!vis(keys)) btn(host.querySelector('.pz-inputs'), 'Buttons').click();
    btn(host, 'Start again').click();
    if (tog.textContent !== 'Animation: on' || tog.getAttribute('aria-pressed') !== 'true') out.push('switch starts as ' + tog.textContent);
    var reducedNow = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (vis(spd) === reducedNow) out.push('speed button ' + (vis(spd) ? 'shown' : 'hidden') + ' with reduced motion ' + reducedNow);
    btn(keys, p.moves[0].name).click();
    if (!reducedNow && !host.hasAttribute('data-go')) out.push('animation on: the move is not being shown');
    if (reducedNow && (host.hasAttribute('data-go') || leftovers(host))) out.push('reduced motion: something moves');
    tog.click();
    if (host.hasAttribute('data-go') || leftovers(host)) out.push('switching off did not finish the move');
    if (tog.textContent !== 'Animation: off' || localStorage.getItem('reset-word-anim') !== 'off') out.push('off not shown or not stored');
    if (Array.prototype.some.call(all, function (t) { return t.textContent !== 'Animation: off'; })) out.push('other figures did not follow the switch');
    if (vis(spd)) out.push('speed button shown while animation is off');
    btn(keys, p.moves[p.moves.length - 1].name).click();
    if (host.hasAttribute('data-go') || leftovers(host) || host.querySelector('.an-badge')) out.push('animation off: something is still animated');
    shownIs(host, p, TEST.api[id].state().mask, TEST.api[id].state().moves, out, 'animation off');
    tog.click();
    if (tog.textContent !== 'Animation: on' || localStorage.getItem('reset-word-anim') !== 'on') out.push('on not shown or not stored');
    if (!reducedNow) {
      spd.click();
      if (spd.textContent !== 'Speed: fast' || localStorage.getItem('reset-word-anim-speed') !== 'fast') out.push('fast not shown or not stored');
      spd.click();
      if (spd.textContent !== 'Speed: normal') out.push('normal speed not restored');
    }
    btn(host, 'Start again').click();
    return out;
  }

  /* ---- the figures of the chapters (page ?figs=1) */
  function figSig(h) {
    var svg = h.querySelector('.am-stage svg, .wu-ls svg');
    return [
      Array.prototype.map.call(h.querySelectorAll('.am-status'), function (e) { return e.textContent; }).join('|'),
      svg ? svg.getAttribute('aria-label') : '',
      (h.querySelector('.am-trail') || {}).textContent || '',
      Array.prototype.map.call(h.querySelectorAll('svg .am-token'), function (c) { return (c.getAttribute('cx') || '') + ',' + (c.getAttribute('cy') || '') + c.style.transform; }).sort().join(' '),
      Array.prototype.map.call(h.querySelectorAll('.wu-ls-node.cur, td.cur'), function (c) { return c.getAttribute('data-m') || c.cellIndex + '/' + c.parentNode.rowIndex; }).join(' '),
      h.querySelectorAll('.pt-peg').length
    ].join(' ## ');
  }
  async function figures(gap) {
    var hosts = document.querySelectorAll('#stage [data-mounted]'), sigs = [], out = [], i, j;
    for (i = 0; i < hosts.length; i++) {
      var h = hosts[i], kind = ['automaton', 'part', 'nfa', 'product', 'landscape', 'lock'].filter(function (k) { return h.hasAttribute('data-' + k); })[0];
      var box = h.querySelector('.pz-word'), random = kind === 'lock' || (kind === 'part' && h.querySelector('.pt-views [aria-pressed="true"]').textContent !== 'All possibilities');
      if (vis(box) && kind === 'automaton') {
        var letters = Array.prototype.map.call(h.querySelectorAll('.pz-legend-item kbd'), function (k) { return k.textContent; }), w = '';
        for (j = 0; j < 5; j++) { w += letters[(j * j + j) % letters.length]; type(box, w); await sleep(gap); }
      } else {
        for (j = 0; j < 6; j++) {
          var ks = Array.prototype.filter.call(h.querySelectorAll('.am-keys .am-key'), function (b) { return vis(b) && !b.disabled; });
          if (!ks.length) break;
          ks[(j * j + j) % ks.length].click();
          await sleep(gap);
        }
      }
      /* a loaded word: play it, then skip to its end */
      var playBtn = h.querySelector('.am-play'), skip = h.querySelector('.am-transport .an-skip'), cnt = h.querySelector('.am-transport-count');
      if (vis(playBtn) && vis(h.querySelector('.am-transport')) && /^(Play|Resume)$/.test(playBtn.textContent)) {
        playBtn.click();
        if (/^Pause$/.test(playBtn.textContent)) {
          if (!vis(skip)) out.push('figure ' + i + ' (' + kind + '): no Skip button while playing');
          else { skip.click(); var m = /step (\d+) of (\d+)/.exec(cnt.textContent); if (!m || (m[1] !== m[2] && !/stuck/.test(h.textContent))) out.push('figure ' + i + ': skip ended at "' + cnt.textContent + '"'); }
        }
        await sleep(30);
      }
      await sleep(gap);
      var left = h.querySelectorAll('.an-walker, .an-wait').length;
      if (left) out.push('figure ' + i + ' (' + kind + '): ' + left + ' leftovers');
      sigs.push(random ? kind + ' (random, not compared)' : kind + ' ' + figSig(h));
    }
    return { out: out, sigs: sigs, n: hosts.length, toggles: document.querySelectorAll('#stage .an-toggle').length };
  }

  /* ---- layout: nothing sticks out of the window */
  function overflow() {
    var w = window.innerWidth, wide = [];
    document.querySelectorAll('#view *').forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width && r.right > w + 1) {
        for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) { var o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return; }
        if (e.closest('svg') || e.closest('.katex')) return;
        wide.push(e.tagName + '.' + e.className + ' right=' + Math.round(r.right));
      }
    });
    return { sw: document.documentElement.scrollWidth, w: w, wide: wide.slice(0, 4) };
  }
  /* press one key in every puzzle on the page and look at the layout while everything moves */
  async function overflowMoving() {
    var out = [];
    Object.keys(TEST.host).forEach(function (id) {
      var host = TEST.host[id], keys = host.querySelector('.am-keys');
      if (!vis(keys)) btn(host.querySelector('.pz-inputs'), 'Buttons').click();
      rep(host, 'Sets');
      keys.querySelector('.am-key').click();
    });
    out.push(overflow());
    await sleep(150);
    out.push(overflow());
    await sleep(900);
    out.push(overflow());
    return out;
  }

  /* ---- frame times while a puzzle animates */
  async function frames(id, presses) {
    var host = TEST.host[id], p = puzzle(id), keys = host.querySelector('.am-keys'), times = [], on = true, i;
    if (!vis(keys)) btn(host.querySelector('.pz-inputs'), 'Buttons').click();
    host.scrollIntoView();
    rep(host, 'Sets');
    await sleep(300);
    (function tick(t) { times.push(t); if (on) requestAnimationFrame(tick); })(performance.now());
    for (i = 0; i < presses; i++) {
      var b = keys.querySelectorAll('.am-key')[i % p.moves.length];
      if (b.disabled) btn(host, 'Start again').click();
      else b.click();
      await sleep(470);
    }
    on = false;
    var d = [];
    for (i = 2; i < times.length; i++) d.push(times[i] - times[i - 1]);
    d.sort(function (a, b) { return a - b; });
    return { frames: d.length, median: d[Math.floor(d.length / 2)], p95: d[Math.floor(d.length * 0.95)], worst: d[d.length - 1], over33: d.filter(function (x) { return x > 34; }).length };
  }

  return { sleep: sleep, vis: vis, btn: btn, rep: rep, type: type, showMe: showMe, play: play, paste: paste, rapid: rapid, toggles: toggles, figures: figures,
    overflow: overflow, overflowMoving: overflowMoving, frames: frames, clearStars: clearStars };
})();
