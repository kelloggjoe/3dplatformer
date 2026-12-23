import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet } from '../sim/hubs/crag';
import { bill, canvas, cel, fuse } from './paint';
import { H, winged } from './sunport';

type V3 = [number, number, number];
const PI = Math.PI, E = PI / 2;
/** Anything this close to the lens would only be in the way. */
export const near = <T extends THREE.Material>(m: T) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vViewPosition.z < 3.6) discard;'); }; m.customProgramCacheKey = () => 'near'; return m; };
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => { const o = new THREE.Mesh(g instanceof THREE.PlaneGeometry ? g : facet(g), m); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.castShadow = true; to.add(o); return o; };
const box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), can = (a: number, b: number, h: number, n = 12) => new THREE.CylinderGeometry(a, b, h, n), ball = (r: number, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b);
/** Lying along the way it's going. */
const drum = (a: number, b: number, l: number, n = 14) => can(a, b, l, n).rotateZ(-E);
const paints = () => ({ iron: near(cel(0x4a4860)), dark: near(cel(0x2a2438)), red: near(cel(H.crimson)), cream: near(cel(0xf0e6cc)), brass: near(cel(0xe0a03c)), steel: near(cel(0x9aa4b4)), bone: near(cel(0xf6ead0)) });

/** Wanted, for a great many things. */
const wanted = () => canvas(128, 176, (x) => {
  x.fillStyle = '#ecd9ac'; x.fillRect(0, 0, 128, 176); x.fillStyle = 'rgba(120,70,40,.25)'; for (let i = 0; i < 9; i++) x.fillRect((i * 47) % 120, (i * 61) % 170, 14, 5);
  x.fillStyle = '#5a2c24'; for (let i = 0; i < 6; i++) x.fillRect(16 + i * 17, 12, 11, 20); x.lineWidth = 4; x.strokeStyle = '#5a2c24'; x.strokeRect(14, 42, 100, 88);
  x.fillStyle = '#3a2a3c'; x.beginPath(); x.arc(64, 90, 34, 0, 7); x.fill(); x.fillRect(48, 44, 32, 14); x.fillRect(36, 54, 56, 6); x.fillStyle = '#f0b040'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64 + s * 5, 86); x.lineTo(64 + s * 25, 72); x.lineTo(64 + s * 22, 88); x.fill(); } x.fillStyle = '#b54435'; x.beginPath(); x.moveTo(32, 94); x.lineTo(96, 94); x.lineTo(64, 128); x.fill();
  x.fillStyle = '#5a2c24'; x.beginPath(); x.arc(30, 154, 10, 0, 7); x.fill(); for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(54 + i * 12, 154, 5, 0, 7); x.fill(); }
});

/**
 * It ran the timetable for forty years and then one day it just kept going. Four pieces, engine first.
 * You spend the race looking at the back of the last one, so every back end is its own picture.
 */
export function car(q: Prop) {
  const root = new THREE.Group(), tilt = new THREE.Group(), hull = new THREE.Group(), kind = q.a, engine = kind === 0;
  root.add(tilt); tilt.add(hull); hull.rotation.y = -E; hull.scale.setScalar(0.9); hull.position.y = 2;
  const { iron, dark, red, cream, brass, steel, bone } = paints(), glow = new THREE.MeshBasicMaterial({ color: 0xffdc6a }), fire = new THREE.MeshBasicMaterial({ color: 0xff7a2a }), paper = near(cel(0xffffff, { map: wanted() })), glass = near(cel(0x34405e)), rust = near(cel(0x8a4a30)), roof = near(cel(0x7c8698));
  // In here +x is the way it's going. The floor is at -0.9 and the wheels stand at -2.2.
  const L = 12, top = engine ? 5 : 5.4, W = 5, spun: THREE.Object3D[] = [];
  put(hull, box(L, 1, W - 0.4), dark, [0, -0.8, 0]);
  for (const s of [-1, 1]) for (const x of [-4.2, -1.6, 1.6, 4.2]) {
    const w = new THREE.Group(), big = engine && x > 0; w.position.set(x, big ? -1 : -1.2, s * 2.2); hull.add(w); spun.push(w);
    const r = big ? 1.2 : 1; put(w, can(r, r, 0.3, 12).rotateX(E), big ? red : dark); put(w, can(r * 0.62, r * 0.62, 0.36, 10).rotateX(E), steel); for (let k = 0; k < 2; k++) put(w, box(0.18, r * 1.7, 0.42), brass, [0, 0, 0], [0, 0, k * E]); fuse(w, true);
  }
  const rods = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(0, -1.2, s * 2.5); hull.add(g); put(g, box(9, 0.24, 0.12), engine ? brass : steel); return g; });
  // Cream over crimson over iron, plated where it's been shot at.
  put(hull, box(L, 2.2, W), red, [0, 0.8, 0]); put(hull, box(L, top - 1.9, W - 0.1), cream, [0, 1.9 + (top - 1.9) / 2, 0]);
  put(hull, box(L + 0.1, 0.24, W + 0.14), brass, [0, 1.95, 0]); put(hull, box(L + 0.1, 0.4, W + 0.14), red, [0, top - 0.3, 0]);
  put(hull, can(1, 1, L + 0.6, 10).rotateZ(E), roof, [0, top - 0.1, 0], [0, 0, 0], [1, 0.85, W / 2 + 0.18]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 2.2, shut = (i * 3 + kind) % 4 === 1; put(hull, box(1.4, 1.5, 0.1), shut ? rust : (i + kind) % 3 ? glass : glow, [x, 3.5, s * (W / 2)]); put(hull, box(1.6, 0.14, 0.2), dark, [x, 2.7, s * (W / 2)]);
    if (shut) for (const y of [3.1, 3.9]) put(hull, box(1.7, 0.2, 0.2), brass, [x, y, s * (W / 2 + 0.04)], [0, 0, y > 3.5 ? 0.2 : -0.12]);
    if (i % 2) put(hull, box(0.12, 2, 0.12), brass, [x - 1.1, 0.8, s * (W / 2 + 0.04)]);
  }
  for (const [x, y, z, a, b] of [[-4.9, 0.7, 1, 1.6, 0.9], [2.2, 1.2, -1, 1.2, 1.4], [4.6, 0.4, 1, 1, 0.8]]) put(hull, box(a, b, 0.1), rust, [x, y, z * (W / 2 + 0.02)]);
  // Coupling: two chains and a pipe.
  const X = -L / 2;
  put(hull, box(1.6, 0.4, 0.5), dark, [X - 0.6, -0.7, 0]); for (const z of [-1.2, 1.2]) put(hull, new THREE.TorusGeometry(0.55, 0.1, 5, 9, PI).rotateZ(PI).rotateY(0), steel, [X - 0.5, -0.4, z]);
  for (const z of [-1.8, 1.8]) { put(hull, drum(0.5, 0.5, 0.5, 10), dark, [X - 0.3, -0.5, z]); put(hull, drum(0.62, 0.62, 0.16, 10), steel, [X - 0.6, -0.5, z]); }
  const back = new THREE.Group(); back.position.set(X, 0, 0); hull.add(back);
  // The beam the ring runs along, out over the back.
  if (!engine) { for (const z of [-2.2, 2.2]) { put(back, box(2.4, 0.22, 0.22), dark, [-1, 5.5, z]); put(back, box(0.16, 1.9, 0.16), dark, [-0.9, 4.7, z], [0, 0, -0.9]); } put(back, box(0.34, 0.34, 7.4), brass, [-2.1, 5.55, 0]); for (const z of [-3.7, 3.7]) put(back, ball(0.32, 7, 5), red, [-2.1, 5.55, z]); }
  if (kind === 3) {
    // The guard's van: a way through, two red lamps, and the first posters anybody put up.
    put(back, box(0.2, 3.9, 1.8), dark, [-0.06, 1.7, 0]); put(back, box(0.24, 3.5, 1.4), red, [-0.12, 1.6, 0]); put(back, box(0.28, 1, 0.9), glow, [-0.14, 2.6, 0]); put(back, ball(0.13, 6, 5), brass, [-0.3, 1.4, 0.5]);
    for (const z of [-1.75, 1.75]) { put(back, drum(0.46, 0.46, 0.4, 10), dark, [-0.2, 0.3, z]); put(back, drum(0.34, 0.34, 0.46, 10), fire, [-0.24, 0.3, z]); put(back, new THREE.PlaneGeometry(1.15, 1.6).rotateY(-E), paper, [-0.08, 3, z], [z * 0.04, 0, 0]); }
    put(back, box(1.1, 0.18, 4.8), steel, [-0.6, -0.5, 0]); for (let k = -3; k <= 3; k++) if (k) put(back, box(0.1, 1.1, 0.1), brass, [-1.1, 0.1, k * 0.75]); for (const s of [-1, 1]) put(back, box(0.12, 0.12, 1.7), brass, [-1.1, 0.68, s * 1.5]);
  } else if (kind === 2) {
    // The strongroom.
    put(back, box(0.3, 4.6, 4.6), iron, [-0.1, 1.9, 0]); put(back, drum(2, 2, 0.5, 18), steel, [-0.4, 2, 0]); put(back, drum(1.6, 1.6, 0.5, 18), iron, [-0.52, 2, 0]); put(back, new THREE.TorusGeometry(0.85, 0.13, 6, 14).rotateY(E), brass, [-1, 2, 0]); put(back, drum(0.3, 0.3, 0.7, 8), brass, [-0.9, 2, 0]); for (let k = 0; k < 3; k++) put(back, box(0.14, 2, 0.14), brass, [-1, 2, 0], [(k * PI) / 3, 0, 0]);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; put(back, ball(0.17, 6, 4), brass, [-0.68, 2 + Math.sin(a) * 1.78, Math.cos(a) * 1.78]); } for (const z of [-2.2, 2.2]) put(back, box(0.4, 4.7, 0.3), red, [-0.12, 1.9, z]);
    for (const [y, z, r] of [[-0.1, -1.7, 0.55], [-0.15, 1.6, 0.6], [-0.2, 0.7, 0.42]]) { put(back, ball(r, 8, 6), bone, [-0.8, y, z]); put(back, can(0.1, 0.22, 0.28, 7), brass, [-0.8, y + r, z]); } put(back, box(1.2, 0.18, 4.6), dark, [-0.6, -0.65, 0]);
  } else if (kind === 1) {
    // The furnace, grinning back at you.
    put(back, drum(2.3, 2.4, 0.8, 18), iron, [-0.3, 2, 0]); put(back, new THREE.TorusGeometry(2.15, 0.22, 5, 18).rotateY(E), brass, [-0.7, 2, 0]);
    for (const s of [-1, 1]) { put(back, drum(0.55, 0.55, 0.3, 3), fire, [-0.7, 2.8, s * 0.95], [s * 0.5 + PI, 0, 0]); put(back, box(0.3, 0.26, 1.3), dark, [-0.82, 3.35, s * 0.95], [-s * 0.45, 0, 0]); }
    put(back, box(0.3, 1.05, 2.9), fire, [-0.62, 1.1, 0]); for (let k = -3; k <= 3; k++) put(back, box(0.22, 1.25 - Math.abs(k) * 0.05, 0.16), dark, [-0.78, 1.1, k * 0.44]); for (const y of [0.5, 1.7]) put(back, box(0.24, 0.2, 3.1), dark, [-0.78, y, 0]);
  } else {
    // The cab, and two of them looking out of it.
    put(back, box(0.24, 4.4, 4.6), red, [-0.05, 1.9, 0]); for (const s of [-1, 1]) { put(back, box(0.3, 1.5, 1.7), glow, [-0.1, 3, s * 1.15]); put(back, can(0.4, 0.5, 0.9, 7), dark, [-0.26, 2.7, s * 1.15]); put(back, ball(0.36, 8, 6), dark, [-0.26, 3.25, s * 1.15]); put(back, can(0.7, 0.7, 0.08, 9), dark, [-0.26, 3.45, s * 1.15]); put(back, can(0.32, 0.38, 0.36, 8), dark, [-0.26, 3.62, s * 1.15]); put(back, box(0.34, 0.2, 2), brass, [-0.14, 2.15, s * 1.15]); }
    for (const z of [-1.7, 1.7]) put(back, drum(0.36, 0.36, 0.4, 10), fire, [-0.2, 0.6, z]);
  }
  // What rides on the roof.
  if (!engine) { const t = torn({ ...q, a: 3 - kind } as Prop).root; t.position.set(kind === 3 ? 1.5 : kind === 1 ? 2.6 : 0.5, top + 0.55, 0); t.rotation.y = E; if (kind === 2) t.scale.setScalar(0.85); hull.add(t); }
  const moving: THREE.Object3D[] = [], sway: ((t: number, hurt: boolean) => void)[] = [];
  if (engine) {
  // ── The face ──
    const f = new THREE.Group(); f.position.set(5.2, 0, 0); hull.add(f);
    put(f, box(1.4, 7.4, 5), red, [0.1, 2.15, 0]); put(f, box(1.5, 1, 5.2), cream, [0.2, 5.4, 0]);
    put(f, drum(2.45, 2.55, 2.4, 16), iron, [1.3, 3.1, 0]); for (const x of [0.6, 1.5]) put(f, drum(2.62, 2.62, 0.16, 16), brass, [x, 3.1, 0]);
    // The smokebox door, black with it, in a cream surround.
    put(f, ball(1, 14, 8), iron, [2.4, 3.1, 0], [0, 0, 0], [0.8, 2.36, 2.36]);
    put(f, new THREE.TorusGeometry(2.46, 0.27, 5, 18).rotateY(E), cream, [2.45, 3.1, 0]);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2; put(f, ball(0.13, 5, 4), brass, [2.62, 3.1 + Math.sin(a) * 2.42, Math.cos(a) * 2.42]); }
    // Brows bolted on in anger; one lamp has been shot at.
    const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(3.05, 3.95, s * 1.12); f.add(g); put(g, drum(0.7, 0.8, 0.7, 10), red, [0, 0, 0]); put(g, new THREE.TorusGeometry(0.66, 0.11, 5, 12).rotateY(E), brass, [0.36, 0, 0]); put(g, ball(0.6, 10, 7), glow, [0.3, 0, 0], [0, 0, 0], [0.4, 1, 1]); put(g, box(0.9, 0.62, 1.9), red, [0.34, 0.5, 0], [-s * 0.5, 0, 0]); put(g, box(0.94, 0.12, 1.9), brass, [0.36, 0.2, -s * 0.16], [-s * 0.5, 0, 0]); if (s > 0) for (const r of [0.5, -0.5, 1.6]) put(g, box(0.04, 0.06, 0.6), dark, [0.55, -0.14, 0.1], [r, 0, 0]); return g; });
    // Bandana, and a furnace behind it that can't keep its mouth shut.
    put(f, ball(1, 10, 6), fire, [2.75, 1.95, 0], [0, 0, 0], [0.62, 1.05, 1.9]);
    const cloth = new THREE.Group(); cloth.position.set(3.15, 2.72, 0); f.add(cloth);
    { const g = new THREE.BufferGeometry(), p: number[] = [], rows = 6; const pt = (i: number, j: number) => { const v = j / rows, w = (1 - v) * 2.65, u = (i / 6) * 2 - 1; return [0.42 * (1 - u * u) - Math.abs(u) ** 2 * (1 - v) * 1.1 + Math.sin(u * 7) * 0.09 * v + v * 0.22, -v * 2.6 - (1 - Math.abs(u)) * 0.18, u * w]; };
      for (let j = 0; j < rows; j++) for (let i = 0; i < 6; i++) p.push(...pt(i, j), ...pt(i, j + 1), ...pt(i + 1, j), ...pt(i + 1, j), ...pt(i, j + 1), ...pt(i + 1, j + 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const m = near(cel(0xd8402c, { side: THREE.DoubleSide })); const o = new THREE.Mesh(g, m); o.castShadow = true; cloth.add(o);
      for (const [u, v] of [[-1.7, 0.4], [-0.6, 0.5], [0.6, 0.5], [1.7, 0.4], [-1.05, 1.15], [0, 1.2], [1.05, 1.15], [-0.5, 1.8], [0.5, 1.8], [0, 2.3]]) put(cloth, ball(0.15, 6, 4), bone, [0.46 - (u * u) * 0.26 + v * 0.085, -v, u], [0, 0, 0], [0.35, 1, 1]); }
    const tails = [0, 1].map((i) => { const g = new THREE.Group(); g.position.set(2, 2.7 - i * 0.2, -2.5); f.add(g); put(g, new THREE.ConeGeometry(0.42, 2.3, 4).rotateZ(E), cel(0xb83424), [-1, -0.1, 0], [0, 0, 0], [1, 1, 0.3]); return g; });
    // Teeth.
    for (let k = -4; k <= 4; k++) { const e = Math.abs(k); put(f, box(0.24, 3 - e * 0.13, 0.34), e % 2 ? bone : steel, [2.75 - e * 0.3, -0.75, k * 0.6], [k * 0.05, 0, 0.74]); } put(f, box(0.5, 0.4, 5.3), dark, [3.4 - 1.6, 0.2, 0]); put(f, box(0.3, 0.3, 4.6), dark, [2.9, -1.6, 0]);
    // A visor like the brim of a hat, a bell, and a badge that used to belong to somebody.
    for (let k = -3; k <= 3; k++) put(f, box(2.9 - Math.abs(k) * 0.2, 0.22, 1.06), dark, [1.9, 5.75 + k * k * 0.11, k * 1.02], [-k * 0.2, 0, -0.06]);
    put(f, box(0.9, 1.1, 3.6), dark, [1, 6.3, 0]); put(f, box(1, 0.3, 3.7), red, [1, 6, 0]);
    { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.26 : 0.6, a = (k * PI) / 5; if (k) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, r); } put(f, new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).rotateY(E), brass, [1.5, 6.5, 0], [0, 0, 0]); }

    { const g = new THREE.Group(); g.position.set(2, top + 0.6, 0); hull.add(g); for (const z of [-0.6, 0.6]) put(g, box(0.16, 1.3, 0.16), dark, [0, 0.6, z]); put(g, box(0.2, 0.16, 1.4), dark, [0, 1.3, 0]); put(g, can(0.2, 0.55, 0.8, 9), brass, [0, 0.8, 0]); }
    put(hull, can(0.7, 0.9, 1.6, 12), iron, [3.8, top + 1.2, 0]); put(hull, can(1.3, 0.7, 0.9, 12), red, [3.8, top + 2.3, 0]); put(hull, can(1.36, 1.36, 0.2, 12), brass, [3.8, top + 2.8, 0]); put(hull, ball(1, 10, 5), brass, [-0.6, top + 0.6, 0]);
    moving.push(cloth, ...eyes, ...tails);
    sway.push((t, hurt) => { eyes.forEach((o, i) => { o.rotation.x = hurt ? Math.sin(t * 9 + i * 2) * 0.5 : 0; }); cloth.rotation.z = 0.05 + Math.sin(t * 7) * 0.05; tails.forEach((o, i) => { o.rotation.y = Math.sin(t * 11 + i * 1.6) * 0.3; o.rotation.z = Math.sin(t * 8 + i) * 0.2 - 0.1 + i * 0.3; }); });
  }
  fuse(hull, false, [...moving, ...spun, ...rods]);
  // Smoke off the engine, and somebody else's money off the strongroom.
  const puffs = kind === 2 ? 20 : engine || kind === 1 ? 12 : 0, bits = puffs ? new THREE.InstancedMesh(kind === 2 ? new THREE.PlaneGeometry(0.62, 0.3) : new THREE.IcosahedronGeometry(1, 1), kind === 2 ? new THREE.MeshBasicMaterial({ map: bill(), side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ color: 0xf8e4cc }), puffs) : null;
  if (bits) { bits.frustumCulled = false; root.add(bits); }
  const D = new THREE.Object3D(); let spin = 0;
  return { root, sync: (p: Prop, t: number, dt: number) => {
    const v = p.pos.distanceTo(p.prev) * 120; spin += Math.min(30, v) * dt; tilt.rotation.x = p.b; tilt.rotation.z = Math.sin(t * 9 + kind * 2) * 0.006 * Math.min(1, v / 10);
    for (const w of spun) w.rotation.z = -spin; for (const r of rods) r.position.set(Math.cos(-spin) * 0.5, -1.2 + Math.sin(-spin) * 0.5, r.position.z);
    for (const f of sway) f(t, p.c > 0);
    glow.color.setHex(p.c ? (Math.sin(t * 22) > 0 ? 0xfff2c0 : 0x8a4a2a) : 0xffdc6a); fire.color.setHex(Math.sin(t * 13) > 0 ? 0xff7a2a : 0xff9a3a);
    if (!bits) return;
    for (let i = 0; i < puffs; i++) {
      const cash = kind === 2, k = (t * (cash ? 0.5 : 0.8) + i / puffs) % 1, run = Math.min(1, v / 12);
      if (cash) { D.position.set(Math.sin(i * 7) * (1 + k * 4), 7.4 + Math.sin(k * PI) * 1.6 + Math.sin(i * 3 + t * 3) * 0.4, -k * 15 * run); D.rotation.set(i + t * 5, t * 3 + i, i); D.scale.setScalar(Math.min(1, k * 8, (1 - k) * 5) * run); }
      else { D.position.set(Math.sin(i * 5) * k * 1.6, (engine ? 9.6 : 11) + k * (5 - run * 2), (engine ? 3.4 : 2.3) - k * 16 * run); D.rotation.set(i, i, 0); D.scale.setScalar((0.5 + k * 1.5) * Math.min(1, (1 - k) * 2.4)); }
      D.updateMatrix(); bits.setMatrixAt(i, D.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  } };
}

/** What comes off it: the gun turret, the safe, and the stack. */
export function torn(q: Prop) {
  const root = new THREE.Group(), { iron, dark, red, cream, brass, steel } = paints();
  if (q.a === 0) {
    put(root, can(1.9, 2.1, 0.5, 14), dark, [0, 0.25, 0]); put(root, can(1.35, 1.75, 1.3, 10), red, [0, 1.1, 0]); put(root, ball(1.36, 10, 5), cream, [0, 1.7, 0], [0, 0, 0], [1, 0.6, 1]); for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; put(root, ball(0.11, 5, 4), brass, [Math.sin(a) * 1.68, 0.8, Math.cos(a) * 1.68]); }
    for (const x of [-0.5, 0.5]) { put(root, can(0.26, 0.32, 3, 9).rotateX(-1.2), iron, [x, 1.9, -1.9]); put(root, can(0.36, 0.36, 0.4, 9).rotateX(-1.2), brass, [x, 2.4, -3.2]); }
  } else if (q.a === 1) {
    put(root, box(2.7, 2.6, 2.7), iron, [0, 1.4, 0]); for (const s of [-1.36, 1.36]) { put(root, box(0.18, 2.7, 2.8), dark, [s, 1.4, 0]); } put(root, can(1.05, 1.05, 0.24, 14).rotateX(E), steel, [0, 1.45, -1.42]); put(root, new THREE.TorusGeometry(0.55, 0.1, 5, 12), brass, [0, 1.45, -1.66]); for (let k = 0; k < 3; k++) put(root, box(0.12, 1.5, 0.12), brass, [0, 1.45, -1.66], [0, 0, (k * PI) / 3]);
    const x = canvas(128, 64, (c) => { c.scale(0.64, 0.64); winged(c, '#d5a44c', '#4a4860'); }); for (const s of [-1, 1]) put(root, new THREE.PlaneGeometry(2.2, 1.1).rotateY(s * E), cel(0xffffff, { map: x, transparent: true }), [s * 1.47, 1.5, 0]).castShadow = false;
    // Lid forced, bags on top, gold going everywhere.
    put(root, box(2.8, 0.2, 2.7), dark, [0.3, 3, 0.7], [-0.5, 0, 0]); for (const [a, b, r] of [[-0.6, -0.3, 0.62], [0.5, -0.5, 0.55], [0.1, 0.3, 0.6]]) { put(root, ball(r, 8, 6), cream, [a, 2.95, b], [0, 0, 0], [1, 0.95, 1]); put(root, can(0.12, 0.24, 0.3, 7), brass, [a, 2.95 + r, b]); } for (let k = 0; k < 9; k++) put(root, can(0.2, 0.2, 0.07, 8), k % 3 ? brass : red, [(k * 0.73) % 2.4 - 1.2, 2.76, -1.1 + ((k * 0.31) % 0.4)], [k, 0, k * 0.4]);
  } else {
    put(root, can(0.85, 1.15, 1.7, 12), iron, [0, 0.8, 0]); put(root, can(0.95, 0.95, 0.2, 12), brass, [0, 1.6, 0]); put(root, can(2.05, 0.85, 1.5, 12), red, [0, 2.4, 0]); put(root, can(1.2, 2.05, 0.8, 12), red, [0, 3.55, 0]); put(root, can(2.12, 2.12, 0.22, 12), brass, [0, 3.15, 0]); put(root, can(1.1, 1.1, 0.12, 12), dark, [0, 3.98, 0]);
  }
  fuse(root, true);
  return { root };
}
/** A rider with somebody else's hat. */
export function thief(hat: THREE.Object3D, beam: THREE.Object3D) {
  const root = new THREE.Group(), g = new THREE.Group(), coat = cel(0x6a4a8a), trim = cel(H.yellow), skin = cel(0xd09a78), dark = cel(0x2c2436), sack = cel(0xe4d2a4), red = cel(H.crimson);
  put(g, new THREE.ConeGeometry(0.52, 1.05, 7), coat, [0, 0.8, 0]); put(g, can(0.44, 0.52, 0.12, 7), trim, [0, 0.42, 0]); put(g, ball(0.3, 9, 7), skin, [0, 1.34, 0]); put(g, new THREE.ConeGeometry(0.33, 0.42, 4), red, [0, 1.16, 0.1], [PI, 0, 0]); for (const s of [-1, 1]) { put(g, ball(0.055, 6, 4), dark, [s * 0.11, 1.42, 0.26]); put(g, can(0.09, 0.1, 0.4, 6), dark, [0.02, 0.18, s * 0.26]); put(g, box(0.18, 0.12, 0.34), dark, [0.02, 0.03, s * 0.26 + 0.05]); put(g, can(0.08, 0.1, 0.55, 6), coat, [s * 0.46, 0.95, 0], [0, 0, s]); }
  put(g, ball(0.44, 8, 6), sack, [-0.3, 0.98, -0.42], [0, 0, 0], [0.9, 1.1, 0.9]); put(g, can(0.09, 0.2, 0.24, 6), sack, [-0.2, 1.5, -0.3], [0.4, 0, -0.3]); put(g, can(0.2, 0.2, 0.03, 8).rotateX(E), trim, [-0.34, 1, -0.84]); fuse(g, true);
  hat.position.y = 1.52; hat.scale.setScalar(0.85); g.add(hat); root.add(beam, g);
  return { root, sync: (p: Prop, t: number) => { g.rotation.z = Math.sin(t * 5) * 0.1; g.rotation.x = p.a ? 0.35 + Math.sin(t * 14) * 0.08 : 0.12; hat.rotation.y = t * 0.6; } };
}
