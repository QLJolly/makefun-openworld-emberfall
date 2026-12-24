// main.js — wires everything together: state, input, camera, game loop,
// and the ?shot=1..4 staging hook used to capture real screenshots.

import { WORLD, NPCS, COIN_SPOTS, SHARD_SPOTS, BEACONS } from './world-data.js';
import { buildTerrain } from './terrain.js';
import { makePlayer, updatePlayer } from './player.js';
import { makeVehicles, updateVehicle, toggleVehicle, nearestVehicle } from './vehicle.js';
import { makeQuestState, interact, checkPickups } from './quests.js';
import { drawWorld, drawDayTint } from './render.js';
import { drawHUD, drawTitle, drawPause, drawWin } from './hud.js';
import { updateParticles, spawnParticles, toast } from './fx.js';
import { unlockAudio, toggleMute } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const terrain = buildTerrain();

const state = {
  t: 0, dayT: 0.34, elapsed: 0,
  mode: 'title',               // title | play | pause | win
  player: makePlayer(),
  vehicles: makeVehicles(),
  quest: makeQuestState(),
  npcs: NPCS.map(n => ({ ...n, baseX: n.x, baseY: n.y, dir: 1 })),
  coins: COIN_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
  shards: SHARD_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
  dialogue: null, waypoint: null, mapOpen: false,
  particles: [], toast: null, lastSplash: -9,
  cam: { x: 0, y: 0, zoom: 1 }, camFocus: null, frozen: false,
};
const keys = {};
const input = { up: false, down: false, left: false, right: false, sprint: false };

function refreshInput() {
  input.up = !!(keys.KeyW || keys.ArrowUp);
  input.down = !!(keys.KeyS || keys.ArrowDown);
  input.left = !!(keys.KeyA || keys.ArrowLeft);
  input.right = !!(keys.KeyD || keys.ArrowRight);
  input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
}

function startGame() {
  if (state.mode === 'title') {
    state.mode = 'play';
    state.camFocus = null;
    toast(state, 'Welcome to Emberfall Vale! Elder Mara (gold !) awaits in town.', 4.5);
  } else if (state.mode === 'win') {
    state.mode = 'play';
    toast(state, 'Free roam — the vale is yours. M for the map.', 3.5);
  }
}

window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  refreshInput();
  if (e.code === 'Enter' || e.code === 'Space') startGame();
  if (state.mode === 'play') {
    if (e.code === 'KeyE') interact(state);
    if (e.code === 'KeyF' && !state.dialogue) toggleVehicle(state);
    if (e.code === 'KeyM') state.mapOpen = !state.mapOpen;
    if (e.code === 'KeyN') toast(state, toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
    if (e.code === 'KeyP' || (e.code === 'Escape' && !state.mapOpen)) state.mode = 'pause';
    else if (e.code === 'Escape' && state.mapOpen) state.mapOpen = false;
    if (e.code === 'Equal') state.cam.zoom = Math.min(1.3, state.cam.zoom + 0.08);
    if (e.code === 'Minus') state.cam.zoom = Math.max(0.72, state.cam.zoom - 0.08);
  } else if (state.mode === 'pause' && (e.code === 'KeyP' || e.code === 'Escape')) {
    state.mode = 'play';
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; refreshInput(); });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.cam.zoom = Math.max(0.72, Math.min(1.3, state.cam.zoom - Math.sign(e.deltaY) * 0.07));
}, { passive: false });

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (W / rect.width);
  const my = (e.clientY - rect.top) * (H / rect.height);
  if (state.mode === 'title' || state.mode === 'win') { startGame(); return; }
  if (state.mode !== 'play') return;
  if (state.dialogue) { interact(state); return; }
  // Click on the full map or minimap sets a waypoint there.
  const maps = state.mapOpen
    ? [{ x: (W - 1010) / 2, y: 36, w: 1010, h: 578 }]
    : [{ x: W - 270, y: 16, w: 252, h: 168 }];
  for (const m of maps) {
    if (mx >= m.x && mx <= m.x + m.w && my >= m.y && my <= m.y + m.h) {
      state.waypoint = { x: (mx - m.x) / m.w * WORLD.w, y: (my - m.y) / m.h * WORLD.h };
      toast(state, 'Waypoint set — follow the blue route.', 2);
      return;
    }
  }
  if (!state.mapOpen) {
    state.waypoint = {
      x: state.cam.x + mx / state.cam.zoom,
      y: state.cam.y + my / state.cam.zoom,
    };
    toast(state, 'Waypoint set — follow the blue route.', 2);
  }
});

function updateNpcs() {
  for (const npc of state.npcs) {
    if (!npc.wander) continue;
    const seed = npc.baseX * 0.37;
    const nx = npc.baseX + Math.sin(state.t * 0.21 + seed) * npc.wander;
    const ny = npc.baseY + Math.cos(state.t * 0.16 + seed * 1.7) * npc.wander * 0.55;
    npc.dir = nx >= npc.x ? 1 : -1;
    npc.x = nx; npc.y = ny;
  }
}

function updateCamera(dt) {
  const zoom = state.cam.zoom;
  const viewW = W / zoom, viewH = H / zoom;
  let fx, fy;
  if (state.camFocus) { fx = state.camFocus.x; fy = state.camFocus.y; }
  else if (state.mode === 'title') {
    fx = 790 + Math.sin(state.t * 0.07) * 130;   // slow title pan over town
    fy = 1460 + Math.cos(state.t * 0.05) * 70;
  } else { fx = state.player.x; fy = state.player.y; }
  const tx = Math.max(0, Math.min(WORLD.w - viewW, fx - viewW / 2));
  const ty = Math.max(0, Math.min(WORLD.h - viewH, fy - viewH / 2));
  const k = state.frozen || dt === 0 ? 1 : Math.min(1, dt * 5.5);
  state.cam.x += (tx - state.cam.x) * k;
  state.cam.y += (ty - state.cam.y) * k;
}

function currentPrompt() {
  const p = state.player;
  if (p.inVehicle) {
    const v = state.vehicles[p.inVehicle];
    return Math.abs(v.speed) < 40
      ? (p.inVehicle === 'cart' ? 'F — Hop off the cart' : 'F — Step ashore')
      : null;
  }
  const parts = [];
  let nearest = null, bestD = 82;
  for (const npc of state.npcs) {
    const d = Math.hypot(npc.x - p.x, npc.y - p.y);
    if (d < bestD) { nearest = npc; bestD = d; }
  }
  if (nearest) parts.push(`E — Talk to ${nearest.name}`);
  if (state.quest.stage === 5) {
    const b = BEACONS.find(b => !state.quest.beacons.has(b.id)
      && Math.hypot(b.x - p.x, b.y - p.y) < 85);
    if (b) parts.push(`E — Light the ${b.name}`);
  }
  const v = nearestVehicle(state);
  if (v) parts.push(v.kind === 'cart' ? 'F — Drive the horse cart' : 'F — Sail the boat');
  return parts.length ? parts.join('    ·    ') : null;
}

function update(dt) {
  state.t += dt;
  if (state.mode === 'play') {
    state.elapsed += dt;
    state.dayT = (state.dayT + dt / 300) % 1;    // five-minute day
    if (!state.dialogue && !state.mapOpen) {
      updatePlayer(state, dt, input);
      updateVehicle(state, dt, input);
    }
    checkPickups(state);
    if (state.waypoint && Math.hypot(state.waypoint.x - state.player.x,
                                     state.waypoint.y - state.player.y) < 46) {
      state.waypoint = null;
      toast(state, 'Waypoint reached.', 1.8);
    }
  }
  updateNpcs();
  updateParticles(state, dt);
  updateCamera(dt);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawWorld(ctx, state, terrain, W, H);
  drawDayTint(ctx, state, W, H);
  if (state.mode === 'title') drawTitle(ctx, state, W, H);
  else {
    drawHUD(ctx, state, terrain, W, H, currentPrompt());
    if (state.mode === 'pause') drawPause(ctx, W, H);
    if (state.mode === 'win') drawWin(ctx, state, W, H);
  }
}

let last = performance.now();
function frame(now) {
  const dt = state.frozen ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode !== 'pause') update(dt);
  else updateCamera(0);
  render();
  requestAnimationFrame(frame);
}

// --- screenshot staging (?shot=1..4): real renders, deterministic scenes ----
function stageShot(n) {
  state.frozen = true;
  state.t = 12.4;
  const p = state.player;
  const pin = (id, x, y) => { const npc = state.npcs.find(v => v.id === id); npc.x = x; npc.y = y; npc.wander = 0; };
  if (n === 1) {
    state.mode = 'title'; state.dayT = 0.36;
    state.quest.stage = 1;   // parcel in hand: gold route runs to the lighthouse
    p.x = 788; p.y = 1672; p.dir = -1;
    pin('pip', 585, 1505); pin('wren', 1020, 1712); pin('noor', 845, 1425);
    state.cam.zoom = 0.78; state.camFocus = { x: 800, y: 1450 };
  } else if (n === 2) {
    state.mode = 'play'; state.dayT = 0.37; state.elapsed = 42;
    p.x = 668; p.y = 1512; p.dir = 1; p.coins = 3;
    pin('pip', 588, 1418); pin('wren', 915, 1645); pin('noor', 848, 1428);
    state.coins.slice(0, 3).forEach(c => { c.taken = true; });
    state.dialogue = {
      name: 'Elder Mara', role: 'Village Elder', color: '#8e44ad', idx: 1,
      lines: ['Ah, a wanderer with strong legs — exactly who I hoped for.',
              'Gullcry Lighthouse has gone dark, and Keeper Finn needs this lantern parcel before the festival.',
              'Take it south-west to the lighthouse.'],
    };
    state.cam.zoom = 1.04; state.camFocus = { x: 725, y: 1462 };
  } else if (n === 3) {
    state.mode = 'play'; state.dayT = 0.44; state.elapsed = 486;
    state.quest.stage = 2; state.quest.shards = 2;
    p.coins = 7; p.inVehicle = 'cart';
    state.coins.slice(0, 7).forEach(c => { c.taken = true; });
    const cart = state.vehicles.cart;
    cart.x = 1505; cart.y = 818; cart.angle = -0.62; cart.speed = 430; cart.wheel = 2.2;
    p.x = cart.x; p.y = cart.y; p.angle = cart.angle; p.dir = 1;
    for (let i = 0; i < 26; i++) {
      spawnParticles(state, cart.x - Math.cos(cart.angle) * (50 + i * 9),
                     cart.y - Math.sin(cart.angle) * (50 + i * 9) + 16, {
        count: 1, color: 'rgba(232,214,175,.55)', speed: 14, life: 0.9, size: 4.5, gravity: -6,
      });
    }
    state.cam.zoom = 0.94; state.camFocus = { x: 1560, y: 790 };
  } else if (n === 4) {
    state.mode = 'play'; state.dayT = 0.7; state.elapsed = 1120;
    state.quest.stage = 5;
    state.quest.beacons = new Set(['windmill', 'harbor']);
    p.coins = 12; p.inVehicle = 'boat';
    state.coins.slice(0, 12).forEach(c => { c.taken = true; });
    const boat = state.vehicles.boat;
    boat.x = 1560; boat.y = 2180; boat.angle = 0.25;
    p.x = boat.x; p.y = boat.y; p.angle = boat.angle;
    state.mapOpen = true;
    state.cam.zoom = 0.9; state.camFocus = { x: 1560, y: 2050 };
  }
  updateNpcs();
  updateCamera(0);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(Number(shot));
else updateCamera(0);
requestAnimationFrame(frame);
