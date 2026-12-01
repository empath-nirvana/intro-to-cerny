"""Checks on Kari's 6-state automaton (explainer/checks/kari.json).

Exact breadth-first searches over subsets. No packages.

1. Reset threshold, one shortest reset word, and the number of shortest reset words.
2. For each rank k, the least length of a word w with |Q . w| <= k
   (Pin's rank conjecture predicts at most (n - k)^2), and all shortest words of rank 2.
3. Extension: for every nonempty proper subset S, the least length of a word w with
   |S w^-1| > |S|. Lists the sets that no word of length <= n extends.

Run: python3 kari_check.py [path-to-json]
"""
import json
import os
import sys
from collections import deque
from itertools import combinations, product

path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "kari.json")
A = json.load(open(path))
n = len(A["states"])
letters = A["letters"]
delta = {x: A["delta"][x] for x in letters}
FULL = (1 << n) - 1


def image(mask, x):
    r = 0
    for q in range(n):
        if mask >> q & 1:
            r |= 1 << delta[x][q]
    return r


def preimage(mask, x):
    r = 0
    for q in range(n):
        if mask >> delta[x][q] & 1:
            r |= 1 << q
    return r


def show(mask):
    return "{" + ",".join(str(q) for q in range(n) if mask >> q & 1) + "}"


def apply_word(mask, w):
    for x in w:
        mask = image(mask, x)
    return mask


# Forward BFS from Q over images: distance and number of shortest words to each image.
dist = {FULL: 0}
count = {FULL: 1}
parent = {FULL: None}
order = deque([FULL])
while order:
    m = order.popleft()
    for x in letters:
        m2 = image(m, x)
        if m2 not in dist:
            dist[m2] = dist[m] + 1
            count[m2] = count[m]
            parent[m2] = (m, x)
            order.append(m2)
        elif dist[m2] == dist[m] + 1:
            count[m2] += count[m]


def word_to(m):
    w = []
    while parent[m] is not None:
        m, x = parent[m]
        w.append(x)
    return "".join(reversed(w))


singletons = [m for m in dist if bin(m).count("1") == 1]
rt = min(dist[m] for m in singletons)
best = [m for m in singletons if dist[m] == rt]
print(f"n = {n}; letters = {letters}")
print(f"reachable images of Q: {len(dist)}")
print(f"reset threshold rt = {rt}   ((n-1)^2 = {(n-1)**2})")
for m in sorted(best):
    w = word_to(m)
    assert len(w) == rt and apply_word(FULL, w) == m
    print(f"  shortest reset word to {show(m)}: {w}  (number of shortest words to this state: {count[m]})")

# Rank thresholds.
print()
print("least length of a word of rank <= k, against Pin's (n-k)^2:")
for k in range(n, 0, -1):
    L = min(d for m, d in dist.items() if bin(m).count("1") <= k)
    flag = "  <-- exceeds (n-k)^2" if L > (n - k) ** 2 else ""
    print(f"  k = {k}: {L:3d}   (n-k)^2 = {(n-k)**2:3d}{flag}")

# All shortest words of rank 2 (rank exactly <= 2), by brute force over words of that length.
L2 = min(d for m, d in dist.items() if bin(m).count("1") <= 2)
words2 = ["".join(w) for w in product(letters, repeat=L2)
          if bin(apply_word(FULL, w)).count("1") <= 2]
print(f"all words of length {L2} with rank <= 2 ({len(words2)}): {words2}")

# Extension lengths: least |w| with |S w^-1| > |S|, by BFS on preimages from S.
def ext_length(S):
    seen = {S: 0}
    dq = deque([S])
    s = bin(S).count("1")
    while dq:
        m = dq.popleft()
        for x in letters:
            m2 = preimage(m, x)
            if bin(m2).count("1") > s:
                return seen[m] + 1, None
            # preimages of size < |S| cannot later exceed |S|? They can; keep all nonempty.
            if m2 and m2 not in seen:
                seen[m2] = seen[m] + 1
                dq.append(m2)
    return None, None


def ext_witness(S):
    s = bin(S).count("1")
    par = {S: None}
    dq = deque([S])
    while dq:
        m = dq.popleft()
        for x in letters:
            m2 = preimage(m, x)
            if bin(m2).count("1") > s:
                # word read left to right: x then the letters leading from m back to S
                w = [x]
                c = m
                while par[c] is not None:
                    c, y = par[c]
                    w.append(y)
                return "".join(w), m2
            if m2 and m2 not in par:
                par[m2] = (m, x)
                dq.append(m2)
    return None, None


print()
print(f"extension lengths (least |w| with |S w^-1| > |S|), sets with length > n = {n}:")
worst = {}
stubborn = []
for size in range(1, n):
    for c in combinations(range(n), size):
        S = sum(1 << q for q in c)
        L, _ = ext_length(S)
        worst[size] = max(worst.get(size, 0), L)
        if L is None or L > n:
            stubborn.append((S, L))
for S, L in stubborn:
    w, P = ext_witness(S)
    assert w is not None and len(w) == L
    # check: P = S w^-1 means every state of P is sent into S by w
    assert all((apply_word(1 << q, w) & S) for q in range(n) if P >> q & 1)
    print(f"  S = {show(S)}: least extension length {L}; witness w = {w}, S w^-1 = {show(P)}")
print("largest least-extension length by |S|:", worst)
