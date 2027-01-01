// 遊戲主程式：3D 低多邊形場景＋2D 點陣圖角色，戰鬥、鏡頭、介面
import * as THREE from 'three';
import { loadSprites, dropSprites, loadGear, dropGear, stack, SpriteBatch, PaperDoll, dirOf, shared, atlas } from './sprites.js';
import { buildTown } from './town.js';
import { Particles, Planes, Spikes, GLOW, SMOKE, STREAK, CHIP, SLASH, WARN, SWIRL } from './fx.js';
import { FxSprites, loadFx } from './fx-sprites.js';
import { effects } from './skill-fx.js';
import { lightAt, DAY } from './daylight.js';
import { Lamps } from './lamps.js';
import { Life } from './life.js';
import { Numbers, input, initInput } from './hud.js';
import { sfx, initAudio, setSound, suspend, hush } from './audio.js';
import { VERSION, VIEW, TUNE, KINDS, PACE, GPS, DEMO } from './config.js';
import { load, save, toCode, fromCode, replace, undo } from './save.js';
import { initSteps } from './steps.js';
import { initPlaces } from './places.js';
import { Pace, Missed, Gps, HAS_GPS } from './walk.js';
import { fetchMap } from './osm.js';
import { buildStreet, SCALE } from './street.js';
import { buildArena, VENUE } from './arena.js';
import { MAP } from './map-data.js';
import * as J from './jobs.js';
import { initSecond } from './skills2.js';
import { initBoss } from './boss.js';
import * as RD from './road.js';
import { drawIcon, drawGear, drawAll } from './icons.js';
import { initSkills } from './skill-ui.js';
import * as G from './gear.js';
import * as C from './cards.js';
import { initGear, initBackup, holes } from './gear-ui.js';
import * as F from './goals.js';
import { RATE, upgrade } from './upgrade.js';
import { initGoals, initResult } from './goal-ui.js';
import { initPower } from './power.js';
import { initOffline } from './offline.js';
import { Quality } from './quality.js';
const { JOBS, SKILLS, JOB_EXP } = J;

const $ = id => document.getElementById(id);
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 畫面 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const SKY = 0xb4c4c8, scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 40, 80);
const camera = new THREE.PerspectiveCamera(30, 1, 4, 200), PITCH = VIEW.pitch * Math.PI / 180;
let W = 1, H = 1, quality = 1, camDist = 24, ndpr = 1; const nums = new Numbers($('num'));
function resize() {
  W = innerWidth || 1; H = innerHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality); renderer.setSize(W, H, false); ndpr = Math.min(devicePixelRatio || 1, 2); nums.cv.width = W * ndpr; nums.cv.height = H * ndpr;
  camera.aspect = W / H; camera.fov = W < H ? VIEW.fovPortrait : VIEW.fovLandscape; const t = Math.tan(camera.fov * Math.PI / 360); camDist = VIEW.near * Math.max(4.9 / (t * camera.aspect), 5 / t); camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* ---------- 共用狀態 ---------- */
let world, street, town, fx, E, P, doll, batches, blobs, running = false, time = 0, camYaw = 0, camT = 0, hitstop = 0, slow = 1, slowT = 0, trauma = 0, zoom = 1, zoomT = 1, combo = 0, comboT = 0, kills = 0, area0 = '';
const enemies = [], ghosts = [], shots = [], later = [], kick = new THREE.Vector3(), look = new THREE.Vector3();
const shake = v => trauma = Math.min(1, Math.max(trauma, v) + v * .15), stop = v => hitstop = Math.max(hitstop, v);
// 逐格播放：t 秒落在第幾格
const frameAt = (ms, t) => { t *= 1000; for (let i = 0; i < ms.length; i++) { if (t < ms[i]) return i; t -= ms[i]; } return ms.length - 1; }, sum = (ms, n = ms.length) => ms.slice(0, n).reduce((a, b) => a + b, 0) / 1000;

/* ---------- 怪物 ---------- */
const ROAD = KINDS.filter(k => !k.boss), TOP = Math.max(...ROAD.map(k => k.lv)), roadLv = () => P.lv + road.leap.road, spotLv = () => P.lv + (quest ? quest.gap : road.leap.spot), /* 路上和據點的怪照幾級來算（跳級挑戰會比自己高） */ over = () => Math.max(0, (quest ? spotLv() : roadLv()) - TOP); // over：角色超過最高等的怪幾級，怪就跟著升幾級
// 遇到每種怪的機率（合計 1）：跟角色等級越接近越高，往兩邊遞減
function odds(lv = P.lv) { const [a, b, m] = TUNE.foe.spread, s = Math.min(m, a + b * (lv - 1)), c = Math.min(lv, TOP), w = ROAD.map(k => Math.exp(-((k.lv - c) ** 2) / (2 * s * s))), n = w.reduce((x, y) => x + y, 0); return w.map(x => x / n); }
// 只載入這個等級遇得到的怪（下一級的也先載好），手機比較省記憶體；沒載好的先不出
const nearKinds = lv => ROAD.filter((k, i) => odds(lv)[i] > .002 || odds(lv + 1)[i] > .002).map(k => k.img), addBatch = n => { if (batches[n]) return; batches[n] = new SpriteBatch(scene, n, 24, 2); renderer.initTexture(atlas[n].tex); }; // 先送進繪圖卡，怪第一次出現時才不會卡
const firstKinds = lv => ROAD.map((k, i) => [odds(lv)[i], k.img]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(q => q[1]); // 開遊戲時只等最常遇到的三種怪，其他的等開始畫面出來後再載
const kindsNow = () => [...new Set([...nearKinds(roadLv()), ...(quest?.gap && quest.p.event === 'dungeon' ? nearKinds(spotLv()) : [])])];
const loadKind = n => loadSprites([n]).then(() => addBatch(n)), loadKinds = () => Promise.all(kindsNow().filter(n => !batches[n]).map(loadKind)).then(dropKinds).catch(e => { console.warn('怪物圖載入失敗，等一下再試', e); setTimeout(loadKinds, 30000); });
function dropKinds() { const keep = [...kindsNow(), ...enemies.map(e => e.K.img), quest?.hunt?.img, quest?.king?.img, 'chest']; for (const n in batches) if (!keep.includes(n)) { batches[n].dispose(); delete batches[n]; dropSprites([n]); } } // 遇不到的怪收掉，長時間玩才不會越吃越多記憶體
let bossT = 0; const loadBoss = (K = C.kingOf(gear, spotLv())) => { if (batches[K.img] || time < bossT) return; bossT = time + 5; return loadKind(K.img).catch(e => console.warn('王的圖載入失敗，等一下再試', e)); }; // 要打王時才載
// 怪物強度 [體力, 傷害]：路上照怪物自己的等級，副本和王照角色等級
function along(T, x) { const i = T.findIndex(r => r[0] > x); if (!i) return T[0].slice(1); if (i < 0) return T.at(-1).slice(1); const [a, b] = [T[i - 1], T[i]], k = (x - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, n) => v + (b[n + 1] - v) * k); } // 查表，兩個等級之間取平均
function tough(K, lv) {
  const F = TUNE.foe, H = F.harder, up = P.lv - 1, n = quest ? quest.gap : K.boss ? road.leap.spot : road.leap.road, X = RD.leapOf(K.boss ? 'boss' : quest ? 'dungeon' : 'road', n), h = along(H.hp, P.lv)[0] * X[0], d = along(H.dmg, P.lv)[0] * X[1]; if (K.boss) return [K.hp * h * (1 + up * F.bossUp.hpUp), K.dmg * d * (1 + up * F.bossUp.dmgUp)]; if (quest) return [K.hp * F.spot.hp * h * (1 + up * F.spot.hpUp), K.dmg * F.spot.dmg * d * (1 + up * F.spot.dmgUp)];
  const l = lv - n, [hp, dmg] = along(F.road, l), [k] = along(H.road, l); return [K.hp * hp * k * X[0], K.dmg * dmg * k * X[1]];
}
function pickKind() { if (quest?.hunt) return batches[quest.hunt.img] ? quest.hunt : null; const w = odds(quest ? spotLv() : roadLv()).map((x, i) => x > .002 && batches[ROAD[i].img] ? x : 0), n = w.reduce((a, b) => a + b, 0); let r = Math.random() * n, i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; return n ? ROAD[i] : null; }
// 街道上的戰鬥圈：以你的位置（藍圈）為中心，自動打怪只管圈裡的怪
const fromMe = p => Math.hypot(p.x - street.nav.pos.x, p.z - street.nav.pos.z), outside = p => fromMe(p) > street.leash + 1;
// 在 (px, pz) 旁邊找站得住的地方：先找路面，找不到就用草地；街道上還要離你的位置 max 以內
function spot(px, pz, r0, r1, rad, max = street.leash) { for (let t = 0; t < 80; t++) { const a = R(0, 6.283), r = R(r0, r1), q = { x: px + Math.cos(a) * r, z: pz + Math.sin(a) * r }; if ((world !== street || fromMe(q) < max) && world.canSpawn(q.x, q.z, rad, t > 40)) return q; } return null; }
function recall(e) { // 路上的怪離開戰鬥圈，馬上瞬移到角色旁邊；體力和中毒都照舊
  const q = spot(P.pos.x, P.pos.z, ...TUNE.recall, e.r + .2, street.leash - 3); if (!q) return; endWarn(e); e.pos.set(q.x, 0, q.z); e.vel.set(0, 0, 0); e.st = 'chase'; e.aggro = true; e.alpha = 0; e.atkCd = Math.max(e.atkCd, .6); /* 剛出現先不出手 */ E.spawn(q.x, q.z);
}
/* ---------- 路上的驚喜（規則在 road.js）：菁英怪、寶箱、召喚據點 ---------- */
let road = RD.restore(), chest = null, chestT = null; // chest = 街道上的寶箱 { pos, t, open }
function makeElite(e) { const k = RD.pickElite(); e.elite = k; e.hp = e.maxHp = e.hp * k.hp; e.dmg *= k.dmg; e.fast = k.speed; e.r *= 1.3; e.seen = 9; E.ring('cstar', e.pos.x, e.pos.z, 4.6, 1.6, k.col, { follow: e.pos, s0: .3, vr: 2 }); E.glints(e.pos.x, e.pos.z, 10, .6, k.col, { spread: .6 }); sfx.charge(); toast(`菁英怪：${k.name}${e.K.name}`, '打倒牠會掉比較好的東西'); }
function eliteKill(e) { const d = RD.eliteLoot(road, gear, e.elite, hero.job, P.lv); if (!real) F.count(feat, 'elite'); E.wave(e.pos.x, e.pos.z, 7, e.elite.col, .6); sfx.level(); toss(e, d); got(d); toast(`打倒${e.elite.name}${e.K.name}！`, `拿到${listOf(d)}`); }
function dropChest() { if (chest) return; if (!batches.chest) { if (!chestT) chestT = loadKind('chest').catch(() => { }).finally(() => { chestT = null; }); return; } const q = spot(P.pos.x, P.pos.z, 3.5, 6.5, .5); if (!q) return; chest = { pos: new THREE.Vector3(q.x, 0, q.z), t: 0, open: 0, yaw: R(0, 6.283) }; E.spawn(q.x, q.z); E.glints(q.x, q.z, 10, .6, [1, .9, .5], { spread: .6 }); sfx.ready(); toast('路邊有寶箱！', '走過去就會打開'); }
function updateChest(dt) {
  if (!chest) return; if (world !== street) { if (!chest.open) road.chest = 0; chest = null; return; } const c = chest; c.t += dt; if (c.open) { if ((c.open += dt) > 2.4) chest = null; return; } if (Math.random() < dt * 4) E.glints(c.pos.x, c.pos.z, 1, .7, [1, .9, .5], { spread: 0 });
  if (outside(c.pos)) { const q = spot(P.pos.x, P.pos.z, 2, 4, .5); if (q) c.pos.set(q.x, 0, q.z); } if (Math.random() < dt * 2) E.glints(c.pos.x, c.pos.z, 1, .4, [1, .9, .5], { spread: .2 });
  if (P.st === 'dead' || Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z) > 1.35 && c.t < 45) return; /* 45 秒還走不到就直接打開，不會白白錯過 */ c.open = .01; const d = RD.openChest(road, gear, hero.job, P.lv); if (!real) F.count(feat, 'chest'); E.wave(c.pos.x, c.pos.z, 5, [1, .88, .5], .5); E.glints(c.pos.x, c.pos.z, 14, .5, [1, .9, .5], { spread: .8 }); sfx.forge(); toss(c, d); got(d); gainExp(RD.CHEST.xp * 10); gainJob(RD.CHEST.xp); toast('打開寶箱！', `拿到${listOf(d)}`);
}
let falls = []; function leapFall() { // 跳級挑戰：在路上一直倒下就自動退 5 級
  const n = road.leap.road; if (!n) return; falls = falls.filter(t => time - t < RD.LEAP.within); falls.push(time); if (falls.length < RD.LEAP.falls) return; setLeap('road', RD.LEAP.steps[RD.LEAP.steps.indexOf(n) - 1]); toast('這裡的怪太強了', road.leap.road ? `先退到高 ${road.leap.road} 級` : '先退回平常的難度');
}
function setLeap(k, v) { if (quest || homeT > 0) return toast('先打完現在這一場'); road.leap[k] = v; falls = []; loadKinds(); saveFeat(); goalPage.draw(); }
function callSpot(kind) { // 用存的步數召喚據點
  if (quest || homeT > 0 || world !== street || P.st === 'dead') return toast('先打完現在這一場'); if (!running) return; if (!RD.useCall(road)) return toast('步數還不夠'); E.summon(P.pos); arrive({ ...RD.CALL.spots[kind], called: true }); saveHero();
}
function spawnEnemy(boss = false) { // 王不會隨機出現，留給「走到定點」觸發
  const st = world === street, K = boss ? quest?.king || C.kingOf(gear, spotLv()) : pickKind(); if (!K) return null; if (!batches[K.img]) { if (boss) loadBoss(K); return null; }
  const q = boss && world.throne || (st ? spot(P.pos.x, P.pos.z, 3.5, 8.5, K.r + .2) : spot(clamp(P.pos.x, -9, 9), Math.max(P.pos.z, 12), 5, 11, K.r + .2)); if (!q) return null; const { x, z } = q, lv = boss ? spotLv() : K.lv + over(), [hp, dmg] = tough(K, lv);
  enemies.push({ K, lv, hp, maxHp: hp, pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), y: 0, vy: 0, yaw: R(0, 6.283), st: 'spawn', t: 0, at: R(0, 1), stun: 0, flash: 0, sq: 0, r: K.r, atkCd: R(.2, .9), strafe: R(-1, 1), warn: null, aggro: !!K.boss, wt: 0, wx: 0, wz: 0, alpha: 0, fell: false, seen: 0, slow: 0, poison: null, grit: 0, lost: 0, dmg, gap: quest ? quest.gap : st ? road.leap.road : 0 });
  if (K.boss) { E.entrance(x, z); sfx.spawn(); enemies[enemies.length - 1].t = -.75; /* 演出到一半才現身 */ later.push({ t: .5, f: () => banner(K.name, `Lv ${lv}`, 'boss') }, { t: .75, f: () => { shake(.9); sfx.boom(); } }); } else { E.spawn(x, z, false); if (st && !quest && RD.due(road, P.lv) && !enemies.some(e => e.elite)) makeElite(enemies[enemies.length - 1]); } return enemies[enemies.length - 1];
}
const topOf = e => -atlas[e.K.img].frames['idle/0/0'][5] / atlas[e.K.img].ppu / Math.cos(PITCH), HEADY = 2.05; let emoT = 0, idleT = 0; // 頭頂多高（表情泡泡用）
const feel = (e, name) => { if (time < emoT || !E.emote) return; emoT = time + .35; E.emote(name, e.pos, topOf(e)); }; // 怪物的表情，一次只冒一個
let B = null; const endWarn = e => { if (e.zones) B.clear(e); if (e.warn) { e.warn.on = false; e.warn.o.visible = false; e.warn = null; } };
function hurtEnemy(e, mul, o) {
  if (e.st === 'dead' || e.alpha < .5) return false; const crit = Math.random() < (o.crit ?? .2) + critUp() + X.crit(o), dmg = Math.round(R(88, 124) * mul * power(o) * cardUp(e) * X.taken(e) * (crit ? 1.9 + worn.critDmg + X.critDmg() : 1)); e.hp -= dmg; e.aggro = true; e.seen = 4;
  let dx = e.pos.x - o.x, dz = e.pos.z - o.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (o.dir !== undefined) { dx = dx * .5 + Math.sin(o.dir) * .5; dz = dz * .5 + Math.cos(o.dir) * .5; }
  const h = (e.K.boss ? 1.3 : .7) + e.y; if (!o.quiet) E.hit(e.pos.x - dx * .2, h, e.pos.z - dz * .2, dx, dz, o.heavy, crit, e.K.col, o.el || (hero.job === 'thief' ? 'dark' : job().magic ? 'magic' : 'steel')); nums.add(e.pos.x, h + (e.K.boss ? .3 : .7), e.pos.z, dmg, crit ? 'crit' : 'hit', e);
  const firm = e.grit > 0 && (e.K.boss || !o.heavy), w = e.K.boss ? .2 : (e.st === 'atk' || firm) && !o.heavy ? .3 : 1; e.vel.x = dx * o.knock * w; e.vel.z = dz * o.knock * w; if (o.pop && w === 1) e.vy = o.pop * R(.85, 1.15);
  e.flash = 1; e.sq = 1; combo++; comboT = 2.4; if (!real && combo > feat.n.combo) feat.n.combo = combo; if (trip && combo > trip.combo) trip.combo = combo; P.sp = Math.min(100, P.sp + (o.gain ?? 2.2) * TUNE.sp.gain * (1 + worn.sp)); stop(o.stop * (crit ? 1.35 : 1)); shake(o.shake * (crit ? 1.25 : 1)); sfx.hit(o.heavy); if (crit) sfx.crit();
  const cb = $('combo'); cb.style.opacity = 1; cb.firstElementChild.textContent = combo; if (!CALM && !saver?.isDark()) cb.firstElementChild.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 150, easing: 'steps(3)' });
  if (e.hp <= 0) killEnemy(e, dx, dz, o); else if (!firm && ((!e.K.boss && e.st !== 'atk') || o.heavy)) { /* 怪物出手時只有重擊能打斷；剛被打斷過的會撐住 */ endWarn(e); e.grit = e.K.boss ? TUNE.foe.bossGrit : TUNE.foe.grit; e.st = 'hurt'; e.t = 0; e.stun = o.stun || (o.heavy ? .7 : .38); if (e.stun >= .9) E.dizzy(e.pos, topOf(e) + .1, e.stun); e.yaw = Math.atan2(-dx, -dz); }
  if (e.K.boss && !e.rage && e.st !== 'dead' && e.hp < e.maxHp / 2) { e.rage = true; E.rage(e.pos.x, e.pos.z, e.pos); E.emote('angry', e.pos, topOf(e) + .9, { w: 1.4, life: 1.8 }); sfx.charge(); shake(.5); } /* 只是樣子，不會變強 */
  if (e.st !== 'dead') { X.onHit(e, mul, o); if (o.slow) e.slow = o.slow; if (o.poison) e.poison = { v: o.poison, t: 5, n: .5 }; if (o.normal && Math.random() < sk('t_double')) hurtEnemy(e, mul, { ...o, normal: false, stop: 0, shake: 0, x: o.x, z: o.z }); } return true;
}
// 中毒：每半秒扣一次血，不會打斷動作
function poisonTick(e, dt) { const p = e.poison; p.t -= dt; if ((p.n -= dt) <= 0) { p.n += .5; const dmg = Math.round(106 * p.v * .5 * power({}) * cardUp(e)); e.hp -= dmg; e.seen = 4; nums.add(e.pos.x, 1.2 + e.y, e.pos.z, dmg, 'poison', e); E.bubbles(e.pos.x, e.pos.z, 3); if (e.hp <= 0) return killEnemy(e, 0, 1, { knock: 1 }); } if (p.t <= 0) e.poison = null; }
function killEnemy(e, dx, dz, o) {
  endWarn(e); e.st = 'dead'; e.t = 0; kills++; if (e.K.bone) sfx.bone(); else sfx.pop(); const w = e.K.boss ? .4 : 1; e.vel.x = dx * Math.max(o.knock * 1.3, 6) * w; e.vel.z = dz * Math.max(o.knock * 1.3, 6) * w; e.vy = Math.max(o.pop || 0, 3.5) * w; e.yaw = Math.atan2(-dx, -dz);
  E.die(e.pos.x, e.pos.z, e.K);
  if (e.K.boss) { stop(.2); slowT = .5; shake(.8); P.sp = Math.min(100, P.sp + TUNE.sp.king); } const card = C.cardDrop(gear, e.K.img, !!e.quest || !!e.elite); if (!real) { F.count(feat, 'kills'); F.hunted(feat, e.K.img); } if (!real && C.seen(gear, e.K.img).k === 1) toast(`新發現：${e.K.name}`, `圖鑑 ${KINDS.filter(K => C.seen(gear, K.img).k).length} / ${KINDS.length} 種`); gainExp(expOf(e) * (e.elite ? RD.ELITE.exp : 1) * (1 + worn.exp) * X.loot()); gainJob(JOB_EXP.kill * (e.quest && !e.K.boss ? TUNE.foe.spot.exp : 1) + (e.K.boss && G.left(gear, 'boss') > 0 ? JOB_EXP.boss : 0)); if (e.quest) questKill(e); else if (e.elite) eliteKill(e); else if (!e.K.boss) { RD.killed(road); const d = G.roadDrop(gear, hero.job, P.lv); toss(e, d); got(d); } if (card) { toss(e, { card: 1 }); got({ card: e.K.img }); }
}
function toss(e, d) { if (!d) return; let n = 0; if (d.card) E.drop(e.pos.x, e.pos.z, 'card', P.pos, true, .1 * n++); if (d.card || d.got?.c?.length) later.push({ t: .9, f: () => E.emote('heart', P.pos, HEADY) }); if (d.got) E.drop(e.pos.x, e.pos.z, 'bag', P.pos, d.got.c?.length > 0, .1 * n++); for (const k in d.mats || {}) E.drop(e.pos.x, e.pos.z, k, P.pos, false, .1 * n++); } // 掉的東西從怪身上彈出來，再飛到角色手上
const need = TUNE.need, expOf = e => { const [k, a, b] = TUNE.foe.expDiff; const n = e.gap || 0, m = RD.leapExp(e.quest ? 'spot' : 'road', n) * (e.quest && !e.K.boss ? TUNE.foe.spot.exp : 1); return Math.round(e.K.exp * m * (e.K.boss ? 1 : clamp(1 + k * (e.lv - n - P.lv), a, b))); };
/* ---------- 職業和技能（規則在 jobs.js） ---------- */
let hero = J.fresh(), page = null, X = null; const sk = (id, k) => J.value(hero, id, k), job = () => JOBS[hero.job], base = () => J.root(hero.job); // 沒學或不是這個職業的技能，sk() 都是 0。base = 一轉的職業，裝備和武器看這個。X = 二轉技能（skills2.js）
const walkFast = () => ['walk', 'run'].includes(pace.state(time).level?.id), power = o => P.atk * (1 + sk('s_master') + sk('m_master') + (o.normal ? sk('n_combo') : 0) + X.power(o));
const critUp = () => (walkFast() ? sk('t_light') : 0) + worn.crit;
const cardUp = e => 1 + worn.all + (job().magic ? worn.magic : worn.phys) + (e.quest || e.K.boss ? worn.foe : 0); // 卡片讓傷害乘幾倍
function refresh(full) { // 等級、職業或被動技能改變後，重算攻擊和體力
  const old = P.maxHp; worn = G.total(gear, hero.job); P.atk = 1 + TUNE.atk * (P.lv - 1) + worn.atk / 100; P.maxHp = Math.round((TUNE.hp + TUNE.hpUp * (P.lv - 1) + worn.hp) * (job().hp || 1) * (1 + sk('n_body') + sk('s_body') + worn.hpUp)); if (full) P.hp = P.maxHp; else P.hp = clamp(P.hp / old * P.maxHp, P.st === 'dead' ? 0 : 1, P.maxHp); bagPage?.mark(); suit();
}
/* ---------- 裝備（規則在 gear.js） ---------- */
let gear = null, worn = G.NONE, bagPage = null; // worn = 穿著的裝備和卡片加起來
function loot(icon, col, s, p) { if (saver?.isDark()) return; const b = $('loot'), d = document.createElement('div'), c = document.createElement('canvas'); if (p) drawGear(c, G.lookOf(p, hero.job)); else drawIcon(c, icon, col); d.append(c, s); b.append(d); while (b.children.length > 4) b.firstChild.remove(); d.animate([{ opacity: 0 }, { opacity: 1, offset: .06 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 3200 }).onfinish = () => d.remove(); }
function got(d) { // 撿到東西：旁邊跳一行小字，不擋畫面
  if (!d) return; for (const s of namesOf(d)) keep(...s); if (d.card) { loot('card', C.colorOf(d.card), C.cardName(d.card)); toast(`拿到${C.cardName(d.card)}！`); sfx.level(); } lines(d); saveHero(); bagPage?.mark(); bagPage?.draw();
}
const namesOf = d => [...(d.card ? [[C.cardName(d.card), 1]] : []), ...(d.got ? [[G.nameOf(d.got) + holes(d.got), 1]] : []), ...Object.entries(d.mats || {}).map(([k, n]) => [G.MATS[k].name, n])], keep = (s, n) => { if (trip) trip.loot[s] = (trip.loot[s] || 0) + n; }, listOf = d => namesOf(d).map(([s, n]) => n > 1 ? `${s} ×${n}` : s).join('、');
function lines(d) { const line = (p, a, z = '') => { loot('', null, a + G.nameOf(p) + holes(p) + (p.slot === 'weapon' && p.job !== base() ? `（${JOBS[p.job].name}用）` : '') + z, p); }; if (d.got) line(d.got, ''); for (const k in d.mats) loot(G.MATS[k].icon, null, `${G.MATS[k].name} +${d.mats[k]}`); if (d.broke) line(d.broke, '背包滿了，', ' 已分解'); }
const fit = () => { const p = G.fitWeapon(gear, hero.job, P.lv); if (p) toast(`送你一把${G.nameOf(p)}`); };
let real = null; // 試玩別的角色等級時，記住原本的等級、經驗和裝備；存檔只存原本的
const roadSave = () => { const r = real?.road || road; if (real || !quest?.p.called) return r; const c = { ...r }; RD.backCall(c); return c; }; // 召喚的據點還沒打完就關掉遊戲，也會還你
const saveHero = () => save({ rate: RATE, lv: (real || P).lv, exp: (real || P).exp, ...hero, ...G.pack(real?.gear || gear), road: roadSave() });
function testLv(lv) { if (quest || homeT > 0) return toast('先打完現在這一場'); if (lv) real ??= { lv: P.lv, exp: P.exp, gear, road }; else if (!real) return toast('現在就是原本的等級'); P.lv = lv || real.lv; P.exp = lv ? 0 : real.exp; gear = lv ? G.fresh(hero.job, lv, true) : real.gear; road = lv ? RD.restore(real.road) : real.road; if (!lv) { real = null; fit(); saveHero(); } for (const e of enemies) endWarn(e); enemies.length = 0; refresh(true); bagPage.draw(); loadKinds(); toast(lv ? `試玩 Lv ${lv}，穿當時的裝備，不會存檔` : `回到 Lv ${P.lv}`); }
function gainJob(n) {
  if (real) return; // 試玩等級時不動真的職業進度
  const up = J.addExp(hero, n); if (!up) return; saveHero(); J.ready(hero) ? toast('可以接轉職任務了！', '按「技能」選劍士、盜賊或法師') : J.ready2(hero) && !hero.trial && hero.prog[hero.job].lv - up < J.TRIAL2.from ? toast('可以接二轉任務了！', '按「技能」看兩條路線') : secondDone() ? 0 : toast(`${job().name} 職業 ${hero.prog[hero.job].lv} 級，技能點 +${up}`); page?.mark(); page?.draw(); buttons(); sfx.ready();
  E.heal(P.pos);
}
function dress() { // 換上目前職業的圖
  const old = doll; doll = new PaperDoll(scene, job().layers); old?.dispose(); ghosts.length = 0; nameTag(); P.anim = 'idle'; P.f = 0; P.step = P.chain = 0; P.cd = {}; X.rest(); G.setWearer(hero.job); if (P.st !== 'dead') { endSpin(); setSt('move'); } P.y = 0; zoomT = 1; page?.mark(); buttons(); suitKey = ''; suit();
}
let suitKey = '', suitRun = 0; // 身上穿的圖
async function suit() { // 穿的裝備變了，就把那幾張圖載好再換上；載不到就維持原本的衣服
  const o = G.outfit(gear, hero.job), names = Object.values(o), key = names.join(); if (!doll || key === suitKey) return; suitKey = key; const run = ++suitRun, to = doll; const got = await Promise.allSettled(names.map(n => loadGear([n], job().layers.body))); if (run !== suitRun || to !== doll) return;
  for (const k in o) if (!atlas[o[k]]) delete o[k]; doll.wear(o); dropGear(names); if (got.some(r => r.status === 'rejected')) suitKey = ''; bagPage?.draw(); // 有缺的下次再試
}
const nameTag = () => { const t = F.titleOf(feat.title); txt($('who'), t ? `${t}・${job().name}` : `${job().name}（${job().tag}）`); };
let dressing = false;
async function wear(j, effect) { // 先把圖載好再換，避免閃爍
  if (dressing) return false; dressing = true; try { await loadSprites(Object.values(JOBS[j].layers)); if (!effect()) return false; dress(); fit(); refresh(true); saveHero(); page?.draw(); bagPage?.draw(); return true; } catch (e) { console.warn(e); toast('角色圖載入失敗，請檢查網路'); return false; } finally { dressing = false; }
}
const changeJob = async j => { const back = J.known(hero, j); if (quest) return toast('先打完現在這一場'); if (await wear(j, () => J.change(hero, j))) { page.open(false); levelFx(); toast(back ? `換成${job().name}了` : `轉職成功！你是${job().name}了`, back ? '等級和技能都還在' : J.isSecond(j) ? '一轉的技能都還在。學新技能，再到「技能」選要帶哪三招' : `開始掉${G.setFor(j, P.lv).name}裝備。職業升級拿技能點，學主動技能和大招`); } };
const testJob = j => wear(j, () => { hero.trial = null; hero.pass = false; hero.job = j; for (const k of J.active(hero)) if (k !== j) hero.prog[k] = { lv: JOBS[k].max, exp: 0 }; hero.prog[j] ??= { lv: 1, exp: 0 }; J.pack(hero); return true; }).then(ok => ok && toast('換成' + job().name));
function testLevel(n) { const p = hero.prog[hero.job]; if (p.lv >= job().max) return toast('職業等級已滿'); p.lv = Math.min(job().max, p.lv + n); p.exp = 0; saveHero(); page.mark(); buttons(); toast(`${job().name} 職業 ${p.lv} 級，剩 ${J.points(hero)} 點`); }
const faces = new Map(); let looks = null; const LOOKS = Object.keys(JOBS).filter(J.isSecond);
async function portrait(j, cv, big = 1) { // 技能頁的職業預覽
  const g = cv.getContext('2d'); if (J.isSecond(j) && j !== hero.job) { const im = looks ??= new Image(); if (!im.src) im.src = './sprites/gear/looks2.webp'; try { await im.decode(); } catch { looks = null; return; } const w = im.width / LOOKS.length; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, LOOKS.indexOf(j) * w, 0, w, im.height, 0, 0, cv.width, cv.height); return; } // 還沒轉的二轉職業：畫穿著曙光套裝的樣子（tools/playtest/looks.cjs 產生）
  let l = JOBS[j].layers; try { await loadSprites(Object.values(l)); } catch { return; } if (J.root(j) === base() && doll?.base === l) l = doll.layers; // 目前的職業畫出身上穿的
  const z = cv.width / 76 * big, s = z * 38 / atlas[l.body].ppu, W = cv.width, H = cv.height, list = stack(l, 'idle', 7, 0).filter(([, a, id]) => a.frames[id]?.[2]), key = [W, H, big, ...list.map(([, a, id, dx, dy]) => [a.im.src, id, dx, dy])].join(); let c = faces.get(key);
  if (!c) { // 整張大圖在這裡解開會卡半秒，所以在背景只剪出要的那一格。畫好的留一份，下次直接用
    const cut = await Promise.all(list.map(async ([, a, id]) => { const f = a.frames[id]; try { return [await createImageBitmap(await (await fetch(a.im.src, { cache: 'force-cache' })).blob(), f[0], f[1], f[2], f[3]), 0, 0]; } catch { return [a.im, f[0], f[1]]; } })); c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.translate(W / 2, H - 7 * z); q.scale(s, s); list.forEach(([, a, id, dx, dy], i) => { const f = a.frames[id], [im, x, y] = cut[i]; q.drawImage(im, x, y, f[2], f[3], f[4] + dx, f[5] + dy, f[2], f[3]); im.close?.(); });
    if (faces.size > 7) faces.delete(faces.keys().next().value); faces.set(key, c); }
  g.clearRect(0, 0, W, H); g.drawImage(c, 0, 0);
}
let skillIds = [], ultId = null;
function buttons() { // 按鈕跟著職業換圖示；還沒學的不顯示
  skillIds = J.skillsOf(hero, 'active'); ultId = J.skillsOf(hero, 'ult')[0] || null; for (let i = 0; i < 3; i++) { const b = $('sk' + i), id = skillIds[i]; b.hidden = !id || !sk(id); if (!id) { b._id = null; continue; } if (b._id !== id) { b._id = id; drawIcon(b.querySelector('canvas'), SKILLS[id].icon); b.style.background = SKILLS[id].color; b.setAttribute('aria-label', SKILLS[id].name); } }
  const u = $('ult'); u.hidden = !ultId || !sk(ultId); if (ultId && u._id !== ultId) { u._id = ultId; drawIcon(u.querySelector('canvas'), SKILLS[ultId].icon); u.setAttribute('aria-label', '大招：' + SKILLS[ultId].name); }
}
function gainExp(n) {
  P.exp += n; if (P.lv >= TUNE.maxLv) P.exp = Math.min(P.exp, need(P.lv) - 1); if (P.exp < need(P.lv)) return saveHero(); const lv0 = P.lv; while (P.lv < TUNE.maxLv && P.exp >= need(P.lv)) { P.exp -= need(P.lv); P.lv++; } loadKinds(); refresh(true); saveHero(); toast(`升級了！ Lv ${P.lv}`, news(lv0)); banner('LEVEL UP', `Lv ${P.lv}`); levelFx();
}
function news(lv0) { // 升級帶來什麼：數值、新裝備、新怪
  const n = P.lv - lv0, s = G.setFor(hero.job, P.lv), a = odds(lv0), k = ROAD.filter((K, i) => a[i] < .06 && odds()[i] >= .06); return [`攻擊 +${Math.round(TUNE.atk * 100 * n)}、體力 +${TUNE.hpUp * n}`, s !== G.setFor(hero.job, lv0) ? `開始掉${s.name}裝備` : '', k.length ? `開始遇到${k.map(K => K.name).join('、')}` : '', ...C.KINGS.filter(K => K.lv > lv0 && K.lv <= P.lv).map(K => `「王出現」定點會來${K.name}`)].filter(Boolean).join('，');
}
function levelFx() {
  sfx.level();
  E.level(P.pos);
}
function area(x, z, range, o, filter) { let n = 0; if (X.many() && enemies.filter(e => e.st !== 'dead' && Math.hypot(e.pos.x - x, e.pos.z - z) <= range + e.r && (!filter || filter(e))).length > 2) o = { ...o, many: true }; for (const e of enemies) { if (Math.hypot(e.pos.x - x, e.pos.z - z) > range + e.r || (filter && !filter(e))) continue; if (hurtEnemy(e, o.dmg, { x, z, ...o })) n++; } return n; }
function dust(x, z, n, s, r0 = .3) { for (let i = 0; i < n; i++) { const a = R(0, 6.283); fx.p.add({ x: x + Math.cos(a) * r0, z: z + Math.sin(a) * r0, y: .15, vx: Math.cos(a) * s * R(.5, 1), vz: Math.sin(a) * s * R(.5, 1), vy: R(.3, 1.6), drag: 4, s0: .2, s1: R(.45, .8), life: R(.35, .7), type: SMOKE, r: .93, gr: .88, b: .74, a: .7 }); } }

/* 轉職任務（內容在 jobs.js 的 TRIALS）：r 是 march、visit 的結果 */
function trialStep(r) {
  if (!r) return; const t = hero.trial, two = J.isSecond(t.to), T = two ? { name: `成為${JOBS[t.to].name}` } : J.TRIALS[t.to], V = J.trialView(hero); if (two && r !== 'pass') { toast('二轉任務有進展！', V ? `接下來：${V.name}` : `剩下職業練滿 ${JOBS[base()].max} 級`); trip?.done.push('二轉任務完成一關'); sfx.level(); saveHero(); page.mark(); page.draw(); goalPage?.mark(); return; } if (r === 'pass') { toast('轉職任務完成！', `按「技能」轉職成${JOBS[t.to].name}`); trip?.done.push(`轉職任務：${T.name}`); levelFx(); sfx.level(); } else { toast('轉職任務完成一半', `接下來：${V.name}`); sfx.ready(); } saveHero(); page.mark(); page.draw(); goalPage?.mark();
}
const secondDone = () => { if (!hero.trial || !J.isSecond(hero.trial.to)) return false; const r = J.march(hero, 0, false, G.today()); trialStep(r); return r === 'pass'; }; // 任務先做完、等級最後才滿的人：一升到滿級就能轉
const reached = p => { if (!real) trialStep(J.visit(hero, p.event, G.today(), true)); }, nearTrial = () => { if (hero.trial && !hero.pass) for (const p of places.here()) reached(p); }; // 剛來過、還在冷卻的定點也算到了
function takeTrial(j) { if (!J.accept(hero, j)) return; saveHero(); page.mark(); goalPage.mark(); sfx.ready(); J.isSecond(j) ? toast(`接下二轉任務：${JOBS[j].name}`, '全部的關卡在「技能」裡') : toast(`接下轉職任務：${J.TRIALS[j].name}`, J.TRIALS[j].text); if (world === street) nearTrial(); }
/* ---------- 現實走路 → 生怪：不走就不會有新的怪 ---------- */
// 走越快越密集；坐車時就算有晃動也不生怪
const pack = () => P.lv >= TUNE.foe.packAt[1] ? 3 : P.lv >= TUNE.foe.packAt[0] ? 2 : 1; // 一次出幾隻；平均每步出怪量不變
let bank = 0, stash = 0, sim = null, simStep = 0, walk = null; const pace = new Pace(), missed = new Missed(), alive = () => enemies.filter(e => e.st !== 'dead').length;
function walked(n, meters = n * PACE.stride(pace.state(time).cadence)) {
  if (!running) return; pace.add(n, meters, time); const s = pace.state(time); if (s.mode !== 'car' && s.level) { if (!real) { F.count(feat, 'steps', n); trialStep(J.march(hero, n, s.level.id !== 'slow', G.today())); } if (trip) { trip.steps += n; trip.meters += meters; } } if (s.mode !== 'car' && s.level && P.st !== 'dead') X.steps(n); if (s.mode !== 'car' && s.level && P.st !== 'dead') P.hp = Math.min(P.maxHp, P.hp + P.maxHp * (sk('s_march') + worn.heal) * n / 10); if (!live()) places.moved(meters, s.mode); if (s.mode === 'car' || !s.level) { bank = 0; return; }
  { const q = RD.walk(road, n); if (q.call) toast('可以召喚據點了！', '打開左邊的目標頁，就能在這裡打王或副本'); if (q.chest && world === street && !P.tired && P.st !== 'dead') dropChest(); } if (world !== street) { stash = Math.min(TUNE.maxEnemies, stash + n / s.level.perEnemy); return; } /* 打王時走的步數先存著，回到街道後出怪加倍，直到用完 */ if (P.tired || P.st === 'dead') { bank = 0; return; } { const a = n / s.level.perEnemy, b = Math.min(stash, a); stash -= b; bank += a + b; } const g = pack(); while (bank >= g) { if (alive() >= TUNE.maxEnemies) { bank = g - .1; break; } bank -= g; for (let i = 0; i < g; i++) if (!spawnEnemy()) stash = Math.min(TUNE.maxEnemies, stash + 1); /* 沒地方站就先存著 */ }
}
function setSim(s) { if (!s && sim) endTrip(); sim = s; pace.reset(); simStep = 0; if (s) { walk.stop(); startTrip(true); walk.auto(true); $('steps').hidden = false; toast('模擬' + s.name); } $('simt').textContent = s ? '（模擬）' : ''; }
function simulate(dt) { if (!sim) return; simStep += sim.cadence / 60 * dt; const n = Math.floor(simStep); simStep -= n; walked(n, sim.kmh / 3.6 * dt); }
function paceHud() {
  const s = pace.state(time), busy = world !== street; txt($('next'), busy ? '' : s.mode === 'car' ? (s.kmh < .8 ? '停下來了，下車走幾步才出怪' : '坐車中，不出怪') : P.tired ? '沒體力，休息一下，先不出怪' : s.mode === 'still' ? '沒有在走，不出怪' : `${s.level.name} ${s.kmh.toFixed(1)} 公里/時，再 ${Math.max(1, Math.ceil((pack() - bank) * s.level.perEnemy / (stash > 0 ? 2 : 1)))} 步出${pack() > 1 ? ` ${pack()} 隻` : ''}怪`); if (!busy) { if (live()) { places.near(s.mode); if (s.mode !== 'car') nearTrial(); } else places.label(s.mode); }
}
/* ---------- 目標：任務、每日、成就（規則在 goals.js） ---------- */
let feat = null, goalPage = null, showResult = null, feated = '', checkT = 0, trip = null, tripWait = null; // trip = 這一趟走路，結束時結算
const goalState = () => ({ lv: P.lv, hero, gear, steps: walk?.total() || 0, f: feat });
const saveFeat = () => { const s = JSON.stringify(feat); if (s !== feated) { feated = s; save({ rate: RATE, feat, trial: hero.trial, road: roadSave() }); } };
function award(g) { // 發獎勵，回傳拿到什麼
  const d = g.gear ? G.give(gear, g.gear, hero.job, P.lv) : {}; if (g.mats) { G.addMats(gear, g.mats); d.mats = { ...g.mats }; } if (g.card) { gear.cards[g.card] = (gear.cards[g.card] || 0) + 1; d.card = g.card; } for (const s of namesOf(d)) keep(...s); const x = F.xpOf(g); if (x) { gainExp(x.exp); gainJob(x.job); } return d;
}
function checkGoals(first) { // 有完成的就發獎勵；試玩等級和打王時先不算。first：舊玩家第一次開，一次補發
  if (real || quest) return; if (F.rollDay(feat)) goalPage.draw(); const l = F.check(goalState()); if (l.length) {
    const word = { task: '任務完成', day: '今日目標', stamp: '走路印章', week: '本週挑戰', feat: '成就' }, all = {}; for (const x of l) { const d = award(x.gift); if (trip) trip.done.push(x.name); if (first) { for (const [s, n] of namesOf(d)) all[s] = (all[s] || 0) + n; continue; } lines(d); if (d.card) loot('card', C.colorOf(d.card), C.cardName(d.card)); toast(`${word[x.kind]}：${x.name}`, `${x.title ? `稱號「${x.title}」，` : ''}拿到${[...F.xpText(x.gift), listOf(d)].filter(Boolean).join('、')}`); sfx.level(); }
    if (first) setTimeout(() => toast(`補發 ${l.length} 個目標的獎勵`, Object.entries(all).slice(0, 4).map(([s, n]) => n > 1 ? `${s} ×${n}` : s).join('、') + (Object.keys(all).length > 4 ? ' 等' : '')), 1200); saveHero(); nameTag(); bagPage.mark(); bagPage.draw();
  } saveFeat(); goalPage.mark();
}
function startTrip(isSim) { if (trip) endTrip(); trip = { sim: isSim, steps: 0, meters: 0, t: time, kills, combo: 0, lv: P.lv, job: hero.job, jl: hero.prog[hero.job].lv, loot: {}, done: [] }; }
function endTrip() { if (!trip) return; checkGoals(); const t = trip; trip = null; if (t.steps < 20) return; const r = { ...t, sec: time - t.t, kills: kills - t.kills, lv: [t.lv, P.lv], job: t.job === hero.job ? [t.jl, hero.prog[hero.job].lv] : [1, hero.prog[hero.job].lv], day: feat.day.steps, next: F.next(goalState()) }; if (quest || homeT > 0) tripWait = r; else showResult(r); } // 還在打王就等打完再顯示
function autoBtn() { const b = $('auto'), t = world !== street; b.disabled = t; document.body.classList.toggle('fight', t); /* 小螢幕打王時，用不到的按鈕先收起來 */ txt(b.querySelector('.t'), t ? '手動' : '自動'); b.setAttribute('aria-pressed', !t && input.auto); if ($('leave').hidden === !!quest) { $('leave').hidden = !quest; $('leave').textContent = '離開據點'; } $('quest').classList.toggle('off', t); }
function cta() { // 中下方的大按鈕：沒在走路時是「開始走路」，到定點時是「挑戰」
  const p = quest || homeT > 0 || P.st === 'dead' ? null : places.face(), go = !p && !quest && homeT <= 0 && !walk.isOn() && !sim, b = $('cta'); b.hidden = !p && !go; b.classList.toggle('fight', !!p); if (p) { txt(b.firstElementChild, `挑戰${p.event === 'boss' ? '王' : '副本'}：${p.name}`); txt(b.lastElementChild, road.leap.spot ? `高你 ${road.leap.spot} 級，先停下來再按` : '先停下來，看看四周再按'); } else if (go) { txt(b.firstElementChild, '開始走路'); txt(b.lastElementChild, '真的走，怪物才會出現'); }
}
function tip() { // 倒下時提醒可以怎麼變強
  const n = J.points(hero), better = Object.keys(G.SLOTS).some(s => gear.bag.some(p => p.slot === s && G.better(gear, p, hero.job, P.lv))), stone = Object.keys(G.SLOTS).map(s => G.wornOf(gear, s)).some(p => p && G.canRefine(p) && p.r < G.safeOf(p) && gear.mats[G.matOf(p)] > 0); return n ? `還有 ${n} 點技能點，到「技能」學` : better ? '有更好的裝備，到「裝備」換上' : stone ? '有材料可以強化，到「裝備」試試' : '';
}
// 切換地圖：平常在街道，打王和副本時進到草原
/* ---------- 光線 ---------- */
let light = DAY, lightT = 0, lamps = null, life = null, clock = null; const LIGHT = 'walk-rpg-light'; let byTime = true; try { byTime = localStorage.getItem(LIGHT) !== 'day'; } catch { /* 不能存就跟著時間 */ }
function setLight() { // 跟著手機的時間調整光線，每分鐘看一次；clock 是測試用的固定時間
  const L = light = world.light ? world.light : byTime || clock ? lightAt(clock || new Date()) : DAY, { sun, hemi } = town, key = JSON.stringify(L.sun.map(v => v.toFixed(2)).concat(L.si.toFixed(2), L.hi.toFixed(2))); lightT = 60; if (key === setLight.key) return; setLight.key = key;
  sun.color.setRGB(...L.sun, THREE.SRGBColorSpace); sun.intensity = L.si; hemi.color.setRGB(...L.sky, THREE.SRGBColorSpace); hemi.groundColor.setRGB(...L.ground, THREE.SRGBColorSpace); hemi.intensity = L.hi; scene.background.setRGB(...L.bg, THREE.SRGBColorSpace); scene.fog.color.copy(scene.background);
  shared.uTint.value.set(...L.tint); const M = town.kit.mats; M.house.emissiveIntensity = L.night * .95; M.water.color.setRGB(...L.tint, THREE.SRGBColorSpace); lamps.light(L.night); street.bake?.reset(); renderer.shadowMap.needsUpdate = true;
}
function enterWorld(w, x, z) { for (const e of enemies) endWarn(e); enemies.length = 0; ghosts.length = shots.length = later.length = fx.s.list.length = 0; life.world = null; /* 特效的位置是舊地圖的，一起清掉 */ X?.clear(); world.root.visible = false; world = w; w.root.visible = true; if (w !== street && P.tired) { P.tired = false; P.hp = Math.max(P.hp, P.maxHp * TUNE.foe.tired.until); } w.enter(); lamps.set(w.spots.lamps); setLight(); lamps.light(light.night); renderer.shadowMap.needsUpdate = true; P.pos.set(x, 0, z); P.y = 0; if (P.st !== 'dead') { endSpin(); setSt('move'); } P.follow = false; look.x = x; look.z = z; if (!CALM && running) $('white').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }); }
const goHome = () => { enterWorld(street, street.nav.pos.x, street.nav.pos.z); dropKinds(); if (tripWait) { showResult(tripWait); tripWait = null; } };

/* ---------- 真實地圖和 GPS ---------- */
let loading = false, retryT = 0; const live = () => !!(gps.id !== null && !sim && world === street && street.proj && street.nav.target);
async function swapStreet(map, moving) { // 蓋好新的街道再換上；走路途中換的話接著玩，不閃也不清怪
  const old = street, next = await buildStreet(scene, map, town, renderer, running); if (quest || homeT > 0) { next.dispose(); return false; } /* 蓋的時候剛好進了據點 */ const d = moving && world === old && map.org && old.org ? [0, 1].map(i => (old.org[i] - map.org[i]) * SCALE) : null;
  street = next; places.use(street.places); $('credit').hidden = !map.real; if (d && Math.hypot(...d) < 130) glide(old, ...d); else goHome(); if (world === street && lamps) { lamps.set(street.spots.lamps); lamps.light(light.night); } old.dispose(); return true;
}
function glide(old, dx, dz) { // 新地圖的中心不一樣，把所有東西一起搬過去，看起來就像沒換過
  const N = street.nav, A = old.nav, mv = o => { o.x += dx; o.z += dz; }; Object.assign(N.pos, A.pos); mv(N.pos); if (A.target) { N.target = { ...A.target }; mv(N.target); } N.v = A.v; if (A.target) N.shift(A, dx, dz); N.road = A.road; for (const l of [[P.pos, look], chest ? [chest.pos] : [], enemies.map(e => e.pos), shots, ghosts, nums.list, ...Object.values(fx).map(f => f.list || [])]) l.forEach(mv);
  P.lx += dx; P.lz += dz; for (const e of enemies) if (e.ax !== undefined) { e.ax += dx; e.az += dz; } for (const q of fx.pl.pool) if (q.on) mv(q.o.position); X.move(dx, dz); world = street; street.enter(true);
}
async function loadMap(lat, lon, moving) { // 抓地圖、蓋街道；失敗就留在原本的地圖
  if (loading) return false; loading = true; const go = moving && street.proj; if (!go) toast('載入地圖中…'); try { const m = await fetchMap(lat, lon, GPS.mapSize, ...(go ? [places.now(street.raw, street.proj), street.proj.m] : [])); await new Promise(r => setTimeout(r, 60)); if (quest || homeT > 0) return false; return await swapStreet(m, go); } catch (e) { console.warn(e); toast(/沒有可以走/.test(e.message) ? e.message : '地圖載入失敗，請檢查網路'); retryT = time + 15; return false; } finally { loading = false; }
}
async function onFix(f) {
  if (sim) return; pace.setGps(f.kmh, time); const go = () => { const [x, z] = street.toLocal(f.lat, f.lon); street.nav.follow(x, z, f.kmh, f.acc); };
  const far = !street.proj || (([x, z]) => Math.max(Math.abs(x), Math.abs(z)))(street.proj.to(f.lat, f.lon)) > street.half - 110;
  if (far && !loading && !quest && homeT <= 0 && time > retryT && (!street.proj || pace.state(time).mode !== 'car')) { const first = !street.proj; if (await loadMap(f.lat, f.lon, true) && !sim) { go(); if (first) { goHome(); toast(street.nav.road); } } return; }
  if (street.proj && !(far && pace.state(time).mode === 'car')) go();
  if (!walk.counting() && f.kmh > 1.5 && f.kmh < 15 && f.dt > 0) { const m = f.kmh / 3.6 * f.dt; walked(m / .7); } // 沒有動作感應時，用移動距離換算步數
  else if (walk.counting() && !self.appNative) { const n = missed.fix(f.kmh, f.dt, f.acc, pace, time); if (n) walk.add(n); } // 有感應但漏算時補回來（app 用系統計步，不用補）
}
const gps = new Gps(onFix, e => { if (e.code === 1) { gps.stop(); toast('沒有定位權限，先用步數計算'); } else if (time > retryT) { retryT = time + 15; toast('GPS 訊號弱，請到空曠處'); } });
const MAPS = [
  { id: 'map0', name: '虛構街區', on: () => !street.proj, go: () => { if (quest || homeT > 0) return toast('先打完現在這一場'); if (loading) return toast('地圖還在載入，等一下再試'); walk.stop(); loading = true; swapStreet(MAP).finally(() => loading = false); } },
  { id: 'map1', name: DEMO.name, on: () => !!street.proj && street.demo, go: async () => { if (quest || homeT > 0) return toast('先打完現在這一場'); if (self.claude) return toast('真實地圖要在網站版才能用'); walk.stop(); if (await loadMap(DEMO.lat, DEMO.lon)) { street.demo = true; toast(DEMO.name); } } },
  { id: 'map2', name: '我的位置', on: () => !!street.proj && !street.demo, go: () => { if (quest || homeT > 0) return toast('先打完現在這一場'); if (!HAS_GPS) return toast('定位要在網站版才能用'); walk.stop(); toast('正在找你的位置…'); navigator.geolocation.getCurrentPosition(p => loadMap(p.coords.latitude, p.coords.longitude), e => toast(e.code === 1 ? '沒有定位權限' : '找不到你的位置'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }); } },
];
/* ---------- 走到定點 → 王、副本、特殊事件 ---------- */
let quest = null, places = null, homeT = 0;
const arenas = {}, arenaOf = k => arenas[k] ||= buildArena(k, scene, town, town.sun); // 據點的場地，第一次去才蓋
function banner(s, sub = '', cls = '') { // 畫面中間的大字：進場、王登場、升級
  if (saver?.isDark()) return; const b = $('banner'); b.className = cls; b.firstElementChild.textContent = s; b.lastElementChild.textContent = sub; for (const e of [b, b.firstElementChild, b.lastElementChild]) e.getAnimations().forEach(a => a.cancel()); b.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1900 }); if (CALM) return;
  b.firstElementChild.animate([{ transform: 'scale(1.6)', letterSpacing: '.5em' }, { transform: 'none', letterSpacing: '.12em' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' }); b.lastElementChild.animate([{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'translateY(10px)', opacity: 0, offset: .4 }, { transform: 'none', opacity: 1 }], { duration: 700 });
}
function arrive(p) {
  if (p.event === 'treasure') { P.hp = P.maxHp; P.sp = Math.min(100, P.sp + TUNE.sp.event); E.level(P.pos); sfx.level(); toast(`體力全滿，經驗 +${p.exp}`); gear.pull = Date.now() + C.PULL * 1000; if (gear.bag.some(q => q.c.length)) toast('10 分鐘內可以到「裝備」拆卡片'); bagPage.draw(); gainExp(p.exp); gainJob(JOB_EXP.treasure); return; }
  const held = toastQ.splice(0); /* 還沒播的訊息等打完再播，不要擋住手動戰鬥 */ const A = arenaOf(p.event !== 'boss' ? 'dungeon' : VENUE[C.kingOf(gear, spotLv())?.img] || 'boss'); enterWorld(A, ...A.start); banner(A.name, p.event === 'boss' ? '王就在這裡' : `打倒 ${p.count} 隻怪物`); if (C.bossKills(gear) + feat.n.dungeon < 3) toast('這裡要自己打！', `左邊移動，右邊攻擊。看到紅圈就走開，倒下 ${TUNE.foe.lives} 次失敗`); else toast('據點只能手動打', `倒下 ${TUNE.foe.lives} 次就失敗`);
  const hunt = p.event === 'dungeon' ? C.huntOf(gear, spotLv()) : null, king = p.event === 'boss' ? C.kingOf(gear, spotLv()) : null, gap = road.leap.spot; if (gap) toast(`高你 ${gap} 級的挑戰`, '很難贏，小心紅圈');
  quest = { p, hunt, king, gap, left: p.event === 'boss' ? 1 : p.count, kills: 0, total: p.event === 'boss' ? 1 : p.count, t: 1.2, held, lives: TUNE.foe.lives };
  if (gap) loadKinds(); if (king) loadBoss(king); if (hunt && !batches[hunt.img]) { const q = quest; loadSprites([hunt.img]).then(() => addBatch(hunt.img)).catch(() => { q.hunt = null; }); } // 選的怪太低等時圖還沒載入，載不到就打平常的怪
}
function updateQuest(dt) { // 一次放幾隻，打完再補，直到全部打倒
  if (homeT > 0 && (homeT -= dt) <= 0) goHome(); if (!quest) return; quest.t -= dt; const boss = quest.p.event === 'boss', up = enemies.filter(e => e.quest && e.st !== 'dead').length;
  if (quest.left > 0 && quest.t <= 0 && up < (boss ? 1 : quest.p.atOnce)) { const e = spawnEnemy(boss); if (e) { e.quest = quest; e.aggro = true; quest.left--; quest.t = .4; } }
  places.text((boss ? (batches[quest.king.img] ? `王：${quest.king.name}` : '王正在趕來，請稍等') : `副本 ${quest.kills} / ${quest.total}`) + `，剩 ${quest.lives} 條命`);
}
function quitQuest(...say) { // 離開或失敗：沒有獎勵，等 5 分鐘可以再挑戰；召喚的還你一次
  const { p, held, lives } = quest; quest = null; $('dead').style.display = 'none'; if (P.st === 'dead') { P.hp = P.maxHp * (lives > 0 ? TUNE.foe.tired.until : 1); setSt('move'); } places.text(''); goHome(); if (p.called) { RD.backCall(road); saveHero(); } else places.again(p); toast(...say); toastQ.push(...held);
}
function questKill(e) { if (!quest || e.quest !== quest) return; if (++quest.kills < quest.total) return; const p = quest.p; setTimeout(() => toastQ.push(...e.quest.held), 1000); quest = null; homeT = 3; if (!real) trialStep(J.won(hero, p.event, e.quest.lives >= TUNE.foe.lives, G.today())); const more = RD.leapMats(e.quest.gap); if (p.event === 'dungeon') { gainExp(Math.round(TUNE.foe.spot.clear * RD.leapExp('spot', e.quest.gap) * (1 + worn.exp))); if (G.left(gear, 'dungeon') > 0) gainJob(JOB_EXP.dungeon); if (!real) F.count(feat, 'dungeon'); } const d = G.prize(gear, p.event === 'boss' ? 'boss' : 'dungeon', hero.job, P.lv); if (d && more) { const m = { blade: more, plate: more }; G.addMats(gear, m); d.mats ??= {}; for (const k in m) d.mats[k] = (d.mats[k] || 0) + m[k]; } saveHero(); places.text(''); setTimeout(() => { toast(p.event === 'boss' ? `打倒${e.K.name}了！` : '副本完成！', d ? `拿到${listOf(d)}，今天還能領 ${G.left(gear, p.event === 'boss' ? 'boss' : 'dungeon')} 次` : '今天的必得獎勵領完了，明天再來'); sfx.level(); levelFx(); if (d) got(d); }, 900); }

/* ---------- 主角 ---------- */
const nearest = (max, yaw) => { let b = null, bs = 1e9; for (const e of enemies) { if (e.st === 'dead' || e.alpha < .5) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) - e.r; if (d > max) continue; const s = d + (yaw === undefined ? 0 : Math.abs(angDiff(Math.atan2(dx, dz), yaw)) * 1.6); if (s < bs) { bs = s; b = e; } } return b; };
const want = () => P.auto ? P.autoYaw : Math.hypot(input.x, input.y) > .1 ? Math.atan2(input.x, input.y) + camYaw : undefined;
const setSt = s => { P.st = s; P.t = 0; P.done = false; P.swung = false; P.hits.clear(); };
function startAttack(sp) { // sp = 用技能出招；沒有就是普通攻擊
  const C = job().combo, i = P.chain > 0 ? P.step % C.length : 0, a = sp || C[i]; if (a.bolt) return startCast({ ...a, reach: a.range, fire: t => shoot(t, { dmg: a.dmg, normal: true, knock: 2.5, stop: .04, shake: .12, gain: 3.2 }) }, i);
  const e = nearest(4.5, want()), hit = doll.anims[a.anim].hit; P.cur = a; P.step = sp ? 0 : (i + 1) % C.length; P.chain = 0; P.yawT = e ? Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z) : want() ?? P.yaw;
  P.lunge = clamp(e ? Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.r - 1.1 : .5, 0, a.slam ? 2.8 : 2.2); P.hitAt = sum(a.ms, hit); P.endAt = P.hitAt + (a.end ?? (a.slam ? .33 : .17)); setSt('atk'); P.yaw = P.yawT;
}
function startSpin(o) { P.spin = o; P.tick = P.ticks = 0; setSt('spin'); P.swirl = [0, 1].map(i => fx.pl.add({ mode: SWIRL, x: P.pos.x, z: P.pos.z, y: .4 + i * .6, size: o.range + .1 - i * .4, life: o.time, color: o.colors[i], gain: 1, alpha: (o.alpha ?? .85) - i * .15, follow: P.pos })); sfx.dash(); }
// 施法和投擲：比出動作，到出手那一格才發動
function startCast(c, i = 0) { const e = nearest(c.reach, want()); P.cast = c; P.step = i; P.chain = 0; P.target = e; P.yawT = e ? Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z) : want() ?? P.yaw; P.hitAt = sum(c.ms, doll.anims[c.anim].hit ?? 2); P.endAt = P.hitAt + (c.end ?? .25); setSt('cast'); }
const CAST = [70, 60, 50, 50, 60, 60, 70, 90], THROW = [40, 40, 60, 80];
/* ---------- 飛行物：火球、魔法彈、飛刀 ---------- */
function shoot(target, o) {
  const a = o.yaw ?? (target ? Math.atan2(target.pos.x - P.pos.x, target.pos.z - P.pos.z) : P.yaw); shots.push({ x: P.pos.x + Math.sin(a) * .6, z: P.pos.z + Math.cos(a) * .6, y: .95, a, target, t: 0, kind: 'bolt', speed: 15, life: .7, ...o }); sfx.swing(o.kind === 'fire' ? .7 : 1.3);
}
function updateShots(dt) {
  for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.t += dt; if (s.target && s.target.st !== 'dead' && !s.straight) s.a += clamp(angDiff(Math.atan2(s.target.pos.x - s.x, s.target.pos.z - s.z), s.a), -9 * dt, 9 * dt); const vx = Math.sin(s.a) * s.speed, vz = Math.cos(s.a) * s.speed; s.x += vx * dt; s.z += vz * dt;
    const f = s.kind === 'fire', m = s.img ||= s.kind === 'knife' ? E.knife(s, vx, vz) : f ? E.fireball(s, vx, vz) : E.orb(s, vx, vz); if (m) { m.vx = vx; m.vz = vz; } if (s.kind !== 'knife' && (s.tr = (s.tr || 0) - dt) <= 0) { s.tr = .035; E.trail(s, s.kind); }
    let hit = null; for (const e of enemies) if (e.st !== 'dead' && e.alpha >= .5 && Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < e.r + .35) { hit = e; break; }
    if (hit) { const o = { x: s.x - vx * .05, z: s.z - vz * .05, dir: s.a, pop: 0, ...s }; if (s.boom) { sfx.boom(); E.explode(s.x, s.z, s.boom); area(s.x, s.z, s.boom, { ...o, x: s.x, z: s.z, dir: undefined }); } else hurtEnemy(hit, s.dmg, o); }
    if (hit || s.t > s.life) { if (s.img) s.img.dead = true; shots.splice(i, 1); }
  }
}
/* ---------- 每個主動技能怎麼發動：回傳 false 表示現在不能用（沒有目標） ---------- */
const DO = {
  s_heavy: v => startAttack({ ...TUNE.combo[3], dmg: v }),
  s_spin: v => startSpin({ ...TUNE.spin, dmg: v, last: v * 2.67, colors: [0x6cc0ff, 0xbfeaff] }),
  s_dash: v => startDash(v),
  t_blink: v => { const e = nearest(7, want()); if (!e) return false; const a = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z), d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) + e.r + .8; for (let i = 0; i < 5; i++) ghosts.push({ x: P.pos.x + Math.sin(a) * d * i / 5, y: 0, z: P.pos.z + Math.cos(a) * d * i / 5, a: 'dash', i: Math.min(3, i), yaw: a, t: -i * .02 }); E.blink(P.pos.x, P.pos.z, P.pos.x + Math.sin(a) * d, P.pos.z + Math.cos(a) * d); P.pos.x += Math.sin(a) * d; P.pos.z += Math.cos(a) * d; world.collide(P.pos, .42); P.inv = Math.max(P.inv, .4); sfx.dash(); P.yaw = a + Math.PI; startAttack({ ...JOBS.thief.combo[1], dmg: v, range: 2.6, arc: 2, knock: 5, stop: .1, shake: .4, slam: false, heavy: true }); P.yaw = P.yawT = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); P.lunge = 0; },
  t_poison: v => { if (!nearest(3.2, want())) return false; startAttack({ ...JOBS.thief.combo[2], dmg: v, poison: J.poisonOf(v), color: 0x9bff6a, el: 'venom', heavy: true, stop: .08, shake: .3 }); },
  t_knife: v => { if (!nearest(8, want())) return false; startCast({ anim: 'dash', ms: THROW, reach: 8, end: .16, fire: t => { const b = t ? Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z) : P.yaw; for (const k of [-1, 0, 1]) shoot(t, { kind: 'knife', yaw: b + k * .16, dmg: v, knock: 3, stop: .03, shake: .12, speed: 20, life: .5, straight: k !== 0 }); } }); },
  m_fire: v => { if (!nearest(8.5, want())) return false; E.cast(P.pos, 'fire'); startCast({ anim: 'atk1', ms: CAST, reach: 8.5, fire: t => shoot(t, { kind: 'fire', el: 'fire', dmg: v, boom: 2.2, knock: 6, pop: 3, stop: .08, shake: .35, heavy: true, speed: 13, life: .9 }) }); },
  m_ice: v => { if (!nearest(8, want())) return false; E.cast(P.pos, 'ice'); startCast({ anim: 'atk4', ms: CAST, reach: 8, fire: t => { const x = t ? t.pos.x : P.pos.x + Math.sin(P.yaw) * 4, z = t ? t.pos.z : P.pos.z + Math.cos(P.yaw) * 4; E.freeze(x, z); sfx.crit(); area(x, z, 1.3, { el: 'ice', dmg: v, knock: 1.5, stop: .07, shake: .3, slow: 3, heavy: true }); } }); },
  m_bolt: v => { if (!nearest(8, want())) return false; E.cast(P.pos, 'bolt'); startCast({ anim: 'atk4', ms: CAST, reach: 8, fire: t => { const done = new Set(); let from = { x: P.pos.x, z: P.pos.z }, e = t; for (let k = 0; k < 3 && e; k++) { const a = from, b = e; done.add(e); later.push({ t: k * .09, f: () => { if (b.st === 'dead') return; E.thunder(b.pos.x, b.pos.z, ...(k ? [a.x, a.z] : [])); sfx.crit(); hurtEnemy(b, v, { el: 'bolt', x: a.x, z: a.z, knock: 2, stop: .05, shake: .25, heavy: true }); } }); from = e.pos; let n = null, nd = 5; for (const q of enemies) { if (q.st === 'dead' || q.alpha < .5 || done.has(q)) continue; const d = Math.hypot(q.pos.x - from.x, q.pos.z - from.z); if (d < nd) { nd = d; n = q; } } e = n; } } }); },
  s_ult: () => startUlt(),
  t_ult: v => { P.inv = 1.5; E.shadow(P.pos.x, P.pos.z); startSpin({ time: 1.2, hits: 8, range: 5.5, dmg: v / 8, flurry: true, colors: [0x7a4fd0, 0x9a78e8], alpha: .5 }); slowT = .15; },
  m_ult: v => { P.inv = 1.6; sfx.charge(); E.summon(P.pos); startCast({ anim: 'atk4', ms: [150, 130, 120, 110, 120, 100, 90, 120], reach: 9, end: .6, fire: t => { const x = t ? t.pos.x : P.pos.x + Math.sin(P.yaw) * 5, z = t ? t.pos.z : P.pos.z + Math.cos(P.yaw) * 5; E.meteors(x, z); later.push({ t: .5, f: () => blast(x, z, v, true) }); } }); },
};
function useSkill(id) { const s = SKILLS[id], v = sk(id); if (!v || (s.type === 'ult' ? P.sp < 100 : (P.cd[id] || 0) > 0)) return false; endSpin(); if ((DO[id] || X.DO[id])(v) === false) return false; X.used(id); if (s.type === 'ult') P.sp = 0; else P.cd[id] = s.cd; return true; }
function startDash(v) { P.dashDmg = v; const w = want(), e = w === undefined ? nearest(8) : null; P.yaw = P.yawT = w ?? (e ? Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z) : P.yaw); P.inv = .45; P.gh = 0; setSt('dash'); E.dash(P.pos.x, P.pos.z, P.yaw); sfx.dash(); }
function startUlt() { P.inv = 2; P.hitAt = .92; setSt('ult'); slowT = .45; zoomT = .74; sfx.charge(); E.charge(P.pos.x, P.pos.z); for (let i = 0; i < 36; i++) { const a = R(0, 6.283), r = R(2, 5); fx.p.add({ x: P.pos.x + Math.cos(a) * r, z: P.pos.z + Math.sin(a) * r, y: R(.1, 2), vx: -Math.cos(a) * r * 1.7, vz: -Math.sin(a) * r * 1.7, vy: R(1, 3), s0: .14, s1: .06, t: -R(0, .3), life: .5, type: GLOW, r: 1, gr: .85, b: .4 }); } }
const endSpin = () => { if (P.swirl) for (const s of P.swirl) if (s.follow === P.pos) s.t = Math.max(s.t, s.life * .85); P.swirl = null; };
function strike(a) {
  const sx = Math.sin(P.yaw), sz = Math.cos(P.yaw), cx = P.pos.x, cz = P.pos.z;
  if (a.slam) { const x = cx + sx * 1.6, z = cz + sz * 1.6; sfx.boom(); shake(.45); E.slam(x, z); }
  if (area(cx, cz, a.range, { dmg: a.dmg, knock: a.knock, pop: a.pop, stop: a.stop, shake: a.shake, heavy: a.slam || a.heavy, stun: a.stun, el: a.el, poison: a.poison, normal: job().combo.includes(a), dir: P.yaw }, e => Math.abs(angDiff(Math.atan2(e.pos.x - cx, e.pos.z - cz), P.yaw)) < a.arc || Math.hypot(e.pos.x - cx, e.pos.z - cz) < 1.1)) kick.set(sx, 0, sz).multiplyScalar(a.slam ? .45 : .2);
}
function blast(x, z, dmg, meteor) { // 大招落地：劍行者和術行者共用
  sfx.boom(); sfx.crit(); if (!CALM) $('white').animate([{ opacity: .55 }, { opacity: 0 }], { duration: 170 });
  if (meteor) E.impact(x, z); else E.quake(x, z); for (let i = 0; i < 22; i++) { const q = R(0, 6.283), s = R(6, 20); fx.p.add({ x, z, y: .5, vx: Math.cos(q) * s, vz: Math.sin(q) * s, vy: R(2, 12), g: 13, drag: 3, s0: .09, s1: .04, len: R(.5, 1.1), life: R(.3, .7), type: STREAK, r: 1, gr: .8, b: .35 }); }
  stop(.17); slowT = .3; shake(1); area(x, z, TUNE.ult.range, { dmg, knock: 12, pop: 9, stop: .17, shake: 1, heavy: true, crit: .6, gain: .4, el: meteor ? 'fire' : 'steel' });
}
function updatePlayer(dt) {
  if (Math.hypot(input.x, input.y) > .1) { if (!(P.hand > 0) && input.auto && world === street) saver.once('hand', '手動移動中，放開搖桿就會繼續自動'); P.hand = 1.2; } else P.hand -= dt; /* 自動時推搖桿就馬上聽你的，放開 1.2 秒後接回自動 */ P.auto = input.auto && !(P.hand > 0) && (world === street || !!self.game.autoSpot) && P.st !== 'dead'; /* 據點的王和副本只能手動；autoSpot 只給開發測試用 */ if (P.auto) autoPlay(); X.tick(dt); P.t += dt * (P.st === 'atk' || P.st === 'cast' ? 1 + X.haste() : 1); P.inv -= dt; P.aid -= dt; const cool = dt * (1 + (sk('m_calm') && !['still', 'car'].includes(pace.state(time).mode) ? sk('m_calm') : 0) + worn.cool); for (const k in P.cd) P.cd[k] -= cool; if (P.chain > 0) P.chain -= dt; const st = P.st, w = want(), press = input.press; let mx = 0, mz = 0;
  if (P.st !== 'dead' && !enemies.some(e => e.aggro)) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * (P.tired ? TUNE.foe.tired.heal : TUNE.foe.heal) * dt); if (P.tired && P.hp >= P.maxHp * TUNE.foe.tired.until) { P.tired = false; toast('體力恢復了，繼續走吧'); }
  const act = can => { // 大招和位移技能可以打斷普通攻擊，其他的要等這一下打完
    if (P.st === 'dead') return true; const busy = st === 'ult' || (st === 'spin' && P.spin.flurry) || (st === 'cast' && P.cast.reach === 9); if (press.ult > 0 && ultId && !busy) { if (useSkill(ultId)) { press.ult = 0; return true; } }
    for (let i = 0; i < 3; i++) { const id = skillIds[i]; if (!(press['sk' + i] > 0) || !id || busy) continue; const move = id === 's_dash' || id === 't_blink' || id === 'r_back'; if ((can || (move && st !== 'dash')) && useSkill(id)) { press['sk' + i] = 0; return true; } }
    if (can && (press.atk > 0 || input.attack)) { press.atk = 0; startAttack(); return true; } return false; };
  P.moving = false;
  if (st === 'move') { if (!act(true) && w !== undefined) { const s = TUNE.speed * (P.auto ? P.autoV : clamp(Math.hypot(input.x, input.y) * 1.15, .45, 1)); mx = Math.sin(w) * s; mz = Math.cos(w) * s; P.yawT = w; P.moving = true; P.walk += dt * Math.max(.5, s / TUNE.speed); if ((P.dust -= dt) < 0) { P.dust = .24; E.step(P.pos.x, P.pos.z); } } }
  else if (st === 'atk') {
    const a = P.cur; if (P.t < P.hitAt) { const v = P.lunge / P.hitAt; mx = Math.sin(P.yawT) * v; mz = Math.cos(P.yawT) * v; if (a.slam) P.y = Math.sin(P.t / P.hitAt * Math.PI) * .7; } else P.y = 0;
    if (!P.swung && P.t > P.hitAt - .03) { P.swung = true; sfx.swing(a.slam ? .75 : R(.95, 1.12)); if (!a.slam) fx.pl.add({ mode: SLASH, x: P.pos.x + Math.sin(P.yaw) * .3, z: P.pos.z + Math.cos(P.yaw) * .3, y: .95, size: a.range, life: .24, color: a.color || 0xcfeaff, gain: 1, dir: a.dir, sweep: 1.7, yaw: P.yaw, roll: a.tilt, tilt: -.06, grow: .1 }); }
    if (!P.done && P.t >= P.hitAt) { P.done = true; strike(a); } if (P.t >= P.endAt) { P.chain = .5; if (!act(true) && (w !== undefined || P.t > P.endAt + .28)) setSt('move'); } else if (P.done) act(false);
  } else if (st === 'spin') {
    const o = P.spin, tick = o.time / o.hits; if (w !== undefined) { mx = Math.sin(w) * 4.3; mz = Math.cos(w) * 4.3; } P.tick -= dt; if (P.tick <= 0 && P.ticks < o.hits) { P.tick += tick; P.ticks++; o.each?.(P.ticks); if (!o.wait) area(P.pos.x, P.pos.z, o.range, { dmg: o.dmg, knock: o.knock ?? (o.flurry ? .6 : 2.4), pop: o.pop ?? (o.flurry ? 0 : 1.2), stop: o.heavy ? .07 : .024, shake: .18, gain: o.heavy ? 3 : 1.2, heavy: o.heavy, stun: o.stun }); sfx.swing(1.25); if (o.flurry) { // 殘影在周圍亂閃
      for (let i = 0; i < 2; i++) { const a = R(0, 6.283), r = R(1.4, 4.4), x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r, yaw = R(0, 6.283); ghosts.push({ x, y: 0, z, a: 'atk2', i: 4, yaw, t: 0 }); E.flurry(x, z, i ? [.62, .9, 1] : [.84, .68, 1]); } for (const e of enemies) if (e.st !== 'dead' && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < o.range) E.flurry(e.pos.x, e.pos.z, [.9, .8, 1]); } }
    if (P.t > o.time) { endSpin(); if (o.fin) o.fin(); else if (o.last) { area(P.pos.x, P.pos.z, 3.8, { dmg: o.last, knock: 10, pop: 6, stop: .12, shake: .6, heavy: true }); E.spinEnd(P.pos.x, P.pos.z); sfx.boom(); } setSt('move'); } else act(false);
  } else if (st === 'cast') {
    const c = P.cast, e = P.target; if (e && e.st !== 'dead' && !P.done) P.yawT = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (!P.done && P.t >= P.hitAt) { P.done = true; c.fire(e && e.st !== 'dead' ? e : nearest(c.reach)); } if (P.t >= P.endAt && !act(true) && (w !== undefined || P.t > P.endAt + .15)) setSt('move');
  } else if (st === 'dash') {
    if (P.t < TUNE.dash.time) { const v = TUNE.dash.dist / TUNE.dash.time; mx = Math.sin(P.yaw) * v; mz = Math.cos(P.yaw) * v; if ((P.gh -= dt) <= 0) { P.gh = .035; ghosts.push({ x: P.pos.x, y: P.y, z: P.pos.z, a: P.anim, i: P.f, yaw: P.yaw, t: 0 }); } for (const e of enemies) if (!P.hits.has(e) && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1.6 + e.r) { P.hits.add(e); hurtEnemy(e, P.dashDmg, { x: P.pos.x, z: P.pos.z, knock: 6, pop: 4, stop: .05, shake: .35, dir: P.yaw }); } }
    else if (!P.done) { P.done = true; fx.pl.add({ mode: SLASH, x: P.pos.x, z: P.pos.z, y: .95, size: 3, life: .26, color: 0xcfeaff, gain: 1, dir: -1, sweep: 2.6, yaw: P.yaw, grow: .12 }); sfx.swing(.9); area(P.pos.x, P.pos.z, 2.7, { dmg: P.dashDmg * .68, knock: 8, pop: 3, stop: .08, shake: .4, dir: P.yaw }); }
    else if (P.t > TUNE.dash.time + .16) { P.chain = .5; P.step = 2; if (!act(true)) setSt('move'); }
  } else if (st === 'ult') {
    const k = P.t / P.hitAt; if (k < 1) { P.y = k < .35 ? 0 : Math.sin((k - .35) / .65 * Math.PI) * 3; P.flash = k < .5 ? k * .7 : .3; if (k > .35 && !P.swung) { P.swung = true; zoomT = 1.1; sfx.swing(.6); dust(P.pos.x, P.pos.z, 12, 5); } }
    else if (!P.done) {
      P.done = true; P.y = 0; P.flash = 0; zoomT = 1; blast(P.pos.x, P.pos.z, sk('s_ult'));
    } else if (P.t > P.hitAt + .42) setSt('move');
  } else if (st === 'hurt') { mx = P.vel.x; mz = P.vel.z; P.vel.multiplyScalar(Math.exp(-9 * dt)); if (P.t > .28 && !act(true) && P.t > .34) setSt('move'); }
  else if (st === 'dead' && P.t > 2.6 && quest?.lives <= 0) quitQuest('挑戰失敗', quest.king && quest.king !== C.KINGS[0] ? `也可以先打${C.KINGS[0].name}：到「裝備」的卡片圖鑑按「定點選牠」` : `倒下 ${TUNE.foe.lives} 次了。變強一點，5 分鐘後可以再挑戰`);
  else if (st === 'dead' && P.t > 2.6) { $('dead').style.display = 'none'; P.inv = 2.5; setSt('move'); if (world === street && !quest) { leapFall(); P.tired = true; E.emote('sweat', P.pos, HEADY); P.hp = P.maxHp * TUNE.foe.tired.start; for (const e of enemies) if (e.st !== 'dead') { endWarn(e); e.st = 'dead'; e.t = .8; e.fell = true; } } else P.hp = P.maxHp; area(P.pos.x, P.pos.z, 5.5, { dmg: 1, knock: 14, pop: 5, stop: .08, shake: .5, heavy: true }); E.revive(P.pos.x, P.pos.z); }
  for (const k in press) press[k] -= dt; P.pos.x += mx * dt; P.pos.z += mz * dt; if (world === street) { const A = street.nav.pos, q = Math.hypot(P.pos.x - A.x, P.pos.z - A.z); if (q > street.leash) { P.pos.x = A.x + (P.pos.x - A.x) / q * street.leash; P.pos.z = A.z + (P.pos.z - A.z) / q * street.leash; } } world.collide(P.pos, .42); if (P.yawT !== undefined && st !== 'spin') P.yaw += angDiff(P.yawT, P.yaw) * (1 - Math.exp(-(st === 'move' ? 18 : 40) * dt));
}
function pickFrame() { // 目前該顯示哪個動作、第幾格
  const A = doll.anims, s = P.st, set = (a, i) => { P.anim = a; P.f = i; };
  if (s === 'move') P.moving ? set('run', Math.floor(P.walk * 1000 / TUNE.run) % 8) : set('idle', Math.floor(time * 1000 / TUNE.idle) % 6); else if (s === 'cast') set(P.cast.anim, frameAt(P.cast.ms, P.t)); else if (s === 'atk') set(P.cur.anim, frameAt(P.cur.ms, P.t)); else if (s === 'spin') set('spin', Math.floor(P.t * 1000 / 34) % 8);
  else if (s === 'dash') set('dash', Math.min(3, P.t / .08 | 0)); else if (s === 'ult') { const k = P.t / P.hitAt, h = A.atk4.hit; set('atk4', k < 1 ? k < .75 ? 0 : Math.min(h - 1, 1 + ((k - .75) / .25 * (h - 1) | 0)) : Math.min(7, h + ((P.t - P.hitAt) / .07 | 0))); } else if (s === 'hurt') set('hurt', Math.min(2, P.t / .11 | 0)); else set('dead', Math.min(5, P.t / .1 | 0));
}
function hurtPlayer(dmg, x, z, by) { // by = 出手的怪
  if (P.inv > 0 || P.st === 'dead') return; if (X.block(by)) return; if (Math.random() < Math.min(.5, sk('t_dodge') + worn.dodge + X.dodge())) { P.inv = .35; ghosts.push({ x: P.pos.x, y: 0, z: P.pos.z, a: P.anim, i: P.f, yaw: P.yaw, t: 0 }); sfx.dash(); return; } dmg = Math.round(X.soak(dmg * G.taken(worn.def) * (1 - sk('m_guard')) * (1 - worn.guard - (world === street ? 0 : worn.foeGuard)))); P.hp -= dmg; if (P.hp > 0 && P.hp < P.maxHp * .3 && P.aid <= 0 && sk('n_aid')) { P.aid = 60; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * sk('n_aid')); E.heal(P.pos); toast('急救！'); } P.inv = .35; const l = Math.hypot(P.pos.x - x, P.pos.z - z) || 1; nums.add(P.pos.x, 2, P.pos.z, dmg, 'hurt', P); P.flash = .8; shake(.32); sfx.hurt(); $('hurtv').animate([{ opacity: .8 }, { opacity: 0 }], { duration: 320 }); E.claw(P.pos.x, 1.05, P.pos.z); P.vel.set((P.pos.x - x) / l * 5, 0, (P.pos.z - z) / l * 5);
  if (P.hp <= 0) { P.hp = 0; P.y = 0; endSpin(); setSt('dead'); const [say, how] = $('dead').querySelectorAll('span'); if (quest) quest.lives--; txt(say, quest ? quest.lives > 0 ? `倒下了，還剩 ${quest.lives} 條命` : `倒下 ${TUNE.foe.lives} 次，挑戰失敗` : world === street ? '沒體力了，先休息…' : '倒下了，馬上復活…'); txt(how, tip()); $('dead').style.display = 'grid'; } else if (P.st === 'move') setSt('hurt'); X.struck(by);
}
function autoPlay() { // 自動：找最近的怪
  const go = (x, z) => { P.autoYaw = Math.atan2(x - P.pos.x, z - P.pos.z); }, p = P.pos; P.autoYaw = undefined; P.autoV = 1;
  if (world === street) { // 街道上：附近有怪就打，沒有就跟上你的位置
    const A0 = street.nav, A = A0.pos, q = nearest(10); if (chest && !chest.open && !outside(chest.pos) && !nearest(3.5)) { go(chest.pos.x, chest.pos.z); return; } if (!q || outside(q.pos)) { const d = Math.hypot(A.x - p.x, A.z - p.z); P.follow = P.follow ? d > .15 || A0.v > .25 : d > .6; if (P.follow && d > .05) { go(A.x, A.z); P.autoV = clamp((A0.v + (d - .6) * 1.3) / TUNE.speed, A0.v > .25 ? .02 : .14, 1); } return; /* 保持在你後面一點點，速度跟你一樣，才不會走走停停 */ }
  }
  const e = nearest(40); if (!e) { go(0, 14); return; } const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z), near = enemies.filter(q => q.st !== 'dead' && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 3.6).length;
  const crowd = r => enemies.filter(q => q.st !== 'dead' && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < r).length, press = i => input.press['sk' + i] = .1;
  if (d - e.r > job().keep || P.st === 'spin') { go(e.pos.x, e.pos.z); if (P.stuckT > .25) P.autoYaw += P.stuckS * 1.2; } else input.press.atk = .1;
  // 自動放技能：學過、冷卻好了、距離合適就用
  skillIds.forEach((id, i) => { if (sk(id) && !((P.cd[id] || 0) > 0) && ({ s_heavy: () => d < 3.2, s_spin: () => near >= 2 || (d < 2.8 && P.cd.s_heavy > 0), s_dash: () => d > 4 && d < 8, t_blink: () => d > 1.5 && d < 7, t_poison: () => d < 3 && !e.poison, t_knife: () => d < 7, m_fire: () => d < 8, m_ice: () => d < 7.5, m_bolt: () => d < 7.5 && (crowd(5) >= 2 || P.cd.m_fire > 0), ...X.auto(d, near, crowd, e) })[id]()) press(i); });
  if (ultId && P.sp >= 100 && (e.K.boss ? d < 6 : d < (base() === 'mage' ? 8 : 4) && (crowd(5) >= 2 || e.hp > e.maxHp * .6))) input.press.ult = .1;
  const m = Math.hypot(p.x - P.lx, p.z - P.lz); P.lx = p.x; P.lz = p.z; if (P.moving && m < .02 && hitstop <= 0) { P.stuckT = Math.min(.8, (P.stuckT || 0) + .03); P.stuckS ||= Math.random() < .5 ? -1 : 1; } else if ((P.stuckT = Math.max(0, (P.stuckT || 0) - .012)) === 0) P.stuckS = 0;
}

/* ---------- 怪物行為 ---------- */
function updateEnemies(dt) {
  let attackers = enemies.filter(e => e.st === 'atk').length; const bring = world === street && P.st !== 'dead' && pace.state(time).mode !== 'car'; // 坐車時不把怪帶著走
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i], K = e.K; if (bring && !['dead', 'hurt'].includes(e.st) && e.y <= 0 && outside(e.pos)) recall(e); const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1; e.t += dt; e.at += dt; e.atkCd -= dt; e.grit -= dt; e.seen -= dt; let sx = 0, sz = 0, mv = false;
    if (e.y > 0 || e.vy > 0) { e.vy -= 24 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; if (e.vy < -5) { dust(e.pos.x, e.pos.z, 4, 2.2); if (e.st === 'dead' && !e.fell) { e.fell = true; e.vy = 2.4; } else e.vy = 0; } else e.vy = 0; } }
    if (e.st !== 'dead' && e.t > -.2) e.alpha = Math.min(1, e.alpha + dt * 2.5); if (e.slow > 0) e.slow -= dt; if (e.poison && e.st !== 'dead') poisonTick(e, dt);
    if (e.quest && e.st === 'chase') { // 副本和王的怪被地形擋住 8 秒，就移到你旁邊，避免打不完
      if ((e.lost = d > 3 && e.seen <= 0 && P.st !== 'dead' ? e.lost + dt : 0) > 8) { e.lost = 0; for (let t = 0; t < 40; t++) { const a = R(0, 6.283), r = R(2, 4), x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r; if (!world.canSpawn(x, z, e.r + .2, t > 20)) continue; e.pos.set(x, 0, z); e.alpha = 0; E.spawn(x, z); break; } }
    }
    if (e.st === 'spawn') { if (e.t > .5) e.st = 'chase'; }
    else if (e.st === 'chase') {
      if (!e.aggro && (e.quest || d < K.sight) && P.st !== 'dead') { e.aggro = true; if (!K.boss && !e.slow) feel(e, 'bang'); } if (e.aggro && (P.st === 'dead' || (d > 16 && !e.quest))) { e.aggro = false; feel(e, P.st === 'dead' ? 'note' : 'ask'); }
      const reach = 1.1 + e.r, hop = K.hop ? ((e.at * 1000 / 85 | 0) % 8 > 0 && (e.at * 1000 / 85 | 0) % 8 < 6 ? 1.35 : 0) : 1;
      if (!e.aggro) { if ((e.wt -= dt) < 0) { e.wt = R(1.2, 3); const a = R(0, 6.283), go = Math.random() < .6; e.wx = go ? Math.sin(a) : 0; e.wz = go ? Math.cos(a) : 0; } if (e.wx || e.wz) { mv = true; e.yaw += angDiff(Math.atan2(e.wx, e.wz), e.yaw) * (1 - Math.exp(-6 * dt)); sx = e.wx * K.speed * .45 * hop; sz = e.wz * K.speed * .45 * hop; } }
      else if (K.moves && B.start(e, P.pos, d, time)) { e.yaw = Math.atan2(dx, dz); e.aggro = true; }
      else { e.yaw += angDiff(Math.atan2(dx, dz), e.yaw) * (1 - Math.exp(-9 * dt)); if (d > reach) { mv = true; const s = K.speed * (e.fast || 1) * hop * (d < 4 && attackers >= 3 ? .4 : 1); sx = dx / d * s + dz / d * e.strafe * .5; sz = dz / d * s - dx / d * e.strafe * .5; } else if (e.atkCd <= 0 && attackers < 3) { attackers++; e.st = 'atk'; e.t = 0; e.done = false; const f = K.boss ? 1.4 : .9; e.ax = e.pos.x + Math.sin(e.yaw) * f; e.az = e.pos.z + Math.cos(e.yaw) * f; e.ar = K.boss ? 2.2 : 1.25; e.wind = K.boss ? .9 : .62; if (K.boss) E.windup(e.pos, e.r, .9); e.warn = fx.pl.add({ mode: WARN, x: e.ax, z: e.az, y: .06, size: e.ar, life: e.wind, color: 0xff4a36, gain: 1, alpha: .85 }); } }
    } else if (e.zones) { if (B.step(e) && e.st === 'atk') { e.st = 'chase'; e.atkCd = R(...TUNE.foe.restCd); }
    } else if (e.st === 'atk') {
      if (!e.done && e.t >= e.wind) { e.done = true; e.warn = null; sfx.swing(.7); if (K.boss) { sfx.boom(); shake(.5); E.bossHit(e.ax, e.az); } if (Math.hypot(P.pos.x - e.ax, P.pos.z - e.az) < e.ar + .15 && P.y < .8) hurtPlayer(Math.round(e.dmg * X.foeDmg(e) * R(.85, 1.15)), e.pos.x, e.pos.z, e); } if (e.t > e.wind + .5) { e.st = 'chase'; e.atkCd = R(...TUNE.foe.restCd); }
    } else if (e.st === 'hurt') { e.stun -= dt; if (e.stun <= 0 && e.y <= 0) { e.st = 'chase'; e.atkCd = Math.max(e.atkCd, R(.1, .4)); } }
    else if (e.st === 'dead') { if (e.t > .8) e.alpha = Math.max(0, 1 - (e.t - .8) / .5); if (e.t > 1.35) { enemies.splice(i, 1); continue; } }
    if (e.slow > 0) { sx *= .45; sz *= .45; } e.hv = Math.max(e.hp / e.maxHp, (e.hv ?? 1) - dt * (e.t > 0 ? .45 : 0)); if (e.rage && e.st !== 'dead' && Math.random() < dt * 7) E.fume(e.pos.x, e.pos.z); if (e.elite && e.st !== 'dead' && Math.random() < dt * 5) E.glints(e.pos.x, e.pos.z, 1, .8, e.elite.col, { spread: 0 });
    if (e.st !== 'dead' && d > 26 && !e.quest && !bring) { endWarn(e); enemies.splice(i, 1); continue; }
    if (e.st !== 'dead') { for (const o of enemies) if (o !== e && o.st !== 'dead') { const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, q = Math.hypot(ox, oz), m = (e.r + o.r) * 1.2; if (q < m && q > .001) { const f = (m - q) * 5; sx += ox / q * f; sz += oz / q * f; } } const m = e.r + .5; if (d < m && P.st !== 'dash') { sx -= dx / d * (m - d) * 14; sz -= dz / d * (m - d) * 14; } }
    const f = Math.exp(-(e.y > 0 ? 1.8 : 7) * dt); e.vel.x *= f; e.vel.z *= f; e.pos.x += (e.vel.x + sx) * dt; e.pos.z += (e.vel.z + sz) * dt; world.collide(e.pos, e.r * .8); e.sq = Math.max(0, e.sq - dt * 6.5);
    const A = atlas[K.img].anims; if (e.st === 'atk') { const h = A.atk.hit; e.a = 'atk'; e.f = e.t < e.wind ? Math.min(h - 1, e.t / e.wind * h | 0) : Math.min(A.atk.n - 1, h + ((e.t - e.wind) / .09 | 0)); } else if (e.st === 'hurt') { e.a = 'hurt'; e.f = e.stun > .22 ? 0 : 1; } else if (e.st === 'dead') { e.a = 'dead'; e.f = Math.min(A.dead.n - 1, e.t / .1 | 0); } else if (mv) { e.a = 'move'; e.f = (e.at * 1000 / 75 | 0) % A.move.n; } else { e.a = 'idle'; e.f = (e.at * 1000 / 160 | 0) % A.idle.n; }
  }
}

/* ---------- 介面 ---------- */
let toastA, showing = false; const toastQ = []; function toast(s, sub) { if (saver?.isDark()) return saver.note(s, sub); // 訊息一則一則顯示，不會互相蓋掉。有 sub（第二行）的是大事，字比較大、停比較久，而且不會被丟掉
  if (showing) { if (toastQ.some(q => q[0] === s)) return; if (sub) { if (toastQ.filter(q => q[1]).length >= 6) return; const i = toastQ.findIndex(q => !q[1]); toastQ.splice(i < 0 ? toastQ.length : i, 0, [s, sub]); } else if (toastQ.filter(q => !q[1]).length < 3) toastQ.push([s]); return; } showing = true; setTimeout(() => { showing = false; if (toastQ.length) toast(...toastQ.shift()); }, sub ? 2500 : 1500);
  const t = $('toast'); t.textContent = s; t.classList.toggle('major', !!sub); if (sub) { const e = document.createElement('small'); e.textContent = sub; t.append(e); } toastA?.cancel(); toastA = t.animate([{ opacity: 0, transform: 'translate(-50%,8px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: .12 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .8 }, { opacity: 0, transform: 'translate(-50%,0)' }], { duration: sub ? 3100 : 2300 });
}
const cdEl = ['sk0', 'sk1', 'sk2', 'ult'].map(k => [k, $(k).querySelector('.cd')]), txt = (el, v) => { if (el._t !== v) el.textContent = el._t = v; }, bar = (id, v, s) => { const e = $(id); e.firstElementChild.style.transform = `scaleX(${clamp(v, 0, 1)})`; txt(e.lastElementChild, s); }; let wasFull = false, mapT = 0;
function hud(rdt) {
  if (saver?.isDark()) { if ((checkT -= rdt) < 0) { checkT = .4; paceHud(); checkGoals(); } return; } // 省電畫面看不到這些，只做會影響玩法的
  bar('hp', P.hp / P.maxHp, `${Math.ceil(P.hp)} / ${P.maxHp}${P.guard > 0 ? ` +${Math.ceil(P.guard)}` : ''}`); bar('sp', P.sp / 100, `${Math.floor(P.sp)} / 100`); bar('xp', P.exp / need(P.lv), `${Math.floor(P.exp / need(P.lv) * 100)}%`); txt($('lv'), 'Lv ' + P.lv); const jp = hero.prog[hero.job]; bar('jp', jp.lv >= job().max ? 1 : jp.exp / job().need(jp.lv), jp.lv >= job().max ? `${jp.lv} 滿級` : `${jp.lv} 級 ${Math.floor(jp.exp / job().need(jp.lv) * 100)}%`); $('hp').classList.toggle('low', P.hp / P.maxHp < .3);
  for (const [k, el] of cdEl) { const id = k === 'ult' ? ultId : skillIds[k[2]]; if (!id) continue; const cd = Math.max(0, P.cd[id] || 0), left = k === 'ult' ? 1 - P.sp / 100 : cd / SKILLS[id].cd, b = left > .001 ? `linear-gradient(#0c1430b8 ${left * 100}%,#0000 0)` : 'none'; if (el._b !== b) el.style.background = el._b = b; txt(el.firstElementChild, k === 'ult' ? (left > 0 ? Math.floor(P.sp) + '%' : '') : left > 0 ? String(Math.ceil(cd)) : ''); }
  const full = P.sp >= 100; if (full !== wasFull) { wasFull = full; $('ult').classList.toggle('full', full); if (full && ultId && sk(ultId)) sfx.ready(); }
  const a = world === street ? street.nav.road : world.name; if (a !== area0) { if (!area0) toast('拿著手機走路，怪物才會出現'); area0 = a; txt($('where'), a); } paceHud(); if ((checkT -= rdt) < 0) { checkT = .4; checkGoals(); cta(); autoBtn(); }
  if ((mapT -= rdt) < 0) { mapT = .1; const c = $('map'), g = c.getContext('2d'), S = c.width, [mx, my] = world.miniOf(P.pos.x, P.pos.z); g.imageSmoothingEnabled = false; g.fillStyle = '#589a40'; g.fillRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2); g.rotate(camYaw); g.translate(-mx, -my); g.drawImage(world.mini, 0, 0); if (world === street) { const dot = (q, r, c) => { const [x, y] = world.miniOf(q.x, q.z); g.fillStyle = '#10183a'; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; for (const m of places.marks) dot(street.nodes[m], 4, '#ffd24a'); dot(street.nav.pos, 3, '#3d8dff'); } for (const e of enemies) if (e.st !== 'dead') { const [x, y] = world.miniOf(e.pos.x, e.pos.z), r = e.K.boss ? 3 : 1.6; g.fillStyle = '#5a0a10'; g.fillRect(x - r - .7, y - r - .7, r * 2 + 1.4, r * 2 + 1.4); g.fillStyle = '#ff4a3c'; g.fillRect(x - r, y - r, r * 2, r * 2); } g.restore(); g.save(); g.translate(S / 2, S / 2); g.rotate(camYaw - P.yaw + Math.PI); g.fillStyle = '#10183a'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5.5, 5.5); g.lineTo(-5.5, 5.5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -4.5); g.lineTo(3.4, 3.8); g.lineTo(-3.4, 3.8); g.fill(); g.restore(); }
}

/* ---------- 每幀 ---------- */
function updateCamera(rdt) {
  const k = input.keys || {}; input.turn += ((k.KeyQ ? 1 : 0) - (k.KeyE ? 1 : 0)) * 2.2 * rdt; camT += input.turn; input.turn = 0; camYaw = damp(camYaw, camT, 30, rdt);
  zoom = damp(zoom, zoomT * input.zoom * (world.zoom || 1), 9, rdt); trauma = Math.max(0, trauma - rdt * 1.9); kick.multiplyScalar(Math.exp(-13 * rdt)); const s = trauma * trauma * (CALM ? .1 : .45), t = time * 34, D = camDist * zoom, ox = Math.sin(t * 1.13) * s + Math.sin(t * 2.7) * s * .4, oy = Math.cos(t * 1.37) * s + Math.sin(t * 2.1) * s * .4;
  look.x = damp(look.x, P.pos.x, 8, rdt); look.z = damp(look.z, P.pos.z, 8, rdt); look.y = .9 + P.y * .25; const c = Math.cos(PITCH) * D, sy = Math.sin(camYaw), cy = Math.cos(camYaw), rx = cy * ox, rz = -sy * ox, dn = W < H ? .5 : .1; const lx = look.x + kick.x + rx + sy * dn, lz = look.z + kick.z + rz + cy * dn;
  camera.position.set(lx + sy * c, look.y + oy + Math.sin(PITCH) * D, lz + cy * c); camera.lookAt(lx, look.y + oy, lz); camera.updateMatrixWorld(true); scene.fog.near = D + 16; scene.fog.far = D + 52;
  shared.uCos.value = Math.cos(PITCH); shared.uToCam.value.set(sy, 0, cy); world.U.uHv.value.set(P.pos.x, P.y + .95, P.pos.z).applyMatrix4(camera.matrixWorldInverse);
}
const M = new THREE.Matrix4(), HOT = [1, .36, .26], COLD = [.45, .8, 1], SICK = [.45, 1, .35], look2 = e => e.slow > 0 ? { tint: COLD, tk: .4 } : e.st === 'atk' && !e.done ? { tint: HOT, tk: (.12 + .3 * e.t / e.wind) * (.6 + .4 * Math.sin(e.t * 30)) } : e.poison ? { tint: SICK, tk: .35 } : e.elite ? { tint: e.elite.col, tk: .2 + Math.sin(time * 5) * .1 } : {}; // 怪物身上的顏色：冰凍、要出手了（發紅）、中毒
function drawSprites() {
  doll.begin(); for (const k in batches) batches[k].begin(); let n = 0; const blob = (x, z, s, y) => { if (n >= 40) return; s *= Math.max(.35, 1 - y * .18); blobs.setMatrixAt(n++, M.makeScale(s, 1, s).setPosition(x, .035, z)); }; pickFrame();
  for (const g of ghosts) doll.put(g.a, dirOf(g.yaw, camYaw), g.i, g.x, g.y, g.z, { bias: -.25, tint: [.45, .75, 1], tk: .75, alpha: .62 - g.t * 2 });
  const blink = P.inv > .4 && P.st === 'move' && P.inv < 2.6 && !(time * 12 & 1); doll.put(P.anim, dirOf(P.yaw, camYaw), P.f, P.pos.x, P.y, P.pos.z, { flash: P.flash, alpha: blink ? .5 : 1, bias: P.st === 'dead' ? 1.2 : 0 }); blob(P.pos.x, P.pos.z, 1.02, P.y); nums.bars.length = 0; if (running && P.st !== 'dead') nums.bars.push({ x: P.pos.x, y: P.y, z: P.pos.z, dy: 12, w: 46, v: P.hp / P.maxHp, v2: P.sp / 100, c: P.hp / P.maxHp < .3 ? '#ff5a48' : '#4fdc58' });
  if (chest && batches.chest) { const c = chest, o = c.open; batches.chest.put(o ? `dead/${dirOf(c.yaw, camYaw)}/${Math.min(4, o / .07 | 0)}` : `idle/${dirOf(c.yaw, camYaw)}/${(time * 5 | 0) % 4}`, c.pos.x, 0, c.pos.z, { alpha: o ? clamp((2.4 - o) * 2, 0, 1) : Math.min(1, c.t * 3) }); blob(c.pos.x, c.pos.z, 1, 0); }
  for (const e of enemies) { const jit = hitstop > 0 && e.flash > .6 ? Math.sin(time * 130 + e.pos.z) * .06 : 0; batches[e.K.img].put(`${e.a || 'idle'}/${dirOf(e.yaw, camYaw)}/${e.f || 0}`, e.pos.x + jit, e.y, e.pos.z, { flash: e.flash * .9, alpha: e.alpha, bias: e.st === 'dead' ? 1.2 : 0, sq: Math.sin(e.sq * Math.PI) * .16, s: e.elite ? RD.ELITE.size : 1, ...look2(e) }); if (e.alpha > .5) blob(e.pos.x, e.pos.z, e.r * 1.75, e.y); if (e.st !== 'dead' && (e.seen > 0 || e.K.boss)) nums.bars.push({ x: e.pos.x, y: 0, z: e.pos.z, dy: 9, w: e.K.boss ? 112 : e.elite ? 56 : 36, boss: e.K.boss, top: e.K.boss && topOf(e), back: (P.pos.x - e.pos.x) * Math.sin(camYaw) + (P.pos.z - e.pos.z) * Math.cos(camYaw), v: e.hp / e.maxHp, lag: e.hv, c: '#ff6a4a', t: `Lv${e.lv} ${e.elite?.name || ''}${e.K.name}`, tc: e.lv - P.lv > 3 ? '#ffb09a' : P.lv - e.lv > 3 ? '#c9d2e4' : '#ffffff' }); }
  blobs.count = n; blobs.instanceMatrix.needsUpdate = true; doll.end(); for (const k in batches) batches[k].end();
}
function step(rdt) {
  time += rdt; let sc = 1; if (slowT > 0) { slowT -= rdt; sc = .38; } slow = damp(slow, sc, 24, rdt); let dt = rdt * slow, fdt = dt; if (hitstop > 0) { hitstop -= rdt; dt *= .03; fdt *= .32; }
  if (running) { simulate(rdt); updatePlayer(dt); updateShots(dt); updateQuest(dt); updateChest(dt); if (comboT > 0 && (comboT -= dt) <= 0) { combo = 0; $('combo').style.opacity = 0; } hud(rdt); }
  idleT = running && P.st === 'move' && !P.moving && !P.stun && !enemies.some(e => e.aggro) ? idleT + dt : Math.min(idleT, 0); if (idleT > (P.tired ? 4 : 15)) { idleT = P.tired ? -2 : -12; E.emote(P.tired ? 'sweat' : Math.random() < .5 ? 'sleep' : 'dots', P.pos, HEADY); } // 站著發呆
  updateEnemies(dt); const fk = Math.exp(-14 * rdt); if (P.st !== 'ult') P.flash *= fk; if (hitstop <= 0) for (const e of enemies) e.flash *= fk; for (let i = ghosts.length - 1; i >= 0; i--) if ((ghosts[i].t += fdt) > .26) ghosts.splice(i, 1);
  world.update(time, rdt, P.pos); town.U.uTime.value = time; town.U.uHero.value.set(P.pos.x, P.pos.z); if ((lightT -= rdt) < 0) setLight(); if (!saver?.isDark()) life.update(rdt, world, P.pos, enemies, light); if (saver?.isDark()) { for (const k in fx) fx[k].update?.(fdt); /* 特效也要結束，不然會越積越多 */ nums.list.length = 0; return; } /* 省電畫面：只算不畫 */ updateCamera(rdt); drawSprites(); fx.p.update(fdt); fx.pl.update(fdt); fx.sp.update(fdt); fx.s.update(fdt); renderer.render(scene, camera); world.after?.(); nums.draw(rdt * (hitstop > 0 ? .5 : 1), camera, W, H, ndpr);
}
const Q = new Quality(); let lastT = 0, fps = 60, saver = null, due = 0, was = true;
function frame(t) {
  if (saver.isDark()) return; requestAnimationFrame(frame); const full = !running || saver.rate(world !== street || !input.auto) > 30, gap = 1000 / (running && full ? 60 : 30); // 自動走路時每秒 30 格，碰畫面或在據點時 60 格（js/power.js）
  if (t < due - 4) return; due = Math.max(due + gap, t + gap * .5); const raw = (t - lastT) / 1000; lastT = t; if (raw <= 0) return; if (full !== was) { was = full; fps = full ? 60 : 30; Q.again(); } if (raw < .25) fps += (1 / raw - fps) * .05;
  if (running && Q.step(raw, gap, fps)) { quality = Q.q; resize(); } // 手機跑不動時自動降低解析度（js/quality.js）
  if (!self.game.hold) step(Math.min(raw, .05));
}

/* ---------- 開始 ---------- */
async function boot() {
  const was = load(), old = upgrade(was); if (old !== was) save(old); /* 換算過就整份先存，不然只存到一半會被當成換過了 */ hero = J.restore(old); resize(); initInput(); drawAll(); drawIcon($('atk').querySelector('canvas'), 'atk'); const fxIm = loadFx(), barI = $('go').firstElementChild, label = $('go').lastElementChild; const pics = loadSprites([...firstKinds(clamp(old.lv | 0, 1, 99)), ...Object.values(job().layers)], k => barI.style.transform = `scaleX(${k * .8})`); pics.catch(() => { }); await new Promise(r => setTimeout(r, 20)); /* 圖在下載時，同時蓋街道 */ town = buildTown(scene); street = await buildStreet(scene, MAP, town, renderer); world = street; street.enter(); await pics;
  const bc = document.createElement('canvas'); bc.width = bc.height = 24; const bg = bc.getContext('2d'); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const q = Math.hypot(x - 11.5, y - 11.5) / 12; if (q < 1) { bg.fillStyle = q < .72 ? '#140e2873' : '#140e2840'; bg.fillRect(x, y, 1, 1); } } const bt = new THREE.CanvasTexture(bc); bt.magFilter = THREE.NearestFilter;
  blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false }), 40); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);
  fx = { p: new Particles(scene), pl: new Planes(scene, 34), sp: new Spikes(scene), s: new FxSprites(scene, await fxIm, shared) }; E = effects(fx); lamps = new Lamps(scene); lamps.set(street.spots.lamps); life = new Life(fx.s); if (CALM) town.U.uSway.value = 0; setLight(); batches = {}; for (const n of firstKinds(clamp(old.lv | 0, 1, 99))) addBatch(n);
  P = { pos: new THREE.Vector3(street.nav.pos.x, 0, street.nav.pos.z), autoV: 1, hand: 0, follow: false, vel: new THREE.Vector3(), yaw: .45, y: 0, lv: 1, exp: 0, atk: 1, hp: TUNE.hp, maxHp: TUNE.hp, sp: 40, st: 'move', t: 0, step: 0, chain: 0, inv: 0, flash: 0, cd: {}, aid: 0, hits: new Set(), dust: 0, walk: 0, anim: 'idle', f: 0, lx: 0, lz: 0 };
  P.lv = clamp(old.lv | 0, 1, TUNE.maxLv); P.exp = clamp(+old.exp || 0, 0, need(P.lv) - 1); const bag = G.restore(old, hero.job, P.lv); gear = bag.gear; feat = F.restore(old); road = RD.restore(old.road); feated = JSON.stringify(old.feat);
  B = initBoss({ fx, WARN, E, sfx, shake, toast, player: P.pos, hurt: (k, e) => hurtPlayer(Math.round(e.dmg * k * X.foeDmg(e) * R(.85, 1.15)), e.pos.x, e.pos.z, e), inside: (x, z, r) => P.st !== 'dead' && Math.hypot(P.pos.x - x, P.pos.z - z) < r + .15 && P.y < .8 });
  X = initSecond({ P, fx, scene, enemies, later, sk, hurtEnemy, area, nearest, want, startAttack, startSpin, startCast, E, shake, stop, dust, endWarn, CAST, THROW, COMBO: () => job().combo[2] ? job().combo : TUNE.combo, blink: v => DO.t_blink(v), level: id => J.level(hero, id), time: () => time, slow: s => { slowT = s; }, flash: a => CALM || $('white').animate([{ opacity: a }, { opacity: 0 }], { duration: 170 }), fast: walkFast, walking: () => !['still', 'car'].includes(pace.state(time).mode) }); fit(); dress(); refresh(true);
  $('ver').textContent = '版本 ' + VERSION; walk = initSteps(toast, input, n => { missed.steps(n); walked(n); }, () => { setSim(null); startTrip(false); gps.start(); setTimeout(() => walk.isOn() && saver.once('hint', '按「省電」可以關掉畫面繼續走'), 9000); }, () => { gps.stop(); pace.reset(); missed.reset(); endTrip(); }, HAS_GPS); places = initPlaces({ toast, getNav: () => street.nav, maps: MAPS, busy: () => !!quest || homeT > 0, onArrive: arrive, onReach: reached, onVisit: p => { if (real) return; F.count(feat, 'spots'); if (hero.trial && J.isSecond(hero.trial.to)) trialStep(J.visit(hero, p.event, G.today())); }, prefer: () => J.wantSpot(hero), isWalking: () => walk.isOn() || !!sim, setSim, getSim: () => sim, onJump: goHome }); look.set(P.pos.x, 1, P.pos.z); zoom = zoomT = .8;
  page = initSkills({ hero: () => hero, portrait, onChange: changeJob, onAccept: takeTrial, onLearn: id => { if (!J.learn(hero, id)) return; refresh(); saveHero(); buttons(); page.mark(); sfx.ready(); }, onCarry: (id, i) => { if (quest) return toast('打王和副本時不能換招'); if (!J.carry(hero, id, i)) return; saveHero(); buttons(); sfx.ready(); }, onCopy: id => { if (quest) return toast('打王和副本時不能換招'); if (!J.copy(hero, id)) return; saveHero(); buttons(); sfx.ready(); }, onReset: () => { for (const j of J.active(hero)) J.reset(hero, j); refresh(); saveHero(); buttons(); page.mark(); } }); page.mark();
  showResult = initResult({ portrait, job: () => hero.job, calm: CALM }); goalPage = initGoals({ state: goalState, spots: () => places.list(!live()), onTitle: t => { feat.title = t; saveFeat(); nameTag(); }, onOpen: k => { page.open(k === 'skill'); bagPage.open(k === 'gear'); }, onGo: p => places.go(p), call: () => ({ have: RD.calls(road), now: road.call % RD.CALL.steps, need: RD.CALL.steps, max: RD.CALL.max }), onCall: callSpot, leap: () => road.leap, onLeap: setLeap });
  $('cta').addEventListener('click', () => { if ($('cta').classList.contains('fight')) places.accept(); else if (!walk.isOn()) $('walk').click(); cta(); /* 只做按鈕當下顯示的事，換地圖的瞬間按到也不會誤停 */ });
  const backup = initBackup({ toast, before: saveHero });
  bagPage = initGear({ sfx, calm: CALM, state: () => ({ g: gear, job: hero.job, lv: P.lv, top: P.lv + road.leap.spot }), portrait, onBackup: () => { bagPage.open(false); backup.open(true); }, ...Object.fromEntries(Object.entries({
    onWear: p => { G.wear(gear, p, hero.job, P.lv); sfx.ready(); }, onBest: () => { G.wearBest(gear, hero.job, P.lv); sfx.ready(); }, onLock: p => { p.lock = !p.lock; }, onRefine: p => G.refine(gear, p), onInsert: ([p, k]) => { if (C.insert(gear, p, k)) sfx.ready(); }, onPull: ([p, i]) => { if (C.pull(gear, p, i)) sfx.pop(); }, onHunt: k => { if (C.canKing(k, spotLv())) gear.king = k; else gear.hunt = gear.hunt === k ? '' : k; },
    onSalvage: l => { const n = { ...gear.mats }; l = l.filter(p => G.salvage(gear, p)); toast(`分解 ${l.length} 件：${Object.keys(G.MATS).filter(k => gear.mats[k] > n[k]).map(k => `${G.MATS[k].name} +${gear.mats[k] - n[k]}`).join('，')}`); },
  }).map(([k, f]) => [k, a => { const r = f(a); refresh(); saveHero(); return r; }])) }); bagPage.mark(); $('gearb').addEventListener('click', () => { page.open(false); goalPage.open(false); }); $('skillb').addEventListener('click', () => { bagPage.open(false); goalPage.open(false); }); $('quest').addEventListener('click', () => { page.open(false); bagPage.open(false); });
  if (P.lv > 1 || old.steps > 0 || hero.job !== 'novice') { const q = F.next(goalState()), D = F.DAILY.find(d => d.id === 'steps'); $('hello').replaceChildren(...[`歡迎回來！Lv ${P.lv} ${job().name}`, `今天 ${F.num(feat.day.steps)} / ${F.num(D.need)} 步`, ...(q ? [`下一個目標：${q.name}`] : [])].map(t => { const e = document.createElement('p'); e.textContent = t; return e; })); }
  saver = initPower({ toast, ring: () => sfx.ready(), tick: dt => self.game.hold || step(dt), ready: () => !running ? '先開始遊戲' : !walk.isOn() && !sim ? '開始走路後才能用省電畫面' : world !== street || quest ? '先打完現在這一場' : '',
    info: () => { const p = places.face(), s = pace.state(time); return { steps: F.num(feat.day.steps), head: `Lv ${P.lv}，體力 ${Math.ceil(P.hp / P.maxHp * 100)}%`, walk: s.mode === 'car' ? '坐車中，不出怪' : s.mode === 'still' ? '停下來了' : `${s.level.name}，這趟打倒 ${trip ? kills - trip.kills : 0} 隻`, now: p ? `到${p.name}了！回到遊戲按「挑戰」` : '' }; },
    onDark: v => { hush(v); for (const q of [page, bagPage, goalPage]) q.open(false); if (!v) { lastT = performance.now(); due = 0; look.x = P.pos.x; look.z = P.pos.z; requestAnimationFrame(frame); } } });
  places.addTest('光線', '清晨、白天、傍晚、晚上會跟著手機的時間變化', [['跟著時間', () => { byTime = true; try { localStorage.removeItem(LIGHT); } catch { } setLight(); toast('光線會跟著時間變化'); }], ['永遠白天', () => { byTime = false; try { localStorage.setItem(LIGHT, 'day'); } catch { } setLight(); toast('固定用白天的光線'); }]]);
  places.addTest('畫面更新', '自動走路時每秒 30 格比較省電；手動操作和據點都是 60 格', [['自動（省電）', () => { saver.setSmooth(false); toast('走路時會自動省電'); }], ['一直 60 格', () => { saver.setSmooth(true); toast('畫面固定每秒 60 格，比較耗電'); }]]);
  places.addTest('進度備份', '換手機、換瀏覽器或清除網站資料前，先存一份', [['匯出或匯入', () => backup.open(true)]]);
  places.addTest('裝備測試', '會直接改你的進度（試玩等級時不會）', [['掉一件（副本）', () => got(G.sample(gear, 'dungeon', hero.job, P.lv))], ['材料各 +20', () => { const m = { blade: 20, plate: 20 }; G.addMats(gear, m); got({ mats: m }); }], ['掉一件（王）', () => got(G.sample(gear, 'boss', hero.job, P.lv))]]);
  places.addTest('卡片測試', '會直接改你的進度（試玩等級時不會）', [['每種卡 +1', () => { for (const k in C.CARDS) gear.cards[k] = (gear.cards[k] || 0) + 1; saveHero(); bagPage.mark(); toast('每種卡片 +1'); }], ['可以拆卡 10 分鐘', () => { gear.pull = Date.now() + C.PULL * 1000; saveHero(); toast('10 分鐘內可以拆卡片'); }]]);
  places.addTest('職業測試', '會直接改你的進度', [...Object.entries(JOBS).filter(([, o]) => !o.from || o.open).map(([j, o]) => [o.tag, () => testJob(j)]), ['職業 +1 級', () => testLevel(1)], ['職業滿級', () => testLevel(99)], ['轉職任務完成', () => { if (!hero.trial) return toast('先到「技能」接轉職任務'); if (J.isSecond(hero.trial.to)) { Object.assign(hero.trial, J.TRIAL2, { n: JOBS[hero.trial.to].trial.need, at: true }); hero.prog[base()].lv = JOBS[base()].max; return trialStep(J.march(hero, 0, false, G.today())); } hero.trial.n = J.TRIALS[hero.trial.to].need; trialStep(J.visit(hero, 'treasure')); }]]);
  places.addTest('角色等級試玩', '看不同等級會遇到什麼怪，不會存檔', [...[1, 10, 20, 30, 40, 45, 60, 75].map(n => [n + ' 級', () => testLv(n)]), ['回到原本', () => testLv(0)]]);
  // 先畫一次所有特效並產生陰影，避免第一次放招時卡頓；陰影是固定的，之後不再重算
  const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); step(.016); for (const o of hid) o.visible = false; renderer.shadowMap.needsUpdate = true; renderer.shadowMap.autoUpdate = false; label.textContent = '點一下開始'; barI.style.transform = 'scaleX(1)';
  const offline = initOffline(), go = () => { if (running) return; initAudio(); running = true; offline.started(); const first = !gear.gift; if (first) { G.addMats(gear, G.STONES); gear.gift = 1; bagPage.draw(); } saveHero(); const back = !!old.job; /* 全新玩家不用提示，跟著新手任務就會用到 */ if (back && bag.gift) setTimeout(() => toast(`送你一套${G.setAt(P.lv).name}裝備，按「裝備」看看`), 2600); if (back && first) setTimeout(() => toast('送你強化材料，到「裝備」點一件來強化'), bag.gift ? 5200 : 2600); zoomT = 1; document.body.classList.remove('wait'); $('start').style.opacity = 0; $('start').style.pointerEvents = 'none'; setTimeout(() => $('start').remove(), 450); checkGoals(!old.feat); }; $('start').addEventListener('click', go);
  input.zoom = clamp(saver.pref('zoom') || 1, .75, 1.7); // 上次兩指縮放到多大
  $('auto').addEventListener('click', () => { input.auto = !input.auto; autoBtn(); }); let sure = 0; $('leave').addEventListener('click', () => { if (!quest) return; if (time - sure > 4) { sure = time; $('leave').textContent = '再按一次離開，沒有獎勵'; return; } sure = 0; quitQuest('離開了', quest.p.called ? '召喚還你 1 次' : '5 分鐘後可以再挑戰'); }); let snd = true; $('snd').addEventListener('click', () => { snd = !snd; setSound(snd); $('snd').setAttribute('aria-pressed', snd); }); $('north').addEventListener('click', () => { camT = Math.round(camYaw / 6.2832) * 6.2832; input.zoom = 1; });
  renderer.domElement.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; street.bake.reset(true); }); // 手機把畫面收走再還回來：影子和存起來的地面要重畫
  document.addEventListener('visibilitychange', () => { suspend(document.hidden); if (document.hidden) { saveFeat(); saver.keep('zoom', +input.zoom.toFixed(2)); } }); addEventListener('pointerdown', () => running && initAudio());
  self.game = { RD, setLeap, get road() { return road; }, get chest() { return chest; }, callSpot, saver, get camYaw() { return camYaw; }, setClock(h) { clock = h == null ? null : new Date(2027, 2, 21, h | 0, h % 1 * 60); setLight(); }, get light() { return light; }, J, G, C, F, get E() { return E; }, atlas, stack, get doll() { return doll; }, get feat() { return feat; }, get trip() { return trip; }, places, goalPage, toast, get gear() { return gear; }, got, bagPage, save: { load, toCode, fromCode, replace, undo }, get hero() { return hero; }, takeTrial, reached, testJob, testLevel, portrait, useSkill, changeJob, refresh, buttons, arrive, step, walked, setSim, pace, gps, loadMap, get street() { return street; }, where: () => world === street ? 'street' : 'town', quest: () => quest, spawnEnemy, odds, testLv, loadKinds, loadBoss: (K = quest?.king || C.kingOf(gear, spotLv())) => batches[K.img] ? 0 : loadKind(K.img), tough, ROAD, batches: () => Object.keys(batches), P, enemies, input, TUNE, renderer, world, go, turn: a => { camT = camYaw = a; }, info: () => ({ fps: Math.round(fps), quality, kills, combo, st: P.st, hp: P.hp, lv: P.lv, x: +P.pos.x.toFixed(1), z: +P.pos.z.toFixed(1), n: enemies.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, town: world.tris, pace: pace.state(time).mode }) }; requestAnimationFrame(frame); loadKinds();
}
boot().catch(e => { console.error(e); $('go').lastElementChild.textContent = '載入失敗：' + e.message; });
