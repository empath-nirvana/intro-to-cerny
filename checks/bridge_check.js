/* Checks behind the Bridge chapter (site/chapters/bridge.html).
 *
 * Run:  node explainer/checks/bridge_check.js > explainer/checks/bridge_check.out
 *
 * It loads the arithmetic of the widgets themselves (site/js/bridge.js, part
 * "core") and the playground's search (site/js/automata.js), and checks every
 * number that the chapter quotes. Exact integer and fraction arithmetic.
 * These are finite checks in the stated ranges. They are not proofs. */
'use strict';
var path = require('path');
var B = require(path.join(__dirname, '..', 'site', 'js', 'bridge.js'));
var Automata = require(path.join(__dirname, '..', 'site', 'js', 'automata.js'));

var failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '   [' + detail + ']' : ''));
}
function words(keys, maxLen) {
  var out = [''], frontier = [''];
  for (var l = 1; l <= maxLen; l++) {
    var next = [];
    frontier.forEach(function (w) { keys.forEach(function (k) { next.push(w + k); }); });
    out = out.concat(next); frontier = next;
  }
  return out;
}

console.log('== sb-1. The wall');
var expected = { 2: '16', 3: '729', 4: '65536', 5: '9765625', 6: '2176782336' };
Object.keys(expected).forEach(function (n) {
  check('number of 2-letter machines with ' + n + ' states = ' + n + '^' + 2 * n, (BigInt(n) ** BigInt(2 * n)).toString() === expected[n], expected[n]);
});
console.log('     10^20 = ' + (10n ** 20n) + ' ; 12^24 = ' + (12n ** 24n));

/* fastRt against the playground's own search: all machines for n = 2, 3; every 7th for n = 4 */
[2, 3, 4].forEach(function (n) {
  var total = Math.pow(n, 2 * n), sc = B.makeScratch(n), bad = 0, tested = 0;
  for (var idx = 0; idx < total; idx += (n === 4 ? 7 : 1)) {
    var m = B.mapsFromIndex(idx, n), r = B.fastRt(n, m.a, m.b, sc);
    var ref = Automata.shortestReset({ a: m.a, b: m.b }, n).word;
    if ((ref == null ? -1 : ref.length) !== r) bad++;
    tested++;
  }
  check('fastRt agrees with Automata.shortestReset, n = ' + n, bad === 0, tested + ' machines compared');
});

var census = {};
[2, 3, 4, 5].forEach(function (n) {
  var c = B.censusAll(n);
  census[n] = c;
  console.log('     n = ' + n + ': machines ' + c.total + ', can be reset ' + c.sync + ', longest shortest reset word ' + c.maxRt +
    ' (attained by ' + c.atMax + ' labelled machines), (n-1)^2 = ' + (n - 1) * (n - 1));
  check('census n = ' + n + ': longest shortest reset word equals (n-1)^2', c.maxRt === (n - 1) * (n - 1));
});
check('census table quoted in the chapter', census[2].sync === 12 && census[3].sync === 549 && census[4].sync === 51520 && census[5].sync === 8063385,
  [2, 3, 4, 5].map(function (n) { return census[n].sync; }).join(', '));

console.log('== sb-2. The dictionary, on the tadpole T1 with S = {2} and closing letter a');
var T1 = B.T1;
check('T1 has reset threshold 4', Automata.shortestReset({ a: T1.maps[0], b: T1.maps[1] }, 4).word.length === 4,
  Automata.shortestReset({ a: T1.maps[0], b: T1.maps[1] }, 4).word);
check('test column for S = {2}, tail a is (0,1,0,0)', B.testColumn(T1, [2]).join(',') === '0,1,0,0');
check('count with no word is 1', B.count(T1, '') === 1);
check('row after b is (0,1,1,1)', B.pushWord(T1.start, 'b', T1).join(',') === '0,1,1,1');
check('row after ba is (2,0,1,0)', B.pushWord(T1.start, 'ba', T1).join(',') === '2,0,1,0');
check('row after baa is (1,2,0,0)', B.pushWord(T1.start, 'baa', T1).join(',') === '1,2,0,0');
check('count after b is 1, after ba is 0, after baa is 2', B.count(T1, 'b') === 1 && B.count(T1, 'ba') === 0 && B.count(T1, 'baa') === 2);
/* ring states 0,1,2 under "ba" then the closing "a" */
var img = [0, 1, 2].map(function (c) { var e = [0, 0, 0, 0]; e[c] = 1; return B.pushWord(e, 'baa', T1).indexOf(1); });
check('under ba then a, the ring states 0,1,2 go to 1,0,1', img.join(',') === '1,0,1');
var img2 = [0, 1, 2].map(function (c) { var e = [0, 0, 0, 0]; e[c] = 1; return B.pushWord(e, 'baaa', T1).indexOf(1); });
check('under baa then a, the ring states 0,1,2 go to 2,1,2', img2.join(',') === '2,1,2');
var all = words(['a', 'b'], 6), tot = true, table = [];
all.forEach(function (w) {
  var row = B.pushWord(T1.start, w, T1);
  if (row[0] + row[1] + row[2] + row[3] !== 3) tot = false;
  if (w.length <= 3) table.push((w || 'empty') + ':' + (B.count(T1, w) - 1));
});
check('every row keeps the total 3 (all words up to length 6)', tot);
console.log('     change in the count, words up to length 3: ' + table.join('  '));
var shortestGain = all.filter(function (w) { return B.count(T1, w) > 1; })[0];
check('shortest word that raises the count is baa', shortestGain === 'baa');
check('C4 row sums and count: b raises the count for S = {0}', B.count(B.C4, 'b') === 2 && B.count(B.C4, '') === 1);

console.log('== sb-3. The chain');
function dims(maps, start, maxLen) { return B.chain(maps, ['a', 'b'], start, maxLen).levels.map(function (l) { return l.dim; }); }
var d1 = dims(T1.maps, T1.start, 9);
check('T1, tokens on the ring: dimensions 1, 2, 3, 4 and then no growth', d1.join(',') === '1,2,3,4,4,4,4,4,4,4', d1.join(' '));
var ch = B.chain(T1.maps, ['a', 'b'], T1.start, 4);
console.log('     T1 levels: ' + ch.levels.map(function (l) {
  return '[' + l.rows.map(function (r) { return (r.word || 'empty') + '=(' + r.row.join(',') + ')' + (r.isNew ? '*' : ''); }).join(' ') + ']';
}).join(' '));
console.log('     T1 new directions come from the words: ' + ch.basisWords.map(function (w) { return w || 'empty'; }).join(', '));
var presets = {
  'C4, one token on 0': [[[1, 2, 3, 0], [0, 1, 2, 0]], [1, 0, 0, 0]],
  'two swaps and a funnel': [[[1, 0, 3, 2], [1, 1, 0, 0]], [1, 1, 1, 1]],
  'only shuffles, a token everywhere': [[[1, 2, 3, 0], [1, 0, 2, 3]], [1, 1, 1, 1]]
};
Object.keys(presets).forEach(function (k) { console.log('     ' + k + ': dimensions ' + dims(presets[k][0], presets[k][1], 6).join(' ')); });
check('preset "two swaps and a funnel": 1, 2, 3 and then stalls below 4', dims(presets['two swaps and a funnel'][0], presets['two swaps and a funnel'][1], 6).join(',') === '1,2,3,3,3,3,3');
(function () {
  var p = presets['two swaps and a funnel'], M = { maps: p[0], keys: ['a', 'b'] };
  var r = function (w) { return B.pushWord(p[1], w, M); };
  check('its rows: b = (2,2,0,0), bb = (0,4,0,0), bba = (4,0,0,0) = 2 b - bb',
    r('b').join(',') === '2,2,0,0' && r('bb').join(',') === '0,4,0,0' && r('bba').join(',') === '4,0,0,0' &&
    r('bba').every(function (v, i) { return v === 2 * r('b')[i] - r('bb')[i]; }));
  check('pushed through a: bbaa = (0,4,0,0) = 2 ba - bba, with ba = (2,2,0,0)',
    r('bbaa').join(',') === '0,4,0,0' && r('ba').join(',') === '2,2,0,0' && r('bbaa').every(function (v, i) { return v === 2 * r('ba')[i] - r('bba')[i]; }));
  var c = B.chain(p[0], ['a', 'b'], p[1], 4);
  console.log('     its levels: ' + c.levels.map(function (l) { return '[' + l.rows.map(function (x) { return (x.word || 'empty') + '=(' + x.row.join(',') + ')' + (x.isNew ? '*' : ''); }).join(' ') + ']'; }).join(' '));
})();
check('preset "only shuffles" never grows', dims(presets['only shuffles, a token everywhere'][0], presets['only shuffles, a token everywhere'][1], 6).join(',') === '1,1,1,1,1,1,1');
check('preset C4 with one token: 1, 2, 3, 4', dims(presets['C4, one token on 0'][0], presets['C4, one token on 0'][1], 4).join(',') === '1,2,3,4,4');

/* every recipe shown by the widget really rebuilds its row */
(function () {
  var bad = 0, seen = 0;
  [[T1.maps, T1.start]].concat(Object.keys(presets).map(function (k) { return presets[k]; })).forEach(function (p) {
    var c = B.chain(p[0], ['a', 'b'], p[1], 6), basis = c.basisWords.map(function (w) { return B.pushWord(p[1], w, { maps: p[0], keys: ['a', 'b'] }); });
    c.levels.forEach(function (l) { l.rows.forEach(function (r) {
      if (r.isNew) return;
      seen++;
      for (var j = 0; j < 4; j++) {
        var num = 0, den = 1;
        for (var i = 0; i < r.coeffs.length; i++) { num = num * r.coeffs[i][1] + r.coeffs[i][0] * basis[i][j] * den; den *= r.coeffs[i][1]; }
        if (num !== r.row[j] * den) bad++;
      }
    }); });
  });
  check('recipes rebuild their rows', bad === 0, seen + ' recipes');
})();

/* all 4-state, 2-letter machines, all 15 nonzero 0/1 starting rows:
 * the chain never grows more than 3 times, and after a step without growth it never grows again (lengths up to 8) */
(function () {
  var n = 4, total = Math.pow(n, 2 * n), most = 0, regrow = 0, cases = 0, late = 0;
  for (var idx = 0; idx < total; idx++) {
    var m = B.mapsFromIndex(idx, n);
    for (var mask = 1; mask < 16; mask++) {
      var start = [mask & 1, (mask >> 1) & 1, (mask >> 2) & 1, (mask >> 3) & 1];
      var lv = B.chain([m.a, m.b], ['a', 'b'], start, 8).levels, grew = 0, stalled = false;
      for (var i = 1; i < lv.length; i++) {
        if (lv[i].grew) { grew++; if (stalled) regrow++; if (i > 3) late++; } else stalled = true;
      }
      if (grew > most) most = grew;
      cases++;
    }
  }
  check('4 states: no chain grows more than 3 times', most === 3, cases + ' chains, lengths up to 8');
  check('4 states: no chain grows again after a step without growth', regrow === 0);
  check('4 states: no chain grows at a length above 3', late === 0);
})();

/* "if any word changes the count, a word of length at most n - 1 does":
 * all 4-state 2-letter machines, start = a token on every state, every nonempty proper S, no tail, words up to length 7 */
(function () {
  var n = 4, total = Math.pow(n, 2 * n), bad = 0, cases = 0, ws = words(['a', 'b'], 7);
  for (var idx = 0; idx < total; idx += 5) {
    var m = B.mapsFromIndex(idx, n), M = { n: 4, maps: [m.a, m.b], keys: ['a', 'b'], start: [1, 1, 1, 1], tail: '' };
    var rows = ws.map(function (w) { return B.pushWord(M.start, w, M); });
    for (var mask = 1; mask < 15; mask++) {
      var shortHit = false, anyHit = false, size = 0, q;
      for (q = 0; q < 4; q++) if (mask & (1 << q)) size++;
      for (var k = 0; k < ws.length; k++) {
        var v = 0;
        for (q = 0; q < 4; q++) if (mask & (1 << q)) v += rows[k][q];
        if (v !== size) { anyHit = true; if (ws[k].length <= 3) { shortHit = true; break; } }
      }
      if (anyHit && !shortHit) bad++;
      cases++;
    }
  }
  check('4 states: a change of the count by some word (length up to 7) always shows at length 3 or less', bad === 0, cases + ' cases, every 5th machine');
})();

console.log('== sb-4. Folding');
var A = [[1, 1], [1, 0]];
function eq(X, Y) { return X[0][0] === Y[0][0] && X[0][1] === Y[0][1] && X[1][0] === Y[1][0] && X[1][1] === Y[1][1]; }
console.log('     powers of A: ' + [0, 1, 2, 3, 4, 5, 6].map(function (k) { return 'A^' + k + '=' + JSON.stringify(B.mpow(A, k)); }).join(' '));
check('A^2 = A + I', eq(B.mpow(A, 2), B.mcomb(A, [1, 1])));
check('A^3 = 2A + I', eq(B.mpow(A, 3), B.mcomb(A, [1, 2])));
check('A^4 = 3A + 2I', eq(B.mpow(A, 4), B.mcomb(A, [2, 3])));
check('A^5 = 5A + 3I = [[8,5],[5,3]]', eq(B.mpow(A, 5), B.mcomb(A, [3, 5])) && JSON.stringify(B.mpow(A, 5)) === '[[8,5],[5,3]]');
check('A^6 = 8A + 5I', eq(B.mpow(A, 6), B.mcomb(A, [5, 8])));
(function () {
  var coef = [0, 0, 0, 0, 0, 1], trace = [], r;
  while ((r = B.foldOnce(A, coef))) { coef = r.coef; trace.push(coef.slice().reverse().join(' ')); }
  console.log('     folding A^5 (coefficients of A^5 .. I): ' + trace.join(' -> '));
  check('the tape folds A^5 to 5A + 3I in 4 folds', coef.join(',') === '3,5,0,0,0,0' && trace.length === 4);
})();
check('swap table: A^2 = I', eq(B.mpow([[0, 1], [1, 0]], 2), [[1, 0], [0, 1]]));
(function () {
  var N = [[2, 1], [0, 3]], coef = [0, 0, 0, 1], r;
  check('table with a minus: A^2 = 5A - 6I', eq(B.mpow(N, 2), B.mcomb(N, [-6, 5])));
  while ((r = B.foldOnce(N, coef))) coef = r.coef;
  check('and A^3 = 19A - 30I', coef.join(',') === '-30,19,0,0' && eq(B.mpow(N, 3), B.mcomb(N, [-30, 19])));
})();
(function () {
  var bad = 0, cases = 0;
  for (var p = -3; p <= 3; p++) for (var q = -3; q <= 3; q++) for (var r = -3; r <= 3; r++) for (var s = -3; s <= 3; s++) {
    var X = [[p, q], [r, s]];
    for (var k = 2; k <= 8; k++) {
      var coef = [0, 0, 0, 0, 0, 0, 0, 0, 0], f;
      coef[k] = 1;
      while ((f = B.foldOnce(X, coef))) { coef = f.coef; if (!eq(B.mcomb(X, coef), B.mpow(X, k))) bad++; }
      if (coef.slice(2).some(function (c) { return c !== 0; })) bad++;
      cases++;
    }
  }
  check('every fold keeps the value, all 2x2 tables with entries -3..3, powers 2..8', bad === 0, cases + ' cases');
})();

console.log('== sb-5. The catch, and the slot');
var shortest = all.filter(function (w) { return B.count(T1, w) !== 1; })[0];
check('shortest word that changes the count is ba, and it lowers it from 1 to 0', shortest === 'ba' && B.count(T1, 'ba') === 0);
check('no word of length 1 changes the count', B.count(T1, 'a') === 1 && B.count(T1, 'b') === 1);
check('ba is the only word of length 2 that changes it', ['aa', 'ab', 'bb'].every(function (w) { return B.count(T1, w) === 1; }));
var imb = B.pushWord(T1.start, 'ba', T1).map(function (v, i) { return v - T1.start[i]; });
check('surplus and deficit after ba: (+1, -1, 0, 0)', imb.join(',') === '1,-1,0,0');
[[2], [0], [1], [0, 1], [1, 2], [0, 2]].forEach(function (S) {
  var base = B.count(T1, '', S), ch3 = ['ba', 'baa', 'baaa'].map(function (w) { return B.count(T1, w, S) - base; });
  check('S = {' + S.join(',') + '}: changes for slot empty, a, aa are ' + ch3.join(', ') + ' and add up to 0', ch3[0] + ch3[1] + ch3[2] === 0 && base === S.length);
});
check('S = {2}: the three changes are -1, +1, 0',
  ['ba', 'baa', 'baaa'].map(function (w) { return B.count(T1, w) - 1; }).join(',') === '-1,1,0');

console.log(failures ? '\n' + failures + ' CHECK(S) FAILED' : '\nall checks passed');
process.exit(failures ? 1 : 0);
