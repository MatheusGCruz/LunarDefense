import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './Engine';
import { TOWER_TYPES } from './constants';
import { getGameData, saveGameResult, addCrystals } from './storage';
import { towerIcons } from './images';
import { stopBGM } from './sounds';
import PermanentUpgradeScreen from './PermanentUpgradeScreen';

export default function GameBoard() {
  const [phase, setPhase] = useState('upgrade');
  const [permUpgrades, setPermUpgrades] = useState(() => getGameData().upgrades);
  const [gameResult, setGameResult] = useState(null);
  const [gameKey, setGameKey] = useState(0);

  const handleStartGame = useCallback(() => {
    setPermUpgrades(getGameData().upgrades);
    setPhase('playing');
  }, []);

  const handleGameOver = useCallback((kills, points, wave) => {
    stopBGM();
    const result = saveGameResult(kills, points);
    result.wave = wave;
    result.kills = kills;
    result.points = points;
    setGameResult(result);
    setPhase('gameover');
  }, []);

  const handlePlayAgain = useCallback(() => {
    window.location.reload();
  }, []);

  if (phase === 'upgrade') {
    return <PermanentUpgradeScreen onStart={handleStartGame} />;
  }

  if (phase === 'gameover' && gameResult) {
    return (
      <div className="end-overlay">
        <div className="end-box">
          <h2 className="end-title">GAME OVER</h2>
          <p className="end-match">Game+{gameResult.matchCount}</p>
          <div className="end-stats">
            <div>Wave Reached: <strong>{gameResult.wave}</strong></div>
            <div>Total Kills: <strong>{gameResult.kills}</strong></div>
            <div>Points Left: <strong>{gameResult.points}</strong></div>
          </div>
          <div className="end-crystals">
            <span className="crystal-icon">◇</span>
            <span className="end-earned">+{gameResult.earned}</span>
            <span className="end-total">Total: {gameResult.total}</span>
          </div>
          <button className="end-restart" onClick={handlePlayAgain}>PLAY AGAIN</button>
        </div>
      </div>
    );
  }

  return (
    <GameScalingWrapper>
      <GameInner
        key={gameKey}
        permUpgrades={permUpgrades}
        onGameOver={handleGameOver}
        totalKills={0}
        crystals={getGameData().crystals}
      />
    </GameScalingWrapper>
  );
}

function GameScalingWrapper({ children }) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const updateScale = () => {
      const sx = window.innerWidth / 1080;
      const sy = window.innerHeight / 680;
      setScale(Math.min(sx, sy) * 0.9);
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  return (
    <div style={{
      width: '100vw', height: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
    }}>
      <div style={{
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
      }}>
        {children}
      </div>
    </div>
  );
}

function GameInner({ permUpgrades, onGameOver, crystals }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [state, setState] = useState({
    points: 10,
    lives: 20,
    wave: 0,
    kills: 0,
    waveCountdown: 0,
    isWaveActive: false,
    gameOver: false,
    towers: [],
  });
  const [selectedTowerId, setSelectedTowerId] = useState(null);
  const [totalCrystals, setTotalCrystals] = useState(crystals);
  const endedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = new GameEngine(canvas);
    engine.setPermUpgrades(permUpgrades);
    engine.onStateChange = (s) => {
      setState(s);
      if (s.gameOver && !endedRef.current) {
        endedRef.current = true;
        onGameOver(s.kills, s.points, s.wave);
      }
    };
    engine.onCrystalBonus = (amount) => {
      const result = addCrystals(amount);
      setTotalCrystals(result.total);
    };
    engine.start();
    engineRef.current = engine;
    return () => { engine.destroy(); stopBGM(); };
  }, []);

  const handleSelectTower = useCallback((towerType) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (selectedTowerId === towerType.id) {
      engine.selectTowerType(null);
      setSelectedTowerId(null);
    } else {
      engine.selectTowerType(towerType);
      setSelectedTowerId(towerType.id);
    }
  }, [selectedTowerId]);

  const handleStartWave = useCallback(() => {
    if (engineRef.current) engineRef.current.startWave();
  }, []);

  const selectedTowerType = TOWER_TYPES.find(t => t.id === selectedTowerId);
  const totalKills = state.towers.reduce((s, t) => s + t.kills, 0);
  const hasCrystals = permUpgrades && Object.values(permUpgrades).some(v => v > 0);

  return (
    <div className="game-wrapper">
      <div className="header">
        <h1 className="header-title">LUNAR DEFENSE</h1>
        <div className="header-stats">
          <div className="hstat">
            <span className="hstat-icon">◆</span>
            <span className="hstat-val">{state.points}</span>
            <span className="hstat-lbl">POINTS</span>
          </div>
          <div className="hstat">
            <span className="hstat-icon">♥</span>
            <span className="hstat-val">{state.lives}</span>
            <span className="hstat-lbl">LIVES</span>
          </div>
          <div className="hstat">
            <span className="hstat-icon">⚔</span>
            <span className="hstat-val">{state.wave}</span>
            <span className="hstat-lbl">WAVE</span>
          </div>
          <div className="hstat">
            <span className="hstat-icon">☠</span>
            <span className="hstat-val">{totalKills}</span>
            <span className="hstat-lbl">KILLS</span>
          </div>
          <div className="hstat">
            <span className="hstat-icon">◇</span>
            <span className="hstat-val">{totalCrystals}</span>
            <span className="hstat-lbl">CRYSTALS</span>
          </div>
        </div>
        <button
          className="start-btn"
          onClick={handleStartWave}
          disabled={state.isWaveActive || state.gameOver || state.wave > 0}
        >
          {state.wave === 0 ? 'START' : 'IN PROGRESS'}
        </button>
      </div>

      <div className="game-area">
        <canvas ref={canvasRef} className="game-canvas" />
        <aside className="sidebar">
          <h2>ACTIVE TOWERS</h2>
          {state.towers.length === 0 ? (
            <p className="info-text">Place towers to see upgrade progress</p>
          ) : (
            <div className="tower-list">
              {state.towers.map((t, i) => {
                const td = TOWER_TYPES.find(t2 => t2.id === t.type);
                const ready = state.points >= t.costRequired;
                const engine = engineRef.current;
                const canBuy = engine && !state.gameOver && state.points >= t.buyLevelCost;
                return (
                  <div key={i} className="tower-entry">
                    <div className="tower-entry-head">
                      <span className="tower-entry-dot" style={{ background: td?.color }} />
                      <span className="tower-entry-name">{td?.name} #{i + 1}</span>
                      <span className="tower-entry-level">Lv{t.level}</span>
                      <button
                        className="tower-buy-btn"
                        disabled={!canBuy}
                        onClick={() => engine.buyTowerLevel(i)}
                        title={`Buy next level — ${t.buyLevelCost}◆`}
                      >+</button>
                    </div>
                    <div className="tower-entry-progress">
                      <span>{t.kills}/{t.killsRequired} kills</span>
                      <span className={ready ? 'cost-ready' : 'cost-need'}>{t.costRequired}◆</span>
                    </div>
                    <div className="kill-bar">
                      <div className="kill-bar-fill" style={{
                        width: `${Math.min(100, (t.kills / t.killsRequired) * 100)}%`,
                        background: td?.color,
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedTowerType && (
            <div className="selected-info">
              <div className="selected-dot" style={{ background: selectedTowerType.color }} />
              <div className="selected-body">
                <span className="selected-name">{selectedTowerType.name}</span>
                <div className="selected-stats">
                  <span>DMG: {selectedTowerType.baseDamage}</span>
                  <span>RNG: {selectedTowerType.baseRange}</span>
                  {selectedTowerType.splash > 0 && <span>SPL: {selectedTowerType.splash}</span>}
                  {selectedTowerType.slow > 0 && <span>SLW: {Math.round(selectedTowerType.slow * 100)}%</span>}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <div className="footer">
            <div className="footer-towers">
          {TOWER_TYPES.map((t) => {
            const isSelected = selectedTowerId === t.id;
            const sameTypeCount = state.towers.filter(tt => tt.type === t.id).length;
            const dynamicCost = t.cost * Math.pow(2, sameTypeCount);
            const canAfford = state.points >= dynamicCost;
            const permLvl = (permUpgrades && permUpgrades[t.id]) || 0;
            return (
              <div key={t.id} className="ft-wrap">
                <button
                  className={`ft-btn ${isSelected ? 'selected' : ''} ${!canAfford ? 'disabled' : ''}`}
                  onClick={() => handleSelectTower(t)}
                  disabled={state.gameOver}
                >
                  <div className="ft-icon-wrap">
                    {permLvl > 0 && <span className="ft-perm-lvl">{permLvl}</span>}
                    <img src={towerIcons[t.id]} className="ft-icon-img" alt={t.name} />
                  </div>
                  <span className="ft-name">{t.name}</span>
                   <span className="ft-cost">{dynamicCost}◆</span>
                  <span className="ft-desc">{t.desc}</span>
                </button>
                <div className="ft-tooltip">
                  DMG: {t.baseDamage} | ROF: {t.fireRate}s
                  {t.splash > 0 && <span> | SPL: {t.splash}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
