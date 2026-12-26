#!/usr/bin/env bash
# Run from the repository root with Blender 4.3 and gltfpack 0.23 on PATH.
set -eu
export ARQ_RAW="$(mktemp -d)"
trap 'rm -rf "$ARQ_RAW"' EXIT
mkdir -p assets/mobile
blender -b --factory-startup --python-exit-code 1 --python pipeline/atelier.py
pack_glb() {
  if [ -n "${GLTFPACK_JS:-}" ]; then
    node "$GLTFPACK_JS" -cc -km -mm -kv -vtf "$@"
  else
    gltfpack -cc -km -mm -kv -vtf "$@"
  fi
}
for f in "$ARQ_RAW"/*.glb; do
  name="$(basename "$f")"
  pack_glb -i "$f" -o "assets/arq_$name"
  case "$name" in
    bed.glb|curtains.glb|modular.glb)
      pack_glb -si 0.36 -se 0.003 -sv -i "$f" -o "assets/mobile/arq_$name" ;;
  esac
done
