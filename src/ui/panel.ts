import { ACTIONS, label, rebind, stock, unbind, type Action, type Binds, type Kind } from '../binds';
import type { Input } from '../input';
import { CHOICES, type Choice } from '../quality';
import { DEFAULTS, GROUPS, PRESETS, type Tuning } from '../sim/tuning';

export interface Settings {
  timeScale: number; telemetry: boolean; arcs: boolean;
  sensitivity: number; invertY: boolean; follow: number; distance: number; shake: boolean; volume: number; music: number; quality: Choice;
}
export const SETTINGS: Settings = { timeScale: 1, telemetry: false, arcs: false, sensitivity: 1, invertY: false, follow: 0.6, distance: 8.2, shake: typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches, volume: 0.5, music: 0.5, quality: 'auto' };

const KEY = 'platformer-gym-v1';
export function load<T>(name: string, fallback: T): T {
  try { const s = localStorage.getItem(`${KEY}:${name}`); return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}
export function save(name: string, value: unknown) {
  try { localStorage.setItem(`${KEY}:${name}`, JSON.stringify(value)); } catch { /* private mode: just don't persist */ }
}

/** The handful of settings anybody might want, for the menu. */
export function buildOptions(root: HTMLElement, settings: Settings, onChange: () => void, more: () => void, graphics: () => void, controls: () => void) {
  const row = (text: string, k: 'music' | 'volume' | 'sensitivity' | 'follow' | 'distance', min: number, max: number, step: number) => {
    const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step);
    const show = () => { i.value = String(settings[k]); o.textContent = max === 1 ? `${Math.round(settings[k] * 100)}%` : String(+settings[k].toFixed(2)); }; i.oninput = () => { settings[k] = +i.value; save('settings', settings); onChange(); show(); }; show(); l.append(text, o, i); return l;
  };
  const tick = (text: string, k: 'invertY' | 'shake') => { const l = document.createElement('label'), i = document.createElement('input'); l.className = 'check'; i.type = 'checkbox'; i.checked = settings[k]; i.onchange = () => { settings[k] = i.checked; save('settings', settings); onChange(); }; l.append(i, text); return l; };
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Tune the movement'; b.onclick = more;
  const c = document.createElement('button'); c.type = 'button'; c.id = 'controlsBtn'; c.textContent = 'Change the controls'; c.onclick = controls;
  const g = document.createElement('button'), named = () => { g.textContent = `Graphics: ${(CHOICES.find(([k]) => k === settings.quality) ?? CHOICES[0])[1]}`; }; g.type = 'button'; g.id = 'graphicsBtn'; named();
  g.onclick = () => { settings.quality = CHOICES[(CHOICES.findIndex(([k]) => k === settings.quality) + 1) % CHOICES.length][0]; save('settings', settings); named(); graphics(); };
  const ran = document.createElement('p'); ran.id = 'ran';
  root.replaceChildren(c, g, ran, row('Music', 'music', 0, 1, 0.05), row('Sound effects', 'volume', 0, 1, 0.05), row('Look sensitivity', 'sensitivity', 0.2, 3, 0.05), row('Camera follow', 'follow', 0, 1, 0.05), row('Camera distance', 'distance', 4, 14, 0.1), tick('Invert vertical look', 'invertY'), tick('Camera shake', 'shake'), b);
}

/** Every action and what works it. Press one to change it. */
export function buildControls(root: HTMLElement, input: Input, onChange: () => void) {
  let at: { kind: Kind; a: Action; old: string | null } | null = null, note: { kind: Kind; a: Action; say: string } | null = null;
  const E = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const key = (kind: Kind, a: string, code: string) => `${kind}:${a}:${code}`;
  const keep = (b: Binds, focus: string) => { save('binds', b); onChange(); draw(focus); };
  const listen = (kind: Kind, a: Action, old: string | null) => {
    input.unlisten(); at = { kind, a, old }; note = null;
    input.listen(kind, (code) => {
      at = null; if (code === null || !root.isConnected) return draw(key(kind, a, old ?? '+'));
      const r = rebind(input.binds, kind, a, old, code); note = { kind, a, say: r.say };
      if (r.ok) keep(input.binds, key(kind, a, code)); else { listenAgain(kind, a, old, r.say); }
    });
    draw(key(kind, a, old ?? '+'));
  };
  const listenAgain = (kind: Kind, a: Action, old: string | null, say: string) => { listen(kind, a, old); note = { kind, a, say }; draw(key(kind, a, old ?? '+')); };
  function draw(focus = '') {
    const part = (kind: Kind, title: string) => [E('h3', {}, title), ...ACTIONS[kind].map(([a, name]) => {
      const list = input.binds[kind][a], row = E('div', { className: 'bind' }, E('b', {}, name)), chips = E('div', { className: 'chips' });
      const chip = (code: string | null) => {
        const on = at?.kind === kind && at.a === a && at.old === code, b = E('button', { type: 'button', className: on ? 'chip on' : 'chip' }, on ? (kind === 'pad' ? 'Press a button' : 'Press a key') : code ? label(kind, code) : '+');
        b.dataset.k = key(kind, a, code ?? '+'); b.ariaLabel = `${name}: ${on ? 'press a new one' : code ? `${label(kind, code)}, change` : 'add another'}`; b.onclick = () => listen(kind, a, code); return b;
      };
      for (const c of list) chips.append(chip(c)); if (list.length < 5) chips.append(chip(null));
      if (at?.kind === kind && at.a === a) {
        const { old } = at, stop = E('button', { type: 'button', className: 'quiet' }, 'Cancel'); stop.dataset.listen = ''; stop.onclick = () => input.unlisten();
        if (old && list.length > 1) { const cut = E('button', { type: 'button', className: 'quiet' }, 'Remove'); cut.dataset.listen = ''; cut.onclick = () => { input.unlisten(); unbind(input.binds, kind, a, old); keep(input.binds, key(kind, a, list[0])); }; chips.append(cut); }
        chips.append(stop);
      }
      row.append(chips); if (note?.kind === kind && note.a === a && note.say) row.append(E('small', { role: 'status' }, note.say)); return row;
    })];
    const reset = E('button', { type: 'button' }, 'Reset all controls'); reset.dataset.k = 'reset'; reset.onclick = () => { note = null; input.binds = stock(); keep(input.binds, 'reset'); };
    root.replaceChildren(E('p', {}, 'Press one to change it, or + to add another. Signs show the first. Esc always pauses.'), ...part('keys', 'Keyboard and mouse'), ...part('pad', 'Gamepad'), reset);
    if (focus) root.querySelector<HTMLElement>(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }
  draw();
}

/** Live sliders for every feel constant. Edits the tuning object in place, so changes apply next tick. */
export function buildPanel(root: HTMLElement, tuning: Tuning, settings: Settings, onChange: () => void, onClose: () => void) {
  const h = (tag: string, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
    const e = document.createElement(tag);
    Object.assign(e, props);
    e.append(...kids);
    return e;
  };
  const refreshers: (() => void)[] = [];
  const refresh = () => refreshers.forEach((f) => f());
  const changed = () => { save('tuning', tuning); save('settings', settings); onChange(); refresh(); };

  const range = (label: string, id: string, hint: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, base: number) => {
    const out = h('output'), input = h('input', { type: 'range', id, min, max, step }) as HTMLInputElement;
    const l = h('label', { title: hint }, label, out, input);
    input.oninput = () => { set(+input.value); changed(); };
    refreshers.push(() => {
      const v = get();
      input.value = String(v);
      out.textContent = String(+v.toFixed(2));
      l.classList.toggle('changed', Math.abs(v - base) > 1e-6);
    });
    return l;
  };
  const check = (label: string, id: string, k: 'telemetry' | 'arcs' | 'invertY' | 'shake') => {
    const input = h('input', { type: 'checkbox', id }) as HTMLInputElement;
    input.onchange = () => { settings[k] = input.checked; changed(); };
    refreshers.push(() => { input.checked = settings[k]; });
    return h('label', { className: 'check' }, input, label);
  };
  const choices = <V>(items: [string, V][], is: (v: V) => boolean, pick: (v: V) => void) => {
    const row = h('div', { className: 'row' });
    for (const [name, v] of items) {
      const b = h('button', { type: 'button', textContent: name });
      b.onclick = () => { pick(v); changed(); };
      refreshers.push(() => b.setAttribute('aria-pressed', String(is(v))));
      row.append(b);
    }
    return row;
  };

  const copy = h('button', { type: 'button', textContent: 'Copy values' });
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(tuning, null, 2)); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Copy was blocked'; }
    setTimeout(() => (copy.textContent = 'Copy values'), 1500);
  };
  const close = h('button', { type: 'button', textContent: 'Close' });
  close.onclick = onClose;

  root.append(
    h('header', {}, h('h2', { textContent: 'Tuning' }), close),
    h('p', { textContent: 'Changes apply immediately. Try “Assists off” to feel what the hidden help is doing.' }),
    choices(Object.entries(PRESETS), (p) => {
      const t = { ...DEFAULTS, ...p };
      return (Object.keys(DEFAULTS) as (keyof Tuning)[]).every((k) => t[k] === tuning[k]);
    }, (p) => Object.assign(tuning, DEFAULTS, p)),
    h('p', { textContent: 'Playback speed' }),
    choices([['100%', 1], ['50%', 0.5], ['25%', 0.25], ['10%', 0.1]], (v) => settings.timeScale === v, (v) => { settings.timeScale = v; }),
    check('Show telemetry', 'sTelemetry', 'telemetry'),
    check('Draw the path of each jump', 'sArcs', 'arcs'),
    h('details', {}, h('summary', { textContent: 'Camera and sound' }),
      range('Look sensitivity', 'sSens', '', 0.2, 3, 0.05, () => settings.sensitivity, (v) => { settings.sensitivity = v; }, 1),
      range('Follow strength', 'sFollow', 'How much the camera drifts behind you', 0, 1, 0.05, () => settings.follow, (v) => { settings.follow = v; }, 0.6),
      range('Distance', 'sDist', 'Metres', 4, 14, 0.1, () => settings.distance, (v) => { settings.distance = v; }, 8.2),
      range('Sound effects', 'sVol', '', 0, 1, 0.05, () => settings.volume, (v) => { settings.volume = v; }, 0.5),
      range('Music', 'sMusic', '', 0, 1, 0.05, () => settings.music, (v) => { settings.music = v; }, 0.5),
      check('Invert vertical look', 'sInvert', 'invertY'),
      check('Camera shake', 'sShake', 'shake')),
    ...GROUPS.map((g, i) => h('details', { open: i === 1 }, h('summary', { textContent: g.name }),
      ...g.items.map(([k, label, min, max, step, hint]) =>
        range(label, `t-${k}`, hint, min, max, step, () => tuning[k], (v) => { tuning[k] = v; }, DEFAULTS[k])))),
    h('div', { className: 'row' }, copy),
  );
  refresh();
}
