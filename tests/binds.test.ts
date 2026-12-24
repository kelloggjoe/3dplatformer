import { describe, expect, it } from 'vitest';
import { ACTIONS, barred, first, label, mend, norm, owner, rebind, stock, unbind, type Kind } from '../src/binds';

const all = (b: ReturnType<typeof stock>, k: Kind) => ACTIONS[k].flatMap(([a]) => b[k][a]);
const sound = (b: ReturnType<typeof stock>) => { for (const k of ['keys', 'pad'] as Kind[]) { const l = all(b, k); expect(new Set(l).size).toBe(l.length); for (const [a] of ACTIONS[k]) expect(b[k][a].length).toBeGreaterThan(0); } };

describe('changing the controls', () => {
  it('starts with everything usable and nothing doubled', () => { const b = stock(); sound(b); for (const k of ['keys', 'pad'] as Kind[]) for (const c of all(b, k)) expect(barred(k, c)).toBe(''); });
  it('swaps when the key was taken', () => { const b = stock(); expect(rebind(b, 'keys', 'jump', 'Space', 'KeyW').ok).toBe(true); expect(b.keys.jump[0]).toBe('KeyW'); expect(b.keys.up).toEqual(['Space']); sound(b); });
  it('takes a spare key when adding one, but never the last', () => {
    const b = stock(); expect(rebind(b, 'keys', 'lasso', null, 'KeyC').say).toContain('Crouch'); expect(b.keys.crouch).not.toContain('KeyC');
    expect(rebind(b, 'keys', 'lasso', null, 'KeyW').ok).toBe(false); expect(owner(b, 'keys', 'KeyW')).toBe('up'); sound(b);
  });
  it('reorders within one action', () => { const b = stock(); rebind(b, 'keys', 'jump', 'Space', 'KeyJ'); expect(b.keys.jump).toEqual(['KeyJ', 'Space']); });
  it('keeps at least one button on everything', () => { const b = stock(); expect(unbind(b, 'keys', 'up', 'KeyW')).toBe(false); expect(unbind(b, 'pad', 'dive', '1')).toBe(true); expect(unbind(b, 'pad', 'dive', '2')).toBe(false); });
  it('refuses what the browser or the game needs', () => { for (const c of ['ControlLeft', 'AltRight', 'MetaLeft', 'F5', 'Tab', 'Mouse3', '']) expect(rebind(stock(), 'keys', 'jump', 'Space', c).ok).toBe(false); for (const c of ['9', '12', '15']) expect(rebind(stock(), 'pad', 'jump', '0', c).ok).toBe(false); expect(barred('keys', 'KeyF')).toBe(''); });
  it('stays sound through a thousand random changes', () => {
    let s = 7; const r = (n: number) => (s = (s * 16807) % 2147483647) % n, b = stock(), pool = { keys: [...all(b, 'keys'), 'KeyZ', 'KeyX', 'ArrowUp', 'Enter', 'F1'], pad: Array.from({ length: 18 }, (_, i) => String(i)) };
    for (let i = 0; i < 1000; i++) { const k: Kind = r(2) ? 'keys' : 'pad', [a] = ACTIONS[k][r(ACTIONS[k].length)], l = b[k][a]; if (r(4) === 0) unbind(b, k, a, l[r(l.length)]); else rebind(b, k, a, r(3) ? l[r(l.length)] : null, pool[k][r(pool[k].length)]); sound(b); }
    expect(mend(JSON.parse(JSON.stringify(b)))).toEqual(b);
  });
  it('shrugs off a bad save', () => { for (const bad of [null, 3, 'x', [], { keys: 4 }, { keys: { jump: [] } }, { keys: { jump: ['F5', 9] } }, { pad: { jump: ['9'] } }]) expect(mend(bad)).toEqual(stock()); sound(mend({ keys: { jump: ['KeyW'], up: ['KeyW'] } })); });
  it('names things plainly', () => { expect(first(stock(), 'keys', 'crouch')).toBe('Shift'); expect(norm('ShiftRight')).toBe('Shift'); expect(label('keys', 'Digit4')).toBe('4'); expect(label('pad', '6')).toBe('LT'); });
});
