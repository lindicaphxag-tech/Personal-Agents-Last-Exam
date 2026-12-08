# Exact cluster-resampling evidence and partial-observation audit

Research prototype accompanying PALE #109; separate branch, not a modification of the approved rubric or official model validation. AI-assisted implementation; author and maintainer review are required before publication.

## Problem
A seed-fixed Monte Carlo percentile interval can be reproducible without being the exact conditional empirical bootstrap interval. A second issue is that omitted subject evidence changes the estimand if the subject is simply dropped. We instead separate the fixed-data numerical certificate from the sensitivity of that certificate to missing outcomes. The underlying convolution idea is established (e.g. "Bootstrapping Through Discrete Convolutional Methods", https://doi.org/10.1002/asmb.2809); we do not claim that exact bootstrap or stochastic ordering is new.

## Method and proof
For observed subject counts (c_i,n_i), n_i>0, choose m independent uniform draws from the K observed subjects (default m=K). The pooled statistic is sum(c_i)/sum(n_i). The macro statistic is mean(c_i/n_i). For macro mode, scale ratios by the LCM of n_i to represent the numerator and denominator by integers. Compress identical pairs into categories z with multiplicity w_z. Let D_0(0,0)=1. Recurrence:
D_{j+1}(a,b)=sum_z w_z D_j(a-a_z,b-b_z).
Induction on j counts each ordered sequence exactly once, so the total mass is K^m. Reduce the final pairs to rational numbers, aggregate equal ratios, sort by cross multiplication and find the first cumulative mass >= p K^m (integer arithmetic for rational p). This is the inverse-CDF quantile, not an interpolated sample quantile. Time uses sum_j |D_j| times number of distinct categories, plus final rational sorting, ignoring integer bit complexity. Space uses two successive maps. The state cap raises an error rather than silently returning an approximation. Unequal denominators and LCM growth can make the method impractical for large inputs.

## Sharp partial-evidence bounds
Suppose known positive denominators are fixed and each numerator is constrained to integer [l_i,u_i], independently. Couple all admissible completions by using identical resampled indices. For every sequence of indices the lower-endpoint completion has statistic <= that of any completion <= the upper-endpoint completion, for either pooled or macro weighting. This pointwise order implies F_upper(t)<=F_completion(t)<=F_lower(t) and Q_lower(p)<=Q_completion(p)<=Q_upper(p). Both extreme completions are admissible and attain their respective bounds simultaneously for every p. Thus the bounds are sharp over this box. Two exact DP solves suffice rather than enumerating all completions. The outer envelope [Q_lower(.025),Q_upper(.975)] is a sensitivity envelope over conditional bootstrap intervals, not a population confidence interval or a coverage guarantee. Unknown denominators, coupled constraints, non-monotone metrics and subject selection are outside this result.

## Reproduction
From repo root, Node 22, no dependencies:
```sh
node research-audits/exact-cluster-bootstrap.cjs
node research-audits/cluster-sensitivity.cjs
```
The scripts recompute all results and compare to the checked-in JSON receipts.

## Results (synthetic CPU fixture)
- 9 subjects, 12 trials each: 387,420,489 equiprobable ordered resamples; 37 distinct statistic values, 765 transitions, peak 37 DP states. Exact percentile endpoints 13/18 and 31/36, matching the original single seed Monte Carlo receipt.
- 64 deterministic repeated Monte Carlo experiments, 2,048 resamples each, using inverse empirical CDF quantiles: 15 intervals differ from exact endpoints, maximum endpoint discrepancy 1/108. The PR's original Monte Carlo implementation uses a slightly different rank convention; the repeat experiment deliberately uses the inverse-CDF convention for both methods.
- 512 complete distribution comparisons against exhaustive enumeration, 512 permutation checks and 128 independently generated synthetic fixture seeds (equal-size pooled/macro agreement). These are synthetic tests, not clinical validation.
- 902 enumerated small admissible completions, with 16,748 assertions covering CDF and quantile envelopes and a heterogeneous estimand example.
- For a nine-subject example with four perfect one-trial subjects and five zero-accuracy nine-trial subjects, pooled point accuracy is 4/49 while macro accuracy is 4/9; intervals [1/73,7/25] and [1/9,7/9] differ. The target estimand must be fixed before scoring.
- In the original synthetic fixture, losing the outcome count of subject 7 while retaining its denominator widens the sensitivity envelope to [1/2,95/108]. Allowing each known count to vary by one gives [23/36,17/18]. Dropping a subject is a different conditional bootstrap population, not a valid substitute for this bound.

## Limits and next validation
This is a deterministic research prototype and a methodological audit of a synthetic benchmark. It does not establish novelty over all prior work, statistical population coverage, model difficulty, accepted task credit, or authorship. Real subject-level benchmark evaluation, comparisons against published exact-bootstrap algorithms, scaling experiments and independent review are needed before a paper claim. No official rubric has been changed.
