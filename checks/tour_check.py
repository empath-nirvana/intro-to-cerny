"""Checks every machine and number of drafts/final-review-2026-12-01/tour.html.

Run: python3 -I tour_check.py > tour_check.out
Exact breadth-first search over sets of possible states; lists every shortest reset word.
Standard library only.
"""
from itertools import permutations, product
import random


def all_shortest(n, maps, names, maxlen=200):
    """maps: list of lists (map[i] = image of state i). Returns (length, words, end states)."""
    full = frozenset(range(n))
    level = {full: ['']}
    seen = {full}
    for length in range(maxlen + 1):
        hits = [(w, next(iter(S))) for S, ws in level.items() if len(S) == 1 for w in ws]
        if hits:
            return length, sorted(w for w, _ in hits), sorted({e for _, e in hits})
        nxt = {}
        for S, ws in level.items():
            for k, m in enumerate(maps):
                T = frozenset(m[s] for s in S)
                if T in seen:
                    continue
                nxt.setdefault(T, []).extend(w + names[k] for w in ws)
        if not nxt:
            return None, [], []
        seen |= set(nxt)
        level = nxt
    return None, [], []


def trail(n, maps, names, word):
    S = frozenset(range(n)); out = [sorted(S)]
    for ch in word:
        m = maps[names.index(ch)]
        S = frozenset(m[s] for s in S); out.append(sorted(S))
    return out


def show(title, n, maps, names, labels=None):
    L, ws, ends = all_shortest(n, maps, names)
    lab = (lambda e: labels[e]) if labels else str
    print(f'{title}: states {n}, buttons {len(maps)}, shortest reset length {L}, '
          f'{len(ws)} shortest word(s): {ws[:8]}{" ..." if len(ws) > 8 else ""}; end state(s) {[lab(e) for e in ends]}; '
          f'conjectured number {(n - 1) ** 2}')
    return L, ws


print('== Opening exhibit: belt-kick (puzzles-data.js), Kick = k, Turn = t')
show('belt-kick', 4, [[0, 1, 2, 0], [1, 2, 3, 0]], 'kt', ['forwards', 'down', 'backwards', 'up'])

print('\n== Stop 1: Volkov obstacle belt, low = l (turns only bump-down), HIGH = h (always turns)')
# orientation 0..3 clockwise; low obstacle turns only orientation 3 ("bump down") to 0
show('obstacle belt', 4, [[0, 1, 2, 0], [1, 2, 3, 0]], 'lh')

print('\n== Stop 2: the haunted house. state = (Singing, Laughter), 1 = sounding')
rooms = [(0, 0), (0, 1), (1, 0), (1, 1)]
acts = {'n': (0, 0), 'o': (1, 0), 'i': (0, 1), 'b': (1, 1)}   # nothing, organ only, incense only, both


def ghost(st, act):
    S, L = st; O, I = act
    S2 = (1 - S) if (O == 1 and L == 0) else S
    L2 = S if I == 1 else 1 - S
    return (S2, L2)


hmaps = [[rooms.index(ghost(r, acts[k])) for r in rooms] for k in 'noib']
for k, m in zip('noib', hmaps):
    print('  map', k, m, '(permutation)' if sorted(m) == [0, 1, 2, 3] else '')
labels = ['quiet', 'Laughter only', 'Singing only', 'both']
L, ws = show('haunted house', 4, hmaps, 'noib', labels)
for w in ws:
    print('   ', w, '->', [[labels[s] for s in S] for S in trail(4, hmaps, 'noib', w)])
print('  incense keeps quiet quiet:', hmaps[2][0] == 0)
print('  words of length 3 that end in quiet:', [w for w in ws if trail(4, hmaps, 'noib', w)[-1] == [0]])
# Volkov's printed letters "acb" read as nothing, incense, organ:
print('  nothing, incense, organ (n i o) ->', [labels[s] for s in trail(4, hmaps, 'noib', 'nio')[-1]])
# no plan of length 2
print('  no reset word of length <= 2:', L == 3)

print('\n== Stop 3: machines that wake up anywhere')
show('TV of P.1 (Next, Home)', 5, [[1, 2, 3, 4, 0], [0, 0, 0, 0, 0]], 'nh')
show('turnstile (coin, push); states locked, unlocked', 2, [[1, 1], [0, 0]], 'cp', ['locked', 'unlocked'])
show('disk head, 5 tracks (out, in)', 5, [[0, 0, 1, 2, 3], [1, 2, 3, 4, 4]], 'oi')
show('disk head, 80 tracks (out, in)', 80, [[max(0, i - 1) for i in range(80)], [min(79, i + 1) for i in range(80)]], 'oi')
# memory of the last three signals: state = last three bits, new bit pushed in on the right
sr = [''.join(b) for b in product('01', repeat=3)]
srm = [[sr.index(s[1:] + b) for s in sr] for b in '01']
L, ws = show('memory of the last three signals', 8, srm, '01')
print('  every word of length 3 resets:', all(len(set(trail(8, srm, '01', ''.join(w))[-1])) == 1 for w in product('01', repeat=3)))

print('\n== Stop 4: a code whose letters have different lengths')


def decoder(code):
    pre = sorted({c[:i] for c in code for i in range(len(c))}, key=lambda p: (len(p), p))
    maps = [[pre.index('' if p + b in code else p + b) for p in pre] for b in '01']
    return pre, maps


for code in (['00', '01', '10', '110', '111'], ['0', '10', '11'], ['00', '01', '10', '11']):
    pre, maps = decoder(code)
    print('  code', code, 'decoder places', ["start" if p == '' else 'after ' + p for p in pre], 'maps', maps)
    L, ws = show('  decoder', len(pre), maps, '01', ['start' if p == '' else 'after ' + p for p in pre])
    if ws:
        print('    trail of', ws[0], [[pre[s] or 'start' for s in S] for S in trail(len(pre), maps, '01', ws[0])])
# the damaged message: A=00 B=01 C=10 D=110 E=111; send a message, drop one beep, decode
code = {'A': '00', 'B': '01', 'C': '10', 'D': '110', 'E': '111'}
inv = {v: k for k, v in code.items()}


def decode(bits):
    out, cur = [], ''
    for b in bits:
        cur += b
        if cur in inv:
            out.append(inv[cur]); cur = ''
    return ''.join(out), cur


msg = 'DECADEBEAD'
bits = ''.join(code[c] for c in msg)
print('  message', msg, 'bits', bits)
for drop in range(0, 6):
    dam = bits[:drop] + bits[drop + 1:]
    print('   drop beep', drop, '->', decode(dam))

print('\n== Stop 5: directions that work from anywhere')
R, B = [3, 3, 1, 2], [1, 2, 3, 0]          # A,B,C,D = 0..3; blue loop A>B>C>D>A; red A>D, B>D, C>B, D>C
L, ws = show('town of four crossings (red r, blue b)', 4, [R, B], 'rb', list('ABCD'))
print('   trail', [[ 'ABCD'[s] for s in S] for S in trail(4, [R, B], 'rb', ws[0])])
print('   no road leads back to its own crossing:', all(R[i] != i and B[i] != i for i in range(4)))
# three crossings in a ring, roads one and two steps clockwise; all 8 paintings
good = 0
for paint in product([0, 1], repeat=3):   # paint[i] = 1 means red is the two-step road at crossing i
    red = [(i + (2 if paint[i] else 1)) % 3 for i in range(3)]
    blue = [(i + (1 if paint[i] else 2)) % 3 for i in range(3)]
    L3, ws3, e3 = all_shortest(3, [red, blue], 'rb')
    good += L3 is not None
    print('   ring of 3, painting', paint, 'red', red, 'blue', blue, '->', L3, ws3[:4], e3)
print('   ring of 3: paintings that work', good, 'of 8')
# two crossings, both roads to the other one
print('   two crossings:', all_shortest(2, [[1, 0], [1, 0]], 'rb')[0])

print('\n== Stop 6: the shelf that forgets (move-to-front)')
for nb in (3, 4, 5):
    books = 'ABCDE'[:nb]
    orders = [''.join(p) for p in permutations(books)]
    maps = [[orders.index(x + o.replace(x, '')) for o in orders] for x in books]
    L, ws, ends = all_shortest(len(orders), maps, books.lower())
    print(f'  {nb} books: {len(orders)} orders, shortest reset length {L}, {len(ws)} shortest words, e.g. {ws[:3]}')
    w = books[:nb - 1].lower()
    print('   using', w.upper(), '->', {orders[s] for s in trail(len(orders), maps, books.lower(), w)[-1]})
# random machines reset fast (our experiment, seeded)
rng = random.Random(20261201)
for n in (5, 10, 20):
    lens = []; sync = 0; tries = 2000 if n == 10 else 300   # 2000 for the size quoted in the text
    for _ in range(tries):
        a = [rng.randrange(n) for _ in range(n)]; b = [rng.randrange(n) for _ in range(n)]
        L, _, _ = all_shortest(n, [a, b], 'ab', maxlen=60) if n <= 10 else (None, [], [])
        if n > 10:
            # pair-free BFS on sets is fine up to 20 states with masks
            from collections import deque
            full = (1 << n) - 1; dist = {full: 0}; q = deque([full]); L = None
            while q:
                m = q.popleft()
                if m & (m - 1) == 0:
                    L = dist[m]; break
                for mp in (a, b):
                    o = 0
                    for i in range(n):
                        if m >> i & 1:
                            o |= 1 << mp[i]
                    if o not in dist:
                        dist[o] = dist[m] + 1; q.append(o)
        if L is not None:
            sync += 1; lens.append(L)
    print(f'  random two-button machines, {n} states: {sync}/{tries} can be reset; mean shortest {sum(lens)/len(lens):.1f}, '
          f'median {sorted(lens)[len(lens)//2]}, longest seen {max(lens)}; conjectured number {(n-1)**2}')

print('\n== Stop 7: shuffles never reset')
cups = [[1, 0, 2], [0, 2, 1]]   # two swaps of three cups
print('  two swaps of three cups:', all_shortest(3, cups, 'xy')[0])

print('\n== Optional box: walkers on five stones (left l, right r, walls at both ends)')
lm = [max(0, i - 1) for i in range(5)]; rm = [min(4, i + 1) for i in range(5)]
L, ws = show('walkers', 5, [lm, rm], 'lr')
rng = random.Random(7)
fwd = [0] * 5; past = [0] * 5
for _ in range(20000):
    S = set(range(5))
    while len(S) > 1:
        m = lm if rng.random() < 0.5 else rm
        S = {m[s] for s in S}
    fwd[S.pop()] += 1
    word = []
    while True:
        word.insert(0, lm if rng.random() < 0.5 else rm)   # an older coin in front
        S = set(range(5))
        for m in word:
            S = {m[s] for s in S}
        if len(S) == 1:
            past[S.pop()] += 1; break
print('  forward, where the walkers meet (stones 1..5):', fwd)
print('  from the past, where everyone is now:', past)

print('\n== Measures of the proposed new puzzles (as in PUZZLES.md: n, k, par, sets, opt, setup, greedy)')


def measures(n, maps):
    full = frozenset(range(n)); dist = {full: 0}; layer = [full]; reach = {full}
    while layer:
        nxt = []
        for S in layer:
            for m in maps:
                T = frozenset(m[s] for s in S)
                if T not in dist:
                    dist[T] = dist[S] + 1; nxt.append(T); reach.add(T)
        layer = nxt
    singles = [S for S in dist if len(S) == 1]
    par = min(dist[S] for S in singles) if singles else None
    # opt and setup by DP over shortest paths
    from functools import lru_cache
    words = []
    def rec(S, w, setup):
        if len(w) == par:
            if len(S) == 1:
                words.append((w, setup))
            return
        for k, m in enumerate(maps):
            T = frozenset(m[s] for s in S)
            if dist.get(T) == dist[S] + 1 or True:
                rec(T, w + str(k), setup + (len(T) == len(S)))
    if par is not None and par <= 9:
        rec(full, '', 0)
    # greedy: reachable singleton using shrinking moves only
    g = False; stack = [full]; seen = {full}
    while stack:
        S = stack.pop()
        if len(S) == 1:
            g = True; break
        for m in maps:
            T = frozenset(m[s] for s in S)
            if len(T) < len(S) and T not in seen:
                seen.add(T); stack.append(T)
    return dict(n=n, k=len(maps), par=par, sets=len(reach), opt=len(words),
                setup=min(s for _, s in words) if words else None, greedy=g)


print('ghost-house', measures(4, hmaps))
dec_pre, dec_maps = decoder(['00', '01', '10', '110', '111'])
print('beeps (short, long)', measures(4, dec_maps))
print('town-4 (blue, red)', measures(4, [B, R]))
print('belt-kick', measures(4, [[0, 1, 2, 0], [1, 2, 3, 0]]))
orders3 = [''.join(p) for p in permutations('ABC')]
shelf3 = [[orders3.index(x + o.replace(x, '')) for o in orders3] for x in 'ABC']
print('shelf of three books, orders', orders3, 'maps use A, B, C:', shelf3)
print('shelf-3', measures(6, shelf3))
