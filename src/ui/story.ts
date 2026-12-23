import type { Adventure, Hat, Progress } from '../sim/adventure';
import { HEARTS, NEEDED } from '../sim/adventure';

import { HUB_COUNT } from '../sim/hubs';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
export const HUB_NAMES = ['Dry Gulch', 'Switchback Junction', 'High Lonesome'];
export const PATCH_NAMES = ['Horseshoe patch', 'Wagon wheel patch', 'Feather patch'];
const GEAR = { boots: 'spur boots', poncho: 'poncho' };
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const set = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
const show = (e: HTMLElement, on: boolean) => { if (e.hidden === on) e.hidden = !on; };

/** Everything on screen that belongs to the adventure: hats, hearts, the boss, captions and the hat list. */
export class StoryUI {
  private bannerT = 0;
  private near: Hat | null = null;
  private seen = new Set<string>();

  banner(title: string, sub: string, hold = 3, kind = '') {
    const b = $('banner');
    b.replaceChildren(el('b', '', title), el('span', '', sub));
    b.className = `on ${kind}`;
    this.bannerT = hold;
  }

  update(real: number, a: Adventure | null, playing: boolean) {
    show($('story'), !!a);
    if (this.bannerT > 0 && (this.bannerT -= real) <= 0) $('banner').classList.remove('on');
    if (!a) return;
    const left = NEEDED - a.found, fight = a.mode === 'fight', { hub } = a;
    set($('hatCount'), `${a.found} / ${hub.hats.length}`);
    show($('tally'), !fight);
    set($('goal'), a.beaten ? hub.exit.how : a.open ? `The ${hub.arena.name} is open` : `${left} more ${left === 1 ? 'hat opens' : 'hats open'} the ${hub.arena.name}`);
    show($('fight'), fight);
    if (fight) {
      const b = hub.boss;
      set($('bossName'), b.name);
      const pips = $('bossPips'), hearts = $('hearts');
      if (pips.childElementCount !== b.max) pips.replaceChildren(...Array.from({ length: b.max }, () => el('i')));
      if (hearts.childElementCount !== HEARTS) hearts.replaceChildren(...Array.from({ length: HEARTS }, () => el('i')));
      [...pips.children].forEach((c, i) => c.classList.toggle('gone', i >= b.hp));
      [...hearts.children].forEach((c, i) => c.classList.toggle('gone', i >= a.hearts));
      hearts.setAttribute('aria-label', `${a.hearts} hearts`);
    }
    show($('timer'), !!a.clock);
    if (a.clock) {
      set($('timer'), Math.ceil(a.clock.left).toString());
      $('timer').style.setProperty('--k', String(a.clock.left / a.clock.total));
      $('timer').classList.toggle('late', a.clock.left < 5);
    }
    // Arriving somewhere: its name, and what to do there.
    if (!playing) return;
    const p = a.p.pos, h = hub.hats.find((q) => !q.secret && !a.has(q) && Math.hypot(q.at.x - p.x, q.at.z - p.z) < q.near && Math.abs(q.at.y - p.y) < 3) ?? null;
    if (h !== this.near) { this.near = h; if (h && !this.seen.has(h.id) && a.mode === 'explore') { this.seen.add(h.id); this.banner(h.name, h.hint, 4.5, 'place'); } }
  }

  /** The hat list, shown whenever the game is paused inside a hub. */
  list(a: Adventure) {
    const found = a.hub.hats.map((h) => {
      const li = el('li', a.has(h) ? 'got' : ''), t = el('div');
      t.append(el('b', '', a.has(h) || !h.secret ? h.name : 'Secret'), el('span', '', h.hint + (h.needs && !a.p.gear[h.needs] ? ` (Needs ${GEAR[h.needs]}.)` : '')));
      li.append(el('i'), t);
      return li;
    });
    const i = a.hub.index, li = el('li', a.progress.patches[i] ? 'got patch' : 'patch'), t = el('div');
    t.append(el('b', '', a.progress.patches[i] ? PATCH_NAMES[i] : 'Patch'), el('span', '', a.progress.patches[i] ? 'Sewn onto your hat.' : 'Every hub hides one patch for your hat, somewhere hard to reach.'));
    li.append(el('i'), t);
    $('hatTitle').textContent = `${a.hub.name}: ${a.found} of ${a.hub.hats.length} hats`;
    $('hatList').replaceChildren(...found, li);
  }

  /** Hub buttons for the menu. */
  hubs(p: Progress, current: number, pick: (i: number) => void) {
    $('hubs').replaceChildren(...HUB_NAMES.map((name, i) => {
      const b = el('button') as HTMLButtonElement, locked = i > p.hub || i >= HUB_COUNT, n = count(p, i);
      b.type = 'button'; b.disabled = locked;
      b.append(el('b', '', name), el('span', `medal${n === 7 ? ' gold' : ''}`, locked ? 'Locked' : `${n} of 7 hats`));
      b.append(el('small', '', locked ? `Beat ${['', 'the Bull', 'the Outlaw Train'][i]} to get here` : [p.bosses[i] ? 'Boss beaten' : 'Boss waiting', p.patches[i] ? 'patch found' : ''].filter(Boolean).join(', ')));
      if (i === current) b.setAttribute('aria-current', 'true');
      b.onclick = () => pick(i);
      return b;
    }));
  }

  finish(p: Progress) {
    const total = p.hats.length, n = p.patches.filter(Boolean).length;
    $('endHats').textContent = `${total} of 21`;
    $('endPatches').textContent = `${n} of 3`;
    $('endTime').textContent = clockText(p.time);
    $('endFalls').textContent = String(p.falls);
    $('endText').textContent = total === 21 && n === 3 ? 'Every hat and every patch. There is nothing left to find.' : 'The buzzard is down and the sky is quiet. There are still hats out there if you want them.';
  }
}

/** Which hats belong to which hub, so the menu can count without building one. */
const IDS = [
  ['tower', 'closing', 'wheel', 'fly', 'pound', 'well', 'spurs'],
  ['lanes', 'shutters', 'rustler', 'water', 'spark', 'tank', 'updraft'],
  ['flight', 'faithful', 'drop', 'stars', 'tour', 'under', 'point'],
];
export const count = (p: Progress, i: number) => p.hats.filter((h) => IDS[i].includes(h)).length;
