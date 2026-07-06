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
  return load() || { crystals: 0, matchCount: 0, upgrades: {}, nukeCount: 0 };
}

export function getNukeCount() {
  return getGameData().nukeCount || 0;
}

export function incrementNukeCount() {
  const data = getGameData();
  data.nukeCount = (data.nukeCount || 0) + 1;
  save(data);
  return data.nukeCount;
}

export function spendCrystals(amount) {
  const data = getGameData();
  if (data.crystals < amount) return false;
  data.crystals -= amount;
  save(data);
  return true;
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

export function saveGameRecord(record) {
  const data = getGameData();
  data.records = data.records || [];
  data.records.push(record);
  data.records.sort((a, b) => b.wave - a.wave);
  data.records = data.records.slice(0, 5);
  save(data);
  return data.records;
}

export function getTopRecords() {
  return (getGameData().records || []).slice(0, 5);
}

export function getBestWave() {
  const records = getTopRecords();
  return records.length > 0 ? records[0].wave : 0;
}
