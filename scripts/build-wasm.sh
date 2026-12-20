#!/usr/bin/env bash
# Build crates/stylometry-wasm -> website/vendor/stylometry/
# Prefers wasm-pack; falls back to cargo + wasm-bindgen CLI.
# One-time setup (either path):
#   rustup target add wasm32-unknown-unknown
#   cargo install wasm-pack            # heavy, ~minutes
#   # or: cargo install wasm-bindgen-cli   (version must match the
#   #      wasm-bindgen crate in Cargo.lock, else bindgen errors)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CRATE="$ROOT/crates/stylometry-wasm"
OUT="$ROOT/website/vendor/stylometry"
export PATH="$HOME/.cargo/bin:$PATH"

mkdir -p "$OUT"

if command -v wasm-pack >/dev/null 2>&1; then
  echo ">> wasm-pack build -> $OUT"
  wasm-pack build "$CRATE" --target web --release --out-dir "$OUT" --out-name stylometry_wasm
elif command -v wasm-bindgen >/dev/null 2>&1; then
  echo ">> cargo build (wasm32) + wasm-bindgen -> $OUT"
  (cd "$CRATE" && cargo build --release --target wasm32-unknown-unknown)
  wasm-bindgen "$CRATE/target/wasm32-unknown-unknown/release/stylometry_wasm.wasm" \
    --target web --out-dir "$OUT" --out-name stylometry_wasm
else
  echo "ERROR: neither wasm-pack nor wasm-bindgen CLI found." >&2
  echo "Install one (see header of this script), then re-run." >&2
  echo "Plain 'cargo build --target wasm32-unknown-unknown' alone only" >&2
  echo "produces a raw .wasm with no JS glue — not usable from the site." >&2
  exit 1
fi

echo ">> done: $(ls "$OUT")"
