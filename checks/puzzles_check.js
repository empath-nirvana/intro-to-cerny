/* Checks every puzzle of site/js/puzzles-data.js by breadth-first search on sets of states.
 *
 *   node explainer/checks/puzzles_check.js          check; exit code 1 on any failure
 *   node explainer/checks/puzzles_check.js --par    also print par and one shortest solution, to copy into the data
 *   node explainer/checks/puzzles_check.js --md     print the table part of PUZZLES.md
 *
 * For each puzzle:
 *   - every map is a total map on the states; keys are distinct single letters
 *   - a grid scene's walls give exactly the stored maps (so the picture and the table agree)
 *   - solvable: "par" is the length of a shortest reset word (BFS from the full set), and
 *     "solution" is a reset word of that length
 *   - "impossible": no reset word exists (the BFS reaches no singleton), and a pair of states
 *     that can never be merged is exhibited (pair criterion)
 * It also checks the numbers quoted in the puzzle texts and the chapters (section "claims"). */
'use strict';
var path = require('path');
var PUZZLES = require(path.join(__dirname, '..', 'site', 'js', 'puzzles-data.js'));
var args = process.argv.slice(2);
var fails = 0;
function fail(id, msg) { fails++; console.log('FAIL ' + id + ': ' + msg); }

function image(mask, map, n) { var o = 0; for (var i = 0; i < n; i++) if (mask >> i & 1) o |= 1 << map[i]; return o; }
function single(m) { return m !== 0 && (m & (m - 1)) === 0; }
function bits(m) { var c = 0; while (m) { c += m & 1; m >>= 1; } return c; }

/* Shortest reset word, or null. Also returns the number of sets visited. */
function shortest(moves, n) {
  var full = (1 << n) - 1, prev = new Map([[full, null]]), layer = [full];
  while (layer.length) {
    var next = [];
    for (var a = 0; a < layer.length; a++) {
      var m = layer[a];
      if (single(m)) { var w = '', c = m; while (prev.get(c)) { w = prev.get(c)[1] + w; c = prev.get(c)[0]; } return { word: w, seen: prev.size }; }
      for (var k = 0; k < moves.length; k++) {
        var o = image(m, moves[k].map, n);
        if (!prev.has(o)) { prev.set(o, [m, moves[k].key]); next.push(o); }
      }
    }
    layer = next;
  }
  return { word: null, seen: prev.size };
}
function countShortest(moves, n, len) {
  var cur = new Map([[(1 << n) - 1, 1]]);
  for (var s = 0; s < len; s++) {
    var nx = new Map();
    cur.forEach(function (c, m) { moves.forEach(function (mv) { var o = image(m, mv.map, n); nx.set(o, (nx.get(o) || 0) + c); }); });
    cur = nx;
  }
  var t = 0; cur.forEach(function (c, m) { if (single(m)) t += c; }); return t;
}
function run(moves, n, word) {
  var m = (1 << n) - 1, sizes = [n], by = {};
  moves.forEach(function (mv) { by[mv.key] = mv.map; });
  for (var i = 0; i < word.length; i++) { if (!by[word[i]]) return null; m = image(m, by[word[i]], n); sizes.push(bits(m)); }
  return { mask: m, sizes: sizes };
}
/* A pair {i,j} from which no word reaches a single state, or null. */
function stuckPair(moves, n) {
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
    var start = (1 << i) | (1 << j), seen = new Set([start]), q = [start], ok = false;
    while (q.length && !ok) {
      var m = q.pop();
      for (var k = 0; k < moves.length; k++) {
        var o = image(m, moves[k].map, n);
        if (single(o)) { ok = true; break; }
        if (!seen.has(o)) { seen.add(o); q.push(o); }
      }
    }
    if (!ok) return [i, j];
  }
  return null;
}
/* Maps of a grid scene: walls "x,y,E" (east side of the cell) or "x,y,S" (south side). */
function gridMaps(sc) {
  var W = sc.w, H = sc.h, wall = {};
  (sc.walls || []).forEach(function (s) { wall[s] = true; });
  function blocked(x, y, d) {
    if (d === 'r') return x === W - 1 || wall[x + ',' + y + ',E'];
    if (d === 'l') return x === 0 || wall[(x - 1) + ',' + y + ',E'];
    if (d === 'd') return y === H - 1 || wall[x + ',' + y + ',S'];
    return y === 0 || wall[x + ',' + (y - 1) + ',S'];
  }
  var D = { u: [0, -1], r: [1, 0], d: [0, 1], l: [-1, 0] }, out = {};
  Object.keys(D).forEach(function (d) {
    out[d] = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var cx = x, cy = y;
      while (!blocked(cx, cy, d)) { cx += D[d][0]; cy += D[d][1]; if (!sc.roll) break; }
      out[d].push(cy * W + cx);
    }
  });
  return out;
}

var rows = [], ids = {};
PUZZLES.forEach(function (p, idx) {
  var n = p.states.length, keys = {};
  if (ids[p.id]) fail(p.id, 'duplicate id'); ids[p.id] = true;
  ['title', 'setting', 'story', 'goal', 'thing', 'unit', 'sure', 'after', 'idea', 'stage'].forEach(function (f) { if (!p[f]) fail(p.id, 'missing ' + f); });
  if (!p.hints || p.hints.length < 2) fail(p.id, 'needs two hints');
  p.moves.forEach(function (mv) {
    if (mv.key.length !== 1 || keys[mv.key]) fail(p.id, 'bad key ' + mv.key); keys[mv.key] = true;
    if (mv.map.length !== n) fail(p.id, 'map of ' + mv.key + ' has wrong length');
    mv.map.forEach(function (t) { if (!(t >= 0 && t < n) || t !== Math.floor(t)) fail(p.id, 'map of ' + mv.key + ' leaves the states'); });
  });
  if (p.scene.type === 'grid') {
    if (p.scene.w * p.scene.h !== n) fail(p.id, 'grid size');
    var g = gridMaps(p.scene);
    p.moves.forEach(function (mv) { if (JSON.stringify(g[mv.key]) !== JSON.stringify(mv.map)) fail(p.id, 'walls give ' + mv.key + ' = ' + JSON.stringify(g[mv.key])); });
  }
  if (p.scene.type === 'graph' && p.scene.pos.length !== n) fail(p.id, 'graph positions');
  if (p.scene.type === 'cards' && (1 << p.scene.lamps) !== n) fail(p.id, 'cards');
  var res = shortest(p.moves, n), line;
  if (p.impossible) {
    var sp = stuckPair(p.moves, n);
    if (res.word !== null) fail(p.id, 'marked impossible but ' + res.word + ' resets it');
    if (!sp) fail(p.id, 'no stuck pair');
    if (p.par != null || p.solution != null) fail(p.id, 'impossible puzzle has par');
    if (!p.why) fail(p.id, 'missing why');
    if (!p.ask) fail(p.id, 'impossible puzzle must offer the button');
    line = 'impossible; all ' + res.seen + ' reachable sets have 2 or more states; stuck pair {' + (sp ? p.states[sp[0]] + ', ' + p.states[sp[1]] : '?') + '}';
    rows.push({ p: p, n: n, idx: idx, text: 'none (stuck pair {' + (sp ? p.states[sp[0]] + ', ' + p.states[sp[1]] : '?') + '})' });
  } else {
    if (res.word === null) { fail(p.id, 'no reset word'); return; }
    var L = res.word.length, r = p.solution ? run(p.moves, n, p.solution) : null;
    if (p.par !== L) fail(p.id, 'par is ' + p.par + ', BFS says ' + L);
    if (!p.solution) fail(p.id, 'no solution stored; a shortest one is ' + res.word);
    else if (!r || !single(r.mask)) fail(p.id, 'stored solution is not a reset word');
    else if (p.solution.length !== L) fail(p.id, 'stored solution has length ' + p.solution.length + ', shortest is ' + L);
    var rr = run(p.moves, n, p.solution && r && single(r.mask) ? p.solution : res.word);
    var merges = 0; for (var i = 1; i < rr.sizes.length; i++) if (rr.sizes[i] < rr.sizes[i - 1]) merges++;
    var end = 0; while (!(rr.mask >> end & 1)) end++;
    line = 'par ' + L + '  ' + (p.solution || res.word) + '  sizes ' + rr.sizes.join(' ') + '  (' + merges + ' merging, ' + (L - merges) + ' setup; ' +
      countShortest(p.moves, n, L) + ' shortest word(s); ends in ' + p.states[end] + ')';
    if (args.indexOf('--par') >= 0) line += '\n      "par": ' + L + ', "solution": "' + res.word + '"';
    rows.push({ p: p, n: n, idx: idx, text: (p.solution || res.word) + ' (' + L + ')', merges: merges, L: L });
  }
  if (args.indexOf('--md') < 0) console.log((idx + 1 < 10 ? ' ' : '') + (idx + 1) + ' ' + p.id + ' [' + n + ' states, ' + p.moves.length + ' moves]: ' + line);
});

/* ---------------------------------------------------------------- claims */
function claim(text, ok) { if (!ok) fail('claim', text); if (args.indexOf('--md') < 0) console.log((ok ? 'ok   ' : 'FAIL ') + text); }
function mv(o) { return Object.keys(o).map(function (k) { return { key: k, map: o[k] }; }); }
function cerny(n) { var a = [], b = []; for (var i = 0; i < n; i++) { a.push((i + 1) % n); b.push(i === n - 1 ? 0 : i); } return mv({ a: a, b: b }); }
if (args.indexOf('--md') < 0) console.log('\nclaims');
[3, 4, 5, 6].forEach(function (n) { claim('round building with ' + n + ' rooms needs (n-1)^2 = ' + (n - 1) * (n - 1), shortest(cerny(n), n).word.length === (n - 1) * (n - 1)); });
claim('a 3x3 house without inside walls needs 4 moves', shortest(mv(gridMaps({ w: 3, h: 3, walls: [] })), 9).word.length === 4);
claim('a corridor of n rooms needs n-1 (n = 3..7)', [3, 4, 5, 6, 7].every(function (n) {
  var l = [], r = []; for (var i = 0; i < n; i++) { l.push(Math.max(0, i - 1)); r.push(Math.min(n - 1, i + 1)); }
  return shortest(mv({ l: l, r: r }), n).word.length === n - 1; }));
(function () { /* every table with 3 states and 2 letters */
  var best = 0, sync = 0, atBest = 0;
  for (var c = 0; c < 729; c++) {
    var d = [], x = c; for (var i = 0; i < 6; i++) { d.push(x % 3); x = Math.floor(x / 3); }
    var w = shortest(mv({ a: d.slice(0, 3), b: d.slice(3) }), 3).word;
    if (w !== null) { sync++; if (w.length > best) { best = w.length; atBest = 1; } else if (w.length === best) atBest++; }
  }
  claim('3 states, 2 moves: 729 tables, ' + sync + ' can be reset, the slowest need ' + best + ' (' + atBest + ' tables)', best === 4 && sync === 549 && atBest === 24);
})();
(function () { /* every table with 4 states and 2 letters: none needs more than 9 */
  var best = 0;
  for (var c = 0; c < 65536; c++) {
    var d = [], x = c; for (var i = 0; i < 8; i++) { d.push(x & 3); x >>= 2; }
    var w = shortest(mv({ a: d.slice(0, 4), b: d.slice(4) }), 4).word;
    if (w !== null && w.length > best) best = w.length;
  }
  claim('4 states, 2 moves: no table needs more than ' + best, best === 9);
})();
var solvable = rows.filter(function (r) { return !r.p.impossible; });
claim('every solvable puzzle with n states has par <= (n-1)^2', solvable.every(function (r) { return r.L <= (r.n - 1) * (r.n - 1); }));
claim('the puzzles that reach (n-1)^2 exactly: ' + solvable.filter(function (r) { return r.L === (r.n - 1) * (r.n - 1); }).map(function (r) { return r.p.id; }).join(', '),
  solvable.filter(function (r) { return r.L === (r.n - 1) * (r.n - 1); }).map(function (r) { return r.p.id; }).join(',') === 'cups-swaps-tip,round-3,round-4,belt-kick,round-5,round-6');

if (args.indexOf('--md') >= 0) {
  rows.forEach(function (r) {
    var p = r.p;
    console.log('### ' + (r.idx + 1) + '. ' + p.title + '  (`' + p.id + '`)\n');
    console.log('- **Setting.** ' + p.setting + '. ' + p.story);
    console.log('- **Rules, in a child\'s words.** ' + p.moves.map(function (m) { return '*' + m.name + '*: ' + m.rule; }).join(' '));
    console.log('- **Goal.** ' + p.goal);
    console.log('- **Hidden automaton.** States: ' + p.states.join(', ') + ' (' + r.n + '). Letters: ' + p.moves.map(function (m) { return m.key + ' = ' + m.name; }).join(', ') + '.\n');
    console.log('  | state | ' + p.moves.map(function (m) { return m.key; }).join(' | ') + ' |');
    console.log('  |---|' + p.moves.map(function () { return '---|'; }).join(''));
    p.states.forEach(function (s, i) { console.log('  | ' + s + ' | ' + p.moves.map(function (m) { return p.states[m.map[i]]; }).join(' | ') + ' |'); });
    console.log('');
    console.log('- **Shortest reset (BFS).** ' + (p.impossible ? 'None: not synchronizing. ' + p.why : '`' + p.solution + '`, ' + r.L + ' letters (' + r.merges + ' merging, ' + (r.L - r.merges) + ' setup).'));
    console.log('- **Par.** ' + (p.impossible ? 'none; three stars for answering "It cannot be done"' : r.L) + '. **Difficulty.** ' + p.level + ' of 5. **Met in.** `#' + p.stage + '`.');
    console.log('- **Idea.** ' + p.idea + '\n');
  });
}
if (args.indexOf('--md') < 0) console.log('\n' + PUZZLES.length + ' puzzles, ' + rows.filter(function (r) { return r.p.impossible; }).length + ' impossible. ' + (fails ? fails + ' FAILURE(S)' : 'All checks passed.'));
process.exit(fails ? 1 : 0);
