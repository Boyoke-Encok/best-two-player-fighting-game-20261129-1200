// Ember Clash — one fighter: its state machine, physics and attacks.
// States: idle, walk, jump, block, punch, kick, special, hit, ko, win, intro.
// A fighter never reads input itself; the engine hands it a control pad each step.

import { ARENA, GRAVITY, JUMP_SPEED, METER_MAX, MOVES, WALK_SPEED } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';
export const STATE_INTRO = 'intro';

export class Fighter {
  constructor(def, index, x) {
    this.def = def;
    this.index = index;
    this.x = x;
    this.y = ARENA.ground;
    this.vx = 0;
    this.vy = 0;
    this.facing = index === 0 ? 1 : -1;
    this.state = STATE_INTRO;
    this.stateTime = 0;      // frames spent in the current state
    this.attack = null;      // { name, def } while an attack is running
    this.attackHasHit = false;
    this.hp = 100;
    this.meter = 0;
    this.roundsWon = 0;
    this.flash = 0;          // white-hit-flash frames left
    this.walkCycle = 0;      // walk animation phase
    this.blocking = false;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get airborne() { return this.y < ARENA.ground; }
  get busy() {
    return this.state === STATE_HIT || this.state === STATE_KO || this.state === STATE_WIN
      || this.attack !== null;
  }
  get canAct() {
    return !this.busy && this.state !== STATE_INTRO && this.state !== STATE_JUMP;
  }

  resetForRound(x) {
    this.x = x;
    this.y = ARENA.ground;
    this.vx = 0;
    this.vy = 0;
    this.hp = 100;
    this.state = STATE_INTRO;
    this.stateTime = 0;
    this.attack = null;
    this.attackHasHit = false;
    this.flash = 0;
  }

  /** Start an attack; returns false when the fighter cannot (busy, no meter). */
  startAttack(name) {
    if (!this.canAct && this.state !== STATE_WALK && this.state !== STATE_IDLE) return false;
    if (this.attack !== null || this.state === STATE_HIT || this.state === STATE_KO) return false;
    const def = MOVES[name];
    if (!def) return false;
    if (name === 'special' && this.meter < METER_MAX) return false;
    if (name === 'special') this.meter = 0;
    this.attack = { name, def };
    this.state = name;
    this.stateTime = 0;
    this.attackHasHit = false;
    if (name === 'special') this.vx = this.facing * def.lunge;
    else this.vx = this.facing * def.lunge * 0.4;
    return true;
  }

  /** Take a hit: returns the damage actually dealt (chip through a block). */
  takeHit(move, blocked) {
    if (this.state === STATE_KO) return 0;
    const damage = blocked ? 1 : move.damage;
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.state = STATE_KO;
      this.stateTime = 0;
      this.attack = null;
      this.vy = -9;
      this.vx = -this.facing * 7;
    } else if (!blocked) {
      this.state = STATE_HIT;
      this.stateTime = 0;
      this.attack = null;
      this.vx = -this.facing * move.knockback * 0.35;
      this.flash = 5;
    } else {
      this.vx = -this.facing * 2.5;
    }
    return damage;
  }

  addMeter(amount) {
    this.meter = Math.min(METER_MAX, this.meter + amount);
  }

  /** One fixed step. `pad` is { left, right, jump, block, punch, kick, special }. */
  step(pad, foe) {
    this.stateTime += 1;
    if (this.flash > 0) this.flash -= 1;
    this.facing = foe.x >= this.x ? 1 : -1;

    if (this.state === STATE_KO) {
      this.vy += GRAVITY;
      this.y = Math.min(ARENA.ground, this.y + this.vy);
      if (this.y >= ARENA.ground) { this.vy = 0; this.vx *= 0.8; }
      this.x += this.vx;
      this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
      return;
    }
    if (this.state === STATE_WIN || this.state === STATE_INTRO) {
      if (this.state === STATE_INTRO && this.stateTime > 50) { this.state = STATE_IDLE; this.stateTime = 0; }
      return;
    }

    // An attack runs its own clock: startup, active, recovery, then idle.
    if (this.attack !== null) {
      const { def } = this.attack;
      const total = def.startup + def.active + def.recovery;
      if (this.stateTime >= total) {
        this.attack = null;
        this.state = STATE_IDLE;
        this.stateTime = 0;
        this.vx = 0;
      }
      this.applyPhysics();
      return;
    }

    if (this.state === STATE_HIT) {
      if (this.stateTime > 16) { this.state = STATE_IDLE; this.stateTime = 0; }
      this.applyPhysics();
      return;
    }

    // Ground control.
    if (this.airborne) {
      this.state = STATE_JUMP;
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= ARENA.ground) { this.y = ARENA.ground; this.vy = 0; this.state = STATE_IDLE; this.stateTime = 0; }
      this.x += this.vx;
    } else if (pad.block) {
      this.state = STATE_BLOCK;
      this.vx = 0;
    } else if (pad.jump) {
      this.vy = -JUMP_SPEED;
      this.y += this.vy;
      this.state = STATE_JUMP;
      this.vx = ((pad.right ? 1 : 0) - (pad.left ? 1 : 0)) * WALK_SPEED;
    } else if (pad.left || pad.right) {
      this.state = STATE_WALK;
      const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
      // Walking into the foe pushes, never through them.
      this.vx = dir * WALK_SPEED;
      this.walkCycle += 1;
      this.x += this.vx;
    } else {
      this.state = STATE_IDLE;
      this.vx = 0;
    }
    this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
    // Bodies never overlap: the nearer fighter is pushed back.
    const gap = (this.width + foe.width) / 2 - 6;
    if (Math.abs(this.x - foe.x) < gap && !this.airborne && !foe.airborne) {
      const push = (gap - Math.abs(this.x - foe.x)) / 2;
      const sign = this.x < foe.x ? -1 : 1;
      this.x += sign * push;
      foe.x -= sign * push;
      this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
      foe.x = Math.max(ARENA.left, Math.min(ARENA.right, foe.x));
    }
  }

  applyPhysics() {
    if (this.airborne) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= ARENA.ground) { this.y = ARENA.ground; this.vy = 0; }
    }
    this.x += this.vx;
    this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
    if (this.state !== STATE_HIT) this.vx *= 0.85;
  }

  /** Is the attack's fist/foot out right now, and where does it reach? */
  activeHitBox() {
    if (this.attack === null) return null;
    const { def } = this.attack;
    if (this.stateTime < def.startup || this.stateTime >= def.startup + def.active) return null;
    const reach = def.range;
    const front = this.x + this.facing * (this.width / 2);
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - this.height * 0.8,
      width: reach,
      height: 70,
    };
  }

  bodyBox() {
    return { x: this.x - this.width / 2, y: this.y - this.height, width: this.width, height: this.height };
  }
}
