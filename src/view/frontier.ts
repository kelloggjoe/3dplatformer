import * as THREE from 'three';
import type { HubLevel } from '../sim/adventure';
import { dress, type Skin } from '../sim/hubs/kit';
import { circle, crag, facet, join, type Pt } from '../sim/hubs/crag';
import { BRUSHES, canvas, cel, dice, diceTex, fuse, glsl, painted, taper } from './paint';
import { LAMPS } from '../sim/hubs/well';
import { brink, CACTI, FLOOR, floor, height, LAND, PEN, POND, RING, rocks, WRECK } from '../sim/hubs/canyon';
import type { Stage } from './stage';

/** Monument Valley in outer space: hot rock, cool shade, and a sky that is already half night. */
export const F = {
  planet: 0xf5c563, sun: 0xe6a052, orange: 0xc86432, red: 0x983e28, sand: 0xf2d49a, turq: 0x76bcc0, indigo: 0x151d38,
  shade: 0x493044, wood: 0x795039, cactus: 0x71845a, bone: 0xf6e6c4, rust: 0x8a4426, cream: 0xefe0bd, iron: 0x3c3440, haze: 0xc8c4b4,
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type X = CanvasRenderingContext2D;

// ───────────── Pictures ─────────────

/** The ranch's mark: a pair of sweeping horns over a bar. In a 100 x 100 box. */
export function brand(x: X, color: string, w = 9) {
  x.strokeStyle = color; x.fillStyle = color; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(50, 58); x.bezierCurveTo(50 + s * 22, 60, 50 + s * 46, 48, 50 + s * 41, 16); x.bezierCurveTo(50 + s * 34, 38, 50 + s * 20, 42, 50, 42); x.closePath(); x.fill(); }
  x.beginPath(); x.moveTo(38, 60); x.lineTo(62, 60); x.lineTo(55, 88); x.lineTo(45, 88); x.closePath(); x.fill();
}
/** Him, side on, head down. In a 200 x 120 box. */
export function bull(x: X, hide: string, bone: string, line?: string) {
  const f = (c: string) => { x.fillStyle = c; x.fill(); if (line) { x.strokeStyle = line; x.lineWidth = 3; x.stroke(); } };
  for (const [a, c] of [[42, -12], [58, 4], [124, 16], [140, -2]]) { x.beginPath(); x.moveTo(a - 9, 58); x.lineTo(a + 10, 58); x.lineTo(a + c * 0.4 + 6, 88); x.lineTo(a + c + 7, 113); x.lineTo(a + c - 6, 113); x.lineTo(a + c * 0.4 - 5, 88); x.closePath(); f(hide); }
  x.beginPath(); x.moveTo(26, 50); x.bezierCurveTo(34, 34, 66, 42, 88, 32); x.bezierCurveTo(104, 2, 140, 4, 152, 36); x.bezierCurveTo(158, 60, 150, 78, 128, 78); x.bezierCurveTo(100, 78, 84, 62, 58, 68); x.bezierCurveTo(34, 74, 20, 64, 26, 50); x.closePath(); f(hide);
  x.beginPath(); x.moveTo(140, 34); x.bezierCurveTo(164, 34, 174, 54, 188, 78); x.bezierCurveTo(186, 92, 172, 92, 165, 82); x.bezierCurveTo(150, 74, 142, 66, 138, 52); x.closePath(); f(hide);
  x.beginPath(); x.moveTo(154, 48); x.bezierCurveTo(176, 40, 194, 28, 190, 0); x.bezierCurveTo(208, 28, 192, 58, 162, 60); x.closePath(); f(bone);
  x.beginPath(); x.moveTo(28, 50); x.bezierCurveTo(6, 44, 16, 20, 0, 14); x.lineWidth = 5; x.strokeStyle = hide; x.stroke();
}
const worn = (x: X, w: number, h: number, seed: number, back = 'rgba(121,80,57,.55)') => { const r = dice(seed); x.fillStyle = back; for (let i = 0; i < 90; i++) x.fillRect(r() * w, r() * h, 3 + r() * w * 0.05, 1 + r() * h * 0.02); x.fillStyle = 'rgba(255,236,196,.2)'; for (let i = 0; i < 9; i++) x.fillRect(0, r() * h, w, 1 + r() * 3); };
/** The rodeo: a champion, a planet, a crowd of stars. */
const rodeo = (w: number, h: number, kind = 0) => canvas(w, h, (x) => {
  const g = x.createLinearGradient(0, 0, 0, h); [['#2f6d78', '#76bcc0', '#f2d49a'], ['#b5472f', '#e6a052', '#f5d28a'], ['#3a3458', '#a8506a', '#f0b070']][kind].forEach((c, i) => g.addColorStop(i / 2, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const cx = w * 0.6, cy = h * 0.44, R = Math.min(w, h) * 0.38;
  x.save(); x.globalAlpha = 0.3; x.fillStyle = '#fff2cc'; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, w, (i * Math.PI) / 7, (i * Math.PI) / 7 + 0.22); x.fill(); } x.restore();
  x.fillStyle = '#f5c563'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.save(); x.clip(); x.fillStyle = '#e0953c'; for (let i = 0; i < 6; i++) x.fillRect(cx - R, cy - R + i * R * 0.36, R * 2, R * 0.13); x.restore();
  x.strokeStyle = '#fbe8bc'; x.lineWidth = h * 0.03; x.beginPath(); x.ellipse(cx, cy, R * 1.7, R * 0.3, -0.22, 0.1, Math.PI - 0.1); x.stroke();
  x.fillStyle = '#7d2f22'; x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * 0.72); x.lineTo(w * 0.1, h * 0.72); x.lineTo(w * 0.14, h * 0.82); x.lineTo(w * 0.8, h * 0.84); x.lineTo(w * 0.84, h * 0.66); x.lineTo(w, h * 0.66); x.lineTo(w, h); x.fill();
  const k = Math.min(w / 250, h / 150); x.save(); x.translate(w * 0.5 - 100 * k, h * 0.93 - 114 * k); x.scale(k, k); bull(x, '#2c1a22', '#fff0cc', kind === 1 ? '#fff0cc' : undefined); x.fillStyle = '#ffcf5a'; x.beginPath(); x.arc(176, 88, 6, 0, 7); x.fill(); x.restore();
  x.strokeStyle = '#fbe8bc'; x.lineWidth = h * 0.035; x.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
  worn(x, w, h, 5 + kind);
});
const wanted = (kind: number) => canvas(96, 128, (x) => {
  x.fillStyle = ['#e8d3a0', '#dcc08c', '#efe0b8'][kind]; x.fillRect(0, 0, 96, 128); x.fillStyle = '#5a3524'; x.fillRect(12, 9, 72, 11); x.fillRect(20, 100, 56, 6); x.fillRect(30, 111, 36, 8); x.strokeStyle = '#5a3524'; x.lineWidth = 2; x.strokeRect(16, 26, 64, 66);
  x.save(); if (kind === 0) { x.translate(18, 40); x.scale(0.3, 0.3); bull(x, '#5a3524', '#f8ecc8'); } else { x.beginPath(); x.arc(48, 62, 15, 0, 7); x.fill(); x.fillRect(kind === 1 ? 20 : 26, 48, kind === 1 ? 56 : 44, 5); x.fillRect(35, 34, 26, 16); x.beginPath(); x.ellipse(48, 92, 24, 14, 0, Math.PI, 0); x.fill(); } x.restore(); worn(x, 96, 128, 31 + kind, 'rgba(90,53,36,.18)');
});
/** Shop signs without a word on them. */
const board = (kind: string) => canvas(256, 128, (x) => {
  x.fillStyle = ({ mug: '#8e3426', star: '#2f5560', crate: '#c98a3c', shoe: '#5a3a2a', pump: '#3f8f92', bolt: '#d8a83c' } as Record<string, string>)[kind]; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#f6e6c4'; x.lineWidth = 7; x.strokeRect(9, 9, 238, 110); x.fillStyle = x.strokeStyle = '#f6e6c4';
  if (kind === 'mug') { x.fillRect(100, 46, 46, 54); x.lineWidth = 8; x.strokeRect(146, 58, 20, 26); for (const [a, b, r] of [[104, 42, 13], [124, 36, 16], [143, 43, 12]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.fillStyle = '#d8902c'; x.fillRect(106, 58, 34, 36); }
  if (kind === 'star') { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 21 : 46, a = (i * Math.PI) / 5; x.lineTo(128 + Math.sin(a) * r, 67 - Math.cos(a) * r); } x.fill(); x.fillStyle = '#2f5560'; x.beginPath(); x.arc(128, 66, 10, 0, 7); x.fill(); }
  if (kind === 'crate') { x.save(); x.translate(80, 16); brand(x, '#5a2c1c'); x.restore(); }
  if (kind === 'shoe') { x.lineWidth = 17; x.beginPath(); x.arc(128, 58, 30, Math.PI * 0.8, Math.PI * 2.2); x.lineTo(146, 104); x.moveTo(104, 76); x.lineTo(110, 104); x.stroke(); }
  if (kind === 'pump') { x.beginPath(); x.arc(128, 48, 25, 0, 7); x.fill(); x.fillRect(110, 62, 36, 46); x.fillStyle = '#c04a30'; x.beginPath(); x.moveTo(128, 30); x.quadraticCurveTo(150, 62, 128, 64); x.quadraticCurveTo(106, 62, 128, 30); x.fill(); }
  if (kind === 'bolt') { x.fillStyle = '#5a2c1c'; x.beginPath(); for (const [a, b] of [[140, 18], [96, 72], [124, 72], [112, 112], [162, 54], [132, 54]]) x.lineTo(a, b); x.fill(); }
  worn(x, 256, 128, kind.length * 7 + 3, 'rgba(60,34,30,.4)');
});
const windowPane = (lit: boolean) => canvas(64, 64, (x) => { x.fillStyle = lit ? '#ffcf74' : '#24363f'; x.fillRect(0, 0, 64, 64); x.fillStyle = lit ? '#e8923a' : '#3f646c'; x.beginPath(); x.moveTo(0, 64); x.lineTo(0, 30); x.lineTo(40, 64); x.fill(); x.fillStyle = lit ? '#a8432c' : '#d9c39a'; x.fillRect(0, 0, 11, 64); x.fillRect(53, 0, 11, 64); x.fillStyle = '#6d4632'; x.fillRect(29, 0, 6, 64); x.fillRect(0, 29, 64, 6); });

// ───────────── Paint ─────────────

const clock = { value: 0 };
const shared: { brand?: THREE.Texture; poster?: THREE.Texture } = {};
/** Every solid surface out here. */
export function surface() {
  shared.brand ??= canvas(128, 128, (x) => { x.translate(14, 14); brand(x, '#fff'); });
  shared.poster ??= rodeo(1024, 640);
  return painted('frontier', { uBrand: { value: shared.brand }, uPoster: { value: shared.poster }, uT: clock }, `uniform sampler2D uBrand, uPoster; uniform float uT;
        const vec3 SAND = ${glsl(F.sand)}, SUN = ${glsl(F.sun)}, ORANGE = ${glsl(F.orange)}, RED = ${glsl(F.red)}, SHADE = ${glsl(F.shade)}, WOOD = ${glsl(F.wood)}, TURQ = ${glsl(F.turq)}, BONE = ${glsl(F.bone)}, RUST = ${glsl(F.rust)}, IRON = ${glsl(F.iron)};
        // Layers laid down one sea at a time: thick pale sandstone over thin red shale.
        vec3 strata(vec3 p, float along) {
          float y = p.y + soft(p.xz * .045) * 5. + soft(p.xz * .3) * .7; y += soft(vec2(y * .16, 4.)) * 7.;
          float b = y / 3.1, i = floor(b), f = fract(b), k = h1(i + 3.);
          vec3 c = k < .5 ? mix(ORANGE, SUN, .38 + k * .3) : k < .8 ? ORANGE * 1.04 : k < .9 ? mix(SUN, SAND, .2) : mix(ORANGE, RED, .7);
          c = mix(c, RED, smoothstep(-10., -30., y) * .6);
          // A dark parting under each layer, and one bright one now and then.
          float far = 1. - smoothstep(.2, .7, fwidth(b));
          c *= 1. - smoothstep(.12, .03, f) * .26 * far; c = mix(c, SAND, step(.8, h1(i + 9.)) * smoothstep(.04, .0, abs(f - .6)) * .6 * far);
          // Rain stains, and here and there a crack that runs the height of the face.
          float drip = soft(vec2(along * .8, p.y * .06)); c = mix(c, RED * .7, smoothstep(.6, .8, drip) * .45);
          float seam = along / 7.3 + soft(vec2(p.y * .22, floor(along / 7.3))) * .5; c *= 1. - stripe(seam, .012) * step(.42, soft(vec2(floor(seam + .5) * 3.7, p.y * .11))) * .45 * far;
          return c * (1. + brush(vec2(along, p.y)) * .2);
        }
        vec3 planks(vec2 p, float w, vec3 a) { float x = p.x / w, i = floor(x); vec3 c = a * (.8 + h1(i + 2.) * .42); c *= 1. + grain(vec2(p.x * 3., p.y * .35), 3.) * .3; float n = p.y / 3.1 + h1(i) * 3.; c *= 1. - max(stripe(x, .045), stripe(n, .012)) * .52; return c; }
        // Sheet iron: ridges, laps, and wherever the paint has given up.
        vec3 tin(vec2 p, vec3 a) { float x = p.x / .42, r = fract(x), f = smoothstep(.3, .9, fwidth(x)); vec3 c = a * mix(mix(.8, 1.12, smoothstep(.0, .5, r) * smoothstep(1., .5, r) * 2.), .97, f); vec2 sh = vec2(p.x / 2.52, p.y / 3.6); float o = h2(floor(sh)); c = mix(c, c * .86, step(.6, o)); float e = soft(p * .5) * .75 + soft(p * 1.9) * .25 + (o - .5) * .3; c = mix(c, RUST * (.9 + r * .3), smoothstep(.62, .67, e)); return c * (1. - max(stripe(sh.x, .012), stripe(sh.y, .012)) * .4); }
        vec2 longSide(vec2 p, float a, float b) { return a > b ? p : p.yx; }
        vec3 plates(vec2 p, vec3 a, float id) { vec2 q = vec2(p.x / 2.6, p.y / 1.7); q.x += h1(floor(q.y) + id) * .6; vec2 i = floor(q), f = fract(q); vec3 c = a * (.9 + h2(i + id) * .2); c = mix(c, TURQ * .8, step(.84, h2(i + id + 4.))); float e = soft(p * .42 + id) * .75 + soft(p * 1.7) * .25; c = mix(c, RUST, smoothstep(.62, .66, e)); c = mix(c, c * vec3(.86, .74, .62), smoothstep(.54, .6, e) * .8); vec2 d = min(f, 1. - f) * vec2(2.6, 1.7); float g = min(d.x, d.y), w = fwidth(p.x) + fwidth(p.y); c *= 1. - (1. - smoothstep(.02, .035 + w, g)) * .5 * (1. - smoothstep(.2, .7, w)); vec2 rv = abs(fract(p / .43) - .5); c *= 1. + (1. - smoothstep(.1, .16, length(rv))) * step(g, .24) * step(.1, g) * .22 * (1. - smoothstep(.05, .2, w)); return c; }
        vec3 ground(vec3 p) {
          float n = soft(p.xz * .11) * .6 + soft(p.xz * .37) * .4, w = soft(p.xz * 1.9) * .6 + soft(p.xz * 6.) * .4;
          vec3 c = mix(SAND, SUN, smoothstep(.4, .66, n) * .55 + (w - .5) * .16);
          float r = sin((p.x * .5 + p.z * 1.1 + soft(p.xz * .35) * 5.) * 3.2); c *= 1. + r * .035 * smoothstep(.55, .4, n) * (1. - smoothstep(.3, 1., fwidth(p.x) * 3.));
          return c * (1. + brush(p.xz) * .1);
        }`, `
        if (skin == 20. || skin == 21.) {
          // Rubble at the foot of a cliff is still cliff.
          if (top && !(skin == 20. && gn.y < .93 && vP.y < -6.)) {
            base = ground(vP);
            if (skin == 20.) {
              // Baked mud wherever the wind has cleared the sand off.
              float bare = smoothstep(.55, .63, soft(vP.xz * .085 + 7.)) * step(-6., vP.y) * (vP.y > -1. && vP.y < 1. ? smoothstep(4.6, 6.6, abs(vP.x)) : 1.); if (bare > 0.) { vec2 cp = vP.xz * .7; float d = crack(cp), f = fwidth(cp.x) * 1.5; base = mix(base, mix(SUN, SAND, .35) * (.94 + h2(floor(cp)) * .06), bare * .8); base *= 1. - (1. - smoothstep(.03, .07 + f, d)) * bare * .26 * (1. - smoothstep(.08, .3, f)); }
              // The road through town, wide as a cattle drive.
              if (vP.y > -1. && vP.y < 1.) { float road = smoothstep(5.4, 3.6, abs(vP.x + sin(vP.z * .13) * .8 + (soft(vP.xz * .8) - .5) * 1.6)) * step(-41., vP.z); base = mix(base, mix(SUN, ORANGE, .3) * (1. + brush(vP.xz) * .16), road * .62); base *= 1. - stripe((abs(vP.x + sin(vP.z * .13) * .8) - 1.5) / 40., .0035) * road * .26; }
            } else { base = mix(base, mix(SUN, ORANGE, .35), .55); base *= 1. - step(.7, soft(vP.xz * vec2(1.6, .7))) * .1; }
          } else {
            base = strata(vW, along);
            // Loose stuff lies where it can.
            float lie = smoothstep(.3, .6, gn.y); base = mix(base, mix(ORANGE, SUN, .5) * (1. + brush(vP.xz) * .2), lie * .75);
          }
          if (gn.y < -.3) { base = mix(SHADE, RED, .5); glow += ${glsl(0x4a2030)} * .5; }
          
        } else if (skin == 22.) {
          bool longX = vBox.w > vExt.x; vec2 p = top ? (longX ? vP.zx : vP.xz) : (vExt.y > max(vBox.w, vExt.x) * 1.2 ? vec2(along, vP.y) : vec2(vP.y, along));
          if (top && r > .1 && abs(vBox.w - vExt.x) < .01 && vExt.y < 1.) p = vP.xz;
          base = planks(p, .46, top ? mix(WOOD, SUN, .42) * 1.12 : WOOD * 1.05);
          if (!top && vP.y < 1.2 && vP.y > -.1) base = mix(base, SUN, smoothstep(.9, .0, vP.y) * .35);
        } else if (skin == 23.) {
          float k = vBox.z < 0. ? 1. : vBox.x > 40. ? 2. : 0.;
          vec3 paint = k == 1. ? ${glsl(0x9c4530)} : k == 2. ? ${glsl(0x6f7f78)} : ${glsl(0x4f8a8c)};
          if (top) { base = tin(longSide(vP.xz, vBox.w, vExt.x), k == 1. ? ${glsl(0x9aa8a0)} : ${glsl(0xb7b29a)}); base = mix(base, WOOD * 1.25, step(rim, .32)); }
          else {
            base = planks(vec2(along, vP.y), .55, WOOD * 1.25); float left = soft(vec2(along * 1.3, vP.y * .5) + id) * .6 + soft(vec2(along * 5., vP.y * 1.4)) * .4; base = mix(base, paint * (.86 + h1(floor(along / .55) + 2.) * .22), smoothstep(.66, .54, left + smoothstep(1.4, .0, q.y) * .3)); base *= 1. - stripe(along / .55, .045) * .3;
            base = mix(base, mix(SAND, WOOD, .35), max(step(hw - .34, abs(q.x)), step(vExt.y - .42, q.y))); base *= 1. - ring(q.y, vExt.y - .44, .03) * .4;
            base = mix(base, SUN * .95, smoothstep(.75, .0, q.y) * .55);
          }
        } else if (skin == 24.) {
          // Mud brick under whatever plaster is left.
          vec2 p = top ? vP.xz : vec2(along, vP.y), b = vec2(p.x / .9, p.y / .42); b.x += floor(b.y) * .5; float gap = max(stripe(b.x, .05), stripe(b.y, .09)), off = smoothstep(.6, .64, soft(p * .55 + 3.) * .6 + soft(p * 1.9) * .4);
          vec3 brick = mix(ORANGE, SUN, .3 + h2(floor(b)) * .35) * (1. - gap * .35), plaster = mix(BONE, SUN, .34) * (1. + brush(p) * .1);
          base = mix(plaster, brick, top ? off * .5 : off);
          if (top) { base = mix(plaster, SUN, .3); base = mix(base, brick, off * .6); base = mix(base, BONE * .96, step(rim, .5)); }
          else { base = mix(base, RED * 1.2, step(q.y, 1.1) * step(-.5, vP.y) * (1. - off * .6) * .75); base = mix(base, SUN, smoothstep(.5, .0, q.y) * .4 * step(-.5, vP.y)); if (vP.y < -1.) base = mix(base, SHADE, .35); }
        } else if (skin == 25.) {
          vec2 p = top ? vP.xz : vec2(along, vP.y); base = plates(p, BONE * .84, floor(vBox.x + .5));
          if (!top) { base = mix(base, ${glsl(0xb5472f)} * (.9 + grain(p, 2.) * .3), step(abs(q.y - vExt.y * .66), .42) * .85); base = mix(base, SUN, smoothstep(.7, .0, q.y) * .5 * step(-.5, vP.y) * step(vP.y, 2.)); }
          else base = mix(base, IRON * 1.6, step(rim, .28) * .8);
        } else if (skin == 26.) {
          // Freight, stamped with the horns.
          vec2 p = top ? rel.xz : vec2(q.x, q.y - vExt.y * .5), h = top ? vec2(vBox.w, vExt.x) : vec2(hw, vExt.y * .5), d = h - abs(p); float e = min(d.x, d.y), w = min(.34, min(h.x, h.y) * .28);
          base = planks(top ? p.yx : p, .42, mix(WOOD, SUN, .32) * 1.05); base = mix(base, WOOD * 1.12 * (1. + grain(p, 4.) * .2), step(e, w)); base *= 1. - ring(e, w, .025) * .5;
          float z = min(h.x, h.y) * 1.15; vec2 u = p / z * .5 + .5; if (top) u = 1. - u; if (z > .7) base = mix(base, SHADE * .7, texture2D(uBrand, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5) * .82);
        } else if (skin == 27.) {
          if (top) { base = planks(vP.xz, .6, mix(WOOD, SUN, .45) * 1.12); base = mix(base, IRON * 1.5, ring(r, 7.1, .16)); }
          else {
            float a = ang * 7.4; base = planks(vec2(a, vP.y), .62, mix(WOOD, SUN, .25)); for (int i = 0; i < 3; i++) base = mix(base, IRON * 1.3, ring(q.y, .7 + float(i) * 2., .13));
            // The mark, as big as a house, on all four sides.
            vec2 u = vec2((fract(ang * 4. / 6.2832 + .5) - .5) * 11.6 / 4.3 + .5, (q.y - .45) / 4.5); base = mix(base, BONE * .95, texture2D(uBrand, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5) * smoothstep(.72, .6, soft(vec2(a * 2., vP.y * 2.))) * .92);
          }
        } else if (skin == 28.) {
          if (top) {
            // Raked, and then charged over.
            base = ground(vP * 1.3) * vec3(1., .96, .9); float a = r + sin(ang * 5.) * .3; base *= 1. - (stripe(a / .8, .12) * .07) * (1. - smoothstep(9., 5., r) * .5);
            vec2 u = rel.xz / 13. + .5; float mk = texture2D(uBrand, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5); float dust = smoothstep(.7, .5, soft(vP.xz * 1.1) * .6 + soft(vP.xz * 3.7) * .4); base = mix(base, mix(ORANGE, RED, .4), mk * dust * .62); base = mix(base, mix(ORANGE, RED, .4), max(ring(r, 8.2, .16), ring(r, 21., .12)) * dust * .7);
          } else base = strata(vW, ang * 25.);
        } else if (skin == 29.) {
          // Boards bolted over railway iron. He has been through them before.
          float a = ang * 24.; if (top) base = IRON * 1.7 * (1. + brush(vP.xz) * .3);
          else { float bay = floor(ang * 12. / 6.2832 + .5); base = planks(vec2(vP.y, a), .74, WOOD * 1.3); vec3 coat = mod(bay, 2.) > .5 ? ${glsl(0xb5472f)} : BONE * .95; float wear = soft(vec2(a * .55, vP.y * 1.1)) * .75 + soft(vec2(a * 2., vP.y * 3.)) * .25; base = mix(base, coat * (1. + brush(vec2(a, vP.y)) * .14), smoothstep(.66, .63, wear + (1. - smoothstep(.2, 1.3, q.y)) * .16) * .94); base = mix(base, coat, .3);
            // Where somebody has been practising: three furrows, right through the paint.
            float bx = (fract(ang * 12. / 6.2832 + .5) - .5) * 12.56; if (h1(bay + 4.) < .3) for (int i = 0; i < 3; i++) { float u = bx + 1.6 - float(i) * 1.1 - (q.y - 1.2) * .7, w = .17 * smoothstep(.25, .8, q.y) * smoothstep(vExt.y - .15, vExt.y - .8, q.y); base = mix(base, SHADE * .8, step(abs(u), w)); base = mix(base, SUN * 1.1, step(abs(u - w - .05), .05) * step(.02, w)); } base *= 1. - stripe(vP.y / .74, .05) * .3; float post = abs(fract(ang * 24. / 6.2832) - .5); base = mix(base, IRON * 1.5, step(.465, post)); base = mix(base, SUN, smoothstep(.6, .0, q.y) * .5); }
        } else if (skin == 30.) {
          vec2 u = vec2(q.x / hw * .5 + .5, q.y / vExt.y);
          if (!top && hw > 3. && gn.z > .5) { base = texture2D(uPoster, u).rgb; base = mix(base, base * vec3(1.05, .98, .86) + .05, .6); base *= 1. - max(stripe(u.x * 5., .008), stripe(u.y * 3., .008)) * .3; } else base = planks(top ? vP.xz : vec2(along, vP.y), .7, WOOD);
        } else if (skin == 31.) { base = mix(BONE * .95, ${glsl(0xb5472f)}, step(.5, fract(vP.y / 5.))); base = mix(base, RUST, smoothstep(.58, .7, soft(vec2(ang * 2., vP.y * .8)) * .6 + soft(vec2(ang * 5., vP.y * 2.)) * .4)); if (top) base = IRON * 1.6; }
        else {
          // Reinforced gate: ribs, rivets, hazard paint, and dents from the inside.
          float dent = soft(vP.xy * .8 + vP.z); base = IRON * (1.9 + dent * .8) * (1. + brush(vec2(vP.x + vP.z, vP.y)) * .2); base = mix(base, RUST, smoothstep(.55, .7, dent) * .7); base *= 1. - max(stripe(q.x / 1.5, .03), stripe(q.y / 1.75, .03)) * .5; float e = min(hw - abs(q.x), min(q.y, vExt.y - q.y)); if (vExt.y > 2.) { base = mix(base, step(.5, fract((q.x + q.y) * .8)) > .5 ? ${glsl(0xd8a030)} : IRON * .9, step(q.y, 1.) * step(.25, q.y)); vec2 u = vec2(q.x / 4.6 + .5, (q.y - 1.7) / 4.6); base = mix(base, BONE, texture2D(uBrand, u).a * step(abs(u.x - .5), .5) * step(abs(u.y - .5), .5) * .85); } else base = mix(base, step(.5, fract(vP.x * .7 + vP.y * .7)) > .5 ? ${glsl(0xd8a030)} : IRON, .85); base *= 1. - ring(e, .12, .03) * .4;
        }
        // Whatever the sun misses goes violet, and the canyon keeps its own dusk.
        base *= mix(vec3(.66, .5, .74), vec3(1.), lit);
        // Clouds go over, slowly.
        base *= mix(vec3(1.), vec3(.8, .72, .88), smoothstep(.56, .64, soft(vW.xz * .017 + vec2(uT * .02, uT * .011)) * .75 + soft(vW.xz * .06 + uT * .03) * .25) * lit * step(-13., vW.y));
        if (skin == 20. || skin == 28.) base = mix(base, base * vec3(.5, .4, .72) + SHADE * .12, smoothstep(-6., -34., vW.y) * .8);
        // Down the well there's no sun, only lamps.
        { float in0 = step(-37., vW.x) * step(vW.x, -4.9) * step(-18.1, vW.z) * step(vW.z, 17.1) * step(-14.3, vW.y) * step(vW.y, -8.4);
          if (in0 > .5) { float warm = 0.; ${LAMPS.map(([x, z]) => `warm += pow(max(0., 1. - distance(vW, vec3(${x.toFixed(1)}, -11., ${z.toFixed(1)})) / 11.), 2.);`).join(' ')} vec3 was = base; float sky = max(0., 1. - length(vW.xz - vec2(-13., 10.)) / 5.) * .5; base = was * vec3(.3, .24, .42) * (1. + sky); glow += was * (vec3(1., .56, .24) * min(1.1, warm) * .8 + vec3(.05, .04, .1)); } }`, 'ext.w > 21.5 && abs(ext.w - 28.) > .5 ? .02 : 0.');
}

// ───────────── Sky ─────────────

function heavens() {
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: clock, uDice: diceTex },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform float t; ${BRUSHES}
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      vec3 air(float y) { vec3 c = mix(${glsl(0x2f5d92)}, ${glsl(F.indigo)}, smoothstep(.3, .85, y)); c = mix(${glsl(F.turq)}, c, smoothstep(.03, .4, y)); return mix(${glsl(F.haze)}, c, smoothstep(-.06, .12, y)); }
      void ball(inout vec3 c, vec3 n, vec3 P, float R, vec3 a, vec3 b, float bands, float fog) {
        vec3 U = normalize(cross(P, vec3(.3, 1., 0.))), W = cross(U, P); vec2 p = vec2(dot(n, U), dot(n, W)) / R; float r = length(p); if (dot(n, P) < 0. || r > 1.) return;
        float z = sqrt(1. - r * r), lit = dot(vec3(p, z), normalize(vec3(.62, .5, .45))), y = p.y - z * .1 + (soft(vec2(p.x * 3., p.y * 9.)) - .5) * .05;
        vec3 k = mix(a, b, floor(soft(vec2(y * bands, 3.)) * 5.) / 4. * .75); k = mix(k, b, stripe(y * bands * .37, .04) * .5);
        // Its own storm.
        k = mix(k, b * .82, (1. - smoothstep(.8, 1., length((p - vec2(-.28, -.3)) * vec2(5., 11.)))) * step(4., bands));
        // Three steps from lit to lost, like everything else.
        float st = lit < .02 ? .16 : lit < .3 ? .62 : 1.; k *= st; vec3 sky = air(n.y); k = mix(k, sky, lit < .02 ? .72 : fog); c = mix(c, k, (1. - smoothstep(.992, 1., r)) * smoothstep(-.03, .07, n.y));
      }
      void main(){
        vec3 n = normalize(d); float y = n.y; vec3 c = air(y);
        vec3 q = n * 80., i = floor(q); float s = h3(i), near = length(fract(q) - .5 - (vec3(h3(i + 1.), h3(i + 2.), h3(i + 3.)) - .5) * .6);
        c += vec3(.8, .85, .8) * step(.972, s) * smoothstep(.15, .04, near) * smoothstep(.18, .6, y);
        vec3 P = normalize(vec3(-.38, .15, -.92)); float R = .3;
        // Rings: the far half goes behind, the near half in front.
        vec3 U = normalize(cross(P, vec3(.3, 1., 0.))), W = cross(U, P); vec2 p = vec2(dot(n, U), dot(n, W)) / R; float e = length(vec2(p.x, p.y * 4.6));
        float band = step(1.32, e) * step(e, 2.2) * (1. - step(1.8, e) * step(e, 1.9)) * (e < 1.55 ? .62 : 1.); band *= smoothstep(-.02, .06, y) * step(0., dot(n, P)); vec3 rc = mix(${glsl(0xf8dfa6)}, ${glsl(0xd89a5c)}, step(1.9, e) + step(e, 1.55));
        float shade = step(length(p - vec2(-.5, -.1) * abs(p.x)), 1.) ;
        c = mix(c, rc, band * .8 * step(0., p.y));
        ball(c, n, P, R, ${glsl(0xffd884)}, ${glsl(0xcf7f3c)}, 9., .06);
        c = mix(c, rc, band * .86 * step(p.y, 0.));
        ball(c, n, normalize(vec3(.62, .5, -.6)), .045, ${glsl(0xe8d8c0)}, ${glsl(0xb09a98)}, 2., .2); ball(c, n, normalize(vec3(.8, .3, .55)), .085, ${glsl(0xd87a58)}, ${glsl(0xa85040)}, 3., .25);
        // Long thin cloud, brushed on.
        vec2 w = vec2(n.x * 5. - n.z * 3.4 + t * .004, y * 34. + n.x * 2.); float cl = soft(w) * .6 + soft(w * vec2(2.6, 2.7)) * .4; c = mix(c, ${glsl(0xfbe9c8)}, smoothstep(.62, .7, cl) * smoothstep(.05, .1, y) * smoothstep(.34, .2, y) * .75);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  // Last of the solid things and as far off as can be, so only the sky you can see gets painted.
  s.renderOrder = 50; s.frustumCulled = false;
  return s;
}

// ───────────── The place ─────────────

export class Frontier implements Stage {
  root = new THREE.Group();
  sky = heavens();
  fog = new THREE.Fog(F.haze, 120, 430);
  hemi = { sky: 0xc4b0f8, ground: 0xb07068, power: 1.3 };
  sun = { color: 0xfff0d0, power: 2.7 };
  ring = { color: 0x2c1a22, opacity: 0.75 };
  private dummy = new THREE.Object3D();
  private dust: THREE.InstancedMesh;
  private buzzards!: THREE.InstancedMesh;
  private devils: THREE.Mesh[] = [];
  private weeds: THREE.Object3D[] = [];
  private ships: THREE.Object3D[] = [];
  private beasts: { pos: THREE.Vector3; yaw: number }[] = [];
  private herd: { head: THREE.Object3D; tail: THREE.Object3D; k: number }[] = [];

  constructor(private level: HubLevel) {
    this.beasts = level.props.filter((q) => q.kind === 'beast');
    this.land(); this.town();
    const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), cel(0xe9bd84, { transparent: true, opacity: 0.8 }), 26); puff.frustumCulled = false; this.dust = puff; this.root.add(puff);
  }
  surface() { return surface(); }
  look(l: string | undefined): Skin { return l === 'gate' || l === 'door' ? 'gate' : l === 'bomb' || l === 'none' ? 'clear' : 'timber'; }

  /** Everything the town stands on, and everything on the horizon. */
  private land() {
    // The rock you can touch comes from the game itself, so what you see is what you stand on.
    const near = rocks(this.level.arena.pos), rock: THREE.BufferGeometry[] = [...near.solid, ...near.drawn], put = (line: Pt[], top: number, o: Parameters<typeof crag>[3] = {}) => rock.push(crag(line, top, FLOOR - 4, { seed: rock.length + 3, ...o }));
    // Out there. Two mittens stand either side of the ring, and there's an arch off to the east.
    const far = (x: number, z: number, r: number, top: number, squash = 1, turn = 0, o: Parameters<typeof crag>[3] = {}) => put(circle(x, z, r, 11, squash, turn), top, { cap: true, flare: r * 0.9, jag: r * 0.11, step: r * 0.5, ledge: r * 0.05, cliff: 0.56, ...o });
    far(-150, -226, 30, 34, 0.7); far(-112, -236, 5, 26, 1, 0.4); far(70, -238, 26, 34, 0.6, 0.3); far(38, -236, 5, 25); far(-52, -250, 20, 2, 0.7); far(-8, -262, 24, -6, 0.6);
    far(150, -190, 20, 30); far(196, -120, 34, 58, 0.55, 1.2); far(232, 30, 26, 36); far(190, 128, 40, 50, 0.6, 0.6); far(96, 176, 22, 26, 0.8); far(20, 206, 34, 40, 0.5); far(-78, 184, 6, 30); far(-150, 150, 36, 48, 0.6, -0.5);
    for (let i = 0; i < 26; i++) { const a = i * 2.4 + 0.3, r = 285 + (i % 4) * 22; far(Math.sin(a) * r, Math.cos(a) * r, 18 + (i % 5) * 7, (Math.cos(a) < -0.6 ? -14 : 6) + ((i * 7) % 11) * (Math.cos(a) < -0.6 ? 1.6 : 4), 0.6, i); }
    const all = join(rock); dress(all, [{ g: all, skin: 'rock' }]);
    const stone = new THREE.Mesh(all, surface()); stone.receiveShadow = true; this.root.add(stone);

    // The desert floor: dunes, a river that isn't there any more.
    const wide = new THREE.PlaneGeometry(860, 860, 43, 43).rotateX(-Math.PI / 2).toNonIndexed(), p = wide.getAttribute('position'), out: number[] = [];
    // Inside the walls it's the ground you walk on. Outside, only scenery.
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; if (x > LAND.x0 && x < LAND.x1 && z > LAND.z0 && z < LAND.z1) continue; for (let k = 0; k < 3; k++) out.push(p.getX(i + k), FLOOR - 0.4, p.getZ(i + k)); }
    const flat0 = floor(), have = flat0.getAttribute('position').array; const sea = new THREE.BufferGeometry(); sea.setAttribute('position', new THREE.Float32BufferAttribute([...have, ...out], 3)); sea.computeVertexNormals();
    const sand = cel(0xffffff); sand.onBeforeCompile = (s) => { s.uniforms.uDice = diceTex;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; ${BRUSHES}`).replace('#include <color_fragment>', `#include <color_fragment>
        float n = soft(vP.xz * .02) * .6 + soft(vP.xz * .06) * .4; vec3 c = mix(${glsl(F.sun)}, ${glsl(0xd98246)}, smoothstep(.4, .62, n)); c = mix(c, ${glsl(F.sand)}, smoothstep(.6, .72, soft(vP.xz * .013 + 9.)) * .7);
        c *= 1. + sin(vP.x * .5 + soft(vP.xz * .05) * 14.) * .04;
        float bed = abs(vP.x + 72. + sin(vP.z * .021) * 26. + sin(vP.z * .06) * 6.), dry = smoothstep(13., 11., bed); if (dry > 0.) { float d = crack(vP.xz * .16); c = mix(c, ${glsl(0xf6e2b4)} * (.8 + .2 * smoothstep(.04, .1, d)), dry); } c *= 1. - ring(bed, 12.8, .9) * .3;
        // Something heavy goes round and round out there.
        vec2 rg = abs(vP.xz - vec2(-4., 84.)) / vec2(33., 14.); float tr = abs(pow(pow(rg.x, 4.) + pow(rg.y, 4.), .25) - 1. - (soft(vP.xz * .3) - .5) * .06); c *= 1. - smoothstep(.2, .1, tr) * .2;
        // The sides of the gorge are banded rock, going down into the dark.
        if (vP.y < -19.5) { float y = vP.y + soft(vP.xz * .06) * 5., k = fract(y * .13); c = mix(mix(${glsl(F.orange)}, ${glsl(F.red)}, step(.45, k)), ${glsl(F.shade)}, step(.86, k) * .6); c = mix(c, ${glsl(F.shade)} * .5, smoothstep(-26., -58., vP.y) * .92); }
        diffuseColor.rgb = c;`);
    };
    const flat = new THREE.Mesh(sea, sand); flat.receiveShadow = true; this.root.add(flat);

    // A ship nobody came back for, up to its ribs in sand.
    const bone = cel(0xb9a88c), hull = cel(0xb27a5c), hulk = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(facet(g), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); hulk.add(o); };
    for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(11 - Math.abs(i - 3) * 0.9, 0.8, 5, 14, Math.PI), bone, i * 7 - 24, -1.4, 0, 0, Math.PI / 2, 0);
     add(new THREE.CylinderGeometry(2.6, 8, 20, 4).scale(0.16, 1, 1), hull, 42, 14, 0, 0, 0, -0.35); add(new THREE.CylinderGeometry(2.7, 3.4, 2.4, 4).scale(0.17, 1, 1), bone, 45, 20.6, 0, 0, 0, -0.35); add(new THREE.ConeGeometry(8, 20, 9), hull, -38, 1, 0, 0, 0, Math.PI / 2 + 0.2);
    // The stern: painted once, portholes, three cold engines, all of it going under.
    { const tail = new THREE.Group(), cream = cel(0xe6d0a4), rust = cel(0x9c4a30), dark = cel(0x3a2a34), bell = cel(0x6e5a60), on = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y = 0, z = 0) => { const o = new THREE.Mesh(facet(g), m); o.position.set(x, y, z); tail.add(o); }, hoop = (r0: number, r1: number, l: number) => new THREE.CylinderGeometry(r0, r1, l, 14).rotateZ(-Math.PI / 2);
      tail.position.set(38, 0, 0); hulk.add(tail); on(hoop(11, 9.2, 24), hull, 0); on(hoop(10.05, 9.75, 3), cream, -4.4); on(hoop(10.3, 10.1, 1.8), rust, -1.6); on(hoop(11.5, 11.4, 1.6), rust, 11.6); on(hoop(9.8, 9.8, 0.4), dark, 12.4); for (const d of [-9.6, 2.6, 7.4]) on(hoop(10.2 + d * 0.075, 10.2 + d * 0.075, 0.35), dark, d);
      for (const [y, z] of [[5, 0], [-1.6, 4.9], [-1.6, -4.9]]) { on(hoop(4, 2.4, 4.4), bell, 14.2, y, z); on(hoop(3.4, 3.4, 0.2), dark, 16.4, y, z); }
      for (const d of [-1, 5, 10]) for (const s of [-1, 1]) { const r = 10.1 + d * 0.075, a = 0.62; for (const [q, m, h] of [[1.35, cream, 0], [0.95, dark, 0.25]] as const) on(new THREE.CylinderGeometry(q, q, 0.6, 9).rotateX(s * (Math.PI / 2 - a)), m, d, Math.sin(a) * (r + h), s * Math.cos(a) * (r + h)); } }
    fuse(hulk, true); hulk.position.set(WRECK.x, FLOOR, WRECK.z); hulk.rotation.y = WRECK.yaw; hulk.scale.setScalar(WRECK.k); this.root.add(hulk);

    // Things that grow here, on the desert floor and in the corners of town.
    const solid = this.level.ground.collider, down = new THREE.Vector3(0, -1, 0), roof = (x: number, z: number) => (solid.raycast(new THREE.Vector3(x, 120, z), down, 200) < 0 ? -99 : 120 - solid.hitT);
    /** Open sand: nothing overhead, not in anybody's way. */
    const bare = (x: number, z: number, m: number) => { if (brink(x, z) < 5 || Math.hypot((x - RING.x) / 40, (z - RING.z) / 22) < 1 || Math.hypot(x - PEN.x, z - PEN.z) < 18 || Math.hypot(x - POND.x, z - POND.z) < 9 || Math.hypot(x - WRECK.x, z - WRECK.z) < 44) return false; for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (Math.abs(roof(x + a, z + b) - height(x + a, z + b)) > 0.7) return false; return true; };
    // Ribbed, with flowers on the crown of every arm.
    const ribbed = (g: THREE.BufferGeometry, n: number) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), odd = Math.round((a / 6.28318) * n * 2) & 1; if (odd) { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.8); } } return g; };
    const green: THREE.BufferGeometry[] = [], bloom: THREE.BufferGeometry[] = [], cactus = (x: number, y: number, z: number, s: number, k: number) => {
      const g = [ribbed(new THREE.CylinderGeometry(0.46, 0.52, 4.4, 18, 1, true), 9).translate(0, 2.2, 0), ribbed(new THREE.SphereGeometry(0.46, 18, 3, 0, 6.28318, 0, 1.6), 9).translate(0, 4.4, 0)];
      for (const [X, Y] of [[0, 4.86], [1.25, 3.55], [-1.25, 3.75]].slice(0, 2 + (k % 2))) for (let i = 0; i < 4; i++) if ((i * 3 + k) % 4) bloom.push(new THREE.ConeGeometry(0.13, 0.2, 5).rotateX(Math.PI).translate(X + Math.sin(i * 1.7) * 0.17, Y, Math.cos(i * 1.7) * 0.17).rotateY(k * 1.7).scale(s, s, s).translate(x, y, z));
      for (const [d, h, l] of [[1, 1.7, 1.7], [-1, 2.4, 1.2]].slice(0, 1 + (k % 2))) g.push(new THREE.CylinderGeometry(0.27, 0.27, 1.2, 6).rotateZ(Math.PI / 2).translate(d * 0.7, h, 0), ribbed(new THREE.CylinderGeometry(0.3, 0.29, l, 14, 1, true), 7).translate(d * 1.25, h + l / 2 - 0.12, 0), ribbed(new THREE.SphereGeometry(0.3, 14, 3, 0, 6.28318, 0, 1.6), 7).translate(d * 1.25, h + l - 0.12, 0));
      for (const q of g) green.push(facet(q.rotateY(k * 1.7).scale(s, s, s).translate(x, y, z)));
    };
    CACTI.forEach(([x, y, z, s], i) => cactus(x, y, z, s, i));
    for (const [x, z, s, k] of [[-44.6, 27, 1.1, 0], [46.4, 53.4, 1.2, 1], [47.4, 30, 0.9, 2], [-42.6, -31, 1.1, 3], [43.6, -30, 1, 4], [-28, 46, 0.8, 5]]) cactus(x, 0, z, s, k);
    for (const [x, y, z, s, k] of [[63.4, 18, -51.6, 1, 1], [79, 18, -52, 0.8, 2], [57.4, 1, 88, 1, 1], [73, 1, 58.6, 0.8, 0], [-136, 10, -11, 0.7, 1]]) cactus(x, y, z, s, k);
    const plants = new THREE.Mesh(join(green), cel(F.cactus)); plants.castShadow = true; this.root.add(plants, new THREE.Mesh(join(bloom), cel(0xf0687a)));
    // Things that never grew on Earth: lantern stalks, fan coral, a barrel with a beak.
    const odd: THREE.BufferGeometry[][] = [[], [], []], grow = (x: number, y: number, z: number, s: number, k: number) => { const on = (g: THREE.BufferGeometry, m: number) => odd[m].push(g.scale(s, s, s).translate(x, y, z)), q = dice(Math.round(x * 7 + z * 13) + 900);
      if (k === 0) for (let i = 0; i < 5; i++) { const a = i * 1.26 + q(), l = 1.6 + q() * 2.4, u = Math.sin(a) * (0.3 + l * 0.22), w = Math.cos(a) * (0.3 + l * 0.22); on(taper([[0, 0, 0], [u * 0.5, l * 0.6, w * 0.5], [u, l, w]], [0.16, 0.1, 0.06], 5), 0); on(new THREE.SphereGeometry(0.42, 7, 5).scale(1, 1.3, 1).translate(u, l + 0.3, w), 1); }
      else if (k === 1) for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.42; on(new THREE.CircleGeometry(1, 5).scale(0.5, 1.7, 1).translate(0, 1.7, 0).rotateZ(a).rotateY(q() * 0.7 + x), 2); on(new THREE.CircleGeometry(1, 5).scale(0.5, 1.7, 1).translate(0, 1.7, 0).rotateZ(a).rotateY(q() * 0.7 + x + Math.PI), 2); }
      else { on(new THREE.SphereGeometry(1.1, 9, 6).scale(1, 0.85, 1).translate(0, 0.7, 0), 0); on(new THREE.ConeGeometry(0.75, 1.3, 7).translate(0, 1.9, 0), 2); for (let i = 0; i < 6; i++) on(new THREE.ConeGeometry(0.16, 0.7, 4).rotateX(1.9).translate(0, 0.8, 1.2).rotateY(i * 1.05), 1); } };
    { const q = dice(417); for (let i = 0; i < 46; i++) { const a = q() * 6.3, d = 50 + q() * 100, x = Math.sin(a) * d - 10, z = Math.cos(a) * d - 10, k = 0.9 + q() * 1.5; if (bare(x, z, 3)) grow(x, height(x, z), z, k, i % 3); } }
    for (const [x, z, s, k] of [[-45.4, 22, 0.8, 1], [-43.6, 45, 0.9, 0], [46.6, 24.4, 0.9, 0], [44.6, -27, 0.8, 1], [-45, -24, 0.9, 0], [-30.5, -38, 0.7, 1], [30, 54.6, 0.8, 2], [-47.6, 34, 0.7, 2]]) grow(x, 0, z, s, k);
    odd.forEach((l, i) => { const o = new THREE.Mesh(join(l), cel([0x3f7f86, 0xf0a0b8, 0x7a5a98][i], i === 1 ? { emissive: 0xa04060, emissiveIntensity: 0.25 } : { side: THREE.DoubleSide })); o.castShadow = true; this.root.add(o); });
    // And things that shouldn't: glass bulbs that lean after the planet.
    const stem: THREE.BufferGeometry[] = [], bulb: THREE.BufferGeometry[] = [];
    for (const [x, y, z] of [[-45.6, 0, 40], [38.8, 0, -33.8], [24, 0, 55], [-38, 0, -37.4], [-133, 10, -4.6], [79.4, 18, -38], [-47, -14, 5.4], [-48.6, -14, 15]]) for (let i = 0; i < 4; i++) { const h = 0.7 + ((i * 7) % 4) * 0.45, u = x + Math.sin(i * 2) * 0.6, w = z + Math.cos(i * 2) * 0.6; stem.push(new THREE.CylinderGeometry(0.05, 0.09, h, 5).translate(u, y + h / 2, w)); bulb.push(new THREE.OctahedronGeometry(0.3 - i * 0.03).scale(1, 1.5, 1).translate(u, y + h + 0.25, w)); }
    this.root.add(new THREE.Mesh(join(stem), cel(0x5a4a5c)), new THREE.Mesh(join(bulb), cel(0x58c8bc, { emissive: 0x2a9088, emissiveIntensity: 0.6 })));

    // Buzzards, riding the warm air over three parts of the canyon.
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([1, -1].flatMap((s) => [[0, 0, 0.5], [s * 1.4, 0.3, 0.35], [0, 0, -0.35], [s * 1.4, 0.3, 0.35], [s * 1.3, 0.3, -0.35], [0, 0, -0.35], [s * 1.4, 0.3, 0.35], [s * 2.6, 0.5, -0.1], [s * 1.3, 0.3, -0.35], [s * 2.6, 0.5, -0.1], [s * 2.5, 0.52, -0.45], [s * 1.3, 0.3, -0.35], [0, 0.02, 0.9], [s * 0.2, 0, 0.3], [0, 0, -0.5], [0, 0, -0.4], [s * 0.35, 0, -1], [0, 0, -0.95]]).flat(), 3)); wing.computeVertexNormals();
    this.buzzards = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0x4a2636, side: THREE.DoubleSide }), 11); this.buzzards.frustumCulled = false; this.root.add(this.buzzards);

    // Dust devils, far off.
    const air = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: clock }, vertexShader: 'varying vec2 u; uniform float t; void main(){ u = uv; vec3 p = position; p.x += sin(t * .7 + p.y * .07) * p.y * .1; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: `varying vec2 u; uniform float t; void main(){ float s = fract(u.x * 3. + u.y * 2.6 - t * .5), a = smoothstep(.0, .3, s) * smoothstep(1., .5, s); gl_FragColor = vec4(${glsl(0xf0c890)}, (.18 + a * .42) * smoothstep(1., .55, u.y) * smoothstep(0., .06, u.y)); \n#include <colorspace_fragment>\n}` });
    for (const [x, z, h] of [[118, -96, 34], [-140, 108, 40], [96, 118, 30]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.2, h * 0.035, h, 16, 8, true).translate(0, h / 2, 0), air); o.position.set(x, FLOOR, z); this.devils.push(o); this.root.add(o); }
  }

  /** Doors, signs, wires, livestock. Thin enough not to be mistaken for anything you can stand on. */
  private town() {
    const root = this.root, still = new THREE.Group(); root.add(still);
    const wood = cel(F.wood), pale = cel(0xb98d5c), iron = cel(0x5c5058), bone = cel(F.bone), rust = cel(F.rust), red = cel(0xb5472f), cream = cel(F.cream), turq = cel(0x4f9a9c), dark = cel(0x2a1c26), glass = cel(0x8fd8d8, { emissive: 0x2f7078 }), rope = cel(0xc99a58);
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, to: THREE.Object3D = still) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
    const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), C = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
    const group = (x: number, y: number, z: number, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; still.add(g); return g; };
    const map = (t: THREE.Texture) => cel(0xffffff, { map: t }), panes = [map(windowPane(false)), cel(0xffffff, { map: windowPane(true), emissive: 0xffa040, emissiveIntensity: 0.25 })], bills = [0, 1, 2].map((i) => map(wanted(i)));
    const small = [map(rodeo(256, 160, 1)), map(rodeo(256, 160, 2)), map(rodeo(256, 160, 0))];

    /** On a wall: x along it, y up it. `at` is the foot of the wall, facing out. */
    const face = (x: number, y: number, z: number, ry: number) => {
      const g = group(x, y, z, ry), on = (q: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, c = 0, rz = 0) => put(q, m, a, b, c, 0, 0, rz, g);
      return {
        g, on,
        window: (a: number, b: number, w = 1.6, h = 1.7, lit = 0) => { on(B(w + 0.36, h + 0.36, 0.1), pale, a, b, 0.05); on(new THREE.PlaneGeometry(w, h), panes[lit], a, b, 0.115); on(B(w + 0.6, 0.14, 0.3), wood, a, b - h / 2 - 0.2, 0.12); },
        door: (a: number, w = 1.8, h = 2.7, m: THREE.Material = wood) => { on(B(w + 0.4, h + 0.2, 0.1), pale, a, h / 2 + 0.1, 0.05); on(B(w, h, 0.06), m, a, h / 2, 0.11); for (const s of [-0.5, 0.5]) on(B(0.09, h, 0.05), dark, a + (s * w) / 1.5, h / 2, 0.14); on(B(0.05, h, 0.05), dark, a, h / 2, 0.15); on(new THREE.SphereGeometry(0.08, 6, 5), cel(0xe0a83c), a + 0.2, h * 0.46, 0.2); },
        sign: (kind: string, a: number, b: number, w: number) => { on(B(w + 0.24, w / 2 + 0.24, 0.12), wood, a, b, 0.1); on(new THREE.PlaneGeometry(w, w / 2), map(board(kind)), a, b, 0.17); },
        poster: (k: number, a: number, b: number, w: number, tilt = 0) => on(new THREE.PlaneGeometry(w, w * 0.625), small[k], a, b, 0.05, tilt),
        wanted: (k: number, a: number, b: number, tilt = 0) => on(new THREE.PlaneGeometry(0.75, 1), bills[k], a, b, 0.05, tilt),
      };
    };
    const skull = (to: THREE.Object3D, s: number, x: number, y: number, z: number) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); to.add(g);
      put(new THREE.CylinderGeometry(0.62, 0.36, 1.5, 7), bone, 0, -0.35, 0.1, 0, 0.16, 0, g); put(new THREE.DodecahedronGeometry(0.7), bone, 0, 0.42, 0, 0, 0, 0, g).scale.set(1.1, 0.7, 0.75); put(B(0.62, 0.34, 0.5), bone, 0, -1.12, 0.16, 0, 0, 0, g);
      for (const q of [-1, 1]) { put(new THREE.DodecahedronGeometry(0.2), dark, q * 0.36, 0.12, 0.5, 0, 0, 0, g); put(new THREE.DodecahedronGeometry(0.08), dark, q * 0.14, -1.05, 0.42, 0, 0, 0, g); put(taper([[q * 0.4, 0.55, 0], [q * 1.5, 0.75, 0], [q * 2.5, 0.75, 0.05], [q * 3.1, 1.6, 0.1]], [0.3, 0.25, 0.17, 0.02], 7), bone, 0, 0, 0, 0, 0, 0, g); put(taper([[q * 0.4, 0.55, 0], [q * 0.9, 0.66, 0]], [0.33, 0.31], 7), rust, 0, 0, 0, 0, 0, 0, g); }
      return g;
    };
    const mural = (w: number, h: number) => { const t = canvas(1024, Math.round((1024 * h) / w), (x) => { const H = (1024 * h) / w; x.clearRect(0, 0, 1024, H); x.save(); x.globalAlpha = 0.9; x.fillStyle = '#c8703a'; x.beginPath(); x.arc(660, H * 0.5, H * 0.4, 0, 7); x.fill(); const k = (H / 124) * 0.92; x.translate(512 - 100 * k, H - 118 * k); x.scale(k, k); bull(x, '#6a2a26', '#f8ecc8'); x.restore(); const r = dice(8); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 240; i++) { x.globalAlpha = 0.3 + r() * 0.6; x.fillRect(r() * 1024, r() * H, 6 + r() * 46, 3 + r() * 9); } }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), cel(0xffffff, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); };

    // ── Saloon: front on the main street ──
    const W = -Math.PI / 2, E = Math.PI / 2, S = 0, N = Math.PI;
    { const f = face(9, 0, 20.5, W); f.door(0, 2.4, 2.1, red); for (const a of [-4.2, 4.2]) f.window(a, 1.3, 1.9, 1.3, 1); f.sign('mug', 0, 3.85, 3.6); for (const a of [-4.4, 4.4]) f.window(a, 3.85, 1.5, 1.2, 1); for (const a of [-4.4, -1.4]) f.window(a, 6.3, 1.4, 1.6, a < -2 ? 1 : 0); for (const a of [1.7, 4.6]) f.window(a, 6.2, 1.5, 1.7, 1); f.on(B(13.4, 0.34, 0.5), wood, 0, 7.6, 0.16); for (let i = 0; i < 9; i++) f.on(B(0.22, 0.42, 0.42), pale, i * 1.6 - 6.4, 7.25, 0.18); f.wanted(0, 2.05, 1.25, 0.05); f.wanted(2, -2, 1.2, -0.07);
      const b = face(15.5, 0, 14, N); b.window(-3.6, 2.6, 1.7, 1.8, 1); b.window(3.6, 2.6, 1.7, 1.8, 1); b.poster(0, 0, 2.6, 3.6, 0.02); for (const a of [-3.6, 0, 3.6]) b.window(a, 5.8, 1.5, 1.6, a ? 1 : 0); const c = face(15.5, 0, 27, S); c.door(3); c.window(-2.6, 2.6); c.window(-3, 5.7, 1.5, 1.6, 1); c.window(2.8, 5.7, 1.5, 1.6); for (const z of [15, 20.5, 26]) { put(C(0.16, 0.2, 0.32, 7), cel(0xffc860, { emissive: 0xffa030, emissiveIntensity: 0.6 }), 6.6, 1.75, z); put(C(0.02, 0.02, 0.3, 4), iron, 6.6, 2, z); } }
    // ── Sheriff ──
    { const f = face(10, 0, 0, W); const m = mural(8.6, 4.6); m.position.set(0.6, 3.9, 0.03); f.g.add(m); f.door(-3.6, 1.7, 2.6); const s = face(17, 0, 5, S); s.sign('star', 0, 4.7, 3.4); for (const a of [-4.4, 0, 4.4]) s.window(a, 7.4, 1.4, 1.5, a ? 0 : 1); for (const [q, z] of [[f, 0], [s, 0]] as const) q.on(B(q === f ? 10.3 : 14.3, 0.3, 0.45), pale, 0, 9.1, 0.14 + z); s.door(0); s.window(-4, 2.3); s.window(4, 2.3); for (const [k, a] of [[0, -2.1], [1, 1.7], [2, 2.5]]) s.wanted(k, a, 1.7, (a % 1) * 0.1); for (const a of [-4, 4]) for (let i = -2; i < 3; i++) s.on(B(0.06, 1.7, 0.06), iron, a + i * 0.3, 2.3, 0.2); const n = face(17, 0, -5, N); n.window(-3.5, 3); n.window(3.5, 3); n.window(-3.5, 6.6); n.window(3.5, 6.6); for (let i = 0; i < 7; i++) { s.on(C(0.17, 0.17, 0.7, 7).rotateX(E), wood, i * 1.9 - 5.7, 5.95 - (Math.abs(i - 3) < 2 ? 9 : 0), 0.2); } }
    // ── General store, formerly a freighter ──
    { const f = face(-10, 0, 22, E); f.door(0.4, 2, 2.9, turq); f.sign('crate', 0.4, 4.9, 3.6); for (const a of [-4.6, 4.8]) { f.on(C(0.62, 0.62, 0.2, 14).rotateX(E), iron, a, 6.6, 0.06); f.on(C(0.44, 0.44, 0.24, 14).rotateX(E), glass, a, 6.6, 0.08); } for (const a of [-2.8]) { f.on(C(0.75, 0.75, 0.2, 14).rotateX(E), iron, a, 3.2, 0.06); f.on(C(0.55, 0.55, 0.24, 14).rotateX(E), glass, a, 3.2, 0.08); }
      const n = face(-18, 0, 18, N); for (let i = 0; i < 4; i++) { n.on(C(0.85, 0.85, 0.2, 14).rotateX(E), iron, i * 3.4 - 5.1, 3, 0.06); n.on(C(0.62, 0.62, 0.24, 14).rotateX(E), glass, i * 3.4 - 5.1, 3, 0.08); } const s = face(-18, 0, 31, S); s.poster(1, 1, 3.2, 5, -0.02); const w = face(-26, 0, 24.5, W);
      for (const a of [-3.6, 0, 3.6]) { w.on(C(1.15, 1.5, 1.7, 10, ).rotateX(E), iron, a, 3, 0.8); w.on(C(1, 1.2, 0.3, 10).rotateX(E), dark, a, 3, 1.62); }
      const d = group(-23.4, 8.4, 28.8); put(C(0.1, 0.16, 2.6, 6), iron, 0, 1.3, 0, 0, 0, 0, d); put(new THREE.SphereGeometry(1.5, 12, 5, 0, 7, 0, 1.05).rotateX(Math.PI), cream, 0, 4, 0, 0, 0.7, 0.3, d); }
    // ── Stable ──
    { const f = face(-15, 0, -12.2, E); f.door(0, 3, 2.9, rust); f.sign('shoe', 0, 4.4, 3); f.window(4.6, 4.5, 1.4, 1.4); f.window(-2.9, 4.5, 1.4, 1.4, 1); const s = face(-22.5, 0, -2, S); s.poster(0, -3.6, 1.9, 3.4, 0.03); s.window(2.8, 1.9, 1.5, 1.3); s.window(5.4, 1.9, 1.5, 1.3); for (const a of [-4.6, 0, 3.4]) s.window(a, 4.6, 1.5, 1.4, a ? 0 : 1); const n = face(-22.5, 0, -16, N); n.window(-3, 1.9, 1.5, 1.3); n.window(3, 1.9, 1.5, 1.3); }
    // ── Line shack at the bottom of the hill ──
    { const w = face(65, 1, 75, N); w.sign('bolt', 5.6, 3.6, 2.4); w.wanted(0, -4.2, 1.8, 0.05); w.window(-6, 2.6); skull(w.g, 0.62, 0, 4.35, 0.3); }

    // ── The gate: the biggest head anybody ever found ──
    { const g = group(0, 0, -39.5, 0); skull(g, 1.75, 0, 12.3, 0.45); put(B(0.7, 2.6, 0.5), wood, 0, 11.2, -0.3, 0, 0, 0, g); for (const s of [-1, 1]) { put(B(2.5, 0.5, 2.6), wood, s * 5.5, 9.1, 0, 0, 0, 0, g); put(taper([[s * 5.5, 9.3, 0], [s * 6.4, 10.4, 0], [s * 5.9, 11.8, 0]], [0.5, 0.36, 0.05], 7), bone, 0, 0, 0, 0, 0, 0, g); for (let i = 0; i < 3; i++) put(new THREE.TorusGeometry(1.42, 0.07, 5, 4).rotateX(E).rotateY(Math.PI / 4), rope, s * 5.5, 5.6 + i * 0.2, 0, 0, 0, 0, g); }
      // Steel bars either side, bent outwards. From the inside.
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (7.3 + i * 0.95), b = Math.max(0, 1 - Math.abs(i - 2) * 0.42) * 1.6; put(taper([[x, -0.2, 0], [x, 1.4, b * 0.5], [x + s * b * 0.3, 2.6, b], [x, 3.8, b * 0.3]], [0.12, 0.12, 0.12, 0.1], 6), iron, 0, 0, 0.6, 0, 0, 0, g); } }

    // ── Trestles under the ramp, rails up its sides ──
    for (let i = 0; i < 6; i++) { const z = -42 - i * 5.4, y = ((-40 - z) / 28) * 8 - 1.4; for (const s of [-1, 1]) { put(B(0.6, y - FLOOR, 0.6), wood, s * 3.6, (y + FLOOR) / 2, z, 0, 0, s * 0.03); put(B(0.34, 13, 0.34), wood, 0, y - 6.5, z, 0, 0, s * 0.62); } put(B(9.4, 0.5, 0.7), wood, 0, y - 0.1, z); put(B(8, 0.4, 0.5), wood, 0, y - 13, z); }

    // ── Water tower: braces, a spout, a cone of tin nobody can reach under ──
    { const g = group(20, 0, -21); for (const [x, z, ry] of [[0, 5, 0], [0, -5, 0], [5, 0, E], [-5, 0, E]]) for (const s of [-1, 1]) { put(B(0.24, 13, 0.24), wood, x, 14.9, z, ry, 0, s * 0.8, g); put(C(0.05, 0.05, 13, 4), iron, x, 4.8, z, ry, 0, s * 0.82, g); } for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(B(0.35, 0.35, 3), wood, Math.sin(a) * 6.1, 19.7, Math.cos(a) * 6.1, a, 0, 0, g); } put(C(0.35, 0.35, 9, 8), rust, 0, 15.4, 0, 0, 0, 0, g); }

    // ── Billboard legs ──
    for (const x of [-37.5, -44.2, -51]) { put(B(0.7, 16, 0.7), wood, x, 11, -35.7); put(B(0.4, 16, 0.4), wood, x, 18, -37.6, 0, 0.3); }
    // ── The mast: dishes, wires, and lamps ──
    for (const [y, a, s] of [[4, 0.6, 1.5], [10, 3.4, 1.1], [16, 5.2, 0.9]]) { const g = group(-30, y, -110, a); put(new THREE.SphereGeometry(s, 10, 5, 0, 7, 0, 1.05).rotateX(-E), cream, 0, 0, 1.1 + s, 0, 0.3, 0, g); put(C(0.07, 0.07, s + 1, 5).rotateX(E), iron, 0, 0, 1 + s / 2, 0, 0, 0, g); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; const o = put(C(0.03, 0.03, 30, 4), iron, -30 + Math.sin(a) * 6, 6, -110 + Math.cos(a) * 6); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(-Math.sin(a) * 12, 27, -Math.cos(a) * 12).normalize()); }

    // ── Corral ──
    { const rail = (x0: number, z0: number, x1: number, z1: number, broken = -1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2.6), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) put(B(0.24, 1.7, 0.24), wood, x0 + ((x1 - x0) * i) / n, 0.8, z0 + ((z1 - z0) * i) / n, a + i, 0, i === broken ? 0.5 : 0); for (let i = 0; i < n; i++) for (const y of [0.55, 1.15]) { const k = (i + 0.5) / n; if (i === broken) { put(B(0.1, 0.2, l / n / 2.2), pale, x0 + (x1 - x0) * k, y - 0.3, z0 + (z1 - z0) * k, a + 0.6, 0.5); continue; } put(B(0.1, 0.22, l / n), i % 3 === 1 ? iron : pale, x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, a); } };
      rail(-47, 31.2, -31.2, 31.2); rail(-31.2, 31.2, -31.2, 46); this.steer(-39.8, 38, 1.2, 0); this.steer(-36.4, 42.5, 2.9, 1);
      put(B(2.4, 0.6, 0.9), wood, -34, 0.3, 33.4); put(C(0.06, 0.08, 1.5, 6), iron, -32.6, 0.75, 33.4); put(B(0.5, 0.1, 0.1), iron, -32.8, 1.4, 33.4); put(B(2.1, 0.1, 0.6), cel(0x5aa8a8), -34, 0.58, 33.4); }
    // ── Fuel stop ──
    for (const [x, z, m] of [[42.4, 38.6, red], [45.4, 36.8, turq]] as const) { const g = group(x, 0, z, -2.4); put(B(1.5, 2, 1.1), m, 0, 1.05, 0, 0, 0, 0, g); put(C(0.62, 0.62, 0.7, 14).rotateX(E), cream, 0, 2.55, 0, 0, 0, 0, g); put(C(0.46, 0.46, 0.76, 14).rotateX(E), glass, 0, 2.55, 0, 0, 0, 0, g); put(B(1.1, 0.7, 0.06), cream, 0, 1.4, 0.56, 0, 0, 0, g); for (let i = 0; i < 3; i++) put(B(0.24, 0.4, 0.08), dark, i * 0.32 - 0.32, 1.4, 0.58, 0, 0, 0, g); put(new THREE.TorusGeometry(0.5, 0.07, 5, 12, 4), dark, 0.85, 1, 0, E, 0, 0, g); }
    { const g = group(47.6, 0, 40.4, -2.4); put(C(0.12, 0.16, 7, 6), iron, 0, 3.5, 0, 0, 0, 0, g); put(B(3.4, 1.8, 0.16), wood, 0, 6.6, 0.1, 0, 0, 0, g); put(new THREE.PlaneGeometry(3.1, 1.55), map(board('pump')), 0, 6.6, 0.2, 0, 0, 0, g); }
    // ── A truck that got in the way ──
    { const g = group(-11.1, 0.95, -30.2, 0.12); g.rotation.z = Math.PI / 2 - 0.12; put(B(1.9, 1.3, 4.6), turq, 0, 0, 0, 0, 0, 0, g); put(B(1.8, 1, 1.5), turq, 0, 1, 1, 0, 0, 0, g); put(B(1.6, 0.7, 1.52), dark, 0, 1.06, 1.02, 0, 0, 0, g); for (const x of [-1, 1]) for (const z of [-1.5, 1.5]) put(C(0.5, 0.5, 0.36, 10).rotateZ(E), dark, x * 0.95, -0.7, z, 0, 0, 0, g); for (const x of [-1, 1]) for (const z of [-1.5, 1.5]) put(C(0.24, 0.24, 0.4, 8).rotateZ(E), cream, x * 0.95, -0.7, z, 0, 0, 0, g); put(B(1.94, 0.3, 4.64), cream, 0, 0.1, 0, 0, 0, 0, g); put(B(1.5, 0.5, 0.1), iron, 0, 0, 2.34, 0, 0, 0, g); for (const x of [-0.62, 0.62]) put(C(0.2, 0.2, 0.14, 9).rotateX(E), cream, x, 0.42, 2.34, 0, 0, 0, g); put(B(1.66, 0.5, 0.1), glass, 0, 1.1, 1.76, 0.0, -0.1, 0, g); put(B(1.5, 0.1, 5), iron, 0, -0.68, 0, 0, 0, 0, g); put(new THREE.IcosahedronGeometry(0.8, 0), dark, 0.75, 0.2, -0.9, 0, 0, 0, g).scale.set(0.42, 0.62, 0.8);
      // What he left of the bed: two holes, a horn apart.
      for (const z of [-1.9, 0.1]) put(C(0.3, 0.3, 0.1, 7), dark, 0.97, 0, z, 0, 0, E, g); for (let i = 0; i < 5; i++) put(B(0.9, 0.08, 0.16), wood, -1.6 - i * 0.5, 0.5 + (i % 3) * 0.8, -3 + i * 1.3, i, 0.3, 0.2, g); }

    // ── Prints. Each one is as long as you are ──
    const hoof = canvas(64, 64, (x) => { x.fillStyle = 'rgba(96,44,30,.72)'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(32 + s * 3, 58); x.bezierCurveTo(32 + s * 30, 58, 32 + s * 26, 14, 32 + s * 7, 6); x.bezierCurveTo(32 + s * 3, 20, 32 + s * 3, 40, 32 + s * 3, 58); x.fill(); } }), tracks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 15; i++) { const k = i / 14, x = -8 + Math.sin(k * 3) * 3.2 + (i % 2 ? 0.8 : -0.8), z = -25 - k * 6, u = 6 - k * 5.5 + (i % 2 ? 0.7 : -0.7), w = -26 - k * 7.4; for (const [a, b, ry] of [[x, z, 0.4], [u, w, 0.6]]) tracks.push(new THREE.PlaneGeometry(1.15, 1.3).rotateX(-E).rotateY(ry).translate(a, 0.02, b)); }
    for (let i = 0; i < 30; i++) { const a = i * 0.42, d = 9 + Math.sin(i * 1.3) * 6; tracks.push(new THREE.PlaneGeometry(1.15, 1.3).rotateX(-E).rotateY(a + 1.5).translate(this.level.arena.pos.x + Math.sin(a) * d, this.level.arena.pos.y + 0.02, this.level.arena.pos.z + Math.cos(a) * d)); }
    const trail = tracks.map((q) => q.toNonIndexed()), all = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) all.setAttribute(n, new THREE.Float32BufferAttribute(trail.flatMap((q) => [...q.getAttribute(n).array]), n === 'uv' ? 2 : 3));
    root.add(new THREE.Mesh(all, new THREE.MeshBasicMaterial({ map: hoof, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));

    // ── Round the ring: grandstand shades, pennants, lamps ──
    { const c = this.level.arena.pos, pen = [red, cream, turq]; for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3) continue; const x = c.x + Math.sin(a) * 25.9, z = c.z + Math.cos(a) * 25.9; put(C(0.13, 0.2, 5.4, 6), iron, x, c.y + 2.5, z); if (i % 2) skull(still, 0.42, x - Math.sin(a) * 0.3, c.y + 4.6, z - Math.cos(a) * 0.3).rotation.y = a + Math.PI; for (let k = 1; k < 7; k++) { const b = a + (k / 7) * (Math.PI / 12), y = c.y + 5 - Math.sin((k / 7) * Math.PI) * 0.7; put(new THREE.ConeGeometry(0.34, 0.75, 3).rotateX(Math.PI), pen[(i + k) % 3], c.x + Math.sin(b) * 25.9, y - 0.3, c.z + Math.cos(b) * 25.9, b).scale.z = 0.1; } } }

    // ── Wires from roof to roof ──
    const wire = (...p: [number, number, number][]) => { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], m: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.1, (a[2] + b[2]) / 2]; put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(...a), V(m[0], m[1] - 0.8, m[2]), V(...b)), 10, 0.035, 4), dark, 0, 0, 0); } };
    const pole = (x: number, z: number, h: number) => { put(C(0.14, 0.2, h, 6), wood, x, h / 2, z); put(B(2, 0.16, 0.16), wood, x, h - 0.6, z, E); for (const s of [-0.8, 0, 0.8]) put(C(0.07, 0.07, 0.22, 5), glass, x, h - 0.42, z + s); };
    pole(27.5, -8, 11.4); pole(27.5, 11, 11.4); pole(26.5, 31, 11.4); for (const s of [-0.8, 0.8]) wire([27.5, 11, -8 + s], [27.5, 11, 11 + s], [26.5, 11, 31 + s]);

    // ── Rodeo week: pennants right across the street ──
    const flags = [red, cream, turq], line = (a: THREE.Vector3, b: THREE.Vector3, n: number) => { for (let i = 1; i < n; i++) { const k = i / n, p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * 1.1; put(new THREE.ConeGeometry(0.42, 1, 3).rotateX(Math.PI), flags[i % 3], p.x, p.y - 0.5, p.z, Math.atan2(b.x - a.x, b.z - a.z) + E).scale.z = 0.1; } wire([a.x, a.y, a.z], [b.x, b.y, b.z]); };
    for (const [x, z] of [[-9.4, 17.4], [8.4, 13.4], [9.4, -5.6], [-14.4, -1.6]]) { put(C(0.13, 0.2, 9.6, 6), wood, x, 4.8, z); put(new THREE.OctahedronGeometry(0.3), red, x, 9.8, z); }
    line(V(-9.4, 9.3, 17.4), V(8.4, 9.3, 13.4), 15); line(V(-14.4, 9.3, -1.6), V(9.4, 9.3, -5.6), 19);
    // ── Clutter against the walls ──
    const keg = (x: number, z: number, y = 0) => { put(C(0.42, 0.42, 1.05, 9), wood, x, y + 0.52, z); for (const h of [0.2, 0.84]) put(C(0.45, 0.45, 0.08, 9), iron, x, y + h, z); }, sack = (x: number, z: number, y = 0) => { put(new THREE.DodecahedronGeometry(0.42), pale, x, y + 0.24, z, x).scale.set(1.2, 0.65, 0.9); };
    for (const [x, z] of [[9.5, 13.4], [10.4, 13.3], [22.6, 26], [-26.4, 17.4], [24.5, 4.3], [-14.4, -15.2], [54.8, 74]]) keg(x, z, x > 50 ? -9 : 0); for (const [x, z] of [[-9.4, 18.6], [-9.5, 19.5], [-14.5, -8.6]]) sack(x, z); 
    for (const [x, z, a] of [[22.4, 17, 0.1], [-20, 31.4, 1.5], [24.4, -2.6, 0]]) { put(new THREE.TorusGeometry(0.75, 0.09, 5, 16), wood, x, 0.78, z, E + a, 0.18); for (let i = 0; i < 4; i++) put(B(0.07, 1.4, 0.07), wood, x, 0.78, z, a, (i * Math.PI) / 4); }
    // Coils of rope and spare shoes hung by the stable door.
    for (const z of [-10, -9.3]) put(new THREE.TorusGeometry(0.3, 0.07, 5, 12), rope, -14.86, 1.7, z, E); for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.17, 0.04, 4, 9, 4.6), iron, -14.92, 2.5, -10.1 + i * 0.42, E, 0, -0.75);

    fuse(still, true); still.traverse((o) => { o.receiveShadow = true; });

    // ── Moving bits ──
    { const g = new THREE.Group(); g.position.set(-47.4, 0, -16); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(B(0.2, 9.4, 0.2), wood, x * 0.8, 4.4, z * 0.8, 0, -z * 0.06, x * 0.06, g); }
    const weed = () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.5 + i * 0.03, 0.035, 4, 9), rope, 0, 0, 0, i * 1.3, i * 0.9, i, g); fuse(g, true); return g; };
    for (let i = 0; i < 4; i++) { const w = weed(); this.weeds.push(w); root.add(w); }
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); put(C(0.5, 1.5, 7, 8).rotateX(E), cream, 0, 0, 0, 0, 0, 0, g); put(B(7, 0.3, 2.4), red, 0, 0, -1.6, 0, 0, 0, g); put(B(0.3, 2.6, 2), turq, 0, 1.4, -2.4, 0, 0, 0, g); const tr = new THREE.Mesh(new THREE.ConeGeometry(0.7, 46, 6, 1, true).rotateX(-E).translate(0, 0, -27), new THREE.MeshBasicMaterial({ color: 0xfff2d8, transparent: true, opacity: 0.34, depthWrite: false, fog: false })); fuse(g, true); g.add(tr); this.ships.push(g); root.add(g); }
  }

  /** Somebody else's cattle. Small, docile, and nothing like him. */
  private steer(x: number, z: number, ry: number, k: number) {
    const g = new THREE.Group(), hide = cel([0xb5764a, 0xe8d2ac][k]), spot = cel([0xe8d2ac, 0x7a4a34][k]), bone = cel(F.bone), dark = cel(0x3a2226);
    const put = (q: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], s: [number, number, number] = [1, 1, 1], to: THREE.Object3D = g) => { const o = new THREE.Mesh(q, m); o.position.set(...p); o.scale.set(...s); o.castShadow = true; to.add(o); return o; };
    put(new THREE.DodecahedronGeometry(1, 0), hide, [0, 1.15, 0], [0.62, 0.62, 1.15]); put(new THREE.DodecahedronGeometry(1, 0), spot, [0.12, 1.3, -0.5], [0.55, 0.48, 0.5]); for (const [a, b] of [[-0.35, 0.7], [0.35, 0.7], [-0.35, -0.7], [0.35, -0.7]]) put(new THREE.CylinderGeometry(0.13, 0.1, 0.9, 6), dark, [a, 0.42, b]);
    const head = new THREE.Group(); head.position.set(0, 1.45, 1.1); g.add(head); put(new THREE.CylinderGeometry(0.3, 0.2, 0.7, 6).rotateX(1.25), hide, [0, -0.02, 0.28], [1, 1, 1], head); put(new THREE.BoxGeometry(0.34, 0.24, 0.2), dark, [0, -0.14, 0.62], [1, 1, 1], head); for (const s of [-1, 1]) { put(taper([[s * 0.18, 0.2, 0.05], [s * 0.7, 0.24, 0.05], [s * 1.05, 0.62, 0.1]], [0.09, 0.07, 0.01], 5), bone, [0, 0, 0], [1, 1, 1], head); put(new THREE.OctahedronGeometry(0.06), dark, [s * 0.24, 0.12, 0.36], [1, 1, 1], head); }
    const tail = new THREE.Group(); tail.position.set(0, 1.5, -1.05); put(new THREE.CylinderGeometry(0.04, 0.03, 0.9, 5).translate(0, -0.45, 0), dark, [0, 0, 0], [1, 1, 1], tail); g.add(tail);
    fuse(g); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g); this.herd.push({ head, tail, k: k * 3.1 });
  }

  update(t: number, cam: THREE.Vector3) {
    clock.value = t; this.sky.position.copy(cam);
    { const D = this.dummy; for (let i = 0; i < 11; i++) { const [x, y, z, r] = [[-70, 34, 30, 20], [70, 40, -40, 26], [20, 46, 90, 24]][i % 3], a = t * (0.16 + (i % 4) * 0.015) + i * 2.1, q = r + (i % 5) * 3; D.position.set(x + Math.sin(a) * q, y + (i % 4) * 3 + Math.sin(t * 0.3 + i) * 1.5, z + Math.cos(a) * q); D.rotation.set(0, a + Math.PI / 2, -0.32, 'YXZ'); D.scale.set(0.9 + (i % 3) * 0.15, 1 + Math.max(0, Math.sin(t * 0.7 + i * 1.7) - 0.8) * 5 * Math.sin(t * 9 + i), 1); D.updateMatrix(); this.buzzards.setMatrixAt(i, D.matrix); } this.buzzards.instanceMatrix.needsUpdate = true; D.rotation.set(0, 0, 0, 'XYZ'); D.scale.setScalar(1); }
    const D = this.dummy;
    this.devils.forEach((o, i) => { o.position.x += Math.sin(t * 0.05 + i * 2) * 0.02; o.rotation.y = -t * 1.6; });
    this.weeds.forEach((o, i) => { const k = ((t * (3.4 + i * 0.5) + i * 31) % 130) - 65, z = [-29.4, -31.6, 47.4, -20][i], y = 0; o.position.set(k, y + 0.55 + Math.abs(Math.sin(t * 3 + i)) * 0.5, z); o.visible = Math.abs(k) < (i % 2 ? 39 : 28) && !(i === 1 && k > 12) && i < 3; o.rotation.set(0.3, 0, -t * 5 - i); });
    this.ships.forEach((o, i) => { const s = ((t * (17 + i * 6) + i * 170) % 620) - 310, d = i === 1 ? -1 : 1; o.position.set(s * d, 74 + i * 22, -170 - i * 34); o.rotation.set(0, (d * Math.PI) / 2, 0); });
    this.herd.forEach(({ head, tail, k }) => { const g = Math.sin(t * 0.35 + k); head.rotation.x = Math.max(0, g) * 1.1 + Math.sin(t * 3 + k) * 0.05 * Math.max(0, g); head.rotation.y = Math.max(0, -g) * 0.6 * Math.sin(t * 0.8 + k); tail.rotation.z = Math.sin(t * 2.2 + k) * 0.4; });
    // What the herd kicks up.
    const beasts = this.beasts;
    for (let i = 0; i < 26; i++) { const b = beasts[i % beasts.length], k = (t * 1.3 + i * 0.37) % 1, s = i % 2 ? 1 : -1; D.position.set(b.pos.x - Math.sin(b.yaw) * (2 + k * 4) + Math.cos(b.yaw) * s * (0.8 + k), FLOOR + 0.4 + k * 1.6, b.pos.z - Math.cos(b.yaw) * (2 + k * 4) - Math.sin(b.yaw) * s * (0.8 + k)); D.rotation.set(i, t * 0.6 + i, 0); D.scale.setScalar((0.35 + k * 0.9) * (1 - k * k)); D.updateMatrix(); this.dust.setMatrixAt(i, D.matrix); }
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
