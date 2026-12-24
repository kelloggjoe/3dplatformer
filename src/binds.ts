/** Which keys and buttons do what. No DOM in here, so the rules can be tested. */
export type Button = 'jump' | 'crouch' | 'dive' | 'lasso';
export type Action = Button | 'up' | 'down' | 'left' | 'right' | 'recenter' | 'restart' | 'trial' | 'pause';
export type Kind = 'keys' | 'pad';
export interface Binds { keys: Record<string, string[]>; pad: Record<string, string[]> }

export const ACTIONS: Record<Kind, [Action, string][]> = {
  keys: [['up', 'Forward'], ['down', 'Back'], ['left', 'Left'], ['right', 'Right'], ['jump', 'Jump'], ['crouch', 'Crouch'], ['dive', 'Dive'], ['lasso', 'Lasso'], ['recenter', 'Camera behind'], ['restart', 'Hub entrance, retry'], ['trial', 'Restart a course'], ['pause', 'Pause']],
  pad: [['jump', 'Jump'], ['crouch', 'Crouch'], ['dive', 'Dive'], ['lasso', 'Lasso'], ['recenter', 'Camera behind'], ['trial', 'Hub entrance, retry']],
};
/** The first one listed is the one the signs show. */
export const stock = (): Binds => ({
  keys: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space', 'KeyJ'], crouch: ['Shift', 'KeyC', 'KeyK', 'Mouse2'], dive: ['KeyE', 'KeyL', 'Mouse0'], lasso: ['KeyF', 'KeyI', 'Mouse1'], recenter: ['KeyQ'], restart: ['KeyR'], trial: ['KeyT'], pause: ['KeyP'] },
  pad: { jump: ['0'], crouch: ['6', '7', '4', '5'], dive: ['2', '1'], lasso: ['3'], recenter: ['11'], trial: ['8'] },
});

/** Either Shift is Shift. */
export const norm = (code: string) => (code.startsWith('Shift') ? 'Shift' : code);
/** Why something can't be used, or nothing if it can. */
export function barred(kind: Kind, code: string) {
  if (kind === 'pad') return +code === 9 ? 'Start always pauses' : +code >= 12 && +code <= 15 ? 'The D-pad always moves' : +code > 16 ? 'That button can\'t be used' : '';
  if (/^(Control|Alt|Meta|OS|F\d|ContextMenu|PrintScreen|CapsLock|NumLock|ScrollLock|Unidentified$)/.test(code) || !code) return 'Your browser needs that key';
  if (code === 'Tab' || code === 'Backquote') return 'That key opens the tuning panel';
  if (/^Mouse/.test(code) && +code.slice(5) > 2) return 'Your browser needs that button';
  return '';
}
const usable = (kind: Kind, code: unknown): code is string => typeof code === 'string' && code !== 'Escape' && !barred(kind, code) && (kind === 'keys' ? /^\w+$/ : /^\d+$/).test(code);

/** Whatever was saved, made safe: nothing unknown, nothing on two actions, and no action left without a button. */
export function mend(saved: unknown): Binds {
  const out = stock(), from = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<Kind, Record<string, unknown>>>;
  for (const kind of ['keys', 'pad'] as Kind[]) {
    const want = from[kind]; if (!want || typeof want !== 'object') continue;
    const used = new Set<string>(), got: Record<string, string[]> = {}; let ok = true;
    for (const [a] of ACTIONS[kind]) { const l = want[a]; got[a] = (Array.isArray(l) ? l : out[kind][a]).filter((c): c is string => usable(kind, c) && !used.has(c) && !!used.add(c)); if (!got[a].length) ok = false; }
    if (ok) out[kind] = got;
  }
  return out;
}

export const owner = (b: Binds, kind: Kind, code: string) => ACTIONS[kind].find(([a]) => b[kind][a].includes(code))?.[0];
const named = (kind: Kind, a: Action) => ACTIONS[kind].find(([q]) => q === a)![1];

/**
 * Puts `code` on an action, in place of `old` or as one more if there's no `old`. If another action had it, the two swap.
 * Returns what to tell the player; empty when there's nothing to say.
 */
export function rebind(b: Binds, kind: Kind, a: Action, old: string | null, code: string): { ok: boolean; say: string } {
  const no = barred(kind, code); if (no) return { ok: false, say: `${no}. Pick another.` };
  const list = b[kind][a], was = owner(b, kind, code);
  if (code === old) return { ok: true, say: '' };
  if (was === a) { if (old) { const i = list.indexOf(old), j = list.indexOf(code); list[i] = code; list[j] = old; } return { ok: true, say: '' }; }
  let say = '';
  if (was) {
    const theirs = b[kind][was], i = theirs.indexOf(code);
    if (old) { theirs[i] = old; say = `Swapped with ${named(kind, was)}.`; }
    else if (theirs.length < 2) return { ok: false, say: `That's all ${named(kind, was)} has. Change ${named(kind, was)} first.` };
    else { theirs.splice(i, 1); say = `Taken from ${named(kind, was)}.`; }
  }
  if (old) list[list.indexOf(old)] = code; else list.push(code);
  return { ok: true, say };
}
export function unbind(b: Binds, kind: Kind, a: Action, code: string) { const l = b[kind][a]; if (l.length < 2 || !l.includes(code)) return false; l.splice(l.indexOf(code), 1); return true; }

const WORDS: Record<string, string> = {
  Mouse0: 'Click', Mouse1: 'Middle click', Mouse2: 'Right click', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', Backspace: 'Backspace', Delete: 'Del', Insert: 'Ins', PageUp: 'Pg Up', PageDown: 'Pg Dn',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter',
};
const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Home'];
/** What the keys say on this person's keyboard, where the browser will tell us. */
export const layout = new Map<string, string>();
export function label(kind: Kind, code: string) {
  if (kind === 'pad') return PAD[+code] ?? `Button ${code}`;
  return WORDS[code] && !layout.has(code) ? WORDS[code] : layout.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
export const first = (b: Binds, kind: Kind, a: Action) => label(kind, b[kind][a][0]);
