// The Hollow Reach itself: twelve named sites, asteroid fields, ion storms,
// drifting salvage, and the nebula backdrop — all placed from the run's seed.
import { ANCHOR, TUNING, WORLD } from './config.js';
import { dist } from './random.js';

// Original site names: every run draws twelve of these, so the log reads like a chart.
const SITE_NAMES = [
  'Vesperine', 'The Glass Reef', 'Mothlight', 'Cinder Hollow', 'Pale Meridian',
  'The Listening Stone', 'Brinefall', 'Old Cartographer', 'Saffron Deep',
  'The Ninth Bell', 'Quiet Anvil', 'Lumen Shoal', 'The Salt Archive',
  'Fernweh', 'The Drowned Choir', 'Amber Static', 'Low Cathedral', 'Petrichor',
];
const KIND_PLAN = [
  'planet', 'ringed', 'comet', 'derelict', 'ruins', 'nursery',
  'planet', 'ringed', 'derelict', 'ruins', 'planet', 'comet',
];
const HUES = [18, 38, 96, 152, 186, 214, 262, 318, 348, 130, 200, 44];

// What a survey hands back, by kind: the discovery that changes the next leg.
export const SITE_REWARDS = {
  planet:   { fuel: 26, note: 'volatiles +26 fuel' },
  ringed:   { fuel: 18, data: 6, note: 'ring ice +18 fuel' },
  comet:    { fuel: 34, note: 'tail ice +34 fuel' },
  derelict: { hull: 30, note: 'plating +30 hull' },
  ruins:    { scan: 180, note: 'echo grammar: scan +180' },
  nursery:  { charge: 45, note: 'spore light +45 charge' },
};

function farEnough(x, y, placed, gap) {
  return placed.every((p) => dist(x, y, p.x, p.y) >= gap);
}

export function buildSites(rng) {
  const names = [...SITE_NAMES];
  const sites = [];
  // Hand-placed first three so every run opens with a readable route east.
  const opening = [
    { x: 980, y: 1080, kind: 'planet' },
    { x: 1420, y: 1560, kind: 'comet' },
    { x: 1180, y: 620, kind: 'derelict' },
  ];
  for (const spot of opening) sites.push(makeSite(rng, names, spot.x, spot.y, spot.kind, true));
  for (let i = opening.length; i < TUNING.siteCount; i += 1) {
    let x = 0; let y = 0; let tries = 0;
    do {
      x = rng.range(520, WORLD.width - 320);
      y = rng.range(300, WORLD.height - 300);
      tries += 1;
    } while (tries < 80 && (!farEnough(x, y, sites, 560) || dist(x, y, ANCHOR.x, ANCHOR.y) < 760));
    sites.push(makeSite(rng, names, x, y, KIND_PLAN[i], false));
  }
  return sites;
}

function makeSite(rng, names, x, y, kind, known) {
  const name = names.splice(rng.int(0, names.length - 1), 1)[0];
  return {
    id: name, name, kind, x, y,
    radius: kind === 'ringed' ? rng.range(74, 92) : kind === 'planet' ? rng.range(56, 78) : rng.range(34, 52),
    hue: HUES[rng.int(0, HUES.length - 1)] + rng.range(-14, 14),
    seed: rng.int(1, 999999),
    known, charted: false, survey: 0, pulse: rng.range(0, Math.PI * 2),
  };
}

export function buildAsteroids(rng, sites) {
  const rocks = [];
  const fields = [
    { x: 1750, y: 980, spread: 330, count: 16 },
    { x: 2650, y: 1750, spread: 380, count: 18 },
    { x: 3150, y: 760, spread: 300, count: 14 },
  ];
  for (const field of fields) {
    for (let i = 0; i < field.count; i += 1) {
      const x = field.x + rng.range(-field.spread, field.spread);
      const y = field.y + rng.range(-field.spread * 0.72, field.spread * 0.72);
      if (sites.some((s) => dist(x, y, s.x, s.y) < s.radius + 130)) continue;
      rocks.push({
        x, y, homeX: x, homeY: y,
        vx: rng.range(-26, 26), vy: rng.range(-20, 20),
        radius: rng.range(16, 44), spin: rng.range(-0.7, 0.7),
        angle: rng.range(0, Math.PI * 2), seed: rng.int(1, 99999),
      });
    }
  }
  return rocks;
}

export function buildStorms(rng) {
  return [
    { x: 2200, y: 620, rx: 430, ry: 250, seed: rng.int(1, 9999) },
    { x: 2950, y: 2050, rx: 480, ry: 270, seed: rng.int(1, 9999) },
    { x: 1500, y: 2150, rx: 360, ry: 220, seed: rng.int(1, 9999) },
  ];
}

export function buildPickups(rng, sites) {
  const kinds = ['fuel', 'fuel', 'repair', 'data', 'fuel', 'repair', 'data', 'fuel'];
  return kinds.map((kind, i) => {
    let x = 0; let y = 0; let tries = 0;
    do {
      x = rng.range(600, WORLD.width - 300);
      y = rng.range(280, WORLD.height - 280);
      tries += 1;
    } while (tries < 60 && sites.some((s) => dist(x, y, s.x, s.y) < s.radius + 160));
    return { id: i, kind, x, y, taken: false, bob: rng.range(0, Math.PI * 2) };
  });
}

/** Nebula washes and three star layers, fixed in world space for parallax. */
export function buildBackdrop(rng) {
  const nebulae = [];
  for (let i = 0; i < 16; i += 1) {
    nebulae.push({
      x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height),
      r: rng.range(320, 760), hue: rng.pick([186, 214, 262, 318, 152, 24]),
      alpha: rng.range(0.05, 0.13),
    });
  }
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 260; i += 1) {
      stars.push({
        x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height),
        layer, size: rng.range(0.6, layer === 2 ? 2.4 : 1.6),
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }
  return { nebulae, stars };
}
