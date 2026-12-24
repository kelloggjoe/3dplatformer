import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { facet } from '../sim/hubs/crag';
import { GIRTH, HATCH, JOINTS } from '../sim/hubs/diamondback';
import { canvas, cel, fuse, taper } from './paint';
import { T } from './ship';

interface Drawn { root: THREE.Object3D; sync?: (p: Prop, t: number, dt: number, cam: THREE.Camera) => void }
type V3 = [number, number, number];
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), lit = (c: number) => new THREE.MeshBasicMaterial({ color: c });
/** A side view, pushed out sideways: z forward, y up. */
const side = (pts: [z: number, y: number][], w: number) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))); return facet(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2)); };
const hazard = () => canvas(256, 32, (x) => { x.fillStyle = '#10252b'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#d29a34'; for (let i = -1; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0); x.fill(); } });

/** A fan set in the deck, seen from above through its guard. */
export const grille = () => canvas(256, 256, (x) => { x.translate(128, 128); const disc = (r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }, hoop = (r: number, w: number, c: string) => { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }; disc(128, '#d29a34'); disc(112, '#10252b'); for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * 1.571); x.fillStyle = '#3f8480'; x.beginPath(); x.ellipse(56, -16, 48, 22, 0.4, 0, 7); x.fill(); x.restore(); } for (const r of [40, 64, 88]) hoop(r, 5, '#8fa8a0'); x.fillStyle = '#8fa8a0'; for (let i = 0; i < 4; i++) { x.rotate(0.785); x.fillRect(-112, -3, 224, 6); } disc(18, '#d29a34'); });

export const SHIPYARD: Record<string, (q: Prop) => Drawn> = {
  /** A ceiling fan the size of a carousel, with a lattice lamp in the middle of it. */
  ceilingfan(q) {
    const root = new THREE.Group(), still = new THREE.Group(), blades = new THREE.Group(), olive = cel(T.olive), dark = cel(0x24383c), must = cel(T.mustard), R = q.size, up = 66 - q.pos.y; root.add(still, blades);
    put(still, C(0.9, 0.9, up - 2, 12), dark, [0, (up - 2) / 2, 0]); put(still, C(2.4, 1, 1.4, 16), must, [0, up - 1.6, 0]);
    put(still, C(1.9, 2.3, 1, 20), dark, [0, -1.7, 0]); put(still, C(1.75, 1.35, 1.7, 12), lit(T.lamp), [0, -3, 0]);
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; for (const s of [-1, 1]) put(still, B(0.1, 2.1, 0.1), must, [Math.sin(a) * 1.72, -3, Math.cos(a) * 1.72], [0, a, s * 0.34]); } put(still, C(1.5, 1.5, 0.2, 14), must, [0, -3.95, 0]); put(still, C(1.95, 1.95, 0.2, 14), must, [0, -2.1, 0]);
    // Four blades, the way ceiling fans have always been.
    for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.y = i * Math.PI / 2; blades.add(a); put(a, B(0.8, 0.3, 4), must, [0, -0.9, 3]); const s = new THREE.Shape([[-1, 0], [1, 0], [2, R - 5], [1.5, R - 3], [-1.5, R - 3], [-2, R - 5]].map(([x, z]) => new THREE.Vector2(x, z))); put(a, new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }).rotateX(Math.PI / 2), olive, [0, -0.8, 3], [0, 0, 0.14]); put(a, B(0.3, 0.12, R - 4), must, [0, -0.62, R / 2 + 1.4], [0, 0, 0.14]); }
    fuse(still, true); fuse(blades, true); const rate = q.pos.x < 0 ? 0.55 : -0.45;
    return { root, sync: (_, t) => { blades.rotation.y = t * rate; } };
  },
  /** One end of a crane: trolley, cables, hook, and four chains to the corners of the box under it. */
  sling(q) {
    const root = new THREE.Group(), dark = cel(0x24383c), must = cel(T.mustard), h = q.b;
    for (const s of [-1, 1]) { put(root, C(0.09, 0.09, h - 9.4, 6), dark, [s * 0.5, 9.4 + (h - 9.4) / 2, 0]); for (const z of [-1, 1]) { const g = C(0.07, 0.07, Math.hypot(2.9, 2.2, 8.8), 5); const o = put(root, g, dark, [s * 1.45, 4.4, z * 1.1]); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-s * 2.9, 8.8, -z * 2.2).normalize()); } }
    put(root, B(2.2, 1, 1.2), must, [0, 9.2, 0]); put(root, C(0.5, 0.5, 1.3, 12), dark, [0, 9.8, 0], [Math.PI / 2, 0, 0]); put(root, B(3.4, 1.4, 14), must, [0, h + 0.4, 0]); put(root, B(2.4, 1, 3), dark, [0, h - 0.6, 0]); fuse(root, true);
    return { root };
  },
  /** Over a vault: red shut, amber and going round while it's open. */
  vaultlamp() {
    const root = new THREE.Group(), m = lit(0xff3a20), arm = new THREE.Group(); put(root, C(0.5, 0.65, 0.4), cel(0x24383c), [0, 0.6, 0]); put(root, new THREE.SphereGeometry(0.5, 14, 10), m, [0, 1, 0]); root.add(arm); arm.position.y = 1;
    const ray = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float h; varying vec3 n, v; void main(){ float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(1., .26, .12, .5 * h * h * smoothstep(.05, .9, e)); }' }); for (const s of [0, Math.PI]) put(arm, C(0.2, 1.1, 4.2, 24, true).translate(0, -2.1, 0), ray, [0, 0, 0], [Math.PI / 2, 0, s]).castShadow = false; arm.children.forEach((o, i) => { o.rotation.set(0, 0, i ? Math.PI / 2 : -Math.PI / 2); });
    return { root, sync: (p, t) => { m.color.setHex(p.b ? 0xffc040 : 0xff3a20); arm.visible = p.a > 0; arm.rotation.y = t * 5; } };
  },
  /** A big red switch you could only hit with both feet. */
  scram(q) {
    const root = new THREE.Group(), red = cel(0xe03a22, { emissive: 0xff2a10, emissiveIntensity: 0.55 }), top = new THREE.Group(); void q;
    put(root, C(1.5, 1.7, 0.16, 8), cel(T.mustard), [0, 0.08, 0]); put(root, C(1.3, 1.3, 0.18, 24), cel(T.ink), [0, 0.14, 0]); root.add(top); put(top, C(1.05, 1.1, 0.5, 24), red, [0, 0.4, 0]); put(top, C(0.8, 0.8, 0.04, 24), cel(0xff7a50, { emissive: 0xff5a30, emissiveIntensity: 0.6 }), [0, 0.67, 0]);
    for (let i = 0; i < 4; i++) put(root, B(0.16, 0.9, 0.16), cel(T.mustard), [Math.sin(i * 1.571 + 0.785) * 1.4, 0.45, Math.cos(i * 1.571 + 0.785) * 1.4]);
    return { root, sync: (p, t) => { top.position.y = -0.36 * p.a; red.emissiveIntensity = p.a > 0.5 ? 0.1 : 0.45 + Math.sin(t * 5) * 0.2; } };
  },
  spurs() {
    const root = new THREE.Group(), gold = cel(0xffc52a, { emissive: 0xff9a00, emissiveIntensity: 0.55 }), wheels: THREE.Object3D[] = [];
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.x = s * 0.42; root.add(g); put(g, new THREE.TorusGeometry(0.34, 0.07, 8, 20, Math.PI).rotateX(Math.PI / 2), gold); put(g, B(0.09, 0.09, 0.34), gold, [0, 0, -0.48]); const w = new THREE.Group(); w.position.z = -0.72; g.add(w); const star = new THREE.Shape(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.14 : 0.32, a = (i * Math.PI) / 8; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } put(w, new THREE.ExtrudeGeometry(star, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(Math.PI / 2), gold); wheels.push(w); }
    root.scale.setScalar(1.5); return { root, sync: (_, t) => { root.position.y += Math.sin(t * 2) * 0.12; for (const w of wheels) w.rotation.x = t * 3; } };
  },
  /** Arrows on the deck, one after another, pointing at the way up. */
  beckon(q) {
    const root = new THREE.Group(), s = new THREE.Shape([[-1.5, -0.7], [0, 0.6], [1.5, -0.7], [1.5, 0.2], [0, 1.5], [-1.5, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI), all = [0, 1, 2, 3].map((i) => { const m = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), o = new THREE.Mesh(g, m); o.position.set(0, 0.07, 0); root.add(o); return { o, m, i }; });
    void q; return { root, sync: (p, t) => all.forEach(({ o, m, i }) => { o.position.z = 3.6 + i * p.a; m.opacity = 0.2 + 0.8 * Math.max(0, Math.sin(t * 7 - i * 0.9)) ** 2; }) };
  },
  /** Round the ring to swing from, as if there were only one in the world. */
  halo() {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, depthWrite: false, side: THREE.DoubleSide }), a = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 36), m), b = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.6, 36), m); root.add(a, b);
    return { root, sync: (_, t, __, cam) => { root.quaternion.copy(cam.quaternion); const u = (t * 1.1) % 1; a.scale.setScalar(1 + 0.1 * Math.sin(t * 7)); b.scale.setScalar(2.2 - u * 1.2); m.opacity = 0.9; } };
  },
  /** What it grew out of: an old skin, still hung along the first part of the way. */
  shed(q) {
    const root = new THREE.Group(), pts = q.path!.map((v) => v.clone().sub(q.pos).setY(v.y - q.pos.y - GIRTH - 0.12)), curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), n = Math.round(curve.getLength() / 1.5), pale = cel(0xd8c49a), dark = cel(0x7a6a4a), at = new THREE.Vector3(), d = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, at); curve.getTangentAt(i / n, d); const k = GIRTH * (0.5 + 0.42 * Math.min(1, (i / n) * 3)), o = put(root, new THREE.TorusGeometry(k, 0.17, 6, 16), i % 3 ? pale : dark, [at.x, at.y, at.z]); o.quaternion.setFromUnitVectors(z, d); }
    // The scales went first; the ribs and the backbone are what's left.
    put(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => v.clone().setY(v.y + GIRTH - 0.1)), false, 'catmullrom', 0), n * 2, 0.2, 6), cel(T.mustard)); for (const s of [0.34, -0.34]) put(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => v.clone().setY(v.y + s * GIRTH * 2)), false, 'catmullrom', 0), n * 2, 0.1, 5), pale);
    fuse(root, true); return { root };
  },
  /** The end of a very large machine. a: seconds since. */
  blast() {
    const root = new THREE.Group(), m = [0xffe8b0, 0xff9a30, 0xd8401c].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), balls = m.flatMap((k, j) => [0, 1, 2, 3].map((i) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), k), a = i * 1.7 + j; root.add(o); return { o, j, d: new THREE.Vector3(Math.sin(a), 0.5 + (i % 2) * 0.5, Math.cos(a)) }; }));
    return { root, sync: (p) => { const u = p.a; for (const { o, j, d } of balls) { const v = Math.max(0, u - j * 0.06); o.scale.setScalar(0.01 + (3 + j * 2.4) * (1 - Math.exp(-v * 5))); o.position.copy(d).multiplyScalar((2 + j * 3) * (1 - Math.exp(-v * 3))); } m.forEach((k, j) => { k.opacity = (0.8 - j * 0.2) * Math.max(0, 1 - u / (0.5 + j * 0.35)); }); } };
  },
  shuttle,
  diamondback,
  /** The end of it, on its own: comes up through the drain and goes round. */
  tail(q) {
    const root = new THREE.Group(), must = cel(T.mustard), teal = cel(T.teal), pale = cel(T.cream), dark = cel(T.ink), arm = new THREE.Group(), warn = new THREE.MeshBasicMaterial({ color: 0xff5a2c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); root.add(arm);
    put(arm, C(1.3, 1.5, 1.7, 14), teal, [0, 0.55, 0]); put(arm, C(1.42, 1.42, 0.3, 14), must, [0, 1.35, 0]); const n = 17, L = q.size - 2.4;
    for (let i = 0; i < n; i++) { const k = 0.56 - (i / n) * 0.2; put(arm, C(k, k * 1.08, (L / n) * 0.92, 10), i % 3 === 1 ? must : i % 3 === 2 ? pale : teal, [0, 0.55, 1.2 + ((i + 0.5) / n) * L], [Math.PI / 2, 0, 0]); }
    const rattle = new THREE.Group(); rattle.position.set(0, 0.55, 1.2 + L); arm.add(rattle); for (let i = 0; i < 4; i++) put(rattle, new THREE.SphereGeometry(0.5 - i * 0.07, 10, 7).scale(1, 1, 0.62), i % 2 ? dark : pale, [0, 0, 0.2 + i * 0.4]);
    fuse(arm, false, [rattle]); fuse(rattle, true);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1.5, q.size - 2.6).rotateX(-Math.PI / 2).translate(0, 0.05, q.size / 2 + 0.9), warn); root.add(line);
    return { root, sync: (p, t) => { arm.position.y = -2.3 * (1 - p.a); rattle.rotation.z = Math.sin(t * 60) * 0.3; rattle.position.x = Math.sin(t * 47) * 0.06; line.visible = p.a > 0.02; warn.opacity = p.b ? 0.24 : 0.3 + Math.abs(Math.sin(t * 12)) * 0.4; } };
  },
  /** Half the plates, filling with light, then not somewhere to be standing. */
  charge(q) {
    const root = new THREE.Group(), R = q.size - 0.35, make = (half: number) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x5ae0ff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), e = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); for (let i = half; i < 8; i += 2) { const a = (i * Math.PI) / 4, lay = (r0: number, r1: number, i0: number, i1: number, k: THREE.Material, y: number) => { const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 14, 1, a + i0, i1 - i0).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 + 0), k); void y; o.position.y = y; g.add(o); }; lay(3.2, R, 0.02, 0.765, m, 0.05); lay(R - 0.22, R, 0.02, 0.765, e, 0.06); lay(3.2, 3.4, 0.02, 0.765, e, 0.06); lay(3.2, R, 0.02, 0.04, e, 0.06); lay(3.2, R, 0.745, 0.765, e, 0.06); }
      const arcs = new THREE.Group(); g.add(arcs); for (let i = 0; i < 14; i++) { const a = (half + 2 * (i % 4) + 0.12 + ((i * 0.37) % 0.76)) * Math.PI / 4, r = 4.5 + ((i * 3.7) % 10), pts: V3[] = [0, 1, 2, 3, 4].map((k) => [Math.sin(a) * r + Math.sin(i * 7 + k * 9) * 0.3, k * 0.5, Math.cos(a) * r + Math.cos(i * 5 + k * 11) * 0.3]); put(arcs, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)), false, 'catmullrom', 0), 8, 0.05, 4), e).castShadow = false; }
      fuse(arcs, true); fuse(g, false, [arcs]); root.add(g); return { g, m, e, arcs }; };
    const h = [make(0), make(1)];
    return { root, sync: (p, t) => h.forEach((o, i) => { o.g.visible = i === p.b; if (!o.g.visible) return; const live = p.c > 0; o.arcs.visible = live; o.arcs.rotation.y = 0; o.arcs.scale.y = 0.7 + Math.abs(Math.sin(t * 40)) * 0.6; o.m.color.setHex(live ? 0xd8fbff : p.a > 0.72 && Math.sin(t * 40) > 0 ? 0xc8f6ff : 0x36b8e8); o.m.opacity = live ? 0.85 : 0.16 + p.a * 0.45; o.e.opacity = live ? 1 : 0.35 + p.a * 0.6; }) };
  },
};

/** Short, square and well looked after. Nose along +z, ramp at the back. */
function shuttle(): Drawn {
  const root = new THREE.Group(), g = new THREE.Group(), cream = cel(0xe6d6ae), must = cel(T.mustard), rust = cel(T.rust), dark = cel(0x24383c), teal = cel(T.teal), glass = cel(0x174850, { emissive: 0x2f8f8a, emissiveIntensity: 0.45 }), warm = lit(T.lamp), red = lit(0xff4a30); root.add(g);
  // Hold: two sides, a roof, a floor. Open at the back, and lit.
  for (const s of [-1, 1]) {
    put(g, side([[-4.4, 0.5], [7, 0.5], [7, 2.2], [5.4, 4.4], [-3.6, 4.7], [-4.4, 4.2]], 0.55), cream, [s * 2.85, 0, 0]);
    put(g, B(0.12, 1, 11.2), rust, [s * 3.15, 1.45, 1.2]); put(g, B(0.13, 0.22, 10.4), must, [s * 3.15, 2.2, 0.9]); put(g, new THREE.CircleGeometry(0.8, 20).rotateY(s * Math.PI / 2), must, [s * 3.14, 3.3, -2.4]); put(g, new THREE.CircleGeometry(0.62, 20).rotateY(s * Math.PI / 2), dark, [s * 3.15, 3.3, -2.4]);
    for (const z of [0.4, 2.1, 3.8]) { put(g, C(0.46, 0.46, 0.1, 14).rotateZ(Math.PI / 2), must, [s * 3.13, 3.25, z]); put(g, C(0.33, 0.33, 0.12, 14).rotateZ(Math.PI / 2), warm, [s * 3.14, 3.25, z]); }
    for (const z of [-3, 5]) { put(g, C(0.16, 0.16, 1, 8), dark, [s * 2.6, 0.45, z]); put(g, C(0.55, 0.7, 0.16, 10), must, [s * 2.6, 0.08, z]); }
    put(g, B(0.14, 3.4, 0.3), warm, [s * 2.5, 2.7, -4.2]);
    // Benches down both sides.
    put(g, B(0.7, 0.4, 4), cel(0x8ea38c), [s * 2.2, 1.35, -0.8]); for (const z of [-2.1, -0.8, 0.5]) put(g, B(0.66, 0.2, 1.2), must, [s * 2.2, 1.62, z]);
  }
  put(g, B(5.2, 0.7, 11.4), dark, [0, 0.85, 1.3]); put(g, B(5.2, 0.5, 9), cream, [0, 4.45, 0.4]); put(g, B(5.2, 3.6, 0.3), teal, [0, 2.8, 1.35]); put(g, B(1.7, 2.6, 0.1), must, [0, 2.4, 1.16]); put(g, B(1.4, 2.3, 0.12), dark, [0, 2.3, 1.14]);
  // Cab: a big raked window over a blunt chin.
  put(g, side([[4.6, 0.7], [7.6, 0.7], [9, 1.3], [9, 2.1], [7.1, 2.4], [5.3, 4.5], [4.6, 4.5]], 5.15), cream); put(g, B(4.5, 2.1, 0.12), glass, [0, 3.38, 6.28], [-0.71, 0, 0]); for (const x of [-1.5, 0, 1.5]) put(g, B(0.16, 2.2, 0.16), cream, [x, 3.4, 6.3], [-0.71, 0, 0]); put(g, B(5.3, 0.5, 0.2), rust, [0, 1.6, 9]); for (const s of [-1, 1]) { put(g, C(0.42, 0.42, 0.3, 14).rotateX(Math.PI / 2), must, [s * 1.8, 1.65, 9.05]); put(g, C(0.3, 0.3, 0.34, 14).rotateX(Math.PI / 2), warm, [s * 1.8, 1.65, 9.08]); }
  put(g, B(2.4, 0.5, 4), must, [0, 4.9, -1]); put(g, B(0.2, 1.8, 0.2), dark, [1.5, 5.4, -2.8]); put(g, new THREE.SphereGeometry(0.2, 8, 6), red, [1.5, 6.4, -2.8]); put(g, side([[-4.3, 4.6], [-1.4, 4.7], [-3.9, 7], [-4.9, 7]], 0.3), rust, [0, 0, 0]); put(g, B(0.34, 0.5, 1.1), must, [0, 6.9, -4.3]);
  fuse(g, true);
  // Seams, rivets, soot, a name nobody can read any more: thirty years of short trips.
  const seam = cel(0x8d7a54), soot = cel(0x6a5a48), grime = cel(0xb89a68), steel = cel(0x6f97a0);
  for (const s of [-1, 1]) {
    for (const z of [-3.2, -1.2, 1.25, 2.95, 4.65]) put(g, B(0.05, 2.1, 0.06), seam, [s * 3.13, 3.35, z]); put(g, B(0.05, 0.06, 9.4), seam, [s * 3.13, 4.05, 0.6]); put(g, B(0.05, 0.06, 11), seam, [s * 3.13, 0.82, 1.2]);
    for (let i = 0; i < 19; i++) put(g, new THREE.SphereGeometry(0.05, 5, 4), grime, [s * 3.13, 4.17, -3.8 + i * 0.5]).castShadow = false; for (let i = 0; i < 21; i++) put(g, new THREE.SphereGeometry(0.05, 5, 4), must, [s * 3.21, 1.02, -3.9 + i * 0.52]).castShadow = false;
    // Heat has got into the paint under the pots; a patch where something once came through; a grab rail and a hatch.
    for (const z of [-2.4, 4.4]) { put(g, B(0.05, 1.2, 1.3), soot, [s * 3.125, 2.95, z]); put(g, B(0.05, 0.7, 1.9), grime, [s * 3.12, 2.6, z]); } put(g, B(0.09, 0.7, 0.9), steel, [s * 3.14, 3.62, 5.05]); put(g, B(0.06, 0.06, 1.6), dark, [s * 3.32, 2.55, 2.1]); for (const z of [1.35, 2.85]) put(g, B(0.2, 0.06, 0.06), dark, [s * 3.24, 2.55, z]);
    // Stencilled bars and a number.
    for (const [z, w] of [[-0.5, 0.7], [0.1, 0.12], [0.35, 0.12], [0.6, 0.12]]) put(g, B(0.05, 0.42, w), dark, [s * 3.215, 1.45, z]);
    // Inside: ribs, a net over the racks, straps to hang on to.
    for (const z of [-3.4, -1.6, 0.2]) { put(g, B(0.16, 3.1, 0.2), seam, [s * 2.5, 2.7, z]); put(g, B(0.05, 0.5, 0.05), dark, [s * 1.3, 3.9, z]); put(g, new THREE.TorusGeometry(0.15, 0.035, 5, 10), must, [s * 1.3, 3.55, z]); }
    for (let i = 0; i < 7; i++) put(g, B(0.04, 1, 0.04), dark, [s * 2.44, 3.3, -3.2 + i * 0.56]); for (let i = 0; i < 4; i++) put(g, B(0.04, 0.04, 3.4), dark, [s * 2.44, 2.85 + i * 0.3, -1.5]); for (const [z, h] of [[-2.6, 0.5], [-1.9, 0.7], [-0.7, 0.55]]) put(g, B(0.3, h, 0.6), z < -2 ? rust : steel, [s * 2.55, 2.85 + h / 2, z]);
  }
  for (const z of [-3.2, -1.2, 1.25, 2.95]) put(g, B(5.2, 0.05, 0.06), seam, [0, 4.72, z]); for (const z of [-3.4, -1.6, 0.2]) put(g, B(5, 0.14, 0.2), seam, [0, 4.14, z]);
  // A grated floor with a worn strip down it, and a panel of lights by the cab door.
  for (let i = 0; i < 12; i++) put(g, B(3.4, 0.03, 0.07), steel, [0, 1.21, -4.1 + i * 0.44]); for (const x of [-1.72, 1.72]) put(g, B(0.1, 0.05, 5.3), must, [x, 1.22, -1.6]);
  put(g, B(1.1, 1.3, 0.16), dark, [1.7, 2.7, 1.16]); put(g, B(1.2, 0.08, 0.2), must, [1.7, 3.38, 1.16]); for (let i = 0; i < 12; i++) put(g, B(0.15, 0.15, 0.05), [warm, red, teal, lit(0x8fe0dc)][(i * 7) % 4], [1.32 + (i % 4) * 0.25, 2.4 + Math.floor(i / 4) * 0.3, 1.06]); put(g, B(0.9, 0.7, 0.06), glass, [-1.7, 2.9, 1.16]); put(g, B(0.9, 0.05, 0.16), must, [-1.7, 2.5, 1.12]); put(g, B(1.3, 0.8, 0.06), warm, [0, 2.95, 1.1]);
  // A lattice lamp, because somebody lived in here once.
  put(g, C(0.03, 0.03, 0.4, 5), dark, [0, 4, -1.4]); put(g, C(0.3, 0.24, 0.36, 8), warm, [0, 3.62, -1.4]); for (let i = 0; i < 8; i++) put(g, B(0.04, 0.42, 0.04), must, [Math.sin(i * 0.785) * 0.31, 3.62, -1.4 + Math.cos(i * 0.785) * 0.31]);
  // On the roof: a vent stack, a hatch, and the tail tied down properly.
  put(g, C(0.5, 0.6, 0.5, 12), dark, [-1.4, 5.2, 1.6]); put(g, C(0.66, 0.66, 0.12, 12), must, [-1.4, 5.46, 1.6]); put(g, C(0.8, 0.8, 0.14, 18), teal, [1.2, 4.78, 2.6]); for (const s of [-1, 1]) put(g, side([[-4.2, 4.6], [-2.6, 4.7], [-3.9, 5.6]], 0.2), must, [s * 0.32, 0, 0]);
  // Four pots on stub wings: they turn over when it wants to go up.
  const pods = [-1, 1].flatMap((s) => [-2.4, 4.4].map((z) => { put(root, B(1.9, 0.6, 1.5), must, [s * 3.9, 3.4, z]); const o = new THREE.Group(); o.position.set(s * 5, 3.4, z); root.add(o); put(o, C(0.95, 1.1, 2.6, 16, true), cel(T.rust, { side: THREE.DoubleSide })); put(o, C(1.12, 1.12, 0.3, 16), must, [0, 0.9, 0]); put(o, new THREE.SphereGeometry(0.95, 14, 6, 0, 6.3, 0, 1.57), cream, [0, 1.05, 0]); put(o, C(0.6, 0.6, 0.1, 12), dark, [0, -0.9, 0]);
    const fire = put(o, new THREE.ConeGeometry(0.8, 4.6, 12, 1, true).rotateX(Math.PI).translate(0, -3.4, 0), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.75, depthWrite: false })), core = put(o, new THREE.ConeGeometry(0.42, 2.8, 10).rotateX(Math.PI).translate(0, -2.5, 0), lit(0xfff0c8)); fire.castShadow = core.castShadow = false; return { o, fire, core }; }));
  const ramp = new THREE.Group(); ramp.position.set(0, 0.98, -4.3); root.add(ramp); put(ramp, B(3.7, 0.2, 3.5), dark, [0, -0.1, -1.7]); const hz = hazard(); hz.wrapS = THREE.RepeatWrapping; for (const s of [-1, 1]) put(ramp, new THREE.PlaneGeometry(3.4, 0.34).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), cel(0xffffff, { map: hz }), [s * 1.6, 0.02, -1.7]); for (let i = 0; i < 6; i++) put(ramp, B(2.7, 0.06, 0.12), must, [0, 0.03, -0.5 - i * 0.52]);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4, 5).rotateX(-Math.PI / 2).translate(0, 0.05, -8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float x = 1. - abs(u.x - .5) * 2.; gl_FragColor = vec4(1., .82, .5, k * .34 * smoothstep(0., .5, x) * u.y); }' })); root.add(glow);
  return { root, sync: (p, t) => { ramp.rotation.x = -0.38 * p.b + (1 - p.b) * 1.5; (glow.material as THREE.ShaderMaterial).uniforms.k.value = p.b; pods.forEach(({ o, fire, core }, i) => { fire.visible = core.visible = p.c > 0.02; const f = p.c * (0.85 + Math.sin(t * 50 + i * 2) * 0.15); fire.scale.set(1, f, 1); core.scale.set(1, f, 1); o.rotation.x = -0.16 * p.c; }); } };
}

/** Forty tonnes of pipe with opinions. */
function diamondback(q: Prop): Drawn {
  const root = new THREE.Group(), body = q.path!, n = JOINTS, holder = new THREE.Group();
  // One link: an eight-sided drum with a collar, and a bracket on top for the rail.
  const drums = [0, 1, 2, 3, 4].map((w) => { const g = facet(C(GIRTH * 0.93, GIRTH, 0.6, 14).rotateX(Math.PI / 2)), at = g.getAttribute('position'), c = new Float32Array(at.count * 3), k = new THREE.Color(); for (let i = 0; i < at.count; i += 3) { const x = (at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, y = (at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3, a = Math.abs(Math.atan2(x, y)) / (Math.PI / 7); k.setHex(a > 5 ? 0xc8a870 : a < w - 1.4 ? T.brick : a < w - 0.4 ? T.mustard : w === 0 && a < 1 ? 0x3f8480 : T.teal); for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }), collar = facet(C(GIRTH * 1.03, GIRTH * 1.03, 0.09, 14).rotateX(Math.PI / 2).translate(0, 0, 0.24)), saddle = facet(B(0.7, 0.4, 0.42).translate(0, GIRTH + 0.02, 0)), belly = facet(B(1.5, 0.3, 0.5).translate(0, -GIRTH + 0.05, 0));
  const skin = cel(0xffffff, { vertexColors: true, emissive: 0xff4a12, emissiveIntensity: 0 }), trim = cel(0x1c4048), spine = cel(T.mustard, { emissive: 0xffa020, emissiveIntensity: 0 }), under = cel(0xc8a870), inst = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.InstancedMesh(g, m, n - 5); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; holder.add(o); return o; }, sets = [inst(collar, trim), inst(saddle, spine), inst(belly, under)], hide = drums.map((g) => inst(g, skin)), WIDE = [0, 1, 2, 3, 4, 4, 3, 2, 1], of = (i: number) => WIDE[i % WIDE.length];
  // Diamonds down the back, cut in steps: each link is one row of the pattern.
  hide.forEach((h, w) => { h.count = Array.from({ length: n - 5 }, (_, i) => +(of(i) === w)).reduce((a, b) => a + b, 0); }); const row = Array.from({ length: n - 5 }, (_, i) => { let c = 0; for (let j = 0; j < i; j++) if (of(j) === of(i)) c++; return c; });
  // The head: a wedge of plate, two lamps, a jaw on a ram, and the hatch.
  const head = new THREE.Group(), skull = new THREE.Group(), jaw = new THREE.Group(), teal = cel(T.teal), pale = cel(0x4f918c), must = cel(T.mustard), dark = cel(T.ink), bone = cel(0xf2e4c0), eye = lit(0xffc840), throat = lit(0xff6a20); head.add(skull, jaw);
  put(skull, side([[-2.6, -0.5], [2.2, -0.5], [3.4, -0.15], [3.5, 0.25], [2, 0.95], [-0.4, 1.12], [-2.6, 1.1]], 2.9), teal); for (const s of [-1, 1]) { put(skull, side([[-2.8, -0.45], [0.6, -0.45], [1.6, 0.2], [0.4, 0.8], [-2.4, 0.9]], 0.75), pale, [s * 1.62, 0, 0]); put(skull, side([[-0.2, 0.5], [2, 0.3], [2.1, 0.62], [0.2, 1.36], [-0.8, 1.3]], 0.36), must, [s * 1.2, 0, 0]); put(skull, C(0.36, 0.42, 0.3, 12).rotateZ(Math.PI / 2), dark, [s * 1.55, 0.42, 1.55], [0, -s * 0.5, 0]); put(skull, new THREE.SphereGeometry(0.34, 12, 8), eye, [s * 1.62, 0.44, 1.62]); put(skull, C(0.13, 0.13, 0.3, 8).rotateX(Math.PI / 2), dark, [s * 0.5, 0.2, 3.35]); put(skull, taper([[s * 1, -0.4, 2.7], [s * 1.02, -1, 2.75], [s * 0.98, -1.6, 2.35]], [0.2, 0.15, 0.03], 7), bone); put(skull, C(0.28, 0.36, 1.6, 9).rotateX(Math.PI / 2), must, [s * 1.7, 1.02, -2]); }
  put(skull, C(GIRTH, GIRTH * 1.2, 1.2, 12).rotateX(Math.PI / 2), dark, [0, 0.05, -2.8]);
  const hatch = new THREE.Group(); hatch.position.set(0, 1.1, -0.2); skull.add(hatch); const plug = cel(0xe03a22, { emissive: 0xff3a10, emissiveIntensity: 0 }); put(hatch, C(1.45, 1.55, 0.16, 24), must, [0, 0.04, 0]); put(hatch, C(1.15, 1.15, 0.26, 24), plug, [0, 0.06, 0]); put(hatch, new THREE.TorusGeometry(0.55, 0.09, 6, 18).rotateX(Math.PI / 2), bone, [0, 0.24, 0]); for (let i = 0; i < 3; i++) put(hatch, B(1.1, 0.08, 0.12), bone, [0, 0.24, 0], [0, i * 1.047, 0]);
  jaw.position.set(0, -0.5, -1.9); put(jaw, side([[0, -0.1], [4.7, -0.1], [5, -0.3], [4.4, -0.62], [0.4, -0.8], [-0.4, -0.5]], 2.3), pale); put(jaw, B(1.9, 0.1, 3.8), throat, [0, -0.06, 2.2]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(jaw, new THREE.ConeGeometry(0.13, 0.42, 6), bone, [s * 0.95, 0.12, 1.8 + i * 0.75]); const tongue = new THREE.Group(); tongue.position.set(0, 0.1, 3.4); jaw.add(tongue); put(tongue, B(0.16, 0.06, 2.2), cel(0xd8402c), [0, 0, 1]); for (const s of [-1, 1]) put(tongue, B(0.1, 0.06, 0.8), cel(0xd8402c), [s * 0.16, 0, 2.3], [0, s * 0.45, 0]);
  fuse(skull); fuse(jaw); fuse(hatch); head.scale.setScalar(1.08);
  root.add(head);
  // Where to land, when there's somewhere to land.
  const target = new THREE.Mesh(new THREE.RingGeometry(1.75, HATCH - 0.35, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); target.position.set(0, 1.5, -0.2); skull.add(target);
  const at = new THREE.Matrix4(), rot = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3();
  let open = 0;
  return { root: new THREE.Group().add(root, holder), sync(p, t, dt, cam) {
    void cam; const wrap = this.root; // The body is where it is; only the head belongs to the prop's own place.
    const yaw = wrap.rotation.y; origin.copy(wrap.position); wrap.position.set(0, 0, 0); wrap.rotation.y = 0; root.position.copy(origin); root.rotation.y = yaw;
    head.rotation.x = -p.a; open += (p.b - open) * Math.min(1, dt * 14); jaw.rotation.x = open * 0.62; skull.rotation.x = -open * 0.22; tongue.scale.z = 0.02 + Math.max(0, Math.sin(t * 2.3)) ** 8 * (Math.sin(t * 40) * 0.15 + 0.85); tongue.visible = tongue.scale.z > 0.1 && open < 0.5;
    const down = p.pose === 'lie', dead = p.pose === 'down', flash = p.pose === 'daze' && Math.sin(t * 40) > 0, hot = Math.min(1, p.c), pulse = 0.5 + 0.5 * Math.sin(t * (p.c > 1.2 ? 22 : 6));
    skin.emissiveIntensity = flash || dead ? 0.7 : hot * 0.2 + (down ? 0.1 * pulse : 0); spine.emissiveIntensity = down ? 0.4 + 0.5 * pulse : hot * 0.3; plug.emissiveIntensity = down ? 0.5 + 0.6 * pulse : 0.05 + hot * 0.3; target.visible = down; target.scale.setScalar(1 + 0.07 * Math.sin(t * 6)); (target.material as THREE.MeshBasicMaterial).color.setHex(p.c > 1.2 && Math.sin(t * 22) > 0 ? 0xff5030 : 0xffd060); eye.color.setHex(down ? 0x6a5a30 : dead ? 0x302820 : open > 0.6 ? 0xff5a28 : 0xffc840); throat.color.setHex(down ? 0x7a3a20 : 0xff6a20);
    for (let i = 0; i < n - 5; i++) { const a = body[i + 3], b = body[i + 4], k = i + 4 > n - 24 ? Math.max(0.16, (n - i - 4) / 24) : i < 5 ? 0.74 + i * 0.055 : 1; rot.lookAt(a, b, up); quat.setFromRotationMatrix(rot); pos.addVectors(a, b).multiplyScalar(0.5); scl.set(k, k, 1.06); at.compose(pos, quat, scl); for (const s of sets) s.setMatrixAt(i, at); hide[of(i)].setMatrixAt(row[i], at); }
    for (const s of [...sets, ...hide]) s.instanceMatrix.needsUpdate = true;
  } } as Drawn;
}
