# Monotone incremental interval repair for temporal minimum-cost routing

## Scope
Maintain a piecewise-constant value profile P(v,t,k): minimum remaining walking cost from node v at integer time t, with k rides already used, to a fixed target before the horizon. The graph has half-open walk availability windows, fixed walk durations and nonnegative walking costs, scheduled rides, node-specific waiting permissions, a maximum ride count, a first-boarding deadline and a walking-cost budget B. Values are capped at B+1.

This prototype supports **monotone additions only**: new walk/ride transitions, lower walking costs on an existing walk with unchanged endpoints and duration, expanded walk availability windows, and newly enabled waiting. It rejects deletions, cost increases, contracted windows, duration changes, ride retiming, node-set changes and horizon changes. It is not a fully dynamic shortest-path algorithm.

## Algorithm
1. Seed relaxations from every newly added or improved transition. For a walk e=(u,v,d,c), intersect each destination profile segment [a,b] with the legal departure interval [a-d,b-d], then apply P(u,t,k) <- min(P(u,t,k), min(B+1,c+P(v,t+d,k))). For a ride, relax its single departure state. For a new wait permission, relax all one-tick wait predecessors.
2. Every strict profile decrease creates an interval event. Propagate it backwards through incoming walks (shift by -d), incoming scheduled rides (fixed arrival/departure), and waiting predecessors (shift by -1).
3. Update only the affected profile segments. A state interval is enqueued only when its value strictly decreases. Nonnegative integer values bounded by B+1 imply termination on the finite discrete horizon.
4. Submit the changed edges, changed profile intervals and added waiting permissions to the independent interval-local certificate checker. Commit the new profile only if the checker accepts the patch.
5. For a query, find a path through tight transitions P(x)=c+P(y), replay it, and require its walking cost to equal P(source). A value B+1 certifies infeasibility within budget.

## Correctness argument
Initially P is exact for the old graph. A monotone update preserves every old feasible path, so the old profile remains an upper bound on the new optimum. Each relaxation uses a legal new-graph transition plus a currently realizable suffix, so it only replaces a label with the cost of a feasible path; the upper-bound property is preserved.

At termination, every newly introduced transition has been seeded, and every strict decrease has been propagated to all predecessor transitions whose successor profile could have changed. Thus every Bellman inequality for the updated graph holds. Summing these inequalities along any feasible path proves P(source) is a lower bound on every feasible path cost. Combining the lower and upper bounds gives exact capped distances. A query witness attaining P proves optimality. The argument relies on complete update patches, fixed state envelope, nonnegative costs, integer time, and monotone updates.

## Evidence
{
  "assertions": 5411,
  "totals": {
    "graphs": 180,
    "updates": 540,
    "states": 34218,
    "edges": 4832,
    "relaxed_intervals": 795,
    "relaxed_ticks": 1811,
    "queue_pops": 795,
    "seed_intervals": 955,
    "profile_patch_intervals": 368,
    "verified_queries": 2700,
    "full_comparisons": 10802
  },
  "stress": [
    {
      "nodes": 1000,
      "horizon": 1000000,
      "edges": 999,
      "relaxed_intervals": 1,
      "relaxed_ticks": 1000000,
      "queue_pops": 1,
      "profile_patches": 1,
      "full_comparisons": 1000
    },
    {
      "nodes": 10000,
      "horizon": 1000000,
      "edges": 9999,
      "relaxed_intervals": 1,
      "relaxed_ticks": 1000000,
      "queue_pops": 1,
      "profile_patches": 1,
      "full_comparisons": 10000
    },
    {
      "nodes": 50000,
      "horizon": 1000000,
      "edges": 49999,
      "relaxed_intervals": 1,
      "relaxed_ticks": 1000000,
      "queue_pops": 1,
      "profile_patches": 1,
      "full_comparisons": 50000
    }
  ]
}

The randomized differential tests compare every profile against an independent explicit time-expanded reverse-Dijkstra oracle, then run an independent full interval Bellman verifier and replay query witnesses. The stress graph uses synthetic stars, a horizon of one million time points and two-segment profiles. Operation counts are not wall-clock measurements.

## Related work and novelty boundary
- Bilò et al., *Partially Dynamic Algorithms for Single-Source Temporal Paths* (arXiv:2611.06387, 2026), maintain earliest-arrival times from a fixed source under temporal-arc insertions/deletions. This prototype instead maintains minimum walking-cost-to-fixed-target profiles with bounded rides, availability windows, waiting permissions and local lower-bound certificates. The overlap is incremental temporal graph maintenance; earliest-arrival dynamic maintenance is not a novelty claim here.
- Bazgan et al., *A general label setting algorithm and tractability analysis for the multiobjective temporal shortest path problem*, Networks 85(1), 2025, develop a static multiobjective temporal label-setting framework and incorporate minimum waiting constraints. This prototype does not claim to introduce multiobjective temporal shortest paths; its current algorithm is scalar-cost and monotone-dynamic.
- General dynamic shortest-path algorithms and incremental/decremental label maintenance are established. The research claim to investigate is the combination of interval-compressed value profiles, monotone backward repair, query-specific proof-carrying certificates, and the particular resource-constrained temporal model. A complete novelty review and comparisons with strong dynamic baselines remain required.

## Limitations and next experiments
No real GTFS feed has yet been imported. The benchmark is synthetic and the stress cases are stars. The update algorithm is monotone-only; fully dynamic deletions/increases need witness-based invalidation and repair. Next: compare against full interval re-solving and explicit time-expanded Dijkstra on real GTFS-derived networks; report wall time, memory, segment counts, update density, query latency and proof-checking cost; test adversarial cascades and large Pareto frontiers.
