import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Repeatable random numbers. */
export const dice = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

export type Pt = [x: number, z: number, y?: number];
export const box = (x0: number, z0: number, x1: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const circle = (x: number, z: number, r: number, n = 14, squash = 1, turn = 0): Pt[] => Array.from({ length: n }, (_, i) => { const a = turn - (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r * squash]; });

/**
 * A lump of desert: sheer at the top, broken by ledges, spilling out into rubble at the foot. The
 * outline is walked round in order; a point can carry its own height for the top edge.
 */
export function crag(line: Pt[], top: number, floor: number, { flare = 9, jag = 0.8, cap = false, cliff = 0.62, seed = 1, step = 3.6, ledge = 0.5 } = {}) {
  const r = dice(seed * 7919 + 13), pts: Pt[] = [];
  let area = 0;
  line.forEach(([x, z], i) => { const [u, w] = line[(i + 1) % line.length]; area += x * w - u * z; });
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, (a[2] ?? top) + (((b[2] ?? top) - (a[2] ?? top)) * k) / n]);
  });
  const n = pts.length, sign = area > 0 ? 1 : -1;
  const out = pts.map((_, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], x = (b[1] - a[1]) * sign, z = (a[0] - b[0]) * sign, l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const levels = [0, 0.05, 0.22, 0.24, 0.43, 0.46, cliff, cliff + 0.13, cliff + (1 - cliff) * 0.68, 1];
  // Buttresses run the whole height, so the face has columns as well as layers.
  const rib = pts.map(() => r()), rows = levels.map((t, k) => pts.map(([x, z, y = top], i) => {
    const scree = Math.max(0, (t - cliff) / (1 - cliff)), shelf = [0, 0, 0, 1, 1, 2, 2, 2, 2, 2][k] * ledge;
    const o = k === 0 ? 0 : (rib[i] - 0.35) * jag * 1.5 + (r() - 0.5) * jag * 0.7 + shelf + flare * scree ** 1.35 * (0.75 + rib[i] * 0.5);
    return new THREE.Vector3(x + out[i][0] * o, y + (floor - y) * t + (k && k < 9 ? (r() - 0.5) * jag * 0.8 : 0), z + out[i][1] * o);
  }));
  const pos: number[] = [], tri = (...v: THREE.Vector3[]) => { for (const q of sign > 0 ? v : [v[0], v[2], v[1]]) pos.push(q.x, q.y, q.z); };
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rows[k][i], b = rows[k][j], c = rows[k + 1][j], d = rows[k + 1][i]; if ((i + k) % 2) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } }
  if (cap) { const m = rows[0].reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(n); for (let i = 0; i < n; i++) tri(m, rows[0][(i + 1) % n], rows[0][i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
/** Strip to what the painted surfaces need, faceted. */
export const facet = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (n !== 'position') q.deleteAttribute(n); q.computeVertexNormals(); return q; };
export const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(facet))!;
