export const CELL = 40;
export const COLS = 20;
export const ROWS = 15;
export const WIDTH = COLS * CELL;
export const HEIGHT = ROWS * CELL;

export const PATH_WAYPOINTS = [
  { x: -20, y: 300 },
  { x: 220, y: 300 },
  { x: 220, y: 140 },
  { x: 460, y: 140 },
  { x: 460, y: 340 },
  { x: 660, y: 340 },
  { x: 660, y: 180 },
  { x: 820, y: 180 },
];

export const TOWER_TYPES = [
  {
    id: 'laser',
    name: 'Laser',
    cost: 1,
    baseDamage: 12,
    baseRange: 160,
    fireRate: 0.3,
    color: '#00ff88',
    glowColor: 'rgba(0, 255, 136, 0.3)',
    desc: 'Fast attack, reliable DPS',
    splash: 0,
    slow: 0,
  },
  {
    id: 'cannon',
    name: 'Cannon',
    cost: 2,
    baseDamage: 35,
    baseRange: 140,
    fireRate: 1.2,
    color: '#ffaa00',
    glowColor: 'rgba(255, 170, 0, 0.3)',
    desc: 'Splash damage, slow attack',
    splash: 50,
    slow: 0,
  },
  {
    id: 'sniper',
    name: 'Sniper',
    cost: 3,
    baseDamage: 70,
    baseRange: 290,
    fireRate: 2.0,
    color: '#ff00ff',
    glowColor: 'rgba(255, 0, 255, 0.3)',
    desc: 'Extreme range, high damage',
    splash: 0,
    slow: 0,
  },
  {
    id: 'pulse',
    name: 'Pulse',
    cost: 2,
    baseDamage: 6,
    baseRange: 125,
    fireRate: 0.25,
    color: '#00ddff',
    glowColor: 'rgba(0, 221, 255, 0.3)',
    desc: 'Slows enemies, fast fire',
    splash: 0,
    slow: 0.5,
  },
  {
    id: 'missile',
    name: 'Missile',
    cost: 3,
    baseDamage: 45,
    baseRange: 220,
    fireRate: 1.8,
    color: '#ff4400',
    glowColor: 'rgba(255, 68, 0, 0.3)',
    desc: 'Splash, long range',
    splash: 60,
    slow: 0,
  },
];

export const ENEMY_TYPES = {
  drone: {
    id: 'drone',
    health: 50,
    speed: 80,
    reward: 5,
    color: '#ff4455',
    size: 10,
    sprite: 'ant',
  },
  scout: {
    id: 'scout',
    health: 30,
    speed: 140,
    reward: 8,
    color: '#ff8800',
    size: 8,
    sprite: 'boar',
  },
  heavy: {
    id: 'heavy',
    health: 150,
    speed: 50,
    reward: 15,
    color: '#cc0044',
    size: 14,
    sprite: 'bull',
  },
  boss: {
    id: 'boss',
    health: 400,
    speed: 40,
    reward: 50,
    color: '#ff00ff',
    size: 18,
    sprite: 'rhino',
  },
};

export const PLACEMENT_POINTS = [
  { col: 13, row: 0, x: 577, y: 60 },
  { col: 13, row: 0, x: 340, y: 58 },
  { col: 6, row: 2, x: 261, y: 60 },
  { col: 0, row: 2, x: 63, y: 140 },
  { col: 19, row: 1, x: 544, y: 185 },  
  { col: 3, row: 4, x: 142, y: 220 },
  { col: 15, row: 4, x: 576, y: 260 },  
  { col: 1, row: 6, x: 377, y: 262 },
  { col: 10, row: 8, x: 307, y: 380 },
  { col: 13, row: 11, x: 737, y: 462 },
  { col: 0, row: 10, x: 309, y: 500 },

];

export function getWaveConfig(wave) {
  const count = 3 + wave * 2;
  const interval = Math.max(0.4, 1.2 - wave * 0.05);

  const enemies = [];
  for (let i = 0; i < count; i++) {
    if (wave >= 5 && Math.random() < 0.1) {
      enemies.push('boss');
    } else if (wave >= 3 && Math.random() < 0.25) {
      enemies.push('heavy');
    } else if (wave >= 2 && Math.random() < 0.35) {
      enemies.push('scout');
    } else {
      enemies.push('drone');
    }
  }
  return { enemies, interval };
}
