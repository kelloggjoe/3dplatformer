import type { Progress } from './adventure';

/** Which hats belong to which hub, so the menu can count without building one. */
export const IDS = [
  ['tower', 'closing', 'wheel', 'fly', 'pound', 'well', 'spurs', 'herd', 'boulder', 'hare', 'dive', 'bones', 'quick', 'swing', 'window', 'derby', 'stash'],
  ['lanes', 'shutters', 'rustler', 'water', 'spark', 'tank', 'updraft', 'skiffs', 'express', 'care', 'bells', 'crane', 'drain', 'pane'],
  ['flight', 'faithful', 'drop', 'stars', 'tour', 'under', 'point', 'sevens', 'felt', 'roller', 'die', 'neon', 'eye', 'jalopy'],
  ['ring', 'walk', 'works', 'sling', 'stacks', 'redeye', 'pilot', 'spokes', 'meltdown', 'chute', 'duct', 'press'],
];
/** The game proper is the first three hubs. The ship is what you get for finishing them, so nothing on it is ever held against you. */
export const PROPER = 3, BONUS = 3;
export const TOTAL = IDS.slice(0, PROPER).flat().length;
export const count = (p: Progress, i: number) => p.hats.filter((h) => IDS[i].includes(h)).length;
/** What finding everything earns: gold cloth for all three poncho patches, and a gold hat for every hat and every patch there is. */
export const golden = (p: Progress) => { const poncho = [1, 2, 3].every((n) => p.met.includes(n)); return { poncho, hat: poncho && [0, 1, 2].every((i) => p.patches[i]) && IDS.slice(0, PROPER).every((l, i) => count(p, i) === l.length) }; };
