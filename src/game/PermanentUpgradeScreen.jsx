import { useState } from 'react';
import { TOWER_TYPES } from './constants';
import { getGameData, purchaseUpgrade, getUpgradeCost } from './storage';
import { towerIcons } from './images';

export default function PermanentUpgradeScreen({ onStart }) {
  const [gameData, setGameData] = useState(() => getGameData());

  const handleUpgrade = (towerType) => {
    const currentLevel = gameData.upgrades[towerType.id] || 0;
    const cost = getUpgradeCost(towerType.cost, currentLevel);
    if (gameData.crystals < cost) return;
    if (!purchaseUpgrade(towerType.id, cost)) return;
    setGameData(getGameData());
  };

  return (
    <div className="upgrade-screen">
      <div className="upgrade-screen-box">
        <h1 className="upgrade-screen-title">LUNAR DEFENSE</h1>
        <p className="upgrade-screen-sub">Permanent Upgrades</p>

        <div className="upgrade-crystals">
          <span className="crystal-icon">◇</span>
          <span className="crystal-count">{gameData.crystals}</span>
          <span className="crystal-lbl">CRYSTALS</span>
        </div>

        <div className="upgrade-grid">
          {TOWER_TYPES.map((t) => {
            const level = gameData.upgrades[t.id] || 0;
            const cost = getUpgradeCost(t.cost, level);
            const canAfford = gameData.crystals >= cost;

            return (
              <div key={t.id} className="upgrade-card" style={{ borderColor: t.color }}>
                <div className="upgrade-card-head">
                  <img src={towerIcons[t.id]} className="upgrade-icon-img" alt={t.name} />
                  <span className="upgrade-name">{t.name}</span>
                  <span className="upgrade-lvl">Lv{level}</span>
                </div>
                <div className="upgrade-stats">
                  <span>DMG +{level * 50}%</span>
                  <span>RNG +{level * 15}%</span>
                  {t.splash > 0 && <span>SPL +{level * 10}%</span>}
                  {t.slow > 0 && <span>SLW {Math.round(t.slow * 100)}%</span>}
                </div>
                <button
                  className="upgrade-btn"
                  style={{ borderColor: canAfford ? t.color : '#333' }}
                  onClick={() => handleUpgrade(t)}
                  disabled={!canAfford}
                >
                  UPGRADE — {cost}◇
                </button>
              </div>
            );
          })}
        </div>

        <button className="upgrade-start" onClick={onStart}>
          START GAME
        </button>
      </div>
    </div>
  );
}
