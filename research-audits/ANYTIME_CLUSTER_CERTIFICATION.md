# Anytime certified cluster-bootstrap quantile optimization

Research prototype, outside PALE's approved task rubric. AI-assisted; review by the research author and independent reviewers is required. Exact convolution and interval branch-and-bound are established methods (https://arxiv.org/abs/2107.08019, https://doi.org/10.1016/j.ejco.2025.100108); partial identification via branch-and-bound is also established (https://doi.org/10.1080/01621459.2023.2216909). No priority claim.

## Certificate invariant

The feasible count vectors have fixed positive denominators, integer box constraints and fixed sum T. For each of two empirical bootstrap quantiles, maintain a feasible minimizing and maximizing witness when available. Each frontier box is tightened by the aggregate constraint. Coordinatewise stochastic order gives valid quantile lower and upper bounds at its corners. Intersect these with the parent bounds. A box is removed only if infeasible or unable to improve any incumbent, or replaced by children whose union covers its feasible vectors.

For a minimum, the global lower certificate is the minimum of the incumbent and all outstanding box lower bounds, and the upper certificate is the feasible incumbent. Reverse this for maxima. Missing incumbents use the universal [0,1] bound. Every frontier box either contains unprocessed feasible points or is safely dominated. Hence every global extremum lies within its certificate even when stopped. Under deterministic scheduling, more processed boxes can only improve incumbents or tighten frontier bounds, so certificates are nested. If all four intervals collapse and each has a feasible witness, the reported extrema are exact. If a distribution exceeds its state cap, retain inherited bounds instead of making an unsupported numerical claim. Priority ranking uses floating point only for search order; all decisions on certificate containment and pruning use exact rational cross-products. This is a node-budget algorithm, not a hard wall-time or total CPU-operation cap: initialization and child bounding can require distribution solves even at zero processed nodes.

## Scaling

In the deliberately symmetric test, n clusters each have denominator 12 and allowable correct counts 7,8,9 with total 8n. Each feasible multiset has equal counts of 7 and 9, so there are floor(n/2)+1 profiles. The labelled count is the central trinomial coefficient [x^n](1+x+x^2)^n. At n=64, 209099036316263774148543463251 labelled assignments correspond to 33 profiles. This is an exact count, not a claim to execute every assignment or a wall-time speedup. Heterogeneous denominators or less symmetric constraints can destroy this reduction.

## Reproduction

Run from repository root with Node 22:
```sh
node research-audits/anytime-cluster.cjs
```
The deterministic receipt checks 3840 containment, 3072 nesting, 192 final exact comparisons and 3840 witness checks across synthetic instances; it also checks a state-cap failure and the above scaling family. The nine-subject fixture converges after 1124 processed boxes and 374 distribution calls to [37/54,49/54] as its outer sensitivity envelope, with all four extrema certified. Profile enumeration is preferable on that fixture if enough compute is available (102 distribution calls); anytime mode trades cost for valid interruption certificates. None of these are population coverage guarantees or real EEG validation.
