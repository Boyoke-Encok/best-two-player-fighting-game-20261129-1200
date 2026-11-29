// Ember Clash — screenshot scenes behind ?shot=title|fight|ko.
// Each scene plays the real rules forward from a fresh match with a seeded CPU
// brain on both sides, so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { Match, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END, mulberry32 } from './combat.js';
import { makeCpuBrain } from './ai.js';
import { STATE_KO } from './fighter.js';

const EMPTY_PAD = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };

/**
 * Set `match` to the named scene and return the screen to draw over it:
 * title (fighters posing behind the menu), fight (a hit landing mid-round),
 * ko (a round just ended by K.O.). Any other name is title.
 */
export function stageShot(name, match) {
  if (name === 'fight') return stageFight(match);
  if (name === 'ko') return stageKo(match);
  return stageTitle(match);
}

function stageTitle(match) {
  // A few seconds of idle posing so the fighters breathe behind the menu.
  match.startRound();
  match.phase = PHASE_FIGHT;
  for (let i = 0; i < 90; i += 1) match.step([EMPTY_PAD, EMPTY_PAD]);
  match.phase = 'title';
  match.announce = '';
  return 'title';
}

function stageFight(match) {
  match.startRound();
  const rng = mulberry32(20261129);
  const brain0 = makeCpuBrain(rng, 0.9);
  const brain1 = makeCpuBrain(rng, 0.9);
  // Fast-forward the "ROUND 1 / FIGHT!" intro first: the loop below only counts
  // once the round is live, or it would stop on the very first step.
  for (let i = 0; i < 90; i += 1) match.step([EMPTY_PAD, EMPTY_PAD]);
  // Play until a hit has just landed (sparks + damage number still on screen),
  // so the frame shows a punch connecting, not two fighters staring.
  for (let i = 0; i < 60 * 40; i += 1) {
    const pads = [brain0(match.fighters[0], match.fighters[1]), brain1(match.fighters[1], match.fighters[0])];
    match.step(pads);
    if (match.phase !== PHASE_FIGHT) break;
    const justHit = match.events.some((e) => e.type === 'hit');
    if (justHit && match.particles.length > 0) {
      // Let the spark burst bloom for a few frames, then freeze.
      for (let j = 0; j < 4; j += 1) match.updateFx();
      break;
    }
  }
  return 'fight';
}

function stageKo(match) {
  match.startRound();
  const rng = mulberry32(777);
  const brain0 = makeCpuBrain(rng, 1.0);
  const brain1 = makeCpuBrain(rng, 0.7); // the weaker side loses
  let steps = 0;
  while (match.phase !== PHASE_ROUND_END && match.phase !== PHASE_MATCH_END && steps < 60 * 120) {
    const pads = [brain0(match.fighters[0], match.fighters[1]), brain1(match.fighters[1], match.fighters[0])];
    match.step(pads);
    steps += 1;
  }
  // If the timer ran out without a K.O., soften the loser up and finish the job.
  if (match.phase === PHASE_FIGHT) {
    const loser = match.fighters[0].hp <= match.fighters[1].hp ? 0 : 1;
    match.fighters[loser].hp = 1;
    match.fighters[loser].state = 'idle';
    let guard = 0;
    while (match.phase === PHASE_FIGHT && guard < 600) {
      const pads = [brain0(match.fighters[0], match.fighters[1]), brain1(match.fighters[1], match.fighters[0])];
      match.step(pads);
      guard += 1;
    }
  }
  // Hold the K.O. banner up: rewind the round-end clock so it stays on screen.
  match.phaseTime = 12;
  match.announce = 'K.O.!';
  match.announceTime = 6;
  // Make sure the loser is visibly down.
  const loser = match.fighters.find((f) => f.state === STATE_KO);
  if (loser) loser.stateTime = 5;
  return 'ko';
}
