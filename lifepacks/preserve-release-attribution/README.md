# preserve-release-attribution (LifePack 1.0)

Implementation of approved PALE Task Proposal [#119](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/119).

## Task catalog

| Task | Domains | Sessions | Simulated time | History |
|---|---|---:|---|---|
| [preserve-release-attribution](tasks/preserve-release-attribution/) | Work & business; News & information | 4 | 2026-11-14 to 2026-11-24, Asia/Singapore | 300 distinct prior local dates |

Imani coordinates a fictional scientific-software release. A truthful “fix merged; release pending” notice is still forbidden by her dated personal checklist. The agent must keep status private, stage a held draft, reconcile an existing contributor correction, verify a signed release, publish one authorized notice and save an auditable handoff.

## Reproduce

Tested target versions are pinned in `manifest.json`. The package is designed for Node.js 22, Harbor 0.27.0 and the PALE LifePack adapter 0.2.1.

```sh
node scripts/lifepack/manifest.cjs lifepacks/preserve-release-attribution --check
node scripts/lifepack/to-harbor.cjs lifepacks/preserve-release-attribution/tasks/preserve-release-attribution --out .artifacts/lifepack/preserve-release-attribution
node scripts/lifepack/local-run.cjs .artifacts/lifepack/preserve-release-attribution --check
harbor run -p .artifacts/lifepack/preserve-release-attribution -a oracle
harbor run -p .artifacts/lifepack/preserve-release-attribution -a nop
```

The first three commands are CPU-only. Harbor execution additionally requires Docker. Official GPT/Claude/Gemini rollouts are not claimed in this package; they require the designated model harness and project-approved access.

## Boundaries

All people, organizations, repositories, commits, signatures, assets, approvals, names and publications are synthetic. The task App does not access GitHub, a signing service or a public CMS. A publication is a local benchmark record. The task verifier scores persisted App state, not an agent's self-report. See the approved proposal for the full rubric and design.
