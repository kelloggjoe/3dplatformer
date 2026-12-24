import { arrive, depart } from './ui/arrive';
import { CapsuleGeometry, Color, Group, type PerspectiveCamera, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import './ui/style.css';
import { Sound } from './audio';
import { Input } from './input';
import { Music } from './music';
import { Adventure, fresh, rules, type Progress } from './sim/adventure';
import { Game, GHOST_EVERY, TICK } from './sim/game';
import { buildHub, HUB_COUNT } from './sim/hubs';
import ghosts from './sim/ghosts.json';
import { buildLevel } from './sim/level';
import { IDLE, type GameEvent } from './sim/player';
import { DEFAULTS, type Tuning } from './sim/tuning';
import { buildSounds, jukebox } from './ui/sounds';
import { BONUS } from './sim/found';
import { DOWN } from './sim/hubs/dropship';
import { StoryUI, golden } from './ui/story';
import { Menu } from './ui/menu';
import { buildControls, buildOptions, buildPanel, load, save, SETTINGS, type Settings } from './ui/panel';
import { OrbitCamera } from './view/camera';
import { NAMES, prompts } from './view/tumble';
import { FIXED, LEVELS, Pace, sharpness } from './quality';
import { first, label, layout, mend, type Kind } from './binds';
import { Character } from './view/character';
import type { Film } from './view/film';
import { makeFilm } from './view/films';
import { Effects, SceneView } from './view/scene';
import { Title } from './view/title';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');

const tuning: Tuning = { ...DEFAULTS, ...load<Partial<Tuning>>('tuning', {}) };
const settings: Settings = { ...SETTINGS, ...load<Partial<Settings>>('settings', {}), timeScale: 1 };
interface Best { time: number; splits: number[]; track: number[] }

/** The practice yard is always there; story hubs are built as you reach them. */
const gym = new Game(buildLevel(), tuning);
const courses = gym.level.courses;
const progress: Progress = { ...fresh(), ...load<Partial<Progress>>('story', {}) };
let game: Game = gym;
const story = () => (game instanceof Adventure ? game : null);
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
const hero = new Character();
let view: SceneView, fx: Effects, fonts = false;
const camera = new OrbitCamera();
const tempo = new Pace(load('pace', 1)); let grade = LEVELS[settings.quality === 'auto' ? tempo.level : FIXED[settings.quality]];
const input = new Input(canvas); input.binds = mend(load('binds', null));
// Only some browsers will say what's printed on the keys. The rest get the US names.
(navigator as unknown as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => { m.forEach((v, k) => { if (v.trim()) layout.set(k, v); }); applyBinds(); }).catch(() => {});
const sound = new Sound(), music = new Music();
document.fonts?.load('700 40px "Barlow Condensed"').catch(() => {}).finally(() => { fonts = true; view?.addSigns(); dress(); });

const ui = new StoryUI(), list = new Menu(), title = new Title();
/** The film that's on, and the last one's leftovers. */
let film: Film | null = null, struck: Film | null = null, reel = '';
/** Coming back to the player after a film or a chat: where the lens was, and how far it has got. */
let back = 1;
/** 0..1, how far into a conversation the camera is. */
let chat = 0;
let scrape = 0, gust = 0, acc = 0, last = performance.now(), dust = 0, wasAir = false;

// The best run, replayed alongside you.
const ghost = new Group();
{
  const m = new MeshBasicMaterial({ color: 0x17323d, transparent: true, opacity: 0.3, depthWrite: false });
  const b = new Mesh(new CapsuleGeometry(0.27, 0.6, 6, 16), m), h = new Mesh(new SphereGeometry(0.29, 16, 12), m);
  b.position.y = 0.6; h.position.y = 1.25;
  ghost.add(b, h);
  ghost.visible = false;
}

/** Swap to another world: its own simulation and scene, the same renderer, hero and camera. */
function enter(next: Game) {
  const old = view as SceneView | undefined;
  old?.scene.remove(hero.root, ghost);
  old?.dispose();
  strike(); chat = 0; back = 1;
  game = next;
  // Smoothing every edge is set for good when drawing starts. A machine that struggled last time does without.
  view = new SceneView(canvas, next.level, old?.renderer, LEVELS.indexOf(grade) < 3);
  view.setQuality(grade); tempo.hold();
  document.body.classList.toggle('night', next instanceof Adventure && next.hub.index === 2);
  if (fonts) view.addSigns();
  fx = new Effects(view.scene);
  fx.showArcs = settings.arcs;
  view.scene.add(hero.root, ghost);
  view.warm(camera.cam);
  acc = 0;
}

// ───────────────────────────── Menu, pause and pointer lock ─────────────────────────────

{
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = 128;
  const d = x.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
}
$('hud').hidden = true;
let playing = false, everPlayed = false, wantLock = false;
const panel = $('panel'), menu = $('menu');

function setPlaying(on: boolean, begin = true) {
  const first = on && !everPlayed;
  playing = on; if (on) tempo.hold(0.8);
  input.enabled = on;
  input.clear();
  menu.hidden = on;
  $('hud').hidden = !on;
  if (on) {
    everPlayed = true;
    sound.unlock();
    if (panel.hidden) lock();
    (document.activeElement as HTMLElement)?.blur();
    // However you start, you start with the film. A new game arrives in the first hub the way you arrive in the others.
    if (first && begin && story() && (progress.time === 0 || !progress.seen[progress.hub])) goHub(progress.time ? progress.hub : 0, true);
  } else {
    unlock();
    $('play').textContent = everPlayed ? 'Resume' : progress.time ? 'Continue' : 'Play';
    keep(); dress(title.hero);
    list.reset();
  }
  showBest();
}
/** With graphics acceleration off, the browser draws everything on the processor, and no setting of ours can make up for that. */
let chip: string | null = null;
const card = () => chip ??= (() => { try { const gl = canvas.getContext('webgl2')!, x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return ''; } })();
const slowBrowser = () => /swiftshader|llvmpipe|software|basic render/i.test(card());
/** How it really ran, for whoever wants to know why it's slow: frames a second while playing, how much was being drawn, and on what. */
let pacing = 0;
const report = () => { if (!pacing) return; const c = view.renderer.domElement, on = card().replace(/^ANGLE \((.*)\)$/, '$1').replace(/\s*(Direct3D|\(0x|, D3D|, Unspecified|, OpenGL).*$/, ''); $('ran').textContent = `Ran at ${Math.round(1 / pacing)} frames a second, ${c.width} × ${c.height}, detail ${LEVELS.length - LEVELS.indexOf(grade)} of ${LEVELS.length}${on ? `, on ${on}` : ''}`; };
function showBest() {
  const a = story();
  $('homeBtn').hidden = $('filmBtn').hidden = !a || !everPlayed || !!film;
  $('hatsBtn').hidden = !a || !everPlayed;
  if (a) ui.list(a);
  $('menuInfo').textContent = everPlayed && a ? `${a.hub.name}: ${a.found} of ${a.hub.hats.length} hats` : '';
  report();
  if (slowBrowser()) $('menuInfo').textContent = 'Slow? Turn on your browser\'s hardware acceleration.';
  ui.hubs(progress, a ? a.hub.index : -1, (i) => { setPlaying(true, false); if (story()?.hub.index !== i || !progress.seen[i]) goHub(i); });
  $('wipe').hidden = !progress.time;
  $('courses').replaceChildren(...courses.map((c, i) => {
    const b = document.createElement('button'), add = (tag: string, text: string, cls = '') => { const s = document.createElement(tag); s.textContent = text; s.className = cls; b.append(s); };
    b.type = 'button';
    const t = bests[i]?.time, m = t ? medal(i, t) : '';
    add('b', c.name);
    add('span', t ? `${m ? m + ' ' : ''}${t.toFixed(2)} s` : `Gold ${c.medals![0]} s`, m ? `medal ${m.toLowerCase()}` : 'medal');
    add('small', c.blurb);
    b.onclick = () => { setPlaying(true, false); if (game !== gym) enter(gym); if (i) startCourse(i); else toGym(); };
    return b;
  }));
}
function startCourse(i: number) { if (game !== gym) enter(gym); game.toStart(i); game.finished = null; $('split').textContent = ''; resetView(game.level.courses[i].start.facing); }
function toGym() { if (game !== gym) enter(gym); game.course = 0; game.running = false; game.gate = 0; game.finished = null; game.player.spawn(game.level.spawn, game.level.spawnFacing); resetView(Math.PI); }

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
    // On the title there's nothing to go back to.
    if (!playing && !everPlayed && panel.hidden) { list.back(); return; }
    if (!panel.hidden) return toggleTune(false);
    // Browsers may both release the lock and send Escape; only act once.
    if (performance.now() - lastPause < 250) return;
    lastPause = performance.now();
    if (!playing && !menu.hidden && list.back()) return;
    if (!playing && !$('end').hidden) return;
    setPlaying(!playing);
  } else if (c === 'confirm') { if (!$('end').hidden) $('endBtn').click(); else if (!menu.hidden) list.confirm(); }
  else if (c === 'back') { if (!menu.hidden) list.back(); }
  else if (c === 'up' || c === 'down') { if (!menu.hidden) list.move(c === 'up' ? -1 : 1); }
  else if (c === 'left' || c === 'right') { if (!menu.hidden) list.side(c === 'left' ? -1 : 1); }
  else if (c === 'tune') { if (playing) toggleTune(); }
  else if ((c === 'restart' || c === 'trial') && film) return;
  else if ((c === 'restart' || c === 'trial') && story()) { if (playing) (story()!.mode === 'fight' ? story()!.retry() : story()!.home()); }
  else if (c === 'restart') { if (!game.course) toGym(); else if (game.running) game.respawn(); else startCourse(game.course); }
  else if (c === 'trial' && playing) startCourse(game.course);
  else if (c === 'recenter') camera.recenter();
};
$('play').onclick = () => setPlaying(true);
// Browsers keep a page quiet until it's touched, so the title gets its music with the first press.
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => sound.unlock(), { once: true });
$('filmBtn').onclick = () => { setPlaying(true); story()?.home(); game.events.length = 0; roll(); };
$('skip').onclick = () => { if (film) cut(); else if (shots[0]?.set) { shots = shots.filter((q) => q.set !== shots[0].set); if (!shots.length) { camera.snap(game.player.pos, camera.yaw); hero.reset(game.player); } } };
$('talk').onclick = () => story()?.next();
canvas.addEventListener('pointerdown', () => { if (playing && !input.locked) story()?.next(); });
$('homeBtn').onclick = () => { setPlaying(true); story()?.home(); };
let sure = false;
const calm = () => { sure = false; $('wipe').textContent = 'Start over'; };
$('wipe').onblur = calm;
$('wipe').onclick = () => {
  if (!sure) { sure = true; $('wipe').textContent = 'Really erase every hat?'; return; }
  calm();
  Object.assign(progress, fresh());
  keep();
  everPlayed = false;
  save('story', progress);
  dress();
  enter(new Adventure(buildHub(0), tuning, progress));
  resetView(game.level.spawnFacing);
  setPlaying(false);
};
$('endBtn').onclick = () => { $('end').hidden = true; setPlaying(true); };
$('pauseBtn').onclick = () => setPlaying(false);
const showOptions = () => { buildOptions($('options'), settings, () => applySettings(), () => toggleTune(true), () => applyQuality(), () => list.show('controlsPane', $('tuneBtn'))); report(); };
showOptions(); applyBinds();
list.onOpen = (id) => { calm(); if (id === 'soundsPane') buildSounds($('sounds'), sound); if (id === 'optionsPane') showOptions(); if (id === 'controlsPane') buildControls($('controls'), input, applyBinds); };
list.onShut = () => input.unlisten();
list.onMove = () => sound.play('menu');
addEventListener('blur', () => { if (playing && panel.hidden && input.device !== 'gamepad') setPlaying(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPlaying(false); sound.rest(document.hidden); });
input.bindTouchButton($('tJump'), 'jump');
input.bindTouchButton($('tDive'), 'dive');
input.bindTouchButton($('tCrouch'), 'crouch');
input.bindTouchButton($('tLasso'), 'lasso');
input.bindTouchRoll($('tRoll'));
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
  sound.volume = settings.volume; music.volume = settings.music;
  if (fx) fx.showArcs = settings.arcs;
  $('telemetry').hidden = !settings.telemetry;
}
buildPanel(panel, tuning, settings, applySettings, () => toggleTune(false));
applySettings();

function resetView(yaw?: number) {
  camera.snap(game.player.pos, yaw);
  hero.reset(game.player);
  fx.clearTrail();
}

// ───────────────────────────── The adventure ─────────────────────────────

function keep() { if (progress.time > 0) save('story', progress); }
setInterval(() => { if (playing && story()) keep(); }, 5000);

/** A short look at something, then back to the player. `live` keeps the world moving. */
interface Shot { from: Vector3; look: Vector3; to?: Vector3; pan?: Vector3; hold: number; live?: boolean; t: number; /** Called every frame with the time before and after it. */ act?: (was: number, now: number) => void; /** Skipping one skips them all. */ set?: string }
let shots: Shot[] = [], hitStop = 0, lastBeat = 0, leaving = false;
const shoot = (...s: Omit<Shot, 't'>[]) => { if (!shots.length) input.drain(); shots.push(...s.map((q) => ({ ...q, t: 0 }))); };
let fadeAt = 0;
/** Fade to the given strength over `secs`. */
function fade(to: number, secs: number) { const f = $('fade'); f.style.transition = secs ? `opacity ${secs}s linear` : 'none'; f.style.opacity = String(to); fadeAt = to; }

/** In a little, and round a little: a camera on a crane, not on a stick. */
const drift = (from: Vector3, look: Vector3, way: number) => { const d = look.clone().sub(from); return from.clone().addScaledVector(d, 0.14).add(new Vector3(-d.z, 0, d.x).multiplyScalar(0.13 * way)).setY(from.y + d.y * 0.14 + Math.min(2, d.length() * 0.04)); };
function goHub(i: number, arrive = false) {
  leaving = hero.gone = false; hero.root.visible = true; cheer = null; near = 0; hero.cheer(0, -1, drawn, 0);
  shots = [];
  $('banner').classList.remove('on'); depart();
  const a = new Adventure(buildHub(i), tuning, progress);
  enter(a);
  dress();
  resetView(a.hub.spawnFacing);
  camera.zoom = a.hub.arena.zoom;
  fade(1, 0); requestAnimationFrame(() => fade(0, 0.6));
  // The ship has no film. Getting there is the film.
  if (i === BONUS) { progress.seen[i] = true; if (!progress.ship && progress.from === undefined) arrive = true; }
  if (!progress.seen[i]) return roll();
  if (arrive) {
    const t = a.hub.tour;
    t.forEach(([from, look], k) => shoot({ from, look, to: drift(from, look, k % 2 ? -1 : 1), hold: k === t.length - 1 ? 2.2 : 2.8, live: true }));
  }
  announce(a, arrive ? 5.5 : 4.2);
}

/** Everywhere a key is named: the signs, the guide and the skip button. */
function applyBinds() {
  const b = input.binds;
  for (const a of ['jump', 'crouch', 'dive', 'lasso'] as const) { NAMES.keyboard[a] = first(b, 'keys', a); NAMES.gamepad[a] = first(b, 'pad', a); } prompts.turn++;
  const caps = (kind: Kind, codes: string[]) => codes.flatMap((c) => { const k = document.createElement('kbd'); k.textContent = label(kind, c); return [k, ' ']; });
  for (const td of document.querySelectorAll<HTMLElement>('[data-act]')) { const a = td.dataset.act!; td.replaceChildren(...caps('keys', a === 'move' ? ['up', 'left', 'down', 'right'].map((q) => b.keys[q][0]) : b.keys[a])); }
  for (const td of document.querySelectorAll<HTMLElement>('[data-pad]')) td.replaceChildren(...caps('pad', b.pad[td.dataset.pad!]));
}
/** Everything you've been given, sewn on. */
function dress(who = hero, hat = true) { const g = golden(progress); who.wear(progress.patches); who.sew([1, 2, 3].map((n) => progress.met.includes(n))); who.gild(hat ? g.hat : who.gilded, g.poncho); who.spur(!!progress.bosses[BONUS]); }
/** The very last thing found was a patch, not a hat: the golden hat still gets its moment, once everything else has had its own. */
let owed = false;

// ── The short before the level ──
const lens = { pos: new Vector3(), look: new Vector3(), fov: 58 };
/** Swing from one camera position to another round `c`, never through it. */
function swing(a: Vector3, b: Vector3, c: Vector3, k: number, out: Vector3) {
  const p = Math.atan2(a.x - c.x, a.z - c.z), q = Math.atan2(b.x - c.x, b.z - c.z), t = p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k, r = Math.hypot(a.x - c.x, a.z - c.z), s = Math.hypot(b.x - c.x, b.z - c.z), d = r + (s - r) * k;
  return out.set(c.x + Math.sin(t) * d, a.y + (b.y - a.y) * k, c.z + Math.cos(t) * d);
}
function roll() {
  const a = story(); if (!a) return;
  strike();
  shots = []; a.talk = null;
  $('banner').classList.remove('on'); depart();
  const floor = a.world.raycast(a.hub.spawn.clone().setY(a.hub.spawn.y + 0.5), new Vector3(0, -1, 0), 4), at = a.hub.spawn.clone(); if (floor) at.y = at.y + 0.5 - floor.t;
  film = makeFilm(a.hub.index, a.hub, at);
  dress(film.hero);
  view.scene.add(film.tail);
  view.renderer.compile(film.set, camera.cam);
  input.drain(); acc = 0; back = 1;
  fade(1, 0); requestAnimationFrame(() => fade(0, 0.5));
}
/** The end of the film, or as much of it as anyone wanted. */
function cut() {
  const a = story(); if (!film || !a) return;
  const f = film; film = null;
  progress.seen[a.hub.index] = true; keep();
  lens.pos.copy(camera.cam.position); camera.cam.getWorldDirection(lens.look).multiplyScalar(5).add(lens.pos); lens.fov = camera.cam.fov;
  // Skipped from indoors: straight there. Otherwise the camera comes round behind him.
  back = f.outside && f.t > f.script.length - 4 ? 0 : 1;
  if (back) { fade(1, 0); requestAnimationFrame(() => fade(0, 0.4)); f.dispose(); } else { struck = f; f.hero.root.removeFromParent(); }
  input.drain(); resetView(a.hub.spawnFacing);
  announce(a, 4.6);
}
function strike() { film?.dispose(); struck?.dispose(); film = struck = null; }

// ── Got one ──
/** Everything stops while he shows you. The jingle is this long. */
const CHEER = 2.6;
let cheer: { t: number; what: number } | null = null, near = 0; const cheerCam = { way: new Vector3(0, 0, 1), arm: 3 };
function celebrate(at: Vector3, what: number) {
  $('banner').classList.remove('on'); depart();
  cheer = { t: 0, what }; input.drain(); fx.burst(at, 22, 7, 0.16); fx.ring(at, 3);
  // Toward where you're already looking from, so the camera only ever has to come closer.
  const p = game.player.pos, way = cheerCam.way.subVectors(camera.cam.position, p).setY(0); if (way.length() < 0.3) way.set(0, 0, 1); way.normalize().setY(0.1).normalize();
  // Indoors, whichever side has the most room, and a wider lens if none has much.
  const from = new Vector3(p.x, p.y + 1.2, p.z), base = Math.atan2(way.x, way.z), t = new Vector3(); let best = -1;
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
    t.set(Math.sin(base + turn), 0.1, Math.cos(base + turn)).normalize();
    const hit = game.world.raycast(from, t, 4), room = hit ? Math.max(1.4, hit.t - 0.3) : 3.6;
    if (room > best + 0.4) { best = room; way.copy(t); } if (best > 3.2) break;
  }
  cheerCam.arm = best;
}
/** On it goes, over the old one: gold off the brim in every direction. */
function hatsOn() {
  const at = new Vector3(drawn.x, drawn.y + 1.7, drawn.z); fx.fountain(at, 54); fx.ring(at.setY(drawn.y + 1.45), 2.4); fx.ring(at.setY(drawn.y + 0.05), 3.2); dress(); camera.shake(0.35); input.rumble(0.9, 0.9, 200); sound.play('thunk');
}
/** After the ordinary camera has had its say. */
function closeUp(real: number, cam: PerspectiveCamera) {
  near = Math.min(1, Math.max(0, near + (cheer ? real / 0.42 : -real / 0.4))); if (!near) return;
  const e = near * near * (3 - 2 * near), eye = new Vector3(drawn.x, drawn.y + 1.25, drawn.z), dir = cam.getWorldDirection(new Vector3()).multiplyScalar(6).add(cam.position);
  cam.position.lerp(eye.clone().addScaledVector(cheerCam.way, cheerCam.arm), e); cam.lookAt(dir.lerp(eye.setY(eye.y + (4 - cheerCam.arm) * 0.12), e));
  const wide = Math.max(cam.fov, 2 * Math.atan(1.75 / cheerCam.arm) * 180 / Math.PI); if (wide > cam.fov + 0.1) { cam.fov += (Math.min(92, wide) - cam.fov) * e; cam.updateProjectionMatrix(); }
}

/** Over the shoulder while somebody's talking. */
let side = 1, whom: Vector3 | null = null;
const tcam = { pos: new Vector3(), look: new Vector3() };
function talking(real: number, a: Adventure | null, cam: PerspectiveCamera) {
  const k = playing && a?.talk;
  if (k) {
    const f = k.who.pos, p = drawn, base = Math.atan2(p.x - f.x, p.z - f.z), head = new Vector3(f.x, f.y + 1.7, f.z);
    const place = (a: number) => { const t = base + a, way = new Vector3(Math.sin(t) * 0.99, 0.12, Math.cos(t) * 0.99), hit = game.world.raycast(head, way, 4.7); return { free: hit ? Math.max(0.8, hit.t - 0.4) : 4.3, way }; };
    // Whichever angle has room, as near over his shoulder as it can be without being in the way.
    if (whom !== f) { whom = f; let best = -9; for (const a of [0.55, -0.55, 0.85, -0.85, 1.2, -1.2, 1.6, -1.6]) { const q = place(a), eye = head.clone().addScaledVector(q.way, q.free), him = new Vector3(p.x, p.y + 0.9, p.z).sub(eye), l = him.length(), v = q.free - Math.abs(a) * 0.7 - (game.world.raycast(eye, him.divideScalar(l), l - 0.3) ? 2.5 : 0); if (v > best) { best = v; side = a; } } if (chat <= 0) tcam.pos.set(NaN, 0, 0); if (k.lines[k.i].mood === 'startle') chat = 1; }
    const { free, way } = place(side), at = head.clone().addScaledVector(way, free), m = 1 - Math.exp(-5 * real); if (Number.isNaN(tcam.pos.x)) tcam.pos.copy(at); else tcam.pos.lerp(at, m); tcam.look.set(f.x + (p.x - f.x) * 0.22, f.y + (k.lines[k.i].mood === 'drop' ? 0.75 : 1.3), f.z + (p.z - f.z) * 0.22);
  } else whom = null;
  chat = Math.min(1, Math.max(0, chat + (k ? real / 0.55 : -real / 0.45)));
  if (chat > 0) {
    const e = chat * chat * (3 - 2 * chat), dir = cam.getWorldDirection(new Vector3()).multiplyScalar(6).add(cam.position);
    swing(cam.position.clone(), tcam.pos, drawn, e, cam.position); cam.lookAt(dir.lerp(tcam.look, e));
  }
}

function theEnd() {
  setPlaying(false);
  menu.hidden = true;
  $('end').hidden = false;
  ui.finish(progress);
  $('endBtn').focus({ preventScroll: true });
}

const announce = (a: Adventure, hold: number) => arrive(a.hub.index, hold, (n) => sound.play(n ? 'clack' : 'flip'));

/** Five hats: they light up over the gate one at a time, something heavy lets go, and it opens. The same in every hub. */
function openGate(a: Adventure) {
  const g = a.hub.gate.pos, P = (x: number, y: number, z: number) => new Vector3(g.x + x, g.y - 3 + y, g.z + z), at = (was: number, now: number, t: number) => was < t && now >= t;
  a.held = true; a.lamps = 0;
  const earth = new Color([0xdca878, 0xd8ccb8, 0x9a88b4, 0x6f8f90][a.hub.index]);
  const dust = (n: number, v: number, s: number) => { const was = fx.tint; fx.tint = earth; for (let i = 0; i < n; i++) fx.puff(P(((i + Math.random()) / n - 0.5) * 9.4, 0.15 + Math.random() * 0.3, 0.6), new Vector3((Math.random() - 0.5) * v, 0.5 + Math.random() * v * 0.5, v * (0.3 + Math.random() * 0.7)), s * (0.5 + Math.random()), 0.5 + Math.random() * 0.5); fx.tint = was; };
  shoot(
    { set: 'gate', from: P(-5.6, 7, 6.4), to: P(3.2, 8, 7.2), look: P(-3.4, 9, 0), pan: P(2.6, 9.1, 0), hold: 2.5, act: (w, t) => { for (let i = 0; i < 5; i++) if (at(w, t, 0.45 + i * 0.34)) { a.lamps = i + 1; sound.play('star', '', i + 1); fx.burst(P((i - 2) * 1.7, 9.6, 0.9), i === 4 ? 22 : 9, i === 4 ? 7 : 4, 0.13); if (i === 4) jolt = 0.7; } } },
    { set: 'gate', from: P(-3.6, 0.7, 5.4), to: P(-3.2, 0.8, 4.9), look: P(0.6, 3.6, 0), hold: 1.15, act: (w, t) => { for (const k of [0.12, 0.62]) if (at(w, t, k)) { sound.play('clunk'); jolt = k > 0.5 ? 1 : 0.6; dust(16, 2.5, 0.2); input.rumble(0.7, 0.3, 120); } } },
    { set: 'gate', from: P(1.6, 1.1, 9), to: P(0.4, 2.7, 17.5), look: P(0, 3.4, 0), pan: P(0, 4.2, 0), hold: 3.5, act: (w, t) => {
      if (at(w, t, 0.15)) { a.held = false; sound.play('grindOpen'); }
      if (t < 2.5 && Math.floor(w * 11) !== Math.floor(t * 11)) { dust(9, 2.6, 0.34); jolt = 0.22; }
      if (at(w, t, 2.55)) { sound.play('clunk'); sound.play('reveal'); jolt = 1; dust(46, 6.5, 0.5); fx.ring(P(0, 0.1, 1.4), 7); input.rumble(1, 0.6, 260); }
    } });
}
/** The game camera's own lens, while a shot borrows it. */
let ownFov = 0;
/** Shakes a camera that is on rails. */
let jolt = 0;

function storyBeat(e: GameEvent, a: Adventure) {
  const p = a.p;
  switch (e.type) {
    case 'hat': {
      celebrate(e.pos, 0); input.rumble(0.5, 0.8, 260);
      ui.bump();
      keep();
      break;
    }
    case 'patch': celebrate(e.pos, 1 + a.hub.index); dress(hero, false); owed = golden(progress).hat; keep(); break;
    case 'pinned': hero.kick(7); fx.burst(e.pos.clone().setY(e.pos.y + 0.8), 22, 6, 0.14); dress(hero, false); owed = golden(progress).hat; keep(); if (golden(progress).poncho) { fx.burst(e.pos.clone().setY(e.pos.y + 1), 46, 9, 0.18); fx.ring(e.pos, 5); sound.play('open'); input.rumble(0.6, 0.9, 300); } break;
    case 'talk': input.rumble(0.3, 0.4, 90); break;
    case 'reveal': {
      fx.burst(e.pos, 14, 5, 0.15);
      const off = e.pos.clone().sub(p.pos).setY(0); if (off.length() < 1) off.set(0, 0, -1); off.setLength(7);
      if (e.pos.distanceTo(p.pos) > 9) shoot({ from: e.pos.clone().sub(off).setY(e.pos.y + 3.5), look: e.pos, hold: 1.5 });
      break;
    }
    case 'open': {
      // Small doors open where you can see them. Only the hub's gate is worth cutting away for.
      if (!e.power) { fx.burst(e.pos, 12, 5, 0.15); break; }
      openGate(a);
      break;
    }
    case 'bell': fx.burst(e.pos, 12, 5, 0.15); input.rumble(0.6, 0.6, 120); break;
    case 'begin':
      if (a.quick) break;
      shoot(...a.hub.boss.intro().map((q) => ({ ...q, live: true })));
      ui.banner(e.label!, 3.6, 'boss');
      break;
    case 'hurt': hero.onMove('Hurt'); camera.shake(0.7); hitStop = 0.09; fx.burst(e.pos.clone().setY(e.pos.y + 0.8), 14, 6, 0.13); input.rumble(0.9, 0.7, 220); flash(); break;
    case 'lose': resetView(a.hub.boss.facing); fade(1, 0); requestAnimationFrame(() => fade(0, 0.5)); break;
    case 'windup': break;
    case 'charge': camera.shake(0.2); break;
    case 'horn': camera.shake(0.25); break;
    case 'cut': resetView(p.facing); fade(0.8, 0); requestAnimationFrame(() => fade(0, 0.35)); break;
    case 'boost': hero.kick(6); fx.burst(e.pos, 10, 5, 0.12); input.rumble(0.2, 0.7, 140); break;
    case 'bossHit': if (!e.power && a.hub.boss.outro) shoot(...a.hub.boss.outro().map((q) => ({ ...q, live: true }))); break;
    case 'splash': fx.burst(e.pos, Math.round(26 * e.power), 9 * e.power, 0.24); fx.ring(e.pos, 3.4 * e.power); camera.shake(0.2 * e.power); break;
    case 'note': hush = 2.5; fx.ring(e.pos.clone().setY(e.pos.y + 0.6), 2.6); break;
    case 'strain': fx.burst(e.pos, 7, 8, 0.09); camera.shake(0.18); break;
    case 'smash': fx.burst(e.pos.clone().setY(e.pos.y + 1), 26, 9, 0.26); camera.shake(0.5); break;
    case 'boom': fx.burst(e.pos.clone().setY(e.pos.y + 1), 40, 12, 0.4); fx.ring(e.pos, 7); camera.shake(1); hitStop = 0.12; input.rumble(1, 1, 300); break;
    case 'bossStun': camera.shake(0.55); fx.burst(e.pos, 14, 6, 0.2); break;
    case 'crumble': camera.shake(0.4); break;
    case 'poof': fx.burst(e.pos.clone().setY(e.pos.y + 1), 40, 9, 0.35); break;
    case 'win': keep(); break;
    case 'gear': hero.onMove('Triple jump'); dress(hero, false); fx.burst(e.pos, 26, 8, 0.16); hitStop = 0.5; keep(); break;
    // Down through the clouds, once, and round behind you so you see where it lands.
    case 'ship': {
      const d = a.hub.dock!, S = Math.sin(d.yaw), C = Math.cos(d.yaw), P = (f: number, r: number, u: number) => new Vector3(d.pos.x + S * f - C * r, d.pos.y + u, d.pos.z + C * f + S * r);
      const eye = p.pos.clone().setY(p.pos.y + 2.2), way = d.pos.clone().sub(eye).setY(0).normalize(); eye.addScaledVector(way, -3.4);
      shoot({ from: eye, look: P(-46, 0, 34), pan: P(-6, 0, 9), hold: DOWN * 0.52, live: true }, { from: P(-13, 7.5, 2.2), to: P(-12.4, 7, 2.6), look: P(0, 0, 10), pan: P(0, 0, 2.4), hold: DOWN * 0.48 + 2.1, live: true });
      break;
    }
    case 'board': {
      if (leaving) break;
      leaving = hero.gone = true; hero.root.visible = false;
      const d = a.hub.dock!, S = Math.sin(d.yaw), C = Math.cos(d.yaw), P = (f: number, r: number, u: number) => new Vector3(d.pos.x + S * f - C * r, d.pos.y + u, d.pos.z + C * f + S * r), home = a.hub.index === BONUS;
      shoot(home ? { from: P(-14, 6.5, 3), to: P(-15, 6, 4), look: P(0, 0, 3), pan: P(4, 0, 6), hold: 9, live: true } : { from: P(-13, 9, 2.6), to: P(-14.5, 8.6, 1.6), look: P(0, 0, 2.6), pan: P(18, 0, 26), hold: 9, live: true });
      if (!home) progress.from = a.hub.index;
      keep();
      setTimeout(() => { if (game === a) fade(1, 0.7); }, 2700);
      setTimeout(() => { if (game === a) goHub(home ? progress.from ?? 0 : BONUS, !home); }, 3450);
      break;
    }
    case 'leave': {
      if (leaving) break;
      leaving = true;
      const i = a.hub.index;
      keep();
      fade(1, 1.6);
      setTimeout(() => { if (game !== a) return; if (i === 2) { theEnd(); goHub(2); } else if (i + 1 < HUB_COUNT) goHub(i + 1, true); else goHub(i); }, 1700);
      break;
    }
  }
}
function flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }

enter(new Adventure(buildHub(Math.min(progress.hub, HUB_COUNT - 1)), tuning, progress));
dress();
resetView(game.level.spawnFacing);

// ───────────────────────────── Feedback ─────────────────────────────

let callT = 0;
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
  const a = story();
  if (a) storyBeat(e, a);
  switch (e.type) {
    case 'jump': case 'spring':
      hero.onMove(e.move!);
      fx.burst(e.pos, e.move === 'Jump' ? 5 : 9, 2.6, 0.15);
      if (e.type === 'spring') { fx.ring(e.pos, 2.2); input.rumble(0.3, 0.6, 120); }
      break;
    case 'lasso': hero.kick(4); hero.onMove('Lasso'); input.rumble(0.2, 0.5, 70); break;
    case 'wallrun': hero.kick(3); fx.burst(e.pos.clone().addScaledVector(p.wallN, -0.3), 5, 1.5, 0.11); input.rumble(0.2, 0.4, 80); break;
    case 'roll': hero.kick(-6 * e.power); fx.burst(e.pos, 8, 3, 0.14); break;
    case 'bonk': hero.kick(-12 * e.power); fx.burst(e.pos.clone().setY(e.pos.y + 0.5), 8, 4, 0.13); camera.shake(e.power * 0.6); input.rumble(0.6 * e.power + 0.2, 0.3, 100); break;
    case 'bounce': hero.kick(-10); hero.onMove('Bounce'); fx.burst(e.pos, 10, 4, 0.13); fx.ring(e.pos, 1.7); input.rumble(0.4, 0.5, 90); break;
    case 'fling': hero.kick(9); hero.onMove('Launch'); fx.burst(e.pos, 14, 5, 0.16); fx.ring(e.pos, 2.6); camera.shake(0.3); input.rumble(0.6, 0.6, 200); break;
    case 'glide': hero.kick(3.5); break;
    case 'grind': hero.onMove('Rail grind'); hero.kick(-9); fx.burst(e.pos, 7, 3, 0.09); input.rumble(0.3, 0.6, 100); break;
    case 'dive': hero.onMove('Dive'); fx.burst(e.pos, 6, 2, 0.14); break;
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
    case 'wallTouch': fx.burst(e.pos.clone().setY(e.pos.y + 0.6), 4, 1.4, 0.11); break;
    case 'ledge': hero.kick(3); input.rumble(0.15, 0.4, 60); break;
    case 'zap': fx.burst(e.pos.clone().setY(e.pos.y + 0.7), 16, 6, 0.12); camera.shake(0.5); input.rumble(0.8, 0.4, 140); break;
    case 'respawn': resetView(a ? p.facing : undefined); if (a) { fade(0.9, 0); requestAnimationFrame(() => fade(0, 0.35)); } break;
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
  view.renderer.setPixelRatio(sharpness(grade, w, h, devicePixelRatio));
  view.renderer.setSize(w, h, false);
  camera.cam.aspect = w / h;
  // Keep the player centred in what's left of the screen beside the tuning panel.
  const covered = panel.hidden || w < 720 ? 0 : panel.offsetWidth;
  if (covered) camera.cam.setViewOffset(w, h, covered / 2, 0, w, h); else camera.cam.clearViewOffset();
  camera.cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
applyQuality();

const drawn = new Vector3();

function tick() {
  const p = game.player;
  game.step(shots.length ? { ...IDLE } : input.intent(camera.yaw));
  if (p.stepPop) hero.addPop(p.stepPop);
  if (settings.arcs) {
    const air = !p.grounded && p.state !== 'ledge' && p.state !== 'mantle';
    if (air) fx.plot(p.pos, p.vel.y, tuning.apexSpeed, !wasAir);
    wasAir = air;
  }
  const now = game;
  for (const e of game.events.splice(0)) { react(e); if (game !== now) return; }
}

/** Works out how much to draw, from the player's choice or from how the frames are running. */
function applyQuality() {
  const level = settings.quality === 'auto' ? tempo.level : FIXED[settings.quality]; grade = LEVELS[level];
  document.body.classList.toggle('plain', !grade.grain); view.setQuality(grade); resize();
}
function steady(real: number) {
  if (playing && !document.hidden && real < 1) pacing += (real - pacing) * (pacing ? 0.02 : 1);
  if (!playing || document.hidden || settings.quality !== 'auto') { tempo.hold(0.3); return; }
  if (tempo.feed(real)) { save('pace', tempo.level); applyQuality(); }
}
function frame(now: number) {
  requestAnimationFrame(frame);
  const since = Math.max(0, (now - last) / 1000), real = Math.min(0.1, since); steady(since);
  last = now;
  step = real; update(real);
  band(real);
  draw();
}
/** The soundtrack steps back for the films, which have a band of their own, for a fanfare, and for anything you have to listen to. */
let hush = 0, step = 0;
function band(real: number) {
  const a = story(); hush = Math.max(0, hush - real);
  // Listening to one thing at a time.
  if (!playing && !$('soundsPane').hidden && list.open) { const j = jukebox.on; music.update(real, sound.ctx, { hub: j?.hub ?? Math.max(0, music.song), boss: !!j?.boss, far: false, level: j ? 1 : 0 }); return; }
  jukebox.on = null;
  music.update(real, sound.ctx, { hub: a ? a.hub.index : 0, boss: !!a && a.mode === 'fight', far: !playing, level: film ? 0 : !playing ? 0.55 : cheer || hush > 0 ? 0.12 : a?.talk ? 0.6 : 1 });
}
function draw() {
  if (!playing && $('end').hidden) { title.render(view.renderer, step); list.hints(input.device, !!everPlayed); return; }
  view.renderer.render(film && !film.outside ? film.set : view.scene, camera.cam);
}

function update(real: number) {
  const look = input.poll(real); prompts.device = input.device;
  let p = game.player;
  const a = story();
  if (film && a) {
    if (playing) { film.play(real, (n, q) => sound.play(n, '', q)); if (film.over || (film.t > 0.6 && input.skip())) cut(); }
    if (film) {
      if (film.outside) { if (playing) a.idle(real); drawn.copy(p.pos); view.bare = true; view.update(playing ? real : 0, 1, game, drawn, camera.cam, hero.hands[0]); hero.root.visible = false; }
      film.frame(camera.cam, !settings.shake);
      ui.update(real, a); hud();
      return;
    }
  }
  view.bare = false;
  const shot = shots[0];
  if (shot && playing && !cheer) {
    const was = shot.t, skip = was > 0.25 && input.skip(); shot.t += real; if (!skip) shot.act?.(was, shot.t);
    if (shot.t > shot.hold || skip) { shots.shift(); if (skip && shot.set) shots = shots.filter((q) => q.set !== shot.set); if (!shots.length) { camera.snap(p.pos, camera.yaw); hero.reset(p); } }
  }
  // However it ended, the gate is open now.
  if (a && (a.held || a.lamps >= 0) && !shots.some((q) => q.set === 'gate')) { a.held = false; a.lamps = -1; }
  hitStop = Math.max(0, hitStop - real);
  if (cheer && playing) { const was = cheer.t; cheer.t += real; if (!cheer.what && was < Character.ON && cheer.t >= Character.ON) hatsOn(); if (cheer.t > CHEER || (cheer.t > 1.8 && input.skip())) { cheer = null; input.drain(); hero.reset(p); hero.cheer(0, -1, drawn, 0); } }
  if (owed && playing && !cheer && !shot && !a?.talk && p.grounded) { owed = false; if (!hero.gilded) celebrate(p.pos, 0); }
  if (a) a.quiet = !film && !struck && !cheer && !shot && !owed && !near;
  const frozen = !!shot && !shot.live || !!cheer;
  const dt = playing && !frozen ? real * settings.timeScale * (hitStop > 0 ? 0.06 : 1) : 0;
  if (playing && frozen) a?.idle(real);
  if (playing) {
    camera.rotate(look.x, look.y);
    acc += dt;
    while (acc >= TICK) { acc -= TICK; tick(); }
    p = game.player;
  } else if (!everPlayed) {
    camera.yaw += real * 0.12;
  }
  const alpha = acc / TICK;
  drawn.lerpVectors(p.prev, p.pos, alpha);

  if (cheer) hero.cheer(playing ? real : 0, cheer.t, drawn, Math.atan2(cheerCam.way.x, cheerCam.way.z), cheer.what); else hero.update(dt, p, drawn);
  camera.watch = a && a.mode === 'fight' ? a.hub.boss.focus : null;
  camera.alert = !!a?.hub.boss.alert; camera.roams = !!a?.hub.boss.roams; camera.tall = !!a?.hub.boss.tall;
  camera.peer = a ? a.peer : 0;
  camera.gaze = a ? a.gaze : null;
  camera.stage = a ? a.stage : null;
  if (ownFov) { camera.cam.fov = ownFov; ownFov = 0; camera.cam.updateProjectionMatrix(); }
  camera.update(playing ? dt : real, p, drawn, game.world);
  if (shots.length && playing && !cheer) {
    const q = shots[0], k = Math.min(1, q.t / q.hold), e = k * k * (3 - 2 * k);
    camera.cam.position.copy(q.from).lerp(q.to ?? q.from.clone().lerp(q.look, 0.08), e);
    const c = camera.cam, at = q.pan ? q.look.clone().lerp(q.pan, e) : q.look;
    // A narrow screen gets a wider lens, and at the gate the camera stands back as well.
    if (c.aspect < 1.6) {
      const want = Math.tan(c.fov * Math.PI / 360) * 1.6, wide = Math.min(q.set ? 88 : 100, Math.atan(want / c.aspect) * 360 / Math.PI); ownFov = c.fov; c.fov = wide; c.updateProjectionMatrix();
      if (q.set) { const y = c.position.y; c.position.sub(at).multiplyScalar(Math.max(1, want / (Math.tan(wide * Math.PI / 360) * c.aspect))).add(at).setY(y); }
    }
    c.lookAt(at);
    jolt *= Math.exp(-7 * real); if (jolt > 0.01 && settings.shake) { const w = performance.now() * 0.06; camera.cam.position.y += Math.sin(w) * jolt * 0.16; camera.cam.rotateZ(Math.sin(w * 1.3) * jolt * 0.012); }
  }
  if (back < 1 && playing) {
    back = Math.min(1, back + real / 1.1); const e = back * back * (3 - 2 * back), c = camera.cam, dir = c.getWorldDirection(new Vector3()).multiplyScalar(5).add(c.position);
    swing(lens.pos, c.position.clone(), drawn, e, c.position); c.lookAt(lens.look.clone().lerp(dir, e)); c.fov = lens.fov + (c.fov - lens.fov) * e; c.updateProjectionMatrix();
    if (struck && struck.clear(1 - back * 3)) { struck.dispose(); struck = null; }
  }
  talking(real, a, camera.cam); closeUp(playing ? real : 0, camera.cam);
  hero.setOpacity(chat > 0.5 || near > 0 || back < 1 ? 1 : Math.min(1, Math.max(0.15, (camera.arm - 0.9) / 1.6)));
  view.update(dt, alpha, game, drawn, camera.cam, hero.hands[0]);

  // Continuous dust for anything that scrapes.
  dust += dt;
  if (dust > 0.03) {
    dust = 0;
    const s = p.state, back = new Vector3(-p.vel.x * 0.12, 0.7, -p.vel.z * 0.12);
    if (s === 'skid' || ((s === 'slide' || s === 'belly') && p.speed > 4) || s === 'steep') fx.puff(drawn.clone().setY(drawn.y + 0.08), back, 0.17, 0.4);
    else if (s === 'wall' && p.vel.y < -1) fx.puff(drawn.clone().addScaledVector(p.wallN, -0.34).setY(drawn.y + 0.9), new Vector3(p.wallN.x, 0.8, p.wallN.z), 0.1, 0.35);
  }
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
    if (scrape > 0.09) { scrape = 0; sound.play('scrape', '', Math.min(1.2, p.vel.length() / tuning.railMax)); if (a?.stage?.fov && (gust = (gust + 1) % 3) === 0) sound.play('rush', '', Math.min(1.4, p.vel.length() / 30)); }
  }
  const fast = Math.min(1, Math.max(0, (Math.hypot(p.vel.x + p.base.x, p.vel.z + p.base.z) - tuning.runSpeed * 1.08) / 4));
  fx.update(frozen && playing ? real : dt, new Vector3(drawn.x, drawn.y + 0.75, drawn.z), fast, camera.cam);

  // Ghost
  const best = rival();
  const step = GHOST_EVERY * TICK, gi = Math.floor(game.trialTime / step);
  ghost.visible = game.running && !!best && gi * 4 + 7 < best.track.length;
  if (ghost.visible) {
    const t = best!.track, k = game.trialTime / step - gi, a = gi * 4;
    ghost.position.set(t[a] + (t[a + 4] - t[a]) * k, t[a + 1] + (t[a + 5] - t[a + 1]) * k, t[a + 2] + (t[a + 6] - t[a + 2]) * k);
    ghost.rotation.y = t[a + 3];
    const near = ghost.position.distanceTo(drawn);
    ghost.visible = near > 0.6;
  }

  // HUD
  if (a?.clock && playing) {
    const left = a.clock.left, beat = left < 5 ? 0.25 : left < 10 ? 0.5 : 1, n = Math.floor(left / beat);
    if (n !== lastBeat) { lastBeat = n; sound.play('clock', '', left < 5 ? 0 : 1); }
  }
  $('trial').hidden = !game.running && callT <= 0;
  if (game.running) $('clock').textContent = game.trialTime.toFixed(2);
  else if (game.finished) $('clock').textContent = game.finished.time.toFixed(2);
  if (!game.running && !game.finished) $('trial').hidden = true;
  $('ring').textContent = game.running ? `Ring ${game.gate} of ${game.gates.length - 1}${game.falls ? `, ${game.falls} ${game.falls === 1 ? 'fall' : 'falls'}` : ''}` : '';
  splitT -= real; if (splitT <= 0) { $('split').textContent = ''; $('split').className = ''; }
  callT -= real; if (callT <= 0) $('call').classList.remove('on');
  ui.update(real, a);
  hud();
  if (settings.telemetry && playing) telemetry();
}
function hud() {
  const k = story()?.talk ?? null;
  const cine = shots.length > 0 || !!film; $('hud').classList.toggle('cine', cine); document.body.classList.toggle('cine', cine);
  $('hud').classList.toggle('chat', !!k);
  $('touch').hidden = input.device !== 'touch' || !playing || cine || !!k;
  $('skip').hidden = !playing || !!cheer || !(film || shots[0]?.set);
  const how = input.device === 'touch' ? '' : NAMES[input.device].jump; if (how !== reel) { reel = how; $('skipKey').textContent = how; $('skipKey').hidden = !how; }
  ui.talk(k);
}
$('menuText').textContent = rules.free ? 'Go anywhere you like. Any five hats in a hub open the way to its boss.' : 'Find any five hats in a hub to open the way to its boss.';
dress(title.hero); list.reset();
showBest();
// The sound list is a workbench, so the public site only has it at #sounds.
if (location.hostname.endsWith('joeferber.com') && location.hash !== '#sounds') $('soundsBtn').hidden = true;
document.body.classList.add('ready');
requestAnimationFrame(frame);

// A handle for automated playtests and console tinkering.
const handle = { announce, camera, title, list, input, music, sound, tuning, settings, hero, progress, setPlaying, startCourse, goHub, update, skipShots: () => { shots = []; cheer = null; near = 0; hero.cheer(0, -1, drawn, 0); cut(); back = 1; struck?.dispose(); struck = null; }, roll, cut, draw };
Object.defineProperties(handle, { game: { get: () => game }, view: { get: () => view }, fx: { get: () => fx }, fading: { get: () => fadeAt }, shots: { get: () => shots.length }, cheering: { get: () => !!cheer }, film: { get: () => film } });
Object.assign(window, { gym: handle });
