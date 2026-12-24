import * as THREE from 'three';
import type { HubLevel } from '../sim/adventure';
import { BLOCKS, STALLS } from '../sim/hubs/hub2';
import { dress, type Skin } from '../sim/hubs/kit';
import { facet, join } from '../sim/hubs/crag';
import { BRUSHES, canvas, cel, dice, diceTex, fuse, glsl, painted, flag } from './paint';
import { ALCOVES, BARRELS, BOLLARDS, DRAIN, POSTS, QUAY, SEA } from '../sim/hubs/hub2b';
import type { Stage } from './stage';

/** Harbour town at midday, under an orange sky. */
export const H = {
  sky: 0xc65b32, sea: 0x347fa3, pale: 0xe5dfce, steel: 0x75859a, crimson: 0xb54435, turq: 0x538b85, shade: 0x302d46, yellow: 0xd5a44c,
  haze: 0xe9b184, tobacco: 0x6a4632, brass: 0xc98f3c, rust: 0x8a4a30,
};
export { SEA };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type X = CanvasRenderingContext2D;

// ───────────── Pictures ─────────────

/** The railway company's mark: an engine head on, with wings. In a 200 x 100 box. */
export function winged(x: X, ink: string, back = '') {
  x.fillStyle = ink;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(100 + s * 24, 34 + i * 11); x.bezierCurveTo(100 + s * 50, 22 + i * 11, 100 + s * 74, 26 + i * 11, 100 + s * (96 - i * 13), 14 + i * 14); x.bezierCurveTo(100 + s * (88 - i * 12), 34 + i * 12, 100 + s * 50, 40 + i * 11, 100 + s * 24, 42 + i * 11); x.fill(); }
  // Head on: funnel, a round boiler with one big lamp, and a plough. Without a back colour, the gaps are holes.
  const gap = (f: () => void) => { x.save(); if (back) x.fillStyle = back; else x.globalCompositeOperation = 'destination-out'; f(); x.restore(); }, disc = (r: number, y = 50) => { x.beginPath(); x.arc(100, y, r, 0, 7); x.fill(); };
  gap(() => { disc(35); x.fillRect(66, 60, 68, 40); }); x.beginPath(); x.moveTo(84, 0); x.lineTo(116, 0); x.lineTo(108, 13); x.lineTo(108, 24); x.lineTo(92, 24); x.lineTo(92, 13); x.fill(); disc(29); gap(() => disc(23)); disc(19); gap(() => disc(9));
  x.beginPath(); x.moveTo(68, 82); x.lineTo(132, 82); x.lineTo(118, 100); x.lineTo(82, 100); x.fill(); gap(() => { for (const a of [84, 98.5, 113]) x.fillRect(a, 85, 3, 15); });
}
const weather = (x: X, w: number, h: number, seed: number) => { const r = dice(seed); x.fillStyle = 'rgba(229,223,206,.5)'; for (let i = 0; i < 70; i++) x.fillRect(r() * w, r() * h, 2 + r() * w * 0.04, 2 + r() * h * 0.025); x.fillStyle = 'rgba(110,60,40,.28)'; for (let i = 0; i < 12; i++) x.fillRect(r() * w, 0, 2 + r() * 5, h * (0.1 + r() * 0.5)); };
/** Three painted walls, side by side: a cold drink, a smoke at sundown, a ticket to somewhere golden. */
const adverts = () => canvas(1536, 512, (x) => {
  const at = (i: number, a: string, b: string, draw: () => void) => { x.save(); x.beginPath(); x.rect(i * 512, 0, 512, 512); x.clip(); x.translate(i * 512, 0); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 512, 512); draw(); weather(x, 512, 512, 11 + i);  x.restore(); };
  const rays = (cx: number, cy: number, c: string, n = 12) => { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 720, a, a + Math.PI / n); x.fill(); } };
  at(0, '#2f8f8c', '#4fa89c', () => {
    rays(256, 270, 'rgba(240,226,186,.28)'); x.fillStyle = '#f0d49a'; x.beginPath(); x.arc(256, 262, 176, 0, 7); x.fill();
    x.save(); x.translate(256, 262); x.rotate(0.16); x.fillStyle = '#7a2a22'; x.beginPath(); x.moveTo(-26, -196); x.lineTo(26, -196); x.lineTo(28, -110); x.bezierCurveTo(74, -70, 66, -30, 62, 10); x.lineTo(66, 170); x.quadraticCurveTo(0, 194, -66, 170); x.lineTo(-62, 10); x.bezierCurveTo(-66, -30, -74, -70, -28, -110); x.fill();
    x.fillStyle = '#c24a34'; x.fillRect(-63, -26, 126, 104); x.fillStyle = '#f4ead2'; x.fillRect(-63, -12, 126, 74); x.save(); x.translate(-50, -2); x.scale(0.5, 0.5); winged(x, '#7a2a22', '#f4ead2'); x.restore(); x.fillStyle = '#f4ead2'; x.fillRect(-30, -210, 60, 24); x.fillStyle = 'rgba(255,240,210,.5)'; x.fillRect(-46, 86, 10, 78); x.fillRect(-18, -170, 9, 56); x.restore();
    x.fillStyle = '#f4ead2'; for (const [a, b, r] of [[96, 120, 18], [430, 170, 24], [404, 392, 15], [92, 380, 26], [140, 440, 12]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  });
  at(1, '#8c2f2a', '#e0803c', () => {
    x.fillStyle = '#f2c766'; x.beginPath(); x.arc(256, 300, 170, 0, 7); x.fill(); x.fillStyle = '#8c2f2a'; for (let i = 0; i < 5; i++) x.fillRect(60, 320 + i * 30, 400, 7 + i * 3); x.fillStyle = '#3a1c26'; x.beginPath(); x.moveTo(0, 512); x.lineTo(0, 420); x.lineTo(90, 420); x.lineTo(110, 446); x.lineTo(512, 452); x.lineTo(512, 512); x.fill();
    // A rider on a hill, taking a minute.
    x.save(); x.translate(150, 206); x.scale(1.14, 1.14); x.beginPath(); x.moveTo(20, 96); x.bezierCurveTo(50, 80, 110, 92, 136, 82); x.lineTo(160, 34); x.lineTo(168, 22); x.lineTo(174, 34); x.lineTo(200, 62); x.lineTo(192, 74); x.lineTo(172, 66); x.lineTo(158, 118); x.lineTo(152, 136); x.lineTo(156, 210); x.lineTo(144, 210); x.lineTo(138, 142); x.lineTo(128, 212); x.lineTo(116, 212); x.lineTo(120, 138); x.lineTo(54, 136); x.lineTo(62, 210); x.lineTo(50, 210); x.lineTo(38, 148); x.lineTo(30, 212); x.lineTo(18, 212); x.lineTo(20, 120); x.lineTo(8, 170); x.lineTo(0, 168); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(70, 92); x.lineTo(74, 36); x.lineTo(92, 22); x.lineTo(108, 36); x.lineTo(106, 92); x.lineTo(118, 134); x.lineTo(104, 138); x.lineTo(90, 100); x.fill(); x.beginPath(); x.arc(94, 10, 13, 0, 7); x.fill(); x.beginPath(); x.ellipse(94, 2, 30, 6, -0.06, 0, 7); x.fill(); x.fillRect(80, -18, 28, 20); x.restore();
    x.strokeStyle = '#f4ead2'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(280, 214); x.bezierCurveTo(320, 190, 280, 150, 330, 120); x.bezierCurveTo(372, 96, 330, 66, 380, 44); x.stroke();
  });
  at(2, '#2a3560', '#8a5a78', () => {
    x.fillStyle = '#e5dfce'; for (let i = 0; i < 40; i++) x.fillRect((i * 137) % 512, (i * 71) % 340, 4, 4); x.fillStyle = '#f0bc5c'; x.beginPath(); x.arc(300, 200, 116, 0, 7); x.fill(); x.save(); x.clip(); x.fillStyle = '#d8903e'; for (let i = 0; i < 5; i++) x.fillRect(150, 100 + i * 46, 300, 17); x.restore(); x.strokeStyle = '#f4dca0'; x.lineWidth = 15; x.beginPath(); x.ellipse(300, 200, 196, 40, -0.24, -0.35, Math.PI + 0.35); x.stroke();
    x.fillStyle = '#c86432'; x.beginPath(); x.moveTo(0, 512); x.lineTo(0, 396); x.lineTo(60, 396); x.lineTo(80, 440); x.lineTo(300, 452); x.lineTo(330, 374); x.lineTo(430, 374); x.lineTo(450, 430); x.lineTo(512, 436); x.lineTo(512, 512); x.fill();
    x.save(); x.translate(150, 300); x.rotate(0.62); x.fillStyle = '#e5dfce'; x.beginPath(); x.moveTo(0, -150); x.bezierCurveTo(44, -96, 44, 0, 32, 60); x.lineTo(-32, 60); x.bezierCurveTo(-44, 0, -44, -96, 0, -150); x.fill(); x.fillStyle = '#b54435'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 32, 0); x.lineTo(s * 76, 84); x.lineTo(s * 30, 62); x.fill(); } x.fillRect(-36, -40, 72, 16); x.fillStyle = '#347fa3'; x.beginPath(); x.arc(0, -74, 17, 0, 7); x.fill(); x.fillStyle = '#f2c766'; x.beginPath(); x.moveTo(-24, 64); x.lineTo(24, 64); x.lineTo(0, 170); x.fill(); x.restore();
  });
});
/** Upright shop signs. A picture each: nobody here can read all the languages anyway. */
const hanging = () => canvas(768, 256, (x) => {
  const cols = ['#b54435', '#2f7f7c', '#d5a44c', '#34406a', '#e5dfce', '#8a3a5a'], inks = ['#f4ead2', '#f4ead2', '#5a2a24', '#f2c766', '#b54435', '#f4ead2'];
  for (let i = 0; i < 6; i++) {
    x.save(); x.translate(i * 128, 0); x.fillStyle = cols[i]; x.fillRect(0, 0, 128, 256); x.strokeStyle = inks[i]; x.fillStyle = inks[i]; x.lineWidth = 6; x.strokeRect(8, 8, 112, 240); x.lineWidth = 8; x.lineCap = 'round'; x.translate(64, 78);
    if (i === 0) { x.beginPath(); x.arc(0, 4, 32, 0, Math.PI); x.fill(); x.fillRect(-14, 34, 28, 7); for (const a of [-14, 0, 14]) { x.beginPath(); x.moveTo(a, -6); x.bezierCurveTo(a + 9, -16, a - 9, -22, a, -34); x.stroke(); } }
    if (i === 1) { x.beginPath(); x.ellipse(-6, 0, 30, 16, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(20, 0); x.lineTo(42, -17); x.lineTo(42, 17); x.fill(); x.fillStyle = cols[i]; x.beginPath(); x.arc(-22, -4, 4, 0, 7); x.fill(); }
    if (i === 2) { x.beginPath(); x.moveTo(-26, -34); x.lineTo(2, -34); x.lineTo(5, 8); x.lineTo(34, 18); x.lineTo(34, 32); x.lineTo(-26, 32); x.fill(); }
    if (i === 3) { x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 15 : 36, a = (k * Math.PI) / 5; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } x.fill(); }
    if (i === 4) { x.strokeRect(-32, -24, 64, 46); x.beginPath(); x.moveTo(-14, -44); x.lineTo(0, -26); x.lineTo(16, -44); x.stroke(); x.fillRect(-20, -13, 28, 24); }
    if (i === 5) { x.beginPath(); x.arc(-12, 20, 12, 0, 7); x.fill(); x.beginPath(); x.moveTo(-3, 20); x.lineTo(-3, -30); x.lineTo(26, -36); x.lineTo(26, -20); x.stroke(); }
    // Strokes that look like writing if you don't look twice.
    x.translate(0, 76); for (let k = 0; k < 3; k++) { x.fillRect(-26 + (k * 7) % 11, -14 + k * 26, 52 - k * 9, 7); x.fillRect(-4 + k * 7 - 8, -22 + k * 26, 7, 20); } weather(x, 40, 60, i + 3); x.restore();
  }
});
const enamel = () => canvas(256, 128, (x) => { x.fillStyle = '#e5dfce'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#b54435'; x.fillRect(0, 92, 256, 24); x.save(); x.translate(44, 6); x.scale(0.84, 0.84); winged(x, '#302d46', '#e5dfce'); x.restore(); weather(x, 256, 128, 5); });
/** Beware of the train. Whoever drew it had seen it. */
const warning = () => canvas(192, 256, (x) => { x.fillStyle = '#d5a44c'; x.fillRect(0, 0, 192, 256); x.fillStyle = '#302d46'; x.beginPath(); x.moveTo(96, 18); x.lineTo(184, 176); x.lineTo(8, 176); x.fill(); x.fillStyle = '#d5a44c'; x.beginPath(); x.arc(96, 124, 40, 0, 7); x.fill(); x.fillStyle = '#302d46'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(96 + s * 7, 118); x.lineTo(96 + s * 32, 102); x.lineTo(96 + s * 27, 122); x.fill(); } x.beginPath(); x.moveTo(64, 134); x.lineTo(128, 134); x.lineTo(96, 162); x.fill(); x.fillRect(70, 74, 52, 6); x.fillRect(82, 58, 28, 18); for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(i * 36 - 10, 240); x.lineTo(i * 36 + 8, 240); x.lineTo(i * 36 + 26, 200); x.lineTo(i * 36 + 8, 200); x.fill(); } weather(x, 192, 256, 21); });

// ───────────── Paint ─────────────

const clock = { value: 0 }, art: { ads?: THREE.Texture; mark?: THREE.Texture } = {};
export function surface() {
  art.ads ??= adverts(); art.mark ??= canvas(256, 128, (x) => { x.translate(28, 14); winged(x, '#fff'); });
  return painted('sunport', { uAds: { value: art.ads }, uMark: { value: art.mark }, uT: clock }, `uniform sampler2D uAds, uMark; uniform float uT;
    const vec3 PALE = ${glsl(H.pale)}, STEEL = ${glsl(H.steel)}, CRIMSON = ${glsl(H.crimson)}, TURQ = ${glsl(H.turq)}, SHADE = ${glsl(H.shade)}, YELLOW = ${glsl(H.yellow)}, SKY = ${glsl(H.sky)}, WOOD = ${glsl(H.tobacco)}, RUST = ${glsl(H.rust)}, GLASS = ${glsl(0x3c5a78)}, BRASS = ${glsl(H.brass)};
    vec3 concrete(vec2 p, float n) { float s = soft(p * .21 + n) * .6 + soft(p * .9 + n) * .4; vec3 c = PALE * mix(.86, 1.02, s) * (1. + brush(p) * .09); return mix(c, c * vec3(.9, .8, .7), smoothstep(.55, .95, soft(p * .33 + n + 5.) * .7 + soft(p * 1.7) * .3)); }
    float hazard(vec2 p) { return step(.5, fract((p.x + p.y) * .8)); }
    vec3 ribs(vec2 p, vec3 a) { float f = smoothstep(.3, .9, fwidth(p.x) / .5), k = fract(p.x / .5); vec3 c = a * mix(mix(.74, 1.08, step(.3, k)), .97, f); float e = soft(p * .6 + a.r * 40.) * .7 + soft(p * 2.3) * .3; return mix(c, RUST, smoothstep(.69, .73, e)); }
    vec3 hue(float k) { return k < .17 ? CRIMSON : k < .34 ? TURQ : k < .5 ? YELLOW : k < .67 ? STEEL : k < .84 ? ${glsl(0xc9764a)} : ${glsl(0x4a6f9a)}; }
    // Floors of glass between bands of white, storey over storey.
    vec3 storeys(vec2 p, float n, out float shine) {
      float y = p.y / 3.6, f = fract(y), far = smoothstep(.12, .42, fwidth(y)), g = step(.34, f) * step(f, .8); vec2 cell = floor(vec2(p.x / 2.2, y)); float bar = mod(n, 2.) < .5 ? 0. : stripe(p.x / 2.2, .05);
      vec3 pane = mix(GLASS, mix(${glsl(0x7fa8b8)}, SKY, .35), step(.62, h2(cell + n)) * .7); pane = mix(pane, pane * 1.5, step(.55, f)); shine = 0.;
      vec3 wall = PALE * (1.02 - .1 * step(f, .07)) * (.97 + .05 * soft(p * .07)); return mix(mix(wall, mix(pane, wall, bar * .8), g), mix(PALE, GLASS, .4), far);
    }`, `
    if (skin == 40.) {
      if (top) {
        // Paving, forty summers old, with the old goods line still set in it.
        vec2 c = vP.xz / 2.4; float t = h2(floor(c)); base = concrete(vP.xz, 0.) * (.95 + t * .08); base *= 1. - max(stripe(c.x, .012), stripe(c.y, .012)) * .3;
        bool yard = abs(vP.y) < .1 && abs(vP.x + .5) < 48.6 && vP.z > -40. && vP.z < 53. && !(vP.x < -37.8 && vP.z > 29. && vP.z < 40.01 && vP.x < -45.5);
        if (yard) {
          // A paved way up the middle, straight to the gate.
          float way = vP.z < 50. ? abs(vP.x) : 99.; vec2 b = vec2(vP.x / .9 + floor(vP.z / .45) * .5, vP.z / .45); vec3 brick = mix(${glsl(0xc98a62)}, ${glsl(0xb5684a)}, h2(floor(b))) * (1. - max(stripe(b.x, .05), stripe(b.y, .08)) * .22);
          base = mix(base, brick, step(way, 3.4)); base = mix(base, TURQ * 1.15, step(abs(way - 3.65), .25));
          for (int i = 0; i < 2; i++) { float x = vP.x + (i == 0 ? 23.5 : -23.5), e = vP.z > -26. && vP.z < 40. ? abs(x) : 99.; base = mix(base, mix(WOOD * 1.15, PALE * .7, .3) * (1. - stripe(vP.z / .8, .16) * .3), step(e, 1.5)); base = mix(base, STEEL * .8, step(abs(e - .8), .09)); }
          float z = abs(vP.z - 13.); base = mix(base, PALE * 1.04, step(z, 1.3) * step(.5, fract(vP.x * .55)) * step(3.9, way) * step(way, 9.));
        } else {
          // Yellow line: stand behind it.
          base = mix(base, YELLOW * (1. - .22 * step(.5, fract(vP.x * 2.2)) * step(.5, fract(vP.z * 2.2))), step(.55, rim) * step(rim, 1.05) * step(2.6, min(vBox.w, vExt.x)) * step(vBox.w, 13.));
        }
      } else {
        vec2 p = vec2(along, vP.y); base = concrete(p, 3.) * .96; base *= 1. - max(stripe(along / 4.8, .008), stripe(vP.y / 2.4, .01)) * .35;
        bool shaft = vP.x > 30.9 && vP.x < 47.1 && vP.z < -15. && vP.z > -22.5 && vP.y > 1.; base = mix(base, shaft ? YELLOW * 1.2 : CRIMSON, step(abs(rel.y + .75), shaft ? .8 : .28)); float drip = soft(vec2(along * 1.1, 3.)); base = mix(base, base * vec3(.7, .56, .5), smoothstep(.55, .8, drip) * smoothstep(-5., -.6, rel.y) * .7); base = mix(base, PALE * 1.06, step(-.42, rel.y));
      }
    } else if (skin == 41.) {
      float n = floor(vBox.x + .53) + floor(vBox.z + .53) * 3., k = h1(n + 2.); vec3 paint = k < .2 ? ${glsl(0xd9b48c)} : k < .4 ? ${glsl(0xa9c0b0)} : k < .6 ? ${glsl(0xdc9a84)} : k < .8 ? ${glsl(0xe2cf9f)} : ${glsl(0xb7bccb)};
      if (top) { base = mix(${glsl(0x6fa39a)}, concrete(vP.xz, 9.), smoothstep(.5, .62, soft(vP.xz * .5))); base *= 1. - max(stripe(vP.x / 2., .02), stripe(vP.z / 2., .02)) * .2; base = mix(base, PALE * 1.02, step(rim, .4)); }
      else {
        float foot = vBox.y - vExt.y; vec2 p = vec2(q.x + hw, q.y - (vExt.y > 10. ? (foot > -14. ? -foot : 4.) : 0.)); if (vExt.y > 10. && foot > -14. && p.y < 0.) p.y += 11.; base = paint * mix(.84, 1.04, soft(p * .24 + n)) * (1. + brush(p) * .1); base = mix(base, base * vec3(.72, .6, .56), smoothstep(.58, .76, soft(vec2(p.x * .9, p.y * .16) + n)) * .7);
        if (vExt.y > 10.) {
          // Flats: a window each, and whatever has been hung out of it.
          vec2 c = vec2(p.x / 2.6, (p.y - 3.6) / 3.), i = floor(c), f = fract(c); float h = h2(i + n), w = step(.2, f.x) * step(f.x, .8) * step(.3, f.y) * step(f.y, .8), edge = step(.14, f.x) * step(f.x, .86) * step(.22, f.y) * step(f.y, .86);
          if (p.y > 3.6) { base = mix(base, PALE * .96, edge); vec3 pane = mix(GLASS * .8, h > .7 ? ${glsl(0xf0c070)} : ${glsl(0x8fb0b8)}, step(f.x + f.y * .6, .75) * .6); pane = mix(pane, PALE * .5, step(abs(f.x - .5), .03)); base = mix(base, pane, w); base = mix(base, hue(h2(i + 7.)) * (.9 + .1 * step(.5, fract(f.x * 9.))), step(.52, h) * step(h, .7) * step(.16, f.x) * step(f.x, .84) * step(.1, f.y) * step(f.y, .46)); base *= 1. - step(f.y, .05) * .25; }
          else if (foot < -14.) { base = mix(concrete(p, 2.) * .82, ${glsl(0x5a6a62)}, smoothstep(2.2, .2, p.y + soft(vec2(p.x * .6, 1.)) * 1.4) * .8); vec2 ty = vec2(fract(p.x / 4.4) - .5, 0.) * 4.4; ty.y = p.y - 1.9; base = mix(base, SHADE * 1.2, ring(length(ty), .42, .16)); }
          else if (p.y > 0.) {
            // Four kinds of shop, big shapes: shutter half down, a lit window with things hung in it, a way in, a counter.
            float bay = floor(p.x / 4.2), k = floor(h1(bay * 1.7 + n) * 3.99), fx = (fract(p.x / 4.2) - .5) * 4.2, y = p.y; vec3 lamp = ${glsl(0xf2bc6a)}, in1 = ${glsl(0x7a4a3c)}, tone = hue(h1(bay + n));
            if (k < 1.) { base = mix(${glsl(0xa8a69c)}, ${glsl(0x8a8a88)}, step(.5, fract(y / .22))); base = mix(base, tone, step(abs(y - 1.75), .22)); base = mix(base, mix(lamp, in1, step(y, .45)), step(y, 1.1)); }
            else if (k < 2.) { base = mix(tone * .8, lamp, step(abs(fx), 1.7) * step(.7, y)); float hang = abs(fract(fx / .8) - .5) * .8; base = mix(base, ${glsl(0xa8482c)}, step(hang, .2) * step(1.35 + h1(floor(fx / .8) + bay) * .3, y) * step(abs(fx), 1.6)); base = mix(base, in1, step(abs(y - 2.42), .05)); }
            else if (k < 3.) { base = mix(${glsl(0xd8c4a0)}, tone, step(y, .9)); float dr = max(abs(fx + .7) - .62, y - 2.1); base = mix(base, in1, step(dr, .1)); base = mix(base, TURQ, step(dr, 0.)); base = mix(base, lamp, step(abs(fx + .7), .4) * step(abs(y - 1.5), .4)); base = mix(base, lamp, step(abs(fx - 1.1), .62) * step(abs(y - 1.5), .5)); base = mix(base, in1, step(abs(fx - 1.1), .04) * step(abs(y - 1.5), .5)); }
            else { base = mix(lamp * .92, WOOD * 1.3, step(y, .95)); base = mix(base, WOOD * .9, step(abs(y - .95), .07)); vec2 cr = vec2(abs(fract(fx / .9) - .5) * .9, y - 1.2); base = mix(base, hue(h1(floor(fx / .9) + bay * 3.)), step(length(cr), .26) * step(1., y)); base = mix(base, in1, step(abs(y - 1.95), .04)); }
            base = mix(base, PALE * .74, step(1.95, abs(fx))); base = mix(base, base * vec3(.84, .76, .86), step(2.25, y)); base = mix(base, mix(tone, PALE, step(.5, fract(p.x / .8))), step(2.5, y));
          }
          else if (false) { float bay = floor(p.x / 4.2), fx = fract(p.x / 4.2); base = mix(${glsl(0x3a2a30)}, ${glsl(0xe09a4c)}, step(p.y, 1.9) * step(.55, h2(vec2(floor(p.x / .7), floor(p.y / .62)))) * .8); base = mix(base, PALE * .8, step(.47, abs(fx - .5))); base = mix(base, mix(hue(h1(bay + n)), PALE, step(.5, fract(p.x / .8))), step(2.5, p.y)); }
          else base = concrete(p, 2.) * .8;
        } else { vec2 c = vec2(q.x / 3.1 + .5, q.y / 3.6), f = fract(c); float w = step(abs(f.x - .5), .3) * step(.36, f.y) * step(f.y, .76); base = mix(base, mix(GLASS, ${glsl(0xf0c070)}, step(.5, h1(floor(c.x) + n)) * .7) * (1. - stripe(q.x / .62, .06) * .4), w); base = mix(base, TURQ, step(q.y, .8)); base = mix(base, CRIMSON, step(vExt.y - .4, q.y)); }
      }
    } else if (skin == 42.) {
      float n = floor(vBox.x * 1.3 + .503) + floor(vBox.z + .507) * 3.; vec3 c = hue(fract(n * .381 + .1));
      if (top) { base = ribs(vBox.w > vExt.x ? vP.xz : vP.zx, c * 1.06); base = mix(base, c * .75, step(rim, .22)); }
      else {
        base = ribs(vec2(along, vP.y), c); float fr = step(min(hw - abs(q.x), min(q.y, vExt.y - q.y)), .22); base = mix(base, c * .7, fr);
        float kind = mod(floor(floor(abs(vBox.x) * 2. + .25) * .7 + floor(abs(vBox.z) * 2. + .25) * 1.1 + .13), 3.); if (kind == 1.) base = mix(base, PALE * .95, (step(abs(q.y - vExt.y * .5), .32) + step(abs(q.y - vExt.y * .5 - .7), .12)) * (1. - fr)); if (kind == 2. && hw > 1.2) base = mix(base, mix(c * .6, YELLOW, hazard(q)), step(q.y, .75) * step(.22, q.y) * (1. - fr)); if (kind == 0. && hw > 1.6 && vExt.y > 1.6) { float s = min(hw * 1.3, vExt.y * 1.5); vec2 u = vec2(q.x / s * .5 + .5, (q.y - vExt.y * .5) / s + .5); base = mix(base, PALE, texture2D(uMark, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5) * (1. - fr)); }
      }
    } else if (skin == 43.) {
      if (top) { base = TURQ * 1.35 * (1. + brush(vP.xz) * .12); base = mix(base, PALE, ring(r, vBox.w - .3, .14)); base *= 1. - stripe(ang * 8. / 6.2832, .02) * .25; }
      else { vec2 p = vec2(ang * 3.2, vP.y); base = TURQ * 1.1 * (.92 + .1 * step(.5, fract(p.y / 2.))) * (1. + brush(p) * .12); base = mix(base, PALE, step(abs(q.y - 3.6), 1.05) * .94); vec2 u = vec2((fract(ang * 3. / 6.2832 + .5) - .5) * 6.7 / 4. + .5, (q.y - 2.6) / 2.); base = mix(base, CRIMSON, texture2D(uMark, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5)); base = mix(base, RUST, smoothstep(.7, .74, soft(p * .8) * .7 + soft(p * 2.7) * .3)); if (r < vBox.w * .85) base = TURQ * .6; }
    } else if (skin == 44.) {
      vec2 p = vec2(along, vP.y); bool in0 = vP.x > 30.9 && vP.x < 47.1 && vP.z > -22.1 && vP.z < -4.;
      if (top) { base = concrete(vP.xz, 2.); base = mix(base, CRIMSON, step(rim, .3)); }
      else if (in0) { vec2 c = p / 1.1; base = mix(${glsl(0x9cc4bc)}, ${glsl(0xb8d4c6)}, step(.5, h2(floor(c)))) * (1. - max(stripe(c.x, .03), stripe(c.y, .03)) * .25); base = mix(base, PALE, step(abs(fract(p.y / 6.) - .5), .05)); base = mix(base, base * vec3(.8, .86, .84), step(vP.y, 6.) * .5); glow += base * .12; }
      else { float sh; vec3 tint = mix(vec3(1.), h1(id + 3.) < .5 ? vec3(.93, .96, 1.) : vec3(1., .94, .86), .8); base = storeys(p, id, sh) * tint; base = mix(base, PALE * 1.04, step(hw - .9, abs(q.x))); base = mix(base, CRIMSON, step(vExt.y - 1.1, q.y)); base = mix(base, concrete(p, 1.), step(vP.y, 1.)); }
    } else if (skin == 45.) {
      vec2 p = vec2(along, vP.y);
      if (hw > 3.) { vec2 u = vec2(q.x / hw * .5 + .5, q.y / vExt.y); float n = mod(id, 3.); vec2 t = vec2((n + clamp(u.x, .004, .996)) / 3., u.y); base = texture2D(uAds, t).rgb; base *= 1. - max(stripe(u.x * 4., .006), stripe(u.y * 4., .006)) * .28; base *= 1. + brush(p) * .06; float fe = min(hw - abs(q.x), min(q.y, vExt.y - q.y)); base = mix(base, mix(STEEL * .9, STEEL * .6, step(.86, fract((abs(q.x) + q.y) / .8))), step(fe, .42)); }
      else base = STEEL * (1. - stripe(vP.y / 1.2, .06) * .4); if (top) base = STEEL * 1.2;
    } else if (skin == 46.) {
      // Roller shutter: slats, a hazard band, and a lit edge.
      base = mix(${glsl(0xe08a3c)}, ${glsl(0xc06a2c)}, step(.5, fract(vP.y / .46))) * (1. + brush(vec2(vP.x + vP.z, vP.y)) * .14); float e = min(hw - abs(q.x), min(q.y, vExt.y - q.y)); base = mix(base, mix(SHADE, YELLOW * 1.15, hazard(q)), step(e, .5) * step(1.2, min(hw, vExt.y))); if (hw > 2.) { vec2 u = vec2(q.x / 5.4 + .5, (q.y - vExt.y * .5) / 2.7 + .5); base = mix(base, PALE, texture2D(uMark, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5) * .9); }
    } else if (skin == 47. || skin == 48.) {
      vec2 p = vP.xz - (skin == 47. ? vBox.xz : vec2(0.)); float a = atan(p.x, p.y), d = length(p);
      if (top) {
        // Ballast and sleepers, with the big track sunk in the middle of it.
        float st = h2(floor(p * 2.4)); base = mix(${glsl(0x8a7a74)}, ${glsl(0xa8978a)}, st); float sl = abs(fract(a * 76. / 6.2832) - .5); base = mix(base, WOOD * 1.1, step(.3, sl) * step(21.6, d) * step(d, 28.4)); base = mix(base, WOOD, step(.33, sl) * step(17.8, d) * step(d, 20.2)); base = mix(base, STEEL * 1.2, max(ring(d, 18.3, .1), ring(d, 19.7, .1)));
        if (d > 28.7) base = PALE; base = mix(base, mix(SHADE, YELLOW, hazard(vec2(a * 29., d))), step(abs(d - 28.4), .3));
        if (skin == 48.) { base = mix(${glsl(0x4a2a2c)}, ${glsl(0x2e2030)}, step(.3, sl)); float rl = max(ring(d, 23.2, .2), ring(d, 26.6, .2)), pulse = .7 + .3 * sin(a * 9. - uT * 6.); base = mix(base, ${glsl(0xff6a2c)}, rl); glow += ${glsl(0xff4a1c)} * (rl * pulse + (1. - smoothstep(0., 1.5, min(abs(d - 23.2), abs(d - 26.6)))) * .5); base = mix(base, mix(SHADE, YELLOW, hazard(vec2(a * 22., d * 1.4))), step(d, 22.2) + step(27.5, d)); }
      } else { vec2 w = vec2(a * d, vP.y); base = concrete(w, 6.) * .94; base *= 1. - stripe(a * 28. / 6.2832, .016) * .4; base = mix(base, CRIMSON, step(abs(rel.y + 1.), .35)); if (skin == 48.) base = ${glsl(0xff6a2c)}; }
    } else if (skin == 53.) {
      if (top) {
        // Setts, laid in fans of colour, worn pale where the carts go, with the dock railway let into them.
        vec2 p = vP.xz, c = vec2(p.x / .62 + floor(p.y / .4) * .5, p.y / .4); float t = h2(floor(c)), n = soft(p * .09) * .65 + soft(p * .5) * .35, fw = fwidth(c.x) + fwidth(c.y);
        base = mix(${glsl(0x9a8a86)}, ${glsl(0xc4b3a0)}, smoothstep(.38, .62, n)) * (.93 + t * .13); base *= 1. - max(stripe(c.x, .07), stripe(c.y, .1)) * .22 * (1. - smoothstep(.3, 1.2, fw));
        // Puddles, holding on to some sky.
        float wet = smoothstep(.69, .71, soft(p * .16 + 40.) * .7 + soft(p * .7) * .3); base = mix(base, mix(${glsl(0x347fa3)}, ${glsl(0xd98a62)}, .42), wet * .75);
        // One loop, with bends a wagon could get round.
        vec2 rq = abs(p - vec2(0., 13.)) - vec2(38., 42.); float e = abs(length(max(rq, 0.)) + min(max(rq.x, rq.y), 0.) - 9.); bool inRow = max(rq.x, rq.y) > 0.;
        if (inRow && e < 1.4) { float l = rq.x > 0. && rq.y > 0. ? atan(rq.y, rq.x) * 9. : rq.x > rq.y ? p.y : p.x; base = mix(base, mix(WOOD * 1.15, PALE * .7, .3) * (1. - stripe(l / .8, .16) * .3), .85); base = mix(base, STEEL * .85, step(abs(e - .8), .09)); }
      } else {
        // Big stone, green where the tide reaches.
        vec2 w = vec2(along / 2.2 + floor(vP.y / 1.1) * .5, vP.y / 1.1); base = concrete(vec2(along, vP.y), 3.) * (.9 + h2(floor(w)) * .1); base *= 1. - max(stripe(w.x, .015), stripe(w.y, .03)) * .35; float tide = -14.4 + (soft(vec2(along * .4, 2.)) - .5) * 1.4; base = mix(base, mix(TURQ, SHADE, .35), smoothstep(tide + .1, tide - .1, vP.y) * .8);
      }
    } else if (skin == 49.) {
      // Cream over crimson over iron. Each carriage is five steps along the ring.
      float a = atan(vP.x, vP.z), d = length(vP.xz), car = floor(a / .7 + .5), u = (a - car * .7) * d, half0 = .3 * d, y = vP.y, face = abs(dot(gn.xz, vP.xz) / max(d, .01)); bool engine = car > 3.5; vec2 p = vec2(a * 24., y);
      float roofY = engine ? 6. : 7.5;
      if (abs(u) > half0 + .02 && face < 2.) { base = mix(${glsl(0x3a3440)}, ${glsl(0x54505c)}, step(.5, fract(u / .42))); if (top) base = STEEL * .8; }
      else if (top) { base = STEEL * (1.05 + .1 * step(.5, fract(u / 1.3))) * (1. + brush(vP.xz) * .14); base = mix(base, CRIMSON, max(step(d, 22.75), step(27.05, d))); base *= 1. - stripe(u / 2.6, .02) * .3; }
      else {
        vec3 cream = PALE * 1.03 * (1. + brush(p) * .07), red = CRIMSON * (1. + brush(p) * .1); base = cream;
        base = mix(base, red, step(y, .75) + step(abs(y - 4.35), .22)); base = mix(base, ${glsl(0x3a3a4a)}, step(y, -.25)); base = mix(base, YELLOW, step(abs(y - .86), .1));
        // Windows, plated over since the trouble started.
        float w = abs(fract(u / 2.24 + .5) - .5) * 2.24, win = step(w, .78) * step(4.85, y) * step(y, roofY - .75) * (engine ? 0. : 1.); base = mix(base, mix(GLASS * .7, ${glsl(0xf0b050)}, step(.7, h1(floor(u / 2.24 + .5) + car * 7.)) * .7), win); base = mix(base, ${glsl(0x5c5a6a)}, win * max(step(abs(y - 5.45), .13), step(abs(y - 6.05), .13)));
        if (engine) { base = mix(base, ${glsl(0x3f3e50)} * (1. + brush(p) * .12), step(4.57, y)); base = mix(base, BRASS, step(abs(y - 5.3), .09)); }
        base = mix(base, red, step(roofY - .4, y)); base = mix(base, base * .66, step(half0 - .3, abs(u))); vec2 rv = abs(fract(vec2(u, y) / .56) - .5); base *= 1. - (1. - smoothstep(.07, .11, length(rv))) * step(half0 - .3, abs(u)) * .5;
        // Soot, rust, and a few near misses.
        float s = soft(p * .5) * .65 + soft(p * 1.8) * .35; base = mix(base, RUST, smoothstep(.71, .74, s) * .85); base = mix(base, base * vec3(.66, .58, .62), smoothstep(1.6, -.6, y) * .5); vec2 h = p * .55, hi = floor(h), hf = fract(h) - .5 - (vec2(h2(hi), h2(hi + 9.)) - .5) * .6; base = mix(base, SHADE * .7, step(.88, h2(hi + 3.)) * step(length(hf), .055) * step(1., y));
      }
    } else if (skin == 50.) {
      if (top) { base = ${glsl(0x6d6a78)} * (1. + brush(vP.xz) * .16) * mix(.94, 1.08, soft(vP.xz * .4)); base = mix(base, mix(SHADE, YELLOW, hazard(vP.xz * .7)), step(.0, vP.y - vBox.y + 1000.) * 0.); }
      else { base = concrete(vec2(along, vP.y), 1.); base *= 1. - stripe(along / 3., .02) * .3; }
    } else if (skin == 51.) { base = RUST * 1.3 * (1. + brush(vP.xz) * .3); if (top) { float c = crack(vP.xz * .8 + 3.); base *= smoothstep(.02, .06, c) * .7 + .3; base = mix(base, PALE, ring(r, 2.2, .1)); } }
    else {
      // The turntable: steel plate, two crossing tracks, the company's wings.
      if (top) {
        vec2 p = rel.xz; base = STEEL * 1.12 * (1. + brush(p) * .1); vec2 c = p / 1.9; base *= .95 + h2(floor(c)) * .1; base *= 1. - max(stripe(c.x, .015), stripe(c.y, .015)) * .28; vec2 d = fract(p * 2.6) - .5; base *= 1. + (1. - smoothstep(.1, .16, abs(d.x) + abs(d.y) * .5)) * .08;
        base = mix(base, PALE * .96, step(r, 6.8)); base = mix(base, CRIMSON, step(3.4, r) * step(r, 5.6) * step(.5, fract(ang * 12. / 6.2832)) * .92); base = mix(base, CRIMSON, ring(r, 6.9, .16)); base = mix(base, SHADE * 1.6, max(step(abs(abs(p.x) - 1.1), .1), step(abs(abs(p.y) - 1.1), .1)) * step(7.1, r)); base = mix(base, mix(SHADE, YELLOW, step(.5, fract(ang * 40. / 6.2832))), step(vBox.w - .8, r));
        base = mix(base, base * vec3(.7, .6, .6), smoothstep(.6, .74, soft(p * .35 + 2.)) * .6);
      } else { base = concrete(vec2(ang * 14.5, vP.y), 1.); base = mix(base, CRIMSON, step(abs(rel.y + .5), .2)); }
    }
    if (gn.y < -.3) base *= vec3(.5, .44, .6);
    base *= mix(vec3(.6, .56, .82), vec3(1.), lit);`, 'ext.w > 41.5 && ext.w < 43.5 ? .012 : 0.');
}

// ───────────── Sky ─────────────

function heavens() {
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: clock, uDice: diceTex },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform float t; ${BRUSHES}
      float billow(vec2 p) { return soft(p) * .5 + soft(p * 2.1 + 3.) * .28 + soft(p * 4.3 + 7.) * .15 + soft(p * 8.7) * .07; }
      void main(){
        vec3 n = normalize(d); float y = n.y; vec3 c = mix(${glsl(0xdd7a42)}, ${glsl(0xa8432a)}, smoothstep(.1, .8, y)); c = mix(${glsl(0xf3bd86)}, c, smoothstep(-.02, .26, y)); c = mix(${glsl(H.haze)}, c, smoothstep(-.06, .03, y));
        // Big white cloud, piled up over the sea, lit from the right.
        vec2 w = n.xz / (max(y, 0.) + .34) * 1.9 + vec2(t * .006, 0.); float h = billow(w), h1a = billow(w + vec2(.16, .1)), on = smoothstep(.53, .545, h) * smoothstep(.02, .1, y) * smoothstep(.85, .5, y);
        c = mix(c, h1a < h - .012 ? ${glsl(0xfff4e2)} : ${glsl(0xf0c4a4)}, on * .95); c = mix(c, ${glsl(0xfff4e2)}, smoothstep(.6, .612, h) * on);
        // A pale moon and its brother, and the old gas giant, a long way off now.
        vec3 P = normalize(vec3(.55, .42, -.72)); float r = acos(clamp(dot(n, P), -1., 1.)) / .085; c = mix(c, mix(${glsl(0xf0b070)}, ${glsl(0xe08a50)}, step(.5, fract((n.y - P.y) * 32. + n.x * 4.))), (1. - smoothstep(.98, 1., r)) * .6 * (1. - on));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  // Last of the solid things and as far off as can be, so only the sky you can see gets painted.
  s.renderOrder = 50; s.frustumCulled = false;
  return s;
}

/** An upright slab with rounded corners. */
export function rounded(w: number, d: number, y0: number, y1: number, r: number) {
  const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 3 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}

export class Sunport implements Stage {
  root = new THREE.Group();
  sky = heavens();
  fog = new THREE.Fog(H.haze, 90, 400);
  hemi = { sky: 0xc8b8f0, ground: 0xe0a080, power: 1.3 };
  sun = { color: 0xfff0d2, power: 2.7 };
  ring = { color: 0x30204a, opacity: 0.8 };
  private dummy = new THREE.Object3D();
  private trains: { o: THREE.Object3D; at: (s: number) => THREE.Vector3; len: number; pace: number; off: number }[] = [];
  private boats: THREE.Object3D[] = [];
  private birds: THREE.InstancedMesh;
  private hands: THREE.Object3D[] = [];
  private lamps: THREE.MeshBasicMaterial[] = [];
  private colossus = new THREE.Group();
  private steam: THREE.InstancedMesh;
  private sea!: THREE.Object3D;

  constructor(private level: HubLevel) {
    this.harbour(); this.city(); this.lines(); this.plaza();
    this.birds = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.3, 1.1, 0.25, -0.1, 0, 0, -0.3, 0, 0, 0.3, -1.1, 0.25, -0.1], 3)), new THREE.MeshBasicMaterial({ color: 0xfff6e8, side: THREE.DoubleSide }), 26); this.birds.frustumCulled = false; this.root.add(this.birds);
    this.steam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xf0b890, fog: false }), 16); this.steam.frustumCulled = false; this.root.add(this.steam);
  }
  surface() { return surface(); }
  look(l: string | undefined): Skin { return l === 'train' ? 'car' : l === 'box' ? 'cargo' : l === 'none' ? 'clear' : l === 'hot' ? 'hot' : l === 'crack' ? 'lid' : 'shutter'; }

  private harbour() {
    const m = cel(0xffffff); flag(m); m.onBeforeCompile = (s) => {
      s.uniforms.uT = clock; s.uniforms.uDice = diceTex; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform float uT; ${BRUSHES}`).replace('#include <color_fragment>', `#include <color_fragment>
        vec2 d = vP.xz - cameraPosition.xz, p = vP.xz * .11; float dist = length(d), far = smoothstep(60., 330., dist), near = 1. - smoothstep(70., 170., dist);
        float a = soft(p + vec2(uT * .05, uT * .03)), b = soft(p * 2.7 - vec2(uT * .09, 0.)), w = a * .6 + b * .4, deep = soft(vP.xz * .021 + 7.);
        // Dark where it's deep, green where it isn't, with a slow swell going through.
        vec3 lowc = mix(${glsl(0x1f4f80)}, ${glsl(0x2a7a94)}, smoothstep(.3, .7, deep)), mid = mix(${glsl(0x3a80ac)}, ${glsl(0x48a4ac)}, smoothstep(.3, .7, deep));
        vec3 c = mix(lowc, mid, smoothstep(.42, .45, w)); c = mix(c, ${glsl(0x7cc6c8)}, smoothstep(.62, .64, w)); c *= 1. - .1 * smoothstep(.02, .0, abs(w - .36)) * near;
        // Lace on the crests, close to.
        if (near > 0.) { float lace = abs(soft(p * 4.1 + b) - .5) + abs(soft(p * 1.3 - uT * .04) - .5) * .5; c = mix(c, ${glsl(0xfff0dc)}, step(lace, .028) * step(.45, a) * near * .75); }
        // The sun, broken up into a road of glints towards it.
        float road = pow(max(0., dot(d / max(dist, .01), normalize(vec2(.343, .42)))), 7.), spark = h2(floor(vP.xz * vec2(.8, 2.2)) + floor(uT * 3.));
        if (dist < 105. || road > .1) { float gl = soft(vP.xz * vec2(.9, 2.6) + vec2(uT * .5, a * 6.)) * .7 + b * .3, fw = clamp(dist * .0016, .01, .2);
        c = mix(c, ${glsl(0xffe6c0)}, max(step(.992, spark) * smoothstep(105., 45., dist) * .8, smoothstep(.79 - .1 * road - fw, .79 - .1 * road + fw, gl) * smoothstep(.1, .5, road) * .85)); }
        // The sky lies down on it, further out.
        diffuseColor.rgb = mix(c, mix(${glsl(0xcf8a6a)}, ${glsl(0xffc48a)}, road * .6), far * .6);`); };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2).translate(0, SEA, 0), m); this.root.add(sea); this.sea = sea;
  }

  /** White towers a long way up, old roofs a long way down. */
  private city() {
    const g: THREE.BufferGeometry[] = [], skins: Skin[] = [], r = dice(777), add = (q: THREE.BufferGeometry, s: Skin, x = 0, z = 0, turn = 0) => { g.push(facet(q.rotateY(turn).translate(x, 0, z))); skins.push(s); };
    const c = this.level.arena.pos;
    // What holds everything up.
    const pier = (x: number, z: number, y: number, w = 2.4) => add(new THREE.BoxGeometry(w, y - SEA, w).translate(0, (y + SEA) / 2, 0), 'deck', x, z);
    for (let x = -28; x <= 28; x += 14) for (let z = -22; z <= 38; z += 15) pier(x, z, -4, 3); for (const z of [-22, -7, 8, 23, 38]) add(new THREE.BoxGeometry(62, 2, 3).translate(0, -5, 0), 'deck', 0, z);
    for (const [x, z, y] of [[-34, 42, -4], [34, 42, -4], [-38, -22, -4], [84, 20, -3.7], [84, 113, -4], [-19, 113, -4], [-40, 6, -4.6], [-53, 8, -1.6], [-102, 8, 2.4], [-139, 8, 8.4], [-101, -22, -3], [-136, -22, -2.4], [-136, -65, -1.4], [-103, -65, 0], [-73, 114, -10], [-44, 36, -4], [-39, 0, -30], [-52, -62, -8], [0, -34, -4]]) { if (y === -30) continue; for (const s of [-1, 1]) pier(x + s * 2.6, z, y, 1.8); add(new THREE.BoxGeometry(8, 1.4, 4).translate(0, y - 0.7, 0), 'deck', x, z); }
    for (const [x, z] of [[-86, -67], [-74, -65], [-62, -60]]) pier(x, z, -8, 2); for (const [x, z, w, d] of BLOCKS) pier(x, z, -4, Math.min(w, d) * 0.8);
    for (const x of [48, 60, 72]) pier(x, 20, -3, 1); for (let z = 40; z < 108; z += 13) { pier(84, z, -4.2, 1.6); add(new THREE.BoxGeometry(11, 0.9, 1.4).translate(0, -3.6, 0), 'deck', 84, z); } for (let x = -6; x < 74; x += 13) { pier(x, 113, -4.6, 1.6); add(new THREE.BoxGeometry(1.4, 0.9, 11).translate(0, -4, 0), 'deck', x, 113); }
    add(new THREE.CylinderGeometry(20, 24, c.y - 7 - SEA, 20).translate(0, (c.y - 7 + SEA) / 2, 0), 'pier', c.x, c.z);
    // Boards need something to stand on.
    for (const [x, z] of [[-67, 11], [-77, 5], [-88, 11], [-124, -62.5], [-113, -67.5]]) for (const s of [-4.4, 4.4]) add(new THREE.BoxGeometry(0.6, 40, 0.6).translate(0, SEA + 20 - 0, 0), 'cargo', x + s, z);

    const busy: [number, number, number][] = [[0, 8, 62], [84, 66, 44], [30, 113, 46], [84, 113, 40], [-19, 113, 40], [-70, 8, 40], [-110, 8, 40], [-150, 8, 40], [-90, -22, 36], [-136, -44, 40], [-100, -65, 38], [-50, -62, 40], [0, -116, 62], [0, -60, 46], [-73, 100, 40], [-60, 50, 40], [54, 60, 40]];
    const clear = (x: number, z: number) => Math.min(...busy.map(([a, b, q]) => Math.hypot(a - x, b - z) - q));
    // The skyline proper. Terraced, round-cornered, each with a mast.
    let nth = 0; const spires: THREE.BufferGeometry[] = [], tall = (x: number, z: number, w: number, d: number, h: number, turn: number) => {
      const kind = nth++ % 4, slab = (rx: number, rz: number, tr: number, y0: number, y1: number, ox = 0) => add(new THREE.CylinderGeometry(1, 1, y1 - y0, tr).scale(rx, 1, rz).translate(ox, (y0 + y1) / 2, 0), 'tower', x, z, turn);
      // A drum with a disc on top; a pair with a bridge; pods up a spine; and the plain ones.
      if (kind === 1) { slab(w * 0.52, w * 0.52, 14, SEA, h); slab(w * 0.68, w * 0.68, 16, h, h + 6); slab(w * 0.3, w * 0.3, 10, h + 6, h + 17); spires.push(facet(new THREE.CylinderGeometry(0.4, 0.9, 26, 6).translate(x, h + 28, z))); for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(1.4, h - SEA, 2).translate(0, (h + SEA) / 2, w * 0.54).rotateY(i * 1.047), 'deck', x, z, turn); return; }
      if (kind === 2) { for (const s of [-1, 1]) add(rounded(w * 0.46, d * 0.8, SEA, h - (s > 0 ? 14 : 0), 4).translate(s * w * 0.42, 0, 0), 'tower', x, z, turn); for (const k of [0.45, 0.72]) add(new THREE.BoxGeometry(w * 0.6, 5, d * 0.36).translate(0, SEA + (h - SEA) * k, 0), 'cargo', x, z, turn); return; }
      if (kind === 3 && h > 44) { add(new THREE.BoxGeometry(w * 0.3, h - SEA + 8, d * 0.3).translate(0, (h + SEA) / 2 + 4, 0), 'deck', x, z, turn); const n = Math.floor((h - SEA) / 21); for (let i = 0; i < n; i++) add(rounded(w * (i % 2 ? 0.8 : 1), d * (i % 2 ? 1 : 0.8), SEA + 3 + i * 21, SEA + 20 + i * 21, 6), 'tower', x, z, turn); return; }
      add(rounded(w, d, SEA, h, 4), 'tower', x, z, turn); if (h > 50) { add(rounded(w * 0.7, d * 0.7, h, h + 13, 3), 'tower', x, z, turn); spires.push(facet(new THREE.CylinderGeometry(0.4, 0.9, 26, 6).translate(x, h + 26, z))); } for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.8, h - SEA + 3, 2.4).translate(s * (w / 2 + 0.6), (h + SEA) / 2, 0), 'deck', x, z, turn); };
    for (const [x, z, w, d, h, a] of [[-64, -196, 26, 22, 84, 0.2], [58, -204, 30, 22, 62, -0.1], [96, -168, 24, 24, 104, 0.4], [-118, -170, 30, 24, 58, 0.5], [164, -108, 26, 30, 78, 0.1], [116, -34, 24, 24, 60, 0.3], [150, 20, 30, 26, 96, 0], [150, 92, 26, 30, 66, 0.2], [96, 184, 30, 24, 88, 0.4], [20, 190, 26, 24, 56, 0], [-60, 184, 30, 26, 98, -0.3], [-130, 130, 28, 28, 70, 0.6], [-196, 60, 26, 30, 90, 0.2], [-206, -30, 28, 28, 62, 0], [-190, -110, 30, 26, 108, 0.4]] as const) tall(x, z, w, d, h, a);
    for (let i = 0; i < 240 && g.length < 330; i++) {
      const a = r() * 6.283, d = 92 + r() * 250, x = Math.sin(a) * d, z = Math.cos(a) * d - 10, far = d > 215, k = clear(x, z); if (k < 8) continue;
      // Leave open water ahead, past the turntable, so the towers there stand against the sky.
      if (Math.abs(x) < 52 && z < -140) continue;
      if (far && r() > 0.45) tall(x, z, 18 + r() * 14, 18 + r() * 12, 26 + r() ** 2 * 90, r() * 3); else add(new THREE.BoxGeometry(13 + r() * 10, 1, 12 + r() * 9).scale(1, (far ? 46 : 16 + r() * 22), 1).translate(0, SEA + (far ? 23 : 12), 0), 'flats', x, z, Math.round(r() * 4) * 0.4);
    }
    const all = join(g); dress(all, g.map((q, i) => ({ g: q, skin: skins[i] })));
    const town = new THREE.Mesh(all, surface()); town.receiveShadow = true; this.root.add(town); this.root.add(new THREE.Mesh(join(spires), cel(H.steel)));
  }

  /** The railway, everywhere. */
  private lines() {
    const iron = cel(H.steel), pale = cel(H.pale), dark = cel(0x4a4658), rust = cel(H.crimson), groove = cel(0xb8a890), root = new THREE.Group();
    const track = (pts: [number, number, number][], w: number, legs: number, cast = false) => {
      const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n = Math.round(c.getLength() / 7), g = new THREE.Group(), q = new THREE.Vector3(), t = new THREE.Vector3();
      for (let i = 0; i < n; i++) { c.getPointAt((i + 0.5) / n, q); c.getTangentAt((i + 0.5) / n, t); const a = Math.atan2(t.x, t.z), l = c.getLength() / n + 0.4, put = (geo: THREE.BufferGeometry, m: THREE.Material, y: number) => { const o = new THREE.Mesh(geo, m); o.position.set(q.x, q.y + y, q.z); o.rotation.y = a; o.castShadow = cast; g.add(o); };
        put(new THREE.BoxGeometry(w, 0.7, l), pale, -0.35); for (const s of [-1, 1]) { put(new THREE.BoxGeometry(0.4, 1.3, l).translate((s * w) / 2, 0, 0), iron, -0.3); put(new THREE.BoxGeometry(0.16, 0.2, l).translate((s * w) / 5, 0, 0), dark, 0.1); }
        if (i % legs === 0) { const deck = q.x > -40 && q.x < 48 && q.z > -26 && q.z < 52, h = q.y - (deck ? -0.4 : SEA); const foot = -h - 0.6; put(new THREE.BoxGeometry(w * 0.4, h, 1.6), pale, -h / 2 - 0.6); put(new THREE.BoxGeometry(w * 0.4 + 0.5, 0.5, 2.1), iron, foot + 0.35); put(new THREE.BoxGeometry(w * 0.4 + 0.24, 0.5, 1.84), pale, foot + 0.8); put(new THREE.BoxGeometry(w * 0.4 + 0.05, 0.55, 1.65), rust, foot + 2.5); put(new THREE.BoxGeometry(w * 0.4 + 0.05, 0.16, 1.65), rust, foot + 3.1); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.16, h - 5, 1.68).translate(s * w * 0.11, 0, 0), groove, foot + 3.6 + (h - 5) / 2); put(new THREE.BoxGeometry(w * 0.66, 0.6, 1.7), pale, -2.05); put(new THREE.BoxGeometry(w * 1.05, 1.2, 1.8), pale, -1.2); put(new THREE.BoxGeometry(0.2, 5, 0.2).translate(w / 2, 0, 0), dark, 2.4); put(new THREE.BoxGeometry(w * 0.6, 0.14, 0.14).translate(w / 5, 0, 0), dark, 4.6); } }
      root.add(g); return c;
    };
    // Over the back of the plaza, so its trains drag their shadows across you.
    const high = track([[-260, 36, 96], [-120, 36, 72], [-40, 36, 49.4], [20, 36, 48.6], [70, 36, 53], [150, 36, 50], [280, 36, 30]], 5, 4, true);
    const bay = track([[-290, 6, -70], [-170, 8, -160], [-70, 9, -226], [50, 9, -232], [130, 12, -150], [180, 14, -40], [210, 14, 60], [290, 16, 130]], 6, 5);
    const low = track([[60, 6, 260], [58, 6, 150], [57, 6, 90], [68, 6, -4], [66, 6, -60], [80, 6, -160], [110, 6, -290]], 5, 4);
    fuse(root, true); root.traverse((o) => { o.receiveShadow = true; }); this.root.add(root);
    const coach = (n: number, len: number) => {
      const g = new THREE.Group(), cream = cel(0xefe4c8), red = cel(H.crimson), glass = cel(0x3a4a66), roof = cel(0x9aa0a8), lamp = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
      const cars = Array.from({ length: n }, (_, i) => { const car = new THREE.Group(), put = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = true; car.add(o); }; put(new THREE.BoxGeometry(3.3, 1.9, len).translate(0, 2.7, 0), cream); put(new THREE.BoxGeometry(3.36, 1.1, len + 0.02).translate(0, 1.2, 0), red); put(new THREE.CylinderGeometry(1.66, 1.66, len, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.5, 1).translate(0, 3.6, 0), roof); for (let k = 0; k < 6; k++) put(new THREE.BoxGeometry(3.42, 0.9, len / 9).translate(0, 2.9, (k - 2.5) * len * 0.155), glass); put(new THREE.BoxGeometry(2.5, 0.6, len * 0.9).translate(0, 0.4, 0), dark);
        if (i === 0 || i === n - 1) { const s = i ? -1 : 1; put(new THREE.SphereGeometry(1.65, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX((s * Math.PI) / 2).scale(1, 1, 1.1).translate(0, 2.3, (s * len) / 2), cream); put(new THREE.BoxGeometry(2, 0.8, 0.9).translate(0, 3, s * (len / 2 + 1.05)), glass); for (const e of [-0.9, 0.9]) put(new THREE.SphereGeometry(0.26, 6, 5).translate(e, 1.7, s * (len / 2 + 1.5)), lamp); } fuse(car, true); g.add(car); return car; });
      g.userData.cars = cars; g.userData.len = len + 0.8; this.root.add(g); return g;
    };
    const run = (c: THREE.CatmullRomCurve3, n: number, pace: number, off: number) => { const o = coach(n, 13); this.trains.push({ o, at: (s) => c.getPointAt(THREE.MathUtils.clamp(s / c.getLength(), 0, 1)), len: c.getLength(), pace, off }); };
    run(high, 5, 30, 330); run(bay, 7, 24, 120); run(low, 5, 27, 260);

    // The one nobody puts on the timetable: far off, very big, never in a hurry.
    const mist = new THREE.MeshBasicMaterial({ color: 0xc87a58, fog: false }), deep = new THREE.MeshBasicMaterial({ color: 0xb86a4c, fog: false }), eye = new THREE.MeshBasicMaterial({ color: 0xffe08a, fog: false }), C = this.colossus, put = (q: THREE.BufferGeometry, m: THREE.Material, x: number, y: number) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, 0); C.add(o); return o; };
    put(new THREE.CylinderGeometry(15, 15, 66, 14).rotateZ(Math.PI / 2), mist, 0, 26); put(new THREE.BoxGeometry(30, 44, 26), mist, -44, 30); put(new THREE.BoxGeometry(36, 4, 30), deep, -44, 53); put(new THREE.CylinderGeometry(6, 7, 14, 12), deep, 22, 44); put(new THREE.CylinderGeometry(17, 14, 2.4, 14), deep, 22, 51); put(new THREE.CylinderGeometry(7, 8, 11, 12), deep, 22, 57); put(new THREE.CylinderGeometry(5, 5, 7, 10), deep, 0, 43); for (const x of [-26, -6, 14]) put(new THREE.CylinderGeometry(9, 9, 24, 14).rotateX(Math.PI / 2), deep, x, 10); put(new THREE.ConeGeometry(12, 18, 4).rotateZ(-Math.PI / 2), deep, 40, 9); for (let i = 1; i < 5; i++) { put(new THREE.BoxGeometry(56, 34, 26), mist, -46 - i * 60, 26); put(new THREE.BoxGeometry(5, 10, 18), deep, -16 - i * 60, 16); }
    fuse(C, true); const lamp = new THREE.Mesh(new THREE.SphereGeometry(4.6, 10, 8), eye); lamp.position.set(33, 32, 6); C.add(lamp); this.root.add(C);
  }

  private plaza() {
    const still = new THREE.Group(), root = this.root; root.add(still);
    const wood = cel(H.tobacco), red = cel(H.crimson), turq = cel(H.turq), yellow = cel(H.yellow), steel = cel(H.steel), dark = cel(0x3a3448), brass = cel(H.brass), glow = cel(0xffc868, { emissive: 0xffa030, emissiveIntensity: 0.6 }), cream = cel(0xf2e8d0), green = cel(0x7a9a58), screen = cel(0x7fd0c8, { emissive: 0x3a9a98, emissiveIntensity: 0.7 });
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, to: THREE.Object3D = still) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
    const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n), at = (x: number, y: number, z: number, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; still.add(g); return g; }, E = Math.PI / 2;
    const signs = cel(0xffffff, { map: hanging() }), plate = cel(0xffffff, { map: enamel() }), warn = cel(0xffffff, { map: warning() });
    const part = (w: number, h: number, i: number, n: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / n); return g; };
    const blade = (g: THREE.Object3D, x: number, y: number, z: number, i: number, w = 1.5) => { put(B(0.18, w * 2 + 0.2, w + 0.2), dark, x, y, z, 0, 0, 0, g); for (const s of [-1, 1]) put(part(w, w * 2, i % 6, 6), signs, x + s * 0.1, y, z, s * E, 0, 0, g); for (const s of [-1, 1]) put(B(0.08, 0.08, 1), dark, x, y + s * w * 0.8, z - w / 2 - 0.4, 0, 0, 0, g); };

    // ── Stalls: awning, counter, something on it ──
    STALLS.slice(0, 5).forEach(([x0, z0, x1, z1], n) => {
      const w = x1 - x0, d = z1 - z0, g = at((x0 + x1) / 2, 0, (z0 + z1) / 2, z0 > 0 ? Math.PI : 0); for (const a of [-1, 1]) for (const b of [-1, 1]) put(B(0.12, 2.6, 0.12), wood, (a * w) / 2.1, 1.3, (b * d) / 2.2, 0, 0, 0, g);
      const cloth = [red, turq, yellow][n % 3], strips = Math.round(w / 0.55); for (let i = 0; i < strips; i++) { const X = (i + 0.5) * (w / strips) - w / 2; put(B(w / strips, 0.1, d + 0.6), i % 2 ? cream : cloth, X, 2.62, 0.3, 0, 0.1, 0, g); put(C(w / strips / 2, w / strips / 2, 0.08, 6).rotateX(E), i % 2 ? cream : cloth, X, 2.42, d / 2 + 0.6, 0, 0, 0, g); }
      put(B(w - 0.3, 0.9, 0.8), n % 2 ? turq : wood, 0, 0.45, d / 2 - 0.4, 0, 0, 0, g); put(B(w - 0.3, 1.5, 0.2), wood, 0, 1, -d / 2 + 0.2, 0, 0, 0, g);
      for (let i = 0; i < 9; i++) { const X = (i - 4) * ((w - 0.8) / 9), Y = 1.02; if (n === 0) put(new THREE.IcosahedronGeometry(0.2, 0), [yellow, red, green][Math.floor(i / 3)], X, Y + (i % 2) * 0.12, d / 2 - 0.3 - (i % 2) * 0.2, i, 0, 0, g); else if (n === 1) { if (i % 3 === 0) { put(B(0.85, 0.7, 0.6), cream, X + 0.2, 1.25, d / 2 - 0.4, 0.1, 0, 0, g); put(B(0.6, 0.48, 0.05), screen, X + 0.17, 1.27, d / 2 - 0.08, 0.1, 0, 0, g); } } else if (n === 2) put(B(0.3, 0.75, 0.05), [red, cream, turq, yellow][i % 4], X, 1.95, d / 2, 0, 0, 0, g); else if (n === 3) put(i % 2 ? new THREE.TorusGeometry(0.22, 0.08, 5, 10) : C(0.14, 0.2, 0.45, 7), steel, X, 1.12, d / 2 - 0.3, i, i % 2 ? E : 0, 0, g); else put(C(0.17, 0.11, 0.18, 8), i % 2 ? cream : red, X, 0.98, d / 2 - 0.3, 0, 0, 0, g); }
      for (const s of [-1, 1]) { put(new THREE.SphereGeometry(0.2, 8, 6), glow, (s * w) / 3, 2.15, d / 2 + 0.3, 0, 0, 0, g).scale.y = 1.25; }
      blade(g, w / 2 + 0.15, 3.5, d / 2 + 0.2, n, 0.9);
    });
    // ── A three-wheeler that has done a lot of miles, and a stack of somebody's freight ──
    { const g = at(22.5, 0, -24.2, E), side = (pts: [number, number][], w: number) => { const q = new THREE.Shape(); pts.forEach(([z, y], i) => q[i ? 'lineTo' : 'moveTo'](z, y)); return new THREE.ExtrudeGeometry(q, { depth: w - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -(w - 0.12) / 2).rotateY(-E); };
      // One wheel under the nose, a round-shouldered cab, and slatted sides on the bed.
      put(side([[0.16, 0.42], [1.42, 0.42], [1.82, 0.62], [1.86, 0.98], [1.5, 1.16], [1.1, 1.9], [0.2, 1.94]], 1.5), turq, 0, 0, 0, 0, 0, 0, g); put(side([[0.36, 1.2], [1.34, 1.2], [1.05, 1.76], [0.36, 1.78]], 1.56), screen, 0, 0, 0, 0, 0, 0, g); put(B(1.2, 0.5, 0.05), screen, 0, 1.5, 1.39, 0, -0.51, 0, g); put(B(1.66, 0.1, 1.2), cream, 0, 1.99, 0.62, 0, 0, 0, g);
      for (const e of [-1, 1]) { put(C(0.17, 0.2, 0.16, 10).rotateX(E), steel, e * 0.5, 0.86, 1.92, 0, 0, 0, g); put(new THREE.SphereGeometry(0.14, 9, 6), glow, e * 0.5, 0.86, 1.98, 0, 0, 0, g); put(B(0.03, 0.62, 0.03), dark, e * 0.76, 0.8, 0.34, 0, 0, 0, g); put(B(0.05, 0.05, 0.2), steel, e * 0.78, 1.06, 0.5, 0, 0, 0, g); for (const y of [0.98, 1.2, 1.42]) put(B(0.07, 0.16, 2.2), yellow, e * 0.82, y, -1, 0, 0, 0, g); for (const z of [-2, -1.3, -0.6, 0]) put(B(0.09, 0.8, 0.12), dark, e * 0.84, 1.12, z, 0, 0, 0, g); put(side([[-1.75, 0.5], [-1.6, 0.82], [-0.8, 0.82], [-0.65, 0.5]], 0.34), turq, e * 0.86, 0, 0, 0, 0, 0, g); put(B(0.16, 0.12, 0.06), red, e * 0.6, 0.72, -2.13, 0, 0, 0, g); }
      put(B(1.7, 0.16, 2.3), dark, 0, 0.76, -1, 0, 0, 0, g); for (const y of [0.98, 1.2, 1.42]) put(B(1.64, 0.16, 0.07), yellow, 0, y, -2.12, 0, 0, 0, g); put(C(0.07, 0.07, 1.5, 7).rotateZ(E), steel, 0, 0.5, 1.94, 0, 0, 0, g); put(B(0.44, 0.16, 0.04), cream, 0, 0.64, 1.93, 0, 0, 0, g);
      for (const [x, z] of [[0, 1.42], [-0.86, -1.2], [0.86, -1.2]]) { put(C(0.36, 0.36, 0.24, 14).rotateZ(E), dark, x, 0.36, z, 0, 0, 0, g); put(C(0.2, 0.2, 0.27, 10).rotateZ(E), cream, x, 0.36, z, 0, 0, 0, g); }
      for (const [x, y, z, w, m, a] of [[-0.38, 1.12, -1.6, 0.62, wood, 0.1], [0.36, 1.1, -1.5, 0.56, green, -0.1], [-0.3, 1.08, -0.75, 0.54, wood, -0.2], [0.38, 1.14, -0.7, 0.66, red, 0.05], [0, 1.68, -1.2, 0.56, wood, 0.4]] as const) { put(B(w, w * 0.85, w), m, x, y, z, a, 0, 0, g); put(B(w + 0.03, 0.06, w + 0.03), cream, x, y + 0.1, z, a, 0, 0, g); } }
    { const g = at(27.4, 0, 12.4); put(B(1.6, 0.14, 2.6), dark, 0, 0.42, 0, 0, 0, 0, g); for (const x of [-0.7, 0.7]) for (const z of [-0.9, 0.9]) put(C(0.26, 0.26, 0.14, 9).rotateZ(E), steel, x, 0.26, z, 0, 0, 0, g); for (const x of [-0.7, 0.7]) put(B(0.08, 1.3, 0.08), brass, x, 1.05, -1.25, 0, 0, 0, g); put(B(1.5, 0.08, 0.08), brass, 0, 1.7, -1.25, 0, 0, 0, g);
      for (const [x, y, z, w, h, d, m, a] of [[0, 0.8, -0.6, 1.3, 0.62, 0.9, wood, 0.05], [-0.1, 0.78, 0.55, 1, 0.58, 0.9, red, -0.1], [0.1, 1.36, -0.5, 0.95, 0.42, 0.7, turq, 0.2]] as const) { put(B(w, h, d), m, x, y, z, a, 0, 0, g); for (const s of [-0.28, 0.28]) put(B(0.09, h + 0.03, d + 0.03), cream, x + s * w, y, z, a, 0, 0, g); put(B(0.3, 0.07, 0.07), brass, x, y + h / 2 + 0.05, z, a, 0, 0, g); } }
    // Something to look at from the platform: shop signs on masts either side of the way.
    for (const [x, z, s, k] of [[-7.6, 17.6, -1, 0], [7.4, 25.4, 1, 3]] as const) { put(C(0.13, 0.2, 7, 7), dark, x, 3.5, z); put(new THREE.SphereGeometry(0.26, 8, 6), glow, x, 7.1, z); for (let i = 0; i < 3; i++) { const w = [1.15, 0.9, 1][i], X = x + s * (i % 2 ? -0.75 : 0.85); put(B(w + 0.14, w * 2 + 0.14, 0.14), dark, X, 5.6 - i * 1.5 + (i ? 0 : 0.2), z); for (const f of [1, -1]) put(part(w, w * 2, (k + i) % 6, 6), signs, X, 5.6 - i * 1.5 + (i ? 0 : 0.2), z + f * 0.08, f > 0 ? 0 : Math.PI); } }

    // ── Clocks, signals, enamel, a bell ──
    const post = (x: number, z: number, h: number) => put(C(0.1, 0.16, h, 7), dark, x, h / 2, z);
    for (const [x, z, ry] of [[-6.6, 4, 0.5], [21.4, 30, 2.6]] as const) { post(x, z, 4.6); const g = at(x, 5.2, z, ry); put(C(0.86, 0.86, 0.4, 16).rotateX(E), dark, 0, 0, 0, 0, 0, 0, g); for (const s of [-1, 1]) { put(new THREE.CircleGeometry(0.72, 16), cream, 0, 0, s * 0.21, s > 0 ? 0 : Math.PI, 0, 0, g); for (let i = 0; i < 12; i++) put(B(0.05, i % 3 ? 0.1 : 0.2, 0.03), dark, Math.sin(i * 0.5236) * 0.6, Math.cos(i * 0.5236) * 0.6, s * 0.23, 0, 0, -i * 0.5236, g); for (const [l, k] of [[0.55, 1], [0.38, 12]]) { const h = new THREE.Group(); h.position.set(x, 5.2, z); h.rotation.y = ry + (s > 0 ? 0 : Math.PI); const o = new THREE.Mesh(B(0.07, l, 0.03).translate(0, l / 2 - 0.05, 0.25), dark); h.add(o); h.userData = { o, k }; root.add(h); this.hands.push(h); } } }
    for (const [x, z, ry] of [[-8, -20, 0.2], [8.2, 30, 0.3], [-31, 22, 1.2]] as const) { const g = at(x, 0, z, ry); for (const s of [-1.3, 1.3]) put(B(0.14, 3, 0.14), dark, s, 1.5, 0, 0, 0, 0, g); put(B(3, 1.5, 0.12), dark, 0, 2.6, 0, 0, 0, 0, g); for (const s of [0, 1]) put(new THREE.PlaneGeometry(2.8, 1.4), plate, 0, 2.6, s ? -0.07 : 0.07, s * Math.PI, 0, 0, g); }
    for (const [x, y, z, ry] of [[-6.6, 3.2, -27, E], [6.6, 3.2, -27, -E], [5.4, 2.2, 7.2, -E], [31.9, 2, -4.9, 0], [46, 2, -4.9, 0]] as const) put(new THREE.PlaneGeometry(1.35, 1.8), warn, x, y, z, ry);
    for (const [x, z, k] of [[-21, -23.4, 0], [29.5, 27.6, 1], [-31, 15, 2], [4.2, -24.4, 3]]) { post(x, z, 5.4); put(B(0.7, 1.9, 0.5), dark, x, 5, z); for (let i = 0; i < 2; i++) { const m = new THREE.MeshBasicMaterial({ color: i ? 0x5ad0a0 : 0xff5a3c }); this.lamps.push(m); m.userData.k = k * 2 + i; for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.25, 10), m); o.position.set(x, 5.45 - i * 0.85, z + s * 0.27); o.rotation.y = s > 0 ? 0 : Math.PI; root.add(o); } } }
    // Crossing barriers, one of them no use to anybody any more.
    for (const [x, z, a, bent] of [[4.4, 15.6, -E, 0], [-4.4, 10.2, E, 0], [-20, -18, 0.3, 1]] as const) { const g = at(x, 0, z, a - E); put(B(0.5, 1.2, 0.5), dark, 0, 0.6, 0, 0, 0, 0, g); for (let i = 0; i < 6; i++) put(B(0.14, 0.75, 0.14), i % 2 ? dark : yellow, bent && i > 2 ? (i - 2.5) * 0.45 : 0, 1.5 + i * 0.72 - (bent && i > 2 ? (i - 2) * 0.32 : 0), 0, 0, 0, bent && i > 2 ? -1 : 0, g); put(new THREE.SphereGeometry(0.22, 7, 5, 0, 7, 0, 1.7), brass, 0, 1.4, 0.3, 0, 0, 0, g); }

    // ── Hanging off the blocks: air conditioning, washing, dishes, signs ──
    const r = dice(55);
    for (const [x, z, w, d, h] of BLOCKS) {
      const side = x > 45 ? -E : Math.PI, g = at(x, 0, z, side), half = (x > 45 ? w : d) / 2, wide = (x > 45 ? d : w) / 2;
      for (let y = 4.6; y < h - 2; y += 3) for (let u = -wide + 1.6; u < wide - 1; u += 2.6) if (r() < 0.36) { put(B(1, 0.7, 0.6), cream, u, y - 0.4, half + 0.3, 0, 0, 0, g); put(C(0.24, 0.24, 0.06, 9).rotateX(E), dark, u - 0.15, y - 0.4, half + 0.62, 0, 0, 0, g); } else if (r() < 0.25) { put(B(2.1, 0.06, 0.06), dark, u, y + 0.2, half + 0.7, 0, 0, 0, g); for (let i = 0; i < 4; i++) put(B(0.4, 0.55 + (i % 2) * 0.25, 0.04), [cream, red, turq, yellow, steel][Math.floor(r() * 5)], u - 0.75 + i * 0.5, y - 0.12, half + 0.7, 0, 0.1, 0, g); }
      for (let i = 0; i < 4; i++) blade(g, -wide + 1.5 + i * ((wide * 2 - 3) / 3), 5.4 + (i % 2) * 2.6, half + 1.6, i + Math.round(x), 1.7);
      put(C(1.3, 1.3, 2, 10), turq, -wide * 0.4, h + 1.6, 0, 0, 0, 0, g); for (const [a, b] of [[wide * 0.4, 1], [wide * 0.6, -2]]) { put(C(0.08, 0.08, 1.6, 5), dark, a, h + 0.8, b, 0, 0, 0, g); put(new THREE.SphereGeometry(0.9, 9, 4, 0, 7, 0, 1).rotateX(-E * 0.6), cream, a, h + 1.6, b - 0.6, 0, 0, 0, g); } for (let i = 0; i < 5; i++) put(B(0.07, 2.2 + (i % 3), 0.07), dark, (i - 2) * wide * 0.32, h + 1.2, half - 1, 0, 0, 0, g);
    }
    // Laundry and lanterns between the blocks, well overhead.
    const wire = (a: THREE.Vector3, b: THREE.Vector3, sag = 1.2) => put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -sag * 2, 0)), b), 12, 0.04, 4), dark, 0, 0, 0);
    const over = (a: THREE.Vector3, b: THREE.Vector3, n: number, kind: number) => { wire(a, b); for (let i = 1; i < n; i++) { const k = i / n, p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * 1.2; if (kind) put(new THREE.SphereGeometry(0.34, 8, 6), i % 2 ? red : glow, p.x, p.y - 0.4, p.z).scale.y = 1.2; else put(B(0.75, 0.8 + (i % 3) * 0.25, 0.05), [cream, red, turq, yellow, steel][(i * 3) % 5], p.x, p.y - 0.55, p.z, Math.atan2(b.x - a.x, b.z - a.z) - E); } };
    over(V(21.6, 13, 50.5), V(47.4, 14, 34), 16, 0); over(V(-19.6, 12, 50.6), V(4.6, 12, 50.4), 14, 1); over(V(4.6, 17, 50.4), V(47.4, 19, 38), 20, 1);
    // Overhead line down the plaza, from masts on its edges.
    for (const z of [-25.2, 6, 38]) for (const s of [-1, 1]) { if (z === 6 && s > 0) continue; const x = s * (z < 0 ? 27.4 : 31.4); put(B(0.24, 12, 0.24), steel, x, 6, z); }
    for (const z of [-25.2, 38]) { put(B(z < 0 ? 55 : 63, 0.18, 0.18), steel, 0, 12, z); for (const x of [-23.5, 23.5]) put(B(0.1, 0.6, 0.1), dark, x, 11.8, z); } for (const x of [-23.5, 23.5]) wire(V(x, 11.6, -25.2), V(x, 11.6, 38), 0.4);

    // ── The shed: a repair shop with a diner in the front ──
    { const g = at(5.5, 0, 4, -E); for (const [x, i] of [[4.6, 0], [-4.4, 4]]) { blade(g, x, 3.4, 1.1, i, 1); } }

    // ── Something came through here ──
    const gouge = (x: number, y: number, z: number, ry: number) => { const g = at(x, y, z, ry); for (let i = 0; i < 6; i++) { put(B(0.2, 2 - Math.abs(i - 2.5) * 0.2, 0.2), i % 2 ? yellow : dark, i * 0.9 - 2.2, 0.8, Math.sin((i / 5) * Math.PI) * 1.5, 0, Math.sin((i / 5) * Math.PI) * 0.8, 0, g); } put(B(5.6, 0.2, 0.16), steel, 0, 1.1, 1.1, 0, 0.5, 0, g); };
    gouge(-14, 0, -25.6, Math.PI); gouge(16.6, 0, -25.4, Math.PI);
    // Loading-gauge arch and buffers by the gate: whatever it was, it didn't fit.
    for (const s of [-1, 1]) { const g = at(s * 5.5, 9, -27); put(B(2.4, 0.5, 2.4), steel, 0, 0.2, 0, 0, 0, 0, g); put(new THREE.SphereGeometry(0.55, 9, 7), glow, 0, 1, 0, 0, 0, 0, g); put(C(0.6, 0.6, 0.2, 9), dark, 0, 0.5, 0, 0, 0, 0, g); }
    { const g = at(0, 11.2, -26.6); put(B(8.4, 4.3, 0.3), dark, 0, 0.9, 0, 0, 0, 0, g); put(new THREE.PlaneGeometry(8, 4), plate, 0, 0.9, 0.17, 0, 0, 0, g); put(new THREE.PlaneGeometry(8, 4), plate, 0, 0.9, -0.17, Math.PI, 0, 0, g); }

    // ── Wrecks and boats on the water; a scrapyard of old engines ──
    for (const [x, z, a] of [[-34, -76, 0.7], [30, -72, -0.5], [71, -30, 1.2], [-72, 60, 0.3], [18, 93, 2]]) { const g = at(x, SEA, z, a); put(C(2.4, 2.4, 14, 10).rotateX(E), a > 1 ? turq : red, 0, 1.4, 0, 0, 0, 0.1, g); put(C(1, 1, 3, 9), dark, 0, 4, 4, 0, 0, 0.1, g); put(B(5, 4.4, 5), steel, 0, 2.4, -7, 0, 0, 0.12, g); for (let i = 0; i < 3; i++) put(C(1.6, 1.6, 0.4, 12).rotateZ(E), dark, 2.4, 0.8, i * 4 - 3, 0, 0, 0, g); }
    // ── The dockside: bollards, lamps, nets, barrels, and two ships tied up ──
    const Q = QUAY, bollard = (x: number, z: number) => { put(C(0.3, 0.42, 0.8, 8), dark, x, Q + 0.4, z); put(C(0.5, 0.5, 0.22, 8), dark, x, Q + 0.85, z); };
    for (const [x, z] of BOLLARDS) bollard(x, z);
    const lampAt = (x: number, z: number, a = 0) => { const g = at(x, Q, z, a); put(C(0.13, 0.2, 6.4, 7), steel, 0, 3.2, 0, 0, 0, 0, g); put(B(1.8, 0.16, 0.16), steel, 0.8, 6.3, 0, 0, 0, 0, g); put(new THREE.SphereGeometry(0.42, 9, 7), glow, 1.6, 6, 0, 0, 0, 0, g); put(C(0.2, 0.6, 0.3, 8), dark, 1.6, 6.4, 0, 0, 0, 0, g); };
    for (const [x, z, a] of POSTS) lampAt(x, z, a);
    const barrels = (x: number, z: number) => { for (const [a, b, c, h] of [[0, 0, 0, 0], [1.1, 0.3, 1, 0], [0.4, 1.1, 2, 0]] as const) { put(C(0.48, 0.48, 1.2, 10), [red, turq, yellow][c], x + a, Q + 0.6 + h, z + b); put(C(0.52, 0.52, 0.12, 10), dark, x + a, Q + 0.9 + h, z + b); } };
    for (const [x, z] of BARRELS) barrels(x, z);
    // The drain: ribs overhead, a rusty pipe along the roof, and a lamp over every place to stand.
    for (let z = DRAIN.end + 2; z < DRAIN.mouth; z += 4) { put(B(DRAIN.half * 2, 0.5, 0.7), cream, DRAIN.x, -6.25, z); for (const e of [-1, 1]) put(B(0.4, 1, 0.7), cream, DRAIN.x + e * (DRAIN.half - 0.2), -6.6, z); }
    put(C(0.28, 0.28, DRAIN.mouth - DRAIN.end, 8), dark, DRAIN.x - 1.7, -6.7, (DRAIN.mouth + DRAIN.end) / 2, 0, Math.PI / 2);
    for (const [z, e] of ALCOVES) { put(new THREE.SphereGeometry(0.34, 9, 7), glow, DRAIN.x + e * (DRAIN.half + 1.4), -6.7, z); put(C(0.42, 0.42, 0.2, 9), dark, DRAIN.x + e * (DRAIN.half + 1.4), -6.3, z); }
    // Nets drying on frames.
    for (const [x, z, a] of [[-58.6, 16, 1.57], [-14, 96.5, 0], [57, 80, 1.57]]) { const g = at(x, Q, z, a); for (const s of [-3, 3]) put(C(0.1, 0.12, 3.4, 6), wood, s, 1.7, 0, 0, 0, 0, g); put(C(0.07, 0.07, 6.4, 5).rotateZ(E), wood, 0, 3.3, 0, 0, 0, 0, g); for (let i = 0; i < 13; i++) put(B(0.05, 2.5, 0.05), cream, -2.8 + i * 0.46, 2, Math.sin(i) * 0.1, 0, 0, 0.3, g); for (let i = 0; i < 6; i++) { put(B(5.8, 0.05, 0.05), cream, 0, 0.9 + i * 0.44, 0.05, 0, 0, 0, g); put(new THREE.SphereGeometry(0.17, 6, 5), red, -2.6 + i, 0.75, 0.1, 0, 0, 0, g); } }
    for (const [x, z, a, l] of [[-72, 20, 0, 46], [73, 74, Math.PI, 40]]) { const g = at(x, SEA, z, a), w = 13, sh = new THREE.Shape(); sh.moveTo(-w / 2, -l / 2); sh.lineTo(w / 2, -l / 2); sh.lineTo(w / 2, l * 0.28); sh.quadraticCurveTo(w * 0.42, l * 0.44, 0, l * 0.58); sh.quadraticCurveTo(-w * 0.42, l * 0.44, -w / 2, l * 0.28); sh.closePath();
      const hull = (h: number, y: number, m: THREE.Material, k: number) => put(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-E).scale(k, 1, -k), m, 0, y, 0, 0, 0, 0, g); hull(2.2, -1, red, 0.97); hull(5.4, 1.2, dark, 1); hull(0.7, 6.4, cream, 1.02);
      put(B(10, 5, 8), cream, 0, 9.6, -l * 0.36, 0, 0, 0, g); put(B(8, 3.4, 6), cream, 0, 13.8, -l * 0.36, 0, 0, 0, g); put(B(8.2, 1.2, 6.2), dark, 0, 14.2, -l * 0.36, 0, 0, 0, g); put(C(1.5, 1.8, 7, 12), red, 0, 18, -l * 0.38, 0, 0.12, 0, g); put(C(1.6, 1.6, 1.2, 12), cream, 0, 19, -l * 0.385, 0, 0.12, 0, g);
      for (let i = 0; i < 6; i++) { const m = [turq, yellow, red, steel][i % 4], X = (i % 2) * 5.4 - 2.7, Y = 8.6 + (i > 3 ? 2.85 : 0), Z = -l * 0.1 + Math.floor((i % 4) / 2) * 6.2; put(B(5, 2.8, 5.6), m, X, Y, Z, 0, 0, 0, g); for (const s of [-1, 1]) { for (let u = -2.4; u < 2.5; u += 0.6) { put(B(0.14, 2.5, 0.24), m, X + s * 2.52, Y, Z + u, 0, 0, 0, g); if (Math.abs(u) < 2.2) put(B(0.24, 2.5, 0.14), m, X + u, Y, Z + s * 2.82, 0, 0, 0, g); } for (const e of [-1, 1]) { put(B(0.34, 2.86, 0.34), dark, X + s * 2.4, Y, Z + e * 2.7, 0, 0, 0, g); put(B(5.1, 0.2, 0.2), dark, X, Y + e * 1.34, Z + s * 2.76, 0, 0, 0, g); put(B(0.2, 0.2, 5.6), dark, X + s * 2.46, Y + e * 1.34, Z, 0, 0, 0, g); } } }
      // Planked deck, a hatch, rails, portholes that have wept rust, tyres over the side.
      for (let u = -l * 0.2; u < l * 0.3; u += 0.9) put(B(w * 0.94, 0.03, 0.06), wood, 0, 7.12, u, 0, 0, 0, g); put(B(5, 0.6, 4), dark, 0, 7.3, l * 0.2, 0, 0, 0, g); put(B(5.4, 0.14, 4.4), steel, 0, 7.65, l * 0.2, 0, 0, 0, g);
      for (const s of [-1, 1]) { const X = (s * w) / 2; for (let z = -l / 2 + 1; z < l * 0.27; z += 2.4) put(B(0.09, 1.1, 0.09), cream, X * 0.98, 7.6, z, 0, 0, 0, g); for (const y of [7.7, 8.15]) put(B(0.08, 0.08, l * 0.76), cream, X * 0.98, y, -l * 0.115, 0, 0, 0, g); for (let z = -l / 2 + 3, i = 0; z < l * 0.24; z += 3.4, i++) { put(C(0.42, 0.42, 0.1, 14).rotateZ(E), brass, X * 1.005, 5, z, 0, 0, 0, g); put(C(0.28, 0.28, 0.12, 12).rotateZ(E), i % 3 ? screen : glow, X * 1.01, 5, z, 0, 0, 0, g); if (i % 2) put(B(0.04, 1.3 + (i % 3) * 0.5, 0.2), wood, X * 1.003, 3.9 - (i % 3) * 0.25, z + 0.1, 0, 0, 0, g); else put(new THREE.TorusGeometry(0.55, 0.2, 7, 12).rotateY(E), dark, X * 1.03, 3, z + 1.5, 0, 0, 0, g); } put(B(0.06, 0.3, l * 0.76), cream, X * 1.004, 6, -l * 0.115, 0, 0, 0, g); }
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { put(B(0.9, 0.7, 0.1), screen, i * 2.2 - 3.3, 14.3, -l * 0.36 + s * 3.12, 0, 0, 0, g); put(C(0.32, 0.32, 0.1, 12).rotateX(E), screen, i * 2.4 - 3.6, 10, -l * 0.36 + s * 4.02, 0, 0, 0, g); } put(C(0.2, 0.3, 11, 6), steel, 0, 12, l * 0.3, 0, 0, 0, g); }
    fuse(still, true); still.traverse((o) => { o.receiveShadow = true; });
    for (let i = 0; i < 7; i++) { const g = new THREE.Group(), big = i < 2, l = big ? 34 : 9; put(B(l * 0.26, l * 0.12, l), big ? red : [turq, cream, wood][i % 3], 0, l * 0.05, 0, 0, 0, 0, g); put(new THREE.ConeGeometry(l * 0.13, l * 0.22, 4).rotateX(E).rotateZ(Math.PI / 4), big ? red : [turq, cream, wood][i % 3], 0, l * 0.05, l * 0.58, 0, 0, 0, g); put(B(l * 0.2, l * 0.18, l * 0.18), cream, 0, l * 0.2, -l * 0.32, 0, 0, 0, g); if (big) for (let k = 0; k < 8; k++) put(B(3.6, 3, 5.4), [red, turq, yellow, steel][(k + i) % 4], (k % 2) * 4 - 2, 5 + Math.floor(k / 6) * 3, (k % 3) * 6 - 4, 0, 0, 0, g); else put(C(0.1, 0.14, 5, 5), dark, 0, 3, 1, 0, 0, 0, g); fuse(g, true); this.boats.push(g); root.add(g); }
  }

  update(t: number, cam: THREE.Vector3) {
    clock.value = t; this.sky.position.copy(cam);
    // Out on the line the town is behind you: only the sea comes along.
    const away = cam.z < -900; for (const o of this.root.children) o.visible = !away || o === this.sea; this.sea.position.set(away ? cam.x : 0, 0, away ? cam.z : 0); if (away) return;
    const D = this.dummy, p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const { o, at, len, pace, off } of this.trains) { const cars = o.userData.cars as THREE.Object3D[], l = o.userData.len as number, gap = len + cars.length * l + 160, s = ((t * pace + off) % gap); cars.forEach((c, i) => { const d = s - i * l; c.visible = d > l && d < len - l; if (!c.visible) return; p.copy(at(d - l / 2)); q.copy(at(d + l / 2)); c.position.copy(p).lerp(q, 0.5); c.lookAt(q); }); }
    // Every minute or so, behind the towers.
    { const s = ((t * 13 + 250) % 900) - 330; this.colossus.visible = s < 330; this.colossus.position.set(s, SEA + 14, -262); }
    this.boats.forEach((o, i) => { const big = i < 2, s = ((t * (big ? 3 : 2 + i * 0.4) + i * 97) % 440) - 220; if (big) o.position.set(i ? s : -s, SEA, i ? -84 : 158); else o.position.set([-88, 102, -112, 124, -132][i - 2] + Math.sin(t * 0.05 + i) * 5, SEA, s * 0.5); o.rotation.set(Math.sin(t * 0.8 + i) * 0.02, big ? (i ? E2 : -E2) : 0, Math.sin(t + i) * 0.04); });
    this.hands.forEach((h) => { (h.userData.o as THREE.Object3D).rotation.z = (-t * 0.4) / (h.userData.k as number) - 1.2; });
    this.lamps.forEach((m) => { const k = m.userData.k as number, go = Math.floor(t / 4 + k * 0.3) % 2 === k % 2; m.color.setHex(k % 2 ? (go ? 0x5ae0a8 : 0x24453c) : go ? 0xff5a3c : 0x5a2420); });
    for (let i = 0; i < 26; i++) { const g = i % 3, a = t * (0.16 + g * 0.03) + i * 0.13 + g * 2, w = 40 + g * 34 + (i % 5) * 1.8; D.position.set(Math.sin(a) * w + (g - 1) * 30, 24 + g * 7 + Math.sin(i * 3 + t) * 1.5, Math.cos(a) * w - 30); D.rotation.set(0, a + E2, Math.sin(t * 7 + i) * 0.4); D.scale.setScalar(1.1); D.updateMatrix(); this.birds.setMatrixAt(i, D.matrix); } this.birds.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 16; i++) { const k = (t * 0.05 + i / 16) % 1, on = this.colossus.visible ? 1 : 0; D.position.set(this.colossus.position.x + 22 - k * 90, SEA + 80 + k * 34 + Math.sin(i * 4) * 4, -264); D.rotation.set(i, 0, 0); D.scale.setScalar(on * (5 + k * 17) * (1 - k * k)); D.updateMatrix(); this.steam.setMatrixAt(i, D.matrix); } this.steam.instanceMatrix.needsUpdate = true;
  }
}
const E2 = Math.PI / 2;
