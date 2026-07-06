import {
  WIDTH, HEIGHT, PATH_WAYPOINTS, TOWER_TYPES, ENEMY_TYPES,
  PLACEMENT_POINTS, getWaveConfig
} from './constants.js';
import { towerSprites, dirForAngle, enemySprites, dirForAngle4, stageMapSrc } from './images.js';
import { playSfx, playBGM } from './sounds.js';

class Enemy {
  constructor(typeId, waypoints, waveMultiplier, speedMultiplier) {
    const t = ENEMY_TYPES[typeId];
    this.typeId = typeId;
    this.maxHp = Math.round(t.health * waveMultiplier);
    this.hp = this.maxHp;
    this.speed = t.speed * speedMultiplier;
    this.reward = t.reward;
    this.color = t.color;
    this.size = t.size;
    this.waypoints = waypoints;
    this.wpIndex = 0;
    this.x = waypoints[0].x;
    this.y = waypoints[0].y;
    this.alive = true;
    this.reachedEnd = false;
    this.slowTimer = 0;
    this.slowFactor = 1;
  }

  update(dt) {
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowFactor = 1;
    }

    const next = this.waypoints[this.wpIndex + 1];
    if (!next) { this.reachedEnd = true; this.alive = false; return; }

    const dx = next.x - this.x;
    const dy = next.y - this.y;
    this.angle = Math.atan2(dy, dx);
    const dist = Math.sqrt(dx * dx + dy * dy);
    const step = this.speed * this.slowFactor * dt;

    if (dist < step) {
      this.x = next.x;
      this.y = next.y;
      this.wpIndex++;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
  }

  takeDamage(dmg, slow) {
    this.hp -= dmg;
    if (slow > 0) { this.slowTimer = 1.5; this.slowFactor = 1 - slow; }
    if (this.hp <= 0) this.alive = false;
  }

  getProgress() { return this.wpIndex / (this.waypoints.length - 1); }
}

class Projectile {
  constructor(x, y, target, damage, color, speed, splash, slow, sourceTower) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.targetX = target.x;
    this.targetY = target.y;
    this.damage = damage;
    this.color = color;
    this.speed = speed;
    this.splash = splash;
    this.slow = slow;
    this.sourceTower = sourceTower;
    this.alive = true;
    this.hit = false;
  }

  update(dt) {
    if (!this.target || !this.target.alive) {
      this.targetX = this.target ? this.target.x : this.targetX;
      this.targetY = this.target ? this.target.y : this.targetY;
    } else {
      this.targetX = this.target.x;
      this.targetY = this.target.y;
    }

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < this.speed * dt + 8) {
      this.x = this.targetX;
      this.y = this.targetY;
      this.hit = true;
      this.alive = false;
      return;
    }

    this.x += (dx / dist) * this.speed * dt;
    this.y += (dy / dist) * this.speed * dt;
  }
}

class Tower {
  constructor(towerType, col, row, x, y, permLevel) {
    this.type = towerType;
    this.col = col;
    this.row = row;
    this.x = x;
    this.y = y;
    this.level = 1;
    this.permLevel = permLevel || 0;
    this.kills = 0;
    this.cooldown = 0;
    this.angle = 0;
    this.target = null;
    this.engine = null;
  }

  getEffectiveLevel() {
    return this.permLevel + this.level;
  }

  getKillsRequired() {
    return 10 * Math.pow(2, this.level - 1);
  }

  getCostRequired() {
    return 10 * this.type.cost * Math.pow(2, this.level - 1);
  }

  getBuyLevelCost() {
    const killsReq = this.getKillsRequired();
    const costReq = this.getCostRequired();
    const ratio = Math.min(1, this.kills / killsReq);
    return Math.ceil(costReq * (10 - ratio * 10));
  }

  buyLevel() {
    const cost = this.getBuyLevelCost();
    if (this.engine && this.engine.points >= cost) {
      this.engine.points -= cost;
      this.kills = 0;
      this.level++;
      this.engine.emitState();
    }
  }

  getDamage() {
    const permLevels = this.permLevel;
    const gameLevels = this.level - 1;
    const id = this.type.id;
    let bonus = 0;
    if (id === 'cannon') bonus = 0.10;
    else if (id === 'sniper') bonus = 0.25;
    else if (id === 'missile') bonus = 0.15;
    const mult = permLevels + gameLevels * 10;
    return this.type.baseDamage * (1 + mult * bonus);
  }

  getRange() {
    const permLevels = this.permLevel;
    const gameLevels = this.level - 1;
    const id = this.type.id;
    let bonus = 0;
    if (id === 'pulse') bonus = 0.25;
    else if (id === 'missile') bonus = 0.10;
    const mult = permLevels + gameLevels * 10;
    return this.type.baseRange * (1 + mult * bonus);
  }

  getSplashRadius() {
    if (!this.type.splash) return 0;
    const permLevels = this.permLevel;
    const gameLevels = this.level - 1;
    const id = this.type.id;
    let bonus = 0;
    if (id === 'cannon') bonus = 0.15;
    const mult = permLevels + gameLevels * 10;
    return this.type.splash * (1 + mult * bonus);
  }

  getFireRate() {
    const permLevels = this.permLevel;
    const gameLevels = this.level - 1;
    const id = this.type.id;
    let bonus = 0;
    if (id === 'laser') bonus = 0.25;
    const mult = permLevels + gameLevels * 10;
    return this.type.fireRate / (1 + mult * bonus);
  }

  addKill() {
    this.kills++;
    this.checkUpgrade();
  }

  checkUpgrade() {
    const killsReq = this.getKillsRequired();
    const costReq = this.getCostRequired();
    if (this.kills >= killsReq && this.engine && this.engine.points >= costReq) {
      this.engine.points -= costReq;
      this.kills -= killsReq;
      this.level++;
      this.engine.emitState();
    }
  }

  update(dt, enemies) {
    this.cooldown -= dt;
    if (!this.target || !this.target.alive) this.target = this.findTarget(enemies);

    if (this.target) {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      this.angle = Math.atan2(dy, dx);

      if (this.cooldown <= 0) {
        this.cooldown = this.getFireRate();
        return new Projectile(
          this.x, this.y, this.target,
          this.getDamage(), this.type.color,
          500, this.getSplashRadius(), this.type.slow, this
        );
      }
    }
    return null;
  }

  findTarget(enemies) {
    const range = this.getRange();
    let best = null;
    let bestProg = -1;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      if (Math.sqrt(dx * dx + dy * dy) <= range) {
        const p = e.getProgress();
        if (p > bestProg) { bestProg = p; best = e; }
      }
    }
    return best;
  }
}

class Particle {
  constructor(x, y, color, life) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 80;
    this.vy = (Math.random() - 0.5) * 80;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.alive = true;
    this.size = 2 + Math.random() * 3;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
  }
}

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    this.points = 10;
    this.lives = 20;
    this.wave = 0;
    this.kills = 0;
    this.isWaveActive = false;
    this.gameOver = false;
    this.waveInProgress = false;
    this.livesLostThisWave = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.enemiesToSpawn = [];
    this.spawnTimer = 0;
    this.waveMultiplier = 1;
    this.speedMultiplier = 1;

    this.placementPoints = PLACEMENT_POINTS.map(p => ({ ...p, occupied: false }));
    this.permUpgrades = {};
    this.selectedTowerType = null;
    this.hoveredPoint = null;

    this.lastTime = 0;
    this.running = false;
    this.onStateChange = null;
    this.onCrystalBonus = null;
    this.autoUpdate = false;
    this.speedUp = false;

    this.mouseX = 0;
    this.mouseY = 0;
    this.showRangeFor = null;

    this.bgImage = null;
    if (stageMapSrc) {
      const img = new Image();
      img.src = stageMapSrc;
      img.onload = () => { this.bgImage = img; };
    }

    this.bindEvents();
  }

  bindEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) * (WIDTH / rect.width);
      this.mouseY = (e.clientY - rect.top) * (HEIGHT / rect.height);

      this.hoveredPoint = this.placementPoints.find(p =>
        !p.occupied && Math.hypot(this.mouseX - p.x, this.mouseY - p.y) < 18
      ) || null;

      this.showRangeFor = null;
      if (!this.hoveredPoint) {
        for (const t of this.towers) {
          if (Math.hypot(this.mouseX - t.x, this.mouseY - t.y) < 20) {
            this.showRangeFor = t;
            break;
          }
        }
      }
    });

    this.canvas.addEventListener('click', () => {
      if (this.gameOver || !this.hoveredPoint || !this.selectedTowerType) return;
      this.placeTower(this.hoveredPoint);
    });
  }

  findTowerAtPoint(point) {
    return this.towers.find(t => t.col === point.col && t.row === point.row);
  }

  getTowerCost(type) {
    const count = this.towers.filter(t => t.type.id === type.id).length;
    return type.cost * Math.pow(2, count);
  }

  placeTower(point) {
    const towerAtPoint = this.findTowerAtPoint(point);
    if (towerAtPoint) {
      this.towers = this.towers.filter(t => t !== towerAtPoint);
    }

    const cost = this.getTowerCost(this.selectedTowerType);
    if (this.points < cost) {
      if (towerAtPoint) this.towers.push(towerAtPoint);
      return;
    }
    this.points -= cost;
    point.occupied = true;
    const permLevel = (this.permUpgrades && this.permUpgrades[this.selectedTowerType.id]) || 0;
    const tower = new Tower(this.selectedTowerType, point.col, point.row, point.x, point.y, permLevel);
    tower.engine = this;
    this.towers.push(tower);
    this.emitState();
  }

  startWave() {
    if (this.isWaveActive) return;
    this.wave++;
    this.livesLostThisWave = 0;
    this.waveMultiplier = 1 + (this.wave - 1) * 0.15;
    this.speedMultiplier = Math.pow(1.1, this.wave - 1);
    const config = getWaveConfig(this.wave);
    this.enemiesToSpawn = config.enemies.map(id => ({ id }));
    this.spawnTimer = 0;
    this.waveInProgress = true;
    this.isWaveActive = true;
    this.emitState();
    if (this.onCrystalBonus) this.onCrystalBonus(this.wave, 'wave_start');
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
    playBGM();
  }

  stop() { this.running = false; }

  loop(time) {
    if (!this.running) return;
    let dt = Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;
    if (this.speedUp) dt *= Math.max(1, this.wave);
    this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.gameOver) return;
    this.updateSpawning(dt);
    this.updateCountdown(dt);
    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    if (this.autoUpdate) this.updateAutoUpgrade();
    this.checkWaveComplete();
    if (this.lives <= 0) { this.gameOver = true; this.isWaveActive = false; this.emitState(); }
  }

  updateCountdown(dt) {
    if (this.waveCountdown > 0) {
      this.waveCountdown -= dt;
      if (this.waveCountdown <= 0) {
        this.waveCountdown = 0;
        this.startWave();
      }
    }
  }

  updateSpawning(dt) {
    if (!this.waveInProgress || !this.enemiesToSpawn.length) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const data = this.enemiesToSpawn.shift();
      this.enemies.push(new Enemy(data.id, PATH_WAYPOINTS, this.waveMultiplier, this.speedMultiplier));
      this.spawnTimer = getWaveConfig(this.wave).interval / this.speedMultiplier;
    }
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      e.update(dt);
      if (e.reachedEnd) { this.lives--; this.livesLostThisWave++; this.emitState(); }
    }
    this.enemies = this.enemies.filter(e => e.alive);
  }

  updateTowers(dt) {
    for (const t of this.towers) {
      const proj = t.update(dt, this.enemies);
      if (proj) {
        this.projectiles.push(proj);
        playSfx(t.type.id);
      }
    }
  }

  updateProjectiles(dt) {
    const dead = [];
    for (const p of this.projectiles) {
      p.update(dt);
      if (!p.alive) dead.push(p);
    }

    for (const p of dead) {
      if (p.splash > 0) {
        const hitEnemies = [];
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d <= p.splash) {
            const falloff = 1 - (d / p.splash) * 0.5;
            e.takeDamage(p.damage * falloff, p.slow);
            if (!e.alive) hitEnemies.push(e);
          }
        }
        for (const e of hitEnemies) {
          this.kills++;
          if (p.sourceTower) p.sourceTower.addKill();
          this.points += e.reward;
        }
        if (hitEnemies.length > 0) playSfx('killed');
        this.spawnExplosion(p.x, p.y, p.color, 12);
      } else {
        if (p.target && p.target.alive) {
          p.target.takeDamage(p.damage, p.slow);
          if (!p.target.alive) {
            this.kills++;
            if (p.sourceTower) p.sourceTower.addKill();
            this.points += p.target.reward;
            playSfx('killed');
          }
        }
        this.spawnExplosion(p.x, p.y, p.color, 4);
      }
    }

    this.projectiles = this.projectiles.filter(p => p.alive);
    if (dead.length > 0) this.emitState();
  }

  spawnExplosion(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, color, 0.2 + Math.random() * 0.3));
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter(p => p.alive);
  }

  checkWaveComplete() {
    if (!this.waveInProgress) return;
    if (this.enemiesToSpawn.length === 0 && this.enemies.length === 0) {
      this.waveInProgress = false;
      this.isWaveActive = false;
      this.waveCountdown = 3;
      if (this.livesLostThisWave === 0 && this.onCrystalBonus) {
        const bonus = this.wave * Math.ceil(this.wave / 10);
        this.onCrystalBonus(bonus, 'wave_clear');
      }
      this.emitState();
    }
  }

  emitState() {
    if (this.onStateChange) {
      this.onStateChange({
        points: this.points,
        lives: this.lives,
        wave: this.wave,
        kills: this.kills,
        isWaveActive: this.isWaveActive,
        waveCountdown: this.waveCountdown,
        gameOver: this.gameOver,
        towers: this.towers.map(t => ({
          type: t.type.id,
          level: t.level,
          kills: t.kills,
          killsRequired: t.getKillsRequired(),
          costRequired: t.getCostRequired(),
          buyLevelCost: t.getBuyLevelCost(),
          cost: t.type.cost,
        })),
      });
    }
  }

  selectTowerType(type) {
    this.selectedTowerType = type;
  }

  setPermUpgrades(upgrades) {
    this.permUpgrades = upgrades || {};
  }

  buyTowerLevel(index) {
    const tower = this.towers[index];
    if (tower) tower.buyLevel();
  }

  updateAutoUpgrade() {
    for (const tower of this.towers) {
      if (this.points >= tower.getBuyLevelCost()) {
        tower.buyLevel();
      }
    }
  }

  nuke() {
    for (const e of this.enemies) {
      if (e.alive) {
        this.kills++;
        this.points += e.reward;
      }
    }
    this.enemies = [];
    this.spawnExplosion(WIDTH / 2, HEIGHT / 2, '#ff8800', 30);
    this.emitState();
  }

  destroy() { this.stop(); }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.renderBackground(ctx);
    this.renderPath(ctx);
    this.renderPlacementPoints(ctx);
    this.renderTowers(ctx);
    this.renderRangeIndicator(ctx);
    this.renderEnemies(ctx);
    this.renderProjectiles(ctx);
    this.renderParticles(ctx);
    this.renderLabels(ctx);
    this.renderCountdown(ctx);
    if (this.gameOver) this.renderGameOver(ctx);
  }

  renderBackground(ctx) {
    if (this.bgImage && this.bgImage.complete) {
      ctx.drawImage(this.bgImage, 0, 0, WIDTH, HEIGHT);
    } else {
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  renderPath(ctx) {
    ctx.globalAlpha = 0.2;
    ctx.shadowColor = '#00d4ff';
    ctx.shadowBlur = 15;
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(PATH_WAYPOINTS[0].x, PATH_WAYPOINTS[0].y);
    for (let i = 1; i < PATH_WAYPOINTS.length; i++) ctx.lineTo(PATH_WAYPOINTS[i].x, PATH_WAYPOINTS[i].y);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#001a33';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(PATH_WAYPOINTS[0].x, PATH_WAYPOINTS[0].y);
    for (let i = 1; i < PATH_WAYPOINTS.length; i++) ctx.lineTo(PATH_WAYPOINTS[i].x, PATH_WAYPOINTS[i].y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  renderPlacementPoints(ctx) {
    for (const p of this.placementPoints) {
      const occupied = p.occupied;
      if (occupied && !this.selectedTowerType) continue;
      const hover = this.hoveredPoint === p;
      const afford = this.selectedTowerType && this.points >= this.getTowerCost(this.selectedTowerType);
      ctx.shadowBlur = hover ? 15 : 8;
      if (occupied) {
        ctx.shadowColor = hover && afford ? '#ff8800' : '#ff6600';
        ctx.strokeStyle = hover && afford ? '#ff8800' : '#ff6600';
      } else {
        ctx.shadowColor = hover && afford ? '#00ff88' : '#00d4ff';
        ctx.strokeStyle = hover && afford ? '#00ff88' : (hover ? '#ff4444' : '#00d4ff');
      }
      ctx.lineWidth = occupied ? 3 : 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = hover && afford
        ? (occupied ? 'rgba(255,136,0,0.15)' : 'rgba(0,255,136,0.15)')
        : (hover ? 'rgba(255,68,68,0.1)' : (occupied ? 'rgba(255,102,0,0.08)' : 'rgba(0,212,255,0.08)'));
      ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (occupied) {
        ctx.strokeStyle = '#ff6600';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - 5, p.y - 5); ctx.lineTo(p.x + 5, p.y + 5);
        ctx.moveTo(p.x + 5, p.y - 5); ctx.lineTo(p.x - 5, p.y + 5);
        ctx.stroke();
      }
    }
  }

  renderTowers(ctx) {
    for (const t of this.towers) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 22, 0, Math.PI * 2);
      ctx.fill();

      const dir = dirForAngle(t.angle);
      const sprite = towerSprites[t.type.id]?.[dir];
      ctx.shadowColor = t.type.color;
      ctx.shadowBlur = 15;

      if (sprite && sprite.complete) {
        ctx.drawImage(sprite, t.x - 20, t.y - 20, 40, 40);
      } else {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        ctx.fillStyle = t.type.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(7, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.shadowBlur = 0;

      ctx.fillStyle = t.type.color;
      ctx.beginPath();
      ctx.arc(t.x + 16, t.y - 16, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('' + t.level, t.x + 16, t.y - 16);
      ctx.textBaseline = 'alphabetic';
    }
  }

  renderRangeIndicator(ctx) {
    if (this.hoveredPoint && this.selectedTowerType) {
      ctx.beginPath();
      ctx.arc(this.hoveredPoint.x, this.hoveredPoint.y, this.selectedTowerType.baseRange, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,212,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,212,255,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (this.showRangeFor) {
      ctx.beginPath();
      ctx.arc(this.showRangeFor.x, this.showRangeFor.y, this.showRangeFor.getRange(), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  renderEnemies(ctx) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const t = ENEMY_TYPES[e.typeId];
      const dir = dirForAngle4(e.angle);
      const sprite = enemySprites[t.sprite]?.[dir];
      const s = e.size * 2.4;
      if (sprite && sprite.complete) {
        ctx.drawImage(sprite, e.x - s / 2, e.y - s / 2, s, s);
      } else {
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill();
      }
      const hp = e.hp / e.maxHp;
      const bx = e.x - 10, by = e.y - e.size - 8;
      ctx.fillStyle = '#331111';
      ctx.fillRect(bx, by, 20, 3);
      ctx.fillStyle = hp > 0.5 ? '#00ff88' : (hp > 0.25 ? '#ffaa00' : '#ff2222');
      ctx.fillRect(bx, by, 20 * hp, 3);
    }
  }

  renderProjectiles(ctx) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const angle = Math.atan2(dy, dx);
      const len = 8;
      const wid = 0.8;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);

      ctx.shadowColor = '#ff3300';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#ff4400';
      ctx.beginPath();
      ctx.ellipse(0, 0, len / 2, wid / 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 30;
      ctx.fillStyle = '#ffaa00';
      ctx.beginPath();
      ctx.ellipse(-len * 0.15, 0, len * 0.35, wid / 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 200, 50, 0.6)';
      ctx.beginPath();
      ctx.ellipse(-len * 0.3, 0, len * 0.2, wid * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  renderParticles(ctx) {
    for (const p of this.particles) {
      if (!p.alive) continue;
      const a = p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  renderLabels(ctx) {
    ctx.fillStyle = 'rgba(0,212,255,0.3)';
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('>>> ENTRY', 30, 290);
    ctx.textAlign = 'right';
    ctx.fillText('EXIT >>>', WIDTH - 30, 190);
  }

  renderCountdown(ctx) {
    if (this.waveCountdown > 0) {
      const seconds = Math.ceil(this.waveCountdown);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(WIDTH / 2 - 100, 10, 200, 36);
      ctx.strokeStyle = '#00d4ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(WIDTH / 2 - 100, 10, 200, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#00d4ff';
      ctx.shadowBlur = 15;
      ctx.fillText('NEXT WAVE IN ' + seconds, WIDTH / 2, 35);
      ctx.shadowBlur = 0;
    }
  }

  renderGameOver(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#ff2244';
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff2244';
    ctx.shadowBlur = 30;
    ctx.fillText('GAME OVER', WIDTH / 2, HEIGHT / 2 - 20);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px monospace';
    ctx.fillText('Wave ' + this.wave + '  |  ' + this.kills + ' Kills', WIDTH / 2, HEIGHT / 2 + 40);
  }
}
