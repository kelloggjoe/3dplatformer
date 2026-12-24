import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { canvas, cel, weld, taper } from './paint';

type V3 = [number, number, number];
/** Alex Heffer: dungarees, straw hat, a bucket to sit on, a laptop on his knees, and all the time in the world. */
export function heffer() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 0.62;
  const spots = canvas(128, 128, (x) => { x.fillStyle = '#fbf3e2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#33262c'; for (const [a, b, c, d, r] of [[24, 30, 20, 13, 0.4], [82, 22, 15, 19, 0.2], [60, 74, 22, 14, -0.5], [112, 88, 15, 20, 0.3], [18, 102, 15, 12, 0]]) { x.beginPath(); x.ellipse(a, b, c, d, r, 0, 7); x.fill(); } });
  const hide = cel(0xffffff, { map: spots }), white = cel(0xfbf3e2), black = cel(0x33262c), pink = cel(0xe8a49a), nose = cel(0xd4857e), denim = cel(0x3f628a), seam = cel(0xe0a040), straw = cel(0xe8c266), band = cel(0xb8432e), horn = cel(0xe6d2a8), tin = cel(0x9aa4ac), brass = cel(0xffc23c, { emissive: 0x8a5210, emissiveIntensity: 0.35 }), ink = cel(0x1c1420), eye = new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), green = cel(0x7fa04a);
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
  const ball = (a = 11, b = 8) => new THREE.SphereGeometry(1, a, b), box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), can = (a: number, b: number, h: number, n = 9) => new THREE.CylinderGeometry(a, b, h, n);
  // The bucket.
  put(root, can(0.33, 0.42, 0.56, 14), tin, [0, 0.28, -0.12]); for (const y of [0.14, 0.42]) put(root, new THREE.TorusGeometry(0.385 - (y - 0.14) * 0.1, 0.02, 5, 16).rotateX(Math.PI / 2), ink, [0, y, -0.12]);
  // A good deal of him, buttoned into denim.
  put(body, ball(), denim, [0, 0.16, -0.06], [0.58, 0.42, 0.52]); put(body, ball(), hide, [0, 0.58, -0.04], [0.52, 0.56, 0.44]); put(body, box(0.56, 0.42, 0.1), denim, [0, 0.52, 0.37], [1, 1, 1], [-0.16, 0, 0]); put(body, box(0.26, 0.16, 0.03), seam, [0, 0.5, 0.435], [1, 0.14, 1], [-0.16, 0, 0]);
  for (const s of [-1, 1]) { put(body, taper([[s * 0.23, 0.72, 0.38], [s * 0.27, 1.0, 0.22], [s * 0.24, 1.0, -0.2], [s * 0.16, 0.5, -0.47]], [0.05, 0.05, 0.05], 5, 1), denim); put(body, ball(7, 5), brass, [s * 0.23, 0.7, 0.42], [0.045, 0.045, 0.03]); }
  // Legs stuck out in front, trousers a hand too short.
  for (const s of [-1, 1]) { put(root, can(0.17, 0.16, 0.5), denim, [s * 0.25, 0.56, 0.4], [1, 1, 1], [1.35, 0, -s * 0.12]); put(root, can(0.15, 0.13, 0.36), denim, [s * 0.29, 0.38, 0.68], [1, 1, 1], [0.25, 0, 0]); put(root, can(0.09, 0.09, 0.16), white, [s * 0.29, 0.18, 0.72]); put(root, can(0.1, 0.15, 0.15, 7), black, [s * 0.29, 0.075, 0.74]); }
  const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.52); body.add(tail); put(tail, taper([[0, 0, 0], [0, -0.1, -0.22], [0, -0.42, -0.26]], [0.035, 0.03, 0.025], 5), white); put(tail, new THREE.ConeGeometry(0.075, 0.24, 6), black, [0, -0.5, -0.26], [1, 1, 1], [Math.PI, 0, 0]);

  const neck = new THREE.Group(); neck.position.set(0, 1.02, 0.06); body.add(neck); put(neck, can(0.24, 0.31, 0.34), hide, [0, 0.03, 0.02], [1, 1, 1], [0.2, 0, 0]);
  const strap = put(neck, new THREE.TorusGeometry(0.29, 0.035, 5, 18).rotateX(Math.PI / 2 + 0.3), band, [0, -0.02, 0.04]); strap.castShadow = false;
  const bell = new THREE.Group(); bell.position.set(0, -0.1, 0.34); neck.add(bell); put(bell, can(0.055, 0.115, 0.17, 8), brass, [0, -0.08, 0]); put(bell, ball(6, 5), ink, [0, -0.18, 0], [0.035, 0.035, 0.035]);
  const head = new THREE.Group(); head.position.set(0, 0.34, 0.12); neck.add(head);
  put(head, ball(), white, [0, 0.06, 0], [0.32, 0.33, 0.32]); put(head, ball(9, 7), black, [0.13, 0.12, 0.09], [0.21, 0.22, 0.245]); put(head, taper([[0, 0.03, 0.1], [0, -0.04, 0.34], [0, -0.08, 0.5]], [0.27, 0.23, 0.22], 10), white);
  put(head, ball(11, 7), pink, [0, -0.09, 0.5], [0.27, 0.18, 0.17]); for (const s of [-1, 1]) put(head, ball(6, 5), nose, [s * 0.11, -0.05, 0.655], [0.045, 0.035, 0.025]);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.2, 0.26); head.add(jaw); put(jaw, ball(9, 6), pink, [0, -0.02, 0.19], [0.2, 0.09, 0.17]);
  // The stalk is load-bearing.
  const stalk = new THREE.Group(); stalk.position.set(-0.14, 0.03, 0.32); jaw.add(stalk); put(stalk, taper([[0, 0, 0], [-0.2, 0.06, 0.2], [-0.42, 0.02, 0.36]], [0.014, 0.013, 0.01], 4), green); for (let i = 0; i < 4; i++) put(stalk, ball(5, 4), straw, [-0.4 - i * 0.045, 0.03 - i * 0.014, 0.345 + i * 0.035], [0.035, 0.05, 0.03], [0, 0, (i % 2) - 0.5]);
  const ears = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.28, 0.12, -0.02); head.add(e); put(e, ball(8, 6), s > 0 ? black : white, [s * 0.18, -0.02, 0], [0.2, 0.09, 0.06]); put(e, ball(7, 5), pink, [s * 0.18, -0.025, 0.035], [0.14, 0.055, 0.04]); return e; });
  for (const s of [-1, 1]) put(head, taper([[s * 0.22, 0.27, 0], [s * 0.38, 0.34, 0.02], [s * 0.42, 0.54, 0.05]], [0.07, 0.055, 0.01], 6), horn);
  // Half shut. He's seen enough.
  const lids = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.165, 0.13, 0.25); e.rotation.y = s * 0.36; head.add(e); put(e, ball(9, 7), eye, [0, 0, 0], [0.085, 0.095, 0.07]); const pupil = put(e, ball(7, 5), ink, [0, -0.015, 0.055], [0.045, 0.045, 0.025]), lid = put(e, new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), s > 0 ? black : white, [0, 0, 0], [0.095, 0.105, 0.085]); return { lid, pupil }; });
  const hat = new THREE.Group(); hat.position.set(0, 0.32, -0.02); hat.rotation.set(-0.12, 0, -0.08); head.add(hat); const brim = can(0.56, 0.5, 0.05, 18), bp = brim.getAttribute('position'); for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, bp.getY(i) - Math.hypot(x, z) ** 2 * 0.24 + Math.sin(Math.atan2(x, z) * 5) * 0.02); } brim.computeVertexNormals(); put(hat, brim, straw, [0, 0.04, 0]); put(hat, can(0.23, 0.29, 0.25, 12), straw, [0, 0.16, 0]); put(hat, can(0.295, 0.3, 0.07, 12), band, [0, 0.08, 0]);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.47, 0.84, 0.02); b.position.set(0, -0.34, 0); body.add(a); a.add(b); put(a, can(0.13, 0.12, 0.4), hide, [0, -0.15, 0]); put(b, can(0.115, 0.095, 0.34), white, [0, -0.13, 0]); put(b, can(0.095, 0.125, 0.14, 7), black, [0, -0.34, 0]); return { a, b, s }; });
  weld(root, lids.flatMap((q) => [q.lid, q.pupil]));

  // His game, on his knees. The back of the lid has stickers on it, because of course it does.
  const lap = new THREE.Group(), lid2 = new THREE.Group(), shell = cel(0x4a4f63), keys = cel(0x262433); lap.position.set(0, 0.79, 0.71); root.add(lap); lid2.position.set(0, 0.03, 0.21); lid2.rotation.x = 0.32; lap.add(lid2);
  put(lap, box(0.72, 0.045, 0.44), shell); put(lap, box(0.62, 0.012, 0.22), keys, [0, 0.026, 0.06]); for (let i = 0; i < 4; i++) put(lap, box(0.58, 0.012, 0.03), white, [0, 0.031, -0.02 + i * 0.05]); put(lap, box(0.18, 0.012, 0.09), keys, [0, 0.026, -0.13]);
  const game = canvas(160, 100, (x) => { const g = x.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, '#ff9a4a'); g.addColorStop(1, '#ffe3a0'); x.fillStyle = g; x.fillRect(0, 0, 160, 100); x.fillStyle = '#7a3a4a'; for (const [a, b, c] of [[0, 78, 58], [76, 62, 30], [122, 46, 38]]) x.fillRect(a, b, c, 100); x.fillStyle = '#2a1c2c'; x.fillRect(26, 62, 10, 16); x.fillRect(19, 58, 24, 4); x.fillRect(25, 51, 12, 8); x.fillStyle = '#ffd23c'; x.fillRect(132, 36, 18, 4); x.fillRect(136, 29, 10, 8); });
  const screen = new THREE.MeshBasicMaterial({ map: game }), sticker = (m: THREE.Material, x: number, y: number, r: number, sx = 1) => { const o = put(lid2, new THREE.CylinderGeometry(r, r, 0.008, 14).rotateX(Math.PI / 2), m, [x, y, 0.024], [sx, 1, 1]); o.castShadow = false; return o; };
  put(lid2, box(0.72, 0.47, 0.035), shell, [0, 0.235, 0]); put(lid2, new THREE.PlaneGeometry(0.64, 0.39).rotateY(Math.PI), screen, [0, 0.24, -0.02]).castShadow = false;
  sticker(straw, 0, 0.2, 0.12, 1.25); for (const [w, h, y] of [[0.24, 0.035, 0.165], [0.13, 0.09, 0.215]]) put(lid2, box(w, h, 0.012), band, [0, y, 0.026]); sticker(green, -0.25, 0.36, 0.055); sticker(pink, 0.24, 0.11, 0.065); put(lid2, box(0.15, 0.09, 0.01), white, [0.23, 0.36, 0.022], [1, 1, 1], [0, 0, -0.25]); put(lid2, box(0.11, 0.02, 0.012), black, [0.23, 0.36, 0.024], [1, 1, 1], [0, 0, -0.25]);

  const now = { r: [-0.5, -0.25, -1.0], l: [-0.5, 0.25, -1.0], nod: 0, turn: 0, lid: 0.35 };
  return { root, sync: (p: Prop, t: number, dt: number) => {
    const m = p.pose ?? 'chew', u = p.a, k = 1 - Math.exp(-dt * 6), talk = m !== 'chew' && u < 3;
    // Head down, typing in bursts, with a look at what that did.
    const burst = m === 'chew' && Math.sin(t * 0.9) + Math.sin(t * 0.37) > -0.7;
    let r = [-0.46, 0.4, -0.5], l = [-0.46, -0.4, -0.5], nod = burst ? 0.34 : 0.2, turn = burst ? Math.sin(t * 0.8) * 0.08 : Math.sin(t * 0.5) * 0.2, lid = burst ? 0.3 : 0.1;
    if (m === 'look') { nod = -0.1; turn = 0; lid = -0.35; }
    // One hoof up, eyes on something nobody else can see.
    else if (m === 'muse') { l = [-1.95, 0.3, -0.75 + Math.sin(u * 2.2) * 0.12]; nod = -0.24 + Math.sin(u * 0.9) * 0.06; turn = Math.sin(u * 0.7) * 0.45 + 0.15; lid = 0.12; }
    else if (m === 'nod') { nod = 0.1 + Math.sin(u * 4) * 0.16; turn = 0; }
    for (let i = 0; i < 3; i++) { now.r[i] += (r[i] - now.r[i]) * k; now.l[i] += (l[i] - now.l[i]) * k; }
    now.nod += (nod - now.nod) * k; now.turn += (turn - now.turn) * k; now.lid += (lid - now.lid) * k;
    [now.r, now.l].forEach((q, i) => { arms[i].a.rotation.set(q[0], 0, q[1]); arms[i].b.rotation.x = q[2] - (burst ? Math.max(0, Math.sin(t * 15 + i * 2.6)) * 0.14 : 0); });
    body.scale.y = 1 + Math.sin(t * 1.5) * 0.012; head.rotation.set(now.nod, now.turn, Math.sin(t * 0.8) * 0.04);
    // Round and round, never up and down.
    const c = t * (talk ? 11 : 4.2); jaw.position.x = Math.sin(c) * 0.045; jaw.rotation.x = 0.06 + Math.max(0, Math.cos(c)) * (talk ? 0.26 : 0.12); stalk.rotation.z = Math.cos(c - 0.6) * 0.12;
    ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (-0.2 + (Math.sin(t * 2.3 + i * 1.7) > 0.9 ? Math.sin(t * 40) * 0.3 : 0)); });
    lids.forEach(({ lid: o, pupil }) => { o.rotation.x = now.lid + (Math.sin(t * 0.9) > 0.98 ? 0.9 : 0); pupil.position.x = m === 'muse' ? Math.sin(u) * 0.02 : 0; pupil.position.y = m === 'muse' ? 0.02 : -0.015; });
    tail.rotation.z = Math.sin(t * 1.7) * 0.6; bell.rotation.z = Math.sin(t * 2.4) * 0.08 + (talk ? Math.sin(t * 9) * 0.1 : 0);
  } };
}
