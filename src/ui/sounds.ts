import type { Sound } from '../audio';

/** Every sound there is, to listen to one at a time. For debugging, so it's only as pretty as it has to be. */
type Entry = [name: string, what: string, ways?: [label: string, move: string, power: number][]];
const pw = (...a: [string, number][]): [string, string, number][] => a.map(([l, p]) => [l, '', p]);
const JUMPS = ['Jump', 'Double jump', 'Triple jump', 'Long jump', 'Backflip', 'Side flip', 'Wall jump', 'Wall kick', 'Pound jump'].map((m): [string, string, number] => [m, m, 1]);
const BOOK: Record<string, Entry[]> = {
  Movement: [
    ['jump', 'Jumping', JUMPS], ['step', 'Footsteps, wall running'], ['land', 'Landing', pw(['Soft', 0.15], ['Hard', 1])], ['skid', 'Sharp turn at speed'], ['slide', 'Crouch slide, steep slopes'], ['dive', 'Diving'],
    ['pound', 'Ground pound starts'], ['poundLand', 'Ground pound lands'], ['roll', 'Roll', pw(['Start', 1], ['Boost', 1.6])], ['rumble', 'Repeats while rolling', pw(['Slow', 0.3], ['Fast', 1])], ['wallTouch', 'Catching a wall'],
    ['wallrun', 'Wall run starts'], ['ledge', 'Grabbing a ledge'], ['mantle', 'Climbing up'], ['lasso', 'Lasso catches'], ['glide', 'Poncho opens'], ['grind', 'Landing on a rail'], ['scrape', 'Repeats while grinding', pw(['Slow', 0.3], ['Fast', 1])],
    ['rush', 'Wind in the train race', pw(['Slow', 0.4], ['Fast', 1.4])], ['spring', 'Bounce pad'], ['fling', 'Launched along a path'], ['bounce', 'Bounce chain', pw(['1', 1], ['3', 3], ['5', 5], ['8', 8])], ['bonk', 'Hitting a wall, a wrong move', pw(['Soft', 0.2], ['Hard', 1])],
  ],
  'Hats, puzzles, progress': [
    ['hat', 'Golden hat'], ['thunk', 'New hat lands on his head'], ['patch', 'Secret patch'], ['pinned', 'Patch from Antlers'], ['gear', 'New gear, boss beaten (gear, win)'], ['open', 'Hat appears, gate is open (open, reveal)'], ['clunk', 'Bolts on the boss gate'], ['grindOpen', 'Boss gate opening'], ['star', 'One step of a set', pw(['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5])],
    ['bell', 'Pounding a post, winning a race'], ['note', 'Harbor bells', pw(['1', 0], ['2', 1], ['3', 2], ['4', 3])], ['tick', 'Switches, countdowns'], ['clock', 'Timer', pw(['Normal', 1], ['Last 5 s', 0])], ['pop', 'Red button'], ['warn', 'Danger, time running out'],
    ['strain', 'Boulder, tearing at the train'], ['splash', 'Water', pw(['Small', 0.4], ['Big', 1])], ['smash', 'Windows, crates'], ['crumble', 'Floor gives way, boss stunned (crumble, bossStun)'], ['poof', 'Smoke'], ['boom', 'Explosion'], ['zap', 'Beam'], ['respawn', 'Back after a fall'],
    ['leave', 'Leaving a hub'], ['ship', 'The dropship comes down'], ['board', 'Climbing aboard'], ['start', 'Race starts'], ['gate', 'Time trial ring', pw(['First', 0.1], ['Last', 1])], ['finish', 'Time trial done'],
  ],
  Bosses: [['begin', 'Fight starts'], ['windup', 'Attack coming'], ['charge', 'Bull charges'], ['screech', 'Vulture'], ['wind', 'Gusts, the twister'], ['horn', 'Train horn'], ['boost', 'Speed arrows'], ['bossHit', 'Boss loses a heart'], ['hurt', 'You lose a heart'], ['lose', 'Fight lost'], ['rattle', 'Diamondback, about to do something'], ['hiss', 'Diamondback strikes']],
  'Characters and menu': [['talk', 'Conversation starts'], ['mumble', 'Antlers talking', pw(['Low', 1], ['High', 2])], ['moo', 'Alex Heffer, the cows'], ['jingle', 'Antlers\' bells'], ['menu', 'Menu']],
  Films: [
    ['bass', 'Band', pw(['Play', 82])], ['chord', 'Band', pw(['Play', 262])], ['key', 'Band', pw(['Play', 523])], ['reed', 'Band', pw(['Play', 440])], ['clink', 'Glasses'], ['glug', 'Drinking'], ['slurp', 'Noodles'], ['hic', 'Hiccup'], ['whip', 'Fast movement'], ['squeak', 'Small comic movement'],
    ['boing', 'Comic bounce'], ['scratch', 'Record scratch'], ['gasp', 'Shock'], ['snort', 'Angry snort'], ['laugh', 'Laughing'], ['yell', 'Thrown out'], ['splat', 'Messy landing'], ['clack', 'Heavy steps, train wheels'], ['flip', 'Playing cards'], ['flutter', 'Cards falling'],
  ],
};
/** Hub, then whether it's the boss's. */
const TUNES: [string, string, number, boolean][] = [['Rings at Noon', 'Hub 1', 0, false], ['Longhorn Law', 'The Bull', 0, true], ['Platform Seven', 'Hub 2', 1, false], ['Rush Hour Riot', 'The Outlaw Train', 1, true], ['House Edge', 'Hub 3', 2, false], ['Carrion Call', 'The Vulture', 2, true], ['Starboard Blue', 'Bonus hub', 3, false], ['Diamondback', 'The Diamondback', 3, true]];

/** What's on the jukebox, if anything. */
export const jukebox: { on: { hub: number; boss: boolean } | null } = { on: null };

export function buildSounds(root: HTMLElement, sound: Sound) {
  const tag = (t: string, text = '', cls = '') => { const e = document.createElement(t); e.textContent = text; e.className = cls; return e; };
  const row = (name: string, what: string, ...b: HTMLElement[]) => { const r = tag('div', '', 'sound'), t = tag('div'); t.append(tag('b', name), tag('small', what)); r.append(t, ...b); return r; };
  const button = (text: string, go: (b: HTMLElement) => void) => { const b = tag('button', text) as HTMLButtonElement; b.type = 'button'; b.onclick = () => { sound.unlock(); go(b); }; return b; };
  const tunes: HTMLElement[] = [], quiet = () => { jukebox.on = null; for (const t of tunes) t.textContent = 'Play'; };
  const out: HTMLElement[] = [tag('h3', 'Music')];
  for (const [name, where, hub, boss] of TUNES) {
    const b = button('Play', () => { const mine = jukebox.on?.hub === hub && jukebox.on.boss === boss; quiet(); if (!mine) { jukebox.on = { hub, boss }; b.textContent = 'Stop'; } });
    tunes.push(b); out.push(row(name, where, b));
  }
  for (const [title, list] of Object.entries(BOOK)) {
    out.push(tag('h3', title));
    for (const [name, what, ways = [['Play', '', 1]] as [string, string, number][]] of list) out.push(row(name, what, ...ways.map(([label, move, power]) => button(label, () => { quiet(); sound.play(name, move, power); }))));
  }
  quiet(); root.replaceChildren(...out);
}
/** For the test that nothing has been left off. */
export const LISTED = Object.values(BOOK).flat().map(([n]) => n);
