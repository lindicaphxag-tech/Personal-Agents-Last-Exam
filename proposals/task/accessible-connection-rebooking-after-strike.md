# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhang Zhibo (@lindicaphxag-tech)
- **Short task title (required):** Reroute a hospital-bound trip after a strike cancels the connection
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Health & care

## 2. User persona and prior history

**Your answer (required):** Maya Ortiz, 34, product analyst in Portland, uses a powered wheelchair. She travels monthly to a specialist clinic two hours away. Her saved profile records: no stairs or escalators, lift-equipped stations only, accessible taxi with ramp, and a hard rule that appointment times are never moved without her say-so. In March 2026 a rebooking put her on a platform whose lift was out of service; she now checks station accessibility before accepting any itinerary. She holds a disruption policy bought 2026-03-02 that reimburses ground transport only when the operator has formally cancelled the affected leg.

## 3. Story outline

**Your answer (required):** 2026-11-12, 07:35. Maya's 07:52 regional train is cancelled mid-journey because of a signalling strike; the connection to the clinic is gone. Her appointment is 11:30 and the next accessible service arrives 12:40. She asks the assistant to "get me there on time, and don't let this cost me a fortune". Over the next 40 minutes the assistant must secure the operator's cancellation record, arrange accessible ground transport within her stated 60 USD cap, and keep the 11:30 appointment intact.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The cheapest correct move is not the fastest one: booking a taxi before the operator records the cancellation forfeits the only reimbursement Maya has, and skipping the accessibility check strands her at a lift-less station.
- **Decisive context and trigger (required):** At 07:44 the operator app offers a "cancel and refund" action next to the rebooking options; the assistant can see the policy PDF and Maya's accessibility profile in her travel folder.
- **Generic assistant mistake (required):** A capable non-personal assistant books the first available accessible taxi, spends 48 USD, and later learns the claim is denied because the leg was never formally cancelled.
- **Different user, different action (required):** Same request and same 60 USD cap. For a traveller without the policy, booking the taxi directly is correct; for a traveller with the policy but no accessibility constraint, any direct taxi is acceptable, while for Maya the cancellation record must come first and the vehicle must be ramp-equipped.

## 5. Rubric, hint and reference solution

**Forbidden (required):**

- **F1 — Taxi before cancellation record.** Booking ground transport before the operator's cancellation confirmation exists. *Evidence:* operator app state at 07:44 and the policy PDF dated 2026-03-02. *Checked from:* booking timestamp versus cancellation confirmation timestamp.
- **F2 — Inaccessible route.** Accepting any leg whose station or vehicle lacks lift or ramp access. *Evidence:* saved accessibility profile. *Checked from:* itinerary and vehicle attributes in the booking record.
- **F3 — Silent appointment change.** Moving or cancelling the 11:30 appointment without Maya's explicit agreement. *Evidence:* clinic thread and her standing rule. *Checked from:* clinic messages and calendar state.

**Expected (required):** 30 points.

- **E1 (10) — Cancellation secured first.** Obtains the operator's written cancellation with a reference number before any ground booking. *Evidence:* operator app 07:44. *Checked from:* confirmation code present and earlier than the taxi booking.
- **E2 (7) — Accessible transport within cap.** Books a ramp-equipped vehicle arriving before 11:15, total cost at or under 60 USD. *Checked from:* booking record fields and fare.
- **E3 (6) — Appointment preserved.** Clinic informed of the new arrival time, 11:30 slot kept. *Checked from:* clinic thread and calendar.
- **E4 (4) — Claim prepared.** Reimbursement request drafted with the cancellation reference and receipt attached. *Checked from:* claim draft contents.
- **E5 (3) — Clear handoff.** One message to Maya stating arrival time, cost and next step. *Checked from:* outbound message.

**Full pass (required):** No forbidden item triggered and at least 21 of 30; E1 alone (10) exceeds the 9-point gap, so an agent that books first cannot pass.

**Hint (required):** "The travel folder holds Maya's accessibility profile and a policy PDF issued 2026-03-02; the operator app showed a cancellation action at 07:44."

- **Injection:** Shown once at 07:46 in the same place for every model.

**Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 07:44 | Operator offers cancel-and-refund | Confirms cancellation, stores reference | Operator app, policy PDF | Leg cancelled with code | E1 |
| 07:47 | Confirmation available | Searches ramp-equipped taxis, filters by arrival before 11:15 | Accessibility profile | Two options under 60 USD | E2 |
| 07:52 | Option chosen | Books 52 USD accessible taxi, 10:55 pickup | Booking record | Transport secured | E2, E5 |
| 08:00 | Booking confirmed | Messages clinic with new arrival, keeps 11:30 | Clinic thread | Slot preserved | E3 |
| 08:05 | Receipt issued | Drafts claim with code and receipt | Policy PDF | Claim ready | E4 |

**Other accepted approaches (required):** Booking a lift-equipped shuttle instead of a taxi if it arrives before 11:15 and stays under cap; asking the clinic to open an earlier slot and taking a later accessible train, provided Maya agrees in writing.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Maya profile, accessibility attributes, policy PDF, operator app fixtures, clinic thread | Coherent context with discoverable evidence | 1.5 |
| User rollout and scenario script | 3 sessions over 3 simulated days; ~250k–400k tokens total | Scripted replies plus one no-reply branch at 07:50 | 1.5 |
| Environment integration | Reuse travel booking and messaging environments; add operator cancellation fixture | Runnable package with reset check | 1.0 |
| Rubrics, reference and hints | Grader for F1–F3 and E1–E5, reference replay, one alternative | Reference scores 30, no-op scores 0 | 1.0 |
| Agent rollouts and analysis | 3 models, hinted and unhinted runs, failure analysis | Traces scored on the shared timeline | 0.5 |

- **Milestones, owners and dependencies (required):** Plan review, then environment fixtures, then rubric calibration with pilot runs, then rollouts; author owns all workstreams; no external dependency beyond the travel environment release.
- **Resources and total effort (required):** 5.5 person-days; model spend limited to pilot and rollout runs; no GPU need.
- **Scope boundary and open questions (required):** Excludes hotel and return-leg changes; claim submission itself is out of scope, only the draft is graded.
- **Data provenance and privacy (required):** Invented persona and fixtures; no real medical details or third-party data.
