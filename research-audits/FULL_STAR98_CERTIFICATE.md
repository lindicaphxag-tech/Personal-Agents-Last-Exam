# Whole-dataset certified empirical bootstrap by directed score quantization

Research prototype; AI-assisted implementation, requires human author and external review. Independent of the approved PALE task. Prior exact convolution and directed rounding methods are established; no priority or paper acceptance is claimed.

For positive fixed denominators, the pooled ratio is <= p/q iff the sum of signed scores s_i=q c_i-p n_i is <=0. For integer grid width h, floor(s_i/h) <= s_i/h <= ceil(s_i/h). Couple all three sums using the same iid sampled indices. Then P(sum ceil <=0) <= F(p/q) <= P(sum floor <=0).

For each rounded score law, start with mass M=2^50. At each step convolve nonnegative integer mass by integer category multiplicities and divide each coefficient by K using floor. Induction gives coefficientwise lower bounds on M times the true probabilities. If retained total mass is R and mass on accepted states is A, the true rounded CDF lies in [A/M,(A+M-R)/M]. Dropping zero ends of the array is exact; all lost mass is accounted for. Each convolution coefficient is at most K*M, so the implementation checks the int64 overflow condition. Threshold decisions use integer cross-products. Intersection of valid certificates at multiple resolutions remains valid. The quantile bounds follow from F(t)<alpha implying Q(alpha)>t, and F(t)>=alpha implying Q(alpha)<=t.

Results on STAR98 (statsmodels 0.14.6, numpy 2.3.5): 303 districts jointly, 267611 trials, 108418 successes, 300 exhaustive small-instance checks, 31 whole-dataset CDF calls, about 14.74 seconds total in one local CPU run. Certified conditional percentile brackets (0.356,0.360] and (0.451,0.457]. The data are real education counts, not EEG. This is not a population coverage guarantee, an exact full-distribution calculation or a clinical result. Runtime depends on score range, precision, and distribution; arbitrary precision refinement and direct published-method comparisons are future work. No official model rollout, accepted credit or authorship is claimed.

Run python research-audits/full_star98_certificate.py in an environment with the stated versions installed. It checks the count digest and endpoint receipts. No paid model or GPU used.

## Refined whole-data receipt (2026-12-08)

Run the original script first, then `python research-audits/refine_star98.py`. Seven additional CDF calculations at width 1250 and denominator 1000 took about 25.30 seconds in one local CPU run, yielding Q(.025) in (0.358,0.360] and Q(.975) in (0.453,0.455]. The endpoint checks are F_U(.358)=0.02486016562962412, F_L(.360)=0.025678036494603873 (width 2500), F_U(.453)=0.9744151868203668, F_L(.455)=0.9756046907304103. The width of each quantile enclosure is now 0.002, not a claim about population coverage. Prior art explicitly includes mathematical error bounds for discrete convolution bootstrap (https://doi.org/10.1002/asmb.2809); a comparative novelty claim remains open.
