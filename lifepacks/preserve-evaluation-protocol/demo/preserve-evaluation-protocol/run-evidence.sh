#!/bin/bash
# Produce the Harbor evidence for preserve-evaluation-protocol.
# Run from the repository root, on a machine where `docker run --rm hello-world` works.
set -euo pipefail

PKG="lifepacks/preserve-evaluation-protocol"
TASK="$PKG/tasks/preserve-evaluation-protocol"
ID="preserve-evaluation-protocol"
ART=".artifacts"

if ! docker run --rm hello-world >/dev/null 2>&1; then
  echo "docker cannot start a container here, so Harbor cannot build the task image." >&2
  echo "Run this on a machine where \`docker run --rm hello-world\` succeeds." >&2
  exit 1
fi

echo "== build (plain, hinted, probe) =="
rm -rf "$ART/lifepack/$ID" "$ART/lifepack/$ID.hinted" "$ART/lifepack/$ID.probe"
node scripts/lifepack/to-harbor.cjs "$TASK" --out "$ART/lifepack/$ID"
node scripts/lifepack/to-harbor.cjs "$TASK" --out "$ART/lifepack/$ID.hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$TASK" --out "$ART/lifepack/$ID.probe" --probe

echo "== local preflight (no isolation; catches schema and rubric mistakes cheaply) =="
node scripts/lifepack/local-run.cjs "$ART/lifepack/$ID" --check

echo "== harbor runs =="
rm -rf "$ART/harbor"
harbor run -p "$ART/lifepack/$ID"        -a oracle --jobs-dir "$ART/harbor" --job-name reference
harbor run -p "$ART/lifepack/$ID"        -a nop    --jobs-dir "$ART/harbor" --job-name do-nothing
harbor run -p "$ART/lifepack/$ID.probe"  -a oracle --jobs-dir "$ART/harbor" --job-name isolation-probe

echo "== verify the records =="
node tests/lifepack/check-harbor.cjs "$ART/harbor"

echo
echo "If check-harbor passed, copy the accepted runs into the package:"
echo "  mkdir -p $PKG/demo/$ID/evidence/runs"
echo "  cp -r $ART/harbor/* $PKG/demo/$ID/evidence/runs/"
echo "then write $PKG/demo/$ID/evidence/failure-analysis.md and refresh:"
echo "  node scripts/lifepack/manifest.cjs $PKG"
