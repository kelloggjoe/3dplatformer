import { Vector3 } from 'three';
import { AGAIN, type Folk, type Line, MEETINGS, PACE, type Stranger, type Talk } from './antlers';
import { BUSY, DONE, HELLO, JINGLE, RIDDLES } from './heffer';
import type { Body } from './collision';
import { Game, TICK } from './game';
import type { Level } from './level';
import { IDLE, type GameEvent, type Intent } from './player';
import type { Tuning } from './tuning';
import { BONUS } from './found';
import type { Dock } from './hubs/dropship';

/** Anything drawn that isn't part of the solid world. The view knows how to build each `kind`. */
export interface Prop {
  kind: string;
  pos: Vector3; prev: Vector3;
  yaw: number; prevYaw: number;
  size: number;
  on: boolean;
  /** 0..1 or so, whatever the kind makes of it: glow, squash, how open something is. */
  a: number;
  b: number;
  c: number;
  /** For things strung out along a line. */
  path?: Vector3[];
  /** What a character is up to. */
  pose?: string;
}

export interface Hat {
  id: string; name: string;
  /** Shown in the list before you find it. */
  hint: string;
  /** For the notes, and for anyone who gives up. */
  solve: string;
  pos: Vector3;
  secret?: boolean;
  needs?: 'boots' | 'poncho';
  /** Hidden hats appear once something has been done. */
  shown: boolean;
  /** Where to stand to begin. */
  at: Vector3;
  prop: Prop;
  /** Under glass until it's earned, whichever way you got to it. */
  jar?: Prop;
}

/** A secret on top of the seven: found ones are sewn onto the cowboy hat. */
export interface Patch { name: string; pos: Vector3; solve: string; prop: Prop }

/** A post to ground pound. */
export interface Stake { pos: Vector3; down: boolean; prop: Prop; hit?: (a: Adventure) => void; reach?: number }

export interface Boss {
  /** Winding up or coming at you: the camera should have it in view. */
  alert?: boolean;
  /** Always on the move: let the camera rest between glances. */
  roams?: boolean;
  /** Big enough, and high enough, that the view should tip up to fit them in. */
  tall?: boolean;
  name: string;
  hp: number;
  readonly max: number;
  start: Vector3; facing: number;
  /** One line on how to win, for the pause menu. */
  tip: string;
  /** Where the camera should help you look. */
  focus: Vector3;
  reset(a: Adventure): void;
  update(a: Adventure): void;
  /** Camera moves for its entrance: from, to, looking at, seconds. */
  intro(): { from: Vector3; to: Vector3; look: Vector3; hold: number }[];
  /** And for its exit, if there's something to see. */
  outro?(): { from: Vector3; to: Vector3; look: Vector3; hold: number }[];
  /** Put the arena back to how it looks when nobody is fighting. */
  rest(a: Adventure): void;
  /** How low counts as fallen, where the fight doesn't stay in one place. */
  depth?(): number;
  /** Somewhere sound to stand after a fall. */
  safe(a: Adventure): Vector3;
}

export interface HubLevel extends Level {
  index: number;
  name: string;
  hats: Hat[];
  props: Prop[];
  stakes: Stake[];
  patch: Patch;
  stranger: Stranger;
  /** Alex Heffer, by the way in. */
  guide: Folk;
  scripts: ((a: Adventure) => void)[];
  boss: Boss;
  arena: { pos: Vector3; radius: number; name: string; zoom: number };
  /** Closes the ring during a fight. */
  fence: Body;
  gate: { pos: Vector3; look: Vector3 };
  gear: { kind: 'boots' | 'poncho' | 'star'; name: string; how: string; prop: Prop };
  rematch: Stake;
  /** Opens the way out, and says when you've taken it. */
  exit: { open: (a: Adventure, on: boolean) => void; gone: (a: Adventure) => boolean; how: string };
  /** Camera positions for the arrival flyover: from, looking at. */
  tour: [Vector3, Vector3][];
  /** Where the ride to and from the ship comes down. */
  dock?: Dock;
}

export interface Progress { hats: string[]; bosses: boolean[]; patches: boolean[]; hub: number; time: number; falls: number; done: boolean;
  /** Per hub: which meeting with Antlers Pearson that was, or 0. The first three each come with a patch for the poncho. */
  met: number[];
  /** Hubs where Alex Heffer has said hello. */
  greeted: boolean[];
  /** Which hubs' opening films have been shown. */
  seen: boolean[];
  /** The ride to the ship has turned up, and which hub it last took you from. */
  ship?: boolean; from?: number }
export const fresh = (): Progress => ({ hats: [], bosses: [false, false, false], patches: [false, false, false, false], hub: 0, time: 0, falls: 0, done: false, met: [0, 0, 0, 0], greeted: [false, false, false, false], seen: [false, false, false, false] });
export const NEEDED = 5;
/** While `free` is on, every hub is open from the start, with whatever gear it expects you to have. A boss still wants to see five hats. */
export const rules = { free: true };
export const HEARTS = 3;

/** A hub in play: hats, stakes, the boss, and the way to the next one. */
export class Adventure extends Game {
  hearts = HEARTS;
  mode: 'explore' | 'fight' | 'won' | 'gone' = 'explore';
  /** Countdown for the challenge in progress, if any. */
  clock: { left: number; total: number; stays?: boolean } | null = null;
  /** How much the camera should look straight down, for falling into things. */
  peer = 0;
  /** Something the camera should drift round to face. */
  gaze: Vector3 | null = null;
  /** A fixed angle to watch from, straight through whatever is in the way. */
  stage: { yaw: number; pitch: number; dist: number; x?: number; fov?: number } | null = null;
  /** Seen from the side, moving only left and right: the stick can't push you off the line. */
  flat = false;
  /** Straight into the fight, without the boss's entrance. */
  quick = false;
  /** Nothing is on that shouldn't be interrupted: no film, no fanfare. */
  quiet = true;
  /** Aboard, and gone. */
  away = false;
  /** 0 shut, 1 open. */
  door = 0;
  open = false;
  /** The gate is unlocked, but waiting for the camera to get there. */
  held = false;
  /** How many hats are lit over the gate, while they are being lit one at a time. */
  lamps = -1;
  /** Seconds since the fight, or this attempt at it, began. */
  fightTime = 0;
  losses = 0;
  /** What happened this tick, for scripts. */
  now: GameEvent[] = [];
  /** Somebody has your ear. You stand and listen; jump or dive hurries them along. */
  talk: Talk | null = null;
  private mark = 0;
  /** Which way the player is heading, and how fast that is turning. */
  private course0 = 0;
  private bend = 0;
  private since = 0;
  private hurtT = 0;
  /** In the air because something hit you: falling off now is part of the same mistake. */
  private flung = false;
  private left = false;

  constructor(public hub: HubLevel, tuning: Tuning, public progress: Progress) {
    super(hub, tuning);
    this.player.gear = { boots: progress.bosses[0] || (rules.free && hub.index > 0) || hub.index === BONUS, poncho: progress.bosses[1] || (rules.free && hub.index > 1) || hub.index === BONUS };
    this.open = this.found >= NEEDED;
    this.door = this.open ? 1 : 0;
    hub.fence.off = true;
    hub.gear.prop.on = false;
    hub.rematch.prop.on = this.beaten;
    hub.exit.open(this, this.beaten);
    hub.boss.rest(this);
  }

  get beaten() { return this.progress.bosses[this.hub.index]; }
  get found() { return this.hub.hats.filter((h) => this.has(h)).length; }
  has(h: Hat) { return this.progress.hats.includes(h.id); }
  /** Where the player will be in `t` seconds if they carry on as they are, bend and all. */
  ahead(t: number, out: Vector3) {
    const { pos, vel } = this.p, v = Math.hypot(vel.x, vel.z), a = this.course0 + (this.bend * t) / 2, k = (this.bend * t) / 2, l = v * t * (Math.abs(k) > 0.01 ? Math.sin(k) / k : 1);
    return out.set(pos.x + Math.sin(a) * l, pos.y, pos.z + Math.cos(a) * l);
  }
  get p() { return this.player; }
  /** Briefly untouchable after being hurt. */
  get safe() { return this.hurtT > 0; }

  say(type: GameEvent['type'], pos = this.p.pos, power = 1, label?: string) { this.events.push({ type, pos: pos.clone(), power, label }); }

  protected before() {
    this.mark = this.events.length;
    this.hurtT = Math.max(0, this.hurtT - TICK);
    for (const q of this.hub.props) { q.prev.copy(q.pos); q.prevYaw = q.yaw; }
    if (this.open && !this.held && this.door < 1) this.door = Math.min(1, this.door + TICK / 2.4);
    this.progress.time += TICK;
  }

  protected after() {
    this.now = this.events.slice(this.mark);
    const p = this.p, hub = this.hub;
    if (this.hurtT < 1.5 && (p.grounded || p.rail || p.hook || p.state === 'wallrun')) this.flung = false;
    const way = Math.atan2(p.vel.x, p.vel.z), d = Math.atan2(Math.sin(way - this.course0), Math.cos(way - this.course0)) / TICK;
    this.course0 = way;
    this.bend += ((Math.hypot(p.vel.x, p.vel.z) > 2 && Math.abs(d) < 6 ? d : 0) - this.bend) * 0.06;
    for (const s of hub.stakes) {
      if (s.down || !s.prop.on || !this.now.some((e) => e.type === 'poundLand') || Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) > (s.reach ?? 1.7) || Math.abs(p.pos.y - s.pos.y) > 0.8) continue;
      s.down = true;
      this.say('bell', s.pos);
      s.hit?.(this);
    }
    for (const s of hub.stakes) s.prop.a += ((s.down ? 1 : 0) - s.prop.a) * 0.15;
    for (const f of hub.scripts) f(this);
    this.collect();
    this.sew();
    this.chat();
    if (this.clock && (this.clock.left -= TICK) <= 0) this.clock = null;
    this.battle();
    this.reward();
  }

  private collect() {
    const p = this.p;
    for (const h of this.hub.hats) {
      const had = this.has(h);
      h.prop.on = h.shown;
      h.prop.a = had ? 1 : 0;
      h.prop.pos.copy(h.pos);
      h.prop.yaw += TICK * 1.8;
      if (h.jar) {
        const j = h.jar; j.pos.copy(h.pos); j.on = h.shown && !(had && j.a > 0.99); j.b = Math.max(0, j.b - TICK * 2);
        if (had || j.c >= j.size) j.a = Math.min(1, j.a + TICK * 2.2);
        else { if (!j.b && h.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.8)) < 1.8) { j.b = 1; this.say('tick', h.pos, 2); } continue; }
      }
      if (had || !h.shown || h.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.8)) > 1.45) continue;
      this.progress.hats.push(h.id); h.prop.on = false;
      this.say('hat', h.pos, this.found, h.name);
      if (!this.open && this.found >= NEEDED) { this.open = true; this.say('open', this.hub.gate.pos); }
    }
  }

  private sew() {
    const q = this.hub.patch, i = this.hub.index;
    q.prop.on = !this.progress.patches[i];
    q.prop.yaw += TICK * 1.4;
    if (!q.prop.on || q.pos.distanceTo(tmp.copy(this.p.pos).setY(this.p.pos.y + 0.8)) > 1.4) return;
    this.progress.patches[i] = true;
    this.say('patch', q.pos, i, q.name);
  }

  /** Whoever is in earshot. While somebody is talking, everybody else gets on with what they were doing. */
  private chat() {
    const { stranger, guide } = this.hub, p = this.p, k = this.talk;
    const act = (f: Folk, m: string) => { if (f.prop.pose !== m) { f.prop.pose = m; f.prop.a = 0; } };
    const face = (f: Folk, to: number, by: number) => { f.prop.yaw += Math.atan2(Math.sin(to - f.prop.yaw), Math.cos(to - f.prop.yaw)) * by; };
    for (const f of [stranger, guide]) {
      f.prop.a += TICK;
      const d = Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z), dy = Math.abs(p.pos.y - f.pos.y), sly = f === stranger;
      if (k?.who === f) {
        const l = k.lines[k.i], step = (t: number) => Math.floor((t * PACE) / 4), was = k.t; k.t += TICK;
        act(f, l.mood);
        if (step(k.t) !== step(was) && k.t * PACE < l.text.length && /\w/.test(l.text[Math.floor(k.t * PACE)])) this.say(sly ? 'mumble' : 'moo', f.pos, l.mood === 'startle' ? 2 : 1);
        if (l.mood === 'drop' && was < 0.1 && k.t >= 0.1) this.say('jingle', f.pos, 1.6);
        if (l.mood === 'give' && k.t > 1.5) this.pin();
        const to = Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z), off = Math.atan2(Math.sin(to + Math.PI - p.facing), Math.cos(to + Math.PI - p.facing));
        face(f, to, 0.09); if (p.speed < 0.5) p.facing += off * 0.1;
        continue;
      }
      if (d > f.near + (sly ? 4 : 1.6)) f.met = false;
      if (sly && f.met) { act(f, 'shifty'); continue; }
      face(f, f.yaw, 0.05); act(f, sly ? 'jingle' : 'chew');
      // The only clue there is: you can hear him from round the corner.
      if (sly && d < 34 && dy < 9 && Math.floor(f.prop.a / 0.42) !== Math.floor((f.prop.a - TICK) / 0.42) && f.prop.a % 5 < 3.4) this.say('jingle', f.pos, (1 - d / 34) ** 1.5);
      if (k || f.met || d > f.near || dy > 1.2 || !p.grounded || this.mode !== 'explore' || this.clock) continue;
      // Running past isn't stopping to chat.
      if (!sly && p.speed > 3) continue;
      f.met = true;
      if (sly) this.meet(); else this.riddle();
      this.say('talk', f.pos);
      return;
    }
  }
  private meet() {
    const s = this.hub.stranger, { met } = this.progress, i = this.hub.index, first = !met[i], meeting = i === BONUS ? 4 : met[i] || Math.max(...met.slice(0, BONUS)) + 1; s.prop.c = meeting; s.prop.b = first ? 0 : 1;
    this.talk = { who: s, lines: first ? MEETINGS[meeting - 1] : [AGAIN[meeting - 1]], i: 0, t: 0, meeting, gift: first };
  }
  /** The patch changes hands, once. Only then does it count as having met. */
  private pin() { const k = this.talk; if (k?.gift) { k.gift = false; this.progress.met[this.hub.index] = k.meeting; this.say('pinned', this.p.pos, k.meeting); } }
  private asked = -1;
  /** One riddle a visit, going round whatever is still out there. Things you can't get to yet come last. */
  private riddle() {
    const { guide, hats, index } = this.hub, { met, greeted } = this.progress, able = (h: Hat) => !h.needs || this.p.gear[h.needs];
    if (this.asked < 0) this.asked = Math.floor(this.progress.time);
    const left = hats.filter((h) => !this.has(h)), pick = left.filter(able).length ? left.filter(able) : left, h = pick[this.asked++ % Math.max(1, pick.length)];
    const say: Line[] = h ? [{ mood: 'muse', text: RIDDLES[h.id] }] : met[index] ? DONE : [{ mood: 'muse', text: JINGLE }];
    const busy = BUSY[index];
    this.talk = { who: guide, lines: greeted[index] ? (busy ? [busy, ...say] : say) : [...HELLO[index], ...say], i: 0, t: 0, meeting: 0, gift: false };
    greeted[index] = true;
  }
  /** Finish the line, or go on to the next. */
  next() {
    const k = this.talk; if (!k || k.t < 0.18) return;
    if (k.t * PACE < k.lines[k.i].text.length) { k.t = k.lines[k.i].text.length / PACE; return; }
    if (k.lines[k.i].mood === 'give') this.pin();
    k.i++; k.t = 0;
    if (k.i >= k.lines.length) { this.talk = null; if (k.gift) this.progress.met[this.hub.index] = k.meeting; }
  }

  /** So many of the things that lift a hat's glass are done. Lights round the foot of it keep count. */
  earn(h: Hat, n: number) {
    const j = h.jar!; if (j.c >= j.size || n === j.c) return;
    if (n > j.c) this.say('star', this.p.pos, Math.min(n, 5));
    j.c = Math.min(n, j.size); if (j.c >= j.size) this.say('open', h.pos, 0);
  }

  reveal(h: Hat) { if (!h.shown) { h.shown = true; this.say('reveal', h.pos); } }

  // ───────────────────────────── Boss ─────────────────────────────

  private battle() {
    const { hub, p } = this, { boss, arena } = hub;
    const inside = Math.hypot(p.pos.x - arena.pos.x, p.pos.z - arena.pos.z) < arena.radius && Math.abs(p.pos.y - arena.pos.y) < 12;
    if (this.mode === 'explore') {
      if (this.beaten) {
        if (this.p.gear[hub.gear.kind as 'boots'] !== false && hub.exit.gone(this)) this.leave();
      } else if (inside && this.open && p.grounded) this.begin();
      return;
    }
    if (this.mode === 'fight') {
      this.fightTime += TICK;
      boss.update(this);
      return;
    }
  }

  /** Whatever the boss left behind stays there until you pick it up, even if you wander off first. */
  private reward() {
    const { hub, p } = this, g = hub.gear.prop;
    // A moment to see it land before it's yours.
    this.since += TICK;
    if (!g.on || this.since < 0.8 || (this.mode !== 'won' && this.mode !== 'explore')) return;
    g.yaw += TICK * 2;
    if (g.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.8)) >= 1.6) return;
    g.on = false;
    if (hub.gear.kind !== 'star') p.gear[hub.gear.kind] = true;
    this.say('gear', g.pos, 1, hub.gear.name);
    this.mode = 'won';
    hub.exit.open(this, true);
    hub.rematch.prop.on = true;
    hub.rematch.down = false;
    this.mode = 'explore';
  }

  /** Close the ring and start. Also used to go again. */
  begin(quick = false) {
    const { boss, fence, exit, gear } = this.hub;
    this.quick = quick;
    gear.prop.on = false;
    this.mode = 'fight';
    this.hearts = HEARTS;
    this.fightTime = 0;
    this.hurtT = 0;
    this.flung = false;
    fence.off = false;
    exit.open(this, false);
    this.hub.rematch.prop.on = false;
    boss.hp = boss.max;
    boss.reset(this);
    this.say('begin', boss.focus, 1, boss.name);
  }

  /** Called by the boss as it goes down. */
  win() {
    const { fence, gear, index } = this.hub, again = this.beaten;
    this.mode = 'won';
    fence.off = true;
    this.progress.bosses[index] = true;
    this.progress.hub = Math.max(this.progress.hub, Math.min(2, index + 1));
    gear.prop.on = true;
    this.since = 0;
    gear.prop.pos.copy(this.hub.arena.pos).y += 1;
    gear.prop.prev.copy(gear.prop.pos);
    this.say('win', this.hub.boss.focus, again ? 0 : 1, this.hub.boss.name);
  }

  private leave() {
    if (this.left) return;
    this.left = true;
    this.mode = 'gone';
    if (this.hub.index === 2) this.progress.done = true;
    this.say('leave');
  }

  /** Lose a heart and get thrown clear of `from`. False if it couldn't touch us. */
  hurt(from: Vector3, push = 11, up = 9): boolean {
    if (this.mode !== 'fight' || this.hurtT > 0) return false;
    this.hurtT = 1.7;
    this.flung = true;
    this.hearts--;
    this.say('hurt', this.p.pos, this.hearts);
    if (this.hearts <= 0) { this.lose(); return true; }
    const dx = this.p.pos.x - from.x, dz = this.p.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    this.p.knock((dx / d) * push, (dz / d) * push, up);
    return true;
  }

  private lose() {
    this.losses++;
    this.retry();
  }

  /** The same fight from the top, at once. */
  retry() {
    const { boss } = this.hub;
    this.say('lose', this.p.pos, 1, boss.name);
    this.p.spawn(boss.start, boss.facing);
    this.begin(true);
  }

  /** Touched something hot that isn't a beam. */
  zap() {
    if (this.shield > 0) return;
    this.say('zap');
    this.burned();
  }

  protected burned() {
    if (this.mode === 'fight') { this.shield = 0.8; this.hurt(tmp.copy(this.p.pos).addScaledVector(this.p.vel, 0.05), 7, 8); } else this.respawn();
  }

  respawn() {
    if (this.mode === 'gone') return;
    this.progress.falls++;
    // Most countdowns end with a fall; races carry on without you.
    if (!this.clock?.stays) this.clock = null;
    if (this.mode !== 'fight') return super.respawn();
    const { boss } = this.hub, at = boss.safe(this);
    this.falls++;
    if (!this.flung) { this.hearts--; this.say('hurt', this.p.pos, this.hearts); }
    this.flung = false;
    if (this.hearts <= 0) return this.lose();
    this.p.spawn(at, Math.atan2(boss.focus.x - at.x, boss.focus.z - at.z));
    this.hurtT = 2;
    this.events.push({ type: 'respawn', pos: at.clone(), power: 1 });
  }

  protected killY() { return this.mode === 'fight' ? this.hub.boss.depth?.() ?? this.hub.arena.pos.y - 9 : this.level.killY; }

  /** While the camera is elsewhere: doors and props carry on, the player waits. */
  idle(dt: number) { for (this.owed += dt; this.owed >= TICK; this.owed -= TICK) { this.before(); this.now = []; for (const f of this.hub.scripts) f(this); for (const m of this.hub.movers) if (m.look === 'door') m.body.advance(this.time); } }
  private owed = 0;

  /** Back to the front door. */
  home() {
    this.talk = null;
    this.mode = 'explore';
    this.hub.fence.off = true;
    this.clock = null;
    this.hub.boss.rest(this);
    this.hub.exit.open(this, this.beaten);
    this.hub.rematch.prop.on = this.beaten;
    this.hub.rematch.down = false;
    this.p.spawn(this.hub.spawn, this.hub.spawnFacing);
    this.events.push({ type: 'respawn', pos: this.p.pos.clone(), power: 0 });
  }

  step(intent: Intent) {
    if (this.talk) { if (intent.jump || intent.dive || intent.lasso) this.next(); intent = IDLE; }
    if (this.mode === 'gone') {
      if (this.p.state === 'run') return;
      // Drift away on the wind.
      if (this.p.state === 'glide') return super.step({ ...IDLE, z: -1, jumpHeld: true });
    }
    if (this.flat) { const m = Math.hypot(intent.x, intent.z); intent = { ...intent, x: Math.abs(intent.x) > m * 0.3 ? Math.sign(intent.x) * m : 0, z: 0 }; }
    super.step(intent);
  }
}
const tmp = new Vector3();
