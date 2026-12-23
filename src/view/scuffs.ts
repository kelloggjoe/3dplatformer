import * as THREE from 'three';
import type { Scuff } from '../sim/level';
import { canvas } from './paint';

const TALL = 2.5, PX = 72;
const rnd = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** Years of boots along one wall: paint worn pale, then a smear for every step, heavy where feet land and thinning out to where they leave. */
function marks(long: number, seed: number) {
  const w = Math.round((long + 1.6) * PX), h = Math.round(TALL * PX), r = rnd(seed * 7919 + 11);
  return canvas(w, h, (x) => {
    const at = (m: number) => (m + 0.8) * PX, foot = h * 0.6;
    // Worn through to something paler, in long ragged strokes.
    for (let i = 0; i < long * 9; i++) {
      const m = r() * long, l = (0.7 + r() * 1.5) * PX, y = foot + (r() + r() - 1) * 0.62 * PX, thick = (0.05 + r() * 0.13) * PX;
      const g = x.createLinearGradient(at(m) - l / 2, 0, at(m) + l / 2, 0); g.addColorStop(0, 'rgba(255,236,204,0)'); g.addColorStop(0.3, 'rgba(255,236,204,.5)'); g.addColorStop(1, 'rgba(255,236,204,0)');
      x.strokeStyle = g; x.lineWidth = thick; x.beginPath(); x.moveTo(at(m) - l / 2, y + 3); x.lineTo(at(m) + l / 2, y - 3); x.stroke();
    }
    /** One step: a sole planted toe up, and the rubber it left behind as it slipped. */
    const step = (m: number, y: number, k: number, tilt: number) => {
      x.save(); x.translate(at(m), y); x.rotate(tilt); x.globalAlpha = k;
      const tail = (0.5 + r() * 0.5) * PX;
      for (let i = 0; i < 5; i++) { const g = x.createLinearGradient(-tail, 0, 0, 0); g.addColorStop(0, 'rgba(38,20,22,0)'); g.addColorStop(1, 'rgba(38,20,22,.85)'); x.strokeStyle = g; x.lineWidth = 3 + r() * 5; const q = (i - 2) * 4.6; x.beginPath(); x.moveTo(-tail * (0.6 + r() * 0.4), q + 9); x.quadraticCurveTo(-tail * 0.4, q + 5, 0, q); x.stroke(); }
      x.fillStyle = '#26141a';
      x.beginPath(); x.moveTo(6, -11); x.bezierCurveTo(20, -15, 38, -12, 47, 0); x.bezierCurveTo(38, 11, 20, 14, 6, 10); x.closePath(); x.fill();
      x.beginPath(); x.roundRect(-16, -10, 16, 20, 4); x.fill();
      x.restore();
    };
    const n = Math.max(4, Math.round(long / 0.82));
    for (let lap = 0; lap < 3; lap++) for (let i = 0; i <= n; i++) {
      const u = i / n, m = Math.min(long, u * long + (lap ? (r() - 0.5) * 0.7 : 0)), k = (lap ? 0.4 : 1) * (1 - u * 0.25);
      if (lap && r() < 0.35) continue;
      step(m, foot + (i % 2 ? -0.2 : 0.2) * PX + (lap ? (r() - 0.5) * 0.7 * PX : 0), k, -0.2 + (r() - 0.5) * 0.18);
    }
    // Spurs catch, too.
    x.globalAlpha = 0.8; x.strokeStyle = '#fff2d8'; x.lineWidth = 1.6;
    for (let i = 0; i < long * 1.6; i++) { const m = r() * long, y = foot + (r() - 0.5) * 0.9 * PX, l = (0.3 + r() * 0.8) * PX; x.beginPath(); x.moveTo(at(m), y); x.quadraticCurveTo(at(m) + l / 2, y - 7, at(m) + l, y - 4); x.stroke(); }
  });
}

/** Boot marks wherever a wall is there to be run along. `parts` are the drawn movers, for marks that ride on one. */
export function scuffs(list: Scuff[], bodyOf: (s: Scuff) => THREE.Object3D) {
  const art = new Map<string, THREE.Texture>();
  list.forEach((s, i) => {
    const run = s.b.clone().sub(s.a), rise = run.y; run.y = 0;
    const long = Math.round(run.length() * 2) / 2, key = `${long}/${i % 3}`, map = art.get(key) ?? marks(long, i + 1); art.set(key, map); run.normalize();
    // Seen face on, does it go left to right?
    const right = new THREE.Vector3(0, 1, 0).cross(s.n), way = Math.sign(right.dot(run)) || 1, W = long + 1.6;
    const g = new THREE.PlaneGeometry(W, TALL), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let k = 0; k < p.count; k++) { const e = p.getX(k) * way / long; if (way < 0) uv.setX(k, 1 - uv.getX(k)); p.setY(k, p.getY(k) + e * rise + 0.36); }
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 }));
    m.position.copy(s.a).add(s.b).multiplyScalar(0.5).addScaledVector(s.n, 0.02); m.rotation.y = Math.atan2(s.n.x, s.n.z); m.receiveShadow = true;
    bodyOf(s).add(m);
  });
}
