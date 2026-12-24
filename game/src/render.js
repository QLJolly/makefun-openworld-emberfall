// render.js — everything drawn in world space: route line, landmark
// buildings, beacons, pickups, people, cart, boat, and the day/night tint.

import { LANDMARKS, BEACONS, landmark } from './world-data.js';
import { objective, questNpcId } from './quests.js';
import { drawParticles } from './fx.js';

// dayT: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset.
export function daylight(state) {
  const sun = Math.sin((state.dayT - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, sun * 1.6 + 0.25));   // 0 night … 1 full day
}

export function drawWorld(ctx, state, terrain, viewW, viewH) {
  const cam = state.cam;
  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(terrain, cam.x, cam.y, viewW / cam.zoom + 2, viewH / cam.zoom + 2,
                cam.x, cam.y, viewW / cam.zoom + 2, viewH / cam.zoom + 2);

  drawRoute(ctx, state);
  for (const coin of state.coins) if (!coin.taken) drawCoin(ctx, state, coin);
  if (state.quest.stage >= 2) for (const s of state.shards) if (!s.taken) drawShard(ctx, state, s);
  for (const b of BEACONS) drawBeacon(ctx, state, b);

  drawTown(ctx, state);
  drawWindmill(ctx, state);
  drawRuins(ctx, state);
  drawObservatory(ctx, state);
  drawLighthouse(ctx, state);
  drawHarbor(ctx, state);
  drawOasis(ctx, state);
  drawCave(ctx, state);

  // Vehicles, NPCs and player sorted by y so overlaps look right.
  const actors = [];
  for (const v of Object.values(state.vehicles)) actors.push({ y: v.y, draw: () => drawVehicle(ctx, state, v) });
  for (const n of state.npcs) actors.push({ y: n.y, draw: () => drawNpc(ctx, state, n) });
  if (!state.player.inVehicle) actors.push({ y: state.player.y, draw: () => drawPlayer(ctx, state) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

  drawParticles(ctx, state);
  for (const l of LANDMARKS) drawLabel(ctx, l.x, l.y - labelLift(l.id), `${l.icon} ${l.name}`, l.color);
  ctx.restore();
}

function labelLift(id) {
  return { windmill: 150, lighthouse: 185, observatory: 130, cave: 120, town: 185 }[id] || 105;
}

export function drawLabel(ctx, x, y, text, color = '#333') {
  ctx.font = 'bold 17px "Trebuchet MS", system-ui, sans-serif';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(18,28,42,.78)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15, w, 30, 15); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x - w / 2 + 14, y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 7, y + 1);
}

// --- route / waypoint -------------------------------------------------------
function dashedLine(ctx, x1, y1, x2, y2, color, offset) {
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.setLineDash([16, 14]); ctx.lineDashOffset = -offset;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoute(ctx, state) {
  const p = state.player;
  const obj = objective(state);
  if (state.quest.stage < 7 && Math.hypot(obj.x - p.x, obj.y - p.y) > 60) {
    dashedLine(ctx, p.x, p.y - 6, obj.x, obj.y - 6, 'rgba(255,190,40,.95)', state.t * 46);
    const pulse = 16 + Math.sin(state.t * 4) * 5;
    ctx.strokeStyle = '#ffbe28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(obj.x, obj.y - 6, pulse + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffbe28';
    ctx.save(); ctx.translate(obj.x, obj.y - 58 + Math.sin(state.t * 3) * 6); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-11, -11, 22, 22); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.strokeText('!', obj.x, obj.y - 50 + Math.sin(state.t * 3) * 6);
    ctx.fillText('!', obj.x, obj.y - 50 + Math.sin(state.t * 3) * 6);
  }
  if (state.waypoint) {
    const w = state.waypoint;
    dashedLine(ctx, p.x, p.y - 6, w.x, w.y, 'rgba(80,220,255,.9)', state.t * 46);
    ctx.strokeStyle = '#50dcff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w.x - 14, w.y - 14); ctx.lineTo(w.x + 14, w.y + 14);
    ctx.moveTo(w.x + 14, w.y - 14); ctx.lineTo(w.x - 14, w.y + 14);
    ctx.stroke();
  }
}

// --- pickups & beacons ------------------------------------------------------
function drawCoin(ctx, state, coin) {
  const bob = Math.sin(state.t * 3 + coin.x * 0.05) * 4;
  const squash = Math.abs(Math.cos(state.t * 2.6 + coin.x * 0.03));
  ctx.fillStyle = 'rgba(20,50,20,.25)';
  ctx.beginPath(); ctx.ellipse(coin.x, coin.y + 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(coin.x, coin.y + bob); ctx.scale(0.35 + squash * 0.65, 1);
  ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#c98a04'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c98a04'; ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☀', 0, 1);
  ctx.restore();
}

function drawShard(ctx, state, s) {
  const bob = Math.sin(state.t * 2.4 + s.x) * 6;
  const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 52);
  glow.addColorStop(0, 'rgba(155,246,255,.75)'); glow.addColorStop(1, 'rgba(155,246,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y + bob, 52, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(s.x, s.y + bob); ctx.rotate(Math.sin(state.t * 1.6 + s.x) * 0.18);
  ctx.fillStyle = '#9bf6ff'; ctx.strokeStyle = '#4361ee'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(15, -4); ctx.lineTo(7, 24); ctx.lineTo(-9, 24); ctx.lineTo(-16, -6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(8, -2); ctx.lineTo(-2, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, state, b) {
  const lit = state.quest.beacons.has(b.id);
  ctx.fillStyle = 'rgba(20,50,20,.25)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 22, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d8590';   // stone plinth
  ctx.beginPath(); ctx.moveTo(b.x - 26, b.y + 24); ctx.lineTo(b.x - 16, b.y - 12);
  ctx.lineTo(b.x + 16, b.y - 12); ctx.lineTo(b.x + 26, b.y + 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a4e57';   // iron brazier bowl
  ctx.beginPath(); ctx.moveTo(b.x - 30, b.y - 14); ctx.lineTo(b.x + 30, b.y - 14);
  ctx.lineTo(b.x + 18, b.y + 2); ctx.lineTo(b.x - 18, b.y + 2); ctx.closePath(); ctx.fill();
  if (lit) {
    const flick = Math.sin(state.t * 11 + b.x) * 5;
    const glow = ctx.createRadialGradient(b.x, b.y - 34, 4, b.x, b.y - 34, 95);
    glow.addColorStop(0, 'rgba(255,183,3,.55)'); glow.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(b.x, b.y - 34, 95, 0, Math.PI * 2); ctx.fill();
    for (const [w, h, col] of [[26, 58, '#fb8500'], [17, 44, '#ffb703'], [9, 30, '#ffe8a3']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(b.x - w / 2, b.y - 14);
      ctx.quadraticCurveTo(b.x - w / 2, b.y - 14 - h * 0.6, b.x + flick, b.y - 14 - h);
      ctx.quadraticCurveTo(b.x + w / 2, b.y - 14 - h * 0.6, b.x + w / 2, b.y - 14);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#5b3a29';
    ctx.save(); ctx.translate(b.x, b.y - 16); ctx.rotate(0.5); ctx.fillRect(-20, -4, 40, 8); ctx.restore();
    ctx.save(); ctx.translate(b.x, b.y - 16); ctx.rotate(-0.45); ctx.fillRect(-20, -4, 40, 8); ctx.restore();
    if (state.quest.stage === 5) drawLabel(ctx, b.x, b.y - 78, b.name, '#fb8500');
  }
}

// --- buildings --------------------------------------------------------------
function house(ctx, x, y, w, h, wall, roof) {
  ctx.fillStyle = 'rgba(20,50,20,.25)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + h / 2 + 8, w * 0.58, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = wall; ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x - w / 2, y + h / 2 - 12, w, 12);
  ctx.fillStyle = roof;
  ctx.beginPath(); ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - h * 0.52);
  ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath(); ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - h * 0.52);
  ctx.lineTo(x, y - h / 2 + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(x - 11, y + h / 2 - 38, 22, 38);       // door
  ctx.fillStyle = '#ffe8a3';
  ctx.fillRect(x - w / 2 + 12, y - 8, 18, 18); ctx.fillRect(x + w / 2 - 30, y - 8, 18, 18);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.5;
  ctx.strokeRect(x - w / 2 + 12, y - 8, 18, 18); ctx.strokeRect(x + w / 2 - 30, y - 8, 18, 18);
  ctx.fillStyle = '#9b2226'; ctx.fillRect(x + w / 2 - 24, y - h / 2 - h * 0.34, 14, 26); // chimney
}

function drawTown(ctx, state) {
  house(ctx, 640, 1400, 118, 92, '#fdf0d5', '#e4572e');
  house(ctx, 820, 1380, 112, 88, '#ffe5ec', '#9b2226');
  house(ctx, 600, 1580, 108, 86, '#e0fbfc', '#3d7ea6');
  house(ctx, 850, 1560, 112, 88, '#fefae0', '#bc6c25');
  house(ctx, 720, 1300, 100, 80, '#f1fa8c', '#6a994e');
  // Market stalls with striped awnings.
  for (const [x, y, col] of [[560, 1480, '#ef476f'], [880, 1460, '#06d6a0']]) {
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 42, y, 84, 30);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : col;
      ctx.beginPath(); ctx.moveTo(x - 50 + i * 17, y + 2); ctx.lineTo(x - 42 + i * 17, y - 30);
      ctx.lineTo(x - 25 + i * 17, y - 30); ctx.lineTo(x - 33 + i * 17, y + 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffb703';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - 30 + i * 15, y + 12, 6, 0, Math.PI * 2); ctx.fill(); }
  }
  // Central well.
  const wx = 720, wy = 1480;
  ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.arc(wx, wy, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6d7c8c'; ctx.beginPath(); ctx.arc(wx, wy, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e9bc6'; ctx.beginPath(); ctx.arc(wx, wy, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(wx - 4, wy - 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(wx - 34, wy - 52, 7, 46); ctx.fillRect(wx + 27, wy - 52, 7, 46);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(wx - 46, wy - 50); ctx.lineTo(wx, wy - 82); ctx.lineTo(wx + 46, wy - 50); ctx.closePath(); ctx.fill();
  // Festival bunting between the well and stalls.
  ctx.strokeStyle = 'rgba(90,60,20,.6)'; ctx.lineWidth = 2;
  for (const [tx, ty] of [[560, 1450], [880, 1430]]) {
    ctx.beginPath(); ctx.moveTo(wx, wy - 78);
    ctx.quadraticCurveTo((wx + tx) / 2, (wy + ty) / 2 - 26, tx, ty); ctx.stroke();
    const cols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'];
    for (let i = 1; i < 8; i++) {
      const t = i / 8, bx = (1 - t) * (1 - t) * wx + 2 * (1 - t) * t * ((wx + tx) / 2) + t * t * tx;
      const by = (1 - t) * (1 - t) * (wy - 78) + 2 * (1 - t) * t * ((wy + ty) / 2 - 26) + t * t * ty;
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by); ctx.lineTo(bx, by + 15); ctx.closePath(); ctx.fill();
    }
  }
}

function drawWindmill(ctx, state) {
  const { x, y } = landmark('windmill');
  ctx.fillStyle = 'rgba(20,50,20,.25)';
  ctx.beginPath(); ctx.ellipse(x + 10, y + 62, 58, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf0d5';
  ctx.beginPath(); ctx.moveTo(x - 44, y + 60); ctx.lineTo(x - 26, y - 66); ctx.lineTo(x + 26, y - 66); ctx.lineTo(x + 44, y + 60); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8d5b5';
  ctx.beginPath(); ctx.moveTo(x, y - 66); ctx.lineTo(x + 26, y - 66); ctx.lineTo(x + 44, y + 60); ctx.lineTo(x, y + 60); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9b2226';
  ctx.beginPath(); ctx.moveTo(x - 34, y - 64); ctx.lineTo(x, y - 104); ctx.lineTo(x + 34, y - 64); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(x - 12, y + 18, 24, 42);
  ctx.fillStyle = '#ffe8a3'; ctx.fillRect(x - 9, y - 38, 18, 18);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.5; ctx.strokeRect(x - 9, y - 38, 18, 18);
  // Rotating sails.
  ctx.save(); ctx.translate(x, y - 66); ctx.rotate(state.t * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(-4, -108, 8, 108);
    ctx.fillStyle = 'rgba(255,251,235,.94)';
    ctx.beginPath(); ctx.moveTo(4, -104); ctx.lineTo(34, -92); ctx.lineTo(30, -34); ctx.lineTo(4, -40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#6e4525'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRuins(ctx, state) {
  const { x, y } = landmark('ruins');
  ctx.fillStyle = 'rgba(120,110,140,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 46, 210, 62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8b2c9';
  ctx.beginPath(); ctx.ellipse(x, y + 40, 190, 52, 0, 0, Math.PI * 2); ctx.fill();
  const columns = [[-150, -30, 120], [-90, -52, 160], [-30, -62, 92], [40, -58, 150], [105, -44, 70], [155, -22, 108]];
  for (const [ox, oy, h] of columns) {
    ctx.fillStyle = '#d6d0e4'; ctx.fillRect(x + ox - 15, y + oy - h + 60, 30, h);
    ctx.fillStyle = '#a49ec0'; ctx.fillRect(x + ox + 4, y + oy - h + 60, 11, h);
    ctx.fillStyle = '#e6e1f2'; ctx.fillRect(x + ox - 20, y + oy - h + 48, 40, 14);
    ctx.fillRect(x + ox - 20, y + oy + 52, 40, 12);
    ctx.strokeStyle = 'rgba(90,80,120,.35)'; ctx.lineWidth = 2;
    for (let fy = y + oy - h + 78; fy < y + oy + 48; fy += 22) {
      ctx.beginPath(); ctx.moveTo(x + ox - 15, fy); ctx.lineTo(x + ox + 15, fy); ctx.stroke();
    }
  }
  // Fallen architrave + broken statue head.
  ctx.save(); ctx.translate(x + 20, y + 66); ctx.rotate(0.1);
  ctx.fillStyle = '#c9c3da'; ctx.fillRect(-95, -13, 190, 26); ctx.restore();
  ctx.fillStyle = '#d6d0e4'; ctx.beginPath(); ctx.arc(x - 185, y + 58, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8f89ad';
  ctx.beginPath(); ctx.arc(x - 193, y + 52, 4, 0, Math.PI * 2); ctx.arc(x - 177, y + 52, 4, 0, Math.PI * 2); ctx.fill();
  // Rune circle.
  ctx.strokeStyle = `rgba(155,246,255,${0.5 + Math.sin(state.t * 2.2) * 0.3})`; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(x, y + 40, 96, 30, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawObservatory(ctx, state) {
  const { x, y } = landmark('observatory');
  ctx.fillStyle = 'rgba(20,40,60,.25)';
  ctx.beginPath(); ctx.ellipse(x + 10, y + 66, 78, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9eef7'; ctx.fillRect(x - 58, y - 30, 116, 94);
  ctx.fillStyle = '#cfdaf0'; ctx.fillRect(x + 18, y - 30, 40, 94);
  ctx.fillStyle = '#4f7ddf';
  ctx.beginPath(); ctx.arc(x, y - 30, 62, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.arc(x - 18, y - 48, 34, Math.PI, Math.PI * 1.6); ctx.lineTo(x - 18, y - 48); ctx.fill();
  // Telescope poking through the dome slit.
  ctx.save(); ctx.translate(x + 8, y - 74); ctx.rotate(-0.62);
  ctx.fillStyle = '#c9973f'; ctx.fillRect(0, -11, 86, 22);
  ctx.fillStyle = '#8a6420'; ctx.fillRect(72, -14, 16, 28);
  ctx.fillStyle = '#9bf6ff'; ctx.beginPath(); ctx.arc(88, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#31456e'; ctx.fillRect(x - 13, y + 22, 26, 42);
  ctx.fillStyle = '#ffe8a3';
  ctx.fillRect(x - 44, y + 2, 18, 18); ctx.fillRect(x + 28, y + 2, 18, 18);
  // Star banner.
  ctx.fillStyle = '#31456e'; ctx.fillRect(x - 78, y - 96, 5, 70);
  ctx.fillStyle = '#4f7ddf';
  ctx.beginPath(); ctx.moveTo(x - 73, y - 96); ctx.lineTo(x - 34, y - 86); ctx.lineTo(x - 73, y - 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★', x - 60, y - 82);
}

function drawLighthouse(ctx, state) {
  const { x, y } = landmark('lighthouse');
  const lit = state.quest.stage >= 3;
  const dark = 1 - daylight(state);
  if (lit || dark > 0.35) {
    const a = state.t * 0.7;
    const grad = ctx.createRadialGradient(x, y - 148, 6, x, y - 148, 330);
    grad.addColorStop(0, `rgba(255,240,170,${0.4 + dark * 0.35})`); grad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(x, y - 148);
    ctx.arc(x, y - 148, 330, a - 0.16, a + 0.16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 148);
    ctx.arc(x, y - 148, 330, a + Math.PI - 0.16, a + Math.PI + 0.16); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(20,50,20,.25)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 58, 52, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Striped tapered tower.
  for (let i = 0; i < 5; i++) {
    const yTop = y + 56 - (i + 1) * 38, yBot = y + 56 - i * 38;
    const wTop = 34 - (i + 1) * 3.4, wBot = 34 - i * 3.4;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e23e57';
    ctx.beginPath(); ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yTop);
    ctx.lineTo(x + wTop, yTop); ctx.lineTo(x + wBot, yBot); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#31456e'; ctx.fillRect(x - 26, y - 150, 52, 16);          // gallery
  ctx.fillStyle = lit ? '#ffe66d' : '#9fb3c8'; ctx.fillRect(x - 15, y - 176, 30, 27); // lamp
  ctx.strokeStyle = '#31456e'; ctx.lineWidth = 3; ctx.strokeRect(x - 15, y - 176, 30, 27);
  ctx.fillStyle = '#e23e57';
  ctx.beginPath(); ctx.moveTo(x - 24, y - 176); ctx.lineTo(x, y - 206); ctx.lineTo(x + 24, y - 176); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(x - 10, y + 18, 20, 38);
  house(ctx, x + 92, y + 26, 84, 64, '#ffffff', '#31456e');
}

function drawHarbor(ctx, state) {
  const { x, y } = landmark('harbor');
  house(ctx, x - 120, y - 30, 104, 80, '#e0fbfc', '#1b9aaa');
  house(ctx, x + 130, y - 56, 92, 72, '#fdf0d5', '#e4572e');
  // Pier reaching into the sea.
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 26, y + 30, 52, 190);
  ctx.fillStyle = '#a06a3c';
  for (let py = y + 36; py < y + 214; py += 20) ctx.fillRect(x - 22, py, 44, 13);
  ctx.fillStyle = '#6e4525';
  for (let py = y + 44; py < y + 220; py += 44) { ctx.fillRect(x - 34, py, 9, 26); ctx.fillRect(x + 25, py, 9, 26); }
  // Crates & barrels.
  for (const [cx, cy] of [[x - 70, y + 34], [x - 38, y + 44], [x + 62, y + 30]]) {
    ctx.fillStyle = '#b07d45'; ctx.fillRect(cx - 17, cy - 17, 34, 34);
    ctx.strokeStyle = '#7a5227'; ctx.lineWidth = 3; ctx.strokeRect(cx - 17, cy - 17, 34, 34);
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 17); ctx.lineTo(cx + 17, cy + 17);
    ctx.moveTo(cx + 17, cy - 17); ctx.lineTo(cx - 17, cy + 17); ctx.stroke();
  }
  for (const [bx, by] of [[x + 96, y + 48], [x + 122, y + 40]]) {
    ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.ellipse(bx, by, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(bx, by - 6, 15, 6, 0, 0, Math.PI); ctx.stroke();
  }
  // Moored rowboats bobbing.
  for (const [bx, by, col] of [[x - 110, y + 150, '#e4572e'], [x + 120, y + 180, '#2a9d8f']]) {
    const bob = Math.sin(state.t * 1.8 + bx) * 3;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(bx - 42, by + bob); ctx.lineTo(bx + 42, by + bob);
    ctx.lineTo(bx + 26, by + 20 + bob); ctx.lineTo(bx - 26, by + 20 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4e3c1'; ctx.fillRect(bx - 30, by + 4 + bob, 60, 7);
  }
}

function drawOasis(ctx, state) {
  const { x, y } = landmark('oasis');
  // Spring pool.
  ctx.fillStyle = '#35a8d4';
  ctx.beginPath(); ctx.ellipse(x + 30, y + 96, 96, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(x - 6, y + 84, 34, 11, -0.3, 0, Math.PI * 2); ctx.fill();
  // Tents.
  for (const [tx, ty, col] of [[x - 110, y - 40, '#e4572e'], [x + 20, y - 76, '#7b2cbf'], [x + 130, y - 30, '#1b9aaa'], [x - 60, y + 40, '#f2a541']]) {
    ctx.fillStyle = 'rgba(90,60,20,.25)';
    ctx.beginPath(); ctx.ellipse(tx + 6, ty + 42, 56, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(tx - 54, ty + 42); ctx.lineTo(tx, ty - 48); ctx.lineTo(tx + 54, ty + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.moveTo(tx - 54, ty + 42); ctx.lineTo(tx, ty - 48); ctx.lineTo(tx, ty + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3b2314';
    ctx.beginPath(); ctx.moveTo(tx - 15, ty + 42); ctx.lineTo(tx, ty - 6); ctx.lineTo(tx + 15, ty + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(tx, ty - 52, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Rugs & spice sacks.
  for (const [rx, ry, col] of [[x - 130, y + 60, '#9b2226'], [x + 150, y + 66, '#31456e']]) {
    ctx.fillStyle = col; ctx.fillRect(rx - 44, ry - 16, 88, 32);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.strokeRect(rx - 36, ry - 9, 72, 18);
  }
}

function drawCave(ctx, state) {
  const { x, y } = landmark('cave');
  ctx.fillStyle = '#6d7c8c';
  ctx.beginPath(); ctx.moveTo(x - 130, y + 70); ctx.lineTo(x - 70, y - 78); ctx.lineTo(x + 10, y - 108);
  ctx.lineTo(x + 96, y - 60); ctx.lineTo(x + 132, y + 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8796a8';
  ctx.beginPath(); ctx.moveTo(x - 70, y - 78); ctx.lineTo(x + 10, y - 108); ctx.lineTo(x + 30, y + 70);
  ctx.lineTo(x - 60, y + 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16222e';
  ctx.beginPath(); ctx.moveTo(x - 42, y + 70); ctx.quadraticCurveTo(x - 46, y - 34, x, y - 44);
  ctx.quadraticCurveTo(x + 46, y - 34, x + 42, y + 70); ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(x, y + 16, 4, x, y + 16, 66);
  glow.addColorStop(0, 'rgba(55,200,217,.8)'); glow.addColorStop(1, 'rgba(55,200,217,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + 16, 66, 0, Math.PI * 2); ctx.fill();
  for (const [ox, h] of [[-26, 44], [0, 62], [24, 38]]) {
    ctx.fillStyle = '#7fe7f2';
    ctx.beginPath(); ctx.moveTo(x + ox - 10, y + 68); ctx.lineTo(x + ox, y + 68 - h); ctx.lineTo(x + ox + 10, y + 68); ctx.closePath(); ctx.fill();
  }
}

// --- people -----------------------------------------------------------------
export function drawPerson(ctx, x, y, opts) {
  const { color, hair, dir = 1, walkPhase = 0, moving = false, scale = 1, scarf = null, hat = null } = opts;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale * dir, scale);
  ctx.fillStyle = 'rgba(20,50,20,.28)';
  ctx.beginPath(); ctx.ellipse(0, 24, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
  const swing = moving ? Math.sin(walkPhase) * 9 : 0;
  const bob = moving ? Math.abs(Math.cos(walkPhase)) * 3 : Math.sin(walkPhase) * 1.2;
  // Legs & boots.
  ctx.fillStyle = '#4a3728';
  ctx.fillRect(-10 + swing * 0.7, 8 - bob, 8, 15);
  ctx.fillRect(3 - swing * 0.7, 8 - bob, 8, 15);
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(-12 + swing * 0.7, 20 - bob, 12, 6);
  ctx.fillRect(2 - swing * 0.7, 20 - bob, 12, 6);
  // Cloak / tunic body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-15, 12 - bob); ctx.quadraticCurveTo(-17, -16 - bob, 0, -19 - bob);
  ctx.quadraticCurveTo(17, -16 - bob, 15, 12 - bob);
  ctx.quadraticCurveTo(0, 18 - bob, -15, 12 - bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.beginPath(); ctx.moveTo(4, -18 - bob); ctx.quadraticCurveTo(17, -14 - bob, 15, 12 - bob);
  ctx.quadraticCurveTo(8, 15 - bob, 4, 12 - bob); ctx.closePath(); ctx.fill();
  // Belt.
  ctx.fillStyle = '#6e4525'; ctx.fillRect(-14, 2 - bob, 28, 6);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-4, 2 - bob, 8, 6);
  // Arms swing opposite the legs.
  ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -12 - bob); ctx.lineTo(-19, 4 - bob - swing * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -12 - bob); ctx.lineTo(19, 4 - bob + swing * 0.8); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(-19, 6 - bob - swing * 0.8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(19, 6 - bob + swing * 0.8, 5, 0, Math.PI * 2); ctx.fill();
  // Head, hair, face.
  ctx.fillStyle = '#f7cf9f';
  ctx.beginPath(); ctx.arc(0, -30 - bob, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(0, -34 - bob, 13.5, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
  ctx.fillRect(-13.5, -36 - bob, 5, 15); ctx.fillRect(8.5, -36 - bob, 5, 15);
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(-4.5, -29 - bob, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.5, -29 - bob, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b5651d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -24.5 - bob, 4.5, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = 'rgba(244,140,140,.55)';
  ctx.beginPath(); ctx.arc(-8.5, -24 - bob, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8.5, -24 - bob, 3.4, 0, Math.PI * 2); ctx.fill();
  if (scarf) {
    ctx.fillStyle = scarf; ctx.fillRect(-11, -20 - bob, 22, 7);
    const flutter = Math.sin(walkPhase * 1.4) * 4;
    ctx.beginPath(); ctx.moveTo(-11, -16 - bob); ctx.lineTo(-26, -8 - bob + flutter);
    ctx.lineTo(-20, 2 - bob + flutter); ctx.lineTo(-9, -8 - bob); ctx.closePath(); ctx.fill();
  }
  if (hat) {
    ctx.fillStyle = hat;
    ctx.beginPath(); ctx.ellipse(0, -40 - bob, 19, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -40 - bob, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawNpc(ctx, state, npc) {
  const bobPhase = state.t * 2 + npc.x * 0.1;
  drawPerson(ctx, npc.x, npc.y, {
    color: npc.color, hair: npc.hair, dir: npc.dir || 1,
    walkPhase: npc.wander ? state.t * 7 + npc.x : bobPhase,
    moving: !!npc.wander, hat: npc.id === 'finn' ? '#31456e' : npc.id === 'sef' ? '#ffffff' : null,
    scarf: npc.id === 'lyra' ? '#ffd166' : null,
  });
  drawLabel(ctx, npc.x, npc.y - 66, npc.name, npc.color);
  if (questNpcId(state) === npc.id) {
    const y = npc.y - 108 + Math.sin(state.t * 3.4) * 6;
    ctx.fillStyle = '#ffbe28'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(npc.x, y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5b3a00'; ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', npc.x, y + 1);
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  drawPerson(ctx, p.x, p.y, {
    color: '#0e7c86', hair: '#4a2c14', dir: p.dir,
    walkPhase: p.walkPhase, moving: p.moving, scarf: '#ff7b33',
  });
  // Parcel / star chart carried on the back during delivery stages.
  if (state.quest.stage === 1) {
    ctx.fillStyle = '#c98f4e'; ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.5;
    ctx.fillRect(p.x - 26, p.y - 26, 22, 20); ctx.strokeRect(p.x - 26, p.y - 26, 22, 20);
    ctx.beginPath(); ctx.moveTo(p.x - 26, p.y - 16); ctx.lineTo(p.x - 4, p.y - 16); ctx.stroke();
  } else if (state.quest.stage === 4) {
    ctx.save(); ctx.translate(p.x - 18, p.y - 20); ctx.rotate(0.5);
    ctx.fillStyle = '#fdf6d8'; ctx.fillRect(-5, -18, 10, 36);
    ctx.fillStyle = '#4f7ddf'; ctx.fillRect(-5, -18, 10, 6); ctx.fillRect(-5, 12, 10, 6);
    ctx.restore();
  }
  drawLabel(ctx, p.x, p.y - 68, 'You', '#ff7b33');
}

// --- vehicles ---------------------------------------------------------------
function drawVehicle(ctx, state, v) {
  if (v.kind === 'cart') drawCart(ctx, state, v);
  else drawBoat(ctx, state, v);
  if (state.player.inVehicle === v.kind) {
    drawLabel(ctx, v.x, v.y - 92, v.kind === 'cart' ? 'You · Horse Cart' : 'You · Sailboat', '#ff7b33');
  } else {
    drawLabel(ctx, v.x, v.y - 104, v.kind === 'cart' ? 'Horse Cart (F)' : 'Sailboat (F)', '#6a994e');
  }
}

function drawCart(ctx, state, v) {
  const driving = state.player.inVehicle === 'cart';
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
  ctx.fillStyle = 'rgba(20,50,20,.28)';
  ctx.beginPath(); ctx.ellipse(6, 30, 86, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Horse (Biscuit) out front.
  const trot = Math.abs(v.speed) > 20 ? Math.sin(state.t * 10) * 7 : 0;
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const [lx, ph] of [[52, 0], [66, Math.PI], [92, Math.PI], [104, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx + Math.sin(state.t * 10 + ph) * (Math.abs(v.speed) > 20 ? 9 : 0), 34); ctx.stroke();
  }
  ctx.fillStyle = '#9c6642';
  ctx.beginPath(); ctx.ellipse(78, 0, 40, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5836';
  ctx.beginPath(); ctx.ellipse(112, -12, 20, 12, -0.5, 0, Math.PI * 2); ctx.fill();  // neck+head
  ctx.fillStyle = '#5b3a29';
  ctx.beginPath(); ctx.moveTo(38, -6); ctx.quadraticCurveTo(22, 8, 30, 30); ctx.quadraticCurveTo(40, 12, 44, 2); ctx.closePath(); ctx.fill(); // tail
  ctx.beginPath(); ctx.moveTo(96, -22); ctx.quadraticCurveTo(112, -30, 124, -20); ctx.lineTo(112, -12); ctx.closePath(); ctx.fill(); // mane
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(118, -16, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4572e'; ctx.fillRect(58, -18, 34, 12);                            // saddle blanket
  // Shafts to the cart.
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(44, -12); ctx.lineTo(6, -18); ctx.moveTo(44, 12); ctx.lineTo(6, 18); ctx.stroke();
  // Cart bed, side boards, crates, lantern.
  ctx.fillStyle = '#a06a3c'; ctx.fillRect(-58, -28, 68, 56);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-58, -28, 68, 9); ctx.fillRect(-58, 19, 68, 9);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 3; ctx.strokeRect(-58, -28, 68, 56);
  ctx.fillStyle = '#c98f4e'; ctx.fillRect(-52, -20, 26, 24); ctx.fillRect(-50, 4, 22, 18);
  ctx.strokeStyle = '#8a5a33'; ctx.strokeRect(-52, -20, 26, 24); ctx.strokeRect(-50, 4, 22, 18);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-38, -8, 7, 0, Math.PI * 2); ctx.fill();
  // Wheels with spokes.
  for (const wy of [-34, 34]) {
    ctx.save(); ctx.translate(-24, wy); ctx.rotate(v.wheel);
    ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 16, -Math.sin(a) * 16);
      ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (driving) {
    drawPerson(ctx, v.x + Math.cos(v.angle) * -2, v.y + Math.sin(v.angle) * -2 - 16, {
      color: '#0e7c86', hair: '#4a2c14', dir: Math.cos(v.angle) >= 0 ? 1 : -1,
      walkPhase: state.t * 2, moving: false, scarf: '#ff7b33', scale: 0.92,
    });
  }
}

function drawBoat(ctx, state, v) {
  const sailing = state.player.inVehicle === 'boat';
  const bob = Math.sin(state.t * 1.7 + v.x * 0.01) * 3;
  ctx.save(); ctx.translate(v.x, v.y + bob); ctx.rotate(v.angle);
  ctx.fillStyle = 'rgba(10,60,90,.3)';
  ctx.beginPath(); ctx.ellipse(4, 16, 78, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.moveTo(-64, -20); ctx.lineTo(58, -20); ctx.quadraticCurveTo(86, 0, 58, 20);
  ctx.lineTo(-64, 20); ctx.quadraticCurveTo(-78, 0, -64, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a06a3c';
  ctx.beginPath(); ctx.moveTo(-58, -14); ctx.lineTo(54, -14); ctx.quadraticCurveTo(76, 0, 54, 14);
  ctx.lineTo(-58, 14); ctx.quadraticCurveTo(-68, 0, -58, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e'; ctx.fillRect(-64, -22, 128, 6); ctx.fillRect(-64, 16, 128, 6);
  // Mast + sail.
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -104); ctx.stroke();
  const billow = 16 + Math.sin(state.t * 2.2) * 5;
  ctx.fillStyle = '#fff8e7';
  ctx.beginPath(); ctx.moveTo(6, -100); ctx.quadraticCurveTo(6 + billow + 30, -56, 6, -12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.moveTo(2, -104); ctx.lineTo(34, -96); ctx.lineTo(2, -86); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-52, -8, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (sailing) {
    drawPerson(ctx, v.x - Math.cos(v.angle) * 30, v.y - Math.sin(v.angle) * 30 - 14 + bob, {
      color: '#0e7c86', hair: '#4a2c14', dir: Math.cos(v.angle) >= 0 ? 1 : -1,
      walkPhase: state.t * 2, moving: false, scarf: '#ff7b33', scale: 0.92,
    });
  }
}

// --- day / night tint (screen space) ----------------------------------------
export function drawDayTint(ctx, state, W, H) {
  const light = daylight(state);
  const dark = 1 - light;
  if (dark > 0.03) {
    // Warm dusk wash, then deep blue night.
    const dusk = Math.max(0, 1 - Math.abs(light - 0.45) * 2.4);
    if (dusk > 0.05) {
      ctx.fillStyle = `rgba(255,140,60,${dusk * 0.16})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = `rgba(16,24,64,${dark * 0.42})`;
    ctx.fillRect(0, 0, W, H);
    if (dark > 0.45) {
      ctx.fillStyle = `rgba(255,255,255,${(dark - 0.45) * 1.4})`;
      for (let i = 0; i < 110; i++) {
        const sx = (i * 173) % W, sy = (i * 97) % (H * 0.55);
        const tw = 1 + ((i * 7) % 3) * 0.7;
        ctx.fillRect(sx, sy, tw, tw);
      }
      // Moon.
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath(); ctx.arc(W - 150, 84, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(16,24,64,.9)';
      ctx.beginPath(); ctx.arc(W - 138, 76, 22, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Soft vignette for a storybook frame.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,18,30,.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
