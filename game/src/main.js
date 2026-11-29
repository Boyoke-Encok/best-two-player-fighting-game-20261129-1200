// Ember Clash — the shell: canvas, game loop, keyboard + mouse, screens.
// Screens: title, fight, matchEnd. Modes: versus (2P), cpu (P1 vs CPU), demo (CPU vs CPU).
// ?shot=title|fight|ko stages one frozen frame for screenshots instead of playing.

import { Match, PHASE_FIGHT, PHASE_MATCH_END, mulberry32 } from './combat.js';
import { KEYS, VIEW } from './config.js';
import { drawFighter, drawFx, drawHud, drawMatchEnd, drawStage, drawTitle } from './render.js';
import { makeCpuBrain } from './ai.js';
import { stageShot } from './shots.js';
import { ensureAudio, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const match = new Match(seed);
let screen = 'title';
let mode = 'versus'; // versus | cpu | demo
let time = 0;
let paused = false;
let titleButtons = [];
let endButtons = [];
let mouse = { x: -1, y: -1 };

// CPU brains: a fresh one per mode start, seeded so demo fights replay.
let brain0 = null;
let brain1 = null;

const keysDown = new Set();
const pressed = new Set(); // edge-triggered presses, consumed once per step

function padFromKeys(map) {
  return {
    left: keysDown.has(map.left),
    right: keysDown.has(map.right),
    jump: keysDown.has(map.jump),
    block: keysDown.has(map.block),
    punch: pressed.has(map.punch),
    kick: pressed.has(map.kick),
    special: pressed.has(map.special),
  };
}

function startMatch(nextMode) {
  mode = nextMode;
  match.round = 1;
  match.fighters[0].roundsWon = 0;
  match.fighters[1].roundsWon = 0;
  match.matchWinner = -1;
  const rng = mulberry32(seed * 1000 + (nextMode === 'demo' ? 7 : 3));
  brain0 = mode === 'demo' ? makeCpuBrain(rng, 0.85) : null;
  brain1 = mode === 'versus' ? null : makeCpuBrain(rng, 0.8);
  match.startRound();
  screen = 'fight';
  statusEl.textContent = 'Round 1. Fight!';
  ensureAudio();
  sfx.select();
}

function backToTitle() {
  screen = 'title';
  match.startRound();
  match.phase = 'title';
  match.announce = '';
  statusEl.textContent = 'Ember Clash title screen.';
}

function buttonAt(buttons, x, y) {
  return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const p = canvasPoint(event);
  mouse = p;
  const list = screen === 'title' ? titleButtons : screen === 'matchEnd' ? endButtons : [];
  for (const b of list) b.hover = buttonAt([b], p.x, p.y) !== null;
});

canvas.addEventListener('click', (event) => {
  ensureAudio();
  const p = canvasPoint(event);
  if (screen === 'title') {
    const b = buttonAt(titleButtons, p.x, p.y);
    if (b) startMatch(b.id);
  } else if (screen === 'matchEnd') {
    const b = buttonAt(endButtons, p.x, p.y);
    if (b && b.id === 'rematch') startMatch(mode);
    else if (b && b.id === 'menu') backToTitle();
  }
});

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  ensureAudio();
  keysDown.add(event.code);
  pressed.add(event.code);
  if (event.code === 'KeyM') setMuted(true);
  if (screen === 'title') {
    if (event.code === 'Digit1' || event.code === 'Numpad1') startMatch('versus');
    else if (event.code === 'Digit2' || event.code === 'Numpad2') startMatch('cpu');
    else if (event.code === 'Digit3' || event.code === 'Numpad3') startMatch('demo');
    else if (event.code === 'Enter') startMatch('versus');
  } else if (screen === 'fight') {
    if (event.code === 'KeyP') paused = !paused;
    if (event.code === 'Escape') backToTitle();
  } else if (screen === 'matchEnd') {
    if (event.code === 'KeyR') startMatch(mode);
    if (event.code === 'Escape') backToTitle();
  }
});
window.addEventListener('keyup', (event) => keysDown.delete(event.code));
window.addEventListener('blur', () => keysDown.clear());

function stepGame() {
  const pads = [padFromKeys(KEYS.p1), padFromKeys(KEYS.p2)];
  if (mode === 'demo' || mode === 'cpu') {
    pads[1] = brain1(match.fighters[1], match.fighters[0]);
  }
  if (mode === 'demo') {
    pads[0] = brain0(match.fighters[0], match.fighters[1]);
  }
  match.step(pads);
  if (match.phase === PHASE_MATCH_END && screen === 'fight') {
    screen = 'matchEnd';
    statusEl.textContent = `${match.fighters[match.matchWinner].def.name} wins the match. Press R for a rematch.`;
  }
  pressed.clear();
}

function draw() {
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake * 2, (Math.random() - 0.5) * match.shake * 2);
  }
  drawStage(ctx, time);
  for (const f of match.fighters) drawFighter(ctx, f, time);
  drawFx(ctx, match);
  ctx.restore();

  if (screen === 'title') {
    drawHud(ctx, match);
    titleButtons = drawTitle(ctx, time);
  } else if (screen === 'matchEnd') {
    drawHud(ctx, match);
    endButtons = drawMatchEnd(ctx, match);
  } else if (!paused) {
    drawHud(ctx, match);
  }
  if (paused && screen === 'fight') {
    ctx.fillStyle = 'rgba(12, 6, 14, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', 640, 360);
  }
}

// Fixed 60 Hz steps, decoupled from the display refresh.
let last = 0;
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (shotName) return; // shot mode draws once below
  if (last === 0) last = now;
  let delta = now - last;
  last = now;
  if (delta > 250) delta = 250;
  accumulator += delta;
  time += 1;
  while (accumulator >= 1000 / 60) {
    accumulator -= 1000 / 60;
    if (screen === 'fight' && !paused) stepGame();
    else if (screen === 'title') { time += 0; }
    pressed.clear();
  }
  draw();
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, and stop.
  screen = stageShot(shotName, match);
  time = 120;
  draw();
  document.title = `shot:${shotName}`;
} else {
  backToTitle();
  requestAnimationFrame(frame);
}
