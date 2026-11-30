# Evidence for preserve-evaluation-protocol

This directory is where the run records for this task belong. It is empty, and that is
deliberate: the records have to come from a real `harbor run` against the task `Dockerfile`,
and the machine this package was built on cannot build a container image (it is an
unprivileged container without `CAP_SYS_ADMIN`, so `docker build` stops at `unshare`).

`local-run.cjs` is **not** a substitute. It follows Harbor's order with plain processes, has
no isolation, and its own README says so.

## What to run

From the repository root, on a machine that passes `docker run --rm hello-world`:

```sh
bash lifepacks/preserve-evaluation-protocol/demo/preserve-evaluation-protocol/run-evidence.sh
```

The script builds the task twice (plain and isolation probe), runs the reference solution,
the do-nothing agent and the probe, checks the run records, and prints the directory to copy
from. It does not invent anything: if a step fails it stops.

## What belongs here when it is done

```
demo/preserve-evaluation-protocol/evidence/
├── failure-analysis.md          what each agent got right and wrong, and why
├── manifest.json                which runs are included
└── runs/
    ├── harbor-reference-N/      job-config.json, job-result.json, trial/…
    ├── harbor-do-nothing-N/     the same, for the do-nothing agent
    └── harbor-isolation-probe-1/ the probe: read steps/<session>/agent/oracle.txt
```

## Check before copying

```sh
node tests/lifepack/check-harbor.cjs .artifacts/harbor
```

Only copy the runs it accepts. A run that half-failed is still evidence and should be
included — with the failure described in `failure-analysis.md` — but a run that did not
produce a verifier outcome is not.

## Why this is not filled in already

Filling it in from `local-run.cjs` output would produce a directory that looks like Harbor
evidence and is not. That would be worse than an empty directory, because a reviewer would
have to discover the difference.
