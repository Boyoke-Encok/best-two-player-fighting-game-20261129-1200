// Ember Clash — shared constants: arena, fighter stats, moves, keys.
// One file, one job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 720 };
export const ARENA = { left: 70, right: 1210, ground: 620 };
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;

export const GRAVITY = 0.75;
export const WALK_SPEED = 4.4;
export const JUMP_SPEED = 14.5;

// A move: how long before it can hit, how long it stays out, how long you are
// stuck after it, how far it reaches, how hard it lands, and what it builds.
export const MOVES = {
  punch:   { startup: 5,  active: 4,  recovery: 10, range: 100, damage: 6,  hitstun: 14, knockback: 5,  meter: 9,  lunge: 2 },
  kick:    { startup: 9,  active: 5,  recovery: 17, range: 135, damage: 10, hitstun: 19, knockback: 10, meter: 13, lunge: 4 },
  special: { startup: 13, active: 6,  recovery: 22, range: 175, damage: 18, hitstun: 27, knockback: 18, meter: 0,  lunge: 9 },
};
export const BLOCK_CHIP = 1;        // damage that leaks through a block
export const METER_MAX = 100;
export const HITSTOP_FRAMES = 4;    // freeze on a clean hit, so it lands
export const KO_SLOWMO_FRAMES = 45; // slow-motion beat on a K.O.

// The two fighters: original characters, colours and silhouettes.
export const FIGHTERS = [
  {
    id: 'kira', name: 'KIRA', title: 'Ember Fist',
    body: '#e8442e', dark: '#8f1d12', trim: '#ffb347', skin: '#f2c29b',
    hair: '#2b1a12', accent: '#ff6b35', height: 196, width: 62,
  },
  {
    id: 'bram', name: 'BRAM', title: 'Storm Guard',
    body: '#2e6fe8', dark: '#122f6b', trim: '#7fd4ff', skin: '#c98d5f',
    hair: '#101623', accent: '#37e0ff', height: 206, width: 72,
  },
];

// Keyboard: P1 on the left hand, P2 on the right hand / arrows.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' },
};
