import * as THREE from 'three';
import type { Prop } from '../sim/adventure';
import { canvas, cel, fuse, taper } from './paint';

type V3 = [number, number, number];

/** The three patches for the poncho, in a 100 x 100 box: a hoofprint, a coat button, a sleigh bell. */
export function patchArt(x: CanvasRenderingContext2D, i: number) {
  x.lineCap = x.lineJoin = 'round';
  x.fillStyle = ['#c98a3a', '#8a4a5c', '#2f6f86'][i]; x.beginPath();
  if (i === 0) x.roundRect(8, 8, 84, 84, 14); else if (i === 1) x.arc(50, 50, 43, 0, 7); else { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + 0.39; x.lineTo(50 + Math.cos(a) * 45, 50 + Math.sin(a) * 45); } x.closePath(); }
  x.fill(); x.strokeStyle = '#3a2016'; x.lineWidth = 4; x.stroke();
  x.strokeStyle = '#fff0d0'; x.lineWidth = 3.6; x.setLineDash([8, 7]); x.save(); x.translate(50, 50); x.scale(0.84, 0.84); x.translate(-50, -50); x.stroke(); x.restore(); x.setLineDash([]);
  x.fillStyle = '#fff0d0';
  if (i === 0) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(50 + s * 4, 26); x.bezierCurveTo(50 + s * 22, 30, 50 + s * 24, 62, 50 + s * 13, 74); x.bezierCurveTo(50 + s * 5, 78, 50 + s * 3, 60, 50 + s * 4, 26); x.fill(); }
  else if (i === 1) { x.beginPath(); x.arc(50, 50, 25, 0, 7); x.fill(); x.strokeStyle = '#3a2016'; x.lineWidth = 3; x.beginPath(); x.arc(50, 50, 18, 0, 7); x.stroke(); x.fillStyle = '#3a2016'; for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { x.beginPath(); x.arc(50 + a, 50 + b, 3.4, 0, 7); x.fill(); } }
  else { x.fillStyle = '#ffd05a'; x.beginPath(); x.arc(50, 52, 24, 0, 7); x.fill(); x.strokeStyle = '#3a2016'; x.lineWidth = 3.4; x.stroke(); x.beginPath(); x.moveTo(28, 55); x.lineTo(72, 55); x.stroke(); x.beginPath(); x.moveTo(50, 60); x.lineTo(50, 73); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.arc(50 + s * 10, 63, 3, 0, 7); x.fillStyle = '#3a2016'; x.fill(); } x.beginPath(); x.arc(50, 24, 5, 0, 7); x.stroke(); }
}
const card = (i: number) => new THREE.MeshToonMaterial({ map: canvas(128, 128, (x) => { x.scale(1.28, 1.28); patchArt(x, i); }), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });

/** A deer in a trench coat. The coat is doing most of the work. */
export function pearson() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const coat = cel(0xb99a62), seam = cel(0x8a6d40), dark = cel(0x5c4630), fur = cel(0x9a6238), pale = cel(0xe6c79c), horn = cel(0xe8d2a4), ink = cel(0x1c1420), felt = cel(0x4a4652), band = cel(0x8a2f3a), white = new THREE.MeshBasicMaterial({ color: 0xfff8e8 }), pink = cel(0xd88a7a), brass = cel(0xffc23c, { emissive: 0x9a5a10, emissiveIntensity: 0.4 });
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
  const ball = (a = 10, b = 8) => new THREE.SphereGeometry(1, a, b), box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c), can = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

  // Thin shins, neat hooves, and nothing between them and the hem worth mentioning.
  for (const s of [-1, 1]) { put(root, can(0.07, 0.055, 0.5, 6), fur, [s * 0.17, 0.32, 0]); put(root, can(0.075, 0.12, 0.16, 6), ink, [s * 0.17, 0.08, 0.03]); }
  // The coat: a bell with a belt round it, collar up, buttoned wrong.
  const skirt = new THREE.Group(); skirt.position.y = 1.12; body.add(skirt);
  put(skirt, new THREE.LatheGeometry([[0.5, -0.72], [0.47, -0.4], [0.38, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 11), cel(0xb99a62, { side: THREE.DoubleSide }), [0, 0, 0], [1, 1, 0.82]);
  put(skirt, box(0.035, 0.72, 0.03), seam, [0.06, -0.36, 0.37], [1, 1, 1], [-0.13, 0, 0.04]);
  put(body, can(0.36, 0.38, 0.72, 11), coat, [0, 1.46, 0], [1.05, 1, 0.8]); put(body, ball(11, 7), coat, [0, 1.8, -0.02], [0.46, 0.26, 0.34]);
  put(body, can(0.405, 0.405, 0.1, 11), dark, [0, 1.14, 0], [1, 1, 0.82]); put(body, box(0.14, 0.13, 0.04), brass, [0.04, 1.14, 0.34]); put(body, box(0.09, 0.3, 0.03), dark, [-0.12, 1.0, 0.345], [1, 1, 1], [0, 0, -0.25]);
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) put(body, can(0.035, 0.035, 0.03, 7).rotateX(Math.PI / 2), dark, [s * 0.13 + (i === 1 ? 0.03 : 0), 1.3 + i * 0.17, 0.315]); put(body, box(0.2, 0.36, 0.05), seam, [s * 0.15, 1.72, 0.27], [1, 1, 1], [-0.2, s * 0.2, s * 0.42]); put(body, box(0.3, 0.05, 0.2), seam, [s * 0.36, 1.93, -0.02], [1, 1, 1], [0, 0, -s * 0.36]); }
  put(body, new THREE.CylinderGeometry(0.33, 0.22, 0.32, 9, 1, true, 0.55, Math.PI * 2 - 1.1), cel(0xa98a54, { side: THREE.DoubleSide }), [0, 2.02, -0.03]);
  // The other pocket has a map in it. The map is of somewhere else.
  put(skirt, box(0.2, 0.05, 0.05), seam, [0.33, -0.14, 0.23], [1, 1, 1], [0, 0.9, 0]); put(skirt, box(0.12, 0.16, 0.02), pale, [0.33, -0.08, 0.24], [1, 1, 1], [0, 0.9, 0.2]);

  // ── Head: long face, wet nose, eyes too far apart, and a hat with nowhere to go ──
  const neck = new THREE.Group(); neck.position.set(0, 1.9, 0.02); body.add(neck);
  put(neck, can(0.15, 0.2, 0.5, 8), fur, [0, 0.16, 0.05], [1, 1, 1], [0.25, 0, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.14); neck.add(head);
  put(head, ball(), fur, [0, 0, 0], [0.25, 0.25, 0.28]); put(head, taper([[0, -0.02, 0.1], [0, -0.07, 0.36], [0, -0.1, 0.56]], [0.2, 0.145, 0.125], 8), fur); put(head, ball(8, 6), pale, [0, -0.15, 0.46], [0.12, 0.085, 0.18]); put(head, ball(8, 6), ink, [0, -0.045, 0.665], [0.095, 0.07, 0.06]);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.15, 0.2); head.add(jaw); put(jaw, box(0.15, 0.06, 0.32), pale, [0, -0.045, 0.16]); put(jaw, box(0.11, 0.02, 0.24), pink, [0, -0.01, 0.17]);
  const ears = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.21, 0.1, -0.06); head.add(e); put(e, new THREE.ConeGeometry(0.1, 0.36, 6), fur, [s * 0.16, 0.03, 0], [1, 1, 0.5], [0, 0, -s * 1.35]); put(e, new THREE.ConeGeometry(0.06, 0.24, 5), pink, [s * 0.15, 0.03, 0.03], [1, 1, 0.4], [0, 0, -s * 1.35]); return e; });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.17, 0.08, 0.17); e.rotation.y = s * 0.5; head.add(e); put(e, ball(9, 7), white, [0, 0, 0], [0.095, 0.11, 0.07]); const pupil = put(e, ball(7, 6), ink, [0, 0, 0.055], [0.045, 0.055, 0.03]); const lid = put(e, new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), fur, [0, 0, 0], [0.105, 0.12, 0.085]); return { e, pupil, lid }; });
  // Dark glasses, for not being seen in.
  const specs = new THREE.Group(); head.add(specs); for (const s of [-1, 1]) { put(specs, can(0.12, 0.12, 0.03, 12).rotateX(Math.PI / 2), ink, [s * 0.145, 0.075, 0.275], [1.05, 0.86, 1], [0, s * 0.36, 0]); put(specs, box(0.02, 0.02, 0.32), ink, [s * 0.25, 0.09, 0.11]); } put(specs, box(0.1, 0.025, 0.025), ink, [0, 0.09, 0.31]);
  const hat = new THREE.Group(); hat.position.set(0, 0.2, -0.03); hat.rotation.set(-0.08, 0, 0.1); head.add(hat); put(hat, can(0.34, 0.34, 0.035, 14), felt, [0, 0, 0.02], [1, 1, 1.12]); put(hat, can(0.17, 0.21, 0.24, 10), felt, [0, 0.13, 0]); put(hat, can(0.215, 0.22, 0.06, 10), band, [0, 0.05, 0]);
  // Antlers straight up through the brim. He has never once mentioned it.
  for (const s of [-1, 1]) { const a = (p: V3[], r: number[]) => put(head, taper(p, r, 6), horn); a([[s * 0.2, 0.16, -0.05], [s * 0.36, 0.42, -0.12], [s * 0.58, 0.62, -0.1], [s * 0.6, 0.98, 0.02]], [0.045, 0.045, 0.036, 0.008]); a([[s * 0.35, 0.4, -0.11], [s * 0.3, 0.58, 0.02], [s * 0.32, 0.72, 0.08]], [0.035, 0.026, 0.006]); a([[s * 0.55, 0.6, -0.1], [s * 0.78, 0.68, -0.08], [s * 0.84, 0.88, -0.02]], [0.034, 0.028, 0.006]); a([[s * 0.44, 0.5, -0.12], [s * 0.42, 0.7, -0.22], [s * 0.45, 0.86, -0.22]], [0.03, 0.022, 0.006]); }

  // ── Arms. The right one is busy ──
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.42, 1.84, 0); b.position.set(0, -0.42, 0); body.add(a); a.add(b);
    put(a, can(0.12, 0.13, 0.46, 8), coat, [0, -0.2, 0]); put(b, can(0.13, 0.135, 0.4, 8), coat, [0, -0.18, 0]); put(b, can(0.145, 0.145, 0.07, 8), seam, [0, -0.33, 0]); const hoof = put(b, can(0.07, 0.1, 0.16, 7), ink, [0, -0.45, 0]);
    return { a, b, hoof, s };
  });
  const pocket = new THREE.Group(); pocket.position.set(-0.43, 0.98, 0.1); body.add(pocket); put(pocket, box(0.09, 0.34, 0.32), seam, [0, 0, 0], [1, 1, 1], [0, 0, -0.12]); put(pocket, box(0.11, 0.07, 0.34), dark, [0.01, 0.17, 0], [1, 1, 1], [0, 0, -0.12]);
  for (const g of [body, skirt, neck, head, jaw, hat, specs, pocket, ...arms.map((q) => q.a), ...arms.map((q) => q.b)]) fuse(g, false, [...eyes.flatMap((q) => [q.pupil, q.lid]), ...arms.map((q) => q.hoof)]);

  const gifts = [0, 1, 2].map((i) => { const o = put(arms[1].b, new THREE.PlaneGeometry(0.42, 0.42), card(i), [0, -0.6, 0.16], [1, 1, 1], [1.25, 0, 0]); return o; });
  // A harness of bells, for the day it falls out.
  const bells = new THREE.Group(); root.add(bells); put(bells, new THREE.TorusGeometry(0.3, 0.035, 5, 18).rotateX(Math.PI / 2), band); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; put(bells, ball(8, 6), brass, [Math.sin(a) * 0.3, 0.06, Math.cos(a) * 0.3], [0.075, 0.075, 0.075]); }
  // Notes of guilt, flying off him.
  const sweat = Array.from({ length: 4 }, (_, i) => put(root, ball(6, 5), new THREE.MeshBasicMaterial({ color: 0xa8e4f0 }), [0, 0, 0], [0.04, 0.07, 0.04], [0, 0, i]));

  const now = { tuck: 1, r: [0.55, -0.16, -1.2, 0], l: [0, 0.1, -0.1, 0], lean: 0, nod: 0, turn: 0, wide: 0, specs: 0, up: 0, jaw: 0 };
  return { root, sync: (p: Prop, t: number, dt: number) => {
    const m = p.pose ?? 'jingle', u = p.a, k = 1 - Math.exp(-dt * (m === 'startle' ? 26 : 9)), go = m === 'jingle' && u % 5 < 3.4, shake = go ? Math.sin(t * 34) : 0, talk = m !== 'jingle' && u < 3.2;
    // Shoulder swing, shoulder lift, elbow, elbow turn.
    let r = [0.55, -0.16, -1.2, 0], l = [0.06, 0.12, -0.15, 0], lean = 0.12, nod = 0.1, turn = 0, wide = 0, sp = 0, up = 0;
    if (m === 'jingle') { turn = !go ? Math.sin((u % 5 - 3.4) * 4) * 0.9 : 0; nod = go ? 0.24 : -0.05; }
    else if (m === 'startle') { const j = Math.max(0, 1 - u * 2.2); r = [-2.6, -0.5, -0.5, 0]; l = [-2.6, 0.5, -0.5, 0]; lean = -0.22; nod = -0.15; wide = 1; sp = 1; up = Math.sin(Math.min(1, u * 2.8) * Math.PI) * 0.55; if (!j) { r = [-1.5, -0.35, -1.1, 0]; l = [-1.5, 0.35, -1.1, 0]; } }
    else if (m === 'shifty') { r = [0.35, -0.3, -0.5, 0.6]; l = [0.5, 0.35, -0.9, -0.8]; turn = Math.sin(u * 2.6) * 0.7; sp = 0.55; lean = -0.03; }
    else if (m === 'explain') { r = [-1.15 + Math.sin(u * 7) * 0.12, -0.45, -0.7, 0]; l = [-1.15 - Math.sin(u * 7) * 0.12, 0.45, -0.7, 0]; nod = Math.sin(u * 7) * 0.08; lean = 0.16; }
    else if (m === 'give') { l = [-1.42, 0.05, -0.06, 0]; lean = 0.2; turn = Math.sin(u * 1.7) * 0.45; if (u < 0.45) { l = [-0.6, -0.5, -1.7, 0]; turn = 0.4; } }
    else if (m === 'drop') { r = [0.5, -0.3, -0.3, 0]; l = [0.1, 0.2, -0.2, 0]; nod = u < 0.5 ? 0.1 : 0.62; wide = 1; sp = 1; lean = 0.05; }
    else if (m === 'huff') { r = [-0.75, 0.42, -1.75, 0]; l = [-0.75, -0.42, -1.75, 0]; nod = -0.12; turn = -0.25 + Math.sin(u * 5) * 0.12; lean = -0.08; }
    for (let i = 0; i < 4; i++) { now.r[i] += (r[i] - now.r[i]) * k; now.l[i] += (l[i] - now.l[i]) * k; }
    now.tuck += ((m === 'jingle' ? 1 : 0) - now.tuck) * k; now.lean += (lean - now.lean) * k; now.nod += (nod - now.nod) * k; now.turn += (turn - now.turn) * k; now.wide += (wide - now.wide) * k; now.specs += (sp - now.specs) * k; now.up = up;
    // Elbow going like a paint mixer.
    [now.r, now.l].forEach((q, i) => { const { a, b } = arms[i]; a.rotation.set(q[0] + (i ? 0 : shake * 0.16), 0, q[1] + (i ? 0 : shake * 0.05)); b.rotation.set(q[2] + (i ? 0 : -shake * 0.2), q[3], i ? 0 : now.tuck * 0.32); a.position.y = 1.84 + (i ? 0 : shake * 0.025); });
    arms[0].hoof.visible = m !== 'jingle'; pocket.position.y = 0.98 + shake * 0.045; pocket.rotation.x = shake * 0.1; pocket.scale.x = go ? 1.5 : 1.1;
    body.position.y = now.up + shake * 0.012 + Math.sin(t * 2) * 0.008; body.rotation.x = now.lean * 0.5; body.rotation.z = shake * 0.012; skirt.rotation.x = -now.lean * 0.3; skirt.scale.x = 1 + now.up * 0.3;
    neck.rotation.set(now.lean * 0.5, now.turn * 0.4, 0); head.rotation.set(now.nod, now.turn * 0.6, m === 'huff' ? 0.12 : shake * 0.01); jaw.rotation.x = 0.03 + (m === 'startle' ? 0.55 * Math.max(0, 1 - u) : 0) + (talk ? Math.max(0, Math.sin(t * 17)) * 0.32 : 0);
    ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.set(0, 0, s * (now.wide * 0.8 - 0.1) + (Math.sin(t * 3.1 + i * 2) > 0.93 ? 0.3 : 0)); });
    specs.position.set(0, -now.specs * 0.13, now.specs * 0.16); specs.rotation.x = now.specs * 0.3; hat.position.y = 0.2 + now.up * 0.7;
    eyes.forEach(({ e, pupil, lid }) => { const w = 1 + now.wide * 0.55; e.scale.set(w, w, 1); pupil.position.x = Math.sin(t * 1.9) * 0.025; pupil.scale.setScalar(0.045 - now.wide * 0.015); pupil.scale.z = 0.03; lid.rotation.x = -0.1 - now.wide * 0.9 + (Math.sin(t * 1.3) > 0.985 ? 1 : 0); });
    gifts.forEach((g, i) => { g.visible = m === 'give' && i === p.c - 1 && !p.b && u > 0.4 && u < 1.6; });
    const f = m === 'drop' ? Math.max(0, u - 0.12) : 9; bells.visible = p.c === 3 && !p.b && (m === 'drop' || m === 'shifty' || m === 'give') && u > (m === 'drop' ? 0.12 : -1);
    const h = Math.max(0, 1 - f * f * 5), b2 = f > 0.45 && f < 0.75 ? Math.sin(((f - 0.45) / 0.3) * Math.PI) * 0.16 : 0; bells.position.set(-0.5, 0.05 + (f < 1 ? h + b2 : 0), 0.45); bells.rotation.set(f < 0.45 ? f * 4 : 0, f < 1 ? f * 5 : 5, 0);
    sweat.forEach((o, i) => { const q = (u * 1.5 + i / 4) % 1, s = i % 2 ? 1 : -1; o.visible = (m === 'startle' || m === 'shifty' || m === 'drop') && u < 2.4; o.position.set(s * (0.3 + q * 0.5), 2.55 + q * 0.5 - q * q * 0.9 + (i > 1 ? 0.15 : 0), 0.15); });
  } };
}
