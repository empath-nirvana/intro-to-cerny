/* Checks of the solver and the share code of the designer's workshop (site/js/workshop.js).
 *   node explainer/checks/workshop_check.js
 * 1. the round building with n = 3..10 rooms needs (n - 1)^2 moves, with 2 and with 3 buttons
 * 2. the solver agrees with an independent breadth-first search on 3000 random designs, and its word works
 * 3. no design with 3 rooms (2 buttons, all 729) or 4 rooms (2 buttons, all 65 536) beats the record line
 * 4. designs that cannot be solved are detected, each with a pair of rooms that never meets
 * 5. share codes: round trip on random designs; bad input is refused
 * 6. time of one exact search for n = 8..16 (the widget allows at most 10 rooms)
 * Exit code 1 if anything fails. */
'use strict';
const path = require('path');
const W = require(path.join(__dirname, '..', 'site', 'js', 'workshop.js'));
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL ' + msg); } };

/* a seeded generator, so that the run is repeatable */
let seed = 20261201;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* independent search: sets of rooms as sorted strings, no shared code */
function slow(d) {
  const start = [...Array(d.n).keys()];
  const seen = new Map([[start.join(), 0]]);
  let layer = [start], depth = 0;
  while (layer.length) {
    const next = [];
    for (const set of layer) {
      if (set.length === 1) return depth;
      for (const m of d.maps) {
        const img = [...new Set(set.map(i => m[i]))].sort((a, b) => a - b), key = img.join();
        if (!seen.has(key)) { seen.set(key, depth + 1); next.push(img); }
      }
    }
    layer = next; depth++;
  }
  return null;
}
function run(d, word) {
  let set = new Set([...Array(d.n).keys()]);
  for (const c of word) { const m = d.maps['abc'.indexOf(c)]; set = new Set([...set].map(i => m[i])); }
  return set.size;
}
function pairMeets(d, i, j) {
  const seen = new Set(), queue = [[i, j]];
  while (queue.length) {
    const [a, b] = queue.pop();
    if (a === b) return true;
    const key = Math.min(a, b) + ',' + Math.max(a, b);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const m of d.maps) queue.push([m[a], m[b]]);
  }
  return false;
}

/* 1 */
const got = [];
for (let n = 3; n <= 10; n++) for (const k of [2, 3]) {
  const d = W.round(n, k), s = W.solve(d);
  ok(s.moves === (n - 1) * (n - 1) && s.moves === W.line(n), `round building n=${n} k=${k}: ${s.moves}`);
  ok(run(d, s.word) === 1, `round building n=${n} k=${k}: the word does not reset`);
  if (k === 2) got.push(s.moves);
}
console.log('round building, 3 to 10 rooms: ' + got.join(', '));

/* 2 */
let solvable = 0, total = 0;
for (let t = 0; t < 3000; t++) {
  const n = 3 + Math.floor(rng() * 8), k = 2 + Math.floor(rng() * 2), d = W.blank(n, k);
  for (let b = 0; b < k; b++) for (let i = 0; i < n; i++) d.maps[b][i] = Math.floor(rng() * n);
  const s = W.solve(d), ref = slow(d);
  total++;
  ok(s.moves === ref, `random design ${W.encode(d)}: solver ${s.moves}, reference ${ref}`);
  if (s.moves != null) {
    solvable++;
    ok(run(d, s.word) === 1 && s.word.length === s.moves, `random design ${W.encode(d)}: bad word`);
    ok(s.moves <= W.line(n), `random design ${W.encode(d)} beats the line`);
  } else {
    ok(s.pair && !pairMeets(d, s.pair[0], s.pair[1]), `random design ${W.encode(d)}: bad pair`);
  }
}
console.log(`random designs: ${total} agree with the reference search (${solvable} solvable, ${total - solvable} not)`);

/* 3 */
for (const n of [3, 4]) {
  let max = 0, atMax = 0, can = 0, count = 0;
  const d = W.blank(n, 2), cells = 2 * n, tot = Math.pow(n, cells);
  for (let c = 0; c < tot; c++) {
    let x = c;
    for (let p = 0; p < cells; p++) { d.maps[p < n ? 0 : 1][p % n] = x % n; x = Math.floor(x / n); }
    const s = W.solve(d);
    count++;
    if (s.moves == null) continue;
    can++;
    if (s.moves > max) { max = s.moves; atMax = 0; }
    if (s.moves === max) atMax++;
  }
  ok(max === W.line(n), `all designs with ${n} rooms: largest ${max}`);
  console.log(`all ${count} designs with ${n} rooms and 2 buttons: ${can} solvable, largest ${max} (${atMax} designs)`);
  if (n === 3) ok(count === 729 && can === 549 && atMax === 24, 'the counts 729, 549, 24 of Section 3.1');
}

/* 4 */
const stuck = [
  ['all arrows stay put', W.blank(5, 2)],
  ['two buttons that only walk round', { n: 4, k: 2, maps: [[1, 2, 3, 0], [3, 0, 1, 2]] }],
  ['a swap and a turn', { n: 3, k: 2, maps: [[1, 0, 2], [1, 2, 0]] }],
  ['two halves that never mix', { n: 4, k: 3, maps: [[0, 0, 2, 2], [1, 1, 3, 3], [0, 1, 3, 2]] }],
  ['two traps', { n: 4, k: 2, maps: [[0, 0, 3, 3], [0, 1, 2, 3]] }]
];
for (const [name, d] of stuck) {
  const s = W.solve(d);
  ok(s.moves === null && slow(d) === null, name + ': should not be solvable');
  ok(s.pair && s.pair[0] !== s.pair[1] && !pairMeets(d, s.pair[0], s.pair[1]), name + ': the pair shown can meet');
}
console.log(`designs that cannot be solved: ${stuck.length} detected, each with a pair that never meets`);

/* 5 */
for (let t = 0; t < 2000; t++) {
  const n = 3 + Math.floor(rng() * 8), k = 2 + Math.floor(rng() * 2), d = W.random(n, k, rng);
  const code = W.encode(d), back = W.decode(code);
  ok(back.design && JSON.stringify(back.design) === JSON.stringify(d), 'round trip of ' + code);
  ok(code.length <= 2 + 1 + 3 * 11, 'code too long: ' + code);
}
ok(W.encode(W.round(4, 2)) === '4-1230-0120', 'code of the round building with 4 rooms');
ok(JSON.stringify(W.decode('  4 1230 0120 ').design) === JSON.stringify(W.round(4, 2)), 'spaces as separators');
ok(JSON.stringify(W.decode('4.1230.0120').design) === JSON.stringify(W.round(4, 2)), 'dots as separators');
const bad = [['', 'empty'], ['   ', 'empty'], [null, 'empty'], [42, 'empty'], ['hello', 'format'], ['4-1230', 'buttons'],
  ['4-1230-0120-0000-1111', 'buttons'], ['4-123-0120', 'length'], ['4-12300-0120', 'length'], ['4-1234-0120', 'digit'],
  ['2-10-00', 'rooms'], ['11-12345678900-12345678900', 'rooms'], ['4-12a0-0120', 'format'], ['4-1230-0120<script>', 'format'],
  ['-4-1230-0120', 'format'], ['4-1230-0120-', 'format'], ['9'.repeat(200), 'format'], ['4--1230--0120x', 'format'], ['٤-1230-0120', 'format']];
for (const [text, err] of bad) ok(W.decode(text).error === err, `bad code ${JSON.stringify(text)}: got ${JSON.stringify(W.decode(text))}`);
ok(W.decode('5-12340-01230', { min: 3, max: 3 }).error === 'rooms', 'a code outside the range of the widget');
ok(W.decode('4-1230-0120-0123', { buttons: [2] }).error === 'buttons', 'a code with a button count the widget does not allow');
console.log(`share codes: 2000 round trips, ${bad.length + 2} bad codes refused`);

/* 6 */
const A = require(path.join(__dirname, '..', 'site', 'js', 'automata.js'));
const times = [];
for (const n of [8, 10, 12, 14, 16]) {
  const L = A.cerny(n);
  A.shortestReset(L, n);
  const t0 = process.hrtime.bigint();
  const reps = n <= 10 ? 200 : 5;
  for (let r = 0; r < reps; r++) A.shortestReset(L, n);
  times.push(`n=${n}: ${(Number(process.hrtime.bigint() - t0) / 1e6 / reps).toFixed(2)} ms`);
}
console.log('one exact search on the round building (this machine): ' + times.join(', '));

console.log(fails + ' failures');
process.exit(fails ? 1 : 0);
