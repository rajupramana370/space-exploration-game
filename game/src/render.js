// Drawing the Reach: nebula, parallax stars, sector grid, sites as places,
// the survey skiff with its burn, hazards, salvage and the scan ring.
import { ANCHOR, PALETTE, VIEW, WORLD } from './config.js';
import { clamp, makeRng } from './random.js';

export function cameraFor(state) {
  const ship = state.ship;
  return {
    x: clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

export function drawScene(ctx, state) {
  const cam = cameraFor(state);
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#071426');
  grad.addColorStop(0.55, '#04101c');
  grad.addColorStop(1, '#0a1024');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawNebulae(ctx, state, cam);
  drawStars(ctx, state, cam);
  ctx.translate(-cam.x, -cam.y);
  drawSectorGrid(ctx, cam);
  drawStorms(ctx, state);
  drawAnchor(ctx, state);
  for (const pickup of state.pickups) if (!pickup.taken) drawPickup(ctx, state, pickup);
  for (const site of state.sites) drawSite(ctx, state, site);
  for (const rock of state.asteroids) drawAsteroid(ctx, rock);
  drawScanRing(ctx, state);
  drawParticles(ctx, state);
  drawShip(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();
  return cam;
}

function drawNebulae(ctx, state, cam) {
  for (const neb of state.backdrop.nebulae) {
    const x = neb.x - cam.x * 0.55;
    const y = neb.y - cam.y * 0.55;
    if (x < -neb.r || y < -neb.r || x > VIEW.width + neb.r || y > VIEW.height + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, `hsla(${neb.hue}, 72%, 46%, ${neb.alpha})`);
    g.addColorStop(1, `hsla(${neb.hue}, 72%, 46%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, neb.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStars(ctx, state, cam) {
  const factors = [0.25, 0.5, 0.82];
  for (const star of state.backdrop.stars) {
    const f = factors[star.layer];
    const x = ((star.x - cam.x * f) % VIEW.width + VIEW.width) % VIEW.width;
    const y = ((star.y - cam.y * f) % VIEW.height + VIEW.height) % VIEW.height;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.6 + star.twinkle);
    ctx.fillStyle = `rgba(220, 240, 255, ${(0.25 + star.layer * 0.26) * tw})`;
    ctx.beginPath(); ctx.arc(x, y, star.size, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSectorGrid(ctx, cam) {
  ctx.strokeStyle = 'rgba(90, 200, 190, 0.07)';
  ctx.lineWidth = 1;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(159, 196, 189, 0.34)';
  const cell = 475;
  for (let gx = 0; gx <= WORLD.width; gx += cell) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, WORLD.height); ctx.stroke();
  }
  for (let gy = 0; gy <= WORLD.height; gy += cell) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(WORLD.width, gy); ctx.stroke();
  }
  const cols = 'ABCDEFGH';
  for (let cx = 0; cx < 8; cx += 1) {
    for (let cy = 0; cy < 6; cy += 1) {
      const x = cx * cell + 14; const y = cy * cell + 24;
      if (x > cam.x - 60 && x < cam.x + VIEW.width && y > cam.y - 40 && y < cam.y + VIEW.height) {
        ctx.fillText(`${cols[cx]}${cy + 1}`, x, y);
      }
    }
  }
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, WORLD.width - 8, WORLD.height - 8);
}

function drawStorms(ctx, state) {
  for (const storm of state.storms) {
    const pulse = 1 + Math.sin(state.time * 1.4 + storm.seed) * 0.03;
    const g = ctx.createRadialGradient(storm.x, storm.y, 0, storm.x, storm.y, storm.rx);
    g.addColorStop(0, 'rgba(183, 156, 255, 0.20)');
    g.addColorStop(0.7, 'rgba(120, 90, 230, 0.10)');
    g.addColorStop(1, 'rgba(120, 90, 230, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(storm.x, storm.y, storm.rx * pulse, storm.ry * pulse, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(183, 156, 255, 0.35)';
    ctx.setLineDash([10, 14]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(storm.x, storm.y, storm.rx * 0.92, storm.ry * 0.92, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(205, 190, 255, 0.75)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ION STORM', storm.x, storm.y - storm.ry * 0.62);
    ctx.textAlign = 'left';
  }
}

function drawAnchor(ctx, state) {
  const ready = state.charted >= 8;
  const pulse = 1 + Math.sin(state.time * 2.4) * 0.05;
  ctx.strokeStyle = ready ? 'rgba(255, 180, 84, 0.9)' : 'rgba(57, 208, 196, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ANCHOR.x, ANCHOR.y, ANCHOR.radius * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(57, 208, 196, 0.22)';
  ctx.beginPath(); ctx.arc(ANCHOR.x, ANCHOR.y, ANCHOR.radius * 0.62, 0, Math.PI * 2); ctx.stroke();
  // The beacon station: a lit mast with docking arms.
  ctx.save();
  ctx.translate(ANCHOR.x, ANCHOR.y);
  ctx.fillStyle = '#12333d';
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + state.time * 0.12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 62, Math.sin(a) * 62, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9c4';
  ctx.beginPath(); ctx.arc(0, 0, 9 + Math.sin(state.time * 3) * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ready ? 'ANCHOR — BRING THE CHART HOME' : 'ANCHOR BEACON', ANCHOR.x, ANCHOR.y - ANCHOR.radius - 14);
  ctx.textAlign = 'left';
}

function drawPickup(ctx, state, pickup) {
  const bobY = Math.sin(state.time * 2.4 + pickup.bob) * 5;
  const colors = { fuel: PALETTE.teal, repair: '#9fe870', data: PALETTE.amber };
  const glyphs = { fuel: 'F', repair: '+', data: '◆' };
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bobY);
  ctx.strokeStyle = colors[pickup.kind];
  ctx.fillStyle = 'rgba(7, 24, 30, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = colors[pickup.kind];
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(glyphs[pickup.kind], 0, 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function planetBody(ctx, site, banded) {
  const r = site.radius;
  const g = ctx.createRadialGradient(site.x - r * 0.45, site.y - r * 0.45, r * 0.1, site.x, site.y, r * 1.15);
  g.addColorStop(0, `hsl(${site.hue}, 52%, 66%)`);
  g.addColorStop(0.55, `hsl(${site.hue}, 46%, 42%)`);
  g.addColorStop(1, `hsl(${site.hue}, 50%, 19%)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(site.x, site.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(site.x, site.y, r, 0, Math.PI * 2); ctx.clip();
  const rng = makeRng(site.seed);
  if (banded) {
    for (let i = 0; i < 7; i += 1) {
      const y = site.y - r + (i / 7) * r * 2 + rng.range(-6, 6);
      ctx.fillStyle = `hsla(${site.hue + rng.range(-26, 26)}, 66%, ${rng.range(34, 66)}%, 0.35)`;
      ctx.fillRect(site.x - r, y, r * 2, rng.range(7, 17));
    }
  } else {
    for (let i = 0; i < 9; i += 1) {
      const cx = site.x + rng.range(-r * 0.75, r * 0.75);
      const cy = site.y + rng.range(-r * 0.75, r * 0.75);
      const cr = rng.range(r * 0.1, r * 0.3);
      ctx.fillStyle = `hsla(${site.hue + 30}, 55%, ${rng.range(30, 58)}%, 0.4)`;
      ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
    }
  }
  const shade = ctx.createLinearGradient(site.x - r, site.y, site.x + r, site.y);
  shade.addColorStop(0, 'rgba(255,255,255,0.10)');
  shade.addColorStop(0.6, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(site.x - r, site.y - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = `hsla(${site.hue}, 80%, 78%, 0.55)`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(site.x, site.y, r, 0, Math.PI * 2); ctx.stroke();
}

function drawSite(ctx, state, site) {
  if (!site.known) {
    // An unanswered blip: something is there, the lantern has not asked yet.
    const a = 0.35 + 0.3 * Math.sin(state.time * 2 + site.pulse);
    ctx.strokeStyle = `rgba(159, 196, 189, ${a})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(site.x, site.y, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(234, 246, 242, ${a + 0.25})`;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', site.x, site.y + 6);
    ctx.textAlign = 'left';
    return;
  }

  const r = site.radius;
  if (site.kind === 'planet') planetBody(ctx, site, site.seed % 2 === 0);
  else if (site.kind === 'ringed') {
    ctx.save();
    ctx.translate(site.x, site.y); ctx.rotate(-0.32);
    ctx.strokeStyle = `hsla(${site.hue}, 70%, 74%, 0.5)`;
    for (const [rx, w] of [[r * 1.85, 9], [r * 1.55, 5], [r * 2.12, 3]]) {
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    planetBody(ctx, site, true);
  } else if (site.kind === 'comet') {
    const tail = ctx.createLinearGradient(site.x, site.y, site.x - 190, site.y + 90);
    tail.addColorStop(0, 'rgba(160, 230, 255, 0.75)');
    tail.addColorStop(1, 'rgba(160, 230, 255, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(site.x, site.y - r * 0.7);
    ctx.lineTo(site.x - 200, site.y + 110);
    ctx.lineTo(site.x - 120, site.y + 30);
    ctx.lineTo(site.x, site.y + r * 0.7);
    ctx.closePath(); ctx.fill();
    planetBody(ctx, { ...site, radius: r * 0.72, hue: 196 }, false);
  } else if (site.kind === 'derelict') {
    ctx.save();
    ctx.translate(site.x, site.y); ctx.rotate(0.6 + Math.sin(state.time * 0.2 + site.pulse) * 0.04);
    ctx.fillStyle = '#2a3f4a'; ctx.strokeStyle = '#8fb8ad'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 1.25, 0); ctx.lineTo(-r * 0.4, -r * 0.42); ctx.lineTo(r * 0.9, -r * 0.3);
    ctx.lineTo(r * 1.3, r * 0.12); ctx.lineTo(r * 0.4, r * 0.45); ctx.lineTo(-r * 0.8, r * 0.4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = Math.sin(state.time * 3 + site.pulse) > 0 ? PALETTE.coral : '#5a2e28';
    ctx.beginPath(); ctx.arc(r * 0.55, -r * 0.1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16262e';
    ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.55, r * 0.36);
    ctx.restore();
  } else if (site.kind === 'ruins') {
    const rng = makeRng(site.seed);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const mx = site.x + Math.cos(a) * r * 0.95;
      const my = site.y + Math.sin(a) * r * 0.62;
      const h = rng.range(26, 52);
      ctx.fillStyle = '#24343a';
      ctx.strokeStyle = `hsla(${site.hue}, 72%, 72%, 0.8)`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mx - 9, my); ctx.lineTo(mx - 5, my - h); ctx.lineTo(mx + 6, my - h - 8); ctx.lineTo(mx + 10, my);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const g = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, r);
    g.addColorStop(0, `hsla(${site.hue}, 85%, 66%, 0.4)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(site.x, site.y, r, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'nursery') {
    const rng = makeRng(site.seed);
    for (let i = 0; i < 26; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(6, r * 1.5);
      const sx = site.x + Math.cos(a) * d;
      const sy = site.y + Math.sin(a) * d * 0.8 + Math.sin(state.time + i) * 4;
      ctx.fillStyle = `hsla(${site.hue}, 82%, ${rng.range(52, 76)}%, 0.8)`;
      ctx.beginPath(); ctx.arc(sx, sy, rng.range(2.4, 6.5), 0, Math.PI * 2); ctx.fill();
    }
    planetBody(ctx, { ...site, radius: r * 0.55 }, false);
  }

  // Charted tick, survey progress ring, and the name that makes it a place.
  if (site.charted) {
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(site.x, site.y, r + 16, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', site.x + r + 12, site.y - r - 6);
  } else if (site.survey > 0) {
    ctx.strokeStyle = 'rgba(57, 208, 196, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(site.x, site.y, r + 18, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.teal;
    ctx.beginPath();
    ctx.arc(site.x, site.y, r + 18, -Math.PI / 2, -Math.PI / 2 + site.survey * Math.PI * 2);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(4, 16, 28, 0.72)';
  const label = site.charted ? site.name : `${site.name}`;
  const w = ctx.measureText(label).width;
  ctx.fillRect(site.x - w / 2 - 7, site.y + r + 12, w + 14, 22);
  ctx.fillStyle = site.charted ? PALETTE.amber : PALETTE.ink;
  ctx.fillText(label, site.x, site.y + r + 28);
  ctx.textAlign = 'left';
}

function drawAsteroid(ctx, rock) {
  const rng = makeRng(rock.seed);
  ctx.save();
  ctx.translate(rock.x, rock.y); ctx.rotate(rock.angle);
  ctx.fillStyle = '#2e3d47';
  ctx.strokeStyle = '#8499a3';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const rr = rock.radius * rng.range(0.72, 1.08);
    const x = Math.cos(a) * rr; const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(rock.radius * 0.25, rock.radius * 0.2, rock.radius * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScanRing(ctx, state) {
  if (!state.scan.active) return;
  const t = state.scan.t / 1.5;
  const radius = state.scanRadius * (1 - Math.pow(1 - t, 2.4));
  for (const [scale, alpha, width] of [[1, 0.75, 3], [0.82, 0.4, 2], [0.6, 0.22, 1.6]]) {
    ctx.strokeStyle = `rgba(57, 208, 196, ${alpha * (1 - t)})`;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.arc(state.scan.x, state.scan.y, radius * scale, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = `rgba(57, 208, 196, ${0.06 * (1 - t)})`;
  ctx.beginPath(); ctx.arc(state.scan.x, state.scan.y, radius, 0, Math.PI * 2); ctx.fill();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = `hsla(${p.hue}, 92%, 68%, ${clamp(p.life / p.maxLife, 0, 1)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFloaters(ctx, state) {
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.fillStyle = f.color;
    ctx.globalAlpha = clamp(f.life / 1.4, 0, 1);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The survey skiff: a lantern-lit dart with swept fins and a visible burn. */
export function drawShip(ctx, state) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.scale(1.18, 1.18);
  // Lantern glow: the light the game is named for.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 95);
  glow.addColorStop(0, 'rgba(255, 205, 130, 0.30)');
  glow.addColorStop(1, 'rgba(255, 205, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 95, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = ship.boosting ? 52 : 36;
    const flicker = flame + Math.sin(state.time * 42) * 7;
    const fg = ctx.createLinearGradient(-18, 0, -18 - flicker, 0);
    fg.addColorStop(0, ship.boosting ? 'rgba(150, 225, 255, 0.95)' : 'rgba(255, 214, 140, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-17, -7); ctx.lineTo(-18 - flicker, 0); ctx.lineTo(-17, 7);
    ctx.closePath(); ctx.fill();
  }
  const blink = ship.invulnerable > 0 && Math.sin(state.time * 26) > 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  // Fins, hull, canopy, lantern nose.
  ctx.fillStyle = '#175263';
  ctx.beginPath();
  ctx.moveTo(-8, -6); ctx.lineTo(-24, -24); ctx.lineTo(-26, -6); ctx.closePath();
  ctx.moveTo(-8, 6); ctx.lineTo(-24, 24); ctx.lineTo(-26, 6); ctx.closePath();
  ctx.fill();
  const hull = ctx.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, '#e8f4f1');
  hull.addColorStop(0.5, '#9fc9c2');
  hull.addColorStop(1, '#4d7d84');
  ctx.fillStyle = hull;
  ctx.strokeStyle = '#0b2b36';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.lineTo(8, -11); ctx.lineTo(-18, -9); ctx.lineTo(-24, 0);
  ctx.lineTo(-18, 9); ctx.lineTo(8, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(16, -5); ctx.lineTo(16, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#123a4a';
  ctx.beginPath(); ctx.ellipse(4, 0, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190, 240, 255, 0.9)';
  ctx.beginPath(); ctx.ellipse(7, -2, 4.5, 2.6, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
