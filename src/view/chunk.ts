import * as THREE from 'three';

const CELL = 36;

/**
 * A hub's ground, cliffs and buildings are each one enormous mesh, so all of every one was drawn whichever way you faced,
 * and in no useful order. This cuts them into squares: what's behind you is skipped, and what's near is drawn first, so
 * what it hides never gets painted. Same triangles, same picture.
 */
export function chunk(root: THREE.Object3D, ground: THREE.BufferGeometry) {
  const todo: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.frustumCulled || Array.isArray(m.material) || m.material.transparent || m.renderOrder) return;
    const g = m.geometry; if (g.index || g.groups.length || m.children.length || g.drawRange.count !== Infinity || !g.getAttribute('position') || g.getAttribute('position').count < 3600) return;
    g.computeBoundingSphere(); if (g.boundingSphere!.radius > 60) todo.push(m);
  });
  for (const m of todo) {
    const g = m.geometry, p = g.getAttribute('position'), n = p.count / 3, cells = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      const X = [0, 1, 2].map((k) => p.getX(i * 3 + k)), Z = [0, 1, 2].map((k) => p.getZ(i * 3 + k)), wide = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)) > CELL * 1.5;
      const key = wide ? 'wide' : `${Math.floor((X[0] + X[1] + X[2]) / 3 / CELL)},${Math.floor((Z[0] + Z[1] + Z[2]) / 3 / CELL)}`, l = cells.get(key); if (l) l.push(i); else cells.set(key, [i]);
    }
    // Scraps aren't worth a trip of their own.
    const lots: number[][] = [], scraps: number[] = []; for (const l of cells.values()) if (l.length < 40) scraps.push(...l); else lots.push(l); if (scraps.length) lots.push(scraps);
    if (lots.length < 3) continue;
    for (const l of lots) {
      const q = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const s = a.itemSize * 3, src = a.array, out = new (src.constructor as Float32ArrayConstructor)(l.length * s); for (let k = 0; k < l.length; k++) for (let j = 0, f = l[k] * s, t = k * s; j < s; j++) out[t + j] = src[f + j]; q.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); }
      const o = new THREE.Mesh(q, m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.customDepthMaterial = m.customDepthMaterial; o.matrixAutoUpdate = false; m.add(o);
    }
    // The whole one stays as the parent, with nothing in it to draw. Others still read the ground's own geometry.
    if (g !== ground) g.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); m.geometry.setDrawRange(0, 0); m.castShadow = false;
  }
}

/**
 * Soft shadow edges take sixteen looks at the shadow map, for every pixel. Nearly all of them are plainly in or out of
 * shadow, so ask the corners and the middle first, and only do the rest along an edge.
 */
export function quickShadows() {
  const C = THREE.ShaderChunk, from = 'vec2 f = fract( uv * shadowMapSize + 0.5 );\n\t\t\tuv -= f * texelSize;\n', at = C.shadowmap_pars_fragment.indexOf(from), end = C.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (at < 0 || end < at || C.shadowmap_pars_fragment.includes('float probe')) return;
  const cut = at + from.length;
  C.shadowmap_pars_fragment = `${C.shadowmap_pars_fragment.slice(0, cut)}
			float probe = texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + 2.0 * texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv, shadowCoord.z );
			if ( probe < 0.5 ) shadow = 0.0; else if ( probe < 4.5 ) {
${C.shadowmap_pars_fragment.slice(cut, end)}
			}
		${C.shadowmap_pars_fragment.slice(end)}`;
}

type Lazy = THREE.Object3D & { at?: Float64Array; on?: THREE.Object3D | null };
/** Three works out where every part of everything is, each frame. Nothing under something hidden needs it, and neither does
 *  anything that hasn't moved since last time. */
export function skipHidden() {
  const P = THREE.Object3D.prototype as THREE.Object3D & { lazy?: boolean }; if (P.lazy) return; P.lazy = true;
  const all = P.updateMatrixWorld;
  P.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean) {
    // Whatever moved while it was away is caught up on when it's back.
    if (!this.visible && !force && this.parent) { this.matrixWorldNeedsUpdate = true; return; }
    all.call(this, force);
  };
  P.updateMatrix = function (this: Lazy) {
    const { position: p, quaternion: q, scale: s } = this, a = this.at;
    if (a && this.on === this.parent && a[0] === p.x && a[1] === p.y && a[2] === p.z && a[3] === q.x && a[4] === q.y && a[5] === q.z && a[6] === q.w && a[7] === s.x && a[8] === s.y && a[9] === s.z) return;
    const b = this.at ??= new Float64Array(10); b[0] = p.x; b[1] = p.y; b[2] = p.z; b[3] = q.x; b[4] = q.y; b[5] = q.z; b[6] = q.w; b[7] = s.x; b[8] = s.y; b[9] = s.z; this.on = this.parent;
    this.matrix.compose(p, q, s); this.matrixWorldNeedsUpdate = true;
  };
}
