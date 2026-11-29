// Ember Clash — the CPU brain: one job, decide a control pad for a fighter each step.
// It walks into range, picks a move by distance, blocks an incoming attack sometimes,
// jumps to close space now and then, and fires its special the moment the meter is full.
// `rng` is injected so screenshot scenes replay the same fight every time.

import { METER_MAX } from './config.js';

export function makeCpuBrain(rng, skill = 0.75) {
  let thinkIn = 0;
  let plan = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };

  return function decide(me, foe) {
    thinkIn -= 1;
    if (thinkIn > 0) return plan;
    thinkIn = 5 + Math.floor(rng() * 5);
    const next = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const foeAttacking = foe.attack !== null && foe.stateTime < foe.attack.def.startup + foe.attack.def.active;

    // Block an incoming swing when close enough to read it.
    if (foeAttacking && distance < 220 && rng() < 0.55 * skill) {
      next.block = true;
      plan = next;
      return plan;
    }
    // Full meter: burn the special when it can reach.
    if (me.meter >= METER_MAX && distance < 200 && rng() < 0.8) {
      next.special = true;
      plan = next;
      return plan;
    }
    // In range: pick a move by distance — kick from further out, punch up close.
    if (distance < 115) {
      if (rng() < 0.55) next.punch = true;
      else if (rng() < 0.6) next.kick = true;
      else next.block = rng() < 0.3;
    } else if (distance < 160) {
      if (rng() < 0.5) next.kick = true;
      else next[toward] = true;
    } else {
      next[toward] = true;
      if (rng() < 0.08) next.jump = true; // hop forward to close the gap
    }
    // A little human wobble: sometimes just hold ground.
    if (rng() < 0.06) { next.left = false; next.right = false; next.jump = false; }
    plan = next;
    return plan;
  };
}
