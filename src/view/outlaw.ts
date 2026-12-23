import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet } from './crag';
import { bill, canvas, cel, fuse } from './paint';
import { H, winged } from './sunport';

type V3 = [number, number, number];
const PI = Math.PI, E = PI / 2;
/** Anything this close to the lens would only be in the way. */
const near = <T extends THREE.Material>(m: T) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vViewPosition.z < 3.6) discard;'); }; m.customProgramCacheKey = () => 'near'; return m; };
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

/** It ran the timetable for forty years and then one day it just kept going. Built round the middle of the loop, over the solid cars. */
export function outlaw() {
  const root = new THREE.Group(), { iron, dark, red, cream, brass, steel, bone } = paints();
  const glow = new THREE.MeshBasicMaterial({ color: 0xffdc6a }), fire = new THREE.MeshBasicMaterial({ color: 0xff7a2a }), paper = near(cel(0xffffff, { map: wanted() }));
  // +x is the way it's going, -z faces the middle.
  const at = (a: number, r: number, y: number) => { const g = new THREE.Group(); g.position.set(Math.sin(a) * r, y, Math.cos(a) * r); g.rotation.y = a; root.add(g); return g; };
  const still: THREE.Group[] = [], fix = (a: number, r: number, y: number) => { const g = at(a, r, y); still.push(g); return g; };

  // ── Running gear: a rod down every car that goes round with the wheels ──
  const wheels: THREE.Object3D[] = [], rods: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const big = i === 4;
    for (const d of [-0.2, 0, 0.2]) {
      const w = at(i * 0.7 + d, 22.32, -1.15), o = new THREE.Group(); w.add(o); wheels.push(o);
      put(o, can(big ? 1.22 : 1, big ? 1.22 : 1, 0.2, 14).rotateX(E), big ? red : dark); put(o, can(big ? 1.3 : 1.07, big ? 1.3 : 1.07, 0.1, 14).rotateX(E), steel, [0, 0, 0.09]);
      for (let k = 0; k < 3; k++) put(o, box(0.15, big ? 2.1 : 1.7, 0.1), big ? cream : steel, [0, 0, -0.1], [0, 0, (k * PI) / 3]); put(o, can(0.26, 0.26, 0.2, 8).rotateX(E), brass, [0, 0, -0.12]); fuse(o);
      if (d < 0.2) { const r = at(i * 0.7 + d + 0.1, 22.12, -1.15), q = new THREE.Group(); r.add(q); rods.push(q); put(q, box(4.75, 0.24, 0.12), big ? brass : steel); }
    }
    // Rivet straps top and bottom, handrails, and somebody's opinion of it pasted at either end.
    const n = 7, roof = big ? 6 : 7.5;
    for (let k = 0; k < n; k++) { const g = fix(i * 0.7 - 0.257 + (k * 0.514) / (n - 1), 22.36, 0); put(g, box(1.98, 0.14, 0.1), brass, [0, 0.86, 0]); put(g, box(1.98, 0.2, 0.14), red, [0, roof - 0.12, 0]); }
    if (!big) for (const s of [-1, 1]) { const g = fix(i * 0.7 + s * 0.235, 22.33, 2.5); put(g, new THREE.PlaneGeometry(1.05, 1.45).rotateY(PI), paper, [0, 0, 0], [0, 0, s * 0.07 + i * 0.04]); }
    // Steam pipes over the couplings.
    if (i < 4) { const g = fix(i * 0.7 + 0.35, 23.2, 1.2); put(g, new THREE.TorusGeometry(0.75, 0.12, 5, 10, PI).rotateZ(PI), dark); put(g, new THREE.TorusGeometry(0.75, 0.12, 5, 10, PI).rotateZ(PI), dark, [0, 0.7, 0.4]); }
  }
  // The back end: a way through, two red lamps, and the first poster anybody put up.
  { const g = fix(-0.3, 24.9, 0); put(g, box(0.14, 5.2, 1.9), dark, [-0.08, 2.6, 0]); put(g, box(0.2, 4.4, 1.4), red, [-0.14, 2.3, 0]); put(g, box(0.24, 1, 0.9), glow, [-0.16, 3.4, 0]); for (const z of [-1.8, 1.8]) { put(g, drum(0.42, 0.42, 0.3, 10), dark, [-0.16, 1.4, z]); put(g, drum(0.3, 0.3, 0.36, 10), fire, [-0.18, 1.4, z]); put(g, box(0.12, 0.16, 1.1), brass, [-0.3, 0.6, z]); put(g, box(0.12, 3.2, 0.12), brass, [-0.3, 2.2, z * 0.62]); } put(g, new THREE.PlaneGeometry(1.3, 1.8).rotateY(-E), paper, [-0.1, 4, 1.75], [0.06, 0, 0]); put(g, box(0.3, 0.3, 5), brass, [-0.1, 7.2, 0]); }
  // The engine's cylinder, where the rods come from.
  { const g = fix(4 * 0.7 + 0.285, 22.3, -0.95); put(g, drum(0.62, 0.62, 1.5, 10), cream); for (const x of [-0.8, 0.8]) put(g, drum(0.7, 0.7, 0.16, 10), brass, [x, 0, 0]); }

  // ── The face ──
  const f = fix(4 * 0.7 + 0.3, 24.9, 0);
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
  { const g = fix(4 * 0.7 + 0.2, 25, 6); for (const z of [-0.6, 0.6]) put(g, box(0.16, 1.3, 0.16), dark, [0, 0.6, z]); put(g, box(0.2, 0.16, 1.4), dark, [0, 1.3, 0]); put(g, can(0.2, 0.55, 0.8, 9), brass, [0, 0.8, 0]); }
  { const g = fix(4 * 0.7 - 0.16, 25.4, 6); put(g, ball(1, 10, 5), brass, [0, 0, 0], [0, 0, 0], [1, 0.9, 1]); }
  fuse(root, false, [cloth, ...eyes, ...tails]);

  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xf8e4cc }), 12), soot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xff9a3c }), 14);
  const cash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshBasicMaterial({ map: bill(), side: THREE.DoubleSide }), 26);
  for (const m of [smoke, soot, cash]) { m.frustumCulled = false; root.add(m); }
  const D = new THREE.Object3D(); let spin = 0;
  const set = (m: THREE.InstancedMesh, i: number, a: number, r: number, y: number, s: number, rot = 0) => { D.position.set(Math.sin(a) * r, y, Math.cos(a) * r); D.rotation.set(rot, a + rot, rot * 0.7); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); };
  return { root, sync: (p: Prop, t: number) => {
    const turned = Math.atan2(Math.sin(p.yaw - p.prevYaw), Math.cos(p.yaw - p.prevYaw)), hurt = p.a > 0; spin += turned * 24;
    for (const w of wheels) w.rotation.z = -spin * 0.8;
    for (const r of rods) r.position.set(Math.cos(-spin * 0.8) * 0.5, Math.sin(-spin * 0.8) * 0.5, 0);
    for (let i = 0; i < 12; i++) { const k = (t * 0.5 + i / 12) % 1; set(smoke, i, 2.8 - k * 0.85, 24.9 + Math.sin(i * 5) * k, 9.6 + k * 5, (0.55 + k * 1.7) * Math.min(1, (1 - k) * 2.4), i); }
    for (let i = 0; i < 14; i++) { const k = (t * 1.1 + i / 14) % 1; set(soot, i, 4 * 0.7 + 0.4 - k * 0.24, 24.9 + Math.sin(i * 9) * 2.3, 1.2 + k * 2 + Math.sin(i * 3) * 0.6, (hurt ? 0.3 : 0.13) * (1 - k), i + t * 6); }
    // Somebody else's money, all the way back down the line. Once the safe has gone there's no more of it.
    for (let i = 0; i < 26; i++) { const k = (t * 0.3 + i / 26) % 1; set(cash, i, 0.7 - 0.05 - k * 1.05, 25 + Math.sin(i * 7) * (0.6 + k * 1.6), 8.6 + Math.sin(k * PI) * 1.4 + Math.sin(i * 3 + t * 3) * 0.3, p.b > 1 ? 0 : Math.min(1, k * 8, (1 - k) * 5), i + t * 4); }
    for (const m of [smoke, soot, cash]) m.instanceMatrix.needsUpdate = true;
    glow.color.setHex(hurt ? (Math.sin(t * 22) > 0 ? 0xfff2c0 : 0x8a4a2a) : p.b > 1 ? 0xff9a3c : 0xffdc6a); fire.color.setHex(Math.sin(t * 13) > 0 ? 0xff7a2a : 0xff9a3a);
    eyes.forEach((q, i) => { q.rotation.x = hurt ? Math.sin(t * 9 + i * 2) * 0.5 : 0; }); cloth.rotation.z = 0.05 + Math.sin(t * 7) * 0.05; tails.forEach((q, i) => { q.rotation.y = Math.sin(t * 11 + i * 1.6) * 0.3; q.rotation.z = Math.sin(t * 8 + i) * 0.2 - 0.1 + i * 0.3; });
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
/** Five barrels, one over the other. They go red before they go off. */
export function guns() {
  const root = new THREE.Group(), m = cel(0x5a5870, { emissive: 0xff3a14, emissiveIntensity: 0 }), dark = cel(0x2a2438), brass = cel(0xe0a03c);
  put(root, box(0.9, 5.9, 0.12), dark, [0, 3, 0]); for (const y of [0.6, 1.8, 3, 4.2, 5.4]) { put(root, can(0.26, 0.32, 0.55, 9).rotateX(E), m, [0, y, 0.16]); put(root, new THREE.TorusGeometry(0.36, 0.07, 4, 12), brass, [0, y, 0.09]); } fuse(root, true);
  return { root, sync: (p: Prop, t: number) => { m.emissiveIntensity = Math.min(1, p.a) * (1.5 + Math.sin(t * 40) * 0.4); } };
}
/** A lock you can see from anywhere: a railway lamp, amber until you've run past it. */
export function lamp() {
  const root = new THREE.Group(), m = new THREE.MeshBasicMaterial(), halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), dark = cel(0x2a2438), brass = cel(0xffd070);
  put(root, can(1.12, 1.12, 0.1, 14).rotateX(E), dark); put(root, new THREE.TorusGeometry(0.94, 0.1, 5, 16), brass, [0, 0, 0.06]); put(root, can(0.74, 0.8, 0.18, 14).rotateX(E), m, [0, 0, 0.06]); const h = put(root, new THREE.RingGeometry(0.8, 1.5, 20), halo, [0, 0, 0.12]); h.castShadow = false;
  return { root, sync: (p: Prop, t: number) => { const k = 0.5 + 0.5 * Math.sin(t * 7); m.color.setHex(p.a ? 0x4ae0b0 : k > 0.5 ? 0xffe070 : 0xffb828); halo.color.setHex(p.a ? 0x1a7a5a : 0xb06a10); halo.opacity = p.a ? 0.35 : 0.3 + k * 0.5; } };
}
/** A rider with somebody else's hat. */
export function thief(hat: THREE.Object3D, beam: THREE.Object3D) {
  const root = new THREE.Group(), g = new THREE.Group(), coat = cel(0x6a4a8a), trim = cel(H.yellow), skin = cel(0xd09a78), dark = cel(0x2c2436), sack = cel(0xe4d2a4), red = cel(H.crimson);
  put(g, new THREE.ConeGeometry(0.52, 1.05, 7), coat, [0, 0.8, 0]); put(g, can(0.44, 0.52, 0.12, 7), trim, [0, 0.42, 0]); put(g, ball(0.3, 9, 7), skin, [0, 1.34, 0]); put(g, new THREE.ConeGeometry(0.33, 0.42, 4), red, [0, 1.16, 0.1], [PI, 0, 0]); for (const s of [-1, 1]) { put(g, ball(0.055, 6, 4), dark, [s * 0.11, 1.42, 0.26]); put(g, can(0.09, 0.1, 0.4, 6), dark, [0.02, 0.18, s * 0.26]); put(g, box(0.18, 0.12, 0.34), dark, [0.02, 0.03, s * 0.26 + 0.05]); put(g, can(0.08, 0.1, 0.55, 6), coat, [s * 0.46, 0.95, 0], [0, 0, s]); }
  put(g, ball(0.44, 8, 6), sack, [-0.3, 0.98, -0.42], [0, 0, 0], [0.9, 1.1, 0.9]); put(g, can(0.09, 0.2, 0.24, 6), sack, [-0.2, 1.5, -0.3], [0.4, 0, -0.3]); put(g, can(0.2, 0.2, 0.03, 8).rotateX(E), trim, [-0.34, 1, -0.84]); fuse(g, true);
  hat.position.y = 1.52; hat.scale.setScalar(0.85); g.add(hat); root.add(beam, g);
  return { root, sync: (p: Prop, t: number) => { g.rotation.z = Math.sin(t * 5) * 0.1; g.rotation.x = p.a ? 0.35 + Math.sin(t * 14) * 0.08 : 0.12; hat.rotation.y = t * 0.6; } };
}
