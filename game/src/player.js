// player.js — the wanderer on foot: movement, sprint stamina, swimming
// refusal (deep water needs the boat), and solid-building collision.

import { WORLD, isWater, SOLIDS } from './world-data.js';
import { spawnParticles } from './fx.js';
import { sfx } from './audio.js';

export const WALK_SPEED = 215;
export const SPRINT_SPEED = 345;

export function makePlayer() {
  return {
    x: 720, y: 1560, vx: 0, vy: 0, dir: 1, angle: -Math.PI / 2,
    walkPhase: 0, moving: false, sprinting: false,
    stamina: 1, coins: 0, inVehicle: null, stepTimer: 0,
  };
}

function blocked(x, y, r = 16) {
  if (x < 30 || y < 30 || x > WORLD.w - 30 || y > WORLD.h - 30) return true;
  if (isWater(x, y)) return true;
  return SOLIDS.some(s => Math.hypot(x - s.x, y - s.y) < s.r + r);
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (p.inVehicle) { p.moving = false; return; }

  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  p.sprinting = p.moving && input.sprint && p.stamina > 0.02;

  if (p.sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.32);
  else p.stamina = Math.min(1, p.stamina + dt * 0.22);

  if (p.moving) {
    dx /= len; dy /= len;
    const speed = p.sprinting ? SPRINT_SPEED : WALK_SPEED;
    const nx = p.x + dx * speed * dt;
    const ny = p.y + dy * speed * dt;
    // Axis-separated movement so you slide along walls and shorelines.
    if (!blocked(nx, p.y)) p.x = nx;
    else if (isWater(nx, p.y) && state.t - (state.lastSplash || 0) > 2.5) {
      state.lastSplash = state.t;
      spawnParticles(state, nx, p.y + 14, { count: 8, color: '#bfe9f7', speed: 70, life: 0.45, size: 3 });
      sfx('splash');
    }
    if (!blocked(p.x, ny)) p.y = ny;
    if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
    p.angle = Math.atan2(dy, dx);
    p.walkPhase += dt * (p.sprinting ? 13 : 9.5);
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      p.stepTimer = p.sprinting ? 0.24 : 0.34;
      sfx('step');
      if (p.sprinting) {
        spawnParticles(state, p.x - dx * 14, p.y + 16, {
          count: 2, color: 'rgba(230,215,180,.9)', speed: 26, life: 0.4, size: 4, gravity: -12,
        });
      }
    }
  }
}
