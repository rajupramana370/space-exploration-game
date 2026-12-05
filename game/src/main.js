// Lantern Drift entry point: canvas, fixed-step loop, screens, sound wiring,
// and the deterministic ?shot= scenes the screenshots are taken from.
import { STEP, VIEW } from './config.js';
import { ensureAudio, isMuted, setEngine, sfx, toggleMute } from './audio.js';
import { drawEnd, drawHud, drawPause, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { cameraFor, drawScene } from './render.js';
import { stageShot } from './shots.js';
import { createGame, fireScan, stepGame } from './simulation.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || String(Math.floor(Math.random() * 1e9));
const shot = params.get('shot');

let state = shot ? stageShot(shot, seed) : createGame(seed);
let view = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  view = {
    scale,
    ox: (canvas.width - VIEW.width * scale) / 2,
    oy: (canvas.height - VIEW.height * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

const input = createInput(canvas, (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((clientX - rect.left) / rect.width) * canvas.width;
  const py = ((clientY - rect.top) / rect.height) * canvas.height;
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
});

function announce(text) { status.textContent = text; }

function startRun() {
  const mode = state.mode;
  state = createGame(seed + ':' + Math.floor(state.time * 10) + ':' + mode);
  state.mode = 'play';
  announce('Survey run launched. Chart eight sites and return to the Anchor.');
  sfx.click();
}

function handleEvents() {
  for (const event of state.events) {
    if (event.type === 'scan') sfx.scan(event.found);
    else if (event.type === 'contact') sfx.contact();
    else if (event.type === 'discover') { sfx.discover(); announce(`${event.site.name} charted, ${state.charted} of 8.`); }
    else if (event.type === 'pickup') sfx.pickup();
    else if (event.type === 'hurt') sfx.hurt();
    else if (event.type === 'storm') sfx.storm();
    else if (event.type === 'win') { sfx.win(); announce('Chart delivered. You win.'); }
    else if (event.type === 'lose') { sfx.lose(); announce('Run lost. Press R to fly again.'); }
  }
  state.events.length = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - frame.last) / 1000 || STEP);
  frame.last = now;

  if (!shot) {
    if (input.consume('click') || input.consume('enter')) {
      ensureAudio();
      if (state.mode === 'title' || state.mode === 'win' || state.mode === 'lose') startRun();
    }
    if (input.consume('m')) { ensureAudio(); announce(toggleMute() ? 'Sound off.' : 'Sound on.'); }
    if (input.consume('r') && state.mode !== 'title') { ensureAudio(); startRun(); }
    if ((input.consume('p') || input.consume('escape')) && (state.mode === 'play' || state.mode === 'pause')) {
      state.mode = state.mode === 'play' ? 'pause' : 'play';
      sfx.click();
    }
    if (input.consume(' ') || input.consume('f')) {
      ensureAudio();
      if (state.mode === 'play') fireScan(state);
    }
    input.clearPressed();

    if (state.mode === 'play') {
      const cam = cameraFor(state);
      const shipScreen = { x: state.ship.x - cam.x, y: state.ship.y - cam.y };
      const resolved = input.resolve(shipScreen);
      frame.acc = Math.min(0.12, (frame.acc || 0) + dt);
      while (frame.acc >= STEP) {
        stepGame(state, resolved, STEP);
        frame.acc -= STEP;
        if (state.mode !== 'play') break;
      }
      setEngine(state.ship.boosting ? 2 : state.ship.thrusting ? 1 : 0);
    } else {
      // Title and end screens drift over a living Reach.
      state.time += dt;
      setEngine(0);
    }
    handleEvents();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04101c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.width, VIEW.height);
  ctx.clip();
  drawScene(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'win' || state.mode === 'lose') drawEnd(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.mode === 'pause') drawPause(ctx);
  }
  if (isMuted()) {
    ctx.fillStyle = 'rgba(234,246,242,0.6)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('muted (M)', VIEW.width - 92, VIEW.height - 16);
  }
}
frame.last = performance.now();
requestAnimationFrame(frame);

// A handle for playtesting and screenshot staging; not used by the game itself.
window.__lanternDrift = { get state() { return state; }, seed, shot };
