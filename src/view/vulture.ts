import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { N, canvas, cel, css, fuse, thin } from './paint';

type V3 = [number, number, number];
const v = (p: V3) => new THREE.Vector3(...p);

/** A tube that changes thickness along its length. Beaks, arms, necks. */
function taper(pts: V3[], radii: number[], sides = 9, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(v)), n = 14, g = new THREE.TubeGeometry(c, n, 1, sides, false), p = g.getAttribute('position');
  for (let i = 0; i <= n; i++) {
    const m = c.getPointAt(i / n), k = (i / n) * (radii.length - 1), a = Math.floor(Math.min(k, radii.length - 2)), r = radii[a] + (radii[a + 1] - radii[a]) * (k - a);
    for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; p.setXYZ(q, m.x + (p.getX(q) - m.x) * r * flat, m.y + (p.getY(q) - m.y) * r, m.z + (p.getZ(q) - m.z) * r); }
  }
  g.computeVertexNormals();
  return g;
}
/** One long flat feather, root at the origin, pointing down -y. */
function feather(l: number, w: number) {
  const s = new THREE.Shape(); s.moveTo(-w * 0.3, 0); s.quadraticCurveTo(-w * 0.75, -l * 0.6, -w * 0.1, -l); s.quadraticCurveTo(w * 0.7, -l * 0.75, w * 0.35, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.035);
}

const pinstripe = () => { const t = canvas(64, 4, (x) => { x.fillStyle = css(N.suit); x.fillRect(0, 0, 64, 4); x.fillStyle = '#c0607c'; x.fillRect(8, 0, 2, 4); x.fillRect(40, 0, 2, 4); x.fillStyle = '#560f28'; x.fillRect(24, 0, 1, 4); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const brocade = () => { const t = canvas(64, 64, (x) => { x.fillStyle = '#b8741c'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d8962e'; for (const [a, b] of [[16, 16], [48, 48]]) { x.beginPath(); x.moveTo(a, b - 13); x.lineTo(a + 9, b); x.lineTo(a, b + 13); x.lineTo(a - 9, b); x.fill(); } x.fillStyle = '#8a4e10'; for (const [a, b] of [[16, 16], [48, 48], [48, 16], [16, 48]]) x.fillRect(a - 2, b - 2, 4, 4); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 7); return t; };
const spots = () => { const t = canvas(64, 64, (x) => { x.fillStyle = '#fff2dc'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e8305a'; for (const [a, b] of [[16, 16], [48, 48]]) { x.beginPath(); x.arc(a - 5, b - 3, 6, 0, 7); x.arc(a + 5, b - 3, 6, 0, 7); x.fill(); x.beginPath(); x.moveTo(a - 11, b); x.lineTo(a + 11, b); x.lineTo(a, b + 13); x.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 3); return t; };
const croc = () => { const t = canvas(64, 64, (x) => { x.fillStyle = '#4a6b2c'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#5f8538' : '#3c5a26'; x.fillRect(i * 16 + 1, j * 16 + 1, 13, 13); x.fillStyle = 'rgba(210,235,140,.4)'; x.fillRect(i * 16 + 3, j * 16 + 3, 7, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; };

/** Posed figure, shared by the man himself and the statues he has had put up. Middle of the belly at the origin, facing +z. */
function figure(cast?: (m: THREE.MeshToonMaterial) => THREE.Material) {
  const pick = (m: () => THREE.Material) => cast ? cast(m() as THREE.MeshToonMaterial) : m(), gold = cast ? cast(cel(0xffff80)) : undefined;
  const suitMap = (x: number) => { const t = pinstripe(); t.repeat.set(x, 1); return t; };
  const suit = (x: number) => pick(() => cel(0xffffff, { map: suitMap(x) })), plain = pick(() => cel(N.suit)), dark = pick(() => cel(0x46102a)), vest = pick(() => cel(0xffffff, { map: brocade() })), brass = pick(() => cel(N.gold, { emissive: N.gold, emissiveIntensity: 0.25 }));
  const skin = pick(() => cel(N.skin)), fold = pick(() => cel(0xc25a70)), beak = pick(() => cel(0xffc81e)), horn = pick(() => cel(0xe0861a)), white = pick(() => cel(0xfffaf0, { emissive: 0x8878a8, emissiveIntensity: 0.25 })), ivory = pick(() => cel(N.ivory)), black = pick(() => cel(N.feather, { emissive: 0x2a2060, emissiveIntensity: 0.35, side: THREE.DoubleSide })), blue = pick(() => cel(0x4a4478, { side: THREE.DoubleSide }));
  const put = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; parent.add(o); return o; };
  const ball = (a = 14, b = 10) => new THREE.SphereGeometry(1, a, b);
  const body = new THREE.Group();

  // Belly first. Everything else hangs off it.
  const paunch = new THREE.Group(); body.add(paunch);
  put(paunch, ball(18, 14), vest, [0, -0.3, 0.3], [2.4, 2.1, 2.42]);
  // The coat gave up trying to meet in the middle years ago.
  const open = 0.62, coatG = new THREE.SphereGeometry(1, 20, 14, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0.12, 2.5);
  put(paunch, coatG, suit(9), [0, -0.12, 0.02], [2.62, 2.26, 2.5]);
  for (const s of [-1, 1]) put(paunch, new THREE.SphereGeometry(1, 3, 14, s > 0 ? Math.PI / 2 - open - 0.16 : Math.PI / 2 + open, 0.16, 0.35, 1.45), dark, [0, -0.12, 0.02], [2.69, 2.33, 2.58]);
  for (let i = 0; i < 4; i++) { const a = 0.62 - i * 0.42; put(paunch, ball(8, 6), brass, [0, -0.3 + Math.sin(a) * 2.1, 0.3 + Math.cos(a) * 2.43], [0.13, 0.13, 0.08]); }
  // Watch chain, slung across.
  put(paunch, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v([-1.3, -0.3, 2.32]), v([-0.7, -0.85, 2.58]), v([0, -1, 2.64]), v([0.7, -0.85, 2.58]), v([1.3, -0.3, 2.32])]), 14, 0.07, 5), brass);
  // Shoulders up round his ears.
  put(body, ball(16, 10), suit(8), [0, 1.62, -0.5], [2.5, 1.3, 1.6], [0.2, 0, 0]);
  put(body, ball(12, 8), plain, [0, 2.35, -0.85], [1.35, 0.95, 1.0]);

  // Chains, and a bolo with a stone you could trip on.
  for (const [r, y, z] of [[0.95, 1.18, 0.86], [1.2, 1.02, 0.78]]) put(body, new THREE.TorusGeometry(r, 0.09, 6, 22, Math.PI * 1.15), brass, [0, y, z], [1, 0.9, 1], [-0.62, 0, Math.PI * 0.925]);
  const bolo = new THREE.Group(); bolo.position.set(0, 1.16, 1.86); bolo.rotation.x = -0.52; body.add(bolo);
  put(bolo, new THREE.OctahedronGeometry(0.34), pick(() => cel(0x18d8c8, { emissive: 0x18d8c8, emissiveIntensity: 0.3 })), [0, 0, 0.05], [0.85, 1.15, 0.5]); put(bolo, new THREE.TorusGeometry(0.34, 0.06, 5, 12), brass, [0, 0, 0], [0.95, 1.2, 1]);
  for (const s of [-1, 1]) { put(bolo, new THREE.CylinderGeometry(0.035, 0.035, 0.9, 5), black, [s * 0.1, -0.72, -0.04], [1, 1, 1], [0.1, 0, s * 0.1]); put(bolo, new THREE.ConeGeometry(0.07, 0.24, 5), brass, [s * 0.15, -1.2, -0.09], [1, 1, 1], [Math.PI, 0, 0]); }

  // The collar: two rows of white down, the best money can buy.
  const ruff = new THREE.Group(); ruff.position.set(0, 1.86, 0.72); ruff.rotation.x = 0.5; ruff.scale.setScalar(1.3); body.add(ruff);
  put(ruff, new THREE.TorusGeometry(0.98, 0.42, 7, 16).rotateX(Math.PI / 2), white, [0, 0, 0], [1.12, 0.9, 1]);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 15; i++) { const a = ((i + row * 0.5) / 15) * Math.PI * 2; put(ruff, new THREE.ConeGeometry(0.31, 0.95, 5), white, [Math.sin(a) * (1.36 + row * 0.12), 0.12 - row * 0.24, Math.cos(a) * (1.22 + row * 0.12)], [1, 1, 0.6], [Math.PI / 2 + 0.35 + row * 0.25, a, 0]).rotation.order = 'YXZ'; }

  // Neck, then the head: too small, too pink, looking down on you.
  put(body, taper([[0, 1.7, 0.1], [0, 2.35, 0.55], [0, 2.85, 0.98]], [0.62, 0.46, 0.44], 9), skin);
  for (const [y, z, r] of [[2.2, 0.44, 0.52], [2.45, 0.62, 0.5], [2.68, 0.82, 0.49]]) put(body, new THREE.TorusGeometry(r, 0.09, 5, 12), fold, [0, y, z], [1, 1, 1], [-0.95, 0, 0]);
  const head = new THREE.Group(); head.position.set(0, 2.72, 1.62); head.scale.setScalar(1.18); body.add(head);
  put(head, ball(14, 10), skin, [0, 0.12, 0.05], [0.8, 0.76, 0.88]);
  for (const s of [-1, 1]) { put(head, ball(8, 6), skin, [s * 0.52, -0.38, 0.12], [0.36, 0.44, 0.44]); put(head, ball(8, 6), fold, [s * 0.14, -0.74, 0.18], [0.18, 0.42, 0.24]); }
  const bill = new THREE.Group(); head.add(bill);
  put(bill, taper([[0, -0.08, 0.5], [0, -0.02, 1.15], [0, -0.14, 1.8], [0, -0.58, 2.12], [0, -1.05, 2.0]], [0.5, 0.47, 0.38, 0.23, 0.03], 8, 0.82), beak);
  put(bill, ball(6, 5), horn, [-0.24, 0.2, 1.02], [0.06, 0.09, 0.14]); put(bill, ball(6, 5), horn, [0.24, 0.2, 1.02], [0.06, 0.09, 0.14]);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.34, 0.45); head.add(jaw); put(jaw, taper([[0, 0, 0], [0, -0.04, 0.6], [0, -0.02, 1.18]], [0.4, 0.34, 0.08], 7, 0.86), horn);
  // Eyes like shop shutters at five to five.
  const lids: THREE.Mesh[] = [], glare = gold ?? new THREE.MeshBasicMaterial({ color: 0xfff27a });
  for (const s of [-1, 1]) {
    put(head, ball(10, 8), glare, [s * 0.45, 0.38, 0.62], [0.31, 0.3, 0.24]);
    put(head, ball(6, 6), pick(() => cel(0x1a0c18)), [s * 0.42, 0.29, 0.83], [0.1, 0.12, 0.06]);
    lids.push(put(head, new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), fold, [s * 0.45, 0.38, 0.62], [0.36, 0.35, 0.3], [0.35, 0, s * 0.22]));
    put(head, new THREE.BoxGeometry(0.62, 0.14, 0.2), fold, [s * 0.5, 0.68, 0.68], [1.15, 1, 1], [0, 0, s * 0.34]);
  }
  // Ten gallons, at least.
  const hat = new THREE.Group(); hat.position.set(0, 0.8, -0.22); hat.rotation.x = -0.26; hat.scale.set(0.92, 1, 0.92); head.add(hat);
  const brim = new THREE.CylinderGeometry(2.05, 1.95, 0.13, 22, 1), bp = brim.getAttribute('position'); for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, bp.getY(i) + Math.max(0, Math.abs(x) - 0.75) ** 2 * 0.52 - Math.max(0, Math.abs(z) - 0.9) ** 2 * 0.22); } brim.computeVertexNormals();
  put(hat, brim, ivory); if (!gold) { const lining = brim.clone(); lining.scale(0.93, 1, 0.93); put(hat, lining, cel(0x5a2a3c), [0, -0.07, 0]); } put(hat, new THREE.LatheGeometry([[0, 1.32], [0.35, 1.28], [0.68, 1.48], [0.86, 1.32], [0.98, 0.5], [1.03, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 14), ivory);
  put(hat, new THREE.CylinderGeometry(1.03, 1.07, 0.34, 16, 1, true), brass, [0, 0.24, 0]); put(hat, new THREE.OctahedronGeometry(0.24), pick(() => cel(0x18d8c8, { emissive: 0x18d8c8, emissiveIntensity: 0.4 })), [0, 0.26, 1.08], [1, 1, 0.5]);
  // The cigar is never out.
  const cigar = new THREE.Group(); cigar.position.set(-0.36, -0.26, 1.12); cigar.rotation.set(0.12, -0.75, 0); head.add(cigar);
  put(cigar, new THREE.CylinderGeometry(0.15, 0.13, 1.35, 8).rotateX(Math.PI / 2), pick(() => cel(0x6b3b1e)), [0, 0, 0.62]); put(cigar, new THREE.CylinderGeometry(0.165, 0.165, 0.16, 8).rotateX(Math.PI / 2), brass, [0, 0, 0.36]);
  const ember = pick(() => new THREE.MeshBasicMaterial({ color: 0xff5a1c })); put(cigar, ball(8, 6), ember, [0, 0, 1.32], [0.17, 0.17, 0.12]);

  // Arms that are also wings: a sleeve, a gold cuff, too many rings, and then feathers.
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 2.12, 1.45, -0.2); body.add(a); b.position.set(s * 1.75, 0, 0); a.add(b);
    put(a, taper([[0, 0, 0], [s * 0.9, 0.08, 0], [s * 1.8, 0, 0]], [0.66, 0.6, 0.5], 9), suit(5)); put(b, taper([[0, 0, 0], [s * 0.7, 0, 0.04], [s * 1.35, 0, 0.1]], [0.5, 0.5, 0.52], 9), suit(4));
    put(b, new THREE.CylinderGeometry(0.58, 0.58, 0.28, 10).rotateZ(Math.PI / 2), ivory, [s * 1.4, 0, 0.1]); put(b, ball(6, 5), brass, [s * 1.4, 0, 0.7], [0.13, 0.13, 0.13]);
    const hand = new THREE.Group(); hand.position.set(s * 1.85, 0, 0.12); b.add(hand);
    put(hand, ball(8, 6), black, [0, 0, 0], [0.46, 0.38, 0.42]);
    for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.rotation.y = -s * (i - 1) * 0.42; hand.add(f); put(f, taper([[0, 0, 0], [s * 0.45, 0.04, 0], [s * 0.95, -0.08, 0]], [0.19, 0.18, 0.05], 6), black, [s * 0.28, 0, 0]); put(f, new THREE.TorusGeometry(0.2, 0.055, 5, 10).rotateY(Math.PI / 2), brass, [s * 0.55, 0.02, 0]); put(f, new THREE.OctahedronGeometry(0.15), pick(() => cel([0xd8f6ff, 0xff4a6a, 0xd8f6ff][i], { emissive: 0xa0c8ff, emissiveIntensity: 0.45 })), [s * 0.55, 0.26, 0]); }
    // Flight feathers, hung under the arm.
    const plumes: THREE.Object3D[] = [], hang = (parent: THREE.Object3D, x: number, l: number, w: number, r: number, m: THREE.Material, z: number) => { const o = put(parent, feather(l, w), m, [s * x, -0.05, z], [1, 1, 1], [1.32, 0, 0]); o.rotation.order = 'YXZ'; o.rotation.set(0.62, s * r, 0); plumes.push(o); };
    for (let i = 0; i < 4; i++) hang(a, 0.35 + i * 0.42, 1.9 + i * 0.2, 0.62, 0.05 * i, i % 2 ? black : blue, -0.3);
    for (let i = 0; i < 6; i++) hang(b, 0.1 + i * 0.36, 2.6 + i * 0.12, 0.66, 0.12 + i * 0.17, i % 2 ? blue : black, -0.28);
    for (let i = 0; i < 4; i++) hang(b, 2.1 + i * 0.05, 2.9 - i * 0.18, 0.6, 1.16 + i * 0.2, i % 2 ? black : blue, -0.2 + i * 0.12);
    return { a, b, hand, plumes, s };
  });
  // Tail, out through a slit his tailor was sworn to secrecy about.
  const tail = new THREE.Group(); tail.position.set(0, -0.95, -2.25); body.add(tail);
  for (let i = -2; i <= 2; i++) { const o = put(tail, feather(2.1 - Math.abs(i) * 0.2, 0.7), i % 2 ? blue : black, [i * 0.3, 0, i % 2 ? -0.05 : 0]); o.rotation.set(1.05, 0, i * 0.26); }
  for (const s of [-1, 1]) put(body, new THREE.ConeGeometry(0.95, 2, 6), suit(5), [s * 0.95, -1.55, -1.75], [1, 0.9, 0.42], [0.55, 0, s * 0.16]);

  // What the coat-tails are there to hide.
  const drawers = put(body, new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 1.92, Math.PI - 1.92), pick(() => cel(0xffffff, { map: spots() })), [0, -0.26, 0.06], [2.9, 2.36, 2.8]);

  // And two tiny legs, for show.
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.82, -1.72, 0.1); body.add(l);
    put(l, new THREE.CylinderGeometry(0.52, 0.4, 0.8, 9), suit(5), [0, -0.3, 0]);
    const boot = new THREE.Group(); boot.position.set(0, -0.72, 0); l.add(boot); const hide = pick(() => cel(0xffffff, { map: croc() }));
    put(boot, new THREE.CylinderGeometry(0.42, 0.34, 0.66, 9), hide, [0, -0.16, 0]); put(boot, ball(9, 6), hide, [0, -0.5, 0.36], [0.34, 0.25, 0.68]); put(boot, new THREE.ConeGeometry(0.2, 0.34, 7).rotateX(Math.PI / 2), brass, [0, -0.52, 1.02]); put(boot, new THREE.BoxGeometry(0.4, 0.22, 0.34), dark, [0, -0.66, -0.16]);
    put(boot, new THREE.TorusGeometry(0.2, 0.05, 5, 8), brass, [0, -0.3, -0.52], [1, 1, 1], [0, Math.PI / 2, 0]);
    return { l, boot, s };
  });
  return { drawers, body, paunch, head, bill, jaw, lids, arms, legs, tail, hat, ember, cigar, put, brass };
}

/** What each pose asks of him: lean, how high he's drawn above his mark, head, arms up, arms back, elbows, flapping. */
interface Pose { lean: number; up: number; head: number; arm: number; back: number; elbow: number; flap: number; rate: number; legs: number; grip?: number;
  /** Hat knocked back, and overall size: he swells up whenever nothing has to touch him. */
  doff?: number; big?: number }
const POSES: Record<string, Pose> = {
  sit: { lean: -0.16, up: 0, head: 0.3, arm: -0.62, back: -0.75, elbow: -0.25, flap: 0, rate: 0, legs: -1.35 },
  circle: { lean: 0.62, up: -0.5, head: -0.5, arm: 0.2, back: 0, elbow: 0.1, flap: 0.55, rate: 9, legs: 0.5, big: 1.18 },
  enter: { lean: 0.12, up: 0, head: 0, arm: 0.35, back: 0, elbow: 0.2, flap: 0.7, rate: 12, legs: 0.2 },
  brace: { lean: -0.42, up: -0.5, head: 0.15, arm: 0.95, back: 0.55, elbow: 0.35, flap: 0.06, rate: 14, legs: -0.5, big: 1.18 },
  gust: { lean: 0.3, up: -0.5, head: -0.15, arm: 0.1, back: -0.35, elbow: 0.1, flap: 1.05, rate: 19, legs: 0.5, big: 1.18 },
  line: { lean: 0.1, up: 4.6, head: 0.25, arm: -0.42, back: -1.0, elbow: 0.1, flap: 0.12, rate: 14, legs: 0.3, grip: 1 },
  sweep: { lean: 0.42, up: 4.6, head: -0.15, arm: -0.1, back: -1.0, elbow: 0.1, flap: 0.12, rate: 18, legs: 0.9, grip: 1 },
  aim: { lean: 0.3, up: 0.3, head: 0.3, arm: 0.45, back: 0.1, elbow: 0.15, flap: 0.6, rate: 14, legs: 0.3, big: 1.18 },
  dive: { lean: 2.72, up: 0, head: -1.12, arm: -1.1, back: 0.5, elbow: -0.25, flap: 0, rate: 0, legs: 0.1, doff: 0.5 },
  stuck: { lean: 2.72, up: 0, head: -1.12, arm: -0.35, back: -0.3, elbow: 0.2, flap: 0.3, rate: 16, legs: 0, doff: 1 },
  lift: { lean: 0.35, up: 0.4, head: 0.2, arm: 0.4, back: 0, elbow: 0.2, flap: 1, rate: 18, legs: 0.2 },
  daze: { lean: 0, up: 0.6, head: 0.1, arm: 0.1, back: 0.2, elbow: -0.3, flap: 0.5, rate: 12, legs: 0.1, big: 1.18 },
  reel: { lean: -0.3, up: 0.3, head: -0.2, arm: 0.7, back: 0, elbow: 0.4, flap: 0.9, rate: 26, legs: -0.3, doff: 0.35, big: 1.18 },
  down: { lean: -1.2, up: 0, head: -0.6, arm: 0.9, back: 0, elbow: 0.3, flap: 0.7, rate: 24, legs: -0.4, doff: 1, big: 1.18 },
};

export function boss() {
  const root = new THREE.Group(), lift = new THREE.Group(), tilt = new THREE.Group(), F = figure(); fuse(F.body, false, [...F.lids, F.drawers]); const crown = F.hat.position.clone(), set = F.hat.rotation.x; root.add(lift); lift.add(tilt); tilt.add(F.body);
  // Where to land: the seat of his trousers.
  const sore = new THREE.MeshBasicMaterial({ color: N.gold }), aim = new THREE.Group(); aim.position.set(0, -2.42, 0.1); aim.rotation.x = 0.42; F.body.add(aim);
  F.put(aim, new THREE.TorusGeometry(1.05, 0.15, 6, 22).rotateX(Math.PI / 2), sore); F.put(aim, new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12), sore);
  // The hole he makes: torn felt and stuffing, thrown up in a ring.
  const torn = new THREE.Group(); torn.position.y = -4.15; root.add(torn);
  for (let i = 0; i < 13; i++) { const q = (i / 13) * Math.PI * 2, f = i % 3 ? cel(0x1e8a5e) : cel(0xf0e0c0), o = F.put(torn, new THREE.ConeGeometry(0.42, 1.2 + (i % 4) * 0.25, 4), f, [Math.sin(q) * 1.75, 0.3, Math.cos(q) * 1.75]); o.rotation.set(Math.cos(q) * 0.7, 0, -Math.sin(q) * 0.7); }
  const lost = F.hat.clone(); lost.position.set(3.3, -3.55, 0.9); lost.rotation.set(0.35, 0.4, -0.5); lost.scale.setScalar(1.1); root.add(lost);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 11, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(1., .78, .2, .5 * pow(1. - h, 1.4)); }' }));
  beam.position.y = 8.2; root.add(beam);
  // The croupier's rake. The house always collects.
  const rake = new THREE.Group(), wood = cel(0xa8622c), gold = cel(N.gold, { emissive: N.gold, emissiveIntensity: 0.45 }); lift.add(rake);
  F.put(rake, new THREE.BoxGeometry(7.2, 1.15, 0.42), gold, [0, -5.05, 1.1]); F.put(rake, new THREE.BoxGeometry(7.4, 0.22, 0.6), wood, [0, -4.42, 1.1]);
  const pole = F.put(rake, new THREE.CylinderGeometry(0.16, 0.16, 5.6, 7), wood, [0, -2.1, 2.35]); pole.rotation.x = 0.46;
  const loose = Array.from({ length: 9 }, (_, i) => F.put(rake, new THREE.CylinderGeometry(0.55, 0.55, 0.16, 10), cel([0xe02848, 0x2a62e8, 0x18b89a][i % 3]), [(i - 4) * 0.8, -5.2, 1.7 + (i % 3) * 0.35]));
  const smoke = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xc8b8e8, transparent: true, depthWrite: false })); root.add(m); return m; });
  const stars = new THREE.Group(); root.add(stars); for (let i = 0; i < 5; i++) F.put(stars, new THREE.OctahedronGeometry(0.28), sore, [Math.sin(i * 1.257) * 1.7, 0, Math.cos(i * 1.257) * 1.7]);
  const now: Pose = { grip: 0, doff: 0, big: 1, ...POSES.sit }, tip = new THREE.Vector3();
  let beat = 0, was = '', since = 0, snap = true;
  const near = { value: 0 }; thin(tilt, near);
  return { root, sync: (p: Prop, t: number, dt: number) => {
    const pose = p.pose ?? 'sit', to = POSES[pose] ?? POSES.circle;
    if (pose !== was) { since = 0; if (pose === 'sit' && was !== 'enter') snap = true; was = pose; }
    since += dt; near.value = pose === 'sit' || pose === 'enter' ? 0 : 7.5;
    const k = snap || dt > 5 ? 1 : 1 - Math.exp(-dt * (pose === 'dive' ? 16 : pose === 'stuck' ? 30 : 8)); snap = false;
    for (const q of Object.keys(now) as (keyof Pose)[]) now[q] = now[q]! + ((to[q] ?? (q === 'big' ? 1 : 0)) - now[q]!) * k;
    beat += dt * now.rate;
    const flap = Math.sin(beat) * now.flap, sat = pose === 'sit', stuck = pose === 'stuck', late = p.c === 1.5, idle = Math.sin(t * 1.7);
    lift.position.y = now.up + (now.rate > 1 && !stuck ? -flap * 0.35 : 0); lift.position.z = pose === 'line' || pose === 'sweep' ? -1 : 0;
    tilt.rotation.x = now.lean + (stuck ? Math.sin(t * (late ? 40 : 11)) * (late ? 0.06 : 0.025) : 0);
    tilt.rotation.z = pose === 'daze' || pose === 'reel' ? Math.sin(t * 6) * 0.22 : pose === 'down' ? Math.sin(t * 9) * 0.6 : stuck ? Math.sin(t * 7) * 0.05 : Math.sin(t * 1.3) * 0.03;
    // The belly has opinions of its own.
    const wob = Math.sin(beat * 1 - 0.8) * now.flap * 0.045 + idle * 0.012 + (sat ? Math.abs(Math.sin(t * 7)) * 0.03 * Math.max(0, Math.sin(t * 0.9)) : 0);
    F.paunch.scale.set(1.13 + wob, 1.05 - wob * 1.3, 1.13 + wob);
    F.head.rotation.set(now.head + (sat ? Math.sin(t * 0.8) * 0.06 : 0) + Math.sin(beat - 1.2) * now.flap * 0.06, sat ? Math.sin(t * 0.5) * 0.28 : 0, pose === 'daze' ? Math.sin(t * 5) * 0.35 : 0.05);
    F.jaw.rotation.x = 0.05 + (pose === 'enter' || pose === 'daze' || pose === 'lift' ? Math.max(0, Math.sin(t * 9)) * 0.4 : pose === 'aim' || pose === 'gust' ? 0.32 : sat ? Math.max(0, Math.sin(t * 7)) * 0.14 * Math.max(0, Math.sin(t * 0.9)) : 0);
    for (const l of F.lids) l.rotation.x = pose === 'daze' || pose === 'reel' || stuck || pose === 'down' ? -0.75 : 0.35 + (Math.sin(t * 0.9) > 0.985 ? 0.9 : 0) + (pose === 'aim' || pose === 'line' ? 0.2 : 0);
    for (const { a, b, hand, s } of F.arms) {
      const puff = sat && s < 0;
      a.rotation.set(0, s * now.back + (puff ? -0.25 : 0), s * (now.arm + flap * 0.75)); b.rotation.set(0, sat ? -s * (puff ? 1.15 : 0.5) : -s * now.grip! * 0.85, s * (now.elbow + Math.sin(beat - 0.9) * now.flap * 0.6 + (puff ? 0.5 + idle * 0.05 : 0)));
      hand.rotation.z = s * Math.sin(beat - 1.5) * now.flap * 0.4;
    }
    F.legs.forEach(({ l, boot, s }, i) => { const kick = stuck || pose === 'down' || pose === 'daze' || pose === 'reel' ? Math.sin(t * (late ? 24 : 13) + i * Math.PI) * 0.65 : Math.sin(beat * 0.5 + i) * now.flap * 0.18 + (sat ? Math.sin(t * 1.5 + i) * 0.06 : 0); l.rotation.set(now.legs + kick, 0, s * (stuck ? 0.75 : 0.08)); boot.rotation.x = kick * 0.5; l.position.z += ((sat ? 1.15 : 0.1) - l.position.z) * k; l.position.y += ((sat ? -1.5 : -1.72) - l.position.y) * k; });
    F.tail.rotation.x = Math.sin(beat - 1) * now.flap * 0.25;
    rake.visible = pose === 'line' || pose === 'sweep'; rake.scale.setScalar(Math.min(1, 0.2 + since * 4 + (pose === 'sweep' ? 1 : 0)));
    loose.forEach((o, i) => { o.visible = pose === 'sweep'; o.rotation.set(t * 9 + i, i, t * 7); o.position.y = -5.1 + Math.abs(Math.sin(t * 11 + i * 1.7)) * 0.9; });
    aim.visible = beam.visible = torn.visible = F.drawers.visible = stuck; if (pose === 'reel' || pose === 'down') F.drawers.visible = true;
    lost.visible = stuck; F.hat.visible = !stuck;
    // Knocked back, or off altogether.
    F.hat.position.set(crown.x + now.doff! * 0.5, crown.y + now.doff! * 0.35, crown.z - now.doff! * 1.5); F.hat.rotation.x = set - now.doff! * 1.25;
    tilt.scale.setScalar(now.big!); sore.color.setHex(Math.sin(t * 12) > 0 ? N.gold : 0xfff2b0);
    stars.visible = pose === 'daze' || pose === 'reel' || stuck; stars.position.y = stuck ? -3.3 : 4.6; stars.rotation.y = t * 4;
    if (!stuck && pose !== 'down') { F.cigar.updateWorldMatrix(true, false); tip.set(0, 0, 1.4).applyMatrix4(F.cigar.matrixWorld); root.worldToLocal(tip); } else tip.set(0, -3.6, 0.6);
    smoke.forEach((m, i) => { const u = (t * 0.42 + i / 6) % 1; m.position.set(tip.x + Math.sin(u * 5 + i) * 0.25 * u, tip.y + u * 2.8, tip.z - u * 0.5); m.scale.setScalar(0.1 + u * 0.55); (m.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - u) * Math.min(1, u * 6); });
  } };
}

/** A gold statue of the owner, by order of the owner, pointing at something. */
export function statue(pitch: number) {
  // Cast in three golds: dark for the suit and feathers, bright for the beak, the hat and the hand.
  const [low, mid, high] = [[0x7a3e10, 0x2a0c04], [0xc47a1c, 0x3a1804], [0xffd668, 0x6a3a08]].map(([c, e]) => cel(c, { emissive: e, emissiveIntensity: 0.35 })), hsl = { h: 0, s: 0, l: 0 };
  const root = new THREE.Group(), F = figure((m) => { if (m.map) return m.map.repeat.x > 1 ? low : mid; const l = m.color.getHSL(hsl).l; return l < 0.22 ? low : l < 0.42 ? mid : high; });
  F.body.scale.setScalar(0.52); F.body.position.y = 2.55; root.add(F.body);
  for (const o of F.arms) { o.a.rotation.set(0, o.s * 0.2, o.s * -1.15); o.b.rotation.z = o.s * -0.15; for (const f of o.plumes) f.visible = false; }
  // The right arm, straight out at whatever he wants you to look at.
  const r = F.arms[1]; r.a.rotation.set(0, -Math.PI / 2, 0); r.a.position.set(1.2, 1.5, 0.5); r.a.rotation.order = 'YZX'; r.a.rotation.z = pitch; r.b.rotation.z = 0; r.b.scale.set(1.12, 1.35, 1.35); r.hand.scale.setScalar(1.35);
  F.head.rotation.x = 0.05; F.jaw.rotation.x = 0.05;
  for (const { l } of F.legs) l.rotation.x = 0;
  fuse(root, true);
  return { root };
}
