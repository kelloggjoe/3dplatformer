type X = CanvasRenderingContext2D;
/**
 * Six patches for six New York clubs, three for the hat and three for the poncho, each in a 100 x 100 box.
 * Drawn from scratch in each club's colours and spirit: the drifter's own needlework, not anybody's trademark.
 */
export const TEAMS = ['Bronx baseball patch', 'Queens baseball patch', 'Garden basketball patch', 'Broadway hockey patch', 'Big Blue football patch', 'Gang Green football patch'];
/** What's on the hat, hub by hub: three clubs, and one from a lot further out. */
export const HATS = [...TEAMS.slice(0, 3), 'Rattlesnake patch'];
const TAU = Math.PI * 2, FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';

/** Slab letters with an outline all round, `w` wide however the font comes out. */
function word(x: X, text: string, cx: number, cy: number, size: number, w: number, fill: string, edge = '', thick = 5) {
  x.save(); x.font = `700 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(cx, cy); x.scale(w / x.measureText(text).width, 1); x.lineJoin = 'round';
  if (edge) { x.strokeStyle = edge; x.lineWidth = thick; x.strokeText(text, 0, 0); }
  x.fillStyle = fill; x.fillText(text, 0, 0); x.restore();
}
/** Letters following the rim. */
function arc(x: X, text: string, r: number, mid: number, step: number, size: number, fill: string, under = false) {
  x.save(); x.font = `700 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fill;
  [...text].forEach((c, i) => { const a = mid + (i - (text.length - 1) / 2) * step * (under ? -1 : 1); x.save(); x.translate(50 + Math.sin(a) * r, 50 - Math.cos(a) * r); x.rotate(under ? a + Math.PI : a); x.fillText(c, 0, 0); x.restore(); });
  x.restore();
}
const disc = (x: X, r: number, fill: string, cx = 50, cy = 50) => { x.fillStyle = fill; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const poly = (x: X, fill: string, ...p: number[]) => { x.fillStyle = fill; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
function seams(x: X, cx: number, cy: number, r: number, colour: string, w = 1.8) {
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip(); x.strokeStyle = colour; x.lineWidth = w;
  for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * r * 1.35, cy, r * 0.95, 0, TAU); x.stroke(); for (let k = -4; k <= 4; k++) { const a = (s > 0 ? Math.PI : 0) + k * 0.2, c = Math.cos(a), n = Math.sin(a), q = r * 0.95; x.beginPath(); x.moveTo(cx + s * r * 1.35 + c * (q - r * 0.09), cy + n * (q - r * 0.09)); x.lineTo(cx + s * r * 1.35 + c * (q + r * 0.11), cy + n * (q + r * 0.11)); x.stroke(); } }
  x.restore();
}
function football(x: X, cx: number, cy: number, l: number, h: number, tilt: number, fill: string, lace: string) {
  x.save(); x.translate(cx, cy); x.rotate(tilt); x.fillStyle = fill; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -h * 2, l, 0); x.quadraticCurveTo(0, h * 2, -l, 0); x.fill();
  x.strokeStyle = lace; x.lineWidth = 2.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(-l * 0.36, 0); x.lineTo(l * 0.36, 0); for (let k = -2; k <= 2; k++) { x.moveTo(k * l * 0.15, -h * 0.3); x.lineTo(k * l * 0.15, h * 0.3); } x.stroke(); x.restore();
}

const DRAW: ((x: X) => void)[] = [
  // Navy and white, pinstripes, a ball and a bat.
  (x) => {
    disc(x, 49, '#0f2347'); disc(x, 44, '#f6f4ee'); x.save(); x.beginPath(); x.arc(50, 50, 44, 0, TAU); x.clip(); x.fillStyle = '#0f2347'; for (let i = 8; i < 96; i += 7) x.fillRect(i, 0, 1.3, 100); x.restore();
    x.save(); x.translate(50, 77); x.rotate(-0.06); x.fillStyle = '#f6f4ee'; x.beginPath(); x.roundRect(-34, -7.5, 68, 15, 7); x.fill(); x.fillStyle = '#c4202f'; x.beginPath(); x.moveTo(-27, -1.8); x.lineTo(2, -4.8); x.lineTo(24, -5); x.quadraticCurveTo(30, -4.6, 30, 0); x.quadraticCurveTo(30, 4.6, 24, 5); x.lineTo(2, 4.8); x.lineTo(-27, 1.8); x.fill(); x.beginPath(); x.roundRect(-30, -3.6, 4, 7.2, 1.6); x.fill(); x.restore();
    word(x, 'NY', 50, 44, 54, 56, '#0f2347', '#f6f4ee', 9);
  },
  // Blue and orange: the skyline and the bridge, on a baseball.
  (x) => {
    disc(x, 49, '#f26a21'); disc(x, 45, '#0b3f94'); disc(x, 33, '#f6f4ee', 50, 47); seams(x, 50, 47, 33, '#f26a21');
    x.save(); x.beginPath(); x.arc(50, 47, 33, 0, TAU); x.clip(); x.fillStyle = '#0b3f94';
    for (const [a, w, h] of [[24, 6, 14], [31, 7, 24], [39, 5, 18], [45, 8, 34], [54, 6, 22], [61, 6, 28], [68, 8, 16]]) x.fillRect(a, 62 - h, w, h + 2); poly(x, '#0b3f94', 47, 29, 49, 18, 51, 29); x.fillRect(16, 61, 68, 5);
    x.fillStyle = '#f6f4ee'; x.fillRect(16, 66, 68, 2); x.fillStyle = '#f26a21'; x.fillRect(16, 68, 68, 14); x.strokeStyle = '#0b3f94'; x.lineWidth = 1.8; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(50 + s * 14, 58); x.lineTo(50 + s * 14, 80); } x.moveTo(36, 60); x.quadraticCurveTo(50, 78, 64, 60); x.moveTo(12, 74); x.lineTo(88, 74); x.stroke(); x.restore();
    arc(x, 'QUEENS', 39.4, Math.PI, 0.23, 12, '#f26a21', true);
  },
  // Blue, orange and silver: a ball dropping through a wedge.
  (x) => {
    disc(x, 49, '#c5ccd3'); disc(x, 45, '#0b5fb0'); poly(x, '#c5ccd3', 6, 32, 94, 32, 50, 97); poly(x, '#0a2f66', 11, 35, 89, 35, 50, 92);
    disc(x, 20, '#f58426', 50, 60); x.save(); x.beginPath(); x.arc(50, 60, 20, 0, TAU); x.clip(); x.strokeStyle = '#5a2608'; x.lineWidth = 2; x.beginPath(); x.moveTo(50, 40); x.lineTo(50, 80); x.moveTo(30, 60); x.lineTo(70, 60); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.arc(50 + s * 25, 60, 17, 0, TAU); x.stroke(); } x.restore();
    word(x, 'NEW YORK', 50, 30, 25, 74, '#f58426', '#f6f4ee', 5);
  },
  // Red, white and blue: a shield with its name on the bias.
  (x) => {
    const shield = (k: number, fill: string) => { x.fillStyle = fill; x.beginPath(); x.moveTo(50 - 44 * k, 50 - 40 * k); x.quadraticCurveTo(50 - 22 * k, 50 - 34 * k, 50, 50 - 47 * k); x.quadraticCurveTo(50 + 22 * k, 50 - 34 * k, 50 + 44 * k, 50 - 40 * k); x.bezierCurveTo(50 + 48 * k, 50 + 10 * k, 50 + 30 * k, 50 + 36 * k, 50, 50 + 48 * k); x.bezierCurveTo(50 - 30 * k, 50 + 36 * k, 50 - 48 * k, 50 + 10 * k, 50 - 44 * k, 50 - 40 * k); x.fill(); };
    shield(1, '#f6f4ee'); shield(0.92, '#0a3a9c'); word(x, 'NEW YORK', 50, 24, 17, 56, '#f6f4ee');
    x.save(); x.globalCompositeOperation = 'source-atop'; x.translate(50, 53); x.rotate(0.52); x.fillStyle = '#f6f4ee'; x.fillRect(-47, -11, 94, 22); word(x, 'BROADWAY', 0, 1, 20, 70, '#c8202c'); x.restore();
    x.strokeStyle = '#f6f4ee'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(22, 52); x.lineTo(34, 72); x.lineTo(42, 72); x.stroke(); disc(x, 3, '#f6f4ee', 47, 71);
  },
  // Royal blue, a stripe of red.
  (x) => {
    x.fillStyle = '#f6f4ee'; x.beginPath(); x.roundRect(4, 4, 92, 92, 14); x.fill(); x.fillStyle = '#12369a'; x.beginPath(); x.roundRect(8, 8, 84, 84, 11); x.fill();
    x.fillStyle = '#c8202c'; x.fillRect(8, 71, 84, 9); x.fillStyle = '#f6f4ee'; x.fillRect(8, 69, 84, 2.4); x.fillRect(8, 79.6, 84, 2.4);
    word(x, 'ny', 50, 33, 62, 58, '#f6f4ee', '#c8202c', 6); football(x, 50, 75.5, 17, 9, 0, '#8a4a24', '#f6f4ee');
  },
  // Green and white: a football going like a jet.
  (x) => {
    const oval = (k: number, fill: string) => { x.fillStyle = fill; x.beginPath(); x.ellipse(50, 50, 48 * k, 40 * k, 0, 0, TAU); x.fill(); };
    oval(1, '#f6f4ee'); oval(0.93, '#125740'); poly(x, '#f6f4ee', 30, 44, 60, 40, 32, 18, 24, 18); poly(x, '#f6f4ee', 34, 52, 58, 50, 45, 63, 37, 63); poly(x, '#f6f4ee', 16, 48, 28, 46, 18, 32, 11, 34);
    football(x, 52, 45, 36, 11, -0.06, '#f6f4ee', '#125740'); word(x, 'NEW YORK', 52, 75, 16, 46, '#f6f4ee', '#125740', 4);
    x.strokeStyle = '#f6f4ee'; x.lineWidth = 2.4; x.lineCap = 'round'; for (const [a, b, y] of [[8, 14, 55], [12, 24, 61]]) { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke(); }
  },
  // Mustard and teal: a snake coiled round a planet, for the bonus ship.
  (x) => {
    disc(x, 49, '#d79a2b'); disc(x, 44, '#123f47'); for (const [a, b, r] of [[22, 30, 1.6], [78, 24, 2], [84, 60, 1.4], [16, 62, 1.8], [62, 13, 1.4]]) disc(x, r, '#f6ead0', a, b);
    disc(x, 19, '#b0412a', 50, 52); x.strokeStyle = '#7e2a20'; x.lineWidth = 4; x.beginPath(); x.moveTo(33, 47); x.lineTo(67, 47); x.moveTo(33, 58); x.lineTo(66, 58); x.stroke();
    const snake = (c: string, w: number) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(21, 72); x.bezierCurveTo(40, 90, 86, 74, 78, 58); x.bezierCurveTo(72, 46, 26, 60, 22, 44); x.bezierCurveTo(20, 30, 44, 26, 58, 27); x.stroke(); };
    snake('#0b272c', 14); snake('#e9b44a', 9.5); x.setLineDash([3, 8]); snake('#8a4a18', 5); x.setLineDash([]);
    disc(x, 8.5, '#0b272c', 63, 27); disc(x, 6.5, '#e9b44a', 63, 27); disc(x, 1.8, '#0b272c', 65, 25); x.strokeStyle = '#d8402c'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(69, 28); x.lineTo(76, 29); x.moveTo(76, 29); x.lineTo(79, 27); x.moveTo(76, 29); x.lineTo(79, 32); x.stroke();
    x.fillStyle = '#f6ead0'; for (const [a, b] of [[18, 69], [13, 66], [9, 62]]) { x.beginPath(); x.roundRect(a, b, 6, 7, 2); x.fill(); }
  },
];
export function teamArt(x: X, i: number) {
  x.save(); x.lineJoin = 'round'; DRAW[i](x);
  // Thread: fine slanting stitches over everything already there, and a darker binding.
  x.globalCompositeOperation = 'source-atop'; x.lineWidth = 0.7;
  for (let k = -100; k < 100; k += 2.4) { x.strokeStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 100, 100); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.12)'; x.beginPath(); x.moveTo(k + 1.2, 0); x.lineTo(k + 101.2, 100); x.stroke(); }
  x.restore();
}
