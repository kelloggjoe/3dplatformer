import { HUB_NAMES } from './story';

const NS = 'http://www.w3.org/2000/svg', el = (t: string, cls = '', text = '') => { const e = document.createElement(t); e.className = cls; e.textContent = text; return e; };
let timers: number[] = [], shown: HTMLElement | null = null;

/** Takes the name down, at once or with a fade. */
export function depart(now = true) {
  timers.forEach(clearTimeout); timers = [];
  const e = shown; if (!e) return;
  if (now) { e.remove(); shown = null; } else { e.classList.add('out'); timers.push(window.setTimeout(() => depart(), 520)); }
}

/** Every hub says its own name: a brand on the Frontier, the departures board at Sunport, neon on the Strip, and stencilled on the hull of the ship. */
export function arrive(hub: number, hold: number, click: (n: number) => void = () => {}) {
  depart();
  const root = shown = el('div', `h${hub}`), name = HUB_NAMES[hub], calm = matchMedia('(prefers-reduced-motion: reduce)').matches; root.id = 'arrive'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', name);
  const [small, big] = name.startsWith('The ') ? ['The', name.slice(4)] : ['', name]; let n = 0;
  const letters = (to: HTMLElement, text: string, each: (e: HTMLElement, i: number, c: string) => void) => [...text].map((c) => { if (c === ' ') { to.append(' '); return null!; } const e = el('span', '', c); e.setAttribute('aria-hidden', 'true'); each(e, n++, c); to.append(e); return e; }).filter(Boolean);
  if (hub === 1) {
    // Each flap goes round a few times before it finds its letter, left to right.
    const reel = 'ACDEHLNORSTU';
    letters(root, big, (e, i, c) => {
      if (/o/i.test(c)) e.classList.add('wide');
      const turns = calm ? 0 : 5 + i * 3; e.textContent = turns ? reel[(i * 5) % 12] : c; if (!turns) e.className += ' done';
      for (let k = 1; k <= turns; k++) timers.push(window.setTimeout(() => { e.textContent = k === turns ? c : reel[(i * 5 + k * 7) % 12]; e.classList.remove('flip'); void e.offsetWidth; e.classList.add('flip'); if (k === turns) e.classList.add('done'); if (k === turns || !(k % 4)) click(k === turns ? 1 : 0); }, 380 + k * 78));
    });
    // Settled, but never quite still: now and then a flap slips and finds its place again.
    const cells = [...root.children] as HTMLElement[], last = 380 + (5 + (cells.length - 1) * 3) * 78; if (!calm) for (let j = 0; j < 8; j++) { const i = (j * 5 + 2) % cells.length, c = big.replace(/ /g, '')[i]; for (let k = 0; k < 3; k++) timers.push(window.setTimeout(() => { cells[i].textContent = k === 2 ? c : reel[(i + j * 3 + k * 5) % 12]; cells[i].classList.remove('flip'); void cells[i].offsetWidth; cells[i].classList.add('flip'); }, last + 520 + j * 640 + k * 90)); }
  } else if (hub === 3) {
    // Sprayed through a stencil between two hazard bars, one letter at a time.
    const bar = (c: string) => root.append(el('i', c)), row = el('div'); bar('top'); root.append(row); bar('low');
    letters(row, big, (e, i) => { e.style.setProperty('--i', String(i)); if (!calm) timers.push(window.setTimeout(() => click(i % 3 ? 0 : 1), 420 + i * 62)); });
  } else {
    const top = el('small'), main = el('div'); root.append(top, main);
    const set = (e: HTMLElement, i: number) => { e.style.setProperty('--i', String(i)); e.style.setProperty('--d', `${((i * 7) % 11) * 0.085}s`); };
    letters(top, small, set); const l = letters(main, big, set);
    if (hub === 0) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 640 50'); p.setAttribute('pathLength', '1'); p.setAttribute('d', 'M6 22C120 44 200 4 300 24c26 5 44 20 26 24s-34-22-6-28c80-18 190 22 314-2'); s.append(p); root.append(s); } else {
      l[l.length - 3].classList.add('sick');
      // Bulbs chasing round the edge.
      const N = 44, W = 14, H = 8; for (let i = 0; i < N; i++) { const b = el('i'), q = i; const [x, y] = q < W ? [q / W, 0] : q < W + H ? [1, (q - W) / H] : q < 2 * W + H ? [1 - (q - W - H) / W, 1] : [0, 1 - (q - 2 * W - H) / H]; b.style.left = `${x * 100}%`; b.style.top = `${y * 100}%`; b.style.setProperty('--k', String(i % 3)); root.append(b); }
    }
  }
  document.getElementById('story')!.append(root); timers.push(window.setTimeout(() => depart(false), hold * 1000));
}
