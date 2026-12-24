import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RepeatWrapping, Shape, SRGBColorSpace, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3 } from 'three';
import cloth from '../../assets/character/poncho.png?inline';
import model from './character-model.json';
import { patchArt } from './antlers';
import { badge, hatGeometry } from './props';
import type { Player } from '../sim/player';

const TAU = Math.PI * 2;
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const SEG = 28, RINGS = 6;
type P3 = [number, number, number];

const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** One part of the packed model (see scripts/pack-character.mjs). */
function part(name: keyof typeof model) {
  const m = model[name], p = Float32Array.from(new Int16Array(bytes(m.position).buffer), (v) => v / 30000), c = bytes(m.color), g = new BufferGeometry();
  const col = new Float32Array(c.length), k = new Color();
  for (let i = 0; i < c.length; i += 3) k.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, SRGBColorSpace).toArray(col, i);
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A pose for the camera. Hands and feet are measured from the waist. */
export interface Stance { at: P3; yaw: number; tilt: P3; head: P3; drop: number; H: [P3, P3]; F: [P3, P3]; squash?: number; fall?: number; wind?: number }

/**
 * The Space Cowboy. Loose parts, posed in code: floating hands and feet make every state readable
 * at a glance without a rig, and nothing here feeds back into the simulation.
 */
export class Character {
  /** Aboard something, and not to be drawn. */
  gone = false;
  root = new Group();
  private spin = new Group();
  private body = new Group();
  hands: Object3D[] = [];
  private head: Object3D;
  private patches: Object3D[];
  private nod = 0;
  private glance = 0;
  private stand = new Vector3();
  private feet: Object3D[] = [];
  private mats: MeshStandardMaterial[] = [];

  private poncho!: BufferGeometry;
  private spread = 0;
  private twigs = new Group();
  private curl = 0;
  private tumbleA = 0;
  private yaw = 0;
  private phase = 0;
  private squash = 1;
  private squashV = 0;
  private lean = 0;
  private roll = 0;
  private pitch = 0;
  private pop = 0;
  private flip = 0;
  private flipAxis: 'x' | 'z' | 'y' = 'x';
  private flipFrom = 0;
  private flipDur = 0;
  private flipT = 1;
  private drop = 0;
  private lastSpeed = 0;
  private idle = 0;

  constructor() {
    const skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    this.mats.push(skin);
    const add = (name: keyof typeof model) => {
      const o = new Mesh(part(name), skin);
      o.position.fromArray(model[name].pivot);
      o.castShadow = true;
      this.body.add(o);
      return o;
    };
    add('body');
    this.head = add('head');
    // Room on the crown for a patch from each hub: one behind, one on either side, and the last one out in front.
    this.patches = [0, 1, 2, 3].map((i) => {
      const g = badge(i), a = Math.PI + [0, 1.25, -1.25, Math.PI][i], holder = new Group();
      g.scale.setScalar(0.24);
      g.position.set(0, 0.525, 0.262);
      g.rotation.x = -0.12;
      holder.rotation.y = a;
      holder.add(g);
      holder.visible = false;
      this.head.add(holder);
      return holder;
    });
    this.plate();
    this.hands.push(add('hand_R'), add('hand_L'));
    this.feet.push(add('foot_R'), add('foot_L')); this.jingle();
    this.buildPoncho();
    this.buildTwigs();
    // The pivot sits at the waist so flips turn around the body's centre.
    this.spin.position.y = 0.78;
    this.spin.add(this.body);
    this.root.add(this.spin);
  }

  /** The tumbleweed: a loose ball of hoops that gathers round you when you roll. */
  private buildTwigs() {
    const m = new MeshStandardMaterial({ color: 0xbd8952, roughness: 0.95 });
    this.mats.push(m);
    for (let i = 0; i < 11; i++) {
      const h = new Mesh(new TorusGeometry(0.44 + (i % 3) * 0.035, 0.02, 5, 26), m);
      h.rotation.set(i * 1.9, i * 2.7, i * 0.8);
      h.position.set(Math.sin(i * 3) * 0.04, Math.cos(i * 5) * 0.04, Math.sin(i * 7) * 0.04);
      h.castShadow = true;
      this.twigs.add(h);
    }
    this.spin.add(this.twigs);
  }

  /** The prizes: a hat of gold for finding everything, and a poncho of gold for all three of its patches. */
  gilded = false; private gold = false;
  private heads: BufferGeometry[] = []; private shell!: Mesh; private cloth!: MeshStandardMaterial; private glints: { o: Sprite; hat: boolean; at: number }[] = [];
  /** Off the Diamondback: a gold strap round each heel and a wheel behind it. */
  private spurs: Object3D[] = []; private wheels: Object3D[] = [];
  private jingle() {
    const gold = new MeshStandardMaterial({ color: 0xffc52a, emissive: 0xb86000, emissiveIntensity: 0.35, roughness: 0.38, metalness: 0.2 }); this.mats.push(gold);
    for (const f of this.feet) {
      const box = new Box3().setFromBufferAttribute((f as Mesh).geometry.getAttribute('position') as BufferAttribute), g = new Object3D(), w = (box.max.x - box.min.x) / 2, back = box.min.z, y = box.min.y + (box.max.y - box.min.y) * 0.42;
      const strap = new Mesh(new TorusGeometry(w * 1.02, 0.016, 6, 16, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 1.6, 1), gold); strap.rotation.y = 0; strap.position.set((box.min.x + box.max.x) / 2, y, back + w * 0.98);
      const pin = new Mesh(new BoxGeometry(0.03, 0.03, 0.09), gold); pin.position.set(strap.position.x, y, back - 0.045);
      const pts: Vector2[] = []; for (let i = 0; i < 12; i++) { const r = i % 2 ? 0.034 : 0.085, a = (i * Math.PI) / 6; pts.push(new Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
      const wheel = new Mesh(new ExtrudeGeometry(new Shape(pts), { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01).rotateY(Math.PI / 2), gold); wheel.position.set(strap.position.x, y, back - 0.11);
      for (const m of [strap, pin, wheel]) { m.castShadow = true; g.add(m); } g.visible = false; f.add(g); this.spurs.push(g); this.wheels.push(wheel);
    }
  }
  spur(on: boolean) { for (const g of this.spurs) g.visible = on; }
  gild(hat: boolean, poncho: boolean) {
    this.gilded = hat; (this.head as Mesh).geometry = this.heads[hat ? 1 : 0]; this.shell.visible = hat; if (poncho === this.gold) return; this.gold = poncho;
    this.cloth.roughness = poncho ? 0.38 : 0.88; this.cloth.metalness = poncho ? 0.2 : 0; this.cloth.emissive.setHex(poncho ? 0xb86000 : 0); this.cloth.emissiveIntensity = 0.3; this.stitch();
  }
  /** The hat is part of the head, told apart by its three browns. Its gold twin takes the same place. */
  private plate() {
    const head = this.head as Mesh, whole = head.geometry, p = whole.getAttribute('position'), c = whole.getAttribute('color'), tone = new Color(), tones = [[0.33, 0xffc02c], [0.22, 0xf8a414], [0.13, 0xc4780c]], rest: number[][] = [[], []], hat: number[][] = [[], []];
    for (let i = 0; i < p.count; i += 3) {
      const r = c.getX(i), t = p.getY(i) + p.getY(i + 1) + p.getY(i + 2) > 0.75 && c.getZ(i) < 0.06 && c.getY(i) > 0.03 ? tones.find(([k]) => Math.abs(k - r) < 0.02) : undefined, to = t ? hat : rest;
      for (let k = i; k < i + 3; k++) { to[0].push(p.getX(k), p.getY(k), p.getZ(k)); if (t) tone.setHex(t[1]); else tone.setRGB(c.getX(k), c.getY(k), c.getZ(k)); to[1].push(tone.r, tone.g, tone.b); }
    }
    const make = ([at, col]: number[][]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); return g; };
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.3 }); this.mats.push(m);
    this.heads = [whole, make(rest)]; this.shell = new Mesh(make(hat), m); this.shell.castShadow = true; this.shell.visible = false; head.add(this.shell);
    // A glint here and there, never two at once.
    const art = document.createElement('canvas'); art.width = art.height = 64; const x = art.getContext('2d')!; x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 5 : 31; x.lineTo(32 + Math.sin(a) * r, 32 - Math.cos(a) * r); } x.fill();
    const s = new SpriteMaterial({ map: new CanvasTexture(art), color: 0xfff3c0, transparent: true, depthWrite: false });
    ([[0.5, 0.36, 0.3, 1], [-0.26, 0.6, 0.42, 1], [-0.44, 0.38, -0.38, 1], [0.34, 0.1, 0.36, 0], [-0.36, 0, -0.3, 0], [0.1, -0.08, -0.46, 0]] as const).forEach(([X, Y, Z, on], i) => { const o = new Sprite(s); o.position.set(X, Y, Z); o.visible = false; (on ? head : this.body).add(o); this.glints.push({ o, hat: !!on, at: i * 0.61 }); });
  }
  private glint() { for (const { o, hat, at } of this.glints) { const u = (this.idle * 0.42 + at * 1.7) % 1, on = (hat ? this.gilded : this.gold) && u < 0.16; o.visible = on; if (on) { const k = Math.sin((u / 0.16) * Math.PI); o.scale.setScalar(0.3 * k + 0.001); o.material.rotation = u * 5; } } }

  /** A ring of cloth from the neck: a cape at rest, a canopy when gliding. */
  private buildPoncho() {
    // One extra column doubles up at the back, so the pattern can wrap.
    const g = (this.poncho = new BufferGeometry()), W = SEG + 1, n = W * RINGS, idx: number[] = [], uv = new Float32Array(n * 2);
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    for (let r = 0; r < RINGS; r++) for (let i = 0; i < W; i++) {
      uv.set([i / SEG, 1 - r / (RINGS - 1)], (r * W + i) * 2);
      if (r + 1 < RINGS && i < SEG) { const a = r * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    const c = document.createElement('canvas'), map = (this.weave = new CanvasTexture(c)); c.width = 1024; c.height = 512;
    map.colorSpace = SRGBColorSpace; map.wrapS = RepeatWrapping; map.anisotropy = 8;
    this.plain.onload = () => this.stitch(); this.plain.src = cloth;
    const m = (this.cloth = new MeshStandardMaterial({ map, side: DoubleSide, roughness: 0.88 }));
    this.mats.push(m);
    const mesh = new Mesh(g, m);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.body.add(mesh);
  }

  private drape(dt: number, p: Player) {
    this.glint();
    this.spread = damp(this.spread, p.state === 'glide' ? 1 : 0, 14, dt);
    const k = this.spread, pos = this.poncho.getAttribute('position');
    // Falling lifts the hem; running streams it backward.
    const air = p.grounded || p.state === 'grind' ? 0 : clamp(-p.vel.y / 24, -0.3, 0.7) * (1 - k);
    const back = clamp(p.speed / 22, 0, 0.8) * (1 - k);
    for (let r = 0; r < RINGS; r++) {
      const t = r / (RINGS - 1);
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG - 0.5) * TAU, s = Math.sin(a), c = Math.cos(a);
        const flap = Math.sin(this.idle * (9 + k * 8) + a * 3 + t * 3) * t * (0.012 + 0.05 * k + 0.02 * p.speed / 15);
        const wide = 0.17 + t * (0.27 + 0.1 * air + k * 0.85) * (1 - this.curl * 0.6), deep = 0.17 + t * (0.2 + 0.1 * air + k * 0.45) * (1 - this.curl * 0.5);
        const y = 0.25 - t * t * (0.36 - air * 0.55 - k * 0.4) + flap - k * t * t * s * s * 0.12;
        pos.setXYZ(r * (SEG + 1) + i, s * wide, y + (c < 0 ? -c * back * t * 0.22 : 0), c * deep - (c < 0.2 ? back * t * 0.38 : 0));
      }
    }
    pos.needsUpdate = true;
    this.poncho.computeVertexNormals();
    const N = this.poncho.getAttribute('normal');
    for (let r = 0; r < RINGS; r++) {
      const a = r * (SEG + 1), b = a + SEG;
      tmp.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, tmp.x, tmp.y, tmp.z); N.setXYZ(b, tmp.x, tmp.y, tmp.z);
    }
  }

  private weave!: CanvasTexture;
  private plain = new Image();
  private sewn = [false, false, false];
  /** Patches from Antlers Pearson, sewn on across the back where you can see them: which of the three you have. */
  sew(got: boolean[]) { this.sewn = got; this.stitch(); }
  private stitch() {
    const x = (this.weave.image as HTMLCanvasElement).getContext('2d')!; x.clearRect(0, 0, 1024, 512); if (this.plain.width) x.drawImage(this.plain, 0, 0, 1024, 512);
    if (this.gold) {
      // Cloth of gold: the same weave, every colour of it turned to a shade of the one metal.
      x.save(); x.globalCompositeOperation = 'color'; x.fillStyle = '#ffb20f'; x.fillRect(0, 0, 1024, 512); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#f2a81c'; x.fillRect(0, 0, 1024, 512);
      x.globalCompositeOperation = 'screen'; for (let i = 0; i < 8; i++) { const g = x.createLinearGradient(i * 128, 0, i * 128 + 128, 0); g.addColorStop(0.3, 'rgba(255,230,130,0)'); g.addColorStop(0.5, 'rgba(255,214,96,.55)'); g.addColorStop(0.7, 'rgba(255,230,130,0)'); x.fillStyle = g; x.fillRect(i * 128, 0, 128, 512); } x.restore();
    }
    // The seam is down the middle of the back, so whatever sits on it is drawn at both ends. Cloth is longer than it is tall, hence the squeeze.
    this.sewn.forEach((on, i) => { if (on) for (const at of [0, 1024]) { x.save(); x.translate(at + [-122, 0, 122][i], [292, 262, 292][i]); x.rotate([-0.14, 0.05, 0.12][i]); x.scale(1.02, 1.95); x.translate(-50, -50); patchArt(x, i); x.restore(); } });
    this.weave.needsUpdate = true;
  }
  wear(found: boolean[]) { this.patches.forEach((g, i) => { g.visible = found[i]; }); }
  reset(p: Player) { this.yaw = p.facing; this.pop = 0; this.flipT = 1; this.squash = 1; this.squashV = 0; }
  addPop(y: number) { this.pop = clamp(this.pop - y, -0.6, 0.6); }
  kick(v: number) { this.squashV += v; }

  /** Starts a somersault of `turns` about an axis, eased out over `dur` seconds. */
  private tumble(axis: 'x' | 'y' | 'z', turns: number, dur: number) {
    this.flipAxis = axis; this.flipFrom = turns * TAU; this.flipDur = dur; this.flipT = 0;
  }

  onMove(move: string) {
    this.flipT = 1;
    this.kick(5.5);
    if (move === 'Triple jump') this.tumble('x', 2, 0.85);
    else if (move === 'Backflip') this.tumble('x', -1, 0.75);
    else if (move === 'Side flip') this.tumble('z', 1, 0.62);
    else if (move === 'Swing jump') this.tumble('x', 1, 0.55);
    else if (move === 'Rail jump') this.tumble('y', 1, 0.42);
    else if (move === 'Bounce') this.tumble('x', 1, 0.5);
    else if (move === 'Launch') this.tumble('x', 3, 1.2);
    else if (move === 'Wall kick') this.tumble('y', 1, 0.36);
    else if (move === 'Rollout') this.tumble('x', 1, 0.42);
    else if (move === 'Pound jump') this.tumble('y', 2, 0.9);
    else if (move === 'Spring') this.tumble('y', 1, 0.7);
    else if (move === 'Ground pound') this.tumble('x', 1, 0.2);
    else if (move === 'Wall jump') this.tumble('y', 1, 0.36);
  }

  /** What he's holding up, and the light behind it. */
  private prize = new Group();
  private rays = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0xffd968, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide }));
  private trophies: Object3D[] = [];
  private trophy(what: number) {
    if (!this.trophies.length) {
      const gold = new MeshStandardMaterial({ color: 0xffc21f, roughness: 0.25, metalness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.4 }), band = new MeshStandardMaterial({ color: 0xf0503c, roughness: 0.6 }), hat = new Group();
      for (const g of hatGeometry()) hat.add(new Mesh(g, gold)); const b = new Mesh(new TorusGeometry(0.352, 0.03, 8, 28).rotateX(Math.PI / 2), band); b.position.y = 0.09; hat.add(b);
      this.trophies = [hat, badge(0), badge(1), badge(2)]; this.prize.add(...this.trophies);
      const p: number[] = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = i % 2 ? 2.1 : 2.7; p.push(0, 0, 0, Math.sin(a - 0.1) * r, Math.cos(a - 0.1) * r, 0, Math.sin(a + 0.1) * r, Math.cos(a + 0.1) * r, 0); }
      this.rays.geometry.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); this.rays.frustumCulled = false; this.root.add(this.prize, this.rays);
    }
    this.trophies.forEach((o, i) => { o.visible = i === what; });
  }
  /** Everything stops and he turns to you. A patch (`what` 1 to 3) he holds up; a hat (0) goes straight on over the one he's wearing. `t` in seconds, or below 0 to put it away. */
  cheer(dt: number, t: number, at: Vector3, yaw: number, what = 0) {
    if (t < 0) { this.prize.visible = this.rays.visible = false; return; }
    this.trophy(what); if (!what) return this.crown(dt, t, at, yaw);
    // Down, round, and up on his toes.
    const dip = Math.sin(clamp(t / 0.3, 0, 1) * Math.PI), up = clamp((t - 0.24) / 0.24, 0, 1), e = 1 + 1.9 * (up - 1) ** 3 + 0.9 * (up - 1) ** 2, turn = (1 - clamp(t / 0.46, 0, 1)) ** 2 * TAU, hop = Math.sin(clamp((t - 0.24) / 0.4, 0, 1) * Math.PI) * 0.45, beat = t > 1.2 ? Math.max(0, Math.sin((t - 1.2) * 9)) * Math.exp(-(t - 1.2) * 3) : 0;
    this.act({ at: [at.x, at.y + hop, at.z], yaw: yaw + turn, tilt: [-0.1 * e, 0, 0.09 * e], head: [-0.12 * e, 0, -0.14 * e], drop: -0.26 * dip - beat * 0.05, squash: 1 + e * 0.05 - dip * 0.12 + beat * 0.05,
      H: [[-0.36 - 0.02 * e, -0.05 + 0.95 * e, 0.12], [0.42 + 0.03 * e, -0.02 + 0.03 * e, 0.06]], F: [[-0.16, -0.68, 0.02], [0.16 + 0.06 * e, -0.68 + 0.2 * e, 0.02 - 0.16 * e]], wind: 2 }, dt);
    const s = Math.max(0.001, e); this.prize.visible = true; this.prize.position.set(-0.4, 1.72 + (e - 1) * 0.3 + beat * 0.12, 0.14); this.prize.scale.setScalar(0.6 * (0.35 + 0.65 * s)); this.prize.rotation.set(0, Math.sin(t * 2.2) * 0.35, 0.1);
    this.rays.visible = up > 0; this.rays.position.set(-0.4, 1.85, -0.75); this.rays.rotation.z = t * 0.6; this.rays.scale.setScalar(s * 0.8);
  }
  /** When the new hat comes down on the old one, in step with the jingle's last note. */
  static readonly ON = 1.2;
  /** Tossed up spinning, caught by the brim in both hands, jammed down over the old one. Then a finger along the brim. */
  private crown(dt: number, t: number, at: Vector3, yaw: number) {
    const smooth = (a: number, b: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, ON = Character.ON;
    const crouch = Math.sin(clamp(t / 0.32, 0, 1) * Math.PI), turn = (1 - clamp(t / 0.46, 0, 1)) ** 2 * TAU, lift = smooth(0.2, 0.5), slam = clamp((t - ON + 0.13) / 0.13, 0, 1) ** 2, on = t >= ON, u = Math.max(0, t - ON), ring = on ? Math.exp(-u * 7) * Math.cos(u * 26) : 0, tip = smooth(ON + 0.38, ON + 0.62);
    // Rising on his toes with it held high, then everything goes into the push.
    const high = lift * (1 - slam), toes = smooth(0.62, ON - 0.13) * (1 - slam) * 0.14, brim = 0.9 + 0.44 * high, wide = 0.52 + 0.08 * high;
    const R: P3 = [-wide + 0.02 * tip, brim * Math.max(lift, 0.02) - 0.06 * ring + 0.02 * tip, 0.1 + 0.16 * high + 0.15 * tip], L: P3 = [wide - 0.08 * tip, (brim - 0.06 * ring) * lift * (1 - tip) - 0.1 * tip, 0.1 + 0.16 * high];
    this.act({ at: [at.x, at.y + toes, at.z], yaw: yaw + turn, tilt: [-0.05 * high, 0, 0.1 * tip], head: [-0.22 * high + 0.12 * ring + 0.06 * tip, 0, -0.16 * tip], drop: -0.24 * crouch - 0.16 * ring * (on ? 1 : 0), squash: 1 + 0.07 * toes / 0.14 - 0.12 * crouch - 0.26 * ring,
      H: [R, L], F: [[-0.16, -0.68, 0.02], [0.16 + 0.06 * tip, -0.68 + 0.02 * tip, 0.02]], wind: on ? 6 * Math.exp(-u * 2.5) : 2 }, dt);
    // Where it sits: over the crown, a touch cocked, brim on brim.
    this.root.updateMatrixWorld(true); tmp.set(0, 0.42, 0); this.head.localToWorld(tmp); this.root.worldToLocal(tmp);
    const p = this.prize, toss = smooth(0.12, 0.5); p.visible = true; p.scale.setScalar(0.9 * (0.3 + 0.7 * toss));
    p.position.set(tmp.x * slam, tmp.y + (0.62 * toss + Math.sin(toss * Math.PI) * 0.5) * (1 - slam) + 0.1 * Math.max(0, ring), tmp.z * slam + 0.05 * (1 - slam));
    p.rotation.set((-0.1 + 0.3 * high) + this.head.rotation.x * slam, (1 - smooth(0.12, 0.62)) * TAU * 1.5, (0.06 + 0.12 * ring) * slam + this.head.rotation.z * slam);
    this.rays.visible = on; this.rays.position.set(0, 1.5, -0.8); this.rays.rotation.z = t * 0.6; this.rays.scale.setScalar(1.1 * (1 - Math.exp(-u * 11)) + 0.0001);
  }

  /** On film: put exactly where the script says. */
  act(q: Stance, dt: number) {
    this.idle += dt;
    this.root.visible = true; this.root.position.set(...q.at); this.root.rotation.set(0, q.yaw, 0);
    const s = q.squash ?? 1; this.root.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    this.spin.rotation.set(q.tilt[0], q.tilt[1], q.tilt[2]); this.spin.position.y = 0.78 + q.drop; this.twigs.visible = false;
    this.head.rotation.set(...q.head);
    for (let i = 0; i < 2; i++) { this.hands[i].position.set(...q.H[i]); this.feet[i].position.set(...q.F[i]); }
    this.drape(dt, { state: 'air', grounded: !q.fall, vel: { y: -(q.fall ?? 0) }, speed: q.wind ?? 0 } as unknown as Player);
  }

  setOpacity(o: number) {
    this.root.visible = o > 0.02 && !this.gone;
    for (const m of this.mats) { m.transparent = o < 0.99; m.opacity = o; m.depthWrite = o > 0.5; }
  }

  update(dt: number, p: Player, pos: Vector3) {
    const s = p.state, sp = p.speed, run = sp / p.T.runSpeed;
    this.idle += dt;
    this.pop = damp(this.pop, 0, 18, dt);
    // The hat brim is wider than the body, so stand off a little from any wall we're against.
    const off = s === 'wall' || s === 'ledge' || s === 'wallrun' ? 0.16 : 0;
    this.stand.lerp(tmp.set(p.wallN.x * off, 0, p.wallN.z * off), 1 - Math.exp(-16 * dt));
    this.root.position.set(pos.x + this.stand.x, pos.y + this.pop, pos.z + this.stand.z);

    const turn = wrap(p.facing - this.yaw);
    this.yaw = wrap(this.yaw + turn * (1 - Math.exp(-26 * dt)));
    this.root.rotation.y = this.yaw;

    // Squash and stretch as a damped spring around 1.
    for (let left = Math.min(dt, 0.25); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.squashV += (-(this.squash - 1) * 420 - this.squashV * 26) * h;
      this.squash = clamp(this.squash + this.squashV * h, 0.55, 1.4);
    }
    let sy = this.squash;
    if (!p.grounded && (s === 'air' || s === 'pound')) sy *= 1 + clamp(Math.abs(p.vel.y) * 0.006, 0, 0.13);
    const sxz = 1 / Math.sqrt(sy);
    this.root.scale.set(sxz, sy, sxz);

    // ── Pose ──
    let pitch = 0, roll = 0, drop = 0;
    let H: [P3, P3] = [[-0.42, -0.08, 0.02], [0.42, -0.08, 0.02]];
    let F: [P3, P3] = [[-0.16, -0.68, 0.02], [0.16, -0.68, 0.02]];
    let rate = 24, swingRoll = 0;
    const accel = (sp - this.lastSpeed) / Math.max(dt, 1e-3);
    this.lastSpeed = sp;

    if (s === 'run' || s === 'skid') {
      if (s === 'skid') {
        pitch = -0.42;
        H = [[-0.5, 0.12, 0.2], [0.5, 0.12, 0.2]];
        F = [[-0.18, -0.6, 0.38], [0.18, -0.62, 0.2]];
      } else if (sp > 0.25) {
        // Stride length grows with speed, so feet match the ground at any pace.
        const stride = 1.15 + 1.55 * Math.min(1.4, run);
        this.phase = (this.phase + (sp * dt) / stride) % 1;
        const a = this.phase * TAU, k = Math.min(1, 0.25 + run * 0.85);
        const foot = (o: number, x: number): P3 => {
          const c = Math.sin(a + o), l = Math.cos(a + o);
          return [x, -0.68 + Math.max(0, l) * 0.34 * k, c * 0.46 * k];
        };
        F = [foot(0, -0.14), foot(Math.PI, 0.14)];
        const arm = (o: number, x: number): P3 => {
          const c = Math.sin(a + o);
          return [x * (1 - 0.12 * k), -0.02 + Math.abs(c) * 0.13 * k, c * 0.42 * k];
        };
        H = [arm(Math.PI, -0.42), arm(0, 0.42)];
        drop = Math.abs(Math.sin(a)) * 0.07 * k - 0.02;
        rate = 60;
      } else {
        const b = Math.sin(this.idle * 2.6);
        drop = b * 0.012;
        H[0][1] += b * 0.015; H[1][1] += b * 0.015;
      }
    } else if (s === 'crouch') {
      drop = -0.3; pitch = 0.25;
      const a = (this.phase = (this.phase + sp * dt * 0.7) % 1) * TAU, k = sp > 0.3 ? 0.16 : 0;
      F = [[-0.22, -0.38, Math.sin(a) * k], [0.22, -0.38, -Math.sin(a) * k]];
      H = [[-0.34, -0.2, 0.26 - Math.sin(a) * k], [0.34, -0.2, 0.26 + Math.sin(a) * k]];
    } else if (s === 'slide' || s === 'steep') {
      drop = -0.42; pitch = -0.75;
      F = [[-0.14, -0.55, 0.25], [0.16, -0.6, 0.05]];
      H = [[-0.52, 0.02, -0.2], [0.5, 0.22, 0]];
    } else if (s === 'dive' || s === 'belly') {
      pitch = s === 'dive' ? clamp(1.15 - p.vel.y * 0.045, 0.8, 1.75) : 1.5;
      drop = s === 'belly' ? -0.5 : -0.25;
      H = [[-0.24, 0.72, 0.12], [0.24, 0.72, 0.12]];
      F = [[-0.15, -0.72, -0.04], [0.15, -0.68, 0.06]];
    } else if (s === 'poundStart') {
      H = [[-0.32, -0.1, 0.25], [0.32, -0.1, 0.25]]; F = [[-0.14, -0.38, 0.22], [0.14, -0.38, 0.22]];
    } else if (s === 'pound' || s === 'poundLand') {
      drop = s === 'poundLand' ? -0.36 : 0;
      H = [[-0.46, 0.5, 0], [0.46, 0.5, 0]]; F = [[-0.2, -0.3, 0.38], [0.2, -0.3, 0.38]];
    } else if (s === 'wall') {
      pitch = 0.1;
      H = [[-0.4, 0.28, -0.24], [0.4, 0.02, -0.26]]; F = [[-0.18, -0.5, -0.2], [0.16, -0.7, -0.16]];
    } else if (s === 'ledge') {
      const w = Math.sin(this.idle * 12) * Math.min(0.08, sp * 0.05);
      H = [[-0.26 + w, 0.62, 0.3], [0.26 + w, 0.62, 0.3]]; F = [[-0.13, -0.66, 0.08], [0.13, -0.6, 0.14]];
    } else if (s === 'swing' && p.hook) {
      // Hang along the rope, legs trailing the motion.
      const rx = p.hook.pos.x - pos.x, ry = p.hook.pos.y - pos.y - 1.5, rz = p.hook.pos.z - pos.z;
      const c = Math.cos(p.facing), n = Math.sin(p.facing);
      const ahead = rx * n + rz * c, side = rx * c - rz * n;
      pitch = Math.atan2(ahead, ry); swingRoll = -Math.atan2(side, ry);
      const along = clamp((p.vel.x * n + p.vel.z * c) * 0.035, -0.4, 0.4);
      H = [[-0.05, 0.86, 0.04], [0.07, 0.7, 0.05]];
      F = [[-0.13, -0.66, 0.1 - along], [0.13, -0.52, 0.22 - along * 0.8]];
    } else if (s === 'glide') {
      const w = Math.sin(this.idle * 5) * 0.04;
      pitch = clamp(run * 0.28, 0, 0.4);
      swingRoll = clamp(-turn * 1.4, -0.35, 0.35);
      H = [[-0.9, 0.24 + w, 0.02], [0.9, 0.24 - w, 0.02]];
      F = [[-0.13, -0.68, -0.16 + w], [0.13, -0.62, -0.06 - w]];
    } else if (s === 'grind') {
      // Low surfing stance, leaning into bends, with arms out for balance.
      const w = Math.sin(this.idle * 7) * 0.05;
      drop = -0.2; pitch = 0.22;
      swingRoll = clamp(-turn * 3.2, -0.5, 0.5);
      H = [[-0.62, 0.16 + w, -0.08], [0.6, 0.2 - w, 0.14]];
      F = [[-0.03, -0.5, 0.3], [0.04, -0.48, -0.22]];
    } else if (s === 'roll' || s === 'ball') {
      drop = -0.3;
      H = [[-0.2, 0.02, 0.24], [0.2, 0.02, 0.24]]; F = [[-0.14, -0.3, 0.2], [0.14, -0.3, 0.2]];
    } else if (s === 'wallrun') {
      // Feet on the wall, body leaning out from it.
      const c = Math.cos(p.facing), n = Math.sin(p.facing), wall = Math.sign(p.wallN.x * c - p.wallN.z * n) || 1;
      this.phase = (this.phase + (sp * dt) / 2.3) % 1;
      const a = this.phase * TAU, foot = (o: number): P3 => [-wall * 0.2, -0.62 + Math.max(0, Math.cos(a + o)) * 0.3, Math.sin(a + o) * 0.42];
      swingRoll = -wall * 0.5; pitch = 0.18; rate = 60;
      F = [foot(0), foot(Math.PI)];
      H = [[-0.46, 0.08, Math.sin(a) * 0.35], [0.46, 0.08, -Math.sin(a) * 0.35]];
    } else if (s === 'fling') {
      pitch = 0.5;
      H = [[-0.5, 0.3, -0.2], [0.5, 0.3, -0.2]]; F = [[-0.15, -0.66, -0.2], [0.15, -0.6, -0.3]];
    } else if (s === 'mantle') {
      pitch = 0.5;
      H = [[-0.34, 0.05, 0.34], [0.34, 0.05, 0.34]]; F = [[-0.15, -0.6, -0.1], [0.15, -0.35, 0.25]];
    } else {
      const up = p.vel.y > 0;
      rate = 16;
      if (p.move === 'Long jump') {
        pitch = 0.55;
        H = [[-0.46, 0.05, -0.42], [0.46, 0.05, -0.42]]; F = [[-0.16, -0.6, 0.42], [0.16, -0.62, -0.36]];
      } else if (this.flipT < 0.9 && this.flipAxis === 'x') {
        H = [[-0.34, -0.16, 0.24], [0.34, -0.16, 0.24]]; F = [[-0.14, -0.42, 0.2], [0.14, -0.42, 0.2]];
      } else if (up) {
        const lead = p.move === 'Double jump' ? 1 : 0;
        H = [[-0.42, 0.05, -0.12], [0.42, 0.05, -0.12]];
        H[lead] = [lead ? 0.38 : -0.38, 0.6, 0.16];
        F = [[-0.15, -0.68, -0.14], [0.15, -0.68, -0.14]];
        F[1 - lead] = [lead ? -0.15 : 0.15, -0.42, 0.24];
        pitch = 0.08;
      } else {
        const w = Math.sin(this.idle * 22) * clamp((-p.vel.y - 12) / 14, 0, 1) * 0.12;
        H = [[-0.56, 0.24 + w, 0], [0.56, 0.24 - w, 0]]; F = [[-0.2, -0.6, 0.16], [0.18, -0.68, -0.1]];
        pitch = -0.05;
      }
    }
    this.drape(dt, p);
    const leaning = s === 'run';
    this.lean = damp(this.lean, leaning ? clamp(run * 0.16 + accel * 0.006, -0.3, 0.42) : 0, 12, dt);
    roll = leaning || s === 'slide' ? clamp(-turn * 26 * 0.028 * Math.min(1, run), -0.4, 0.4) : 0;
    this.roll = damp(this.roll, roll + swingRoll, swingRoll ? 18 : 9, dt);
    this.pitch = damp(this.pitch, pitch, 20, dt);
    this.drop = damp(this.drop, drop, rate, dt);

    if (this.flipT < 1) {
      this.flipT = Math.min(1, this.flipT + dt / this.flipDur);
      const e = 1 - (1 - this.flipT) ** 1.7;
      this.flip = this.flipFrom * e;
    } else this.flip = 0;
    const curled = s === 'roll' || s === 'ball';
    this.curl = damp(this.curl, curled ? 1 : 0, 18, dt);
    // Rolls exactly as far as it travels. On uncurling, finish the turn rather than unwinding it.
    if (curled) this.tumbleA = (this.tumbleA + (sp * dt) / 0.48) % TAU;
    else this.tumbleA = this.tumbleA > 0.01 ? Math.min(TAU, this.tumbleA + 16 * dt) % TAU : 0;
    this.twigs.scale.setScalar(Math.max(0.001, this.curl));
    this.twigs.visible = this.curl > 0.03;
    this.spin.rotation.set(
      this.pitch + this.lean + this.tumbleA + (this.flipAxis === 'x' ? this.flip : 0),
      this.flipAxis === 'y' ? this.flip : 0,
      this.roll + (this.flipAxis === 'z' ? this.flip : 0),
    );
    this.spin.position.y = 0.78 + this.drop;
    // Eyes on where we're going: the head undoes most of the body's pitch, and leads into turns.
    this.nod = damp(this.nod, this.flipT < 1 || curled ? 0 : clamp(-(this.pitch + this.lean) * 0.6, -0.8, 0.5), 14, dt);
    this.glance = damp(this.glance, clamp(turn * 2.2, -0.5, 0.5), 10, dt);
    this.head.rotation.set(this.nod, this.glance, 0);
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 2; i++) {
      this.hands[i].position.lerp(tmp.set(...H[i]), k);
      this.feet[i].position.lerp(tmp.set(...F[i]), k); this.wheels[i].rotation.x = this.phase * TAU * 2;
    }
  }
}
const tmp = new Vector3();
