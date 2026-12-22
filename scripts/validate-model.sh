#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

cd "$ROOT"
tsc --outDir "$OUT" \
  --strict \
  --target ES2020 \
  --module commonjs \
  --moduleResolution node \
  src/features/management-flight-simulator/model/types.ts \
  src/features/management-flight-simulator/model/defaults.ts \
  src/features/management-flight-simulator/model/simulate.ts \
  src/features/management-flight-simulator/model/kpiRegistry.ts

cp tests/model-smoke.test.cjs "$OUT/model-smoke.test.cjs"
cd "$OUT"
MFS_PAGE="$ROOT/public/management-flight-simulator.html" node model-smoke.test.cjs
