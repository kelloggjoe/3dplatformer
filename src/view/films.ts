import * as THREE from 'three';
import { champion } from './bull';
import { B, band, C, type Cue, type Cut, ease, Film, flail, level, lin, mix, mix3, patron, planet, pose, put, S, stool, toss, type V3 } from './film';
import type { HubLevel, Prop } from '../sim/adventure';
import { canvas, cel, crest, CREST, fuse, N, neon, taper } from './paint';
import { boss } from './vulture';

const set = (o: THREE.Object3D, p: V3, r?: V3) => { o.position.set(...p); if (r) o.rotation.set(...r); };
const puppet = (): Prop => ({ kind: '', pos: new THREE.Vector3(), prev: new THREE.Vector3(), yaw: 0, prevYaw: 0, size: 1, on: true, a: 0, b: 0, c: 0 });
const glow = (c: number) => new THREE.MeshBasicMaterial({ color: c });
const planks = (a: string, b: string, n = 8) => { const t = canvas(256, 256, (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect((i * 256) / n, 0, 256 / n - 3, 256); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect((i * 256) / n + 6, (i * 71) % 220, 3, 40); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** Bits of wall, dust and whatever else is going everywhere: `n` of them out from `at` along `dir`. */
function burst(to: THREE.Object3D, mats: THREE.Material[], n: number, at: V3, dir: V3, size = 0.2) {
  const bits = Array.from({ length: n }, (_, i) => { const r = (k: number) => { const v = Math.sin(i * 12.99 + k * 78.2) * 43758.5; return v - Math.floor(v); }; const o = put(to, B(size * (0.5 + r(1)), size * (0.5 + r(2) * 2), size * 0.35), mats[i % mats.length]); o.visible = false; return { o, v: [dir[0] * (0.5 + r(3)) + (r(4) - 0.5) * 7, dir[1] * r(5) + 1.5 + r(6) * 4, dir[2] * (0.5 + r(7)) + (r(8) - 0.5) * 4] as V3, s: r(9) * 12 }; });
  return (t: number, floor = 0.05) => { for (const { o, v, s } of bits) { const y = at[1] + v[1] * t - 7 * t * t, k = Math.max(floor, y); o.visible = t > 0 && t < 4; o.position.set(at[0] + v[0] * Math.min(t, 1.1), k, at[2] + v[2] * Math.min(t, 1.1)); if (y > floor) o.rotation.set(t * s, t * s * 0.7, 0); } };
}
/** A cloud of dust where somebody landed. */
function dust(to: THREE.Object3D, color: number) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }), all = Array.from({ length: 12 }, (_, i) => { const o = put(to, new THREE.IcosahedronGeometry(1, 1), m); o.castShadow = o.receiveShadow = false; return { o, a: i * 0.52 }; });
  return (t: number, p: V3) => { m.opacity = 0.75 * (1 - lin(t, 0.1, 0.8)); for (const { o, a } of all) { o.visible = t > 0 && t < 0.8; const r = 0.3 + 1.3 * (1 - (1 - lin(t, 0, 0.8)) ** 2.4); o.position.set(p[0] + Math.sin(a) * r, p[1] + 0.2 + t * 0.7 + (a % 1) * 0.3, p[2] + Math.cos(a) * r); o.scale.setScalar(0.12 + 0.26 * Math.sin(Math.min(1, t * 1.4) * 2.4)); } };
}
/** Seen by everyone in the room: heads round, one after another. */
const stare = (all: { p: ReturnType<typeof patron>; to: number }[], t: number, from: number) => all.forEach(({ p, to }, i) => { const k = ease(t, from + i * 0.08, from + 0.25 + i * 0.08); p.head.rotation.y = mix(Math.sin(t * 1.1 + i * 2) * 0.3, to, k); p.head.position.y = 1.66 + (k > 0 ? 0.05 * k : Math.sin(t * 5.6 + i) * 0.015); p.arms.forEach((a, j) => { a.rotation.x = k ? 0 : Math.max(0, Math.sin(t * 1.7 + i + j)) * -0.4; }); });

/** The shape of a man in a hurry. */
function gap() { const shape = new THREE.Shape(); ([[-0.24, 0.1], [-0.5, 0.05], [-0.36, 0.75], [-0.46, 0.95], [-0.95, 0.75], [-1.05, 1.0], [-0.5, 1.42], [-0.34, 1.5], [-0.34, 1.72], [-0.95, 1.8], [-0.95, 1.92], [-0.34, 1.98], [-0.26, 2.4], [0.26, 2.4], [0.34, 1.98], [0.95, 1.92], [0.95, 1.8], [0.34, 1.72], [0.34, 1.5], [0.5, 1.42], [1.05, 1.0], [0.95, 0.75], [0.46, 0.95], [0.36, 0.75], [0.5, 0.05], [0.24, 0.1], [0, 0.6]] as const).forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ShapeGeometry(shape); }
/** A lid for a room, which doesn't get in the sun's way. */
const ceiling = (to: THREE.Object3D, w: number, d: number, y: number, z: number, m: THREE.Material) => { const o = put(to, B(w, 0.2, d), m, [0, y, z]); o.castShadow = o.receiveShadow = false; };

/** Everyone lands the same way: badly. Flight from behind the start line, face first, and a slide. */
const landing = (t: number, from: V3): V3 => t < 0.8 ? toss(t, 0, 0.8, from, [0, 0, -2.6], 1.2) : [0, 0, mix(-2.6, 0, 1 - (1 - lin(t, 0.8, 1.5)) ** 2)];

/** His impression of somebody at the end of the bar: a finger up either side of the hat. */
const SNOUT: V3 = [0, 1.45, 2.75];
const HORNS: [V3, V3] = [[-0.33, 0.84, 0.1], [0.33, 0.84, 0.1]];

// ─────────────────────────────── 1. Milk ───────────────────────────────
function milk(hub: HubLevel, spot: THREE.Vector3) {
  const f = new Film(spot, hub.spawnFacing, { top: 0x2b4a86, low: 0xf2a05a, hemi: 0xffe2b8, ground: 0x8a5a40, power: 2.3 }, { fill: 0.34, key: 2.7, keyColor: 0xffc88a, rim: 0xff9a4a, rimPower: 2.4, haze: 0x3a1a1c, near: 6, far: 26, out: { fill: 0.3, key: 0.35, rim: 0xff8a3c, rimPower: 2.8, near: 26, far: 90, haze: 0xd8743c }, shafts: [[[7.6, 6.2, 5.2], [-2.6, 0, -2], 2.2, 0xffb060, 0.3], [[-4.5, 4.5, 0.5], [-4.5, 0, 0.5], 1.9, 0xffb050, 0.24], [[4.5, 4.5, 0.5], [4.5, 0, 0.5], 1.9, 0xffb050, 0.24]] }), g = f.set;
  const wood = cel(0xffffff, { map: planks('#9a6238', '#8a5530') }), floor = cel(0xffffff, { map: planks('#7a4a2e', '#6c4028', 10) }), dark = cel(0x4a2a20), bar = cel(0x7c3f28), top = cel(0xb0703c), white = cel(0xfff8ea), glass = cel(0xdff4f8, { transparent: true, opacity: 0.3, depthWrite: false }), cream = glow(0xfff4e0), warm = glow(0xffd888), sand = cel(0xe8a868), brass = cel(0xffc23c, { emissive: 0x9a5a10, emissiveIntensity: 0.4 });
  // ── Inside ──
  const room = new THREE.Group(); g.add(room);
  put(room, B(20, 0.2, 13), floor, [0, -0.1, 0.8]); put(room, B(20, 6.4, 0.3), wood, [0, 3.2, -5.2]); for (const s of [-1, 1]) put(room, B(0.3, 6.4, 13), wood, [s * 9.6, 3.2, 0.8]); put(room, B(20, 6.4, 0.3), wood, [0, 3.2, 7]);
  for (const x of [-6, 0, 6]) put(room, B(0.4, 0.4, 13), dark, [x, 6, 0.8]);
  put(room, B(14, 1.05, 0.9), bar, [0, 0.52, -2.4]); put(room, B(14.4, 0.12, 1.15), top, [0, 1.1, -2.4]); for (let i = 0; i < 9; i++) put(room, B(0.12, 0.9, 0.06), dark, [-6.4 + i * 1.6, 0.5, -1.93]); put(room, C(0.05, 0.05, 14, 8), brass, [0, 0.25, -1.75], [0, 0, Math.PI / 2]);
  // Bottles, a mirror, and a portrait of the champion, from when he was.
  for (const y of [2, 2.9]) { put(room, B(12, 0.1, 0.5), dark, [0, y, -4.8]); for (let i = 0; i < 22; i++) if (Math.abs(i - 10.5) > 3) put(room, C(0.06, 0.12, 0.45 + (i % 3) * 0.1, 7), cel([0x4f8a6a, 0xb8583a, 0xd8a840, 0x5a7aa0][i % 4]), [-5.6 + i * 0.54, y + 0.3, -4.8]); }
  put(room, B(3, 2.4, 0.12), brass, [0, 3.1, -4.6]); put(room, new THREE.PlaneGeometry(2.7, 2.1), cel(0xffffff, { map: canvas(270, 210, (x) => { x.fillStyle = '#e8b868'; x.fillRect(0, 0, 270, 210); x.fillStyle = '#7a3628'; x.beginPath(); x.ellipse(135, 128, 56, 62, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(135, 172, 40, 26, 0, 0, 7); x.fillStyle = '#e0a890'; x.fill(); x.strokeStyle = '#fff0d0'; x.lineWidth = 16; x.beginPath(); x.moveTo(90, 90); x.quadraticCurveTo(26, 96, 34, 34); x.moveTo(180, 90); x.quadraticCurveTo(244, 96, 236, 34); x.stroke(); x.fillStyle = '#201018'; for (const s of [-1, 1]) { x.beginPath(); x.arc(135 + s * 24, 112, 8, 0, 7); x.fill(); x.fillRect(135 + s * 24 - 16, 92, 32, 7); x.beginPath(); x.arc(135 + s * 14, 172, 5, 0, 7); x.fill(); } x.strokeStyle = '#ffc93c'; x.lineWidth = 7; x.beginPath(); x.arc(135, 188, 15, 0, 7); x.stroke(); }) }), [0, 3.1, -4.52]);
  for (const x of [-4.5, 4.5]) { put(room, new THREE.TorusGeometry(0.75, 0.07, 6, 18).rotateX(Math.PI / 2), dark, [x, 4.3, 0.5]); for (let i = 0; i < 5; i++) put(room, S(0.12, 8, 6), warm, [x + Math.sin(i * 1.26) * 0.75, 4.42, 0.5 + Math.cos(i * 1.26) * 0.75]); put(room, C(0.03, 0.03, 1.8, 5), dark, [x, 5.2, 0.5]); }
  ceiling(g, 20, 13, 6.4, 0.8, wood);
  const crowd = ([['gent', 0x3f5a78, 0x2c2a38, 0xe0a880, -5.6, 2.2, 0.9, 1.2], ['lizard', 0x8a4a3a, 0xd0a060, 0x7a9a58, -3.8, 3.4, -2.6, 0.5], ['frog', 0x6a5a88, 0x7a3a34, 0x8ab060, -6.6, 4.4, 1.9, 0.6], ['lizard', 0x4a7a6a, 0x33303c, 0xc08a50, 1.8, 5, 2.6, 0.5], ['gent', 0x9a5a34, 0xe0c890, 0xd89a78, 3.8, 5.2, -2.4, -0.7]] as const).map(([k, c, h, s, x, z, yaw, to]) => { const p = patron(k, c, h, s); set(p.root, [x, 0, z], [0, yaw, 0]); room.add(p.root); return { p, to: to * 0.9 }; });
  for (const [x, z] of [[-5.2, 3.4], [2.8, 5]]) { put(room, C(0.95, 0.95, 0.1, 16), top, [x, 1, z]); put(room, C(0.12, 0.3, 1, 8), dark, [x, 0.5, z]); for (let i = 0; i < 4; i++) put(room, B(0.18, 0.02, 0.26), white, [x + Math.sin(i * 1.7) * 0.5, 1.07, z + Math.cos(i * 1.7) * 0.5], [0, i, 0]); }
  const keep = patron('lizard', 0xe8dcc0, 0x3a3040, 0x9a8a4a); room.add(keep.root);
  fuse(room, false, [keep.root, ...crowd.map((c) => c.p.root)]);
  const seat = stool(0.98); g.add(seat);
  const bull = champion({ arena: { pos: { y: 0 } } } as HubLevel), bp = puppet(); g.add(bull.root);
  const pail = new THREE.Group(); g.add(pail); put(pail, C(0.55, 0.42, 0.75, 12), cel(0x8a92a0), [0, 0.38, 0]); put(pail, C(0.5, 0.5, 0.05, 12), white, [0, 0.7, 0]);
  const mug = () => { const m = new THREE.Group(); put(m, C(0.13, 0.11, 0.34, 10), glass, [0, 0.17, 0]); const fill = put(m, C(0.118, 0.1, 0.27, 10), cream, [0, 0.16, 0]); g.add(m); return { m, fill }; };
  const milk = mug(), rag = put(g, B(0.3, 0.05, 0.24), cel(0xf0e0c0));
  // ── Out in the street ──
  const X = 60, out = new THREE.Group(); out.position.x = X; g.add(out);
  put(out, B(90, 0.2, 60), sand, [0, -0.1, 14]); put(out, B(13, 6, 0.4), wood, [0, 3, 0]); put(out, B(14.5, 0.9, 0.5), dark, [0, 6.2, 0.1]); put(out, B(9, 2.2, 0.35), wood, [0, 7.2, 0]);
  put(out, B(13.6, 0.25, 3), top, [0, 0.12, 1.6]); put(out, B(14, 0.2, 3.3), dark, [0, 3.9, 1.7], [0.1, 0, 0]); for (const x of [-6.4, -2.6, 2.6, 6.4]) put(out, B(0.25, 3.8, 0.25), dark, [x, 1.9, 3]);
  put(out, B(2.3, 2.9, 0.42), warm, [0, 1.6, 0.03]); for (const x of [-4.4, 4.4]) { put(out, B(2, 1.5, 0.42), warm, [x, 2, 0.03]); put(out, B(2.2, 0.12, 0.5), dark, [x, 2, 0.05]); put(out, B(0.12, 1.6, 0.5), dark, [x, 2, 0.05]); }
  // A horn mug, since nobody here can read.
  const sign = new THREE.Group(); sign.position.set(0, 7.2, 0.3); out.add(sign); put(sign, B(1, 1.25, 0.3), top); put(sign, new THREE.TorusGeometry(0.36, 0.1, 6, 14), top, [0.62, 0, 0]); put(sign, S(0.38, 9, 6), white, [-0.24, 0.66, 0]); put(sign, S(0.42, 9, 6), white, [0.22, 0.68, 0]);
  for (const [x, z, w, h, c] of [[-30, -22, 14, 13, 0xb0583a], [-14, -30, 16, 9, 0xc46a40], [22, -26, 18, 15, 0xa85034], [40, -20, 12, 8, 0xc06a44]]) { put(out, C(w * 0.42, w * 0.6, h, 9), cel(c), [x, h / 2 - 0.5, z]); put(out, C(w * 0.43, w * 0.43, h * 0.12, 9), cel(0xe0a068), [x, h - 1.2, z]); }
  for (const [x, z, s] of [[-9.5, 4, 1.2], [10, 2.5, 0.9]]) { put(out, C(0.36 * s, 0.42 * s, 3.4 * s, 8), cel(0x71845a), [x, 1.7 * s, z]); put(out, C(0.2 * s, 0.2 * s, 1.3 * s, 7), cel(0x71845a), [x + 0.8 * s, 2.2 * s, z]); put(out, C(0.2 * s, 0.2 * s, 0.8 * s, 7), cel(0x71845a), [x + 0.4 * s, 1.6 * s, z], [0, 0, 1.57]); }
  fuse(out, true);
  planet(g, [X + 13, 21, -70], 46, ['#ffe0a0', '#f08a50', '#8a3a4a'], '#ffc890');
  const doors = [-1, 1].map((s) => { const d = new THREE.Group(); d.position.set(X + s * 1.1, 1.55, 0.4); g.add(d); put(d, B(1.04, 1.5, 0.1), bar, [-s * 0.54, 0, 0]); for (let i = 0; i < 4; i++) put(d, B(0.86, 0.1, 0.16), top, [-s * 0.54, -0.5 + i * 0.32, 0]); return d; });
  const weed = new THREE.Group(); g.add(weed); for (let i = 0; i < 9; i++) put(weed, new THREE.TorusGeometry(0.42 + (i % 3) * 0.04, 0.022, 4, 18), cel(0xb08048), [0, 0, 0], [i * 1.9, i * 2.7, i]);
  const puff = dust(g, 0xf0d0a0);
  // ── And in the hub ──
  // Written in one long run; `skip` is where the scissors went. `on` turns a time in the script into a time on screen.
  const skip = [[21.62, 22.95], [25.3, 26.4]] as const, on = (t: number) => skip.reduce((s, [a, b]) => s - Math.max(0, Math.min(t, b) - a), t), off = (t: number) => { for (const [a, b] of skip) if (t >= a - 1e-6) t += b - a; return t; };
  const T = 26.4, tail = f.tail, late = new THREE.Group(), lm = mug(), ls = stool(0.98), land = dust(tail, 0xf4d4a4), thud = dust(tail, 0xf4d4a4); tail.add(late, ls); late.add(lm.m);
  const H = f.hero, steam = Array.from({ length: 6 }, () => { const o = put(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xfff6e6, transparent: true, opacity: 0.7 })); o.castShadow = false; return o; });
  const skin = cel(0xc08050), fingers = H.hands.map((h, i) => { const q = new THREE.Group(), o = i ? 1 : -1; put(q, C(0.05, 0.062, 0.2, 8), skin, [o * 0.03, 0.12, 0], [0, 0, -o * 0.35]); put(q, C(0.036, 0.05, 0.17, 8), skin, [o * 0.05, 0.27, 0], [0, 0, o * 0.12]); put(q, S(0.037, 8, 6), skin, [o * 0.04, 0.355, 0]); h.add(q); return q; });
  const at: V3 = [-1.6, 0.68, -1.2], hand = new THREE.Vector3(), grip = (o: THREE.Object3D, i: number, p: V3 = [0, 0, 0]) => { H.root.updateMatrixWorld(true); hand.set(...p); H.hands[i].localToWorld(hand); o.parent!.worldToLocal(hand); o.position.copy(hand); };
  f.sun.position.set(6, 12, 9);
  // One good bang, for one good moment.
  const spark = (r: number, k: number, m: THREE.Material) => { const s = new THREE.Shape(); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, q = i % 2 ? r * k : r * (0.8 + 0.2 * Math.sin(i * 5)); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } const o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); return o; }, pow = new THREE.Group(); { const o = spark(1.5, 0.55, glow(0xff8a2c)), w = spark(1.05, 0.55, glow(0xfffbe8)); w.position.z = 0.02; pow.add(o, w); g.add(pow); }
  // Who, him?
  const jab = new THREE.Group(); g.add(jab); put(jab, S(0.16, 9, 7), skin); put(jab, C(0.05, 0.065, 0.3, 8), skin, [0.04, 0.24, 0]); put(jab, S(0.05, 7, 5), skin, [0.04, 0.39, 0]); put(jab, C(0.13, 0.16, 0.2, 8), cel(0x4a2f20), [-0.02, -0.18, 0]);
  // The keeper only has the one laugh, but he puts his whole face into it.
  const lids = [-1, 1].map((s) => { const o = new THREE.Group(); o.position.set(s * 0.12, 0.07, 0.2); keep.head.add(o); put(o, S(0.1, 8, 6), cel(0x9a8a4a)); put(o, new THREE.TorusGeometry(0.062, 0.018, 5, 10, Math.PI), cel(0x1c1018), [0, -0.02, 0.09]); return o; }), maw = new THREE.Group(); maw.position.set(0, -0.14, 0.36); keep.head.add(maw); put(maw, S(0.14, 10, 8), cel(0x3a0c18), [0, 0, 0], [0, 0, 0], [1, 1, 1.1]); put(maw, S(0.09, 8, 6), cel(0xe06070), [0, -0.05, 0.07]);
  const HIT = 21.42;
  const act = (real: number, dt: number) => {
    const t = off(real), inside = t < 21.8, u = t - T;
    pow.visible = t > HIT && t < 21.8; pow.position.set(-2.15, 1.5, -0.55); pow.rotation.set(0, -1.75, t * 2, 'YXZ'); pow.scale.setScalar(0.15 + 0.38 * ease(t, HIT, HIT + 0.07));
    jab.visible = t > 7 && t < 8.35; jab.position.set(-1.05 + Math.sin(t * 13) * 0.025, 2.42 + Math.sin(t * 13) * 0.05, -2.3); jab.rotation.set(-0.35, 0, -0.62);
    f.sun.position.set(inside ? 5 : X + 9, 12, inside ? 8 : 16); f.sun.target.position.set(inside ? 0 : X, 0, 0);
    room.visible = inside; bull.root.visible = pail.visible = inside; seat.visible = inside || (t > 24.6 && u < 0);
    // Himself.
    if (u >= 0) {
      const p = pose(u, [[0, 'fly'], [0.78, 'flat', 0.08], [2.5, 'daze', 0.25], [3.2, 'gulp', 0.3], [4.5, 'daze', 0.2], [5.25, 'stand', 0.3]]);
      if (u < 0.78) { flail(p, u); p.tilt = [-0.5 + u * 2.4, u * 4, 0]; } if (u > 1.5 && u < 2.3) p.F = [[-0.24, -0.7, -0.05], [0.24, -0.7 + 0.1 * Math.max(0, Math.sin(u * 16)), -0.05 - 0.16 * Math.max(0, Math.sin(u * 16))]];
      if (u > 4.55 && u < 4.8) p.drop = (p.drop ?? 0) + Math.sin(lin(u, 4.55, 4.8) * Math.PI) * 0.35; if (u > 5.3) p.head = [0, Math.sin((u - 5.3) * 7) * 0.4 * (1 - lin(u, 5.3, 6.3)), 0];
      H.act({ at: landing(u, [-1.6, 6, -15]), yaw: u < 2.5 ? 0 : 0, ...p }, dt);
    } else if (t < 2.8) {
      // In from the street, in no hurry, with the sky behind him.
      const s = t * 7.2, st = Math.sin(s), lift = Math.max(0, Math.cos(s)) * 0.14, lift2 = Math.max(0, -Math.cos(s)) * 0.14;
      H.act({ at: [X - 3 + t * 0.95, 0.73 + Math.abs(Math.cos(s)) * 0.05 + (t > 2.35 ? 0.2 : 0), 8.8 - t * 2.45], yaw: Math.PI - 0.37, ...pose(0, [[0, 'stand']]), tilt: [0.07, st * 0.09, st * 0.05], head: [-0.12, -st * 0.06, 0], H: [[-0.44, -0.1, -st * 0.26], [0.44, -0.1, st * 0.26]], F: [[-0.16, -0.68 + lift, st * 0.36], [0.16, -0.68 + lift2, -st * 0.36]] }, dt);
    } else if (inside) {
      // A good story, told with both hands, about somebody who isn't listening. Yet.
      const p = pose(t, [[0, 'lean'], [18.9, 'sit', 0.3], [20.05, 'hide', 0.25]]), talk = ease(t, 3.2, 3.6) * (1 - ease(t, 6.2, 6.5)), point = ease(t, 6.4, 6.65) * (1 - ease(t, 8.3, 8.55)), pong = ease(t, 10.5, 10.75) * (1 - ease(t, 11.5, 11.7)), horns = ease(t, 8.5, 8.8) * (1 - ease(t, 20, 20.2)) * (1 - pong), fun = horns * (1 - ease(t, 18.5, 19.1));
      const say = (i: number): V3 => [(i ? 1 : -1) * (0.34 + 0.16 * Math.sin(t * 7.4 + i * 2)), 0.32 + 0.2 * Math.sin(t * 9.1 + i * 2.6), 0.42 + 0.1 * Math.cos(t * 6.3 + i)];
      const droop = ease(t, 19.7, 19.95);
      p.H = [0, 1].map((i) => { let h = p.H[i]; h = mix3(h, say(i), talk); h = mix3(h, i ? [0.2, 0.72 + Math.sin(t * 11) * 0.05, 0.62] : [-0.42, 0.05, 0.2], point); h = mix3(h, i ? [0.34 + Math.sin(t * 19) * 0.2, 0.5, 0.52] : [-0.06, 0.44, 0.46], pong); return mix3(h, [HORNS[i][0], HORNS[i][1] + Math.sin(t * 13 + i * 3) * 0.03 * fun, HORNS[i][2]], horns); }) as [V3, V3];
      const butt = (a: number) => Math.sin(lin(t, a, a + 0.5) * Math.PI) ** 2, charge = butt(9.5) + butt(12.0) + butt(12.8) + butt(16.7) + butt(17.5);
      p.tilt = [p.tilt[0] + talk * Math.sin(t * 4.1) * 0.08 + point * -0.12 + charge * 0.32, talk * Math.sin(t * 2.7) * 0.16 + fun * Math.sin(t * 6.5) * 0.2, fun * Math.sin(t * 6.5) * 0.1];
      p.head = [talk * Math.sin(t * 8) * 0.08 - point * 0.28 + charge * 0.3 + pong * -0.1, talk * Math.sin(t * 3.3) * 0.25 + pong * 0.45, fun * Math.sin(t * 6.5 + 0.8) * 0.16];
      p.drop = -Math.abs(Math.sin(t * 6.5)) * 0.05 * fun; if (t > 19.3) p.head = [-0.3 * ease(t, 19.3, 19.7), 0, 0]; if (t > 20.4) p.tilt = [-0.2, 0, Math.sin(t * 40) * 0.03];
      fingers.forEach((q, i) => { q.visible = horns > 0.4; q.rotation.z = (i ? -1 : 1) * droop * 1.5 * (i ? 1 : ease(t, 19.8, 20.05)); });
      H.act({ at: [at[0], at[1], at[2]], yaw: Math.PI + level(t, [[18.9, 0], [19.5, -2]]), ...p, ...(t > HIT ? { squash: 0.72, tilt: [-0.5, 0, 0.2] as V3, H: [[-0.7, 0.6, 0.3], [0.7, 0.6, 0.3]] as [V3, V3] } : {}) }, dt);
    } else {
      const k = t - 23.3, p = flail(pose(0, [[0, 'fly']]), t); p.tilt = [-0.35 + k * 0.5, Math.sin(k * 7) * 0.7, k * 1.6];
      H.act({ at: toss(k, 0, 1.25, [X, 1.3, -1], [X + 1.1, 2.1, 15.2], 0.75), yaw: 0, ...p }, dt); H.root.visible = k > 0 && k < 1.25;
    }
    if (!inside || u >= 0) for (const q of fingers) q.visible = false;
    milk.m.visible = inside; milk.m.position.set(at[0] + 0.42, 1.16 + 0.05 * Math.max(0, Math.sin((t - 17.05) * 6.3)) * (t > 17 && t < 18.6 ? 1 : 0), -2.12);
    // The keeper polishes the same spot he always does, until it gets too good. Then he sees who's coming.
    const mirth = ease(t, 11.9, 12.3) * (1 - ease(t, 17.2, 17.35)), oh = ease(t, 17.25, 17.4), duck = ease(t, 18.05, 18.4), ha = Math.sin(t * 17), bang = Math.max(0, Math.sin((t - 12.5) * 12.5)) * mirth;
    set(keep.root, [-0.75 + 0.05 * Math.sin(t * 1.3) * (1 - oh), -1.8 * duck - 0.11 * mirth * Math.abs(ha), -3.45 + 0.12 * mirth], [mirth * (-0.16 + 0.1 * ha) - 0.1 * oh, -0.42 + 1.35 * oh, 0]);
    keep.head.rotation.set(mirth * (-0.5 + 0.14 * ha) + 0.05 * Math.sin(t * 3), 0.15 * Math.sin(t * 0.9) * (1 - mirth), mirth * 0.14 * Math.sin(t * 4)); keep.head.position.y = 1.66 + mirth * Math.abs(ha) * 0.05 + oh * 0.07;
    const giggle = mirth > 0.35; lids.forEach((o) => { o.visible = giggle; }); maw.visible = mirth > 0.1 || oh > 0.5; maw.scale.set(1 + oh * -0.3, Math.max(0.15, mirth * (0.75 + 0.45 * ha) + oh * 0.8), 1);
    keep.arms[0].rotation.set(mirth * -1.7 * bang - oh * 1.7, 0, 0); keep.arms[1].rotation.set(-0.25 * (1 - mirth) - oh * 0.4, mirth * -0.5, 0); rag.visible = inside; rag.position.set(-0.35 + Math.sin(t * 6) * 0.12 * (1 - ease(t, 11.6, 11.9)), 1.19, -2.72 + Math.cos(t * 6) * 0.05 * (1 - ease(t, 11.6, 11.9)));
    stare(crowd, t, 15.1);
    // The champion: at peace with his bucket, until he isn't.
    const walk = ease(t, 16.6, 18.5), step = t > 16.6 && t < 18.5 ? Math.abs(Math.sin((t - 16.6) * 6.6)) * 0.13 : 0;
    set(bull.root, t < 20.4 ? [mix(3.5, 2.2, walk), step, mix(0, 0.35, walk)] : [level(t, [[20.7, 2.2], [21.05, 2.7], [HIT, 1.15], [21.8, 1.05]]), level(t, [[20.4, 0], [20.6, 0.35], [20.8, 0]]), 0.35 - 0.3 * ease(t, 21.1, HIT)], [0, Math.PI + level(t, [[14.9, 0], [15.6, 0.75], [16.5, 0.8], [18, 1.08]]), 0]);
    pail.position.set(3.4, 1.16, -2.35); bp.pos.set(0, 0, 0); bp.prev.copy(bp.pos); bp.a = t < 14.9 ? 0.45 + Math.sin(t * 2.4) * 0.12 : t < 16.5 ? 0 : t < 19 ? 0.7 * ease(t, 16.5, 18) : t < 20.2 ? 0.7 - ease(t, 19, 19.4) * 0.5 : 1; bp.b = t > 20.3 ? (t - 20.3) * 2.2 : 0;
    bull.sync(bp, t, Math.min(dt, 0.05));
    // Out of his ears, or near enough.
    const hot = lin(t, 15.7, 16.4) || lin(t, 19.35, 20.1), blow = t < 17 ? t - 15.7 : t - 19.35; bull.root.updateMatrixWorld(true);
    steam.forEach((o, i) => { const k = Math.min(1, Math.max(0, blow * 1.3 - (i >> 1) * 0.16)); o.visible = inside && hot > 0 && k > 0 && k < 1; if (!o.visible) return; const sd = i % 2 ? 1 : -1; hand.set(sd * (0.28 + k * 0.9), SNOUT[1] + k * 0.5, SNOUT[2] + k * 0.5); bull.root.localToWorld(hand); o.position.copy(hand); o.scale.setScalar(0.08 + k * 0.24); (o.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k); });
    set(seat, inside ? [at[0], 0, at[2]] : toss(t, 24.6, 25.7, [X, 1.6, 0], [X - 1.5, 0.3, 13], 1.8), inside ? [0, 0, 0] : [t * 9, t * 3, 0]);
    // Doors, tumbleweed, and what comes after him.
    const w = Math.max(0, t - 23.35); doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * Math.exp(-w * 1.1) * Math.cos(w * 7) * (w ? 1.5 : 0) * (i ? 1 : 1); });
    weed.visible = !inside; set(weed, [X + mix(-8, 9, lin(t, 21.6, 25.5)), 0.5 + Math.abs(Math.sin(t * 5)) * 0.5, 5.5], [0, 0, -t * 6]); puff(t - 23.35, [X, 0.6, 1]);
    // Landing. The milk makes it down in one piece, which is more than he did.
    land(u - 0.8, [0, 0, -1.8]); thud(u - 4.62, [-1.3, 0, -0.5]); lm.fill.scale.y = 1 - 0.9 * lin(u, 3.4, 4.3);
    late.visible = u > 1.3; if (u < 3) set(late, toss(u, 1.3, 2.05, [0.3, 9, -6], [0.85, 0, 0.7], 0), [0, u < 2.05 ? u * 9 : 0, 0]); else if (u < 4.5) { grip(late, 1, [-0.1, -0.16, 0.24]); late.rotation.set(level(u, [[3.2, 0], [3.6, -1.2], [4.3, -1.6], [4.5, 0]]), 0, 0); } else set(late, toss(u, 4.7, 5.4, [0.4, 0.9, 0.4], [3.4, 0, -5], 2.6), [u * 11, 0, u * 7]); if (u > 5.4) late.visible = false;
    ls.visible = u > 3.9; set(ls, u < 4.62 ? toss(u, 3.9, 4.62, [-0.6, 10, -6], [-1.3, 0, -0.5], 0) : [-1.3, 0, -0.5], u < 4.62 ? [u * 8, u * 3, 0] : [0, 0, Math.sin((u - 4.62) * 16) * 0.24 * Math.exp(-(u - 4.62) * 4)]);
  };
  const tune = [0, null, 4, null, 7, 4, null, 7, 9, null, 7, null, 4, null, 2, null, 5, null, 9, null, 12, 9, null, 12, 11, null, 9, 7, null, 5, 2, null];
  const chat: Cue[] = []; for (let i = 0; i < 17; i++) if (i % 6 !== 5) chat.push([3.3 + i * 0.17, 'mumble', 2]); for (let i = 0; i < 6; i++) chat.push([6.5 + i * 0.15, 'mumble', 2]); for (let i = 0; i < 4; i++) chat.push([10.7 + i * 0.16, 'mumble', 2]);
  const cues: Cue[] = [...band(0.2, 14.9, 0.155, 262, [0, 0, 5, 7], tune), ...chat, [7.35, 'boing'], [8.55, 'whip'], [8.8, 'squeak'], [9.15, 'moo'], [9.3, 'moo'], [9.72, 'thunk'], [10.1, 'moo'], [10.6, 'whip'], [11.75, 'whip'], [12.05, 'moo'], [12.35, 'laugh'], [12.62, 'thunk'], [13.12, 'thunk'], [13.4, 'laugh'], [13.63, 'thunk'], [14.95, 'scratch'], [15.2, 'gasp'], [15.75, 'snort'], [16.45, 'laugh'], [16.9, 'moo'], [16.95, 'clack', 1.6], [17.35, 'gasp'], [17.42, 'clack', 1.8], [17.7, 'moo'], [17.9, 'clack', 2], [18.1, 'slide'], [18.38, 'clack', 2], [18.95, 'squeak'], [19.35, 'snort'], [19.72, 'boing'], [20.4, 'snort'], [20.9, 'charge'], [HIT, 'bonk'], [HIT, 'smash'], [23.3, 'smash'], [23.4, 'yell'], [23.9, 'squeak'], [24.6, 'whip'], [T + 0.05, 'yell'], [T + 0.8, 'poundLand'], [T + 0.95, 'slide'], [T + 2.05, 'clink'], [T + 3.5, 'glug'], [T + 3.9, 'glug'], [T + 4.62, 'bonk'], [T + 5.4, 'smash']]; for (const c of cues) c[0] = on(c[0]);
  f.script = { length: on(T + 6.5), act, cues, cuts: [
    { at: 0, from: [X - 8.6, 0.8, 14.4], to: [X - 6.6, 1.1, 12.4], look: [X + 1.6, 4.6, 0], lookTo: [X + 0.8, 3.7, 0], fov: 46 },
    { at: 2.8, from: [-6.5, 2.9, 5.2], to: [-5.6, 2.6, 4], look: [0.6, 1.5, -2.2], fov: 44 },
    { at: 4.5, from: [-4.9, 2.1, -2.5], to: [-4.5, 2.05, -2.5], look: [0, 1.65, -1.9], fov: 40 },
    { at: 7.1, from: [-0.8, 2.7, -0.7], to: [-0.5, 2.8, -1.4], look: [0, 3.02, -4.6], fov: 46 },
    { at: 8.35, from: [-3, 1.95, -4.3], to: [-2.7, 1.9, -3.9], look: [-1.55, 1.75, -1.2], fov: 40 },
    { at: 12.15, from: [-3.1, 1.95, -2.1], to: [-2.75, 1.9, -2.25], look: [-0.85, 1.6, -3.35], fov: 40 },
    { at: 14.4, from: [-0.9, 2.3, -4.5], to: [-0.4, 2.2, -4.1], look: [2.9, 1.75, -0.6], fov: 46 },
    { at: 16.4, from: [-5.2, 2.2, -0.3], to: [-4.8, 2.15, -0.3], look: [0, 1.75, -1.45], fov: 42, shake: 0.008 },
    { at: 18.55, from: [-3.9, 1.9, -3.9], to: [-3.6, 1.9, -3.7], look: [-0.7, 1.85, -0.5], fov: 46 },
    { at: 20.2, from: [-4.1, 1.45, 1.2], to: [-3.7, 1.5, 1], look: [0.8, 1.75, -0.75], fov: 44, shake: 0.025 },
    { at: 22.95, from: [X + 1.2, 1.7, 14.5], look: [X, 2.9, 0], fov: 44 },
    { at: T, hub: true, from: [-5.2, 1.5, 2.6], look: [0.6, 1.9, -4], lookTo: [0, 0.7, -0.6], fov: 46 },
    { at: T + 2.2, hub: true, from: [1.5, 1.1, 3.7], to: [1.1, 1.2, 3.4], look: [0, 0.75, 0], fov: 42 },
  ].map((c) => ({ ...c, at: on(c.at) }) as Cut) };
  return f;
}

// ─────────────────────────────── 2. Noodles ───────────────────────────────
function walrus() {
  const root = new THREE.Group(), head = new THREE.Group(), hide = cel(0x8a6a5c), pale = cel(0xc8a08c), ink = cel(0x1c1018), ivory = cel(0xfff0d0), shirt = cel(0xffffff, { map: canvas(16, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4e8d0' : '#2f5f7a'; x.fillRect(0, i * 8, 16, 8); } }) }), pants = cel(0x33303c), hair = cel(0xe07a2a), noodle = cel(0xf6d888), eye = glow(0xfff4d8);
  put(root, S(1, 14, 11), shirt, [0, 1.75, 0], [0, 0, 0], [1.1, 1.15, 1]); put(root, S(1, 12, 8), pants, [0, 1.1, 0], [0, 0, 0], [1.06, 0.6, 0.98]); put(root, new THREE.TorusGeometry(1, 0.09, 7, 26).rotateX(Math.PI / 2), ink, [0, 1.34, 0], [0, 0, 0], [1.02, 1, 0.94]); for (const s of [-1, 1]) put(root, C(0.3, 0.26, 0.7, 9), pants, [s * 0.45, 0.6, 0.3], [0.7, 0, 0]);
  root.add(head); head.position.set(0, 2.75, 0.15); put(head, S(1, 14, 10), hide, [0, 0.1, 0], [0, 0, 0], [0.72, 0.7, 0.68]); put(head, S(1, 12, 9), hide, [0, -0.45, -0.1], [0, 0, 0], [0.85, 0.5, 0.75]);
  for (const s of [-1, 1]) { put(head, S(1, 10, 7), pale, [s * 0.22, -0.14, 0.6], [0, 0, 0], [0.3, 0.24, 0.24]); put(head, C(0.075, 0.02, 0.62, 7), ivory, [s * 0.2, -0.56, 0.66], [0.1, 0, s * 0.06]); put(head, S(0.12, 9, 7), eye, [s * 0.27, 0.28, 0.56]); put(head, S(0.055, 7, 5), ink, [s * 0.27, 0.27, 0.665]); for (let i = 0; i < 4; i++) put(head, C(0.012, 0.012, 0.4, 4), ink, [s * (0.42 + (i % 2) * 0.05), -0.12 - i * 0.05, 0.72], [0, 0, 1.57 + s * (i - 1.5) * 0.16]); }
  put(head, S(0.13, 9, 6), ink, [0, 0.02, 0.78], [0, 0, 0], [1.2, 0.7, 0.7]);
  const brows = [-1, 1].map((s) => put(head, B(0.3, 0.08, 0.1), hair, [s * 0.27, 0.46, 0.6]));
  fuse(root, false, brows);
  // The pride of his life. It was never his.
  const wig = new THREE.Group(); for (const [x, y, z, r] of [[0, 0.1, 0.12, 0.36], [-0.32, 0.02, 0.1, 0.27], [0.32, 0.02, 0.1, 0.27], [0, 0.14, -0.22, 0.36], [-0.3, 0, -0.26, 0.28], [0.3, 0, -0.26, 0.28], [0.08, 0.14, 0.42, 0.22], [0.22, 0.06, 0.48, 0.15]]) put(wig, S(r, 9, 7), hair, [x, y, z]); fuse(wig);
  const mop = new THREE.Group(); head.add(mop); mop.position.set(0, 0.72, 0); put(mop, S(0.5, 12, 7), noodle, [0, 0, 0], [0, 0, 0], [1.2, 0.5, 1.15]); for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.28, l = 0.55 + ((i * 7) % 5) * 0.1, x = Math.sin(a), z = Math.cos(a), k = z > 0.6 ? 0.4 : 1; put(mop, taper([[x * 0.5, 0.05, z * 0.5], [x * 0.72, -0.1, z * 0.68], [x * 0.76, -0.1 - l * k, z * 0.74]], [0.05, 0.05, 0.035], 5), noodle); } fuse(mop);
  const arm = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 1, 2.05, 0.2); root.add(a); put(a, C(0.26, 0.22, 0.75, 9), shirt, [s * 0.05, -0.2, 0.3], [1.1, 0, 0]); put(a, S(1, 9, 7), hide, [s * 0.03, -0.38, 0.75], [0, 0, 0], [0.27, 0.15, 0.36]); return a; });
  return { root, head, wig, mop, arm, brows };
}
function noodles(hub: HubLevel, spot: THREE.Vector3) {
  const f = new Film(spot, hub.spawnFacing, { top: 0x9a3a2a, low: 0xffc27a, hemi: 0xffd8b0, ground: 0x5a6070, power: 2.2 }, { fill: 0.36, key: 2.5, keyColor: 0xffd2a0, rim: 0x6fd0e0, rimPower: 2.2, haze: 0x12262e, near: 6, far: 24, out: { fill: 0.32, key: 0.4, rim: 0xff8a50, rimPower: 2.6, near: 26, far: 90, haze: 0xd86a44 }, shafts: [[[-4.6, 4.1, -0.4], [-4.6, 0, -0.4], 1.6, 0xff7a40, 0.26], [[0, 4.1, -0.4], [0, 0, -0.4], 1.6, 0xff7a40, 0.26], [[4.6, 4.1, -0.4], [4.6, 0, -0.4], 1.6, 0xff7a40, 0.26]] }), g = f.set, H = f.hero;
  const tin = cel(0xffffff, { map: planks('#3f7f86', '#37727a', 12) }), wall = cel(0xffffff, { map: planks('#d8a860', '#cc9a54', 9) }), dark = cel(0x3a2a34), counter = cel(0xc8543a), cream = cel(0xfff0d4), broth = cel(0xd88a34), noodle = cel(0xf6d888), blue = cel(0x2f5f7a), warm = glow(0xffd890), paper = glow(0xff7a48), sea = cel(0x3a86a0), stone = cel(0xb8a890);
  const room = new THREE.Group(); g.add(room);
  put(room, B(17, 0.2, 10), cel(0xffffff, { map: planks('#6a4a40', '#5e4038', 12) }), [0, -0.1, 0]); put(room, B(17, 1.7, 0.3), wall, [0, 0.85, -4.6]); put(room, B(17, 1.7, 0.3), wall, [0, 4.6, -4.6]); for (const x of [-8.2, -3.4, 1.4, 6.2]) put(room, B(0.7, 2.4, 0.36), dark, [x, 2.8, -4.6]); for (const s of [-1, 1]) put(room, B(0.3, 5.6, 10), wall, [s * 8.4, 2.7, 0]); put(room, B(17, 5.6, 0.3), tin, [0, 2.7, 5]);
  put(room, B(13, 1.05, 0.8), dark, [0, 0.52, -1.9]); put(room, B(13.4, 0.12, 1.1), counter, [0, 1.1, -1.9]); put(room, B(13, 0.9, 0.7), tin, [0, 0.45, -4]); for (const x of [-4.4, -2.9]) { put(room, C(0.45, 0.4, 0.7, 12), cel(0x9aa2aa), [x, 1.25, -4]); put(room, C(0.5, 0.5, 0.07, 12), dark, [x, 1.62, -4]); }
  // Cloth over the counter, lanterns, and the menu, which is a picture of noodles.
  for (let i = 0; i < 6; i++) put(room, B(1.7, 0.75, 0.05), i % 2 ? cream : blue, [-5.2 + i * 2.05, 3.85, -2.3]); const lamps = [-4.6, 0, 4.6].map((x) => { const l = new THREE.Group(); l.position.set(x, 4.7, -0.4); g.add(l); put(l, S(0.38, 10, 8), paper, [0, -0.7, 0], [0, 0, 0], [1, 1.15, 1]).castShadow = false; put(l, C(0.18, 0.18, 0.1, 8), dark, [0, -0.28, 0]); put(l, C(0.02, 0.02, 0.4, 4), dark, [0, -0.1, 0]); return l; });
  put(room, B(1.7, 1.2, 0.1), cream, [-6.9, 3, 4.8]); 
  ceiling(g, 17, 10, 5.5, 0, wall);
  const crowd = ([['frog', 0x3f6a7a, 0xd8b070, 0x9ab868, -5.4, 2.6, 2.4, 0.6], ['gent', 0xb8583a, 0x2c2a38, 0xe0b090, -4, 3.6, -2.4, -0.9], ['lizard', 0x5a4a78, 0x8a3a34, 0x6a9a88, 5.8, 3.2, -2.2, -0.7], ['frog', 0x8a7a4a, 0x3a4a5a, 0xc0a050, 4.4, 4, 2.6, 0.8]] as const).map(([k, c, h, s, x, z, yaw, to]) => { const p = patron(k, c, h, s); set(p.root, [x, 0, z], [0, yaw, 0]); room.add(p.root); return { p, to }; });
  for (const [x, z] of [[-4.7, 3.1], [5.1, 3.6]]) { put(room, C(0.75, 0.75, 0.09, 14), counter, [x, 0.95, z]); put(room, C(0.1, 0.24, 0.95, 8), dark, [x, 0.47, z]); }
  const cook = patron('frog', 0xfff0d4, 0xfff4e4, 0xd88a5a); room.add(cook.root); fuse(room, false, [cook.root, ...crowd.map((c) => c.p.root)]);
  const back = new THREE.Group(); g.add(back); put(back, B(80, 0.2, 40), sea, [0, -3, -30]); for (let i = 0; i < 9; i++) put(back, B(4 + (i % 3) * 2, 8 + ((i * 5) % 7) * 2, 4), cel([0xe8c8a0, 0xd8a888, 0xf0d8b0][i % 3]), [-26 + i * 6.6, 1 + ((i * 5) % 7), -34]);
  // The train. It's never late, it's never slow, and it's never sorry.
  const train = new THREE.Group(); g.add(train); const coal = cel(0x33303c), rust = cel(0xa8402c); for (let i = 0; i < 7; i++) { put(train, B(6.6, 2.9, 2.2), i ? rust : coal, [-i * 7.2, 1.5, 0]); put(train, B(6.9, 0.3, 2.5), coal, [-i * 7.2, 3, 0]); for (let k = 0; k < 4; k++) { put(train, B(0.9, 0.9, 2.3), warm, [-i * 7.2 - 2.3 + k * 1.55, 1.9, 0]); put(train, C(0.5, 0.5, 2.3, 10), dark, [-i * 7.2 - 2.3 + k * 1.55, 0, 0], [Math.PI / 2, 0, 0]); } } put(train, C(0.4, 0.6, 1.5, 9), coal, [1.8, 3.7, 0]); put(train, S(0.5, 9, 7), warm, [3.3, 1.7, 0]); fuse(train);
  const seat = stool(0.98), big = stool(0.9); big.scale.set(2, 1, 2); g.add(seat, big);
  const W = walrus(); g.add(W.root, W.wig);
  const bowl = (to: THREE.Object3D) => { const o = new THREE.Group(), full = new THREE.Group(); to.add(o); put(o, C(0.42, 0.22, 0.3, 14), cream, [0, 0.15, 0]); put(o, C(0.43, 0.42, 0.05, 14), blue, [0, 0.27, 0]); o.add(full); put(full, C(0.39, 0.37, 0.05, 14), broth, [0, 0.29, 0]); for (let i = 0; i < 5; i++) put(full, new THREE.TorusGeometry(0.1 + i * 0.045, 0.03, 5, 14).rotateX(Math.PI / 2), noodle, [Math.sin(i * 2) * 0.05, 0.32 + (4 - i) * 0.02, Math.cos(i * 2) * 0.05]); put(full, C(0.09, 0.09, 0.03, 9), cel(0xff9ab0), [0.2, 0.36, 0.1]); return { o, full }; };
  const bowls = [bowl(g), bowl(g), bowl(g)], sticks = new THREE.Group(); g.add(sticks); for (const s of [-1, 1]) put(sticks, C(0.014, 0.02, 0.6, 5), cel(0xc8743a), [s * 0.04, 0, 0.24], [1.45, 0, s * 0.06]);
  const mirror = new THREE.Group(); g.add(mirror); put(mirror, C(0.34, 0.34, 0.05, 18), dark, [0, 0.45, 0], [Math.PI / 2, 0, 0]); put(mirror, C(0.29, 0.29, 0.06, 18), cel(0xcfeef4, { emissive: 0x305060 }), [0, 0.45, 0.005], [Math.PI / 2, 0, 0]); put(mirror, C(0.04, 0.04, 0.4, 6), dark, [0, 0, 0]);
  const ropeM = cel(0xe8cf90), rope = put(g, C(0.025, 0.025, 1, 5), ropeM), loop = put(g, new THREE.TorusGeometry(0.42, 0.028, 5, 22), ropeM);
  // ── Outside ──
  planet(g, [48, 19, -60], 34, ['#ffd0a0', '#ec7850', '#7a3048'], '#ffe0b0');
  const X = 60, out = new THREE.Group(); out.position.x = X; g.add(out); put(out, B(60, 0.4, 26), stone, [0, -0.2, 12]); put(out, B(90, 0.2, 90), sea, [0, -2, -40]); put(out, B(12, 5.4, 0.5), tin, [0, 2.7, 0]); put(out, B(13, 0.4, 6), dark, [0, 5.5, -1.6], [0.08, 0, 0]);
  for (let i = 0; i < 8; i++) put(out, B(1.55, 0.12, 1.8), i % 2 ? cream : counter, [-5.4 + i * 1.55, 4.3, 1], [0.4, 0, 0]); for (const x of [-4.2, 4.4]) { put(out, B(2, 1.4, 0.56), warm, [x, 2.4, 0]); put(out, B(0.1, 1.5, 0.62), dark, [x, 2.4, 0]); } for (const x of [-5.6, 5.8]) put(out, S(0.4, 10, 8), paper, [x, 3.2, 1.5], [0, 0, 0], [1, 1.2, 1]); { const b = bowl(out); b.o.position.set(0, 6.1, 0.8); b.o.scale.setScalar(3.6); b.o.rotation.x = 0.35; }
  for (let i = 0; i < 6; i++) put(out, B(6, 12 + ((i * 3) % 4) * 4, 5), cel([0xe0b890, 0xf0d0a8, 0xcf9a7c][i % 3]), [-32 + i * 12, 4, -46]); put(out, B(80, 0.6, 4), dark, [0, 5.6, -9]); for (let i = 0; i < 8; i++) put(out, B(0.8, 9, 0.8), stone, [-28 + i * 8, 1.2, -9]); fuse(out, true);
  const hole = put(g, gap(), warm, [X, 1.1, 0.27]); hole.castShadow = false; const edge = put(g, gap(), dark, [X, 1.02, 0.262], [0, 0, 0], [1.13, 1.09, 1]); edge.castShadow = false;
  const chips = burst(g, [tin, dark, cel(0x5a9aa0)], 26, [X, 2.2, 0.6], [0, 1, 7], 0.3), puff = dust(g, 0xf4e0c0);
  const T = 25.2, tail = f.tail, land = dust(tail, 0xe8dcc8), lb = bowl(tail), lw = W.wig.clone(); tail.add(lw);
  const at: V3 = [-2, 0.68, -0.7], Wx = 2.3, wp: V3 = [Wx, 0.1, -0.1], v = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const grip = (o: THREE.Object3D, i: number, p: V3 = [0, 0, 0]) => { H.root.updateMatrixWorld(true); v.set(...p); H.hands[i].localToWorld(v); o.parent!.worldToLocal(v); o.position.copy(v); };
  const RUN = [[2.9, 6.6], [7.4, 11.3], [12.1, 16]] as const, quake = (t: number) => RUN.reduce((m, [a, b]) => Math.max(m, ease(t, a + 0.3, a + 0.9) * (1 - ease(t, b - 1, b - 0.3))), 0);
  const act = (t: number, dt: number) => {
    const inside = t < 22, u = t - T, q = inside ? quake(t) : 0, j = Math.sin(t * 55) * 0.03 * q, tail2 = u >= 0;
    f.sun.position.set(inside ? 4 : X + 8, 12, inside ? 8 : 16); f.sun.target.position.set(inside ? 0 : X, 0, 0);
    room.visible = inside; back.visible = inside; for (const o of [seat, big, W.root]) o.visible = inside;
    lamps.forEach((l, i) => { l.visible = inside; l.rotation.z = Math.sin(t * 9 + i) * 0.3 * q + Math.sin(t * 1.5 + i) * 0.04; });
    const pass = RUN.find(([a, b]) => t > a - 0.2 && t < b + 0.6) ?? [21.4, 25.6]; train.visible = !tail2; set(train, inside ? [mix(-14, 62, lin(t, pass[0], pass[1])), 0.4, -7.4] : [X + mix(-40, 56, lin(t, 19.8, 27)), 6, -9]);
    if (t < 2.4) set(train, [X + mix(-34, 40, lin(t, -1, 3)), 6, -9]);
    out.position.y = t < 2.4 ? Math.sin(t * 50) * 0.02 : 0;
    // Bowl by bowl.
    const slip = (a: number, to = Wx) => mix(at[0], to, 1 - (1 - lin(t, a, a + 1.1)) ** 2);
    bowls.forEach(({ o, full }, i) => { const s = [1.2, 6.9, 11.4][i], go = [4, 8.6, 13.4][i]; o.visible = inside && t > s && (i > 0 || t < 7) && (i !== 1 || t < 11.6); const x = t < s + 0.6 ? mix(-4.6, at[0], ease(t, s, s + 0.6)) : slip(go, i === 2 ? 0.5 : Wx); set(o, [x, 1.16 + Math.abs(j), -1.85], [0, 0, 0]);
      const eat = go + 1.35; if (i < 2) { const k = ease(t, eat, eat + 0.25) * (1 - ease(t, eat + 0.9, eat + 1.1)); set(o, [x, 1.16 + k * 1.1 + Math.abs(j), -1.85 + k * 0.7], [k * 1.15, 0, 0]); full.visible = t < eat + 0.6; } });
    // The third time he holds on to it.
    const slide = ease(t, 8.6, 9.6) * (1 - ease(t, 10.6, 11.3)) * (Wx - at[0] - 1.55);
    const p = pose(t, [[0, 'lean'], [2, 'up', 0.2], [2.5, 'lean', 0.2], [4, 'reach', 0.15], [5.8, 'lean', 0.3], [7.7, 'reach', 0.2], [10.7, 'lean', 0.3], [12.3, 'twirl', 0.3], [13.7, 'reach', 0.12], [14.5, 'twirl', 0.12], [15, 'lean', 0.3], [17.4, 'reach', 0.25], [19, 'stand', 0.2], [19.5, 'point', 0.3]]);
    if (inside) {
      p.head = [p.head[0] + level(t, [[2.6, 0], [2.9, 0.3], [3.9, 0.3], [4.1, 0]]), level(t, [[1.1, 0.8], [1.8, 0], [4, 0], [4.9, -1], [6.4, -1], [7, 0.7], [7.6, 0], [9, -0.4], [10.6, -0.4], [11.4, 0.6], [12, 0], [13.4, -0.4], [14.2, -1], [15.2, -1], [15.7, 0], [16.4, 0], [16.9, -1.1], [22, -1.1]]), p.head[2] + (t > 4.9 && t < 6.2 ? 0.2 : 0)];
      const turn = level(t, [[13.2, 0], [13.6, -0.9], [17.2, -0.9], [17.6, -1.45], [22, -1.45]]), step = level(t, [[17.2, 0], [17.8, 1.9]]);
      if (t > 12.5 && t < 13.7) p.H[1] = [0.42 + Math.sin(t * 15) * 0.08, 0.86, Math.cos(t * 15) * 0.1];
      if (t > 15.2 && t < 17.2) { p.H = [[-0.2, 0.16, 0.5], [0.2, 0.16, 0.5]]; }
      if (t > 20.6) p.tilt = [-0.2, 0, Math.sin(t * 38) * 0.03];
      // Up he goes, supper in both hands.
      const hold = ease(t, 17.7, 17.95) * (1 - ease(t, 18.8, 19)), leap = ease(t, 17.95, 18.25) * (1 - ease(t, 18.65, 18.95));
      if (hold) { p.H = [[mix(p.H[0][0], -0.32, hold), mix(p.H[0][1], 0.62 + leap * 0.36, hold), mix(p.H[0][2], 0.6, hold)], [mix(p.H[1][0], 0.32, hold), mix(p.H[1][1], 0.62 + leap * 0.36, hold), mix(p.H[1][2], 0.6, hold)]]; if (leap > 0.05) p.F = [[-0.2, -0.6, -0.2], [0.2, -0.62, 0.1]]; }
      if (t < 2.2) {
      // In from the street, in no hurry, with the sky behind him.
      const s = t * 7.2, st = Math.sin(s), lift = Math.max(0, Math.cos(s)) * 0.14, lift2 = Math.max(0, -Math.cos(s)) * 0.14;
      H.act({ at: [X - 5 + t * 1.35, 0.73 + Math.abs(Math.cos(s)) * 0.05 + (false ? 0.2 : 0), 6.4 - t * 1.6], yaw: Math.PI - 0.7, ...pose(0, [[0, 'stand']]), tilt: [0.07, st * 0.09, st * 0.05], head: [-0.12, -st * 0.06, 0], H: [[-0.44, -0.1, -st * 0.26], [0.44, -0.1, st * 0.26]], F: [[-0.16, -0.68 + lift, st * 0.36], [0.16, -0.68 + lift2, -st * 0.36]] }, dt);
      } else       H.act({ at: [at[0] + slide + step + leap * 1.55, at[1] + Math.abs(j) * 1.4 + leap * 1.45, at[2] + leap * 0.5], yaw: Math.PI + turn, ...p }, dt); set(seat, [at[0] + slide + step, 0, at[2]], [0, 0, j]);
    } else if (!tail2) { const k = t - 23.2, p2 = flail(pose(0, [[0, 'fly']]), t); p2.tilt = [-0.35 + k * 0.5, Math.sin(k * 7) * -0.7, -k * 1.6]; H.act({ at: toss(k, 0, 1.25, [X, 1.5, 0.2], [X + 1.2, 3.8, 15.5], 1), yaw: 0, ...p2 }, dt); H.root.visible = k > 0 && k < 1.25; }
    else {
      const p3 = pose(u, [[0, 'fly'], [0.78, 'flat', 0.08], [3, 'daze', 0.25], [4.2, 'stand', 0.3], [4.8, 'vain', 0.35], [6.1, 'stand', 0.2], [6.5, 'daze', 0.25], [8, 'stand', 0.25]]); if (u > 6.7) { const k = ease(u, 6.75, 7.05) * (1 - ease(u, 7.9, 8.1)); p3.H = [[mix(p3.H[0][0], -0.4, k), mix(p3.H[0][1], 0.42, k), mix(p3.H[0][2], 0.5, k)], [mix(p3.H[1][0], 0.4, k), mix(p3.H[1][1], 0.42, k), mix(p3.H[1][2], 0.5, k)]]; } if (u > 6.2 && u < 6.8) p3.head = [0.25, 0.8 * ease(u, 6.2, 6.4), 0]; if (u < 0.78) { flail(p3, u); p3.tilt = [-0.5 + u * 2.4, -u * 4, 0]; }
      if (u > 3.3 && u < 4.2) { p3.H = [[-0.34, 0.86 + Math.sin(u * 20) * 0.05, 0.1], [0.34, 0.86 - Math.sin(u * 20) * 0.05, 0.1]]; p3.head = [0, 0, Math.sin(u * 9) * 0.1]; }
      if (u > 5 && u < 6) p3.head = [-0.16, -0.5 + ease(u, 5.4, 5.7) * 1, 0.12];
      H.act({ at: landing(u, [1.8, 6, -15]), yaw: 0, ...p3 }, dt);
    }
    grip(sticks, 1, [0, 0, 0.05]); sticks.visible = inside && (t > 2.4 && t < 7); sticks.rotation.set(0.3, Math.PI, 0);
    // The rope goes for the bowl. The bowl has gone.
    const thrown = lin(t, 13.65, 14.05), pull = ease(t, 14.45, 14.85), hx = wp[0], hy = 3.65, hz = 0.05; W.head.updateWorldMatrix(true, false);
    rope.visible = loop.visible = inside && t > 12.4 && t < 15.2; grip(loop, 1); const h0 = v.clone(); if (t < 13.65) v2.set(h0.x + Math.sin(t * 15) * 0.5, h0.y + 0.55, h0.z + Math.cos(t * 15) * 0.5); else { v2.set(mix(h0.x, hx, thrown), mix(h0.y + 0.5, hy, thrown) + Math.sin(thrown * Math.PI) * 0.6, mix(h0.z, hz, thrown)); v2.lerp(h0, pull); }
    loop.position.copy(v2); loop.rotation.set(Math.PI / 2 + Math.sin(t * 15) * 0.2 * (1 - thrown), 0, 0); loop.scale.setScalar(t < 13.65 ? 1.1 : mix(1.2, 0.85, thrown)); v.copy(h0).lerp(v2, 0.5); rope.position.copy(v); rope.scale.y = Math.max(0.05, h0.distanceTo(v2)); rope.quaternion.setFromUnitVectors(up, v2.clone().sub(h0).normalize());
    // Him.
    set(W.root, [wp[0], wp[1] + Math.abs(j), wp[2]], [0, Math.PI + level(t, [[15.4, 0], [16.6, 0.95], [22, 1.05]]), 0]); set(big, [wp[0], 0, wp[2]]);
    const rise = ease(t, 20.7, 21.1); W.root.position.y += rise * 0.5; W.head.rotation.set(level(t, [[4.9, 0.1], [5.4, -0.3], [6.2, 0.1], [9.8, 0.1], [10.1, -0.3], [10.9, 0.1], [17.7, 0.1], [18.4, 0.25], [18.7, 0], [19.7, -0.05], [20.2, 0.12], [20.8, 0.35]]), level(t, [[14.9, 0], [15.3, 0], [15.6, -0.3], [16, 0.3], [16.4, 0], [19.4, 0], [19.8, 0.35], [20.2, -0.3], [20.5, 0]]), level(t, [[14.45, 0], [14.6, 0.3], [14.9, 0]]));
    W.arm.forEach((a, i) => { const eat = Math.max(...[5.35, 9.95].map((e) => ease(t, e, e + 0.25) * (1 - ease(t, e + 0.9, e + 1.1)))), pat = i ? 0 : ease(t, 15.5, 15.8) * (1 - ease(t, 16.7, 16.9)); a.rotation.x = -eat * 1.1 - pat * (2.1 + Math.sin(t * 12) * 0.16) - rise * 1.4; a.rotation.z = pat * -0.35; });
    W.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * level(t, [[15.4, 0], [15.6, 0.3], [19.6, 0.3], [19.9, -0.3], [20.4, -0.3], [20.7, 0.65]]); b.position.y = 0.46 + level(t, [[15.4, 0], [15.6, 0.1], [20.5, 0.12], [20.7, -0.05]]); });
    W.wig.visible = inside; if (t < 14.45) { v.set(0, 0.62, 0); W.head.localToWorld(v); W.wig.position.copy(v); W.wig.rotation.set(0, Math.PI, 0); } else if (t < 15) { W.wig.position.copy(v2); W.wig.rotation.set(t * 8, Math.PI, t * 5); } else { grip(W.wig, 1, [-0.2, 0.1, 0.1]); W.wig.rotation.set(0, Math.PI, 0.3); if (t > 17.5) W.wig.visible = false; }
    // An idea.
    W.mop.visible = t > 18.36; W.mop.scale.setScalar(0.6 + 0.4 * ease(t, 18.36, 18.55)); W.mop.scale.y = 0.2 + 0.8 * ease(t, 18.36, 18.65); const third = bowls[2].o; if (t > 17.5 && inside) { const k = ease(t, 17.55, 17.8), tip = ease(t, 18.14, 18.36); grip(third, 0, [0.32, 0, 0.05]); third.position.y += tip * 0.3; third.position.lerpVectors(v2.set(0.5, 1.16, -1.85), v.copy(third.position), k); third.rotation.set(0, 0, -tip * 3.05); bowls[2].full.visible = t < 18.36; third.visible = t < 19.05; }
    grip(mirror, 1, [0, 0.05, 0.05]); mirror.visible = inside && t > 19.4; mirror.rotation.y = 2.35;
    set(cook.root, [level(t, [[0, -4.4], [1, -4.4], [2.4, -4.8]]), level(t, [[20.7, 0], [21.1, -1.6]]), -3.2], [0, 0.3, 0]); for (const s of [1.2, 6.9, 11.4]) cook.arms[0].rotation.x = Math.min(0, -Math.sin(lin(t, s - 0.2, s + 0.3) * Math.PI)) || cook.arms[0].rotation.x * 0.8; cook.head.rotation.y = level(t, [[14.9, 0], [15.2, 0.9]]);
    stare(crowd, t, 15);
    hole.visible = edge.visible = !inside && t > 23.2; chips(inside ? -1 : t - 23.2); puff(inside ? -1 : t - 23.2, [X, 1.6, 1]);
    land(u - 0.8, [0, 0, -1.8]);
    // Dinner, at last. And something for his head.
    lb.o.visible = u > 1.4; const lk = u - 2.1; set(lb.o, lk < 0 ? toss(u, 1.4, 2.1, [-1, 9, -6], [0.95, 0, 0.8], 0) : [0.95, 0, 0.8], [lk > 0 ? Math.sin(lk * 18) * 0.35 * Math.exp(-lk * 3) : u * 2, Math.min(u, 2.1) * 6, 0]);
    const sup = ease(u, 6.75, 7.05) * (1 - ease(u, 7.9, 8.1)); if (sup) { lb.o.position.lerp(v.set(0, 0.92, 0.62), sup); lb.o.rotation.set(-sup * 0.8, 0, 0); } lb.full.visible = u < 7.7;
    lw.visible = u > 2.5; if (u < 3.1) set(lw, toss(u, 2.5, 3.1, [0.5, 7, -3], [0, 1.75, 0.05], 0), [u * 5, u * 3, 0]); else if (u < 6.1) { H.root.updateMatrixWorld(true); v.set(0, 0.95, 0); H.root.children[0].children[0].localToWorld(v); tail.worldToLocal(v); lw.position.copy(v); lw.rotation.set(0, H.root.rotation.y + (u > 4.8 ? 0.3 : 0), 0); } else set(lw, toss(u, 6.1, 6.7, [0.3, 1.8, 0], [3.6, 0, -3], 1.2), [u * 9, 0, 0]);
    if (tail2) { for (const o of [W.wig, sticks, mirror, rope, loop, ...bowls.map((b) => b.o)]) o.visible = false; }
  };
  const tune = [0, null, null, 3, null, 5, null, null, 7, null, 5, null, 3, null, null, null, 0, null, null, 3, null, 5, null, 8, 7, null, null, null, null, null, null, null], rumble = RUN.flatMap(([a, b]) => { const o: Cue[] = []; for (let s = a + 0.2; s < b - 0.6; s += 0.13) o.push([s, 'clack', 0.6]); return o; });
  const cues: Cue[] = [...band(0.2, 14.4, 0.19, 220, [0, 5, 0, 7], tune, 'reed'), [0.2, 'horn'], ...rumble, [1.2, 'slide'], [1.8, 'clink'], [2, 'squeak'], [2.9, 'horn'], [4, 'slide'], [5.1, 'clink'], [5.5, 'slurp'], [6.9, 'slide'], [7.4, 'horn'], [8.6, 'slide'], [8.8, 'squeak'], [9.2, 'squeak'], [10.1, 'slurp'], [10.9, 'squeak'], [11.4, 'slide'], [12.1, 'horn'], [13.4, 'slide'], [13.65, 'lasso'], [14.45, 'pop'], [14.5, 'scratch'], [15, 'gasp'], [15.8, 'squeak'], [16.2, 'squeak'], [17.7, 'whip'], [17.95, 'hic'], [18.36, 'splat'], [19.45, 'squeak'], [19.9, 'boing'], [20.75, 'snort'], [21.6, 'whip'], [23.2, 'smash'], [23.25, 'yell'], [T + 0.05, 'yell'], [T + 0.8, 'poundLand'], [T + 0.95, 'slide'], [T + 2.1, 'clink'], [T + 3.1, 'splat', 0.5], [T + 3.4, 'squeak'], [T + 3.8, 'squeak'], [T + 4.85, 'boing'], [T + 6.1, 'whip'], [T + 7.1, 'slurp'], [T + 7.8, 'hic']];
  f.script = { length: T + 8.5, act, cues, cuts: [
    { at: 0, from: [X + 7.4, 0.8, 13], to: [X + 5.6, 1.1, 11.4], look: [X - 1.6, 4.4, 0], lookTo: [X - 1, 3.6, 0], fov: 46, shake: 0.015 },
    { at: 2.2, from: [-3.4, 2.1, -4.1], to: [-2.9, 2, -4], look: [-1.5, 1.4, -0.8], fov: 46 },
    { at: 3.8, from: [-4.6, 2.7, 3.6], to: [-3.8, 2.6, 3.4], look: [0.2, 1.7, -2], fov: 46, shake: 0.014 },
    { at: 6.7, from: [-1.2, 2.5, -4.4], to: [-0.7, 2.4, -4.4], look: [-0.3, 1.8, -0.6], lookTo: [0.7, 2.15, -0.5], fov: 62, shake: 0.012 },
    { at: 11.4, from: [-3.6, 2, -3.9], to: [-3.2, 1.9, -3.7], look: [-1.6, 1.6, -0.7], fov: 44, shake: 0.012 },
    { at: 13.5, from: [-3.6, 2.9, 3], to: [-3.2, 2.8, 2.9], look: [0.8, 2.4, -0.6], fov: 48 },
    { at: 15.1, from: [0.4, 2.4, -4.1], to: [0.6, 2.4, -3.8], look: [2.2, 2.5, -0.1], fov: 46 },
    { at: 16.5, from: [-2.6, 2.3, -4.2], to: [-2, 2.3, -4.2], look: [1, 2.1, -0.4], fov: 50 },
    { at: 19.3, from: [-0.6, 2.5, -4], to: [-0.3, 2.6, -3.7], look: [1.4, 2.35, -0.2], fov: 52 },
    { at: 22, from: [X + 1.4, 1.8, 14.5], look: [X, 3.1, 0], fov: 44 },
    { at: T, hub: true, from: [-5.2, 1.5, 2.6], look: [0.6, 1.9, -4], lookTo: [0, 0.7, -0.6], fov: 46 },
    { at: T + 2.3, hub: true, from: [-1.4, 1.1, 4], to: [-1, 1.3, 3.7], look: [0, 0.85, 0], lookTo: [0, 1.2, 0], fov: 44 },
  ] };
  return f;
}

// ─────────────────────────────── 3. Aces ───────────────────────────────
function aces(hub: HubLevel, spot: THREE.Vector3) {
  const f = new Film(spot, hub.spawnFacing, { top: 0x120a34, low: 0x6a2470, hemi: 0xd8b8ff, ground: 0x6a2c60, power: 2.5 }, { fill: 0.3, key: 2.9, keyColor: 0xffd8a0, rim: 0xff4fa0, rimPower: 2.3, haze: 0x14061e, near: 8, far: 26, out: { fill: 0.42, key: 0.5, rim: 0x5a8aff, rimPower: 2.2, near: 26, far: 100, haze: 0x3a1450 }, shafts: [[[0, 11, -1.2], [0, 1.3, -1.2], 4.4, 0xffc880, 0.26]] }), g = f.set, H = f.hero;
  const carpet = cel(0xffffff, { map: canvas(128, 128, (x) => { x.fillStyle = '#5a1436'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#7a2048'; for (const [a, b] of [[32, 32], [96, 96]]) { x.beginPath(); x.moveTo(a, b - 26); x.lineTo(a + 20, b); x.lineTo(a, b + 26); x.lineTo(a - 20, b); x.fill(); } x.fillStyle = '#d8962e'; for (const [a, b] of [[32, 32], [96, 96]]) x.fillRect(a - 3, b - 3, 6, 6); }) }); (carpet.map as THREE.Texture).wrapS = (carpet.map as THREE.Texture).wrapT = THREE.RepeatWrapping; (carpet.map as THREE.Texture).repeat.set(7, 6);
  const wall = cel(0x46143c), panel = cel(0x5c1c48), felt = cel(0x1c8560), rail = cel(0x7c2036), gold = cel(N.gold, { emissive: 0xa06010, emissiveIntensity: 0.5 }), warm = glow(0xffd890), ink = cel(0x1a0f24), night = cel(0x2a1a58), stripe = [0xe02848, 0x2a62e8, 0x18b89a, 0xffc04a].map((c) => cel(c)), white = cel(0xfff6e0), button = cel(0xff2f3a, { emissive: 0xa01010 });
  const room = new THREE.Group(); g.add(room); put(room, B(26, 0.2, 24), carpet, [0, -0.1, 0]); put(room, B(26, 12, 0.4), wall, [0, 6, -10]); put(room, B(26, 12, 0.4), wall, [0, 6, 11]); for (const s of [-1, 1]) { put(room, B(0.4, 12, 24), wall, [s * 12.6, 6, 0]); put(room, C(0.5, 0.6, 10, 12), gold, [s * 7.6, 5, -8.6]); }
  for (let i = 0; i < 7; i++) put(room, B(2.4, 5.4, 0.2), panel, [-9.6 + i * 3.2, 3.4, -9.7]); for (let i = 0; i < 7; i++) put(room, B(2.4, 5.4, 0.2), panel, [-9.6 + i * 3.2, 3.4, 10.7]);
  put(room, C(2.9, 2.9, 0.3, 30), gold, [0, 7.6, -9.6], [Math.PI / 2, 0, 0]); put(room, new THREE.CircleGeometry(2.6, 30), cel(0xffffff, { map: canvas(256, 256, (x) => { x.fillStyle = '#7c1838'; x.fillRect(0, 0, 256, 256); x.translate(18, 22); x.scale(2.2, 2.1); crest(x, CREST); }) }), [0, 7.6, -9.4]);
  put(room, C(3.9, 3.9, 0.2, 34), felt, [0, 1.3, -1.2]); put(room, new THREE.TorusGeometry(3.95, 0.19, 8, 40).rotateX(Math.PI / 2), rail, [0, 1.34, -1.2]); put(room, C(1.1, 1.7, 1.3, 14), ink, [0, 0.65, -1.2]); put(room, new THREE.RingGeometry(2.5, 2.58, 40).rotateX(-Math.PI / 2), gold, [0, 1.412, -1.2]);
  for (const x of [-5, 5]) { put(room, new THREE.TorusGeometry(1.4, 0.09, 6, 24).rotateX(Math.PI / 2), gold, [x, 8.4, 0]); for (let i = 0; i < 9; i++) put(room, S(0.2, 8, 6), warm, [x + Math.sin(i * 0.7) * 1.4, 8.6, Math.cos(i * 0.7) * 1.4]); }
  // Everything anyone ever brought in here with them.
  const pile = (x: number, z: number, n: number, k: number) => { for (let i = 0; i < n; i++) put(room, C(0.26, 0.26, 0.085, 14), i % 4 === 3 ? white : stripe[(i >> 2) + k & 3], [x + Math.sin(i * 7) * 0.02, 1.45 + i * 0.09, z + Math.cos(i * 5) * 0.02]); }; for (const [x, z, n, k] of [[-2.5, -2.6, 26, 0], [-1.9, -2.9, 34, 1], [-3, -2, 18, 2], [-2.1, -2.1, 14, 3], [2.4, -2.7, 30, 2], [1.8, -3, 22, 0], [2.9, -2.1, 24, 1], [2.2, -2.1, 11, 3]]) pile(x, z, n, k);
  const crowd = ([['gent', 0x2c2a4a, 0x1c1828, 0xe0a080, -4.6, 5, 2.4, 0.5], ['frog', 0x8a2a4a, 0xffc04a, 0x7ab070, -3.2, 6.4, 2.9, 0.2], ['lizard', 0x1f6a72, 0x33204a, 0xc89a58, 3.4, 5.8, -2.8, -0.2], ['gent', 0x7a4a2a, 0xe8dcc0, 0xd89070, 4.9, 4.6, -2.4, -0.4], ['frog', 0x4a3a7a, 0x8a2a3a, 0xa8b060, 0.8, 7.6, 3.1, 0]] as const).map(([k, c, h, s, x, z, yaw, to]) => { const p = patron(k, c, h, s); p.root.scale.setScalar(1.15); set(p.root, [x, 0, z], [0, yaw, 0]); room.add(p.root); return { p, to }; }); fuse(room, false, crowd.map((c) => c.p.root));
  ceiling(g, 26, 24, 12, 0.5, panel); const rip = put(g, gap(), night, [0, 11.86, 4.7], [Math.PI / 2, 0, Math.PI]), torn = put(g, gap(), gold, [0, 11.87, 4.8], [Math.PI / 2, 0, Math.PI], [1.14, 1.09, 1]); rip.castShadow = torn.castShadow = false;
  const V = boss(), vp = puppet(); g.add(V.root); V.root.scale.setScalar(0.92);
  const seat = stool(1.3); g.add(seat); const spring = new THREE.Group(); g.add(spring); put(spring, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 57 }, (_, i) => new THREE.Vector3(Math.sin(i * 0.785) * 0.24, i / 56, Math.cos(i * 0.785) * 0.24))), 160, 0.035, 5), cel(0xd8dee8));
  const face = (k: number) => new THREE.MeshToonMaterial({ map: canvas(96, 136, (x) => { x.fillStyle = '#fff8e6'; x.fillRect(0, 0, 96, 136); x.strokeStyle = '#3a1c30'; x.lineWidth = 4; x.strokeRect(2, 2, 92, 132); const red = k === 1 || k === 2; x.fillStyle = red ? '#e02440' : '#1c1428'; x.font = '700 34px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText('A', 9, 34); x.save(); x.translate(48, 76); x.scale(1.5, 1.5); x.beginPath(); if (k === 1) { x.moveTo(0, -20); x.lineTo(15, 0); x.lineTo(0, 20); x.lineTo(-15, 0); } else if (k === 2) { x.moveTo(0, 18); x.bezierCurveTo(-32, -4, -14, -26, 0, -10); x.bezierCurveTo(14, -26, 32, -4, 0, 18); } else if (k === 0) { x.moveTo(0, -20); x.bezierCurveTo(32, 2, 14, 22, 2, 8); x.lineTo(7, 21); x.lineTo(-7, 21); x.lineTo(-2, 8); x.bezierCurveTo(-14, 22, -32, 2, 0, -20); } else { for (const [a, b] of [[0, -11], [-10, 4], [10, 4]]) { x.moveTo(a + 9, b); x.arc(a, b, 9, 0, 7); } x.moveTo(0, 0); x.lineTo(7, 21); x.lineTo(-7, 21); } x.fill(); x.restore(); }) }), backs = new THREE.MeshToonMaterial({ map: canvas(96, 136, (x) => { x.fillStyle = '#fff8e6'; x.fillRect(0, 0, 96, 136); x.fillStyle = '#7c1838'; x.fillRect(7, 7, 82, 122); x.strokeStyle = '#ffc04a'; x.lineWidth = 3; for (let i = -6; i < 12; i++) { x.beginPath(); x.moveTo(i * 14, 7); x.lineTo(i * 14 + 60, 129); x.stroke(); } x.fillStyle = '#fff8e6'; x.fillRect(0, 0, 96, 6); x.fillRect(0, 130, 96, 6); }) }), faces = [0, 1, 2, 3].map(face);
  const plane = new THREE.PlaneGeometry(0.5, 0.71), card = (k: number, to: THREE.Object3D = g, s = 1) => { const o = new THREE.Group(); const a = put(o, plane, faces[k & 3], [0, 0, 0.004]), b = put(o, plane, backs, [0, 0, -0.004], [0, Math.PI, 0]); a.castShadow = false; b.castShadow = true; o.scale.setScalar(s); to.add(o); return o; };
  const mine = [card(0), card(2)], his = Array.from({ length: 7 }, (_, i) => card(i, g, 1.35)), spill = Array.from({ length: 70 }, (_, i) => card(i)), stray = card(0, g, 1.2);
  // The stake: two chips, and then everything in his pockets.
  const chip = (to: THREE.Object3D, k: number) => { const o = new THREE.Group(); put(o, C(0.26, 0.26, 0.09, 16), stripe[k]); for (let i = 0; i < 6; i++) put(o, B(0.1, 0.095, 0.05), white, [Math.sin(i * 1.047) * 0.235, 0, Math.cos(i * 1.047) * 0.235], [0, i * 1.047, 0]); put(o, C(0.15, 0.15, 0.1, 14), white); fuse(o); to.add(o); return o; }, stake = [chip(g, 0), chip(g, 1)];
  const cup = new THREE.Group(); g.add(cup); put(cup, C(0.13, 0.11, 0.34, 10), white, [0, 0.17, 0]); const wig = walrus().wig; g.add(wig); wig.scale.setScalar(0.6); const plunger = new THREE.Group(); g.add(plunger); put(plunger, C(0.4, 0.46, 0.16, 16), gold, [0, 0.08, 0]); const knob = put(plunger, C(0.3, 0.3, 0.2, 16), button, [0, 0.22, 0]);
  const claw = new THREE.Group(); g.add(claw); put(claw, taper([[0, 0, 0], [0.05, 0.5, -0.1], [0.3, 1.4, -0.5], [0.4, 2.6, -1.2]], [0.05, 0.16, 0.24, 0.34], 7), cel(0x2a2c5c)); put(claw, new THREE.TorusGeometry(0.22, 0.05, 6, 14).rotateX(Math.PI / 2), gold, [0.16, 0.95, -0.3], [-0.4, 0, -0.25]);
  const bangs = burst(g, [wall, panel, gold], 22, [0, 11.6, 3.4], [0, -4, 0], 0.4);
  // ── Out over the roofs ──
  planet(g, [100, 30, -70], 44, ['#ffb0d8', '#a050c0', '#3a1c70'], '#7fd8f0');
  const X = 80, out = new THREE.Group(); out.position.x = X; g.add(out); for (let i = 0; i < 26; i++) { const w = 5 + (i * 7) % 5, h = 10 + ((i * 11) % 9) * 2.4, x = -52 + i * 4.2, z = -26 - (i % 4) * 6; put(out, B(w, h, 5), cel([0x2a1a58, 0x3a1c5c, 0x241648][i % 3]), [x, h / 2 - 6, z]); for (let k = 0; k < 10; k++) if ((k * i) % 3) put(out, B(0.6, 0.8, 0.1), warm, [x - w / 2 + 0.8 + (k % 4) * 1.2, h - 8.5 - Math.floor(k / 4) * 1.8, z + 2.55]); }
  put(out, B(15, 12, 9), night, [0, 1, -3]); put(out, B(15.6, 0.5, 9.6), gold, [0, 7.1, -3]); put(out, B(10, 0.6, 0.6), gold, [0, 3.2, 1.7]); for (let i = 0; i < 9; i++) put(out, B(1.1, 2.4, 0.2), i % 2 ? warm : panel, [-6 + i * 1.5, 0.4, 1.55]); for (let i = 0; i < 21; i++) put(out, S(0.16, 7, 5), warm, [-7.5 + i * 0.75, 6.6, 1.8]);
  put(out, S(11, 26, 18), cel(0xc88a5a, { emissive: 0x4a2430 }), [-17, 21, -62]); put(out, new THREE.RingGeometry(14, 19, 48), new THREE.MeshBasicMaterial({ color: 0xe8b890, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), [-17, 21, -62], [1.25, 0.3, 0]); fuse(out, true);
  const tubes = neon('vulture'); tubes.repeat.set(0.5, 1); put(g, B(8, 6.6, 0.4), ink, [X, 11, -1.2]); const lit = put(g, new THREE.PlaneGeometry(6.6, 6.6), new THREE.MeshBasicMaterial({ map: tubes, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), [X, 11, -0.95]); lit.castShadow = false; const shards = burst(g, [night, gold], 20, [X + 5.4, 7.4, -1], [0, 5, 1], 0.4), star = new THREE.Group(); g.add(star); for (const q of [[0.13, 1, 0.13], [1, 0.13, 0.13]] as V3[]) put(star, new THREE.OctahedronGeometry(1.1), glow(0xfff6d8), [0, 0, 0], [0, 0, 0], q).castShadow = false;
  // ── The street he lands in ──
  const T = 25.6, tail = f.tail, land = dust(tail, 0x9a80c8), last = chip(tail, 0), rake = new THREE.Group(); tail.add(rake); put(rake, B(1.5, 0.34, 0.12), gold, [0, 0.17, 0]); put(rake, C(0.05, 0.05, 9, 6), cel(0xa8622c), [0, 0.5, -4.4], [Math.PI / 2 + 0.07, 0, 0]);
  const at: V3 = [0, 1.0, 3.55], v = new THREE.Vector3(), grip = (o: THREE.Object3D, i: number, p: V3 = [0, 0, 0]) => { H.root.updateMatrixWorld(true); v.set(...p); H.hands[i].localToWorld(v); o.parent!.worldToLocal(v); o.position.copy(v); };
  const act = (t: number, dt: number) => {
    const inside = t > 2.6 && t < 21.6, u = t - T;
    f.sun.position.set(inside ? 5 : X + 10, 13, inside ? 9 : 18); f.sun.target.position.set(inside ? 0 : X, 0, 0); room.visible = V.root.visible = seat.visible = plunger.visible = inside;
    vp.pose = t > 17.4 && t < 18.6 ? 'enter' : 'sit'; set(V.root, [0, 3.75, -5.1], [0, 0, 0]); vp.pos.copy(V.root.position); vp.prev.copy(vp.pos); V.sync(vp, t, Math.min(dt, 0.05)); V.root.position.set(0, 3.75 + (t > 18.2 && t < 21 ? Math.abs(Math.sin(t * 15)) * 0.07 : 0), -5.1);
    const fired = t - 20.3, hop = Math.max(0, fired);
    if (u >= 0) {
      const p = pose(u, [[0, 'fly'], [0.78, 'flat', 0.08], [2.9, 'daze', 0.3], [4.3, 'grab', 0.35], [5.5, 'slump', 0.4]]); if (u < 0.78) { flail(p, u); p.tilt = [-0.5 + u * 2.4, u * 4, 0]; }
      p.head = [p.head[0] + (u > 1.6 && u < 2.9 ? -0.55 * ease(u, 1.6, 2) : 0), p.head[1] + level(u, [[2.9, 0], [3.2, -0.6], [4.2, -0.5], [5, -0.5], [5.6, -0.9], [6.4, 0]]), 0];
      H.act({ at: landing(u, [1.2, 7, -15]), yaw: level(u, [[3.9, 0], [4.4, 0.75], [6.2, 0.75], [6.6, 0]]), ...p }, dt);
    } else if (inside) {
      const p = pose(t, [[0, 'lean'], [5.2, 'reach', 0.25], [6, 'lean', 0.3], [7.6, 'up', 0.15], [8.9, 'reach', 0.3], [9.5, 'hide', 0.3], [9.95, 'reach', 0.25], [10.4, 'hide', 0.25], [10.8, 'reach', 0.25], [11.3, 'lean', 0.3], [14.2, 'sit', 0.3], [15.2, 'point', 0.2], [17.2, 'up', 0.15], [18.4, 'lean', 0.3], [20.3, 'up', 0.08]]);
      if (t > 5.6 && t < 7.5) { p.H[0] = [-0.86, 0.34, 0.42]; p.head = [0, 0.5, 0]; }
      if (t > 7.7 && t < 8.9) { p.drop += Math.abs(Math.sin(t * 11)) * 0.13; p.tilt = [0, Math.sin(t * 11) * 0.35, 0]; }
      if (t > 14.3 && t < 15.2) p.H[0] = [-0.2 + Math.floor((t - 14.3) * 6) * 0.04, 0.3 + Math.abs(Math.sin(t * 19)) * 0.1, 0.5];
      p.head = [p.head[0] + level(t, [[12, 0], [12.4, 0.2], [14, 0.2], [14.3, -0.35], [16, -0.35], [16.6, 0.1], [17.3, -0.3], [19.95, -0.1], [20.1, 0.7]]), p.head[1] + (t > 13.2 && t < 14 ? Math.sin(t * 12) * 0.12 : 0), p.head[2]];
      H.act({ at: [at[0], at[1] + (hop ? hop * hop * 9 + hop * 9 : 0), at[2]], yaw: Math.PI, ...p }, dt); H.root.visible = hop < 1.1;
    } else if (t < 2.6) H.root.visible = false;
    else { const k = t - 22.2, p = pose(0, [[0, 'fly']]); p.tilt = [k * 5, k * 2, 0]; const at3 = toss(k, 0, 2.6, [X + 5.4, 7.2, -1], [X - 11, 13, -14], 5); at3[2] += lin(k, 0, 2.6) * (1 - lin(k, 0, 2.6)) * 44; flail(p, t); H.act({ at: at3, yaw: -1.4, ...p }, dt); H.root.visible = k > 0 && k < 2.6; }
    set(seat, [at[0], 0, at[2]]); const sp = hop ? Math.max(0.2, Math.min(3.4, hop * 14) * (hop > 0.3 ? 0.75 + Math.sin(hop * 22) * 0.2 * Math.exp(-hop * 2) : 1)) : 0; spring.visible = inside && hop > 0; set(spring, [at[0], 1.28, at[2]]); spring.scale.y = Math.max(0.05, sp); bangs(inside ? (fired - 0.7) * 1.9 : -1); rip.visible = torn.visible = inside && fired > 0.7; if (hop && inside) seat.position.y = 0;
    // Two for him.
    mine.forEach((c, i) => { const a = 3.3 + i * 0.45, s = i ? 1 : -1; c.visible = inside && t > a; if (t < 5.4) set(c, toss(t, a, a + 0.45, [-1.5, 2.4, -3.4], [s * 0.32, 1.43, 1.75], 0.3), [Math.PI / 2, 0, Math.PI + (t < a + 0.45 ? t * 20 : s * 0.1)]); else if (t < 11.2) { if (t < 7.5) { grip(c, 0, [0.1 - i * 0.34, 0.3, 0.1 - i * 0.02]); c.rotation.set(-0.35, 0, 0.12 - i * 0.24); } else { grip(c, i, [i ? -0.2 : 0.2, 0.2, 0.12]); c.rotation.set(-0.25, Math.PI, i ? -0.16 : 0.16); } if (t > 8.9) set(c, [s * 0.3, 1.43, 1.9], [-Math.PI / 2, 0, s * 0.15]); } else set(c, [s * 0.3, 1.43, 1.9], [-Math.PI / 2, 0, s * 0.15]); });
    // All of it, in the middle.
    const shove = ease(t, 9, 9.4); stake.forEach((c, i) => { c.visible = inside; set(c, [mix(-0.75, -0.3 + i * 0.5, shove), 1.46 + (i ? 0.02 : 0), mix(2 - i * 0.5, 0.4, shove)]); });
    cup.visible = inside && t > 9.95; set(cup, toss(t, 9.95, 10.35, [0.3, 1.5, 2.8], [0.7, 1.42, 0.5], 0.2)); wig.visible = inside && t > 10.8; set(wig, toss(t, 10.8, 11.2, [0.3, 1.6, 2.8], [-0.95, 1.6, 0.55], 0.3), [0, 0.5, 0]);
    // Aces. Quite a few.
    his.forEach((c, i) => { const a = 12.1 + i * 0.2, s = i - 3; c.visible = inside && t > a; const k = ease(t, 17.86 + (6 - i) * 0.04, 18.24 + (6 - i) * 0.04); set(c, toss(t, a, a + 0.22, [2.2, 2.7, -3.2], [s * 0.52 + k * (6 + i * 0.3), 1.44 + i * 0.008 + k * 0.6, -1.15 - Math.abs(s) * 0.09], 0.25), [-Math.PI / 2, 0, -s * 0.09 + k * 6]); if (t > 18.6) c.visible = false; });
    // One gives him away. The rest follow.
    const fl = lin(t, 15.7, 16.8); stray.visible = inside && t > 15.7 && t < 18.3; set(stray, [1.5 + Math.sin(fl * 11) * 0.35 * (1 - fl), mix(3.9, 1.47, fl), mix(-2.5, -0.5, fl)], [-Math.PI / 2 + Math.cos(fl * 11) * 0.6 * (1 - fl), 0, fl * 2]);
    spill.forEach((c, i) => { const a = 16.95 + (i / 70) * 0.9, k = (t - a) / 0.75, r = Math.sin(i * 91.7) * 0.5 + 0.5, q = Math.sin(i * 37.1) * 0.5 + 0.5, s = i % 2 ? 1 : -1; c.visible = inside && k > 0; const e = Math.min(1, k), tx0 = s * (0.4 + r * 3), tz = -2.2 + q * 3, tx = Math.hypot(tx0 - 2.9, tz + 0.2) < 1.1 ? tx0 - 1.7 : tx0, far = Math.hypot(tx, tz + 1.2) > 3.7; set(c, [mix(s * 2.6, tx, e), Math.max(far ? 0.03 + i * 0.002 : 1.43 + i * 0.004, mix(4, 1.42, e * e) + (1 - e) * 0.2), mix(-2.6, tz, e)], e < 1 ? [t * 9 + i, i, t * 5] : [(i % 3 ? -1 : 1) * Math.PI / 2, 0, i * 2.4]); });
    set(plunger, [2.9, 1.4, -0.2]); const press = ease(t, 19.6, 19.76); knob.position.y = 0.22 - press * 0.12; claw.visible = inside && t > 19.2 && t < 20; claw.position.set(2.9, mix(2.6, 1.6, press), -0.2);
    stare(crowd, t, 13.6);
    // Up, and over, and gone.
    tubes.offset.x = Math.floor(t * 2.2) % 2 ? 0.5 : 0; shards(!inside && t > 5 ? t - 22.2 : -1, 7.4); const tw = t - 24.75; star.visible = tw > 0 && tw < 0.5 && u < 0; set(star, [X - 11, 13.4, -14], [0, 0, tw * 2]); star.scale.setScalar(Math.max(0.01, Math.sin(lin(tw, 0, 0.5) * Math.PI) * 1.6));
    land(u - 0.8, [0, 0, -1.8]);
    // One chip left in the world. It rolls right up to him.
    const c = Math.max(0, u - 1.5), roll = lin(u, 1.5, 3.1), fall = ease(u, 3.1, 3.5), drag = ease(u, 4.95, 5.7); last.visible = u > 1.5; const a = 1.2 + roll * 6.8, rr = mix(3.4, 1.15, roll), ex = Math.sin(1.2 + 6.8) * 1.15, ez = Math.cos(1.2 + 6.8) * 1.15 + 0.6; last.position.set(roll < 1 ? Math.sin(a) * rr : ex + drag * 2.1, mix(0.26, 0.05, fall), roll < 1 ? Math.cos(a) * rr + 0.6 : ez - drag * 7); last.rotation.set(0, a + 1.57, (1 - fall) * Math.PI / 2 + Math.sin(c * 30) * 0.08 * (1 - fall), 'YXZ'); last.children.forEach((o) => { o.rotation.y = c * -8; });
    rake.visible = u > 4.5; const down = ease(u, 4.5, 4.9); set(rake, [ex + drag * 2.1, (1 - down) * 3, ez + 0.36 - drag * 7], [0, -0.29, 0]);
    if (!inside) for (const o of [...mine, ...his, ...spill, stray, ...stake, cup, wig, spring]) o.visible = false;
  };
  const swing = [7, null, null, 9, null, 7, null, 4, null, null, 0, null, 3, 4, null, null, 7, null, null, 9, null, 12, null, 10, null, null, 9, null, 7, null, null, null];
  const cues: Cue[] = [...band(0.2, 13.4, 0.17, 196, [0, 9, 2, 7], swing), [3.3, 'flip'], [3.75, 'flip'], [5.4, 'flip'], [7.6, 'boing'], [7.9, 'squeak'], [8.3, 'squeak'], [9.1, 'slide'], [10.3, 'clink'], [11.2, 'splat', 0.4], ...his.map((_, i): Cue => [12.1 + i * 0.2, 'flip']), [13.5, 'scratch'], [13.7, 'gasp'], [14.4, 'tick'], [14.6, 'tick'], [14.8, 'tick'], [15.2, 'whip'], [15.8, 'flutter'], [16.8, 'flip'], ...Array.from({ length: 14 }, (_, i): Cue => [17 + i * 0.08, 'flip']), [18.4, 'laugh'], [19.74, 'thunk'], [20.3, 'boing'], [20.35, 'yell'], [21, 'smash'], [22.2, 'smash'], [22.3, 'yell'], [24.8, 'star', 5], [T + 0.05, 'yell'], [T + 0.8, 'poundLand'], [T + 0.95, 'slide'], ...Array.from({ length: 9 }, (_, i): Cue => [T + 1.6 + i * 0.17, 'tick']), [T + 3.4, 'clink'], [T + 4.9, 'thunk'], [T + 5.1, 'slide'], [T + 5.7, 'laugh']];
  f.script = { length: T + 6.9, act, cues, cuts: [
    { at: 0, from: [X + 9, 4, 24], to: [X + 4, 5, 19], look: [X, 8, 0], fov: 46 },
    { at: 2.6, from: [4.6, 4.6, 8.4], to: [3.6, 4.2, 7.6], look: [0, 3.7, -3], fov: 54 },
    { at: 5.2, from: [0.8, 3.7, 5.7], to: [0.95, 3.4, 5.3], look: [0.6, 2.2, 2.9], fov: 42 },
    { at: 7.5, from: [-1.4, 3.6, -1.7], to: [-1.1, 3.2, -0.9], look: [0, 1.9, 3.2], fov: 40 },
    { at: 11.4, from: [-3.4, 4.6, 6.2], to: [-2.6, 4.3, 5.4], look: [0.4, 3.5, -4], fov: 54 },
    { at: 13.6, from: [-1.1, 2.9, -0.6], to: [-0.9, 2.7, 0], look: [0, 2.1, 3.4], fov: 40 },
    { at: 15.5, from: [-3.2, 4.2, 6], to: [-2.6, 4, 5.6], look: [0.6, 3.6, -3.6], fov: 54 },
    { at: 18.3, from: [-2.2, 3.2, 3], to: [-1.6, 3.2, 2.2], look: [0.2, 5.5, -5], fov: 56 },
    { at: 19.25, from: [1.7, 2.7, 1.9], to: [1.9, 2.5, 1.6], look: [2.9, 1.65, -0.2], fov: 38 },
    { at: 19.95, from: [-3.6, 3, -0.6], to: [-3.4, 3.4, -0.6], look: [0.4, 2, 2.4], lookTo: [0.1, 5.4, 2.9], fov: 56 },
    { at: 20.8, from: [-0.25, 6.6, 1.5], to: [-0.2, 6.9, 1.6], look: [0, 11.8, 3.4], fov: 52 },
    { at: 21.6, from: [X + 3, 7, 20], to: [X, 8, 20], look: [X + 1, 10, -2], lookTo: [X - 2.5, 11.5, -2], fov: 52 },
    { at: T, hub: true, from: [5.2, 1.5, 2.6], look: [-0.6, 1.9, -4], lookTo: [0, 0.7, -0.6], fov: 46 },
    { at: T + 2.4, hub: true, from: [-1.8, 1.5, 4.6], to: [-1.6, 1.6, 4.4], look: [0.4, 0.6, 0], fov: 46 },
  ] };
  return f;
}

export const makeFilm = (i: number, hub: HubLevel, spot: THREE.Vector3) => [milk, noodles, aces][i](hub, spot);
