// vehicle.js — two ways to cross the vale faster than feet:
// Wren's horse cart (roads & meadows) and Tomas's sailboat (sea, lake, river).

import { WORLD, isWater, SOLIDS } from './world-data.js';
import { spawnParticles, toast } from './fx.js';
import { sfx } from './audio.js';

export function makeVehicles() {
  return {
    cart: { kind: 'cart', name: 'Horse Cart', x: 935, y: 1615, angle: 0.42, speed: 0, wheel: 0 },
    boat: { kind: 'boat', name: 'Sailboat', x: 1520, y: 2160, angle: -0.5, speed: 0, wheel: 0 },
  };
}

const SPECS = {
  cart: { maxSpeed: 470, accel: 340, turn: 2.6, water: false },
  boat: { maxSpeed: 400, accel: 250, turn: 2.0, water: true },
};

export function nearestVehicle(state, maxDist = 95) {
  const p = state.player;
  let best = null, bestD = maxDist;
  for (const v of Object.values(state.vehicles)) {
    const d = Math.hypot(v.x - p.x, v.y - p.y);
    if (d < bestD) { best = v; bestD = d; }
  }
  return best;
}

export function toggleVehicle(state) {
  const p = state.player;
  if (p.inVehicle) {
    const v = state.vehicles[p.inVehicle];
    // Step off beside the vehicle; for the boat, only near a shore.
    const spots = [[-52, 30], [52, 30], [-52, -34], [52, -34], [0, 62], [0, -66]];
    for (const [ox, oy] of spots) {
      const x = v.x + ox, y = v.y + oy;
      if (!isWater(x, y)) {
        p.x = x; p.y = y; p.inVehicle = null; v.speed = 0;
        toast(state, `You hop off the ${v.name.toLowerCase()}.`);
        sfx('vehicle');
        return true;
      }
    }
    toast(state, 'Too far from shore — sail closer to land to step off.');
    return true;
  }
  const v = nearestVehicle(state);
  if (!v) return false;
  p.inVehicle = v.kind;
  p.x = v.x; p.y = v.y;
  toast(state, v.kind === 'cart'
    ? 'Driving the horse cart — W/S to roll, A/D to steer, F to hop off.'
    : 'Sailing! W/S for sail, A/D for rudder, F to step ashore.');
  sfx('vehicle');
  return true;
}

export function updateVehicle(state, dt, input) {
  const p = state.player;
  if (!p.inVehicle) return;
  const v = state.vehicles[p.inVehicle];
  const spec = SPECS[v.kind];

  const throttle = (input.up ? 1 : 0) - (input.down ? 0.55 : 0);
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  v.speed += throttle * spec.accel * dt;
  v.speed -= v.speed * (throttle === 0 ? 1.15 : 0.32) * dt;   // drag / coast-down
  v.speed = Math.max(-spec.maxSpeed * 0.35, Math.min(spec.maxSpeed, v.speed));
  if (Math.abs(v.speed) > 6) {
    v.angle += steer * spec.turn * dt * Math.sign(v.speed) * Math.min(1, Math.abs(v.speed) / 170);
  }
  v.wheel += (v.speed * dt) / 17;

  const nx = v.x + Math.cos(v.angle) * v.speed * dt;
  const ny = v.y + Math.sin(v.angle) * v.speed * dt;
  const inBounds = nx > 40 && ny > 40 && nx < WORLD.w - 40 && ny < WORLD.h - 40;
  const terrainOk = spec.water ? isWater(nx, ny) : !isWater(nx, ny);
  const solidOk = spec.water || !SOLIDS.some(s => Math.hypot(nx - s.x, ny - s.y) < s.r + 26);
  if (inBounds && terrainOk && solidOk) {
    v.x = nx; v.y = ny;
  } else {
    if (Math.abs(v.speed) > 130) {
      spawnParticles(state, v.x, v.y, { count: 10, color: '#e8dcc0', speed: 80, life: 0.5, size: 4 });
      toast(state, spec.water ? 'Shallow water — the hull scrapes and stops.' : 'Blocked! The cart can’t cross deep water.');
    }
    v.speed *= 0.25;
  }
  p.x = v.x; p.y = v.y; p.dir = Math.cos(v.angle) >= 0 ? 1 : -1; p.angle = v.angle;

  // Dust behind the cart, wake behind the boat.
  if (Math.abs(v.speed) > 120 && Math.random() < 0.55) {
    const bx = v.x - Math.cos(v.angle) * 44, by = v.y - Math.sin(v.angle) * 44;
    spawnParticles(state, bx, by + 12, {
      count: 2, speed: 24, life: 0.65, size: 5, gravity: -8,
      color: spec.water ? 'rgba(220,245,255,.95)' : 'rgba(232,214,175,.9)',
    });
  }
}
