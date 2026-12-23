import * as THREE from "three";

/** Reúne copias rígidas del mismo material en coordenadas locales del grupo. */
export function instanceStatic(root, exclude = [], partition = () => "") {
  const skip = new Set(exclude);
  const batches = new Map();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  function collect(obj) {
    if (skip.has(obj) || !obj.visible) return;
    if (obj.isMesh && !obj.isInstancedMesh && !obj.material.transparent &&
        !obj.userData.interactId && !obj.children.length) {
      const key = [partition(obj), obj.geometry.id, obj.material.id].join("/");
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(obj);
    }
    for (const child of obj.children) collect(child);
  }
  collect(root);
  const local = new THREE.Matrix4();
  for (const group of batches.values()) {
    if (group.length < 2) continue;
    const { geometry, material } = group[0];
    const batch = new THREE.InstancedMesh(geometry, material, group.length);
    group.forEach((mesh, i) => {
      batch.setMatrixAt(i, local.multiplyMatrices(inverse, mesh.matrixWorld));
      mesh.removeFromParent();
    });
    root.add(batch);
  }
}
