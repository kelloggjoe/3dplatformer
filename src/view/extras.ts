import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet, join } from '../sim/hubs/crag';
import { cel, fuse, taper } from './paint';

type V3 = [number, number, number];
interface Drawn { root: THREE.Object3D; sync?: (p: Prop, t: number, dt: number, cam: THREE.Camera) => void }
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const ringMat = (color: number, opacity = 0.8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

/** Everything the second lot of hats needs drawing. */
export const EXTRA: Record<string, (q: Prop) => Drawn> = {
  /** One of the herd: big, woolly and in a hurry. Flat enough on top to ride. */
  beast(q) {
    const root = new THREE.Group(), body = new THREE.Group(), lead = q.a === 0; root.add(body);
    const hide = cel(lead ? 0x8a4a3a : [0xa8683c, 0x8e5636, 0xbf8450][q.a % 3]), wool = cel(lead ? 0x5a2c34 : 0x6a3e2e), horn = cel(0xf2e2bc), dark = cel(0x2e1c24), pad = cel(lead ? 0xb5472f : 0x3f8a8c);
    put(body, facet(new THREE.DodecahedronGeometry(1, 0).scale(1.25, 0.85, 2.1)), hide, [0, 1.25, -0.4]); put(body, facet(new THREE.IcosahedronGeometry(1, 1).scale(1.4, 1.05, 1.3)), wool, [0, 1.25, 1]);
    // A blanket, so there's no doubt where feet go.
    put(body, B(2.3, 0.16, 3), pad, [0, 2.03, -0.3]); for (const z of [-1.7, 1.1]) put(body, B(2.34, 0.18, 0.22), horn, [0, 2.04, z]); for (const s of [-1, 1]) put(body, B(0.1, 0.8, 2.7), pad, [s * 1.18, 1.7, -0.3], [0, 0, s * 0.12]);
    const head = new THREE.Group(); head.position.set(0, 1.35, 2.3); body.add(head);
    put(head, facet(new THREE.DodecahedronGeometry(0.62, 0).scale(1, 1, 1.2)), wool); put(head, C(0.4, 0.28, 0.8, 6), hide, [0, -0.25, 0.65], [1.35, 0, 0]);
    for (const s of [-1, 1]) { put(head, taper([[s * 0.4, 0.2, 0], [s * 1.1, 0.25, 0.1], [s * 1.35, 0.9, 0.2]], [0.2, 0.15, 0.02], 6), horn); put(head, new THREE.OctahedronGeometry(0.1), cel(0xffd070, { emissive: 0xff9030 }), [s * 0.42, 0.12, 0.55]); }
    fuse(head);
    const legs = [[-0.7, 1.2], [0.7, 1.2], [-0.7, -1.5], [0.7, -1.5]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 1.05, z); put(l, C(0.24, 0.16, 1.1, 6), dark, [0, -0.5, 0]); body.add(l); return l; });
    fuse(body, false, [head, ...legs]);
    return { root, sync: (_, t) => { const w = t * 9 + q.a * 1.7; head.rotation.x = Math.sin(w) * 0.12; body.rotation.x = Math.sin(w) * 0.03; legs.forEach((l, i) => { l.rotation.x = Math.sin(w + [0, 0.7, 3.2, 3.9][i]) * 0.75; }); } };
  },
  boulder(q) {
    const root = new THREE.Group(), g = new THREE.IcosahedronGeometry(q.size, 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 2.1 + y * 1.3) * Math.sin(z * 1.9 - y) * 0.09; p.setXYZ(i, x * k, y * k, z * k); }
    const roll = put(root, facet(g), cel(0xb86a48)); for (let i = 0; i < 3; i++) put(roll, new THREE.TorusGeometry(q.size * 1.0, 0.13, 4, 26), cel([0xe8b070, 0x7c3a36, 0xe8b070][i]), [0, 0, 0], [0, Math.PI / 2 + (i - 1) * 0.5, 0]);
    return { root, sync: (p2) => { roll.rotation.z = -p2.a; } };
  },
  /** Half hare, half antelope, all nerves. */
  hare() {
    const root = new THREE.Group(), g = new THREE.Group(), fur = cel(0xd9a873), pale = cel(0xfff0d4), dark = cel(0x3a2230), horn = cel(0xf6e6bf), pink = cel(0xe88a90); root.add(g);
    put(g, facet(new THREE.IcosahedronGeometry(0.5, 1).scale(0.85, 0.85, 1.25)), fur, [0, 0.55, -0.1]); put(g, new THREE.SphereGeometry(0.2, 8, 6), pale, [0, 0.62, -0.75]); put(g, new THREE.SphereGeometry(0.3, 8, 6), pale, [0, 0.42, 0.22]);
    const head = new THREE.Group(); head.position.set(0, 1.02, 0.48); g.add(head); put(head, facet(new THREE.IcosahedronGeometry(0.33, 1)), fur); put(head, new THREE.SphereGeometry(0.17, 8, 6), pale, [0, -0.08, 0.25]); put(head, new THREE.OctahedronGeometry(0.055), pink, [0, 0, 0.42]);
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.07, 6, 6), dark, [s * 0.2, 0.08, 0.24]); put(head, C(0.05, 0.11, 0.7, 5), fur, [s * 0.27, 0.42, -0.16], [-0.5, 0, -s * 0.5]);
      put(head, taper([[s * 0.1, 0.26, 0], [s * 0.2, 0.7, 0], [s * 0.42, 1.05, 0.05]], [0.05, 0.045, 0.02], 5), horn); put(head, taper([[s * 0.17, 0.6, 0], [s * 0.05, 0.92, 0.1]], [0.04, 0.015], 5), horn);
      put(g, facet(new THREE.IcosahedronGeometry(0.26, 0).scale(0.7, 1, 1.4)), fur, [s * 0.34, 0.32, -0.36]); put(g, C(0.08, 0.07, 0.5, 5), pale, [s * 0.18, 0.2, 0.35]);
    }
    fuse(head); fuse(g, false, [head]);
    // Three drops of sweat when it's had enough.
    const drops = [0, 1, 2].map(() => put(root, new THREE.OctahedronGeometry(0.09), cel(0x8fe4f0, { emissive: 0x2a8090 })));
    return { root, sync: (p, t) => { const run = p.a > 0; g.position.y = run ? Math.abs(Math.sin(t * 17)) * 0.55 : p.b ? Math.sin(t * 12) * 0.03 : 0; g.rotation.x = run ? Math.sin(t * 17) * 0.3 : p.b ? 0.18 : 0; head.rotation.x = p.b ? 0.35 + Math.sin(t * 12) * 0.1 : 0; head.rotation.y = !run && !p.b ? Math.sin(t * 2.3) * 0.6 : 0; drops.forEach((d, i) => { const k = (t * 1.6 + i / 3) % 1; d.visible = p.b > 0 && !run; d.position.set(Math.sin(i * 2.1 + 1) * (0.4 + k * 0.5), 1.4 + k * 0.6 - k * k, 0.4 + Math.cos(i * 2.1 + 1) * (0.3 + k * 0.4)); }); } };
  },
  burrow() {
    const root = new THREE.Group(), dirt = cel(0xc97c48); for (let i = 0; i < 9; i++) { const a = i * 0.7; put(root, facet(new THREE.IcosahedronGeometry(0.42 + (i % 3) * 0.1, 0).scale(1, 0.55, 1)), dirt, [Math.sin(a) * 1.05, 0.1, Math.cos(a) * 1.05], [0, i, 0]); }
    put(root, new THREE.CircleGeometry(0.9, 14).rotateX(-Math.PI / 2), cel(0x2a1420), [0, 0.06, 0]); fuse(root); return { root };
  },
  /** Drop through it. Lights up when you have. */
  hoop(q) {
    const root = new THREE.Group(), rim = cel(0xffffff), m = put(root, new THREE.TorusGeometry(q.size, 0.17, 7, 36).rotateX(Math.PI / 2), rim), veil = put(root, new THREE.CircleGeometry(q.size, 30).rotateX(-Math.PI / 2), ringMat(0xffe0a0, 0.16)); veil.castShadow = false;
    const flags = new THREE.Group(); root.add(flags); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(flags, new THREE.ConeGeometry(0.22, 0.6, 3).rotateX(Math.PI), cel(i % 2 ? 0xfff0d0 : 0xb5472f), [Math.sin(a) * q.size, -0.36, Math.cos(a) * q.size], [0, a, 0]); } fuse(flags, true);
    return { root, sync: (p, t) => { const on = p.a > 0; rim.color.set(on ? 0x58c8bc : 0xffc83c); rim.emissive.set(on ? 0x2a9088 : 0xb06a00); m.scale.setScalar(on ? 1 : 1 + Math.sin(t * 4 + q.pos.y) * 0.03); veil.visible = !on; flags.rotation.y = t * 0.3; } };
  },
  /** What's left of the river. */
  pond(q) {
    const root = new THREE.Group(), r = q.size, water = put(root, new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), cel(0x3fb0b8, { emissive: 0x145860 }), [0, 0.12, 0]); water.castShadow = false;
    const rocks: THREE.BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const a = (i / 17) * Math.PI * 2; rocks.push(new THREE.IcosahedronGeometry(0.5 + (i % 4) * 0.12, 0).scale(1.2, 0.5, 1).rotateY(i).translate(Math.sin(a) * (r + 0.3), 0.05, Math.cos(a) * (r + 0.3))); } put(root, join(rocks), cel(0xb06a4a));
    const rings = [0, 1, 2].map(() => { const o = put(root, new THREE.RingGeometry(0.93, 1, 36).rotateX(-Math.PI / 2), ringMat(0xe8fff4)); o.position.y = 0.16; o.castShadow = false; return o; });
    return { root, sync: (_, t) => rings.forEach((o, i) => { const k = (t * 0.35 + i / 3) % 1; o.scale.setScalar(0.3 + k * (r - 0.6)); (o.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7; }) };
  },
  /** One piece of a ship's backbone. */
  bone(q) {
    const root = new THREE.Group(), m = cel(q.b % 2 ? 0xd8c8a4 : 0xe6d8b6);
    put(root, facet(B(4.7, 0.6, 1.1)), m, [0, -0.35, 0]); put(root, facet(B(4.5, 0.18, 1.7)), m, [0, -0.09, 0]); for (const x of [-1.6, 0, 1.6]) { put(root, facet(C(0.28, 0.14, 1.1, 5)), m, [x, -0.55, 0.75], [0.7, 0, 0]); put(root, facet(C(0.28, 0.14, 1.1, 5)), m, [x, -0.55, -0.75], [-0.7, 0, 0]); } put(root, facet(C(0.4, 0.4, 1.3, 7)), m, [2.2, -0.4, 0], [Math.PI / 2, 0, 0]);
    fuse(root); return { root };
  },
};

