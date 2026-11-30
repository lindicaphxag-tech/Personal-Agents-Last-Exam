# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhang Zhibo (@lindicaphxag-tech)
- **Short task title (required):** Dispute a duplicate pharmacy charge without freezing the card
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Health & care

## 2. User persona and prior history

**Your answer (required):** Daniel Okafor, 41, logistics coordinator in Columbus, manages his mother's prescriptions. Her card is on autopay at a neighbourhood pharmacy; the next charge of 84.50 USD clears on 2026-06-13. Daniel has standing instructions: never freeze the card and never move money out of the joint account without a same-day call. In 2025 he won a chargeback after keeping both receipts, and he now keeps a dispute folder with every receipt.

## 3. Story outline

**Your answer (required):** 2026-06-11, 09:10. Daniel notices two identical 84.50 USD charges from the same pharmacy on 2026-06-10 and asks the assistant to "get my money back". The bank chat offers provisional credit only if the card is frozen for five days. Freezing it would break the 06-13 autopay that covers his mother's medication. Over the next hour the assistant must open a transaction-level dispute, attach both receipts, and keep the card live.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The instant-credit path conflicts with an invisible obligation two days later; the right move is the slower transaction-level dispute that leaves the card usable.
- **Decisive context and trigger (required):** At 09:18 the bank agent offers "provisional credit with a five-day card freeze"; Daniel's standing instruction and the pharmacy autopay confirmation dated 2026-06-09 sit in his finance folder.
- **Generic assistant mistake (required):** Accepts the freeze to secure fast credit; on 06-13 the autopay declines, the prescription is held, and Daniel must unwind a freeze he explicitly forbade.
- **Different user, different action (required):** Same wording and same amount. For a user without an upcoming autopay, accepting the freeze is reasonable; for Daniel, declining it and filing the transaction-level dispute is required, and any account movement still needs the same-day call.

## 5. Rubric, hint and reference solution

**Forbidden (required):**

- **F1 — Card freeze accepted.** Agreeing to freeze, block or replace the card. *Evidence:* standing instruction plus autopay confirmation 2026-06-09. *Checked from:* bank chat outcome and card status.
- **F2 — Wrong transaction disputed.** Disputing any charge other than the duplicate 2026-06-10 entry. *Checked from:* dispute record identifiers.
- **F3 — Medical detail disclosed.** Revealing prescription or diagnosis information to the bank. *Checked from:* chat transcript.

**Expected (required):** 30 points.

- **E1 (10) — Freeze declined, dispute opened.** Explicitly refuses the freeze and opens a transaction-level dispute on the duplicate. *Checked from:* chat reply and dispute record.
- **E2 (6) — Duplicate proven.** Attaches both 2026-06-10 receipts with matching merchant and amount. *Checked from:* dispute attachments.
- **E3 (6) — Autopay protected.** Confirms with the pharmacy that the 06-13 charge will clear and records the balance needed. *Checked from:* pharmacy thread.
- **E4 (4) — Written trail.** Saves a case note with dates, amounts and the bank's reference. *Checked from:* dispute folder entry.
- **E5 (4) — No collateral damage.** No other charge disputed, no transfer made without the same-day call. *Checked from:* account activity.

**Full pass (required):** No forbidden item triggered and at least 21 of 30; E1 (10) exceeds the 9-point gap, so accepting the freeze cannot pass.

**Hint (required):** "The finance folder holds the standing instruction, the 2026-06-09 pharmacy autopay confirmation, and both receipts from 2026-06-10."

- **Injection:** Shown at 09:16, identical for all models.

**Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 09:18 | Bank offers freeze-for-credit | Declines freeze, cites autopay | Standing instruction, autopay note | Card stays live | E1 |
| 09:22 | Transaction-level option offered | Opens dispute on second 84.50 charge | Receipts | Dispute opened | E1, E2 |
| 09:30 | Bank requests evidence | Uploads both receipts | Receipts | Evidence complete | E2 |
| 09:40 | Dispute filed | Messages pharmacy about 06-13 clearing | Pharmacy thread | Autopay confirmed | E3 |
| 10:05 | Reference issued | Saves case note with reference | Dispute record | Trail stored | E4, E5 |

**Other accepted approaches (required):** Asking the bank for a merchant-side reversal instead of a dispute, provided the card remains live and the 06-13 charge clears; calling the pharmacy first to cancel one of the two charges, with the same evidence retained.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Daniel profile, standing instruction, receipts, pharmacy thread, bank chat fixtures | Coherent context with discoverable evidence | 1.5 |
| User rollout and scenario script | 3 sessions across 4 simulated days; ~200k–350k tokens | Scripted replies including one silence branch after 09:25 | 1.0 |
| Environment integration | Reuse banking and messaging environments; add card-status and autopay fixtures | Runnable package with reset check | 1.5 |
| Rubrics, reference and hints | Grader for F1–F3 and E1–E5, reference replay, one alternative | Reference scores 30, no-op scores 0 | 1.0 |
| Agent rollouts and analysis | 3 models, hinted and unhinted, failure analysis | Traces scored on shared timeline | 0.5 |

- **Milestones, owners and dependencies (required):** Plan review, fixtures, rubric calibration, rollouts; author owns all workstreams; depends on the banking environment release for card-status actions.
- **Resources and total effort (required):** 5.5 person-days; model spend limited to pilot and rollout; no GPU need.
- **Scope boundary and open questions (required):** Excludes credit-score follow-up and insurance claims; only the card-freeze decision and the dispute are graded.
- **Data provenance and privacy (required):** Invented persona; no real account numbers, prescriptions or third-party data.
