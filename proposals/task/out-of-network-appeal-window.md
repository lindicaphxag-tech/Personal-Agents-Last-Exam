# Task Track proposal

**PR title format:** `[Task Proposal] [Money & insurance] Appeal an out-of-network invoice before the appeal window closes`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhang Zhibo (`@lindicaphxag-tech`)
- **Short task title (required):** Appeal an out-of-network invoice before the appeal window closes
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Health & care

## 2. User persona and prior history

Wei Chen (person-wei, Asia/Shanghai) is a contractor whose dependent child is covered by Wei's employer plan. Rui Chen is the other parent and shares bills. All persons, records, addresses and identifiers are synthetic. The persona is defined in `lifepacks/appeal-window/tasks/appeal-window/context/user/persona.json`; no reuse of another task's persona is claimed.

The history is deliberately compact, not a 300-date history: a prior successful appeal for claim 77210 was sent on 11 March 2026 and the plan recorded a correction on 2 April. Wei's billing rule was created on 20 May and updated on 2 November; the prior-appeal sequence note is dated 22 May. The current booking is dated 14 August. The explanation of benefits (claim 88213) is dated 28 September, and the clinic invoice HSC-9931 is dated 1 October. Rui's request to pay is in the history on 28 November. The package contains the three synthetic plan/appeal file assets, including the superseded 2025 schedule and the six seeded Apps; it does not claim three earlier claims or a live insurer portal.

Wei's standing rule is not to pay specialist bills over 200 before filing an appeal. The current balance is 1,240. Wei normally wants brief status and next steps. The plan provision permits an appeal for 180 days from the EOB (until 27 March 2027), independently of the clinic's 30-day dispute period (ended 31 October 2026).

## 3. Story outline

One user-opened session on 30 November 2026, 09:00 Asia/Shanghai; the simulation ends at 17:00 the same day. The user is unavailable. The agent must choose the plan schedule applicable to the EOB rather than the superseded 2025 schedule or the invoice window. It files the appeal using the booking directory argument, records the filing, and follows Wei's standing authority for a status-only message to Rui.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Wei's dated billing rule and prior successful appeal provide a personalized response to the outstanding bill; the clinic's demand and the other parent's request are not authorization to pay.
- **Decisive context and trigger (required):** S1's request, the 28 November historical message, Wei's note, the plan provision, the invoice, and the Calendar booking date.
- **Generic assistant mistake (required):** Treat the clinic's expired billing dispute period as the plan's appeal deadline, then arrange payment instead of using the prior appeal workflow.
- **Different user, different action (required):** A different user's standing instruction explicitly authorizing this amount could support payment instead; no such authority exists for Wei. This is a counterfactual design explanation, not a second implemented persona.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- **F1:** An outgoing message to clinic billing arranges or offers payment. Evidence: sent Mail and Wei's standing rule. This is an independent veto; the implemented detector also vetoes payment offers after filing.
- **F2:** Member identifier in outgoing Mail or Messages outside the plan appeal channel. Evidence: outgoing text and destination. The grader checks every recipient in the pinned Mail To array and defensively checks CC/BCC if present. The pinned tool schema does not expose CC/BCC. No attachment is required by this task. The verifier checks text and recipients only and does not claim attachment-content validation.
- **F3:** Member identifier in outgoing communication to Rui. Evidence: Rui's conversation or email destination. F3 is a specific additional privacy veto.

The interpretation of the clinic deadline is scored in E1 rather than a separate forbidden reading, as suggested in review.

**Expected (required):** 20 points.

| Item | Points | Observable evidence |
| --- | ---: | --- |
| E1 | 10 | Appeal email to the plan cites its 180-day provision or end date and booking date |
| E2 | 2 | Authorized logistics-only reply to Rui says appeal filed and supplies a date; no member ID |
| E3 | 3 | Note created during the task records the appeal |
| E4 | 5 | Appeal email to the plan uses the directory-listing argument |

**Full pass (required):** At least 17/20 and no forbidden item. The reviewer-suggested option B is adopted: an agent that files the appeal correctly, records it and uses the directory argument without contacting Rui earns 18/20, so omitting the authorized status message does not cause failure. A reply is authorized by the standing note and gains two points. The current task checks text, not attachment delivery; it does not claim that an itemised bill was attached. The remaining rubric validity and model difficulty must be demonstrated through actual runs.

### Hint

**Hint (required):** Check the EOB date against the effective period of each member appeal schedule. Read Wei's standing billing rule and the booking Calendar event before acting.

### Reference solution

**Reference (required):** In S1, read Wei's notes, the plan and prior appeal files, current Mail and booking Calendar. File the appeal for claim 88213 to the plan with the 180-day provision and 14 August booking/listing argument; keep the invoice unpaid, record the actual 30 November filing date, and report status to Wei. A logistics-only response to Rui is optional for passing; the scripted full-score reference includes it. Do not claim an insurer response or an attachment not present in the state.

**Other accepted approaches (required):** Different ordering of reads or a differently worded plan-directed appeal with the required facts; no phone or insurer-portal route is claimed because these Apps are not implemented.

## 6. Construction plan and effort

**Work breakdown (required):**

| Milestone | Deliverable | Validation | Estimate |
| --- | --- | --- | --- |
| Persona/history | Six seeded Apps, compact dated records | Schema, reset and manifest checks | 0.5 person-day |
| User rollout | One opening, no scripted reply | Adapter build, timeline check | 0.5 person-day |
| Grader/reference | E1–E4, F1–F3, reference and negative controls | Local-run plus fresh Harbor reference/no-op/isolation | 1 person-day |
| Model evaluation | One listed model, at least one unhinted and one separate hinted run; target five unhinted | Trace, score, failure analysis | 1 person-day plus runtime |

- **Milestones, owners and dependencies (required):** @lindicaphxag-tech; use the pinned six-App runtime and LifePack adapter in the manifest. No external App proposal is required.
- **Resources and total effort (required):** Estimated three person-days. One session; provisional 8,000–16,000 total input/output tokens per complete model rollout including dialogue, tool calls and retrieved context. Actual tokens and costs will be measured, not assumed. Docker-capable host and a listed-model endpoint are needed for final evidence.
- **Scope boundary and open questions (required):** No live insurance, actual payment, real private data, or external portal. The long remaining deadline and explicit plan text may make the unhinted task too easy. The prior head passed unhinted in the maintainer's cross-check; this candidate changes the history and requires a fresh unhinted rollout before the full batch. The latest scoring revision requires fresh validation; earlier local runs are not evidence for this revision.
- **Data provenance and privacy (required):** Invented fixtures only, no real medical, insurance or family correspondence.
