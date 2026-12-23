import { BoxGeometry } from 'three';
import { critter } from './critter';
import { type HubKit, V } from './kit';

/** Down the well: four caves under the town, joined by three holes you have to crawl through. */
export const DEPTH = -14, LID = -9.5, CRAWL = 1.15;
type Room = [x0: number, z0: number, x1: number, z1: number];
/** The roof over it is shallow enough to stand on. */
export const PITCH = 0.5;
/** Where the lamps hang. */
export const LAMPS: [number, number][] = [[-9.8, 14.8], [-19.2, -16], [-27.8, -6.2], [-34.8, 8], [-24.2, 15.2], [-6.8, -4.8]];
export const CAVES: Room[] = [[-25, 4, -9, 16], [-20, -17, -6, -4], [-35, -7, -27, 1], [-35.8, 7, -27, 16]];

export function well(k: HubKit) {
  const { box, spring } = k, y = DEPTH;
  // ── The well itself ── a ring of stones, with a roof on posts that the view draws.
  k.paint('clear');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.parts.push(new BoxGeometry(1.06, 1, 0.62).toNonIndexed().translate(0, 0.5, 1.82).rotateY(a).translate(-13, 0, 10)); }
  for (const p of k.parts.slice(-12)) p.deleteAttribute('uv');
  const n = k.parts.length;
  for (const s of [-1, 1]) { k.parts.push(new BoxGeometry(5.1, 0.16, 2).toNonIndexed().rotateX(s * PITCH).translate(0, 4.07, s * 0.88).rotateY(Math.PI / 2).translate(-13, 0, 10)); k.parts.push(new BoxGeometry(0.24, 3.7, 0.24).toNonIndexed().translate(-13, 1.85, 10 + s * 1.95)); }
  for (const p of k.parts.slice(n)) p.deleteAttribute('uv');
  k.prop('well', V(-13, 0, 10), 1, Math.PI / 2);
  k.paint('rock');
  // The shaft down through the mesa.
  for (const [x0, z0, x1, z1] of [[-15, 8, -11, 8.5], [-15, 11.5, -11, 12], [-15, 8.5, -14.5, 11.5], [-11.5, 8.5, -11, 11.5]]) box(x0, LID, z0, x1, -0.02, z1);

  /** One cave: a floor, a lid, and four walls with crawl holes at (side, where). Sides: north, south, west, east. */
  const cave = ([x0, z0, x1, z1]: Room, holes: ['n' | 's' | 'w' | 'e', number][], open?: 'w', shaft = false) => {
    box(x0 - 1, y - 1.5, z0 - 1, x1 + 1, y, z1 + 1);
    if (!shaft) box(x0 - 1, LID, z0 - 1, x1 + 1, LID + 1, z1 + 1);
    else { box(x0 - 1, LID, z0 - 1, -15, LID + 1, z1 + 1); box(-11, LID, z0 - 1, x1 + 1, LID + 1, z1 + 1); box(-15, LID, z0 - 1, -11, LID + 1, 8); box(-15, LID, 12, -11, LID + 1, z1 + 1); }
    for (const side of ['n', 's', 'w', 'e'] as const) {
      if (side === open) continue;
      const along = side === 'n' || side === 's', a = along ? x0 - 1 : z0, b = along ? x1 + 1 : z1, at = holes.find(([s]) => s === side)?.[1], o = side === 'n' ? z0 - 1 : side === 's' ? z1 : side === 'w' ? x0 - 1 : x1;
      const wall = (p: number, q: number, u0: number, u1: number) => (along ? box(p, u0, o, q, u1, o + 1) : box(o, u0, p, o + 1, u1, q));
      if (at === undefined) wall(a, b, y, LID); else { wall(a, at - 1, y, LID); wall(at + 1, b, y, LID); wall(at - 1, at + 1, y + CRAWL, LID); }
    }
  };
  /** Low, narrow and a bit further than you'd like. */
  const crawl = (x0: number, z0: number, x1: number, z1: number) => {
    const ns = z1 - z0 > x1 - x0;
    box(x0 - (ns ? 1 : 0), y - 1.5, z0 - (ns ? 0 : 1), x1 + (ns ? 1 : 0), y, z1 + (ns ? 0 : 1)); box(x0 - (ns ? 1 : 0), y + CRAWL, z0 - (ns ? 0 : 1), x1 + (ns ? 1 : 0), y + CRAWL + 1, z1 + (ns ? 0 : 1));
    for (const s of [0, 1]) if (ns) box(s ? x1 : x0 - 1, y, z0, s ? x1 + 1 : x0, y + CRAWL, z1); else box(x0, y, s ? z1 : z0 - 1, x1, y + CRAWL, s ? z1 + 1 : z0);
  };
  const [A, B, C, D] = CAVES;
  cave(A, [['n', -11]], undefined, true); cave(B, [['s', -11], ['w', -5.5]]); cave(C, [['e', -5.5], ['s', -31]]); cave(D, [['n', -31]], 'w');
  crawl(-12, -3, -10, 3); crawl(-26, -6.5, -21, -4.5); crawl(-32, 2, -30, 6);
  // Something to stand on, or behind, in each.
  k.paint('crate'); box(-24, y, 5, -21.6, y + 1.6, 7.4); box(-8.6, y, -16.4, -6.2, y + 2, -14);
  k.paint('rock'); k.pillar(-14, y + 1.4, -11, 1.5, 2.4, 9); k.pillar(-33, y + 1, -5, 1, 2, 9);
  for (const [x, z] of LAMPS) k.prop('lantern', V(x, y + 3.5, z), 1);
  // Which way next: arrows of light on the floor in front of each hole.
  for (const [x, z, yaw] of [[-11, 6, Math.PI], [-17.6, -5.5, -Math.PI / 2], [-31, -1.4, 0]]) k.prop('arrow', V(x, y, z), 1, yaw);

  for (const [i, spots] of ([[[-20, 12], [-22, 9]], [[-16, -13.5], [-9, -9], [-12, -15]], [[-29, -3], [-33.6, -1.4]], [[-29.4, 13.6], [-34, 13]]] as [number, number][][]).entries()) for (const [x, z] of spots) critter(k, x, y, z, CAVES[i]);

  // ── And out ── a balcony under the edge of town. The boards only give from the inside.
  k.paint('rock'); box(-50, y - 1.5, 4, -36, y, 16);
  spring(-46, y, 7, 17);
  const hat = k.hat({ id: 'well', name: 'The Wishing Well', secret: true, hint: 'There has been no water in that well for years. So what is down there?', solve: 'Jump into the well by the store. Hold crouch to crawl through the three holes, one cave to the next. The little stingers can be jumped on, rolled or dived through. The hat is in the last cave, and the boarded wall there leads out.' },
    V(-31.4, y + 1.2, 12), V(-13, 0, 14));
  const gate = k.prop('barricade', V(-36.3, y, 11.5), 9, -Math.PI / 2), m = k.mover(new BoxGeometry(0.4, 4.5, 9), (_, b) => { b.pos.set(-36.3, y + 2.25, 11.5); }, 'none');
  let open = false;
  k.scripts.push((a) => { if (!open && a.has(hat)) { open = true; if (a.p.pos.distanceTo(hat.pos) < 12) a.say('smash', gate.pos); } m.off = open; gate.a = open ? Math.min(1, gate.a + 1 / 120) : 0; });
}
