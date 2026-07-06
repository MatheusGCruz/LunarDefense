const KEY = 'neon_defense';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function save(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function getGameData() {
  return load() || { crystals: 0, matchCount: 0, upgrades: {} };
}

export function saveGameResult(kills, points) {
  const data = getGameData();
  const earned = Math.ceil(kills + points);
  data.crystals += earned;
  data.matchCount += 1;
  save(data);
  return { earned, total: data.crystals, matchCount: data.matchCount };
}

export function purchaseUpgrade(towerId, cost) {
  const data = getGameData();
  if (data.crystals < cost) return false;
  data.crystals -= cost;
  data.upgrades[towerId] = (data.upgrades[towerId] || 0) + 1;
  save(data);
  return true;
}

export function addCrystals(amount) {
  const data = getGameData();
  data.crystals += amount;
  save(data);
  return { earned: amount, total: data.crystals };
}

export function getUpgradeCost(towerCost, currentLevel) {
  return 10 * towerCost * Math.pow(2, currentLevel);
}
