// terrain.js — pre-renders the whole vale once (biomes, water, roads,
// fields, forests) onto an offscreen canvas, then blits the visible part.

import { WORLD, ROADS, BRIDGES, LANDMARKS, biomeAt, isWater } from './world-data.js';

// Deterministic RNG so the vale looks identical on every load / screenshot.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BIOME_COLORS = {
  meadow: ['#7ec850', '#74bd47', '#8ad45c', '#6cb343'],
  forest: ['#4e9a3f', '#458c37', '#57a848', '#3f8433'],
  desert: ['#ecc97e', '#e6c06e', '#f2d48f', '#dfb862'],
  snow:   ['#eef4f8', '#e2edf4', '#f7fbfd', '#d8e6ef'],
  beach:  ['#f4dc9a', '#eed28c', '#f9e6ae', '#e9cc80'],
  water:  ['#2f9dc8', '#34a5d0', '#2b97c2', '#38abd4'],
};

export function buildTerrain() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const g = c.getContext('2d');
  const rnd = mulberry32(20261224);
  const TILE = 40;

  // Biome tiles with jittered colour for a hand-painted mosaic feel.
  for (let y = 0; y < WORLD.h; y += TILE) {
    for (let x = 0; x < WORLD.w; x += TILE) {
      const b = biomeAt(x + TILE / 2, y + TILE / 2);
      const palette = BIOME_COLORS[b];
      g.fillStyle = palette[Math.floor(rnd() * palette.length)];
      g.fillRect(x, y, TILE + 1, TILE + 1);
    }
  }

  // Patchwork farm fields west & south of Emberfall Town.
  const fields = [
    [180, 1180, 300, 200, '#d9b84a'], [180, 1420, 260, 220, '#a8c256'],
    [980, 1380, 300, 190, '#c9a13b'], [980, 1620, 260, 170, '#8fbf4d'],
    [300, 900, 240, 180, '#b7c95e'],
  ];
  for (const [fx, fy, fw, fh, col] of fields) {
    g.fillStyle = col; g.fillRect(fx, fy, fw, fh);
    g.strokeStyle = 'rgba(90,60,20,.35)'; g.lineWidth = 3; g.strokeRect(fx, fy, fw, fh);
    g.strokeStyle = 'rgba(90,60,20,.3)'; g.lineWidth = 3;
    for (let ry = fy + 18; ry < fy + fh; ry += 26) {
      g.beginPath(); g.moveTo(fx + 6, ry); g.lineTo(fx + fw - 6, ry); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 46; i++) {
      g.beginPath(); g.arc(fx + 12 + rnd() * (fw - 24), fy + 12 + rnd() * (fh - 24), 3, 0, Math.PI * 2); g.fill();
    }
  }

  // Water sparkle + wave arcs.
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    if (!isWater(x, y)) continue;
    g.beginPath(); g.arc(x, y, 10 + rnd() * 16, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  }

  // Roads: dark edge, sandy body, pale dashed centre line.
  const strokeRoad = (width, style, dash) => {
    g.strokeStyle = style; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
    g.setLineDash(dash || []);
    for (const road of ROADS) {
      g.beginPath();
      road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
    }
    g.setLineDash([]);
  };
  strokeRoad(38, '#a67c4e');
  strokeRoad(30, '#dcbc82');
  strokeRoad(4, 'rgba(255,248,220,.75)', [22, 26]);

  // Bridges: wooden planks over the river.
  for (const b of BRIDGES) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.angle);
    g.fillStyle = '#8a5a33'; g.fillRect(-95, -34, 190, 68);
    g.fillStyle = '#a06a3c';
    for (let px = -90; px < 90; px += 18) g.fillRect(px, -30, 13, 60);
    g.fillStyle = '#6e4525'; g.fillRect(-95, -38, 190, 8); g.fillRect(-95, 30, 190, 8);
    g.restore();
  }

  // Scatter: trees, pines, palms, cacti, rocks, flowers — by biome.
  // Keep roads, fields and landmark clearings free of obstacles.
  const nearRoad = (x, y) => ROADS.some(road => road.some(([rx, ry], i) => {
    if (i === 0) return false;
    const [ax, ay] = road[i - 1];
    const dx = rx - ax, dy = ry - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) < 58;
  }));
  const inField = (x, y) => fields.some(([fx, fy, fw, fh]) =>
    x > fx - 16 && x < fx + fw + 16 && y > fy - 16 && y < fy + fh + 16);
  const nearLandmark = (x, y) => LANDMARKS.some(l => Math.hypot(x - l.x, y - l.y) < 165);

  for (let i = 0; i < 5200; i++) {
    const x = 30 + rnd() * (WORLD.w - 60), y = 30 + rnd() * (WORLD.h - 60);
    const b = biomeAt(x, y);
    const r = rnd();
    if (b !== 'water' && b !== 'beach' && (nearRoad(x, y) || inField(x, y) || nearLandmark(x, y))) continue;
    if (b === 'forest' && r < 0.8) drawTree(g, x, y, 26 + rnd() * 22, rnd, true);
    else if (b === 'meadow' && r < 0.075) drawTree(g, x, y, 24 + rnd() * 18, rnd, false);
    else if (b === 'meadow' && r < 0.34) drawFlowers(g, x, y, rnd);
    else if (b === 'snow' && r < 0.4) drawPine(g, x, y, 30 + rnd() * 24, true);
    else if (b === 'desert' && r < 0.14) drawCactus(g, x, y, rnd);
    else if (b === 'desert' && r < 0.3) drawRock(g, x, y, 10 + rnd() * 16, '#c8a165');
    else if (b === 'beach' && r < 0.1) drawPalm(g, x, y, rnd);
    else if (b === 'forest' && r < 0.9) drawRock(g, x, y, 8 + rnd() * 14, '#8d99a6');
  }

  // Snow-capped ridge along the north edge.
  for (let x = 60; x < WORLD.w; x += 150) {
    const peakY = 40 + rnd() * 90, w = 190 + rnd() * 130;
    g.fillStyle = '#7d8fa3';
    g.beginPath(); g.moveTo(x - w / 2, peakY + 190); g.lineTo(x, peakY); g.lineTo(x + w / 2, peakY + 190); g.closePath(); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(x - w * 0.18, peakY + 62); g.lineTo(x, peakY); g.lineTo(x + w * 0.18, peakY + 62);
    g.lineTo(x + w * 0.06, peakY + 46); g.lineTo(x, peakY + 66); g.lineTo(x - w * 0.07, peakY + 44); g.closePath(); g.fill();
  }
  return c;
}

function shadow(g, x, y, rx, ry) {
  g.fillStyle = 'rgba(20,50,20,.22)';
  g.beginPath(); g.ellipse(x + 6, y + 8, rx, ry, 0, 0, Math.PI * 2); g.fill();
}

function drawTree(g, x, y, s, rnd, dense) {
  shadow(g, x, y, s * 0.8, s * 0.32);
  g.fillStyle = '#6e4525'; g.fillRect(x - 4, y - 6, 8, 16);
  const greens = dense ? ['#2f7a33', '#37913d', '#2a6e2f'] : ['#3f9e4d', '#4caf57', '#358a41'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = greens[Math.floor(rnd() * greens.length)];
    g.beginPath();
    g.arc(x + (rnd() - 0.5) * s * 0.7, y - s * 0.55 + (rnd() - 0.5) * s * 0.5, s * (0.42 + rnd() * 0.2), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.beginPath(); g.arc(x - s * 0.22, y - s * 0.85, s * 0.2, 0, Math.PI * 2); g.fill();
}

function drawPine(g, x, y, s, snowy) {
  shadow(g, x, y, s * 0.6, s * 0.26);
  g.fillStyle = '#5b3a29'; g.fillRect(x - 4, y - 4, 8, 14);
  for (let i = 0; i < 3; i++) {
    const w = s * (1.05 - i * 0.26), top = y - s * (0.55 + i * 0.42);
    g.fillStyle = ['#2e6b4f', '#357a59', '#3d8a64'][i];
    g.beginPath(); g.moveTo(x - w / 2, top + s * 0.55); g.lineTo(x, top); g.lineTo(x + w / 2, top + s * 0.55); g.closePath(); g.fill();
    if (snowy) {
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.moveTo(x - w * 0.16, top + s * 0.2); g.lineTo(x, top); g.lineTo(x + w * 0.16, top + s * 0.2); g.closePath(); g.fill();
    }
  }
}

function drawPalm(g, x, y, rnd) {
  shadow(g, x, y, 26, 9);
  g.strokeStyle = '#8a5a33'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 34, x + 20, y - 56); g.stroke();
  g.strokeStyle = '#2f9e5f'; g.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.4;
    g.beginPath(); g.moveTo(x + 20, y - 56);
    g.quadraticCurveTo(x + 20 + Math.cos(a) * 30, y - 56 + Math.sin(a) * 16 - 12,
                       x + 20 + Math.cos(a) * 46, y - 56 + Math.sin(a) * 26 + 8);
    g.stroke();
  }
}

function drawCactus(g, x, y, rnd) {
  shadow(g, x, y, 18, 7);
  g.fillStyle = '#3d9970';
  const h = 34 + rnd() * 22;
  g.beginPath(); g.roundRect(x - 7, y - h, 14, h, 7); g.fill();
  g.beginPath(); g.roundRect(x - 20, y - h * 0.72, 9, h * 0.4, 4); g.fill();
  g.beginPath(); g.roundRect(x + 11, y - h * 0.85, 9, h * 0.46, 4); g.fill();
  g.fillStyle = '#ef476f'; g.beginPath(); g.arc(x, y - h - 3, 5, 0, Math.PI * 2); g.fill();
}

function drawRock(g, x, y, s, color) {
  shadow(g, x, y, s, s * 0.36);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - s, y); g.lineTo(x - s * 0.4, y - s * 0.85); g.lineTo(x + s * 0.35, y - s);
  g.lineTo(x + s, y - s * 0.25); g.lineTo(x + s * 0.7, y); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)';
  g.beginPath(); g.moveTo(x - s * 0.4, y - s * 0.85); g.lineTo(x + s * 0.35, y - s); g.lineTo(x + s * 0.1, y - s * 0.4); g.closePath(); g.fill();
}

function drawFlowers(g, x, y, rnd) {
  const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff', '#ff9770'];
  for (let i = 0; i < 5; i++) {
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    g.beginPath(); g.arc(x + (rnd() - 0.5) * 36, y + (rnd() - 0.5) * 24, 3.2, 0, Math.PI * 2); g.fill();
  }
}

export function drawTerrain(ctx, terrain, cam, viewW, viewH) {
  ctx.drawImage(terrain, cam.x, cam.y, viewW, viewH, 0, 0, viewW, viewH);
}
