// fx.js — particles and floating toast messages (juice, kept in one place).

export function spawnParticles(state, x, y, opts = {}) {
  const {
    count = 12, color = '#ffd166', colors = null, speed = 90,
    life = 0.7, size = 4, gravity = 160, spread = Math.PI * 2, angle = -Math.PI / 2,
  } = opts;
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      size: size * (0.6 + Math.random() * 0.9), gravity,
      color: colors ? colors[Math.floor(Math.random() * colors.length)] : color,
    });
  }
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function toast(state, text, seconds = 3.2) {
  state.toast = { text, until: state.t + seconds };
}

export function firework(state, x, y) {
  spawnParticles(state, x, y, {
    count: 46, speed: 230, life: 1.15, size: 4.5, gravity: 130,
    colors: ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#c77dff', '#ffffff'],
  });
}
