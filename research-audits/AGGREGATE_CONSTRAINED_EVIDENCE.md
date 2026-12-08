# Aggregate-constrained cluster evidence: exact extrema and symmetry reduction

Research prototype, separate from the approved PALE task. AI-assisted implementation; requires author and external review. Prior-art context: exact discrete convolution (https://arxiv.org/abs/2107.08019) and percentile-bootstrap sensitivity analysis (https://academic.oup.com/jrsssb/article/81/4/735/7048357). No claim of priority or population coverage.

## Model
Positive cluster sizes n_i are fixed, integer counts c_i belong to [l_i,u_i], and an independently trusted aggregate fixes sum c_i=T. For each admissible completion, the inner distribution is the exact empirical cluster bootstrap under pooled or macro accuracy. The four targets are min/max of the .025 and .975 inverse-CDF quantiles. Different extrema may need different witnesses.

## Branch-and-bound
For a box [l,u], intersect each coordinate with [T-sum_{j!=i}u_j, T-sum_{j!=i}l_j]. Empty intersection or infeasible aggregate discards a box. Monotonicity under coupled bootstrap indices provides valid quantile bounds at the tightened lower/upper corners, even when the corners themselves violate the sum. Prune only if neither quantile can improve either incumbent extremum. Binary splitting partitions the remaining integer box; feasible warm starts and leaves supply witnesses. Finite exhaustive search with sound pruning proves exactness; exceeding a node/state limit raises an error rather than returning a purported certificate.

## Exchangeability profile solver
Partition clusters by their fixed denominator. Within a class the bootstrap distribution depends only on the multiset of counts, so enumerate nondecreasing count profiles rather than labelled assignments. Given a sorted candidate sequence, assign each value to an eligible unused interval with minimum upper endpoint (ties by original index). Exchange proof: in a feasible matching, let the current value be assigned to interval A and the greedy interval B be matched to a later value w>=v. Since B has the earliest upper endpoint among eligible intervals, w<=u_B<=u_A, and w>=v>=l_A. Swapping the two assignments preserves feasibility. Inductively the greedy choice is complete. The next value cannot exceed the minimum remaining upper endpoint; suffix sum lower/upper bounds discard impossible partial profiles. Each feasible multiset is generated once. The aggregate constraint is enforced across all classes, and the matching reconstructs a labelled witness. Evaluating each profile once thus yields the same four extrema as labelled enumeration. Worst-case profile count remains combinatorial; when denominators are all distinct, symmetry may give no reduction.

## Empirical results
Original synthetic nine-subject fixture, each count allowed +/-1 within valid bounds and aggregate fixed at 86:
- Independent box outer envelope [23/36,17/18]; aggregate-constrained sharp envelope [37/54,49/54].
- Lower quantile extrema [37/54,41/54]; upper extrema [5/6,49/54].
- Labelled unpruned: 6277 nodes, 3139 feasible assignments, 102 distinct cached distribution solves.
- Branch-and-bound: 2357 nodes, 665 visited leaves, 514 pruned subtrees, 377 distribution solves. Fewer nodes do NOT imply lower cost; the extra bounding solves are a tradeoff.
- Profile solver: 609 generation nodes, 102 profiles and distribution solves. Compared with labelled enumeration, 90.3% fewer counted recursion nodes and 96.8% fewer feasible representatives. Node definitions differ by algorithm; no wall-time speedup claim.
- 160 independent exhaustive outer/inner oracle comparisons, 640 witness checks; 400 additional profile/labelled comparisons, 400 profile-count checks, 1600 witness checks. The two methods use deterministic synthetic small cases. No real EEG or clinical evidence.

Run from repo root: node research-audits/budget-cluster.cjs; node research-audits/cluster-profile.cjs. Both compare freshly computed results with committed JSON. Need larger scaling studies, real public datasets, independent review and a wider novelty search before claiming paper-level originality. Fixed independently trusted aggregate is an assumption, not inferred from the missing evidence. No official benchmark scores or authorship claims.
