// The chart-room interface: resource figures, objective, minimap, discovery
// log, prompts, and the title / pause / win / lose screens.
import { ANCHOR, PALETTE, TUNING, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';
import { objectiveText, surveyCandidate } from './simulation.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, label, value, max, color) {
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(x + 62, y - 6, w, 12, 6); ctx.fill();
  const frac = clamp(value / max, 0, 1);
  ctx.fillStyle = frac < 0.24 ? PALETTE.coral : color;
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x + 62, y - 6, Math.max(10, w * frac), 12, 6); ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(value)), x + 70 + w, y + 4);
}

export function drawHud(ctx, state) {
  const ship = state.ship;
  // Resources, top-left: three bars, then the figures that score the run.
  panel(ctx, 16, 14, 322, 146);
  bar(ctx, 30, 40, 168, 'FUEL', ship.fuel, ship.maxFuel, PALETTE.teal);
  bar(ctx, 30, 66, 168, 'HULL', ship.hull, ship.maxHull, '#9fe870');
  bar(ctx, 30, 92, 168, 'LANTERN', ship.charge, ship.maxCharge, PALETTE.amber);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.moveTo(30, 112); ctx.lineTo(324, 112); ctx.stroke();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(`DATA ${state.data}`, 30, 138);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`CHARTED ${state.charted}/${TUNING.sitesToChart}`, 128, 138);
  const mins = Math.max(0, Math.floor(state.clock / 60));
  const secs = Math.max(0, Math.floor(state.clock % 60));
  ctx.fillStyle = state.clock < 60 ? PALETTE.coral : PALETTE.dim;
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, 268, 138);

  // Objective pill, top-center.
  const objective = objectiveText(state);
  ctx.font = '800 17px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width + 44;
  panel(ctx, VIEW.width / 2 - ow / 2, 14, ow, 38);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(objective, VIEW.width / 2, 39);
  ctx.textAlign = 'left';

  drawMinimap(ctx, state);
  drawLog(ctx, state);
  drawPrompt(ctx, state);

  // Controls, bottom-left.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(234, 246, 242, 0.66)';
  ctx.fillText('WASD / hold mouse — thrust    Shift — boost    Space — echo scan    Hold E — survey    P — pause', 18, VIEW.height - 16);

  if (state.toast && state.time < state.toast.until) {
    ctx.font = '700 17px system-ui, sans-serif';
    const tw = ctx.measureText(state.toast.text).width + 40;
    panel(ctx, VIEW.width / 2 - tw / 2, VIEW.height - 78, tw, 40);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, VIEW.width / 2, VIEW.height - 52);
    ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, state) {
  const w = 252; const h = 172; const x = VIEW.width - w - 16; const y = 14;
  panel(ctx, x, y, w, h);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('CHART OF THE HOLLOW REACH', x + 14, y + 22);
  const mx = x + 14; const my = y + 32; const mw = w - 28; const mh = h - 46;
  ctx.fillStyle = 'rgba(10, 34, 46, 0.9)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.fill();
  const px = (wx) => mx + (wx / WORLD.width) * mw;
  const py = (wy) => my + (wy / WORLD.height) * mh;
  for (const storm of state.storms) {
    ctx.fillStyle = 'rgba(183, 156, 255, 0.30)';
    ctx.beginPath();
    ctx.ellipse(px(storm.x), py(storm.y), (storm.rx / WORLD.width) * mw, (storm.ry / WORLD.height) * mh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of state.sites) {
    if (site.charted) {
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath(); ctx.arc(px(site.x), py(site.y), 4.4, 0, Math.PI * 2); ctx.fill();
    } else if (site.known) {
      ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(px(site.x), py(site.y), 4.4, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(159, 196, 189, 0.5)';
      ctx.beginPath(); ctx.arc(px(site.x), py(site.y), 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px(ANCHOR.x), py(ANCHOR.y), 6, 0, Math.PI * 2); ctx.stroke();
  // The skiff, as a heading tick.
  const sx = px(state.ship.x); const sy = py(state.ship.y);
  ctx.save();
  ctx.translate(sx, sy); ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawLog(ctx, state) {
  const w = 392; const x = VIEW.width - w - 16; const y = 198;
  const lines = state.log.slice(-6);
  const h = 44 + lines.length * 21;
  panel(ctx, x, y, w, h);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('DISCOVERY LOG', x + 14, y + 22);
  ctx.font = '600 13.5px system-ui, sans-serif';
  lines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'warn' ? PALETTE.coral
      : entry.kind === 'echo' ? PALETTE.teal
        : entry.kind === 'info' ? PALETTE.dim : PALETTE.ink;
    const text = entry.text.length > 55 ? `${entry.text.slice(0, 54)}…` : entry.text;
    ctx.fillText(`· ${text}`, x + 14, y + 46 + i * 21);
  });
}

function drawPrompt(ctx, state) {
  if (state.mode !== 'play') return;
  const site = surveyCandidate(state);
  let text = null;
  if (state.surveying) text = `Surveying ${state.surveying.name}… hold station`;
  else if (site) {
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    text = speed >= TUNING.surveySpeed
      ? `${site.name} in range — slow down to survey`
      : `Hold E to survey ${site.name}`;
  } else if (state.ship.fuel < 24) text = 'Fuel low — survey a comet or find a fuel cell';
  else if (state.ship.charge >= TUNING.scanCost && state.sites.some((s) => !s.known)) {
    text = 'Space — echo scan for uncharted sites';
  }
  if (!text) return;
  ctx.font = '700 15px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  panel(ctx, VIEW.width / 2 - w / 2, VIEW.height - 128, w, 34);
  ctx.fillStyle = PALETTE.teal;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 106);
  ctx.textAlign = 'left';
}

function overlay(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(3, 10, 18, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(ctx, state) {
  overlay(ctx, 0.42);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('A SURVEY RUN IN THE HOLLOW REACH', VIEW.width / 2, 168);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('LANTERN DRIFT', VIEW.width / 2, 262);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Ping the dark with your echo lantern. Chart 8 of 12 sites, mind fuel and hull,', VIEW.width / 2, 312);
  ctx.fillText('then bring the chart home before the storm window closes.', VIEW.width / 2, 342);
  panel(ctx, VIEW.width / 2 - 330, 386, 660, 148);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  const rows = [
    'WASD / arrows / hold mouse — thrust and drift',
    'Space — echo scan (reveals sites)      Hold E — survey a site',
    'Shift — boost      P — pause      R — restart      M — mute',
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 428 + i * 38));
  const blink = Math.sin(state.time * 3.2) > -0.35;
  if (blink) {
    ctx.fillStyle = PALETTE.teal;
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to launch', VIEW.width / 2, 606);
  }
  ctx.textAlign = 'left';
}

export function drawPause(ctx) {
  overlay(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('P or Esc to resume · R to restart the run', VIEW.width / 2, 378);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, state) {
  const won = state.mode === 'win';
  overlay(ctx, 0.52);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.amber : PALETTE.coral;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(won ? 'CHART DELIVERED' : 'RUN LOST', VIEW.width / 2, 238);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(state.endReason || '', VIEW.width / 2, 288);
  panel(ctx, VIEW.width / 2 - 250, 326, 500, 196);
  const stats = [
    ['Sites charted', `${state.charted} / 12`],
    ['Data recovered', String(state.data)],
    ['Hull remaining', `${Math.max(0, Math.ceil(state.ship.hull))}`],
    ['Window left', `${Math.max(0, Math.floor(state.clock / 60))}:${String(Math.max(0, Math.floor(state.clock % 60))).padStart(2, '0')}`],
    ['Score', String(state.score)],
  ];
  ctx.font = '700 19px system-ui, sans-serif';
  stats.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(label, VIEW.width / 2 - 210, 372 + i * 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === stats.length - 1 ? PALETTE.amber : PALETTE.ink;
    ctx.fillText(value, VIEW.width / 2 + 210, 372 + i * 34);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.teal;
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('Press R or click to fly again', VIEW.width / 2, 592);
  ctx.textAlign = 'left';
}
