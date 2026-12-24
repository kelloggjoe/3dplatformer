import * as THREE from 'three';
import type { HubLevel, Prop } from '../sim/adventure';
import { pearson } from './antlers';
import { heffer } from './heffer';
import { champion, keg } from './bull';
import { car, thief } from './outlaw';
import { block, line } from './race';
import { EXTRA } from './extras';
import { SHIPYARD } from './shipyard';
import { TUMBLE } from './tumble';
import { bill, canvas } from './paint';
import { teamArt } from './patches';
import { boss, statue } from './vulture';

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const INK = 0x17323d, GOLD = 0xffc93c, CORAL = 0xf0503c, CREAM = 0xfff3e0;
type V3 = [number, number, number];
interface Drawn { root: THREE.Object3D; sync?: (p: Prop, t: number, dt: number, cam: THREE.Camera) => void }

const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...p); o.scale.set(...s); o.rotation.set(...r);
  o.castShadow = true;
  parent.add(o);
  return o;
};
const ball = new THREE.SphereGeometry(1, 20, 14), cube = new THREE.BoxGeometry(1, 1, 1), can = new THREE.CylinderGeometry(1, 1, 1, 24), cone = new THREE.ConeGeometry(1, 1, 16);
// Every hub draws with these, so changing hubs must not free them.
for (const g of [ball, cube, can, cone]) g.userData.shared = true;
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

/** A cowboy hat, brim rolled up at the sides. */
export function hatGeometry() {
  const crown = [[0, 0.44], [0.13, 0.43], [0.24, 0.47], [0.28, 0.42], [0.34, 0.1], [0.36, 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
  const c = new THREE.LatheGeometry(crown.reverse(), 24), brim = new THREE.CylinderGeometry(0.74, 0.7, 0.05, 32, 1), top = brim.getAttribute('position');
  const roll = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, a.getY(i) + Math.max(0, Math.abs(x) - 0.3) ** 2 * 1.5 - Math.max(0, Math.abs(z) - 0.4) ** 2 * 0.6); a.setZ(i, z * 0.92); } };
  roll(top);
  brim.computeVertexNormals();
  return [c, brim];
}
export function starShape(r = 0.4, inner = 0.45, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) { const a = (i / points) * Math.PI, k = i % 2 ? r * inner : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.03);
}
/** One badge per hub, a New York club on each. Shared by the pickup and the player's hat. */
export function badge(i: number) {
  const g = new THREE.Group(), rim = mat([0x0f2347, 0xf26a21, 0xc5ccd3, 0xd79a2b][i], { roughness: 0.9 }), piece = i === 3 ? 6 : i, art = canvas(256, 256, (x) => { x.scale(2.56, 2.56); teamArt(x, piece); }); art.anisotropy = 8;
  // Drawn again once the lettering has arrived.
  void document.fonts?.load('700 40px "Barlow Condensed"').then(() => { const x = (art.image as HTMLCanvasElement).getContext('2d')!; x.setTransform(2.56, 0, 0, 2.56, 0, 0); teamArt(x, piece); art.needsUpdate = true; }).catch(() => {});
  const face = new THREE.MeshStandardMaterial({ map: art, roughness: 0.85, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.18 }), m = (geo: THREE.BufferGeometry, k: THREE.Material, z = 0) => { const o = new THREE.Mesh(geo, k); o.position.z = z; o.castShadow = true; g.add(o); return o; };
  m(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 28).rotateX(Math.PI / 2), rim); m(new THREE.TorusGeometry(0.5, 0.03, 8, 32), rim, 0.02);
  m(new THREE.CircleGeometry(0.5, 32), face, 0.045); m(new THREE.CircleGeometry(0.5, 32).rotateY(Math.PI), face, -0.045);
  return g;
}

const glowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying float h, z; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying float h, z; void main(){ gl_FragColor = vec4(1., .78, .2, .42 * pow(1. - h, 1.5) * smoothstep(7., 20., z)); }',
});
/** Chevrons marching toward where the danger ends. */
const laneMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  uniforms: { t: { value: 0 }, len: { value: 1 }, hot: { value: 0 }, fill: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform float t, len, hot, fill;
    void main(){
      float y = u.y * len, x = abs(u.x - .5) * 2.;
      float c = fract((y + x * 1.3) * .42 - t * 2.6);
      float edge = smoothstep(.86, .9, x), chev = smoothstep(.42, .46, c) * (1. - smoothstep(.72, .76, c));
      // Both will flatten you. The bright one ends at a keg.
      vec3 k = mix(vec3(.62, .05, .1), vec3(.95, .16, .03), hot), rim = vec3(.1, .03, .12);
      float out0 = smoothstep(.93, .95, x), mark = chev * (1. - out0); k = mix(k, mix(vec3(.95, .45, .35), vec3(1., .82, .2), hot), mark); k = mix(k, rim, out0);
      float a = max(max(edge, mark), .62);
      a *= step(u.y, fill) * .9 + .1;
      gl_FragColor = vec4(k, a);
      #include <colorspace_fragment>
    }`,
});

const KINDS: Record<string, (q: Prop, hub: HubLevel) => Drawn> = {
  ...EXTRA, ...TUMBLE, ...SHIPYARD,
  hat(q) {
    const seen = new THREE.Vector3();
    const root = new THREE.Group(), spin = new THREE.Group(), gold = mat(0xffc21f, { roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.35 }), band = mat(CORAL);
    const ghost = mat(0x9fc4cc, { transparent: true, opacity: 0.45 });
    const parts = hatGeometry().map((g) => mesh(spin, g, gold));
    parts.push(mesh(spin, new THREE.TorusGeometry(0.352, 0.03, 8, 28).rotateX(Math.PI / 2), band, [0, 0.09, 0]));
    spin.scale.setScalar(1.15);
    root.add(spin);
    return { root, sync: (p, t, _dt, cam) => {
      spin.position.y = Math.sin(t * 2.2) * 0.12;
      spin.rotation.z = 0.14;
      const had = p.a > 0;
      parts.forEach((m, i) => { m.material = had ? ghost : i < 2 ? gold : band; m.castShadow = !had; });
      root.getWorldPosition(seen); spin.visible = !had || !cam || cam.position.distanceTo(seen) > 6;
    } };
  },
  patch(q, hub) {
    const root = badge(hub.index);
    root.scale.setScalar(1.1);
    return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.1; } };
  },
  stake() {
    const root = new THREE.Group(), post = new THREE.Group(), lit = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.5 });
    mesh(post, can, mat(0x9a6a3a), [0, 0.5, 0], [0.32, 1, 0.32]);
    mesh(post, can, lit, [0, 1.05, 0], [0.5, 0.18, 0.5]);
    mesh(root, can, mat(INK), [0, 0.03, 0], [0.8, 0.06, 0.8]).castShadow = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.5, 40).rotateX(-Math.PI / 2), flat(GOLD, 0.8));
    ring.position.y = 0.03;
    const beam = mesh(root, new THREE.CylinderGeometry(0.42, 0.2, 1.7, 12, 1, true), glowMat, [0, 2, 0]);
    beam.castShadow = false;
    root.add(post, ring);
    return { root, sync: (p, t) => { post.position.y = -0.95 * p.a; ring.visible = beam.visible = p.a < 0.5; ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06); lit.emissiveIntensity = p.a < 0.5 ? 0.5 : 0; } };
  },
  gong() {
    const root = new THREE.Group(), g = new THREE.Group();
    mesh(g, can, mat(CORAL, { emissive: CORAL, emissiveIntensity: 0.3 }), [0, 0.22, 0], [0.9, 0.44, 0.9]);
    mesh(root, can, mat(INK), [0, 0.04, 0], [1.25, 0.08, 1.25]);
    root.add(g);
    return { root, sync: (p) => { g.position.y = -0.3 * p.a; } };
  },
  plate(q) {
    const root = new THREE.Group(), m = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.3 });
    const o = mesh(root, cube, m, [0, 0.03, 0], [q.size * 2, 0.1, 1.6]);
    o.castShadow = false; o.receiveShadow = true; o.rotation.x = q.b;
    return { root, sync: (p) => { m.color.set(p.a ? 0x3aa394 : GOLD); m.emissiveIntensity = p.a ? 0.1 : 0.3; } };
  },
  gate(q) {
    const root = new THREE.Group(), w = q.size, wood = mat(0x8a5a34), off = mat(0x4a6670), on = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.7 });
    mesh(root, cube, wood, [0, 9.3, 0], [w + 6, 1.5, 0.9]);
    const [crown, brim] = hatGeometry();
    const lamps = [0, 1, 2, 3, 4].map((i) => { const h = new THREE.Group(); h.position.set((i - 2) * 1.7, 9.05, 0); h.scale.setScalar(1.05); mesh(h, crown, off, [0, 0, 0.42]); mesh(h, brim, off, [0, 0, 0.42]); root.add(h); return h; });
    return { root, sync: (p) => lamps.forEach((h, i) => h.children.forEach((c) => { (c as THREE.Mesh).material = i < p.b ? on : off; })) };
  },
  bomb() {
    const { root, red } = keg();
    const spark = mesh(root, ball, new THREE.MeshBasicMaterial({ color: 0xffe28a }), [0, 2.5, 0], [0.16, 0.16, 0.16]);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 40).rotateX(-Math.PI / 2), flat(0xff3a14, 0.85));
    ring.position.y = 0.04;
    root.add(ring);
    // Bars that come up while he is raging.
    const cage = new THREE.Group(), iron = mat(0x2a3a42);
    for (let i = 0; i < 9; i++) mesh(cage, can, iron, [Math.sin(i * 0.7) * 1.55, 1.3, Math.cos(i * 0.7) * 1.55], [0.09, 2.6, 0.09]);
    mesh(cage, new THREE.TorusGeometry(1.55, 0.1, 8, 28).rotateX(Math.PI / 2), iron, [0, 2.6, 0]);
    root.add(cage);
    return { root, sync: (p, t) => { cage.visible = p.b > 0.02; cage.position.y = -2.7 * (1 - p.b); red.emissiveIntensity = p.a ? 0.9 + Math.sin(t * 30) * 0.5 : 0.15; ring.visible = p.a > 0; spark.scale.setScalar(0.13 + Math.abs(Math.sin(t * 13)) * 0.08); } };
  },
  bull: (_, hub) => champion(hub),
  lane() {
    const m = laneMat(), g = new THREE.PlaneGeometry(3, 1).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 0.5), root = new THREE.Group(), o = new THREE.Mesh(g, m);
    o.renderOrder = 1; o.position.y = 0.04;
    root.add(o);
    return { root, sync: (p, t) => { o.scale.z = p.size; o.scale.x = p.c || 1; m.uniforms.t.value = t; m.uniforms.len.value = p.size; m.uniforms.hot.value = p.b; m.uniforms.fill.value = 0.12 + p.a * 0.9; } };
  },
  shock() {
    const root = new THREE.Group(), r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0431f, side: THREE.DoubleSide }));
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 0.12, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc93c, side: THREE.DoubleSide }));
    r.position.y = 0.25; foot.position.y = 0.06;
    root.add(r, foot);
    return { root, sync: (p) => { r.scale.set(p.size, 1, p.size); foot.scale.set(p.size, 1, p.size); } };
  },
  /** A circle on the floor that fills up as the blow comes down. */
  mark() {
    // Drawn over anything painted on the floor, with a dark and a pale edge so one of them shows on any colour.
    const root = new THREE.Group(), lay = (r0: number, r1: number, m: THREE.Material, y: number, o: number) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2), m); q.position.y = y; q.renderOrder = o; root.add(q); return q; };
    const hot = flat(0xff3a1c, 0.98), body = flat(0xff5a2c, 0.8);
    lay(0.97, 1.05, flat(0x1a0820, 0.9), 0.05, 4); lay(0.83, 1, hot, 0.055, 6); lay(0.795, 0.835, flat(0xfff0d0, 0.95), 0.06, 7);
    const fill = lay(0, 0.8, body, 0.045, 5);
    return { root, sync: (p, t) => {
      root.scale.set(p.size, 1, p.size); fill.scale.setScalar(Math.max(0.02, p.a));
      // Stopped moving: it blinks.
      const set = p.b > 0 && Math.sin(t * 45) > 0; hot.color.setHex(set ? 0xfff0d0 : 0xff3a1c); body.color.setHex(set ? 0xffa040 : 0xff5a2c);
    } };
  },
  boots() {
    const root = new THREE.Group(), l = mat(0x80502b), brass = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.6 });
    for (const s of [-1, 1]) {
      mesh(root, can, l, [s * 0.28, 0.25, 0], [0.18, 0.6, 0.18]); mesh(root, ball, l, [s * 0.28, -0.05, 0.16], [0.18, 0.14, 0.32]);
      mesh(root, starShape(0.2, 0.4, 7), brass, [s * 0.28, 0, -0.3], [1, 1, 1], [0, Math.PI / 2, 0]);
    }
    root.scale.setScalar(1.3);
    return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.12; } };
  },
  poncho() {
    const root = new THREE.Group();
    for (const [y, r0, r1, c] of [[0.35, 0.2, 0.4, 0xead8b8], [0.05, 0.4, 0.62, 0xead8b8], [-0.17, 0.62, 0.7, 0xc15333], [-0.32, 0.7, 0.78, 0x345447]] as const) mesh(root, new THREE.CylinderGeometry(r0, r1, y > 0 ? 0.32 : 0.15, 24, 1, true), mat(c, { side: THREE.DoubleSide }), [0, y, 0]);
    return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.12; } };
  },
  blank: () => ({ root: new THREE.Group() }),
  /** Rides the rail in a stolen hat, sack over the shoulder. */
  thief() {
    const gold = mat(0xffc21f, { roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.35 }), hat = new THREE.Group(); for (const q of hatGeometry()) mesh(hat, q, gold);
    return thief(hat);
  },
  water(q) {
    const root = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2b86a8, roughness: 0.15, transparent: true, opacity: 0.86, emissive: 0x0f4a63, emissiveIntensity: 0.6 });
    const g = new THREE.PlaneGeometry(q.size, q.size, 16, 16).rotateX(-Math.PI / 2), o = new THREE.Mesh(g, m), at = g.getAttribute('position');
    root.add(o);
    return { root, sync: (_, t) => { for (let i = 0; i < at.count; i++) at.setY(i, Math.sin(at.getX(i) * 1.1 + t * 3) * 0.13 + Math.sin(at.getZ(i) * 1.4 - t * 2.3) * 0.11); at.needsUpdate = true; g.computeVertexNormals(); } };
  },
  glass(q) {
    const root = new THREE.Group(), frame = mat(0x8fb0b4, { transparent: true, opacity: 0.55 }), pane = mesh(root, new THREE.PlaneGeometry(q.size, q.a), new THREE.MeshBasicMaterial({ color: 0xbfe6ee, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), [0, q.a / 2, 0]);
    pane.castShadow = false;
    for (const x of [-2, 2]) mesh(root, cube, frame, [x, q.a / 2, 0], [0.1, q.a, 0.1]).castShadow = false;
    for (let y = 4; y < q.a; y += 6.5) mesh(root, cube, frame, [0, y, 0], [q.size, 0.1, 0.1]).castShadow = false;
    return { root };
  },
  statue: (q) => statue(q.a),
  antlers: () => pearson(),
  heffer: () => heffer(),
  /** Streaks blowing across the table, and a good deal of money. */
  gust(q) {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }), note = new THREE.MeshBasicMaterial({ map: bill(), side: THREE.DoubleSide }), paper = new THREE.PlaneGeometry(0.9, 0.45);
    const bits = Array.from({ length: 58 }, (_, i) => { const cash = i % 3 === 0, o = mesh(root, cash ? paper : cube, cash ? note : m, [((i * 7.31) % 1.9 - 0.95) * q.size, 0.25 + ((i * 1.7) % 1) * 3.4, 0], cash ? [1, 1, 1] : [0.09, 0.05, 1]); o.castShadow = false; return o; });
    return { root, sync: (p, t) => { m.opacity = 0.2 + p.a * 0.5; bits.forEach((o, i) => { const v = p.a < 1 ? 9 : 30; o.position.z = ((t * v + i * 9.7) % (q.size * 2)) - q.size; if (i % 3) o.scale.z = 1 + p.a * 3; else o.rotation.set(t * 7 + i, i, t * 5 + i); }); } };
  },
  vulture: () => boss(),
  spark() {
    const root = new THREE.Group(), core = mesh(root, new THREE.IcosahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })), hot = mesh(root, new THREE.IcosahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: 0xff7a1c, transparent: true, opacity: 0.6 }));
    return { root, sync: (_, t) => { core.rotation.set(t * 9, t * 13, 0); hot.rotation.set(-t * 11, t * 7, t * 5); hot.scale.setScalar(1 + Math.sin(t * 31) * 0.25); } };
  },
  fuse(q) {
    const root = new THREE.Group(), c = new THREE.CurvePath<THREE.Vector3>(), p = q.path!;
    for (let i = 1; i < p.length; i++) c.add(new THREE.LineCurve3(p[i - 1], p[i]));
    mesh(root, new THREE.TubeGeometry(c as unknown as THREE.Curve<THREE.Vector3>, 160, 0.11, 6), mat(0x8a5a34)).castShadow = false;
    return { root };
  },
  car: (q) => car(q),
  block: () => block(),
  line: (_, hub) => line(hub),
  /** A burning floor with a hole or two in it. */
  fan(q) {
    const root = new THREE.Group(), step = (Math.PI * 2) / q.c, clear = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }), hot = clear(0xf0431f), rim = clear(0xffe0b8);
    for (let i = 0; i < q.c; i++) {
      const a = i * step + q.b, b = (i + 1) * step - q.b;
      // RingGeometry measures from +x toward +y; laid flat, that is a quarter turn off our headings.
      const g = new THREE.RingGeometry(0.01, q.size, 48, 1, a, b - a).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).scale(-1, 1, 1);
      const m = mesh(root, g, hot); m.castShadow = false;
      for (const e of [a, b]) mesh(root, cube, rim, [Math.sin(e) * q.size / 2, 0, Math.cos(e) * q.size / 2], [0.12, 0.12, q.size], [0, e, 0]).castShadow = false;
    }
    // Only the one you're about to reach glows. The rest are a hint of what's coming.
    return { root, sync: (p) => { hot.opacity = 0.1 + p.a * 0.72; rim.opacity = 0.12 + p.a * 0.88; } };
  },
  /** A line of dots, for showing a way through the air. */
  trail(q) {
    const root = new THREE.Group(), c = new THREE.CatmullRomCurve3(q.path!, false, 'centripetal'), n = Math.round(c.getLength() / 1.7), dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) dots.setMatrixAt(i, m.setPosition(c.getPointAt((i + 0.5) / n)));
    dots.frustumCulled = false;
    root.add(dots);
    return { root };
  },
  /** A twister off with somebody's winnings: notes and cards going round, wider toward the top. */
  storm(q) {
    const root = new THREE.Group(), n = 150, notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: bill(), side: THREE.DoubleSide }), n), deck = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshBasicMaterial({ color: 0xffeed0, side: THREE.DoubleSide }), 40), o = new THREE.Object3D();
    const wind = new THREE.MeshBasicMaterial({ color: 0xb8a0ff, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }), hoops = Array.from({ length: 9 }, (_, i) => { const h = mesh(root, new THREE.TorusGeometry(q.size * (0.45 + 0.6 * (i / 8)), 0.06, 5, 36, 4.2).rotateX(Math.PI / 2), wind, [0, 1 + i * 2, 0]); h.castShadow = false; return h; });
    for (const m of [notes, deck]) { m.frustumCulled = false; root.add(m); }
    for (let i = 0; i < 40; i++) deck.setColorAt(i, new THREE.Color([0xfff0d8, 0xe02848, 0x2a3a9a][i % 3]));
    return { root, sync: (p, t) => {
      hoops.forEach((h, i) => { h.rotation.set(Math.sin(t * 2 + i) * 0.1, t * (5 + p.a * 4) + i * 1.3, 0); });
      for (const [m, count, k] of [[notes, n, 0], [deck, 40, 3]] as const) { for (let i = 0; i < count; i++) { const u = (i * 0.618 + t * 0.1 * (1 + p.a)) % 1, r = q.size * (0.5 + 0.62 * u) + Math.sin(i * 5.1) * 0.4, a = i * 2.4 + k + t * (4.4 + p.a * 3 - u * 1.5); o.position.set(Math.sin(a) * r, 0.5 + u * 17, Math.cos(a) * r); o.rotation.set(t * 5 + i, a, t * 3 + i * 2); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }
    } };
  },
  star() {
    const root = new THREE.Group();
    mesh(root, starShape(0.7), mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.6, metalness: 0.2 }));
    return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.12; root.rotation.y = Math.sin(t * 1.4) * 0.9; root.scale.setScalar(1.35); } };
  },
};
export { KINDS, mat, mesh, ball, cube, can, cone, flat, starShape as star, INK, GOLD, CORAL, CREAM };
export type { Drawn };

const SETTLED = new Set('mite beast chimney lantern hoop hat jar teach crate bomb bone burrow bellbuoy skiff reel felt fan statue tumbler startgate finish well pond heffer antlers cowboy jalopy surge halo stake patch'.split(' '));
/** Draws everything in a hub that isn't solid ground. */
export class PropsView {
  private all: { p: Prop; d: Drawn; r: number }[]; private view = new THREE.Frustum(); private m = new THREE.Matrix4(); private ball = new THREE.Sphere();
  constructor(scene: THREE.Scene, hub: HubLevel) {
    this.all = hub.props.map((p) => {
      const make = KINDS[p.kind];
      if (!make) throw new Error(`no drawing for ${p.kind}`);
      const d = make(p, hub);
      scene.add(d.root);
      // How big it is, with room for what it does. None at all means it goes where it likes, so it's always drawn.
      const box = SETTLED.has(p.kind) ? new THREE.Box3().setFromObject(d.root) : null, r = box && !box.isEmpty() ? Math.max(...[box.min, box.max].map((v) => v.length())) * 1.3 + 2 : 0;
      return { p, d, r: r < 40 ? r : 0 };
    });
  }
  update(dt: number, alpha: number, t: number, cam: THREE.Camera, far = 1) {
    cam.updateMatrixWorld(); this.view.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const { p, d, r } of this.all) {
      d.root.visible = p.on;
      if (!p.on) continue;
      d.root.position.lerpVectors(p.prev, p.pos, alpha);
      d.root.rotation.y = p.prevYaw + Math.atan2(Math.sin(p.yaw - p.prevYaw), Math.cos(p.yaw - p.prevYaw)) * alpha;
      d.sync?.(p, t, dt, cam);
      if (r) {
        // Behind you and too far for its shadow to reach, or a speck.
        const away = d.root.position.distanceTo(cam.position); this.ball.center.copy(d.root.position); this.ball.radius = r;
        if (away > r * 150 * far || (away > 45 + r && !this.view.intersectsSphere(this.ball))) d.root.visible = false;
      }
    }
  }
}
