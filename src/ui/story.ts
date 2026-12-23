import type { Adventure, Progress } from '../sim/adventure';
import { HEARTS, NEEDED, rules } from '../sim/adventure';
import { PACE, PEARSON, type Talk } from '../sim/antlers';

import { HUB_COUNT } from '../sim/hubs';
import { TEAMS } from '../view/patches';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
export const HUB_NAMES = ['The Golden Frontier', 'Sunport', 'The Lonesome Strip'];
const GEAR = { boots: 'spur boots', poncho: 'poncho' };
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const set = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
const show = (e: HTMLElement, on: boolean) => { if (e.hidden === on) e.hidden = !on; };

/** Everything on screen that belongs to the adventure: hats, hearts, the boss, captions and the hat list. */
export class StoryUI {
  private bannerT = 0;

  /** The only announcement there is: once on reaching a hub, once as a boss makes its entrance. */
  banner(title: string, hold = 3, kind = '') {
    const b = $('banner');
    b.replaceChildren(el('b', '', title));
    b.className = `on ${kind}`;
    this.bannerT = hold;
  }

  /** The count hops when it goes up. */
  bump() { const t = $('tally'); t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }

  update(real: number, a: Adventure | null) {
    show($('story'), !!a);
    if (this.bannerT > 0 && (this.bannerT -= real) <= 0) $('banner').classList.remove('on');
    if (!a) return;
    const fight = a.mode === 'fight', { hub } = a;
    set($('hatCount'), `${a.found} / ${hub.hats.length}`);
    show($('tally'), !fight);
    show($('fight'), fight);
    if (fight) {
      const b = hub.boss;
      const pips = $('bossPips'), hearts = $('hearts');
      if (pips.childElementCount !== b.max) pips.replaceChildren(...Array.from({ length: b.max }, () => el('i')));
      if (hearts.childElementCount !== HEARTS) hearts.replaceChildren(...Array.from({ length: HEARTS }, () => el('i')));
      [...pips.children].forEach((c, i) => c.classList.toggle('gone', i >= b.hp));
      [...hearts.children].forEach((c, i) => c.classList.toggle('gone', i >= a.hearts));
      pips.setAttribute('aria-label', `${b.name}: ${b.hp} of ${b.max}`);
      hearts.setAttribute('aria-label', `${a.hearts} hearts`);
    }
    show($('timer'), !!a.clock);
    if (a.clock) {
      set($('timer'), Math.ceil(a.clock.left).toString());
      $('timer').style.setProperty('--k', String(a.clock.left / a.clock.total));
      $('timer').classList.toggle('late', a.clock.left < 5);
    }
  }

  /** Letters arrive as they're said; the rest is there but unseen, so the lines never re-wrap. */
  talk(k: Talk | null) {
    const box = $('talk'); show(box, !!k); if (!k) { this.said = -1; return; }
    const text = k.lines[k.i].text, n = Math.min(text.length, Math.floor(k.t * PACE)); if (n === this.said && this.line === text) return;
    this.said = n; this.line = text; set($('talkName'), k.who.name); box.classList.toggle('heffer', k.who.prop.kind === 'heffer'); box.classList.toggle('done', n >= text.length);
    $('talkText').replaceChildren(text.slice(0, n), el('span', '', text.slice(n)));
  }
  private said = -1;
  private line = '';

  /** The hat list, shown whenever the game is paused inside a hub. */
  list(a: Adventure) {
    const found = a.hub.hats.map((h) => {
      const li = el('li', a.has(h) ? 'got' : ''), t = el('div');
      t.append(el('b', '', a.has(h) || !h.secret ? h.name : 'Secret'), el('span', '', h.hint + (h.needs && !a.p.gear[h.needs] ? ` (Needs ${GEAR[h.needs]}.)` : '')));
      li.append(el('i'), t);
      return li;
    });
    const i = a.hub.index, li = el('li', a.progress.patches[i] ? 'got patch' : 'patch'), t = el('div');
    t.append(el('b', '', a.progress.patches[i] ? TEAMS[i] : 'Patch'), el('span', '', a.progress.patches[i] ? 'Sewn onto your hat.' : 'Every hub hides one patch for your hat, somewhere hard to reach.'));
    li.append(el('i'), t);
    $('hatTitle').textContent = `${a.hub.name}: ${a.found} of ${a.hub.hats.length} hats`;
    // How the boss and the gear work, for anyone who looks.
    const { boss, arena, gear, exit } = a.hub, more = el('li', a.beaten ? 'got' : ''), m = el('div');
    m.append(el('b', '', a.beaten ? gear.name : boss.name), el('span', '', a.beaten ? `${gear.how}. ${exit.how}.` : a.open || a.mode === 'fight' ? `${boss.tip}.` : `Any five hats open the ${arena.name}.`));
    more.append(el('i'), m);
    const met = !!a.progress.met[i], deer = el('li', met ? 'got patch' : 'patch'), d = el('div'); d.append(el('b', '', met ? PEARSON : 'Poncho patch'), el('span', '', met ? `The ${TEAMS[3 + i]}, sewn onto your poncho. Don't worry about it.` : a.hub.stranger.clue)); deer.append(el('i'), d);
    $('hatList').replaceChildren(...found, li, deer, more);
  }

  /** Hub buttons for the menu. */
  hubs(p: Progress, current: number, pick: (i: number) => void) {
    $('hubs').replaceChildren(...HUB_NAMES.map((name, i) => {
      const b = el('button') as HTMLButtonElement, locked = (!rules.free && i > p.hub) || i >= HUB_COUNT, n = count(p, i);
      b.type = 'button'; b.disabled = locked;
      b.append(el('b', '', name), el('span', `medal${n === IDS[i].length ? ' gold' : ''}`, locked ? 'Locked' : `${n} of ${IDS[i].length} hats`));
      b.append(el('small', '', locked ? `Beat ${['', 'the Bull', 'the Outlaw Train'][i]} to get here` : [p.bosses[i] ? 'Boss beaten' : n >= NEEDED ? 'Boss waiting' : 'Boss gate shut', p.patches[i] ? 'patch found' : ''].filter(Boolean).join(', ')));
      if (i === current) b.setAttribute('aria-current', 'true');
      b.onclick = () => pick(i);
      return b;
    }));
  }

  finish(p: Progress) {
    const total = IDS.reduce((s, _, i) => s + count(p, i), 0), n = p.patches.filter(Boolean).length + p.met.filter(Boolean).length;
    $('endHats').textContent = `${total} of ${TOTAL}`;
    $('endPatches').textContent = `${n} of 6`;
    $('endTime').textContent = clockText(p.time);
    $('endFalls').textContent = String(p.falls);
    $('endText').textContent = total === TOTAL && n === 6 ? 'Every hat and every patch. The golden hat is yours.' : 'The Vulture is out of business and the sky is quiet. Find every hat and every patch and your own hat turns to gold.';
  }
}

/** Which hats belong to which hub, so the menu can count without building one. */
export const IDS = [
  ['tower', 'closing', 'wheel', 'fly', 'pound', 'well', 'spurs', 'herd', 'boulder', 'hare', 'dive', 'bones', 'quick', 'swing', 'window', 'derby', 'stash'],
  ['lanes', 'shutters', 'rustler', 'water', 'spark', 'tank', 'updraft', 'skiffs', 'express', 'care', 'bells', 'crane', 'drain', 'pane'],
  ['flight', 'faithful', 'drop', 'stars', 'tour', 'under', 'point', 'sevens', 'felt', 'roller', 'die', 'neon', 'eye', 'jalopy'],
];
const TOTAL = IDS.flat().length;
/** What finding everything earns: gold cloth for all three poncho patches, and a gold hat for every hat and every patch there is. */
export const golden = (p: Progress) => { const poncho = [1, 2, 3].every((n) => p.met.includes(n)); return { poncho, hat: poncho && p.patches.every(Boolean) && IDS.every((l, i) => count(p, i) === l.length) }; };
export const count = (p: Progress, i: number) => p.hats.filter((h) => IDS[i].includes(h)).length;
