// Screenshot scenes (?shot=cover|scan|storm|end). Each scene flies the real
// simulation with a scripted survey pilot — thrust, braking, scans and held
// surveys under the same rules a player gets — so every frame is a moment a
// real run reaches, and the same seed always stages the same frame.
import { ANCHOR, STEP, TUNING } from './config.js';
import { clamp, dist } from './random.js';
import { createGame, fireScan, stepGame } from './simulation.js';

const IDLE = { thrustX: 0, thrustY: 0, boost: false, survey: false };

/** Pilot input for flying to a point and stopping over it, dodging rocks. */
function pilotTo(state, tx, ty, arriveSpeed = 60) {
  const ship = state.ship;
  const dx = tx - ship.x; const dy = ty - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  // Desired velocity: fast far away, gentle on arrival, so braking is real.
  const wanted = clamp(d * 0.85, arriveSpeed, 430);
  let vx = (dx / d) * wanted - ship.vx;
  let vy = (dy / d) * wanted - ship.vy;
  for (const rock of state.asteroids) {
    const rd = dist(ship.x, ship.y, rock.x, rock.y);
    if (rd < rock.radius + 150) {
      vx += ((ship.x - rock.x) / (rd || 1)) * 320;
      vy += ((ship.y - rock.y) / (rd || 1)) * 320;
    }
  }
  const mag = Math.hypot(vx, vy);
  if (mag < 26) return { ...IDLE };
  return {
    thrustX: vx / mag, thrustY: vy / mag,
    boost: d > 1250 && mag > 300, survey: false,
  };
}

/** Fly to a site and hold the survey until it is charted. Returns steps used. */
function chartSite(state, site, budget) {
  let steps = 0;
  while (!site.charted && steps < budget && state.mode === 'play') {
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    if (d < site.radius + 120 && speed < 240) {
      stepGame(state, { ...pilotTo(state, site.x, site.y, 24), survey: true }, STEP);
    } else {
      stepGame(state, pilotTo(state, site.x, site.y), STEP);
    }
    steps += 1;
    if (steps % 420 === 0 && state.ship.charge >= TUNING.scanCost) fireScan(state);
  }
  return steps;
}

function nearestUncharted(state) {
  let best = null; let bestD = Infinity;
  for (const site of state.sites) {
    if (site.charted) continue;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    if (d < bestD) { best = site; bestD = d; }
  }
  return best;
}

function chartNearest(state, count) {
  for (let i = 0; i < count && state.mode === 'play'; i += 1) {
    const site = nearestUncharted(state);
    if (!site) break;
    chartSite(state, site, 60 * 45);
  }
}

/** Stage one named scene and return the finished state, ready to draw. */
export function stageShot(name, seed) {
  const state = createGame(seed);
  state.mode = 'play';
  state.events.length = 0;

  if (name === 'scan') {
    chartNearest(state, 1);
    // Cruise to open water east, then ping: the ring answers with new sites.
    let steps = 0;
    while (dist(state.ship.x, state.ship.y, 2050, 1300) > 260 && steps < 60 * 30) {
      stepGame(state, pilotTo(state, 2050, 1300), STEP);
      steps += 1;
    }
    state.ship.charge = state.ship.maxCharge;
    fireScan(state);
    for (let i = 0; i < 34; i += 1) stepGame(state, pilotTo(state, 2450, 1180), STEP);
  } else if (name === 'storm') {
    chartNearest(state, 2);
    const storm = state.storms[0];
    let steps = 0;
    while (steps < 60 * 40 && state.mode === 'play') {
      stepGame(state, pilotTo(state, storm.x - 120, storm.y + 60, 150), STEP);
      steps += 1;
      if (state.stormWarning && steps > 60 * 6) break;
    }
    for (let i = 0; i < 72; i += 1) stepGame(state, pilotTo(state, storm.x + 260, storm.y - 120, 200), STEP);
  } else if (name === 'end') {
    chartNearest(state, TUNING.sitesToChart);
    let steps = 0;
    while (state.mode === 'play' && steps < 60 * 40) {
      stepGame(state, pilotTo(state, ANCHOR.x, ANCHOR.y, 90), STEP);
      steps += 1;
    }
  } else {
    // cover: three sites charted, burning toward the next known world with
    // the log full and the lantern just fired — the whole loop in one frame.
    chartNearest(state, 3);
    // Aim at a world still ahead of the ship, far enough that the frame holds
    // both the skiff under burn and the planet it is making for.
    const ahead = state.sites
      .filter((s) => !s.charted && (s.kind === 'ringed' || s.kind === 'planet'))
      .sort((a, b) => dist(state.ship.x, state.ship.y, b.x, b.y) - dist(state.ship.x, state.ship.y, a.x, a.y));
    const target = ahead.find((s) => dist(state.ship.x, state.ship.y, s.x, s.y) > 760)
      || ahead[0] || nearestUncharted(state);
    let steps = 0;
    while (steps < 60 * 30 && state.mode === 'play') {
      stepGame(state, pilotTo(state, target.x, target.y), STEP);
      steps += 1;
      const d = dist(state.ship.x, state.ship.y, target.x, target.y);
      if (d < 620 && d > 430) break;
    }
    if (state.ship.charge >= TUNING.scanCost) fireScan(state);
    for (let i = 0; i < 26; i += 1) stepGame(state, pilotTo(state, target.x, target.y), STEP);
  }

  state.events.length = 0;
  return state;
}
