import * as THREE from 'three';
import { cruiser } from './car';
import type { Prop } from '../sim/adventure';
import { facet, join } from '../sim/hubs/crag';
import { SEA } from '../sim/hubs/hub2b';
import { PITCH } from '../sim/hubs/well';
import { canvas, cel, fuse, weld, taper, blot } from './paint';

type V3 = [number, number, number];
interface Drawn { root: THREE.Object3D; sync?: (p: Prop, t: number, dt: number, cam: THREE.Camera) => void }
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const ringMat = (color: number, opacity = 0.8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

/** Everything the second lot of hats needs drawing. */
export const EXTRA: Record<string, (q: Prop) => Drawn> = {
  /** One of the herd: big, woolly and in a hurry. Flat enough on top to ride. */
  beast(q) {
    const root = new THREE.Group(), body = new THREE.Group(), small = q.size < 1, S = q.size; root.add(body); root.scale.setScalar(S);
    const hide = cel(small ? 0xf0d8b0 : [0xa8683c, 0x8e5636, 0xbf8450][q.a % 3]), wool = cel(small ? 0xd8a878 : 0x6a3e2e), horn = cel(0xf2e2bc), dark = cel(0x2e1c24), fringe = cel(0xf2e2bc);
    put(body, facet(new THREE.DodecahedronGeometry(1, 0).scale(1.25, 0.85, 2.1)), hide, [0, 1.25, -0.4]); put(body, facet(new THREE.IcosahedronGeometry(1, 1).scale(1.4, 1.05, 1.3)), wool, [0, 1.25, 1]);
    // A poncho over the back, woven with a target and a boot heel: this is where you come down.
    const cloth = canvas(256, 320, (x) => {
      x.fillStyle = '#fff0d2'; x.fillRect(0, 0, 256, 320);
      for (const [y, h, c] of [[0, 14, '#c8442e'], [18, 10, '#1f6f5c'], [32, 5, '#e8a020'], [306, 14, '#c8442e'], [292, 10, '#1f6f5c'], [283, 5, '#e8a020']] as const) { x.fillStyle = c; x.fillRect(0, y, 256, h); }
      [[104, '#c8442e'], [82, '#fff0d2'], [62, '#c8442e'], [40, '#ffd23c']].forEach(([r, c]) => { x.fillStyle = c as string; x.beginPath(); x.arc(128, 160, r as number, 0, 7); x.fill(); });
      x.lineWidth = 5; x.strokeStyle = '#4a1c1c'; for (const r of [104, 62]) { x.beginPath(); x.arc(128, 160, r, 0, 7); x.stroke(); }
      // Four arrows, all pointing in.
      x.fillStyle = '#4a1c1c'; for (let i = 0; i < 4; i++) { x.save(); x.translate(128, 160); x.rotate((i * Math.PI) / 2 + 0.785); x.beginPath(); x.moveTo(0, -46); x.lineTo(-19, -78); x.lineTo(-8, -78); x.lineTo(-8, -98); x.lineTo(8, -98); x.lineTo(8, -78); x.lineTo(19, -78); x.fill(); x.restore(); }
    });
    const top = new THREE.PlaneGeometry(3.1, 3.5, 12, 1).rotateX(-Math.PI / 2), v = top.getAttribute('position'); for (let i = 0; i < v.count; i++) { const x = Math.abs(v.getX(i)); v.setY(i, x > 1 ? -((x - 1) ** 1.4) * 1.1 : 0); } top.computeVertexNormals();
    put(body, top, new THREE.MeshToonMaterial({ map: cloth, side: THREE.DoubleSide, emissiveMap: cloth, emissive: 0xffffff, emissiveIntensity: 0.18 }), [0, 2.2, -0.35]);
    put(body, B(2, 0.1, 3.3), fringe, [0, 2.1, -0.35]);
    const head = new THREE.Group(); head.position.set(0, 1.35, 2.3); body.add(head); if (small) head.scale.setScalar(1.35);
    put(head, facet(new THREE.DodecahedronGeometry(0.62, 0).scale(1, 1, 1.2)), wool); put(head, C(0.4, 0.28, 0.8, 6), small ? cel(0xf0a0a0) : hide, [0, -0.25, 0.65], [1.35, 0, 0]);
    for (const s of [-1, 1]) { if (!small) put(head, taper([[s * 0.4, 0.2, 0], [s * 1.1, 0.25, 0.1], [s * 1.35, 0.9, 0.2]], [0.2, 0.15, 0.02], 6), horn); else { put(head, C(0.02, 0.09, 0.3, 5), horn, [s * 0.3, 0.6, 0]); put(head, new THREE.SphereGeometry(0.24, 6, 5).scale(1.3, 0.6, 0.4), wool, [s * 0.75, 0.2, -0.05], [0, 0, s * -0.3]); }
      put(head, new THREE.SphereGeometry(0.16, 8, 6), horn, [s * 0.36, 0.14, 0.52]); put(head, new THREE.SphereGeometry(0.085, 6, 5), dark, [s * 0.38, 0.14, 0.65]); }
    const legs = [[-0.7, 1.2], [0.7, 1.2], [-0.7, -1.5], [0.7, -1.5]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 1.05, z); put(l, C(0.24, 0.16, 1.1, 6), dark, [0, -0.5, 0]); body.add(l); return l; });
    weld(head); weld(body, [head, ...legs]);
    let run = 0; const was = new THREE.Vector3().copy(q.pos);
    return { root, sync: (p, t, dt) => {
      run += Math.min(0.6, was.distanceTo(p.pos)) * (small ? 2.4 : 1.35); was.copy(p.pos);
      // Over it goes, legs out, with one bounce.
      const c = p.c, fall = c < 0.75 ? (c / 0.75) ** 2 : 1 - Math.sin(((c - 0.75) / 0.25) * Math.PI) * 0.1, up = p.b && !c ? 1 : 0;
      body.rotation.z = fall * 1.62; body.position.set(-fall * 0.9, fall * 0.15 + (c ? 0 : Math.abs(Math.sin(run)) * 0.14), 0); body.rotation.x = c || up ? 0 : Math.sin(run) * 0.05;
      head.rotation.x += ((up ? -0.75 : c ? 0.3 : Math.sin(run) * 0.12) - head.rotation.x) * Math.min(1, dt * 12); head.rotation.z = c ? Math.sin(t * 2) * 0.1 : 0;
      legs.forEach((l, i) => { l.rotation.x = c ? (i < 2 ? -0.5 : 0.5) + Math.sin(t * 9 + i * 2) * 0.16 * (c === 1 ? 1 : 0) : up ? 0 : Math.sin(run + [0, 0.7, 3.2, 3.9][i]) * 0.85; });
    } };
  },
  /** Six legs, a shell, a sting and no manners. */
  mite() {
    const root = new THREE.Group(), g = new THREE.Group(), shell = cel(0x7a4a8a), belly = cel(0xe8a060), dark = cel(0x2a1a34), hot = cel(0xff6a3c, { emissive: 0xff3a10, emissiveIntensity: 0.7 }), eye = new THREE.MeshBasicMaterial({ color: 0xffe07a }); root.add(g);
    put(g, facet(new THREE.IcosahedronGeometry(0.55, 1).scale(1, 0.72, 1.15)), shell, [0, 0.5, -0.05]); put(g, new THREE.SphereGeometry(0.44, 8, 6).scale(1, 0.5, 1.1), belly, [0, 0.32, 0.05]);
    for (const z of [-0.3, 0, 0.3]) put(g, new THREE.TorusGeometry(0.46 - Math.abs(z) * 0.3, 0.05, 4, 10, Math.PI), dark, [0, 0.52, z]);
    for (const s of [-1, 1]) { put(g, new THREE.SphereGeometry(0.13, 8, 6), eye, [s * 0.2, 0.58, 0.52]); put(g, new THREE.SphereGeometry(0.06, 6, 5), dark, [s * 0.18, 0.58, 0.63]); put(g, B(0.26, 0.06, 0.1), dark, [s * 0.2, 0.72, 0.54], [0, 0, s * 0.45]); put(g, taper([[s * 0.3, 0.3, 0.45], [s * 0.42, 0.28, 0.8], [s * 0.16, 0.28, 0.95]], [0.1, 0.08, 0.03], 5), hot); }
    const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.5); g.add(tail); put(tail, taper([[0, 0, 0], [0, 0.45, -0.45], [0, 0.95, -0.2], [0, 0.95, 0.2]], [0.16, 0.13, 0.09, 0.05], 6), shell); put(tail, new THREE.ConeGeometry(0.11, 0.36, 6), hot, [0, 0.86, 0.32], [2.1, 0, 0]);
    const legs = Array.from({ length: 6 }, (_, i) => { const l = new THREE.Group(), s = i % 2 ? 1 : -1; l.position.set(s * 0.35, 0.36, 0.34 - Math.floor(i / 2) * 0.34); put(l, B(0.42, 0.08, 0.08), dark, [s * 0.2, 0.04, 0], [0, 0, s * 0.2]); put(l, B(0.08, 0.38, 0.08), dark, [s * 0.4, -0.15, 0]); g.add(l); return l; });
    weld(root); return { root, sync: (p, t) => { const f = t * (p.b ? 22 : 9) + p.pos.x; legs.forEach((l, i) => { l.rotation.y = Math.sin(f + i * 2.1) * 0.35; l.position.y = 0.36 + Math.max(0, Math.cos(f + i * 2.1)) * 0.07; }); tail.rotation.x = Math.sin(t * 5) * 0.12 - (p.b ? 0.25 : 0); g.scale.set(1 + p.a * 0.5, 1 - p.a * 0.92, 1 + p.a * 0.5); } };
  },
  /** An arrow somebody scratched on the floor with chalk, and it glows. */
  arrow() {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), v = new THREE.Shape(); v.moveTo(0, 0.7); v.lineTo(0.62, -0.1); v.lineTo(0.4, -0.3); v.lineTo(0, 0.22); v.lineTo(-0.4, -0.3); v.lineTo(-0.62, -0.1);
    const g = [0, 1].map((i) => { const o = put(root, new THREE.ShapeGeometry(v).rotateX(Math.PI / 2), m, [0, 0.03, i * 0.95 - 0.5]); o.castShadow = false; return o; });
    return { root, sync: (_, t) => { g.forEach((o, i) => { o.position.z = i * 0.95 - 0.5 + Math.sin(t * 3) * 0.12; }); } };
  },
  /** A brick chimney with a pot on it, smoking away. Stand on it and come down hard, and the lid shuts. */
  chimney() {
    const root = new THREE.Group(), bricks = [cel(0xb5583a), cel(0xa04a32), cel(0xc66a48)], cap = cel(0x6a4038), soot = cel(0x2a1c22), gold = cel(0xf5b83c, { emissive: 0xc07010, emissiveIntensity: 0.35 }), still = new THREE.Group(); root.add(still);
    for (let r = 0; r < 5; r++) for (let side = 0; side < 4; side++) for (let i = 0; i < 3; i++) { const u = (i - 1) * 0.6 + (r % 2 ? 0.15 : -0.15), a = side * Math.PI / 2; put(still, B(0.56, 0.25, 0.2), bricks[(i * 5 + r * 3 + side) % 3], [Math.sin(a) * 0.84 + Math.cos(a) * u, -1.36 + r * 0.29, Math.cos(a) * 0.84 - Math.sin(a) * u], [0, a, 0]); }
    put(still, B(1.62, 1.5, 1.62), cap, [0, -0.78, 0]); put(still, B(2.05, 0.18, 2.05), cap, [0, -0.09, 0]); put(still, new THREE.CylinderGeometry(0.62, 0.62, 0.02, 20), soot, [0, 0.012, 0]); fuse(still);
    // The target: the same rings as on the cattle.
    const lid = new THREE.Group(); root.add(lid); put(lid, new THREE.CylinderGeometry(0.5, 0.62, 0.34, 18, 1, true), gold, [0, 0.17, 0]); put(lid, new THREE.TorusGeometry(0.52, 0.07, 6, 22).rotateX(Math.PI / 2), gold, [0, 0.34, 0]);
    const ring = put(root, new THREE.RingGeometry(1.1, 1.3, 36).rotateX(-Math.PI / 2), ringMat(0xffd060, 0.85), [0, 0.03, 0]); ring.castShadow = false;
    const puffs = Array.from({ length: 14 }, (_, i) => { const m = new THREE.MeshBasicMaterial({ color: i % 3 ? 0xfff0dc : 0xe8c8b0, transparent: true, depthWrite: false }), o = put(root, new THREE.IcosahedronGeometry(0.55, 1), m); o.castShadow = false; return { o, m }; });
    return { root, sync: (p, t) => {
      const lit = 1 - p.a; lid.scale.y = 1 - p.a * 0.86; ring.visible = p.a < 0.5; ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
      puffs.forEach(({ o, m }, i) => { const k = (t * 0.17 + i / puffs.length) % 1; o.visible = lit > 0.4; o.position.set(Math.sin(k * 5 + i * 2) * 0.35 * k + k * k * 2.6, 0.5 + k * 9, Math.cos(k * 4 + i) * 0.3 * k); o.scale.setScalar(0.5 + k * 2.1); o.rotation.set(i, k * 3 + i, 0); m.opacity = Math.min(1, k * 8) * (1 - k) ** 1.3 * 0.85 * lit; });
    } };
  },
  /** Stones, posts, a shingled roof, and a bucket that hasn't been wet in years. */
  well() {
    const root = new THREE.Group(), stones = [cel(0xc49a78), cel(0xa87c62), cel(0xd8b48c)], wood = cel(0x8a5c38), dark = cel(0x54341f), rope = cel(0xd8b070), iron = cel(0x5c5058), roof = cel(0xb5472f), roof2 = cel(0x9a3a2a);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) { const a = ((i + (row % 2) * 0.5) / 14) * Math.PI * 2, o = put(root, facet(new THREE.BoxGeometry(0.9 - (i % 3) * 0.05, 0.33, 0.66)), stones[(i * 5 + row * 2) % 3], [Math.sin(a) * 1.86, 0.16 + row * 0.31, Math.cos(a) * 1.86], [0, a, 0]); o.scale.z = 1 + ((i * 7 + row) % 4) * 0.05; }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; put(root, facet(new THREE.BoxGeometry(1.02, 0.16, 0.86)), stones[(i + 1) % 3], [Math.sin(a) * 1.88, 1.0, Math.cos(a) * 1.88], [0, a, 0]); }
    put(root, new THREE.CylinderGeometry(1.52, 1.52, 1, 24, 1, true), cel(0x4a2c26, { side: THREE.BackSide }), [0, 0.5, 0]);
    for (const s of [-1, 1]) { put(root, B(0.24, 3.9, 0.24), wood, [s * 1.95, 1.95, 0]); put(root, B(0.16, 1, 0.16), wood, [s * 1.6, 3.5, 0], [0, 0, s * -0.8]); }
    put(root, B(4.6, 0.2, 0.2), wood, [0, 3.84, 0]); put(root, C(0.13, 0.13, 4.1, 8).rotateZ(Math.PI / 2), dark, [0, 2.9, 0]); put(root, C(0.24, 0.24, 1.3, 10).rotateZ(Math.PI / 2), rope, [0, 2.9, 0]);
    put(root, B(0.08, 0.6, 0.08), iron, [2.2, 2.65, 0]); put(root, B(0.4, 0.08, 0.08), iron, [2.38, 2.38, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(root, B(5.1, 0.1, 0.62), i % 2 ? roof : roof2, [0, 4.47 - i * 0.24, s * (0.23 + i * 0.44)], [s * PITCH, 0, 0]);
    put(root, B(5.2, 0.16, 0.3), dark, [0, 4.62, 0]); fuse(root);
    const bucket = new THREE.Group(); bucket.position.set(0, 2.9, 0); root.add(bucket); put(bucket, C(0.025, 0.025, 1, 5), rope, [0, -0.5, 0]); put(bucket, C(0.3, 0.23, 0.46, 10), wood, [0, -1.36, 0]); for (const y of [-1.2, -1.5]) put(bucket, new THREE.TorusGeometry(0.28, 0.03, 5, 14).rotateX(Math.PI / 2), iron, [0, y, 0]); put(bucket, new THREE.TorusGeometry(0.28, 0.02, 5, 12, Math.PI), iron, [0, -1.14, 0]);
    return { root, sync: (_, t) => { bucket.rotation.z = Math.sin(t * 1.3) * 0.07; bucket.rotation.x = Math.cos(t * 1.1) * 0.05; } };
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
  /** Hop through it, off one rail and onto the next. Its turn when it's gold; the lights on it say which one it is. */
  halo(q) {
    const root = new THREE.Group(), spin = new THREE.Group(), rim = cel(0xffffff), lamp = cel(0xffffff); root.add(spin);
    put(spin, new THREE.TorusGeometry(q.size, 0.2, 8, 40), rim); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; put(spin, B(0.3, 0.62, 0.5), rim, [Math.sin(a) * q.size, Math.cos(a) * q.size, 0], [0, 0, -a]); } fuse(spin);
    const veil = put(root, new THREE.CircleGeometry(q.size, 32), ringMat(0xffe0a0, 0.2)); veil.castShadow = false;
    const dots = [0, 1, 2].map((i) => put(root, new THREE.SphereGeometry(0.26, 10, 8), lamp, [(i - 1) * 0.7, q.size + 0.75, 0]));
    return { root, sync: (p, t) => {
      const c = p.a ? 0x58c8bc : p.b ? 0xffc83c : 0x8a6a78, e = p.a ? 0x2a9088 : p.b ? 0xc07000 : 0x20101c; rim.color.setHex(c); rim.emissive.setHex(e); lamp.color.setHex(c); lamp.emissive.setHex(e);
      spin.rotation.z = p.b ? t * 0.9 : 0; root.scale.setScalar(p.b ? 1 + Math.sin(t * 5) * 0.035 : 1); veil.visible = p.b > 0; dots.forEach((d, i) => { d.visible = i <= p.c; d.position.x = (i - p.c / 2) * 0.7; });
    } };
  },
  /** An old two-seater with the engine cooking. `a` is how far it has got to being a pile of parts. */
  jalopy() {
    const root = new THREE.Group(), body = cel(0xc8485a), trim = cel(0xe8d8b8), hot = cel(0xff8a3c, { emissive: 0xff4a10, emissiveIntensity: 0.9 }), kit = cruiser(body, trim, hot, hot, true);
    const bits: { o: THREE.Object3D; at: THREE.Vector3; v: THREE.Vector3; s: number }[] = [], part = (x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number) => { const o = new THREE.Group(); o.position.set(x, y, z); root.add(o); bits.push({ o, at: o.position.clone(), v: new THREE.Vector3(vx, vy, vz), s }); return o; };
    const tub = kit.hull; root.add(tub);
    const hood = part(...kit.HOOD, 2.5, 13, 3, 7); hood.add(kit.hood); const cab = part(...kit.CAB, -3, 9, -2, 3); cab.add(kit.cab);
    kit.fins.forEach((f, i) => { const e = i ? 1 : -1; part(...kit.fin(e), e * 5, 7, -4, 6 * e).add(f); }); kit.wheels.forEach((w, i) => { const e = i % 2 ? 1 : -1, z = i < 2 ? -1.6 : 1.6; part(...kit.wheel(i), e * 7, 5 + z, z * 2.4, 9 * e).add(w); });
    fuse(root); root.add(blot(2.5, 5.5));
    const puffs = Array.from({ length: 22 }, (_, i) => { const m = new THREE.MeshBasicMaterial({ color: [0xb8a8c4, 0xe0d0e4, 0x8a78a0][i % 3], transparent: true, depthWrite: false }), o = put(root, new THREE.IcosahedronGeometry(0.6, 1), m); o.castShadow = false; return { o, m }; });
    return { root, sync: (p, t) => {
      // Before, it shakes. After, it's all over the street.
      const k = p.a * 0.9, gone = p.a > 0; tub.position.y = gone ? -0.28 * Math.min(1, p.a * 6) : Math.abs(Math.sin(t * 23)) * 0.035; tub.rotation.z = gone ? 0.09 * Math.min(1, p.a * 6) : Math.sin(t * 31) * 0.008;
      for (const { o, at, v, s } of bits) { const y = Math.max(0.2, at.y + v.y * k - 17 * k * k), rest = y <= 0.2 ? 1 : 0; o.position.set(at.x + v.x * k, gone ? y : at.y, at.z + v.z * k); o.rotation.set(rest ? 0.2 * Math.sign(s) : s * k, 0, gone ? s * k * 0.6 : 0); }
      hood.rotation.x = gone ? hood.rotation.x : -0.18 - Math.abs(Math.sin(t * 9)) * 0.08;
      puffs.forEach(({ o, m }, i) => { const u = (t * 0.2 + i / puffs.length) % 1; o.position.set(Math.sin(u * 6 + i * 2) * 0.5 * u + u * u * 1.6, 1.2 + u * 13, 1.6 + Math.cos(u * 5 + i) * 0.5 * u); o.scale.setScalar(0.45 + u * 2.4); o.rotation.set(i, u * 3, 0); m.opacity = Math.min(1, u * 7) * (1 - u) ** 1.2 * 0.8 * (1 - p.a); o.visible = m.opacity > 0.02; });
    } };
  },
  /** What's left of the river. */
  pond(q) {
    const root = new THREE.Group(), r = q.size, water = put(root, new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), cel(0x3fb0b8, { emissive: 0x145860 }), [0, 0.12, 0]); water.castShadow = false;
    for (const [k, c] of [[0.8, 0x2f939e], [0.55, 0x1f6f80], [0.3, 0x15505f]] as const) put(root, new THREE.CircleGeometry(r * k, 28).rotateX(-Math.PI / 2), cel(c, { emissive: 0x0a3440 }), [0, 0.13 + (1 - k) * 0.02, 0]).castShadow = false;
    put(root, new THREE.RingGeometry(r - 0.1, r + 1.5, 32).rotateX(-Math.PI / 2), cel(0x9a5a3a), [0, 0.08, 0]).castShadow = false;
    const rocks: THREE.BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const a = (i / 17) * Math.PI * 2; rocks.push(new THREE.IcosahedronGeometry(0.5 + (i % 4) * 0.12, 0).scale(1.2, 0.5, 1).rotateY(i).translate(Math.sin(a) * (r + 0.3), 0.05, Math.cos(a) * (r + 0.3))); } put(root, join(rocks), cel(0xb06a4a));
    const reeds: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [], pads: THREE.BufferGeometry[] = []; for (let i = 0; i < 20; i++) { const a = [0.7, 2.9, 4.6][i % 3] + ((i * 7) % 5) * 0.09, d = r - 0.35 - ((i * 3) % 4) * 0.22, h = 1 + ((i * 5) % 7) * 0.13, x = Math.sin(a) * d, z = Math.cos(a) * d, tip = ((i % 5) - 2) * 0.07; reeds.push(new THREE.ConeGeometry(0.045, h, 4).translate(0, h / 2, 0).rotateZ(tip).translate(x, 0.1, z)); if (i % 2) heads.push(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 6).translate(0, h * 0.94, 0).rotateZ(tip).translate(x, 0.1, z)); if (i < 7) pads.push(new THREE.CircleGeometry(0.3 + (i % 3) * 0.1, 9, 0.3, 5.6).rotateX(-Math.PI / 2).rotateY(i).translate(Math.sin(i * 0.8 + 2.6) * r * 0.72, 0.17, Math.cos(i * 0.8 + 2.6) * r * 0.72)); }
    put(root, join(reeds), cel(0x7d9a4e)); put(root, join(heads), cel(0x7a4a30)); put(root, join(pads), cel(0x5fa05a)).castShadow = false;
    const rings = [0, 1, 2].map(() => { const o = put(root, new THREE.RingGeometry(0.93, 1, 36).rotateX(-Math.PI / 2), ringMat(0xe8fff4)); o.position.y = 0.16; o.castShadow = false; return o; });
    return { root, sync: (_, t) => rings.forEach((o, i) => { const k = (t * 0.35 + i / 3) % 1; o.scale.setScalar(0.3 + k * (r - 0.6)); (o.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7; }) };
  },
  /** One piece of a ship's backbone. */
  bone(q) {
    const root = new THREE.Group(), m = cel(q.b % 2 ? 0xd8c8a4 : 0xe6d8b6);
    put(root, facet(B(4.7, 0.6, 1.1)), m, [0, -0.35, 0]); put(root, facet(B(4.5, 0.18, 1.7)), m, [0, -0.09, 0]); for (const x of [-1.6, 0, 1.6]) { put(root, facet(C(0.28, 0.14, 1.1, 5)), m, [x, -0.55, 0.75], [0.7, 0, 0]); put(root, facet(C(0.28, 0.14, 1.1, 5)), m, [x, -0.55, -0.75], [-0.7, 0, 0]); } put(root, facet(C(0.4, 0.4, 1.3, 7)), m, [2.2, -0.4, 0], [Math.PI / 2, 0, 0]);
    fuse(root); return { root };
  },

  /** Hung up to say: in here. */
  lantern() {
    const root = new THREE.Group(), lamp = put(root, new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd070 })), iron = cel(0x3c3440); put(root, C(0.5, 0.3, 0.3, 8), iron, [0, 0.45, 0]); put(root, C(0.3, 0.42, 0.16, 8), iron, [0, -0.42, 0]); put(root, C(0.05, 0.05, 1.6, 5), iron, [0, 1.2, 0]); put(root, B(5.6, 0.2, 0.2), iron, [0, 2, 0]);
    const halo = put(root, new THREE.CircleGeometry(2.3, 28).rotateX(-Math.PI / 2), ringMat(0xffc860, 0.4), [0, -3.2, 0]), glow = put(root, new THREE.SphereGeometry(1.1, 12, 8), ringMat(0xffc860, 0.22)); lamp.castShadow = halo.castShadow = glow.castShadow = false; weld(root);
    return { root, sync: (_, t) => { const k = 1 + Math.sin(t * 7) * 0.06 + Math.sin(t * 17) * 0.04; glow.scale.setScalar(k); root.rotation.x = Math.sin(t * 1.3) * 0.05; } };
  },
  /** Glass over a hat you haven't earned, and a light round the foot for everything it wants. */
  jar(q) {
    const root = new THREE.Group(), dome = new THREE.Group(), brass = cel(0xd9a441), glass = new THREE.MeshBasicMaterial({ color: 0xbfeaf0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), glint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }); root.add(dome);
    put(dome, new THREE.LatheGeometry([[0.98, -0.8], [0.98, 0.45], [0.82, 0.85], [0.48, 1.12], [0, 1.22]].map(([x, y]) => new THREE.Vector2(x, y)), 24), glass).castShadow = false; put(dome, new THREE.CylinderGeometry(0.99, 0.99, 1.1, 6, 1, true, 0.5, 0.3).translate(0, -0.1, 0), glint).castShadow = false; put(dome, new THREE.CylinderGeometry(0.99, 0.99, 1.1, 3, 1, true, 0.95, 0.1).translate(0, -0.1, 0), glint).castShadow = false; put(dome, new THREE.SphereGeometry(0.16, 9, 7), brass, [0, 1.34, 0]); put(dome, new THREE.TorusGeometry(0.98, 0.07, 6, 26).rotateX(Math.PI / 2), brass, [0, -0.8, 0]);
    put(root, C(1.12, 1.3, 0.24, 20), brass, [0, -0.96, 0]); const bulbs = Array.from({ length: q.size }, (_, i) => { const a = (i / q.size) * Math.PI * 2, m = new THREE.MeshBasicMaterial({ color: 0x5a3a2a }); put(root, new THREE.SphereGeometry(0.15, 8, 6), m, [Math.sin(a) * 1.24, -0.92, Math.cos(a) * 1.24]).castShadow = false; return m; });
    return { root, sync: (p, t) => { root.rotation.y = 0; bulbs.forEach((m, i) => m.color.setHex(i < p.c ? 0xffe08a : 0x5a3a2a)); dome.position.y = p.a * 3.2; dome.rotation.z = p.b * Math.sin(t * 38) * 0.05; dome.visible = p.a < 0.98; glass.opacity = 0.2 * (1 - p.a); glint.opacity = 0.55 * (1 - p.a); } };
  },

  // ───────────── Sunport ─────────────
  /** A dinghy that has seen better days, decked over with planks. */
  skiff() {
    const root = new THREE.Group(), hull = cel(0xb54435), deck = cel(0xd9b98a), dark = cel(0x4a3340);
    const sh = new THREE.Shape(); sh.moveTo(-1.2, -1.9); sh.lineTo(1.2, -1.9); sh.lineTo(1.65, -0.6); sh.lineTo(1.5, 1.1); sh.lineTo(0, 2.6); sh.lineTo(-1.5, 1.1); sh.lineTo(-1.65, -0.6); sh.closePath();
    const slab = (y: number, h: number, k: number, m: THREE.Material) => put(root, new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(k, 1, k).translate(0, y, 0), m);
    slab(-2.4, 2.3, 1, hull); slab(-0.34, 0.12, 1.03, cel(0xf0dcc0)); slab(-0.14, 0.14, 1.04, dark); slab(-0.12, 0.14, 0.97, deck); for (let z = -1.5; z < 2; z += 0.5) put(root, B(Math.min(3, (2.5 - z) * 2), 0.03, 0.05), dark, [0, 0.03, z]);
    for (const s of [-1, 1]) for (const z of [-1, 0.5]) put(root, new THREE.TorusGeometry(0.22, 0.09, 6, 12).rotateY(Math.PI / 2), dark, [s * 1.62, -0.42, z]); put(root, B(0.5, 0.7, 0.4), dark, [0, 0.1, -2.05]);
    // Wet up to here, and the sea turning over against it.
    const wet = slab(0, 0.34, 1.015, cel(0x5e2430)); wet.name = 'wet'; const hole = new THREE.Path(sh.getPoints().map((q) => q.clone().multiplyScalar(0.98))), rim = new THREE.Shape(sh.getPoints().map((q) => q.clone().multiplyScalar(1.16))); rim.holes.push(hole);
    fuse(root, false, [wet]); const foam = put(root, new THREE.ShapeGeometry(rim).rotateX(-Math.PI / 2), ringMat(0xfff4e4, 0.85)); foam.castShadow = false;
    const drips = put(root, new THREE.RingGeometry(2.5, 2.7, 32).rotateX(-Math.PI / 2), ringMat(0xe8fff4, 0.5)); drips.castShadow = false;
    return { root, sync: (p, t) => { const lvl = SEA + 0.08 - p.pos.y; drips.position.y = lvl; foam.position.y = lvl + 0.02; wet.position.y = lvl; foam.scale.setScalar(1 + Math.sin(t * 1.4 + p.yaw * 5) * 0.035); drips.scale.setScalar(1 + (t * 0.6 + p.yaw) % 1 * 0.35); root.rotation.z = Math.sin(t * 1.1 + p.yaw * 3) * 0.03; } };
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
    const at = new THREE.Vector3(), rig = root.children.slice();
    return { root, sync: (p, _t, _dt, cam) => { if (cam) { at.set(p.pos.x, cam.position.y, p.pos.z); const near = at.distanceTo(cam.position) < 6.5 && cam.position.y > p.pos.y - 1; for (const o of rig) o.visible = !near; } const l = p.b - p.pos.y - 4.2; rope.scale.y = l; rope.position.y = 4.2 + l / 2; trolley.position.y = 4.2 + l; } };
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
    const mat = water.material as THREE.MeshToonMaterial, w = new THREE.Vector3();
    return { root, sync: (_, t, _dt, cam) => { if (cam) { const d = Math.abs(root.getWorldPosition(w).z - cam.position.z); mat.opacity = 0.12 + 0.76 * Math.min(1, Math.max(0, d - 2) / 4); } const a = water.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) { const y = p0.getY(i), z = p0.getZ(i); a.setZ(i, z + (y / 3.7) * 1.1 + Math.sin(t * 14 + y * 2 + p0.getX(i) * 2) * 0.16); } a.needsUpdate = true; foam.forEach((f, i) => { const k = i / 13; f.position.set((k - 0.5) * q.size * 1.9, i % 2 ? 3.7 + Math.sin(t * 17 + i) * 0.25 : 0.4 + Math.abs(Math.sin(t * 13 + i)) * 0.8, 1.6 + (i % 2 ? 0.9 : 0.4)); f.rotation.set(t * 9 + i, i, 0); }); } };
  },

  // ───────────── The Lonesome Strip ─────────────
  /** One drum of the big machine: five pictures round it, and the seven is the one that's gold. */
  reel(q) {
    const root = new THREE.Group(), g = new THREE.Group(), R = 3.1, W = 5, gold = cel(0xffc04a, { emissive: 0x9a5a00, emissiveIntensity: 0.4 }), dark = cel(0x2a1430); g.position.set(0, 6, 1.9); root.add(g);
    const art = canvas(1280, 256, (x) => { for (let i = 0; i < 5; i++) { x.save(); x.translate(i * 256, 0); x.fillStyle = i === 4 ? '#ffd25a' : i % 2 ? '#fff0d6' : '#ffe2b8'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#2a1430'; x.lineWidth = 12; x.strokeRect(0, 0, 256, 256); x.translate(128, 128);
      if (i === 0) { x.fillStyle = '#e02848'; for (const a of [-42, 42]) { x.beginPath(); x.arc(a, 40, 40, 0, 7); x.fill(); } x.strokeStyle = '#1f8a5a'; x.lineWidth = 12; x.beginPath(); x.moveTo(-42, 10); x.quadraticCurveTo(-10, -50, 30, -84); x.moveTo(42, 10); x.quadraticCurveTo(40, -40, 30, -84); x.stroke(); }
      if (i === 1) { x.fillStyle = '#5a2a78'; for (const y of [-52, 0, 52]) { x.fillRect(-84, y - 20, 168, 40); } }
      if (i === 2) { x.fillStyle = '#1f8a8c'; x.beginPath(); x.moveTo(0, -84); x.lineTo(70, 0); x.lineTo(0, 84); x.lineTo(-70, 0); x.fill(); }
      if (i === 3) { x.fillStyle = '#d8762a'; x.beginPath(); x.moveTo(-70, 56); x.quadraticCurveTo(-52, 40, -50, -10); x.arc(0, -10, 50, Math.PI, 0); x.quadraticCurveTo(52, 40, 70, 56); x.fill(); x.beginPath(); x.arc(0, 70, 16, 0, 7); x.fill(); }
      if (i === 4) { x.fillStyle = '#c8143a'; x.beginPath(); x.moveTo(-74, -86); x.lineTo(78, -86); x.lineTo(78, -50); x.quadraticCurveTo(14, 10, 10, 92); x.lineTo(-42, 92); x.quadraticCurveTo(-34, 10, 22, -44); x.lineTo(-74, -44); x.fill(); }
      x.restore(); } });
    art.wrapS = THREE.RepeatWrapping; const drum = new THREE.Group(); g.add(drum);
    // Five flat faces, so whichever is up is square to you.
    const face = R * Math.sin(Math.PI / 5) * 2, d = R * Math.cos(Math.PI / 5), skin = new THREE.MeshBasicMaterial({ map: art });
    for (let i = 0; i < 5; i++) { const p = new THREE.PlaneGeometry(W, face), uv = p.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 5); const h = new THREE.Group(); h.rotation.x = -(i * Math.PI * 2) / 5; const o = new THREE.Mesh(p, skin); o.position.z = -d; o.rotation.y = Math.PI; h.add(o); drum.add(h); }
    for (const s of [-1, 1]) { put(g, B(0.7, 7.4, 3.6), gold, [s * 3.1, 0, -1.4]); } put(g, B(6.9, 1.1, 3.6), gold, [0, 3.6, -1.4]); put(g, B(6.9, 1.1, 3.6), gold, [0, -3.6, -1.4]); put(g, B(6, 6.6, 0.2), dark, [0, 0, 2]);
    const bulbs = [0, 1].map((k) => { const m = new THREE.MeshBasicMaterial({ color: 0xffe08a }), b = new THREE.Group(); for (let i = k; i < 18; i += 2) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), m); const t = i / 18 * 4, e = t % 1, sd = Math.floor(t); o.position.set([-3.1 + e * 6.2, 3.1, 3.1 - e * 6.2, -3.1][sd], [3.6, 3.6 - e * 7.2, -3.6, -3.6 + e * 7.2][sd], -3.3); b.add(o); } g.add(b); return m; });
    fuse(root); fuse(drum, true); let turn = 0;
    return { root, sync: (p, t, dt) => { const to = p.a * Math.PI * 2 / 5; let e = to - turn; e = Math.atan2(Math.sin(e), Math.cos(e)); turn += e * Math.min(1, dt * 22); drum.rotation.x = turn; gold.emissiveIntensity = p.b ? 1 + Math.sin(t * 8) * 0.3 : 0.25; bulbs.forEach((m, i) => m.color.setHex((Math.floor(t * (p.b ? 8 : 3)) + i) % 2 ? 0xffe08a : 0x8a3a1a)); } };
  },
  button() {
    const root = new THREE.Group(), rim = cel(0xffc04a), red = cel(0xff2f5a, { emissive: 0xa01030, emissiveIntensity: 0.6 }); put(root, C(1.7, 1.9, 0.2, 24), rim, [0, 0.02, 0]); const b = put(root, C(1.35, 1.35, 0.5, 24), red, [0, 0.24, 0]);
    return { root, sync: (p, t) => { b.position.y = 0.24 - p.a * 0.3; red.color.set(p.a > 0.5 ? 0x38d090 : 0xff2f5a); red.emissive.set(p.a > 0.5 ? 0x106038 : 0xa01030); red.emissiveIntensity = p.a > 0.5 ? 0.9 : 0.5 + Math.sin(t * 5) * 0.2; } };
  },
  /** A square of the table. The one that isn't there leaves its outline behind. */
  felt(q) {
    const root = new THREE.Group(), color = [0xd81e48, 0x2c2450, 0xffc04a][q.c], full = new THREE.Group(), ghost = new THREE.Group(), edge = cel(0xffe9c4), glow = q.c === 1 ? 0x24e6d2 : q.c ? 0xffc04a : 0xff5a7a; root.add(full, ghost); root.scale.setScalar(q.size / 3.6);
    put(full, B(3.6, 0.6, 3.6), edge, [0, -0.32, 0]); put(full, B(3.3, 0.1, 3.3), cel(color, { emissive: color, emissiveIntensity: 0.25 }), [0, -0.03, 0]);
    const mark = new THREE.Shape(); if (q.c === 1) { mark.moveTo(0, 1); mark.bezierCurveTo(0.2, 0.5, 1, 0.2, 0.95, -0.3); mark.bezierCurveTo(0.9, -0.8, 0.3, -0.7, 0.12, -0.4); mark.lineTo(0.3, -1); mark.lineTo(-0.3, -1); mark.lineTo(-0.12, -0.4); mark.bezierCurveTo(-0.3, -0.7, -0.9, -0.8, -0.95, -0.3); mark.bezierCurveTo(-1, 0.2, -0.2, 0.5, 0, 1); } else if (q.c === 0) { mark.moveTo(0, -1); mark.bezierCurveTo(-0.3, -0.5, -1.1, -0.1, -1, 0.45); mark.bezierCurveTo(-0.9, 1, -0.2, 0.95, 0, 0.45); mark.bezierCurveTo(0.2, 0.95, 0.9, 1, 1, 0.45); mark.bezierCurveTo(1.1, -0.1, 0.3, -0.5, 0, -1); } else { mark.moveTo(0, 1.1); mark.lineTo(0.8, 0); mark.lineTo(0, -1.1); mark.lineTo(-0.8, 0); }
    const m = put(full, new THREE.ShapeGeometry(mark).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: q.c === 1 ? 0xd8e8ff : q.c ? 0x7a3a00 : 0xffe9c4 }), [0, 0.03, 0]); m.castShadow = false;
    const line = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.7 }); for (const [w, d, x, z] of [[3.6, 0.1, 0, 1.75], [3.6, 0.1, 0, -1.75], [0.1, 3.6, 1.75, 0], [0.1, 3.6, -1.75, 0]]) put(ghost, B(w, 0.1, d), line, [x, -0.05, z]).castShadow = false; const gm = put(ghost, m.geometry, line, [0, -0.02, 0]); gm.scale.setScalar(0.7); gm.castShadow = false;
    return { root, sync: (p, t) => { full.visible = p.a > 0.25; full.scale.setScalar(0.5 + p.a * 0.5); m.visible = p.b < 0.4 || Math.sin(t * 30) > 0; ghost.visible = p.a < 0.6; line.opacity = 0.45 + Math.sin(t * 5) * 0.15; } };
  },
  /** A searchlight's pool on the ground, and the beam down to it. */
  beam(q) {
    const root = new THREE.Group(), pool = put(root, new THREE.CircleGeometry(q.size, 32).rotateX(-Math.PI / 2), ringMat(0xfff0a0, 0.55), [0, 0.07, 0]), rim = put(root, new THREE.RingGeometry(q.size - 0.16, q.size, 36).rotateX(-Math.PI / 2), ringMat(0xffffff, 0.9), [0, 0.09, 0]);
    const cone = put(root, new THREE.CylinderGeometry(0.4, q.size, 17, 22, 1, true).translate(0, 8.5, 0), ringMat(0xfff0a0, 0.13)); for (const o of [pool, rim, cone]) o.castShadow = false;
    // Slung from something that hovers.
    const pod = new THREE.Group(); pod.position.y = 17.4; root.add(pod); put(pod, new THREE.SphereGeometry(0.9, 12, 8).scale(1, 0.7, 1), cel(0x4a3a78)); put(pod, new THREE.TorusGeometry(1.2, 0.14, 6, 20).rotateX(Math.PI / 2), cel(0xffc04a)); put(pod, new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), [0, -0.5, 0]);
    return { root, sync: (p, t) => { const c = p.a ? 0xff3a4a : 0xfff0a0; for (const o of [pool, cone]) (o.material as THREE.MeshBasicMaterial).color.setHex(c); (rim.material as THREE.MeshBasicMaterial).color.setHex(p.a ? 0xff3a4a : 0xffffff); pod.rotation.y = t * 2; } };
  },
  die(q) {
    const root = new THREE.Group(), g = new THREE.Group(), s = q.size, body = cel(0xfff0dc, { emissive: 0x4a2a38, emissiveIntensity: 0.5 }), red = cel(0xd81e48), edge = cel(0xffc04a); root.add(g);
    put(g, B(s - 0.06, s - 0.06, s - 0.06), body); for (const a of [-1, 1]) for (const b of [-1, 1]) { put(g, B(s, 0.2, 0.2), edge, [0, a * s / 2.04, b * s / 2.04]); put(g, B(0.2, s, 0.2), edge, [a * s / 2.04, 0, b * s / 2.04]); put(g, B(0.2, 0.2, s), edge, [a * s / 2.04, b * s / 2.04, 0]); }
    const P: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
    for (const [n, r] of [[1, [0, 0, 0]], [6, [Math.PI, 0, 0]], [2, [Math.PI / 2, 0, 0]], [5, [-Math.PI / 2, 0, 0]], [3, [0, 0, Math.PI / 2]], [4, [0, 0, -Math.PI / 2]]] as [number, V3][]) { const f = new THREE.Group(); f.rotation.set(...r); for (const [a, b] of P[n]) put(f, new THREE.CylinderGeometry(n === 1 ? 0.95 : 0.52, n === 1 ? 0.95 : 0.52, 0.06, 16), red, [a * s * 0.27, s / 2, b * s * 0.27]).castShadow = false; g.add(f); }
    fuse(g); const o = new THREE.Quaternion();
    return { root, sync: (p, t, dt) => { const v = p.path?.[0]; if (v) { o.set(v.x, v.y, v.z, p.b); if (o.lengthSq() > 0.5) g.quaternion.slerp(o, Math.min(1, dt * 40)); } g.position.y = 0; void t; } };
  },
  /** He waves. All tubes, three storeys tall. */
  cowboy() {
    const root = new THREE.Group(), glowOf = (c: number) => new THREE.MeshBasicMaterial({ color: c }), gold = glowOf(0xffc04a), turq = glowOf(0x24e6d2), pink = glowOf(0xff5a8a), cream = glowOf(0xfff0d0), violet = glowOf(0x9a5cff), steel = cel(0x34245c), still = new THREE.Group(); root.add(still); root.rotation.y = 0;
    const tube = (to: THREE.Object3D, m: THREE.Material, r: number, pts: [number, number][], x = -1.6, close = false) => put(to, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(x, y, z)), close, 'catmullrom', 0.3), pts.length * 7, r, 6, close), m).castShadow = false;
    put(still, B(0.5, 25, 13), steel, [1, 12.6, 0]); for (const y of [3, 9, 15, 21]) put(still, B(0.9, 0.4, 13.4), cel(0x241848), [0.7, y, 0]);
    // Boots, chaps, belt with a buckle, waistcoat, a scarf, a grin.
    for (const s of [-1, 1]) { tube(still, violet, 0.2, [[s * 0.6, 9], [s * 1, 5], [s * 1.6, 1.8], [s * 3.4, 1.4], [s * 3.6, 0.5], [s * 1.2, 0.4], [s * 0.9, 1.8], [s * 0.25, 7.4]]); tube(still, turq, 0.2, [[s * 1.6, 9.8], [s * 1.9, 12.6], [s * 2.6, 15.2], [s * 0.9, 15.8]]); }
    tube(still, gold, 0.24, [[-1.9, 9.6], [1.2, 9.6]]); tube(still, gold, 0.16, [[-0.7, 9], [0.7, 9], [0.7, 10.3], [-0.7, 10.3]], -1.8, true);
    tube(still, pink, 0.24, [[-1.3, 15.9], [0, 15.1], [1.3, 15.9], [0, 16.2]], -1.9, true); tube(still, pink, 0.2, [[1.2, 15.7], [2, 14.9], [1.7, 14]], -1.9);
    tube(still, cream, 0.2, [[-1.5, 19.2], [-1.6, 17.4], [0, 16.1], [1.6, 17.4], [1.5, 19.2]]); tube(still, cream, 0.12, [[-0.7, 17.2], [0.1, 16.9], [0.9, 17.4]], -1.8); for (const s of [-1, 1]) tube(still, turq, 0.14, [[s * 0.8 - 0.25, 18.3], [s * 0.8, 18.55], [s * 0.8 + 0.25, 18.3]], -1.8);
    // The hat: the brim is what you stand on.
    put(still, B(4.2, 0.6, 9.2), cel(0x6a3a1a, { emissive: 0x4a2400 }), [-0.7, 19.7, 0]); tube(still, gold, 0.26, [[-4.6, 20.5], [-4, 19.9], [0, 19.55], [4, 19.9], [4.6, 20.5]], -2.9); tube(still, gold, 0.24, [[-2.4, 20], [-2.2, 23], [-1, 23.6], [0, 22.9], [1, 23.6], [2.2, 23], [2.4, 20]], 0.4); tube(still, pink, 0.2, [[-2.3, 20.9], [2.3, 20.9]], 0.3);
    put(still, B(4, 0.6, 2.4), cel(0x6a3a1a, { emissive: 0x4a2400 }), [-0.6, 9.5, 2.4]);
    fuse(still, true);
    const arms = [-1, 1].map((s) => { const seg = [0, 1].map(() => { const o = put(root, new THREE.CylinderGeometry(0.26, 0.26, 1, 7), turq); o.castShadow = false; return o; }), hand = new THREE.Group(); root.add(hand); put(hand, B(3, 0.5, 3), cel(0x8a4a2a, { emissive: 0x5a2a08 }), [0, -0.3, 0]); for (const [w, d, x, z] of [[3.1, 0.2, 0, 1.5], [3.1, 0.2, 0, -1.5], [0.2, 3.1, 1.5, 0], [0.2, 3.1, -1.5, 0]]) put(hand, B(w, 0.2, d), cream, [x, -0.04, z]).castShadow = false; for (let i = 0; i < 3; i++) put(hand, B(0.3, 0.3, 1.3), cream, [-0.9 + i * 0.9, -0.2, s * 2]); fuse(hand, true); return { s, seg, hand }; });
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    return { root, sync: (p, t) => { arms.forEach(({ s, seg, hand }, i) => { const h = p.path?.[i]; if (!h) return; hand.position.set(-1.4, h.y, h.z); a.set(-1.4, 15, s * 2.5); c.set(-1.4, h.y - 0.4, h.z); b.copy(a).add(c).multiplyScalar(0.5); b.z += s * 1.6; b.y -= 0.8; for (const [o, m, n] of [[seg[0], a, b], [seg[1], b, c]] as const) { d.copy(n).sub(m); const l = d.length(); o.position.copy(m).addScaledVector(d, 0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(up, d.divideScalar(l)); } }); const k = Math.sin(Math.floor(t * 15) * 78.2) > 0.96 ? 0.5 : 1; turq.color.setHex(0x24e6d2).multiplyScalar(k); } };
  },
};
