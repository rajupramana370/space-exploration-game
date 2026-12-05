// The survey run itself: thrust and drift, the echo-lantern scan, holding a
// survey over a site, hazards, salvage, and the win/lose conditions.
import { ANCHOR, SITE_KINDS, TUNING, WORLD } from './config.js';
import { angleDelta, clamp, dist, makeRng } from './random.js';
import { SITE_REWARDS, buildAsteroids, buildBackdrop, buildPickups, buildSites, buildStorms } from './world-data.js';

export function createGame(seed) {
  const rng = makeRng(seed);
  const sites = buildSites(rng);
  const state = {
    seed, mode: 'title', time: 0, clock: TUNING.clockSeconds,
    ship: {
      x: ANCHOR.x, y: ANCHOR.y, vx: 0, vy: 0, angle: 0,
      hull: TUNING.hullStart, maxHull: TUNING.hullStart,
      fuel: TUNING.fuelStart, maxFuel: TUNING.fuelStart,
      charge: TUNING.chargeStart, maxCharge: TUNING.chargeStart,
      thrusting: false, boosting: false, invulnerable: 0, strandedFor: 0,
    },
    sites,
    asteroids: buildAsteroids(rng, sites),
    storms: buildStorms(rng),
    pickups: buildPickups(rng, sites),
    backdrop: buildBackdrop(rng),
    scanRadius: TUNING.scanRadius,
    scan: { active: false, t: 0, x: 0, y: 0 },
    charted: 0, data: 0, score: 0,
    log: [{ text: 'Anchor beacon locked. The Reach is uncharted.', kind: 'info' }],
    toast: null, particles: [], floaters: [], events: [],
    shake: 0, surveying: null, stormWarning: false, finishedAt: null,
  };
  return state;
}

function pushLog(state, text, kind = 'find') {
  state.log.push({ text, kind });
  if (state.log.length > 24) state.log.shift();
}

function toast(state, text, seconds = 3.2) {
  state.toast = { text, until: state.time + seconds };
}

function burst(state, x, y, hue, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.9 + Math.random() * 0.8, maxLife: 1.7, hue, size: 1.6 + Math.random() * 2.4,
    });
  }
}

function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 2.2 });
}

/** Fire the echo lantern: unknown sites inside the ring answer and join the chart. */
export function fireScan(state) {
  const ship = state.ship;
  if (state.mode !== 'play' || ship.charge < TUNING.scanCost) {
    if (state.mode === 'play') toast(state, 'Lantern charge too low to scan.', 1.6);
    return false;
  }
  ship.charge -= TUNING.scanCost;
  state.scan = { active: true, t: 0, x: ship.x, y: ship.y };
  let found = 0;
  for (const site of state.sites) {
    if (!site.known && dist(ship.x, ship.y, site.x, site.y) <= state.scanRadius) {
      site.known = true;
      found += 1;
      pushLog(state, `Echo returned: ${site.name} (${SITE_KINDS[site.kind].label.toLowerCase()})`, 'echo');
    }
  }
  state.events.push({ type: 'scan', found });
  toast(state, found ? `Echo returned — ${found} new site${found > 1 ? 's' : ''} on the chart.` : 'Echo returned — nothing new in range.');
  return true;
}

function completeSurvey(state, site) {
  const ship = state.ship;
  const reward = SITE_REWARDS[site.kind];
  site.charted = true;
  site.survey = 1;
  state.charted += 1;
  const gained = SITE_KINDS[site.kind].data + (reward.data || 0);
  state.data += gained;
  if (reward.fuel) ship.fuel = clamp(ship.fuel + reward.fuel, 0, ship.maxFuel);
  if (reward.hull) ship.hull = clamp(ship.hull + reward.hull, 0, ship.maxHull);
  if (reward.charge) ship.charge = clamp(ship.charge + reward.charge, 0, ship.maxCharge);
  if (reward.scan) state.scanRadius += reward.scan;
  pushLog(state, `${SITE_KINDS[site.kind].verb} ${site.name} — +${gained} data, ${reward.note}`, 'find');
  toast(state, `${site.name} charted (${state.charted}/${TUNING.sitesToChart}). ${reward.note}.`, 4);
  burst(state, site.x, site.y, site.hue, 42, 150);
  floater(state, site.x, site.y - site.radius - 26, `+${gained} DATA`, '#ffb454');
  state.events.push({ type: 'discover', site });
  if (state.charted === TUNING.sitesToChart) {
    pushLog(state, 'Chart complete enough. Bring it home to the Anchor.', 'info');
    toast(state, 'Eight sites charted — return to the Anchor beacon to win.', 5);
  }
}

function damage(state, amount, why) {
  const ship = state.ship;
  if (ship.invulnerable > 0 || state.mode !== 'play') return;
  ship.hull -= amount;
  ship.invulnerable = 0.9;
  state.shake = Math.min(14, state.shake + amount * 0.55);
  burst(state, ship.x, ship.y, 18, 16, 190);
  state.events.push({ type: 'hurt', why });
  toast(state, why, 2.2);
}

function endRun(state, mode, reason) {
  state.mode = mode;
  state.finishedAt = state.time;
  state.endReason = reason;
  state.score = state.data * 10 + state.charted * 150
    + (mode === 'win' ? Math.round(state.clock) * 2 + Math.round(state.ship.hull) * 3 : 0);
  pushLog(state, reason, mode === 'win' ? 'find' : 'warn');
  state.events.push({ type: mode });
}

/** Advance one fixed step. input: {thrustX, thrustY, boost, survey} in world axes. */
export function stepGame(state, input, dt) {
  const ship = state.ship;
  state.time += dt;
  if (state.scan.active) {
    state.scan.t += dt;
    if (state.scan.t > 1.5) state.scan.active = false;
  }
  updateParticles(state, dt);
  if (state.mode !== 'play') return;

  state.clock -= dt;
  if (state.clock <= 0) { endRun(state, 'lose', 'The storm window closed over the Reach.'); return; }

  // --- thrust, drift, gravity ---
  const mag = Math.hypot(input.thrustX, input.thrustY);
  ship.thrusting = mag > 0.12 && ship.fuel > 0;
  ship.boosting = ship.thrusting && input.boost;
  if (ship.thrusting) {
    const power = ship.boosting ? TUNING.boostThrust : TUNING.thrust;
    ship.vx += (input.thrustX / mag) * power * Math.min(1, mag) * dt;
    ship.vy += (input.thrustY / mag) * power * Math.min(1, mag) * dt;
    ship.fuel = Math.max(0, ship.fuel - (ship.boosting ? TUNING.fuelBurnBoost : TUNING.fuelBurn) * dt);
    const back = Math.atan2(input.thrustY, input.thrustX) + Math.PI;
    state.particles.push({
      x: ship.x + Math.cos(back) * 20, y: ship.y + Math.sin(back) * 20,
      vx: Math.cos(back) * 130 + ship.vx * 0.3, vy: Math.sin(back) * 130 + ship.vy * 0.3,
      life: 0.45, maxLife: 0.45, hue: ship.boosting ? 200 : 36, size: ship.boosting ? 3.4 : 2.6,
    });
  }
  for (const site of state.sites) {
    if (site.kind !== 'planet' && site.kind !== 'ringed') continue;
    const d = dist(ship.x, ship.y, site.x, site.y);
    const well = site.radius * 3.4;
    if (d > site.radius && d < well) {
      const pull = 46 * (1 - d / well);
      ship.vx += ((site.x - ship.x) / d) * pull * dt;
      ship.vy += ((site.y - ship.y) / d) * pull * dt;
    }
  }
  const keep = Math.exp(-TUNING.drag * dt);
  ship.vx *= keep; ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > TUNING.maxSpeed) {
    ship.vx = (ship.vx / speed) * TUNING.maxSpeed;
    ship.vy = (ship.vy / speed) * TUNING.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 60, WORLD.width - 60);
  ship.y = clamp(ship.y + ship.vy * dt, 60, WORLD.height - 60);
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    ship.angle += angleDelta(ship.angle, target) * Math.min(1, dt * 7);
  }
  ship.charge = clamp(ship.charge + TUNING.chargeRegen * dt, 0, ship.maxCharge);
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  state.shake = Math.max(0, state.shake - dt * 26);

  // --- sites: reveal by proximity, survey by holding station ---
  state.surveying = null;
  for (const site of state.sites) {
    const d = dist(ship.x, ship.y, site.x, site.y);
    if (!site.known && d < TUNING.revealRadius) {
      site.known = true;
      pushLog(state, `Proximity contact: ${site.name}`, 'echo');
      state.events.push({ type: 'contact', site });
    }
    if (site.charted) continue;
    const inRange = d < site.radius + TUNING.surveyRange;
    if (inRange && input.survey && speed < TUNING.surveySpeed) {
      state.surveying = site;
      site.survey += dt / TUNING.surveySeconds;
      if (site.survey >= 1) completeSurvey(state, site);
    } else if (site.survey > 0 && !inRange) {
      site.survey = Math.max(0, site.survey - dt * 0.12);
    }
  }

  // --- asteroids ---
  for (const rock of state.asteroids) {
    rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.angle += rock.spin * dt;
    if (dist(rock.x, rock.y, rock.homeX, rock.homeY) > 420) { rock.vx *= -1; rock.vy *= -1; }
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 20 && ship.invulnerable <= 0) {
      const nx = (ship.x - rock.x) / (d || 1); const ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * 300; ship.vy = ny * 300;
      damage(state, 13, 'Asteroid strike — hull breached, venting air.');
    }
  }

  // --- ion storms: a push and a slow burn ---
  let inStorm = false;
  for (const storm of state.storms) {
    const nx = (ship.x - storm.x) / storm.rx; const ny = (ship.y - storm.y) / storm.ry;
    if (nx * nx + ny * ny < 1) {
      inStorm = true;
      ship.vx += Math.sin(state.time * 1.7 + storm.seed) * 120 * dt;
      ship.vy += Math.cos(state.time * 1.3 + storm.seed) * 90 * dt;
      ship.hull -= 2.6 * dt;
      ship.charge = Math.max(0, ship.charge - 14 * dt);
    }
  }
  if (inStorm && !state.stormWarning) {
    state.stormWarning = true;
    toast(state, 'Ion storm — hull and lantern charge draining.', 2.6);
    pushLog(state, 'Entered an ion storm band.', 'warn');
    state.events.push({ type: 'storm' });
  } else if (!inStorm) state.stormWarning = false;

  // --- salvage pickups, with a gentle magnet ---
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    const d = dist(ship.x, ship.y, pickup.x, pickup.y);
    if (d < 150) {
      pickup.x += ((ship.x - pickup.x) / (d || 1)) * 190 * dt;
      pickup.y += ((ship.y - pickup.y) / (d || 1)) * 190 * dt;
    }
    if (d < 42) {
      pickup.taken = true;
      if (pickup.kind === 'fuel') { ship.fuel = clamp(ship.fuel + 38, 0, ship.maxFuel); floater(state, ship.x, ship.y - 34, '+38 FUEL', '#39d0c4'); }
      if (pickup.kind === 'repair') { ship.hull = clamp(ship.hull + 30, 0, ship.maxHull); floater(state, ship.x, ship.y - 34, '+30 HULL', '#9fe870'); }
      if (pickup.kind === 'data') { state.data += 8; floater(state, ship.x, ship.y - 34, '+8 DATA', '#ffb454'); }
      pushLog(state, `Recovered ${pickup.kind === 'data' ? 'a data shard' : pickup.kind === 'fuel' ? 'a fuel cell' : 'repair foam'}.`, 'info');
      state.events.push({ type: 'pickup', kind: pickup.kind });
    }
  }

  // --- endings ---
  if (ship.hull <= 0) { ship.hull = 0; endRun(state, 'lose', 'The skiff broke up in the Reach.'); return; }
  if (ship.fuel <= 0 && speed < 26) {
    ship.strandedFor += dt;
    if (ship.strandedFor > 3) { endRun(state, 'lose', 'Drifting dark, out of fuel.'); return; }
  } else ship.strandedFor = 0;
  if (state.charted >= TUNING.sitesToChart
      && dist(ship.x, ship.y, ANCHOR.x, ANCHOR.y) < ANCHOR.radius) {
    endRun(state, 'win', `Chart delivered: ${state.charted} sites, ${state.data} data.`);
  }
}

function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

/** Nearest site the ship could survey right now (for prompts), or null. */
export function surveyCandidate(state) {
  let best = null; let bestD = Infinity;
  for (const site of state.sites) {
    if (site.charted) continue;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    if (d < site.radius + TUNING.surveyRange && d < bestD) { best = site; bestD = d; }
  }
  return best;
}

export function objectiveText(state) {
  if (state.charted >= TUNING.sitesToChart) return 'Return to the Anchor beacon';
  return `Chart ${TUNING.sitesToChart} sites — ${state.charted} done`;
}
