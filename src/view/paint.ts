import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The city's colours. Midnight purples and blues, lit by turquoise, crimson and gold. */
export const N = {
  ink: 0x140c2c, night: 0x0b0a26, haze: 0x261450, glow: 0x74286e,
  gold: 0xffc04a, brass: 0xd8942e, cream: 0xffe9c4, crimson: 0xff2f5a, turq: 0x24e6d2, blue: 0x3a7bff, violet: 0x9a5cff,
  felt: 0x1c8560, leather: 0x7c2036, tobacco: 0x8a5230, ivory: 0xfff3da, suit: 0x6d1533, feather: 0x1c1826, skin: 0xe06a78,
};
export const css = (c: number, a = 1) => `rgba(${c >> 16},${(c >> 8) & 255},${c & 255},${a})`;

const steps = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
/** Three flat steps of light, like a cel. */
export const cel = (color: number, extra: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ color, gradientMap: steps, ...extra });

export function canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, crisp = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!; x.lineCap = x.lineJoin = 'round'; draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (crisp) t.magFilter = THREE.NearestFilter;
  return t;
}

type Pt = [number, number];
const path = (x: CanvasRenderingContext2D, p: Pt[], close = false) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (close) x.closePath(); };

/** The owner's face, in a 100 x 100 box. On his chips, his money, his table and half the billboards in town. */
export function crest(x: CanvasRenderingContext2D, o: { line: string; hat: string; band: string; skin: string; beak: string; ruff: string; eye: string }) {
  x.lineWidth = 3; x.strokeStyle = o.line;
  const fill = (c: string) => { x.fillStyle = c; x.fill(); x.stroke(); };
  // Collar.
  x.beginPath(); for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14), r = i % 2 ? 33 : 41; x[i ? 'lineTo' : 'moveTo'](45 - Math.cos(a) * r, 68 + Math.sin(a) * r * 0.62); } x.closePath(); fill(o.ruff);
  // Head and jowl.
  x.beginPath(); x.moveTo(27, 40); x.bezierCurveTo(16, 62, 24, 80, 44, 80); x.bezierCurveTo(60, 80, 64, 66, 62, 42); x.closePath(); fill(o.skin);
  // Beak.
  x.beginPath(); x.moveTo(55, 42); x.bezierCurveTo(76, 38, 96, 48, 90, 78); x.bezierCurveTo(84, 66, 74, 63, 58, 64); x.closePath(); fill(o.beak);
  path(x, [[57, 57], [76, 57]]); x.stroke();
  // One tired eye, most of it lid.
  x.beginPath(); x.ellipse(47, 49, 8, 7, 0, 0, 7); fill(o.eye);
  x.beginPath(); x.ellipse(49, 51, 2.6, 3, 0, 0, 7); x.fillStyle = o.line; x.fill();
  x.beginPath(); x.ellipse(47, 49, 9, 8, 0.12, Math.PI, 0); x.closePath(); fill(o.skin);
  path(x, [[36, 42], [57, 46]]); x.lineWidth = 5; x.stroke(); x.lineWidth = 3;
  path(x, [[31, 60], [37, 66]]); x.stroke(); path(x, [[34, 54], [39, 58]]); x.stroke();
  // Hat.
  x.beginPath(); x.moveTo(25, 34); x.bezierCurveTo(24, 6, 34, 4, 44, 11); x.bezierCurveTo(54, 4, 64, 8, 63, 34); x.closePath(); fill(o.hat);
  path(x, [[25, 27], [63, 27], [63, 35], [25, 35]], true); fill(o.band);
  x.beginPath(); x.moveTo(4, 26); x.bezierCurveTo(20, 46, 68, 46, 86, 24); x.bezierCurveTo(78, 44, 62, 48, 44, 48); x.bezierCurveTo(24, 48, 10, 42, 4, 26); x.closePath(); fill(o.hat);
}
export const CREST = { line: '#1a0f24', hat: '#fff3da', band: '#ffc04a', skin: '#e8808a', beak: '#ffb52e', ruff: '#ffffff', eye: '#fff6b0' };
export const COIN = { line: '#5a2c10', hat: '#ffd98a', band: '#a8641c', skin: '#e8a83c', beak: '#ffe6a0', ruff: '#ffcf6a', eye: '#5a2c10' };

/** Neon: a wide soft pass, a coloured tube, a white-hot core. */
export function tube(x: CanvasRenderingContext2D, color: number, w: number, trace: () => void) {
  x.save();
  x.strokeStyle = css(color, 0.32); x.shadowColor = css(color); x.shadowBlur = w * 3.4; x.lineWidth = w * 1.9; trace(); x.stroke();
  x.shadowBlur = 0; x.strokeStyle = css(color); x.lineWidth = w; trace(); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.82)'; x.lineWidth = w * 0.3; trace(); x.stroke();
  x.restore();
}
type Neon = (x: CanvasRenderingContext2D, frame: number) => void;
const poly = (p: Pt[], close = false) => (x: CanvasRenderingContext2D) => { path(x, p, close); };
const line = (x: CanvasRenderingContext2D, c: number, w: number, p: Pt[], close = false) => tube(x, c, w, () => poly(p, close)(x));
const arc = (x: CanvasRenderingContext2D, c: number, w: number, a: number, b: number, r: number, s = 0, e = Math.PI * 2) => tube(x, c, w, () => { x.beginPath(); x.arc(a, b, r, s, e); });
const bez = (x: CanvasRenderingContext2D, c: number, w: number, ...p: number[][]) => tube(x, c, w, () => { x.beginPath(); x.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) if (q.length === 6) x.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]); else x.lineTo(q[0], q[1]); });

/** Each picture has two frames, drawn in a 256 box. The sign flips between them. */
export const NEON: Record<string, Neon> = {
  vulture(x, f) {
    const up = f ? -34 : 0;
    // Wings: three nested sweeps a side.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const X = (v: number) => 128 + s * v; bez(x, i === 1 ? N.violet : N.crimson, 5, [X(34), 120 + i * 12], [X(60), 70 + i * 14 + up, X(92), 62 + i * 18 + up, X(118 - i * 12), 92 + i * 24 + up], [X(100 - i * 12), 118 + i * 14 + up * 0.5]); }
    // Collar, head, beak, hat.
    bez(x, N.cream, 5, [92, 168], [100, 196, 156, 196, 164, 168]);
    for (let i = 0; i < 5; i++) line(x, N.cream, 4, [[98 + i * 15, 178 + (i === 2 ? 6 : i % 4 ? 4 : 0)], [94 + i * 17, 196 + (i === 2 ? 8 : i % 4 ? 5 : 0)]]);
    bez(x, 0xff7a9a, 5, [100, 118], [92, 150, 104, 166, 124, 166], [144, 166, 148, 150, 146, 120]);
    bez(x, N.gold, 6, [142, 122], [168, 118, 184, 134, 176, 162], [168, 148, 158, 144, 142, 146]);
    line(x, N.turq, 5, [[114, 130], [134, 134]]); arc(x, N.turq, 4, 125, 134, 5, 0, Math.PI);
    bez(x, N.ivory, 6, [70, 98], [90, 122, 160, 122, 182, 96]);
    bez(x, N.ivory, 6, [98, 108], [94, 62, 112, 60, 124, 70], [138, 58, 156, 66, 152, 108]);
    line(x, N.gold, 5, [[100, 96], [151, 96]]);
    // The cigar, and its smoke.
    line(x, 0xc8743a, 6, [[158, 156], [190, 172]]); arc(x, N.crimson, 5, 193, 174, f ? 4 : 2);
    bez(x, 0xb8a8ff, 3, [196, 166], f ? [206, 150, 190, 142, 204, 124] : [188, 150, 208, 140, 196, 120]);
  },
  bronco(x, f) {
    // Up on the back legs, then down on the front ones.
    x.save(); x.translate(120, 150); x.rotate(f ? 0.42 : -0.42); x.translate(-120, -150);
    // Arched neck and a long face, tucked in.
    bez(x, 0xff8a3a, 7, [150, 128], [152, 100, 164, 78, 184, 72], [194, 70, 200, 78, 204, 90], [210, 104, 214, 116, 208, 122], [200, 124, 196, 110, 186, 108], [178, 114, 178, 130, 182, 142]);
    bez(x, 0xff8a3a, 7, [150, 128], [124, 140, 104, 118, 78, 122], [52, 126, 48, 152, 62, 166]);
    bez(x, 0xff8a3a, 7, [182, 142], [178, 160, 160, 166, 144, 166], [120, 168, 104, 160, 88, 166]);
    line(x, 0xff8a3a, 5, [[184, 72], [186, 58], [194, 72]]);
    for (const p of f ? [[[176, 154], [198, 176], [196, 204]], [[164, 162], [182, 186], [176, 212]], [[84, 164], [54, 172], [30, 152]], [[64, 158], [38, 158], [18, 134]]] : [[[176, 154], [204, 150], [202, 174]], [[164, 162], [192, 168], [186, 190]], [[84, 164], [92, 190], [72, 212]], [[64, 162], [66, 188], [44, 206]]]) line(x, 0xff8a3a, 6, p as Pt[]);
    bez(x, N.gold, 5, [58, 130], f ? [36, 116, 40, 92, 18, 88] : [34, 128, 34, 156, 12, 158]); bez(x, N.gold, 4, [62, 126], f ? [48, 108, 50, 90, 34, 78] : [42, 118, 30, 136, 14, 140]);
    for (const [a, b] of [[176, 76], [164, 88], [156, 102], [150, 116]]) bez(x, N.gold, 4, [a, b], [a - 14, b - 8, a - 18, b + 6, a - 28, b + (f ? -10 : 8)]);
    // The rider: leaning against it, hat arm thrown right back.
    line(x, N.turq, 7, [[116, 126], [f ? 96 : 122, 88]]); line(x, N.turq, 6, [[f ? 97 : 122, 92], [f ? 122 : 142, 104], [150, 112]]);
    line(x, N.turq, 6, [[f ? 96 : 122, 90], [f ? 70 : 98, 74], [f ? 62 : 84, 44]]); line(x, N.turq, 6, [[116, 126], [136, 144], [126, 170], [138, 172]]);
    const hx = f ? 94 : 122, hy = 74; arc(x, N.cream, 5, hx, hy, 9);
    const wx = f ? 60 : 82, wy = 36; bez(x, N.cream, 6, [wx - 20, wy - 2], [wx - 8, wy + 8, wx + 10, wy + 6, wx + 22, wy - 6]); bez(x, N.cream, 5, [wx - 9, wy], [wx - 10, wy - 18, wx + 10, wy - 20, wx + 11, wy - 2]);
    x.restore();
  },
  revolver(x, f) {
    line(x, N.turq, 7, [[92, 96], [220, 96], [220, 116], [150, 116], [150, 134], [92, 134]]);
    line(x, N.turq, 6, [[214, 96], [214, 88]]);
    bez(x, N.turq, 7, [92, 96], [70, 84], [80, 104], [50, 176, 44, 190, 52, 204], [74, 210], [86, 204, 84, 170, 104, 136]);
    bez(x, N.gold, 5, [104, 136], [104, 166, 136, 166, 136, 136]); line(x, N.gold, 5, [[118, 138], [114, 154]]);
    for (const y of [104, 115, 126]) line(x, N.violet, 5, [[100, y], [138, y]]);
    if (f) for (const [a, b] of [[250, 84], [254, 106], [248, 128]]) line(x, N.crimson, 6, [[230, 106], [a, b]]);
    else arc(x, 0x8a8ab0, 4, 236, 92, 6);
  },
  boot(x, f) {
    bez(x, N.crimson, 7, [84, 40], [100, 52, 124, 52, 142, 38], [136, 110, 140, 140, 168, 152], [204, 160, 222, 170, 220, 188], [84, 190], [96, 140, 92, 90, 84, 40]);
    line(x, N.gold, 6, [[86, 200], [220, 200]]); line(x, N.gold, 6, [[88, 200], [90, 214], [112, 214], [116, 201]]);
    bez(x, N.violet, 4, [100, 70], [112, 100, 118, 80, 128, 66]); bez(x, N.violet, 4, [104, 100], [114, 124, 122, 110, 130, 96]);
    x.save(); x.translate(62, 178); x.rotate(f ? 0.39 : 0); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; line(x, N.turq, 4, [[Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 18, Math.sin(a) * 18]]); } x.restore();
    line(x, N.turq, 5, [[72, 176], [90, 168]]);
  },
  horseshoe(x, f) {
    const c = f ? N.turq : N.blue;
    bez(x, c, 9, [78, 206], [20, 130, 60, 40, 128, 40], [196, 40, 236, 130, 178, 206]); bez(x, c, 7, [104, 192], [66, 130, 84, 74, 128, 74], [172, 74, 190, 130, 152, 192]);
    line(x, c, 7, [[78, 206], [104, 192]]); line(x, c, 7, [[178, 206], [152, 192]]);
    for (let i = 0; i < 7; i++) if ((i + f) % 2) { const a = Math.PI * (0.86 + i * 0.213); arc(x, N.gold, 6, 128 + Math.cos(a) * 66, 122 + Math.sin(a) * 66, 3); }
  },
  cards(x, f) {
    const suit = [(c: number) => { bez(x, c, 5, [0, 20], [-30, 0, -18, -24, 0, -8], [18, -24, 30, 0, 0, 20]); }, (c: number) => { line(x, c, 5, [[0, -22], [16, 0], [0, 22], [-16, 0]], true); }, (c: number) => { bez(x, c, 5, [0, -22], [-30, 0, -18, 20, 0, 8], [18, 20, 30, 0, 0, -22]); line(x, c, 5, [[0, 8], [0, 22]]); }];
    [-0.42, 0, 0.42].forEach((r, i) => {
      x.save(); x.translate(128, 220); x.rotate(r * (f ? 1.15 : 0.85)); x.translate(0, -112);
      x.fillStyle = '#120a2a'; x.fillRect(-38, -54, 76, 108); line(x, [N.crimson, N.cream, N.turq][i], 6, [[-38, -54], [38, -54], [38, 54], [-38, 54]], true); suit[i]([N.crimson, N.gold, N.turq][i]); x.restore();
    });
  },
  slots(x, f) {
    line(x, N.gold, 8, [[34, 74], [212, 74], [212, 178], [34, 178]], true); for (const a of [94, 152]) line(x, N.violet, 5, [[a, 80], [a, 172]]);
    for (const [i, a] of [64, 123, 182].entries()) if (f || i < 2) line(x, N.crimson, 8, [[a - 17, 102], [a + 15, 102], [a - 5, 154]]);
    line(x, N.turq, 6, [[214, 140], [234, 134], [234, f ? 128 : 84]]); arc(x, N.crimson, 7, 234, f ? 118 : 72, 8);
    for (let i = 0; i < 9; i++) if ((i + f) % 2) arc(x, N.cream, 5, 42 + i * 20.5, 56, 2);
    for (let i = 0; i < 9; i++) if ((i + f) % 2 === 0) arc(x, N.cream, 5, 42 + i * 20.5, 196, 2);
  },
  martini(x, f) {
    line(x, N.turq, 7, [[56, 60], [200, 60], [128, 142]], true); line(x, N.turq, 7, [[128, 142], [128, 206]]); line(x, N.turq, 7, [[92, 210], [164, 210]]);
    line(x, N.crimson, 5, [[78, 84], [178, 84]]); line(x, N.gold, 5, [[110, 100], [174, 34]]); arc(x, 0x7aff7a, 6, 132, 78, 11);
    for (const [a, b] of f ? [[96, 40], [120, 24], [150, 44]] : [[104, 26], [128, 42], [90, 46]]) arc(x, N.violet, 4, a, b, 4);
  },
};
/** Both frames side by side. */
export const neon = (name: string, size = 256) => canvas(size * 2, size, (x) => { x.scale(size / 256, size / 256); for (const f of [0, 1]) { x.save(); x.beginPath(); x.rect(f * 256, 0, 256, 256); x.clip(); x.translate(f * 256, 0); NEON[name](x, f); x.restore(); } });

/** Four playing cards in a strip, faces about as wide as they are tall. The king is who you'd think. */
export const cards = () => canvas(1024, 256, (x) => {
  const pip = (s: number, a: number, b: number, k: number) => {
    x.save(); x.translate(a, b); x.scale(k, k); x.fillStyle = s < 2 ? '#d2203f' : '#231a3c'; x.beginPath();
    if (s === 0) { x.moveTo(0, 16); x.bezierCurveTo(-28, -4, -14, -22, 0, -8); x.bezierCurveTo(14, -22, 28, -4, 0, 16); }
    else if (s === 1) { x.moveTo(0, -18); x.lineTo(13, 0); x.lineTo(0, 18); x.lineTo(-13, 0); }
    else if (s === 2) { x.moveTo(0, -18); x.bezierCurveTo(-28, 2, -14, 16, -2, 6); x.lineTo(-7, 18); x.lineTo(7, 18); x.lineTo(2, 6); x.bezierCurveTo(14, 16, 28, 2, 0, -18); }
    else { for (const [u, v] of [[0, -9], [-9, 3], [9, 3]]) { x.moveTo(u + 8, v); x.arc(u, v, 8, 0, 7); } x.moveTo(-6, 18); x.lineTo(6, 18); x.lineTo(1, 0); x.lineTo(-1, 0); }
    x.fill(); x.restore();
  };
  const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
  (['A', 'K', '7', 'J'] as const).forEach((r, i) => {
    x.save(); x.translate(i * 256, 0);
    x.fillStyle = '#e9dcc4'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#c9a35a'; x.lineWidth = 5; x.strokeRect(14, 14, 228, 228);
    x.fillStyle = i === 0 || i === 2 ? '#d2203f' : '#231a3c'; x.font = `700 58px ${F}`; x.textAlign = 'center';
    const s = [0, 2, 1, 3][i];
    for (const k of [0, 1]) { x.save(); if (k) { x.translate(256, 256); x.rotate(Math.PI); } x.fillText(r, 42, 72); pip(s, 42, 96, 0.9); x.restore(); }
    if (r === 'A') pip(s, 128, 128, 4.2);
    else if (r === '7') for (const [a, b] of [[94, 60], [162, 60], [128, 92], [94, 128], [162, 128], [94, 196], [162, 196]]) pip(s, a, b, 1.35);
    else { x.save(); x.translate(66, 58); x.scale(1.32, 1.32); if (r === 'J') { x.translate(94, 0); x.scale(-1, 1); } crest(x, r === 'K' ? CREST : { ...CREST, hat: '#24b8aa', ruff: '#e9c25a' }); x.restore(); }
    x.restore();
  });
});
export const emblem = (rim: string, back: string, ink = COIN) => canvas(256, 256, (x) => {
  x.fillStyle = rim; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.fillStyle = back; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.fill();
  x.strokeStyle = rim; x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 98, 0, 7); x.stroke();
  x.translate(50, 44); x.scale(1.62, 1.62); crest(x, ink);
});
/** Sun-bleached, printed by the thousand. */
export const billboard = (kind: number) => canvas(256, 160, (x) => {
  const g = x.createLinearGradient(0, 0, 256, 160); g.addColorStop(0, ['#c8472f', '#1f6f86', '#7a3a78'][kind]); g.addColorStop(1, ['#e8a23c', '#58b8a0', '#d85a5a'][kind]); x.fillStyle = g; x.fillRect(0, 0, 256, 160);
  x.save(); x.globalAlpha = 0.25; x.fillStyle = '#ffe9c4'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(90, 90); x.arc(90, 90, 240, (i * Math.PI) / 6, (i * Math.PI) / 6 + 0.26); x.fill(); } x.restore();
  x.save(); x.translate(8, 6); x.scale(1.5, 1.5); crest(x, CREST); x.restore();
  if (kind === 0) for (let i = 0; i < 4; i++) { x.fillStyle = ['#f3e2bf', '#2a1838', '#d2203f', '#f3e2bf'][i]; x.beginPath(); x.ellipse(204, 126 - i * 15, 34, 13, 0, 0, 7); x.fill(); x.strokeStyle = '#2a1838'; x.lineWidth = 3; x.stroke(); }
  if (kind === 1) for (let i = 0; i < 3; i++) { x.save(); x.translate(200, 96); x.rotate(-0.4 + i * 0.4); x.fillStyle = '#bfe0a0'; x.fillRect(-19, -46, 38, 74); x.strokeStyle = '#22543c'; x.lineWidth = 3; x.strokeRect(-19, -46, 38, 74); x.beginPath(); x.arc(0, -10, 11, 0, 7); x.stroke(); x.restore(); }
  if (kind === 2) { x.fillStyle = '#ffd98a'; for (const [a, b] of [[184, 44], [214, 78], [186, 112]]) { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 21, q = (i * Math.PI) / 5; x.lineTo(a + Math.sin(q) * r, b - Math.cos(q) * r); } x.fill(); } }
  // Peeling and stains.
  x.fillStyle = 'rgba(30,14,40,.34)'; for (let i = 0; i < 40; i++) x.fillRect((i * 97) % 256, (i * 53) % 160, 3 + (i % 5) * 3, 2 + (i % 3) * 2);
  x.fillStyle = 'rgba(255,240,210,.22)'; for (let i = 0; i < 7; i++) x.fillRect(i * 38, 0, 2, 160);
});
export const bill = () => canvas(64, 32, (x) => { x.fillStyle = '#9fcf94'; x.fillRect(0, 0, 64, 32); x.strokeStyle = '#2c6b46'; x.lineWidth = 2.5; x.strokeRect(3, 3, 58, 26); x.beginPath(); x.arc(32, 16, 9, 0, 7); x.stroke(); x.fillStyle = '#2c6b46'; x.fillRect(28, 11, 8, 5); x.fillRect(25, 15, 15, 2.5); });

/** Join the plain meshes under each group that share a material, so a figure made of a hundred bits isn't a hundred draws.
 *  Whole: flatten everything below, for things that never move. Otherwise only within each joint, leaving `keep` alone. */
export function fuse(root: THREE.Object3D, whole = false, keep: THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const joints: THREE.Object3D[] = [];
  if (whole) joints.push(root); else root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) joints.push(o); });
  for (const j of joints) {
    const back = j.matrixWorld.clone().invert(), lots = new Map<string, THREE.Mesh[]>();
    const take = (o: THREE.Object3D) => {
      for (const c of o.children) {
        const m = c as THREE.Mesh, plain = m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material);
        if (!c.visible || keep.includes(c)) continue;
        if (plain && !c.children.length) { const k = `${(m.material as THREE.Material).uuid}${m.castShadow}`; lots.set(k, [...(lots.get(k) ?? []), m]); }
        else if (whole) take(c);
      }
    };
    take(j);
    for (const lot of lots.values()) {
      if (lot.length < 2) continue;
      const mapped = lot.every((m) => m.geometry.getAttribute('uv'));
      const g = mergeGeometries(lot.map((m) => {
        const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), at = back.clone().multiply(m.matrixWorld);
        for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal' && (n !== 'uv' || !mapped)) q.deleteAttribute(n);
        q.applyMatrix4(at);
        if (at.determinant() < 0) for (const a of Object.values(q.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(i, c); a.setComponent(i, c, a.getComponent(i + 1, c)); a.setComponent(i + 1, c, t); }
        return q;
      }));
      if (!g) continue;
      const one = new THREE.Mesh(g, lot[0].material); one.castShadow = lot[0].castShadow; one.receiveShadow = lot[0].receiveShadow;
      lot.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); j.add(one);
    }
  }
}

/** Goes further than `fuse`: under each group, plain painted parts of different colours become one, with the colour kept on
 *  its corners. Only for figures whose paint never changes and whose parts only move by the group. */
export function weld(root: THREE.Object3D, keep: THREE.Object3D[] = []) {
  fuse(root, false, keep);
  const joints: THREE.Object3D[] = []; root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) joints.push(o); });
  for (const j of joints) {
    const lots = new Map<string, THREE.Mesh[]>();
    for (const c of j.children) {
      const m = c as THREE.Mesh, k = m.material as THREE.MeshToonMaterial;
      if (!m.isMesh || !c.visible || keep.includes(c) || c.children.length || (c as unknown as THREE.InstancedMesh).isInstancedMesh || !k.isMeshToonMaterial || k.map || k.transparent || k.vertexColors || k.side !== THREE.FrontSide || Object.hasOwn(k, 'onBeforeCompile')) continue;
      const key = `${k.emissive.getHex() && k.emissiveIntensity ? `${k.emissive.getHex()},${k.emissiveIntensity}` : ''}${m.castShadow}${m.receiveShadow}`; lots.set(key, [...(lots.get(key) ?? []), m]);
    }
    for (const lot of lots.values()) {
      if (lot.length < 2) continue;
      const g = mergeGeometries(lot.map((m) => {
        const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), n = q.getAttribute('position').count, c = (m.material as THREE.MeshToonMaterial).color, a = new Float32Array(n * 3);
        for (const x of Object.keys(q.attributes)) if (x !== 'position' && x !== 'normal') q.deleteAttribute(x);
        for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); m.updateMatrix(); return q.applyMatrix4(m.matrix);
      }));
      if (!g) continue;
      const k = (lot[0].material as THREE.MeshToonMaterial).clone(); k.color.set(0xffffff); k.vertexColors = true;
      const one = new THREE.Mesh(g, k); one.castShadow = lot[0].castShadow; one.receiveShadow = lot[0].receiveShadow; lot.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); j.add(one);
    }
  }
}

/** Someone in there, holding cards or a grudge. */
export const shopWindow = (kind: number) => canvas(128, 96, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, '#ffd98c'); g.addColorStop(1, '#e8762c'); x.fillStyle = g; x.fillRect(0, 0, 128, 96);
  x.fillStyle = '#3a1430';
  for (const [a, h, w] of [[[34, 40, 1], [92, 46, 0.9]], [[62, 34, 1.15]], [[26, 48, 0.8], [66, 40, 1], [106, 50, 0.8]]][kind]) {
    x.beginPath(); x.ellipse(a, h + 14, 9 * w, 11 * w, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(a, h + 6, 20 * w, 4 * w, -0.08, 0, 7); x.fill(); x.fillRect(a - 9 * w, h - 9, 18 * w, 15); x.beginPath(); x.ellipse(a, 98, 24 * w, 34 * w, 0, Math.PI, 0); x.fill();
  }
  if (kind === 1) { x.fillStyle = '#5a1c3c'; for (let y = 2; y < 40; y += 7) x.fillRect(0, y, 128, 4); }
  x.fillStyle = '#4a2418'; x.fillRect(61, 0, 6, 96); x.fillRect(0, 44, 128, 5); x.lineWidth = 10; x.strokeStyle = '#4a2418'; x.strokeRect(0, 0, 128, 96);
});
/** The face of a one-armed bandit, his bandits. */
export const bandit = (kind: number) => canvas(64, 128, (x) => {
  x.fillStyle = ['#c02244', '#1f7f86', '#7a3a98', '#d88a24'][kind]; x.fillRect(0, 0, 64, 128);
  x.fillStyle = '#ffd884'; x.beginPath(); x.arc(32, 30, 26, Math.PI, 0); x.lineTo(58, 36); x.lineTo(6, 36); x.fill(); x.save(); x.translate(11, 4); x.scale(0.4, 0.36); crest(x, CREST); x.restore();
  x.fillStyle = '#2a1434'; x.fillRect(5, 44, 54, 28); for (let i = 0; i < 3; i++) { x.fillStyle = '#fff4dc'; x.fillRect(8 + i * 17, 47, 14, 22); x.strokeStyle = '#e02848'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(10 + i * 17, 52); x.lineTo(20 + i * 17, 52); x.lineTo(14 + i * 17, 65); x.stroke(); }
  for (let i = 0; i < 5; i++) { x.fillStyle = ['#ff5a5a', '#ffd23c', '#5ae0c8'][i % 3]; x.beginPath(); x.arc(10 + i * 11, 81, 3.6, 0, 7); x.fill(); }
  x.fillStyle = '#2a1434'; x.fillRect(12, 100, 40, 16); x.fillStyle = '#ffc93c'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(17 + i * 6, 112 - (i % 2) * 3, 4, 0, 7); x.fill(); }
});

/** Let anything of `root`'s that comes within `near` metres of the lens dissolve instead of filling the screen. */
export function thin(root: THREE.Object3D, near: { value: number }) {
  const done = new Set<THREE.Material>();
  root.traverse((o) => { const m = (o as THREE.Mesh).material; for (const q of Array.isArray(m) ? m : m ? [m] : []) {
    if (done.has(q)) continue; done.add(q);
    const was = q.onBeforeCompile;
    q.onBeforeCompile = (s, r) => { was.call(q, s, r); s.uniforms.uNear = near; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uNear;\nvoid main() {\nif (1. / gl_FragCoord.w < uNear * (.55 + .45 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))))) discard;'); };
    q.customProgramCacheKey = () => 'near';
  } });
}

/** A tube that changes thickness along its length. Beaks, arms, necks. */
export function taper(pts: [number, number, number][], radii: number[], sides = 9, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), n = 14, g = new THREE.TubeGeometry(c, n, 1, sides, false), p = g.getAttribute('position');
  for (let i = 0; i <= n; i++) {
    const m = c.getPointAt(i / n), k = (i / n) * (radii.length - 1), a = Math.floor(Math.min(k, radii.length - 2)), r = radii[a] + (radii[a + 1] - radii[a]) * (k - a);
    for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; p.setXYZ(q, m.x + (p.getX(q) - m.x) * r * flat, m.y + (p.getY(q) - m.y) * r, m.z + (p.getZ(q) - m.z) * r); }
  }
  g.computeVertexNormals();
  return g;
}

/** Colour as the shader wants it. */
export const glsl = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/**
 * Two touches every toon surface gets, paid for once per pixel: the haze takes the sun's colour when you look towards
 * it, and small models catch a thin edge of light on the side the sun is on. Floors and walls have their own paint.
 */
THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader
  .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0 && !defined( PAINTED )
    { vec3 eye = normalize(vViewPosition); float up = dot(normal, viewMatrix[1].xyz), edge = 1. - abs(dot(normal, eye)); outgoingLight += diffuseColor.rgb * directionalLights[0].color * step(.72, edge) * smoothstep(-.1, .35, dot(normal, directionalLights[0].direction)) * (1. - smoothstep(.6, .9, up)) * .16; }
  #endif
  #include <opaque_fragment>`)
  .replace('#include <fog_fragment>', `#if defined( USE_FOG ) && NUM_DIR_LIGHTS > 0
    { float haze = smoothstep(fogNear, fogFar, vFogDepth), sun = max(0., dot(normalize(-vViewPosition), directionalLights[0].direction)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + directionalLights[0].color * vec3(.09, .055, .025) * sun * sun, haze); }
  #else
    #include <fog_fragment>
  #endif`);

let blots: THREE.Material | null = null;
/** The dark under something that stands on the ground: solid beneath it, fading out a little way past its edges. */
export function blot(w: number, d: number, y = 0.025) {
  if (!blots) {
    const N = 64, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const x = Math.abs((i % N) + 0.5 - N / 2) / (N / 2), z = Math.abs(Math.floor(i / N) + 0.5 - N / 2) / (N / 2), k = Math.min(1, Math.hypot(Math.max(0, x - 0.62), Math.max(0, z - 0.62)) / 0.37); px.set([255, 255, 255, 255 * (1 - k) ** 1.6], i * 4); }
    const map = new THREE.DataTexture(px, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    blots = new THREE.MeshBasicMaterial({ color: 0x2a1430, map, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w / 0.72, d / 0.72).rotateX(-Math.PI / 2), blots); o.position.y = y; o.renderOrder = -2; return o;
}

/** Marks a material that does its own edges. */
export const flag = (m: THREE.Material) => { (m as THREE.ShaderMaterial).defines = { ...(m as THREE.ShaderMaterial).defines, PAINTED: '' }; };

/** Noise and line helpers every painted surface shares. */
/** The dice below, thrown once (in single precision, like the graphics card would) and kept. The graphics card blends between neighbours by itself, so what took four rolls and a
 *  mix for every pixel is one look. The second channel is the same roll 37 along, which `crack` wants. */
const DICE = (() => {
  const N = 256, f = Math.fround, at = (x: number, y: number) => { const v = f(f(Math.sin(f(f(((x + 128) % N - 128) * f(127.1)) + f(((y + 128) % N - 128) * f(311.7))))) * f(43758.5453)); return v - Math.floor(v); }, a = new Uint16Array(N * N * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { a[(y * N + x) * 2] = THREE.DataUtils.toHalfFloat(at(x, y)); a[(y * N + x) * 2 + 1] = THREE.DataUtils.toHalfFloat(at(x + 37, y + 37)); }
  const t = new THREE.DataTexture(a, N, N, THREE.RGFormat, THREE.HalfFloatType, THREE.UVMapping, THREE.RepeatWrapping, THREE.RepeatWrapping, THREE.LinearFilter, THREE.LinearFilter); t.needsUpdate = true; return t;
})();
export const diceTex = { value: DICE };
export const BRUSHES = `
  uniform highp sampler2D uDice;
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Blocky brushwork that melts away before it can shimmer.
  float grain(vec2 p, float n) { vec2 q = p * n; return mix(texelFetch(uDice, ivec2(floor(q)) & 255, 0).r - .5, 0., smoothstep(.35, 1.1, max(fwidth(q.x), fwidth(q.y)))); }
  float brush(vec2 p) { return grain(p, 1.3) * .5 + grain(p, 5.) * .5; }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(uDice, (i + f + .5) / 256., 0.).r; }
  float stripe(float x, float w) { float f = fwidth(x) + 1e-4, d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f, d)) * (1. - smoothstep(.3, .9, f)); }
  float ring(float r, float at, float w) { float f = fwidth(r) + 1e-4; return 1. - smoothstep(w, w + f, abs(r - at)); }
  // Mud when it dries: how close to the edge of a tile, 0 on the crack.
  float crack(vec2 p) {
    vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = g + texelFetch(uDice, ivec2(i + g) & 255, 0).rg * .8 + .1 - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return sqrt(b) - sqrt(a);
  }`;
/** Which way is out from the middle of a block. It only depends on where a corner is, so faces that share one stay joined. */
export const PROUD = 'vec3 proud(vec3 p, vec4 b, vec4 e) { return clamp((p - vec3(b.x, b.y - e.y * .5, b.z)) * 100., -1., 1.); }';
/** A cel material whose colour is worked out from the paint on each block. `body` sets `base`, and may add to `glow`. */
/** Where the player is, so that nothing painted can stand between them and the lens. */
export const who = { value: new THREE.Vector3(0, -999, 0) };
/** Loose scenery gets out of the way too: between the lens and the player, or right up against the glass. */
export function parting(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
    if (!m?.isMeshToonMaterial || Object.hasOwn(m, 'onBeforeCompile') || (o as THREE.InstancedMesh).isInstancedMesh) return;
    m.onBeforeCompile = (s) => {
      s.uniforms.uWho = who;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 uWho;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 eye = uWho - cameraPosition, at = vAt - cameraPosition; float l = length(eye), k = dot(at, eye) / (l * l), n = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); if (l < 40. && (length(at) < 1.6 + n * .9 || (k > 0. && k * l < l - 1.3 && length(at - eye * k) / k / max(l, 5.) * 8. < 1.4 + .6 * n))) discard; }`);
    };
    m.customProgramCacheKey = () => 'parting';
  });
}
export function painted(key: string, uniforms: Record<string, THREE.IUniform>, common: string, body: string, lift = '0.') {
  const m = cel(0xffffff); flag(m);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uWho: who, uDice: diceTex });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 box, ext; varying vec3 vP, vN, vW; varying vec4 vBox, vExt; varying mat3 vTurn;\n' + PROUD)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = position; vN = normal; vBox = box; vExt = ext; vW = (modelMatrix * vec4(position, 1.)).xyz; vTurn = mat3(modelMatrix);\n{ float up = ${lift}; if (up > 0.) transformed += proud(position, box, ext) * up; }`)
      // Sides sit a hair behind the tops they meet, or joins between floors show as dotted lines.
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(normal.y) < .3) gl_Position.z += min(5e-4 * max(gl_Position.w, .5), .06 / max(gl_Position.w, .5));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uWho; varying vec3 vP, vN, vW; varying vec4 vBox, vExt; varying mat3 vTurn;\n${BRUSHES}\n${common}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 eye = uWho - cameraPosition, at = vW - cameraPosition; float l = length(eye), k = dot(at, eye) / (l * l); // Never the ground they're standing on.
          float up = vW.y - uWho.y + .9; if (k > 0. && k * l < l - 1.3 && l < 40. && (up > (vN.y > .5 ? 1.2 : .3) || cameraPosition.y < vW.y - .2)) { float away = length(at - eye * k) / k / max(l, 5.) * 8.; if (away < 1.4 + .6 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))))) discard; } }
        vec3 gn = normalize(vN), base = vec3(1.), glow = vec3(0.), rel = vP - vBox.xyz;
        float skin = floor(vExt.w + .5), id = floor(vExt.z + .5), r = length(rel.xz), ang = atan(rel.x, rel.z);
        bool top = gn.y > .64;
        float along = gn.z * vP.x - gn.x * vP.z;
        // Where on this face: across from the middle, up from the foot. And how far in from the edge of the top.
        vec2 q = vec2(dot(rel.xz, vec2(gn.z, -gn.x)), rel.y + vExt.y); float hw = abs(gn.z) * vBox.w + abs(gn.x) * vExt.x, rim = min(vBox.w - abs(rel.x), vExt.x - abs(rel.z));
        // The sun, for shade that changes colour as well as brightness.
        float lit = smoothstep(.08, .16, dot(normalize(vTurn * gn), vec3(.343, .839, .42)));
        ${body}
        diffuseColor.rgb = base;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  m.customProgramCacheKey = () => key;
  return m;
}
/** Repeatable dice. */
export { dice } from '../sim/hubs/crag';
