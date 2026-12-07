// Solstice Strikers — every tuning number in one place: the arena, the
// teams, the ball, the players, the match clock and the difficulty.
export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands; the HUD bar lives above it.
export const PITCH = {
  x: 96,
  y: 118,
  width: 1088,
  height: 540,
  line: '#f4f7f2',
  stripeA: '#2f9e4f',
  stripeB: '#2a8f47',
  surround: '#1d5c31',
};
export const GOAL = { depth: 26, mouth: 168, post: 5 };
export const MATCH_SECONDS = 120; // real seconds for a full 90-minute match
export const MATCH_MINUTES = 90;

export const BALL = {
  radius: 9,
  friction: 0.985, // per 60 Hz step, rolling on grass
  airFriction: 0.995,
  wallBounce: 0.62,
  maxSpeed: 980,
  kickSpeed: 520,
  passSpeed: 430,
  shootSpeed: 760,
  chipSpeed: 640,
  gravity: 1500, // pulls a rising shot back down (px/s^2)
  trapRadius: 26,
};

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 265,
  sprintSpeed: 335,
  sprintDrain: 34, // stamina per second while sprinting
  sprintRegen: 16, // stamina per second otherwise
  kickCooldown: 0.35,
  tackleRange: 30,
  tackleCooldown: 0.9,
};

// Azure (you) attack the right-hand goal; Ember attack the left.
export const TEAMS = [
  {
    id: 'AZU',
    name: 'Azure',
    short: 'AZU',
    attack: 1,
    kit: '#2f7fe0',
    kitDark: '#1d5cb0',
    trim: '#bfe0ff',
    skin: ['#f2c89b', '#e8b07e', '#c98d5f', '#8a5a34', '#f0c297'],
  },
  {
    id: 'EMB',
    name: 'Ember',
    short: 'EMB',
    attack: -1,
    kit: '#e0532f',
    kitDark: '#a83a1d',
    trim: '#ffd2a8',
    skin: ['#f2c89b', '#e8b07e', '#c98d5f', '#8a5a34', '#f0c297'],
  },
];

// Home spots (fractions of the pitch, before the attack direction is applied):
// goalkeeper, two defenders, two forwards.
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'GK' },
  { x: 0.28, y: 0.24, role: 'DF' },
  { x: 0.28, y: 0.76, role: 'DF' },
  { x: 0.55, y: 0.3, role: 'FW' },
  { x: 0.55, y: 0.7, role: 'FW' },
];

export const NAMES = {
  AZU: ['Mara', 'Juno', 'Pip', 'Sable', 'Rook'],
  EMB: ['Ash', 'Bram', 'Cleo', 'Dax', 'Ivo'],
};

// The crowd's mood: calm, buzzing, erupting.
export const CROWD = { calm: 0.12, buzz: 0.45, erupt: 1.0 };
