import * as THREE from 'three';
import type { HubLevel, Prop } from '../sim/adventure';
import { brand, F } from './frontier';
import { CREST, canvas, cel, crest, fuse, taper } from './paint';

type V3 = [number, number, number];

/** The champion nobody has stayed on. All shoulder and no hips, dressed in bits of a ship he walked through. */
export function champion(hub: HubLevel) {
  const root = new THREE.Group(), rig = new THREE.Group(), floor = hub.arena.pos.y;
  // He rears and bucks about his hips.
  rig.position.set(0, 1.15, -1.15); root.add(rig);
  const hide = cel(0x8a3c2c), deep = cel(0x4a1f22), mane = cel(0x2a1620), bone = cel(0xf6e6c4), old = cel(0xcfa874), iron = cel(0x6a5e6a), dark = cel(0x1c1018), gold = cel(0xffc23c, { emissive: 0xb06a10, emissiveIntensity: 0.4 }), nose = cel(0xe0a890), pink = cel(0xe0a88c), red = cel(0xd0402c), turq = cel(0x4fb0ae);
  const eye = new THREE.MeshBasicMaterial({ color: 0xffd23c });
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
  const ball = (a = 9, b = 7) => new THREE.SphereGeometry(1, a, b), box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), can = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

  // ── Barrel: a wedge that starts at nothing and ends in a wall ──
  const body = new THREE.Group(); body.position.set(0, -1.15, 1.15); rig.add(body);
  put(body, ball(10, 8), hide, [0, 1.42, -1.2], [0.78, 0.76, 0.92]);
  put(body, ball(10, 8), hide, [0, 1.6, -0.3], [0.95, 0.88, 1.15], [-0.14, 0, 0]);
  put(body, ball(11, 8), hide, [0, 1.78, 0.72], [1.34, 1.2, 1.12]);
  put(body, ball(9, 7), hide, [0, 2.5, 0.46], [0.86, 0.66, 0.98], [0.1, 0, 0]);
  put(body, ball(9, 6), deep, [0, 1.06, 0.5], [0.94, 0.6, 1.2]);
  // A ridge of mane along the hump.
  for (let i = 0; i < 7; i++) put(body, new THREE.ConeGeometry(0.3 - i * 0.022, 0.72 - i * 0.05, 5), mane, [((i % 2) - 0.5) * 0.2, 3.06 - i * i * 0.032, 1.05 - i * 0.32], [1, 1, 0.8], [-0.55 - i * 0.06, 0, ((i % 2) - 0.5) * 0.5]);
  // Old arguments.
  for (const [x, y, z, r, l] of [[1.12, 1.55, -0.1, 0.5, 0.8], [1.1, 1.3, 0.05, 0.42, 0.6], [-1, 2.55, 0.4, -0.7, 0.7]]) put(body, box(0.05, 0.07, l), pink, [x, y, z], [1, 1, 1], [r, x > 0 ? -0.12 : 0.1, x > 0 ? 0.2 : 0.75]);
  const burn = canvas(128, 128, (x) => { x.translate(14, 14); brand(x, '#f0b890', 10); });
  for (const s of [-1, 1]) put(body, new THREE.PlaneGeometry(0.86, 0.86), cel(0xffffff, { map: burn, transparent: true, depthWrite: false }), [s * 0.83, 1.55, -1.12], [1, 1, 1], [0, s * Math.PI / 2, 0]).castShadow = false;

  // ── Armour off a freighter: shoulder plates, a strap, a buckle with somebody's face on it ──
  const paint = canvas(128, 128, (x) => { x.fillStyle = '#c8ccd4'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#e8ecf0'; x.fillRect(0, 0, 128, 26); x.strokeStyle = '#7a6450'; x.lineWidth = 3; for (const a of [32, 64, 96]) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, 128); x.stroke(); } x.fillStyle = '#6a6e7c'; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(16 + (i % 4) * 32, 40 + Math.floor(i / 4) * 36, 4, 0, 7); x.fill(); } x.fillStyle = '#a85a38'; x.fillRect(70, 84, 26, 9); x.fillRect(8, 104, 18, 7); });
  const plate = cel(0xffffff, { map: paint });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) put(body, new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, 1.05), i === 1 && s > 0 ? red : plate, [s * (0.94 + i * 0.13), 2.3 - i * 0.4, 0.62], [0.72 - i * 0.05, 0.62, 0.86 - i * 0.1], [0, 0, -s * (0.75 + i * 0.22)]);
    put(body, new THREE.ConeGeometry(0.17, 0.66, 6), iron, [s * 1.5, 2.95, 0.62], [1, 1, 1], [0, 0, -s * 0.7]);
    for (const z of [0.05, 1.2]) put(body, ball(6, 4), gold, [s * 1.32, 2.42, z], [0.09, 0.09, 0.09]);
  }
  put(body, new THREE.TorusGeometry(1.03, 0.1, 5, 18), dark, [0, 1.62, -0.42], [0.98, 0.92, 1.4]);
  put(body, can(0.36, 0.36, 0.12, 12).rotateX(Math.PI / 2), gold, [0.99, 1.75, -0.42], [1, 1, 1], [0, Math.PI / 2, 0]);
  put(body, new THREE.CircleGeometry(0.3, 14), cel(0xffffff, { map: canvas(96, 96, (x) => { x.fillStyle = '#ffd98a'; x.fillRect(0, 0, 96, 96); x.scale(0.96, 0.96); crest(x, CREST); }) }), [1.06, 1.75, -0.42], [1, 1, 1], [0, Math.PI / 2, 0]);
  // Rosettes, all firsts, all faded.
  const swing: THREE.Object3D[] = [];
  for (const [x, y, z, m] of [[-1.16, 1.72, -0.1, red], [-1.14, 1.5, -0.62, turq], [-1.02, 2.0, -0.55, gold]] as const) {
    const r = new THREE.Group(); r.position.set(x, y, z); r.rotation.y = -Math.PI / 2; body.add(r);
    put(r, new THREE.CircleGeometry(0.24, 9), m, [0, 0, 0.03]).geometry = can(0.24, 0.24, 0.06, 9).rotateX(Math.PI / 2); put(r, can(0.12, 0.12, 0.08, 8).rotateX(Math.PI / 2), bone, [0, 0, 0.04]);
    for (const s of [-1, 1]) { const t = new THREE.Group(); r.add(t); put(t, box(0.13, 0.5, 0.03), m, [s * 0.09, -0.34, 0], [1, 1, 1], [0, 0, s * 0.18]); swing.push(t); }
  }

  // ── Neck and head, slung low off the front ──
  const neck = new THREE.Group(); neck.position.set(0, 1.95, 1.35); body.add(neck);
  put(neck, ball(9, 7), hide, [0, 0, 0.2], [0.86, 0.84, 0.8]);
  const dewlap = new THREE.Group(); dewlap.position.set(0, -0.4, 0.2); neck.add(dewlap); put(dewlap, ball(7, 6), deep, [0, -0.36, 0], [0.28, 0.62, 0.62]);
  const head = new THREE.Group(); head.position.set(0, 0.02, 0.8); head.scale.setScalar(1.22); neck.add(head);
  put(head, ball(8, 6), hide, [0, 0.12, 0.05], [0.66, 0.56, 0.62]); put(head, can(0.46, 0.6, 0.5, 8).rotateX(Math.PI / 2), hide, [0, 0.08, 0.4], [1.02, 0.82, 1], [0.16, 0, 0]);
  put(head, can(0.34, 0.5, 0.95, 8).rotateX(Math.PI / 2 + 0.36), hide, [0, -0.12, 0.62]); put(head, can(0.1, 0.22, 0.9, 5).rotateX(Math.PI / 2 + 0.36), old, [0, 0.16, 0.62], [1, 0.7, 1]);
  put(head, ball(9, 6), nose, [0, -0.33, 1.04], [0.46, 0.3, 0.32], [0.3, 0, 0]);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.42, 0.4); head.add(jaw); put(jaw, box(0.62, 0.2, 0.72), deep, [0, -0.12, 0.28], [1, 1, 1], [0.12, 0, 0]); for (const s of [-1, 1]) put(jaw, new THREE.ConeGeometry(0.08, 0.24, 5), bone, [s * 0.24, 0.04, 0.58]);
  for (const s of [-1, 1]) {
    // Brow like a shelf; what's under it is not pleased.
    put(head, box(0.52, 0.17, 0.3), mane, [s * 0.36, 0.37, 0.62], [1, 1, 1], [0.1, -s * 0.2, s * 0.5]);
    put(head, ball(8, 6), dark, [s * 0.38, 0.19, 0.55], [0.22, 0.19, 0.16]); put(head, new THREE.SphereGeometry(0.16, 8, 6), eye, [s * 0.38, 0.17, 0.61], [1, 0.78, 0.7]); put(head, box(0.055, 0.14, 0.05), dark, [s * 0.36, 0.16, 0.72]);
    put(head, ball(6, 5), dark, [s * 0.2, -0.27, 1.3], [0.11, 0.08, 0.06]);
    put(head, new THREE.ConeGeometry(0.16, 0.6, 5), hide, [s * 0.76, 0.22, -0.12], [1, 1, 0.6], [0, 0, -s * 1.85]);
    put(head, taper([[s * 0.4, 0.42, 0], [s * 0.78, 0.5, 0]], [0.27, 0.25], 8), mane);
  }
  // The day he lost.
  put(head, box(0.09, 0.62, 0.05), pink, [0.45, 0.22, 0.74], [1, 1, 1], [-0.25, 0.3, 0.35]); put(head, box(0.2, 0.05, 0.05), pink, [0.4, 0.36, 0.74], [1, 1, 1], [0, 0.3, 0.35]); put(head, box(0.2, 0.05, 0.05), pink, [0.5, 0.06, 0.76], [1, 1, 1], [0, 0.3, 0.35]);
  // The long one, and the one he left in somebody's hull.
  put(head, taper([[0.6, 0.48, 0], [1.35, 0.5, 0.12], [1.8, 0.95, 0.42], [1.72, 1.55, 0.72]], [0.24, 0.21, 0.13, 0.015], 8), bone); put(head, taper([[1.05, 0.48, 0.05], [1.22, 0.49, 0.09]], [0.25, 0.245], 8), old);
  put(head, taper([[-0.6, 0.48, 0], [-1.05, 0.5, 0.04], [-1.32, 0.58, 0.12]], [0.24, 0.22, 0.2], 8), bone); put(head, can(0.24, 0.25, 0.3, 8), iron, [-1.32, 0.58, 0.12], [1, 1, 1], [0, 0.4, 1.35]); for (const a of [-0.1, 0.1]) put(head, new THREE.ConeGeometry(0.07, 0.24, 4), old, [-1.55, 0.64 + a, 0.16], [1, 1, 1], [0, 0, 1.4 + a * 4]);
  for (let i = 0; i < 6; i++) put(head, new THREE.ConeGeometry(0.17, 0.5, 5), mane, [(i - 2.5) * 0.14, 0.56 - Math.abs(i - 2.5) * 0.05, 0.3 + (i % 2) * 0.1], [1, 1, 0.7], [2.2, 0, (i - 2.5) * 0.12]);
  const ring = new THREE.Group(); ring.position.set(0, -0.42, 1.26); head.add(ring); put(ring, new THREE.TorusGeometry(0.21, 0.052, 6, 14), gold, [0, -0.15, 0.02]);

  // ── Legs: forelegs like gateposts, hind legs from some smaller animal ──
  const legs = ([[-0.78, 1.45, 0.72, 1], [0.78, 1.45, 0.72, 1], [-0.52, 1.15, -1.32, 0.78], [0.52, 1.15, -1.32, 0.78]] as const).map(([x, y, z, k]) => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x, y, z); knee.position.set(0, -0.62 * (y / 1.45), 0); hip.add(knee); body.add(hip);
    put(hip, can(0.42 * k, 0.27 * k, 0.8 * (y / 1.45), 7), hide, [0, -0.3 * (y / 1.45), 0]); put(knee, can(0.24 * k, 0.2 * k, 0.62 * (y / 1.45), 7), deep, [0, -0.3 * (y / 1.45), 0]); put(knee, can(0.24 * k, 0.32 * k, 0.24, 7), dark, [0, -(y - 0.62 * (y / 1.45)) + 0.12, 0.03]); put(knee, can(0.33 * k, 0.33 * k, 0.06, 7), iron, [0, -(y - 0.62 * (y / 1.45)) + 0.03, 0.03]);
    return { hip, knee };
  });
  const tail = new THREE.Group(); tail.position.set(0, 1.85, -1.95); body.add(tail); put(tail, taper([[0, 0, 0], [0, -0.1, -0.3], [0, -0.75, -0.42], [0, -1.1, -0.4]], [0.09, 0.07, 0.05, 0.05], 5), hide); put(tail, new THREE.ConeGeometry(0.16, 0.5, 5), mane, [0, -1.3, -0.4], [1, 1, 1], [Math.PI, 0, 0]);
  fuse(root);

  // Steam, when he means it.
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xfff6e6, transparent: true, opacity: 0.6, depthWrite: false }), steam = Array.from({ length: 8 }, () => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), steamMat); head.add(o); return o; });
  const stars = new THREE.Group(), shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 0.12 : 0.28; shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const starG = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }); for (let i = 0; i < 5; i++) { const o = put(stars, starG, gold, [Math.sin(i * 1.257) * 1.1, 0, Math.cos(i * 1.257) * 1.1]); o.castShadow = false; } stars.position.set(0, 3.7, 1.5); root.add(stars);

  let fall = 0, run = 0, stride = 0, buck = 0;
  const lerp = THREE.MathUtils.lerp;
  return { root, sync: (p: Prop, t: number, dt: number) => {
    const speed = Math.hypot(p.pos.x - p.prev.x, p.pos.z - p.prev.z) * 120, go = Math.min(1, speed / 6), gallop = THREE.MathUtils.clamp((speed - 10) / 6, 0, 1), air = THREE.MathUtils.clamp((p.pos.y - floor - 0.25) / 1.2, 0, 1), hurt = p.c === 1 ? 1 : 0;
    run += (gallop - run) * Math.min(1, dt * 8); stride += dt * lerp(7 + speed * 0.7, 15, run); buck += (hurt - buck) * Math.min(1, dt * 9);
    fall = p.c > 1 ? Math.min(1, fall + dt * 1.5) : 0;
    const dig = p.b ? Math.sin(p.b * p.b * 16 + p.b * 8) : 0, low = p.a, drop = 1 - (1 - fall) ** 2;
    // Bounding: hips and shoulders trade places. Rearing: everything goes up but his back feet.
    rig.rotation.x = -air * 0.75 + Math.sin(stride) * 0.13 * run + low * 0.07 * (1 - run); rig.position.z = -1.15 - 0.28 * low * (1 - run); rig.position.y = 1.15 + Math.abs(Math.cos(stride)) * 0.16 * run - low * 0.1 * (1 - run);
    root.rotation.z = drop * 1.42 + Math.sin(t * 6) * 0.07 * buck * (1 - drop); if (fall) root.position.y += Math.sin(Math.min(1, fall * 1.3) * Math.PI) * 0.7 + drop * 0.5;
    neck.rotation.x = low * 0.24 - air * 0.5 + buck * 0.35 + Math.sin(t * 1.6) * 0.04; head.rotation.x = low * 0.34 - air * 0.4 + Math.sin(stride) * -0.1 * run; head.rotation.z = Math.sin(t * 5.2) * 0.3 * buck; head.rotation.y = (1 - low) * (1 - buck) * Math.sin(t * 0.9) * 0.16;
    jaw.rotation.x = 0.06 + air * 0.4 + buck * 0.3 + (fall ? 0.4 : 0);
    // Loose parts arrive late.
    const lag = Math.sin(stride - 0.9) * 0.3 * Math.max(run, go * 0.4); dewlap.rotation.x = lag + Math.sin(t * 2) * 0.05; dewlap.rotation.z = Math.sin(t * 5 - 1) * 0.3 * buck; ring.rotation.x = -neck.rotation.x - head.rotation.x + lag * 1.4; swing.forEach((s, i) => { s.rotation.z = lag * 0.9 + Math.sin(t * 3 + i) * 0.08; });
    legs.forEach(({ hip, knee }, i) => {
      const fore = i < 2, walk = Math.sin(stride + (i % 3 ? Math.PI : 0)), bound = Math.sin(stride + (fore ? 0 : Math.PI * 0.9) + (i % 2) * 0.35);
      hip.rotation.x = lerp(walk * 0.45 * go, bound * 1.05, run) - rig.rotation.x * (fore ? 0 : 1); knee.rotation.x = lerp(Math.max(0, -walk) * 0.7 * go, Math.max(0, fore ? -bound : bound) * 1.1 + 0.1, run);
      if (fore) { hip.rotation.x -= air * (0.9 + (i ? 0.35 : 0)); knee.rotation.x += air * 1.5; }
      hip.rotation.z = drop * (i % 2 ? 0.5 : -0.2) + buck * (i % 2 ? 0.16 : -0.16);
    });
    // One hoof tears at the dirt, faster and faster.
    if (p.b) { legs[0].hip.rotation.x = -0.45 + dig * 0.75; legs[0].knee.rotation.x = 0.55 - dig * 0.45; }
    tail.rotation.z = Math.sin(t * (3 + low * 5)) * (0.35 + low * 0.2); tail.rotation.x = -run * 1.2 - low * 0.35;
    eye.color.setHex(p.c ? 0xf6e6c4 : low > 0.5 && Math.sin(t * 22) > 0 ? 0xff4a1c : 0xffd23c);
    stars.visible = p.c > 0; stars.rotation.y = t * 4; stars.position.y = 3.7 - drop * 1.4;
    steam.forEach((o, i) => { const k = (t * 1.9 + i / 8) % 1, s = i % 2 ? 1 : -1; o.visible = low > 0.3 && !p.c; o.position.set(s * (0.2 + k * 0.75), -0.34 - k * 0.12, 1.3 + k * 1.1); o.scale.setScalar(0.07 + Math.sin(k * Math.PI) * 0.2 * low); });
  } };
}

/** A keg off the mining claim, sticks strapped round it. */
export function keg() {
  const root = new THREE.Group(), wood = cel(F.wood), iron = cel(0x4a424c), red = cel(0xe0402a, { emissive: 0xff3000, emissiveIntensity: 0.15 }), cream = cel(0xf6e6c4), put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; root.add(o); return o; };
  put(new THREE.LatheGeometry([[0, 0], [0.8, 0], [1.02, 0.6], [1.06, 0.95], [1.02, 1.3], [0.8, 1.9], [0, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 12), wood, 0, 0, 0);
  for (const [y, r] of [[0.32, 0.95], [1.58, 0.95]]) put(new THREE.CylinderGeometry(r, r, 0.14, 12, 1, true), iron, 0, y, 0);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; put(new THREE.CylinderGeometry(0.17, 0.17, 1.05, 7), red, Math.sin(a) * 1.16, 0.95, Math.cos(a) * 1.16); put(new THREE.CylinderGeometry(0.175, 0.175, 0.16, 7), cream, Math.sin(a) * 1.16, 1.18, Math.cos(a) * 1.16); }
  put(new THREE.TorusGeometry(1.26, 0.05, 5, 20).rotateX(Math.PI / 2), iron, 0, 0.8, 0); put(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), cream, 0, 2.1, 0);
  fuse(root, true);
  return { root, red };
}
