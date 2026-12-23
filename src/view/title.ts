import * as THREE from 'three';
import { Character } from './character';
import { crest, CREST } from './paint';

const TAU = Math.PI * 2;
/** Where the cigarette's tip is, measured from the middle of his head. */
const TIP = new THREE.Vector3(0.268, 0.151, 0.355), LIPS = new THREE.Vector3(0.1, 0.1, 0.3);
/** Seconds from one drag to the next. */
const DRAG = 7.2;

/** A city that never shuts, on a world with rings over it. Painted once, and only ever seen through smoke. */
function city() {
  const c = document.createElement('canvas'), W = (c.width = 1920), H = (c.height = 1080), x = c.getContext('2d')!; let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const sky = x.createLinearGradient(0, 0, 0, H); for (const [k, v] of [[0, '#050720'], [0.3, '#0d1440'], [0.52, '#23205f'], [0.72, '#6a2670'], [1, '#b8455e']] as const) sky.addColorStop(k, v); x.fillStyle = sky; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,240,255,${0.3 + r() * 0.7})`; const s = r() < 0.06 ? 4 : 1 + r() * 1.6; x.fillRect(r() * W, r() * r() * H * 0.55, s, s); }
  // The neighbour, with rings, and its two moons.
  const planet = (a: number, b: number, q: number, light: string, dark: string) => { const g = x.createRadialGradient(a - q * 0.4, b - q * 0.45, q * 0.1, a, b, q); g.addColorStop(0, light); g.addColorStop(1, dark); x.fillStyle = g; x.beginPath(); x.arc(a, b, q, 0, TAU); x.fill(); };
  const ring = (from: number, to: number) => { x.save(); x.translate(1230, 285); x.rotate(-0.32); for (const [q, w, col] of [[330, 24, '#7f86b8'], [375, 13, '#b0628c'], [412, 20, '#4f9ab0']] as const) { x.strokeStyle = col; x.lineWidth = w; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(0, 0, q, q * 0.24, 0, from, to); x.stroke(); } x.restore(); };
  ring(Math.PI, TAU); planet(1230, 285, 215, '#8f8cc8', '#1c1a4c'); x.save(); x.beginPath(); x.arc(1230, 285, 215, 0, TAU); x.clip(); x.translate(1230, 285); x.rotate(-0.32); for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${pick(['190,190,240', '30,20,80', '150,90,160'])},.22)`; x.fillRect(-240, -190 + i * 44 + r() * 14, 480, 10 + r() * 22); } x.restore(); ring(0, Math.PI);
  planet(700, 150, 46, '#d8f4ff', '#3a6aa8'); planet(860, 330, 20, '#ffe6b0', '#b0563a');
  // Towers, five deep. The near ones are dark, and every light in them is on.
  const lamps = ['#ffd76a', '#ff9a4a', '#7fe8f0', '#ff6aa8', '#fff2c8'];
  const tower = (a: number, w: number, top: number, d: number) => {
    const body = ['#2e2c68', '#201f52', '#161640', '#0d0e2e', '#07081c'][d], unit = [5, 7, 9, 12, 16][d]; x.fillStyle = body;
    const kind = Math.floor(r() * 5); x.fillRect(a, top, w, H - top);
    if (kind === 0) { x.fillRect(a + w * 0.18, top - w * 0.35, w * 0.64, w * 0.36); x.fillRect(a + w * 0.34, top - w * 0.68, w * 0.32, w * 0.4); x.beginPath(); x.moveTo(a + w * 0.42, top - w * 0.66); x.lineTo(a + w * 0.5, top - w * 1.5); x.lineTo(a + w * 0.58, top - w * 0.66); x.fill(); }
    else if (kind === 1) { x.beginPath(); x.moveTo(a, top + 1); x.lineTo(a + w, top - w * 0.5); x.lineTo(a + w, top + 1); x.fill(); }
    else if (kind === 2) { x.beginPath(); x.ellipse(a + w / 2, top, w / 2, w * 0.38, 0, Math.PI, 0); x.fill(); x.fillRect(a + w / 2 - 2, top - w * 0.8, 4, w * 0.5); }
    // A water tank on legs. It wouldn't be this town without one.
    else if (kind === 3) { const q = Math.min(w * 0.3, 44), m = a + w * 0.55; x.fillRect(m - q / 2, top - q * 1.5, q, q); x.beginPath(); x.moveTo(m - q * 0.6, top - q * 1.45); x.lineTo(m, top - q * 2.05); x.lineTo(m + q * 0.6, top - q * 1.45); x.fill(); x.fillRect(m - q * 0.4, top - q * 0.6, 3, q * 0.6); x.fillRect(m + q * 0.34, top - q * 0.6, 3, q * 0.6); }
    x.fillStyle = 'rgba(120,150,255,.14)'; x.fillRect(a, top, Math.max(2, w * 0.05), H - top);
    for (let b = top + unit; b < H; b += unit * 1.75) { const lit = r() < 0.55 ? 0.34 : 0.05; for (let q = a + unit * 0.8; q < a + w - unit; q += unit * 1.35) if (r() < lit) { x.globalAlpha = 0.55 + r() * 0.45; x.fillStyle = r() < 0.72 ? lamps[0] : pick(lamps); x.fillRect(q, b, unit * 0.72, unit); } } x.globalAlpha = 1;
  };
  const haze = (y: number, col: string) => { const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col); x.fillStyle = g; x.fillRect(0, y, W, H - y); };
  for (let d = 0; d < 5; d++) { for (let a = -40 - r() * 60; a < W + 40;) { const w = [46, 66, 96, 140, 200][d] * (0.7 + r() * 0.7); tower(a, w, [430, 470, 540, 640, 800][d] + (r() - 0.5) * [300, 330, 330, 260, 150][d], d); a += w + r() * [6, 16, 40, 90, 170][d]; } haze([560, 600, 660, 760, 900][d], ['rgba(150,60,120,.55)', 'rgba(110,50,130,.45)', 'rgba(60,40,120,.4)', 'rgba(30,24,80,.4)', 'rgba(10,10,40,.3)'][d]); }
  // Neon, in shapes rather than words.
  const tube = (col: string, w: number, path: () => void) => { x.save(); x.lineCap = x.lineJoin = 'round'; x.shadowColor = col; x.shadowBlur = 34; x.strokeStyle = col; x.lineWidth = w; for (let i = 0; i < 2; i++) { x.beginPath(); path(); x.stroke(); } x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = w * 0.36; x.beginPath(); path(); x.stroke(); x.restore(); };
  const plate = (a: number, b: number, w: number, h: number) => { x.fillStyle = '#120a2c'; x.beginPath(); x.roundRect(a, b, w, h, 14); x.fill(); };
  plate(330, 520, 150, 330); tube('#ff3f8a', 9, () => { x.roundRect(344, 534, 122, 302, 12); }); tube('#5ff0ff', 8, () => { for (const [i, k] of [[0, 1], [1, 0.8], [2, 1.1]] as const) { const y = 590 + i * 92; x.moveTo(372, y); x.lineTo(438, y); x.moveTo(405, y - 26 * k); x.lineTo(405, y + 34 * k); x.moveTo(380, y + 30); x.lineTo(430, y + 22); } });
  plate(1560, 430, 300, 190); tube('#ffb03a', 9, () => { x.moveTo(1590, 545); x.quadraticCurveTo(1710, 625, 1830, 545); x.moveTo(1650, 556); x.quadraticCurveTo(1660, 462, 1690, 470); x.quadraticCurveTo(1710, 486, 1730, 470); x.quadraticCurveTo(1760, 462, 1770, 556); });
  plate(955, 610, 118, 250); tube('#59f2c0', 8, () => { x.arc(1014, 690, 34, 2.4, 7.0); x.moveTo(1014, 760); x.lineTo(1014, 830); x.moveTo(990, 806); x.lineTo(1014, 832); x.lineTo(1038, 806); });
  x.save(); x.translate(640, 640); x.fillStyle = '#ffcf6a'; x.shadowColor = '#ff9a3a'; x.shadowBlur = 40; x.fillRect(-10, -8, 170, 148); x.shadowBlur = 0; x.translate(26, 14); x.scale(1.2, 1.2); crest(x, CREST); x.restore();
  // Traffic, some of it in lanes.
  for (const [y, tilt, n] of [[560, -0.09, 34], [700, 0.06, 40], [430, 0.03, 20]] as const) for (let i = 0; i < n; i++) { const a = r() * W, b = y + (a - W / 2) * tilt + r() * 12, l = 16 + r() * 60, g = x.createLinearGradient(a, 0, a + l, 0), col = r() < 0.5 ? '255,80,70' : '255,250,220'; g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},1)`); x.fillStyle = g; x.fillRect(a, b, l, 4); }
  // Rain, and everything lit catching in it.
  x.lineWidth = 1.4; for (let i = 0; i < 900; i++) { const a = r() * W, b = r() * H, l = 18 + r() * 34; x.strokeStyle = `rgba(170,190,255,${0.05 + r() * 0.13})`; x.beginPath(); x.moveTo(a, b); x.lineTo(a - l * 0.22, b + l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.anisotropy = 4; return t;
}

const NOISE = `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }`;
const FLAT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** How thick the smoke is here, curled so it never looks like a stack of discs. */
const THICK = `uniform sampler2D smoke; uniform float t, a; ${NOISE}
float thick(vec2 u){ vec2 p = vec2(u.x * a, u.y) * 3.4; vec2 q = vec2(fbm(p + vec2(0., -t * .16)), fbm(p + vec2(5.2, 1.3 - t * .13))) - .47; float d = texture2D(smoke, u + q * vec2(.075 / a, .075)).r; return d * (.45 + 1.15 * fbm(p * 1.7 + q * 2.4 + vec2(0., -t * .22))); }`;

interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number; from: number; to: number; ink: number; seed: number }

/** The title: him, a lamp post, and a cigarette. There's a city back there, but all you see of it is what the smoke lets you. */
export class Title {
  hero = new Character();
  private t = 0;
  private aspect = 1.78;
  private puffs: Puff[] = [];
  private due = 0;
  private lung = 0;
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  private cam = new THREE.PerspectiveCamera(30, 1.78, 0.1, 40);
  private rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, depthBuffer: false });
  private blobs: THREE.InstancedMesh;
  private haze = new THREE.Scene(); private back = new THREE.Scene(); private front = new THREE.Scene(); private stage = new THREE.Scene();
  private uni = { smoke: { value: this.rt.texture }, city: { value: city() }, t: { value: 0 }, a: { value: 1.78 }, tip: { value: new THREE.Vector2() }, glow: { value: 0 }, side: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } };
  private static N = 340;

  constructor() {
    const quad = new THREE.PlaneGeometry(2, 2), pass = (scene: THREE.Scene, frag: string, blend = false) => { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: FLAT, fragmentShader: frag, depthTest: false, depthWrite: false, transparent: blend })); m.frustumCulled = false; scene.add(m); };
    this.blobs = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'varying vec2 p; varying float ink; void main(){ p = position.xy; ink = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.xy, 0., 1.); }',
      fragmentShader: 'varying vec2 p; varying float ink; void main(){ float d = max(0., 1. - dot(p, p)); gl_FragColor = vec4(d * d * ink, 0., 0., 1.); }' }), Title.N);
    this.blobs.setColorAt(0, new THREE.Color()); this.blobs.frustumCulled = false; this.haze.add(this.blobs);
    pass(this.back, `varying vec2 u; uniform sampler2D city; ${THICK}
      void main(){
        float d = thick(u), wide = a / 1.7778; vec2 c = vec2((u.x - .5) * min(1., wide) + .5 + sin(t * .05) * .008, (u.y - .5) * min(1., 1. / wide) + .5); c = vec2((c.x - .5) * .8 + .52, c.y * .8);
        // Thin smoke catches the light. Thick smoke is a window.
        float open = smoothstep(.05, .8, d); vec3 town = texture2D(city, c).rgb; town = mix(town, vec3(dot(town, vec3(.33))), -.12);
        vec3 night = mix(vec3(.030, .022, .062), vec3(.075, .045, .13), u.y * .6 + .25 * (1. - abs(u.x - .7)));
        vec2 g = (u - vec2(a > 1.15 ? .7 : .62, .46)) * vec2(a, 1.); night += vec3(.13, .075, .2) * exp(-dot(g, g) * 3.2);
        vec3 rim = mix(vec3(.55, .36, .66), vec3(.95, .55, .55), u.y) * smoothstep(.02, .2, d) * (1. - open) * .16; vec3 fog = mix(vec3(.34, .33, .46), vec3(.62, .58, .68), smoothstep(.2, 1., d)) * smoothstep(.04, .7, d);
        gl_FragColor = vec4(mix(night, town * 1.5, open) + rim + fog * (.17 + .13 * fbm(u * vec2(a, 1.) * 7. + vec2(0., -t * .3))), 1.);
      }`);
    pass(this.front, `varying vec2 u; uniform vec2 tip; uniform float glow; ${THICK}
      void main(){
        float d = thick(u + vec2(.013, .02)); vec2 q = (u - tip) * vec2(a, 1.); float l = length(q), ember = smoothstep(.0085, .004, l), halo = exp(-l * 26.) * (.35 + .65 * glow);
        vec3 c = vec3(.86, .74, .92) * smoothstep(.12, .9, d) * .1; float k = smoothstep(.12, .9, d) * .1;
        // The thread off the tip, two strands turning round each other till they come apart.
        float h = u.y - tip.y, far = smoothstep(.0, .42, h); if (h > 0. && h < .5) for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1., x = (u.x - tip.x) * a + h * .06 - s * (sin(h * 26. - t * 2.1) * .012 + sin(h * 11. - t * 1.3) * .03 * far) * smoothstep(0., .12, h), w = .0022 + .013 * far; float l = exp(-x * x / (w * w)) * (1. - far) * smoothstep(0., .01, h) * .75; c = mix(c, vec3(.80, .78, .88), l); k = max(k, l); }
        c += vec3(1., .42, .12) * halo * .7; c = mix(c, vec3(1., .62 + .3 * glow, .3 + .4 * glow), ember); gl_FragColor = vec4(c, max(k, ember));
      }`, true);
    const over = this.front.children[0] as THREE.Mesh; Object.assign(over.material as THREE.Material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    // Him and his bit of street, cut out of black paper, with whatever light the smoke is throwing round the edges.
    this.stage.overrideMaterial = new THREE.ShaderMaterial({ uniforms: this.uni, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 n, v; varying float up; void main(){ up = (modelMatrix * vec4(position, 1.)).y; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -q.xyz; gl_Position = projectionMatrix * q; }',
      fragmentShader: `varying vec3 n, v; varying float up; uniform sampler2D smoke, city; uniform vec2 res; void main(){ vec3 m = normalize(n) * (gl_FrontFacing ? 1. : -1.); vec2 u = gl_FragCoord.xy / res, w = u + m.xy * .05; float e = pow(1. - max(0., dot(m, normalize(v))), 2.6) * smoothstep(.0, .06, up), lit = smoothstep(.05, .7, texture2D(smoke, w).r);
        gl_FragColor = vec4(vec3(.010, .007, .022) + mix(vec3(.5, .3, .7), texture2D(city, w).rgb * 1.6, .55) * e * (.03 + .97 * lit), 1.); }` });
    const add = (g: THREE.BufferGeometry, x: number, y: number, z = 0, rz = 0) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); m.rotation.z = rz; this.stage.add(m); return m; }, can = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
    add(new THREE.BoxGeometry(60, 2, 0.9), 0, -1.01, 0);
    // A lamp post with an arm, out.
    add(can(0.055, 0.075, 5), 0.56, 2.5, -0.1); add(can(0.13, 0.17, 0.5), 0.56, 0.25, -0.1); add(new THREE.TorusGeometry(0.1, 0.03, 8, 20).rotateX(Math.PI / 2), 0.56, 0.52, -0.1); add(new THREE.TorusGeometry(0.075, 0.025, 8, 20).rotateX(Math.PI / 2), 0.56, 1.72, -0.1);
    // A hydrant. Every street has one.
    const hx = 0.98; add(can(0.15, 0.15, 0.48), hx, 0.26, 0.15); add(can(0.2, 0.2, 0.05), hx, 0.03, 0.15); add(can(0.185, 0.185, 0.05), hx, 0.5, 0.15); add(new THREE.SphereGeometry(0.15, 16, 8, 0, TAU, 0, 1.57), hx, 0.52, 0.15); add(can(0.035, 0.045, 0.08, 6), hx, 0.7, 0.15); for (const s of [-1, 1]) { add(can(0.065, 0.065, 0.12), hx + s * 0.19, 0.38, 0.15, Math.PI / 2); add(can(0.085, 0.085, 0.04, 8), hx + s * 0.25, 0.38, 0.15, Math.PI / 2); }
    // In the game his feet aren't joined on. With only an outline to go by, that needs a trouser leg.
    add(can(0.1, 0.085, 0.44), -0.07, 0.33, 0, -0.14);
    this.stage.add(this.hero.root); this.pose(0);
    // It's been a long evening already.
    this.lens(this.aspect); for (let i = 0; i < 14 * 30; i++) this.step(1 / 30);
  }

  /** Back against the post, one boot up on it, and a hand to his mouth now and then. */
  private pose(dt: number) {
    const t = this.t, u = t % DRAG, s = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); }, up = s(0.2, 0.9) * (1 - s(2.0, 2.7)), out = s(2.3, 2.7) * (1 - s(4, 4.8)), breath = Math.sin(t * 1.25) * 0.008;
    this.uni.glow.value = s(0.9, 1.4) * (1 - s(1.7, 2.3));
    this.hero.act({ at: [0.1, 0, 0], yaw: -1.72, tilt: [-0.2 - breath, 0, 0], head: [0.1 - 0.24 * out + 0.05 * up, 0.04, 0], drop: -0.03 + breath,
      H: [[-0.4, -0.2 - breath, 0.02], [0.4 - 0.12 * up, -0.2 + 0.66 * up, 0.04 + 0.42 * up]], F: [[-0.13, -0.66, 0.06], [0.13, -0.36, -0.24]], wind: 0.6 + 0.4 * Math.sin(t * 0.6) }, dt);
  }
  private place(p: THREE.Vector3) { const head = (this.hero as unknown as { head: THREE.Object3D }).head, v = p.clone(); head.updateWorldMatrix(true, false); return head.localToWorld(v).project(this.cam); }
  private lens(aspect: number) {
    this.aspect = aspect; const c = this.cam, wide = aspect > 1.15; c.aspect = aspect;
    // He stands to the right of the list, or behind it if there's no room beside.
    const tall = wide ? 2.42 : 3.3, d = tall / 2 / Math.tan((c.fov * Math.PI) / 360), shift = (wide ? 0.44 : 0.3) * aspect * (tall / 2), y = wide ? 0.99 : 1.08;
    c.position.set(-shift, y, d); c.lookAt(-shift, y, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.flat.left = -aspect; this.flat.right = aspect; this.flat.updateProjectionMatrix();
  }
  private step(dt: number) {
    this.t += dt; this.pose(dt); const u = this.t % DRAG, r = Math.random, out = (v: THREE.Vector3): [number, number] => [v.x * this.aspect, v.y], [tx, ty] = out(this.place(TIP)); this.uni.tip.value.set((tx / this.aspect + 1) / 2, (ty + 1) / 2);
    const add = (p: Omit<Puff, 'age' | 'seed'>) => { if (this.puffs.length < Title.N) this.puffs.push({ ...p, age: 0, seed: r() * 100 }); };
    // One thread off the tip, always.
    for (this.due += dt * 15; this.due > 1; this.due--) add({ x: tx, y: ty + 0.01, vx: -0.02 + (r() - 0.5) * 0.02, vy: 0.26 + r() * 0.05, life: 9 + r() * 3, from: 0.014, to: 0.34 + r() * 0.2, ink: 0.6 });
    // Some of it slides off behind him and hangs about under the lamp.
    if (r() < dt * 5) add({ x: tx + 0.1 + r() * 0.75, y: ty - 0.25 - r() * 0.75, vx: 0.02 - r() * 0.06, vy: 0.05, life: 8 + r() * 4, from: 0.12, to: 0.34 + r() * 0.2, ink: 0.2 });
    // And every so often, a lungful.
    if (u > 2.45 && u < 3.9) for (this.lung += dt * 42; this.lung > 1; this.lung--) { const [x, y] = out(this.place(LIPS)), k = 1 - (u - 2.45) / 1.6; add({ x, y, vx: -(0.55 + r() * 1.05) * (0.4 + k), vy: -0.16 + r() * 0.34, life: 10 + r() * 5, from: 0.075, to: 0.4 + r() * 0.4, ink: 0.5 }); }
    this.puffs = this.puffs.filter((p) => (p.age += dt) < p.life);
    for (const p of this.puffs) { const k = p.age, curl = Math.min(1, k * 0.6); p.vx *= Math.exp(-dt * 0.95); p.vy += (0.085 - p.vy) * dt * 0.55; p.x += (p.vx + Math.sin(k * 1.5 + p.y * 3.2 + this.t * 0.4) * 0.075 * curl - 0.03 * curl) * dt; p.y += p.vy * dt; }
  }

  render(gl: THREE.WebGLRenderer, dt: number) {
    const size = gl.getDrawingBufferSize(this.uni.res.value), aspect = size.x / size.y; if (Math.abs(aspect - this.aspect) > 0.001) this.lens(aspect);
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 40) this.step(Math.min(left, 1 / 40));
    this.uni.t.value = this.t; this.uni.a.value = aspect;
    const m = new THREE.Matrix4(), c = new THREE.Color(); this.blobs.count = this.puffs.length;
    this.puffs.forEach((p, i) => { const k = p.age / p.life, s = p.from + (p.to - p.from) * (1 - (1 - k) ** 1.7); this.blobs.setMatrixAt(i, m.makeScale(s, s, 1).setPosition(p.x, p.y, 0)); this.blobs.setColorAt(i, c.setRGB(p.ink * Math.min(1, p.age * 5) * (1 - k) ** 1.1, 0, 0)); });
    this.blobs.instanceMatrix.needsUpdate = true; this.blobs.instanceColor!.needsUpdate = true;
    const auto = gl.autoClear, w = Math.round(540 * aspect); if (this.rt.width !== w) this.rt.setSize(w, 540);
    gl.setRenderTarget(this.rt); gl.autoClear = true; const was = gl.getClearColor(new THREE.Color()), al = gl.getClearAlpha(); gl.setClearColor(0, 1); gl.render(this.haze, this.flat); gl.setRenderTarget(null); gl.setClearColor(was, al);
    gl.render(this.back, this.flat); gl.autoClear = false; gl.clearDepth(); gl.render(this.stage, this.cam); gl.render(this.front, this.flat); gl.autoClear = auto;
  }
}
