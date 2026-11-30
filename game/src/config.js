// Tunables for Lanternfall: Warden of the Ember Vale. One place for every number the
// other modules share, so balance lives here and nowhere else.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1800;

// The day/night cycle: 90 s of daylight, 60 s of night, 150 s a full day.
export const DAY_LEN = 90;
export const NIGHT_LEN = 60;
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;
export const DUSK_START = 74;
export const DAWN_START = 0;

// Movement and combat.
export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const DASH_SPEED = 540;
export const DASH_TIME = 0.18;
export const DASH_COOLDOWN = 1.6;
export const GATHER_RANGE = 96;
export const SWING_RANGE = 100;
export const SWING_ARC = 1.9;
export const SWING_COOLDOWN = 0.38;
export const HURT_COOLDOWN = 0.9;

// Survival drains, per second.
export const HUNGER_DRAIN = 0.34;
export const STARVE_DRAIN = 2.2;
export const CAMPFIRE_REGEN = 3.0;
export const REGEN_HUNGER_FLOOR = 45;

// Light radii (world pixels).
export const LIGHT_TORCH = 150;
export const LIGHT_CAMPFIRE = 210;
export const LIGHT_LANTERN = 185;
export const LIGHT_MOON = 0;

// Creatures.
export const WISP_HP = 30;
export const WISP_SPEED = 88;
export const WISP_TOUCH = 8;
export const WISP_SPAWN_INTERVAL = 2.6;
export const BOAR_HP = 34;
export const BOAR_SPEED = 62;
export const BOAR_CHARGE_SPEED = 205;
export const BOAR_TOUCH = 12;

// Node yields and hit points: [hits to clear, yield per hit].
export const NODE_DEFS = {
  tree: { hits: 3, yield: 2, item: 'wood', respawn: 45, label: 'Pine' },
  rock: { hits: 3, yield: 2, item: 'stone', respawn: 50, label: 'Rock' },
  bush: { hits: 1, yield: 3, item: 'berries', respawn: 25, label: 'Berry Bush' },
  vent: { hits: 2, yield: 2, item: 'ember', respawn: 35, label: 'Ember Vent' },
  grass: { hits: 1, yield: 2, item: 'fiber', respawn: 18, label: 'Embergrass' },
};

// Food values (hunger restored).
export const FOOD = { berries: 18, meat: 12, meal: 45 };
export const BANDAGE_HEAL = 30;

// Hotbar slots, in order: 1 torch, 2 berries, 3 meal, 4 bandage, 5 meat.
export const HOTBAR = ['torch', 'berries', 'meal', 'bandage', 'meat'];

// Palette: ember, violet dusk, moss green.
export const PALETTE = {
  groundDay: '#4a6b3a',
  groundDusk: '#3d5238',
  groundNight: '#1c2b26',
  groundDeep: '#223d2c',
  pine: '#2c5a34',
  pineDark: '#1e4025',
  pineSnow: '#7fae72',
  rock: '#8d8f96',
  rockDark: '#5c5e66',
  ember: '#ff9a3c',
  emberHot: '#ffd23c',
  emberDim: '#b4551f',
  wisp: '#b78cff',
  wispCore: '#e6d6ff',
  boar: '#7a5230',
  boarDark: '#54371f',
  pond: '#3d7d8c',
  pondDeep: '#2a5a68',
  playerCloak: '#6b4a8f',
  playerCloakDark: '#4a3263',
  skin: '#e8c39a',
  hudBg: 'rgba(16, 12, 28, 0.72)',
  hudBorder: '#8a6fd0',
  hudText: '#f2e9ff',
  hudDim: '#b9a8d9',
  gold: '#ffd23c',
};
