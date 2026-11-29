// Stormforge Duel — the numbers every other module shares: the stage, the physics, the match
// rules, and the move table. A move's frames are startup (wind-up, cannot hit yet), active (can
// hit) and recovery (vulnerable, cannot act), so reach and recovery are what separate a jab from
// a roundhouse: light moves are quick and short, heavy moves reach far and hit hard but leave
// the attacker open, and each fighter's special spends spirit meter for a signature attack.

export const VIEW = { width: 1280, height: 800 };
export const GROUND_Y = 648; // the y of the arena floor, in canvas pixels
export const STAGE_LEFT = 64;
export const STAGE_RIGHT = 1216;
export const MIN_SEPARATION = 54; // fighters may never stand closer than this

export const GRAVITY = 2500; // px per second squared
export const JUMP_VELOCITY = 1010; // px per second upward
export const MAX_HEALTH = 100;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2; // best of three
export const SPECIAL_COST = 50; // spirit meter a special move spends
export const MAX_METER = 100;

export const STEP = 1 / 60; // fixed simulation step, seconds

/**
 * One move's data. `height` says where it strikes: 'high' sails over a crouching opponent,
 * 'low' slips under a standing block (it must be blocked crouching), 'mid' hits and is blocked
 * either way. `range` is how far in front of the fighter's chest the strike reaches.
 */
export const MOVES = {
  kael: {
    light: { name: 'Gale Jab', startup: 5, active: 3, recovery: 9, range: 84, damage: 5, height: 'mid', pushback: 130, hitstop: 3, meterGain: 7 },
    heavy: { name: 'Tempest Roundhouse', startup: 13, active: 4, recovery: 21, range: 116, damage: 11, height: 'high', pushback: 300, hitstop: 6, meterGain: 12 },
    low: { name: 'Sweeping Gust', startup: 8, active: 3, recovery: 15, range: 94, damage: 4, height: 'low', pushback: 110, hitstop: 3, meterGain: 6 },
    special: { name: 'Gale Crescent', startup: 12, active: 1, recovery: 24, range: 0, damage: 9, height: 'mid', pushback: 240, hitstop: 5, meterGain: 4, projectileSpeed: 640 },
  },
  bruna: {
    light: { name: 'Forge Hook', startup: 6, active: 3, recovery: 11, range: 78, damage: 6, height: 'mid', pushback: 150, hitstop: 3, meterGain: 7 },
    heavy: { name: 'Anvil Drop', startup: 15, active: 4, recovery: 25, range: 98, damage: 13, height: 'mid', pushback: 340, hitstop: 7, meterGain: 13 },
    low: { name: 'Slag Sweep', startup: 9, active: 3, recovery: 16, range: 88, damage: 5, height: 'low', pushback: 120, hitstop: 3, meterGain: 6 },
    special: { name: 'Ember Rush', startup: 10, active: 12, recovery: 20, range: 66, damage: 12, height: 'mid', pushback: 320, hitstop: 6, meterGain: 4, dashSpeed: 780, dashDistance: 300 },
  },
};

/** The two fighters: distinct silhouettes, colours and temperaments, drawn by fighter.js. */
export const FIGHTER_DEFS = {
  kael: {
    id: 'kael',
    name: 'KAEL',
    title: 'the Gale Monk',
    height: 190,
    shoulderWidth: 34,
    walkSpeed: 272,
    colors: {
      skin: '#e8b08a', hair: '#123a4d', hairAccent: '#2fd4c4',
      cloth: '#12a594', clothDark: '#0b6e63', pants: '#22304a', sash: '#f2b63c',
      limb: '#0e7c74', accent: '#7df0e2', scarf: '#e8f4f2',
    },
  },
  bruna: {
    id: 'bruna',
    name: 'BRUNA',
    title: 'the Ember Smith',
    height: 176,
    shoulderWidth: 48,
    walkSpeed: 238,
    colors: {
      skin: '#c97e56', hair: '#1c1410', hairAccent: '#ff7a2f',
      cloth: '#b3372a', clothDark: '#77221b', pants: '#33261e', sash: '#57606e',
      limb: '#93302a', accent: '#ffb03a', scarf: '#57606e',
    },
  },
};

export const PLAYER_ONE_KEYS = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG' };
export const PLAYER_TWO_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'KeyK', heavy: 'KeyL' };
