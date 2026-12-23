import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HubLevel } from '../sim/adventure';
import { dress, type Skin } from '../sim/hubs/kit';
import { THRONE } from '../sim/hubs/vulture';
import { COIN, CREST, N, billboard, canvas, cards, cel, css, emblem, neon, fuse } from './paint';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const lin = (c: number) => new THREE.Color(c);

/** Big signs: what hangs there, where, which way it faces, how wide, and the colour it throws on wet ground. */
interface Sign { art: string; at: THREE.Vector3; yaw: number; w: number; tint: number; sick?: boolean }
const SIGNS: Sign[] = [
  { art: 'vulture', at: V(0, 74, -200), yaw: 0, w: 78, tint: N.crimson },
  { art: 'bronco', at: V(35, 34, -56), yaw: -0.42, w: 25, tint: 0xff8a3a },
  { art: 'revolver', at: V(-33, 27, -84), yaw: 0.3, w: 23, tint: N.turq, sick: true },
  { art: 'boot', at: V(74, 30, 98), yaw: -2.5, w: 24, tint: N.crimson },
  { art: 'cards', at: V(77, 25, 22), yaw: -1.75, w: 21, tint: N.gold },
  { art: 'martini', at: V(-104, 30, -66), yaw: 1.05, w: 25, tint: N.turq },
  { art: 'horseshoe', at: V(-46, 24, 88), yaw: 2.65, w: 23, tint: N.blue, sick: true },
  { art: 'slots', at: V(-122, 28, 26), yaw: 1.5, w: 26, tint: N.gold },
  { art: 'cards', at: V(182, 30, -40), yaw: -1.5, w: 26, tint: N.crimson },
  { art: 'slots', at: V(120, 34, -116), yaw: -0.5, w: 26, tint: N.violet },
  // Over his own front gate.
  { art: 'vulture', at: V(0, 14.7, -15.4), yaw: 0, w: 12, tint: N.crimson },
];

export const clock = { value: 0 };
const cardArt = { value: null as THREE.Texture | null };

/** Every solid surface in the city: the skin painted on each block decides what the shader draws. */
export function surface(tint = 0) {
  const m = cel(0xffffff);
  cardArt.value ??= cards();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uT: clock, uCards: cardArt, uHaze: { value: lin(N.haze) }, uTint: { value: tint },
      uSignP: { value: SIGNS.slice(0, 8).map((q) => q.at) }, uSignC: { value: SIGNS.slice(0, 8).map((q) => lin(q.tint)) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 box, ext; varying vec3 vP, vN, vW; varying vec4 vBox, vExt;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal; vBox = box; vExt = ext; vW = (modelMatrix * vec4(position, 1.)).xyz;\n// Boards and brass lie on top of whatever they share a face with.\nif (ext.w > 2.5 && ext.w < 4.5) transformed += normal * .012;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(normal.y) < .3) gl_Position.z += min(5e-4 * max(gl_Position.w, .5), .06 / max(gl_Position.w, .5));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP, vN, vW; varying vec4 vBox, vExt;
        uniform float uT, uTint; uniform vec3 uHaze, uSignP[8], uSignC[8]; uniform sampler2D uCards;
        float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // Blocky brushwork that melts away before it can shimmer.
        float grain(vec2 p, float n) { vec2 q = p * n; return mix(h2(floor(q)) - .5, 0., smoothstep(.35, 1.1, max(fwidth(q.x), fwidth(q.y)))); }
        float brush(vec2 p) { return grain(p, 1.3) * .5 + grain(p, 5.) * .5; }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
        float stripe(float x, float w) { float f = fwidth(x) + 1e-4, d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f, d)) * (1. - smoothstep(.3, .9, f)); }
        float ring(float r, float at, float w) { float f = fwidth(r) + 1e-4; return 1. - smoothstep(w, w + f, abs(r - at)); }
        // No two landlords buy the same brick.
        vec3 tone(float id) { float k = floor(h1(id + 11.) * 5.); return k < 1. ? vec3(1.) : k < 2. ? vec3(.5, 1.5, 1.35) : k < 3. ? vec3(1.9, .85, .95) : k < 4. ? vec3(.6, 1.05, 1.5) : vec3(2.3, 1.35, .7); }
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
            if (vBox.w > 7. || r > 7.) {
              float rr = length(vP.xz - (vBox.w > 7.9 && vBox.w < 8.1 ? vBox.xz : vec2(0.)));
              float aa = atan(vP.x - (vBox.w > 7.9 && vBox.w < 8.1 ? vBox.x : 0.), vP.z - (vBox.w > 7.9 && vBox.w < 8.1 ? vBox.z : 0.));
              base = mix(base, vec3(.95, .6, .14) * .8, max(ring(rr, 13.6, .07), ring(rr, 7.1, .06)) * .8);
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
            float y = -rel.y / .62, k = floor(y), t = fract((ang + h1(k + id) * 1.1) * 6. / 6.2832), f = fwidth(y);
            float p2 = floor(h1(k + id * 3.) * 5.); vec3 B = k < .5 ? A : p2 < 1. ? vec3(.62, .03, .1) : p2 < 2. ? vec3(.03, .2, .6) : p2 < 3. ? vec3(.02, .36, .33) : p2 < 4. ? vec3(.3, .06, .5) : vec3(.72, .3, .03);
            base = mix(B, CREAM, step(abs(t - .5), .16)) * (.8 + brush(wall) * .3);
            base *= mix(1. - .65 * step(.86, fract(y)), .9, smoothstep(.3, .9, f));
          }
        } else if (skin == 3.) {
          if (top) { base = mix(vec3(.12, .075, .17), vec3(.17, .1, .2), step(.5, fract(ang * 9. / 6.2832))) * (1. + brush(vP.xz) * .3); base = mix(base, GOLD * .8, ring(r, 8.3, .08) * step(abs(R - 8.2), 1.6)); wet = .35; }
          else if (inside) {
            // Down the lift shaft: buttoned velvet and brass.
            vec2 q = vec2(ang * 14. / 6.2832, vP.y * .55), d = abs(fract(q + vec2(0., floor(q.x) * .5)) - .5);
            base = vec3(.02, .06, .13) * (1.25 - (d.x + d.y) * .7); base = mix(base, GOLD * .75, stripe(vP.y / 6.8, .012));
          } else {
            // Art deco: fluted, tall lit slots, gold bands where it steps.
            float u = wall.x / 1.5, q = fract(u), n = floor(u), f = smoothstep(.4, 1.2, fwidth(u)), y = rel.y;
            base = mix(vec3(.036, .024, .11), vec3(.062, .034, .15), mix(step(.32, abs(q - .5)), .4, f)) * (1. + brush(wall) * .35);
            float fl = floor(vP.y / 3.4), slot = step(abs(q - .5), .2) * step(.16, fract(vP.y / 3.4)) * step(fract(vP.y / 3.4), .84), on = step(.5, h2(vec2(n, fl)) * (.55 + .65 * h2(vec2(fl * .7, id))));
            glow += mix(vec3(1., .5, .13), vec3(.12, .8, .75), step(.86, h2(vec2(fl, n)))) * mix(slot * on, .1, f) * (.45 + .5 * h2(vec2(n + 9., fl)));
            base *= tone(id); glow += blade(wall, id, vW.y);
            float band = max(step(-1.25, y) * step(y, -.3), stripe((y + 12.) / 11.5, .03)); base = mix(base, GOLD * .75, band); glow *= 1. - band;
          }
        } else if (skin == 4.) {
          // Frontier boards, painted once.
          vec2 b = top ? vP.zx : vec2(vP.y, along); float k = floor(b.x / .42), t = h1(k + id);
          base = mix(vec3(.3, .15, .08), vec3(.42, .22, .11), t) * (1. + grain(vec2(b.x * 5., b.y * .7), 3.) * .35);
          if (!top) base = mix(base, vec3(.05, .27, .29), step(.35, soft(vec2(b.y * 1.3, k * .7))) * .75);
          base *= 1. - stripe(b.x / .42, .05) * .55;
          if (!top && vExt.y > 5. && rel.y > -7. && rel.y < -1.6) { float q = fract(along / 3.6), v = fract((rel.y + 7.2) / 5.6); float win = step(abs(q - .5), .2) * step(.2, v) * step(v, .85), bar = step(abs(q - .5), .012) + step(abs(v - .52), .015); glow += vec3(1., .5, .13) * win * (1. - bar) * .85; base = mix(base, vec3(.62, .34, .1), step(abs(q - .5), .235) * step(.17, v) * step(v, .88)); }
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
  const tint = [N.cream, N.gold, N.cream, N.gold, N.gold, N.turq, N.cream, N.cream, N.gold, 0xff6aa8].map(lin);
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
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { t: clock, ...airs() },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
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
  })), -12);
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
  const faded = (m: THREE.MeshBasicMaterial) => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, airs());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      #endif
      vD = (modelMatrix * at).xyz - cameraPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vD; ${HEAVEN}`).replace('#include <opaque_fragment>', 'float up = normalize(vD).y; outgoingLight = mix(heaven(up), outgoingLight, smoothstep(-.02, .34, up) * .96);\n#include <opaque_fragment>');
  }; return m; };
  const wheel = new THREE.Group(); wheel.position.y = mid; sky.add(wheel);
  const put = (o: THREE.Mesh, k: number) => { o.renderOrder = k; o.frustumCulled = false; wheel.add(o); return o; };
  put(new THREE.Mesh(town, faded(new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }))), -11);
  // Towers standing in off the tyre, all leaning toward the middle.
  const towers = put(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), faded(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: true })), 420) as unknown as THREE.Mesh, -10) as THREE.InstancedMesh, o = new THREE.Object3D();
  for (let i = 0; i < 420; i++) { const a = rand() * Math.PI * 2, h = 2 + rand() ** 3 * 13; o.position.set((rand() - 0.5) * wide * 0.94, Math.cos(a) * (R - h / 2), Math.sin(a) * (R - h / 2)); o.rotation.set(a, 0, 0); o.scale.set(1.2 + rand() * 2.2, h, 1.2 + rand() * 2.2); o.updateMatrix(); towers.setMatrixAt(i, o.matrix); towers.setColorAt(i, lin([0x2a1660, 0x341c70, 0x221050, 0x40246e][i % 4])); }
  // Steel: rims, spokes across, and bracing. This is what holds the sky up.
  const steel: THREE.BufferGeometry[] = [], bar = (a: THREE.Vector3, b: THREE.Vector3, w: number) => { const l = a.distanceTo(b); const g = new THREE.BoxGeometry(w, l, w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); steel.push(g); };
  const on = (x: number, a: number, r = R - 1) => V(x, Math.cos(a) * r, Math.sin(a) * r), n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    for (const s of [-1, 1]) { const x = (s * wide) / 2; bar(on(x, a), on(x, b), 1.6); bar(on(x, a, R - 9), on(x, b, R - 9), 1); bar(on(x, a), on(x, b, R - 9), 0.5); bar(on(x, b, R - 9), on(x, b), 0.6); }
    if (i % 3 === 0) { bar(on(-wide / 2, a, R - 9), on(wide / 2, a, R - 9), 1.5); bar(on(-wide / 2, a, R - 13), on(wide / 2, a, R - 13), 0.7); for (let k = 0; k < 6; k++) bar(on(-wide / 2 + (k * wide) / 6, a, R - (k % 2 ? 9 : 13)), on(-wide / 2 + ((k + 1) * wide) / 6, a, R - (k % 2 ? 13 : 9)), 0.45); }
  }
  put(new THREE.Mesh(mergeGeometries(steel)!, faded(new THREE.MeshBasicMaterial({ color: 0x4a3488, fog: false }))), -9);
  // All of that is a backdrop: the real world is drawn over it, however near it really is.
  wheel.children[wheel.children.length - 1].onAfterRender = (r) => r.clearDepth();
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
  g.position.copy(q.at); g.rotation.y = q.yaw;
  return { g, m };
}

/** Everything with no part in the game: the sky, the skyline, the signs, the traffic, the penthouse. */
export class City {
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

  constructor(level: HubLevel) {
    const h = heavens(); this.sky = h.sky; this.wheel = h.wheel;
    const root = this.root, rand = rnd(4242), art = new Map<string, THREE.Texture>();
    root.add(trim(level));
    this.lamps = new THREE.MeshBasicMaterial({ color: N.gold });
    const c = level.arena.pos;

    // ── Towers all round, close in only where nobody flies ──
    const wall = surface(), towers: THREE.BufferGeometry[] = [], skins: Skin[] = [];
    const tower = (x: number, z: number, top: number, w: number, d: number, skin: Skin, y0 = -80) => { const g = new THREE.BoxGeometry(w, top - y0, d).toNonIndexed(); g.deleteAttribute('uv'); g.translate(x, (top + y0) / 2, z); towers.push(g); skins.push(skin); };
    // Under each roof the building it belongs to, stopping short of anywhere you can glide.
    const drum = (x: number, z: number, r: number, top: number, sides = 14) => { const g = new THREE.CylinderGeometry(r, r, top + 80, sides).toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals(); g.translate(x, (top - 80) / 2, z); towers.push(g); skins.push('deco'); };
    drum(0, 2, 15, -4.6); drum(-72, 34, 15, -3.6, 10); drum(-54, -42, 19, -3.6, 12); drum(c.x, c.z, 7.6, c.y - 3.9, 16); drum(c.x, c.z, 11, -14, 16);
    for (const [q, t] of [[SIGNS[1], 48], [SIGNS[2], 40], [SIGNS[3], 44], [SIGNS[4], 37], [SIGNS[5], 44], [SIGNS[6], 37], [SIGNS[7], 43], [SIGNS[8], 45], [SIGNS[9], 49]] as const) {
      // Each big sign hangs on a stepped tower of its own.
      const b = q.at.clone().add(V(Math.sin(q.yaw), 0, Math.cos(q.yaw)).multiplyScalar(-9)), s = q.w * 0.72;
      const at = (g: THREE.BufferGeometry) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); g.rotateY(q.yaw); g.translate(b.x, 0, b.z); towers.push(g); skins.push('deco'); };
      at(new THREE.BoxGeometry(s, t + 80, 16).translate(0, (t - 80) / 2, 0)); at(new THREE.BoxGeometry(s * 0.66, 10, 11).translate(0, t + 5, 0)); at(new THREE.BoxGeometry(s * 0.32, 12, 6).translate(0, t + 15, 0));
    }
    const busy = [V(0, 0, 14), V(-17, 0, 2), V(50, 0, 25), V(90, 0, 40), V(128, 0, 54), V(-72, 0, 34), V(-54, 0, -42), V(60, 0, -4), V(110, 0, -4), V(140, 0, -30), V(155, 0, -70), V(110, 0, -74), V(70, 0, -55), V(38, 0, 86), V(12, 0, 146), V(0, 0, 48), V(0, 0, -60), V(0, 0, -116), V(40, 0, -116), V(-40, 0, -116), V(20, 0, 118)];
    for (let i = 0; i < 900 && towers.length < 190; i++) {
      const a = rand() * Math.PI * 2, r = 60 + rand() * 170, x = Math.sin(a) * r, z = -10 + Math.cos(a) * r;
      const clear = Math.min(...busy.map((b) => Math.hypot(b.x - x, b.z - z)));
      const w = 11 + rand() * 13, d = 11 + rand() * 13;
      // Between the islands only low roofs, far enough down that nobody mistakes them for a landing.
      const near = clear < 48, t = near ? -52 - rand() * 16 : (r > 150 ? 8 : -6) + rand() ** 1.7 * 62;
      if (SIGNS.some((s) => Math.hypot(s.at.x - x, s.at.z - z) < 26)) continue;
      // Leave the view up the Strip open.
      if (!near && z < -60 && Math.abs(x) < 46) continue;
      tower(x, z, t, w, d, rand() > 0.45 ? 'deco' : 'steel'); if (!near && rand() > 0.5) tower(x, z, t + 7, w * 0.6, d * 0.6, 'deco', t - 1);
    }
    const all = mergeGeometries(towers)!; dress(all, towers.map((g, i) => ({ g, skin: skins[i] })));
    root.add(new THREE.Mesh(all, wall));

    // ── Rooftop clutter: water towers and masts with a red light on top ──
    const junk: THREE.BufferGeometry[] = [], red: THREE.BufferGeometry[] = [], roofs = towers.map((g) => g.boundingBox!).filter((b) => b.max.y > 8 && b.max.x - b.min.x > 10);
    roofs.forEach((b, i) => {
      const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, y = b.max.y;
      if (i % 3 === 0) { junk.push(new THREE.CylinderGeometry(2.4, 2.6, 4.4, 10).translate(x + 3, y + 5.4, z), new THREE.ConeGeometry(2.9, 1.8, 10).translate(x + 3, y + 8.5, z)); for (const [u, v] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) junk.push(new THREE.BoxGeometry(0.3, 3.4, 0.3).translate(x + 3 + u, y + 1.7, z + v)); }
      else { junk.push(new THREE.CylinderGeometry(0.12, 0.4, 13, 5).translate(x, y + 6.5, z)); red.push(new THREE.OctahedronGeometry(0.75).translate(x, y + 13.4, z)); }
    });
    root.add(new THREE.Mesh(mergeGeometries(junk)!, cel(0x5a3550)));
    root.add(new THREE.Mesh(mergeGeometries(red)!, new THREE.MeshBasicMaterial({ color: 0xff3048 })));

    for (const q of SIGNS) { const b = board(q, art); root.add(b.g); this.signs.push({ q, m: b.m }); }

    // ── Billboards: he paid for every one of them ──
    const posters = [0, 1, 2].map(billboard), post = cel(0x30224e);
    for (const [x, y, z, yaw, w, k] of [[-27, 14, 47, 2.35, 13, 0], [32, 17, -30, -0.75, 12, 1], [-88, 18, 62, 2.3, 14, 1], [-86, 17, -66, 0.9, 13, 2], [136, 22, 20, -1.9, 15, 0], [84, 22, -92, -0.6, 15, 1]] as const) {
      const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), cel(0xffffff, { map: posters[k], emissive: 0xffffff, emissiveMap: posters[k], emissiveIntensity: 0.42 }));
      p.position.z = 0.32; g.add(p);
      const add = (a: number, b: number, d: number, X: number, Y: number, Z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), post); o.position.set(X, Y, Z); g.add(o); };
      add(w + 0.8, w * 0.625 + 0.8, 0.5, 0, 0); for (const s of [-0.3, 0.3]) add(0.5, 90, 0.5, s * w, -w * 0.3 - 45, -0.4);
      for (const s of [-0.3, 0, 0.3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.5), this.lamps); l.position.set(s * w, w * 0.31 + 0.9, 1.2); g.add(l); }
      g.position.set(x, y, z); g.rotation.y = yaw; root.add(g);
    }

    // ── His face, underfoot ──
    const flat = (map: THREE.Texture, r: number, x: number, y: number, z: number, o = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2).rotateY(Math.PI), cel(0xffffff, { map, transparent: true, opacity: o, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false })); m.position.set(x, y + 0.012, z); m.rotation.y = Math.PI; m.receiveShadow = true; root.add(m); };
    flat(emblem('#c98a34', '#2c1c50'), 6.2, 5, 0, 22, 0.8); flat(emblem('#d89a3a', '#0d4a34'), 5, c.x, c.y, c.z, 0.85);

    this.penthouse(c);

    // ── Street lamps leaning in over the edge of the street ──
    const poles: THREE.BufferGeometry[] = [], bulbs: THREE.BufferGeometry[] = [];
    for (const a of [0.42, 1.02, 2.2, 4.75, 5.75]) { const x = Math.sin(a) * 26.3, z = 14 + Math.cos(a) * 26.3; poles.push(new THREE.CylinderGeometry(0.14, 0.24, 9, 6).translate(x, 2.5, z), new THREE.BoxGeometry(0.16, 0.16, 2).rotateY(a).translate(x - Math.sin(a) * 0.9, 7, z - Math.cos(a) * 0.9)); bulbs.push(new THREE.CylinderGeometry(0.2, 0.55, 0.5, 8).translate(x - Math.sin(a) * 1.8, 6.75, z - Math.cos(a) * 1.8)); }
    const lampPosts = new THREE.Mesh(mergeGeometries(poles)!, cel(0x3a2a5a)); lampPosts.castShadow = true; root.add(lampPosts, new THREE.Mesh(mergeGeometries(bulbs)!, this.lamps));

    // ── The elevated line, passing behind the gate ──
    root.add(new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(460, 1.4, 5), ...Array.from({ length: 16 }, (_, i) => new THREE.BoxGeometry(1.6, 60, 1.6).translate(-225 + i * 30, -30, 0))])!.translate(0, -17, -66), cel(0x2c2058)));
    const car = cel(0xb8b0c8), stripe = cel(N.suit), pane = new THREE.MeshBasicMaterial({ color: 0xffc878 });
    for (let i = 0; i < 6; i++) { const add = (g: THREE.BufferGeometry, m: THREE.Material) => { g.translate(i * 13.4, 0, 0); this.train.add(new THREE.Mesh(g, m)); }; add(new THREE.BoxGeometry(12.6, 3.6, 3.4), car); add(new THREE.BoxGeometry(12.7, 0.6, 3.5).translate(0, -0.9, 0), stripe); add(new THREE.BoxGeometry(11.4, 1.1, 3.52).translate(0, 0.5, 0), pane); }
    fuse(this.train, true); this.train.position.set(0, -14.4, -66); root.add(this.train);

    // ── Traffic overhead ──
    this.ships = new THREE.InstancedMesh(mergeGeometries([new THREE.ConeGeometry(0.8, 4, 5).rotateX(Math.PI / 2), new THREE.BoxGeometry(3.6, 0.2, 1.2).translate(0, 0, -1)].map((g) => { const q = g.toNonIndexed(); return q; }))!, cel(0xc8b8d8, { emissive: 0x402040 }), 14);
    this.ships.frustumCulled = false; root.add(this.ships);

    // ── Vent fans turning on the walls, and steam off the roofs ──
    for (const [x, y, z, yaw] of [[24, 4, -24, 0.4], [-28.5, -3, 30, 2.2]] as const) { const g = new THREE.Group(), f = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.35, 6, 18), post), f); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 0.1), post); b.position.set(Math.sin(i * 1.571) * 1.05, Math.cos(i * 1.571) * 1.05, 0); b.rotation.set(0, 0.4, -i * 1.571); f.add(b); } g.position.set(x, y - 8, z); g.rotation.y = yaw; root.add(g); this.fans.push(f); }
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x8a5aa8, transparent: true, opacity: 0.13, depthWrite: false }), 40); this.smoke.frustumCulled = false; root.add(this.smoke);
    root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) return; o.matrixAutoUpdate = true; });
  }

  /** Glass, gold and velvet round the biggest table in town. All of it beyond the fence. */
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
    // Chandeliers, hung from the sky as far as anyone can tell.
    for (const [x, z] of [[-30, -36], [30, -36]]) { const L = new THREE.Group(); L.position.set(x, 26, z); g.add(L); add(new THREE.CylinderGeometry(0.12, 0.12, 26, 5), gold, 0, 14, 0, L); for (const [r, y] of [[4.4, 0], [2.8, 1.8], [1.4, 3.3]]) { add(new THREE.TorusGeometry(r, 0.18, 6, 20).rotateX(Math.PI / 2), gold, 0, y, 0, L); for (let i = 0; i < r * 4; i++) { const a = (i / Math.round(r * 4)) * Math.PI * 2; add(new THREE.OctahedronGeometry(0.42), this.lamps, Math.sin(a) * r, y - 0.55, Math.cos(a) * r, L).castShadow = false; } } }
    fuse(g, true);
  }

  update(t: number, cam: THREE.Vector3) {
    clock.value = t;
    this.sky.position.copy(cam);
    // The colony turns. Slowly: once in half an hour.
    this.wheel.rotation.x = t * 0.0035;
    const D = this.dummy;
    this.signs.forEach(({ q, m }, i) => {
      m.uniforms.f.value = Math.floor(t * 1.5 + i * 0.37) % 2;
      const n = Math.sin(Math.floor(t * 17 + i * 5) * 78.233) * 43758.5453, r = n - Math.floor(n);
      m.uniforms.k.value = q.sick ? ((t * 0.31 + i) % 1 < 0.22 && r < 0.55 ? 0.25 : 1) : 0.94 + 0.06 * Math.sin(t * 40 + i);
    });
    this.train.position.x = ((t * 26) % 560) - 280 - 34;
    for (let i = 0; i < 14; i++) { const lane = i % 4, dir = lane % 2 ? 1 : -1, s = ((t * (13 + lane * 4) + i * 61) % 420) - 210; if (lane < 2) { D.position.set(s * dir, 47 + i * 1.6, -40 - lane * 70 + i * 3); D.rotation.set(0, (dir * Math.PI) / 2, 0); } else { D.position.set((lane === 2 ? -88 : 96) + i, 50 + i * 1.4, s * dir); D.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); } D.scale.setScalar(1.3); D.updateMatrix(); this.ships.setMatrixAt(i, D.matrix); }
    this.ships.instanceMatrix.needsUpdate = true;
    this.fans.forEach((f) => { f.rotation.z = t * 2.4; });
    for (let i = 0; i < 40; i++) { const k = (t * 0.07 + i * 0.137) % 1, a = i * 2.4; D.position.set(Math.sin(a) * (34 + (i % 5) * 17) + k * 5, -34 + k * 26, Math.cos(a) * (40 + (i % 7) * 13)); D.rotation.set(i, t * 0.2, 0); D.scale.setScalar((2 + (i % 3)) * Math.sin(k * Math.PI)); D.updateMatrix(); this.smoke.setMatrixAt(i, D.matrix); }
    this.smoke.instanceMatrix.needsUpdate = true;
  }
}
export { CREST };
