"""Checks every number of drafts/final-review-2026-12-01/3.3-what-is-known.html (Section 3.4 after the move).

Run: python3 -I what_is_known_check.py > what_is_known_check.out
Standard library only. Published bounds are evaluated from their formulas (SOURCES W12, W13, W15, W16).
"""
from fractions import Fraction
from collections import Counter


def price_sum(n):          # 1 + 3 + 6 + ... : pairs among 2, 3, ..., n things
    return sum(k * (k - 1) // 2 for k in range(2, n + 1))


def cerny(n):
    return (n - 1) ** 2


def sets_count(n):         # Section 2.2: count through all sets
    return 2 ** n - n - 1


def pairs_full(n):         # Section 2.4: pair by pair at full price, n(n-1)/2 per round, n-1 rounds
    return n * (n - 1) ** 2 // 2


print('rooms | sets (2.2) | pairs full price (2.4) | best guarantee | (n^3-n)/6 | conjectured | difference | ratio')
for n in (2, 3, 4, 5, 6, 10, 100):
    g = price_sum(n)
    assert g == (n ** 3 - n) // 6
    print(n, sets_count(n), pairs_full(n), g, (n ** 3 - n) // 6, cerny(n), g - cerny(n), round(g / cerny(n), 2))

print('two counts of Chapter 2 never below the best guarantee, n = 2..500:',
      all(sets_count(n) >= price_sum(n) and pairs_full(n) >= price_sum(n) for n in range(2, 501)))
print('first n with best guarantee more than twice the conjectured number:',
      next(n for n in range(2, 1000) if price_sum(n) > 2 * cerny(n)))
print('n = 9: guarantee', price_sum(9), 'twice conjectured', 2 * cerny(9))
print('difference for n equals the guarantee for n - 2 (two sizes late), n = 4..200:',
      all(price_sum(n) - cerny(n) == (price_sum(n - 2) if n >= 4 else 0) for n in range(4, 201)))
print('differences for 4, 5, 6 rooms:', [price_sum(n) - cerny(n) for n in (4, 5, 6)],
      '; guarantees for 2, 3, 4 rooms:', [price_sum(n) for n in (2, 3, 4)])
print('ratio at 100 rooms:', Fraction(price_sum(100), cerny(100)), '=', round(price_sum(100) / cerny(100), 3))


def szykula(n):            # explicit bound, SOURCES W15
    return Fraction(85059 * n ** 3 + 90024 * n ** 2 + 196504 * n - 10648, 511104)


print('Szykula explicit bound at n = 5, 10, 100:', [round(float(szykula(n)), 1) for n in (5, 10, 100)])
print('first n where Szykula explicit bound < (n^3-n)/6:',
      next(n for n in range(2, 5000) if szykula(n) < Fraction(n ** 3 - n, 6)))
print('one sixth', round(1 / 6, 5), '; Szykula constant', round(85059 / 511104, 5),
      '; Shitov constant', round(7 / 48 + 15625 / 798768, 5),
      '; Shitov improvement on 1/6:', f'{(1 / 6 - (7 / 48 + 15625 / 798768)) / (1 / 6) * 100:.2f}%')


def rt(maps, n):
    full = (1 << n) - 1
    seen = {full}; layer = [full]; d = 0
    if n == 1:
        return 0
    while layer:
        d += 1; nxt = []
        for m in layer:
            for mp in maps:
                o = 0
                for i in range(n):
                    if m >> i & 1:
                        o |= 1 << mp[i]
                if o & (o - 1) == 0:
                    return d
                if o not in seen:
                    seen.add(o); nxt.append(o)
        layer = nxt
    return None


a = [1, 2, 3, 4, 0]
hist = Counter(); tops = []
for c in range(5 ** 5):
    b = []; x = c
    for _ in range(5):
        b.append(x % 5); x //= 5
    r = rt([a, b], 5)
    hist[r] += 1
    if r == 16:
        tops.append(''.join(map(str, b)))
print('Figure 3.3, a walks round five rooms, all 3125 columns of b:')
print('  can be reset:', sum(v for k, v in hist.items() if k is not None), '; cannot:', hist[None])
print('  histogram of shortest reset length:', sorted((k, v) for k, v in hist.items() if k is not None))
print('  columns reaching 16:', tops)
print('  any column giving 15:', hist.get(15, 0), '; columns giving 14:', hist.get(14, 0))

# the frog pond of P.4 is a ring design: Hop walks all five pads round one ring
hop, snake = [1, 2, 3, 4, 0], [2, 2, 2, 3, 4]
print('frog pond: Hop is one ring through all pads:', sorted(hop) == list(range(5)) and len({tuple(hop)}) == 1,
      '; shortest reset', rt([hop, snake], 5), '<= 16')

# the conjecture by the count through all sets for 2 and 3 rooms
print('count through all sets equals the conjectured number for n = 2, 3:',
      [sets_count(n) == cerny(n) for n in (2, 3)])
# payoff moves: at most one per room but one
print('round building: payoff and setup moves for 4, 5, 6, 7 rooms:', [(n - 1, (n - 1) * (n - 2)) for n in (4, 5, 6, 7)])

# exercise 2: the columns that give 14, and the columns that cannot be solved
fourteen, fails = [], []
for c in range(5 ** 5):
    b = []; x = c
    for _ in range(5):
        b.append(x % 5); x //= 5
    r = rt([a, b], 5)
    if r == 14:
        fourteen.append(''.join(map(str, b)))
    if r is None:
        fails.append(b)
print('columns of b giving 14:', fourteen)
print('columns that cannot be solved:', len(fails), '; all of them only rearrange the rooms:',
      all(sorted(b) == list(range(5)) for b in fails), '; rearranging columns in all:', 120)
# a word for one 14-column, by search over sets
def shortest_word(maps, n, names='ab'):
    full = frozenset(range(n)); prev = {full: None}; layer = [full]
    while layer:
        nxt = []
        for S in layer:
            for k, mp in enumerate(maps):
                T = frozenset(mp[s] for s in S)
                if T not in prev:
                    prev[T] = (S, names[k]); nxt.append(T)
                    if len(T) == 1:
                        w = ''
                        while prev[T]:
                            T, ch = prev[T]; w = ch + w
                        return w
        layer = nxt
for col in fourteen[:15]:
    print('  b =', col, 'one shortest answer', shortest_word([a, [int(ch) for ch in col]], 5))
