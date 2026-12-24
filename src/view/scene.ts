import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../sim/game';
import type { Level, Sign } from '../sim/level';
import type { HubLevel } from '../sim/adventure';
import { DRONE_R } from '../sim/player';
import { StillShadows } from './shadows';
import { chunk, quickShadows, skipHidden } from './chunk';
import { City, coat } from './city';
import { LEVELS, type Quality } from '../quality';
import { Detail } from './detail';
import { Frontier } from './frontier';
import { cel, parting, who } from './paint';
import { scuffs } from './scuffs';
import { slice } from './slice';
import type { Stage } from './stage';
import { Ship, T } from './ship';
import { grille } from './shipyard';
import { SEA, Sunport } from './sunport';
import { PropsView, starShape } from './props';

const C = {
  top: 0xf3ead9, wall: 0x2f6f86, steep: 0xf2a93b, mover: 0x8fdcc6, spring: 0xffc93c, gate: 0xf0503c,
  skyTop: 0x2c86ad, skyLow: 0xffdcae, haze: 0xf6d9b4,
};

/**
 * Greybox material that reads its own geometry: walkable faces are pale, walls are teal, and slopes
 * too steep to stand on are hatched amber. Grid lines are 1 m, heavier every 4 m.
 */
const haze = { value: 0 };
function gridMaterial(top: number, wall: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTop = { value: new THREE.Color(top) };
    s.uniforms.uWall = { value: new THREE.Color(wall) };
    s.uniforms.uSteep = { value: new THREE.Color(C.steep) };
    s.uniforms.uFloor = haze;
    s.uniforms.uHaze = { value: new THREE.Color(C.haze) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN; varying float vY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal; vY = (modelMatrix * vec4(position, 1.)).y;')
      // Sides sit a hair behind the tops they meet, or joins between floors show as dotted lines.
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(normal.y) < .3) gl_Position.z += min(5e-4 * max(gl_Position.w, .5), .06 / max(gl_Position.w, .5));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vN; varying float vY;
        uniform vec3 uTop, uWall, uSteep, uHaze; uniform float uFloor;
        float line(vec2 p, float w) {
          vec2 f = fwidth(p) + 1e-5, d = abs(fract(p - .5) - .5) / f;
          vec2 l = (1. - smoothstep(w, w + 1., d)) * (1. - smoothstep(.25, .8, f));
          return max(l.x, l.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gn = normalize(vN);
        vec3 base; float g;
        if (gn.y > .64) {
          base = uTop;
          g = max(line(vP.xz, .1) * .12, line(vP.xz / 4., .5) * .2);
        } else {
          bool axis = max(abs(gn.x), abs(gn.z)) > .995;
          vec2 uv = vec2(axis ? gn.z * vP.x - gn.x * vP.z : .5, vP.y);
          g = max(line(uv, .1) * .14, line(uv / 4., .5) * .16);
          base = uWall;
          if (gn.y > .2) {
            float h = fract((vP.x + vP.y + vP.z) * .9), a = fwidth(vP.x + vP.y + vP.z);
            base = mix(uSteep, uSteep * .72, smoothstep(.5 - a, .5 + a, h));
          }
          if (gn.y < -.2) base *= .8;
        }
        base = mix(base, base * .35, g);
        // Undersides dissolve into the haze so islands read as floating.
        base = mix(base, uHaze, gn.y > .64 ? 0. : .85 * smoothstep(-6.5, -12., vY - uFloor));
        diffuseColor.rgb = base;`);
  };
  return m;
}

function signTexture(s: Sign) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
  x.font = `700 150px ${F}`;
  const w1 = x.measureText(s.text).width;
  x.font = `600 78px ${F}`;
  const w2 = s.sub ? x.measureText(s.sub).width : 0;
  c.width = Math.ceil(Math.max(w1, w2) + 24);
  c.height = s.sub ? 250 : 160;
  x.fillStyle = '#17323d';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.font = `700 150px ${F}`;
  x.fillText(s.text, c.width / 2, 126);
  if (s.sub) { x.font = `600 78px ${F}`; x.fillText(s.sub, c.width / 2, 218); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { t, w: c.width / 100, h: c.height / 100 };
}

export class SceneView {
  scene = new THREE.Scene();
  private drones: THREE.Group[] = [];
  private pads: THREE.Group[] = [];
  renderer: THREE.WebGLRenderer;
  sun = new THREE.DirectionalLight(0xfff0d8, 2.7); readonly shadows: StillShadows;
  private movers: THREE.Mesh[] = [];
  private springs: THREE.Group[] = [];
  private gates: THREE.Mesh[] = [];
  private hooks: THREE.Group[] = [];
  private reticle: THREE.Mesh;
  private rope: THREE.Mesh;
  private loop: THREE.Mesh;
  private throwT = 0;
  private airMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u; varying float h; void main(){ u = uv; h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; varying float h; uniform float t;
      void main(){
        // Streaks racing upward, each column at its own pace, fading out at the top.
        float c = floor(u.x * 26.), r = fract(sin(c * 91.7) * 437.5), f = fract(u.x * 26.) - .5;
        float s = fract(h * .16 - t * (.7 + r * .5) + r * 7.);
        float a = smoothstep(.5, .1, abs(f) * 2.) * smoothstep(.55, .95, s) * step(.35, r);
        gl_FragColor = vec4(1., 1., .97, (a * .75 + .07) * smoothstep(1., .72, u.y));
      }`,
  });
  private cores: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private ends: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private lastHook = new THREE.Vector3();
  private beam: THREE.Mesh;
  private starts: THREE.Group[] = [];
  private dot = new THREE.SphereGeometry(0.2, 10, 8);
  private dots = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, vertexColors: true, depthWrite: false });
  private blob: THREE.Mesh;
  private ring: THREE.Mesh;
  private sky: THREE.Object3D;
  private gateHot = new THREE.MeshStandardMaterial({ color: C.gate, emissive: C.gate, emissiveIntensity: 0.55, roughness: 0.4 });
  private gateCold = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.6 });
  private down = new THREE.Vector3(0, -1, 0);

  private rails: THREE.Object3D[][] = [];
  private winds: THREE.Object3D[][] = [];
  private props: PropsView | null = null;
  private stage: Stage | null;
  private detail: Detail | null = null;

  /** Levels come and go; the renderer is handed on from one to the next. */
  constructor(canvas: HTMLCanvasElement, private level: Level, renderer?: THREE.WebGLRenderer, smooth = true) {
    this.renderer = renderer ?? new THREE.WebGLRenderer({ canvas, antialias: smooth, powerPreference: 'high-performance' });
    // Painted ground and walls cost the most to colour in, so they wait until whatever stands in front has been drawn, then go nearest first.
    const paint = (o: THREE.Object3D) => ((o as THREE.Mesh).geometry?.getAttribute('box') ? 1 : 0);
    this.renderer.setOpaqueSort((a, b) => { const p = paint(a.object), q = paint(b.object); return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || p - q || (p ? 0 : a.material.id - b.material.id) || a.z - b.z || a.id - b.id; });
    // Asking each shader whether it worked makes the browser stop and wait for it.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    quickShadows(); skipHidden(); this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    const s = this.scene;
    const hub = 'boss' in level ? (level as HubLevel) : null;
    const stage: Stage | null = this.stage = hub?.index === 3 ? new Ship(hub) : hub?.index === 2 ? new City(hub) : hub?.index === 1 ? new Sunport(hub) : hub?.index === 0 ? new Frontier(hub) : null;
    if (this.stage && hub!.index < 2) parting(this.stage.root);
    s.fog = stage?.fog ?? new THREE.Fog(C.haze, 60, 210);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(C.skyTop) }, b: { value: new THREE.Color(C.skyLow) }, c: { value: new THREE.Color(C.haze) } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 a, b, c;
        void main(){ float y = normalize(d).y; vec3 k = mix(b, a, smoothstep(-.02, .34, y)); gl_FragColor = vec4(mix(c, k, smoothstep(-.12, .08, y)), 1.);
        #include <colorspace_fragment>
        }`,
    }));
    this.sky.frustumCulled = false;
    if (stage) { this.sky = stage.sky; s.add(stage.root); }
    s.add(this.sky);

    s.add(stage ? new THREE.HemisphereLight(stage.hemi.sky, stage.hemi.ground, stage.hemi.power) : new THREE.HemisphereLight(0xd8f0ff, 0xe0a878, 1.35));
    if (stage) { this.sun.color.set(stage.sun.color); this.sun.intensity = stage.sun.power; }
    if (stage?.sun.rim) {
      const rim = new THREE.DirectionalLight(stage.sun.rim, 1.1); rim.position.set(-30, 18, -40); s.add(rim);
    }
    const cam = this.sun.shadow.camera;
    cam.near = 1; cam.far = 110; this.shadows = new StillShadows(this.renderer, s, this.sun, hub?.index !== 0); this.shadows.resize(2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.07;
    this.sun.castShadow = true;
    s.add(this.sun, this.sun.target);

    const shade = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; s.add(m); return m; };
    const town = stage?.surface() ?? null;
    shade(new THREE.Mesh(level.groundGeometry, town ?? gridMaterial(C.top, C.wall)));
    if (hub && town) { this.detail = new Detail(hub, town, hub.index === 1 ? SEA : undefined); s.add(this.detail.root); }
    const looks: Record<string, THREE.Material> = { plain: gridMaterial(C.mover, 0x1f8a78), shaky: gridMaterial(0xf6c78a, 0xb9672c), door: gridMaterial(0xe59a4c, 0x9a4a2a), train: gridMaterial(0x5b6b74, 0x33434c), bomb: gridMaterial(0x5a2a2a, 0x2a1a22), crack: gridMaterial(0xc9b088, 0x7d6748), plate: gridMaterial(0xffd66b, 0xc48a1c), hot: gridMaterial(0xe8603c, 0x8c2f1c) };
    // Something in the props stands in for it.
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    for (const m of level.movers) { const skin = stage?.look(m.look) ?? null; if (town && skin) coat(m.geometry, skin); this.movers.push(shade(new THREE.Mesh(m.geometry, skin === 'clear' ? hidden : town && skin ? town : looks[m.look ?? 'plain']))); }

    scuffs(level.scuffs, (q) => (q.body ? this.movers[level.movers.findIndex((m) => m.body === q.body)] : s));

    const pad = new THREE.MeshStandardMaterial({ color: C.spring, roughness: 0.45 });
    const base = new THREE.MeshStandardMaterial({ color: 0x17323d, roughness: 0.7 });
    for (const sp of level.springs) {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 40), pad);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.1, 40), base);
      top.position.y = 0.2; foot.position.y = 0.05;
      top.castShadow = foot.receiveShadow = top.receiveShadow = true;
      g.add(foot, top);
      g.position.copy(sp.pos);
      s.add(g);
      this.springs.push(g);
    }

    const gold = new THREE.MeshStandardMaterial({ color: C.spring, roughness: 0.35, emissive: C.spring, emissiveIntensity: 0.25 });
    for (const h of level.hooks) {
      // Origin is the grab point: the bottom of a ring hanging from a floating cap.
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 12, 32), gold);
      ring.position.y = 0.36;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.16, 0.24, 24), base);
      cap.position.y = 0.86;
      ring.castShadow = cap.castShadow = true;
      g.add(ring, cap);
      g.position.copy(h.pos);
      s.add(g);
      this.hooks.push(g);
    }
    const steel = new THREE.MeshStandardMaterial({ color: 0xe8f1f2, roughness: 0.25, metalness: 0.1, emissive: 0x7fd4c0, emissiveIntensity: 0.25 });
    for (const r of level.rails) {
      // A rail with no end draws itself.
      if ('endless' in r) { this.rails.push([]); continue; }
      // The rider's feet are on the curve, so the tube sits just beneath it.
      const m = new THREE.Mesh(new THREE.TubeGeometry(r.curve, Math.ceil(r.length * 1.5), 0.1, 10).translate(0, -0.1, 0), steel);
      m.castShadow = true;
      s.add(m);
      const bits: THREE.Object3D[] = [m];
      this.rails.push(bits);
      if (r.closed) continue;
      for (const [p, q] of [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]]) {
        const end = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 24), gold);
        end.position.copy(p).y -= 0.1;
        end.lookAt(q.x, q.y - 0.1, q.z);
        s.add(end);
        bits.push(end);
      }
    }
    for (const v of level.vents) {
      const grate = new THREE.Mesh(new THREE.CylinderGeometry(v.radius, v.radius + 0.15, 0.06, 40), hub?.index === 3 ? [cel(T.mustard), cel(0xffffff, { map: grille() }), base] : base);
      grate.position.copy(v.pos).y += 0.03;
      grate.receiveShadow = true;
      const air = new THREE.Mesh(new THREE.CylinderGeometry(v.radius, v.radius * 0.9, v.height, 40, 1, true), this.airMat);
      air.position.copy(v.pos).y += v.height / 2;
      s.add(grate, air);
      this.winds.push([grate, air]);
    }
    const shell = new THREE.MeshStandardMaterial({ color: 0x3aa394, roughness: 0.4 }), eye = new THREE.MeshStandardMaterial({ color: C.gate, emissive: C.gate, emissiveIntensity: 0.6 });
    for (const d of level.drones) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(DRONE_R, 24, 16), shell);
      body.scale.y = 0.8;
      // A yellow landing pad on top says "stand here".
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.12, 28), pad);
      lid.position.y = DRONE_R * 0.8;
      const brim = new THREE.Mesh(new THREE.TorusGeometry(DRONE_R + 0.1, 0.07, 10, 32).rotateX(Math.PI / 2), base);
      g.add(body, lid, brim);
      for (const x of [-0.18, 0.18]) for (const z of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), eye); e.position.set(x, 0.12, z * (DRONE_R - 0.05)); g.add(e); }
      g.traverse((o) => { o.castShadow = true; });
      g.position.copy(d.pos);
      s.add(g);
      this.drones.push(g);
    }
    for (const l of level.launchers) {
      const g = new THREE.Group();
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(l.radius, l.radius + 0.1, 0.16, 40), base), top = new THREE.Mesh(new THREE.CylinderGeometry(l.radius * 0.82, l.radius * 0.82, 0.2, 40), this.gateHot);
      foot.position.y = 0.04; top.position.y = 0.06;
      g.add(foot, top);
      for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(l.radius * 0.8, 0.05, 8, 36).rotateX(Math.PI / 2), this.gateHot); g.add(ring); }
      g.position.copy(l.pos);
      s.add(g);
      this.pads.push(g);
      // The first few metres of where it sends you: five dots, each fainter than the last.
      const c = l.pos.clone().add(l.to).multiplyScalar(0.5); c.y = Math.max(l.pos.y, l.to.y) + l.height * 2 + 4;
      const way = new THREE.QuadraticBezierCurve3(l.pos, c, l.to), long = way.getLength(), row = new THREE.Group();
const at = [0, 1, 2, 3, 4].map((i) => { const g = this.dot.clone(), n = g.getAttribute('position').count, c = new Float32Array(n * 4).fill(1); for (let k = 0; k < n; k++) c[k * 4 + 3] = FADE[i]; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); const z = 1 - i * 0.09, p = way.getPointAt(Math.min(0.9, (3 + i * 1.35) / long)).sub(l.pos); return g.scale(z, z, z).translate(p.x, p.y, p.z); });
      const o = new THREE.Mesh(mergeGeometries(at)!, this.dots); o.position.copy(l.pos); row.add(o);
      s.add(row); this.starts.push(row);
    }
    this.reticle = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 40), new THREE.MeshBasicMaterial({ color: C.gate, transparent: true, depthTest: false }));
    this.reticle.renderOrder = 5;
    const hemp = new THREE.MeshStandardMaterial({ color: 0xc98a3c, roughness: 0.8 });
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 24), hemp);
    this.loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), hemp);
    this.rope.frustumCulled = false;
    this.rope.castShadow = true;
    s.add(this.reticle, this.rope, this.loop);

    const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const i = new THREE.InstancedMesh(g, m, Math.max(1, n));
      i.frustumCulled = false;
      s.add(i);
      return i;
    };
    const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), L = level.lasers.length;
    this.cores = many(tube, new THREE.MeshBasicMaterial({ color: 0xffd9cf }), L);
    this.glows = many(tube, new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.5, depthWrite: false }), L);
    this.ends = many(new THREE.SphereGeometry(0.16, 14, 10), base.clone(), L * 2);

    level.courses.flatMap((c) => c.gates).forEach((g) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(g.radius, 0.11, 12, 64), this.gateCold);
      m.position.copy(g.pos);
      m.rotation.y = g.yaw;
      s.add(m);
      this.gates.push(m);
    });
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 60, 20, 1, true),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
        uniforms: { c: { value: new THREE.Color(C.gate) } },
        vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying float h; uniform vec3 c; void main(){ gl_FragColor = vec4(c, .34 * pow(1. - h, 1.6)); }',
      }),
    );
    s.add(this.beam);
    if (hub) { chunk(s, level.groundGeometry); slice(s, new THREE.Vector3(18, 44, 22)); }
    if ('hats' in level) this.props = new PropsView(s, level as HubLevel);

    // The landing marker. A true drop shadow, because the sun's shadow can't show where you'll land.
    const flat = (g: THREE.BufferGeometry, o: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0c2129, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.renderOrder = 2;
      s.add(m);
      return m;
    };
    this.blob = flat(new THREE.CircleGeometry(0.42, 32), 0.5);
    this.ring = flat(new THREE.RingGeometry(0.56, stage ? 0.66 : 0.62, 48), stage?.ring.opacity ?? 0.6);
    if (stage) (this.ring.material as THREE.MeshBasicMaterial).color.set(stage.ring.color);
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry || m.userData.keep) return;
      if (!m.geometry.userData.shared) m.geometry.dispose();
      for (const q of [m.material].flat()) { (q as THREE.MeshBasicMaterial).map?.dispose(); q.dispose(); }
    });
    this.shadows.dispose();
  }

  /** Draws everything there is once, too small to see, while it's still loading. Otherwise each thing gets its shaders and
   *  shapes made ready the first time you turn to face it, and the game stops while that happens. */
  warm(cam: THREE.Camera) {
    const r = this.renderer, was: [THREE.Object3D, boolean, boolean][] = [], size = r.getSize(new THREE.Vector2()), ratio = r.getPixelRatio();
    this.scene.traverse((o) => {
      if ((o as THREE.Light).isLight) return;
      was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false;
      // Both sides at once. Three would otherwise draw these twice, and set them up again each time.
      for (const m of [(o as THREE.Mesh).material ?? []].flat()) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    });
    this.sun.shadow.needsUpdate = true; r.setViewport(0, 0, 4 / ratio, 4 / ratio); r.render(this.scene, cam);
    for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
    r.setViewport(0, 0, size.x, size.y); r.clear(); this.sun.shadow.needsUpdate = true;
  }

  private quality: Quality = LEVELS[0]; private beat = 0;
  /** Called with whatever the player, or their machine, has settled on. */
  setQuality(q: Quality) {
    this.quality = q; const s = this.sun.shadow; s.autoUpdate = false; s.needsUpdate = true;
    this.shadows.resize(q.shadow);
  }

  /** Signs draw text to canvases, so they wait for the font. */
  addSigns() {
    for (const s of this.level.signs) {
      const { t, w, h } = signTexture(s);
      const m = new THREE.Mesh(
        // Stretched like road markings, since they're always read at a shallow angle.
        new THREE.PlaneGeometry(w * s.size, h * s.size * 1.7),
        new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      );
      m.position.copy(s.pos);
      m.rotation.set(-Math.PI / 2, 0, s.yaw - Math.PI);
      m.renderOrder = 1;
      this.scene.add(m);
    }
  }

  /** The rope flies out over a few frames, then hangs taut from the player's hand. */
  private drawLasso(dt: number, alpha: number, game: Game, hand: THREE.Object3D, cam: THREE.Camera) {
    const p = game.player;
    this.level.hooks.forEach((h, i) => {
      this.hooks[i].position.lerpVectors(h.prev, h.pos, alpha);
      // A hook you've just passed can end up right against the lens.
      this.hooks[i].visible = !h.off && (h === p.hook || this.hooks[i].position.distanceTo(cam.position) > 4.5);
      if (h === p.hook) this.lastHook.copy(this.hooks[i].position);
      if (h === p.target) this.reticle.position.copy(this.hooks[i].position).y += 0.36;
    });
    this.reticle.visible = !!p.target;
    this.reticle.quaternion.copy(cam.quaternion);
    this.reticle.scale.setScalar(1 + Math.sin(game.time * 7) * 0.07);

    this.throwT = Math.max(0, Math.min(1, this.throwT + (p.hook ? dt / 0.09 : -dt / 0.12)));
    const show = this.throwT > 0 && !!p.hook || this.throwT > 0.05 && p.move === 'Swing jump';
    this.rope.visible = this.loop.visible = show;
    if (!show) return;
    const from = hand.getWorldPosition(new THREE.Vector3()), to = from.clone().lerp(this.lastHook, this.throwT);
    const d = to.clone().sub(from), l = Math.max(0.01, d.length());
    this.rope.position.copy(from).addScaledVector(d, 0.5);
    this.rope.scale.set(1, l, 1);
    this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l));
    this.loop.position.copy(to);
    this.loop.quaternion.copy(this.rope.quaternion);
  }

  /** Aboard ship a dead gate shows only its two posts: at that speed a thin line reads as a live one. */
  private get aboard() { return (this.level as HubLevel).index === 3; }
  private drawLasers(game: Game, near: THREE.Vector3) {
    const d = this.dummy, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    for (const l of this.level.lasers) {
      if (Math.abs(l.a.x - near.x) > 170 || Math.abs(l.a.z - near.z) > 170) continue;
      const on = !l.on || l.on(game.time), len = v.subVectors(l.b, l.a).length();
      d.position.addVectors(l.a, l.b).multiplyScalar(0.5);
      d.quaternion.setFromUnitVectors(up, v.divideScalar(len));
      // Switched-off beams leave a hair-thin line, so the pattern can be read before it bites.
      const quiet = this.aboard && !on; const w = on ? 0.045 : quiet ? 0 : 0.008;
      d.scale.set(w, len, w); d.updateMatrix(); this.cores.setMatrixAt(n, d.matrix);
      const g = on ? 0.12 + Math.sin(game.time * 22 + n) * 0.015 : quiet ? 0 : 0.015;
      d.scale.set(g, len, g); d.updateMatrix(); this.glows.setMatrixAt(n, d.matrix);
      d.scale.setScalar(1);
      d.position.copy(l.a); d.updateMatrix(); this.ends.setMatrixAt(n * 2, d.matrix);
      d.position.copy(l.b); d.updateMatrix(); this.ends.setMatrixAt(n * 2 + 1, d.matrix);
      n++;
    }
    this.cores.count = this.glows.count = n;
    this.ends.count = n * 2;
    for (const m of [this.cores, this.glows, this.ends]) m.instanceMatrix.needsUpdate = true;
  }

  /** Nobody home: no shadow to find your feet by. */
  bare = false;
  update(dt: number, alpha: number, game: Game, pos: THREE.Vector3, cam: THREE.Camera, hand: THREE.Object3D) {
    this.drawLasso(dt, alpha, game, hand, cam);
    this.level.drones.forEach((d, i) => {
      const g = this.drones[i];
      g.visible = d.down < 0.35;
      g.position.lerpVectors(d.prev, d.pos, alpha);
      g.position.y += Math.sin(game.time * 3 + i) * 0.04;
      g.scale.setScalar(d.down > 0 ? 1 - d.down / 0.35 : 1);
      g.rotation.y = Math.sin(game.time * 0.8 + i) * 0.4;
    });
    this.pads.forEach((g, i) => { this.starts[i].visible = g.visible = !this.level.launchers[i].off; });
    this.level.rails.forEach((r, i) => { for (const o of this.rails[i]) o.visible = !r.hidden; });
    this.level.vents.forEach((v, i) => { this.winds[i][1].visible = v.on !== false; if (v.bare) this.winds[i][1].position.copy(v.pos).y += v.height / 2; this.winds[i][0].visible = !v.bare; });
    this.props?.update(dt, alpha, game.time + alpha / 120, cam, this.quality.far);
    this.pads.forEach((g) => g.children.slice(2).forEach((r, i) => {
      const t = (game.time * 0.9 + i / 3) % 1;
      r.position.y = 0.15 + t * 1.9;
      r.scale.setScalar(Math.max(0.01, 1 - t));
    }));
    this.level.movers.forEach((m, i) => {
      this.movers[i].visible = !m.body.off;
      this.movers[i].position.lerpVectors(m.body.prevPos, m.body.pos, alpha);
      this.movers[i].quaternion.slerpQuaternions(m.body.prevQuat, m.body.quat, alpha);
    });
    this.airMat.uniforms.t.value = game.time;
    this.level.springs.forEach((s, i) => {
      s.squash = Math.max(0, s.squash - dt * 2.4);
      this.springs[i].children[1].position.y = 0.2 + Math.sin(s.squash * 16) * s.squash * 0.35;
    });
    this.drawLasers(game, pos);
    // Undersides fade relative to how low the current course has taken you.
    haze.value += (Math.min(0, game.player.safe.y) - haze.value) * Math.min(1, dt * 2);
    const next = game.gates[game.gate] as (typeof game.gates)[0] | undefined, first = this.level.courses.slice(0, game.course).reduce((n, c) => n + c.gates.length, 0);
    this.gates.forEach((g, i) => {
      const at = i - first, hot = at === game.gate;
      g.material = hot ? this.gateHot : this.gateCold;
      g.visible = hot || (game.running && at > game.gate && at < game.gates.length);
      const k = hot ? 1 + Math.sin(game.time * 5) * 0.02 : 0.9;
      g.scale.setScalar(k);
    });
    this.beam.visible = game.running;
    if (next) this.beam.position.copy(next.pos).y += 30 + next.radius;

    const o = pos.clone(); o.y += 0.5;
    let h = game.world.raycast(o, this.down, 60);
    // A rail under you counts as a landing spot too.
    for (const r of this.level.rails) {
      if (r.hidden || !game.player.gear.boots) continue;
      const at = r.nearest(o, game.player.T.railReach, 30, 0);
      if (at < 0) continue;
      const p = new THREE.Vector3(), t = new THREE.Vector3();
      r.at(at, p, t);
      if (!h || p.y > h.point.y) h = { t: o.y - p.y, point: p, normal: new THREE.Vector3(0, 1, 0), body: this.level.ground };
    }
    // And so does a drone.
    for (const d of this.level.drones) {
      if (d.down > 0) continue;
      const p = d.pos.clone();
      if (Math.hypot(p.x - o.x, p.z - o.z) > 0.95 || p.y > o.y) continue;
      p.set(o.x, p.y + DRONE_R, o.z);
      if (!h || p.y > h.point.y) h = { t: o.y - p.y, point: p, normal: new THREE.Vector3(0, 1, 0), body: this.level.ground };
    }
    const airborne = !game.player.grounded;
    this.blob.visible = !!h && !this.bare;
    this.ring.visible = !!h && !this.bare && airborne && h.t > 1.2;
    if (h) {
      const drop = Math.max(0, h.t - 0.5);
      for (const m of [this.blob, this.ring]) {
        m.position.copy(h.point).addScaledVector(h.normal, 0.015);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.normal);
      }
      this.blob.scale.setScalar(Math.max(0.45, 1 - drop * 0.06));
      this.ring.scale.setScalar(1 + Math.min(1.2, drop * 0.09));
    }

    this.shadows.follow(pos);
    // The map and where it was drawn from change together, so skipping a turn leaves everything still in the right place.
    if (++this.beat % this.quality.every === 0) this.sun.shadow.needsUpdate = true;
    who.value.set(pos.x, pos.y + 0.9, pos.z);
    if (this.stage) { this.stage.update(game.time, cam.position); this.detail!.update(game.time, cam.position, this.quality.far); } else this.sky.position.copy(cam.position);
  }
}

const FADE = [0.95, 0.78, 0.56, 0.34, 0.16];
const WHITE = new THREE.Color(1, 1, 1), SPARK = new THREE.Color(1, 0.45, 0.02);

/** Soft puffs, landing rings and a speed ribbon, all pooled. */
export class Effects {
  private puffs: THREE.InstancedMesh;
  private data: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; spark: boolean }[] = [];
  private cursor = 0;
  private rings: { m: THREE.Mesh; t: number; size: number }[] = [];
  private trail: THREE.Mesh;
  private hist: { p: THREE.Vector3; w: number }[] = [];
  private arc: THREE.Points;
  private arcN = 0;
  showArcs = false;
  private dummy = new THREE.Object3D();
  private static N = 160;
  private static TRAIL = 26;
  private static ARC = 1200;

  constructor(private scene: THREE.Scene) {
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 1, emissive: 0xfff2de, emissiveIntensity: 0.25 }), Effects.N);
    this.puffs.frustumCulled = false;
    for (let i = 0; i < Effects.N; i++) this.data.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0, spark: false });
    scene.add(this.puffs);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false;
      scene.add(m);
      this.rings.push({ m, t: 1, size: 1 });
    }
    const g = new THREE.BufferGeometry(), n = Effects.TRAIL;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4));
    const idx: number[] = [];
    for (let i = 0; i + 1 < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    const a = new THREE.BufferGeometry();
    a.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Effects.ARC * 3), 3));
    a.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Effects.ARC * 3), 3));
    a.setDrawRange(0, 0);
    this.arc = new THREE.Points(a, new THREE.PointsMaterial({ size: 0.11, vertexColors: true }));
    this.arc.frustumCulled = false;
    this.scene.add(this.arc);
  }

  /** What the ground is made of just here. */
  tint = WHITE;
  puff(p: THREE.Vector3, v: THREE.Vector3, size: number, life: number, spark = false) {
    const d = this.data[(this.cursor = (this.cursor + 1) % Effects.N)];
    d.p.copy(p); d.v.copy(v); d.size = size; d.life = d.max = life; d.spark = spark;
    this.puffs.setColorAt(this.cursor, spark ? SPARK : this.tint);
    this.puffs.instanceColor!.needsUpdate = true;
  }
  burst(p: THREE.Vector3, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, s = speed * (0.6 + Math.random() * 0.6);
      this.puff(new THREE.Vector3(p.x + Math.sin(a) * 0.2, p.y + 0.1, p.z + Math.cos(a) * 0.2), new THREE.Vector3(Math.sin(a) * s, 0.5 + Math.random() * speed * 0.25, Math.cos(a) * s), size * (0.7 + Math.random() * 0.6), 0.3 + Math.random() * 0.25);
    }
  }
  private stars: { m: THREE.InstancedMesh; d: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; t: number; life: number; size: number }[] } | null = null;
  /** Gold stars thrown up and out, tumbling as they come down. */
  fountain(p: THREE.Vector3, n: number) {
    if (!this.stars) { const m = new THREE.InstancedMesh(starShape(1, 0.48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xff9a00, emissiveIntensity: 0.55 }), 64); m.frustumCulled = false; this.scene.add(m); this.stars = { m, d: [] }; }
    const s = this.stars, c = new THREE.Color(); n = Math.min(n, 64); s.d = []; s.m.count = n;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, out = 1.2 + Math.random() * 3.4;
      s.d.push({ p: new THREE.Vector3(p.x + Math.sin(a) * 0.4, p.y, p.z + Math.cos(a) * 0.4), v: new THREE.Vector3(Math.sin(a) * out, 3.2 + Math.random() * 5.2, Math.cos(a) * out), r: new THREE.Vector3(Math.random() * 9 - 4.5, Math.random() * 14 - 7, a), t: 0, life: 0.9 + Math.random() * 0.55, size: 0.07 + Math.random() * 0.1 });
      s.m.setColorAt(i, c.set([0xffc21f, 0xffd95a, 0xfff0b8, 0xff8a3c][i % 4]));
    }
    s.m.instanceColor!.needsUpdate = true;
  }
  ring(p: THREE.Vector3, size: number) {
    const r = this.rings.reduce((a, b) => (a.t > b.t ? a : b));
    r.t = 0; r.size = size; r.m.position.copy(p).y += 0.05;
  }
  clearTrail() { this.hist.length = 0; }

  /** One dot per tick: coral rising, yellow at the apex, blue falling. */
  plot(p: THREE.Vector3, vy: number, apex: number, start: boolean) {
    if (start) this.arcN = 0;
    if (this.arcN >= Effects.ARC) return;
    const g = this.arc.geometry, c = Math.abs(vy) < apex ? [1, 0.75, 0.05] : vy > 0 ? [0.9, 0.15, 0.08] : [0.02, 0.25, 0.6];
    g.attributes.position.setXYZ(this.arcN, p.x, p.y + 0.05, p.z);
    g.attributes.color.setXYZ(this.arcN++, c[0], c[1], c[2]);
  }

  update(dt: number, centre: THREE.Vector3, fast: number, cam: THREE.Camera) {
    const D = this.dummy; let live = 0;
    this.data.forEach((d, i) => {
      d.life = Math.max(0, d.life - dt);
      d.v.multiplyScalar(Math.exp(-5 * dt));
      if (d.spark) d.v.y -= 16 * dt;
      d.p.addScaledVector(d.v, dt);
      const t = d.life / d.max;
      D.position.copy(d.p);
      D.scale.setScalar(t > 0 ? d.size * Math.sin(Math.min(1, (1 - t) * 4) * 1.57) * t : 0);
      D.updateMatrix();
      this.puffs.setMatrixAt(i, D.matrix); if (t > 0) live = i + 1;
    });
    this.puffs.count = live; this.puffs.visible = live > 0;
    this.puffs.instanceMatrix.needsUpdate = true;
    if (this.stars?.m.count) {
      const s = this.stars; let any = false;
      s.d.forEach((d, i) => { d.t += dt; d.v.y -= 11 * dt; d.v.multiplyScalar(Math.exp(-0.9 * dt)); d.p.addScaledVector(d.v, dt); const k = d.t / d.life; any ||= k < 1; D.position.copy(d.p); D.rotation.set(d.r.x * d.t, d.r.y * d.t, d.r.z); D.scale.setScalar(k < 1 ? d.size * Math.min(1, d.t * 14) * Math.min(1, (1 - k) * 3) : 0); D.updateMatrix(); s.m.setMatrixAt(i, D.matrix); });
      D.rotation.set(0, 0, 0); s.m.instanceMatrix.needsUpdate = true; if (!any) s.m.count = 0;
    }
    for (const r of this.rings) {
      r.t = Math.min(1, r.t + dt * 3.2);
      r.m.visible = r.t < 1;
      r.m.scale.setScalar(0.3 + r.size * (1 - (1 - r.t) ** 3));
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - r.t);
    }

    if (dt > 0) this.hist.unshift({ p: centre.clone(), w: fast });
    this.hist.length = Math.min(this.hist.length, Effects.TRAIL);
    const pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color, n = Effects.TRAIL;
    const dir = new THREE.Vector3(), view = new THREE.Vector3(), side = new THREE.Vector3();
    this.trail.visible = this.hist.length > 2;
    for (let i = 0; i < n && this.trail.visible; i++) {
      const h = this.hist[Math.min(i, this.hist.length - 1)], o = this.hist[Math.min(i + 1, this.hist.length - 1)], b = this.hist[Math.max(0, Math.min(i - 1, this.hist.length - 1))];
      dir.subVectors(b.p, o.p); view.subVectors(cam.position, h.p);
      side.crossVectors(dir, view).normalize().multiplyScalar(0.3 * (1 - i / n));
      pos.setXYZ(i * 2, h.p.x + side.x, h.p.y + side.y, h.p.z + side.z);
      pos.setXYZ(i * 2 + 1, h.p.x - side.x, h.p.y - side.y, h.p.z - side.z);
      const a = 0.55 * h.w * (1 - i / n);
      col.setXYZW(i * 2, 1, 0.93, 0.8, a); col.setXYZW(i * 2 + 1, 1, 0.93, 0.8, a);
    }
    pos.needsUpdate = col.needsUpdate = true;

    this.arc.visible = this.showArcs;
    if (this.showArcs) {
      this.arc.geometry.setDrawRange(0, this.arcN);
      this.arc.geometry.attributes.position.needsUpdate = this.arc.geometry.attributes.color.needsUpdate = true;
    }
  }
}
