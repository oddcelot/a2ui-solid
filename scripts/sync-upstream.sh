#!/usr/bin/env bash
# Refreshes upstream/ from the A2UI repository.
#
# Usage: scripts/sync-upstream.sh [git-ref]   (default: main)

set -euo pipefail

REF="${1:-main}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

git clone --quiet --depth 1 --branch "$REF" --filter=blob:none --sparse \
  https://github.com/a2ui-project/a2ui.git "$WORK/a2ui"
git -C "$WORK/a2ui" sparse-checkout set conformance/core conformance/adapter conformance/e2e catalogs
COMMIT="$(git -C "$WORK/a2ui" rev-parse HEAD)"

rm -rf "$ROOT/upstream/conformance" "$ROOT/upstream/catalogs"
mkdir -p "$ROOT/upstream/conformance"
cp -R "$WORK/a2ui/conformance/core" "$WORK/a2ui/conformance/adapter" "$WORK/a2ui/conformance/e2e" \
  "$ROOT/upstream/conformance/"
cp -R "$WORK/a2ui/catalogs" "$ROOT/upstream/"

# Keep only the JSON and YAML data; drop the catalog packages' code.
find "$ROOT/upstream/catalogs" \( -name node_modules -o -name src -o -name dist -o -name tests -o -name scripts \) \
  -prune -exec rm -rf {} +
find "$ROOT/upstream/conformance" "$ROOT/upstream/catalogs" -type f ! -name '*.json' ! -name '*.yaml' -delete
find "$ROOT/upstream" -type d -empty -delete

echo "$COMMIT" > "$ROOT/upstream/COMMIT"
echo "Synced upstream/ to a2ui-project/a2ui@$COMMIT"
