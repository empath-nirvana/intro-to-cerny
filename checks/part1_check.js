/* Checks of every number quoted in chapters 0 to 6 of the book (site/chapters/00..06).
 * Run:  node part1_check.js > part1_check.out
 * The searches here are written independently of the site code; the last block
 * compares them with the functions the figures use (site/js/automata.js).
 * A search result is a statement about the stated range only. */
'use strict';
const assert = require('assert');
const A = require('../site/js/automata.js');

const img = (S, f) => { let T = 0; for (let i = 0; i < f.length; i++) if (S >> i & 1) T |= 1 << f[i]; return T; };
const pop = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
const setStr = (m) => '{' + [...Array(16).keys()].filter(i => m >> i & 1).join(',') + '}';
const act = (q, w, L) => { for (const c of w) q = L[c][q]; return q; };
const imgW = (S, w, L) => { for (const c of w) S = img(S, L[c]); return S; };

/* shortest word from set S to a singleton; null if none */
function rt(L, n, S) {
  const keys = Object.keys(L); if (S == null) S = (1 << n) - 1;
  const seen = new Map([[S, '']]); const q = [S];
  for (let h = 0; h < q.length; h++) {
    const X = q[h]; if (pop(X) === 1) return seen.get(X);
    for (const k of keys) { const T = img(X, L[k]); if (!seen.has(T)) { seen.set(T, seen.get(X) + k); q.push(T); } }
  }
  return null;
}
const cerny = (n) => ({ a: [...Array(n).keys()].map(i => (i + 1) % n), b: [...Array(n).keys()].map(i => i === n - 1 ? 0 : i) });
const say = (...x) => console.log(...x);

say('== Prologue');
{
  const L = { t: [1, 2, 3, 0], g: [0, 2, 2, 2] };
  say('gate/turn: rt =', rt(L, 4).length, rt(L, 4));
  for (const w of ['gg', 'gt', 'tg', 'tt']) say('  after', w, 'remain', pop(imgW(15, w, L)));
  const L1 = { t: [1, 2, 3, 0], g: [0, 1, 2, 2] };      // one rail: only the peg pointing up (state 3) is dragged to the back (state 2)
  say('one-rail gate: rt =', rt(L1, 4).length, rt(L1, 4));
  const kick = { t: [1, 2, 3, 0], g: [0, 1, 2, 0] };
  say('kick (= C_4): rt =', rt(kick, 4).length, rt(kick, 4));
  for (let n = 2; n <= 8; n++) {
    const C = { e: [...Array(n).keys()].map(i => Math.min(i + 1, n - 1)), w: [...Array(n).keys()].map(i => Math.max(i - 1, 0)) };
    const w = rt(C, n); assert.strictEqual(w.length, n - 1);
    if (n === 4) {
      const all3 = []; for (const x of 'ew') for (const y of 'ew') for (const z of 'ew') if (pop(imgW(15, x + y + z, C)) === 1) all3.push(x + y + z);
      say('corridor n=4: rt', w.length, 'reset words of length 3:', all3.join(' '));
    }
  }
  say('corridor with n rooms: rt = n-1 checked for n = 2..8');
}

say('== Chapter 1: counting tables');
say('2 states 2 letters:', 2 ** 4, ' 3 states 2 letters:', 3 ** 6, ' 4 states 2 letters:', 4 ** 8);
say('partial 3-state table with 2 empty cells: fillings', 3 ** 2);
{
  const T = { c: [1, 1], p: [0, 0] };
  say('turnstile L.cppccp =', 'LU'[act(0, 'cppccp', T)]);
}

say('== Chapter 2: words in C_4');
{
  const C4 = cerny(4);
  for (let q = 0; q < 4; q++) say('  state', q, ': q.ab =', act(q, 'ab', C4), ' q.ba =', act(q, 'ba', C4));
  // shortest word 2 -> 0
  let best = null; const q = [[2, '']]; const seen = new Set([2]);
  for (let h = 0; h < q.length && !best; h++) for (const k of 'ab') { const t = C4[k][q[h][0]]; if (t === 0 && !best) best = q[h][1] + k; if (!seen.has(t)) { seen.add(t); q.push([t, q[h][1] + k]); } }
  say('  shortest word from 2 to 0:', best, ' 2.aa =', act(2, 'aa', C4), ' 2.ab =', act(2, 'ab', C4));
  say('  1.aab =', act(1, 'aab', C4), ' 2.aab =', act(2, 'aab', C4), ' Q.aab =', setStr(imgW(15, 'aab', C4)));
  say('  Q.b =', setStr(imgW(15, 'b', C4)), ' Q.baaa =', setStr(imgW(15, 'baaa', C4)), ' Q.baaab =', setStr(imgW(15, 'baaab', C4)));
  say('  words of length 3 over 2 letters:', 2 ** 3, ' length 4:', 2 ** 4, ' length 5:', 2 ** 5);
  let S = 15; const sizes = [4], sets = [setStr(15)];
  for (const c of 'baaabaaab') { S = img(S, C4[c]); sizes.push(pop(S)); sets.push(setStr(S)); }
  say('  along baaabaaab:', sets.join(' '), ' sizes', sizes.join(','));
}

say('== Chapter 3: machines that accept');
{
  const run = (M, w) => { const path = [M.start]; let q = M.start; for (const c of w) { q = M.L[c][q]; path.push(q); if (q == null) break; } return path; };
  const acc = (M, w) => { const p = run(M, w); const q = p[p.length - 1]; return q != null && M.acc.includes(q); };
  const endsab = { L: { a: [1, 1, 1], b: [0, 2, 0] }, start: 0, acc: [2] };
  for (const w of ['ab', 'abb', 'aab', 'bbab', '', 'abab', 'aba']) say('  ends-in-ab', JSON.stringify(w), run(endsab, w).join(''), acc(endsab, w));
  const words = (k) => k === 0 ? [''] : words(k - 1).flatMap(w => ['a', 'b'].map(c => w + c));
  for (let k = 0; k <= 8; k++) for (const w of words(k)) assert.strictEqual(acc(endsab, w), w.endsWith('ab'));
  const aa = { L: { a: [1, 2, 2], b: [0, 0, 2] }, start: 0, acc: [2] };
  for (let k = 0; k <= 8; k++) for (const w of words(k)) assert.strictEqual(acc(aa, w), w.includes('aa'));
  say('  ends-in-ab and contains-aa machines agree with their rules on all words of length <= 8');
  const par = { L: { 0: [0, 1], 1: [1, 0] }, start: 0, acc: [0] };
  const d3 = { L: { 0: [0, 2, 1], 1: [1, 0, 2] }, start: 0, acc: [0] };
  say('  binary 110:', run(d3, '110').join(','), acc(d3, '110'), ' 101:', run(d3, '101').join(','), acc(d3, '101'));
  for (let m = 0; m < 512; m++) { const w = m.toString(2); assert.strictEqual(acc(d3, w), m % 3 === 0); assert.strictEqual(acc(par, w), (w.split('1').length - 1) % 2 === 0); }
  say('  divisible-by-3 and parity machines checked on 0..511');
  say('  ends-in-ab as an automaton: rt =', JSON.stringify(rt(endsab.L, 3)), ' parity: rt =', rt(par.L, 2));
  const nobb = { L: { a: [0, 0, 2], b: [1, 2, 2] } };
  say('  completed no-bb machine: rt =', rt(nobb.L, 3), ' Q.bb =', setStr(imgW(7, 'bb', nobb.L)));
  // the NFA "second letter from the end is a"
  const nfa = (k) => { const a = [[0, 1]], b = [[0]]; for (let i = 1; i < k; i++) { a.push([i + 1]); b.push([i + 1]); } a.push([]); b.push([]); return { a, b }; };
  const stepN = (N, S, c) => { let T = 0; N[c].forEach((ts, i) => { if (S >> i & 1) ts.forEach(j => T |= 1 << j); }); return T; };
  for (const k of [2, 3, 4]) {
    const N = nfa(k); const seen = new Set([1]); const q = [1];
    for (let h = 0; h < q.length; h++) for (const c of 'ab') { const T = stepN(N, q[h], c); if (!seen.has(T)) { seen.add(T); q.push(T); } }
    say('  NFA "letter number', k, 'from the end is a":', k + 1, 'states; reachable token patterns:', seen.size, k === 2 ? [...seen].map(setStr).join(' ') : '');
    for (let len = 0; len <= 8; len++) for (const w of words(len)) { let S = 1; for (const c of w) S = stepN(N, S, c); assert.strictEqual((S >> k & 1) === 1, w.length >= k && w[w.length - k] === 'a'); }
  }
  const N2 = nfa(2);
  for (const w of ['baab', 'abb', 'aba', 'bab']) { let S = 1; const tr = [setStr(1)]; for (const c of w) { S = stepN(N2, S, c); tr.push(setStr(S)); } say('   ', w, tr.join(' '), (S >> 2 & 1) ? 'accepted' : 'rejected'); }
  const four = {}; for (const w of ['aa', 'ab', 'ba', 'bb']) { let S = 1; for (const c of w) S = stepN(N2, S, c); four[w] = setStr(S); }
  say('  after aa, ab, ba, bb:', JSON.stringify(four));
}

say('== Chapter 4.1: runs eventually cycle');
{
  for (let n = 1; n <= 6; n++) {
    let maxJ = 0, maxTail = 0, maxDrops = 0, bad = 0;
    const f = Array(n).fill(0);
    const total = n ** n;
    for (let code = 0; code < total; code++) {
      let c = code; for (let i = 0; i < n; i++) { f[i] = c % n; c = Math.floor(c / n); }
      for (let q0 = 0; q0 < n; q0++) {
        const seen = new Map(); let q = q0, j = 0;
        while (!seen.has(q)) { seen.set(q, j++); q = f[q]; }
        maxJ = Math.max(maxJ, j); maxTail = Math.max(maxTail, seen.get(q));
      }
      // chain Q, Q.a, Q.a^2, ...
      let S = (1 << n) - 1, drops = 0, stalled = false;
      for (let i = 0; i < 2 * n; i++) { const T = img(S, f); if (T === S) stalled = true; else { if (stalled) bad++; drops++; } S = T; }
      let cyc = 0; for (let q0 = 0; q0 < n; q0++) { let q = q0; for (let i = 0; i < n; i++) q = f[q]; let p = f[q], on = false; let r = q0; for (let i = 0; i <= n; i++) { /* is q0 on a cycle? */ } let x = f[q0]; for (let i = 0; i < n && x !== q0; i++) x = f[x]; if (x === q0) cyc++; }
      assert.strictEqual(pop(S), cyc);                     // the stable set is exactly the set of states on loops
      assert.ok(drops <= n - cyc);                          // strict drops are at most n - m
      assert.strictEqual(pop(imgW((1 << n) - 1, 'a'.repeat(Math.max(n - 1, 0)), { a: f })), cyc); // n-1 presses are enough
      maxDrops = Math.max(maxDrops, drops);
    }
    assert.strictEqual(bad, 0);
    say('  n =', n, ': all', total, 'maps. latest first repeat: press', maxJ, '; longest run-up:', maxTail, '; most strict drops of Q.a^i:', maxDrops);
  }
  const T5a = [1, 2, 0, 4, 0]; let q = 3; const run = [3]; for (let i = 0; i < 6; i++) { q = T5a[q]; run.push(q); }
  say('  T5, a-run from 3:', run.join(','));
  const T1a = [1, 2, 0, 0]; say('  T1: Q.a =', setStr(img(15, T1a)), ' Q.aa =', setStr(img(img(15, T1a), T1a)));
  const seven = [1, 2, 0, 4, 0, 6, 5]; let S = 127; const ch = [setStr(S)]; for (let i = 0; i < 4; i++) { S = img(S, seven); ch.push(setStr(S)); }
  say('  seven-state example', JSON.stringify(seven), ':', ch.join(' '));
  // a permutation: some positive power is the identity
  const perm = [1, 2, 0, 4, 3]; let g = perm.slice(), k = 1; while (g.some((x, i) => x !== i)) { g = g.map(x => perm[x]); k++; }
  say('  permutation', JSON.stringify(perm), 'returns to the identity after', k, 'presses');
}

say('== Chapter 4.2: product');
{
  const par = { L: { a: [1, 0], b: [0, 1] }, start: 0, acc: [0] };          // even number of a's
  const end = { L: { a: [1, 1, 1], b: [0, 2, 0] }, start: 0, acc: [2] };    // ends in ab
  const seen = new Map([['0,0', '']]); const q = [[0, 0]]; let first = null, firstOr = null;
  for (let h = 0; h < q.length; h++) {
    const [p, r] = q[h]; const w = seen.get(p + ',' + r);
    if (first == null && par.acc.includes(p) && end.acc.includes(r)) first = w;
    for (const c of 'ab') { const t = [par.L[c][p], end.L[c][r]]; if (!seen.has(t.join())) { seen.set(t.join(), w + c); q.push(t); } }
  }
  say('  even-number-of-a x ends-in-ab: cells', 2 * 3, 'reachable', seen.size, ' shortest word accepted by both:', first);
  say('  cells where both accept: 1 ; cells where at least one accepts:', [0, 1].flatMap(p => [0, 1, 2].map(r => (p === 0 || r === 2) ? 1 : 0)).reduce((x, y) => x + y));
  const words = (k) => k === 0 ? [''] : words(k - 1).flatMap(w => ['a', 'b'].map(c => w + c));
  say('  words of length 3 accepted by both:', words(3).filter(w => w.endsWith('ab') && (w.split('a').length - 1) % 2 === 0).join(' '),
    '; length <= 2:', [...words(0), ...words(1), ...words(2)].filter(w => w.endsWith('ab') && (w.split('a').length - 1) % 2 === 0).length);
  say('  order of visiting all six cells, one word:', (() => { // shortest word visiting all 6 cells
    const start = { p: 0, r: 0, v: 1, w: '' }; const key = s => s.p + ',' + s.r + ',' + s.v; const seenV = new Set([key(start)]); const qq = [start];
    for (let h = 0; h < qq.length; h++) { const s = qq[h]; if (s.v === 63) return s.w + ' (length ' + s.w.length + ')';
      for (const c of 'ab') { const p = par.L[c][s.p], r = end.L[c][s.r]; const t = { p, r, v: s.v | 1 << (p * 3 + r), w: s.w + c }; if (!seenV.has(key(t))) { seenV.add(key(t)); qq.push(t); } } }
  })());
}

say('== Chapter 5.1: reset words');
{
  const T1 = { a: [1, 2, 0, 0], b: [3, 1, 2, 3] }, T2 = { a: [1, 2, 0, 0], b: [0, 3, 1, 2] };
  say('  T1: rt', rt(T1, 4).length, rt(T1, 4), ' baba:', setStr(imgW(15, 'baba', T1)));
  say('  T2: rt', rt(T2, 4).length, rt(T2, 4), ' abbaabba:', setStr(imgW(15, 'abbaabba', T2)));
  const ex = { a: [1, 2, 0, 0], b: [0, 3, 2, 2] }; let S = 15; const tr = [setStr(S)]; for (const c of 'baaba') { S = img(S, ex[c]); tr.push(setStr(S)); }
  say('  exercise automaton: rt', rt(ex, 4).length, rt(ex, 4), ' baaba:', tr.join(' '));
  say('  no-chute building: rt', rt({ a: [1, 2, 3, 0], b: [2, 3, 0, 1] }, 4));
  let S1 = 15; const t1 = [setStr(15)]; for (const c of 'baba') { S1 = img(S1, T1[c]); t1.push(setStr(S1)); } say('  T1 along baba:', t1.join(' '));
}

say('== Chapter 5.2: the landscape of subsets');
{
  const C4 = cerny(4); const dist = new Map([[15, 0]]); const q = [15];
  for (let h = 0; h < q.length; h++) for (const k of 'ab') { const T = img(q[h], C4[k]); if (!dist.has(T)) { dist.set(T, dist.get(q[h]) + 1); q.push(T); } }
  const byStep = {}; for (const [S, d] of dist) (byStep[d] = byStep[d] || []).push(setStr(S));
  for (const d of Object.keys(byStep)) say('  step', d, ':', byStep[d].join(' '));
  say('  sets reachable from Q in C_4:', dist.size, 'of', 15, 'nonempty sets');
  say('  from {0,2}:', setStr(img(5, C4.a)), setStr(img(5, C4.b)), ' from {1,3}:', setStr(img(10, C4.a)), setStr(img(10, C4.b)));
  for (const n of [2, 3, 4, 5, 10, 20]) say('  n =', n, ': 2^n - n - 1 =', 2 ** n - n - 1, ' nonempty sets:', 2 ** n - 1);
  for (let n = 2; n <= 7; n++) assert.strictEqual(rt(cerny(n), n).length, (n - 1) ** 2);
  say('  rt(C_n) = (n-1)^2 for n = 2..7');
}

say('== Chapter 5.3 and 5.4: pairs');
const pairDist = (L, n) => { const out = {}; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const w = rt(L, n, 1 << i | 1 << j); out[i + '' + j] = w == null ? null : w; } return out; };
{
  const wings = { a: [1, 0, 3, 2], b: [0, 0, 2, 2] };
  say('  two wings', JSON.stringify(wings), 'pairs:', JSON.stringify(pairDist(wings, 4)), 'rt:', rt(wings, 4));
  for (let n = 3; n <= 7; n++) {
    const d = pairDist(cerny(n), n); const vals = Object.values(d).map(w => w.length); const mx = Math.max(...vals);
    say('  C_' + n + ': pair merge lengths', n <= 5 ? JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, w]) => [k, w.length]))) : '', ' longest', mx,
      'for', Object.keys(d).filter(k => d[k].length === mx).join(' '), '; n(n-1)/2 =', n * (n - 1) / 2);
  }
  const d4 = pairDist(cerny(4), 4); say('  C_4 pair words:', JSON.stringify(d4));
  { const C4 = cerny(4); let S = 5; const tr = [setStr(S)]; for (const c of d4['02']) { S = img(S, C4[c]); tr.push(setStr(S)); } say('  C_4 pair {0,2} path:', tr.join(' ')); }
  // exhaustive: all 2-letter automata with n <= 5 states: longest shortest-merge of a mergeable pair
  for (let n = 2; n <= 5; n++) {
    let worst = 0, count = 0, example = null; const total = n ** (2 * n); const a = Array(n), b = Array(n);
    const np = n * n; const dist = new Int16Array(np);
    for (let code = 0; code < total; code++) {
      let c = code; for (let i = 0; i < n; i++) { a[i] = c % n; c = Math.floor(c / n); } for (let i = 0; i < n; i++) { b[i] = c % n; c = Math.floor(c / n); }
      // backward closure by rounds on ordered pairs (p<q)
      dist.fill(-1); let changed = true, round = 0, localMax = 0;
      while (changed) {
        changed = false; round++;
        for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
          if (dist[p * n + q] >= 0) continue;
          for (const f of [a, b]) {
            const x = f[p], y = f[q];
            if (x === y ? round === 1 : (dist[Math.min(x, y) * n + Math.max(x, y)] === round - 1)) { dist[p * n + q] = round; changed = true; localMax = round; break; }
          }
        }
      }
      if (localMax > worst) { worst = localMax; count = 1; example = { a: a.slice(), b: b.slice() }; } else if (localMax === worst) count++;
    }
    say('  all', total, '2-letter automata with', n, 'states: longest merge of a mergeable pair =', worst, '; n(n-1)/2 =', n * (n - 1) / 2, '; automata reaching it:', count, 'e.g.', JSON.stringify(example));
    assert.ok(worst <= n * (n - 1) / 2);
  }
  for (const n of [3, 4, 5, 10, 20, 100]) say('  n =', n, ': pairs', n * (n - 1) / 2, ' greedy bound n(n-1)^2/2 =', n * (n - 1) ** 2 / 2, ' (n^3-n)/6 =', (n ** 3 - n) / 6, ' (n-1)^2 =', (n - 1) ** 2, ' 2^n-n-1 =', n <= 50 ? 2 ** n - n - 1 : (2 ** n).toExponential(3));
  say('  2^20 =', 2 ** 20, ' 2^100 =', (2 ** 100).toExponential(3), ' digits:', (2n ** 100n).toString().length);
}

say('== Chapter 5.4: pair by pair (greedy), with the rule the figure uses');
{
  const list = { C4: cerny(4), C5: cerny(5), T1: { a: [1, 2, 0, 0], b: [3, 1, 2, 3] }, T2: { a: [1, 2, 0, 0], b: [0, 3, 1, 2] }, wings: { a: [1, 0, 3, 2], b: [0, 0, 2, 2] } };
  for (const [name, L] of Object.entries(list)) {
    const n = L.a.length; const g = A.greedyReset(L, n); const best = rt(L, n);
    say('  ' + name + ': greedy', g.word == null ? 'fails' : g.word + ' (' + g.word.length + ') steps ' + g.steps.map(s => s.pair.join('') + ':' + s.word).join(' '), '; shortest', best == null ? 'none' : best.length);
    if (g.word != null) assert.strictEqual(pop(imgW((1 << n) - 1, g.word, L)), 1);
  }
}

say('== Chapter 5.5: colouring pairs round by round');
{
  const rounds = (L, n) => { const mark = {}; const out = []; for (;;) { const add = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (mark[i + '' + j]) continue;
      if (Object.values(L).some(f => f[i] === f[j] || mark[Math.min(f[i], f[j]) + '' + Math.max(f[i], f[j])])) add.push(i + '' + j); }
    if (!add.length) break; add.forEach(k => mark[k] = 1); out.push(add); } return out; };
  say('  C_4 rounds:', JSON.stringify(rounds(cerny(4), 4)));
  say('  T2 rounds:', JSON.stringify(rounds({ a: [1, 2, 0, 0], b: [0, 3, 1, 2] }, 4)));
  say('  two wings rounds:', JSON.stringify(rounds({ a: [1, 0, 3, 2], b: [0, 0, 2, 2] }, 4)));
  say('  six-state check machine:', JSON.stringify(rounds({ a: [1, 2, 3, 4, 5, 0], b: [0, 1, 2, 3, 4, 0] }, 6).map(r => r.length)), ' pairs', 15, ' nonempty sets', 63);
}

say('== Chapter 6.1: the slowest machines (exhaustive over all tables)');
function worst(n, k) {
  const total = n ** (n * k); const full = (1 << n) - 1; const size = 1 << n;
  const maps = []; for (let i = 0; i < k; i++) maps.push(new Uint8Array(n));
  const dist = new Int8Array(size), queue = new Int32Array(size);
  let best = -1, countBest = 0, sync = 0, example = null;
  const digits = new Uint8Array(n * k);
  for (let code = 0; code < total; code++) {
    for (let l = 0; l < k; l++) for (let i = 0; i < n; i++) maps[l][i] = digits[l * n + i];
    dist.fill(-1); dist[full] = 0; let head = 0, tail = 0, found = -1; queue[tail++] = full;
    while (head < tail && found < 0) {
      const S = queue[head++];
      for (let l = 0; l < k; l++) {
        let T = 0; const f = maps[l]; for (let i = 0; i < n; i++) if (S >> i & 1) T |= 1 << f[i];
        if (dist[T] < 0) { dist[T] = dist[S] + 1; if ((T & (T - 1)) === 0) { found = dist[T]; break; } queue[tail++] = T; }
      }
    }
    if (n === 1) found = 0;
    if (found >= 0) { sync++; if (found > best) { best = found; countBest = 1; example = maps.map(m => Array.from(m)); } else if (found === best) countBest++; }
    for (let d = 0; d < n * k; d++) { if (++digits[d] < n) break; digits[d] = 0; }
  }
  return { total, sync, best, countBest, example };
}
for (const [n, k] of [[2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [3, 3], [4, 3]]) {
  const r = worst(n, k);
  say('  n =', n, ',', k, 'letters:', r.total, 'tables,', r.sync, 'synchronizing; largest reset threshold', r.best, '= (n-1)^2 ?', r.best === (n - 1) ** 2, '; tables reaching it:', r.countBest, 'e.g.', JSON.stringify(r.example));
}

say('== Chapter 6.2 and 6.3');
for (let n = 3; n <= 7; n++) {
  const L = cerny(n); const w = ('b' + 'a'.repeat(n - 1)).repeat(n - 2) + 'b'; let S = (1 << n) - 1, pay = 0, setup = 0;
  for (const c of w) { const T = img(S, L[c]); if (pop(T) < pop(S)) pay++; else setup++; S = T; }
  assert.strictEqual(pop(S), 1); assert.strictEqual(w.length, (n - 1) ** 2); assert.strictEqual(rt(L, n).length, w.length);
  say('  C_' + n + ': word (b a^' + (n - 1) + ')^' + (n - 2) + ' b, length', w.length, ', payoff moves', pay, ', setup moves', setup, ', rt', rt(L, n).length);
}
for (const n of [2, 3, 4, 5, 10, 100]) say('  n =', n, ': (n-1)^2 =', (n - 1) ** 2, ' (n^3-n)/6 =', (n ** 3 - n) / 6, ' difference', (n ** 3 - n) / 6 - (n - 1) ** 2, '= (n-1)(n-2)(n-3)/6 =', (n - 1) * (n - 2) * (n - 3) / 6, ' 2^n-n-1 =', n <= 50 ? 2 ** n - n - 1 : '> 10^30');
{ let first = null; for (let n = 2; n <= 60 && first == null; n++) if ((n ** 3 - n) / 6 > 2 * (n - 1) ** 2) first = n; say('  first n with proved bound more than twice the conjectured one:', first, ' values', (first ** 3 - first) / 6, 2 * (first - 1) ** 2);
  let f3 = null; for (let n = 2; n <= 60 && f3 == null; n++) if ((n ** 3 - n) / 6 > 3 * (n - 1) ** 2) f3 = n; say('  first n with ratio above 3:', f3); say('  ratio at n = 30:', ((30 ** 3 - 30) / 6 / 29 ** 2).toFixed(2)); }

say('== Site functions agree with the independent search');
{
  let checked = 0;
  for (let t = 0; t < 4000; t++) {
    const n = 2 + (t % 5); const L = { a: [], b: [] };
    for (let i = 0; i < n; i++) { L.a.push(Math.floor(Math.random() * n)); L.b.push(Math.floor(Math.random() * n)); }
    const mine = rt(L, n), site = A.shortestReset(L, n);
    assert.strictEqual(mine == null ? null : mine.length, site.word == null ? null : site.word.length);
    if (site.word != null) assert.strictEqual(pop(imgW((1 << n) - 1, site.word, L)), 1);
    const g = A.greedyReset(L, n); assert.strictEqual(g.word == null, mine == null);       // the pair criterion, on this sample
    if (g.word != null) { assert.ok(g.word.length <= n * (n - 1) ** 2 / 2); assert.ok(g.word.length >= mine.length); }
    checked++;
  }
  say('  ' + checked + ' random 2-letter automata with 2..6 states: shortestReset agrees; greedy succeeds exactly when a reset word exists; greedy length within [rt, n(n-1)^2/2]');
  const ref = { letters: { a: [1, 1, 1], b: [0, 2, 0] }, start: 0, accept: [2] };
  say('  difference(ends-in-ab, itself) =', A.difference(ref, ref), ' ; against a wrong machine:', JSON.stringify(A.difference({ letters: { a: [1, 1, 1], b: [0, 2, 2] }, start: 0, accept: [2] }, ref)));
}
say('all assertions passed');

say('== Extra: sections 1.3, 3.3, 2.2, 2.1');
{
  const P = { a: [1, 2, null], b: [0, null, 0] };
  const stuck = []; const words = (k) => k === 0 ? [''] : words(k - 1).flatMap(w => ['a', 'b'].map(c => w + c));
  for (let k = 1; k <= 3; k++) for (const w of words(k)) { let q = 0; for (const c of w) { if (q != null) q = P[c][q]; } if (q == null) stuck.push(w); }
  say('  partial machine a=[1,2,-], b=[0,-,0] from state 0: stuck words of length <= 3:', stuck.join(' '));
  const Tm = { a: [1, 2, 3, 3], b: [0, 3, 0, 3] };
  say('  completed with a trap (state 3): rt', rt(Tm, 4).length, rt(Tm, 4));
  const C4 = cerny(4);
  say('  two-letter words sending 2 to 0 in C_4:', words(2).filter(w => act(2, w, C4) === 0).join(' '), '; aaaa is the identity:', [0, 1, 2, 3].every(q => act(q, 'aaaa', C4) === q));
  say('  words of length <= 3 over {a,b}:', 1 + 2 + 4 + 8, '; 3 letters, length 4:', 3 ** 4, '; maps of a 4-set:', 4 ** 4, '; bijections:', 24);
  say('  NFA exercise: a: 0->1, 1->{0,2}, 2->2. from 1 by aa: {1,2}; from 0 by aa: {0,2}');
  say('  baaab in C_4 sizes:', (() => { let S = 15; const z = [4]; for (const c of 'baaab') { S = img(S, C4[c]); z.push(pop(S)); } return z.join(','); })());
}

say('== Extra: chapter 4');
{
  const D = { a: [1, 3, 1, 3], b: [0, 2, 0, 2] }; const acc = [2, 3];
  const words = (k) => k === 0 ? [''] : words(k - 1).flatMap(w => ['a', 'b'].map(c => w + c));
  for (let len = 0; len <= 10; len++) for (const w of words(len)) assert.strictEqual(acc.includes(act(0, w, D)), w.length >= 2 && w[w.length - 2] === 'a');
  say('  4-state set machine (states 0, 01, 02, 012) accepts exactly "second letter from the end is a": all words of length <= 10; baab ends in state', ['0', '01', '02', '012'][act(0, 'baab', D)]);
  const T5a = [1, 2, 0, 4, 0]; let S = 31; const ch = []; for (let i = 0; i < 3; i++) { S = img(S, T5a); ch.push(setStr(S)); } say('  T5: Q.a, Q.aa, Q.aaa =', ch.join(' '));
  const perm = [1, 2, 0, 4, 3]; const pw = (k) => { let g = [0, 1, 2, 3, 4]; for (let i = 0; i < k; i++) g = g.map(x => perm[x]); return g; };
  say('  permutation [1,2,0,4,3]: a^6 =', JSON.stringify(pw(6)), ' a^5 then a =', JSON.stringify(pw(5).map(x => perm[x])), ' smaller powers equal to identity:', [1, 2, 3, 4, 5].filter(k => pw(k).every((x, i) => x === i)).length);
  const path = [1, 2, 3, 4, 4]; let P = 31, steps = 0; while (pop(P) > 1) { P = img(P, path); steps++; } say('  path 0>1>2>3>4>4: presses until one token:', steps);
  const C4 = cerny(4); say('  C_4 squared: off-diagonal cells sent to the diagonal by b:', [0, 1, 2, 3].flatMap(p => [0, 1, 2, 3].filter(q => q !== p && C4.b[p] === C4.b[q]).map(q => '(' + p + ',' + q + ')')).join(' '), '; by a:', [0, 1, 2, 3].flatMap(p => [0, 1, 2, 3].filter(q => q !== p && C4.a[p] === C4.a[q])).length);
  const par = { a: [1, 0], b: [0, 1] }; const seen = new Set(['0,0']); const q = [[0, 0]]; for (let h = 0; h < q.length; h++) for (const c of 'ab') { const t = [par[c][q[h][0]], par[c][q[h][1]]]; if (!seen.has(t.join())) { seen.add(t.join()); q.push(t); } }
  say('  parity machine times itself: reachable cells', seen.size, 'of 4;  2*3*4 =', 24, '; 2^10 =', 2 ** 10);
}

say('== Extra: chapter 5');
{
  const B = { a: [1, 2, 3, 4, 5, 0], b: [0, 1, 2, 0, 4, 5] };   // six rooms, chute from room 3
  const d = pairDist(B, 6); say('  six rooms, chute 3->0: rt', rt(B, 6), '; mergeable pairs:', Object.keys(d).filter(k => d[k] != null).map(k => k + ':' + d[k].length).join(' '), '; never:', Object.keys(d).filter(k => d[k] == null).length);
  const C6 = cerny(6); const d6 = pairDist(C6, 6); say('  C_6: all', Object.keys(d6).length, 'pairs mergeable:', Object.values(d6).every(w => w != null), '; rt', rt(C6, 6).length);
  const T1 = { a: [1, 2, 0, 0], b: [3, 1, 2, 3] }; let S = 15; const z = [4]; for (const c of 'baba') { S = img(S, T1[c]); z.push(pop(S)); } say('  T1 baba sizes', z.join(','));
  const C5 = cerny(5); let P = 5; const tr = [setStr(P)]; const w = pairDist(C5, 5)['02']; for (const c of w) { P = img(P, C5[c]); tr.push(setStr(P)); } say('  C_5 pair {0,2}:', w, tr.join(' '), 'distinct pairs:', new Set(tr.slice(0, -1)).size);
  const C4 = cerny(4); const dist = new Map([[15, 0]]); const q = [15]; for (let h = 0; h < q.length; h++) for (const k of 'ab') { const T = img(q[h], C4[k]); if (!dist.has(T)) { dist.set(T, dist.get(q[h]) + 1); q.push(T); } }
  say('  C_4 landscape: sets of size >= 2:', [...dist.keys()].filter(m => pop(m) >= 2).length, ' farthest set', setStr([...dist.entries()].sort((x, y) => y[1] - x[1])[0][0]), 'at', Math.max(...dist.values()));
  say('  naive round count bound for n=100, k=2: pairs^2 * k =', 4950 * 4950 * 2);
}
