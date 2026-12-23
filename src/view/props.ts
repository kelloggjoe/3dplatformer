import * as THREE from 'three';
import type { HubLevel, Prop } from '../sim/adventure';

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const INK = 0x17323d, GOLD = 0xffc93c, CORAL = 0xf0503c, CREAM = 0xfff3e0, HIDE = 0x6b3a2a;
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
/** One badge per hub: horseshoe, wheel, feather. Shared by the pickup and the player's hat. */
export function badge(i: number) {
  const g = new THREE.Group(), back = mat([0xc15333, 0x345447, 0x3a5a8c][i], { roughness: 0.9 }), thread = mat(0xfff0d0, { roughness: 0.8 });
  const m = (geo: THREE.BufferGeometry, k: THREE.Material, z = 0) => { const o = new THREE.Mesh(geo, k); o.position.z = z; o.castShadow = true; g.add(o); return o; };
  m(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 28).rotateX(Math.PI / 2), back);
  m(new THREE.TorusGeometry(0.45, 0.035, 8, 28), thread, 0.04);
  if (i === 0) m(new THREE.TorusGeometry(0.22, 0.07, 8, 20, Math.PI * 1.45).rotateZ(-Math.PI * 0.225 - Math.PI / 2 + Math.PI / 2), thread, 0.06);
  else if (i === 1) { m(new THREE.TorusGeometry(0.24, 0.05, 8, 24), thread, 0.06); for (let k = 0; k < 3; k++) m(new THREE.BoxGeometry(0.46, 0.05, 0.05).rotateZ((k * Math.PI) / 3), thread, 0.06); }
  else { const f = m(new THREE.SphereGeometry(0.3, 14, 8), thread, 0.05); f.scale.set(0.35, 1, 0.2); f.rotation.z = -0.6; m(new THREE.BoxGeometry(0.04, 0.7, 0.05).rotateZ(-0.6), thread, 0.07); }
  return g;
}

const glowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(1., .78, .2, .42 * pow(1. - h, 1.5)); }',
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
      vec3 k = mix(vec3(.09, .2, .24), vec3(.94, .22, .08), hot);
      float a = max(edge, chev * .75) * .75 + .16;
      a *= step(u.y, fill) * .9 + .1;
      gl_FragColor = vec4(k, a);
      #include <colorspace_fragment>
    }`,
});

const KINDS: Record<string, (q: Prop, hub: HubLevel) => Drawn> = {
  hat(q) {
    const root = new THREE.Group(), spin = new THREE.Group(), gold = mat(0xffc21f, { roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.35 }), band = mat(CORAL);
    const ghost = mat(0x9fc4cc, { transparent: true, opacity: 0.45 });
    const parts = hatGeometry().map((g) => mesh(spin, g, gold));
    parts.push(mesh(spin, new THREE.TorusGeometry(0.352, 0.03, 8, 28).rotateX(Math.PI / 2), band, [0, 0.09, 0]));
    spin.scale.setScalar(1.15);
    root.add(spin);
    const beam = mesh(root, new THREE.CylinderGeometry(0.28, 0.28, 34, 16, 1, true), glowMat, [0, 17.6, 0]);
    beam.castShadow = false;
    return { root, sync: (p, t) => {
      spin.position.y = Math.sin(t * 2.2) * 0.12;
      spin.rotation.z = 0.14;
      const had = p.a > 0;
      parts.forEach((m, i) => { m.material = had ? ghost : i < 2 ? gold : band; m.castShadow = !had; });
      // Secrets don't give themselves away.
      beam.visible = !had && !q.b;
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
    const beam = mesh(root, new THREE.CylinderGeometry(0.2, 0.2, 18, 12, 1, true), glowMat, [0, 10, 0]);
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
    const lamps = [0, 1, 2, 3, 4].map((i) => { const h = new THREE.Group(); h.position.set((2 - i) * 2.1, 9.05, 0); h.scale.setScalar(1.25); mesh(h, crown, off, [0, 0, 0.42]); mesh(h, brim, off, [0, 0, 0.42]); root.add(h); return h; });
    return { root, sync: (p) => lamps.forEach((h, i) => h.children.forEach((c) => { (c as THREE.Mesh).material = i < p.b ? on : off; })) };
  },
  bomb() {
    const root = new THREE.Group(), red = mat(CORAL, { emissive: 0xff3000, emissiveIntensity: 0.15 });
    mesh(root, new THREE.TorusGeometry(1.17, 0.12, 8, 28).rotateX(Math.PI / 2), red, [0, 0.9, 0]);
    mesh(root, can, red, [0, 2.1, 0], [0.3, 0.35, 0.3]);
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
  bull() {
    const root = new THREE.Group(), hide = mat(HIDE, { roughness: 0.85 }), dark = mat(0x3a1f1a), bone = mat(0xfff0d6), eye = mat(0xffd23c, { emissive: 0xffb000, emissiveIntensity: 1 });
    const body = new THREE.Group();
    mesh(body, ball, hide, [0, 1.55, 0.35], [1.15, 1.15, 1.3]);
    mesh(body, ball, hide, [0, 1.35, -0.95], [0.85, 0.85, 1.1]);
    mesh(body, cube, mat(0xc15333), [0, 1.95, -0.7], [1.5, 0.9, 1.1]);
    const head = new THREE.Group();
    head.position.set(0, 1.75, 1.5);
    mesh(head, ball, dark, [0, 0, 0.2], [0.62, 0.6, 0.72]);
    mesh(head, ball, mat(0xc98a6a), [0, -0.22, 0.75], [0.42, 0.32, 0.3]);
    mesh(head, new THREE.TorusGeometry(0.17, 0.045, 8, 20), mat(GOLD), [0, -0.42, 1]);
    for (const s of [-1, 1]) {
      mesh(head, new THREE.TorusGeometry(0.75, 0.13, 8, 16, Math.PI * 0.62), bone, [s * 0.55, 0.62, 0.25], [1, 1, 1], [0, 0, s > 0 ? -Math.PI / 2 : Math.PI * 0.88]);
      mesh(head, ball, eye, [s * 0.3, 0.16, 0.78], [0.1, 0.12, 0.08]);
    }
    body.add(head);
    const legs = ([[-0.7, 0.9], [0.7, 0.9], [-0.55, -1.3], [0.55, -1.3]] as const).map(([x, z]) => mesh(root, can, dark, [x, 0.4, z], [0.24, 0.85, 0.24]));
    const tail = mesh(body, can, dark, [0, 1.5, -2.1], [0.07, 1, 0.07], [0.7, 0, 0]);
    const stars = new THREE.Group();
    for (let i = 0; i < 4; i++) mesh(stars, starShape(0.22), mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.6 }), [Math.sin(i * 1.57), 0, Math.cos(i * 1.57)]);
    stars.position.set(0, 3.2, 1.3);
    root.add(body, stars);
    return { root, sync: (p, t) => {
      const moved = Math.hypot(p.pos.x - p.prev.x, p.pos.z - p.prev.z) * 120, k = Math.min(1, moved / 10);
      head.rotation.x = p.a * 0.75; head.position.y = 1.75 - p.a * 0.5;
      body.rotation.x = p.a * 0.1;
      root.rotation.z = p.c > 1 ? Math.min(1.5, root.rotation.z + 0.08) : p.c ? Math.sin(t * 6) * 0.09 : 0;
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * (8 + moved) + (i % 3 ? Math.PI : 0)) * 0.7 * k; l.position.y = 0.4; });
      // Pawing the dirt: one hoof, faster and faster.
      if (p.b) { legs[0].rotation.x = -0.5 + Math.sin(p.b * p.b * 16 + p.b * 8) * 0.8; legs[0].position.y = 0.55; body.position.z = -0.25 * p.a; } else body.position.z = 0;
      tail.rotation.z = Math.sin(t * 5) * 0.4;
      stars.visible = p.c > 0; stars.rotation.y = t * 4;
      stars.children.forEach((c) => { c.rotation.y = -t * 4; });
      eye.emissiveIntensity = 0.6 + p.a * 2;
    } };
  },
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
    const root = new THREE.Group(), rim = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), flat(0xe8401c, 0.95)), fill = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48).rotateX(-Math.PI / 2), flat(0xf0503c, 0.45));
    rim.position.y = 0.05; fill.position.y = 0.045;
    root.add(rim, fill);
    return { root, sync: (p) => { root.scale.set(p.size, 1, p.size); fill.scale.setScalar(Math.max(0.02, p.a)); } };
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
    const root = new THREE.Group(), g = new THREE.Group(), coat = mat(0x5a3f8a), skin = mat(0xc98a6a), dark = mat(0x2a2030), gold = mat(0xffc21f, { roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.35 });
    mesh(g, cone, coat, [0, 0.75, 0], [0.42, 1, 0.42]); mesh(g, ball, skin, [0, 1.3, 0], [0.27, 0.27, 0.27]);
    mesh(g, cube, dark, [0, 1.32, 0.2], [0.44, 0.12, 0.2]);
    mesh(g, ball, mat(0xd8c090), [-0.3, 0.95, -0.38], [0.36, 0.42, 0.36]);
    for (const s of [-1, 1]) { mesh(g, can, dark, [0.02, 0.18, s * 0.26], [0.09, 0.36, 0.09]); mesh(g, can, coat, [s * 0.42, 0.95, 0], [0.08, 0.5, 0.08], [0, 0, s * 1]); }
    const hat = new THREE.Group(); for (const q of hatGeometry()) mesh(hat, q, gold); hat.position.y = 1.5; hat.scale.setScalar(0.85); g.add(hat);
    const beam = mesh(root, new THREE.CylinderGeometry(0.28, 0.28, 34, 16, 1, true), glowMat, [0, 19, 0]); beam.castShadow = false;
    root.add(g);
    return { root, sync: (p, t) => { g.rotation.z = Math.sin(t * 5) * 0.1; g.rotation.x = p.a ? 0.35 + Math.sin(t * 14) * 0.08 : 0.12; hat.rotation.y = t * 0.6; } };
  },
  water(q) {
    const root = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2b86a8, roughness: 0.15, transparent: true, opacity: 0.86, emissive: 0x0f4a63, emissiveIntensity: 0.6 });
    const g = new THREE.PlaneGeometry(q.size, q.size, 16, 16).rotateX(-Math.PI / 2), o = new THREE.Mesh(g, m), at = g.getAttribute('position');
    root.add(o);
    return { root, sync: (_, t) => { for (let i = 0; i < at.count; i++) at.setY(i, Math.sin(at.getX(i) * 1.1 + t * 3) * 0.13 + Math.sin(at.getZ(i) * 1.4 - t * 2.3) * 0.11); at.needsUpdate = true; g.computeVertexNormals(); } };
  },
  glass(q) {
    const root = new THREE.Group(), frame = mat(INK), pane = mesh(root, new THREE.PlaneGeometry(q.size, q.a), new THREE.MeshBasicMaterial({ color: 0xbfe6ee, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), [0, q.a / 2, 0]);
    pane.castShadow = false;
    for (const x of [-2, 2]) mesh(root, cube, frame, [x, q.a / 2, 0], [0.16, q.a, 0.16]).castShadow = false;
    for (let y = 4; y < q.a; y += 6.5) mesh(root, cube, frame, [0, y, 0], [q.size, 0.16, 0.16]).castShadow = false;
    return { root };
  },
  /** A stone cowboy, one arm out. */
  statue(q) {
    const root = new THREE.Group(), stone = mat(0xb9b2a0, { roughness: 0.95 }), dark = mat(0x8f8a7c, { roughness: 0.95 });
    mesh(root, can, stone, [0, 1.5, 0], [0.42, 1.4, 0.42]); mesh(root, cone, dark, [0, 2.1, 0], [0.75, 1.1, 0.75]); mesh(root, ball, stone, [0, 2.85, 0], [0.33, 0.36, 0.33]);
    const hat = new THREE.Group(); for (const g of hatGeometry()) mesh(hat, g, dark); hat.position.y = 3.08; root.add(hat);
    const arm = new THREE.Group(); arm.position.set(0, 2.35, 0); arm.rotation.x = -q.a; root.add(arm);
    mesh(arm, can, stone, [0, 0, 1.1], [0.15, 1.9, 0.15], [Math.PI / 2, 0, 0]); mesh(arm, cone, mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.4 }), [0, 0, 2.35], [0.26, 0.7, 0.26], [Math.PI / 2, 0, 0]);
    mesh(root, can, stone, [-0.55, 1.75, 0], [0.13, 1.1, 0.13], [0, 0, -0.35]);
    return { root };
  },
  /** Streaks blowing across the floor. */
  gust(q) {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    const bits = Array.from({ length: 46 }, (_, i) => { const o = mesh(root, cube, m, [((i * 7.31) % 1.9 - 0.95) * q.size, 0.25 + ((i * 1.7) % 1) * 3.4, 0], [0.09, 0.05, 1]); o.castShadow = false; return o; });
    return { root, sync: (p, t) => { m.opacity = 0.2 + p.a * 0.5; bits.forEach((o, i) => { const v = p.a < 1 ? 9 : 30; o.position.z = ((t * v + i * 9.7) % (q.size * 2)) - q.size; o.scale.z = 1 + p.a * 3; }); } };
  },
  buzzard() {
    const root = new THREE.Group(), tilt = new THREE.Group(), coat = mat(0x3b2a35, { roughness: 0.9 }), wing = mat(0x4a3340, { roughness: 0.9 }), tip = mat(0x1f1722), skin = mat(0xd8705c), ruff = mat(0xf0e4cc), beak = mat(GOLD, { roughness: 0.35 }), eye = mat(0xffe25a, { emissive: 0xffc000, emissiveIntensity: 1 });
    root.add(tilt);
    mesh(tilt, ball, coat, [0, 0, 0], [1.55, 1.35, 2.7]);
    mesh(tilt, new THREE.TorusGeometry(0.85, 0.42, 10, 22), ruff, [0, 0.1, 2.35], [1, 1, 1.2]);
    const head = new THREE.Group(); head.position.set(0, 0.25, 3.1); tilt.add(head);
    mesh(head, ball, skin, [0, 0, 0], [0.72, 0.72, 0.82]);
    mesh(head, cone, beak, [0, -0.12, 1.25], [0.36, 1.7, 0.42], [Math.PI / 2 + 0.12, 0, 0]);
    for (const s of [-1, 1]) { mesh(head, ball, eye, [s * 0.42, 0.24, 0.55], [0.17, 0.2, 0.14]); mesh(head, cube, tip, [s * 0.42, 0.47, 0.6], [0.52, 0.14, 0.24], [0, 0, s * 0.45]); }
    const tail = new THREE.Group(); tail.position.set(0, 0.1, -2.4); tilt.add(tail);
    for (const s of [-1, 0, 1]) mesh(tail, cube, s ? wing : tip, [s * 0.6, 0, -1], [0.75, 0.14, 2.3], [0, s * 0.25, 0]);
    // Where to land.
    const sore = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.6 }), aim = new THREE.Group(); aim.position.set(0, 1.3, -0.9); tilt.add(aim);
    mesh(aim, new THREE.TorusGeometry(0.95, 0.12, 8, 30).rotateX(Math.PI / 2), sore); mesh(aim, starShape(0.6), sore, [0, 0.02, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    const ring = mesh(root, new THREE.CylinderGeometry(1.3, 1.3, 9, 24, 1, true), glowMat, [0, 6.6, 0]); ring.castShadow = false;
    const wings = [-1, 1].map((s) => {
      const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 1.1, 0.5, 0.3); b.position.set(s * 3.3, 0, 0);
      mesh(a, cube, wing, [s * 1.7, 0, 0], [3.5, 0.24, 2.6]);
      mesh(b, cube, wing, [s * 1.3, 0, 0.1], [2.8, 0.18, 2.1]);
      for (let i = 0; i < 4; i++) mesh(b, cube, tip, [s * (2.6 + i * 0.1), 0, 0.9 - i * 0.62], [1.9, 0.12, 0.46], [0, s * (i * 0.16 - 0.1), 0]);
      a.add(b); tilt.add(a);
      return { a, b, s };
    });
    let beat = 0, a0 = 0;
    return { root, sync: (p, t, dt) => {
      a0 += (p.a - a0) * Math.min(1, dt * 30);
      const stuck = p.c >= 1 && p.c < 2;
      tilt.rotation.x = a0 + (p.c === 1.5 ? Math.sin(t * 38) * 0.05 : stuck ? Math.sin(t * 9) * 0.02 : 0);
      tilt.rotation.z = p.c === 2 ? Math.sin(t * 7) * 0.5 : 0;
      beat += dt * (3 + p.b * 4.5);
      const flap = Math.sin(beat) * Math.min(1, 0.25 + p.b * 0.4);
      for (const { a, b, s } of wings) { a.rotation.z = s * (stuck ? 0.25 + Math.sin(t * 14) * 0.12 : p.b === 0 ? 0.9 : 0.12 + flap * 0.7); b.rotation.z = s * (stuck ? -0.5 : p.b === 0 ? 0.5 : -0.1 + Math.sin(beat - 0.9) * Math.min(1, 0.2 + p.b * 0.35) * 0.7); a.rotation.y = p.b === 0 && !stuck ? s * 0.9 : 0; }
      aim.visible = ring.visible = stuck;
      sore.emissiveIntensity = 0.6 + Math.sin(t * 9) * 0.4;
    } };
  },
  spark() {
    const root = new THREE.Group(), core = mesh(root, new THREE.IcosahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })), hot = mesh(root, new THREE.IcosahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: 0xff7a1c, transparent: true, opacity: 0.6 }));
    const beam = mesh(root, new THREE.CylinderGeometry(0.25, 0.25, 20, 12, 1, true), glowMat, [0, 10, 0]); beam.castShadow = false;
    return { root, sync: (_, t) => { core.rotation.set(t * 9, t * 13, 0); hot.rotation.set(-t * 11, t * 7, t * 5); hot.scale.setScalar(1 + Math.sin(t * 31) * 0.25); } };
  },
  fuse(q) {
    const root = new THREE.Group(), c = new THREE.CurvePath<THREE.Vector3>(), p = q.path!;
    for (let i = 1; i < p.length; i++) c.add(new THREE.LineCurve3(p[i - 1], p[i]));
    mesh(root, new THREE.TubeGeometry(c as unknown as THREE.Curve<THREE.Vector3>, 160, 0.11, 6), mat(0x8a5a34)).castShadow = false;
    return { root };
  },
  /** Everything on the train that isn't its solid sides. Built round the middle of the loop. */
  train() {
    // Anything this close to the lens would only be in the way.
    const near = <T extends THREE.Material>(m: T) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vViewPosition.z < 3.6) discard;'); }; return m; };
    const root = new THREE.Group(), iron = near(mat(0x2a363d, { metalness: 0.3 })), red = near(mat(0xb8402c)), brass = near(mat(GOLD, { metalness: 0.3, roughness: 0.35 })), glow = mat(0xffd23c, { emissive: 0xffb000, emissiveIntensity: 1.6 });
    const at = (a: number, r: number, y: number, parent = root) => { const g = new THREE.Group(); g.position.set(Math.sin(a) * r, y, Math.cos(a) * r); g.rotation.y = a + Math.PI / 2; parent.add(g); return g; };
    const wheels: THREE.Object3D[] = [];
    for (let i = 0; i < 5; i++) {
      for (const d of [-0.2, 0, 0.2]) { const w = at(i * 0.7 + d, 22.45, -1.5); const o = new THREE.Group(); mesh(o, can, iron, [0, 0, 0], [0.95, 0.25, 0.95], [Math.PI / 2, 0, 0]); mesh(o, cube, brass, [0, 0, 0], [1.5, 0.16, 0.34]); w.add(o); wheels.push(o); }
      for (const y of [0.1, 5]) { const n = 8; for (let k = 0; k < n; k++) mesh(at(i * 0.7 - 0.26 + (k * 0.52) / (n - 1), 22.36, y), cube, i === 4 ? red : brass, [0, 0, 0], [1.75, 0.22, 0.1]); }
    }
    // The outlaw's face: lamp eyes over a bandana, and a cow-catcher for teeth.
    const f = at(4 * 0.7 + 0.3, 24.9, 0); f.rotation.y -= Math.PI / 2;
    mesh(f, cube, iron, [0.3, 2.2, 0], [0.8, 7.2, 4.9]);
    mesh(f, can, iron, [0.9, 3.2, 0], [2.3, 1, 2.3], [0, 0, Math.PI / 2]);
    mesh(f, new THREE.TorusGeometry(2.3, 0.2, 8, 36).rotateY(Math.PI / 2), brass, [1.4, 3.2, 0]);
    // Bandana: a triangle knotted across the boiler.
    const cloth = new THREE.Shape(); cloth.moveTo(-2.5, 0.35); cloth.lineTo(2.5, 0.35); cloth.quadraticCurveTo(1.6, -1.4, 0, -2.9); cloth.quadraticCurveTo(-1.6, -1.4, -2.5, 0.35);
    mesh(f, new THREE.ExtrudeGeometry(cloth, { depth: 0.18, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }).rotateY(Math.PI / 2), red, [1.5, 3, 0]);
    for (let k = -2; k <= 2; k++) for (const y of [2.8, 2]) if (Math.abs(k) < (y > 2.5 ? 3 : 2)) mesh(f, ball, mat(CREAM), [1.74, y, k * 0.8], [0.08, 0.13, 0.13]);
    const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(1.45, 4.25, s * 0.95); mesh(g, ball, glow, [0, 0, 0], [0.3, 0.5, 0.56]); mesh(g, cube, iron, [0.22, 0.42, 0], [0.4, 0.34, 1.5], [s * -0.4, 0, 0]); f.add(g); return g; });
    for (let k = -3; k <= 3; k++) mesh(f, cube, brass, [2 - Math.abs(k) * 0.25, -0.7, k * 0.62], [0.22, 2.1, 0.22], [0, 0, 0.6]);
    const smoke = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: 0xf4ead8, transparent: true, opacity: 0.7, roughness: 1 })); root.add(m); return m; });
    return { root, sync: (p, t) => {
      const turned = Math.atan2(Math.sin(p.yaw - p.prevYaw), Math.cos(p.yaw - p.prevYaw));
      for (const w of wheels) w.rotation.z -= turned * 24 * 1.4;
      smoke.forEach((s, i) => { const k = (t * 0.55 + i / 7) % 1, a = 2.8 - k * 0.7; s.position.set(Math.sin(a) * 24.9, 9 + k * 5, Math.cos(a) * 24.9); s.scale.setScalar(0.5 + k * 1.5); (s.material as THREE.MeshStandardMaterial).opacity = 0.7 * (1 - k); });
      glow.emissiveIntensity = p.a ? 0.2 + Math.abs(Math.sin(t * 20)) * 0.6 : 1.6 + p.b * 0.5;
      eyes.forEach((q, i) => { q.rotation.x = p.a ? Math.sin(t * 9 + i) * 0.4 : 0; });
    } };
  },
  lamp() {
    const root = new THREE.Group(), m = mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 1 }), rim = mat(INK);
    mesh(root, can, rim, [0, 0, 0], [1.05, 0.12, 1.05], [Math.PI / 2, 0, 0]); mesh(root, can, m, [0, 0, 0.05], [0.8, 0.16, 0.8], [Math.PI / 2, 0, 0]);
    return { root, sync: (p, t) => { m.color.set(p.a ? 0x3fd0a4 : GOLD); m.emissive.set(p.a ? 0x18a070 : 0xffa000); m.emissiveIntensity = p.a ? 0.7 : 0.7 + Math.sin(t * 7) * 0.5; } };
  },
  gun() {
    const root = new THREE.Group(), m = mat(0x39464d, { emissive: 0xff3a14, emissiveIntensity: 0 });
    for (const y of [0.6, 1.8, 3, 4.2, 5.4]) { mesh(root, can, m, [0, y, 0.1], [0.24, 0.5, 0.24], [Math.PI / 2, 0, 0]); }
    mesh(root, cube, mat(INK), [0, 3, 0], [0.7, 6.4, 0.16]);
    return { root, sync: (p, t) => { m.emissiveIntensity = Math.min(1, p.a) * (1.4 + Math.sin(t * 40) * 0.4); } };
  },
  part(q) {
    const root = new THREE.Group(), iron = mat(0x3a464d, { metalness: 0.3 }), brass = mat(GOLD, { metalness: 0.3, roughness: 0.35 }), red = mat(0xb8402c);
    if (q.a === 0) { mesh(root, can, iron, [0, 0.6, 0], [1.7, 1.2, 1.7]); mesh(root, can, red, [0, 1.9, 1.4], [0.55, 3.6, 0.55], [1.2, Math.PI, 0]); mesh(root, ball, iron, [0, 1.6, 0], [1.2, 1.1, 1.2]); }
    else if (q.a === 1) { mesh(root, new THREE.TorusGeometry(1.7, 0.4, 10, 28), brass, [0, 2, 0], [1, 1, 1], [0, Math.PI / 2, 0]); for (let i = 0; i < 4; i++) mesh(root, cube, iron, [0, 2, 0], [0.3, 3.6, 0.3], [0, Math.PI / 2, 0]).rotation.x = i * 0.785; mesh(root, cube, iron, [0, 0.3, 0], [1.6, 0.6, 2]); }
    else { mesh(root, can, iron, [0, 1.2, 0], [0.8, 2.6, 0.8]); mesh(root, new THREE.CylinderGeometry(1.5, 0.8, 1.2, 24), red, [0, 3, 0]); mesh(root, new THREE.TorusGeometry(1.5, 0.14, 8, 28).rotateX(Math.PI / 2), brass, [0, 3.6, 0]); }
    return { root };
  },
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
  /** A dust devil: hoops of grit, wider toward the top. */
  storm(q) {
    const root = new THREE.Group(), dust = new THREE.MeshBasicMaterial({ color: 0xc98d52, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const hoops = Array.from({ length: 12 }, (_, i) => { const r = q.size * (0.45 + 0.6 * (i / 11)), o = mesh(root, new THREE.TorusGeometry(r, 0.09 + 0.012 * i, 6, 40, 4.4).rotateX(Math.PI / 2), dust, [0, 1 + i * 1.45, 0]); o.castShadow = false; return o; });
    return { root, sync: (p, t) => { hoops.forEach((o, i) => { o.rotation.set(Math.sin(t * 2 + i) * 0.1, t * (5 + p.a * 4) + i * 1.3, 0); o.position.x = Math.sin(t * 1.7 + i * 0.5) * 0.25; }); } };
  },
  star() {
    const root = new THREE.Group();
    mesh(root, starShape(0.7), mat(GOLD, { emissive: 0xffa000, emissiveIntensity: 0.6, metalness: 0.2 }));
    return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.12; root.rotation.y = Math.sin(t * 1.4) * 0.9; root.scale.setScalar(1.35); } };
  },
};
export { KINDS, mat, mesh, ball, cube, can, cone, flat, starShape as star, INK, GOLD, CORAL, CREAM };
export type { Drawn };

/** Draws everything in a hub that isn't solid ground. */
export class PropsView {
  private all: { p: Prop; d: Drawn }[];
  constructor(scene: THREE.Scene, hub: HubLevel) {
    this.all = hub.props.map((p) => {
      const make = KINDS[p.kind];
      if (!make) throw new Error(`no drawing for ${p.kind}`);
      const d = make(p, hub);
      scene.add(d.root);
      return { p, d };
    });
  }
  update(dt: number, alpha: number, t: number, cam: THREE.Camera) {
    for (const { p, d } of this.all) {
      d.root.visible = p.on;
      if (!p.on) continue;
      d.root.position.lerpVectors(p.prev, p.pos, alpha);
      d.root.rotation.y = p.prevYaw + Math.atan2(Math.sin(p.yaw - p.prevYaw), Math.cos(p.yaw - p.prevYaw)) * alpha;
      d.sync?.(p, t, dt, cam);
    }
  }
}
