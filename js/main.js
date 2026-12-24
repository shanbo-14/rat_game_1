// 遊戲主程式：輸入、動作、鏡頭、夜晚流程、介面。
import * as THREE from '../vendor/three.module.min.js';
import { loadSkin, Critter, SPECIES, ORDER, damp } from './critter.js';
import { SHELLED } from './food.js';
import { ROUTES, TUBE_R, DOME } from './tubes.js';
import { World, B, DECK, RAMP, rampY, CAGE, TABLE, PILE, DOOR, WHEEL, HOUSE, LOG, SAND, BOWL, SPOUT, BOOK, ROPE } from './world.js';
import { audio } from './audio.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const touch = matchMedia('(pointer:coarse)').matches, lite = touch || innerWidth < 760;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const angTo = (a, b) => ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
document.body.classList.toggle('touch', touch);

// ---- 存檔：先存本機，連得到 Python 伺服器時再同步 ----
const KEY = 'after-lights-out.v1';
const fresh = () => ({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2), species: 'syrian', nights: 0, dist: 0, seeds: 0, best: 0, muted: false, at: 0 });
let save = fresh(), online = false;
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (!SPECIES[save.species]) save.species = 'syrian';
function store() {
  save.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
  if (online) fetch('api/save/' + save.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(save), keepalive: true }).catch(() => {});
}
async function sync() {
  if (window.STATIC_BUILD) return;
  try {
    const r = await fetch('api/save/' + save.id); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return;
    online = true; const s = await r.json(); if (s && s.at > save.at) { save = { ...save, ...s }; if (state === 'title') pick(save.species); }
  } catch {}
}

// ---- 畫面 ----
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#start').textContent = '這個瀏覽器不支援 WebGL，沒辦法開始'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .05, 90);
{ // 簡單的環境反射：一盞暖燈、一扇冷窗
  const e = new THREE.Scene(); e.background = new THREE.Color('#9d8d7c');
  const b = (c, i, x, y, z, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, .2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  b('#ffe2b4', 12, -5, 6, 5, 3); b('#eaf4ff', 7, 7, 4, -6, 5); b('#fff', 3, 0, 8, 0, 6); b('#fff', 4, 6, 3, 6, 2);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(e, .04).texture; scene.environmentIntensity = .5;
}
let dpr = Math.min(devicePixelRatio || 1, lite ? 1.6 : 2);
const layers = lite ? 10 : 14;
let detail = 1, strandMax = 0;

function portraits() {
  const s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = .6;
  s.add(new THREE.HemisphereLight('#fff4ea', '#8a786c', 1.2)); const d = new THREE.DirectionalLight('#ffe6c4', 2.4); d.position.set(-2, 4, 4); s.add(d);
  const c = new THREE.PerspectiveCamera(24, 1, .1, 20); renderer.setPixelRatio(1); renderer.setSize(200, 200, false); renderer.setClearColor(0, 0);
  for (const k of ORDER) {
    const cr = new Critter(k, 10, 14000); cr.fur.material.alphaToCoverage = false; for (let i = 0; i < 12; i++) cr.update(.05, { act: 'idle' }); cr.lookY = cr.lookP = 0; cr.lookT = 9; for (let i = 0; i < 20; i++) cr.update(.05, { act: 'idle' }); cr.eyes.forEach(e => e.scale.y = 1);
    cr.root.scale.setScalar(1); cr.root.rotation.y = .62; s.add(cr.root); const L = Math.abs(SPECIES[k].muzzle.c[2]); c.position.set(.12, 1.0, 3.35 + L * .55); c.lookAt(.12, .47, .1); renderer.render(s, c);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pet'; b.dataset.k = k; b.setAttribute('role', 'radio');
    const v = document.createElement('canvas'); v.width = v.height = 200; v.getContext('2d').drawImage(renderer.domElement, 0, 0);
    const n = document.createElement('span'); n.textContent = SPECIES[k].name; let pic = v; if (k === 'syrian') { pic = new Image(); pic.src = 'img/syrian.jpg'; pic.alt = ''; } b.append(pic, n); b.onclick = () => { pick(k); audio.squeak(SPECIES[k].voice); };
    b.onkeydown = e => { const m = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!m) return; e.preventDefault(); const nk = ORDER[(ORDER.indexOf(k) + m + ORDER.length) % ORDER.length]; pick(nk); $(`.pet[data-k=${nk}]`).focus(); };
    $('#pets').append(b); cr.dispose();
  }
}

// ---- 狀態 ----
let state = 'title', pet, world, T = 0;
const h = { p: new THREE.Vector3(LOG.x, 4, LOG.z), yaw: .75, vy: 0, speed: 0, mode: 'free', climb: null, push: 0, bury: 0, one: null, oneT: 0, flat: false, sleep: false, slept: false, stretch: 0, tick: 0, spin: 0, spinDir: 1, zone: 'cage', pouch: [], act: 'idle' };
const need = { food: 80, water: 80, energy: 90, clean: 85 };
const camS = { yaw: .5, pitch: .22, dist: 5.2, fp: false, tgt: new THREE.Vector3(), idle: 9, shift: 0, shiftY: 0 };
const keys = new Set(), hold = new Set(), joy = { x: 0, y: 0, on: false };
let night, human, hand = null, hintKey = '', toastT = 0;

function pick(k) {
  save.species = k; const old = pet; pet = new Critter(k, layers, lite ? 32000 : 90000); strandMax = pet.hair.geometry.instanceCount; pet.hair.geometry.instanceCount = Math.round(strandMax * detail); scene.add(pet.root); if (old) { old.dispose(); while (h.pouch.length > SPECIES[k].pouch) spit(); }
  $$('.pet').forEach(b => { const on = b.dataset.k === k; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  const s = SPECIES[k]; $('#petName').textContent = s.name; $('#petNote').textContent = s.note; $('#pouchLabel').textContent = s.hasPouch ? '頰囊' : '嘴裡';
  $$('[data-pouch]').forEach(e => e.textContent = s.hasPouch ? '塞頰囊' : '叼起來'); pet.poke();
  if (night) { night.tasks = makeTasks(night.plan, night.tasks); drawTasks(); }
  store(); drawHud();
}
// 任務庫：[在哪裡做, 可能的目標量, 說明]。每個晚上隨機抽一組
const TASKS = {
  run: ['cage', () => [60, 80, 100, 140], n => `在滾輪上跑 ${n} 公尺`],
  laps: ['cage', () => [8, 12, 18], n => `讓滾輪轉 ${n} 圈`],
  drink: ['cage', () => [1], () => '喝飽水'],
  eat: ['cage', () => [3, 4, 5], n => `吃掉 ${n} 份食物`],
  pouch: ['cage', () => [1], (n, s) => s.hasPouch ? '把頰囊塞滿' : '叼滿一嘴食物'],
  stash: ['cage', s => s.hasPouch ? [5, 8, 10] : [3, 4, 5], n => `在平台底下囤 ${n} 顆食物`],
  bath: ['cage', () => [1], (n, s) => s.sand ? '洗一次沙澡' : '在墊材上打個滾'],
  roof: ['cage', () => [1], () => '爬上二樓平台'],
  bury: ['cage', () => [1], () => '鑽進墊材底下走一段'],
  tube: ['cage', () => [1, 2], n => n > 1 ? `穿過透明管道 ${n} 次` : '走一趟透明管道'],
  table: ['out', () => [1], () => '溜出小門，到餐桌上'],
  cloth: ['out', () => [1], () => '鑽到格紋桌布底下'],
  pile: ['out', () => [1], () => '掉進衣服堆'],
  clothes: ['out', () => [1], () => '鑽進衣服堆裡面'],
  hide: ['out', () => [1], () => '躲過一次人類巡房'],
};
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
// 籠子裡 5 件、其他 3 件；盡量和上一晚不一樣。[任務, 目標量用的亂數]
function newPlan(last = []) {
  const of = place => Object.keys(TASKS).filter(k => TASKS[k][0] === place); let keys;
  for (let i = 0; i < 30; i++) {
    const wheel = shuffle(['run', 'laps'])[0], cage = shuffle(of('cage').filter(k => k !== 'run' && k !== 'laps').concat(wheel)).slice(0, 5);
    keys = shuffle(cage.concat(shuffle(of('out')).slice(0, 3)));
    if (keys.filter(k => last.includes(k)).length <= 4) break;
  }
  return keys.map(k => [k, Math.random()]);
}
function makeTasks(plan, old) {
  const s = SPECIES[save.species], o = {};
  for (const [k, r] of plan) {
    const [, options, text] = TASKS[k], list = options(s), n = list[Math.floor(r * list.length)], was = old?.[k];
    o[k] = { t: text(n, s), n, v: !was ? 0 : was.v >= was.n ? n : Math.min(was.v, n) };
  }
  return o;
}
function done(k, v = 1, abs) {
  const t = night?.tasks[k]; if (!t || t.v >= t.n) return; const was = Math.floor(t.v); t.v = Math.min(t.n, abs ? v : t.v + v);
  if (t.v >= t.n) { audio.chime(); toast('完成：' + t.t); pet.poke(); world.puff('heart', h.p.clone().setY(h.p.y + 1), 3, { up: 1.2, sp: .4 }); drawTasks(); } else if (Math.floor(t.v) !== was) drawTasks();
}
function newNight() {
  const plan = newPlan(save.lastTasks); save.lastTasks = plan.map(p => p[0]); night = { t: 0, plan, tasks: makeTasks(plan), laps: 0, dist: 0, seeds: 0, caught: 0, bath: 0, drank: 0, buryD: 0 };
  human = { s: 'idle', t: 65 }; world.restock(); drawTasks();
}
const NIGHT = 540; // 一晚的秒數（22:00 到 06:00）

function start() {
  audio.start(); audio.mute(save.muted); state = 'play'; document.body.dataset.state = 'play'; $('#title').inert = true; $('#hud').inert = false; if (!night) newNight();
  camS.dist = lite ? 6.4 : 6; camS.pitch = .42; camS.idle = 0; $('#view').focus(); toast(touch ? '左下角拖曳走路，畫面其他地方拖曳轉鏡頭' : 'WASD 走路，拖曳轉鏡頭，H 看按鍵', 5); store();
}
function dawn() {
  state = 'dawn'; hold.clear(); keys.clear(); save.nights++; const n = Object.values(night.tasks).filter(t => t.v >= t.n).length; save.best = Math.max(save.best, n); store();
  $('#dawnTitle').textContent = n >= 7 ? '天亮了，忙壞了' : n >= 4 ? '天亮了，睡吧' : '天亮了';
  $('#dawnBody').innerHTML = ''; for (const [a, b] of [['完成的事', `${n} / ${Object.keys(night.tasks).length}`], ['滾輪', `${Math.floor(night.laps)} 圈・${Math.round(night.dist)} 公尺`], ['吃掉', `${night.seeds} 顆`], ['被人類抱回去', `${night.caught} 次`], ['總共過了', `${save.nights} 晚`]]) { const d = document.createElement('div'); d.innerHTML = `<dt>${a}</dt><dd>${b}</dd>`; $('#dawnBody').append(d); }
  $('#dawn').showModal();
}
function nextNight() { $('#dawn').close(); state = 'play'; newNight(); need.food = Math.max(need.food, 60); need.water = Math.max(need.water, 60); need.energy = 95; h.sleep = h.flat = h.slept = false; h.stretch = STRETCH; if (h.mode === 'tube') h.mode = 'free'; if ((h.zone !== 'cage' || h.dome || h.tube) && !hand) { h.tube = null; h.dome = false; h.mode = 'free'; h.zone = 'cage'; h.jump = h.vy = 0; camS.home = false; h.p.set(-.5, B + 1, 1.2); } }

// ---- 介面 ----
function toast(m, s = 2.8) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); toastT = s; }
function drawTasks() {
  const L = $('#tasks'); L.innerHTML = ''; let n = 0, all = 0;
  for (const k in night.tasks) { const t = night.tasks[k], ok = t.v >= t.n; all++; n += ok; const li = document.createElement('li'); li.className = ok ? 'ok' : ''; li.textContent = t.t; if (!ok && t.n > 1) { const i = document.createElement('i'); i.textContent = `${Math.floor(t.v)}/${t.n}`; li.append(i); } L.append(li); }
  $('#taskN').textContent = `${n}/${all}`;
}
function drawHud() {
  for (const k in need) { const e = $('#n-' + k); if (e) { e.style.setProperty('--v', need[k] / 100); e.classList.toggle('low', need[k] < 22); e.setAttribute('aria-valuenow', Math.round(need[k])); } }
  const c = SPECIES[save.species].pouch; $('#pouchBar').style.setProperty('--v', h.pouch.length / c); $('#pouchN').textContent = `${h.pouch.length}/${c}`;
  if (night) { const m = 22 * 60 + night.t / NIGHT * 480; $('#clock').textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m / 10) % 6 * 10).padStart(2, '0')}`; }
}
function hint(key, text) {
  const id = key + text; if (id === hintKey) return; hintKey = id; const e = $('#hint'); e.classList.toggle('on', !!key); $$('.act').forEach(b => b.classList.toggle('glow', b.dataset.a === key));
  if (key) { const lab = { KeyE: 'E', KeyQ: 'Q', KeyR: 'R', KeyF: 'F', KeyZ: 'Z' }[key]; e.innerHTML = touch ? '' : lab ? `${key === 'KeyF' && h.zone === 'pile' ? '按' : '按住'} <kbd>${lab}</kbd> ` : ''; e.append(text); }
}
function setMute(m) { save.muted = m; audio.mute(m); $('#bMute').setAttribute('aria-pressed', m); $('#bMute').title = $('#bMute').ariaLabel = m ? '開聲音' : '靜音'; store(); }

// ---- 動作 ----
const on = k => hold.has(k), near = (x, z, r) => Math.hypot(h.p.x - x, h.p.z - z) < r, _v = new THREE.Vector3(), _m = new THREE.Vector3();
const _t = new THREE.Vector3(), _f = new THREE.Vector3(), _n = new THREE.Vector3(), _r = new THREE.Vector3(), _q = new THREE.Quaternion(), _mx = new THREE.Matrix4();
function reachSeed() {
  const s = SPECIES[save.species], mx = h.p.x + Math.sin(h.yaw) * .55 * s.sz, mz = h.p.z + Math.cos(h.yaw) * .55 * s.sz; let b = null, bd = 1.0 * Math.max(.85, s.sz);
  for (const it of world.items) { const p = it.m.position, d = Math.hypot(p.x - mx, p.z - mz); if (d < bd && Math.abs(p.y - h.p.y) < .7) { bd = d; b = it; } } return b;
}
const canDrink = () => h.zone === 'cage' && near(SPOUT.x, SPOUT.z, 1.35) && h.p.y < B + .5;
const EAT = { sun: 3.4, pump: 3.4, corn: 2.4, crumb: 2 };
function eatStep(dt, item) {
  if (!h.food) { let kind; if (item) { kind = item.kind; world.takeSeed(item); } else kind = h.pouch.pop(); h.food = { kind, k: 0 }; h.tick = 0; }
  const f = h.food, was = f.k, shelled = SHELLED[f.kind]; f.k = Math.min(1, f.k + dt / EAT[f.kind]);
  const gnaw = shelled && f.k < .42;
  if ((h.tick += dt) > (gnaw ? .2 : .13) && !(shelled && f.k >= .42 && f.k < .56)) { h.tick = 0; audio.crunch(); if (!gnaw) world.puff('flake', pet.mouth(_v), 1, { sp: .35, up: .2, g: 6, size: .045, life: .6 }); }
  if (shelled && was < .555 && f.k >= .555) {   // 殼掰開掉下去
    audio.click(); audio.crunch(); const p = pet.mouth(new THREE.Vector3()), rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw);
    for (const sd of [-1, 1]) world.husk(f.kind, p.clone().add(_v.set(rx * sd * .12, -.06, rz * sd * .12)), rx * sd * .7 + Math.sin(h.yaw) * .5, rz * sd * .7 + Math.cos(h.yaw) * .5, sd > 0);
  }
  if (f.k >= 1) { h.food = null; h.ate = .35; need.food = Math.min(100, need.food + 6); night.seeds++; save.seeds++; done('eat'); }
}
// 吃到一半跑掉：還沒剝開的放回地上
function dropFood() {
  const f = h.food; h.food = null; if (!f || f.k > .42) return;
  const sz = SPECIES[save.species].sz; world.dropSeed(h.p.x + Math.sin(h.yaw) * .7 * sz, h.p.y + .3, h.p.z + Math.cos(h.yaw) * .7 * sz, f.kind);
}
// 喝水：轉向水瓶，讓嘴尖正好碰到出水口的滾珠（位置和抬頭高度都用嘴巴實際位置回推）
function lickSpout(dt) {
  const face = Math.PI + clamp(angTo(Math.PI, Math.atan2(SPOUT.x - h.p.x, SPOUT.z - h.p.z)), -.9, .9); h.yaw += angTo(h.yaw, face) * Math.min(1, dt * 8);
  pet.root.position.copy(h.p); pet.root.rotation.set(0, h.yaw, 0); const m = pet.mouth(_v), k = Math.min(1, dt * 7);
  h.p.x += (SPOUT.x - Math.sin(h.yaw) * .055 - m.x) * k; h.p.z += (SPOUT.z - Math.cos(h.yaw) * .055 - m.z) * k;
  h.aim = clamp((h.aim || 0) + (SPOUT.y - m.y) * dt * 6, -.6, 1.5);
}
function spit() {
  const k = h.pouch.pop(); if (!k) return; const s = SPECIES[save.species].sz, f = .75 * s + Math.random() * .25, a = h.yaw + (Math.random() - .5) * .8;
  const it = world.dropSeed(h.p.x + Math.sin(a) * f, h.p.y + .35, h.p.z + Math.cos(a) * f, k); it.vy = 1; if (world.inHouse(h.p) || world.inHouse(it.m.position)) { it.m.position.x = clamp(it.m.position.x, HOUSE.x - 1.25, HOUSE.x + 1.25); it.m.position.z = clamp(it.m.position.z, HOUSE.z - 1.1, HOUSE.z + 1.05); it.home = night; done('stash', world.items.filter(i => i.home === night).length, true); }
}
const STRETCH = 2.4;   // 起床伸懶腰幾秒
const say = (() => { const at = {}; return (k, m) => { if (T - (at[k] ?? -99) > 9) { at[k] = T; toast(m); } }; })();
function wake() { h.sleep = h.flat = false; }
function toggle(k) {
  if (state !== 'play' || h.mode === 'held') return;
  if (k === 'KeyC') { wake(); h.one = 'groom'; h.oneT = 2.6; }
  if (k === 'KeyT') { wake(); h.one = 'shake'; h.oneT = .7; audio.hiss(1800, 1, .15, .5); if (h.zone === 'cage') world.puff('flake', h.p.clone().setY(h.p.y + .5), 6, { sp: 1.4, up: 1.6, g: 5, size: .16 }); need.clean = Math.min(100, need.clean + 1.5); }
  if ((h.mode === 'rope' || h.mode === 'tube') && 'KeyC KeyT KeyX KeyP'.includes(k)) return;
  if ('KeyC KeyT KeyP'.includes(k)) h.stretch = h.slept = 0;
  if (k === 'KeyX' && h.mode !== 'wheel') { h.sleep = !h.sleep; h.flat = false; if (h.sleep) say('sleep', world.inHouse(h.p) ? '平台底下最好睡' : '先瞇一下。在平台底下睡會恢復得更快'); }
  if (k === 'KeyP' && h.mode !== 'wheel') { h.flat = !h.flat; h.sleep = false; if (h.flat) audio.squeak(SPECIES[save.species].voice * .8); }
  if (k === 'KeyV') { camS.fp = !camS.fp; if (camS.fp) { camS.yaw = h.yaw + Math.PI; camS.pitch = 0; } else camS.pitch = .42; $('#bView').setAttribute('aria-pressed', camS.fp); }
  if (k === 'KeyG') callHuman();
}
function poke() { if (h.mode === 'held') return; pet.poke(); if (h.sleep) h.sleep = false; audio.squeak(SPECIES[save.species].voice); world.puff('heart', h.p.clone().setY(h.p.y + 1), 2, { up: 1, sp: .3 }); }

// ---- 人類的手：餵食、抱回籠子 ----
function callHuman() {
  if (hand) return; if (h.zone === 'pile') { toast('這次自己爬回去：走到桌邊垂下來的毛巾底下', 4); return; } if (h.zone !== 'cage') { pickup('人類聽到了，抱你回籠子'); return; }
  if (T < (night.fed ?? -99)) { toast('人類剛加過，先等等'); return; } night.fed = T + 35; toast('人類過來加飼料'); hand = { kind: 'feed', t: 0, n: 0 };
}
function pickup(msg) { if (hand?.kind === 'pick') return; if (hand) world.hand.visible = false; toast(msg, 3.5); hand = { kind: 'pick', t: 0, from: null }; (h.mode === 'wheel' || h.mode === 'tube') && (h.mode = 'free'); wake(); }
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function doHand(dt) {
  if (!hand) return; const g = world.hand, a = hand; a.t += dt; g.visible = true;
  if (a.kind === 'feed') {
    const y = B + 1.7 + 11 * (1 - ease(a.t / 1.1)) + 12 * ease((a.t - 3.1) / 1.1); g.position.set(BOWL.x, y, BOWL.z - .8); g.rotation.z = Math.sin(a.t * 14) * (a.t > 1.1 && a.t < 3 ? .06 : 0);
    if (a.t > 1.2 && a.n < 14 && a.t > 1.2 + a.n * .12) { a.n++; const s = world.dropSeed(BOWL.x + (Math.random() - .5) * .8, B + 1.7, BOWL.z + (Math.random() - .5) * .8); s.vy = -1; audio.hiss(2600, 5, .08, .04); } if (a.t > 4.3) { g.visible = false; hand = null; }
  } else {
    const c = [-.4, B + .35, 1.0];
    if (a.t < 1.1) { if (a.t > .7) { h.mode = 'held'; h.dome = h.dive = h.cover = false; h.under = 0; } g.position.set(h.p.x, h.p.y - .1 + 12 * (1 - ease(a.t / 1.1)), h.p.z); a.from = [h.p.x, h.p.y, h.p.z]; }
    else if (a.t < 4) { h.mode = 'held'; const u = ease((a.t - 1.1) / 2.7), f = a.from, y = f[1] + (c[1] - f[1]) * ease(u * 1.2) + Math.sin(u * Math.PI) * 6; h.p.set(f[0] + (c[0] - f[0]) * ease(u * 1.3 - .3), y, f[2] + (c[2] - f[2]) * ease(u * 1.3 - .3)); g.position.set(h.p.x, h.p.y - .1, h.p.z); }
    else { if (h.mode === 'held') { h.mode = 'free'; h.vy = 0; h.speed = 0; h.zone = 'cage'; pet.poke(); audio.squeak(SPECIES[save.species].voice); } g.position.y += dt * 13; if (a.t > 5.2) { g.visible = false; hand = null; } }
  }
}
const hidden = () => h.zone === 'cage' || (h.zone === 'table' && h.cover) || (h.zone === 'pile' && h.under > .6) || (h.zone === 'table' && Math.abs(h.p.x - BOOK.x) < 1.1 && Math.abs(h.p.z - BOOK.z) < 1.6) || (h.zone === 'pile' && h.flat);
function doHuman(dt) {
  if (hand) return; human.t -= dt;
  if (human.s === 'idle' && human.t < 0) { human.s = 'steps'; human.t = 6; audio.human(); $('#alarm').classList.add('on'); toast(h.zone === 'cage' ? '有腳步聲，人類起來了' : h.mode === 'rope' ? '有腳步聲，快爬上去回籠子，或爬下去趴平' : h.zone === 'pile' ? '有腳步聲，快趴平裝成襪子' : '有腳步聲，快躲到書底下或回籠子', 5); }
  else if (human.s === 'steps' && human.t < 0) { human.s = 'light'; human.t = 6.5; human.out = h.zone !== 'cage'; audio.click(); }
  else if (human.s === 'light') { if (!hidden() && human.t < 5.6) { night.caught++; pickup('被發現了，抱回籠子'); human.s = 'idle'; human.t = 100 + Math.random() * 50; $('#alarm').classList.remove('on'); return; } if (human.t < 0) { audio.click(); human.s = 'idle'; human.t = 85 + Math.random() * 60; $('#alarm').classList.remove('on'); const first = night.tasks.hide && !night.tasks.hide.v; done('hide'); if (!first) toast('人類喝完水，回去睡了'); } }
}

// ---- 爬毛巾：從地板自己回到餐桌 ----
function startRope(u) {
  const i = moveInput(), l = Math.hypot(i.x, i.y) || 1;
  h.mode = 'rope'; h.u = clamp(u, 0, 1); h.ropeIn = { x: i.x / l, y: i.y / l, dir: u < .5 ? 1 : -1 }; h.face = h.ropeIn.dir;
  h.dome = false; h.cover = h.dive = false; h.under = 0; h.zone = 'pile'; h.jump = h.vy = h.air = h.speed = h.bury = h.edge = 0; h.one = null; h.oneT = 0; wake(); camS.home = false;
  if (camS.fp) { camS.yaw = 0; camS.pitch = 0; }
  say('rope', u < .5 ? '抓住了！繼續往上爬' : '抓著毛巾爬下去');
}
function climbRope(dt, inp) {
  // 進來時按著的方向 = 繼續走；放開之後改成「上＝往上、下＝往下」
  let d = 0; const e = h.ropeIn;
  if (e) { if (inp.l < .2) h.ropeIn = null; else { const k = inp.x * e.x + inp.y * e.y; d = k > .3 ? e.dir : k < -.3 ? -e.dir : 0; } }
  if (!h.ropeIn && inp.l >= .2) d = inp.y > .25 ? 1 : inp.y < -.25 ? -1 : 0;
  const L = world.rope.getLength(), v = d * (inp.run ? 2.4 : 1.6) * SPECIES[save.species].speed;
  h.u += v * dt / L; if (d) { h.face = d; need.energy = Math.max(0, need.energy - dt * .3); if ((h.st = (h.st || 0) + Math.abs(v) * dt) > .3) { h.st = 0; audio.step(false); } }
  if (h.u >= 1 && d > 0) return endRope(true);
  if (h.u <= 0 && d < 0) return endRope(false);
  h.u = clamp(h.u, 0, 1); world.rope.getPointAt(h.u, h.p); world.rope.getTangentAt(h.u, _t); h.p.y += -_t.z * .05; h.p.z += _t.y * .05; h.yaw = h.face > 0 ? Math.PI : 0;
  return d !== 0;
}
function endRope(top) {
  h.mode = 'free'; h.ropeLock = true; h.vy = h.air = 0; h.speed = 0;
  if (top) { h.zone = 'table'; h.p.set(ROPE.x, 0, 10.2); h.yaw = Math.PI; done('table'); toast('自己爬回餐桌了！從右邊的斜坡回籠子', 4); }
  else { h.p.set(ROPE.x, world.pileTop(ROPE.x, ROPE.bz + .15), ROPE.bz + .15); h.yaw = 0; }
  return false;
}
// 爬的時候身體貼著毛巾
function orient(dt) {
  const sz = SPECIES[save.species].sz, want = h.mode === 'tube' ? Math.min(sz, 1) : sz; pet.root.scale.setScalar(damp(pet.root.scale.x, want, 8, dt));   // 管子裡身體縮著走
  if (h.mode === 'tube') { pet.root.quaternion.slerp(h.q, 1 - Math.exp(-14 * dt)); return; }
  if (h.mode === 'wheel' && h.ride) { pet.root.quaternion.setFromAxisAngle(_wz, h.ride.th).multiply(_q.setFromAxisAngle(_wy, h.yaw)); return; }
  if (h.mode !== 'rope') { pet.root.rotation.set(0, h.yaw, 0); return; }
  world.rope.getTangentAt(h.u, _t); _f.copy(_t).multiplyScalar(h.face); _n.set(0, -_t.z, _t.y); _r.crossVectors(_n, _f);
  _q.setFromRotationMatrix(_mx.makeBasis(_r, _n, _f)); pet.root.quaternion.slerp(_q, 1 - Math.exp(-14 * dt));
}

// ---- 鑽到布底下 ----
function coverStep(dt) {
  if (h.zone !== 'pile' || h.jump) h.dive = false;
  else if (on('KeyF') && !h.fHeld) { h.dive = !h.dive; audio.hiss(900, .7, .2, .35); if (h.dive) say('dive', '鑽進衣服裡了，再按一次鑽出來'); }
  h.fHeld = on('KeyF'); h.under = damp(h.under || 0, h.dive ? 1 : 0, 3.5, dt); if (h.under > .8) done('clothes');
  const cover = h.zone === 'table' && h.p.y < .5 && world.underNapkin(h.p.x, h.p.z);
  if (cover !== h.cover) { h.cover = cover; audio.hiss(1100, .6, .12, .3); if (cover) { done('cloth'); say('cloth', '鑽到桌布底下了，人類看不到你'); } }
}

// ---- 沙浴 ----
const BATH = 3.6;
function bathe(dt, sand) {
  h.bathT = (h.bathT || 0) + dt; const k = h.bathT % BATH / BATH; h.bathK = k; h.bathSide = Math.floor(h.bathT / BATH) % 2 ? -1 : 1;
  if (k > .2 && k < .84) h.yaw += Math.sin(h.bathT * 3.1) * dt * .9;   // 邊滾邊轉一點方向
  const busy = k < .2 || (k >= .2 && k < .84) || k >= .84, every = k >= .84 ? .05 : .09;
  if (busy && (h.tick += dt) > every) {
    h.tick = 0; const back = k < .2 ? -.5 : 0, p = _v.set(h.p.x + Math.sin(h.yaw) * back, h.p.y + (k >= .84 ? .55 : .12), h.p.z + Math.cos(h.yaw) * back);
    audio.hiss(sand ? 5200 : 2600, .8, .06, .1);
    if (sand) { world.puff('grain', p, k >= .84 ? 3 : 2, { sp: k >= .84 ? 1.9 : 1.1, up: k < .2 ? 1.7 : 1, g: 9, size: .09, life: .55, vx: -Math.sin(h.yaw) * (k < .2 ? 1.6 : 0), vz: -Math.cos(h.yaw) * (k < .2 ? 1.6 : 0) }); if (Math.random() < .35) world.puff('dust', p, 1, { sp: .5, up: .5, g: .4, size: .45, life: .8 }); }
    else world.puff('flake', p, 1, { sp: 1.1, up: 1.2, g: 5, size: .15 });
  }
}

// ---- 滾輪 ----
function spinWheel(d) {
  world.wheelG.rotation.z += d; const laps = Math.abs(d) / (Math.PI * 2); night.laps += laps; save.laps = (save.laps || 0) + laps; done('laps', night.laps, true);
}
function rideWheel(dt, run) {   // 單擺：輪子和鼠一起盪，越盪越小；太快就整圈翻過去
  const R = h.ride, r = WHEEL.r - .06; R.t += dt; R.w += (-2.6 * Math.sin(R.th) - .6 * R.w) * dt; const d = R.w * dt; R.th += d; spinWheel(d); h.spin = -R.w * WHEEL.r;
  h.p.set(WHEEL.x + Math.sin(R.th) * r, WHEEL.y - Math.cos(R.th) * r, WHEEL.z);
  if (R.t > .7 && Math.cos(R.th) > .85 && (run || Math.abs(R.w) < .9)) { h.ride = null; h.wa = Math.atan2(Math.sin(R.th), Math.cos(R.th)); if (run) { h.spinDir = run; h.ran = run; } }
}
// ---- 透明管道 ----
const _wz = new THREE.Vector3(0, 0, 1), _wy = new THREE.Vector3(0, 1, 0);
const _tt = new THREE.Vector3(), _ty = new THREE.Vector3(0, 1, 0), _tx = new THREE.Vector3();
function enterTube(route, end) {
  h.mode = 'tube'; h.tube = route; h.tu = end.u; h.tface = end.u ? -1 : 1; h.latch = null; h.q = h.q || new THREE.Quaternion(); h.q.setFromAxisAngle(_ty.set(0, 1, 0), h.yaw); h.speed = h.vy = h.air = h.bury = 0; h.dome = false; h.one = null; wake(); camS.idle = 9;
  say('tube', touch ? '鑽進管子了：搖桿往上往前走，往下回頭' : '鑽進管子了：W 往前走，S 回頭');
}
function leaveTube(end) {
  const sz = SPECIES[save.species].sz, d = .55 + .25 * sz; h.mode = 'free'; h.speed = .8; h.vy = h.air = 0;
  h.p.set(end.p.x + end.out.x * d, end.floor, end.p.z + end.out.z * d); h.yaw = Math.atan2(end.out.x, end.out.z); h.dome = !!end.dome; h.zone = 'cage'; h.tubeLock = .5;
  if (end.u !== h.fromU) { done('tube'); toast(`穿過管道，到了${end.label}`); }
}
function walkTube(dt, inp, dx, dz) {
  const s = SPECIES[save.species], r = h.tube, c = r.curve; let moving = 0;
  c.getTangentAt(h.tu, _tt);
  if (inp.l < .2) h.latch = null;
  else {   // 按住同一個方向就一直走；換到反方向才回頭
    const ix = inp.x / inp.l, iy = inp.y / inp.l;
    if (h.latch && ix * h.latch.x + iy * h.latch.y < -.3) { h.tface = -h.tface; h.latch = { x: ix, y: iy }; }
    else if (!h.latch) { const flat = Math.hypot(_tt.x, _tt.z), along = flat > .5 ? (dx * _tt.x + dz * _tt.z) / flat * h.tface : iy; if (along < -.35) h.tface = -h.tface; h.latch = { x: ix, y: iy }; }
    h.tu += h.tface * dt * 1.9 * s.speed * (inp.run ? 1.55 : 1) / r.len; moving = 1;
  }
  if (h.tu < 0 || h.tu > 1) { leaveTube(r.ends[h.tu < 0 ? 0 : 1]); return 1; }
  c.getPointAt(h.tu, h.p); c.getTangentAt(h.tu, _tt).multiplyScalar(h.tface);
  _tx.crossVectors(_ty.set(0, 1, 0), _tt); if (_tx.lengthSq() < .02) _tx.set(Math.cos(h.yaw), 0, -Math.sin(h.yaw)); _tx.normalize(); _ty.crossVectors(_tt, _tx);
  h.q.setFromRotationMatrix(_mx.makeBasis(_tx, _ty, _tt)); if (Math.hypot(_tt.x, _tt.z) > .25) h.yaw = Math.atan2(_tt.x, _tt.z);
  h.p.addScaledVector(_ty, -(TUBE_R - .09));
  if (moving && (h.tick += dt) > .24) { h.tick = 0; audio.step(false); }
  return moving;
}
// 走到管口、朝裡面走，就鑽進去
function findTube(want, fx, fz) {
  if (!want || h.tubeLock > 0) return false;
  for (const r of ROUTES) for (const e of r.ends) {
    if (Math.abs(h.p.y - e.floor) > .65) continue; const ix = h.p.x - e.p.x, iz = h.p.z - e.p.z, along = ix * e.out.x + iz * e.out.z, side = Math.abs(ix * e.out.z - iz * e.out.x);
    if (along < .75 && along > -.5 && side < .6 && -(fx * e.out.x + fz * e.out.z) > .45) { h.fromU = e.u; enterTube(r, e); return true; }
  }
  return false;
}
// ---- 移動與碰撞 ----
function collide(dirx, dirz, dt) {
  const s = SPECIES[save.species], R = .36 * s.sz, ht = Math.min(.95, .75 * s.sz); let climb = null;
  for (let it = 0; it < 2; it++) for (const b of world.solids) {
    if (b.roof || (b.dome && h.dome) || h.p.y > b.y1 - .16 || h.p.y + ht < b.y0) continue;
    let nx, nz, d;
    if (b.r) { nx = h.p.x - b.x; nz = h.p.z - b.z; d = Math.hypot(nx, nz) || .001; nx /= d; nz /= d; d -= b.r; }
    else { const cx = clamp(h.p.x, b.x0, b.x1), cz = clamp(h.p.z, b.z0, b.z1); nx = h.p.x - cx; nz = h.p.z - cz; d = Math.hypot(nx, nz); if (d < 1e-5) { const e = [[h.p.x - b.x0, -1, 0], [b.x1 - h.p.x, 1, 0], [h.p.z - b.z0, 0, -1], [b.z1 - h.p.z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; nx = e[1]; nz = e[2]; d = -e[0]; } else { nx /= d; nz /= d; } }
    if (d >= R) continue; h.p.x += nx * (R - d); h.p.z += nz * (R - d); const into = -(dirx * nx + dirz * nz);
    if (into > .55) {
      if (b.wheel && nz > .5 && Math.abs(h.p.x - WHEEL.x) < 1.1) { enterWheel(); return; }
      if (b.climb && !(b.house && world.inHouse(h.p)) && !(b.log && world.inLog(h.p))) climb = { b, nx, nz };
    }
  }
  if (climb) { h.push += dt; if (h.push > (climb.b.low ? .12 : .45)) { h.push = 0; h.mode = 'climb'; const dp = climb.b.low ? .32 : climb.b.log ? .85 : .75, y1 = climb.b.climbTo; h.climb = { t: 0, len: (y1 - h.p.y) * .55 + .15, y0: h.p.y, y1: y1 + .03, x: h.p.x, z: h.p.z, dx: -climb.nx * (R + dp), dz: -climb.nz * (R + dp), house: climb.b.house, yaw: Math.atan2(-climb.nx, -climb.nz) }; } } else h.push = Math.max(0, h.push - dt * 2);
}
function enterWheel() { h.mode = 'wheel'; h.spin = 0; h.wa = 0; h.ride = null; h.ran = 0; wake(); toast(touch ? '左右推搖桿就能跑，往下拉離開' : '左右方向跑，往外走離開滾輪'); }
function moveInput() {
  let x = joy.x, y = joy.y; if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (joy.on && Math.hypot(joy.x, joy.y) > .93); return { x, y, l: Math.min(1, l), run };
}

function play(dt) {
  const s = SPECIES[save.species], inp = moveInput(); T += 0; night.t += dt; if (night.t >= NIGHT && !hand) { dawn(); return; }
  need.food = Math.max(0, need.food - dt * .085); need.water = Math.max(0, need.water - dt * .11); need.clean = Math.max(0, need.clean - dt * .06);
  doHuman(dt); doHand(dt);
  if (h.oneT > 0) { h.oneT -= dt; if (h.oneT <= 0) { if (h.one === 'groom') { need.clean = Math.min(100, need.clean + 14); } h.one = null; } }
  let act = 'idle', moving = false, spd = 0; const cy = camS.yaw;
  // 鏡頭看出去的方向為前方
  let dx = -Math.sin(cy) * inp.y + Math.cos(cy) * inp.x, dz = -Math.cos(cy) * inp.y - Math.sin(cy) * inp.x;
  if (camS.fp && h.mode === 'free') { camS.yaw -= inp.x * dt * 2.4; dx = -Math.sin(cy) * inp.y; dz = -Math.cos(cy) * inp.y; if (inp.y < 0) { dx *= .5; dz *= .5; } }
  const want = Math.hypot(dx, dz) > .12;

  if (inp.l < .2) h.ropeLock = false;
  if (h.mode !== 'free') h.stretch = 0;
  if (h.mode === 'held') { act = 'held'; h.bury = 0; }
  else if (h.mode === 'rope') { moving = !!climbRope(dt, inp); spd = moving ? .75 : 0; }
  else if (h.mode === 'tube') { moving = !!walkTube(dt, inp, dx, dz); spd = moving ? .8 : 0; }
  else if (h.mode === 'climb') {
    const c = h.climb; c.t += dt / c.len; const u = Math.min(1, c.t); h.yaw += angTo(h.yaw, c.yaw) * Math.min(1, dt * 12); h.p.y = c.y0 + (c.y1 - c.y0) * ease(u / .75); const k = ease((u - .55) / .45); h.p.x = c.x + c.dx * k; h.p.z = c.z + c.dz * k; act = u < .8 ? 'climb' : 'idle'; moving = true; spd = .6;
    if (u >= 1) { h.mode = 'free'; h.vy = 0; if (c.house) done('roof'); }
  } else if (h.mode === 'wheel') {
    const run = Math.abs(dx) > .25 ? Math.sign(dx) : 0, tgt = run * (inp.run ? 9.5 : 5.2) * s.speed * (need.energy < 12 ? .5 : 1), r = WHEEL.r - .06;
    if (!h.ride && h.ran && !run && !(dz > .75) && Math.abs(h.spin) > 3.5) {   // 跑到一半突然停：腳抓著輪子，被帶著盪上去
      h.ride = { th: h.wa || 0, w: -h.spin / WHEEL.r, t: 0 }; audio.squeak(SPECIES[save.species].voice); say('ride', '煞不住，整隻被滾輪帶著轉！');
    }
    h.ran = run;
    if (h.ride) { rideWheel(dt, run); act = 'ride'; }
    else if (dz > .75 && Math.abs(dx) < .6) { h.mode = 'free'; h.p.set(WHEEL.x, B + .1, WHEEL.z + 1.25 + .36 * s.sz); h.yaw = 0; }
    else {
      h.spin = damp(h.spin, tgt, run ? 2.4 : 1.3, dt); if (run) h.spinDir = run; h.wa = damp(h.wa || 0, clamp(h.spin * .03, -.3, .3), 4, dt); spinWheel(-h.spin / WHEEL.r * dt);   // 往右跑，腳下的輪面往左退
      h.p.set(WHEEL.x + Math.sin(h.wa) * r, WHEEL.y - Math.cos(h.wa) * r, WHEEL.z); h.yaw += angTo(h.yaw, h.spinDir * Math.PI / 2) * Math.min(1, dt * 10); const v = Math.abs(h.spin); moving = v > .4; spd = v / 5.5; const d = v * dt * .55; night.dist += d; save.dist += d; done('run', d); need.energy = Math.max(0, need.energy - v * dt * .045);
    }
  } else {
    if (want && !on('Space') && (h.sleep || h.flat || h.one)) { wake(); h.one = null; h.oneT = 0; }
    h.ate = Math.max(0, (h.ate || 0) - dt); if (h.food && (want || h.sleep || h.flat || h.one || on('Space'))) dropFood();
    const digging = on('KeyF') && h.zone === 'cage' && !h.dome && h.p.y < 1.9 && world.firm(h.p.x, h.p.z) < .6; const item = on('KeyE') || on('KeyQ') ? reachSeed() : null; let free = true;
    if (h.sleep) h.slept = true; else if (h.slept) { h.slept = false; h.stretch = STRETCH; }
    if (h.sleep) { act = 'sleep'; need.energy = Math.min(100, need.energy + dt * (world.inHouse(h.p) ? 5 : 2.5)); free = false; if ((h.tick += dt) > 1.4) { h.tick = 0; world.puff('z', h.p.clone().setY(h.p.y + .9), 1, { up: .6, sp: .15, life: 2, size: .28 }); } }
    else if (h.stretch > 0) { h.stretch -= dt; act = 'stretch'; free = false; }
    else if (h.flat) { act = 'flat'; free = false; }
    else if (h.one) { act = h.one; free = false; }
    else if (on('KeyE') && canDrink()) {
      act = 'drink'; free = false; lickSpout(dt);
      need.water = Math.min(100, need.water + dt * 11); night.drank += dt; if ((h.tick += dt) > .16) { h.tick = 0; audio.sip(); } if (need.water > 97) done('drink');
      world.bub.forEach((b, i) => { const u = (T * .8 + i / 3) % 1; b.position.set(Math.sin(i * 9) * .25, .3 + u * .32, .1); });
    } else if (h.food || (on('KeyE') && (item || h.pouch.length) && !(h.ate > 0))) {
      act = 'eat'; free = false; eatStep(dt, item);
    } else if (on('KeyE')) say('eat', '附近沒有吃的，靠近飼料碗或種子');
    else if (on('KeyQ')) {
      if (item && h.pouch.length < s.pouch) { act = 'stash'; free = false; const q = item.m.position; h.yaw += angTo(h.yaw, Math.atan2(q.x - h.p.x, q.z - h.p.z)) * Math.min(1, dt * 7); if ((h.tick += dt) > .3) { h.tick = 0; h.pouch.push(item.kind); world.takeSeed(item); audio.pop(); pet.squishV = -1.5; if (h.pouch.length >= s.pouch) { done('pouch'); say('full', s.hasPouch ? '塞不下了，找地方按住 R 推出來' : '嘴巴滿了，按住 R 放下'); } } } else if (h.pouch.length >= s.pouch) say('full2', '嘴巴滿了'); else say('q', '附近沒有可以塞的食物');
    } else if (on('KeyR')) { if (h.pouch.length) { act = 'empty'; free = false; if ((h.tick += dt) > .2) { h.tick = 0; spit(); audio.pop(); } } else say('r', '嘴巴是空的'); }
    else if (on('KeyZ')) {
      const sand = near(SAND.x, SAND.z, SAND.r) || h.dome; act = 'roll'; free = false; night.bath += dt; need.clean = Math.min(100, need.clean + dt * (sand && s.sand ? 14 : 3)); bathe(dt, sand);
      if (night.bath > 1.6 && (sand || !s.sand)) done('bath'); if (!sand && s.sand) say('sand', '在沙盆裡打滾才算洗沙澡');
    } else if (on('Space')) { act = 'stand'; }
    else if (digging) {
      act = 'dig'; const pw = (s.dig || 1) * dt; if (!want) { world.dig(h.p.x + Math.sin(h.yaw) * .55, h.p.z + Math.cos(h.yaw) * .55, h.yaw, pw * .75); world.lastDig = true; }
      if ((h.tick += dt) > .09) { h.tick = 0; world.puff('flake', _v.set(h.p.x - Math.sin(h.yaw) * .4, h.p.y + .3 + h.bury * .5, h.p.z - Math.cos(h.yaw) * .4), 1, { sp: .6, up: 2.4, g: 8, size: .17, vx: -Math.sin(h.yaw) * 2.2, vz: -Math.cos(h.yaw) * 2.2 }); }
      need.energy = Math.max(0, need.energy - dt * .25);
    } else if (on('KeyF') && h.zone !== 'pile') say('dig', h.zone === 'cage' ? '這裡挖不動，換塊鬆軟的墊材' : '桌子挖不動');
    if (!on('KeyZ')) night.bath = h.bathT = 0;
    // 埋進墊材
    h.bury = damp(h.bury, digging && (want || h.bury > .35) ? 1 : 0, digging ? 3 : 6, dt); if (h.bury > .7 && want) { night.buryD += dt * 1.5; if (night.buryD > 3) done('bury'); }
    let top = 0; if (free && want) { top = (inp.run && act === 'idle' ? 5.2 : 2.5) * s.speed * Math.min(1, inp.l + .15); if (act === 'stand') top = .9; if (act === 'dig') top = 1.5 * (s.dig || 1) ** .4; if (need.energy < 10) top *= .55; }
    h.speed = damp(h.speed, top, free ? 9 : 16, dt); if (want && free) { const a = Math.atan2(dx, dz); if (camS.fp && inp.y < 0) h.yaw += angTo(h.yaw, cy + Math.PI) * Math.min(1, dt * 9); else h.yaw += angTo(h.yaw, a) * Math.min(1, dt * (inp.run ? 8 : 11)); }
    if (camS.fp && free && !want) h.yaw += angTo(h.yaw, cy + Math.PI) * Math.min(1, dt * 8);
    if (h.speed > .05) {
      const ox = h.p.x, oz = h.p.z, sg = camS.fp && inp.y < 0 ? -1 : 1, L = Math.hypot(dx, dz) || 1, fx = want ? dx / L : Math.sin(h.yaw) * sg, fz = want ? dz / L : Math.cos(h.yaw) * sg; h.p.x += fx * h.speed * dt; h.p.z += fz * h.speed * dt; collide(want ? fx : 0, want ? fz : 0, dt);
      if (h.mode === 'free' && !findTube(want, fx, fz)) { bounds(ox, oz, fz, want, dt); moving = h.speed > .25; spd = h.speed / 3.4; if (inp.run && moving) need.energy = Math.max(0, need.energy - dt * .55); if ((h.st = (h.st || 0) + h.speed * dt) > .42) { h.st = 0; audio.step(h.zone !== 'table'); } }
    } else h.edge = 0;
    h.tubeLock = Math.max(0, (h.tubeLock || 0) - dt);
    coverStep(dt);
    if (h.mode === 'free') fall(dt); if (h.air > .18) act = 'fall';
  }
  world.setCounter(Math.floor(night.laps), Math.abs(h.spin) < .15 ? 0 : Math.abs(h.spin) * 1.98);
  audio.level('wheel', h.mode === 'wheel' ? Math.min(.35, Math.abs(h.spin) * .035) : 0, 200 + Math.abs(h.spin) * 45); audio.level('rustle', h.act === 'dig' || (h.bury > .3 && moving) ? .12 : 0);
  if (h.mode !== 'wheel') spinWheel(-(h.spin = damp(h.spin, 0, .9, dt)) / WHEEL.r * dt);
  if (h.mode !== 'sleep' && !moving && !h.sleep) need.energy = Math.min(100, need.energy + dt * .12);
  if (h.mode === 'free' && h.p.y > DECK - .12 && Math.abs(h.p.x - HOUSE.x) < HOUSE.w / 2 + .2 && Math.abs(h.p.z - HOUSE.z) < HOUSE.d / 2 + .2) done('roof');
  h.act = act; h.moving = moving; h.spd = spd; hints();
}
function bounds(ox, oz, fz, want, dt) {
  const R = .36 * SPECIES[save.species].sz;
  if (h.dome) {   // 圓頂沙盆裡面
    const ex = h.p.x - DOME.x, ez = h.p.z - DOME.z, d = Math.hypot(ex, ez), m = DOME.r - .25 - R * .5; if (d > m) { h.p.x = DOME.x + ex / d * m; h.p.z = DOME.z + ez / d * m; } return;
  }
  if (h.zone === 'pile') {
    if (want && fz < -.3 && !h.ropeLock && Math.abs(h.p.x - ROPE.x) < .95 && h.p.z < ROPE.bz + .3) { startRope(0); return; }
    const a = h.p.x / (PILE.rx - .4), b = (h.p.z - PILE.z) / (PILE.rz - .3), d = Math.hypot(a, b); if (d > 1) { h.p.x = a / d * (PILE.rx - .4); h.p.z = PILE.z + b / d * (PILE.rz - .3); say('pile', '這邊爬不上去，去桌邊垂下來的毛巾那裡'); } return; }
  if (Math.abs(h.p.x) < CAGE.x && Math.abs(h.p.z) < CAGE.z) {
    h.zone = 'cage';
    const below = (x, z) => x > RAMP.x0 + .3 && x < RAMP.x1 && Math.abs(z - RAMP.z) < RAMP.w / 2 && h.p.y < rampY(x) - .45;   // 斜坡底下的空間
    if (below(h.p.x, h.p.z)) { if (below(ox, oz)) h.p.z = RAMP.z + (h.p.z < RAMP.z ? -1 : 1) * (RAMP.w / 2 + .02); else { h.p.x = ox; h.p.z = oz; } }   // 已經在底下就推到旁邊，不要鎖住
    return;
  }
  const was = h.zone; h.zone = 'table'; if (was !== 'table' && h.p.z > CAGE.z + .5) done('table'); else if (h.p.z > CAGE.z + .5) done('table');
  // 不能從側面穿過斜坡
  if (h.p.z > CAGE.z && h.p.z < DOOR.end && h.p.x > DOOR.a - R && h.p.x < DOOR.b + R) { const r = B * (DOOR.end - h.p.z) / (DOOR.end - CAGE.z); if (h.p.y < r - .4) h.p.x = h.p.x < (DOOR.a + DOOR.b) / 2 ? DOOR.a - R : DOOR.b + R; }   // 在坡道側邊或底下：推到旁邊，不要原地鎖住
  h.p.x = clamp(h.p.x, -TABLE.x + R, TABLE.x - R); h.p.z = Math.max(h.p.z, TABLE.back + R);
  // 桌邊掛著毛巾的那一段：往外走就是沿著毛巾爬下去
  if (want && fz > .5 && !h.ropeLock && Math.abs(h.p.x - ROPE.x) < .85 && h.p.z > TABLE.front - R * .6 - .05) { startRope(1 - (h.p.z - 10.2) / world.rope.getLength()); return; }
  if (h.p.z > TABLE.front - R * .6) {
    h.p.z = TABLE.front - R * .6; if (want && fz > .5) { h.edge = (h.edge || 0) + dt; if (Math.abs(h.p.x) > PILE.rx - .6) { say('edge', '下面是地板，好高。中間底下有衣服堆'); h.edge = 0; } else { say('edge2', '下面好像軟軟的，再往前推'); if (h.edge > .9) { h.edge = 0; h.zone = 'pile'; h.jump = 1; h.p.z = TABLE.front + R + .1; h.vy = 2.2; h.air = .2; audio.squeak(SPECIES[save.species].voice); } } } else h.edge = 0;
  } else h.edge = 0;
}
function fall(dt) {
  if (h.jump) { h.p.z += dt * 2.6; if (h.p.z > PILE.z - .6) h.p.z = PILE.z - .6; }
  let g = h.zone === 'pile' ? world.pileTop(h.p.x, h.p.z) - .02 : world.ground(h.p.x, h.p.z, h.p.y); const sink = h.zone === 'pile' ? (h.under || 0) * .78 * SPECIES[save.species].sz : h.bury * Math.min(.36 * SPECIES[save.species].sz, g - .06); g -= Math.max(0, sink);
  if (h.p.y > g + .12) { h.vy -= 17 * dt; h.p.y += h.vy * dt; h.air = (h.air || 0) + dt; if (h.p.y < g) land(g); } else if (h.vy < 0 && h.air) land(g); else { h.p.y = damp(h.p.y, g, 18, dt); h.vy = 0; h.air = 0; if (h.jump && h.vy === 0) landed(); }
}
function land(g) { const v = -h.vy; h.p.y = g; h.vy = 0; h.air = 0; if (v > 2.5) { audio.thud(); pet.squishV = -Math.min(9, v); } landed(); }
function landed() { if (!h.jump) return; h.jump = 0; done('pile'); world.puff('dust', h.p, 8, { sp: 1.6, up: 1, size: .6 }); say('inpile', '軟的！要回去就爬桌邊那條毛巾'); camS.home = true; }

function hints() {
  if (h.zone === 'pile' && h.mode === 'free' && !h.jump && (h.dive || h.moving === false && h.act === 'idle' && Math.abs(h.p.x - ROPE.x) > 1.6)) return hint('KeyF', h.dive ? '鑽出來' : '鑽進衣服裡');
  if (h.mode === 'tube') return hint('tube', touch ? '搖桿往上往前走、往下回頭' : 'W 往前走、S 回頭');
  if (h.mode === 'rope') return hint('rope', touch ? '搖桿往上爬、往下退' : 'W 往上爬、S 往下退'); if (h.zone === 'pile' && h.mode === 'free' && h.act === 'idle' && !h.jump) return hint('rope', '走到條紋毛巾底下，爬回餐桌'); if (h.mode === 'wheel') return hint('w', touch ? '往下拉搖桿離開' : '往鏡頭方向走離開'); if (h.mode !== 'free' || h.act !== 'idle') return hint('', '');
  const s = SPECIES[save.species]; if (canDrink()) return hint('KeyE', '喝水'); if (h.pouch.length && world.inHouse(h.p)) return hint('KeyR', '把食物囤在這裡');
  if (reachSeed()) return need.food < 70 || h.pouch.length >= s.pouch ? hint('KeyE', '吃') : hint('KeyQ', s.hasPouch ? '塞進頰囊' : '叼起來'); if (near(SAND.x, SAND.z, SAND.r) && s.sand) return hint('KeyZ', '洗沙澡'); hint('', '');
}

// ---- 鏡頭 ----
function camera(dt) {
  const s = SPECIES[save.species].sz, title = state === 'title', port = innerWidth < innerHeight; camS.idle += dt;
  if (title) { camS.yaw = damp(camS.yaw, .42 + Math.sin(performance.now() / 5200) * .13, 2, dt); camS.pitch = damp(camS.pitch, SPECIES[save.species].photo ? .32 : .12, 2, dt); camS.dist = damp(camS.dist, port ? 6.6 : 5.6, 3, dt); }
  else if (!camS.fp && camS.idle > 2.2 && h.moving && h.mode === 'free') { const d = angTo(camS.yaw, h.yaw + Math.PI); if (Math.abs(d) < 2.5) camS.yaw += d * Math.min(1, dt * .75); }
  if (h.mode === 'wheel' && !camS.fp && camS.idle > .8) camS.yaw += angTo(camS.yaw, 0) * Math.min(1, dt * 2.5);
  // 掉下去後把鏡頭轉回桌子那邊；爬毛巾時從斜後方看
  if (camS.home && (camS.idle < .2 || h.zone !== 'pile' || camS.fp)) camS.home = false;
  if (camS.home && !h.jump && h.speed < .2) { const d = angTo(camS.yaw, .4); camS.yaw += d * Math.min(1, dt * 3); camS.pitch = damp(camS.pitch, .34, 3, dt); if (Math.abs(d) < .04) camS.home = false; }
  if (h.mode === 'rope' && !camS.fp && camS.idle > .8) { camS.yaw += angTo(camS.yaw, 1.05) * Math.min(1, dt * 2.5); camS.pitch = damp(camS.pitch, .16, 2.5, dt); }
  if (h.mode === 'tube' && !camS.fp && camS.idle > .8) { camS.yaw += angTo(camS.yaw, h.p.x < -7 ? -.7 : .25) * Math.min(1, dt * 2.2); camS.pitch = damp(camS.pitch, .2, 2.2, dt); }
  camS.shift = damp(camS.shift, title && !port ? -.19 : 0, 5, dt); camS.shiftY = damp(camS.shiftY, title && port ? .24 : 0, 5, dt);
  const W = innerWidth, H = innerHeight; if (Math.abs(camS.shift) + Math.abs(camS.shiftY) > .002) cam.setViewOffset(W, H, camS.shift * W, camS.shiftY * H, W, H); else cam.clearViewOffset();
  pet.root.visible = !camS.fp;
  if (camS.fp && h.mode === 'rope') { world.rope.getTangentAt(h.u, _t); _n.set(0, -_t.z, _t.y); cam.position.copy(h.p).addScaledVector(_n, .7 * s).addScaledVector(_t, .2); cam.lookAt(_v.copy(h.p).addScaledVector(_t, 2.2 * h.face).addScaledVector(_n, .35)); return; }
  if (camS.fp && h.mode === 'tube') { h.tube.curve.getTangentAt(h.tu, _t).multiplyScalar(h.tface); cam.position.copy(h.p).addScaledVector(_t, .35); cam.position.y += .55; cam.lookAt(_v.copy(cam.position).add(_t)); return; }
  if (camS.fp) { const y = .62 * s * (h.act === 'stand' ? 1.7 : 1); _v.set(h.p.x + Math.sin(h.yaw) * .5 * s, Math.max(h.p.y + y, .2), h.p.z + Math.cos(h.yaw) * .5 * s); cam.position.lerp(_v, 1 - Math.exp(-20 * dt)); if (cam.position.distanceTo(_v) > 2) cam.position.copy(_v); const p = camS.pitch; cam.lookAt(_m.set(cam.position.x - Math.sin(camS.yaw) * Math.cos(p), cam.position.y - Math.sin(p), cam.position.z - Math.cos(camS.yaw) * Math.cos(p))); return; }
  _m.set(h.p.x, h.p.y + .5 * s + .1, h.p.z); if (h.mode === 'wheel') _m.set(WHEEL.x, WHEEL.y - .4, WHEEL.z); /* 被盪上去時鏡頭仍對著整個輪子 */ const k = camS.tgt.distanceTo(_m) > 14 ? 1 : 1 - Math.exp(-9 * dt); camS.tgt.lerp(_m, k);
  const d = camS.dist * (h.mode === 'wheel' ? 1.15 : 1), p = camS.pitch; cam.position.set(camS.tgt.x + Math.sin(camS.yaw) * Math.cos(p) * d, camS.tgt.y + Math.sin(p) * d, camS.tgt.z + Math.cos(camS.yaw) * Math.cos(p) * d);
  if (h.zone !== 'pile') { const in_ = Math.abs(cam.position.x) < CAGE.x && Math.abs(cam.position.z) < CAGE.z; cam.position.y = Math.max(cam.position.y, in_ ? world.h(cam.position.x, cam.position.z) + .3 : .35); } else cam.position.y = Math.max(cam.position.y, PILE.y + 2);
  cam.position.z = Math.max(cam.position.z, -14); cam.lookAt(camS.tgt);
}
function fades(dt) {
  const ih = world.inHouse(h.p), il = world.inLog(h.p), f = (m, v) => { m.opacity = damp(m.opacity, v, 7, dt); m.depthWrite = m.opacity > .9; };
  f(world.roofM, ih ? .16 : 1); f(world.frontM, ih ? .3 : 1); f(world.logM, il ? .3 : 1); f(world.ringM, il ? .35 : 1);
}
// 預設是一盞暖色夜燈；按 L 或燈泡鈕可以開大燈。人類進房時也會亮。
const cA = new THREE.Color('#171a22'), cDay = new THREE.Color('#e9dccb'), cB = new THREE.Color('#b9927e'), cN = new THREE.Color();
function lighting(dt) {
  const lit = human?.s === 'light' || save.bright ? 1 : 0, u = night ? clamp((night.t / NIGHT - .82) / .18, 0, 1) : 0; world.lit = damp(world.lit ?? lit, lit, 8, dt); const k = world.lit;
  world.lamp.intensity = 420 - k * 150; world.lamp.color.set('#ffe0c0').lerp(cN.set('#ffdca8'), k);
  world.hemi.intensity = .28 + k * .62 + u * .55; world.moon.intensity = .55 + k * .25 + u * .7; world.moon.color.set('#8fa6e0').lerp(cN.set('#dfeaff'), k);
  world.ceil.intensity = human?.s === 'light' ? k * 110 : 0; scene.environmentIntensity = .16 + k * .34 + u * .15;
  cN.copy(cA).lerp(cB, u * .7).lerp(cDay, k); scene.background.copy(cN); scene.fog.color.copy(cN);
  world.wallM.color.set('#2c3346').lerp(cN.set('#ffffff'), Math.min(1, k + u * .5));
  world.winMat.color.setRGB(.16 + k * .84 + u * .6, .2 + k * .8 + u * .4, .34 + k * .66 + u * .2);
}
function setBright(b) { save.bright = b; $('#bLamp').setAttribute('aria-pressed', b); store(); }

// ---- 每一格 ----
let last = 0, slow = 0, frames = 0, hudT = 0, saveT = 0;
function step(dt) {
  T += dt;
  if (state === 'play') play(dt); else if (state === 'title') { h.act = 'idle'; h.moving = false; fall(dt); } else { h.moving = false; h.act = 'sleep'; doHand(dt); }
  const ph = state === 'title' && SPECIES[save.species].photo; if (ph) { pet.lookY = pet.lookP = 0; pet.lookT = 1; h.yaw = camS.yaw + ph.yaw; }   // 首頁擺成和照片同一個角度
  const cap = SPECIES[save.species].pouch; pet.update(dt, { act: h.act, side: h.bathSide, aim: h.act === 'drink' ? h.aim || 0 : (h.aim = 0), food: h.food, phase: h.act === 'roll' ? h.bathK : 1 - h.stretch / STRETCH, moving: h.moving, speed: h.spd, puff: SPECIES[save.species].hasPouch ? h.pouch.length / cap : 0 });
  if (h.zone === 'cage') world.setMound(h.p.x, h.p.z, h.bury * .26 * SPECIES[save.species].sz); else world.setMound(0, 0, 0);
  pet.root.position.copy(h.p); orient(dt); world.update(dt, T); pet.root.updateMatrixWorld(true); const sz = SPECIES[save.species].sz; world.drape(dt, h.cover ? { x: h.p.x, z: h.p.z, y: h.p.y, yaw: h.yaw, sz, lift: .02 } : null, h.under > .25 ? { x: h.p.x, z: h.p.z, y: h.p.y, yaw: h.yaw, sz } : null); const bb = pet.blobs(h.act === 'roll'); for (const p of world.sands) p.update(dt, bb); fades(dt); lighting(dt); camera(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on'); if ((hudT += dt) > .2) { hudT = 0; drawHud(); } if (state === 'play' && (saveT += dt) > 20) { saveT = 0; store(); }
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const paused = !!$('dialog[open]:not(#dawn)'); let dt = Math.min(raw, .05); if (paused) dt = Math.min(dt, .0001);
  step(dt); renderer.render(scene, cam);
  // 跑不動就降解析度
  if (raw < .5) { frames++; slow += raw; if (frames >= 50) { const f = slow / frames; if (f > 1 / 34) { if (detail > .5) { detail *= .75; pet.hair.geometry.instanceCount = Math.round(strandMax * detail); } else if (dpr > .75) { dpr = Math.max(.75, dpr * .82); resize(); } } frames = 0; slow = 0; } }
}
function resize() { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 52 : 42; cam.updateProjectionMatrix(); }

// ---- 輸入 ----
const HOLD = ['KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyZ', 'Space'], TOG = ['KeyC', 'KeyT', 'KeyX', 'KeyP', 'KeyV', 'KeyG'];
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('dialog[open]')) return; if (state !== 'play') return;
  if (e.code === 'Space' && e.target.closest?.('button')) e.target.blur();
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (HOLD.includes(e.code)) { wake(); hold.add(e.code); h.tick = 0; } else if (TOG.includes(e.code)) toggle(e.code); else if (e.code === 'KeyM') setMute(!save.muted); else if (e.code === 'KeyL') setBright(!save.bright); else if (e.code === 'KeyH') openD('#help'); else if (e.code === 'KeyB') openPets();
});
addEventListener('keyup', e => { keys.delete(e.code); hold.delete(e.code); });
const drop = () => { keys.clear(); hold.clear(); joy.x = joy.y = 0; joy.on = false; $('#knob').style.transform = ''; }; addEventListener('blur', drop);
document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); store(); } });
const pts = new Map(); let pinch = 0, tap = null; const view = $('#view'), ray = new THREE.Raycaster();
view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); tap = pts.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; pinch = 0; });
view.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (state !== 'play') return;
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) camS.dist = clamp(camS.dist * pinch / d, 2.2, 13); pinch = d; return; }
  const k = touch ? .0075 : .0055; camS.yaw -= dx * k; camS.pitch = clamp(camS.pitch + dy * k * (camS.fp ? 1 : .8), camS.fp ? -1.1 : -.12, 1.35); camS.idle = 0;
});
const up = e => {
  pts.delete(e.pointerId); pinch = 0; if (e.type !== 'pointerup' || !tap || Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 9 || performance.now() - tap[2] > 450) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); pet.hitbox.material.visible = true; if (ray.intersectObject(pet.hitbox).length) { audio.start(); poke(); } pet.hitbox.material.visible = false;
}; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
view.addEventListener('wheel', e => { e.preventDefault(); if (state === 'play') camS.dist = clamp(camS.dist * Math.exp(e.deltaY * .0011), 2.2, 13); }, { passive: false });
{ const j = $('#joy'), kn = $('#knob'); let id = null; const mv = e => { const r = j.getBoundingClientRect(), R = r.width * .36; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = l < .14 ? 0 : x; joy.y = l < .14 ? 0 : -y; joy.on = true; kn.style.transform = `translate(${x * R}px,${y * R}px)`; j.classList.toggle('run', l > .93); };
  j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const end = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; joy.on = false; kn.style.transform = ''; j.classList.remove('run'); }; j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end); }
$$('.act').forEach(b => { const k = b.dataset.a; if (HOLD.includes(k)) { b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); wake(); h.tick = 0; hold.add(k); b.classList.add('down'); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { hold.delete(k); b.classList.remove('down'); }); } else b.addEventListener('click', () => { toggle(k); $('#more').hidden = true; $('#bMore').setAttribute('aria-expanded', false); }); });
addEventListener('contextmenu', e => { if (e.target.closest('#view,#pad,#joy')) e.preventDefault(); });
$('#bMore').onclick = () => { const m = $('#more'); m.hidden = !m.hidden; $('#bMore').setAttribute('aria-expanded', !m.hidden); };
$('#taskBtn').onclick = () => { const o = $('#today').classList.toggle('open'); $('#taskBtn').setAttribute('aria-expanded', o); };
if (innerWidth > 900 && innerHeight > 620) { $('#today').classList.add('open'); $('#taskBtn').setAttribute('aria-expanded', true); }
const openD = q => { drop(); if (!$('dialog[open]')) $(q).showModal(); };
$$('[data-help]').forEach(b => b.onclick = () => openD('#help')); $$('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'dawn') d.close(); })); $('#dawn').addEventListener('cancel', e => e.preventDefault());
function openPets() { $('#swapSlot').append($('#pets')); openD('#swap'); } $('#swap').addEventListener('close', () => $('#petSlot').append($('#pets')));
$('#bPet').onclick = openPets; $('#bLamp').onclick = () => setBright(!save.bright); $('#bMute').onclick = () => setMute(!save.muted); $('#bView').onclick = () => toggle('KeyV'); $('#start').onclick = start; $('#next').onclick = nextNight;

// ---- PWA ----
let prompt = null; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('#install').hidden = false; });
addEventListener('appinstalled', () => { $('#install').hidden = true; });
if (!standalone && !window.STATIC_BUILD_PREVIEW && /iphone|ipad|ipod/i.test(navigator.userAgent)) $('#install').hidden = false;
$('#install').onclick = async () => { if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; $('#install').hidden = true; } else openD('#ios'); };
if ('serviceWorker' in navigator && !window.STATIC_BUILD_PREVIEW) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---- 開始 ----
function boot() {
  portraits(); renderer.shadowMap.enabled = true; world = new World(scene, lite); resize(); addEventListener('resize', resize); pick(save.species); setMute(save.muted); setBright(!!save.bright);
  h.p.y = B + LOG.r; camS.tgt.set(h.p.x, h.p.y + .5, h.p.z); const b = $('#start'); b.disabled = false; b.textContent = save.nights ? `熄燈，第 ${save.nights + 1} 晚` : '熄燈，開始'; document.body.dataset.state = 'title'; sync();
  if (!window.TEST) requestAnimationFrame(t => { last = t; loop(t); });
}
window.TEST = /[?&]test/.test(location.search); if (window.TEST) window.G = { cam, get root() { return pet.root; }, step, h, need, camS, keys, hold, joy, start, pick, SPECIES, get world() { return world; }, get night() { return night; }, get human() { return human; }, get hand() { return hand; }, get state() { return state; }, poke, toggle, render: () => renderer.render(scene, cam) };
loadSkin().then(() => setTimeout(boot, 30));
