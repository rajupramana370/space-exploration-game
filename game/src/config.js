// Lantern Drift — tuning constants and palette for the Hollow Reach survey run.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3800, height: 2600 };
export const ANCHOR = { x: 420, y: 1300, radius: 150 };
export const STEP = 1 / 60;

export const TUNING = {
  thrust: 340,          // px/s^2 at full burn
  boostThrust: 560,
  drag: 0.32,           // velocity kept per second is exp(-drag*dt)
  maxSpeed: 470,
  fuelStart: 120,
  fuelBurn: 2.4,        // per second of thrust
  fuelBurnBoost: 5.6,
  hullStart: 100,
  chargeStart: 100,
  chargeRegen: 9,       // lantern charge per second
  scanCost: 38,
  scanRadius: 980,
  revealRadius: 460,    // flying this close charts a blip on the map
  surveyRange: 190,     // added to a site's own radius
  surveySpeed: 300,     // must be slower than this to hold a survey
  surveySeconds: 2.4,
  clockSeconds: 390,    // the storm window: chart 8 sites and come home
  sitesToChart: 8,
  siteCount: 12,
};

export const PALETTE = {
  ink: '#eaf6f2',
  dim: '#9fc4bd',
  faint: '#5f857e',
  amber: '#ffb454',
  teal: '#39d0c4',
  coral: '#ff7a66',
  violet: '#b79cff',
  panel: 'rgba(7, 24, 30, 0.78)',
  panelEdge: 'rgba(90, 200, 190, 0.35)',
  deep: '#04101c',
};

export const SITE_KINDS = {
  planet:   { label: 'Planet',       verb: 'Charted',   data: 14 },
  ringed:   { label: 'Ringed world', verb: 'Charted',   data: 18 },
  comet:    { label: 'Comet',        verb: 'Sampled',   data: 12 },
  derelict: { label: 'Derelict',     verb: 'Boarded',   data: 16 },
  ruins:    { label: 'Ruins',        verb: 'Decoded',   data: 20 },
  nursery:  { label: 'Spore nursery', verb: 'Catalogued', data: 15 },
};
