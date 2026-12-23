import * as THREE from 'three';
import { cel, blot } from './paint';

type V3 = [number, number, number];
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
/** A side view, given depth. Points run nose to tail as [along, up]; the nose points down +z. */
const slab = (pts: [number, number][], wide: number, round = 0.08) => {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](z, y));
  return new THREE.ExtrudeGeometry(s, { depth: wide - round * 2, bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(wide - round * 2) / 2).rotateY(-Math.PI / 2);
};
const arch = (at: number, r: number): [number, number][] => [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 6) * Math.PI; return [at - Math.cos(a) * r, 0.36 + Math.sin(a) * r]; });

/** A big old finned cruiser, 2.2 by 5.2, sat on the ground at the origin with its nose down +z. In pieces, so one can come apart. */
export function cruiser(paint: THREE.Material, trim: THREE.Material, lamp: THREE.Material, tail: THREE.Material, open = false) {
  const chrome = cel(0xcfc6e0, { emissive: 0x2a2440 }), dark = cel(0x1c1430), glass = cel(0x4aa2b0, { emissive: 0x124a56 }), wall = cel(0xf2e6d4), shine = cel(0x8fd6d8, { emissive: 0x2a5a60 });
  const hull = new THREE.Group(), hood = new THREE.Group(), cab = new THREE.Group();
  // The flanks, with wheel arches cut out of them, over a dark floor.
  put(hull, slab([[-2.5, 0.42], ...arch(-1.6, 0.56), ...arch(1.6, 0.56), [2.42, 0.4], [2.52, 0.62], [2.44, 0.92], [0.9, 1.06], [-1.3, 1.06], [-2.3, 1.0], [-2.54, 0.8]], 2.16, 0.09), paint);
  put(hull, new THREE.BoxGeometry(1.7, 0.34, 4.6), dark, [0, 0.42, 0]);
  for (const s of [-1, 1]) {
    put(hull, new THREE.BoxGeometry(0.05, 0.07, 3.5), trim, [s * 1.09, 0.8, -0.35]); put(hull, new THREE.BoxGeometry(0.05, 0.16, 1.4), trim, [s * 1.09, 0.88, -1.6]); put(hull, new THREE.BoxGeometry(0.06, 0.1, 2), chrome, [s * 1.07, 0.4, 0]);
    put(hull, new THREE.BoxGeometry(0.02, 0.5, 0.03), dark, [s * 1.085, 0.74, 0.72]); put(hull, new THREE.BoxGeometry(0.02, 0.5, 0.03), dark, [s * 1.085, 0.74, -0.7]); put(hull, new THREE.BoxGeometry(0.07, 0.05, 0.22), chrome, [s * 1.1, 0.94, -0.45]);
    put(hull, new THREE.CylinderGeometry(0.21, 0.24, 0.14, 12).rotateX(Math.PI / 2), chrome, [s * 0.74, 0.76, 2.5]); put(hull, new THREE.SphereGeometry(0.17, 10, 6).scale(1, 1, 0.6), lamp, [s * 0.74, 0.76, 2.56]);
  }
  // A grin at the front, a bar at the back.
  put(hull, new THREE.CapsuleGeometry(0.11, 2.05, 3, 8).rotateZ(Math.PI / 2), chrome, [0, 0.42, 2.58]); put(hull, new THREE.CapsuleGeometry(0.11, 2.05, 3, 8).rotateZ(Math.PI / 2), chrome, [0, 0.46, -2.56]);
  for (const x of [-0.6, 0.6]) put(hull, new THREE.SphereGeometry(0.16, 8, 6), chrome, [x, 0.5, 2.62]);
  put(hull, new THREE.BoxGeometry(1, 0.2, 0.06), dark, [0, 0.72, 2.52]); for (let i = 0; i < 6; i++) put(hull, new THREE.BoxGeometry(0.05, 0.2, 0.05), chrome, [-0.42 + i * 0.168, 0.72, 2.56]); put(hull, new THREE.BoxGeometry(0.5, 0.17, 0.03), wall, [0, 0.72, -2.58]);
  put(hull, new THREE.BoxGeometry(1.5, 0.05, 1), paint, [0, 1.1, -1.8]);
  if (open) { put(hull, new THREE.BoxGeometry(1.6, 0.1, 1.6), dark, [0, 1.08, 1.55]); for (const [x, z] of [[-0.35, 1.2], [0.35, 1.2], [-0.35, 1.8], [0.35, 1.8]]) put(hull, new THREE.CylinderGeometry(0.16, 0.18, 0.22, 8), lamp, [x, 1.14, z]); put(hull, new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), chrome, [0, 1.18, 1.5]); }
  // The lid, with a rocket on it.
  put(hood, slab([[-0.86, 0], [0.86, -0.12], [0.8, 0.02], [0.3, 0.13], [-0.86, 0.16]], 1.76, 0.05), paint); put(hood, new THREE.BoxGeometry(0.16, 0.06, 1.5), trim, [0, 0.12, -0.05], [0.08, 0, 0]); put(hood, new THREE.ConeGeometry(0.06, 0.42, 6).rotateX(Math.PI / 2), chrome, [0, 0.16, 0.72]);
  // A bubble to sit under: screen, roof and a pillar at each corner.
  put(cab, slab([[-1.12, 0], [1.02, 0], [0.62, 0.62], [0.3, 0.72], [-0.66, 0.72]], 1.72, 0.1), glass); put(cab, slab([[-0.86, 0.66], [0.42, 0.66], [0.3, 0.78], [-0.66, 0.8]], 1.7, 0.05), paint);
  for (const s of [-1, 1]) { put(cab, new THREE.BoxGeometry(0.07, 0.76, 0.09), paint, [s * 0.83, 0.34, 0.84], [-0.56, 0, 0]); put(cab, new THREE.BoxGeometry(0.07, 0.7, 0.16), paint, [s * 0.84, 0.36, -0.32]); put(cab, new THREE.BoxGeometry(0.07, 0.84, 0.16), paint, [s * 0.83, 0.34, -0.98], [0.62, 0, 0]); }
  for (const s of [-1, 1]) for (const [z, w] of [[0.32, 0.13], [0.1, 0.05], [-0.62, 0.1]]) put(cab, new THREE.BoxGeometry(0.01, 0.5, w), shine, [s * 0.865, 0.34, z], [0.5, 0, 0]);
  for (const [x, w] of [[0.3, 0.16], [0.08, 0.06]]) put(cab, new THREE.BoxGeometry(w, 0.56, 0.01), shine, [x, 0.36, 0.905], [-0.575, 0, 0.35]);
  put(cab, new THREE.CylinderGeometry(0.012, 0.018, 1, 4), chrome, [0.78, 1, -0.9], [-0.25, 0, 0]);
  const fins = [-1, 1].map((s) => { const f = new THREE.Group(); put(f, slab([[1.1, -0.3], [-0.72, -0.3], [-0.92, 0.42], [-0.7, 0.44], [0.1, 0.05]], 0.17, 0.04), paint); put(f, new THREE.ConeGeometry(0.13, 0.42, 8).rotateX(-Math.PI / 2), tail, [0, 0.0, -0.95]); put(f, new THREE.TorusGeometry(0.13, 0.03, 5, 10), chrome, [0, 0, -0.76]); put(f, new THREE.BoxGeometry(0.19, 0.04, 1.1), trim, [0, -0.1, -0.1], [0.24, 0, 0]); return f; });
  const wheels = [-1.6, 1.6].flatMap(() => [-1, 1]).map((s) => { const w = new THREE.Group(); put(w, new THREE.CylinderGeometry(0.45, 0.45, 0.28, 14).rotateZ(Math.PI / 2), dark); put(w, new THREE.CylinderGeometry(0.33, 0.33, 0.3, 14).rotateZ(Math.PI / 2), wall); put(w, new THREE.CylinderGeometry(0.23, 0.23, 0.32, 12).rotateZ(Math.PI / 2), chrome); put(w, new THREE.SphereGeometry(0.1, 8, 5), trim, [s * 0.15, 0, 0]); return w; });
  const HOOD: V3 = [0, 1.08, 1.55], CAB: V3 = [0, 1.08, -0.35], fin = (s: number): V3 => [s * 0.98, 1.16, -1.72], wheel = (i: number): V3 => [(i % 2 ? 1 : -1) * 0.96, 0.45, i < 2 ? -1.6 : 1.6];
  return { hull, hood, cab, fins, wheels, HOOD, CAB, fin, wheel };
}
/** One in good order. */
export function parked(paint: THREE.Material, trim: THREE.Material, lamp: THREE.Material, tail: THREE.Material) {
  const c = cruiser(paint, trim, lamp, tail), g = new THREE.Group(); c.hood.position.set(...c.HOOD); c.cab.position.set(...c.CAB); c.fins.forEach((f, i) => f.position.set(...c.fin(i ? 1 : -1))); c.wheels.forEach((w, i) => w.position.set(...c.wheel(i)));
  g.add(c.hull, c.hood, c.cab, ...c.fins, ...c.wheels, blot(2.5, 5.5)); return g;
}
