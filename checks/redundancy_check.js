/* Which machines of the book are the same machine under another name?
 * Compares all 32 puzzles and the figure machines listed below, up to renaming states and letters.
 * Removed with the restructure (see attic/cut-2026-11-30): belt Figures P.1 to P.3, corridor Figure P.5, the ring with a side
 * room (Figure 5.1, now puzzle 11 itself), the map of pairs (Figure 5.8) and the Kick line (Figure 6.3).
 * Run: node explainer/checks/redundancy_check.js */
'use strict';
const D = require('../site/js/puzzles-data.js');
const cerny = n => [Array.from({ length: n }, (_, i) => (i + 1) % n), Array.from({ length: n }, (_, i) => i === n - 1 ? 0 : i)];
const items = D.map((p, i) => ({ name: 'puzzle ' + (i + 1) + ' ' + p.id + ' (' + p.stage + ')', maps: p.moves.map(m => m.map) }));
/* figure machines, with the numbers they have after the restructure of 2026-11-30 */
[['belt: Figure P.1 (dots and arrows) and Figure 1.1 (the puzzle itself is embedded in P.2)', [[1, 2, 3, 0], [0, 2, 2, 2]]],
 ['one-rail gate, P.2 exercise 2', [[1, 2, 3, 0], [0, 1, 2, 2]]],
 ['round building, 4 rooms: Figures 1.4, 1.5, 1.6, 2.1, 2.3, 2.4, 2.6, 3.2, D.1', cerny(4)],
 ['round building, 5 rooms: Figures 2.7, 3.2', cerny(5)],
 ['six rooms, chute from 5: Figure D.2 left', cerny(6)],
 ['slower side room, 2.1 exercise 3', [[1, 2, 0, 0], [0, 3, 1, 2]]],
 ['Figure 3.1 start table', [[1, 2, 0], [0, 0, 2]]],
 ['Figure 1.2 task (a resets, b cycles)', [[0, 0, 0], [1, 2, 0]]],
].forEach(x => items.push({ name: x[0], maps: x[1] }));
function perms(n) { const out = []; (function go(a, rest) { if (!rest.length) return out.push(a); rest.forEach((x, i) => go(a.concat(x), rest.filter((_, j) => j !== i))); })([], Array.from({ length: n }, (_, i) => i)); return out; }
const cache = {};
function same(A, B) {
  const n = A[0].length; if (B[0].length !== n || A.length !== B.length) return false;
  const key = m => JSON.stringify(m.map(x => x.join()).sort());
  const target = key(B);
  for (const s of (cache[n] = cache[n] || perms(n))) {
    const conj = A.map(m => { const r = []; for (let i = 0; i < n; i++) r[s[i]] = s[m[i]]; return r; });
    if (key(conj) === target) return true;
  }
  return false;
}
const seen = new Set();
items.forEach((a, i) => {
  if (seen.has(i)) return;
  const group = [a.name];
  for (let j = i + 1; j < items.length; j++) if (!seen.has(j) && same(a.maps, items[j].maps)) { group.push(items[j].name); seen.add(j); }
  if (group.length > 1) console.log('SAME MACHINE:\n  ' + group.join('\n  '));
});
