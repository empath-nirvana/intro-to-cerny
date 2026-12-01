/* Exhaustive search for the "get down to r rooms" question (Pin's rank conjecture).
 *
 * For every design with n rooms (n <= 6) and k buttons (k = 2 or 3), and for every d = 1 .. n-1,
 * lambda_d is the least number of moves after which at most n - d rooms are still possible
 * (the least length of a word of rank <= n - d), if some word does that.
 * Pin's rank conjecture said lambda_d <= d * d. The program prints
 *   - for every d, the histogram of lambda_d over ALL n^(n k) designs (weights explained below),
 *   - every design found with lambda_d > d * d ("EXC" lines).
 *
 * Symmetry used (nothing else is skipped): renaming the rooms does not change lambda_d, so the first
 * button a runs only over one representative of each class of maps up to renaming (the least index
 * in its class); the other buttons run over all n^n maps. With three buttons, b and c are swapped
 * freely, so only b <= c is searched. Each searched design is counted with weight
 * (size of the class of a) * (2 if b < c with three buttons, else 1); the weights add up to n^(n k),
 * which the program checks when all slices are merged (merge.py).
 *
 * Usage: ./rank_search n k slice nslices      (the slices split the values of b)
 * Build: cc -O3 -o rank_search rank_search.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

static int n, k, N;                 /* N = n^n maps */
static uint8_t *img;                /* img[m * 64 + S] = image of the set S under the map m */
static int *cls;                    /* class size if m is a representative, else 0 */
static long long hist[6][40];       /* hist[d][len]; len 39 = "no word of that rank" */

static void decode(int m, int *f) { for (int i = 0; i < n; i++) { f[i] = m % n; m /= n; } }
static int encode(const int *f) { int m = 0; for (int i = n - 1; i >= 0; i--) m = m * n + f[i]; return m; }

static int perms[720][6], nperm = 0;
static void gen(int *p, int used, int pos) {
  if (pos == n) { memcpy(perms[nperm++], p, sizeof(int) * 6); return; }
  for (int i = 0; i < n; i++) if (!(used >> i & 1)) { p[pos] = i; gen(p, used | 1 << i, pos + 1); }
}

int main(int argc, char **argv) {
  if (argc < 5) { fprintf(stderr, "usage: rank_search n k slice nslices\n"); return 2; }
  n = atoi(argv[1]); k = atoi(argv[2]);
  int slice = atoi(argv[3]), nslices = atoi(argv[4]);
  if (n < 2 || n > 6 || k < 2 || k > 3) return 2;
  N = 1; for (int i = 0; i < n; i++) N *= n;
  int full = (1 << n) - 1, f[6], g[6], p[6];
  img = malloc((size_t)N * 64);
  for (int m = 0; m < N; m++) {
    decode(m, f);
    for (int S = 0; S <= full; S++) { int T = 0; for (int q = 0; q < n; q++) if (S >> q & 1) T |= 1 << f[q]; img[m * 64 + S] = (uint8_t)T; }
  }
  gen(p, 0, 0);
  cls = calloc(N, sizeof(int));
  for (int m = 0; m < N; m++) {     /* canonical form: least index among the conjugates p f p^-1 */
    decode(m, f);
    int best = m;
    for (int t = 0; t < nperm; t++) { for (int i = 0; i < n; i++) g[perms[t][i]] = perms[t][f[i]]; int e = encode(g); if (e < best) best = e; }
    cls[best]++;
  }
  long long searched = 0;
  int frontier[64], next[64];
  for (int a = 0; a < N; a++) {
    if (!cls[a]) continue;
    const uint8_t *ia = img + a * 64;
    for (int b = slice; b < N; b += nslices) {
      const uint8_t *ib = img + b * 64;
      for (int c = (k == 3 ? b : 0); c < (k == 3 ? N : 1); c++) {
        const uint8_t *ic = img + c * 64;
        long long w = (long long)cls[a] * (k == 3 && c > b ? 2 : 1);
        int lam[6]; for (int d = 0; d < n; d++) lam[d] = -1;
        uint64_t seen = 1ULL << full;
        int nf = 1, depth = 0, minsize = n; frontier[0] = full; lam[0] = 0;
        while (nf && minsize > 1) {
          int nn = 0; depth++;
          for (int i = 0; i < nf; i++) {
            int S = frontier[i];
            for (int x = 0; x < k; x++) {
              int T = x == 0 ? ia[S] : x == 1 ? ib[S] : ic[S];
              if (seen >> T & 1) continue;
              seen |= 1ULL << T; next[nn++] = T;
              int sz = __builtin_popcount(T);
              while (sz < minsize) { minsize--; lam[n - minsize] = depth; }
            }
          }
          memcpy(frontier, next, sizeof(int) * nn); nf = nn;
        }
        searched++;
        for (int d = 1; d < n; d++) {
          if (lam[d] < 0) { hist[d][39] += w; continue; }
          hist[d][lam[d]] += w;
          if (lam[d] > d * d) {
            printf("EXC n=%d k=%d d=%d lambda=%d weight=%lld maps=", n, k, d, lam[d], w);
            decode(a, f); for (int i = 0; i < n; i++) printf("%d", f[i]);
            decode(b, f); printf("-"); for (int i = 0; i < n; i++) printf("%d", f[i]);
            if (k == 3) { decode(c, f); printf("-"); for (int i = 0; i < n; i++) printf("%d", f[i]); }
            printf("\n");
          }
        }
      }
    }
  }
  int nreps = 0; for (int m = 0; m < N; m++) if (cls[m]) nreps++;
  printf("SLICE n=%d k=%d slice=%d/%d classes_of_a=%d searched=%lld\n", n, k, slice, nslices, nreps, searched);
  for (int d = 1; d < n; d++) {
    printf("HIST d=%d", d);
    for (int L = 0; L < 40; L++) if (hist[d][L]) printf(" %s%d:%lld", L == 39 ? "none@" : "", L, hist[d][L]);
    printf("\n");
  }
  return 0;
}
