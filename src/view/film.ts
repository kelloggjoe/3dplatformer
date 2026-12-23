import * as THREE from 'three';
import { Character, type Stance } from './character';
import { canvas, cel } from './paint';

export type V3 = [number, number, number];
/** One camera set-up. In the hub, measured from where you start, looking the way you'll face. */
export interface Cut { at: number; from: V3; to?: V3; look: V3; lookTo?: V3; fov?: number; hub?: boolean; shake?: number }
/** A sound, and when. */
export type Cue = [t: number, name: string, power?: number];

export const ease = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export const lin = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Follow a list of marks, easing from each to the next. */
export function track(t: number, keys: [number, V3][], soft = true): V3 {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix3(keys[i - 1][1], keys[i][1], (soft ? ease : lin)(t, keys[i - 1][0], keys[i][0]));
  return keys[keys.length - 1][1];
}
export const level = (t: number, keys: [number, number][]) => track(t, keys.map(([a, v]) => [a, [v, 0, 0]]))[0];
/** Thrown from a to b, `up` metres over the top of it. */
export const toss = (t: number, t0: number, t1: number, a: V3, b: V3, up: number): V3 => { const k = lin(t, t0, t1), p = mix3(a, b, k); p[1] += up * 4 * k * (1 - k); return p; };

type Pose = Partial<Omit<Stance, 'at' | 'yaw'>>;
const REST: Omit<Stance, 'at' | 'yaw'> = { tilt: [0, 0, 0], head: [0, 0, 0], drop: 0, H: [[-0.42, -0.08, 0.02], [0.42, -0.08, 0.02]], F: [[-0.16, -0.68, 0.02], [0.16, -0.68, 0.02]], fall: 0, wind: 0, squash: 1 };
/** The Cowboy's whole acting range. */
export const POSE = {
  stand: {},
  sit: { F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.38, 0.02, 0.28], [0.38, 0.02, 0.28]] },
  // Elbows on the bar.
  lean: { tilt: [0.16, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.3, 0.14, 0.46], [0.3, 0.14, 0.46]] },
  reach: { tilt: [0.3, 0, 0], F: [[-0.16, -0.42, 0.3], [0.16, -0.42, 0.3]], H: [[-0.2, 0.2, 0.78], [0.2, 0.2, 0.78]] },
  drink: { tilt: [-0.22, 0, 0], head: [-0.5, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.17, 0.5, 0.46], [0.17, 0.5, 0.46]] },
  wipe: { tilt: [0.05, 0, 0], head: [-0.1, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.4, 0.05, 0.2], [0.12, 0.46, 0.5]] },
  hide: { tilt: [-0.12, 0, 0], F: [[-0.12, -0.42, 0.36], [0.12, -0.42, 0.36]], H: [[-0.3, 0.0, -0.36], [0.3, 0.0, -0.36]] },
  up: { tilt: [-0.08, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.46, 0.86, 0.1], [0.46, 0.86, 0.1]] },
  point: { tilt: [0.14, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.38, -0.02, 0.1], [0.3, 0.3, 0.72]] },
  twirl: { tilt: [-0.06, 0, 0], F: [[-0.16, -0.42, 0.36], [0.16, -0.42, 0.36]], H: [[-0.36, 0.0, 0.2], [0.5, 0.8, 0]] },
  // Out the door, arms and legs everywhere.
  fly: { tilt: [-0.35, 0, 0], head: [0.1, 0, 0], H: [[-0.72, 0.5, 0.1], [0.72, 0.5, 0.1]], F: [[-0.36, -0.6, 0.2], [0.36, -0.6, 0.2]], fall: 9, wind: 6 },
  flat: { tilt: [1.52, 0, 0], drop: -0.52, H: [[-0.56, 0.62, 0.1], [0.56, 0.62, 0.1]], F: [[-0.24, -0.7, -0.05], [0.24, -0.7, -0.05]] },
  // Sat in the road, thinking it over.
  daze: { tilt: [-0.1, 0, 0], drop: -0.36, H: [[-0.46, -0.2, -0.1], [0.46, -0.2, -0.1]], F: [[-0.2, -0.3, 0.52], [0.2, -0.3, 0.52]] },
  gulp: { tilt: [-0.2, 0, 0], head: [-0.5, 0, 0], drop: -0.36, H: [[-0.46, -0.2, -0.1], [0.12, 0.5, 0.44]], F: [[-0.2, -0.3, 0.52], [0.2, -0.3, 0.52]] },
  vain: { tilt: [-0.08, 0.35, 0.06], head: [-0.16, -0.5, 0.12], H: [[-0.4, 0, 0.06], [0.4, 0.74, 0.12]] },
  slump: { tilt: [0.2, 0, 0], head: [0.4, 0, 0], drop: -0.06, H: [[-0.34, -0.24, 0.14], [0.34, -0.24, 0.14]] },
  grab: { tilt: [0.6, 0, 0], drop: -0.22, H: [[-0.3, -0.1, 0.5], [0.24, -0.16, 0.72]], F: [[-0.18, -0.46, 0.1], [0.18, -0.46, -0.1]] },
} satisfies Record<string, unknown> as unknown as Record<string, Pose>;
export type PoseName = 'stand' | 'sit' | 'lean' | 'reach' | 'drink' | 'wipe' | 'hide' | 'up' | 'point' | 'twirl' | 'fly' | 'flat' | 'daze' | 'gulp' | 'vain' | 'slump' | 'grab';
/** The pose for this moment: each key says when a change begins, and it takes `d` seconds. */
export function pose(t: number, keys: [number, PoseName, number?][]): Omit<Stance, 'at' | 'yaw'> {
  let q = { ...REST, ...POSE[keys[0][1]] };
  for (const [a, name, d = 0.2] of keys.slice(1)) {
    if (t <= a) break;
    const k = ease(t, a, a + d), n = { ...REST, ...POSE[name] };
    q = { tilt: mix3(q.tilt, n.tilt, k), head: mix3(q.head, n.head, k), drop: mix(q.drop, n.drop, k), H: [mix3(q.H[0], n.H[0], k), mix3(q.H[1], n.H[1], k)], F: [mix3(q.F[0], n.F[0], k), mix3(q.F[1], n.F[1], k)], fall: mix(q.fall!, n.fall!, k), wind: mix(q.wind!, n.wind!, k), squash: 1 };
  }
  return q;
}

/** Every limb for itself. */
export function flail(q: Omit<Stance, 'at' | 'yaw'>, t: number) {
  const s = (a: number, b = 0) => Math.sin(t * a + b);
  q.H = [[-0.66 - s(21) * 0.1, 0.42 + s(23) * 0.42, 0.12 + s(19, 1) * 0.34], [0.66 + s(20, 2) * 0.1, 0.42 + s(22, 2.4) * 0.42, 0.12 + s(18, 3) * 0.34]];
  q.F = [[-0.3, -0.62 + s(20, 1) * 0.14, 0.1 + s(20) * 0.4], [0.3, -0.62 + s(20, 4) * 0.14, 0.1 - s(20) * 0.4]];
  return q;
}
export interface Script { length: number; cuts: Cut[]; cues: Cue[]; act: (t: number, dt: number) => void }

const soft = () => canvas(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
/** The one from the title screen. It's a small solar system. */
export function planet(to: THREE.Object3D, at: V3, size: number, face: [string, string, string], ring: string) {
  const t = canvas(1024, 512, (x) => {
    const oval = (from: number, to: number) => { for (const [r, w, a] of [[1, 26, 0.95], [0.86, 12, 0.6], [0.76, 30, 0.8]]) { x.globalAlpha = a; x.lineWidth = w; x.strokeStyle = ring; x.beginPath(); x.ellipse(0, 0, 480 * r, 118 * r, 0, from, to); x.stroke(); } x.globalAlpha = 1; };
    x.translate(512, 256); x.rotate(-0.16); oval(Math.PI, Math.PI * 2);
    x.save(); x.beginPath(); x.arc(0, 0, 218, 0, 7); x.clip(); const g = x.createLinearGradient(-200, -160, 200, 160); face.forEach((c, i) => g.addColorStop(i / 2, c)); x.fillStyle = g; x.fillRect(-256, -256, 512, 512); x.globalAlpha = 0.16; x.fillStyle = '#fff'; for (const [y, h] of [[-150, 22], [-92, 40], [-10, 16], [44, 46], [128, 20]]) { x.beginPath(); x.ellipse(0, y, 260, h, 0, 0, 7); x.fill(); } x.restore(); oval(0, Math.PI);
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); o.position.set(...at); o.renderOrder = -1; to.add(o); return o;
}

/** How a set is lit: one hard light, very little fill, an edge from behind, and air you can see. */
export interface Mood { fill: number; key: number; keyColor: number; rim: number; rimPower: number; haze: number; near: number; far: number; /** The same, out in the street: the building against the sky. */ out: { fill: number; key: number; rim: number; rimPower: number; near: number; far: number; haze: number }; /** Light falling through the room: from, to, how wide at the bottom, colour, strength. */ shafts: [from: V3, to: V3, r: number, color: number, power: number][] }

/** A silent short: its own set, its own light, and a last scene out in the hub itself. */
export class Film {
  set = new THREE.Scene();
  /** Things that turn up in the hub for the last scene. */
  tail = new THREE.Group();
  hero = new Character();
  sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
  /** Always on the far side of whoever is being filmed, so everyone has an edge. */
  private rim = new THREE.DirectionalLight(0xffffff, 1);
  private fill: THREE.HemisphereLight;
  private full: number;
  private fog = new THREE.Fog(0, 5, 40);
  private clock = { value: 0 };
  private motes: THREE.Points;
  private inside: THREE.Object3D[] = [];
  t = 0;
  script!: Script;
  private cue = 0;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();

  constructor(spawn: THREE.Vector3, facing: number, sky: { top: number; low: number; hemi: number; ground: number; power: number }, private mood: Mood) {
    this.tail.position.copy(spawn); this.tail.rotation.y = facing;
    this.fill = new THREE.HemisphereLight(sky.hemi, sky.ground, sky.power); this.full = sky.power;
    this.set.add(this.fill, this.sun, this.sun.target, this.rim, this.rim.target); this.set.fog = this.fog;
    for (const [from, to, r, color, power] of mood.shafts) {
      const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), l = d.length(), g = new THREE.CylinderGeometry(r, r * 0.22, l, 36, 1, true).translate(0, l / 2, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color).multiplyScalar(power) }, t: this.clock }, vertexShader: 'varying vec2 u; varying vec3 n, e; void main(){ u = uv; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 c; uniform float t; varying vec2 u; varying vec3 n, e; void main(){ float a = pow(abs(dot(normalize(n), normalize(e))), 2.2); a *= smoothstep(0., .12, u.y) * pow(1. - u.y, .8); a *= .82 + .18 * sin(u.x * 43. + sin(u.y * 6. + t * .5) * 2.); gl_FragColor = vec4(c * a, 1.); }' }));
      m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.renderOrder = 5; this.set.add(m); this.inside.push(m);
    }
    { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.sin(i * 91.7) * 43758.5 % 1) * 9; p[i * 3 + 1] = 0.4 + Math.abs(Math.sin(i * 37.3) * 9631.7 % 1) * 5; p[i * 3 + 2] = (Math.sin(i * 17.9) * 7531.3 % 1) * 6; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: mood.keyColor, size: 0.05, map: soft(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); this.motes.frustumCulled = false; this.set.add(this.motes); this.inside.push(this.motes); }
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.05;
    const c = this.sun.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.near = 1; c.far = 60;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(sky.top) }, b: { value: new THREE.Color(sky.low) } }, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; uniform vec3 a, b; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.02, .5, h)), 1.);\n#include <colorspace_fragment>\n}' }));
    this.set.add(dome);
  }
  private get shot() { let c = this.script.cuts[0]; for (const q of this.script.cuts) if (q.at <= this.t) c = q; return c; }
  /** The last scene happens out in the real hub. */
  get outside() { return !!this.shot.hub; }
  get over() { return this.t >= this.script.length; }

  /** Move on by `dt`, reporting any sounds passed on the way. */
  play(dt: number, sound: (name: string, power?: number) => void) {
    this.t += dt;
    const { cues, act } = this.script;
    while (this.cue < cues.length && cues[this.cue][0] <= this.t) { const [at, n, p] = cues[this.cue++]; if (this.t - at < 0.3) sound(n, p); }
    const out = this.outside; if (this.hero.root.parent !== (out ? this.tail : this.set)) (out ? this.tail : this.set).add(this.hero.root);
    act(this.t, dt);
  }
  frame(cam: THREE.PerspectiveCamera, still: boolean) {
    const s = this.shot, next = this.script.cuts[this.script.cuts.indexOf(s) + 1]?.at ?? this.script.length, k = ease(this.t, s.at, next);
    this.a.set(...mix3(s.from, s.to ?? s.from, k)); this.b.set(...mix3(s.look, s.lookTo ?? s.look, k));
    if (s.hub) { this.tail.updateMatrixWorld(); this.tail.localToWorld(this.a); this.tail.localToWorld(this.b); }
    if (s.shake && !still) { this.a.y += Math.sin(this.t * 61) * s.shake; this.a.x += Math.sin(this.t * 47) * s.shake; }
    // Somebody is holding this camera, and breathing.
    if (!still) { const t = this.t, q = this.a.distanceTo(this.b) * 0.0035; this.b.x += (Math.sin(t * 1.1) + Math.sin(t * 2.7 + 1) * 0.4) * q; this.b.y += (Math.sin(t * 0.9 + 2) + Math.sin(t * 3.1) * 0.35) * q; }
    cam.position.copy(this.a); cam.lookAt(this.b);
    if (!s.hub) {
      const m = this.mood, street = this.a.x > 30, o = street ? m.out : m; this.clock.value = this.t;
      this.fill.intensity = this.full * o.fill; this.sun.intensity = o.key; this.sun.color.setHex(m.keyColor); this.rim.color.setHex(o.rim); this.rim.intensity = o.rimPower;
      this.fog.color.setHex(o.haze); this.fog.near = o.near; this.fog.far = o.far; for (const q of this.inside) q.visible = !street;
      this.rim.target.position.copy(this.b); this.rim.position.subVectors(this.b, this.a).setY(0).normalize().multiplyScalar(9).add(this.b); this.rim.position.y += 6.5; this.rim.position.x += 2;
      this.motes.position.set(Math.sin(this.t * 0.21) * 0.6, Math.sin(this.t * 0.17) * 0.4, this.t * 0.06);
    }
    // On a narrow screen, stand back rather than cut people off.
    const f = Math.min(100, (Math.atan((Math.tan(((s.fov ?? 40) * Math.PI) / 360) * Math.max(1.6, cam.aspect)) / cam.aspect) * 360) / Math.PI); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
  /** Fold away whatever is left lying about. True once it's gone. */
  clear(k: number) { for (const o of this.tail.children) if (k > 0) o.scale.multiplyScalar(Math.min(1, 0.5 + k)); else o.visible = false; return k <= 0; }
  dispose() {
    this.tail.removeFromParent();
    for (const r of [this.set, this.tail, this.hero.root]) r.traverse((o) => { const m = o as THREE.Mesh; if (!m.geometry) return; if (!m.geometry.userData.shared) m.geometry.dispose(); for (const q of [m.material].flat()) { (q as THREE.MeshBasicMaterial).map?.dispose(); q.dispose(); } });
    this.sun.shadow.map?.dispose();
  }
}

// ───────────── Scenery and extras ─────────────
export const B = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), C = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n), S = (r = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
export const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

/** Somebody at the next table. All they have to do is look round. */
export function patron(kind: 'lizard' | 'gent' | 'frog', coat: number, hat: number, skin: number) {
  const root = new THREE.Group(), head = new THREE.Group(), c = cel(coat), k = cel(skin), h = cel(hat), ink = cel(0x1c1018), eye = new THREE.MeshBasicMaterial({ color: 0xfff4d8 });
  put(root, C(0.2, 0.42, 0.95, 9), c, [0, 0.95, 0]); put(root, S(0.3, 9, 6), c, [0, 1.38, 0], [0, 0, 0], [1.15, 0.6, 0.9]); root.add(head); head.position.set(0, 1.66, 0.04);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.34, 1.36, 0); root.add(a); put(a, C(0.09, 0.09, 0.5, 6), c, [0, -0.1, 0.2], [1.1, 0, 0]); put(a, S(0.1, 7, 5), k, [0, -0.2, 0.44]); return a; });
  put(head, S(0.27, 10, 8), k, [0, 0, 0], [0, 0, 0], kind === 'frog' ? [1.3, 0.85, 1] : [1, 1.05, 1]);
  if (kind === 'lizard') put(head, C(0.1, 0.2, 0.4, 7).rotateX(Math.PI / 2), k, [0, -0.06, 0.3]); else if (kind === 'gent') { put(head, S(0.09, 7, 5), k, [0, -0.02, 0.28]); for (const s of [-1, 1]) put(head, new THREE.ConeGeometry(0.06, 0.26, 6), ink, [s * 0.12, -0.11, 0.26], [0, 0, s * 1.75]); } else put(head, B(0.42, 0.03, 0.05), ink, [0, -0.08, 0.24]);
  const up = kind === 'frog' ? 0.2 : 0.07; for (const s of [-1, 1]) { put(head, S(0.085, 8, 6), eye, [s * (kind === 'frog' ? 0.19 : 0.12), up, 0.2]); put(head, S(0.04, 6, 5), ink, [s * (kind === 'frog' ? 0.19 : 0.12), up, 0.275]); }
  const top = kind === 'frog' ? 0.24 : 0.17; put(head, C(0.44, 0.44, 0.04, 14), h, [0, top, 0]); put(head, C(0.2, 0.25, 0.26, 10), h, [0, top + 0.14, 0]);
  return { root, head, arms };
}
export type Extra = ReturnType<typeof patron>;
export const stool = (h: number) => { const g = new THREE.Group(), w = cel(0x7a4a2c), r = cel(0xa03a34); put(g, C(0.34, 0.32, 0.12, 14), r, [0, h - 0.06, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.1; put(g, C(0.035, 0.045, h, 6), w, [Math.sin(a) * 0.2, h / 2 - 0.05, Math.cos(a) * 0.2], [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16]); } put(g, new THREE.TorusGeometry(0.24, 0.02, 5, 14).rotateX(Math.PI / 2), w, [0, h * 0.35, 0]); return g; };

/** A little band. Chords by the bar, a tune over the top in half-steps above the key; null is a rest. */
export function band(from: number, to: number, beat: number, key: number, chords: number[], tune: (number | null)[], lead = 'key'): Cue[] {
  const out: Cue[] = [], hz = (n: number) => key * 2 ** (n / 12);
  for (let i = 0; from + i * beat < to; i++) {
    const t = from + i * beat, c = chords[Math.floor(i / 8) % chords.length], n = tune[i % tune.length];
    if (i % 4 === 0) out.push([t, 'bass', hz(c - (i % 8 ? 17 : 12))]); else if (i % 4 === 2) for (const q of [0, 4, 7]) out.push([t, 'chord', hz(c + q)]);
    if (n !== null) out.push([t, lead, hz(12 + n)]);
  }
  return out;
}
