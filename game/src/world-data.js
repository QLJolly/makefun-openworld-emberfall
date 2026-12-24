// world-data.js — the vale itself: size, landmarks, roads, people, water.
// Pure data + geography helpers; nothing here draws or moves.

export const WORLD = { w: 3600, h: 2400 };

export const LANDMARKS = [
  { id: 'town',        name: 'Emberfall Town',   x: 720,  y: 1480, icon: '⌂', color: '#e4572e' },
  { id: 'windmill',    name: 'Miller’s Windmill', x: 1080, y: 930,  icon: '✦', color: '#f2a541' },
  { id: 'ruins',       name: 'Sunken Ruins',     x: 1780, y: 620,  icon: '♜', color: '#9b7ede' },
  { id: 'observatory', name: 'Starwatch Observatory', x: 2920, y: 500, icon: '☾', color: '#4f7ddf' },
  { id: 'lighthouse',  name: 'Gullcry Lighthouse', x: 430, y: 1990, icon: '♖', color: '#e23e57' },
  { id: 'harbor',      name: 'Saltwind Harbor',  x: 1480, y: 2020, icon: '⚓', color: '#1b9aaa' },
  { id: 'oasis',       name: 'Oasis Market',     x: 3050, y: 1600, icon: '☀', color: '#d98e04' },
  { id: 'cave',        name: 'Crystal Cave',     x: 1450, y: 420,  icon: '◆', color: '#37c8d9' },
];

// Road polylines. The dashed gold route in-game follows your objective,
// while these sandy roads are how the vale is actually crossed.
export const ROADS = [
  [[720,1480],[880,1240],[1080,930],[1400,760],[1780,620],[2300,540],[2920,500]], // north arc
  [[720,1480],[560,1720],[430,1990]],                                            // to lighthouse
  [[720,1480],[1080,1660],[1480,2020],[1980,1900],[2480,1830],[3050,1600]],      // harbor → oasis
  [[1080,930],[1700,900],[2350,1060],[3050,1180],[3050,1600]],                   // east road
  [[1480,2020],[1500,1780],[1700,1500],[1780,620]],                              // harbor → ruins trail
];

// Wooden bridges where roads cross the river (walkable, drivable).
export const BRIDGES = [
  { x: 2480, y: 1830, angle: -0.12 },
  { x: 2350, y: 1060, angle: 0.10 },
];

export const NPCS = [
  { id: 'mara',  name: 'Elder Mara',    role: 'Village Elder',   x: 770,  y: 1440, color: '#8e44ad', hair: '#e8e8e8', quest: true },
  { id: 'finn',  name: 'Keeper Finn',   role: 'Lighthouse Keeper', x: 500, y: 1930, color: '#e23e57', hair: '#5b3a29', quest: true },
  { id: 'lyra',  name: 'Astronomer Lyra', role: 'Starwatcher',   x: 2860, y: 580,  color: '#4f7ddf', hair: '#22223b', quest: true },
  { id: 'bram',  name: 'Miller Bram',   role: 'Miller',          x: 1140, y: 990,  color: '#f2a541', hair: '#7a4a21', quest: false },
  { id: 'sef',   name: 'Merchant Sef',  role: 'Oasis Trader',    x: 2990, y: 1660, color: '#d98e04', hair: '#1d1d1d', quest: false },
  { id: 'pip',   name: 'Pip',           role: 'Errand Runner',   x: 640,  y: 1560, color: '#2a9d8f', hair: '#3b2314', wander: 130 },
  { id: 'noor',  name: 'Noor',          role: 'Baker',           x: 830,  y: 1400, color: '#ef476f', hair: '#201510', wander: 90 },
  { id: 'tomas', name: 'Tomas',         role: 'Ferryman',        x: 1420, y: 1960, color: '#1b9aaa', hair: '#6b4f2a', wander: 110 },
  { id: 'wren',  name: 'Wren',          role: 'Cartwright',      x: 900,  y: 1580, color: '#6a994e', hair: '#8a5a2b', wander: 80 },
  { id: 'asha',  name: 'Asha',          role: 'Dune Guide',      x: 3120, y: 1520, color: '#bc6c25', hair: '#141414', wander: 120 },
];

export const COIN_SPOTS = [
  [880,1240],[1080,860],[1400,700],[1780,760],[2050,560],[2580,520],[2920,640],
  [560,1720],[430,1860],[1080,1660],[1480,1900],[1980,1900],[2480,1750],
  [3050,1450],[1700,900],[2350,980],[1450,520],[720,1330],[3300,1750],[350,1500],
];

// Glowshards only appear once Keeper Finn asks for them (quest stage 2+).
export const SHARD_SPOTS = [
  [1660,560],[1900,540],[1780,700],[1620,690],[1950,680],
];

// The three signal beacons Lyra asks you to light (quest stage 5).
export const BEACONS = [
  { id: 'windmill', name: 'Windmill Beacon', x: 1010, y: 1010 },
  { id: 'harbor',   name: 'Harbor Beacon',   x: 1560, y: 2070 },
  { id: 'oasis',    name: 'Oasis Beacon',    x: 3130, y: 1680 },
];

// --- geography -------------------------------------------------------------
export function coastY(x) {
  return 2075 + 55 * Math.sin(x / 390) + 28 * Math.sin(x / 137 + 1.7);
}

const LAKE = { x: 2380, y: 1500, rx: 430, ry: 250 };
const RIVER = [[2380, 1260], [2440, 1560], [2480, 1830], [2540, 2140]];

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function isBridge(x, y) {
  return BRIDGES.some(b => Math.abs(x - b.x) < 95 && Math.abs(y - b.y) < 42);
}

export function isWater(x, y) {
  if (isBridge(x, y)) return false;
  if (y > coastY(x)) return true;                                    // southern sea
  const lx = (x - LAKE.x) / LAKE.rx, ly = (y - LAKE.y) / LAKE.ry;
  if (lx * lx + ly * ly < 1) return true;                            // Mirror Lake
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    if (distToSegment(x, y, ax, ay, bx, by) < 52) return true;      // river
  }
  return false;
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (y > coastY(x) - 70) return 'beach';
  const lx = (x - LAKE.x) / (LAKE.rx + 60), ly = (y - LAKE.y) / (LAKE.ry + 60);
  if (lx * lx + ly * ly < 1) return 'beach';
  if (y < 360 + 90 * Math.sin(x / 500)) return 'snow';
  if (x > 2620 + 150 * Math.sin(y / 310 + 1.2) && y > 780 + 90 * Math.sin(x / 420)) return 'desert';
  const forestEdge = 1050 + 130 * Math.sin(x / 380 + 0.6);
  if ((x < 1500 && y < forestEdge) || (x >= 1500 && x < 2300 && y < 760 + 90 * Math.sin(x / 340))) return 'forest';
  return 'meadow';
}

// Solid circles the player/cart cannot walk through (buildings, towers).
export const SOLIDS = [
  { x: 640, y: 1400, r: 52 }, { x: 820, y: 1380, r: 52 }, { x: 600, y: 1580, r: 50 },
  { x: 850, y: 1560, r: 50 }, { x: 720, y: 1300, r: 46 }, { x: 720, y: 1480, r: 30 }, // town + well
  { x: 1080, y: 930, r: 46 },   // windmill
  { x: 430, y: 1990, r: 40 },   // lighthouse
  { x: 2920, y: 500, r: 62 },   // observatory
  { x: 1450, y: 420, r: 70 },   // cave cliff
];

export function landmark(id) { return LANDMARKS.find(l => l.id === id); }
