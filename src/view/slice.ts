import * as THREE from 'three';

const WIDE = 14;

/**
 * Shadows fall in a box about fifty metres wide around the player, but a hub is a few very large merged meshes, and
 * drawing all of each one into the shadow map is most of what shadows cost. So: put each mesh's triangles in order across
 * the light, and when the shadow map is drawn, hand over only the run of them that could reach the box. Same picture.
 */
export function slice(root: THREE.Object3D, sun: THREE.Vector3) {
  root.updateMatrixWorld(true);
  // Across the light, not along it: the box is long in the direction of the sun.
  const l = Math.hypot(sun.x, sun.z), ax = sun.z / l, az = -sun.x / l, still = new THREE.Matrix4(), V = new THREE.Vector3(), todo: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.geometry.index || m.children.length || !m.matrixWorld.equals(still)) return;
    if (m.geometry.groups.length || m.geometry.getAttribute('position').count < 1500) return;
    m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere!.radius > 45) todo.push(m);
  });
  for (const m of todo) {
    const g = m.geometry, p = g.getAttribute('position'), n = p.count / 3, lo = new Float32Array(n), hi = new Float32Array(n), at = (i: number) => p.getX(i) * ax + p.getZ(i) * az;
    for (let i = 0; i < n; i++) { const a = at(i * 3), b = at(i * 3 + 1), c = at(i * 3 + 2); lo[i] = Math.min(a, b, c); hi[i] = Math.max(a, b, c); }
    // Anything very wide would hold every run open, so those few go in a mesh of their own.
    const all = Array.from({ length: n }, (_, i) => i), wide = all.filter((i) => hi[i] - lo[i] > WIDE), rest = all.filter((i) => hi[i] - lo[i] <= WIDE).sort((a, b) => lo[a] - lo[b] || a - b);
    if (rest.length < 400) continue;
    const pick = (list: number[]) => {
      const q = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const s = a.itemSize * 3, src = a.array, out = new (src.constructor as Float32ArrayConstructor)(list.length * s); list.forEach((t, k) => { for (let j = 0; j < s; j++) out[k * s + j] = src[t * s + j]; }); q.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); }
      return q;
    };
    if (wide.length) { const o = m.clone(false); o.geometry = pick(wide); o.position.set(0, 0, 0); m.add(o); }
    m.geometry = pick(rest);
    const from = Float32Array.from(rest, (i) => lo[i]), range = m.geometry.drawRange;
    m.onBeforeShadow = (_r, o, _c, light) => {
      if (!o.matrixWorld.equals(still)) return;
      let a = Infinity, b = -Infinity;
      for (let i = 0; i < 8; i++) { V.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).unproject(light); const u = V.x * ax + V.z * az; a = Math.min(a, u); b = Math.max(b, u); }
      const find = (u: number) => { let s = 0, e = from.length; while (s < e) { const k = (s + e) >> 1; if (from[k] < u) s = k + 1; else e = k; } return s; };
      range.start = find(a - WIDE - 1) * 3; range.count = Math.max(0, find(b + 1) * 3 - range.start);
    };
    m.onAfterShadow = () => { range.start = 0; range.count = Infinity; };
  }
}
