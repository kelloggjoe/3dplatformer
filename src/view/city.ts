import { BINS, BLOCKS, CARS, DRUMS, LOTS, LOW, POSTS, ROLLER, WALLS, WRECK } from '../sim/hubs/hub3b';
import * as THREE from 'three';
import { parked } from './car';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HubLevel } from '../sim/adventure';
import { dress, type Skin } from '../sim/hubs/kit';
import { ALLEY, front, TOWN } from '../sim/hubs/hub3';
import { THRONE } from '../sim/hubs/vulture';
import { COIN, CREST, N, billboard, canvas, cards, cel, css, emblem, neon, fuse, diceTex, bandit, shopWindow, thin, PROUD } from './paint';
import type { Stage } from './stage';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const lin = (c: number) => new THREE.Color(c);

/** Big signs: what hangs there, where, which way it faces, how wide, and the colour it throws on wet ground. */
interface Sign { art: string; at: THREE.Vector3; yaw: number; w: number; tint: number; sick?: boolean }
/** Where the elevated line runs, north of the gate. */
const LINE = -76;
const SIGNS: Sign[] = [
  { art: 'vulture', at: V(0, 39, -206), yaw: 0, w: 66, tint: N.crimson },
  { art: 'bronco', at: V(35, 34, -56), yaw: -0.42, w: 25, tint: 0xff8a3a },
  { art: 'revolver', at: V(-33, 27, -84), yaw: 0.3, w: 23, tint: N.turq, sick: true },
  { art: 'boot', at: V(74, 30, 98), yaw: -2.5, w: 24, tint: N.crimson },
  { art: 'cards', at: V(77, 25, 22), yaw: -1.75, w: 21, tint: N.gold },
  { art: 'martini', at: V(-130, 36, -94), yaw: 0.95, w: 28, tint: N.turq },
  { art: 'horseshoe', at: V(-46, 24, 88), yaw: 2.65, w: 23, tint: N.blue, sick: true },
  { art: 'slots', at: V(-156, 34, 26), yaw: 1.5, w: 31, tint: N.gold },
  { art: 'cards', at: V(182, 30, -40), yaw: -1.5, w: 26, tint: N.crimson },
  { art: 'slots', at: V(120, 34, -116), yaw: -0.5, w: 26, tint: N.violet },
  // Over his own front gate.
  { art: 'horseshoe', at: V(0, 12.4, -15.4), yaw: 0, w: 7.5, tint: N.gold },
];

export const clock = { value: 0 };
const cardArt = { value: null as THREE.Texture | null };

/** Every solid surface in the city: the skin painted on each block decides what the shader draws. */
export function surface(tint = 0, back = 0) {
  const m = cel(0xffffff);
  cardArt.value ??= cards();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uT: clock, uDice: diceTex, uCards: cardArt, uHaze: { value: lin(N.haze) }, uTint: { value: tint }, uBack: { value: back },
      uSignP: { value: SIGNS.slice(0, 8).map((q) => q.at) }, uSignC: { value: SIGNS.slice(0, 8).map((q) => lin(q.tint)) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 box, ext; varying vec3 vP, vN, vW; varying vec4 vBox, vExt;\n${PROUD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal; vBox = box; vExt = ext; vW = (modelMatrix * vec4(position, 1.)).xyz;\n// Boards and brass lie on top of whatever they share a face with.\nif (ext.w > 2.5 && ext.w < 4.5) transformed += proud(position, box, ext) * .012;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(normal.y) < .3) gl_Position.z += min(5e-4 * max(gl_Position.w, .5), .06 / max(gl_Position.w, .5));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP, vN, vW; varying vec4 vBox, vExt;
        uniform float uT, uTint, uBack; uniform vec3 uHaze, uSignP[8], uSignC[8]; uniform sampler2D uCards;
        float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // Blocky brushwork that melts away before it can shimmer.
        uniform highp sampler2D uDice;
        float grain(vec2 p, float n) { vec2 q = p * n; return mix(texelFetch(uDice, ivec2(floor(q)) & 255, 0).r - .5, 0., smoothstep(.35, 1.1, max(fwidth(q.x), fwidth(q.y)))); }
        float brush(vec2 p) { return grain(p, 1.3) * .5 + grain(p, 5.) * .5; }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(uDice, (i + f + .5) / 256., 0.).r; }
        float stripe(float x, float w) { float f = fwidth(x) + 1e-4, d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f, d)) * (1. - smoothstep(.3, .9, f)); }
        float f1(float x) { return fwidth(x); }
        float ring(float r, float at, float w) { float f = fwidth(r) + 1e-4; return 1. - smoothstep(w, w + f, abs(r - at)); }
        // No two landlords buy the same brick.
        vec3 tone(float id) { float k = floor(h1(id + 11.) * 5.); return k < 1. ? vec3(1.) : k < 2. ? vec3(.5, 1.5, 1.35) : k < 3. ? vec3(1.9, .85, .95) : k < 4. ? vec3(.6, 1.05, 1.5) : vec3(2.3, 1.35, .7); }
        // Each side of town has its own light: timber and orange east, crimson and gold west, theatre pink north-west, dockyard green north-east.
        vec3 hood(vec2 p) {
          p = normalize(p - vec2(0., 8.));
          vec4 k = pow(max(vec4(dot(p, vec2(.94, .34)), dot(p, vec2(-.94, .34)), dot(p, vec2(-.68, -.73)), dot(p, vec2(.82, -.57))), 0.), vec4(7.));
          return (vec3(1.) * .12 + vec3(2.5, 1.05, .42) * k.x + vec3(2.3, .5, .55) * k.y + vec3(1.9, .5, 1.9) * k.z + vec3(.35, 1.75, 1.5) * k.w) / (.12 + k.x + k.y + k.z + k.w);
        }
        // Tall strips of tube light up some of the walls, running upward.
        vec3 blade(vec2 w, float id, float y) {
          if (h1(id + 5.) < .5) return vec3(0.);
          float f = fwidth(w.x), k = 1. - smoothstep(.16, .22 + f, abs(mod(w.x + h1(id) * 9., 16.) - 8.)); k *= step(-12., y) * step(y, 26. + h1(id + 2.) * 30.);
          float run = .55 + .45 * step(.5, fract(y * .12 - uT * .9)); vec3 c = h1(id + 7.) < .4 ? vec3(1., .04, .16) : h1(id + 7.) < .75 ? vec3(.02, .75, .65) : vec3(.4, .12, 1.);
          return c * k * run;
        }
        vec3 WOOD = vec3(.33, .14, .07), GOLD = vec3(1., .53, .07), CREAM = vec3(.92, .78, .55);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gn = normalize(vN), base, glow = vec3(0.);
        vec3 rel = vP - vec3(vBox.x, vBox.y, vBox.z);
        float r = length(rel.xz), ang = atan(rel.x, rel.z), R = min(vBox.w, vExt.x), id = floor(vExt.z + .5), skin = floor(vExt.w + .5), wet = 0.;
        bool top = gn.y > .64, under = gn.y < -.2, inside = dot(gn.xz, rel.xz) < 0. && r < R * .82;
        bool axis = max(abs(gn.x), abs(gn.z)) > .995;
        // Along the wall, in metres: flat walls by their own direction, round ones by the angle.
        float along = skin == 2. || (skin == 3. && vBox.w < 12. && abs(vBox.w - vExt.x) < 6. && !axis) ? ang * max(r, .01) : gn.z * vP.x - gn.x * vP.z;
        vec2 wall = vec2(along, vP.y);
        if (skin == 0. || skin == 5.) {
          if (top) {
            // Big worn slabs, puddled.
            vec2 c = vec2(vP.x + floor(vP.z * .5) * 1.1, vP.z) * .5; float slab = h2(floor(c));
            base = mix(vec3(.062, .056, .165), vec3(.092, .076, .215), slab) * (1. + brush(vP.xz) * .4);
            if (skin == 5.) base = mix(vec3(.055, .085, .17), vec3(.075, .11, .21), slab) * (1. + brush(vP.xz) * .3);
            float j = max(stripe(c.x, .018), stripe(c.y, .018));
            base *= 1. - j * .5;
            if (skin == 0.) {
              // Paint on the road, worn by a lot of boots: the Strip runs straight to his gate.
              float worn = step(.36, soft(vP.xz * 1.7) * .7 + soft(vP.xz * 5.) * .3), z = vP.z;
              float lane = step(abs(abs(vP.x) - 4.6), .13) * step(-25., z) * step(z, 9.) + step(abs(vP.x), .11) * step(.5, fract(z * .25)) * step(-6.6, z) * step(z, 9.);
              float zebra = step(abs(vP.x), 4.) * step(.5, fract(vP.x * .5 + .25)) * step(abs(z + 9.4), 1.7);
              base = mix(base, vec3(.5, .36, .2), min(1., lane + zebra) * worn * .62);
            }
            wet = smoothstep(.42, .62, soft(vP.xz * .23) * .7 + soft(vP.xz * .6) * .3) * .8 + .2; wet *= 1. - j * .5;
            if (skin == 5.) { float t = abs(fract((vP.x + vP.z) * .35) - .5); wet *= .7; float e = max(abs(rel.x) - vBox.w, abs(rel.z) - vExt.x); base = mix(base, t > .25 ? vec3(.75, .42, .05) : vec3(.06, .05, .12), step(-.9, e) * step(e, -.45) * .75); }
          } else {
            // Offices that never close, over a service level.
            vec2 cell = vec2(wall.x / 1.9, wall.y / 2.6), q = fract(cell), n = floor(cell);
            float on = h2(n + id * 7.) * (.55 + .6 * h2(vec2(floor(n.y * .5), id))), far = smoothstep(.5, 1.4, max(fwidth(cell.x), fwidth(cell.y)));
            base = mix(vec3(.026, .018, .085), vec3(.04, .022, .1), step(.5, h2(vec2(n.x, id)))) * (1. + brush(wall) * .4);
            float win = step(.2, q.x) * step(q.x, .8) * step(.24, q.y) * step(q.y, .74);
            vec3 lamp = on > .82 ? vec3(.1, .75, .7) : on > .5 ? vec3(1., .55, .16) : vec3(.9, .2, .35);
            glow += lamp * mix(win * step(.45, on) * (.55 + .45 * step(.5, q.y)), .1, far) * .8;
            base = mix(base, vec3(.02, .012, .05), win * (1. - far)); base *= tone(id);
            glow += blade(wall, id, vW.y);
          }
        } else if (skin == 1.) {
          float w = smoothstep(16.3, 16.45, r), big = step(12., max(vBox.w, vExt.x) + length(vBox.xz) * 0. + r);
          if (top) {
            base = vec3(.014, .15, .1) * (1. + grain(vP.xz, 14.) * .22 + brush(vP.xz) * .16);
            // Anything thick is a piece of the big table: the middle, or a wedge built round the origin.
            if (vExt.y > 2.2) {
              vec2 q = vP.xz - (vExt.y > 3. ? vBox.xz : vec2(0.)); float rr = length(q), aa = atan(q.x, q.y);
              base = mix(base, vec3(.95, .6, .14) * .8, ring(rr, 13.6, .06) * .7);
              // A place for each player's bets.
              vec2 seat = vec2((fract(aa * 8. / 6.2832) - .5) * 6.2832 / 8. * rr, rr - 10.6);
              float card = max(abs(seat.x) - .7, abs(seat.y) - 1.);
              base = mix(base, CREAM * .62, (1. - smoothstep(.03, .06, abs(card))) * .6);
              // Padded leather rail round the outside.
              if (rr > 15.9) { float pad = abs(fract(aa * 40. / 6.2832) - .5); base = mix(vec3(.3, .03, .07), vec3(.16, .015, .05), smoothstep(.36, .5, pad)) * (1. + brush(vP.xz) * .3); base = mix(base, GOLD * .9, ring(rr, 15.95, .09)); }
            } else { float e = max(abs(rel.x) - vBox.w, abs(rel.z) - vExt.x); base = mix(base, WOOD * 1.2, step(-.45, e)); base = mix(base, GOLD * .8, (1. - smoothstep(.04, .07, abs(e + .95)))); }
          } else { base = mix(WOOD * .75, WOOD * 1.25, step(.5, fract(vP.y * 1.6))) * (1. + brush(wall) * .4); base = mix(base, GOLD * .7, stripe((rel.y + .25) / 40., .003)); }
        } else if (skin == 2.) {
          float pick = floor(h1(id + 3.) * 5.);
          vec3 A = pick < 1. ? vec3(.62, .03, .1) : pick < 2. ? vec3(.03, .2, .6) : pick < 3. ? vec3(.02, .36, .33) : pick < 4. ? vec3(.3, .06, .5) : vec3(.72, .3, .03);
          if (top) {
            float t = fract(ang * 6. / 6.2832 + .5), spot = step(abs(t - .5), .17), rim = step(R * .8, r);
            base = mix(A, CREAM, rim * spot);
            base = mix(base, CREAM, ring(r, R * .74, R * .022)); base = mix(base, CREAM * .9, ring(r, R * .52, R * .012));
            // Suits pressed into the middle ring would be too fine to read: diamonds do.
            float d = abs(fract(ang * 12. / 6.2832) - .5) * R * .26 + abs(r - R * .63); base = mix(base, A * 1.9 + .04, step(d, R * .05));
            base *= 1. + brush(rel.xz) * .3;
          } else {
            // Down the side it is a stack, none of them quite straight.
            float y = -rel.y / .62, k = floor(y), t = fract((ang + h1(k + id) * .3) * 6. / 6.2832), f = fwidth(y);
            float p2 = floor(h1(k + id * 3.) * 5.); vec3 B = k < .5 || h1(k * 1.7 + id * 5.) > .16 ? A : p2 < 1. ? vec3(.62, .03, .1) : p2 < 2. ? vec3(.03, .2, .6) : p2 < 3. ? vec3(.02, .36, .33) : p2 < 4. ? vec3(.3, .06, .5) : vec3(.72, .3, .03);
            base = mix(B, CREAM, step(abs(t - .5), .16)) * (.8 + brush(wall) * .3);
            base *= mix(1. - .65 * step(.86, fract(y)), .9, smoothstep(.3, .9, f));
          }
        } else if (skin == 3.) {
          if (top) { base = mix(vec3(.12, .075, .17), vec3(.17, .1, .2), step(.5, fract(ang * 9. / 6.2832))) * (1. + brush(vP.xz) * .3); base = mix(base, GOLD * .8, ring(r, 8.3, .08) * step(abs(R - 8.2), 1.6) * (1. - uBack)); wet = .35;
            // Nobody has been up on the other roofs in years: tar, patches and puddles.
            if (uBack > 0.) { base = vec3(.035, .024, .06) * (1. + brush(vP.xz) * .5 + step(.62, soft(vP.xz * .3)) * .5); wet = .1; } }
          else if (inside) {
            // Down the lift shaft: buttoned velvet and brass.
            vec2 q = vec2(ang * 14. / 6.2832, vP.y * .55), d = abs(fract(q + vec2(0., floor(q.x) * .5)) - .5);
            base = vec3(.02, .06, .13) * (1.25 - (d.x + d.y) * .7); base = mix(base, GOLD * .75, stripe(vP.y / 6.8, .012));
          } else {
            // Art deco: fluted, tall lit slots, gold bands where it steps.
            float u = wall.x / 1.5, q = fract(u), n = floor(u), f = smoothstep(.4, 1.2, fwidth(u)), y = rel.y;
            base = mix(vec3(.036, .024, .11), vec3(.062, .034, .15), mix(step(.32, abs(q - .5)), .4, f)) * (1. + brush(wall) * .35);
            float fl = floor(vP.y / 3.4), fy = fract(vP.y / 3.4), slot = step(abs(q - .5), .24) * step(.24, fy) * step(fy, .74), on = step(.5, h2(vec2(n, fl)) * (.55 + .65 * h2(vec2(fl * .7, id))));
            glow += mix(vec3(1., .5, .13), vec3(.12, .8, .75), step(.86, h2(vec2(fl, n)))) * mix(slot * on, .1, f) * (.45 + .5 * h2(vec2(n + 9., fl)));
            // Close to, they are windows: a frame, a bar across, and now and then a blind half down.
            float nigh = 1. - smoothstep(.04, .12, f1(u)), edge = max(abs(q - .5) / .24, abs(fy - .49) / .25), blind = step(.6, h2(vec2(n + 3., fl + id))) * step(.5, fy);
            glow *= mix(1., (1. - step(.84, edge)) * (1. - step(abs(fy - .5), .012)) * (1. - blind * (.55 + .3 * step(.5, fract(fy * 34.)))) * (.75 + (fy - .24) * .9), nigh);
            base = mix(base, vec3(.17, .07, .06), step(.84, edge) * step(edge, 1.12) * nigh);
            base *= tone(id); glow += blade(wall, id, vW.y);
            float band = max(step(-1.25, y) * step(y, -.3), stripe((y + 12.) / 11.5, .03)); base = mix(base, GOLD * .75, band * (1. - uBack * .78)); glow *= 1. - band;
          }
        } else if (skin == 4.) {
          // Frontier boards, painted once.
          vec2 b = top ? vP.zx : vec2(vP.y, along); float k = floor(b.x / .42), t = h1(k + id);
          base = mix(vec3(.3, .15, .08), vec3(.42, .22, .11), t) * (1. + grain(vec2(b.x * 5., b.y * .7), 3.) * .35);
          if (!top) base = mix(base, vec3(.05, .27, .29), step(.35, soft(vec2(b.y * 1.3, k * .7))) * .75);
          base *= 1. - stripe(b.x / .42, .05) * .55;
          if (!top && vExt.y > 5. && vExt.y < 12.5 && rel.y > -7. && rel.y < -1.6) { float q = fract(along / 3.6), v = fract((rel.y + 7.2) / 5.6); float win = step(abs(q - .5), .2) * step(.2, v) * step(v, .85), bar = step(abs(q - .5), .012) + step(abs(v - .52), .015); glow += vec3(1., .5, .13) * win * (1. - bar) * .85; base = mix(base, vec3(.62, .34, .1), step(abs(q - .5), .235) * step(.17, v) * step(v, .88)); }
        } else if (skin == 6.) {
          float hw = abs(gn.z) * vBox.w + abs(gn.x) * vExt.x;
          if (top || hw < 2.) base = CREAM * .85;
          else { vec2 uv = vec2(dot(rel.xz, vec2(gn.z, -gn.x)) / hw * .5 + .5, 1. + rel.y / vExt.y); base = texture2D(uCards, vec2((floor(mod(id + uTint, 4.)) + clamp(uv.x, .01, .99)) / 4., uv.y)).rgb * .9; }
          base *= 1. + brush(wall) * .12;
        } else if (skin == 7.) {
          // Dice. Six on top, and round the sides whatever comes up.
          vec2 q = top ? rel.xz / vec2(vBox.w, vExt.x) : vec2(dot(rel.xz, vec2(gn.z, -gn.x)) / (abs(gn.z) * vBox.w + abs(gn.x) * vExt.x), 1. + rel.y / vExt.y * 2.);
          vec2 half_ = top ? vec2(vBox.w, vExt.x) : vec2(abs(gn.z) * vBox.w + abs(gn.x) * vExt.x, vExt.y * .5);
          float n = top ? 6. : 1. + floor(h1(id + floor(gn.x * 2. + 3.) + gn.z * 5.) * 5.), pip = 0., pr = min(half_.x, half_.y) * .17;
          vec2 a = abs(q); if (top) a = abs(vec2(q.y, q.x));
          vec2 hh = top ? half_.yx : half_;
          if (n != 2. && n != 4. && n != 6.) pip = 1. - smoothstep(pr, pr + .05, length(q * half_));
          if (n > 1.5) { vec2 z = n < 3.5 ? vec2(q.x * sign(q.y + .0001), a.y) : a; if (n > 3.5 || q.x * q.y > 0.) pip = max(pip, 1. - smoothstep(pr, pr + .05, length((a - .55) * hh))); }
          if (n > 5.5) pip = max(pip, 1. - smoothstep(pr, pr + .05, length((a - vec2(0., .55)) * hh)));
          base = mix(top ? vec3(.42, .025, .06) : vec3(.33, .015, .05), CREAM, pip) * (1. + brush(top ? vP.xz : wall) * .2);
        } else if (skin == 8.) {
          if (top) {
            // A roulette wheel you could land a ship on. The rim, the numbers, and wood in the middle.
            float a = ang * 38. / 6.2832, k = floor(a), pocket = k == 0. || k == -19. ? 2. : mod(k + (k < 0. ? 1. : 0.), 2.);
            vec3 P = pocket == 2. ? vec3(.02, .36, .17) : pocket > .5 ? vec3(.52, .03, .09) : vec3(.07, .05, .13);
            base = mix(WOOD * 1.25, WOOD * 1.7, step(.5, fract(ang * 8. / 6.2832))) * (1. + brush(rel.xz) * .3);
            float pk = step(9.2, r) * step(r, 16.4); base = mix(base, P * (1. + brush(rel.xz) * .25), pk);
            base = mix(base, GOLD * .85, max(max(ring(r, 9.2, .12), ring(r, 16.4, .14)), pk * stripe(a, .02)));
            base = mix(base, CREAM, (1. - smoothstep(.55, .62, length(vec2((fract(a) - .5) * r * .1653, r - 14.9)))) * pk * .9);
            base = mix(base, GOLD * .7, ring(r, 5.2, .1));
          } else base = mix(WOOD * .8, WOOD * 1.2, step(.5, fract(vP.y * .8))) * (1. + brush(wall) * .4);
        } else if (skin == 11.) {
          // A brass spout, polished by weather: too steep and too slick to stand on.
          base = GOLD * mix(.4, .5, step(.5, fract(ang * 6. / 6.2832))) * (1. + brush(vec2(ang * 3., vP.y)) * .25); base = mix(base, vec3(.12, .04, .03), stripe(vP.y / 5., .02)); base = mix(base, CREAM, step(-.35, rel.y));
        } else if (skin == 10.) {
          // Lacquer and brass, a sunburst across both leaves.
          vec2 q = vec2(dot(rel.xz, vec2(gn.z, -gn.x)), rel.y + vExt.y); float hw = abs(gn.z) * vBox.w + abs(gn.x) * vExt.x, a = atan(q.x, q.y + .001), d = length(q);
          base = mix(vec3(.2, .012, .05), vec3(.3, .02, .07), step(.5, fract(a * 3.2))) * (1. + brush(q) * .2);
          base = mix(base, GOLD * .75, max(stripe(a * 3.2, .03), max(ring(d, vExt.y * .32, .07), ring(d, vExt.y * .72, .05))));
          base = mix(base, GOLD * .8, max(step(hw - .22, abs(q.x)), max(step(vExt.y - .22, q.y), 1. - smoothstep(.04, .06, abs(q.x))))); if (top) base = GOLD * .7;
        } else {
          if (top) {
            // The kind of carpet that hides forty years of cigarettes.
            vec2 q = vP.xz / 3.2, i = floor(q), f = fract(q) - .5; float d = length(f), fan = length(fract(q + .5) - .5);
            base = mix(vec3(.1, .022, .11), vec3(.125, .026, .125), mod(i.x + i.y, 2.));
            base = mix(base, vec3(.3, .13, .05), ring(d, .4, .014) * .8); base = mix(base, vec3(.03, .15, .19), ring(d, .27, .03) * .8); base = mix(base, vec3(.26, .04, .1), (1. - smoothstep(.1, .13, abs(f.x) + abs(f.y)))); base = mix(base, vec3(.24, .11, .05), 1. - smoothstep(.07, .09, fan));
            base *= 1. + grain(vP.xz, 9.) * .25;
          } else { base = mix(vec3(.06, .015, .07), vec3(.1, .025, .11), step(.5, fract(wall.x / 2.4))) * (1. + brush(wall) * .3); base = mix(base, GOLD * .7, step(-1., rel.y) * step(rel.y, -.55)); }
        }
        if (uBack > 0.) { vec3 H = hood(vW.xz); base *= mix(vec3(1.), H, .8); glow = mix(glow, dot(glow, vec3(.45, .45, .3)) * H * 1.35, .62); }
        if (under) base *= .5;
        if (wet > 0.) {
          // Signs smeared across wet ground: long toward you, narrow across.
          vec3 e = normalize(vW - cameraPosition); float rough = (soft(vP.xz * 2.3) - .5) * .11 + grain(vP.xz, 3.) * .03;
          vec3 mirror = reflect(e, vec3(0., 1., 0.)); float az = atan(mirror.x, mirror.z) + rough, up = max(0., mirror.y);
          for (int i = 0; i < 8; i++) {
            vec3 L = uSignP[i] - vW; float d = length(L.xz), da = atan(L.x, L.z) - az; da = abs(atan(sin(da), cos(da)));
            float wide = 9. / d, high = L.y / d;
            glow += uSignC[i] * exp(-da * da / (wide * wide * .3)) * smoothstep(high + .5, high * .4, up) * wet * .6 * smoothstep(210., 40., d);
          }
          glow += vec3(.45, .12, .42) * wet * pow(1. - abs(e.y), 4.) * .3;
        }
        float sink = top ? smoothstep(-26., -60., vW.y) * .95 : smoothstep(-5., -26., vW.y); base = mix(base, uHaze, sink * .9); glow *= 1. - sink * .75;
        // The street lights whatever stands on it, a little, from below.
        if (!top) { float foot = exp(-max(0., vW.y + 28.) * .3) * step(-28.5, vW.y); glow += (base * .55 + vec3(.05, .016, .05)) * foot * .55; }
        diffuseColor.rgb = base;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  return m;
}

/** Movers carry no paint of their own, so give each one a coat here. */
export function coat(g: THREE.BufferGeometry, skin: Skin) { if (!g.getAttribute('box')) dress(g, [{ g, skin }]); }

/** A lit edge round everything you can stand on, so the way ahead reads against the night. */
function trim(level: HubLevel) {
  const g = level.groundGeometry, p = g.getAttribute('position'), nrm = g.getAttribute('normal'), ext = g.getAttribute('ext');
  const edges = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; skin: number; n: number }>();
  const key = (v: THREE.Vector3) => `${Math.round(v.x * 50)},${Math.round(v.y * 50)},${Math.round(v.z * 50)}`;
  for (let i = 0; i < p.count; i += 3) {
    if (nrm.getY(i) < 0.95) continue;
    const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k));
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], ka = key(a), kb = key(b), id = ka < kb ? ka + '|' + kb : kb + '|' + ka, e = edges.get(id);
      if (e) e.n++; else edges.set(id, { a, b, c: t[(k + 2) % 3], skin: ext.getW(i), n: 1 });
    }
  }
  const pos: number[] = [], uv: number[] = [], col: number[] = [], solid = level.ground.collider, down = V(0, -1, 0), up = V(0, 1, 0);
  const tint = [N.cream, N.gold, N.cream, N.gold, N.gold, N.turq, N.cream, N.cream, N.gold, 0xff6aa8, N.gold, N.gold].map(lin);
  let run = 0;
  for (const e of edges.values()) {
    if (e.n > 1) continue;
    const d = e.b.clone().sub(e.a), l = d.length(); if (l < 0.02) continue;
    d.divideScalar(l);
    const out = V(-d.z, 0, d.x); if (out.dot(e.c.clone().sub(e.a)) > 0) out.negate();
    const n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i < n; i++) {
      const a = e.a.clone().addScaledVector(d, (l * i) / n), b = e.a.clone().addScaledVector(d, (l * (i + 1)) / n), m = a.clone().lerp(b, 0.5);
      // Not where floors run into each other, or where a wall stands on the edge.
      const o = m.clone().addScaledVector(out, 0.25).setY(m.y + 0.6);
      if (solid.raycast(o, down, 1) >= 0) continue;
      if (solid.raycast(m.clone().addScaledVector(out, -0.2).setY(m.y + 0.05), up, 1.5) >= 0) continue;
      const w = 0.17, c = tint[e.skin], u0 = run, u1 = run + l / n;
      run = u1;
      const A = a.clone().setY(a.y + 0.015), B = b.clone().setY(b.y + 0.015), Ai = A.clone().addScaledVector(out, -w), Bi = B.clone().addScaledVector(out, -w), Ao = A.clone().addScaledVector(out, 0.03), Bo = B.clone().addScaledVector(out, 0.03), Ad = Ao.clone().setY(a.y - 0.2), Bd = Bo.clone().setY(b.y - 0.2);
      const quad = (q: THREE.Vector3[], v0: number, v1: number) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k].x, q[k].y, q[k].z); uv.push(k === 1 || k === 2 ? u1 : u0, k < 2 ? v0 : v1); col.push(c.r, c.g, c.b); } };
      quad([Ai, Bi, Bo, Ao], 0, 1); quad([Ao, Bo, Bd, Ad], 1, 2);
    }
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(q, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { t: clock, haze: { value: lin(N.haze) } },
    vertexShader: 'varying vec2 u; varying vec3 c; varying float d; void main(){ u = uv; c = color; vec4 m = modelViewMatrix * vec4(position, 1.); d = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 u; varying vec3 c; varying float d; uniform float t; uniform vec3 haze;
      void main(){
        // Little bulbs, every fourth one brighter, walking round the edge.
        float f = fwidth(u.x) * 1.4, x = u.x / .75, b = 1. - smoothstep(.16, .3 + f, abs(fract(x) - .5));
        float hot = step(.75, fract((floor(x) - floor(t * 5.)) * .25));
        float k = mix(.42 + b * (.35 + hot * .6), .72, smoothstep(.4, 1.2, f));
        gl_FragColor = vec4(mix(c * k, haze, smoothstep(80., 330., d) * .7), 1.);
        #include <colorspace_fragment>
      }`,
  }));
}

/** Stars, a planet, and the far side of the colony curling up overhead with its lights on. */
const HEAVEN = `uniform vec3 top, mid, haze, glow; vec3 heaven(float y) { vec3 c = mix(mid, top, smoothstep(.12, .6, y)); c = mix(glow, c, smoothstep(-.03, .27, y)); return mix(haze, c, smoothstep(-.42, -.02, y)); }`;
const airs = () => ({ top: { value: lin(N.night) }, mid: { value: lin(0x24125a) }, haze: { value: lin(N.haze) }, glow: { value: lin(N.glow) } });
function heavens() {
  const sky = new THREE.Group(), back = (o: THREE.Mesh, k: number) => { o.renderOrder = k; o.frustumCulled = false; sky.add(o); return o; };
  back(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: clock, ...airs() },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform float t; ${HEAVEN}
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      void main(){
        vec3 n = normalize(d); float y = n.y;
        vec3 c = heaven(y);
        vec3 q = n * 70., i = floor(q); float s = h(i), near = length(fract(q) - .5 - (vec3(h(i + 1.), h(i + 2.), h(i + 3.)) - .5) * .6);
        c += vec3(.8, .85, 1.) * step(.975, s) * smoothstep(.16, .04, near) * smoothstep(.08, .3, y) * (.6 + .4 * sin(t * (1. + s * 3.) + s * 90.));
        // A banded planet, low in the west, with a ring.
        vec3 P = normalize(vec3(-.86, .4, -.5)), U = normalize(cross(P, vec3(.25, 1., 0.))), W = cross(U, P); vec2 p = vec2(dot(n, U), dot(n, W)) / .17;
        float r = length(p), lit = clamp(dot(vec3(p, sqrt(max(0., 1. - r * r))), normalize(vec3(-.6, .5, .5))), 0., 1.);
        if (dot(n, P) > 0.) {
          vec3 band = mix(vec3(.75, .28, .16), vec3(.95, .62, .3), step(.5, fract(p.y * 2.7 + sin(p.y * 9.) * .2)));
          c = mix(c, band * (.12 + floor(lit * 4.) / 4. * .7), 1. - smoothstep(.985, 1., r));
          float e = length(vec2(p.x, p.y * 3.4)), o = step(1.35, e) * step(e, 2.05) * (step(1.6, e) * .35 + .4); if (r > 1. || p.y < 0.) c = mix(c, vec3(.85, .6, .5), o * .7);
        }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  })), 50);
  // The colony is a wheel, and we live on the inside of the tyre. Axis east-west, so the Strip runs up into the sky ahead.
  const R = 92, wide = 62, mid = 74, rand = rnd(77);
  const map = canvas(512, 2048, (x) => {
    x.fillStyle = '#22124e'; x.fillRect(0, 0, 512, 2048);
    for (let i = 0; i < 900; i++) { x.fillStyle = ['#241552', '#2c1860', '#160c36', '#33205e'][i % 4]; const w = 14 + rand() * 46; x.fillRect(rand() * 512, rand() * 2048, w, 10 + rand() * 60); }
    for (let i = 0; i < 9; i++) { x.fillStyle = css([N.gold, N.crimson, N.turq][i % 3], 0.55); x.fillRect(30 + i * 56, 0, i === 4 ? 9 : 3, 2048); }
    for (let i = 0; i < 48; i++) { x.fillStyle = css(N.gold, 0.32); x.fillRect(0, i * 43, 512, 2.5); }
    for (let i = 0; i < 9000; i++) { x.fillStyle = css([N.gold, N.cream, N.crimson, N.turq, N.gold, N.violet][Math.floor(rand() * 6)], 0.5 + rand() * 0.5); const s = rand() > 0.94 ? 5 : 2.2; x.fillRect(rand() * 512, rand() * 2048, s, s); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const town = new THREE.CylinderGeometry(R, R, wide, 72, 1, true).rotateZ(Math.PI / 2); map.rotation = Math.PI / 2; map.repeat.set(1, 2);
  // The low part of the wheel dissolves into whatever the sky is doing behind it.
  // Drawn after the real world and squeezed up against the far end, so it's always behind, however near it really is.
  const faded = (m: THREE.MeshBasicMaterial, far = 0.02) => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, airs());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      #endif
      vD = (modelMatrix * at).xyz - cameraPosition;
      gl_Position.z = gl_Position.w - (gl_Position.w - gl_Position.z) * ${far.toFixed(3)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vD; ${HEAVEN}`).replace('#include <opaque_fragment>', 'float up = normalize(vD).y; outgoingLight = mix(heaven(up), outgoingLight, smoothstep(-.02, .34, up) * .96);\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => `faded${far}`; return m; };
  const wheel = new THREE.Group(); wheel.position.y = mid; sky.add(wheel);
  const put = (o: THREE.Mesh, k: number) => { o.renderOrder = k; o.frustumCulled = false; wheel.add(o); return o; };
  put(new THREE.Mesh(town, faded(new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, depthWrite: false, fog: false }), 0)), 51);
  // Towers standing in off the tyre, all leaning toward the middle.
  const towers = put(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), faded(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: true })), 420) as unknown as THREE.Mesh, 52) as THREE.InstancedMesh, o = new THREE.Object3D();
  for (let i = 0; i < 420; i++) { const a = rand() * Math.PI * 2, h = 2 + rand() ** 3 * 13; o.position.set((rand() - 0.5) * wide * 0.94, Math.cos(a) * (R - h / 2), Math.sin(a) * (R - h / 2)); o.rotation.set(a, 0, 0); o.scale.set(1.2 + rand() * 2.2, h, 1.2 + rand() * 2.2); o.updateMatrix(); towers.setMatrixAt(i, o.matrix); towers.setColorAt(i, lin([0x2a1660, 0x341c70, 0x221050, 0x40246e][i % 4])); }
  // Steel: rims, spokes across, and bracing. This is what holds the sky up.
  const steel: THREE.BufferGeometry[] = [], bar = (a: THREE.Vector3, b: THREE.Vector3, w: number) => { const l = a.distanceTo(b); const g = new THREE.BoxGeometry(w, l, w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); steel.push(g); };
  const on = (x: number, a: number, r = R - 1) => V(x, Math.cos(a) * r, Math.sin(a) * r), n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    for (const s of [-1, 1]) { const x = (s * wide) / 2; bar(on(x, a), on(x, b), 1.6); bar(on(x, a, R - 9), on(x, b, R - 9), 1); bar(on(x, a), on(x, b, R - 9), 0.5); bar(on(x, b, R - 9), on(x, b), 0.6); }
    if (i % 3 === 0) { bar(on(-wide / 2, a, R - 9), on(wide / 2, a, R - 9), 1.5); bar(on(-wide / 2, a, R - 13), on(wide / 2, a, R - 13), 0.7); for (let k = 0; k < 6; k++) bar(on(-wide / 2 + (k * wide) / 6, a, R - (k % 2 ? 9 : 13)), on(-wide / 2 + ((k + 1) * wide) / 6, a, R - (k % 2 ? 13 : 9)), 0.45); }
  }
  put(new THREE.Mesh(mergeGeometries(steel)!, faded(new THREE.MeshBasicMaterial({ color: 0x4a3488, fog: false }))), 53);
  return { sky, wheel };
}

/** One flip-frame neon picture on its steel frame. */
function board(q: Sign, art: Map<string, THREE.Texture>) {
  const g = new THREE.Group(), map = art.get(q.art) ?? neon(q.art, q.w > 50 ? 512 : 256); art.set(q.art, map);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: map }, f: { value: 0 }, k: { value: 1 }, back: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // The unlit picture's tubes stay faintly visible, the way they do.
    fragmentShader: `varying vec2 u; uniform sampler2D map; uniform float f, k; void main(){ vec4 a = texture2D(map, vec2((u.x + f) * .5, u.y)), b = texture2D(map, vec2((u.x + 1. - f) * .5, u.y));
      vec4 c = a * k * 1.15 + b * .09; gl_FragColor = vec4(c.rgb / max(c.a, .001), min(1., c.a));
      #include <colorspace_fragment>
    }`,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.w), m); face.position.z = 0.6; face.renderOrder = 1; g.add(face);
  // What holds it up. The giant one stands on a scaffold of its own.
  const steel = cel(0x241848), dark = cel(0x120a26), bar = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0, m = steel) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.z = r; g.add(o); };
  const W = q.w;
  if (W > 50) { for (const s of [-1, 1]) { bar(1.6, 120, 1.6, s * W * 0.3, -40, -2.5); for (let i = 0; i < 5; i++) bar(0.9, W * 0.72, 0.9, 0, -W * 0.52 - i * 6 + 20, -2.5, s * 1.1); } bar(W * 0.62, 1.2, 1.2, 0, -W * 0.3, -2.5); bar(W * 0.62, 1.2, 1.2, 0, W * 0.2, -2.5); }
  else if (W > 6) {
    bar(W * 0.94, W * 0.9, 0.5, 0, 0, -0.5, 0, dark);
    for (const s of [-1, 1]) { bar(0.5, W * 0.94, 0.9, s * W * 0.47, 0, -0.4); bar(W * 0.96, 0.5, 0.9, 0, s * W * 0.45, -0.4); if (W > 10) bar(0.7, 0.7, 9, s * W * 0.3, s * W * 0.3, -4.6); }
    if (W < 10) for (const s of [-1, 1]) bar(0.4, 5, 0.4, s * W * 0.3, -W * 0.45 - 2.4, -0.4);
  }
  fuse(g, true, [face]);
  g.position.copy(q.at); g.rotation.y = q.yaw;
  return { g, m };
}

/** Everything with no part in the game: the sky, the skyline, the signs, the traffic, the penthouse. */
export class City implements Stage {
  fog = new THREE.Fog(N.haze, 60, 290);
  hemi = { sky: 0xb0a8ff, ground: 0xf07ab0, power: 1.75 };
  /** Turquoise from behind, so everybody has an edge against the dark. */
  sun = { color: 0xffdcb0, power: 2.6, rim: 0x40e8e0 };
  ring = { color: 0xfff0d0, opacity: 0.95 };
  surface() { return surface(); }
  look(l: string | undefined): Skin | null { return l === 'felt' || l === 'card' || l === 'chip' || l === 'door' ? l : l === 'none' ? 'clear' : null; }
  root = new THREE.Group();
  sky: THREE.Group;
  private wheel: THREE.Group;
  private signs: { q: Sign; m: THREE.ShaderMaterial }[] = [];
  private train = new THREE.Group();
  private ships: THREE.InstancedMesh;
  private fans: THREE.Object3D[] = [];
  private smoke: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private lamps: THREE.MeshBasicMaterial;

  /** How close his furniture may come to the lens. */
  private near = { value: 0 };
  constructor(private level: HubLevel) {
    const h = heavens(); this.sky = h.sky; this.wheel = h.wheel;
    const root = this.root, rand = rnd(4242), art = new Map<string, THREE.Texture>();
    root.add(trim(level));
    this.lamps = new THREE.MeshBasicMaterial({ color: N.gold });
    const c = level.arena.pos;

    // ── Towers all round, close in only where nobody flies ──
    const wall = surface(0, 1), towers: THREE.BufferGeometry[] = [], skins: Skin[] = [];
    const tower = (x: number, z: number, top: number, w: number, d: number, skin: Skin, y0 = -80) => { const g = new THREE.BoxGeometry(w, top - y0, d).toNonIndexed(); g.deleteAttribute('uv'); g.translate(x, (top + y0) / 2, z); towers.push(g); skins.push(skin); };
    // Under each roof the building it belongs to, stopping short of anywhere you can glide.
    const drum = (x: number, z: number, r: number, top: number, sides = 14) => { const g = new THREE.CylinderGeometry(r, r, top + 80, sides).toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals(); g.translate(x, (top - 80) / 2, z); towers.push(g); skins.push('deco'); };
    drum(0, 2, 15, -4.6); drum(-12.4, 21, 7.6, -4.6); drum(12.4, 21, 7.6, -4.6); drum(-72, 34, 15, -3.6, 10); drum(-54, -42, 19, -3.6, 12); drum(c.x, c.z, 7.6, c.y - 3.9, 16); drum(c.x, c.z, 11, -14, 16);
    for (const [q, t] of [[SIGNS[1], 48], [SIGNS[2], 40], [SIGNS[3], 44], [SIGNS[4], 37], [SIGNS[5], 51], [SIGNS[6], 37], [SIGNS[7], 51], [SIGNS[8], 45], [SIGNS[9], 49]] as const) {
      // Each big sign hangs on a stepped tower of its own.
      const b = q.at.clone().add(V(Math.sin(q.yaw), 0, Math.cos(q.yaw)).multiplyScalar(-9)), s = q.w * 0.72;
      const at = (g: THREE.BufferGeometry) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); g.rotateY(q.yaw); g.translate(b.x, 0, b.z); towers.push(g); skins.push('deco'); };
      at(new THREE.BoxGeometry(s, t + 80, 16).translate(0, (t - 80) / 2, 0)); at(new THREE.BoxGeometry(s * 0.66, 10, 11).translate(0, t + 5, 0)); at(new THREE.BoxGeometry(s * 0.32, 12, 6).translate(0, t + 15, 0));
    }
    const busy = [V(0, 0, 14), V(-17, 0, 2), V(50, 0, 25), V(90, 0, 40), V(128, 0, 54), V(-72, 0, 34), V(-54, 0, -42), V(60, 0, -4), V(110, 0, -4), V(140, 0, -30), V(155, 0, -70), V(110, 0, -74), V(70, 0, -55), V(38, 0, 86), V(12, 0, 146), V(0, 0, 48), V(0, 0, -60), V(0, 0, -116), V(40, 0, -116), V(-40, 0, -116), V(20, 0, 118)];
    const ROAD = new THREE.CatmullRomCurve3(ROLLER.map((q) => V(...q)), false, 'centripetal').getSpacedPoints(90);
    for (let i = 0; i < 900 && towers.length < 190; i++) {
      const a = rand() * Math.PI * 2, r = 60 + rand() * 170, x = Math.sin(a) * r, z = -10 + Math.cos(a) * r;
      const clear = Math.min(...busy.map((b) => Math.hypot(b.x - x, b.z - z)));
      const w = 11 + rand() * 13, d = 11 + rand() * 13;
      // Between the islands only low roofs, far enough down that nobody mistakes them for a landing.
      const near = clear < 48, t = near ? -52 - rand() * 16 : (r > 150 ? 8 : -6) + rand() ** 1.7 * 62;
      if (SIGNS.some((s) => Math.hypot(s.at.x - x, s.at.z - z) < 26)) continue;
      // Nor through anything down in the back streets, which are real.
      if (t > LOW - 8 && [...LOTS, ...WALLS].some(([x0, z0, x1, z1]) => x + w / 2 > x0 && x - w / 2 < x1 && z + d / 2 > z0 && z - d / 2 < z1)) continue;
      // Leave the view up the Strip open.
      if (!near && z < -60 && Math.abs(x) < 46) continue;
      // Nor across the race road, wherever it comes down past the roofs.
      const skin = rand() > 0.45 ? 'deco' : 'steel', cap = !near && rand() > 0.5; if (t > -40 && ROAD.some((q) => Math.abs(q.x - x) < w / 2 + 7 && Math.abs(q.z - z) < d / 2 + 7 && t + 8 > q.y - 3)) continue;
      tower(x, z, t, w, d, skin); if (cap) tower(x, z, t + 7, w * 0.6, d * 0.6, 'deco', t - 1);
    }
    // A low run of rooftops beyond his windows, under the big sign, and a station for the line to disappear into.
    for (let i = 0; i < 17; i++) tower(-112 + i * 14 + rand() * 4, -188 - rand() * 8, -6 + rand() * 13, 10 + rand() * 5, 9, i % 3 ? 'deco' : 'steel');
    tower(54, -80, 26, 22, 20, 'deco');
    const all = mergeGeometries(towers)!; dress(all, towers.map((g, i) => ({ g, skin: skins[i] })));
    root.add(new THREE.Mesh(all, wall));

    // ── Rooftop clutter: water towers and masts with a red light on top ──
    const junk: THREE.BufferGeometry[] = [], red: THREE.BufferGeometry[] = [], roofs = towers.map((g) => g.boundingBox!).filter((b) => b.max.y > 8 && b.max.x - b.min.x > 10);
    const put = (g: THREE.BufferGeometry, x: number, y: number, z: number) => { junk.push(g.translate(x, y, z)); };
    roofs.forEach((b, i) => {
      const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, y = b.max.y, w = Math.min(b.max.x - b.min.x, b.max.z - b.min.z), north = z < -20;
      // Each side of town has its own skyline.
      if (north && x < 0 && i % 4) { put(new THREE.SphereGeometry(w * 0.4, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), x, y, z); put(new THREE.CylinderGeometry(0.15, 0.4, 7, 5), x, y + w * 0.4 + 3, z); }
      else if (north && i % 4 === 1) { put(new THREE.BoxGeometry(1, 16, 1), x, y + 8, z); const r = i * 1.3; for (const [l, o] of [[22, 6], [6, -8]]) put(new THREE.BoxGeometry(l, 0.9, 0.9).translate(o, 0, 0).rotateY(r), x, y + 15, z); put(new THREE.BoxGeometry(2.4, 1.8, 2.4).translate(-10, 0, 0).rotateY(r), x, y + 14, z); put(new THREE.CylinderGeometry(0.06, 0.06, 9, 3).translate(14, 0, 0).rotateY(r), x, y + 10.5, z); red.push(new THREE.OctahedronGeometry(0.75).translate(x, y + 17, z)); }
      else if (north && i % 4 === 2) for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(w * 0.2, w * 0.2, 6, 10), x + s * w * 0.23, y + 3, z); put(new THREE.SphereGeometry(w * 0.2, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), x + s * w * 0.23, y + 6, z); }
      else if (!north && x < 0 && i % 3) { put(new THREE.CylinderGeometry(w * 0.42, w * 0.42, 1.2, 14), x, y + 0.6, z); put(new THREE.CylinderGeometry(w * 0.34, w * 0.34, 1.2, 14), x, y + 1.8, z); put(new THREE.ConeGeometry(w * 0.16, 9, 8), x, y + 6.6, z); }
      else if (x > 0 ? i % 4 : !(i % 3)) { put(new THREE.CylinderGeometry(2.4, 2.6, 4.4, 10), x + 1, y + 5.4, z); put(new THREE.ConeGeometry(2.9, 1.8, 10), x + 1, y + 8.5, z); for (const [u, v] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) put(new THREE.BoxGeometry(0.3, 3.4, 0.3), x + 1 + u, y + 1.7, z + v); }
      else { put(new THREE.CylinderGeometry(0.12, 0.4, 13, 5), x, y + 6.5, z); red.push(new THREE.OctahedronGeometry(0.75).translate(x, y + 13.4, z)); }
    });
    root.add(new THREE.Mesh(mergeGeometries(junk)!, cel(0x5a3550)));
    root.add(new THREE.Mesh(mergeGeometries(red)!, new THREE.MeshBasicMaterial({ color: 0xff3048 })));

    for (const q of SIGNS) { const b = board(q, art); root.add(b.g); this.signs.push({ q, m: b.m }); }

    // ── Billboards: he paid for every one of them ──
    const posters = [0, 1, 2].map(billboard), post = cel(0x30224e), ribs = cel(0x5a4690);
    for (const [x, y, z, yaw, w, k] of [[-27, 14, 47, 2.35, 13, 0], [32, 17, -30, -0.75, 12, 1], [-88, 18, 62, 2.3, 14, 1], [-86, 17, -66, 0.9, 13, 2], [136, 22, 20, -1.9, 15, 0], [84, 22, -92, -0.6, 15, 1]] as const) {
      const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), cel(0xffffff, { map: posters[k], emissive: 0xffffff, emissiveMap: posters[k], emissiveIntensity: 0.42 }));
      p.position.z = 0.32; g.add(p);
      const add = (a: number, b: number, d: number, X: number, Y: number, Z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), post); o.position.set(X, Y, Z); g.add(o); };
      // Seen from behind: a frame of steel, a walkway for whoever changes the paper, and a ladder up to it.
      const H = w * 0.625, rail = (a: number, b: number, d: number, X: number, Y: number, Z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), ribs); o.position.set(X, Y, Z); g.add(o); return o; };
      for (let i = -2; i <= 2; i++) rail(0.22, H + 0.6, 0.24, i * w * 0.22, 0, -0.34); for (const Y of [-0.32, 0, 0.32]) rail(w + 0.4, 0.2, 0.2, 0, Y * H, -0.42); for (const s of [-1, 1]) rail(w * 0.5, 0.14, 0.12, s * w * 0.22, 0, -0.5).rotation.z = s * 0.72;
      rail(w * 0.9, 0.1, 0.9, 0, -H * 0.42, -0.95); for (const Y of [0.55, 1.05]) rail(w * 0.9, 0.06, 0.06, 0, Y - H * 0.42, -1.38); for (let i = -3; i <= 3; i++) rail(0.06, 1.05, 0.06, i * w * 0.148, 0.52 - H * 0.42, -1.38); for (const s of [-0.2, 0.2]) rail(0.07, H * 0.9, 0.07, w * 0.36 + s, 0, -0.62); for (let i = 0; i < 12; i++) rail(0.4, 0.05, 0.05, w * 0.36, (i / 11 - 0.5) * H * 0.86, -0.62);
      add(w + 0.8, w * 0.625 + 0.8, 0.5, 0, 0); for (const s of [-0.3, 0.3]) add(0.5, 90, 0.5, s * w, -w * 0.3 - 45, -0.4);
      for (const s of [-0.3, 0, 0.3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.5), this.lamps); l.position.set(s * w, w * 0.31 + 0.9, 1.2); g.add(l); add(0.14, 0.14, 1.4, s * w, w * 0.31 + 0.95, 0.6); }
      fuse(g, false, [p]); g.position.set(x, y, z); g.rotation.y = yaw; root.add(g);
    }

    // ── His face, underfoot ──
    this.town(art); this.streets(art);
    const flat = (map: THREE.Texture, r: number, x: number, y: number, z: number, o = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2).rotateY(Math.PI), cel(0xffffff, { map, transparent: true, opacity: o, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false })); m.position.set(x, y + 0.012, z); m.rotation.y = Math.PI; m.receiveShadow = true; root.add(m); };
    flat(emblem('#c98a34', '#2c1c50'), 6.2, 5, 0, 22, 0.8); flat(emblem('#d89a3a', '#0d4a34'), 5, c.x, c.y, c.z, 0.5);

    this.penthouse(c);

    // ── Street lamps leaning in over the edge of the street ──
    const poles: THREE.BufferGeometry[] = [], bulbs: THREE.BufferGeometry[] = [];
    for (const a of [0.585, 1.02, 2.2, 4.75]) { const x = Math.sin(a) * 26.3, z = 14 + Math.cos(a) * 26.3; poles.push(new THREE.CylinderGeometry(0.14, 0.24, 9, 6).translate(x, 2.5, z), new THREE.BoxGeometry(0.16, 0.16, 2).rotateY(a).translate(x - Math.sin(a) * 0.9, 7, z - Math.cos(a) * 0.9)); bulbs.push(new THREE.CylinderGeometry(0.2, 0.55, 0.5, 8).translate(x - Math.sin(a) * 1.8, 6.75, z - Math.cos(a) * 1.8)); }
    const lampPosts = new THREE.Mesh(mergeGeometries(poles)!, cel(0x3a2a5a)); lampPosts.castShadow = true; root.add(lampPosts, new THREE.Mesh(mergeGeometries(bulbs)!, this.lamps));

    // ── The elevated line, passing behind the gate ──
    const line = new THREE.Group(), iron = cel(0x34286a), beam = (w: number, h: number, d: number, x: number, y: number, z = 0, r = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iron); o.position.set(x, y, z); o.rotation.z = r; line.add(o); };
    beam(160, 0.8, 5, -30, 0); for (const s of [-1, 1]) { beam(160, 2, 0.5, -30, -1, s * 2.4); beam(160, 0.3, 0.3, -30, 1.1, s * 2.4); }
    for (let x = -100; x < 48; x += 18) { for (const s of [-1, 1]) beam(1, 90, 1, x, -46, s * 2); for (let y = 0; y < 3; y++) for (const s of [-1, 1]) beam(0.45, 21, 0.45, x + 9, -8 - y * 11, 2, s * 1.03); beam(1.2, 1, 6, x, -6); }
    fuse(line, true); line.position.set(0, 3, LINE); root.add(line);
    // It only exists between the two buildings it runs through.
    const cut = <T extends THREE.Material>(m: T) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).x;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vAt;\nvoid main() {\nif (vAt < -106. || vAt > 47.) discard;'); }; m.customProgramCacheKey = () => 'cut'; return m; };
    const car = cut(cel(0xc8bcd0)), stripe = cut(cel(0xa01c3c)), pane = cut(new THREE.MeshBasicMaterial({ color: 0xffc878 })), lamp = cut(new THREE.MeshBasicMaterial({ color: 0xfff4d0 })), roof = cut(cel(0x4a3a78));
    for (let i = 0; i < 5; i++) {
      const add = (g: THREE.BufferGeometry, m: THREE.Material) => { g.translate(i * 13.4 - 33, 0, 0); this.train.add(new THREE.Mesh(g, m)); };
      add(new THREE.BoxGeometry(12.6, 3.4, 3.4), car); add(new THREE.BoxGeometry(12.7, 0.6, 3.5).translate(0, -0.9, 0), stripe); add(new THREE.BoxGeometry(12, 0.5, 2.6).translate(0, 1.9, 0), roof);
      for (let k = 0; k < 6; k++) if ((k + i * 2) % 7) add(new THREE.BoxGeometry(1.4, 1.1, 3.54).translate(k * 1.95 - 4.9, 0.5, 0), pane);
      if (i === 0 || i === 4) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.6, 0.6).translate((i ? 1 : -1) * 6.4, -0.6, s), lamp);
    }
    fuse(this.train, true); this.train.position.set(0, 5.3, LINE); root.add(this.train);

    // ── Traffic overhead ──
    const hue = (g: THREE.BufferGeometry, c: number) => { const q = g.index ? g.toNonIndexed() : g, n = q.getAttribute('position').count, k = lin(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
    // Long bonnet, bubble cab, fins: somebody's idea of a truck.
    const truck = [hue(new THREE.BoxGeometry(2.6, 1, 6), 0xb05a6a), hue(new THREE.BoxGeometry(2.2, 0.8, 2.4).translate(0, 0.2, 3.6), 0x8a4458), hue(new THREE.SphereGeometry(1.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.5, 0.9), 0x7af0e0), hue(new THREE.BoxGeometry(5, 0.18, 1.6).translate(0, 0, -1.6), 0xe8d0b0), hue(new THREE.BoxGeometry(0.2, 1.6, 1.3).translate(-1.2, 1, -2.6), 0xe8d0b0), hue(new THREE.BoxGeometry(0.2, 1.6, 1.3).translate(1.2, 1, -2.6), 0xe8d0b0), hue(new THREE.CylinderGeometry(0.75, 0.4, 0.7, 8).rotateX(Math.PI / 2).translate(0, 0, -3.3), 0xff5a30)];
    this.ships = new THREE.InstancedMesh(mergeGeometries(truck)!, cel(0xffffff, { vertexColors: true, emissive: 0x302040 }), 14);
    this.ships.frustumCulled = false; root.add(this.ships);

    // ── Vent fans turning on the walls, and steam off the roofs ──
    for (const [x, y, z, yaw] of [[24, 4, -24, 0.4], [-28.5, -3, 30, 2.2]] as const) { const g = new THREE.Group(), f = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.35, 6, 18), post), f); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 0.1), post); b.position.set(Math.sin(i * 1.571) * 1.05, Math.cos(i * 1.571) * 1.05, 0); b.rotation.set(0, 0.4, -i * 1.571); f.add(b); } g.position.set(x, y - 8, z); g.rotation.y = yaw; root.add(g); this.fans.push(f); }
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x8a5aa8, transparent: true, opacity: 0.13, depthWrite: false }), 40); this.smoke.frustumCulled = false; root.add(this.smoke);
    root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) return; o.matrixAutoUpdate = true; });
  }

  /** Glass, gold and velvet round the biggest table in town. All of it beyond the fence. */
  /** Shop fronts on the old side of the street, and what goes on between them. */
  /** Down below: shop fronts, lamps, bins, parked cars and more neon than anybody needs. */
  private streets(art: Map<string, THREE.Texture>) {
    const r = rnd(97), g = new THREE.Group(), lit = new THREE.Group(), B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const add = (to: THREE.Object3D, q: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); to.add(o); return o; };
    const frame = cel(0x3a2050), stripeA = cel(0xb8284a), stripeB = cel(0x1f6a70), cream = cel(0xffe0b0), dark = cel(0x1c1030), iron = cel(0x4a3a78), door = cel(0x6a3a24), panes = [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ map: shopWindow(i) })), tubes = [N.turq, N.crimson, N.gold, N.violet].map((c) => new THREE.MeshBasicMaterial({ color: c })), warm = new THREE.MeshBasicMaterial({ color: 0xffb050 });
    const open = (x: number, z: number) => LOTS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d) && !BLOCKS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d) && !DRUMS.some(([a, b, q]) => Math.hypot(x - a, z - b) < q);
    const kinds = ['martini', 'cards', 'boot', 'horseshoe', 'slots', 'revolver', 'bronco'] as const; let nth = 0;
    /** Dress one stretch of wall. `yaw` faces out of it. */
    const shop = (x: number, z: number, yaw: number, top: number) => {
      const f = new THREE.Group(); f.position.set(x, LOW, z); f.rotation.y = yaw; const k = nth++, awn = k % 2 ? stripeA : stripeB;
      if (k % 5 === 4) { for (let i = 0; i < 3; i++) add(f, B(5.6, 0.12, 0.14), iron, 0, 0.6 + i * 0.9, 0.1); add(f, B(5.8, 3.2, 0.1), dark, 0, 1.6, 0.05); }
      else {
        add(f, B(6.2, 3.7, 0.24), frame, 0, 1.85, 0.05); add(f, new THREE.PlaneGeometry(3, 2.25), panes[k % 3], -1.3, 1.75, 0.19); add(f, B(1.5, 2.8, 0.1), door, 1.7, 1.4, 0.2); add(f, new THREE.PlaneGeometry(0.9, 1.1), warm, 1.7, 1.9, 0.27);
        for (let i = 0; i < 8; i++) add(f, B(0.8, 0.12, 1.7), i % 2 ? cream : awn, -2.8 + i * 0.8, 3.75, 0.9, 0, 0.3);
      }
      add(f, B(6.4, 0.14, 0.14), tubes[k % 4], 0, 4.35, 0.2);
      // Windows upstairs, some of them awake.
      for (let y = 6.4; y < Math.min(top - LOW - 1.5, 15); y += 3.2) for (const u of [-2, 0, 2]) if (r() < 0.55) add(f, new THREE.PlaneGeometry(1.2, 1.7), r() < 0.7 ? warm : panes[(k + 1) % 3], u, y, 0.06);
      if (k % 3 === 0) { add(f, B(0.5, 0.18, 1.6), iron, 2.6, 8.6, 0.8); add(f, B(0.4, 4.4, 1.3), dark, 2.6, 6.6, 1.2); for (const s of [-1, 1]) { add(f, B(0.1, 4.2, 0.12), tubes[(k + 1) % 4], 2.6 + s * 0.24, 6.6, 1.2 + 0.55); add(f, B(0.1, 4.2, 0.12), tubes[(k + 1) % 4], 2.6 + s * 0.24, 6.6, 1.2 - 0.55); } for (let i = 0; i < 4; i++) add(f, new THREE.OctahedronGeometry(0.32), tubes[(k + 2) % 4], 2.6, 5.1 + i, 1.2).scale.x = 1.3; }
      g.add(f);
      if (k % 6 === 2 && top - LOW > 11) { const q: Sign = { art: kinds[(k / 6 | 0) % kinds.length], at: V(x + Math.sin(yaw) * 0.5, LOW + 9.2, z + Math.cos(yaw) * 0.5), yaw, w: 5.4, tint: N.gold, sick: k % 4 === 0 }, b = board(q, art); this.root.add(b.g); this.signs.push({ q, m: b.m }); }
    };
    for (const [x0, z0, x1, z1, top] of [...WALLS, ...BLOCKS]) for (const [ax, az, bx, bz, yaw] of [[x0, z1, x1, z1, 0], [x0, z0, x1, z0, Math.PI], [x1, z0, x1, z1, Math.PI / 2], [x0, z0, x0, z1, -Math.PI / 2]] as const) {
      const l = Math.hypot(bx - ax, bz - az), n = Math.floor(l / 7);
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ox = Math.sin(yaw), oz = Math.cos(yaw); if (top - LOW > 6 && open(x + ox * 1.5, z + oz * 1.5) && open(x + ox * 4, z + oz * 4) && !(z > 104 && Math.abs(x - 1) < 14) && !(x > 26 && Math.abs(z - 44) < 9)) shop(x + ox * 0.02, z + oz * 0.02, yaw, top); }
    }
    // Lamps with a pool of light each, bins, bollards, and cars nobody has moved in weeks.
    const pool = new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z] of POSTS) { add(g, new THREE.CylinderGeometry(0.12, 0.22, 6.4, 6), iron, x, LOW + 3.2, z); add(g, B(1.5, 0.14, 0.14), iron, x + 0.6, LOW + 6.3, z); add(g, new THREE.SphereGeometry(0.4, 8, 6), warm, x + 1.3, LOW + 6, z); for (const q of [4.6, 3.7, 2.6, 1.4]) add(lit, new THREE.CircleGeometry(q, 24).rotateX(-Math.PI / 2), pool, x + 1.3, LOW + 0.05, z); }
    for (const [i, [x, z, a, c]] of CARS.entries()) if (i !== WRECK && open(x, z)) { const f = new THREE.Group(), body = [stripeA, stripeB, cream][c]; f.position.set(x, LOW, z); f.rotation.y = a; f.add(parked(body, c === 2 ? stripeA : cream, warm, tubes[1])); g.add(f); }
    BINS.forEach(([x, z], i) => { add(g, new THREE.CylinderGeometry(0.5, 0.42, 1.2, 9), i % 2 ? iron : stripeB, x, LOW + 0.6, z); add(g, new THREE.CylinderGeometry(0.56, 0.56, 0.14, 9), dark, x, LOW + 1.25, z); });
    // Under the plaza: brackets, a ring of lamps, pipes. Somebody built this.
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); add(g, B(0.7, 1.5, 10), iron, x * 20.6, -5.7, 14 + y * 20.6, a); add(g, B(0.7, 0.8, 5), iron, x * 19, -7.4, 14 + y * 19, a, 0.7); if (i % 2) add(g, new THREE.SphereGeometry(0.42, 8, 6), warm, x * 24, -5.5, 14 + y * 24); }
    for (const [q, w] of [[22, 0.3], [18.6, 0.45]]) add(g, new THREE.TorusGeometry(q, w, 6, 48).rotateX(Math.PI / 2), stripeA, 0, -6.2, 14);
    // Out past the last street, where nothing is lit: roofs, tanks and dead signs, a long way under two stacks of chips.
    const dead = new THREE.Group(), slate = cel(0x24164a), roofc = cel(0x34235e), q = rnd(53);
    for (let i = 0; i < 150; i++) { const x = -110 + (i % 15) * 14 + q() * 5, z = 132 + Math.floor(i / 15) * 13 + q() * 4, near = Math.min(Math.hypot(x - 12, z - 146), Math.hypot(x + 34, z - 182)), w = 9 + q() * 4, top = near < 10 ? -52 : Math.abs(x + 10) < 48 ? -43 - q() * 12 : -40 + q() * 34; add(dead, B(w, 70, 10), slate, x, top - 35, z); add(dead, B(w + 0.5, 0.6, 10.5), roofc, x, top, z); const k = i % 4; if (k === 0) { add(dead, new THREE.CylinderGeometry(1.5, 1.6, 2.6, 8), roofc, x, top + 2.6, z); add(dead, new THREE.ConeGeometry(1.8, 1.2, 8), slate, x, top + 4.5, z); } else if (k === 1) add(dead, B(3, 1.6, 2.4), roofc, x + 1, top + 0.8, z); else if (k === 2) add(dead, B(0.2, 5, 0.2), roofc, x, top + 2.5, z); if (q() < 0.16) add(dead, new THREE.PlaneGeometry(1.1, 1.5), panes[0], x, top - 3, z - 5.02, Math.PI); }
    fuse(dead, true); this.root.add(dead);
    fuse(g, true); this.root.add(g); fuse(lit, true); this.root.add(lit);
    // Washing, lanterns: something strung over every crossing.
    const strings = new THREE.Group(); for (const [x0, z0, x1, z1, y] of [[-32, 14, -15, 8, -14], [29, 56, 6, 74, -15], [-46, 30, -30, 34, -19], [-20, 34, 0, 50, -17], [-99, 40, -86, 36, -15], [30, 94, 8, 111, -14], [-34, -20, -21, -30, -15], [-72, -58, -66, -71, -14]] as const) for (let i = 0; i <= 9; i++) { const t = i / 9, sag = Math.sin(t * Math.PI) * -2; add(strings, new THREE.SphereGeometry(0.34, 7, 5).scale(1, 1.25, 1), tubes[(i + (x0 & 3)) % 4 === 1 ? 1 : 2], x0 + (x1 - x0) * t, y + sag, z0 + (z1 - z0) * t); } fuse(strings, true); this.root.add(strings);
  }

  private town(art: Map<string, THREE.Texture>) {
    const wood = cel(0x6a3a24), pale = cel(0xc88a4c), teal = cel(0x1f6a70), dark = cel(0x2a1430), brass = cel(N.brass, { emissive: N.gold, emissiveIntensity: 0.25 }), pipe = cel(0x8a4a34), warm = new THREE.MeshBasicMaterial({ color: 0xffb050 });
    const panes = [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ map: shopWindow(i) })), faces = [0, 1, 2, 3].map((i) => new THREE.MeshBasicMaterial({ map: bandit(i) }));
    const site = (a: number) => { const g = new THREE.Group(); g.position.copy(front(a)); g.rotation.y = a + Math.PI; this.root.add(g); return g; };
    const box = (g: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = r; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const pic = (g: THREE.Object3D, w: number, h: number, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); g.add(o); };
    TOWN.forEach(([a, w, h, kind], n) => {
      const g = site(a);
      // False front: stepped, a storey taller than the truth.
      box(g, w + 0.5, 0.5, 0.7, brass, 0, h - 0.1, 0.1); box(g, w * 0.74, 1.9, 0.5, n % 2 ? teal : wood, 0, h + 1, -0.2); box(g, w * 0.78, 0.3, 0.7, pale, 0, h + 2, -0.15); box(g, w * 0.4, 1.3, 0.5, n % 2 ? teal : wood, 0, h + 2.7, -0.2); box(g, w * 0.44, 0.3, 0.7, pale, 0, h + 3.4, -0.15);
      for (const s of [-1, 1]) { box(g, 0.45, h, 0.4, pale, s * (w / 2 - 0.1), h / 2, 0.1); box(g, 0.18, 0.18, 1.9, wood, s * (w / 2 - 0.5), 3.3, 0.8, 0.62); }
      box(g, w + 0.6, 0.22, 2.3, n % 2 ? pale : teal, 0, 4.05, 1, 0.16); for (let i = 0; i < 6; i++) box(g, w / 12, 0.24, 2.32, dark, (i - 2.5) * (w / 6), 4.06, 1, 0.16);
      if (kind === 'slots') {
        // One-armed bandits in a row, open all night.
        for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 1.72; box(g, 1.5, 2.6, 1.3, i % 2 ? dark : wood, x, 1.3, 0.55); pic(g, 1.3, 2.45, faces[i], x, 1.32, 1.21); box(g, 0.12, 1, 0.12, brass, x + 0.84, 1.8, 0.9); const k = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), cel(0xe02848)); k.position.set(x + 0.84, 2.35, 0.9); g.add(k); }
      } else {
        // Light through the doorway, two half doors that never quite shut.
        const x = kind === 'saloon' ? 0 : -w * 0.2; pic(g, 2.1, 3, warm, x, 1.5, 0.03); box(g, 0.25, 3.2, 0.3, pale, x - 1.15, 1.6, 0.05); box(g, 0.25, 3.2, 0.3, pale, x + 1.15, 1.6, 0.05); box(g, 2.6, 0.25, 0.3, pale, x, 3.2, 0.05);
        for (const s of [-1, 1]) { const d = new THREE.Group(); d.position.set(x + s * 1.02, 1.5, 0.12); d.rotation.y = s * -0.35; g.add(d); box(d, 0.95, 1.6, 0.09, wood, -s * 0.48, 0, 0); for (let i = 0; i < 4; i++) box(d, 0.7, 0.12, 0.14, pale, -s * 0.48, -0.5 + i * 0.34, 0); }
        const at = kind === 'saloon' ? [-3.1, 3.1] : [w * 0.2]; at.forEach((q, i) => pic(g, 2.6, 1.95, panes[(n + i) % 3], q, 2, 0.06));
      }
      for (const q of w > 9 ? [-3, 0, 3] : [-1.9, 1.9]) pic(g, 1.7, 1.3, panes[(n + Math.round(q) + 5) % 3], q, 5.7, 0.06);
      fuse(g, true);
      const q = { art: ({ saloon: 'martini', slots: 'slots', boots: 'boot', cards: 'cards' } as const)[kind], at: V(0, h + 2.6, 0.35).applyAxisAngle(V(0, 1, 0), a + Math.PI).add(front(a)), yaw: a + Math.PI, w: 4.6, tint: N.gold, sick: kind === 'boots' }, b = board(q, art); this.root.add(b.g); this.signs.push({ q, m: b.m });
    });
    // The alley: pipes, a bin nobody empties, a tube on its way out, and a fan blowing kitchen air.
    const g = site(ALLEY), cyl = (r: number, h: number, x: number, y: number, z: number, m: THREE.Material = pipe) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 7), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    for (const [x, z, k] of [[-1.7, -1.2, 0.16], [-1.7, -1.7, 0.1], [1.7, -2.6, 0.2]]) { cyl(k, 7, x, 3.5, z); for (const y of [1.4, 4.2]) cyl(k * 1.4, 0.3, x, y, z, dark); }
    cyl(0.12, 3.4, 0, 4.6, -4.35).rotation.z = Math.PI / 2; cyl(0.12, 3.4, 0, 5, -4.35).rotation.z = Math.PI / 2;
    box(g, 1.7, 1.1, 1, teal, 0.9, 0.55, -3.8); box(g, 1.8, 0.12, 1.1, dark, 0.9, 1.2, -3.85, -0.25); for (const [x, z] of [[-0.6, -4], [-1, -3.5]]) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), dark); o.position.set(x, 0.35, z); g.add(o); }
    fuse(g, true);
    const f = new THREE.Group(); f.position.set(0.1, 3.1, -4.4); f.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 6, 16), brass)); const blades = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.06), pale); b.position.set(Math.sin(i * 1.571) * 0.45, Math.cos(i * 1.571) * 0.45, 0); b.rotation.set(0, 0.4, -i * 1.571); blades.add(b); } f.add(blades); g.add(f); this.fans.push(blades);
    this.tubeLight = new THREE.MeshBasicMaterial({ color: 0xff3a70 }); pic(g, 0.14, 2.6, this.tubeLight, -1.45, 3, -0.4); const tube = g.children[g.children.length - 1]; tube.rotation.y = Math.PI / 2;
    (tube as THREE.Mesh).material = this.tubeLight; this.tubeLight.side = THREE.DoubleSide;
  }

  private tubeLight = new THREE.MeshBasicMaterial();
  private penthouse(c: THREE.Vector3) {
    const g = new THREE.Group(); g.position.copy(c); this.root.add(g);
    const gold = cel(N.brass, { emissive: N.gold, emissiveIntensity: 0.22 }), velvet = cel(0x7c1230), dark = cel(0x34122e), wood = cel(0x5c2c1c), green = cel(0x3f9a5c), ivory = cel(N.ivory);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    // Windows from floor to ceiling, north half, with curtains drawn back between them.
    const R = 62, bars: THREE.BufferGeometry[] = [], drapes: THREE.BufferGeometry[] = [], n = 13;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n - 0.5) * 2.7, at = (geo: THREE.BufferGeometry, r: number, y: number, b = a) => geo.rotateY(b).translate(Math.sin(b) * r, y, Math.cos(b) * r);
      bars.push(at(new THREE.BoxGeometry(1.3, 36, 1.3), R, 5)); bars.push(at(new THREE.BoxGeometry(2.6, 2, 2.6), R, 21)); bars.push(at(new THREE.BoxGeometry(2.4, 2.4, 2.4), R, -12));
      if (i % 2 === 0) for (const s of [-1, 1]) drapes.push(at(new THREE.CylinderGeometry(0.7, 1.7, 14, 7, 1), R - 0.6, -4, a + s * 0.03), at(new THREE.CylinderGeometry(2.2, 0.7, 18, 7, 1), R - 0.6, 12, a + s * 0.03));
      if (i < n) { const m = a + 1.35 / n, w = (2.7 / n) * R; for (const [y, h] of [[23, 1.8], [-13, 1.6], [10.5, 0.4]]) bars.push(at(new THREE.BoxGeometry(w + 0.4, h, 0.9), R, y, m)); // Deco sunburst over each pane.
        for (let k = -2; k <= 2; k++) bars.push(new THREE.BoxGeometry(0.28, 8, 0.28).translate(0, 4, 0).rotateZ(k * 0.44).rotateY(m).translate(Math.sin(m) * R, 14, Math.cos(m) * R)); }
    }
    add(mergeGeometries(bars)!, gold).castShadow = false; add(mergeGeometries(drapes)!, velvet).castShadow = false;
    add(new THREE.CylinderGeometry(R, R, 36, 40, 1, true, Math.PI - 1.35, 2.7), new THREE.MeshBasicMaterial({ color: 0x7a6aff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }), 0, 5).castShadow = false;

    // The throne, on a floating dais heaped with winnings.
    const T = new THREE.Group(); T.position.copy(THRONE).setY(0); g.add(T);
    add(new THREE.CylinderGeometry(9.5, 10, 1.2, 12), dark, 0, 0.2, 0, T); add(new THREE.CylinderGeometry(9.6, 9.6, 0.3, 12), gold, 0, 0.75, 0, T); add(new THREE.CylinderGeometry(9, 2, 9, 12), dark, 0, -4.9, 0, T);
    const chair = new THREE.Group(); chair.position.set(0, 0.8, -0.6); T.add(chair);
    add(new THREE.BoxGeometry(5.6, 1.5, 4.4), velvet, 0, 0.75, 0.2, chair); add(new THREE.CylinderGeometry(3.3, 2.9, 1, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(0), velvet, 0, 6.6, -2, chair); add(new THREE.BoxGeometry(5.8, 5.4, 1), velvet, 0, 3.9, -2, chair);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.62, 0.62, 4.6, 8).rotateX(Math.PI / 2), velvet, s * 3.1, 2.4, 0.2, chair); add(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 8).rotateX(Math.PI / 2), gold, s * 3.1, 2.4, 2.5, chair); add(new THREE.BoxGeometry(0.9, 2.2, 4), dark, s * 3.1, 1.1, 0.2, chair); add(new THREE.CylinderGeometry(0.3, 0.4, 9.4, 8), gold, s * 3.15, 5, -2, chair); add(new THREE.OctahedronGeometry(0.75), gold, s * 3.15, 10.2, -2, chair); }
    const seal = add(new THREE.CircleGeometry(1.7, 24), cel(0xffffff, { map: emblem('#ffc04a', '#6d1533', COIN), transparent: true }), 0, 8.4, -1.4, chair); seal.castShadow = false;

    // Chips by the thousand.
    const rand = rnd(99), stacks: [number, number, number][] = [];
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, d = 5.2 + rand() * 3.6, a = s * (0.55 + rand() * 1.5); stacks.push([Math.sin(a) * d, Math.cos(a) * d * 0.95 - 1.2, 1 + Math.floor(rand() ** 1.6 * 15)]); }
    const total = stacks.reduce((q, v) => q + v[2], 0), chips = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.72, 0.72, 0.3, 12), [cel(0xffffff, { map: canvas(96, 8, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 96, 8); x.fillStyle = '#5a4a6a'; for (let i = 0; i < 6; i++) x.fillRect(i * 16, 0, 9, 8); x.fillStyle = 'rgba(20,8,30,.6)'; x.fillRect(0, 6.6, 96, 2); }, true) }), ivory, ivory], total), o = this.dummy;
    let k = 0; for (const [x, z, h] of stacks) { const tint = lin([0xe02848, 0x2a62e8, 0x18b89a, 0x9a4ae0, 0xffb03a][Math.floor(rand() * 5)]); for (let i = 0; i < h; i++) { o.position.set(x + (rand() - 0.5) * 0.14, 1.05 + i * 0.31, z + (rand() - 0.5) * 0.14); o.rotation.set(0, rand() * 6, 0); o.scale.setScalar(1); o.updateMatrix(); chips.setMatrixAt(k, o.matrix); chips.setColorAt(k++, tint); } }
    chips.castShadow = true; T.add(chips);
    // Bundled cash, bottles, and somewhere to put the ash.
    const cash = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.42, 0.8), green, 40), bands = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.44, 0.83), ivory, 40);
    for (let i = 0; i < 40; i++) { const s = i < 20 ? 1 : -1, j = i % 20, layer = j < 10 ? 0 : j < 16 ? 1 : 2; o.position.set(s * (4.6 + ((j % 5) - 2) * 0.55 + layer * 0.2), 1.1 + layer * 0.43, 5.6 + Math.floor((j % 10) / 5) * 0.9 - layer * 0.2 - Math.abs((j % 5) - 2) * 0.1); o.rotation.set(0, (rand() - 0.5) * 0.5, 0); o.updateMatrix(); cash.setMatrixAt(i, o.matrix); bands.setMatrixAt(i, o.matrix); }
    T.add(cash, bands);
    for (const [x, z, col, s] of [[-3.9, 3.4, 0xc8641c, 1.2], [-4.7, 2.6, 0x2a8a5c, 1.45], [4.1, 3.1, 0xc8641c, 1.35], [4.9, 2.3, 0x7a1c3c, 1.1]]) { const b = new THREE.Group(); b.position.set(x, 0.9, z); b.scale.setScalar(s); T.add(b); const m = cel(col, { emissive: col, emissiveIntensity: 0.35 }); add(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 8), m, 0, 0.65, 0, b); add(new THREE.CylinderGeometry(0.15, 0.4, 0.5, 8), m, 0, 1.52, 0, b); add(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 6), m, 0, 2, 0, b); add(new THREE.CylinderGeometry(0.44, 0.44, 0.5, 8), ivory, 0, 0.7, 0, b); add(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 6), gold, 0, 2.35, 0, b); }
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.9, 0.7, 0.35, 10), gold, s * 2.9, 1.1, 5, T); add(new THREE.ConeGeometry(0.6, 0.45, 7), cel(0x7a7484), s * 2.9, 1.4, 5, T); for (let i = 0; i < 3; i++) { const b = add(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), wood, s * 2.9 + Math.sin(i * 2) * 0.5, 1.55, 5 + Math.cos(i * 2) * 0.5, T); b.rotation.set(Math.cos(i * 2) * 0.9, 0, -Math.sin(i * 2) * 0.9); } }
    // A canopy over the windows, a heavy pylon at each end, and somewhere to hang the chandeliers.
    const arc = (r0: number, r1: number, y: number, h: number, m: THREE.Material) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, Math.PI / 2 - 1.37, Math.PI / 2 + 1.37, false); s.absarc(0, 0, r0, Math.PI / 2 + 1.37, Math.PI / 2 - 1.37, true); add(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 26 }).rotateX(-Math.PI / 2), m, 0, y).castShadow = false; };
    arc(46, R + 2.4, 24, 1.6, dark); arc(45.2, 46.4, 23.4, 2.8, gold); arc(53.5, 54.1, 23.7, 0.5, gold); arc(R - 1, R + 3, 25.4, 2.4, velvet);
    for (const s of [-1, 1]) for (const [w, h, y, m] of [[7, 50, -1, dark], [5, 56, 3, gold], [9, 2.4, 26, gold], [9, 2.4, -14, gold], [3.4, 60, 5, velvet]] as const) { const a = Math.PI + s * 1.39, o = add(new THREE.BoxGeometry(w, h, w), m, Math.sin(a) * R, y, Math.cos(a) * R); o.rotation.y = a; o.castShadow = false; }
    for (const a of [-0.62, 0.62]) { const L = new THREE.Group(); L.position.set(Math.sin(Math.PI + a) * 49, 17.5, Math.cos(Math.PI + a) * 49); g.add(L); add(new THREE.CylinderGeometry(0.14, 0.14, 6.6, 5), gold, 0, 3.3, 0, L); for (const [r, y] of [[4.4, 0], [2.8, 1.8], [1.4, 3.3]]) { add(new THREE.TorusGeometry(r, 0.18, 6, 20).rotateX(Math.PI / 2), gold, 0, y, 0, L); for (let i = 0; i < r * 4; i++) { const q = (i / Math.round(r * 4)) * Math.PI * 2; add(new THREE.OctahedronGeometry(0.42), this.lamps, Math.sin(q) * r, y - 0.55, Math.cos(q) * r, L).castShadow = false; } } }
    fuse(g, true);
    // While he's off fighting, whatever of his gets between the lens and the table is let through.
    thin(g, this.near);
  }

  update(t: number, cam: THREE.Vector3) {
    clock.value = t;
    this.near.value = this.level.boss.focus.distanceTo(tmp.copy(this.level.arena.pos).add(THRONE)) > 4 ? 17 : 0;
    this.sky.position.copy(cam);
    // The colony turns. Slowly: once in half an hour.
    this.wheel.rotation.x = t * 0.0035;
    const D = this.dummy;
    this.signs.forEach(({ q, m }, i) => {
      m.uniforms.f.value = Math.floor(t * 1.5 + i * 0.37) % 2;
      const n = Math.sin(Math.floor(t * 17 + i * 5) * 78.233) * 43758.5453, r = n - Math.floor(n);
      m.uniforms.k.value = q.sick ? ((t * 0.31 + i) % 1 < 0.22 && r < 0.55 ? 0.25 : 1) : 0.94 + 0.06 * Math.sin(t * 40 + i);
    });
    this.tubeLight.color.setHex(Math.sin(Math.floor(t * 14) * 78.2) > 0.55 ? 0x501830 : 0xff4a80);
    this.train.position.x = ((t * 21) % 330) - 170;
    for (let i = 0; i < 14; i++) { const lane = i % 4, dir = lane % 2 ? 1 : -1, s = ((t * (13 + lane * 4) + i * 61) % 420) - 210; if (lane < 2) { D.position.set(s * dir, 47 + i * 1.6, -40 - lane * 70 + i * 3); D.rotation.set(0, (dir * Math.PI) / 2, 0); } else { D.position.set((lane === 2 ? -88 : 96) + i, 50 + i * 1.4, s * dir); D.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); } D.scale.setScalar(1.3); D.updateMatrix(); this.ships.setMatrixAt(i, D.matrix); }
    this.ships.instanceMatrix.needsUpdate = true;
    this.fans.forEach((f) => { f.rotation.z = t * 2.4; });
    for (let i = 0; i < 40; i++) { const k = (t * 0.07 + i * 0.137) % 1, a = i * 2.4; D.position.set(Math.sin(a) * (34 + (i % 5) * 17) + k * 5, -34 + k * 26, Math.cos(a) * (40 + (i % 7) * 13)); D.rotation.set(i, t * 0.2, 0); D.scale.setScalar((2 + (i % 3)) * Math.sin(k * Math.PI)); D.updateMatrix(); this.smoke.setMatrixAt(i, D.matrix); }
    this.smoke.instanceMatrix.needsUpdate = true;
  }
}
const tmp = new THREE.Vector3();
export { CREST };
