/* Numbers of Section 3.3 "What is known" (id s6-3; it was Section 6.3 before the restructure of 2026-11-30). Run: node explainer/checks/s6_3_rewrite_check.js
 * The ring search is exhaustive for 5 rooms only; the price list for every size is a published result, not checked here. */
'use strict';
const pairs = n => n * (n - 1) / 2;
console.log('states  price list added up  (n^3-n)/6  conjectured  difference  ratio');
for (const n of [2, 3, 4, 5, 6, 10, 100]) {
  let sum = 0; for (let k = 2; k <= n; k++) sum += pairs(k);
  const c = (n - 1) ** 2, g = (n ** 3 - n) / 6;
  console.log([n, sum, g, c, sum - c, (g / c).toFixed(2)].join('  '));
}
let never = true;
for (let n = 2; n <= 200; n++) { const g = (n ** 3 - n) / 6; if (2 ** n - n - 1 < g || n * (n - 1) ** 2 / 2 < g) never = false; }
console.log('the two counts of Chapter 2 (Sections 2.2 and 2.4) are never smaller than the price-list sum, 2 to 200 states: ' + never);
let first = 0; for (let n = 2; n <= 100 && !first; n++) if ((n ** 3 - n) / 6 > 2 * (n - 1) ** 2) first = n;
console.log('first size where the proved number is more than twice the conjectured one: ' + first);
console.log('one sixth = ' + (1 / 6).toFixed(4) + '; 0.16539 is ' + ((1 / 6 - 0.16539) / (1 / 6) * 100).toFixed(2) + '% smaller');
function rt(maps, n) {
  const full = (1 << n) - 1; const seen = new Set([full]); let layer = [full], d = 0;
  while (layer.length) { d++; const next = [];
    for (const m of layer) for (const mp of maps) { let o = 0; for (let i = 0; i < n; i++) if (m >> i & 1) o |= 1 << mp[i];
      if ((o & (o - 1)) === 0) return d; if (!seen.has(o)) { seen.add(o); next.push(o); } }
    layer = next; }
  return null;
}
let total = 0, can = 0, max = 0, atMax = 0; const a = [1, 2, 3, 4, 0];
for (let c = 0; c < 3125; c++) { const b = []; let x = c; for (let i = 0; i < 5; i++) { b.push(x % 5); x = Math.floor(x / 5); }
  total++; const r = rt([a, b], 5); if (r !== null) { can++; if (r > max) { max = r; atMax = 1; } else if (r === max) atMax++; } }
console.log('five rooms, a walks round, every b: ' + total + ' tables, ' + can + ' can be reset, longest shortest reset word ' + max + ', reached by ' + atMax);
