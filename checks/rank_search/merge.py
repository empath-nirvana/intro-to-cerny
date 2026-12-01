"""Merge the outputs of rank_search (out-<n>-<k>*.txt) and write summary.out.

For every size: adds up the histograms of the slices, checks that the weights add up to n^(n k) for every d,
gives the largest lambda_d and how many designs reach it, and puts every exception (lambda_d > d*d) into
canonical form (least code over all renamings of the rooms and all orders of the buttons).
Each exception is then tested: is it Kari's automaton up to renaming (two buttons), or a trivial extension
of it (three buttons: the buttons act as Kari's a, Kari's b, or stay put, with a and b both present)?

Run: python3 -I merge.py        (after rank_search has written its out-*.txt files)
"""
import glob
import itertools
import os
import re
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
KA, KB = (1, 2, 0, 5, 3, 4), (0, 1, 3, 2, 2, 5)          # Kari's automaton, as in checks/kari.json


def canon(maps):
    n = len(maps[0])
    best = None
    for p in itertools.permutations(range(n)):
        conj = []
        for m in maps:
            g = [0] * n
            for i in range(n):
                g[p[i]] = p[m[i]]
            conj.append(tuple(g))
        cand = tuple(sorted(set(conj)))       # order of buttons and repeated buttons do not matter
        if best is None or cand < best:
            best = cand
    return best


ident = tuple(range(6))
KARI = canon([KA, KB])
out = []
sizes = sorted({tuple(map(int, re.match(r'out-(\d)-(\d)', os.path.basename(f)).groups())) for f in glob.glob(os.path.join(HERE, 'out-*.txt'))})
for n, k in sizes:
    hist = defaultdict(lambda: defaultdict(int))
    exc, slices, searched = [], 0, 0
    for f in sorted(glob.glob(os.path.join(HERE, 'out-%d-%d*.txt' % (n, k)))):
        for line in open(f):
            if line.startswith('EXC'):
                m = re.search(r'd=(\d+) lambda=(\d+) weight=(\d+) maps=(\S+)', line)
                exc.append((int(m.group(1)), int(m.group(2)), int(m.group(3)), [tuple(int(c) for c in g) for g in m.group(4).split('-')]))
            elif line.startswith('SLICE'):
                slices += 1
                searched += int(re.search(r'searched=(\d+)', line).group(1))
            elif line.startswith('HIST'):
                parts = line.split()
                d = int(parts[1][2:])
                for item in parts[2:]:
                    key, val = item.rsplit(':', 1)
                    hist[d]['none' if key.startswith('none') else int(key)] += int(val)
    files = len(glob.glob(os.path.join(HERE, 'out-%d-%d*.txt' % (n, k))))
    out.append('n=%d rooms, k=%d buttons: %d designs in all; %d searched after symmetry; slices finished %d of %d%s' % (
        n, k, n ** (n * k), searched, slices, files, '' if slices == files else '  INCOMPLETE'))
    if slices != files:
        out.append('')
        continue
    for d in range(1, n):
        total = sum(hist[d].values())
        lens = [x for x in hist[d] if x != 'none']
        top = max(lens)
        out.append('  lose %d (down to %d rooms): largest number of moves %d, reached by %d designs; line %d; cannot be done: %d; weights %s' % (
            d, n - d, top, hist[d][top], d * d, hist[d]['none'], 'ok' if total == n ** (n * k) else 'WRONG (%d)' % total))
    classes = defaultdict(int)
    for d, lam, w, maps in exc:
        classes[(d, lam, canon(maps))] += w
    out.append('  designs above the line: %d (weight %d), in %d classes up to renaming rooms and buttons' % (
        len(exc), sum(e[2] for e in exc), len(classes)))
    for (d, lam, c), w in sorted(classes.items()):
        if k == 2:
            verdict = 'Kari\'s automaton' if c == KARI else 'NOT Kari'
        else:
            verdict = 'trivial extension of Kari\'s automaton' if c in (KARI, tuple(sorted(KARI + (ident,)))) else 'NOT Kari-like'
        out.append('    lose %d needs %d: %s  designs %d  -> %s' % (d, lam, '-'.join(''.join(map(str, m)) for m in c), w, verdict))
    out.append('')
text = '\n'.join(out)
open(os.path.join(HERE, 'summary.out'), 'w').write(text)
print(text)
