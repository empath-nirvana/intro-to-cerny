/* Checks of the solver and the share code of the designer's workshop (site/js/workshop.js).
 *   node explainer/checks/workshop_check.js
 * 1. the round building with n = 3..10 rooms needs (n - 1)^2 moves, with 2 and with 3 buttons
 * 2. the solver agrees with an independent breadth-first search on 3000 random designs, and its word works
 * 3. no design with 3 rooms (2 buttons, all 729) or 4 rooms (2 buttons, all 65 536) beats the record line
 * 4. designs that cannot be solved are detected, each with a pair of rooms that never meets
 * 5. share codes: round trip on random designs; bad input is refused
 * 6. time of one exact search for n = 8..16 (the widget allows at most 10 rooms)
 * 7. the goal "get down to r rooms": agreement with a reference search; Kari's design needs 17 moves to get
 *    down to two rooms and 25 to reset; Kari-like designs are recognised and others are not; the report link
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

/* 7: the goal "get down to r rooms" */
function slowTo(d, r) {
  const start = [...Array(d.n).keys()], seen = new Set([start.join()]);
  let layer = [start], depth = 0;
  while (layer.length) {
    const next = [];
    for (const set of layer) {
      if (set.length <= r) return depth;
      for (const m of d.maps) {
        const img = [...new Set(set.map(i => m[i]))].sort((a, b) => a - b), key = img.join();
        if (!seen.has(key)) { seen.add(key); next.push(img); }
      }
    }
    layer = next; depth++;
  }
  return null;
}
const KARI = W.decode('6-120534-013225').design;
const to = (d, r) => W.solve(d, r).moves;
ok(to(KARI, 2) === 17 && run(KARI, W.solve(KARI, 2).word) === 2, 'Kari: 17 moves to get down to two rooms');
ok(W.solve(KARI).moves === 25 && to(KARI, 1) === 25, 'Kari: 25 moves to reset');
ok([5, 4, 3, 2, 1].map(r => to(KARI, r)).join() === '1,4,9,17,25', 'Kari: 1, 4, 9, 17, 25');
ok([5, 4, 3, 2, 1].map(r => to(W.round(6, 2), r)).join() === '1,4,7,12,25', 'round building, six rooms: 1, 4, 7, 12, 25');
ok(W.line(6, 2) === 16 && W.line(6) === 25 && W.line(10, 3) === 49, 'the line (n - r)^2');
ok(W.classify(KARI, 2) === 'kari' && W.classify(KARI, 1) === 'line' && W.classify(KARI, 3) === 'line', 'Kari: above the line only at two rooms');
ok(W.classify(W.round(6, 2), 2) === 'below' && W.classify(W.blank(6, 2), 2) === 'stuck', 'round building below the line; blank design stuck');
console.log('Kari: ' + [5, 4, 3, 2, 1].map(r => to(KARI, r)).join(', ') + ' moves to get down to 5, 4, 3, 2, 1 rooms; word for two rooms ' + W.solve(KARI, 2).word);

let agree = 0, above = 0;
for (let t = 0; t < 3000; t++) {
  const n = 3 + Math.floor(rng() * 8), k = 2 + Math.floor(rng() * 2), d = W.blank(n, k), r = 2 + Math.floor(rng() * (n - 2));
  for (let b = 0; b < k; b++) for (let i = 0; i < n; i++) d.maps[b][i] = Math.floor(rng() * n);
  const s = W.solve(d, r), ref = slowTo(d, r);
  ok(s.moves === ref, `down to ${r}: design ${W.encode(d)}: solver ${s.moves}, reference ${ref}`);
  if (s.moves != null) { ok(run(d, s.word) <= r && s.word.length === s.moves, `down to ${r}: bad word for ${W.encode(d)}`); if (s.moves > W.line(n, r)) above++; }
  else ok(s.least > r, `down to ${r}: least ${s.least} for ${W.encode(d)}`);
  agree++;
}
ok(above === 0, 'a random design above the line');
console.log(`get down to r rooms: ${agree} random designs agree with the reference search, ${above} above the line`);

/* every design with 4 rooms and 2 buttons, every goal: none above the line */
{
  const d = W.blank(4, 2); let worst = [0, 0, 0, 0];
  for (let c = 0; c < 65536; c++) {
    let x = c;
    for (let p = 0; p < 8; p++) { d.maps[p < 4 ? 0 : 1][p % 4] = x % 4; x = Math.floor(x / 4); }
    for (const r of [2, 3]) { const m = to(d, r); if (m != null && m > worst[r]) worst[r] = m; }
  }
  ok(worst[3] === 1 && worst[2] === 4, 'four rooms: the largest are 1 and 4');
  console.log(`all 65536 designs with 4 rooms and 2 buttons: at most ${worst[3]} move to lose one room, ${worst[2]} to lose two`);
}

/* Kari in disguise: every renaming of the rooms, both orders of the buttons */
function perms(n) { if (n === 0) return [[]]; const out = []; for (const p of perms(n - 1)) for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]); return out; }
const rename = (d, p) => ({ n: d.n, k: d.k, maps: d.maps.map(m => { const g = []; m.forEach((to, i) => { g[p[i]] = p[to]; }); return g; }) });
let disguises = 0;
for (const p of perms(6)) for (const swap of [false, true]) {
  const d = rename(KARI, p); if (swap) d.maps.reverse();
  if (W.kariLike(d) && (disguises % 37 !== 0 || W.classify(d, 2) === 'kari')) disguises++;
}
ok(disguises === 1440, 'all 1440 copies of Kari are recognised: ' + disguises);
/* Kari-like: more rooms that the buttons only shuffle, more buttons that act as A, as B, or stay put */
const padded = { n: 8, k: 2, maps: [[...KARI.maps[0], 7, 6], [...KARI.maps[1], 6, 7]] };
ok(to(padded, 4) === 17 && W.kariLike(padded) && W.classify(padded, 4) === 'kari', 'Kari with two more rooms: 17 to lose four, Kari-like');
ok(W.classify(rename(padded, [3, 7, 0, 5, 1, 6, 2, 4]), 4) === 'kari', 'the same, with the rooms renamed');
const three = { n: 6, k: 3, maps: [KARI.maps[0], KARI.maps[1], [0, 1, 2, 3, 4, 5]] };
const threeA = { n: 6, k: 3, maps: [KARI.maps[1], KARI.maps[0], KARI.maps[0]] };
ok(W.classify(three, 2) === 'kari' && W.classify(threeA, 2) === 'kari', 'Kari with a third button that stays put, or copies A');
const ten = { n: 10, k: 3, maps: [[...KARI.maps[0], 7, 8, 9, 6], [...KARI.maps[1], 6, 7, 8, 9], [0, 1, 2, 3, 4, 5, 7, 6, 9, 8]] };
const t0k = process.hrtime.bigint();
ok(to(ten, 6) === 17 && W.classify(ten, 6) === 'kari', 'Kari with four more rooms and three buttons');
const msKari = Number(process.hrtime.bigint() - t0k) / 1e6;
/* not Kari-like: one arrow of Kari changed; an extra room that leaks into the six; a button that is neither A nor B */
let near = 0, nearAbove = 0;
for (let b = 0; b < 2; b++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
  if (KARI.maps[b][i] === j) continue;
  const d = JSON.parse(JSON.stringify(KARI)); d.maps[b][i] = j;
  ok(!W.kariLike(d), 'one arrow changed, still Kari-like: ' + W.encode(d));
  near++;
  if (W.classify(d, 2) === 'new' || W.classify(d, 2) === 'kari') nearAbove++;
}
ok(nearAbove === 0, 'a neighbour of Kari above the line');
const leak = { n: 7, k: 2, maps: [[...KARI.maps[0], 6], [...KARI.maps[1], 0]] };
const odd = { n: 6, k: 3, maps: [KARI.maps[0], KARI.maps[1], [1, 0, 2, 3, 4, 5]] };
const merge = { n: 8, k: 2, maps: [[...KARI.maps[0], 7, 7], [...KARI.maps[1], 6, 7]] };
ok(!W.kariLike(leak) && !W.kariLike(odd) && !W.kariLike(merge) && !W.kariLike(W.round(6, 2)) && !W.kariLike(W.round(5, 2)), 'designs that are not Kari-like');
ok(['below', 'line', 'stuck'].includes(W.classify(leak, 3)) && ['below', 'line', 'stuck'].includes(W.classify(odd, 2)), 'they are not above the line');
/* the report path: a score above the line that is not Kari-like is "new", whatever the size */
ok(W.standing(17, 16, 4, false) === 'new' && W.standing(17, 16, 4, true) === 'kari', 'above the line, lost four: new unless Kari-like');
ok(W.standing(26, 25, 5, true) === 'new' && W.standing(10, 9, 3, true) === 'new' && W.standing(82, 81, 9, false) === 'new', 'above the line, not four rooms lost: always new');
ok(W.standing(16, 16, 4, false) === 'line' && W.standing(3, 16, 4, false) === 'below' && W.standing(null, 16, 4, false) === 'stuck', 'on, below, stuck');
{
  const fake = { n: 9, k: 3, maps: [[1, 2, 3, 4, 5, 6, 7, 8, 0], [0, 1, 2, 3, 4, 5, 6, 7, 0], [0, 0, 2, 3, 4, 5, 6, 7, 8]] };
  const u = new URL(W.reportUrl(fake, 3, 'abcab'));
  const body = u.searchParams.get('body'), title = u.searchParams.get('title');
  ok(u.origin + u.pathname === 'https://github.com/empath-nirvana/intro-to-cerny/issues/new', 'report link: address');
  ok([...u.searchParams.keys()].join() === 'title,body', 'report link: only a title and a body');
  ok(title === 'A design above the line: ' + W.encode(fake) + ' (down to 3 rooms)', 'report link: title ' + title);
  ok(body === ['Design code: ' + W.encode(fake), 'Rooms: 9', 'Buttons: 3', 'Goal: get down to 3 rooms', 'Line: 36', 'Moves the solver needs: 5', "The solver's word: ABCAB"].join('\n'), 'report link: body ' + JSON.stringify(body));
}
/* sizes in which computers have tried every design */
ok(W.checked({ n: 12, k: 2 }) && W.checked({ n: 8, k: 3 }) && !W.checked({ n: 9, k: 3 }) && !W.checked({ n: 10, k: 3 }), 'checked sizes, full reset');
ok(W.checked({ n: 10, k: 2 }, 2) && W.checked({ n: 8, k: 3 }, 4) && !W.checked({ n: 9, k: 3 }, 2) && !W.checked({ n: 10, k: 3 }, 5), 'checked sizes, down to r rooms');
console.log(`Kari-like: 1440 copies, 3 extensions recognised (10 rooms, 3 buttons: ${msKari.toFixed(1)} ms); ${near} neighbours and 5 other designs refused; report link ok`);
/* time of the search for the hardest goal on ten rooms */
{
  const d = W.round(10, 3), t0 = process.hrtime.bigint();
  for (let r = 1; r <= 9; r++) for (let i = 0; i < 20; i++) W.solve(d, r);
  console.log('get down to r rooms, ten rooms, three buttons: ' + (Number(process.hrtime.bigint() - t0) / 1e6 / 180).toFixed(2) + ' ms a search');
}

console.log(fails + ' failures');
process.exit(fails ? 1 : 0);
