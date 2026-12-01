/* Objective difficulty measures for every puzzle, used to order them (see the table at the top of PUZZLES.md).
 *   node explainer/checks/puzzles_measures.js            a table in the order of the data
 * Measures
 *   n, k        states and letters
 *   par         length of a shortest reset word (BFS on sets); "-" if impossible
 *   sets        number of sets of states reachable from the full set (size of the search space)
 *   opt         number of distinct shortest reset words
 *   setup       the fewest setup moves (moves that do not shrink the set) in any shortest reset word
 *   greedy      length of the shortest reset word in which EVERY move shrinks the set; "-" if none exists.
 *               greedy = par means that obvious play (always take a move that helps) can be optimal.
 *   blind       how many of the k first moves shrink the full set (how easy it is to start)
 *   min         for impossible puzzles: the smallest reachable set size */
'use strict';
var path = require('path');
var PUZZLES = require(path.join(__dirname, '..', 'site', 'js', 'puzzles-data.js'));
function image(m, map) { var o = 0; for (var i = 0; i < map.length; i++) if (m >> i & 1) o |= 1 << map[i]; return o; }
function bits(m) { var c = 0; while (m) { c += m & 1; m >>= 1; } return c; }
function measure(p) {
  var n = p.states.length, full = (1 << n) - 1;
  /* layered BFS; for each set: distance, number of shortest paths, fewest setup moves on a shortest path */
  var info = new Map([[full, { d: 0, c: 1, s: 0 }]]), layer = [full], par = null, opt = 0, setup = null, minSize = n, d = 0;
  while (layer.length) {
    var next = [];
    layer.forEach(function (m) {
      minSize = Math.min(minSize, bits(m));
      var a = info.get(m);
      if (bits(m) === 1) { if (par === null) par = d; if (d === par) { opt += a.c; setup = setup === null ? a.s : Math.min(setup, a.s); } }
      p.moves.forEach(function (mv) {
        var o = image(m, mv.map), st = a.s + (bits(o) === bits(m) ? 1 : 0), b = info.get(o);
        if (!b) { info.set(o, { d: d + 1, c: a.c, s: st }); next.push(o); }
        else if (b.d === d + 1) { b.c += a.c; b.s = Math.min(b.s, st); }
      });
    });
    if (par !== null) { /* finish counting the reachable sets without extending shortest paths */ }
    layer = next; d++;
  }
  /* greedy: BFS using only shrinking moves */
  var seen = new Set([full]), gl = [full], greedy = null, gd = 0;
  while (gl.length && greedy === null) {
    var gn = [];
    gl.forEach(function (m) {
      if (bits(m) === 1) { greedy = gd; return; }
      p.moves.forEach(function (mv) { var o = image(m, mv.map); if (bits(o) < bits(m) && !seen.has(o)) { seen.add(o); gn.push(o); } });
    });
    gl = gn; gd++;
  }
  var blind = p.moves.filter(function (mv) { return bits(image(full, mv.map)) < n; }).length;
  return { n: n, k: p.moves.length, par: par, sets: info.size, opt: par === null ? 0 : opt, setup: setup, greedy: greedy, blind: blind, min: minSize };
}
if (require.main === module) {
  console.log('| # | id | n | k | par | sets | opt | setup | greedy | blind | min |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  PUZZLES.forEach(function (p, i) {
    var m = measure(p);
    console.log('| ' + [i + 1, p.id, m.n, m.k, m.par === null ? '-' : m.par, m.sets, m.par === null ? '-' : m.opt, m.par === null ? '-' : m.setup,
      m.greedy === null ? '-' : m.greedy, m.blind + '/' + m.k, m.par === null ? m.min : ''].join(' | ') + ' |');
  });
}
module.exports = measure;
