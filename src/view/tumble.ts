import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet } from '../sim/hubs/crag';
import { canvas, cel, fuse, blot } from './paint';

type V3 = [number, number, number];
interface Drawn { root: THREE.Object3D; sync?: (p: Prop, t: number, dt: number, cam: THREE.Camera) => void }
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const INK = 0x2a1c30, CREAM = 0xfff0d2, RED = 0xe2402c, GOLD = 0xffc53a, WOOD = 0xb07a48;

/** Which buttons the picture boards show. Set by whoever reads the controls. */
export const prompts = { device: 'keyboard' as 'keyboard' | 'gamepad' | 'touch', turn: 0 };
/** What each button is called. `turn` goes up when these change, and the boards repaint. */
export const NAMES = {
  keyboard: { jump: 'Space', crouch: 'Shift', dive: 'E', lasso: 'F', roll: '' },
  gamepad: { jump: 'A', crouch: 'LT', dive: 'X', lasso: 'Y', roll: '' },
  touch: { jump: 'Jump', crouch: '', dive: 'Dive', lasso: 'Lasso', roll: 'Roll' },
};

const chequer = (nx: number, ny: number, dark = '#2a1c30') => canvas(nx * 16, ny * 16, (x) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { x.fillStyle = (i + j) % 2 ? dark : '#fff0d2'; x.fillRect(i * 16, j * 16, 16, 16); } }, true);

// ── Pictures for the boards: him, small, doing the thing ──
type X = CanvasRenderingContext2D;
const dot = (x: X, a: number, b: number, r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const line = (x: X, w: number, c: string, ...p: number[]) => { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); for (let i = 0; i < p.length; i += 2) x[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); x.stroke(); };
/** Hat, mask, poncho. Drawn standing on 0, 0 and about 100 tall. */
function him(x: X, a: number, b: number, turn = 0, squash = 1, reach = false) {
  x.save(); x.translate(a, b); x.rotate(turn); x.scale(1.4 / Math.sqrt(squash), 1.4 * squash);
  dot(x, -10, -5, 7, '#2a1c30'); dot(x, 10, -5, 7, '#2a1c30');
  x.fillStyle = '#c8442e'; x.beginPath(); x.moveTo(0, -62); x.lineTo(26, -20); x.lineTo(-26, -20); x.closePath(); x.fill(); line(x, 5, '#ffd070', -20, -30, 20, -30);
  if (reach) { line(x, 7, '#c8442e', 8, -48, 34, -84); dot(x, 35, -86, 7, '#e8a878'); }
  dot(x, 0, -68, 16, '#e8a878'); x.fillStyle = '#2a1c30'; x.fillRect(-15, -72, 30, 8);
  x.fillStyle = '#6a3a28'; x.beginPath(); x.ellipse(0, -80, 32, 6, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(-16, -102, 32, 24, 8); x.fill();
  x.restore();
}
function weed(x: X, a: number, b: number, r: number) { x.lineWidth = 5; for (let i = 0; i < 7; i++) { x.strokeStyle = i % 2 ? '#a8713c' : '#c89050'; x.beginPath(); x.ellipse(a, b, r, r * (0.3 + (i % 3) * 0.3), i * 0.9, 0, 7); x.stroke(); } for (let i = 0; i < 3; i++) line(x, 5, '#2a1c30aa', a - r - 14 - i * 6, b - r * 0.5 + i * r * 0.5, a - r - 46 + i * 5, b - r * 0.5 + i * r * 0.5); }
function key(x: X, a: number, b: number, s: string) {
  if (!s) return; let z = 48; x.font = `700 ${z}px system-ui, sans-serif`; z *= Math.min(1, 116 / x.measureText(s).width); x.font = `700 ${z}px system-ui, sans-serif`; const w = Math.max(76, x.measureText(s).width + 38);
  x.fillStyle = '#2a1c30'; x.beginPath(); x.roundRect(a - w / 2, b - 34, w, 78, 16); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(a - w / 2 + 4, b - 32, w - 8, 64, 12); x.fill();
  x.fillStyle = '#2a1c30'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, a, b + 2);
}
const arrow = (x: X, a: number, b: number) => { line(x, 9, '#2a1c30', a - 16, b, a + 14, b); line(x, 9, '#2a1c30', a, b - 14, a + 16, b, a, b + 14); };
function lesson(x: X, n: number, d: keyof typeof NAMES) {
  const K = NAMES[d];
  x.fillStyle = '#fbe6bd'; x.fillRect(0, 0, 768, 384); x.fillStyle = '#e9b98a'; x.fillRect(0, 262, 768, 8);
  if (n === 0) {
    // Crouch, dive, and you're a tumbleweed, under a door.
    if (d === 'touch') { him(x, 170, 262); key(x, 170, 326, K.roll); } else { him(x, 112, 262, 0, 0.66); key(x, 112, 326, K.crouch); line(x, 9, '#2a1c30', 192, 326, 222, 326); line(x, 9, '#2a1c30', 207, 311, 207, 341); him(x, 268, 250, 1.2); key(x, 290, 326, K.dive); }
    arrow(x, 388, 180); weed(x, 536, 196, 62); x.fillStyle = '#7a4a30'; x.fillRect(646, 60, 20, 204); x.fillRect(640, 52, 110, 22); x.fillStyle = '#d2402c'; x.fillRect(650, 74, 14, 104); line(x, 8, '#2a1c30', 700, 96, 700, 150); line(x, 8, '#2a1c30', 686, 136, 700, 152, 714, 136);
  } else if (n === 4) {
    // The same to start, and again to go faster.
    if (d === 'touch') { him(x, 130, 262, 0, 0.66); key(x, 130, 326, K.roll); } else { him(x, 92, 262, 0, 0.66); key(x, 92, 326, K.crouch); line(x, 9, '#2a1c30', 172, 326, 202, 326); line(x, 9, '#2a1c30', 187, 311, 187, 341); him(x, 236, 250, 1.2, 0.78); key(x, 258, 326, K.dive); }
    arrow(x, 362, 200); weed(x, 456, 204, 50); arrow(x, 548, 200); weed(x, 678, 196, 62); for (let i = 0; i < 3; i++) line(x, 8, '#d2402c', 572 - i * 4, 226 + i * 16 - 60, 604 - i * 4, 226 + i * 16 - 60); key(x, 640, 326, d === 'touch' ? K.roll : K.dive);
  } else if (n === 1) {
    him(x, 110, 262); arrow(x, 196, 200); key(x, 110, 326, K.jump);
    line(x, 6, '#c89050', 420, 50, 316, 134); x.lineWidth = 11; x.strokeStyle = '#e8a020'; x.beginPath(); x.arc(424, 42, 22, 0, 7); x.stroke(); him(x, 282, 218, 0.3, 1, true); key(x, 300, 326, K.lasso);
    x.setLineDash([12, 12]); x.lineWidth = 7; x.strokeStyle = '#2a1c30'; x.beginPath(); x.arc(424, 42, 184, 2.1, 0.72, true); x.stroke(); x.setLineDash([]); him(x, 640, 200, -0.2); key(x, 600, 326, K.jump); arrow(x, 700, 130);
  } else if (n === 3) {
    // Run it down, then dive on it.
    const hare = (a: number, b: number, k = 1) => { x.save(); x.translate(a, b); x.scale(k, k); x.fillStyle = '#d9a873'; x.beginPath(); x.ellipse(0, -26, 40, 24, -0.1, 0, 7); x.fill(); dot(x, 38, -50, 19, '#d9a873'); dot(x, -40, -34, 11, '#fff0d4'); dot(x, 44, -54, 4, '#2a1c30'); line(x, 7, '#a07040', 32, -66, 24, -104, 8, -120); line(x, 7, '#a07040', 25, -96, 44, -116); line(x, 7, '#a07040', 42, -68, 52, -100, 70, -112); line(x, 9, '#d9a873', -20, -8, -30, 0); line(x, 9, '#d9a873', 20, -8, 28, 0); x.restore(); };
    him(x, 120, 262, 0.18); for (let i = 0; i < 3; i++) line(x, 5, '#2a1c30aa', 40 - i * 4, 180 + i * 26, 74, 180 + i * 26); arrow(x, 214, 196); him(x, 330, 214, 1.35); key(x, 330, 326, K.dive);
    x.setLineDash([12, 12]); x.lineWidth = 7; x.strokeStyle = '#2a1c30'; x.beginPath(); x.moveTo(470, 168); x.quadraticCurveTo(530, 168, 560, 206); x.stroke(); x.setLineDash([]); hare(630, 262, 1.25);
  } else {
    him(x, 90, 262); arrow(x, 178, 200); him(x, 276, 196); key(x, 276, 326, K.jump); arrow(x, 366, 140); him(x, 442, 190, 1.35); key(x, 470, 326, K.dive); arrow(x, 590, 170);
    for (const y of [70, 116, 162, 208]) { x.save(); x.translate(680, y + 18); x.rotate((y % 3 - 1) * 0.08); x.fillStyle = '#8a5a38'; x.fillRect(-56, -17, 112, 34); x.strokeStyle = '#2a1c30'; x.lineWidth = 5; x.strokeRect(-56, -17, 112, 34); x.restore(); } line(x, 8, '#2a1c30', 676, 78, 692, 118, 670, 152, 690, 206, 674, 238);
  }
}

/** Races, crates and the picture boards. */
export const TUMBLE: Record<string, (q: Prop) => Drawn> = {
  /** Stand on it. An arrow hangs over it until you do. */
  bigred(q) {
    const root = new THREE.Group(), s = q.size, dome = put(root, new THREE.SphereGeometry(0.95 * s, 20, 10, 0, 7, 0, Math.PI / 2).scale(1, 0.42, 1), cel(RED, { emissive: 0xff2010, emissiveIntensity: 0.35 }));
    put(root, C(1.18 * s, 1.3 * s, 0.14, 24), cel(INK), [0, 0.07, 0]); put(root, new THREE.TorusGeometry(1.08 * s, 0.09, 6, 28).rotateX(Math.PI / 2), cel(GOLD), [0, 0.14, 0]);
    const v = new THREE.Shape(); v.moveTo(0, -0.7); v.lineTo(0.7, 0.1); v.lineTo(0.28, 0.1); v.lineTo(0.28, 0.8); v.lineTo(-0.28, 0.8); v.lineTo(-0.28, 0.1); v.lineTo(-0.7, 0.1);
    const g = new THREE.ExtrudeGeometry(v, { depth: 0.22, bevelEnabled: false }).translate(0, 0, -0.11), a = put(root, g, cel(GOLD, { emissive: 0xff9000, emissiveIntensity: 0.55 }));
    return { root, sync: (p, t) => { dome.position.y = 0.12 - p.a * 0.24; a.visible = p.a < 0.5; a.position.y = 3 + Math.sin(t * 5) * 0.28; a.rotation.y = t * 1.6; } };
  },
  startgate(q) {
    const root = new THREE.Group(), w = q.size + 0.9, post = cel(WOOD), dark = cel(INK), still = new THREE.Group(); root.add(still);
    for (const s of [-1, 1]) { put(still, B(0.5, 6.4, 0.5), post, [s * w, 3.2, 0]); put(still, B(0.8, 0.5, 0.8), dark, [s * w, 0.25, 0]); }
    put(still, B(w * 2 + 1.4, 1.3, 0.3), new THREE.MeshToonMaterial({ map: chequer(18, 2, q.pos.y < -10 ? "#10252b" : undefined) }), [0, 5.9, 0]); put(still, B(w * 2 + 1.6, 0.2, 0.44), post, [0, 6.62, 0]); put(still, B(3.9, 1.3, 0.5), dark, [0, 4.6, -0.1]); fuse(still);
    const lamps = [-1.2, 0, 1.2].map((x) => put(root, new THREE.SphereGeometry(0.46, 14, 10), new THREE.MeshBasicMaterial({ color: 0x4a2a30 }), [-x, 4.6, -0.36]));
    const arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * w, 1.25, 0); root.add(g); for (let i = 0; i < 5; i++) put(g, B(w / 5, 0.36, 0.2), cel(i % 2 ? CREAM : RED), [-s * (i + 0.5) * (w / 5), 0, 0]); fuse(g); return { g, s }; });
    return { root, sync: (p) => { lamps.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.setHex(p.b >= 4 ? 0x5aff8a : i < p.b ? 0xff3a20 : 0x4a2a30)); arms.forEach(({ g, s }) => { g.rotation.z = -s * p.a * 1.45; }); } };
  },
  /** A finger post by the start: rope that way, rolling that way. */
  way() {
    const root = new THREE.Group(), wood = cel(WOOD), dark = cel(0x7c5230); put(root, B(0.24, 3.5, 0.24), dark, [0, 1.75, 0]);
    for (const s of [-1, 1]) {
      const v = new THREE.Shape(); v.moveTo(0.1, -0.42); v.lineTo(1.7, -0.42); v.lineTo(2.2, 0); v.lineTo(1.7, 0.42); v.lineTo(0.1, 0.42);
      const y = s < 0 ? 3 : 2.05, g = new THREE.Group(); g.position.set(0, y, 0.16); root.add(g); const m = put(g, new THREE.ExtrudeGeometry(v, { depth: 0.12, bevelEnabled: false }), wood); if (s < 0) { m.scale.x = -1; (m.material as THREE.Material).side = THREE.DoubleSide; }
      const art = canvas(128, 128, (x) => { x.clearRect(0, 0, 128, 128); if (s > 0) { x.fillStyle = '#fbe6bd'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); weed(x, 64, 64, 42); } else { x.lineCap = 'round'; x.strokeStyle = '#fbe6bd'; x.lineWidth = 13; x.beginPath(); x.ellipse(50, 40, 42, 22, -0.15, 0, 7); x.stroke(); x.beginPath(); x.moveTo(84, 54); x.bezierCurveTo(124, 72, 34, 76, 62, 98); x.quadraticCurveTo(76, 110, 108, 100); x.stroke(); } });
      put(g, new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: art, transparent: true, depthWrite: false }), [s * 0.95, 0, 0.13]).castShadow = false;
    }
    return { root, sync: () => {} };
  },
  finish(q) {
    const root = new THREE.Group(), w = q.size + 0.9, post = cel(WOOD), still = new THREE.Group(), tex = chequer(18, 2, q.pos.y < -10 ? "#10252b" : undefined); root.add(still);
    for (const s of [-1, 1]) { put(still, B(0.5, 6.8, 0.5), post, [s * w, 3.4, 0]); put(still, new THREE.SphereGeometry(0.4, 10, 8), cel(GOLD), [s * w, 7.1, 0]); }
    put(still, B(w * 2 + 1, 1.7, 0.3), new THREE.MeshToonMaterial({ map: tex }), [0, 6, 0]); const strip = put(still, B(q.size * 2, 0.06, 1.8), new THREE.MeshToonMaterial({ map: tex }), [0, 0.03, 0]); strip.castShadow = false; fuse(still);
    const flags = new THREE.Group(); root.add(flags); for (let i = 0; i < 11; i++) put(flags, new THREE.ConeGeometry(0.26, 0.7, 3).rotateX(Math.PI), cel([RED, GOLD, 0x3f9a9c][i % 3]), [(i - 5) * (w / 5.4), 4.75 + ((i - 5) / 5) ** 2 * 0.35, 0]); fuse(flags);
    return { root, sync: (_, t) => { flags.rotation.x = Math.sin(t * 2.6) * 0.16; } };
  },
  /** Arrows painted down a road, lit in turn. */
  chevrons(q) {
    const root = new THREE.Group(), s = new THREE.Shape(), n = q.path!.length / 2; s.moveTo(-1.5, -0.8); s.lineTo(0, 0.35); s.lineTo(1.5, -0.8); s.lineTo(1.5, 0); s.lineTo(0, 1.15); s.lineTo(-1.5, 0);
    const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), n), D = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = q.path![i * 2], b = q.path![i * 2 + 1]; D.position.copy(a).lerp(b, 0.5); D.lookAt(b); D.position.y += 0.04; D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, c.setHex(0xffe08a)); }
    m.frustumCulled = false; root.add(m);
    return { root, sync: (_, t) => { for (let i = 0; i < n; i++) { const k = Math.max(0, Math.sin(t * 5 - i * 0.8)); m.setColorAt(i, c.setRGB(1, 0.62 + k * 0.35, 0.2 + k * 0.6)); } m.instanceColor!.needsUpdate = true; } };
  },
  /** Yellow and black across the road: jump now. */
  hazard(q) {
    const root = new THREE.Group(), w = q.size - 0.1, N = 10, pts = q.path!, pos: number[] = [], col: number[] = [], c = pts[0].y < -15 ? [[0.62, 0.36, 0.06], [0.01, 0.03, 0.04]] : [[1, 0.78, 0.12], [0.1, 0.06, 0.12]];
    const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); return [-(b.z - a.z) / l, (b.x - a.x) / l]; });
    const at = (i: number, f: number) => { const p = pts[i], s = side[i]; return [p.x + s[0] * f * w, p.y + 0.07, p.z + s[1] * f * w]; };
    for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < N; j++) { const f = (j / N) * 2 - 1, g = ((j + 1) / N) * 2 - 1, A = at(i, f), B1 = at(i, g), C = at(i + 1, f), D = at(i + 1, g); pos.push(...A, ...B1, ...C, ...B1, ...D, ...C); for (let k = 0; k < 6; k++) col.push(...c[(i + j) % 2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); m.frustumCulled = false; root.add(m);
    return { root, sync: () => {} };
  },
  /** The one to beat. A ball of twigs with a neckerchief and an attitude. */
  tumbler() {
    const root = new THREE.Group(), lift = new THREE.Group(), ball = new THREE.Group(), face = new THREE.Group(); root.add(lift); lift.position.y = 0.95; lift.add(ball, face);
    for (let i = 0; i < 15; i++) put(ball, new THREE.TorusGeometry(0.78 + (i % 4) * 0.05, 0.035, 5, 22), cel([0x9a6a34, 0xc08a48, 0x7c5230][i % 3]), [Math.sin(i * 3) * 0.06, Math.cos(i * 5) * 0.06, Math.sin(i * 7) * 0.06], [i * 1.9, i * 2.7, i * 0.8]);
    put(ball, facet(new THREE.IcosahedronGeometry(0.66, 1)), cel(0x5e3c26)); fuse(ball);
    const white = cel(0xffffff), ink = cel(INK), lids: THREE.Object3D[] = [];
    for (const s of [-1, 1]) { put(face, new THREE.SphereGeometry(0.25, 12, 10), white, [s * 0.29, 0.2, 0.74]); put(face, new THREE.SphereGeometry(0.11, 8, 8), ink, [s * 0.25, 0.18, 0.94]); lids.push(put(face, B(0.5, 0.13, 0.2), ink, [s * 0.31, 0.46, 0.86], [0, 0, s * 0.38])); }
    put(face, new THREE.ConeGeometry(0.52, 0.62, 3).rotateZ(Math.PI).scale(1, 1, 0.32), cel(RED), [0, -0.34, 0.86], [-0.3, 0, 0]); put(face, B(0.98, 0.16, 0.2), cel(RED), [0, -0.08, 0.86]);
    let was = 0, spin = 0;
    return { root, sync: (p, t, dt) => { const d = p.a - was; was = p.a; spin += Math.abs(d) < 5 ? d / 0.85 : 0; if (p.b === 1) spin += dt * 16; ball.rotation.x = spin; face.position.y = Math.sin(t * 9) * 0.03; face.rotation.z = p.b === 2 ? Math.sin(t * 10) * 0.16 : 0; lids.forEach((l, i) => { l.position.y = p.b === 2 ? 0.56 : 0.46; l.rotation.z = (i ? 1 : -1) * (p.b === 2 ? -0.2 : 0.38); }); } };
  },
  /** A crate. A cracked one has come apart at the seams, lets light out, and won't take a stamping. */
  crate(q) {
    const root = new THREE.Group(), s = q.size, g = new THREE.Group(), bad = q.b === 1, edge = cel(bad ? 0x9a6238 : 0xc08a4c), planks = (dark: boolean) => new THREE.MeshToonMaterial({ map: canvas(256, 256, (x) => {
      x.fillStyle = dark ? '#b07040' : '#d09a58'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#0000000e' : '#ffffff12'; x.fillRect(0, i * 51, 256, 51); line(x, 5, '#5a3420', 0, i * 51, 256, i * 51); }
      for (let i = 0; i < 5; i++) for (const u of [44, 212]) { x.fillStyle = '#5a3420'; x.beginPath(); x.arc(u, i * 51 + 26, 4, 0, 7); x.fill(); }
      if (dark) line(x, 22, '#8a5630', 10, 246, 246, 10);
      if (dark) { // Split from corner to corner, with bits missing and something bright inside.
        for (const [w, c] of [[22, '#2a1420'], [9, '#ffcf4a']] as const) { line(x, w, c, 128, 128, 96, 92, 108, 60, 60, 30, 48, 0); line(x, w, c, 128, 128, 170, 104, 186, 58, 232, 44, 256, 20); line(x, w, c, 128, 128, 118, 172, 142, 206, 128, 256); line(x, w, c, 128, 128, 66, 146, 34, 128, 0, 150); line(x, w, c, 170, 104, 214, 128, 256, 120); }
        x.fillStyle = '#2a1420'; x.beginPath(); x.moveTo(104, 96); x.lineTo(152, 104); x.lineTo(168, 142); x.lineTo(126, 162); x.lineTo(92, 134); x.closePath(); x.fill(); x.fillStyle = '#ffcf4a'; x.beginPath(); x.moveTo(114, 108); x.lineTo(146, 113); x.lineTo(156, 138); x.lineTo(126, 150); x.lineTo(104, 131); x.closePath(); x.fill(); } }) });
    root.add(g); const skin = planks(bad), k = s * 0.94; put(g, B(k, k, k), skin, [0, s / 2, 0]);
    const e = s * 0.13, h = s / 2 - e / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) {
      if (!bad || a + b !== 2) put(g, B(e, s, e), edge, [a * h, s / 2, b * h], bad && a - b > 0 ? [0.06, 0, 0.05] : [0, 0, 0]);
      for (const y of [0, 1]) { if (bad && y && a === 1) continue; put(g, B(s, e, e), edge, [0, y ? s - e / 2 : e / 2, a * h * (b === 1 ? 1 : -1)], bad && y ? [0, 0, 0.07 * b] : [0, 0, 0]); put(g, B(e, e, s), edge, [b * h, y ? s - e / 2 : e / 2, 0]); }
    }
    g.add(blot(s, s)); const iron = cel(0x4a3a48), t = s * 0.2; for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 1]) { if (bad && (y || x + z === 2)) continue; const u = s / 2 - t / 2 + 0.02; put(g, B(t, t * 0.9, t), iron, [x * u, y ? s - t * 0.45 + 0.015 : t * 0.45, z * u]); }
    if (!bad) for (let i = 0; i < 4; i++) { const o = new THREE.Group(); o.rotation.y = (i * Math.PI) / 2; put(o, B(s * 1.06, s * 0.12, s * 0.05), edge, [0, s / 2, s * 0.475], [0, 0, 0.785]); g.add(o); }
    fuse(g); if (!bad) return { root };
    const bits = Array.from({ length: 14 }, (_, i) => put(root, B(s * 0.5, s * 0.08, s * 0.16), i % 3 ? edge : skin, [0, 0, 0])); for (const b of bits) b.visible = false;
    return { root, sync: (p, t) => {
      const a = p.a; g.visible = !a; g.rotation.z = Math.sin(t * 27) * 0.012 * Math.max(0, Math.sin(t * 1.7) - 0.6) * 2.5;
      bits.forEach((b, i) => { b.visible = a > 0 && a < 1; const w = i * 2.4, r = 0.6 + a * (3 + (i % 4)); b.position.set(Math.sin(w) * r, Math.max(0.08, s * 0.5 + a * (5 + (i % 3) * 2) - a * a * 13), Math.cos(w) * r); b.rotation.set(a * 9 + i, i, a * 7); });
    } };
  },
  boards() {
    const root = new THREE.Group(), g = new THREE.Group(), w = cel(0x9a6238), pale = cel(0xc08a4c), ink = cel(INK); root.add(g);
    put(g, B(3.4, 2.4, 0.06), cel(0x3a2230), [0, 0, -0.12]); const p = [-0.92, -0.32, 0.28, 0.9].map((y, i) => put(g, B(3.7, 0.5, 0.12), i % 2 ? pale : w, [0, y, 0.06], [0, 0, [0.06, -0.07, 0.03, -0.05][i]]));
    for (const m of p) for (const x of [-1.6, 1.6]) put(g, C(0.06, 0.06, 0.08, 6).rotateX(Math.PI / 2), ink, [x, m.position.y, 0.15]);
    const s = new THREE.Shape(); [[0, 0.9], [0.18, 0.4], [0.7, 0.55], [0.35, 0.1], [0.9, -0.3], [0.25, -0.25], [0.1, -0.9], [-0.2, -0.3], [-0.8, -0.5], [-0.35, 0.02], [-0.75, 0.45], [-0.2, 0.35]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b)); put(g, new THREE.ShapeGeometry(s), ink, [0, 0, 0.17]).castShadow = false; fuse(g);
    const bits = Array.from({ length: 12 }, (_, i) => put(root, B(1.1, 0.4, 0.1), i % 2 ? w : pale)); for (const b of bits) b.visible = false;
    return { root, sync: (q) => { const a = q.a; g.visible = !a; bits.forEach((b, i) => { b.visible = a > 0 && a < 1; b.position.set((i % 4 - 1.5) * (0.9 + a * 2), (i % 3 - 1) * 0.8 + a * 4 - a * a * 12, -a * (3 + i % 5)); b.rotation.set(a * 11 + i, 0, a * 8 + i); }); } };
  },
  /** Planks nailed right across the mouth of a cave, `size` wide. */
  barricade(q) {
    const root = new THREE.Group(), g = new THREE.Group(), w = cel(0x8a5a38), pale = cel(0xb07a48), n = Math.round(q.size / 0.75), bits: THREE.Mesh[] = []; root.add(g);
    for (let i = 0; i < n; i++) put(g, B(0.7, 4.4 - ((i * 7) % 4) * 0.12, 0.16), i % 3 ? w : pale, [(i - (n - 1) / 2) * 0.75, 2.2, 0], [0, 0, ((i * 5) % 3 - 1) * 0.02]);
    for (const [y, r] of [[1, 0.03], [3.3, -0.04]]) put(g, B(q.size, 0.4, 0.2), pale, [0, y, 0.14], [0, 0, r]); fuse(g);
    for (let i = 0; i < 16; i++) { const b = put(root, B(0.6, 1.5, 0.14), i % 3 ? w : pale); b.visible = false; bits.push(b); }
    return { root, sync: (p) => { const a = p.a; g.visible = !a; bits.forEach((b, i) => { b.visible = a > 0 && a < 1; b.position.set((i % 8 - 3.5) * 1.1, 1.2 + Math.floor(i / 8) * 1.8 + a * 4 - a * a * 14, a * (3 + (i * 3) % 5)); b.rotation.set(a * 9 + i, a * 3, a * 6 + i); }); } };
  },
  /** A shop window with a light on behind it. It won't be there long. */
  pane(q) {
    const root = new THREE.Group(), frame = cel(0xe8d8b8), red = cel(0xc8372a), s = q.size, glass = new THREE.MeshBasicMaterial({ map: canvas(256, 180, (x) => {
      const g = x.createRadialGradient(128, 100, 10, 128, 100, 150); g.addColorStop(0, '#ffe39a'); g.addColorStop(1, '#e8892e'); x.fillStyle = g; x.fillRect(0, 0, 256, 180);
      // A hat on a stand, in silhouette. Nothing else on the shelf.
      x.fillStyle = '#5a2a20'; x.beginPath(); x.ellipse(128, 118, 52, 10, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(100, 78, 56, 40, 14); x.fill(); x.fillRect(124, 120, 8, 60); x.fillRect(96, 170, 64, 10);
      line(x, 5, '#fff4d8aa', 20, 80, 90, 10); line(x, 12, '#fff4d855', 26, 110, 122, 14);
      line(x, 3, '#fffaf0', 196, 40, 176, 66, 188, 92, 168, 104); line(x, 3, '#fffaf0', 196, 40, 224, 58, 238, 50); line(x, 3, '#fffaf0', 196, 40, 206, 18, 200, 0); }), transparent: true, opacity: 0.94 }), pane = put(root, new THREE.PlaneGeometry(3.2 * s, 2.3 * s), glass); pane.castShadow = false;
    for (const y of [-1.2, 1.2]) put(root, B(3.6 * s, 0.2, 0.24), frame, [0, y * s, 0.06]); for (const x of [-1.7, 1.7]) put(root, B(0.2, 2.5 * s, 0.24), frame, [x * s, 0, 0.06]);
    put(root, B(4.1 * s, 0.14, 0.5), frame, [0, -1.34 * s, 0.24]); for (let i = 0; i < 6; i++) put(root, B(0.66 * s, 0.1, 1), i % 2 ? frame : red, [(i - 2.5) * 0.66 * s, 1.62 * s, 0.5], [0.45, 0, 0]);
    const bits = Array.from({ length: 22 }, (_, i) => { const t = new THREE.Shape(); t.moveTo(0, 0.34); t.lineTo(0.2 + (i % 3) * 0.08, -0.2); t.lineTo(-0.24, -0.12); const b = put(root, new THREE.ShapeGeometry(t), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe8b0 : 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); b.castShadow = b.visible = false; return b; });
    return { root, sync: (p) => { const a = p.a; pane.visible = !a; bits.forEach((b, i) => { b.visible = a > 0 && a < 1; b.position.set(((i * 0.37) % 1 - 0.5) * 3 * (1 + a), ((i * 0.61) % 1 - 0.5) * 2 + a * 3 - a * a * 9, -a * (4 + i % 6)); b.rotation.set(a * 13 + i, a * 7, a * 9 + i); }); } };
  },
  /** A pinprick of light, looking at you. */
  glint(q) {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xff3a24, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), halo = new THREE.MeshBasicMaterial({ color: 0xff5a30, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const a = put(root, new THREE.CircleGeometry(0.13, 16).rotateX(-Math.PI / 2), m, [0, 0.035, 0]), b = put(root, new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2), halo, [0, 0.03, 0]); a.castShadow = b.castShadow = false; void q;
    return { root, sync: (p, t) => { const k = (t * 0.32) % 1, blink = k > 0.94 ? Math.abs(k - 0.97) / 0.03 : 1; root.visible = p.a < 0.9; m.opacity = 0.95; a.scale.set(1, 1, blink); halo.opacity = (0.2 + Math.sin(t * 2.4) * 0.1) * blink; } };
  },
  /** A board with a picture on it. It says which buttons, for whatever you're holding. */
  teach(q) {
    const root = new THREE.Group(), still = new THREE.Group(), wood = cel(WOOD), dark = cel(0x7c5230), n = q.a; root.add(still);
    // The ones over a stand are high enough to walk under. The other is up on a roof.
    root.scale.setScalar(q.size); const up = n === 2 || n === 3 ? 1.6 : 4.4; for (const s of [-1, 1]) put(still, B(0.24, up + 1.2, 0.24), dark, [s * 1.66, (up + 1.2) / 2, -0.1]); put(still, B(4.9, 2.6, 0.16), wood, [0, up, 0]); put(still, B(5.2, 0.24, 0.34), dark, [0, up + 1.36, 0]);
    // The back: battens, a brace, the gaps between the boards, and a patch where one split.
    for (const y of [-0.85, 0.85]) put(still, B(4.7, 0.2, 0.08), dark, [0, up + y, -0.12]); put(still, B(3.6, 0.16, 0.07), dark, [0, up, -0.12], [0, 0, 0.46]); for (const y of [-0.43, 0, 0.43]) put(still, B(4.86, 0.035, 0.02), cel(0x4a3040), [0, up + y, -0.085]); put(still, B(0.9, 0.5, 0.05), cel(0x8a9088), [1.4, up - 0.3, -0.13], [0, 0, 0.12]); fuse(still);
    const c = canvas(768, 384, (x) => lesson(x, n, prompts.device)), face = put(root, new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: c }), [0, up, 0.1]); face.castShadow = false;
    let shown = prompts.device, turn = prompts.turn;
    return { root, sync: () => { if (shown === prompts.device && turn === prompts.turn) return; shown = prompts.device; turn = prompts.turn; const x = (c.image as HTMLCanvasElement).getContext('2d')!; x.clearRect(0, 0, 768, 384); lesson(x, n, shown); c.needsUpdate = true; } };
  },
};
