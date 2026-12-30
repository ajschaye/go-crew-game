#!/bin/sh
# Shrinks the models for the web: sh art/pack.sh FROM_DIR public/models
set -e
tool="npx --yes @gltf-transform/cli@4"
mkdir -p "$2"
for file in "$1"/*.glb; do
  name=$(basename "$file" .glb)
  case $name in
    truck|plane|van|sedan|taxi|suv) $tool meshopt "$file" "$2/$name.glb" --level medium >/dev/null ;;
    *)
      $tool weld "$file" "/tmp/$$-$name.glb" >/dev/null
      # The people the child works with are seen close up, so they keep more detail.
      case $name in firefighter|partner|crew) ratio=0.7 ;; *) ratio=0.45 ;; esac
      $tool simplify "/tmp/$$-$name.glb" "/tmp/$$-$name.glb" --ratio $ratio --error 0.002 >/dev/null
      $tool meshopt "/tmp/$$-$name.glb" "$2/$name.glb" --level medium >/dev/null
      rm "/tmp/$$-$name.glb" ;;
  esac
done
