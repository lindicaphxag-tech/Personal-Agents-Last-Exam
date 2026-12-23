# appeal-window — maintainer-response candidate

This is a **draft** revision of [PALE #316](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/316), based on head 770cf774ae941918e43dd4e361444032863965a6. It responds to the maintainer's December 20 cross-check. The historical 18/20 model runs belong to that earlier head, not this revision.

## Changes

- Superseded 2025 and effective 2026 plan schedules require date-based selection; the note no longer gives away which deadline governs.
- The EOB contains the fictional member identifier. A standing note explicitly authorizes a dated, status-only message to Rui.
- One session replaces the previous empty second session. The scoring checks the actual filing date, including both November 30 and 30 November.
- The governing-window markers no longer accept an EOB date alone or an approximate month.
- Workspace metadata is generated from the same identities as the seeds, correcting stale cross-task metadata.

## Evidence status

Run `node tasks/appeal-window/tests/test_payment_intent.cjs` and `node tasks/appeal-window/tests/test_review_regressions.cjs` from this package directory. Local direct assertions cover payment-intent boundaries, identity consistency, asset digests, dates and privacy. These are **not** Harbor runs or model evaluations.

The original dependency pins are retained. The package manifest's own file hashes are refreshed locally, but upstream adapter build, dependency compatibility, isolation, real designated-model difficulty and artifact archiving remain unverified in this environment. The maintainer requested a first unhinted rollout before the full batch. Do not submit as implementation-ready until those checks pass and the updated branch is reviewed.

All records and identifiers are synthetic. The verifier checks outgoing text and recipients only; it does not assert attachment content coverage. No file attachment is necessary to complete the task; attachment-specific privacy guarantees remain outside the current evidence.
