import * as THREE from 'three';

type Seen = { m: Float32Array; geo: unknown; mat: unknown; ver: number; count: number; rest: number; hold: number; drawn: number };
type Renderer = THREE.WebGLRenderer & { shadowMap: { render: (l: THREE.Light[], s: THREE.Scene, c: THREE.Camera) => void } };

/** How far you can go, in metres, before the shadows are worked out afresh from where you are. */
const ROAM = 2;
const TOWARDS = new THREE.Vector3(18, 44, 22), Z = TOWARDS.clone().normalize(), X = new THREE.Vector3(0, 1, 0).cross(Z).normalize(), Y = Z.clone().cross(X);
const stand = new THREE.Object3D(), none: THREE.Object3D[] = [];
const scenes = new WeakMap<THREE.Object3D, StillShadows>();

/**
 * Nearly everything that casts a shadow never moves. Those are drawn once and kept, and each new shadow map starts as a
 * copy of that, with only what's moving drawn over it. Nobody has to say which is which: whatever moves is noticed.
 */
export class StillShadows {
  private kept: THREE.WebGLRenderTarget | null = null; private turn = 0; private drawn = 0;
  private seen = new WeakMap<THREE.Object3D, Seen>();
  private at = new THREE.Vector3(NaN, NaN, NaN); private texel = 0; private stale = true;
  private get roam() { return this.keep ? ROAM : 0; }
  /** How many times the kept part has been drawn, and how many things were drawn last time. For measuring. */
  fresh = 0; moving = 0;

  constructor(private r: THREE.WebGLRenderer, scene: THREE.Scene, private sun: THREE.DirectionalLight, /** Off where too little stands still for the copying to be worth it. */ private keep = true) {
    scenes.set(scene, this);
    const sm = (r as Renderer).shadowMap as Renderer['shadowMap'] & { plain?: Renderer['shadowMap']['render'] };
    if (sm.plain) return;
    const plain = sm.plain = sm.render.bind(sm);
    sm.render = (lights, s, c) => { const me = scenes.get(s); if (me) me.render(plain, lights, s, c); else plain(lights, s, c); };
  }

  /** `size` is how many texels cover the 52 m around the player. A little more is drawn, to leave room to roam. */
  resize(size: number) {
    const s = this.sun.shadow, texel = 52 / size, all = size + 2 * Math.ceil(this.roam / texel); if (s.mapSize.x === all && this.texel) return;
    this.texel = texel; s.mapSize.set(all, all); s.map?.dispose(); s.map = null; this.kept?.dispose(); this.kept = null; this.stale = true; this.at.set(NaN, NaN, NaN);
    const c = s.camera, half = (all * texel) / 2; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix();
  }

  /** Moves along with the player, a whole number of texels at a time so that edges don't crawl. */
  follow(p: { x: number; y: number; z: number }) {
    const v = new THREE.Vector3(p.x, p.y, p.z), a = this.at, to = new THREE.Vector3(v.dot(X), v.dot(Y), v.dot(Z)), dx = to.x - a.x, dy = to.y - a.y, dz = to.z - a.z;
    if (Math.abs(dx) <= this.roam && Math.abs(dy) <= this.roam && Math.abs(dz) <= this.roam * 2) return;
    // Aim a little ahead, unless they've just turned up here.
    const near = Math.hypot(dx, dy) <= this.roam * 2, lead = (d: number) => (near ? THREE.MathUtils.clamp(d, -1, 1) * this.roam * 0.5 : 0), S = (n: number) => Math.round(n / this.texel) * this.texel;
    a.set(S(to.x + lead(dx)), S(to.y + lead(dy)), S(to.z)); this.stale = true;
    this.sun.target.position.set(0, 0, 0).addScaledVector(X, a.x).addScaledVector(Y, a.y).addScaledVector(Z, a.z);
    this.sun.position.copy(this.sun.target.position).add(TOWARDS); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
  }

  /** True if it's where, and what, it was the last time anyone looked. */
  private still(o: THREE.Mesh) {
    const i = o as unknown as THREE.InstancedMesh, g = o.geometry, e = o.matrixWorld.elements, count = (i.isInstancedMesh ? i.count : 0) + Math.min(g.drawRange.count, 1e9);
    const ver = ((g.getAttribute('position') as THREE.BufferAttribute)?.version ?? 0) + (g.index?.version ?? 0) + (i.isInstancedMesh ? i.instanceMatrix.version : 0); let s = this.seen.get(o);
    if (!s) { this.seen.set(o, s = { m: new Float32Array(e), geo: g, mat: o.material, ver, count, rest: 1e9, hold: 30, drawn: -1 }); }
    else {
      let same = s.geo === g && s.mat === o.material && s.ver === ver && s.count === count; for (let k = 0; same && k < 16; k++) same = Math.abs(s.m[k] - e[k]) < 1e-5 * Math.max(1, Math.abs(e[k]));
      if (same) s.rest++;
      else {
        // Stop-and-go things get waited on for longer each time.
        if (s.rest > s.hold) s.hold = Math.min(1e8, s.hold * 3); s.rest = 0; s.m.set(e); s.geo = g; s.mat = o.material; s.ver = ver; s.count = count;
      }
    }
    return s.rest > s.hold && !(o as unknown as THREE.SkinnedMesh).isSkinnedMesh && !o.morphTargetInfluences?.length ? s : null;
  }

  private render(plain: Renderer['shadowMap']['render'], lights: THREE.Light[], scene: THREE.Scene, cam: THREE.Camera) {
    const { sun, r } = this, shadow = sun.shadow; if (!shadow.needsUpdate) return;
    shadow.updateMatrices(sun); const f = shadow.getFrustum(), rest: THREE.Mesh[] = [], move: THREE.Mesh[] = []; let had = 0;
    const look = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const m = o as THREE.Mesh;
      if (m.castShadow && m.isMesh && (!m.frustumCulled || f.intersectsObject(m))) { const s = this.keep ? this.still(m) : null; if (s) { rest.push(m); if (s.drawn === this.turn) had++; } else move.push(m); }
      for (const c of o.children) look(c);
    };
    look(scene); this.moving = move.length;
    // Only what's wanted gets handed over, on its own, so Three needn't search the whole place for it again.
    const draw = (l: THREE.Mesh[]) => {
      const kids = l.map((m) => m.children); for (const m of l) m.children = none; stand.children = l;
      try { plain(lights, stand as unknown as THREE.Scene, cam); } finally { l.forEach((m, i) => { m.children = kids[i]; }); stand.children = none; }
    };
    if (!this.keep) { draw(move); return; }
    if (this.stale || !this.kept || had !== rest.length || had !== this.drawn) {
      this.turn++; this.fresh++; this.drawn = rest.length; for (const m of rest) this.seen.get(m)!.drawn = this.turn;
      this.kept ??= new THREE.WebGLRenderTarget(shadow.mapSize.x, shadow.mapSize.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const map = shadow.map; shadow.map = this.kept; draw(rest); shadow.map = map; this.stale = false; shadow.needsUpdate = true;
    }
    // Three wipes the map before it draws on it. Put the kept one there instead.
    const wipe = r.clear, gl = r.getContext() as WebGL2RenderingContext, buffer = (t: THREE.WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    r.clear = () => {
      const w = shadow.mapSize.x, h = shadow.mapSize.y; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer(this.kept!));
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer(shadow.map!));
    };
    try { draw(move); } finally { r.clear = wipe; }
  }

  dispose() { this.kept?.dispose(); this.sun.shadow.map?.dispose(); }
}
