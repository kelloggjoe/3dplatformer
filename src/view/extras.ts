import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet, join } from '../sim/hubs/crag';
import { SEA } from '../sim/hubs/hub2b';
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

  // ───────────── Sunport ─────────────
  /** A dinghy that has seen better days, decked over with planks. */
  skiff() {
    const root = new THREE.Group(), hull = cel(0xb54435), deck = cel(0xd9b98a), dark = cel(0x4a3340);
    const sh = new THREE.Shape(); sh.moveTo(-1.2, -1.9); sh.lineTo(1.2, -1.9); sh.lineTo(1.65, -0.6); sh.lineTo(1.5, 1.1); sh.lineTo(0, 2.6); sh.lineTo(-1.5, 1.1); sh.lineTo(-1.65, -0.6); sh.closePath();
    put(root, new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -1.2, 0), hull); put(root, new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.12, 0), deck); for (const z of [-1, 0, 1]) put(root, B(3, 0.03, 0.08), dark, [0, 0.03, z]);
    fuse(root); const drips = put(root, new THREE.RingGeometry(1.9, 2.2, 28).rotateX(-Math.PI / 2), ringMat(0xe8fff4, 0.5)); drips.castShadow = false;
    return { root, sync: (p, t) => { const lvl = SEA + 0.08 - p.pos.y; drips.position.y = lvl; drips.scale.setScalar(1 + (t * 0.6 + p.yaw) % 1 * 0.35); root.rotation.z = Math.sin(t * 1.1 + p.yaw * 3) * 0.03; } };
  },
  /** An eye on a post. Open and green, half shut and amber, red and looking right at you. */
  signal() {
    const root = new THREE.Group(), post = cel(0x4c5563), cream = cel(0xe5dfce), dark = cel(0x241c30), lamp = cel(0x54d08a, { emissive: 0x2a9a58 }), lid = cel(0xb54435);
    put(root, C(0.35, 0.5, 9, 8), post, [0, 4.5, 0]); put(root, B(0.8, 0.5, 4.4), cream, [0, 6.6, 0]); for (const s of [-1, 1]) put(root, new THREE.SphereGeometry(0.45, 10, 8), lamp, [0.2, 6.6, s * 2]);
    const head = new THREE.Group(); head.position.set(0.2, 9.4, 0); head.rotation.y = 0; root.add(head); put(head, new THREE.CylinderGeometry(2, 2, 1, 24).rotateZ(Math.PI / 2), cream); put(head, new THREE.CylinderGeometry(1.65, 1.65, 0.2, 24).rotateZ(Math.PI / 2), dark, [0.5, 0, 0]); const iris = put(head, new THREE.SphereGeometry(1.15, 18, 12).scale(0.4, 1, 1), lamp, [0.55, 0, 0]); put(iris, new THREE.SphereGeometry(0.45, 10, 8).scale(0.5, 1, 1), dark, [0.36, 0, 0]);
    const lids = [1, -1].map((s) => { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(1.8, 1.8, 0.5, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(s > 0 ? Math.PI : 0), lid, [0.72, 0, 0]); head.add(g); return g; });
    // What it sees.
    const beam = put(root, new THREE.PlaneGeometry(48, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.2, depthWrite: false }), [25, 0.06, 0]); beam.castShadow = false;
    let open = 1;
    return { root, sync: (p, t, dt) => { root.rotation.y = 0; const red = p.a > 1.5, amb = p.a > 0.5 && !red; lamp.color.set(red ? 0xff4030 : amb ? 0xffb830 : 0x54d08a); lamp.emissive.set(red ? 0xc01810 : amb ? 0xb06a00 : 0x1a7a40); open += ((red ? 1 : amb ? 0.55 : 0.12) - open) * Math.min(1, dt * 14); lids.forEach((l, i) => { l.position.y = (i ? -1 : 1) * open * 1.55; l.scale.y = 1 - open * 0.75; }); iris.rotation.z = Math.sin(t * 2) * 0.1; (beam.material as THREE.MeshBasicMaterial).opacity = red ? 0.26 : amb ? 0.1 * (Math.sin(t * 30) > 0 ? 1 : 0.3) : 0; head.position.x = 0.2 + (red ? Math.sin(t * 50) * 0.03 : 0); } };
  },
  /** The line you go back to. */
  chalk(q) { const root = new THREE.Group(); for (let i = 0; i < 8; i++) for (const j of [0, 1]) if ((i + j) % 2) put(root, new THREE.PlaneGeometry(0.6, q.size / 4).rotateX(-Math.PI / 2), cel(0xe5dfce), [j * 0.6, 0.03, -q.size + (i + 0.5) * (q.size / 4)]).castShadow = false; return { root }; },
  /** Each has its own colour, shape on top and note. */
  bellbuoy(q) {
    const root = new THREE.Group(), color = [0xb54435, 0xd5a44c, 0x3f9a8c, 0x7a5fb0][q.c], m = cel(color), dark = cel(0x302d46), pad = cel(color, { emissive: color, emissiveIntensity: 0 }), g = new THREE.Group();
    put(root, C(1.75, 1.95, 0.24, 20), dark, [0, 0.02, 0]); const top = put(root, C(1.55, 1.6, 0.2, 20), pad, [0, 0.14, 0]); for (const s of [-1, 1]) put(root, C(0.13, 0.16, 4.2, 6), dark, [s * 1.9, 2.1, 0]); put(root, B(4.2, 0.24, 0.3), dark, [0, 4.2, 0]);
    g.position.y = 4.1; root.add(g); const k = 1.15 - q.c * 0.13; put(g, new THREE.LatheGeometry([[0, 0], [0.35, -0.05], [0.55, -0.5], [0.66, -1], [0.95, -1.35]].map(([x, y]) => new THREE.Vector2(x * k, y * k)), 16), Object.assign(m, { side: THREE.DoubleSide })); put(g, new THREE.SphereGeometry(0.2, 8, 6), dark, [0, -1.35 * k, 0]);
    const wave = put(root, new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2), ringMat(color)); wave.castShadow = false;
    return { root, sync: (p, t) => { root.rotation.y = Math.atan2(p.pos.x + 52, p.pos.z - 26); g.rotation.x = Math.sin(t * 13) * p.a * 0.6; pad.emissiveIntensity = p.a * 1.4 + (p.b ? 0.12 + Math.sin(t * 5) * 0.08 : 0); pad.color.set(color).lerp(new THREE.Color(0xffffff), p.a * 0.5); top.position.y = 0.14 - (p.a > 0.8 ? 0.08 : 0); wave.visible = p.a > 0.02; wave.position.y = 0.3; wave.scale.setScalar(1.6 + (1 - p.a) * 5); (wave.material as THREE.MeshBasicMaterial).opacity = p.a * 0.8; } };
  },
  podium() {
    const root = new THREE.Group(), stone = cel(0xc9c0ae), lit = cel(0xffc93c, { emissive: 0xffa000, emissiveIntensity: 0.5 }); put(root, C(1.7, 1.9, 0.1, 8), stone, [0, 0.04, 0]); const post = put(root, C(0.5, 0.6, 1, 8), lit, [0, 0.5, 0]);
    return { root, sync: (p, t) => { post.position.y = 0.5 - 0.95 * p.a; lit.emissiveIntensity = p.a < 0.5 ? 0.5 + Math.sin(t * 5) * 0.2 : 0; } };
  },
  /** Hook and cables, from a container up to the crane. */
  load(q) {
    const root = new THREE.Group(), dark = cel(0x302d46), yellow = cel(0xd5a44c), lines = [-1, 1].flatMap((a) => [-1, 1].map((b) => put(root, taper([[a * 2.5, 0, b * 2], [a * 1.2, 1.8, b * 0.9], [0, 3.4, 0]], [0.05, 0.05, 0.05], 4), dark))); void lines; put(root, B(1, 0.8, 0.8), yellow, [0, 3.8, 0]); const rope = put(root, C(0.09, 0.09, 1, 5), dark), trolley = put(root, B(2.4, 1, 2), yellow);
    return { root, sync: (p) => { const l = p.b - p.pos.y - 4.2; rope.scale.y = l; rope.position.y = 4.2 + l / 2; trolley.position.y = 4.2 + l; } };
  },
  /** The crane itself: two rails overhead and a lot of paint. */
  gantry() {
    const root = new THREE.Group(), red = cel(0xb54435), cream = cel(0xe5dfce), dark = cel(0x302d46);
    for (const z of [-11.4, 11.2]) { put(root, B(35, 1.8, 1.4), red, [2, 0.6, z]); for (let i = 0; i < 8; i++) put(root, B(0.3, 2.6, 0.3), cream, [-13 + i * 4.2, 2.2, z], [0, 0, i % 2 ? 0.7 : -0.7]); put(root, B(35, 0.4, 0.7), cream, [2, 3.4, z]); }
    for (const x of [9.5, 2.3, -4.9]) put(root, B(0.8, 0.8, 23), dark, [x, 0.9, 0]); put(root, B(6.6, 4.2, 7), cream, [-11.8, 0.4, -4.6]); put(root, B(6.7, 1.5, 5), cel(0x347fa3, { emissive: 0x12405a }), [-11.75, 1, -4.6]); put(root, B(7.4, 0.5, 8), red, [-11.8, 2.7, -4.6]);
    fuse(root); return { root };
  },
  /** A wall of water, filling the pipe. */
  surge(q) {
    const root = new THREE.Group(), g = new THREE.BoxGeometry(q.size * 2 - 0.1, 3.7, 3, 6, 5, 3).translate(0, 1.85, 0), p0 = g.getAttribute('position').clone(), water = put(root, g, cel(0x347fa3, { transparent: true, opacity: 0.88, emissive: 0x0e3a50 })), foam: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) foam.push(put(root, new THREE.IcosahedronGeometry(0.5, 0), cel(0xeaf6f0))); const wake = put(root, new THREE.PlaneGeometry(q.size * 2 - 0.1, 12).rotateX(-Math.PI / 2), cel(0x68b4c4, { transparent: true, opacity: 0.6 }), [0, 0.12, -7]); wake.castShadow = false;
    return { root, sync: (_, t) => { const a = water.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) { const y = p0.getY(i), z = p0.getZ(i); a.setZ(i, z + (y / 3.7) * 1.1 + Math.sin(t * 14 + y * 2 + p0.getX(i) * 2) * 0.16); } a.needsUpdate = true; foam.forEach((f, i) => { const k = i / 13; f.position.set((k - 0.5) * q.size * 1.9, i % 2 ? 3.7 + Math.sin(t * 17 + i) * 0.25 : 0.4 + Math.abs(Math.sin(t * 13 + i)) * 0.8, 1.6 + (i % 2 ? 0.9 : 0.4)); f.rotation.set(t * 9 + i, i, 0); }); } };
  },
};
