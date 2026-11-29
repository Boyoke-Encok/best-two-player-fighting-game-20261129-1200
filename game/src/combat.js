// Ember Clash — the match: rounds, timer, hit resolution, announcements.
// Owns both fighters, the round clock, hitstop and the particles the hits throw off.
// The engine knows nothing about keyboards or the canvas; main.js drives it.

import { ARENA, FIGHTERS, KO_SLOWMO_FRAMES, METER_MAX, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';
import { Fighter, STATE_IDLE, STATE_KO, STATE_WIN } from './fighter.js';
import { sfx } from './audio.js';

export const PHASE_INTRO = 'intro';   // "ROUND n" banner, fighters posing
export const PHASE_FIGHT = 'fight';   // the round is live
export const PHASE_ROUND_END = 'roundEnd'; // "K.O.!" / "TIME UP", slow beat
export const PHASE_MATCH_END = 'matchEnd'; // winner banner, rematch offered

/** A seeded RNG (mulberry32) so screenshot scenes replay exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Match {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.fighters = [
      new Fighter(FIGHTERS[0], 0, ARENA.left + 260),
      new Fighter(FIGHTERS[1], 1, ARENA.right - 260),
    ];
    this.round = 1;
    this.phase = PHASE_INTRO;
    this.phaseTime = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.announce = 'ROUND 1';
    this.announceTime = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.slowmo = 0;
    this.roundWinner = -1;
    this.matchWinner = -1;
    this.particles = [];
    this.floaters = []; // damage numbers
    this.events = [];   // what happened this step, for sound + tests
  }

  get timerSeconds() { return Math.max(0, Math.ceil(this.timerFrames / 60)); }

  startRound() {
    this.fighters[0].resetForRound(ARENA.left + 260);
    this.fighters[1].resetForRound(ARENA.right - 260);
    this.timerFrames = ROUND_SECONDS * 60;
    this.phase = PHASE_INTRO;
    this.phaseTime = 0;
    this.roundWinner = -1;
    this.announce = `ROUND ${this.round}`;
    this.announceTime = 0;
    this.particles = [];
    this.floaters = [];
    this.events = [];
  }

  /** Begin the next round, or end the match when someone has taken two rounds. */
  nextRound() {
    if (this.matchWinner >= 0) return;
    if (this.fighters[0].roundsWon >= ROUNDS_TO_WIN || this.fighters[1].roundsWon >= ROUNDS_TO_WIN) {
      this.matchWinner = this.fighters[0].roundsWon >= ROUNDS_TO_WIN ? 0 : 1;
      this.phase = PHASE_MATCH_END;
      this.phaseTime = 0;
      this.fighters[this.matchWinner].state = STATE_WIN;
      this.announce = `${this.fighters[this.matchWinner].def.name} WINS!`;
      this.announceTime = 0;
      sfx.roundWin();
      return;
    }
    this.round += 1;
    this.startRound();
  }

  /** One fixed step. `pads` is [pad0, pad1]; each pad is { left, right, jump, block, punch, kick, special }. */
  step(pads) {
    this.events = [];
    this.phaseTime += 1;
    if (this.announceTime < 10000) this.announceTime += 1;
    if (this.shake > 0) this.shake -= 1;

    if (this.phase === PHASE_INTRO) {
      if (this.phaseTime === 55) { this.announce = 'FIGHT!'; this.announceTime = 0; sfx.bell(); }
      if (this.phaseTime > 85) { this.phase = PHASE_FIGHT; this.phaseTime = 0; }
      for (const f of this.fighters) f.step({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, this.fighters[1 - f.index]);
      this.updateFx();
      return;
    }
    if (this.phase === PHASE_ROUND_END) {
      if (this.slowmo > 0) this.slowmo -= 1;
      if (this.phaseTime > 110) this.nextRound();
      for (const f of this.fighters) f.step({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, this.fighters[1 - f.index]);
      this.updateFx();
      return;
    }
    if (this.phase === PHASE_MATCH_END) {
      for (const f of this.fighters) f.step({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, this.fighters[1 - f.index]);
      this.updateFx();
      return;
    }

    // PHASE_FIGHT
    if (this.hitstop > 0) { this.hitstop -= 1; this.updateFx(); return; }
    this.timerFrames -= 1;
    if (this.timerFrames <= 0) { this.endRoundByTime(); this.updateFx(); return; }

    const [a, b] = this.fighters;
    // Fresh attack presses (edge-triggered by the caller through pad.punch etc.).
    if (pads[0].punch) a.startAttack('punch');
    if (pads[0].kick) a.startAttack('kick');
    if (pads[0].special) a.startAttack('special');
    if (pads[1].punch) b.startAttack('punch');
    if (pads[1].kick) b.startAttack('kick');
    if (pads[1].special) b.startAttack('special');

    a.step(pads[0], b);
    b.step(pads[1], a);
    this.resolveHit(a, b);
    this.resolveHit(b, a);
    this.updateFx();
  }

  /** One attacker's active hitbox against the other's body: damage, sparks, meter. */
  resolveHit(attacker, defender) {
    if (attacker.attack === null || attacker.attackHasHit) return;
    const box = attacker.activeHitBox();
    if (box === null) return;
    const body = defender.bodyBox();
    const overlap = box.x < body.x + body.width && box.x + box.width > body.x
      && box.y < body.y + body.height && box.y + box.height > body.y;
    if (!overlap) return;
    attacker.attackHasHit = true;
    const move = attacker.attack.def;
    const blocked = defender.state === 'block' && !defender.airborne;
    const damage = defender.takeHit(move, blocked);
    attacker.addMeter(move.meter);
    defender.addMeter(blocked ? 2 : move.meter * 0.6);
    this.hitstop = blocked ? 2 : 4;
    this.shake = blocked ? 3 : 6;
    const hx = defender.x - defender.facing * defender.width * 0.4;
    const hy = defender.y - defender.height * 0.62;
    this.spawnSparks(hx, hy, blocked ? '#9fd8ff' : attacker.def.accent, blocked ? 8 : 16);
    this.floaters.push({ x: hx, y: hy - 20, text: blocked ? 'BLOCK' : `-${damage}`, life: 45, color: blocked ? '#9fd8ff' : '#ffffff' });
    this.events.push({ type: blocked ? 'block' : 'hit', attacker: attacker.index, damage });
    if (blocked) sfx.block();
    else if (attacker.attack.name === 'kick') sfx.kick();
    else if (attacker.attack.name === 'special') sfx.special();
    else sfx.punch();
    if (defender.hp <= 0) this.endRoundByKo(attacker.index);
  }

  endRoundByKo(winnerIndex) {
    this.roundWinner = winnerIndex;
    this.fighters[winnerIndex].roundsWon += 1;
    this.phase = PHASE_ROUND_END;
    this.phaseTime = 0;
    this.slowmo = KO_SLOWMO_FRAMES;
    this.announce = 'K.O.!';
    this.announceTime = 0;
    sfx.ko();
    this.events.push({ type: 'ko', winner: winnerIndex });
  }

  endRoundByTime() {
    const [a, b] = this.fighters;
    this.roundWinner = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1);
    if (this.roundWinner >= 0) this.fighters[this.roundWinner].roundsWon += 1;
    this.phase = PHASE_ROUND_END;
    this.phaseTime = 0;
    this.announce = this.roundWinner >= 0 ? 'TIME UP!' : 'DRAW!';
    this.announceTime = 0;
    sfx.bell();
    this.events.push({ type: 'time', winner: this.roundWinner });
  }

  spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 2 + this.rng() * 7;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 14 + this.rng() * 12, maxLife: 26, color, size: 2 + this.rng() * 3,
      });
    }
  }

  updateFx() {
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 1; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.y -= 1.2; f.life -= 1; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }
}
