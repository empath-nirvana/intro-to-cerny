"""Checks of the worked examples quoted in explainer/CURRICULUM.md.
Run: python3 examples.py > examples.out
Exact arithmetic (fractions). No external packages."""
from fractions import Fraction as Fr
from itertools import product
from collections import deque

def rt(n, letters):
    """Shortest reset word by BFS on subsets. letters: dict name -> tuple map."""
    start = frozenset(range(n)); seen = {start: ""}; dq = deque([start])
    while dq:
        S = dq.popleft()
        if len(S) == 1: return seen[S]
        for a, f in letters.items():
            T = frozenset(f[q] for q in S)
            if T not in seen: seen[T] = seen[S] + a; dq.append(T)
    return None

def rank(rows):
    rows = [list(map(Fr, r)) for r in rows]; rk = 0
    ncol = len(rows[0]) if rows else 0
    for c in range(ncol):
        piv = next((i for i in range(rk, len(rows)) if rows[i][c] != 0), None)
        if piv is None: continue
        rows[rk], rows[piv] = rows[piv], rows[rk]
        for i in range(len(rows)):
            if i != rk and rows[i][c] != 0:
                f = rows[i][c] / rows[rk][c]
                rows[i] = [x - f * y for x, y in zip(rows[i], rows[rk])]
        rk += 1
    return rk

def act_row(row, f):          # row * P_a : mass at q moves to f[q]
    out = [Fr(0)] * len(row)
    for q, x in enumerate(row): out[f[q]] += x
    return out

def row_word(row, w, L):
    for a in w: row = act_row(row, L[a])
    return row

def apply(q, w, L):
    for a in w: q = L[a][q]
    return q

print("== 1. Cerny automaton C_4: a = rotation, b: 3->0, others fixed")
C4 = {"a": (1, 2, 3, 0), "b": (0, 1, 2, 0)}
w = rt(4, C4); print("shortest reset word", w, "length", len(w))
for n in range(2, 8):
    Cn = {"a": tuple((i + 1) % n for i in range(n)), "b": tuple(0 if i == n - 1 else i for i in range(n))}
    print("  C_%d: rt = %d, (n-1)^2 = %d" % (n, len(rt(n, Cn)), (n - 1) ** 2))

print("== 2. Tadpole automata: cycle Z/3 = {0,1,2}, tail state 3, a: 0>1>2>0, 3>0; all controls b")
best = {}
for b in product(range(4), repeat=4):
    L = {"a": (1, 2, 0, 0), "b": b}; w = rt(4, L)
    if w is not None: best.setdefault(len(w), []).append((b, w))
for k in sorted(best): print("  rt =", k, "for", len(best[k]), "controls; e.g.", best[k][0])
print("  bound (m-1)(n-1)+ms with n=4,m=3,s=1:", 2 * 3 + 3)

def cayley_K(m, mult, phis, q, N, gs):
    """K_{q,N} for Z/m with free letters having phi-values phis. p(t)=det(I-tA)/(1-dt)."""
    d = len(phis); D = N + m + 2
    # R_g coefficients
    R = [[0] * (D + 1) for _ in range(m)]; cur = [0] * m; cur[0] = 1
    for h in range(D + 1):
        for g in range(m): R[g][h] = cur[g]
        nxt = [0] * m
        for g in range(m):
            for x in phis: nxt[(g + x) % m] += cur[g]
        cur = nxt
    # det(I - tA) via p * R_0-identity: use sum_g R_g = 1/(1-dt) and (I-tA)^{-1} circulant; get det by Leibniz
    import itertools
    A = [[sum(1 for x in phis if (i + x) % m == j) for j in range(m)] for i in range(m)]
    def padd(p, r): 
        L = max(len(p), len(r)); return [(p[i] if i < len(p) else 0) + (r[i] if i < len(r) else 0) for i in range(L)]
    def pmul(p, r):
        out = [0] * (len(p) + len(r) - 1)
        for i, x in enumerate(p):
            for j, y in enumerate(r): out[i + j] += x * y
        return out
    det = [0]
    for perm in itertools.permutations(range(m)):
        sg = 1
        for i in range(m):
            for j in range(i + 1, m):
                if perm[i] > perm[j]: sg = -sg
        term = [sg]
        for i in range(m):
            term = pmul(term, [1 if perm[i] == i else 0, -A[i][perm[i]]])
        det = padd(det, term)
    # divide by (1 - d t)
    p = []; rem = det[:] + [0]
    carry = 0
    for i in range(m):
        c = rem[i] + d * carry; p.append(c); carry = c
    assert rem[m] + d * carry == 0
    ser = p[:]
    for g in gs: ser = pmul(ser, R[g])[: D + 1]
    return p, (ser[N] if N < len(ser) else 0), R

print("== 3. Cayley-walk coefficients on Z/3")
for phis, name in [((1,), "Gamma={a}, phi(a)=1"), ((0, 1), "Gamma={e,a}, phi(e)=0, phi(a)=1")]:
    p, _, R = cayley_K(3, None, phis, 0, 0, [0])
    print(" ", name, " p(t) coefficients:", p)
    # shortest lengths
    ell = [next(h for h in range(10) if R[g][h] > 0) for g in range(3)]
    print("   ell =", ell)
    for q in (0, 1):
        print("   q =", q, " (range N >= m-1-q = %d)" % (2 - q))
        for gs in product(range(3), repeat=q + 1):
            row = [cayley_K(3, None, phis, q, N, list(gs))[1] for N in range(0, 6)]
            print("     g =", gs, "sum ell =", sum(ell[g] for g in gs), " K_{q,N}, N=0..5:", row)

def pipeline(n, C, L, free, phi, s, S, label):
    """Run Sections 3-6 of the paper on a real automaton (no assumption (3.1))."""
    print("== Pipeline:", label, " S =", sorted(S))
    m = len(C); ctrls = [a for a in L if a not in free]
    c = [Fr(1 if q in C else 0) for q in range(n)]
    def u_of(v): return [x - y for x, y in zip(row_word(c, v, L), c)]
    def nu(tau, v): return sum(1 for q in C if apply(q, v + tau, L) in S)
    tails = ["".join(t) for t in product(free, repeat=s)]
    def pair(f, w, tau):
        r = row_word(u_of(f), w, L)
        return sum(r[q] for q in range(n) if apply(q, tau, L) in S)
    cands = []
    for k in range(0, n - 1):
        for w in map("".join, product(sorted(L), repeat=k)):
            for f in L:
                for tau in tails:
                    if pair(f, w, tau) != 0:
                        cands.append((sum(1 for x in w if x not in free), len(w), f, w, tau))
    r, _, f, w, tau = min(cands)
    val = pair(f, w, tau)
    print("  minimal witness: f=%s w=%r tau=%r r=%d  u P_w x_tau = %s ; nu(fw)=%d nu(w)=%d |S|=%d"
          % (f, w, tau, r, val, nu(tau, f + w), nu(tau, w), len(S)))
    u = u_of(f); print("  u =", [str(x) for x in u])
    # prefix rows independent (3.8)
    pre = [row_word(u, w[:i], L) for i in range(len(w) + 1)]
    print("  prefix rows rank", rank(pre), "of", len(pre), "; |w|+1 <= n-1:", len(w) + 1 <= n - 1)
    # L_j and delta_j
    Cl = sorted(C)
    Vb = [[Fr(1) if q == Cl[0] else (Fr(-1) if q == Cl[i] else Fr(0)) for q in range(n)] for i in range(1, m)]
    def close(rows):
        rows = [x for x in rows if any(x)]
        base = []
        for x in rows:
            if rank(base + [x]) > len(base): base.append(x)
        ch = True
        while ch:
            ch = False
            for x in list(base):
                for a in free:
                    y = act_row(x, L[a])
                    if rank(base + [y]) > len(base): base.append(y); ch = True
        return base
    Ls = [close([u])]
    for j in range(1, r + 1):
        Ls.append(close(Ls[-1] + [act_row(x, L[b]) for x in Ls[-1] for b in ctrls]))
    dimW = [rank(Lj + Vb) - (m - 1) for Lj in Ls]
    delta = [dimW[0]] + [dimW[j] - dimW[j - 1] for j in range(1, r + 1)]
    print("  dim L_j =", [len(x) for x in Ls], " dim W_j =", dimW, " delta =", delta, " sum <= n-m:", sum(delta) <= n - m)
    # blocks
    blocks = [""]; bs = []
    for x in w:
        if x in free: blocks[-1] += x
        else: bs.append(x); blocks.append("")
    longs = [j for j in range(r + 1) if len(blocks[j]) >= delta[j]]
    print("  blocks", blocks, "controls", bs, "long blocks", longs)
    # group data: ell and shortest representatives (BFS in Cayley graph), element = image of identity vertex
    idv = Cl[0]
    rep = {idv: ""}; dq = deque([idv])
    while dq:
        x = dq.popleft()
        for a in free:
            y = L[a][x]
            if y not in rep: rep[y] = rep[x] + a; dq.append(y)
    if not longs:
        tot = 0
        for g in Cl:
            full = tau + rep[g]; sig, tg = full[:len(rep[g])], full[len(rep[g]):]
            t = pair(f, w + sig, tg); tot += t
            print("    g=%s rho=%r sigma=%r tau_g=%r term=%s  nu(f w sigma)=%d" % (g, rep[g], sig, tg, t, nu(tg, f + w + sig)))
        print("  short case: sum over g =", tot, "(must be 0, eq. 5.2)")
        return
    q = len(longs) - 1
    eta = [blocks[j][:delta[j]] for j in longs]; rho = [blocks[j][delta[j]:] for j in longs]
    F = 1 + r + sum(min(len(blocks[j]), delta[j]) for j in range(r + 1)); N = n - F
    print("  q=%d eta=%s rho=%s F=%d N=%d  (N >= m-1-q: %s; sum|rho| <= N-1: %s)"
          % (q, eta, rho, F, N, N >= m - 1 - q, sum(map(len, rho)) <= N - 1))
    def assemble(slots):
        out = ""; i = 0
        for j in range(r + 1):
            if j > 0: out += bs[j - 1]
            if j in longs: out += eta[i] + slots[i]; i += 1
            else: out += blocks[j]
        return out
    assert assemble(rho) == w
    # K via walk counts on the Cayley graph of C
    idx = {x: i for i, x in enumerate(Cl)}
    A = [[sum(1 for a in free if L[a][x] == y) for y in Cl] for x in Cl]
    d = len(free); Dg = N + m + 2
    import itertools
    def pmul(p, r_):
        out = [0] * (len(p) + len(r_) - 1)
        for i, x in enumerate(p):
            for j, y in enumerate(r_): out[i + j] += x * y
        return out
    det = [0] * (m + 1)
    for perm in itertools.permutations(range(m)):
        sg = 1
        for i in range(m):
            for j in range(i + 1, m):
                if perm[i] > perm[j]: sg = -sg
        term = [sg]
        for i in range(m): term = pmul(term, [1 if perm[i] == i else 0, -A[i][perm[i]]])
        for i, x in enumerate(term): det[i] += x
    p = []; carry = 0
    for i in range(m): cc = det[i] + d * carry; p.append(cc); carry = cc
    assert det[m] + d * carry == 0
    R = {x: [0] * (Dg + 1) for x in Cl}; cur = {x: 0 for x in Cl}; cur[idv] = 1
    for h in range(Dg + 1):
        for x in Cl: R[x][h] = cur[x]
        nxt = {x: 0 for x in Cl}
        for x in Cl:
            for a in free: nxt[L[a][x]] += cur[x]
        cur = nxt
    print("  p(t) =", p)
    tot = 0
    for gs in product(Cl, repeat=q + 1):
        ser = p[:]
        for g in gs: ser = pmul(ser, R[g])[: Dg + 1]
        K = ser[N]; z = assemble([rep[g] for g in gs]); t = pair(f, z, tau); tot += K * t
        if K: print("    g=%s K=%d z=%r |fz|=%d term uP_z x=%s nu(fz)=%d" % (gs, K, z, 1 + len(z), t, nu(tau, f + z)))
    print("  long case: sum K * term =", tot, "(must be 0, eq. 6.10)")

print("== 4. Running the proof on tadpole automata")
T1 = {"a": (1, 2, 0, 0), "b": (3, 1, 2, 3)}
print("T1 reset word:", rt(4, T1))
for S in [{0}, {1}, {2}, {0, 1}, {1, 2}, {0, 2}]:
    pipeline(4, {0, 1, 2}, T1, ["a"], None, 1, S, "T1: b = (0>3, others fixed)")

print("== 5. Tadpole T2 with the slowest control: b = (0>0, 1>3, 2>1, 3>2); rt = 8")
T2 = {"a": (1, 2, 0, 0), "b": (0, 3, 1, 2)}
print("T2 reset word:", rt(4, T2))
for S in [{0}, {1}, {2}, {0, 1}, {1, 2}, {0, 2}]:
    pipeline(4, {0, 1, 2}, T2, ["a"], None, 1, S, "T2")

print("== 6. Search 5-state automata (cycle Z/3, two tail states 3>4>0 under a) for a witness with r >= 1")
import random
random.seed(1)
found = 0
import io, contextlib
for trial in range(4000):
    b = tuple(random.randrange(5) for _ in range(5))
    L5 = {"a": (1, 2, 0, 4, 0), "b": b}
    if rt(5, L5) is None: continue
    for S in [{0}, {1}, {2}, {0, 1}, {1, 2}, {0, 2}]:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf): pipeline(5, {0, 1, 2}, L5, ["a"], None, 2, S, "5-state b=%s" % (b,))
        out = buf.getvalue()
        if " r=0 " not in out and found < 2:
            found += 1; print("rt =", len(rt(5, L5))); print(out)
    if found >= 2: break
print("witnesses with r >= 1 found:", found, "in", trial + 1, "trials")

print("== 7. S_3 cluster with one tail state")
from itertools import permutations
els = list(permutations(range(3)))
def mul(p, q_): return tuple(q_[p[i]] for i in range(3))   # apply p then q
x = (1, 0, 2); y = (1, 2, 0)
ix = {e: i for i, e in enumerate(els)}
fx = tuple(ix[mul(e, x)] for e in els) + (0,)
fy = tuple(ix[mul(e, y)] for e in els) + (0,)
for cmap in [(6, 1, 2, 3, 4, 5, 6), (6, 0, 2, 3, 4, 5, 6), (1, 1, 2, 3, 4, 5, 6)]:
    L7 = {"x": fx, "y": fy, "c": cmap}
    w = rt(7, L7); print("  control", cmap, "rt =", None if w is None else (len(w), w), " bound (m-1)(n-1)+ms =", 5 * 6 + 6)
print("  elements:", els, " x-map", fx, " y-map", fy)

print("== 8. Search for a small example with two free slots (q = 1)")
random.seed(7)
found = 0
for trial in range(3000):
    n8 = random.choice([5, 6])
    a8 = (1, 2, 0, 4, 0) if n8 == 5 else (1, 2, 0, 4, 5, 0)
    b = tuple(random.randrange(n8) for _ in range(n8))
    L8 = {"a": a8, "b": b}
    if rt(n8, L8) is None: continue
    for S in [{0}, {1}, {2}, {0, 1}, {1, 2}, {0, 2}]:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf): pipeline(n8, {0, 1, 2}, L8, ["a"], None, n8 - 3, S, "n=%d a=%s b=%s" % (n8, a8, b))
        out = buf.getvalue()
        if "  q=1 " in out or "  q=2 " in out:
            found += 1; print("rt =", len(rt(n8, L8))); print(out)
            break
    if found >= 2: break
print("examples with q >= 1 found:", found, "in", trial + 1, "trials")
