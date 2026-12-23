import { CapsuleGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import './ui/style.css';
import { Sound } from './audio';
import { Input } from './input';
import { Game, GHOST_EVERY, TICK } from './sim/game';
import ghosts from './sim/ghosts.json';
import { buildLevel } from './sim/level';
import type { GameEvent } from './sim/player';
import { DEFAULTS, type Tuning } from './sim/tuning';
import { buildPanel, load, save, SETTINGS, type Settings } from './ui/panel';
import { OrbitCamera } from './view/camera';
import { Character } from './view/character';
import { Effects, SceneView } from './view/scene';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');

const tuning: Tuning = { ...DEFAULTS, ...load<Partial<Tuning>>('tuning', {}) };
const settings: Settings = { ...SETTINGS, ...load<Partial<Settings>>('settings', {}), timeScale: 1 };
interface Best { time: number; splits: number[]; track: number[] }

const game = new Game(buildLevel(), tuning);
const courses = game.level.courses;
const key = (i: number) => (i ? `best-${courses[i].id}` : 'best');
const bests = courses.map((_, i) => load<Best | null>(key(i), null));
/** Until you've set a time, a recorded clean run sets the pace. Stored as steps in centimetres. */
const pace = courses.map((c): Best | null => {
  const g = (ghosts as Record<string, Best>)[c.id];
  if (!g) return null;
  const sum = [0, 0, 0, 0];
  return { ...g, track: g.track.map((d, i) => (sum[i % 4] += d) / 100) };
});
const rival = () => bests[game.course] ?? pace[game.course];
const MEDALS = ['Gold', 'Silver', 'Bronze'];
const medal = (i: number, t: number) => MEDALS[courses[i].medals!.findIndex((m) => t <= m)] ?? '';
const view = new SceneView(canvas, game.level);
const fx = new Effects(view.scene);
const hero = new Character();
view.scene.add(hero.root);
const camera = new OrbitCamera();
const input = new Input(canvas);
const sound = new Sound();
document.fonts?.load('700 40px "Barlow Condensed"').catch(() => {}).finally(() => view.addSigns());

// The best run, replayed alongside you.
const ghost = new Group();
{
  const m = new MeshBasicMaterial({ color: 0x17323d, transparent: true, opacity: 0.3, depthWrite: false });
  const b = new Mesh(new CapsuleGeometry(0.27, 0.6, 6, 16), m), h = new Mesh(new SphereGeometry(0.29, 16, 12), m);
  b.position.y = 0.6; h.position.y = 1.25;
  ghost.add(b, h);
  ghost.visible = false;
  view.world.add(ghost);
}

// ───────────────────────────── Menu, pause and pointer lock ─────────────────────────────

$('hud').hidden = true;
let playing = false, everPlayed = false, wantLock = false;
const panel = $('panel'), menu = $('menu');

function setPlaying(on: boolean) {
  playing = on;
  input.enabled = on;
  input.clear();
  menu.hidden = on;
  $('hud').hidden = !on;
  if (on) {
    everPlayed = true;
    sound.unlock();
    if (panel.hidden) lock();
    (document.activeElement as HTMLElement)?.blur();
  } else {
    unlock();
    $('menuTitle').textContent = everPlayed ? 'Paused' : 'Movement gym';
    $('play').textContent = everPlayed ? 'Resume' : 'Play';
    $('play').focus({ preventScroll: true });
  }
  showBest();
}
function showBest() {
  $('gymBtn').hidden = game.course === 0;
  $('courses').replaceChildren(...courses.map((c, i) => {
    const b = document.createElement('button'), add = (tag: string, text: string, cls = '') => { const s = document.createElement(tag); s.textContent = text; s.className = cls; b.append(s); };
    b.type = 'button';
    const t = bests[i]?.time, m = t ? medal(i, t) : '';
    add('b', c.name);
    add('span', t ? `${m ? m + ' ' : ''}${t.toFixed(2)} s` : `Gold ${c.medals![0]} s`, m ? `medal ${m.toLowerCase()}` : 'medal');
    add('small', c.blurb);
    b.onclick = () => { setPlaying(true); startCourse(i); };
    return b;
  }));
}
function startCourse(i: number) { game.toStart(i); game.finished = null; $('split').textContent = ''; resetView(game.level.courses[i].start.facing); call(courses[i].name, i ? 'Through the ring to start' : '', 2); }
function toGym() { game.course = 0; game.running = false; game.gate = 0; game.finished = null; game.player.spawn(game.level.spawn, game.level.spawnFacing); resetView(Math.PI); }

/** Pointer lock is a bonus: if the browser refuses, dragging the mouse turns the camera instead. */
function lock() {
  if (matchMedia('(pointer: coarse)').matches) return;
  wantLock = true;
  try { (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* sandboxed */ }
}
function unlock() { wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  input.locked = document.pointerLockElement === canvas;
  // Escape releases the lock without a key event, so treat losing it as a pause.
  if (!input.locked && wantLock && playing && panel.hidden) setPlaying(false);
  if (input.locked && (!playing || !panel.hidden)) unlock();
});
canvas.addEventListener('click', () => { if (playing && panel.hidden && !input.locked && input.device !== 'touch') lock(); });

function toggleTune(open = panel.hidden) {
  panel.hidden = !open;
  resize();
  if (open) { unlock(); if (!playing) setPlaying(true); }
  else if (playing) { (document.activeElement as HTMLElement)?.blur(); lock(); }
}

let lastPause = 0;
input.onCommand = (c) => {
  if (c === 'pause') {
    if (!panel.hidden) return toggleTune(false);
    // Browsers may both release the lock and send Escape; only act once.
    if (performance.now() - lastPause < 250) return;
    lastPause = performance.now();
    setPlaying(!playing);
  } else if (c === 'start') setPlaying(true);
  else if (c === 'tune') toggleTune();
  else if (c === 'restart') { if (!game.course) toGym(); else if (game.running) game.respawn(); else startCourse(game.course); }
  else if (c === 'trial' && playing) startCourse(game.course);
  else if (c === 'recenter') camera.recenter();
};
$('play').onclick = () => setPlaying(true);
$('gymBtn').onclick = () => { setPlaying(true); toGym(); };
$('pauseBtn').onclick = () => setPlaying(false);
$('tuneBtn').onclick = () => toggleTune();
addEventListener('blur', () => { if (playing && panel.hidden && input.device !== 'gamepad') setPlaying(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPlaying(false); });
input.bindTouchButton($('tJump'), 'jump');
input.bindTouchButton($('tDive'), 'dive');
input.bindTouchButton($('tCrouch'), 'crouch');
input.bindTouchButton($('tLasso'), 'lasso');
input.bindTouchButton($('tRoll'), 'roll');
canvas.addEventListener('wheel', (e) => {
  settings.distance = Math.max(4, Math.min(14, settings.distance * (1 + Math.sign(e.deltaY) * 0.06)));
  camera.distance = settings.distance;
}, { passive: true });

function applySettings() {
  input.sensitivity = settings.sensitivity;
  input.invertY = settings.invertY;
  camera.follow = settings.follow;
  camera.distance = settings.distance;
  camera.shakeScale = settings.shake ? 1 : 0;
  sound.volume = settings.volume;
  fx.showArcs = settings.arcs;
  $('telemetry').hidden = !settings.telemetry;
}
buildPanel(panel, tuning, settings, applySettings, () => toggleTune(false));
applySettings();

game.player.onRebase = (yaw, from, to) => { camera.rebase(yaw, from, to); fx.rebase(yaw, from, to); hero.rebase(yaw); };

function resetView(yaw?: number) {
  camera.snap(game.player.pos, yaw);
  hero.reset(game.player);
  fx.clearTrail();
}
resetView(Math.PI);

// ───────────────────────────── Feedback ─────────────────────────────

let callT = 0, lassoUses = 0, onPlanet = false;
function call(text: string, sub = '', hold = 0.9) {
  const el = $('call');
  el.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); }
  el.classList.add('on');
  callT = hold;
}
let splitT = 0;
function showSplit(i: number) {
  const best = rival();
  if (!best) return;
  const d = game.splits[i] - best.splits[i], el = $('split');
  el.textContent = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;
  el.className = d < 0.005 ? 'up' : 'down';
  splitT = 2;
}

function react(e: GameEvent) {
  const p = game.player;
  sound.play(e.type, e.move, e.power);
  switch (e.type) {
    case 'jump': case 'spring':
      hero.onMove(e.move!);
      fx.burst(e.pos, e.move === 'Jump' ? 5 : 9, 2.6, 0.15);
      if (e.move !== 'Jump' && e.move !== 'Ledge jump' && e.move !== 'Roll jump') call(e.move!);
      if (e.type === 'spring') { fx.ring(e.pos, 2.2); input.rumble(0.3, 0.6, 120); }
      break;
    case 'lasso': lassoUses++; hero.kick(4); hero.onMove('Lasso'); input.rumble(0.2, 0.5, 70); break;
    case 'wallrun': hero.kick(3); call('Wall run'); fx.burst(e.pos.clone().addScaledVector(p.wallN, -0.3), 5, 1.5, 0.11); input.rumble(0.2, 0.4, 80); break;
    case 'roll': hero.kick(-6); call('Roll'); fx.burst(e.pos, 8, 3, 0.14); break;
    case 'bonk': hero.kick(-12 * e.power); fx.burst(e.pos.clone().setY(e.pos.y + 0.5), 8, 4, 0.13); camera.shake(e.power * 0.6); input.rumble(0.6 * e.power + 0.2, 0.3, 100); break;
    case 'bounce': hero.kick(-10); hero.onMove('Bounce'); fx.burst(e.pos, 10, 4, 0.13); fx.ring(e.pos, 1.7); call(e.power > 1 ? `Bounce × ${e.power}` : 'Bounce'); input.rumble(0.4, 0.5, 90); break;
    case 'fling': hero.kick(9); hero.onMove('Launch'); fx.burst(e.pos, 14, 5, 0.16); fx.ring(e.pos, 2.6); camera.shake(0.3); input.rumble(0.6, 0.6, 200); break;
    case 'glide': hero.kick(3.5); call('Glide'); break;
    case 'grind': hero.onMove('Rail grind'); hero.kick(-9); fx.burst(e.pos, 7, 3, 0.09); call('Rail grind'); input.rumble(0.3, 0.6, 100); break;
    case 'dive': hero.onMove('Dive'); fx.burst(e.pos, 6, 2, 0.14); call('Dive'); break;
    case 'pound': hero.onMove('Ground pound'); break;
    case 'land':
      hero.kick(-2.5 - e.power * 13);
      fx.burst(e.pos, 5 + Math.round(e.power * 10), 2 + e.power * 3.5, 0.13 + e.power * 0.1);
      if (e.power > 0.55) { fx.ring(e.pos, 1.6); camera.shake(e.power * 0.35); input.rumble(0.25, 0.3, 80); }
      break;
    case 'poundLand':
      hero.kick(-15); fx.burst(e.pos, 20, 7, 0.24); fx.ring(e.pos, 3.4); camera.shake(0.75); input.rumble(0.9, 0.6, 160);
      break;
    case 'step': fx.puff(e.pos.clone().setY(e.pos.y + 0.06), new Vector3(-p.vel.x * 0.1, 0.5, -p.vel.z * 0.1), 0.1, 0.32); break;
    case 'skid': call('', '', 0); break;
    case 'wallTouch': fx.burst(e.pos.clone().setY(e.pos.y + 0.6), 4, 1.4, 0.11); break;
    case 'ledge': hero.kick(3); input.rumble(0.15, 0.4, 60); break;
    case 'zap': fx.burst(e.pos.clone().setY(e.pos.y + 0.7), 16, 6, 0.12); camera.shake(0.5); input.rumble(0.8, 0.4, 140); break;
    case 'respawn': resetView(); break;
    case 'start': { const b = bests[game.course], q = pace[game.course]; call('Go', b ? `Best ${b.time.toFixed(2)} s` : q ? `Race the ghost, ${q.time.toFixed(1)} s` : 'Follow the rings'); break; }
    case 'gate': showSplit(game.splits.length - 1); input.rumble(0, 0.4, 60); break;
    case 'finish': {
      const f = game.finished!, best = bests[f.course], won = medal(f.course, f.time), falls = f.falls ? `, ${f.falls} ${f.falls === 1 ? 'fall' : 'falls'}` : ', no falls', beat = !best || f.time < best.time, gap = best ? f.time - best.time : 0;
      showSplit(f.splits.length - 1);
      call(`${won ? won + ', ' : ''}${f.time.toFixed(2)} s${falls}`, !best ? 'First time set. Your ghost will race you next run' : beat ? `New best by ${(-gap).toFixed(2)} s` : `${gap.toFixed(2)} s behind your best`, 5);
      if (beat && isStock()) {
        bests[f.course] = { time: f.time, splits: f.splits, track: f.track.map((v) => Math.round(v * 100) / 100) };
        save(key(f.course), bests[f.course]);
      } else if (beat) call(`${f.time.toFixed(2)} s`, 'Not saved: physics values are changed from default', 5);
      break;
    }
  }
}
const isStock = () => (Object.keys(DEFAULTS) as (keyof Tuning)[]).every((k) => tuning[k] === DEFAULTS[k]);

const graph = $<HTMLCanvasElement>('graph').getContext('2d')!;
const history: [number, number][] = [];
function telemetry() {
  const p = game.player;
  $('tSpeed').textContent = `${p.speed.toFixed(1)} m/s`;
  $('tVert').textContent = `${(p.grounded ? 0 : p.vel.y).toFixed(1)} m/s`;
  $('tState').textContent = p.state;
  const l = p.last;
  $('tLast').textContent = l.time ? `${l.height.toFixed(1)} m up, ${l.distance.toFixed(1)} m far, ${l.time.toFixed(2)} s` : '';
  history.push([p.speed, p.grounded ? 0 : p.vel.y]);
  if (history.length > 240) history.shift();
  const { width: w, height: hh } = graph.canvas;
  graph.clearRect(0, 0, w, hh);
  const plot = (k: 0 | 1, colour: string, f: (v: number) => number) => {
    graph.strokeStyle = colour; graph.lineWidth = 3; graph.beginPath();
    history.forEach((v, i) => graph.lineTo((i / 239) * w, f(v[k])));
    graph.stroke();
  };
  plot(1, '#7fd4c0', (v) => hh / 2 - (v / 30) * (hh / 2));
  plot(0, '#ffc93c', (v) => hh - 3 - (v / 24) * (hh - 6));
}

// ───────────────────────────── Loop ─────────────────────────────

function resize() {
  const w = innerWidth, h = innerHeight;
  view.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  view.renderer.setSize(w, h, false);
  camera.cam.aspect = w / h;
  // Keep the player centred in what's left of the screen beside the tuning panel.
  const covered = panel.hidden || w < 720 ? 0 : panel.offsetWidth;
  if (covered) camera.cam.setViewOffset(w, h, covered / 2, 0, w, h); else camera.cam.clearViewOffset();
  camera.cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const drawn = new Vector3();
let scrape = 0, acc = 0, last = performance.now(), dust = 0, wasAir = false;

function tick() {
  const p = game.player;
  game.step(input.intent(camera.yaw));
  if (p.stepPop) hero.addPop(p.stepPop);
  if (settings.arcs) {
    const air = !p.grounded && p.state !== 'ledge' && p.state !== 'mantle';
    if (air) fx.plot(p.pos, p.vel.y, tuning.apexSpeed, !wasAir);
    wasAir = air;
  }
  for (const e of game.events.splice(0)) react(e);
}

function frame(now: number) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  update(real);
  view.renderer.render(view.scene, camera.cam);
}

function update(real: number) {
  const look = input.poll(real);
  const p = game.player;
  const dt = playing ? real * settings.timeScale : 0;
  if (playing) {
    camera.rotate(look.x, look.y);
    acc += dt;
    while (acc >= TICK) { acc -= TICK; tick(); }
  } else if (!everPlayed) {
    camera.yaw += real * 0.12;
  }
  const alpha = acc / TICK;
  drawn.lerpVectors(p.prev, p.pos, alpha);

  hero.update(dt, p, drawn);
  camera.update(playing ? dt : real, p, drawn, game.world);
  hero.setOpacity(Math.min(1, Math.max(0.15, (camera.arm - 0.9) / 1.6)));
  view.update(dt, alpha, game, drawn, camera.cam, hero.hands[0]);

  // Continuous dust for anything that scrapes.
  dust += dt;
  if (dust > 0.03) {
    dust = 0;
    const s = p.state, back = new Vector3(-p.vel.x * 0.12, 0.7, -p.vel.z * 0.12);
    if (s === 'skid' || ((s === 'slide' || s === 'belly') && p.speed > 4) || s === 'steep') fx.puff(drawn.clone().setY(drawn.y + 0.08), back, 0.17, 0.4);
    else if (s === 'wall' && p.vel.y < -1) fx.puff(drawn.clone().addScaledVector(p.wallN, -0.34).setY(drawn.y + 0.9), new Vector3(p.wallN.x, 0.8, p.wallN.z), 0.1, 0.35);
  }
  if (!!p.planet !== onPlanet) { onPlanet = !!p.planet; if (playing) sound.play('gravity', '', onPlanet ? 1 : 0); }
  if (dt > 0 && ((p.state === 'roll' && p.speed > 3) || p.state === 'wallrun')) {
    scrape += dt;
    if (scrape > (p.state === 'roll' ? 0.1 : 0.13)) {
      scrape = 0;
      sound.play(p.state === 'roll' ? 'rumble' : 'step', '', Math.min(1, p.speed / tuning.rollMax));
      fx.puff(drawn.clone().addScaledVector(p.state === 'roll' ? new Vector3() : p.wallN, -0.3).setY(drawn.y + 0.1), new Vector3(-p.vel.x * 0.1, 0.9, -p.vel.z * 0.1), 0.15, 0.4);
    }
  }
  if (p.state === 'grind' && dt > 0) {
    const r = () => Math.random() - 0.5;
    fx.puff(drawn, new Vector3(-p.vel.x * 0.25 + r() * 4, 2 + Math.random() * 3, -p.vel.z * 0.25 + r() * 4), 0.055, 0.28, true);
    scrape += dt;
    if (scrape > 0.09) { scrape = 0; sound.play('scrape', '', p.vel.length() / tuning.railMax); }
  }
  const fast = Math.min(1, Math.max(0, (Math.hypot(p.vel.x + p.base.x, p.vel.z + p.base.z) - tuning.runSpeed * 1.08) / 4));
  fx.update(dt, new Vector3(drawn.x, drawn.y + 0.75, drawn.z), fast, camera.cam);

  // Ghost
  const best = rival();
  const step = GHOST_EVERY * TICK, gi = Math.floor(game.trialTime / step);
  ghost.visible = game.running && !!best && gi * 4 + 7 < best.track.length;
  if (ghost.visible) {
    const t = best!.track, k = game.trialTime / step - gi, a = gi * 4;
    ghost.position.set(t[a] + (t[a + 4] - t[a]) * k, t[a + 1] + (t[a + 5] - t[a + 1]) * k, t[a + 2] + (t[a + 6] - t[a + 2]) * k);
    ghost.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), t[a + 3]);
    // Stand it on whichever planet it's nearest.
    const under = game.level.planets.find((q) => ghost.position.distanceTo(q.pos) < q.radius + q.field);
    if (under) ghost.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), ghost.position.clone().sub(under.pos).normalize());
    const near = ghost.position.distanceTo(p.at);
    ghost.visible = near > 0.6;
  }

  // HUD
  // Name the button beside the hook until the lasso has been used a few times.
  const hint = playing && !!p.target && lassoUses < 4 && input.device !== 'touch';
  $('hint').hidden = !hint;
  if (hint) $('hintKey').textContent = input.device === 'gamepad' ? 'Y' : 'F';
  $('trial').hidden = !game.running && callT <= 0;
  if (game.running) $('clock').textContent = game.trialTime.toFixed(2);
  else if (game.finished) $('clock').textContent = game.finished.time.toFixed(2);
  if (!game.running && !game.finished) $('trial').hidden = true;
  $('ring').textContent = game.running ? `Ring ${game.gate} of ${game.gates.length - 1}${game.falls ? `, ${game.falls} ${game.falls === 1 ? 'fall' : 'falls'}` : ''}` : '';
  splitT -= real; if (splitT <= 0) { $('split').textContent = ''; $('split').className = ''; }
  callT -= real; if (callT <= 0) $('call').classList.remove('on');
  $('touch').hidden = input.device !== 'touch' || !playing;
  if (settings.telemetry && playing) telemetry();
}
if (input.device === 'touch') $('menuText').textContent += ' Left thumb moves, right thumb looks.';
showBest();
requestAnimationFrame(frame);

// A handle for automated playtests and console tinkering.
Object.assign(window, { gym: { game, camera, input, tuning, settings, view, setPlaying, startCourse, update } });
