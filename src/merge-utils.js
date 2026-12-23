import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mergeStaticChildren(group, disposables) {
  const byMat = new Map();
  for (const child of group.children) {
    if (!child.isMesh || child.isInstancedMesh || child.userData.noMerge) continue;
    if (Array.isArray(child.material)) continue;
    const key = child.material;
    if (!key) continue;
    let arr = byMat.get(key);
    if (!arr) {
      arr = [];
      byMat.set(key, arr);
    }
    arr.push(child);
  }
  for (const [material, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos = [];
    let ok = true;
    for (const m of meshes) {
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      if (g.attributes.position.count === 0) {
        ok = false;
        g.dispose();
        break;
      }
      g.applyMatrix4(m.matrix);
      geos.push(g);
    }
    let merged = null;
    if (ok && geos.length > 1) {
      try {
        merged = mergeGeometries(geos, false);
      } catch (err) {
        merged = null;
      }
    }
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, material);
    mesh.userData.merged = true;
    for (const m of meshes) group.remove(m);
    group.add(mesh);
    if (disposables) disposables.push(merged);
  }
}
