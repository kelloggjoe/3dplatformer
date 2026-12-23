/**
 * Packs assets/character/character.glb into src/view/character-model.json, small enough to inline.
 * Positions become 16-bit, colours 8-bit sRGB; facet normals are rebuilt on load.
 * Run: node scripts/pack-character.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
const file = readFileSync('assets/character/character.glb');
const len = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + len)), bin = file.subarray(28 + len);
const read = (i) => {
  const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], k = { VEC3: 3, VEC4: 4 }[a.type];
  const [size, get, norm] = { 5126: [4, 'readFloatLE', 1], 5121: [1, 'readUInt8', 255], 5123: [2, 'readUInt16LE', 65535] }[a.componentType];
  const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? k * size;
  return Array.from({ length: a.count }, (_, n) => Array.from({ length: k }, (_, c) => bin[get](start + n * stride + c * size) / norm));
};
const parts = {};
for (const n of gltf.nodes) {
  if (n.mesh === undefined) continue;
  const { POSITION, COLOR_0 } = gltf.meshes[n.mesh].primitives[0].attributes;
  parts[n.name] = { pivot: n.translation, p: read(POSITION), c: read(COLOR_0) };
}
// Some belt studs and loops were exported as part of the right boot, and would swing with it. Give them back to the body.
const boot = parts.foot_R, body = parts.body, keep = { p: [], c: [] };
let moved = 0;
for (let i = 0; i < boot.p.length; i += 3) {
  const high = boot.p.slice(i, i + 3).some((v) => v[1] > 0.2);
  for (let k = i; k < i + 3; k++) {
    if (high) { body.p.push(boot.p[k].map((x, a) => x + boot.pivot[a] - body.pivot[a])); body.c.push(boot.c[k]); }
    else { keep.p.push(boot.p[k]); keep.c.push(boot.c[k]); }
  }
  if (high) moved++;
}
Object.assign(boot, keep);
const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
const out = {};
for (const [name, { pivot, p, c }] of Object.entries(parts)) {
  const P = Buffer.alloc(p.length * 6), C = Buffer.alloc(c.length * 3);
  p.forEach((v, i) => v.forEach((x, a) => P.writeInt16LE(Math.round(x * 30000), i * 6 + a * 2)));
  c.forEach((v, i) => { for (let a = 0; a < 3; a++) C[i * 3 + a] = srgb(v[a]); });
  out[name] = { pivot, position: P.toString('base64'), color: C.toString('base64') };
}
writeFileSync('src/view/character-model.json', JSON.stringify(out));
console.log(`moved ${moved} triangles from boot to body;`, Object.entries(parts).map(([n, q]) => `${n} ${q.p.length / 3}`).join(', '));
