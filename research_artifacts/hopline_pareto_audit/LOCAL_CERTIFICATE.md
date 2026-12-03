# Sparse patch certification of exact dynamic distance labels

This is a verifier for explicit finite directed state graphs with nonnegative capped integer costs, including the time-expanded graph of exact_repair.cjs. It is not a new general dynamic shortest-path algorithm. The old exact certificate (Bellman lower bounds and depth-ranked witness forest) is checked once and kept in a private closure. New graph and label values are defined by the explicit patch, not by an untrusted replacement snapshot.

## Locality theorem
Let S be the set of changed distance labels. Let A be the closure under old witness-forest descendants of S and of vertices whose old parent edge is deleted, redirected or increased in cost. To verify the new Bellman inequalities, it suffices to inspect new/changed edges and old incident edges of S, applying the edge patch first. All other inequalities retain the old labels and edge costs. For upper bounds, outside A, each old witness path stays outside A and all its edges remain present with costs no larger than before; its distance labels are unchanged. Thus it is a valid upper bound without rechecking that path. Inside A, every finite label requires a tight outgoing edge ending either outside A at a finite label, or inside A at a strictly lower witness rank. This prevents self-supporting zero-cost cycles and yields a finite path to a goal or an intact old witness. Saturated labels need no witness. The two bounds prove exact capped distances. Soundness assumes the initial private snapshot and patch-defined graph are authoritative; a malicious omission from the patch is not a certified statement about an external graph. The verifier does not generate optimal labels or patches.

## Complexity and limits
After one-time O(V+E) validation/index construction, the check touches changed edges, adjacency of changed labels, old-forest descendants of the affected roots and their supplied witnesses. The checked patch is against the same immutable base each time. No output-sensitive total repair claim: producing the explicit patch, obtaining the new labels and witness patch, and updating the trusted snapshot for successive revisions may be expensive; the test generator deliberately obtains a fresh full oracle and computes the diff independently. The random tests are general explicit graphs, not real transit data. Operation counts exclude initial indexing, patch generation and oracle solve; no elapsed time claim. The tested JS function bodies were executed directly, not Node CLI.

## Evidence
{
  "assertions": 5417,
  "updates": 1200,
  "states": 14236,
  "edges": 33820,
  "local_bellman": 16675,
  "local_witness": 2117,
  "local_affected": 3580,
  "local_incident_visits": 20714,
  "local_forest_visits": 1637,
  "local_edge_patch": 11192,
  "local_label_patch": 3293,
  "rejected_tamper": 1812,
  "attempted_tamper": 1812,
  "zero_cycle_cases": 2,
  "stress": [
    {
      "states": 1000,
      "full_bellman": 999,
      "local_bellman": 1,
      "local_witness": 1,
      "affected": 1,
      "patch": 1,
      "incident_visits": 1,
      "forest_visits": 0
    },
    {
      "states": 10000,
      "full_bellman": 9999,
      "local_bellman": 1,
      "local_witness": 1,
      "affected": 1,
      "patch": 1,
      "incident_visits": 1,
      "forest_visits": 0
    },
    {
      "states": 50000,
      "full_bellman": 49999,
      "local_bellman": 1,
      "local_witness": 1,
      "affected": 1,
      "patch": 1,
      "incident_visits": 1,
      "forest_visits": 0
    }
  ]
}
