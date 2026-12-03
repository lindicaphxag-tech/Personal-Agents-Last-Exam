# Interval-compressed local certificate verification for dynamic temporal routing

## Scope
Finite discrete-time routing with half-open walk windows, fixed-duration traversal, scheduled rides, optional waiting, and capped nonnegative integer walking-distance objective. The lower-bound certificate is a piecewise-constant potential P(v,t,k), with P(goal,t,k)=0 and 0<=P<=B+1.

## Proof
For every legal transition x -> y with walking cost c, require P(x)<=min(B+1,c+P(y)). Summation telescopes along any feasible path. A replayed query path whose walking cost equals P(source) proves exact optimality; P(source)=B+1 proves budget infeasibility.

Let ΔP(v,k) be the time intervals on which a profile changed. For an unchanged walk e=(u,v,d,c), potentially affected departure times are ΔP(u,k) union (ΔP(v,k)-d), intersected with e's legal departure intervals. For waiting at v, affected times are ΔP(v,k) union (ΔP(v,k)-1), intersected with [start,end-1]. For a scheduled ride, only its fixed departure/arrival matters. All other unchanged inequalities retain their old operands. New or modified edges are checked on all their new legal transitions; deleted edges and removed wait permissions remove constraints; newly added wait permissions require all new wait transitions. Therefore the updated profile remains a valid lower-bound certificate if all local checks pass.

The checker stores a trusted baseline, processes explicit patches transactionally, and commits only after all local obligations pass. It does not claim to detect an update omitted from the patch: a production patch must be authenticated against source snapshot/version IDs or a Merkle commitment. Exactness is query-specific and requires a replayed witness.

## Complexity
After one-time O(V+E+profile-segments) validation and adjacency construction, checks depend on changed edges, changed profile intervals, incident edges and the intersected profile segments—not on the number of integer timestamps inside a constant segment. The verifier does not compute new potentials or generate the patch.

## Evidence
{
  "assertions": 10011,
  "totals": {
    "updates": 1000,
    "states": 74460,
    "edges": 9532,
    "local_comparisons": 7889,
    "full_comparisons": 20590,
    "changed_profile_intervals": 1401,
    "affected_edges": 2441,
    "incident_edges": 2408,
    "rejected_bad_profile": 1,
    "verified_queries": 8000,
    "zero_duration_cases": 4
  },
  "stress": [
    {
      "nodes": 1000,
      "horizon": 1000000,
      "edges": 999,
      "local_comparisons": 1,
      "full_comparisons": 999,
      "changed_intervals": 1,
      "incident_edges": 0,
      "patch_edges": 1
    },
    {
      "nodes": 10000,
      "horizon": 1000000,
      "edges": 9999,
      "local_comparisons": 1,
      "full_comparisons": 9999,
      "changed_intervals": 1,
      "incident_edges": 0,
      "patch_edges": 1
    },
    {
      "nodes": 50000,
      "horizon": 1000000,
      "edges": 49999,
      "local_comparisons": 1,
      "full_comparisons": 49999,
      "changed_intervals": 1,
      "incident_edges": 0,
      "patch_edges": 1
    }
  ]
}

Random tests compare locally accepted updates with an independently implemented explicit time-expanded reverse-Dijkstra oracle and a full interval verifier. Query witnesses are replayed. Stress cases use synthetic star networks with one million integer time points and two-segment profiles. Counts are interval comparisons, not elapsed time. Run with Node: node test_interval_local_certificate.cjs
