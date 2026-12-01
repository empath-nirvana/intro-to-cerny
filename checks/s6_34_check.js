/* Checks of every number quoted in sections 6.3 and 6.4 (site/chapters/06-cerny.html).
 * Run:  node s6_34_check.js > s6_34_check.out
 * Searches are exhaustive only in the ranges printed. A search result is a statement
 * about that range and nothing more. */
'use strict';
const assert = require('assert');
const img = (S, f) => { let T = 0; for (let i = 0; i < f.length; i++) if (S >> i & 1) T |= 1 << f[i]; return T; };
const pop = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
const say = (...x) => console.log(...x);
function bfs(L, S, goal) {               // shortest word from set S to a set satisfying goal; null if none
  const keys = Object.keys(L); const seen = new Map([[S, '']]); const q = [S];
  for (let h = 0; h < q.length; h++) {
    const X = q[h]; if (goal(X)) return seen.get(X);
    for (const k of keys) { const T = img(X, L[k]); if (!seen.has(T)) { seen.set(T, seen.get(X) + k); q.push(T); } }
  }
  return null;
}
const rt = (L, n) => bfs(L, (1 << n) - 1, X => pop(X) === 1);
const tri = (j) => j * (j - 1) / 2;

say('== 6.3 the three guarantees and the conjectured value');
for (const n of [3, 4, 5, 10, 100]) {
  const c = (n - 1) ** 2, p = (n ** 3 - n) / 6, pp = n * (n - 1) ** 2 / 2;
  say('  n =', n, ' (n-1)^2 =', c, ' (n^3-n)/6 =', p, ' n(n-1)^2/2 =', pp, ' 2^n-n-1 =', n <= 50 ? 2 ** n - n - 1 : '2^100-101 = ' + (2n ** 100n - 101n).toString() + ' (' + (2n ** 100n - 101n).toString().length + ' digits)', ' ratio p/c =', (p / c).toFixed(3));
}
assert.strictEqual((100 ** 3 - 100) / 6, 166650); assert.strictEqual(99 ** 2, 9801);
say('  n = 100: 166650 / 9801 =', (166650 / 9801).toFixed(3), '(text: "about 17 times")');
{ let first = null; for (let n = 2; n <= 60 && first == null; n++) if ((n ** 3 - n) / 6 > 2 * (n - 1) ** 2) first = n;
  say('  first n with (n^3-n)/6 more than twice (n-1)^2:', first, ';  n = 10:', 165, 'against', 81, ';  ratio at n = 30:', ((30 ** 3 - 30) / 6 / 29 ** 2).toFixed(2));
  assert.strictEqual(first, 10); }
for (const n of [2, 3]) assert.strictEqual((n ** 3 - n) / 6, (n - 1) ** 2);
for (let n = 4; n <= 200; n++) assert.ok((n ** 3 - n) / 6 > (n - 1) ** 2);
say('  the two agree for n = 2, 3 and (n^3-n)/6 is larger for 4 <= n <= 200');
for (let n = 2; n <= 200; n++) assert.ok((n ** 3 - n) / 6 - (n - 1) ** 2 === (n - 1) * (n - 2) * (n - 3) / 6);
say('  difference = (n-1)(n-2)(n-3)/6 for 2 <= n <= 200');

say('== 6.3 the sum of round prices 1 + 3 + 6 + ... + n(n-1)/2');
for (let n = 2; n <= 200; n++) { let s = 0; for (let j = 2; j <= n; j++) s += tri(j); assert.strictEqual(s, (n ** 3 - n) / 6); }
say('  sum_{j=2..n} j(j-1)/2 = (n^3-n)/6 for 2 <= n <= 200;  n = 4: 1 + 3 + 6 =', 1 + 3 + 6, ';  n = 5: 1 + 3 + 6 + 10 =', 20);
say('  price list for n = 5, tokens left k = 5,4,3,2:', [5, 4, 3, 2].map(k => tri(5 - k + 2)).join(', '));
{ // sanity check of the round price (a published theorem of Pin and Frankl; this is only a spot check):
  // in a synchronizing automaton with n states, every set of k >= 2 states is sent to a smaller set by a word of length <= (n-k+2)(n-k+1)/2
  for (const n of [3, 4]) {
    let autos = 0, worstSlack = Infinity; const cells = 2 * n, total = n ** cells;
    for (let code = 0; code < total; code++) {
      let c = code; const L = { a: [], b: [] };
      for (let i = 0; i < n; i++) { L.a.push(c % n); c = Math.floor(c / n); } for (let i = 0; i < n; i++) { L.b.push(c % n); c = Math.floor(c / n); }
      if (rt(L, n) == null) continue; autos++;
      for (let S = 1; S < (1 << n); S++) { const k = pop(S); if (k < 2) continue;
        const w = bfs(L, S, X => pop(X) < k); assert.ok(w != null && w.length <= tri(n - k + 2)); worstSlack = Math.min(worstSlack, tri(n - k + 2) - w.length); }
    }
    say('  round price holds for all', autos, 'synchronizing two-letter automata with', n, 'states and all their sets of size >= 2; smallest slack', worstSlack);
  }
}

say('== 6.3 the constants in the history note');
{ const shitov = 7 / 48 + 15625 / 798768, szy = 85059 / 511104;
  say('  1/6 =', (1 / 6).toFixed(4), ' Szykula 85059/511104 =', szy.toFixed(4), ' Shitov 7/48 + 15625/798768 =', shitov.toFixed(4));
  assert.ok(shitov < szy && szy < 1 / 6); assert.strictEqual(shitov.toFixed(4), '0.1654'); assert.strictEqual((1 / 6).toFixed(4), '0.1667');
  say('  n = 100: n^3/6 =', Math.round(1e6 / 6), ' 0.1654 n^3 =', Math.round(0.1654 * 1e6)); }

say('== 6.3 ring-letter figure (one letter walks round all the states)');
{ const n = 5, a = [1, 2, 3, 4, 0]; let hist = {}, max = 0, sync = 0;
  for (let code = 0; code < n ** n; code++) { let c = code; const b = []; for (let i = 0; i < n; i++) { b.push(c % n); c = Math.floor(c / n); }
    const w = rt({ a, b }, n); if (w == null) continue; sync++; hist[w.length] = (hist[w.length] || 0) + 1; max = Math.max(max, w.length); }
  say('  n = 5, a = walk round the ring, all', n ** n, 'choices of b:', sync, 'synchronizing; largest reset threshold', max, '; how many reach each length:', JSON.stringify(hist));
  assert.strictEqual(max, 16);
  const slow = []; for (let code = 0; code < n ** n; code++) { let c = code; const b = []; for (let i = 0; i < n; i++) { b.push(c % n); c = Math.floor(c / n); } const w = rt({ a, b }, n); if (w && w.length === 16) slow.push(b); }
  const turned = []; for (let r = 0; r < n; r++) turned.push(JSON.stringify([...Array(n).keys()].map(i => i === (4 + r) % n ? r : i)));
  assert.deepStrictEqual(slow.map(b => JSON.stringify(b)).sort(), turned.slice().sort());
  say('  the 5 choices of b with rt = 16 are exactly: one chute from room r+4 to room r (mod 5), r = 0..4:', slow.map(b => JSON.stringify(b)).join(' '));
  let bij = 0, bijSync = 0; for (let code = 0; code < n ** n; code++) { let c = code; const b = []; for (let i = 0; i < n; i++) { b.push(c % n); c = Math.floor(c / n); } if (new Set(b).size === n) { bij++; if (rt({ a, b }, n)) bijSync++; } }
  say('  b a bijection:', bij, 'choices, of which synchronizing:', bijSync, '; 3125 - 3005 =', 3125 - 3005);
  const fig = { a, b: [0, 3, 2, 3, 1] }; const w = rt(fig, 5); say('  figure: b =', JSON.stringify(fig.b), ' rt =', w.length, w);
}

say('== 6.4 the two machines of the opening figure');
{ const side = { a: [1, 2, 0, 0], b: [3, 1, 2, 3] }; const w = rt(side, 4);
  say('  ring with a side room: rt =', w.length, w, '; Q.a =', img(15, side.a).toString(2), '(states 0,1,2); a on the ring:', side.a.slice(0, 3).join(','), '; (n-1)^2 =', 9);
  assert.strictEqual(w.length, 4); assert.strictEqual(img(15, side.a), 7);
  const slow = { a: [1, 2, 0, 0], b: [0, 3, 1, 2] }; say('  slower side room: rt =', rt(slow, 4).length);
  const two = { a: [1, 2, 0, 4, 0, 6, 5] }; let S = 127; for (let i = 0; i < 7; i++) S = img(S, two.a);
  say('  seven states, one button (Figure 4.2): states left on loops', pop(S), '; two separate loops, a cannot carry state 0 to state 5');
  for (let n = 3; n <= 7; n++) { const L = { a: [...Array(n).keys()].map(i => (i + 1) % n), b: [...Array(n).keys()].map(i => i === n - 1 ? 0 : i) }; assert.strictEqual(rt(L, n).length, (n - 1) ** 2); }
  say('  C_n needs exactly (n-1)^2 letters for 3 <= n <= 7 (search)');
  const t5 = { a: [1, 2, 0, 4, 0], b: [4, 0, 3, 2, 1] }; const w5 = rt(t5, 5); let Q = 31; const ch = []; for (let i = 0; i < 2; i++) { Q = img(Q, t5.a); ch.push(pop(Q)); }
  say('  exercise machine (ring 0,1,2; corridor 3 -> 4 -> 0): rt =', w5.length, w5, '; tokens after a, aa:', ch.join(', '), '; (n-1)^2 =', 16);
}
say('all assertions passed');
