import * as THREE from 'three';
import type { HubLevel } from '../sim/adventure';
import { facet, join } from '../sim/hubs/crag';
import { dress, type Skin } from '../sim/hubs/kit';
import { HANGAR, HOLE, HULK, LAIR, PERCH, SHELL, WING } from '../sim/hubs/hub4';
import { CORE, HANG, ISLE } from '../sim/hubs/hub4b';
import { BRUSHES, canvas, cel, dice, diceTex, fuse, glsl, painted } from './paint';
import type { Stage } from './stage';

/** A working ship, forty years past its refit: teal plate, mustard paint, and rust coming up from the bilges. */
export const T = {
  deep: 0x142c38, teal: 0x2c5866, pale: 0x6f97a0, deck: 0x688892, mustard: 0xcf9a3c, olive: 0x857a3e, rust: 0x9c4230, brick: 0x632824, cream: 0xead9b0, ink: 0x10252b, lamp: 0xffd58a, blue: 0x35607e, ember: 0xff7a30, cold: 0x8fe0dc,
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clock = { value: 0 };

/** Numbers and marks sprayed through a stencil, four across: 1, 2, 3, 4, then an arrow up, a fan, a drop and a bolt. */
const stencils = () => canvas(1024, 512, (x) => {
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 250px "Arial Black", Impact, sans-serif';
  for (let i = 0; i < 4; i++) { x.save(); x.translate(i * 256 + 128, 138); x.fillText(String(i + 1), 0, 0, 220); x.globalCompositeOperation = 'destination-out'; x.fillRect(-9, -128, 15, 256); x.restore(); }
  const at = (i: number, f: () => void) => { x.save(); x.translate(i * 256 + 128, 384); f(); x.restore(); };
  at(0, () => { x.beginPath(); for (const [a, b] of [[0, -100], [92, 0], [40, 0], [40, 96], [-40, 96], [-40, 0], [-92, 0]]) x.lineTo(a, b); x.fill(); });
  at(1, () => { for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.ellipse(44, -26, 54, 24, 0.5, 0, 7); x.fill(); } x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fill(); x.lineWidth = 12; x.strokeStyle = '#fff'; x.beginPath(); x.arc(0, 0, 112, 0, 7); x.stroke(); });
  at(2, () => { x.beginPath(); x.moveTo(0, -108); x.bezierCurveTo(30, -40, 80, 0, 80, 36); x.arc(0, 36, 80, 0, Math.PI); x.bezierCurveTo(-80, 0, -30, -40, 0, -108); x.fill(); });
  at(3, () => { x.beginPath(); for (const [a, b] of [[24, -108], [-66, 14], [-8, 14], [-26, 108], [66, -22], [6, -22]]) x.lineTo(a, b); x.fill(); });
});
const art: { marks?: THREE.Texture } = {};

/** Everything built: walls, decks, containers and pipes. Which hall it is in decides the colour, so you always know where you are. */
export function surface() {
  art.marks ??= stencils();
  const C = LAIR;
  return painted('ship', { uT: clock, uMarks: { value: art.marks } }, `uniform float uT; uniform sampler2D uMarks;
    const vec3 DEEP = ${glsl(T.deep)}, TEAL = ${glsl(T.teal)}, PALE = ${glsl(T.pale)}, DECK = ${glsl(T.deck)}, MUST = ${glsl(T.mustard)}, OLIVE = ${glsl(T.olive)}, RUST = ${glsl(T.rust)}, BRICK = ${glsl(T.brick)}, CREAM = ${glsl(T.cream)}, INK = ${glsl(T.ink)}, LAMP = ${glsl(T.lamp)}, BLUE = ${glsl(T.blue)}, EMBER = ${glsl(T.ember)};
    float hazard(vec2 p) { float x = (p.x + p.y) * .9, f = fwidth(x) + 1e-4; return mix(smoothstep(.5 - f, .5 + f, abs(fract(x) - .5) * 2.), .5, smoothstep(.25, .7, f)); }
    // Paint over steel: blotchy, brushed, chipped at random, with rust where it's chipped.
    vec3 coat(vec3 c, vec2 p, float n) { float s = soft(p * .23 + n) * .6 + soft(p * 1.1 + n) * .4; c *= mix(.84, 1.08, s) * (1. + brush(p) * .1); float e = soft(p * .5 + vec2(n * 3.17, n * 1.43)) * .6 + soft(p * 2.6) * .4; return mix(c, RUST * .8, smoothstep(.74, .78, e) * .55); }
    // The same, for something the size of a street: broad soft shading and hardly a mark on it.
    vec3 wash(vec3 c, vec2 p, float n) { return c * mix(.8, 1.12, soft(p * .06 + n) * .65 + soft(p * .19 + n) * .35) * (1. + brush(p) * .045); }
    // Big plates cut at the corners, some with louvres: the shape everything on board is stamped out of.
    vec3 stamped(vec3 c, vec2 p, float n) {
      vec2 s = vec2(14., 10.5), k = p / s, i = floor(k), f = (fract(k) - .5) * s; float h = h2(i + n), w = max(fwidth(p.x), fwidth(p.y)), far = 1. - smoothstep(.2, .7, w); if (h < .25) return c;
      vec2 b = vec2(6.1 - h * 1.6, 4.4 - h1(h * 9.) * 1.3), q = abs(f - vec2((h1(h * 5.) - .5) * .8, 0.)) - b; float d = max(max(q.x, q.y), (q.x + q.y) * .7071 + 1.); float l = 1. - smoothstep(.05, .1 + w, abs(d)); float up = 1. - smoothstep(.05, .1 + w, abs(d + .14));
      c = mix(c, c * 1.07, step(d, 0.)); c = mix(c, c * .48, l * far); c = mix(c, c * 1.3, up * far * step(0., -f.y));
      if (h > .72 && d < -.6) { float v = f.y / .5; float m = step(abs(f.x + b.x * .35), 1.5) * step(abs(f.y), 2.); c = mix(c, c * mix(.5, 1.15, step(.5, fract(v))), m * far); }
      else if (h > .5 && d < -.6) { float a = abs(f.x - b.x * .4); c = mix(c, c * .55, (1. - smoothstep(.06, .1 + w, abs(a - .5))) * far); }
      return c;
    }
    // Two sizes of panel, a dark joint and a lit lower lip on each, and bolts when you are close enough to care.
    vec3 panels(vec3 c, vec2 p, vec2 s, float n) {
      vec2 k = p / s, i = floor(k); float h = h2(i + n); if (h > .62) { k.x *= 2.; i = floor(k); } else if (h < .2) { k.y *= 2.; i = floor(k); }
      float tone = h2(i + n + 3.); vec2 f = fract(k), w = fwidth(k); c *= .9 + tone * .2; vec2 e = min(f, 1. - f); vec2 a = 1. - smoothstep(vec2(.006) + w * .4, vec2(.012) + w * 1.6, e); float far = 1. - smoothstep(.1, .5, max(w.x, w.y));
      c *= 1. - max(a.x, a.y) * .5 * far; c += c * smoothstep(.02, .035, f.y) * (1. - smoothstep(.035, .05 + w.y, f.y)) * .5 * far;
      if (w.x < .02) { vec2 m = abs(fract(f * vec2(4., 3.)) - .5) * s / vec2(4., 3.); vec2 g = min(f, 1. - f) * s; float b = 1. - smoothstep(.05, .07, length(vec2(min(g.x, g.y) - .22, g.x < g.y ? m.y : m.x))); c = mix(c, c * .55, b); }
      return c;
    }
    float mark(vec2 p, vec2 at, float size, float i) { vec2 q = (p - at) / size + .5; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) return 0.; return texture2D(uMarks, vec2((mod(i, 4.) + q.x) * .25, (i < 3.5 ? .5 : 0.) + q.y * .5)).a; }
    // Somebody lives in there: cabins, a long way up, most of them awake.
    vec3 cabins(vec3 c, vec2 p, float n, out float lit) {
      vec2 g = vec2(p.x / 1.7, p.y / 2.6), i = floor(g), f = fract(g); float far = smoothstep(.25, .8, max(fwidth(g.x), fwidth(g.y))), on = step(.36, h2(i + n)) * (.45 + .55 * h2(i + n + 9.));
      float w = step(.24, f.x) * step(f.x, .76) * step(.34, f.y) * step(f.y, .72), fr = step(.16, f.x) * step(f.x, .84) * step(.26, f.y) * step(f.y, .8); vec3 lamp = h2(i + n + 4.) > .8 ? ${glsl(T.cold)} : LAMP;
      lit = mix(w * on, on * .17, far); c = mix(c, INK, mix(fr, .3, far) * .8); return mix(c, lamp, lit);
    }`, `
    vec3 inn = vP + gn * .6; float wx = abs(vP.x);
    // 0 hangar, 1 cargo, 2 engines, 3 underdeck, 4 the pipes, 5 outdoors.
    float hall = inn.z > 50.9 ? 5. : inn.z < -78.9 ? 4. : wx > 46.9 && abs(inn.x) > 46.9 ? (inn.z > 28.9 || inn.z < -48.9 || abs(inn.x) > 177.9 || inn.y > (vP.x < 0. ? 48.9 : 58.9) ? 5. : vP.x < 0. ? 1. : 2.) : inn.y < -2.5 ? 3. : inn.y > 68.9 ? 5. : 0.;
    vec2 p = abs(gn.y) > .7 ? vP.xz : vec2(along, vP.y); if (hall > 3.5 && hall < 4.5 && skin == 70. && inn.z < -98.) p.x = atan(vP.x, vP.z + 150.) * 71.;
    vec3 wallc = hall < .5 ? TEAL : hall < 1.5 ? OLIVE * .82 : hall < 2.5 ? mix(DEEP * 1.5, RUST, .5) : hall < 3.5 ? mix(DEEP, TEAL, .35) : hall < 4.5 ? mix(BRICK, DEEP, .45) : ${glsl(0x7d8f8a)};
    if (skin == 70.) {
      base = abs(gn.y) > .7 ? panels(wash(wallc, p, hall * 7.), p, vec2(9., 6.), hall * 5.) : stamped(panels(wash(wallc, p, hall * 7.), p, vec2(21., 10.5), hall * 5.), p + vec2(3., 0.), hall * 3.);
      if (abs(gn.y) < .7) {
        if (hall == 5.) {
          // Outside: pale plate, a rust-red belt, and portholes for people who can't sleep.
          base = mix(base, RUST * .9, step(abs(p.y - 27.), 2.2)); base = mix(base, CREAM, step(abs(p.y - 23.6), .5)); float l; if (abs(p.y - 12.) < 2.6 || abs(p.y - 56.) < 2.6) { base = cabins(base, p, 3., l); glow += LAMP * l * .7; }
          base = mix(base, MUST, mark(p * vec2(-1., 1.) * sign(-gn.z) , vec2(0., 41.), 18., 3.) * .9);
        } else {
          float low = hall == 3. ? -64. : hall == 4. ? -40. : hall > .5 && hall < 2.5 ? -20. : 0., up = p.y - low;
          // Rust-red shadow lies along the foot of everything, and the light thins out toward the roof.
          base = mix(base, BRICK * (hall == 2. ? .8 : 1.), smoothstep(hall == 0. ? 11. : 26., 0., up + soft(p * vec2(.12, .05)) * 7.) * .8); base *= mix(1.08, .5, smoothstep(14., 64., up));
          if (hall == 1.) base = mix(base, coat(TEAL * 1.05, p, 9.), smoothstep(9.2, 8.9, p.y) * .85); if (hall == 2.) base = mix(base, coat(DEEP * 1.7, p, 9.), smoothstep(24.2, 23.9, p.y) * step(9., p.y) * .72); if (hall == 1.) base = mix(base, INK, step(abs(p.y - 9.1), .2)); if (hall == 2.) base = mix(base, INK, step(abs(p.y - 24.1), .2) + step(abs(p.y - 9.), .2));
          if (hall < 2.5) {
            // A belt of mustard above the doors: the one line that goes all the way round.
            float belt = step(abs(p.y - 29.6), .9); base = mix(base, coat(MUST, p, 2.), belt); base = mix(base, INK, step(abs(abs(p.y - 29.6) - 1.12), .16) * .7);
            float bay = floor(p.x / 16.); for (int k = 0; k < 2; k++) { float y0 = k == 0 ? 42.3 : 52.7; if (abs(p.y - y0) < 2.6 && h1(bay * 3.1 + float(k) * 7. + hall) > .34) { float l; base = cabins(base, p, hall + float(k) * 5., l); glow += (h2(vec2(bay, hall)) > .85 ? ${glsl(T.cold)} : LAMP) * l * .62; } }
            // Kick plates.
            if (hall < .5) { base = mix(base, INK * 1.6, step(p.y, .5)); base = mix(base, base * .7, step(.5, p.y) * step(p.y, 2.6)); base = mix(base, OLIVE * 1.2, step(abs(p.y - 2.72), .12)); }
          }
          if (hall < .5) {
            // Bay numbers, as tall as a house: 1 over cargo, 2 over the engines, 3 by the way out.
            float m = gn.x > .5 ? mark(vec2(-vP.z, vP.y), vec2(-31., 20.), 13., 0.) + mark(vec2(-vP.z, vP.y), vec2(-31., 9.), 6., 4.) * 0. : gn.x < -.5 ? mark(vec2(vP.z, vP.y), vec2(31., 20.), 13., 1.) : gn.z < -.5 ? mark(vec2(-vP.x, vP.y), vec2(0., 24.), 13., 2.) : mark(vec2(vP.x, vP.y), vec2(-20., 18.), 13., 3.) ;
            base = mix(base, coat(CREAM, p, 8.), m * (.74 + .26 * step(.4, soft(p * 1.4))));
          } else if (hall < 1.5) base = mix(base, coat(CREAM, p, 8.), (gn.x > .5 ? mark(vec2(-vP.z, vP.y), vec2(10., 16.), 24., 0.) : 0.) * .8);
          else if (hall < 2.5) base = mix(base, coat(CREAM, p, 8.), (gn.x < -.5 ? mark(vec2(vP.z, vP.y), vec2(-10., 40.), 16., 7.) : 0.) * .8);
          // Water has been finding its own way down for years.
          float drip = soft(vec2(p.x * 1.3, 4.)) * soft(vec2(p.x * 5., p.y * .05)); base *= 1. - .3 * smoothstep(.42, .62, drip) * smoothstep(-6., 10., up);
        }
      } else if (gn.y < 0. && hall < 2.5) { base *= .62; float b = stripe(vP.z / 16., .05); base = mix(base, base * .5, b); }
    } else if (skin == 60.) {
      // Deck plate. Lines on it go somewhere.
      if (top) {
        bool arena = vP.z < -110.; vec2 g = vP.xz / 2.; float t = h2(floor(g / 2.)); base = wash(DECK * (.93 + t * .14), vP.xz, 1.); base = mix(base, RUST * .8, smoothstep(.76, .79, soft(vP.xz * .3 + 1.) * .6 + soft(vP.xz * 1.9) * .4) * .4);
        if (hall > .5 && hall < 1.5) base = mix(base, OLIVE * 1.5, .35); if (hall > 1.5 && hall < 2.5) base = mix(base, RUST * 1.35, .34); if (hall == 3.) base = mix(base, BLUE * 1.6, .3);
        float tread = step(.5, fract(vP.x * 2.4 + floor(vP.z * 2.4) * .5)) * (1. - smoothstep(.2, .6, fwidth(vP.x * 2.4))); base *= 1. - .03 * tread; float jl = max(stripe(vP.x / 4., .006), stripe(vP.z / 4., .006)); base *= 1. - jl * .45;
        if (arena) {
          float a = atan(vP.x - ${C.x.toFixed(1)}, vP.z - (${C.z.toFixed(1)})) * 4. / 3.14159, d = length(vP.xz - vec2(${C.x.toFixed(1)}, ${C.z.toFixed(1)})); base = mix(base, base * .82, step(.5, fract(a * .5)) * step(3.2, d)); base = mix(base, INK, (1. - smoothstep(.08, .1 + fwidth(d), abs(a - floor(a + .5)) * .785 * d)) * step(3.2, d) * .8);
          base = mix(base, mix(INK, MUST, step(.5, fract(a * 4. + .25))), step(14.9, d) * step(d, 15.75)); base = mix(base, CREAM, ring(d, 14.7, .09)); base = mix(base, INK * 1.3, step(d, 2.9)); base = mix(base, MUST, ring(d, 3.05, .16)); base = mix(base, RUST, step(d, 2.7) * step(.5, fract(d * 1.7)) * .5);
        } else if (hall == 0. && vP.y > -.5) {
          float mid = abs(vP.x), z = vP.z, worn = .55 + .45 * step(.34, soft(vP.xz * 1.6) * .7 + soft(vP.xz * 5.) * .3);
          // A cream road to the gate, round the hole. Mustard turns off to the cargo bay, red to the engines.
          float hx = clamp((z + 36.) / 6., 0., 1.) * clamp((z + 4.) / -4. , 0., 1.); float way = z > 0. || z < -36. ? 0. : 12.; float side = abs(mid - way); if (z > 0. && z < 6.) side = min(abs(mid - (6. - z) * 2.), abs(mid)); if (z < -36. && z > -42.) side = abs(mid - (z + 42.) * 2.);
          base = mix(base, CREAM, step(side, .5) * step(z, 27.) * step(-75., z) * worn * .85);
          float west = vP.x < -12.4 ? abs(z + 10.) : 99., east = vP.x > 12.4 ? abs(z + 10.) : 99.;
          base = mix(base, MUST * 1.06, step(west, 1.5) * worn); base = mix(base, INK, step(west, 1.5) * step(abs(fract((-vP.x + west * .8) * .12) - .5), .09) * .8);
          base = mix(base, RUST * 1.2, step(east, 1.5) * worn); base = mix(base, CREAM, step(east, 1.5) * step(abs(fract((vP.x + east * .8) * .12) - .5), .09) * .8);
          // Where the dropship puts down.
          float pad = length(vP.xz - vec2(0., 38.4)); base = mix(base, base * .8, step(pad, 9.)); base = mix(base, MUST, ring(pad, 8.6, .22) * worn); base = mix(base, MUST, step(abs(vP.x), .16) * step(pad, 8.) * step(.5, fract(z * .5)) * worn);
          // Hazard round the hole and the shaft.
          vec2 h = abs(vP.xz - vec2(${((HOLE[0] + HOLE[1]) / 2).toFixed(1)}, ${((HOLE[2] + HOLE[3]) / 2).toFixed(1)})) - vec2(${((HOLE[1] - HOLE[0]) / 2).toFixed(1)}, ${((HOLE[3] - HOLE[2]) / 2).toFixed(1)}); float e = max(h.x, h.y); base = mix(base, mix(INK, MUST * 1.1, hazard(vP.xz)), step(0., e) * step(e, 1.1));
          h = abs(vP.xz - vec2(32.4, -62.)) - vec2(5.5, 4.); e = max(h.x, h.y); base = mix(base, mix(INK, MUST * 1.1, hazard(vP.xz)), step(0., e) * step(e, .8));
        } else { base = mix(base, mix(INK, MUST * 1.1, hazard(vP.xz)), step(rim, .7) * step(.0, rim) * step(3., min(vBox.w, vExt.x))); }
        // Pools of light under the lamps, and the rest of the floor left to get on with it.
        if (hall == 0. && vP.y > -.5) { float pool = 0.; pool = max(pool, 1. - length(vP.xz - vec2(-22., -22.)) / 15.); pool = max(pool, 1. - length(vP.xz - vec2(22., -22.)) / 15.); pool = max(pool, 1. - length(vP.xz - vec2(22., 28.)) / 15.); pool = max(pool, 1. - length(vP.xz - vec2(-22., 40.)) / 15.); pool = max(pool, 1. - length(vP.xz - vec2(-22., -66.)) / 15.); pool = max(pool, 1. - length(vP.xz - vec2(0., 4.)) / 17.); pool = smoothstep(0., .55, pool); base *= mix(vec3(.66, .7, .76), vec3(1.14, 1.07, .92), pool); }
        // A thin pale lip on every edge you can stand on.
        base = mix(base, CREAM, step(rim, .1) * .8);
      } else { base = panels(coat(mix(DEEP, TEAL, .6), p, 3.), p, vec2(4., 1.5), 2.); base = mix(base, MUST, step(abs(rel.y + .32), .16)); if (gn.y < -.7) base *= .6; }
    } else if (skin == 61.) {
      // Gratings: the brightest thing in any room, because that is where your feet go.
      if (top) { base = coat(MUST * 1.12, vP.xz, 2.); float g = max(stripe(vP.x / .5, .13), stripe(vP.z / .5, .13)); float far = smoothstep(.2, .7, fwidth(vP.x / .5)); base = mix(base * mix(.78, .9, far), base * 1.12, g); base = mix(base, CREAM * 1.04, step(rim, .28)); base = mix(base, INK, step(abs(rim - .34), .05) * .6); }
      else { base = coat(MUST * .82, p, 4.); base = mix(base, INK * 1.4, step(.5, fract(p.x * .8)) * step(rel.y, -.22) * step(-vExt.y + .16, rel.y) * .75); if (gn.y < -.7) { vec2 u = abs(fract(vP.xz / 2.4) - .5); base = coat(MUST * .5, vP.xz, 4.) * (1. - .35 * step(max(u.x, u.y), .38)); } }
    } else if (skin == 62.) {
      // Containers. Everybody's favourite colour, once.
      float n = floor(vBox.x * 1.3 + .5137) + floor(vBox.z + .5137) * 3. + floor(vBox.y + .5137) * 5., k = fract(n * .381 + .1); vec3 c = k < .3 ? MUST * .95 : k < .52 ? RUST : k < .76 ? ${glsl(0x3f8480)} : CREAM * .82;
      if (top) { bool lx = vBox.w > vExt.x; float a = (lx ? vP.x : vP.z) / .55; base = coat(c * 1.12, vP.xz, n); base *= mix(.86, 1.06, step(.5, fract(a))); base = mix(base, CREAM * 1.05, step(rim, .24)); base = mix(base, INK, step(abs(rim - .3), .04) * .6); }
      else {
        float f = fract(p.x / .55), far = smoothstep(.3, .9, fwidth(p.x / .55)); base = coat(c, p, n) * mix(mix(.72, 1.05, smoothstep(.1, .3, f) * smoothstep(.75, .6, f)), .92, far);
        float e = min(hw - abs(q.x), min(q.y, vExt.y - q.y)); base = mix(base, c * .62, step(e, .3)); base = mix(base, c * 1.2, step(e, .06));
        if (vExt.y > 2.) { float u = h1(n + 5.); base = mix(base, CREAM * .95, mark(vec2(q.x, q.y), vec2(-hw + 2., vExt.y - 1.6), 1.7, floor(u * 3.99)) * .9); base = mix(base, CREAM * .8, step(abs(q.y - vExt.y * .34), .14) * step(.3, e)); }
        if (vExt.y > 8.) { float m = mod(p.y, 3.); base = mix(base, INK, step(m, .14) * .8); }
        if (gn.y < -.7) base *= .55;
      }
    } else if (skin == 63.) {
      // Hot ducting: brick-red lagging in hoops.
      float a = p.x / 1.6; base = coat(hall == 3. ? mix(BLUE, PALE, .62) * 1.2 : RUST * 1.05, p, 6.); float f = fract(a); base *= mix(.8, 1.08, smoothstep(0., .5, f) * smoothstep(1., .6, f)); base = mix(base, CREAM * .7, step(f, .09)); base = mix(base, INK, step(abs(f - .11), .02) * .6);
      if (top) { base = coat(CREAM * .96, vP.xz, 6.); base *= 1. - .3 * max(stripe(vP.x / 1.5, .02), stripe(vP.z / 1.5, .02)); base = mix(base, MUST * 1.1, step(rim, .3)); base = mix(base, INK, step(abs(rim - .36), .05) * .6); }
      else { float e = min(q.y, vExt.y - q.y); base = mix(base, hall == 3. ? CREAM : MUST, step(e, .34)); base = mix(base, INK, step(abs(e - .4), .06) * .6); if (gn.y < -.7) base *= .55; }
    } else if (skin == 64.) {
      // The reactor. You can see it breathing.
      float y = vP.y, seg = ang * 16. / 6.28318, f = fract(seg), band = fract(y / 9.); base = panels(coat(mix(DEEP, TEAL, .5), vec2(ang * r, y), 1.), vec2(ang * r, y), vec2(3.14, 4.5), 1.);
      float slot = step(.3, f) * step(f, .7) * step(.16, band) * step(band, .84), run = .55 + .45 * sin(y * .42 - uT * 3. + floor(seg) * .4), pulse = .8 + .2 * sin(uT * 1.7);
      vec3 hot = mix(${glsl(0xc8401c)}, ${glsl(0xffc060)}, run * pulse); base = mix(base, hot, slot); glow += hot * slot * .75; base = mix(base, MUST, step(abs(band - .5) , .5) * step(.93, band) + step(band, .07)); base = mix(base, INK, step(abs(band - .08), .012) + step(abs(band - .92), .012));
      if (gn.y < -.7) { base = ${glsl(0xffa040)}; glow += base * .5; }
    } else if (skin == 65.) {
      base = coat(top ? PALE * 1.05 : mix(TEAL, PALE, .4), p, 3.); vec2 k = p / 3.; float d = min(abs(fract(k.x + k.y) - .5), abs(fract(k.x - k.y) - .5)); float w = fwidth(k.x + k.y), far = smoothstep(.12, .5, w);
      if (!top && vExt.y > 5. && hw > 1.) { base = mix(base * .7, base * 1.1, mix(smoothstep(.41, .43, 1. - d * .0 - (.5 - d)), .5, far)); }
      float e = min(hw - abs(q.x), min(q.y, vExt.y - q.y)); if (!top && vBox.w + vExt.x < 40.) base = mix(base, MUST, step(e, .26) * step(0., hw)); if (top) base = mix(base, CREAM, step(rim, .25)); if (gn.y < -.7) base *= .55;
    } else if (skin == 66.) {
      // Polished by forty years of rubbish.
      base = coat(top ? ${glsl(0x8fa8a0)} : mix(DEEP, TEAL, .6), p, 2.); if (top) { float sc = grain(vec2(vP.x * .35, vP.z * 3.), 2.) + grain(vec2(vP.x * 3., vP.z * .35), 2.); base *= 1. + sc * .1; }
    } else if (skin == 67.) {
      base = panels(coat(CREAM * .86, p, 4.), p, vec2(3., 3.), 4.); float e = top ? rim : min(hw - abs(q.x), min(q.y, vExt.y - q.y)); base = mix(base, mix(INK, MUST * 1.1, hazard(p)), step(e, .55)); if (gn.y < -.7) base *= .55;
    } else if (skin == 68.) {
      // The freighter: cream over rust, and nobody has washed it.
      if (top) { base = panels(coat(CREAM * .98, vP.xz, 5.), vP.xz, vec2(3.4, 4.), 6.); base = mix(base, RUST, step(abs(abs(rel.x) - 2.6), .3)); base = mix(base, MUST, step(rim, .35)); }
      else { base = panels(coat(CREAM * .8, p, 5.), p, vec2(4., 2.4), 6.); base = mix(base, coat(RUST, p, 3.), step(abs(q.y - 3.1), 1.3)); base = mix(base, MUST, step(abs(q.y - 4.75), .16)); float l = 0.; if (abs(q.y - 5.7) < .5) { float f = fract(p.x / 1.4); l = step(.25, f) * step(f, .75) * step(abs(q.y - 5.7), .3); base = mix(base, LAMP, l); glow += LAMP * l * .4; } base = mix(base, BRICK, smoothstep(1.6, 0., q.y) * .7); if (gn.y < -.7) base = panels(BRICK * .9, vP.xz, vec2(3., 3.), 6.); }
    } else if (skin == 69.) {
      base = panels(coat(top ? DECK : mix(TEAL, PALE, .25), p, 7.), p, vec2(2.4, 2.4), 7.); float e = top ? rim : min(q.y, vExt.y - q.y); base = mix(base, mix(INK, MUST * 1.12, hazard(p)), step(e, .5)); if (gn.y < -.7) base *= .6;
    } else if (skin == 71.) {
      float k = h1(id + 3.); vec3 c = k < .42 ? mix(TEAL, BLUE, .5) * 1.1 : k < .62 ? RUST * .92 : k < .82 ? OLIVE : PALE * .8; if (hall == 2.) c = mix(c, RUST, .4); vec2 w = abs(gn.y) > .7 ? vP.xz : p; base = coat(c, w, id); base *= mix(.72, 1.06, smoothstep(-.9, .7, gn.y));
    } else if (skin == 72.) {
      base = coat(top ? CREAM : mix(RUST, MUST, .45), p, 8.); float a = p.x / 1.5 + floor(p.y / 1.5) * .5, b = fract(p.y / 1.5), f = fract(a); float sc = length(vec2(f - .5, b * .9)) ; base *= mix(.72, 1.08, smoothstep(.62, .5, sc)); if (!top) { float e = min(q.y, vExt.y - q.y); base = mix(base, MUST * 1.1, step(e, .3)); float k = .5 + .5 * sin(uT * 6.); glow += MUST * k * (.22 + .5 * step(e, .4)); }
    }
    // Scratches and scuffs, for anyone with their nose to it.
    { vec2 u = abs(gn.y) > .7 ? vP.xz : p; float w = fwidth(u.x) + fwidth(u.y), near = 1. - smoothstep(.012, .045, w); if (near > 0.) { vec2 a = mat2(.8, .6, -.6, .8) * u; float s = soft(vec2(a.x * 9., a.y * .7)) * .5 + soft(vec2(a.y * 11., a.x * .9) + 5.) * .5; base *= 1. + near * (.12 * smoothstep(.62, .7, s) - .1 * smoothstep(.36, .3, s)); } }
    // Down where the sun never gets to, things you use carry a little light of their own.
    if (hall == 3.) glow += base * (skin == 63. || skin == 69. ? .34 : skin == 70. ? .06 : .18); else if (skin == 69. && vP.z < -56. && vP.x > 26.) glow += base * .26;
    if (hall == 2.) glow += EMBER * .16 * smoothstep(12., -20., vP.y) * (gn.y < -.2 ? 1.6 : 1.); if (hall == 3.) glow += ${glsl(0x2fb0a8)} * .12 * smoothstep(-30., -62., vP.y); if (hall == 4.) glow += EMBER * .15 * smoothstep(-2., -34., vP.y);`);
}

/** Stars, a dusty band of more stars, and a very big planet with weather on it. */
function space() {
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: clock, uDice: diceTex },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform float t; ${BRUSHES}
      float puff(vec2 p) { return soft(p) * .5 + soft(p * 2.1 + 3.) * .28 + soft(p * 4.3 + 7.) * .15 + soft(p * 8.7) * .07; }
      void main(){
        vec3 n = normalize(d); vec3 c = mix(${glsl(0x0d2230)}, ${glsl(0x07101c)}, smoothstep(-.1, .7, n.y));
        float band = 1. - smoothstep(.0, .42, abs(dot(n, normalize(vec3(.35, .75, .5))))); vec2 w = vec2(atan(n.x, n.z), n.y); float dust = puff(w * vec2(3., 5.) + 2.); c += mix(${glsl(0x1f4a55)}, ${glsl(0x5a2f3a)}, soft(w * 2.)) * band * dust * .9;
        // Two sizes of star, held to a grid of the sky so they never crawl.
        for (int k = 0; k < 2; k++) { float g = k == 0 ? 46. : 20.; vec3 a = abs(n); vec2 u = a.y > max(a.x, a.z) ? n.xz / a.y : a.x > a.z ? n.zy / a.x : n.xy / a.z; vec2 i = floor(u * g), f = fract(u * g) - .5; float h = h2(i + float(k) * 31.); if (h > (k == 0 ? .8 - band * .2 : .93)) { float r = length(f - (vec2(h1(h * 91.), h1(h * 47.)) - .5) * .6); c += mix(${glsl(0xffe0b0)}, ${glsl(0xb8e8f0)}, h1(h * 13.)) * smoothstep(k == 0 ? .1 : .085, .02, r) * (.4 + .6 * h1(h * 7.)); } }
        // The planet fills the south, below: a curve you could lose a continent behind.
        vec3 P = normalize(vec3(-.28, -.78, .56)); float R = 1.06, a = acos(clamp(dot(n, P), -1., 1.)), e = a / R;
        if (e < 1.) {
          vec3 up = normalize(cross(P, vec3(1., 0., .2))), rt = cross(up, P); vec2 q = vec2(dot(n, rt), dot(n, up)) / sin(R); float z = sqrt(max(0., 1. - dot(q, q))); vec2 m = q / (.55 + z) * 2.6 + vec2(t * .0025, 0.);
          float land = puff(m * 1.4 + 11.), cl = puff(m * vec2(1.5, 3.4) + vec2(t * .004, land * 1.6)); vec3 g = mix(${glsl(0xb8662e)}, ${glsl(0x7c3626)}, smoothstep(.44, .56, land)); g = mix(g, ${glsl(0xd89a48)}, smoothstep(.56, .6, land)); g = mix(g, ${glsl(0xf4dcae)}, smoothstep(.54, .6, cl) * .9); g *= .9 + .2 * smoothstep(.5, .7, cl);
          float day = smoothstep(-.75, .5, dot(q, normalize(vec2(.6, .8))) + z * .5); g *= mix(.16, 1., day); g = mix(g, ${glsl(0xffc890)}, smoothstep(.8, 1., e) * .7 * day); c = g;
        } else c += ${glsl(0xffa868)} * pow(1. - smoothstep(1., 1.16, e), 3.) * .8;
        // Somebody else's sun.
        vec3 S = normalize(vec3(.62, .3, .74)); float su = acos(clamp(dot(n, S), -1., 1.)); c += ${glsl(0xffe8c0)} * (1. - smoothstep(.028, .032, su)) + ${glsl(0xffb070)} * .5 * exp(-su * 9.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  s.renderOrder = 50; s.frustumCulled = false; return s;
}

/** What is at the bottom of things: light, mostly. */
const depths = (a: number, b: number, c: number, pace: number) => {
  const m = new THREE.ShaderMaterial({ fog: false, uniforms: { t: clock, uDice: diceTex }, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec3 w; uniform float t; ${BRUSHES}
      void main(){ vec2 p = w.xz * .045; float s = t * ${pace.toFixed(3)}, a = soft(p + vec2(s, s * .6)), b = soft(p * 2.6 - vec2(s * 1.3, 0.) + a * 2.), v = a * .55 + b * .45; vec3 c = mix(${glsl(a)}, ${glsl(b)}, smoothstep(.3, .56, v)); c = mix(c, ${glsl(c)}, smoothstep(.6, .66, v)); c *= 1. - .25 * smoothstep(.03, 0., abs(v - .45)); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }` });
  return m;
};

/** Light you can see: a soft cone under a lamp. */
const beam = (power: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(T.lamp) }, k: { value: power } },
  vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying float h; varying vec3 n, v; uniform vec3 c; uniform float k; void main(){ float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c, k * h * h * smoothstep(0., .8, e)); }' });

const tubeGeo = (pts: THREE.Vector3[], r: number, n = 12) => { const c = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(pts[i - 1], pts[i])); return { c, g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), pts.length * 8, r, n) }; };

export class Ship implements Stage {
  root = new THREE.Group();
  sky = space();
  fog = new THREE.Fog(0x1d3d48, 105, 380);
  hemi = { sky: 0xa6c6d2, ground: 0xb05a40, power: 1.35 };
  sun = { color: 0xffdca4, power: 2.35 };
  ring = { color: 0x10252b, opacity: 0.85 };
  private parts: { g: THREE.BufferGeometry; skin: Skin }[] = [];
  private paint = surface();
  private lamps: { m: THREE.MeshBasicMaterial; f: (t: number) => number; c: THREE.Color }[] = [];
  private motes: THREE.Points;

  constructor(_level: HubLevel) {
    this.shell(); this.hanging(); this.plumbing(); this.lights(); this.life(); this.freighter(); this.den(); this.outside();
    const g = new THREE.BufferGeometry(); const made = this.parts.map((p) => ({ g: facet(p.g), skin: p.skin })); const all = join(made.map((p) => p.g)); dress(all, made); g.copy(all);
    const m = new THREE.Mesh(all, this.paint); m.receiveShadow = true; this.root.add(m);
    // Dust in the light.
    const r = dice(77), n = 500, at = new Float32Array(n * 3); for (let i = 0; i < n; i++) at.set([(r() - 0.5) * 60, r() * 40, (r() - 0.5) * 60], i * 3);
    this.motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: clock, eye: { value: V(0, 0, 0) } }, vertexShader: 'uniform float t; uniform vec3 eye; varying float a; void main(){ vec3 s = vec3(60., 40., 60.), p = position + vec3(sin(t * .13 + position.y), -t * .25, cos(t * .11 + position.x)); p = eye + mod(p - eye, s) - s * .5; vec4 q = viewMatrix * vec4(p, 1.); a = smoothstep(30., 8., -q.z) * smoothstep(1., 4., -q.z); gl_Position = projectionMatrix * q; gl_PointSize = clamp(34. / -q.z, 1., 5.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(1., .86, .6, a * .4); }' }));
    this.motes.frustumCulled = false; this.root.add(this.motes);
  }
  surface() { return this.paint; }
  look(l: string | undefined): Skin { return l === 'box' ? 'freight' : l === 'none' ? 'clear' : l === 'hot' ? 'rib' : l === 'door' ? 'press' : 'walk'; }

  private box(skin: Skin, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { this.parts.push({ g: new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), skin }); }
  private pipe(r: number, pts: [number, number, number][], n = 12) {
    const p = pts.map((q) => V(...q)); this.parts.push({ g: tubeGeo(p, r, n).g, skin: 'pipe' });
    // A collar every so often, and a strap back to the wall.
    for (let i = 1; i < p.length; i++) { const d = p[i].clone().sub(p[i - 1]), l = d.length(), k = Math.max(1, Math.round(l / 9)); d.normalize(); for (let j = 0; j < k; j++) this.parts.push({ g: new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.5, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(...p[i - 1].clone().addScaledVector(d, ((j + 0.5) / k) * l).toArray()), skin: 'pipe' }); }
  }

  private shell() {
    for (const s of SHELL) this.box('bulk', s.min.x, s.min.y, s.min.z, s.max.x, s.max.y, s.max.z);
    const { x: X, s: S, n: N, top } = HANGAR;
    // Ribs over the roof.
    for (const z of [41, 25, 9, -27, -43, -59, -73]) this.box('girder', -X, top - 2.6, z - 0.9, X, top, z + 0.9);
    for (const x of [-22, 22]) this.box('girder', x - 0.7, top - 2.2, N, x + 0.7, top - 0.4, S);
    for (const e of [-1, 1]) { const hi = e < 0 ? 46 : 56; for (let i = 0; i < 8; i++) { const x = e * (56 + i * 16); this.box('girder', x - 0.9, hi - 2.2, WING.z - WING.half, x + 0.9, hi, WING.z + WING.half); for (const s of [-1, 1]) this.box('girder', x - 0.9, e < 0 ? -33 : -22, WING.z + s * WING.half - (s > 0 ? 1.4 : 0), x + 0.9, hi, WING.z + s * WING.half + (s > 0 ? 0 : 1.4)); } }
    // Below the cargo bay its doors stand open on the stars: skirts down to a frame.
    { const a = -X - 3, b = a - WING.len, y0 = -34, y1 = -18; for (const s of [-1, 1]) { const z = WING.z + s * WING.half; this.box('bulk', b, y0, Math.min(z, z + s * 3), a, y1, Math.max(z, z + s * 3)); this.box('press', b, y0 - 1.6, Math.min(z - s * 2, z + s * 3), a, y0, Math.max(z - s * 2, z + s * 3)); } this.box('bulk', b - 3, y0, WING.z - WING.half, b, y1, WING.z + WING.half); this.box('press', b - 3, y0 - 1.6, WING.z - WING.half, b + 2, y0, WING.z + WING.half); }
    // The dropship's own door, in the south wall: shut air, and stars through it.
    const frame = (x0: number, x1: number, y0: number, y1: number) => { this.box('press', x0 - 1, y0, S - 0.5, x0, y1 + 1, S + 0.1); this.box('press', x1, y0, S - 0.5, x1 + 1, y1 + 1, S + 0.1); this.box('press', x0, y1, S - 0.5, x1, y1 + 1, S + 0.1); }; frame(-10, 10, 0, 13);
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(20, 13).rotateY(Math.PI).translate(0, 6.5, S - 0.12), new THREE.ShaderMaterial({ fog: false, uniforms: { t: clock, uDice: diceTex }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; varying vec3 w; uniform float t; ${BRUSHES} void main(){ vec3 v = normalize(w - cameraPosition); vec3 c = mix(${glsl(0x0c2634)}, ${glsl(0x1f5560)}, smoothstep(.4, -.3, v.y)); vec2 g = v.xy / max(v.z, .2) * 24.; float h = h2(floor(g)); c += vec3(1., .9, .75) * step(.93, h) * smoothstep(.16, .06, length(fract(g) - .5)); float pl = length(v.xy / max(v.z, .2) - vec2(-.3, -1.5)) ; c = mix(c, mix(${glsl(0xc27a3c)}, ${glsl(0xf0c890)}, soft(g * .3)), 1. - smoothstep(1.3, 1.31, pl)); float e = min(min(u.x, 1. - u.x) * 20., min(u.y, 1. - u.y) * 13.); c += ${glsl(T.cold)} * (exp(-e * 1.4) * .7 + .06 + .05 * step(.5, fract(w.y * 1.2 - t * .5)));  gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }` })); this.root.add(veil);
    // Round the two great doorways.
    for (const e of [-1, 1]) { const x = e * X, a = Math.min(x, x - e * 0.5), b = Math.max(x, x - e * 0.5), { z, door: d, high: h } = WING; this.box('press', a, 0, z - d - 1.6, b, h + 1.6, z - d); this.box('press', a, 0, z + d, b, h + 1.6, z + d + 1.6); this.box('press', a, h, z - d, b, h + 1.6, z + d); }
    const floor = (m: THREE.Material, x: number, y: number, z: number, w: number, l: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, y, z), m); this.root.add(o); };
    floor(depths(0x8a2a14, 0xf07a28, 0xffd880, 0.09), X + 3 + WING.len / 2, -21.5, WING.z, WING.len, WING.half * 2);
    floor(depths(0x0c4a50, 0x1f8c88, 0x8fe8d8, 0.05), 0, -61, (S + N) / 2, X * 2, S - N);
    this.root.add(new THREE.Mesh(new THREE.CircleGeometry(70, 40).rotateX(-Math.PI / 2).translate(LAIR.x, -34, LAIR.z), depths(0x4a1614, 0xb8481c, 0xffb050, 0.07)));
  }

  /** Cables, struts and a mast: nothing in this place floats. */
  private hanging() {
    const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number, skin: Skin = 'girder') => { const d = b.clone().sub(a), l = d.length(); this.parts.push({ g: new THREE.CylinderGeometry(r, r, l, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), skin }); };
    for (const { x0, x1, z0, z1, top, roof, thin } of HANG) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, long = x1 - x0 > z1 - z0, i = 0.55;
      const feet = thin ? (long ? [[x0 + 1.4, cz], [x1 - 1.4, cz]] : [[cx, z0 + 1.4], [cx, z1 - 1.4]]) : [[x0 + i, z0 + i], [x0 + i, z1 - i], [x1 - i, z0 + i], [x1 - i, z1 - i]];
      // Four chains in to a spreader high overhead, then one fat cable the rest of the way.
      const y = Math.min(roof - 2, top + (thin ? 7 : 13)), h = V(cx, y, cz);
      for (const [x, z] of feet) { this.box('press', x - 0.35, top - 0.3, z - 0.35, x + 0.35, top + 0.45, z + 0.35); bar(V(x, top + 0.4, z), h, 0.09); }
      this.box('press', cx - 0.8, y - 0.4, cz - 0.8, cx + 0.8, y + 0.8, cz + 0.8); if (roof - y > 2.5) bar(h, V(cx, roof, cz), 0.2);
    }
    // The three high landings lean on the wall beside them.
    for (const p of Object.values(PERCH)) { const e = Math.sign(p.x), wall = e * HANGAR.x; for (const s of [-4.6, 4.6]) { bar(V(p.x - e * 4.6, p.y - 0.7, p.z + s), V(wall - e * 0.2, p.y - 11, p.z + s), 0.38); this.box('press', Math.min(wall, wall - e * 0.6), p.y - 12.4, p.z + s - 0.8, Math.max(wall, wall - e * 0.6), p.y - 9.8, p.z + s + 0.8); } bar(V(p.x - e * 1.4, p.y - 4, p.z - 4.6), V(p.x - e * 1.4, p.y - 4, p.z + 4.6), 0.2); }
    // The vault stands on a leg in the hot stuff.
    for (const [x, r] of [[161, 1.9], [168, 1.9]]) { this.parts.push({ g: new THREE.CylinderGeometry(r, r * 1.2, 25, 12).translate(x, -9.6, WING.z - 23), skin: 'pipe' }); for (const y of [2, -8]) this.parts.push({ g: new THREE.CylinderGeometry(r * 1.4, r * 1.4, 1, 12).translate(x, y, WING.z - 23), skin: 'press' }); }
  }

  private plumbing() {
    const { x: X, s: S, n: N } = HANGAR;
    for (const e of [-1, 1]) {
      const w = e * (X - 2);
      this.pipe(1.5, [[w, 33.4, N + 1], [w, 33.4, 12], [w, 40, 18], [w, 64, 18]]); this.pipe(0.7, [[w + e * 0.6, 30.8, N + 1], [w + e * 0.6, 30.8, S]]);
      this.pipe(2.6, [[e * 34, 61, N], [e * 34, 61, S]], 16);
      // Down the wall beside the door and into the floor.
      for (const [z, r] of [[9.5, 0.9], [12, 0.6], [-29.5, 0.9], [-32.4, 1.2]]) this.pipe(r, [[e * (X - r - 0.2), 0, z], [e * (X - r - 0.2), 28, z], [e * (X - r - 0.2), 64, z]]);
    }
    this.pipe(1.2, [[-43, 25.5, S - 1.6], [-14, 25.5, S - 1.6], [-14, 64, S - 1.6]]); this.pipe(0.8, [[14, 64, S - 1.2], [14, 21, S - 1.2], [43, 21, S - 1.2]]);
    this.pipe(1.8, [[-43, 25, N + 2.2], [-14, 25, N + 2.2], [-8, 31, N + 2.2], [8, 31, N + 2.2], [14, 25, N + 2.2], [26, 25, N + 2.2]]); this.pipe(0.8, [[-43, 21.6, N + 1.2], [-16, 21.6, N + 1.2], [-16, 0, N + 1.2]]);
    // Under the floor it is nothing but pipes.
    const r = dice(5); for (let i = 0; i < 9; i++) { const y = -8 - i * 5.5, k = 1 + r() * 1.6; this.pipe(k, [[-X + k + 0.4, y, N], [-X + k + 0.4, y, S]]); this.pipe(k * 0.8, [[-X, y - 2, S - k], [X, y - 2, S - k]]); } for (const x of [-36, -28, 28, 38]) this.pipe(1.1, [[x, -64, S - 3], [x, -4, S - 3]]); for (const [x, z] of [[-24, -70], [0, -73], [-40, -40], [40, -10], [40, 14], [8, 44]]) this.pipe(1.8, [[x, -64, z], [x, -3, z]]);
    // Engine room: a ring main round the core, and feeds off to every corner.
    const c = V(X + CORE.f, 0, WING.z); for (const [y, q, k] of [[47, 13, 1.6], [40, 11, 0.8], [-12, 13, 1.8]]) { this.parts.push({ g: new THREE.TorusGeometry(q, k, 10, 40).rotateX(Math.PI / 2).translate(c.x, y, c.z), skin: 'pipe' }); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; if (k > 1) this.pipe(k * 0.6, [[c.x + Math.sin(a) * q, y, c.z + Math.cos(a) * q], [c.x + Math.sin(a) * 35, y + 3, c.z + Math.cos(a) * 35]]); } }
    for (const s of [-1, 1]) for (const [y, k] of [[34, 2.2], [24, 1.1], [-6, 1.6]]) this.pipe(k, [[X + 3, y, WING.z + s * (WING.half - k - 0.4)], [X + 3 + WING.len, y, WING.z + s * (WING.half - k - 0.4)]]);
    for (const s of [-1, 1]) for (const [y, k] of [[33, 1.4], [-7, 1.2]]) this.pipe(k, [[-X - 3, y, WING.z + s * (WING.half - k - 0.4)], [-X - 3 - WING.len, y, WING.z + s * (WING.half - k - 0.4)]]);
    // Rails for the crane.
    for (const z of [-30, -19, 0, 11]) this.box('girder', -X - 3 - WING.len, 43.2, z - 0.5, -X - 3, 44, z + 0.5);
  }

  private glow(color: number, f: (t: number) => number = () => 1) { const m = new THREE.MeshBasicMaterial({ color }); this.lamps.push({ m, f, c: new THREE.Color(color) }); return m; }
  private lights() {
    const { x: X, n: N, top } = HANGAR, g = new THREE.Group(), warm = this.glow(T.lamp), cold = this.glow(T.cold), red = this.glow(0xff4a28, (t) => (t % 1.6 < 0.8 ? 1 : 0.25)), rim = cel(0x233f44), cone = beam(0.16), put = (q: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); g.add(o); return o; };
    const lampAt = (x: number, y: number, z: number, r: number, drop: number, m = warm) => { put(new THREE.CylinderGeometry(r, r, 0.3, 20), m, x, y, z); put(new THREE.CylinderGeometry(r * 0.7, r * 1.25, 1.1, 20, 1, true), rim, x, y + 0.5, z); if (drop) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 4.2, drop, 24, 1, true).translate(0, -drop / 2, 0), cone); o.position.set(x, y, z); o.renderOrder = 3; this.root.add(o); } };
    for (const [x, z] of [[-22, -22], [22, -22], [22, 28], [-22, 40], [-22, -66], [0, 4]]) lampAt(x, top - 3, z, 2.4, 40);
    for (const i of [0, 2, 4, 6]) { lampAt(-(64 + i * 16), 43, WING.z, 2.2, 34); }
    for (const [x, z] of [[62, -34], [62, 14], [150, -34], [150, 14]]) lampAt(x, 52, z, 2.2, 0);
    // A lit strip up every rib, and lamps along the floor by every way out.
    for (const e of [-1, 1]) for (const z of [41, 25, 9.5, -29.5, -43, -59]) put(new THREE.BoxGeometry(0.12, 5, 0.5), warm, e * (X - 1.45), 8, z);
    for (const x of [-30, -15, 15, 30]) put(new THREE.BoxGeometry(0.5, 5, 0.12), warm, x, 8, N + 1.45);
    for (const s of [-1, 1]) { put(new THREE.BoxGeometry(0.3, 8.4, 0.14), red, s * 6.8, 4.4, N + 2.1); for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.16, 0.3, 1.2), cold, s * 8.86, 1.2, N - 5 - i * 5); }
    for (const e of [-1, 1]) for (const [y, z] of [[0, -28.4], [0, 8.4]]) for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.2, 1.4, 0.5), e < 0 ? this.lampsFor('w', 0xffc040) : this.lampsFor('e', 0xff6a30), e * (X - 0.6), y + 3 + i * 5, z);
    // Under the floor: small cold lamps, close together, along the landing and its walkways.
    for (const [x, z] of [[-17.6, -37.6], [17.6, -37.6], [-17.6, 1.6], [0, 1.6], [-17.6, -18], [17.6, -12]]) { put(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 6), rim, x, ISLE.y + 0.8, z); put(new THREE.SphereGeometry(0.26, 10, 8), cold, x, ISLE.y + 1.7, z); }
    for (let i = 0; i < 6; i++) for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.2, 0.7, 3), i % 2 ? cold : warm, e * (X - 0.15), -12 - i * 7, -60 + i * 17);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { put(new THREE.BoxGeometry(3, 0.4, 0.2), warm, -(56 + i * 17), 12, WING.z + s * (WING.half - 0.12)); put(new THREE.BoxGeometry(0.4, 5, 0.2), this.lampsFor('e', 0xff6a30), 56 + i * 17, 10, WING.z + s * (WING.half - 0.12)); }
    fuse(g, true); this.root.add(g);
  }
  private named = new Map<string, THREE.MeshBasicMaterial>();
  private lampsFor(k: string, c: number) { let m = this.named.get(k); if (!m) { m = this.glow(c); this.named.set(k, m); } return m; }

  /** Doors, ladders, balconies: things a metre or two high, forty metres up. */
  private life() {
    const g = new THREE.Group(), frame = cel(T.mustard), dark = cel(T.ink), leaf = cel(T.brick), steel = cel(T.pale), lamp = this.lampsFor('door', 0xffe0a0), r = dice(41), put = (q: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D) => { const o = new THREE.Mesh(q, m); to.add(o); return o; }, B = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const door = (x: number, y: number, z: number, yaw: number, down: number) => {
      const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = yaw; g.add(o);
      // An eight-sided hatch, like the ones between cabins, with a balcony and a rail.
      const oct = (a: number, b: number, d: number) => { const c = 0.42, s = new THREE.Shape([[-a + c, 0], [a - c, 0], [a, c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, c]].map(([u, v]) => new THREE.Vector2(u, v))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
      put(oct(0.95, 2.6, 0.16), frame, o); put(oct(0.72, 2.3, 0.2), r() < 0.35 ? lamp : dark, o).position.y = 0.12; put(B(0.3, 0.16, 0.3, 0, 2.95, 0.2), lamp, o);
      put(B(4.2, 0.16, 1.5, 0, -0.08, 0.75), frame, o); for (const a of [0.55, 1.05]) { put(B(4.2, 0.07, 0.07, 0, a, 1.46), frame, o); for (const s of [-1, 1]) put(B(0.07, 0.07, 1.4, s * 2.06, a, 0.75), frame, o); } for (const a of [-2.06, -0.7, 0.7, 2.06]) put(B(0.07, 1.1, 0.07, a, 0.52, 1.46), frame, o);
      if (down) { for (const s of [-1, 1]) put(B(0.08, down, 0.08, 1.5 + s * 0.3, -down / 2, 0.3), steel, o); for (let i = 1; i < down / 0.6; i++) put(B(0.6, 0.06, 0.06, 1.5, -i * 0.6, 0.3), steel, o); }
    };
    const { x: X, s: S, n: N } = HANGAR;
    for (const e of [-1, 1]) for (const [y, z, d] of [[36, 32, 0], [47.4, 32, 11], [47.4, -52, 0], [57, -36, 9.6], [57, 2, 0], [36.4, -20, 0], [36.4, 0, 0], [12, 36, 0], [12, -52, 0]]) door(e * X, y, z, e < 0 ? Math.PI / 2 : -Math.PI / 2, d);
    for (const [x, y, d] of [[-30, 47.4, 0], [-30, 57, 9.6], [4, 47.4, 0], [30, 47.4, 9], [4, 38, 0], [-34, 12, 0]]) door(x, y, N, 0, d); for (const [x, y, d] of [[-24, 47.4, 8], [0, 47.4, 0], [24, 57, 9.6], [0, 36, 0], [22, 32, 0]]) door(x, y, S, Math.PI, d);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { door(-(60 + i * 17.4), 14 + ((i * 7) % 3) * 9, WING.z + s * WING.half, s > 0 ? Math.PI : 0, i % 3 === 0 ? 8 : 0); door(60 + i * 17.4, 15 + ((i * 5) % 3) * 11, WING.z + s * WING.half, s > 0 ? Math.PI : 0, i % 3 === 1 ? 10 : 0); }
    for (let i = 0; i < 5; i++) for (const e of [-1, 1]) door(e * X, -14 - i * 8, -62 + i * 23, e < 0 ? Math.PI / 2 : -Math.PI / 2, i % 2 ? 7 : 0);
    // Somewhere to sit: a square of mustard sofas on boxy green bases, under the gallery by the front door.
    const base = cel(0x8ea38c), seat = cel(T.mustard), back = cel(0xb87f28), rug = cel(T.rust), rug2 = cel(T.cream);
    const sofa = (x: number, z: number, yaw: number, w: number) => { const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = yaw; g.add(o); put(B(w, 0.34, 1.3, 0, 0.17, 0), base, o); for (let i = 0; i < Math.round(w / 1.2); i++) { const u = -w / 2 + 0.6 + i * 1.2 * (w / 1.2 / Math.round(w / 1.2)); put(B(1.14, 0.3, 1.16, u, 0.48, 0.05), seat, o); put(B(1.14, 0.72, 0.3, u, 0.96, -0.5), back, o); } for (const s of [-1, 1]) put(B(0.22, 0.86, 1.3, s * (w / 2 + 0.08), 0.43, 0), base, o); };
    sofa(39.8, 27, -Math.PI / 2, 6); sofa(36, 32, Math.PI, 4.8); for (const [w, l, y, m] of [[6, 7, 0.02, rug], [5.4, 6.4, 0.03, rug2], [4.6, 5.6, 0.04, rug]] as const) put(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(36, y, 27.4), m, g); put(B(1.6, 0.12, 2.2, 35.8, 0.62, 27.4), cel(0x3c5c5a), g); put(B(0.5, 0.6, 0.9, 35.8, 0.3, 27.4), dark, g);
    // A set, on, showing nothing in particular.
    put(B(1.5, 1.2, 0.8, 32.4, 1.5, 32), cel(0x46625e), g); put(B(1.1, 0.8, 0.06, 32.4, 1.55, 31.58), this.lampsFor('tv', 0x9fe0d0), g); put(B(1.2, 0.9, 0.7, 32.4, 0.45, 32), base, g);
    // A lattice lamp hung under the gallery.
    for (const x of [34.8]) { put(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5).translate(x, 3.86, 27), dark, g); put(new THREE.CylinderGeometry(0.7, 0.55, 0.42, 8).translate(x, 3.4, 27), lamp, g); for (let i = 0; i < 8; i++) { const a = i * 0.785; put(B(0.07, 0.5, 0.07, x + Math.sin(a) * 0.68, 3.4, 27 + Math.cos(a) * 0.68), frame, g); } }
    this.hideout(g);
    // Railings, where the way in overlooks things.
    const rail = (x0: number, y: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), o = new THREE.Group(); o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); o.rotation.y = a; g.add(o); for (const h of [0.6, 1.1]) put(B(0.09, 0.09, l, 0, h, 0), frame, o); for (let i = 0; i <= Math.round(l / 2); i++) put(B(0.09, 1.1, 0.09, 0, 0.55, -l / 2 + (i / Math.round(l / 2)) * l), frame, o); };
    for (const e of [1]) { rail(e * 28.7, 4.8, 21.1, e * 40.9, 21.1); rail(e * 28.7, 4.8, 28.2, e * 28.7, 32.9); }
    // Notes on a board, a fire point, cable drums: the ordinary mess.
    for (const [x, z, k] of [[-16, 45.6, 1.1], [-13.6, 45, 0.8], [38, -48, 1.2]]) { for (const s of [-1, 1]) put(new THREE.CylinderGeometry(k, k, 0.16, 16).rotateX(Math.PI / 2).translate(x, k, z + s * k * 0.55), frame, g); put(new THREE.CylinderGeometry(k * 0.7, k * 0.7, k, 14).rotateX(Math.PI / 2).translate(x, k, z), leaf, g); }
    fuse(g, true); g.traverse((o) => { (o as THREE.Mesh).receiveShadow = true; }); this.root.add(g);
  }

  /** Behind the containers by the front door: where Antlers has been living, going by the washing. */
  private hideout(g: THREE.Group) {
    const o = new THREE.Group(); g.add(o); const dark = cel(0x24383c), tin = cel(0x5d6f6c), wood = cel(0xa8743f), pale = cel(0xe8d9b0), rust = cel(T.rust), must = cel(T.mustard), green = cel(0x5f8a72), warm = this.glow(0xffc46a, (t) => 0.92 + Math.sin(t * 7) * 0.04), fire = this.glow(0xff7a30, (t) => 0.8 + Math.sin(t * 19) * 0.12 + Math.sin(t * 7) * 0.08), pool = new THREE.MeshBasicMaterial({ color: 0xe07a34, transparent: true, opacity: 0.13, depthWrite: false });
    const put = (q: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => { const k = new THREE.Mesh(q.rotateY(ry).translate(x, y, z), m); k.castShadow = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial; o.add(k); return k; };
    const box = (m: THREE.Material, w: number, h: number, l: number, x: number, y: number, z: number, ry = 0) => put(new THREE.BoxGeometry(w, h, l), m, x, y, z, ry), tube = (m: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, n = 12) => put(new THREE.CylinderGeometry(r0, r1, h, n), m, x, y, z);
    const line = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((u) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag)));
    const cord = (c: THREE.Curve<THREE.Vector3>, r = 0.025) => put(new THREE.TubeGeometry(c, 16, r, 5), dark, 0, 0, 0);
    // Rugs, one on top of another.
    for (const [w, l, y, m, a] of [[9, 7, 0.02, rust, 0.08], [8.2, 6.2, 0.03, pale, 0.08], [7.4, 5.4, 0.04, rust, 0.08], [4, 5.6, 0.05, green, -0.3]] as const) put(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m, -36.4, y, 30.6, a).castShadow = false;
    // A stove made from a drum, its pipe up the wall, a pan on top.
    tube(tin, 0.72, 0.72, 1.3, -42.2, 0.85, 25.4, 16); for (const y of [0.35, 1.35]) put(new THREE.TorusGeometry(0.73, 0.05, 5, 18).rotateX(Math.PI / 2), dark, -42.2, y, 25.4); box(fire, 0.12, 0.42, 0.62, -41.53, 0.8, 25.4); for (const z of [-0.2, 0, 0.2]) box(dark, 0.06, 0.46, 0.05, -41.46, 0.8, 25.4 + z);
    tube(dark, 0.17, 0.17, 9.4, -42.6, 6.2, 25.1, 10); tube(dark, 0.3, 0.3, 0.2, -42.6, 10.9, 25.1, 10); tube(dark, 0.4, 0.34, 0.14, -42, 1.58, 25.5); box(wood, 0.7, 0.06, 0.1, -41.4, 1.62, 25.7, -0.3); put(new THREE.CircleGeometry(2.8, 24).rotateX(-Math.PI / 2), pool, -40.8, 0.07, 25.8).castShadow = false;
    // A hammock from the container to a post.
    tube(tin, 0.12, 0.14, 3.2, -31.4, 1.6, 34.4); const sl = line(new THREE.Vector3(-29, 2.5, 26.2), new THREE.Vector3(-31.4, 2.5, 34.4), 1.35); cord(sl, 0.04);
    { const n = 16, w = 0.75, v: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const u = 0.12 + (i / n) * 0.76, c = sl.getPoint(u), k = Math.sin((i / n) * Math.PI) ** 0.5; for (const e of [-1, -0.5, 0, 0.5, 1]) v.push(c.x + e * w * k * 0.96, c.y + e * e * 0.32 * k, c.z + e * w * k * 0.28); if (i < n) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); o.add(new THREE.Mesh(q, cel(T.mustard, { side: THREE.DoubleSide }))); }
    // Washing: long johns, socks, a bandana.
    const wash = line(new THREE.Vector3(-43.4, 4.3, 35.6), new THREE.Vector3(-31.4, 3.2, 34.4), 0.5); cord(wash); const hang = (u: number, w: number, h: number, m: THREE.Material, dx = 0) => { const c = wash.getPoint(u); box(m, w, h, 0.06, c.x + dx, c.y - h / 2, c.z, 0.1); };
    hang(0.2, 0.9, 0.9, rust); for (const e of [-0.24, 0.24]) { hang(0.2, 0.38, 1.9, rust, e); hang(0.2, 0.3, 0.9, rust, e * 2.6); } for (const [u, m] of [[0.38, pale], [0.43, pale], [0.52, green]] as const) { hang(u, 0.24, 0.7, m); const c = wash.getPoint(u); box(m, 0.42, 0.2, 0.06, c.x + 0.1, c.y - 0.66, c.z, 0.1); } hang(0.64, 1, 0.8, must); hang(0.76, 1.2, 1.5, pale);
    // A bulb on every hook he could find.
    for (const [a, b, sag] of [[[-43.4, 5.4, 24], [-28.6, 4.9, 29], 0.7], [[-28.6, 4.9, 35], [-43.4, 5.6, 31], 0.8], [[-28.6, 4.8, 35.6], [-23.4, 4.8, 40], 0.5]] as const) { const c = line(new THREE.Vector3(...a), new THREE.Vector3(...b), sag); cord(c); for (let i = 1; i < 9; i++) { const q = c.getPoint(i / 9); tube(dark, 0.05, 0.05, 0.12, q.x, q.y - 0.06, q.z, 6); put(new THREE.SphereGeometry(0.12, 8, 6), warm, q.x, q.y - 0.2, q.z); } }
    // A seat out of a car, a crate for a table, cards, a mug, a set with a coat hanger on it.
    box(rust, 0.5, 1.3, 3, -43.2, 1, 30); box(rust, 1.3, 0.5, 3, -42.6, 0.5, 30); for (const z of [29.2, 30.8]) box(pale, 0.06, 0.9, 0.06, -42.92, 1.1, z); box(dark, 1.4, 0.3, 3.1, -42.6, 0.15, 30);
    box(wood, 1.5, 0.8, 1.5, -37.4, 0.44, 32.8, 0.3); box(dark, 1.56, 0.08, 1.56, -37.4, 0.6, 32.8, 0.3); tube(must, 0.14, 0.12, 0.26, -37, 0.97, 33.1); for (let i = 0; i < 4; i++) box(pale, 0.22, 0.015, 0.32, -37.8 + i * 0.16, 0.86 + i * 0.004, 32.5, i * 0.28 - 0.3);
    box(wood, 1.4, 1, 1.2, -36.2, 0.5, 24.3); box(green, 1.5, 1.15, 0.9, -36.2, 1.6, 24.3); box(this.lampsFor('tv', 0x9fe0d0), 1.05, 0.76, 0.06, -36.3, 1.64, 24.77); for (const e of [-1, 1]) { const k = tube(dark, 0.02, 0.02, 1, 0, 0, 0, 5); k.rotation.z = e * 0.5; k.position.set(-36.2 - e * 0.24, 2.6, 24.3); }
    // Shelves along the side: tins, jars, a cactus that has done well.
    for (const y of [1.2, 2.2, 3.2]) box(wood, 0.6, 0.08, 4, -28.8, y, 30.4); for (let i = 0; i < 17; i++) { const y = 1.24 + (i % 3), z = 28.7 + ((i * 7) % 12) * 0.31; tube([rust, must, green, pale][i % 4], 0.12, 0.12, 0.3 + (i % 2) * 0.1, -28.85, y + 0.18, z, 9); }
    tube(rust, 0.4, 0.3, 0.6, -42.7, 0.3, 37.4, 10); tube(green, 0.26, 0.26, 1.5, -42.7, 1.3, 37.4, 9); for (const [e, y] of [[-1, 1.2], [1, 1.5]]) { tube(green, 0.13, 0.13, 0.6, -42.7 + e * 0.48, y + 0.28, 37.4, 7); box(green, 0.4, 0.2, 0.2, -42.7 + e * 0.3, y, 37.4); }
    // Light under the gap, if you're looking.
    for (const [x, z, r] of [[-36.4, 31, 6.4], [-36.4, 31, 5], [-36.4, 31, 3.4], [-26.4, 38.6, 3.4], [-26.4, 38.6, 2.4]]) put(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), pool, x, 0.075 + (7 - r) * 0.004, z).castShadow = false;
  }

  /** What hangs in the middle of everything. You can see it from anywhere, so you always know which way is in. */
  private freighter() {
    const { at, w, l } = HULK, g = new THREE.Group(); g.position.copy(at); const cream = cel(0xd8c698), rust = cel(T.rust), must = cel(T.mustard), dark = cel(0x24383c), glass = cel(0x1c4a52, { emissive: 0x2a7a78, emissiveIntensity: 0.5 }), hot = this.glow(0xff9a48, (t) => 0.8 + Math.sin(t * 23) * 0.12 + Math.sin(t * 9) * 0.08), put = (q: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    // Blunt bow with a wide window, drooping a little.
    const nose = new THREE.CylinderGeometry(w * 0.86, w * 1.414, 7, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1, 0.7, 1); put(facet(nose), cream, 0, -3.5, -l - 3.5); put(facet(new THREE.CylinderGeometry(w * 0.55, w * 0.865, 2, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1, 0.7, 1)), rust, 0, -3.5, -l - 8);
    put(new THREE.BoxGeometry(6.4, 1.5, 0.3), glass, 0, -1.4, -l - 5).rotation.x = -0.34; for (const x of [-2.1, 0, 2.1]) put(new THREE.BoxGeometry(0.2, 1.6, 0.4), must, x, -1.38, -l - 5.02).rotation.x = -0.34;
    // Four engines, one of them never quite off.
    for (const [x, y] of [[-2.6, -1.9], [2.6, -1.9], [-2.6, -5.2], [2.6, -5.2]]) { put(new THREE.CylinderGeometry(1.45, 1.1, 2.6, 16, 1, true).rotateX(Math.PI / 2), cel(0x8a4a30, { side: THREE.DoubleSide }), x, y, l + 1.2); put(new THREE.TorusGeometry(1.45, 0.14, 6, 18), must, x, y, l + 2.5); put(new THREE.CircleGeometry(1.1, 16), y > -3 ? hot : dark, x, y, l + 0.5); }
    // Pods, fins and feet.
    for (const s of [-1, 1]) { put(new THREE.BoxGeometry(2.6, 2.6, 15), rust, s * (w + 1.3), -5, 1); put(new THREE.BoxGeometry(2.8, 0.4, 15.2), must, s * (w + 1.3), -3.6, 1); put(facet(new THREE.CylinderGeometry(1.3, 1.838, 2.4, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2)), dark, s * (w + 1.3), -5, -7.7); for (const z of [-8, 8]) { put(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 8), dark, s * 3.4, -8, z); put(new THREE.CylinderGeometry(1, 1.2, 0.4, 10), must, s * 3.4, -9.2, z); } }
    // The chains it has been hanging on since before anyone can remember.
    for (const x of [-4.4, 4.4]) for (const z of [-11.5, 11.5]) { const top = HANGAR.top - at.y - 2; put(new THREE.CylinderGeometry(0.16, 0.16, top, 6), dark, x, top / 2, z); for (let i = 0; i < top / 1.6; i++) put(new THREE.TorusGeometry(0.34, 0.12, 5, 8).rotateY(i % 2 ? 1.57 : 0), must, x, 0.8 + i * 1.6, z).castShadow = false; put(new THREE.BoxGeometry(1.4, 0.7, 1.4), must, x, 0.05 - 0.36, z); }
    fuse(g, true); this.root.add(g);
  }

  /** The pit where the pipes go. */
  private den() {
    const c = LAIR, r = dice(9), R = 71, bricks = this.parts;
    const g = new THREE.CylinderGeometry(R, R, 104, 40, 1, true).scale(-1, 1, 1).translate(c.x, 16, c.z); bricks.push({ g, skin: 'bulk' });
    for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2 + r() * 0.08, k = 1.6 + r() * 2.6, d = R - k - r() * 2, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (Math.abs(x) < 16 && z > c.z) continue; const y1 = r() < 0.25 ? 12 + r() * 26 : 68; bricks.push({ g: new THREE.CylinderGeometry(k, k, y1 + 36, 14).translate(x, (y1 - 36) / 2, z), skin: 'pipe' }); for (let y = -30 + r() * 10; y < y1; y += 11 + r() * 8) bricks.push({ g: new THREE.CylinderGeometry(k * 1.16, k * 1.16, 0.9, 14).translate(x, y, z), skin: 'pipe' }); if (y1 < 60) bricks.push({ g: new THREE.TorusGeometry(k * 1.02, 0.3, 6, 14).rotateX(Math.PI / 2).translate(x, y1, z), skin: 'girder' }); }
    for (const [y, k, q] of [[44, 3, 60], [52, 1.6, 54], [-22, 2.4, 58]]) bricks.push({ g: new THREE.TorusGeometry(q, k, 10, 56).rotateX(Math.PI / 2).translate(c.x, y, c.z), skin: 'pipe' });
    // Braces from the wall to the column the deck stands on.
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; bricks.push({ g: new THREE.BoxGeometry(1.6, 1.6, 62).translate(0, 0, 34).rotateY(a).translate(c.x, c.y - 12, c.z), skin: 'girder' }); }
    const lampM = this.glow(0xffc070), g2 = new THREE.Group(); const roof = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(Math.PI / 2).translate(c.x, 67, c.z), cel(0x1c3034)); g2.add(roof); const eye = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.6, 32).translate(c.x, 64, c.z), lampM); g2.add(eye);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(9, 19, 52, 32, 1, true).translate(c.x, 37, c.z), beam(0.13)); cone.renderOrder = 3; this.root.add(cone);
    for (let i = 0; i < 20; i++) { const a = i * 0.314 + 0.1; g2.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 0.3).translate(0, 14 + (i % 3) * 12, R - 0.4).rotateY(a).translate(c.x, 0, c.z), lampM)); }
    fuse(g2, true); this.root.add(g2);
  }

  /** For anyone who takes the scenic route. */
  private outside() {
    const { x: X, s: S } = HANGAR, y = S + 3;
    for (const x of [-X + 1, -14, 14, X - 1]) this.box('girder', x - 1.2, -20, y, x + 1.2, 69, y + 2);
    this.box('girder', -X, 29.6, y, X, 31, y + 1.4); this.box('girder', -X, 64, y, X, 66, y + 3);
    const g = new THREE.Group(), red = this.lampsFor('nav', 0xff5030), cold = this.lampsFor('navb', T.cold), pale = cel(0xb8b098), must = cel(T.mustard), put = (q: THREE.BufferGeometry, m: THREE.Material) => g.add(new THREE.Mesh(q, m));
    // Two long booms with a lamp on the end, a dish, and an array that catches somebody else's sun.
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.5, 0.8, 34, 8).rotateX(Math.PI / 2).translate(s * 52, 60, y + 14), pale); put(new THREE.SphereGeometry(1, 12, 10).translate(s * 52, 60, y + 31), s < 0 ? red : cold); for (let i = 0; i < 4; i++) { put(new THREE.BoxGeometry(17, 0.2, 5.4).translate(s * 66, 60, y + 4 + i * 6.6), cel(0x28506a)); put(new THREE.BoxGeometry(17.4, 0.3, 0.3).translate(s * 66, 60.1, y + 7 + i * 6.6), must); } }
    put(new THREE.SphereGeometry(7, 20, 8, 0, 6.3, 0, 1).rotateX(1.2).translate(-14, 14, y + 9), cel(0xd8ccaa, { side: THREE.DoubleSide })); put(new THREE.CylinderGeometry(0.3, 0.5, 10, 6).rotateX(1.57).translate(-14, 12, y + 4), pale);
    for (let i = 0; i < 9; i++) put(new THREE.BoxGeometry(0.5, 0.5, 0.3).translate(-X + 6 + i * 9.5, 33, y + 0.1), i % 2 ? red : cold);
    fuse(g, true); this.root.add(g);
  }

  update(t: number, cam: THREE.Vector3) {
    clock.value = t; this.sky.position.copy(cam); (this.motes.material as THREE.ShaderMaterial).uniforms.eye.value.copy(cam);
    for (const l of this.lamps) l.m.color.copy(l.c).multiplyScalar(l.f(t));
  }
}

