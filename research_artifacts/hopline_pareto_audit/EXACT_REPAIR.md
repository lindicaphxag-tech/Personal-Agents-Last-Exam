# Witness-forest repair for capped temporal distances

## Scope and related work
Mixed graph updates are classical, not a new claim: Ramalingam and Reps (1996), https://research.cs.wisc.edu/wpis/abstracts/jalg96.abs.html ; Koenig et al., Lifelong Planning A*, https://doi.org/10.1016/j.artint.2003.12.001 ; D* Lite, https://www.cs.cmu.edu/~maxim/files/DLite_aaai02_abs.htm . This implementation is a correctness-first explicit-state reference for the temporal certificate framework; it does not replace the interval-compressed solver or establish novelty relative to dynamic SSSP.

## Correctness
Let C=B+1. Capped labels are certified by terminal zero, Bellman inequalities and a tight witness forest whose integer rank strictly decreases along each parent. The rank condition excludes self-supporting zero-cost cycles. Under a fixed state envelope, invalidate a parent-forest subtree whenever its parent edge disappears, changes endpoints or increases cost. Retained finite labels are upper bounds via old witness paths whose remaining costs do not increase. Invalidated labels equal C. An unchanged edge between retained states cannot violate the original Bellman inequality. An unchanged edge into an invalidated state cannot introduce a violation because its destination label only increases. Therefore initial violations can occur only on edges leaving invalidated states, or new/changed edges with reduced cost or changed endpoints. Relax those edges, then propagate all strict decreases through incoming edges until the heap is empty. Capped nonnegative integer labels monotonically decrease, so termination is finite. All finite labels remain feasible upper bounds; termination gives every Bellman inequality, hence lower bounds. The capped distances are exact. Reconstruct a goal-rooted tight forest by reverse reachability and check it independently. Invalid old certificates and envelope changes fail closed.

## Evidence
{
  "assertions": 6420,
  "graphs": 400,
  "updates": 2003,
  "states": 120650,
  "changed_states": 14513,
  "heap_full": 49938,
  "heap_repair": 11525,
  "full_relax": 42207,
  "repair_relax": 11490,
  "repair_boundary": 14743,
  "repair_diff": 122890,
  "repair_parent": 21350,
  "full_certificate_scans": 42207,
  "repair_certificate_scans": 42207,
  "invalidated": 8730,
  "repair_more_heap": 0,
  "repair_less_heap": 2003,
  "zero_cycle_controls": 3,
  "tamper_rejections": 5,
  "stress": [
    {
      "nodes": 100,
      "states": 3100,
      "transitions": 2970,
      "full_heap": 3001,
      "repair_heap": 30,
      "full_relax": 2970,
      "repair_relax": 0,
      "boundary": 30,
      "diff": 2970,
      "parent": 2970,
      "invalidated": 30,
      "certificate_scans": 2970
    },
    {
      "nodes": 500,
      "states": 15500,
      "transitions": 14970,
      "full_heap": 15001,
      "repair_heap": 30,
      "full_relax": 14970,
      "repair_relax": 0,
      "boundary": 30,
      "diff": 14970,
      "parent": 14970,
      "invalidated": 30,
      "certificate_scans": 14970
    },
    {
      "nodes": 1500,
      "states": 46500,
      "transitions": 44970,
      "full_heap": 45001,
      "repair_heap": 30,
      "full_relax": 44970,
      "repair_relax": 0,
      "boundary": 30,
      "diff": 44970,
      "parent": 44970,
      "invalidated": 30,
      "certificate_scans": 44970
    }
  ]
}

The random test uses sequential mixed updates, a fresh reverse Dijkstra and independently implemented synchronous dense Bellman-Ford over temporal states. The stress cases use synthetic stars. Counts of heap pops and relaxation scans are not wall-time; diff scanning, parent checks, boundary scans, certificate construction and independent verification add cost. In particular this prototype still builds a dense graph, scans all new edges and validates both certificates. It does not demonstrate an asymptotically output-sensitive implementation or production speedup. Actual JS function execution, not Node CLI/Harbor; reproduce with node test_exact_repair.cjs. No real GTFS data or direct comparison to RR/LPA*/D* Lite yet.
