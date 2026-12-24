import * as THREE from 'three';
import type { HubLevel } from '../sim/adventure';
import { SKIN } from '../sim/hubs/kit';
import { dice } from '../sim/hubs/crag';
import { floor } from '../sim/hubs/canyon';
import { DRESS, type Bit, type Kind, type Make } from './dressing';
import { cel } from './paint';

/**
 * The finish on a hub: soft dark where solid things meet, foam where they stand in water, and the litter of small
 * things that makes a place look lived in. All of it is worked out from the level's own geometry, once, and drawn in a
 * handful of calls. None of it is solid.
 */
type V2 = [number, number];
interface Seam { skin: number; a: V2; b: V2; y0: number; y1: number; n: V2; up: number; tilt: V2 }
interface Spot { x: number; y: number; z: number; wall: number; skin: number }

/** Finds the top of whatever is under a point. */
class Tops {
  private cells = new Map<string, number[]>(); private p: THREE.BufferAttribute; private skin: THREE.BufferAttribute; private static C = 6;
  total = 0; areas: { i: number; sum: number }[] = [];
  constructor(g: THREE.BufferGeometry, extra?: THREE.BufferGeometry) {
    let p = g.getAttribute('position') as THREE.BufferAttribute, n = g.getAttribute('normal') as THREE.BufferAttribute, e = g.getAttribute('ext') as THREE.BufferAttribute;
    if (extra) {
      // Ground that is drawn some other way, but still ground.
      extra.computeVertexNormals(); const q = extra.getAttribute('position'), both = (a: THREE.BufferAttribute, b: ArrayLike<number>, w: number) => { const o = new Float32Array(a.count * w + b.length); for (let i = 0; i < a.count; i++) for (let k = 0; k < w; k++) o[i * w + k] = a.getComponent(i, k); o.set(b, a.count * w); return new THREE.BufferAttribute(o, w); }, ext = new Float32Array(q.count * 4).fill(SKIN.clear);
      [p, n, e] = [both(p, q.array, 3), both(n, extra.getAttribute('normal').array, 3), both(e, ext, 4)];
    }
    this.p = p; this.skin = e;
    for (let i = 0; i < p.count; i += 3) {
      if (n.getY(i) < 0.7) continue;
      const x = [0, 1, 2].map((k) => p.getX(i + k)), z = [0, 1, 2].map((k) => p.getZ(i + k)), C = Tops.C;
      this.total += Math.abs((x[1] - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (z[1] - z[0])) / 2; this.areas.push({ i, sum: this.total });
      for (let u = Math.floor(Math.min(...x) / C); u <= Math.floor(Math.max(...x) / C); u++) for (let v = Math.floor(Math.min(...z) / C); v <= Math.floor(Math.max(...z) / C); v++) {
        const k = `${u},${v}`, c = this.cells.get(k); if (c) c.push(i); else this.cells.set(k, [i]);
      }
    }
  }
  /** Every surface under or over a point, as [height, skin]. */
  at(x: number, z: number): [number, number][] {
    const out: [number, number][] = [], p = this.p;
    for (const i of this.cells.get(`${Math.floor(x / Tops.C)},${Math.floor(z / Tops.C)}`) ?? []) {
      const ax = p.getX(i), az = p.getZ(i), bx = p.getX(i + 1), bz = p.getZ(i + 1), cx = p.getX(i + 2), cz = p.getZ(i + 2), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      out.push([u * p.getY(i) + v * p.getY(i + 1) + (1 - u - v) * p.getY(i + 2), this.skin.getW(i)]);
    }
    return out;
  }
  near(x: number, y: number, z: number, by = 0.12) { return this.at(x, z).find(([h]) => Math.abs(h - y) < by) ?? null; }
  /** Nothing solid between the ground here and head height. */
  open(x: number, y: number, z: number, room = 3) { return !this.at(x, z).some(([h]) => h > y + 0.2 && h < y + room); }
  any(r: number, u: number, v: number): Spot {
    const at = r * this.total; let lo = 0, hi = this.areas.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.areas[m].sum < at) lo = m + 1; else hi = m; }
    const i = this.areas[lo].i, p = this.p; if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, f = (a: number, b: number, c: number) => a * u + b * v + c * w;
    return { x: f(p.getX(i), p.getX(i + 1), p.getX(i + 2)), y: f(p.getY(i), p.getY(i + 1), p.getY(i + 2)), z: f(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)), wall: -1, skin: this.skin.getW(i) };
  }
}

/** Where every wall meets a floor, cut into short lengths. With `sea`, where every wall meets the water instead. */
function seams(g: THREE.BufferGeometry, tops: Tops, sea?: number): Seam[] {
  const p = g.getAttribute('position'), nn = g.getAttribute('normal'), ext = g.getAttribute('ext'), out: Seam[] = [], P = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) {
    const ny = nn.getY(i); if (ny < -0.55 || ny > (ext.getW(i) === SKIN.rock ? 0.72 : 0.55)) continue;
    P.forEach((v, k) => v.fromBufferAttribute(p, i + k)); const lo = Math.min(P[0].y, P[1].y, P[2].y), hi = Math.max(P[0].y, P[1].y, P[2].y), l = Math.hypot(nn.getX(i), nn.getZ(i)); if (l < 0.1) continue;
    const n: V2 = [nn.getX(i) / l, nn.getZ(i) / l], along: V2 = [-n[1], n[0]], s = P.map((v) => v.x * along[0] + v.z * along[1]), s0 = Math.min(...s), s1 = Math.max(...s), mid = P.reduce((q, v) => q + v.x * n[0] + v.z * n[1], 0) / 3, ym = (lo + hi) / 2, slope = -ny / l;
    // This wall at height y stands this far out along its normal.
    const out0 = (y: number) => mid + (y - (P[0].y + P[1].y + P[2].y) / 3) * slope, here = (q: number, y: number, m: number): V2 => [along[0] * q + n[0] * (out0(y) + m), along[1] * q + n[1] * (out0(y) + m)];
    const slice = (y: number): V2 | null => { const c: number[] = []; for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3]; if ((a.y - y) * (b.y - y) < 0) { const t = (y - a.y) / (b.y - a.y); c.push(s[k] + (s[(k + 1) % 3] - s[k]) * t); } } return c.length === 2 ? [Math.min(...c), Math.max(...c)] : null; };
    if (sea !== undefined) { const c = slice(sea); if (c && c[1] - c[0] > 0.05) for (let q = c[0], m = Math.ceil((c[1] - c[0]) / 6), d = (c[1] - c[0]) / m, k = 0; k < m; k++, q += d) out.push({ skin: ext.getW(i), a: here(q, sea, 0), b: here(q + d, sea, 0), y0: sea, y1: sea, n, up: 0, tilt: [0, 0] }); continue; }
    if (s1 - s0 > 400 || hi - lo < 0.12) continue;
    const m = Math.max(1, Math.ceil((s1 - s0) / 2.6)), d = (s1 - s0) / m;
    for (let k = 0; k < m; k++) {
      const q = s0 + d * (k + 0.5), at = here(q, ym, 0.12), done: number[] = [], within = here(q, ym, -0.45), behind = tops.at(within[0], within[1]).filter(([y]) => y > lo + 0.02 && y <= hi + 0.3);
      for (const [y] of tops.at(at[0], at[1])) {
        if (y < lo - 0.02 || y > hi - 0.1 || done.some((o) => Math.abs(o - y) < 0.05)) continue; done.push(y);
        // Two slabs of the same floor, side by side, aren't a corner.
        if (behind.some(([o]) => Math.abs(o - y) < 0.25)) continue;
        const c = slice(Math.max(y, lo + 0.004)); if (!c) continue; const a = Math.max(c[0], s0 + d * k), b = Math.min(c[1], s0 + d * (k + 1)); if (b - a < 0.02) continue;
        const A = here(a, y, 0.1), B = here(b, y, 0.1), ya = tops.near(A[0], y, A[1], 0.5)?.[0], yb = tops.near(B[0], y, B[1], 0.5)?.[0]; if (ya === undefined || yb === undefined) continue;
        out.push({ skin: ext.getW(i), a: here(a, ya, 0), b: here(b, yb, 0), y0: ya, y1: yb, n, up: hi - y, tilt: [n[0] * slope, n[1] * slope] });
      }
    }
  }
  return out;
}

/** Picks places on the walls themselves, for things that hang there. */
class Walls {
  private at: { i: number; sum: number }[] = []; private total = 0; private p; private n; private box; private ext;
  constructor(g: THREE.BufferGeometry, private tops: Tops, private level: HubLevel, skins: Set<number>) {
    this.p = g.getAttribute('position'); this.n = g.getAttribute('normal'); this.box = g.getAttribute('box'); this.ext = g.getAttribute('ext'); const A = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3();
    for (let i = 0; i < this.p.count; i += 3) { if (Math.abs(this.n.getY(i)) > 0.5 || !skins.has(this.ext.getW(i))) continue; A.fromBufferAttribute(this.p, i); D.fromBufferAttribute(this.p, i + 1).sub(A); E.fromBufferAttribute(this.p, i + 2).sub(A); this.total += D.cross(E).length() / 2; this.at.push({ i, sum: this.total }); }
  }
  any(r: () => number, rise: [number, number], snap?: 'sill' | 'gap'): Spot | null {
    const u0 = r() * this.total; let lo = 0, hi = this.at.length - 1; if (hi < 0) return null; while (lo < hi) { const m = (lo + hi) >> 1; if (this.at[m].sum < u0) lo = m + 1; else hi = m; }
    const i = this.at[lo].i, p = this.p; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const f = (a: number, b: number, c: number) => a * u + b * v + c * (1 - u - v), x0 = f(p.getX(i), p.getX(i + 1), p.getX(i + 2)), y0 = f(p.getY(i), p.getY(i + 1), p.getY(i + 2)), z0 = f(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)), nx = this.n.getX(i), nz = this.n.getZ(i), skin = this.ext.getW(i);
    let x = x0, y = y0, z = z0;
    if (snap && skin === SKIN.deco) y = Math.round(y / 3.4) * 3.4;
    else if (snap) {
      // The same sums the paint uses to lay out its windows.
      const h = this.ext.getY(i), top = this.box.getY(i), foot = top - h, tall = h > 10, up = y - foot + (tall ? (foot > -14 ? foot : -4) : 0), hw = Math.abs(nz) * this.box.getW(i) + Math.abs(nx) * this.ext.getX(i), along = (x - this.box.getX(i)) * nz - (z - this.box.getZ(i)) * nx, pitch = tall ? 2.6 : 3.1, col = tall ? (Math.floor((along + hw) / 2.6) + 0.5) * 2.6 - hw : Math.round(along / 3.1) * 3.1;
      if (tall && up < 3.6) return null; const row = tall ? 3.6 + Math.floor((up - 3.6) / 3) * 3 : Math.floor(up / 3.6) * 3.6; y += row + (snap === 'gap' ? 0.12 : tall ? 0.5 : 1.1) - up;
      if (snap === 'sill') { const m = col - along; if (Math.abs(col) > hw - pitch / 2) return null; x += m * nz; z -= m * nx; }
    }
    // Not over an edge, not where something else is in front, and not where you're meant to run.
    if (skin !== SKIN.rock) { const m = nx * nx > nz * nz ? this.ext.getX(i) - Math.abs(z - this.box.getZ(i)) : this.box.getW(i) - Math.abs(x - this.box.getX(i)); if (m < 0.8 || this.box.getY(i) - y < 1.4) return null; }
    const front = (out: number, side: number) => this.tops.at(x + nx * out + nz * side, z + nz * out - nx * side), full = ([h]: number[]) => h > y - 0.3 && h < y + 30, under = front(0.4, 0); if (under.some(full)) return null;
    // Open air for a good way out, across its whole width, or it hangs on a wall nobody can see.
    if (skin !== SKIN.rock) for (const out of [0.12, 0.9, 1.8]) for (const side of [-0.55, 0.55]) if (front(out, side).some(full)) return null; const foot = Math.max(...under.map(([h]) => h).filter((h) => h < y)); if (!(y - foot > rise[0] && y - foot < rise[1])) return null;
    if (this.level.scuffs.some((s) => { const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2; return Math.hypot(x - mx, z - mz) < Math.hypot(s.a.x - s.b.x, s.a.z - s.b.z) / 2 + 2 && Math.abs(y - s.a.y) < 9; })) return null;
    return { x, y, z, wall: Math.atan2(nx, nz), skin };
  }
}

/** The dark in the corners. A strip along the floor and another up the wall, both fading out. */
function creases(all: Seam[], tops: Tops, color: number, depth: number) {
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(color);
  // Corners share a direction, so strips meet round the outside of a box.
  const key = (v: V2, y: number) => `${Math.round(v[0] * 20)},${Math.round(y * 4)},${Math.round(v[1] * 20)}`, joint = new Map<string, V2[]>(), ends = new Map<string, number>();
  for (const s of all) for (const [v, y] of [[s.a, s.y0], [s.b, s.y1]] as [V2, number][]) { const k = key(v, y), l = joint.get(k) ?? []; if (!l.some((q) => q[0] * s.n[0] + q[1] * s.n[1] > 0.999)) l.push(s.n); joint.set(k, l); ends.set(k, (ends.get(k) ?? 0) + 1); }
  const way = (v: V2, y: number, n: V2): V2 => { const l = joint.get(key(v, y))!; let x = 0, z = 0; for (const q of l) { x += q[0]; z += q[1]; } const h = Math.hypot(x, z); if (h < 0.3) return n; x /= h; z /= h; const k = Math.min(1.5, 1 / Math.max(0.2, x * n[0] + z * n[1])); return [x * k, z * k]; };
  const quad = (v: number[][], a: number[]) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...v[k]); col.push(c.r, c.g, c.b, a[k]); } };
  for (const s of all) {
    let w = 0; for (const m of [0.95, 0.5, 0.22]) { const f = (v: V2, y: number, n: V2) => tops.near(v[0] + n[0] * m, y, v[1] + n[1] * m, 0.35); if (f(s.a, s.y0, s.n) && f(s.b, s.y1, s.n)) { w = m; break; } }
    // A line that stops part way along a wall fades out rather than ending.
    const e = 0.022, tall = Math.min(1, s.up / 1.2), full = depth * (0.35 + 0.65 * tall), da = ends.get(key(s.a, s.y0))! > 1 ? full : 0, db = ends.get(key(s.b, s.y1))! > 1 ? full : 0; if (!da && !db && Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 0.4) continue;
    if (w) { const A = way(s.a, s.y0, s.n), B = way(s.b, s.y1, s.n), ya = tops.near(s.a[0] + A[0] * w, s.y0, s.a[1] + A[1] * w, 0.35)?.[0] ?? s.y0, yb = tops.near(s.b[0] + B[0] * w, s.y1, s.b[1] + B[1] * w, 0.35)?.[0] ?? s.y1;
      // Two steps, dark close in and faint further out.
      const mid = 0.34, P = (v: V2, q: V2, y: number, z: number, k: number) => [v[0] + q[0] * w * k, y + (z - y) * k + e, v[1] + q[1] * w * k];
      quad([P(s.a, A, s.y0, ya, 0), P(s.b, B, s.y1, yb, 0), P(s.b, B, s.y1, yb, mid), P(s.a, A, s.y0, ya, mid)], [da, db, db * 0.42, da * 0.42]);
      quad([P(s.a, A, s.y0, ya, mid), P(s.b, B, s.y1, yb, mid), P(s.b, B, s.y1, yb, 1), P(s.a, A, s.y0, ya, 1)], [da * 0.42, db * 0.42, 0, 0]); }
    const h = Math.min(0.8, s.up * 0.6), U = (v: V2, y: number, k: number) => [v[0] + s.n[0] * 0.03 + s.tilt[0] * k, y + k, v[1] + s.n[1] * 0.03 + s.tilt[1] * k];
    quad([U(s.a, s.y0, 0), U(s.b, s.y1, 0), U(s.b, s.y1, h), U(s.a, s.y0, h)], [da * 0.8, db * 0.8, 0, 0]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  o.renderOrder = -2; o.matrixAutoUpdate = false; return o;
}

/** White water round the foot of everything that stands in the harbour, breathing in and out. */
function surf(all: Seam[], sea: number, clock: { value: number }) {
  const pos: number[] = [], uv: number[] = [], w = 1.7;
  for (const s of all) { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), t = s.a[0] * -s.n[1] + s.a[1] * s.n[0], P = (v: V2, k: number) => [v[0] + s.n[0] * w * k, sea + 0.06, v[1] + s.n[1] * w * k], v = [P(s.a, 0), P(s.b, 0), P(s.b, 1), P(s.a, 1)], q = [[t, 0], [t + l, 0], [t + l, 1], [t, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...v[k]); uv.push(...q[k]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: clock },
    vertexShader: 'varying vec2 u; varying float d; void main(){ u = uv; vec4 q = modelViewMatrix * vec4(position, 1.); d = -q.z; gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec2 u; varying float d; uniform float t;
      void main(){ float w = sin(u.x * 1.9 + t * .9) * .09 + sin(u.x * 4.3 - t * 1.3) * .06, k = u.y + w;
        float f = max(fwidth(u.y), .01), a = smoothstep(f, -f, k - .2 - .05 * sin(t * 1.1)), r = fract(t * .16 + sin(u.x * .7) * .12) * 1.05, l = smoothstep(f, -f, abs(k - r) - .045 * (1. - r)) * (1. - r); a = max(a * .9, l * .75);
        if (a < .02) discard; gl_FragColor = vec4(1., .96, .88, a * smoothstep(130., 60., d));
        #include <colorspace_fragment>
      }` }));
  o.renderOrder = -1; return o;
}

// ───────────── Small things ─────────────

const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
const blade = (h: number, w: number, lean: number, turn: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w * 0.5, h * 0.6, lean * 0.4, -w, 0, 0, w * 0.5, h * 0.6, lean * 0.4, -w * 0.5, h * 0.6, lean * 0.4, -w * 0.5, h * 0.6, lean * 0.4, w * 0.5, h * 0.6, lean * 0.4, 0, h, lean], 3)); g.computeVertexNormals(); return g.rotateY(turn); };
const stone = (s: number, r: number) => new THREE.IcosahedronGeometry(s, 0).scale(1, 0.62, 0.85).rotateY(r).translate(0, s * 0.22, 0);
const gravel = (tones: number[]) => (r: () => number): Bit[] => Array.from({ length: 2 + Math.floor(r() * 4) }, (_, i) => ({ g: stone(0.05 + r() ** 2 * 0.16, r() * 6).translate((r() - 0.5) * 1.1, 0, (r() - 0.5) * 1.1), c: tones[(i + Math.floor(r() * 9)) % tones.length] }));
const tuft = (tones: number[], h = 0.5, n = 7) => (r: () => number): Bit[] => Array.from({ length: n }, (_, i) => ({ g: blade(h * (0.55 + r() * 0.7), 0.028 + r() * 0.02, 0.1 + r() * 0.24, r() * 6.3).translate((r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.24), c: tones[i % tones.length], sway: 1 }));
const bottle = (tone: number) => (r: () => number): Bit[] => { const down = r() < 0.6, f = (g: THREE.BufferGeometry) => (down ? g.rotateZ(1.57).translate(0.2, 0.085, 0) : g); return [{ g: f(C(0.08, 0.085, 0.27, 7).translate(0, 0.135, 0)), c: tone }, { g: f(C(0.03, 0.06, 0.13, 6).translate(0, 0.33, 0)), c: tone }, { g: f(C(0.082, 0.082, 0.1, 7).translate(0, 0.13, 0)), c: 0xf4e2b8 }]; };
const tin = (tone: number) => (r: () => number): Bit[] => { const down = r() < 0.5, f = (g: THREE.BufferGeometry) => (down ? g.rotateX(1.57).translate(0, 0.1, 0) : g.translate(0, 0.12, 0)); return [{ g: f(C(0.1, 0.1, 0.24, 8)), c: 0xc8ccd0 }, { g: f(C(0.104, 0.104, 0.15, 8)), c: tone }]; };
const flat = (w: number, d: number, y = 0.02) => { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, 0); return g; };
const paper = (r: () => number): Bit[] => [{ g: flat(0.42, 0.56, 0.03).rotateZ((r() - 0.5) * 0.16), c: 0xf2e6cc }, { g: flat(0.32, 0.1, 0.036).rotateZ((r() - 0.5) * 0.02).translate(0, 0, -0.16), c: 0x8a7a72 }, ...[0, 0.09, 0.18].map((z) => ({ g: flat(0.32, 0.03, 0.036).translate(0, 0, z), c: 0xb8a890 }))];

const sage: Make = (r) => [...Array.from({ length: 5 }, (_, i) => ({ g: new THREE.IcosahedronGeometry(0.15 + r() * 0.13, 0).scale(1, 0.8, 1).translate(Math.sin(i * 1.3) * 0.2, 0.17 + r() * 0.13, Math.cos(i * 1.3) * 0.2), c: [0x8a9a62, 0x74884e, 0xa4a86c][i % 3], sway: 0.5 }))];
const barrel: Make = (r) => [{ g: new THREE.DodecahedronGeometry(0.25, 0).scale(1, 1.15, 1).translate(0, 0.22, 0), c: 0x5f8a5a }, ...Array.from({ length: 3 }, (_, i) => ({ g: new THREE.ConeGeometry(0.06, 0.12, 5).translate(Math.sin(i * 2.1) * 0.07, 0.51, Math.cos(i * 2.1) * 0.07), c: r() < 0.6 ? 0xe8607a : 0xffc84a }))];
const bone: Make = () => [{ g: C(0.035, 0.035, 0.5, 5).rotateZ(1.57).translate(0, 0.06, 0), c: 0xf0e2c0 }, ...[-1, 1].flatMap((s) => [-1, 1].map((q) => ({ g: new THREE.OctahedronGeometry(0.065).translate(s * 0.26, 0.06, q * 0.045), c: 0xf0e2c0 })))];
const shoe: Make = () => [{ g: new THREE.TorusGeometry(0.15, 0.035, 5, 10, 4.4).rotateZ(-0.63).rotateX(-1.45).translate(0, 0.05, 0), c: 0x5a5260 }];
const board: Make = (r) => [{ g: B(0.9 + r() * 0.5, 0.06, 0.18).rotateY(0.1).translate(0, 0.04, 0), c: 0x9a6a40 }, { g: B(0.7, 0.05, 0.16).rotateY(0.9).translate(0.1, 0.09, 0.08), c: 0x7e5232 }];
const twig: Make = (r) => Array.from({ length: 4 }, (_, i) => ({ g: C(0.012, 0.022, 0.45, 4).translate(0, 0.2, 0).rotateZ(0.5 + r() * 0.5).rotateY(i * 1.6), c: 0x6e4a34 }));
const coil: Make = () => [0, 1, 2].map((i) => ({ g: new THREE.TorusGeometry(0.3 - i * 0.03, 0.045, 5, 14).rotateX(1.57).translate(0, 0.05 + i * 0.075, 0), c: i % 2 ? 0xc8a468 : 0xdcb87a }));
const star: Make = () => [{ g: (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * 0.628, q = i % 2 ? 0.07 : 0.19; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).rotateX(-1.57).translate(0, 0.02, 0); })(), c: 0xe0784a }];
const card: Make = (r) => { const red = r() < 0.5, t = (r() - 0.5) * 0.12, pip = new THREE.CircleGeometry(0.06, 4).rotateX(-Math.PI / 2).translate(0, 0.036, 0); return r() < 0.3 ? [{ g: flat(0.3, 0.42, 0.03).rotateZ(t), c: 0xc03050 }, { g: flat(0.22, 0.34, 0.036).rotateZ(t), c: 0xe88a98 }] : [{ g: flat(0.3, 0.42, 0.03).rotateZ(t), c: 0xfff4e0 }, { g: pip.rotateZ(t), c: red ? 0xe02848 : 0x2a1a44 }, { g: flat(0.05, 0.05, 0.036).translate(-0.1, 0, -0.15).rotateZ(t), c: red ? 0xe02848 : 0x2a1a44 }]; };
const chips: Make = (r) => { const tone = [0xe03050, 0x2a78d8, 0x28a888, 0xf0b030][Math.floor(r() * 4)]; return Array.from({ length: 1 + Math.floor(r() * 4) }, (_, i) => ({ g: C(0.13, 0.13, 0.045, 10).translate((r() - 0.5) * 0.04, 0.025 + i * 0.047, (r() - 0.5) * 0.04), c: i % 2 ? 0xfff0dc : tone })); };
const cup: Make = (r) => { const f = (g: THREE.BufferGeometry) => (r() < 2 ? g.rotateZ(1.5).translate(0, 0.09, 0) : g); return [{ g: f(C(0.1, 0.07, 0.26, 8)), c: 0xfff0dc }, { g: f(C(0.093, 0.083, 0.09, 8)), c: 0xe03858 }]; };

const S = SKIN;
/** What you'd find lying about, and where. */
const LITTER: { count: number; kinds: Kind[]; crease: number; depth: number }[] = [
  { count: 1500, crease: 0x4a1c30, depth: 0.5, kinds: [
    { make: gravel([0xd08a50, 0xa85a34, 0xe8b884, 0x7a3e30]), share: 0.36, on: [S.rock, S.road, S.clear] }, { make: tuft([0xd8b45a, 0xc09040, 0xe8cc80]), share: 0.3, wall: true, on: [S.rock, S.road, S.clear] }, { make: sage, share: 0.12, on: [S.rock, S.clear], scale: [0.55, 1.8] }, { make: barrel, share: 0.04, on: [S.rock, S.clear], scale: [0.7, 1.3] },
    { make: twig, share: 0.06, on: [S.rock, S.road, S.clear] }, { make: bone, share: 0.03, on: [S.rock, S.road, S.clear] }, { make: shoe, share: 0.025, on: [S.rock, S.road, S.timber, S.clear] }, { make: bottle(0x5a8a5a), share: 0.03, wall: true, on: [S.rock, S.road, S.timber, S.clear] }, { make: board, share: 0.035, wall: true, on: [S.rock, S.road, S.clear] } ] },
  { count: 1250, crease: 0x2a1e48, depth: 0.5, kinds: [
    { make: tuft([0x6a9a62, 0x88b070, 0x4f8060], 0.4, 6), share: 0.36, wall: true, on: [S.deck, S.quay, S.pier] }, { make: gravel([0xc8beaa, 0x9a94a0, 0xe4dcc8, 0x7e7888]), share: 0.26, on: [S.deck, S.quay, S.pier] }, { make: coil, share: 0.04, wall: true, on: [S.quay, S.deck], scale: [0.9, 1.4] }, { make: tin(0xc84a3a), share: 0.05, on: [S.deck, S.quay] },
    { make: tin(0x3a8a88), share: 0.04, wall: true, on: [S.deck, S.quay] }, { make: paper, share: 0.09, on: [S.deck, S.quay] }, { make: bottle(0x3f7a6a), share: 0.05, wall: true, on: [S.deck, S.quay] }, { make: star, share: 0.04, on: [S.quay], scale: [0.9, 1.5] }, { make: board, share: 0.05, wall: true, on: [S.quay, S.deck] } ] },
  { count: 1250, crease: 0x0c0428, depth: 0.62, kinds: [
    { make: card, share: 0.3, on: [S.street, S.carpet, S.felt], scale: [0.9, 1.2] }, { make: chips, share: 0.14, on: [S.street, S.carpet, S.felt] }, { make: gravel([0x5a4a8a, 0x3e3268, 0x7a6aa8]), share: 0.18, on: [S.street] }, { make: tin(0x24c8b8), share: 0.06, on: [S.street] }, { make: cup, share: 0.07, wall: true, on: [S.street] },
    { make: paper, share: 0.1, on: [S.street] }, { make: bottle(0x2a9a7a), share: 0.07, wall: true, on: [S.street] }, { make: tuft([0x4a8a7a, 0x3a6a78, 0x6aa88a], 0.36, 5), share: 0.08, wall: true, on: [S.street] } ] },
  { count: 700, crease: 0x0a1c22, depth: 0.6, kinds: [
    { make: gravel([0x8a8a78, 0x4c625e, 0xb89a5a]), share: 0.24, on: [S.plate, S.walk] }, { make: tin(0xc8952e), share: 0.12, wall: true, on: [S.plate] }, { make: paper, share: 0.12, on: [S.plate] }, { make: bottle(0x3f7a6a), share: 0.12, wall: true, on: [S.plate] }, { make: cup, share: 0.1, wall: true, on: [S.plate] }, { make: coil, share: 0.12, wall: true, on: [S.plate], scale: [0.8, 1.3] } ] },
];

/** Leave out what nobody can see: undersides, backs against a wall, and the edges of anything paper thin. */
function trim(g: THREE.BufferGeometry, hung: boolean) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), P: number[] = [], N: number[] = []; g.computeBoundingBox(); const b = g.boundingBox!, thin = hung && b.max.z - b.min.z <= 0.06;
  for (let i = 0; i < p.count; i += 3) {
    const out = hung ? n.getZ(i) : n.getY(i); if (out < -0.9 || (thin && out < 0.3)) continue;
    for (let k = i; k < i + 3; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)); }
  }
  g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return o;
}

export class Detail {
  root = new THREE.Group();
  private cells: { mesh: THREE.Mesh; x: number; z: number; far: number; big?: boolean }[] = [];
  private clock = { value: 0 };
  stats: number[] = [];

  constructor(level: HubLevel, private paint: THREE.Material, sea?: number) {
    const g = level.groundGeometry, tops = new Tops(g, level.index === 0 ? floor() : undefined), all = seams(g, tops), set = LITTER[level.index];
    this.root.add(creases(all, tops, set.crease, set.depth));
    if (sea !== undefined) this.root.add(surf(seams(g, tops, sea), sea, this.clock));
    if (level.index === 0) { this.litter(level, tops, all, set.kinds, 1300, -6, 99); this.litter(level, tops, all, set.kinds, 2400, -60, -6); } else this.litter(level, tops, all, set.kinds, set.count); this.frames(g);
    const big = DRESS[level.index]; this.litter(level, tops, all, big.kinds, big.count, -60, 99, new Walls(g, tops, level, new Set(big.kinds.filter((k) => k.rise).flatMap((k) => k.on!))));
  }

  /** Freight gets real corners and boards, standing a little proud, in the paint of whatever it's nailed to. */
  private frames(g: THREE.BufferGeometry) {
    const box = g.getAttribute('box'), ext = g.getAttribute('ext'), nor = g.getAttribute('normal'), seen = new Map<number, { i: number; square: boolean }>(), lots = new Map<string, Record<string, number[]>>();
    for (let i = 0; i < ext.count; i++) { const s = ext.getW(i); if (s !== SKIN.crate && s !== SKIN.cargo) continue; const id = ext.getZ(i), e = seen.get(id) ?? { i, square: true }; if (Math.max(Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))) < 0.99) e.square = false; seen.set(id, e); }
    for (const { i, square } of seen.values()) {
      if (!square) continue; const x = box.getX(i), y1 = box.getY(i), z = box.getZ(i), key = `${Math.round(x / 40)},${Math.round(z / 40)}`, out = lots.get(key) ?? { position: [], normal: [], box: [], ext: [] }; lots.set(key, out); const hx = box.getW(i), hz = ext.getX(i), h = ext.getY(i), y0 = y1 - h, steel = ext.getW(i) === SKIN.cargo, w = Math.min(steel ? 0.2 : 0.3, Math.min(hx, hz, h) * 0.28), e = 0.05;
      const bar = (cx: number, cy: number, cz: number, a: number, b: number, c: number) => { const q = B(a, b, c).toNonIndexed().translate(cx, cy, cz), p = q.getAttribute('position'), n = q.getAttribute('normal'); for (let k = 0; k < p.count; k++) { out.position.push(p.getX(k), p.getY(k), p.getZ(k)); out.normal.push(n.getX(k), n.getY(k), n.getZ(k)); out.box.push(box.getX(i), box.getY(i), box.getZ(i), box.getW(i)); out.ext.push(ext.getX(i), ext.getY(i), ext.getZ(i), ext.getW(i)); } q.dispose(); };
      const m = (y0 + y1) / 2;
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) { bar(x + s * (hx - w / 2 + e), m, z + t * (hz - w / 2 + e), w, h - 0.004, w); if (steel) for (const y of [y0 + 0.11, y1 - 0.13]) bar(x + s * (hx - 0.1), y, z + t * (hz - 0.1), 0.38, 0.24, 0.38); }
        // Rails between the posts, top and bottom. The top one stops short of the edge you land on.
        for (const y of [y0 + w / 2, y1 - w / 2 - 0.02]) { bar(x, y, z + s * (hz + e - 0.06), hx * 2 - w, w, 0.1); bar(x + s * (hx + e - 0.06), y, z, 0.1, w, hz * 2 - w); }
        // Doors at the narrow ends: four locking bars and their handles.
        if (steel && h > 1.5) { const wide = hx < hz, half = wide ? hx : hz; for (const u of [-0.62, -0.22, 0.22, 0.62]) { if (wide) { bar(x + u * half, m, z + s * (hz + 0.05), 0.07, h - 0.1, 0.07); bar(x + u * half + 0.12, y0 + h * 0.4, z + s * (hz + 0.08), 0.3, 0.07, 0.05); } else { bar(x + s * (hx + 0.05), m, z + u * half, 0.07, h - 0.1, 0.07); bar(x + s * (hx + 0.08), y0 + h * 0.4, z + u * half + 0.12, 0.05, 0.07, 0.3); } } }
      }
    }
    for (const [key, out] of lots) {
      const q = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['box', 4], ['ext', 4]] as const) q.setAttribute(k, new THREE.Float32BufferAttribute(out[k], n));
      const o = new THREE.Mesh(q, this.paint), [x, z] = key.split(',').map(Number); o.receiveShadow = true; o.matrixAutoUpdate = false; this.root.add(o); this.cells.push({ mesh: o, x: x * 40, z: z * 40, far: 95 });
    }
  }

  /** Scattered by the roll of a die that always falls the same way, with grass and rubbish gathering along the walls. */
  private litter(level: HubLevel, tops: Tops, all: Seam[], kinds: Kind[], count: number, lo = -60, hi = 99, walls?: Walls) {
    const r = dice((walls ? 977 : 4243) + level.index), CELL = 44, lots = new Map<string, { bits: Bit[]; x: number; z: number }>(), v = new THREE.Vector3(), low = all.filter((s) => s.up > 0.5 && s.y0 > lo && s.y0 <= hi); let last: Spot | null = null, run = 0; const put = new Map<Kind, Spot[]>();
    // Clear of anything you're meant to look at or step on.
    const keep = [...level.hats.map((h) => h.pos), ...level.stakes.map((s) => s.pos), ...level.springs.map((s) => s.pos), ...level.launchers.map((s) => s.pos), ...level.vents.map((s) => s.pos), ...level.props.filter((q) => q.kind !== 'hat').map((q) => q.pos)], clear = (x: number, y: number, z: number) => !keep.some((k) => Math.abs(k.y - y) < 4 && (k.x - x) ** 2 + (k.z - z) ** 2 < 3.2) && Math.hypot(x - level.arena.pos.x, z - level.arena.pos.z) > level.arena.radius + 1;
    let made = 0; const total = kinds.reduce((q, k) => q + k.share, 0);
    for (let i = 0; i < count * 14 && made < count; i++) {
      let pick = r() * total; const kind = kinds.find((k) => (pick -= k.share) < 0) ?? kinds[0]; let at: Spot;
      if (kind.rise) { let w: Spot | null = null; for (let j = 0; j < 14 && !w; j++) w = walls!.any(r, kind.rise, kind.snap); if (!w) continue; at = w; }
      else if (kind.wall && low.length) { const s = low[Math.floor(r() * low.length)], k = r(), m = kind.face ? 0.03 : 0.12 + r() * 0.3; if (walls && (s.up < 1.2 || s.skin === SKIN.clear)) continue; if (Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < r()) continue; const x = s.a[0] + (s.b[0] - s.a[0]) * k + s.n[0] * m, z = s.a[1] + (s.b[1] - s.a[1]) * k + s.n[1] * m, t = tops.near(x, s.y0, z, 0.4); if (!t) continue; at = { x, y: t[0], z, wall: Math.atan2(s.n[0], s.n[1]), skin: t[1] }; }
      else if (!walls && last && run > 0) { run--; const x = last.x + (r() - 0.5) * 3, z = last.z + (r() - 0.5) * 3, t = tops.near(x, last.y, z, 0.5); if (!t) continue; at = { x, y: t[0], z, wall: -1, skin: t[1] }; }
      else { at = tops.any(r(), r(), r()); last = at; run = r() < 0.4 ? 2 + Math.floor(r() * 3) : 0; }
      if (kind.on && !kind.on.includes(at.skin)) continue; if (at.y <= lo || at.y > hi || (level.index === 0 && Math.abs(at.y) < 1 && Math.abs(at.x) < 2.2 && at.z > -38 && at.z < 40 && r() < 0.85) || (!kind.rise && !tops.open(at.x, at.y, at.z, at.skin === SKIN.clear ? 99 : 3)) || !clear(at.x, at.y, at.z)) continue;
      // All of it on the ground, not hanging off the edge.
      if ([[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].some(([a, b]) => at.wall < 0 && !tops.near(at.x + a, at.y, at.z + b, 0.3))) continue;
      // Off the dockside railway, and flat all round for anything painted on the road.
      if (walls && level.index === 1 && !kind.rise && Math.abs(at.y + 11) < 1) { const u = Math.abs(at.x) - 38, v = Math.abs(at.z - 13) - 42; if (Math.abs(Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 9) < 2) continue; }
      if (kind.wide && [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => { const u = at.x + a * kind.wide!, v = at.z + b * kind.wide!; return !tops.near(u, at.y, v, 0.05) || !tops.open(u, at.y, v, 6) || !clear(u, at.y, v); })) continue;
      if (kind.gap) { const l = put.get(kind) ?? []; if (l.some((q) => (q.x - at.x) ** 2 + (q.y - at.y) ** 2 + (q.z - at.z) ** 2 < kind.gap! ** 2)) continue; l.push(at); put.set(kind, l); }
      const k = kind.scale ? kind.scale[0] + r() * (kind.scale[1] - kind.scale[0]) : 0.85 + r() * 0.4, turn = kind.rise || kind.face ? at.wall : kind.square ? Math.floor(r() * 2) * 1.5708 : r() * 6.283, id = `${Math.floor(at.x / CELL)},${Math.floor(at.z / CELL)}`;
      let lot = lots.get(id); if (!lot) lots.set(id, lot = { bits: [], x: (Math.floor(at.x / CELL) + 0.5) * CELL, z: (Math.floor(at.z / CELL) + 0.5) * CELL });
      for (const b of kind.make(r)) { lot.bits.push({ ...b, g: trim(b.g.index ? b.g.toNonIndexed() : b.g, !!kind.rise).scale(k, k, k).rotateY(turn).translate(at.x, at.y, at.z) }); } made++;
    }
    if (walls) this.stats = [made, ...kinds.map((k) => put.get(k)?.length ?? -1)];
    const mat = cel(0xffffff, { vertexColors: true, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => {
      s.uniforms.t = this.clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += sway * vec2(.7, .4) * (sin(t * 1.7 + position.x * .4 + position.z * .3) * .5 + sin(t * 3.1 + position.x) * .2 + .25);');
    };
    mat.customProgramCacheKey = () => 'litter';
    for (const { bits, x, z } of lots.values()) {
      const n = bits.reduce((q, b) => q + b.g.getAttribute('position').count, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3), sway = new Float32Array(n), c = new THREE.Color(); let o = 0;
      for (const b of bits) {
        const p = b.g.getAttribute('position'), m = b.g.getAttribute('normal'); c.set(b.c); b.g.computeBoundingBox(); const y = b.g.boundingBox!.min.y;
        for (let i = 0; i < p.count; i++, o++) { v.fromBufferAttribute(p, i); pos.set([v.x, v.y, v.z], o * 3); sway[o] = b.sway ? b.sway * Math.max(0, v.y - y) * 0.28 : 0; v.fromBufferAttribute(m, i); if (b.sway) v.set(v.x * 0.3, 1, v.z * 0.3).normalize(); nor.set([v.x * 127, v.y * 127, v.z * 127], o * 3); col.set([c.r * 255, c.g * 255, c.b * 255], o * 3); }
        b.g.dispose();
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
      const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.castShadow = false; mesh.matrixAutoUpdate = false; this.root.add(mesh); this.cells.push({ mesh, x, z, far: walls ? 66 : 52, big: !!walls });
    }
  }

  update(t: number, cam: THREE.Vector3, far = 1) {
    this.clock.value = t;
    // Too small to see from further off.
    for (const c of this.cells) { const d = Math.hypot(c.x - cam.x, c.z - cam.z); c.mesh.visible = d < (c.far > 90 ? c.far : c.far * far + 14 * (1 - far)); if (c.big) c.mesh.castShadow = d < 30 * far; }
  }
}
