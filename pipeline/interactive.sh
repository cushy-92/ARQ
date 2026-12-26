set -eu
mkdir -p /tmp/raw9
for key in "${@:-cab}"; do
 mkdir -p "objects/$key"
 blender -b --factory-startup -t 3 --python-exit-code 1 --python pipeline/interactive.py -- "$key"
 node "${GLTFPACK_JS:-node_modules/gltfpack/cli.js}" -cc -km -kn -kv -vtf -i "/tmp/raw9/$key.glb" -o "objects/$key/model.glb"
done
