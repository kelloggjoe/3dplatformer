import * as THREE from 'three';
import type { HubLevel, Prop } from '../sim/adventure';
import { dress, type Skin } from '../sim/hubs/kit';
import { along, facing, LANE } from '../sim/hubs/line';
import { AIM, type Train } from '../sim/hubs/train';
import { facet, join } from '../sim/hubs/crag';
import { cel as paint, dice, fuse } from './paint';
import { near } from './outlaw';
import { H, rounded, SEA, surface } from './sunport';

/** Nothing out here may fill the lens: it all goes by too close for that. */
const cel = (c: number, o: THREE.MeshToonMaterialParameters = {}) => near(paint(c, o));
const E = Math.PI / 2, WARN = 0xf5b63a, INKY = 0x2a2438;
const box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), can = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };

/** Something across the rails: a barrier that swings up, a low bar, or arrows to ride over. */
export function block() {
  const root = new THREE.Group(), yellow = cel(WARN), dark = cel(INKY), red = new THREE.MeshBasicMaterial({ color: 0xff3a24 }), steel = cel(H.steel);
  // +z is the way you're going, which puts your right at -x.
  const gates = [-1, 0, 1].map((l) => {
    const g = new THREE.Group(), leaf = new THREE.Group(); g.position.x = -l * LANE; g.add(leaf); root.add(g);
    put(leaf, box(3.1, 3.5, 0.22), dark, 0, 1.9, 0.05);
    for (let i = 0; i < 4; i++) { const s = new THREE.Shape(), y = 0.35 + i * 0.86; s.moveTo(-1.45, y); s.lineTo(1.45, y + 0.5); s.lineTo(1.45, y + 0.92); s.lineTo(-1.45, y + 0.42); put(leaf, new THREE.ShapeGeometry(s).rotateY(Math.PI), yellow, 0, 0, -0.08); }
    for (const x of [-1.6, 1.6]) put(leaf, box(0.24, 4, 0.34), steel, x, 1.9, 0);
    for (const x of [-1.1, 1.1]) put(leaf, can(0.3, 0.3, 0.3).rotateX(E), red, x, 3.95, 0); put(leaf, box(3.4, 0.24, 0.4), steel, 0, 3.7, 0);
    fuse(leaf, true);
    return { g, leaf };
  });
  const bar = new THREE.Group(); root.add(bar);
  for (let i = 0; i < 12; i++) put(bar, box(0.95, 0.42, 0.42), i % 2 ? dark : yellow, (i - 5.5) * 0.95, 0.55, 0); for (const x of [-5.9, 5.9]) { put(bar, box(0.4, 1.5, 0.5), steel, x, 0.4, 0); put(bar, new THREE.SphereGeometry(0.28, 8, 6), red, x, 1.35, 0); } fuse(bar, true);
  const go = new THREE.MeshBasicMaterial({ color: 0x5affd2, side: THREE.DoubleSide }), arrows = [-1, 0, 1].map((l) => {
    const g = new THREE.Group(); g.position.x = -l * LANE; root.add(g);
    for (let i = 0; i < 3; i++) { const s = new THREE.Shape(); s.moveTo(-1.2, -0.7); s.lineTo(0, 0.5); s.lineTo(1.2, -0.7); s.lineTo(1.2, -0.05); s.lineTo(0, 1.15); s.lineTo(-1.2, -0.05); put(g, new THREE.ShapeGeometry(s).rotateX(E), go, 0, 0.22, i * 1.7 - 1.7).castShadow = false; }
    for (const x of [-1.35, 1.35]) put(g, box(0.12, 0.12, 5.4), go, x, 0.2, 0).castShadow = false; return g;
  });
  return { root, sync: (p: Prop, t: number) => {
    const has = (l: number) => (p.c >> (l + 1)) & 1, u = p.a, pop = u < 1 ? u * u * (3 - 2 * u) * 1.12 : 1;
    gates.forEach(({ g, leaf }, i) => { g.visible = p.b === 0 && !!has(i - 1); leaf.rotation.x = (1 - pop) * E; });
    bar.visible = p.b === 1; bar.position.y = -1.2 + pop * 1.2;
    arrows.forEach((g, i) => { g.visible = p.b === 2 && !!has(i - 1); g.children.slice(0, 3).forEach((o, k) => { o.position.y = 0.22 + Math.max(0, Math.sin(t * 9 - k * 0.9)) * 0.16; }); });
    red.color.setHex(Math.sin(t * 16) > 0 ? 0xff3a24 : 0xffb090);
  } };
}

/** Sixty metres of town, twice as wide as you can take in. A few of these go round for ever. */
const LONG = 60;
function quarter(seed: number, mat: THREE.Material) {
  const g: THREE.BufferGeometry[] = [], skins: Skin[] = [], r = dice(seed), up = (q: THREE.BufferGeometry, s: Skin, x: number, z: number, turn = 0) => { g.push(facet(q.rotateY(turn).translate(x, 0, z))); skins.push(s); };
  for (const s of [-1, 1]) {
    // Rooftops at the foot of the line, close enough to rush past; then towers; then more of them, further than you'd ever go.
    for (let i = 0; i < 3; i++) { const h = [-9, -3, 4, 9][Math.floor(r() * 4)], w = 11 + r() * 6; if (r() < 0.8) up(box(w, h - SEA, 13 + r() * 4).translate(0, (h + SEA) / 2, 0), r() < 0.7 ? 'flats' : 'cargo', s * (19 + w / 2 + r() * 7), -20 + i * 20); }
    for (let i = 0; i < 2; i++) { const x = s * (54 + r() * 34), z = -16 + i * 30 + r() * 8, h = 26 + r() * 54, w = 16 + r() * 10; if (r() < 0.75) { up(rounded(w, w * 0.9, SEA, h, 4), 'tower', x, z, r() * 3); if (r() < 0.5) up(rounded(w * 0.7, w * 0.6, h, h + 12, 3), 'tower', x, z, r() * 3); } }
    if (r() < 0.8) up(rounded(26, 24, SEA, 50 + r() * 80, 4), 'tower', s * (128 + r() * 50), r() * 30 - 15, r() * 3);
  }
  const all = join(g); dress(all, g.map((q, i) => ({ g: q, skin: skins[i] })));
  const m = new THREE.Mesh(all, mat); m.receiveShadow = true;
  // Billboards and shop signs on poles, right beside the rails.
  const still = new THREE.Group(), dark = cel(INKY), cols = [cel(H.crimson), cel(H.turq), cel(H.yellow), cel(0xf2e8d0)];
  for (const s of [-1, 1]) if (r() < 0.6) { const z = r() * 40 - 20, x = s * 13, y = 3 + r() * 2; put(still, box(0.3, 14, 0.3), dark, x, y - 7, z); put(still, box(0.4, 3.4, 5), dark, x, y + 1.4, z); for (let i = 0; i < 3; i++) put(still, box(0.5, 0.9, 4.6), cols[Math.floor(r() * 4)], x, y + 0.3 + i * 1.1, z); }
  fuse(still, true); m.add(still);
  return m;
}

/** The line itself, and everything on either side of it. Only ever as much as you can see, moved along as you go. */
export function line(hub: HubLevel) {
  const T = hub.boss as Train, root = new THREE.Group(), D = new THREE.Object3D(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const steel = cel(0xeef4f4, { emissive: 0x7fd4c0, emissiveIntensity: 0.3 }), iron = cel(H.steel), pale = cel(H.pale), dark = cel(0x4a4658), wood = cel(H.tobacco), lamp = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
  const many = (g: THREE.BufferGeometry, m: THREE.Material, step: number, off: number, back: number, ahead: number, place: (i: number, u: number) => boolean | void, cast = false) => {
    const n = Math.ceil((back + ahead) / step) + 1, o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; root.add(o);
    return (here: number) => { const from = Math.floor((here - back) / step); for (let k = 0; k < n; k++) { const i = from + k, u = i * step + off; D.scale.setScalar(1); if (u < 0 || place(i, u) === false) D.scale.setScalar(0); D.updateMatrix(); o.setMatrixAt(k, D.matrix); } o.instanceMatrix.needsUpdate = true; };
  };
  /** Lined up with the track there, slope and all. */
  const lie = (u: number, side = 0, up = 0) => { along(u - 0.75, side, up, A); along(u + 0.75, side, up, B); D.position.copy(A).lerp(B, 0.5); D.rotation.set(Math.atan2(A.y - B.y, 1.5), facing(u), 0, 'YXZ'); };
  const S = 2, runs: ((h: number) => void)[] = [];
  for (const l of [-1, 0, 1]) runs.push(many(can(0.12, 0.12, S + 0.06, 6).rotateX(E), steel, S, 0, 24, 180, (_, u) => lie(u, l * LANE, -0.12)));
  for (const s of [-2.0, 2.0]) runs.push(many(box(0.2, 0.24, S + 0.06), dark, S, 0, 24, 180, (_, u) => lie(u, s, -0.3)));
  for (const s of [-5.3, 5.3]) runs.push(many(box(0.6, 1.3, S + 0.06), iron, S, 0, 24, 180, (_, u) => lie(u, s, -0.9), true));
  runs.push(many(box(11, 0.3, 0.7), wood, S, 0.4, 24, 180, (_, u) => lie(u, 0, -0.62), true));
  runs.push(many(join([box(4, 60, 2.4).translate(0, -32, 0), box(12, 1.4, 3).translate(0, -1.7, 0)]), pale, 24, 12, 30, 220, (_, u) => { along(u, 0, 0, D.position); D.rotation.set(0, facing(u), 0); }, true));
  // Gantries: legs either side, signals over the top. They're what tells you how fast you're going.
  const gantry = join([...[-1, 1].flatMap((s) => [box(0.5, 13, 0.6).translate(s * 8.5, 4.6, 0), box(0.24, 3, 0.3).rotateZ(s * 0.8).translate(s * 7.5, 10, 0)]), box(17.6, 0.7, 0.6).translate(0, 11, 0), box(17.6, 0.2, 0.3).translate(0, 12, 0), ...[-7.5, -5, -2.5, 0, 2.5, 5, 7.5].map((x) => box(0.2, 1, 0.2).translate(x, 11.5, 0))]);
  const stand = (_: number, u: number) => { along(u, 0, 0, D.position); D.rotation.set(0, facing(u), 0); };
  runs.push(many(gantry, iron, 24, 12, 20, 220, stand, true));
  runs.push(many(join([-LANE, 0, LANE].map((x) => box(0.9, 1.5, 0.5).translate(x, 10, -0.1))), dark, 24, 12, 20, 220, stand));
  runs.push(many(join([-LANE, 0, LANE].map((x) => new THREE.CircleGeometry(0.3, 10).rotateY(Math.PI).translate(x, 10.2, -0.4))), lamp, 24, 12, 20, 220, stand));
  runs.push(many(join([can(0.09, 0.14, 5, 6).translate(0, 2, 0), box(1.3, 0.12, 0.12).translate(0.5, 4.5, 0)]), dark, 12, 6, 20, 160, (i, u) => { along(u, i % 2 ? 8 : -8, 0, D.position); D.rotation.set(0, facing(u) + (i % 2 ? 0 : Math.PI), 0); }));
  runs.push(many(new THREE.SphereGeometry(0.3, 8, 6), lamp, 12, 6, 20, 160, (i, u) => { along(u, i % 2 ? 6.9 : -6.9, 4.3, D.position); D.rotation.set(0, 0, 0); }));

  // Air going past. Thicker the faster it goes.
  const NS = 54, rush = new THREE.InstancedMesh(box(0.045, 0.045, 1), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.5, depthWrite: false }), NS); rush.frustumCulled = false; root.add(rush);
  let went = 0, quick = 0; const blow = (here: number, dt: number) => {
    if (dt > 0) { const v = (here - went) / dt; quick += (Math.min(1, Math.max(0, v < 90 ? (v - 18) / 20 : 0)) - quick) * Math.min(1, dt * 5); went = here; }
    for (let i = 0; i < NS; i++) { const a = i * 2.4, r = 5.4 + (i * 7 % 11) * 0.55, u = here - 6 + ((((i * 13.7 - here * 1.5) % 74) + 74) % 74); along(u, Math.cos(a) * r, 3.4 + Math.sin(a) * r * 0.8, D.position); D.rotation.set(0, facing(u), 0); const on = i / NS < quick * 1.05; D.scale.set(on ? 1 : 0, on ? 1 : 0, on ? 3 + quick * 7 : 0); D.updateMatrix(); rush.setMatrixAt(i, D.matrix); }
    rush.instanceMatrix.needsUpdate = true;
  };
  const mat = surface(), town = Array.from({ length: 8 }, (_, i) => { const m = quarter(9001 + i * 377, mat); root.add(m); return m; });

  // The rail about to be hit: lit from the train right back to your heels.
  const hot = new THREE.MeshBasicMaterial({ color: 0xff3018, transparent: true, opacity: 0.6, depthWrite: false }), chev = new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const wide = 2.7, N = 40, lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(wide, 1.55).rotateX(-E), hot, N * 3), v = new THREE.Shape(); v.moveTo(-1.1, -0.5); v.lineTo(0, 0.4); v.lineTo(1.1, -0.5); v.lineTo(1.1, 0.1); v.lineTo(0, 1); v.lineTo(-1.1, 0.1);
  const vs = new THREE.InstancedMesh(new THREE.ShapeGeometry(v).rotateX(-E), chev, 14 * 3); for (const m of [lit, vs]) { m.frustumCulled = false; m.renderOrder = 3; root.add(m); }
  const kegs = T.shots.map(() => { const g = new THREE.Group(), red = cel(0xd8402c), bone = cel(0xf6ead0); put(g, can(0.8, 0.8, 1.9, 12).rotateZ(E), red); for (const x of [-0.6, 0.6]) put(g, can(0.88, 0.88, 0.24, 12).rotateZ(E), bone, x); put(g, new THREE.SphereGeometry(0.3, 7, 5), lamp, 0, 0.9, 0); fuse(g, true); root.add(g); return g; });

  // What you're racing for: a brass ring as big as you are, swinging off the back of the last cart. It lights up once you can reach it.
  const ring = new THREE.Group(), metal = new THREE.MeshBasicMaterial({ color: 0xffc53a }), halo = new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, depthWrite: false, side: THREE.DoubleSide }), rim = cel(INKY);
  put(ring, new THREE.TorusGeometry(0.85, 0.2, 8, 22), rim); put(ring, new THREE.TorusGeometry(0.85, 0.13, 8, 22), metal, 0, 0, -0.12); put(ring, box(0.14, 0.7, 0.14), rim, 0, 1.15, 0);
  const pulse = put(ring, new THREE.RingGeometry(1.15, 1.32, 28), halo, 0, 0, -0.2); pulse.castShadow = false; pulse.renderOrder = 4; root.add(ring);

  return { root, sync: (p: Prop, t: number, dt: number) => {
    const here = p.a; blow(here, dt);
    ring.visible = T.st !== 'down' && T.st !== 'enter'; ring.position.lerpVectors(T.hook.prev, T.hook.pos, 0.5); ring.rotation.set(Math.sin(t * 5) * 0.12, facing(T.tail), Math.sin(t * 3.4) * 0.1, 'YXZ');
    const near = !T.hook.off, k = near ? (t * 2.4) % 1 : 0; pulse.visible = near; pulse.scale.setScalar(1.9 - k * 0.9); halo.opacity = k; metal.color.setHex(near ? (Math.sin(t * 20) > 0 ? 0xffffff : 0x5affb0) : 0xffc53a);
    for (const f of runs) f(here);
    const from = Math.floor(here / LONG) - 1;
    for (let k = 0; k < 8; k++) { const i = from + k, m = town[((i % 8) + 8) % 8], u = i * LONG + 30; m.visible = u > 20 && k < 7; along(u, 0, 0, m.position); m.position.y = 14; m.rotation.y = facing(u); }
    let n = 0, c = 0; const back = 7, far = Math.min(N * 1.5 - back, Math.max(14, T.gap)), beat = Math.sin(t * 26);
    T.shots.forEach((s, i) => {
      const on = s.t >= 0, k = Math.max(0, s.t / AIM); kegs[i].visible = on; if (!on) return;
      for (let u = -back; u < far && n < N * 3; u += 1.5) { lie(here + u, s.lane * LANE, 0.06); D.scale.setScalar(1); D.updateMatrix(); lit.setMatrixAt(n++, D.matrix); }
      for (let u = far - ((t * 14) % 4); u > -back && c < 42; u -= 4) { lie(here + u, s.lane * LANE, 0.1); D.scale.setScalar(1); D.updateMatrix(); vs.setMatrixAt(c++, D.matrix); }
      along(here + far * (1 - k), s.lane * LANE, 6 * (1 - k) + Math.sin(k * Math.PI) * 5 + 0.8, kegs[i].position); kegs[i].rotation.set(t * 11, facing(here), 0, 'YXZ');
      hot.opacity = 0.35 + k * 0.3 + (k > 0.6 ? beat * 0.15 : 0); chev.opacity = 0.5 + k * 0.5;
    });
    lit.count = n; vs.count = c; lit.instanceMatrix.needsUpdate = vs.instanceMatrix.needsUpdate = true;
  } };
}
