#!/usr/bin/env bash
# Build narration once for a feature, then render landscape + portrait, and copy the
# finished MP4s into the app's public/tutorials directory.
#
# Usage: bash videos/lib/make.sh <feature> [voice]
#   <feature>  directory name under videos/ (e.g. deeplink-builder)
#   [voice]    Kokoro voice id (default: af_heart — warm, friendly)
#
# Produces:
#   videos/<feature>/{landscape,portrait}/out/video.mp4
#   public/tutorials/<feature>-landscape.mp4
#   public/tutorials/<feature>-portrait.mp4
set -euo pipefail

FEATURE="${1:?usage: make.sh <feature> [voice]}"
VOICE="${2:-af_heart}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VIDEOS_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_DIR="$(cd "$VIDEOS_DIR/.." && pwd)"
FEATURE_DIR="$VIDEOS_DIR/$FEATURE"
PUBLIC_DIR="$REPO_DIR/public/tutorials"

[ -d "$FEATURE_DIR" ] || { echo "no such feature dir: $FEATURE_DIR" >&2; exit 1; }
mkdir -p "$PUBLIC_DIR"

echo "=== [$FEATURE] generating narration ($VOICE) ==="
node "$SCRIPT_DIR/build.mjs" "$FEATURE_DIR" "$VOICE"

for ORIENT in landscape portrait; do
  DIR="$FEATURE_DIR/$ORIENT"
  [ -d "$DIR" ] || { echo "skip $ORIENT (no dir)"; continue; }
  echo "=== [$FEATURE/$ORIENT] lint + validate ==="
  ( cd "$DIR" && npx -y hyperframes lint && npx -y hyperframes validate --no-contrast )
  echo "=== [$FEATURE/$ORIENT] render ==="
  ( cd "$DIR" && mkdir -p out && npx -y hyperframes render --output "out/video.mp4" --quiet )
  cp "$DIR/out/video.mp4" "$PUBLIC_DIR/${FEATURE}-${ORIENT}.mp4"
  echo "=== copied -> public/tutorials/${FEATURE}-${ORIENT}.mp4 ==="
done

echo "ALL DONE: $FEATURE"
ls -la "$PUBLIC_DIR" | grep "$FEATURE" || true
