import type { Vector3 } from 'three';
import type { Prop } from './adventure';

/** What he's up to. The view knows how to act each one. */
export type Mood = 'jingle' | 'startle' | 'shifty' | 'explain' | 'give' | 'drop' | 'huff'
  // And Alex Heffer's.
  | 'look' | 'muse' | 'nod';
export interface Line { text: string; mood: Mood }

/** Someone to talk to. Walk up to them and they start. */
export interface Folk { name: string; pos: Vector3; yaw: number; prop: Prop; near: number; /** Said their piece: not again until you've wandered off. */ met: boolean }
/** Antlers Pearson: somewhere he shouldn't be, with something in his pocket. */
export interface Stranger extends Folk { clue: string }
export const PEARSON = 'Antlers Pearson';
export interface Talk { who: Folk; lines: Line[]; i: number; t: number; meeting: number; gift: boolean }
/** Letters a second. */
export const PACE = 38;

/** By how many times you've met, not by hub, so it still makes sense if you go round in a different order. */
export const MEETINGS: Line[][] = [
  [
    { mood: 'startle', text: 'GAH! Oh. Sorry. Didn\'t see you there.' },
    { mood: 'shifty', text: 'What was I doing? Don\'t worry about it.' },
    { mood: 'shifty', text: 'Jingling? I don\'t hear any jingling. You should get that looked at.' },
    { mood: 'give', text: 'Here, take this. It\'s a patch for your poncho. It fell off a wagon. The wagon was moving. Don\'t worry about it.' },
    { mood: 'explain', text: 'And if anybody asks, you saw a deer. Regular deer. Big coat.' },
  ],
  [
    { mood: 'startle', text: 'AAH! You again! Why can\'t you leave me in any peace?' },
    { mood: 'huff', text: 'I find one nice, damp, private corner, and in comes the hat.' },
    { mood: 'shifty', text: 'What\'s in the pocket? The pocket is between me and the pocket.' },
    { mood: 'give', text: 'Fine. Here. Another patch. That\'s what this is about, isn\'t it? You people and your patches.' },
    { mood: 'explain', text: 'If a train comes by asking, I\'m a coat rack.' },
  ],
  [
    { mood: 'startle', text: 'NOPE. No. At this point, I think you\'re just stalking me.' },
    { mood: 'huff', text: 'Three towns! Three completely different bins! Who sent you?' },
    { mood: 'drop', text: '...Those aren\'t mine.' },
    { mood: 'shifty', text: 'All right, they\'re sleigh bells! It\'s seasonal work! One big night a year, and there\'s nowhere to rehearse!' },
    { mood: 'give', text: 'Take it. Last patch. You\'ve got the set, and I\'ve got to go and find a fourth bin.' },
  ],
  [
    { mood: 'startle', text: 'We\'re in SPACE! How are you HERE?' },
    { mood: 'huff', text: 'I counted to a hundred. I moved off the planet. I did everything right.' },
    { mood: 'shifty', text: 'No, I haven\'t got another patch. I\'ve got one bell left, and it\'s load-bearing.' },
    { mood: 'explain', text: 'Go on, then. Go and jump on something. It\'s what you people do.' },
  ],
];
/** Coming back for more. */
export const AGAIN: Line[] = [
  { mood: 'huff', text: 'I said you never saw me. You\'re doing it wrong.' },
  { mood: 'huff', text: 'Still a coat rack.' },
  { mood: 'huff', text: 'New rule. You count to a hundred, and I move to another planet.' },
  { mood: 'huff', text: 'There\'s nowhere further out than this. I\'ve looked.' },
];
