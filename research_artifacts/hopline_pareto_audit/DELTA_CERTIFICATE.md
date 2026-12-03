# Delta validation of temporal shortest-path certificates under mixed updates

The previous dynamic.py handles monotone restrictions and retiming. This independent extension supports arbitrary mixed edge insertions/removals, cost/duration changes, windows, scheduled rides, and waiting permissions, for a fixed ordered node set, target, time envelope, walk budget, ride cap and first-boarding limit.

## Theorem
Let a verified profile P satisfy P(goal,t,k)=0, 0<=P<=B+1 and P(x)<=c(x,y)+P(y) for every legal transition. Then any feasible path telescopes to P(x)<=path cost. Under an update, removed transitions cannot invalidate this inequality. For a walk with identical endpoints and duration and nondecreasing cost, the inequality holds on the old legal departure set; only the set difference of new legal departure times must be checked. Changed endpoints/duration, lower cost, new rides and newly enabled waiting are checked in full. Legal walk departure sets are built from individual windows before taking their union, so adjacent windows do not allow a traversal across a closure. Consequently delta validation is equivalent to complete validation of the fixed P on the updated graph. An inequality violation disproves reuse of that certificate, not feasibility. If P is valid, a replayed path attaining P proves minimum walking distance; P=B+1 proves budget infeasibility; otherwise the result is unknown, not a claim of optimality. This proof uses a fixed finite integer time graph and nonnegative costs.

## Experiment
{
  "assertions": 10392,
  "graphs": 300,
  "updates": 2100,
  "valid": 1960,
  "invalid": 140,
  "certified_optimal": 2533,
  "certified_infeasible": 5266,
  "unknown": 41,
  "reuse_queries": 7840,
  "full_comparisons_on_valid": 17982,
  "delta_comparisons_on_valid": 1315,
  "by_type": {
    "0": {
      "valid": 300,
      "invalid": 0
    },
    "1": {
      "valid": 268,
      "invalid": 32
    },
    "2": {
      "valid": 288,
      "invalid": 12
    },
    "3": {
      "valid": 289,
      "invalid": 11
    },
    "4": {
      "valid": 280,
      "invalid": 20
    },
    "5": {
      "valid": 275,
      "invalid": 25
    },
    "6": {
      "valid": 260,
      "invalid": 40
    }
  },
  "stress": [
    {
      "nodes": 100,
      "horizon": 1000000,
      "restriction_delta": 0,
      "full": 100,
      "relaxation_detected": true,
      "changed_walks": 1
    },
    {
      "nodes": 1000,
      "horizon": 1000000,
      "restriction_delta": 0,
      "full": 1000,
      "relaxation_detected": true,
      "changed_walks": 1
    },
    {
      "nodes": 5000,
      "horizon": 1000000,
      "restriction_delta": 0,
      "full": 5000,
      "relaxation_detected": true,
      "changed_walks": 1
    }
  ]
}

The independent oracle enumerates forward time states, with exact integer costs and explicit waits. A second independent dense verifier checks every legal transition. The interval delta checker agrees with both full interval verification and dense validity on all 2100 mixed updates. Reuse claims are checked against the forward oracle. Stress cases are synthetic stars, not a real transportation network; comparisons exclude graph cloning, graph validation, scanning unchanged edges and preprocessing. Zero inequality comparisons is not zero work, nor a measured wall-clock speedup. No claim of incremental shortest-path repair, novelty over published dynamic shortest-path methods, or production integration. The experiment ran the function bodies in a JS runtime; reproduce checked-in Node modules with node test_delta_certificate.cjs.
