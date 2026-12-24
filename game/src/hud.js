// hud.js — screen-space interface: quest tracker, minimap, full map,
// stamina/coins/clock, dialogue box, title, pause and win overlays.

import { WORLD, LANDMARKS } from './world-data.js';
import { objective, QUEST_TITLE, TOTAL_STAGES } from './quests.js';
import { daylight } from './render.js';
import { isMuted } from './audio.js';

const FONT = '"Trebuchet MS", system-ui, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(16,26,40,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function formatClock(dayT) {
  const mins = Math.floor(dayT * 24 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  const phase = dayT < 0.22 || dayT > 0.82 ? 'Night' : dayT < 0.32 ? 'Dawn'
    : dayT < 0.68 ? 'Daytime' : 'Dusk';
  return { time: `${hh}:${mm}`, phase };
}

function questTracker(ctx, state) {
  const obj = objective(state);
  const p = state.player;
  const dist = Math.round(Math.hypot(obj.x - p.x, obj.y - p.y) / 10);
  panel(ctx, 18, 16, 392, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`◆ ${QUEST_TITLE.toUpperCase()}`, 36, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold 19px ${FONT}`;
  wrapText(ctx, obj.text, 36, 70, 358, 23);
  ctx.fillStyle = '#a8dadc'; ctx.font = `15px ${FONT}`;
  ctx.fillText(state.quest.stage >= 7 ? 'Free roam — press M for the map'
    : `➤ ${obj.label} · ${dist} m away · follow the gold route`, 36, 122);
  // Stage pips.
  for (let i = 0; i < TOTAL_STAGES; i++) {
    ctx.fillStyle = i < state.quest.stage ? '#06d6a0' : i === state.quest.stage ? '#ffd166' : 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(348 + i * 0 + (i - TOTAL_STAGES + 1) * 16 + 44, 36, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function statusBar(ctx, state, H) {
  const p = state.player;
  panel(ctx, 18, H - 92, 330, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(`☀ ${p.coins}/${state.coins.length} sun coins`, 36, H - 58);
  const clock = formatClock(state.dayT);
  ctx.fillStyle = '#ffffff'; ctx.font = `16px ${FONT}`;
  const icon = daylight(state) > 0.5 ? '☀' : daylight(state) > 0.22 ? '◐' : '☾';
  ctx.fillText(`${icon} ${clock.time} · ${clock.phase}`, 196, H - 58);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath(); ctx.roundRect(36, H - 44, 294, 13, 7); ctx.fill();
  const grad = ctx.createLinearGradient(36, 0, 330, 0);
  grad.addColorStop(0, '#06d6a0'); grad.addColorStop(1, '#8ac926');
  ctx.fillStyle = p.stamina < 0.22 ? '#ef476f' : grad;
  if (p.stamina > 0.01) {
    ctx.beginPath(); ctx.roundRect(36, H - 44, 294 * p.stamina, 13, 7); ctx.fill();
  }
  ctx.fillStyle = '#dceef5'; ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(p.inVehicle ? (p.inVehicle === 'cart' ? 'DRIVING CART' : 'SAILING') : 'STAMINA (SHIFT = SPRINT)', 40, H - 34);
}

function drawMapContents(ctx, state, terrain, x, y, w, h, detailed) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.drawImage(terrain, x, y, w, h);
  // Route to objective + waypoint.
  const p = state.player, obj = objective(state);
  ctx.strokeStyle = 'rgba(255,190,40,.95)'; ctx.lineWidth = detailed ? 4 : 3;
  ctx.setLineDash([10, 8]); ctx.lineDashOffset = -state.t * 30;
  if (state.quest.stage < 7) {
    ctx.beginPath(); ctx.moveTo(x + p.x * sx, y + p.y * sy);
    ctx.lineTo(x + obj.x * sx, y + obj.y * sy); ctx.stroke();
  }
  if (state.waypoint) {
    ctx.strokeStyle = 'rgba(80,220,255,.95)';
    ctx.beginPath(); ctx.moveTo(x + p.x * sx, y + p.y * sy);
    ctx.lineTo(x + state.waypoint.x * sx, y + state.waypoint.y * sy); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Landmarks.
  ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    const lx = x + l.x * sx, ly = y + l.y * sy;
    ctx.fillStyle = l.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lx, ly, detailed ? 9 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (detailed) {
      ctx.font = `bold 16px ${FONT}`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,20,35,.85)';
      ctx.strokeText(`${l.icon} ${l.name}`, lx, ly - 16);
      ctx.fillStyle = '#fff'; ctx.fillText(`${l.icon} ${l.name}`, lx, ly - 16);
    }
  }
  // Quest marker.
  if (state.quest.stage < 7) {
    const qx = x + obj.x * sx, qy = y + obj.y * sy;
    const pulse = (detailed ? 15 : 10) + Math.sin(state.t * 4) * 3;
    ctx.strokeStyle = '#ffbe28'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(qx, qy, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffbe28'; ctx.font = `bold ${detailed ? 22 : 15}px ${FONT}`;
    ctx.fillText('!', qx, qy - pulse - 4);
  }
  // Player arrow.
  const px = x + p.x * sx, py = y + p.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(p.angle);
  ctx.fillStyle = '#ff7b33'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,.8)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}

function minimap(ctx, state, terrain, W) {
  const w = 252, h = 168, x = W - w - 18, y = 16;
  panel(ctx, x - 8, y - 8, w + 16, h + 42, 0.78);
  drawMapContents(ctx, state, terrain, x, y, w, h, false);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 14px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('◆ EMBERFALL VALE', x + 2, y + h + 26);
  ctx.fillStyle = '#a8dadc'; ctx.font = `13px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('M = map', x + w - 2, y + h + 26);
}

export function drawFullMap(ctx, state, terrain, W, H) {
  ctx.fillStyle = 'rgba(8,14,24,.72)'; ctx.fillRect(0, 0, W, H);
  const w = 1010, h = 578, x = (W - w) / 2, y = 36;
  panel(ctx, x - 14, y - 14, w + 28, h + 96, 0.94);
  drawMapContents(ctx, state, terrain, x, y, w, h, true);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('◆ Map of Emberfall Vale', x + 4, y + h + 40);
  ctx.fillStyle = '#ffffff'; ctx.font = `16px ${FONT}`;
  const obj = objective(state);
  ctx.fillText(`Quest: ${obj.text}`, x + 330, y + h + 40);
  ctx.fillStyle = '#a8dadc'; ctx.font = `14px ${FONT}`;
  ctx.fillText('Click anywhere to set a waypoint · M / Esc to close · gold dashed line = quest route', x + 4, y + h + 66);
}

function dialogueBox(ctx, state, W, H) {
  const d = state.dialogue;
  const w = 880, h = 138, x = (W - w) / 2, y = H - h - 26;
  panel(ctx, x, y, w, h, 0.92);
  // Portrait medallion.
  ctx.fillStyle = d.color;
  ctx.beginPath(); ctx.arc(x + 66, y + 66, 44, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#f7cf9f';
  ctx.beginPath(); ctx.arc(x + 66, y + 58, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40,26,16,.85)';
  ctx.beginPath(); ctx.arc(x + 66, y + 48, 24, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(x + 57, y + 60, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 75, y + 60, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b5651d'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x + 66, y + 68, 8, 0.3, Math.PI - 0.3); ctx.stroke();
  // Name + line.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(d.name, x + 132, y + 40);
  const nameW = ctx.measureText(d.name).width;
  ctx.fillStyle = '#a8dadc'; ctx.font = `italic 15px ${FONT}`;
  ctx.fillText(`— ${d.role}`, x + 132 + nameW + 14, y + 40);
  ctx.fillStyle = '#ffffff'; ctx.font = `20px ${FONT}`;
  wrapText(ctx, d.lines[d.idx], x + 132, y + 74, w - 170, 27);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'right';
  const last = d.idx >= d.lines.length - 1;
  ctx.fillText(last ? 'E ▸ close' : `E ▸ next (${d.idx + 1}/${d.lines.length})`, x + w - 22, y + h - 18);
}

export function drawHUD(ctx, state, terrain, W, H, prompt) {
  if (state.mapOpen) { drawFullMap(ctx, state, terrain, W, H); return; }
  questTracker(ctx, state);
  minimap(ctx, state, terrain, W);
  statusBar(ctx, state, H);

  // Controls reminder, bottom-right.
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`WASD move · E talk · F cart/boat · M map · wheel zoom · P pause · N sound ${isMuted() ? 'off' : 'on'}`,
               W - 20, H - 18);

  // Context prompt, bottom-centre.
  if (prompt && !state.dialogue && state.mode === 'play') {
    ctx.font = `bold 18px ${FONT}`;
    const w = ctx.measureText(prompt).width + 44;
    panel(ctx, (W - w) / 2, H - 128, w, 44, 0.88);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(prompt, W / 2, H - 99);
  }

  // Toast.
  if (state.toast && state.t < state.toast.until) {
    const remain = state.toast.until - state.t;
    ctx.globalAlpha = Math.min(1, remain / 0.5);
    ctx.font = `bold 19px ${FONT}`;
    const w = ctx.measureText(state.toast.text).width + 52;
    panel(ctx, (W - w) / 2, 150, w, 48, 0.9);
    ctx.fillStyle = '#ffe8a3'; ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, W / 2, 181);
    ctx.globalAlpha = 1;
  }

  if (state.dialogue) dialogueBox(ctx, state, W, H);
}

// --- overlays ---------------------------------------------------------------
export function drawTitle(ctx, state, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 560, 0);
  grad.addColorStop(0, 'rgba(10,20,36,.92)');
  grad.addColorStop(0.78, 'rgba(10,20,36,.82)');
  grad.addColorStop(1, 'rgba(10,20,36,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 640, H);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('✦ AN OPEN-WORLD ERRAND ✦', 52, 86);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold 64px Georgia, serif`;
  ctx.fillText('Emberfall', 48, 152);
  ctx.fillText('Vale', 48, 218);
  ctx.fillStyle = '#a8dadc'; ctx.font = `italic 20px Georgia, serif`;
  ctx.fillText('One wanderer. One dark lighthouse.', 52, 256);
  ctx.fillText('A whole vale to cross.', 52, 284);

  ctx.fillStyle = '#ffffff'; ctx.font = `17px ${FONT}`;
  const lines = [
    '➤  Explore towns, ruins, desert & sea — on foot,',
    '      by horse cart, or under sail',
    '◆  Follow the Lantern Errand quest chain',
    '☀  Gather sun coins · light the beacons',
    '',
    'WASD / arrows — move        Shift — sprint',
    'E — talk & interact           F — cart / boat',
    'M — map     Mouse click — set waypoint',
    'Wheel — zoom     P — pause     N — sound',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 52, 336 + i * 27));

  const pulse = 0.75 + Math.sin(state.t * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.roundRect(52, H - 104, 330, 54, 27); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#5b3a00'; ctx.font = `bold 22px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('▶  Click or press Enter', 217, H - 69);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(8,14,24,.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, H / 2 - 130, 460, 260, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 40px Georgia, serif`;
  ctx.fillText('Paused', W / 2, H / 2 - 52);
  ctx.fillStyle = '#ffffff'; ctx.font = `18px ${FONT}`;
  const lines = ['WASD move · Shift sprint · E talk', 'F cart / boat · M map · click waypoint',
                 'Wheel zoom · N sound on/off', '', 'Press P or Esc to keep wandering'];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 8 + i * 30));
}

export function drawWin(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(8,14,24,.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 320, H / 2 - 190, 640, 380, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('✦ THE VALE IS LIT ✦', W / 2, H / 2 - 118);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold 52px Georgia, serif`;
  ctx.fillText('Errand Complete!', W / 2, H / 2 - 58);
  ctx.font = `19px ${FONT}`; ctx.fillStyle = '#dceef5';
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  const lines = [
    'Gullcry Lighthouse shines, all three beacons burn,',
    'and the festival can begin — thanks to you.',
    '',
    `☀ Sun coins: ${state.player.coins}/${state.coins.length}      Time: ${mins}:${String(secs).padStart(2, '0')}`,
    '',
    'Press Enter to keep exploring the vale freely.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 8 + i * 32));
}
