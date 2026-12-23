import { soundEngine } from './audio';
import { renderFrame } from './renderer';
import { ENEMY_SPECS, STAGES } from './stages';
import { loadBestRecord, saveBestRecord } from './storage';
import {
  BestRecord,
  BossEntity,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  GamePhase,
  HazardEntity,
  HudSnapshot,
  NutrientOrb,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  StageConfig,
  StageSubPhase,
  TelegraphZone,
  TowerEntity,
  UpgradeOptionId,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

const ARENA_PAD = 34;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export class GermInvasionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private elapsedTime = 0;
  private nextEntityId = 1;

  // Viewport transform cache for pointer conversion
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private viewportW = WORLD_WIDTH;
  private viewportH = WORLD_HEIGHT;

  // Core game state
  private phase: GamePhase = 'TITLE';
  private subPhase: StageSubPhase = 'TOWERS';
  private stageIndex = 0;
  private score = 0;
  private nutrients = 0;
  private enemiesDefeated = 0;
  private lastHealAmount = 0;
  private isNewBestScore = false;
  private bestRecord: BestRecord = loadBestRecord();

  // Boss warning transition
  private bossWarningTimer = 0;
  private bossWarningText: string | null = null;

  // Screen shake
  private shakeTimer = 0;
  private shakeMagnitude = 0;

  // World entities
  private player: PlayerState;
  private towers: TowerEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private projectiles: ProjectileEntity[] = [];
  private hazards: HazardEntity[] = [];
  private telegraphs: TelegraphZone[] = [];
  private nutrientOrbs: NutrientOrb[] = [];
  private particles: ParticleEntity[] = [];
  private floatingTexts: FloatingText[] = [];

  // Inputs
  private keys = new Set<string>();
  private mouseDown = false;
  private pointerWorld = { x: WORLD_WIDTH * 0.65, y: WORLD_HEIGHT * 0.5, active: false };
  private virtualMove = { x: 0, y: 0 };
  private virtualFire = false;
  private isSlowedThisFrame = false;

  // Bound event listeners for clean teardown
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: () => void;
  private handleContextMenuBound: (e: MouseEvent) => void;
  private handleBlurBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D Canvas 컨텍스트를 초기화할 수 없습니다.');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.player = this.createInitialPlayer();
    this.setupStage(0, true);

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleMouseMoveBound = this.handleMouseMove.bind(this);
    this.handleMouseDownBound = this.handleMouseDown.bind(this);
    this.handleMouseUpBound = this.handleMouseUp.bind(this);
    this.handleContextMenuBound = this.handleContextMenu.bind(this);
    this.handleBlurBound = this.handleBlur.bind(this);

    this.attachEvents();
    this.handleResize();
    this.emitHud();
    this.startLoop();
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: 165,
      y: WORLD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 19,
      aimAngle: 0,
      hp: 145,
      maxHp: 145,
      attack: 24,
      speed: 260,
      fireInterval: 0.21,
      fireTimer: 0,
      invulnTimer: 0,
      hitFlash: 0,
      toxinCooldown: 0,
      toxinMaxCooldown: 6.2,
      toxinPulseTimer: 0,
      toxinRadius: 165,
      dashCooldown: 0,
      dashMaxCooldown: 3.4,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      slowTimer: 0,
      dashTrail: [],
      upgradeLevels: {
        attack: 0,
        hp: 0,
        speed: 0,
      },
    };
  }

  private get currentStage(): StageConfig {
    return STAGES[this.stageIndex];
  }

  private attachEvents(): void {
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.canvas.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('mousedown', this.handleMouseDownBound);
    this.canvas.addEventListener('contextmenu', this.handleContextMenuBound);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.canvas.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.handleMouseDownBound);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenuBound);
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportW = Math.max(320, width);
    this.viewportH = Math.max(240, height);

    this.canvas.width = Math.floor(this.viewportW * dpr);
    this.canvas.height = Math.floor(this.viewportH * dpr);
    this.canvas.style.width = `${this.viewportW}px`;
    this.canvas.style.height = `${this.viewportH}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.virtualFire = false;
    this.virtualMove = { x: 0, y: 0 };
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    this.keys.add(code);

    if (this.phase === 'PLAYING') {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.triggerDash();
      } else if (code === 'KeyE' || code === 'KeyQ') {
        this.triggerToxin();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private updatePointerFromClient(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const wx = (localX - this.viewOffsetX) / this.viewScale;
    const wy = (localY - this.viewOffsetY) / this.viewScale;
    this.pointerWorld.x = clamp(wx, 0, WORLD_WIDTH);
    this.pointerWorld.y = clamp(wy, 0, WORLD_HEIGHT);
    this.pointerWorld.active = true;
  }

  private handleMouseMove(e: MouseEvent): void {
    this.updatePointerFromClient(e.clientX, e.clientY);
  }

  private handleMouseDown(e: MouseEvent): void {
    soundEngine.unlock();
    this.updatePointerFromClient(e.clientX, e.clientY);
    if (this.phase !== 'PLAYING') return;
    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.triggerToxin();
    }
  }

  private handleMouseUp(): void {
    this.mouseDown = false;
  }

  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault();
  }

  // Public Controls API for React HUD & Touch Controls
  public startNewGame(): void {
    soundEngine.unlock();
    this.score = 0;
    this.nutrients = 0;
    this.enemiesDefeated = 0;
    this.lastHealAmount = 0;
    this.isNewBestScore = false;
    this.player = this.createInitialPlayer();
    this.setupStage(0, true);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.keys.clear();
      this.mouseDown = false;
      this.virtualFire = false;
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.virtualFire = false;
    this.virtualMove = { x: 0, y: 0 };
    this.phase = 'TITLE';
    this.setupStage(0, true);
    this.emitHud();
  }

  public toggleMute(): void {
    soundEngine.toggleMuted();
    this.emitHud();
  }

  public setVirtualMove(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.virtualMove.x = dx / mag;
      this.virtualMove.y = dy / mag;
    } else {
      this.virtualMove.x = dx;
      this.virtualMove.y = dy;
    }
  }

  public setVirtualFire(active: boolean): void {
    soundEngine.unlock();
    this.virtualFire = active;
    if (active) {
      this.pointerWorld.active = false;
    }
  }

  public applyUpgradeAndProceed(option: UpgradeOptionId): void {
    if (this.phase !== 'STAGE_CLEAR') return;
    soundEngine.playUpgrade();

    if (option === 'attack') {
      this.player.upgradeLevels.attack += 1;
      this.player.attack = Math.round(this.player.attack * 1.28);
      this.player.fireInterval = Math.max(0.12, this.player.fireInterval * 0.9);
    } else if (option === 'hp') {
      this.player.upgradeLevels.hp += 1;
      this.player.maxHp += 45;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
    } else if (option === 'speed') {
      this.player.upgradeLevels.speed += 1;
      this.player.speed = Math.round(this.player.speed * 1.14);
      this.player.toxinMaxCooldown = Math.max(3.6, this.player.toxinMaxCooldown * 0.9);
      this.player.dashMaxCooldown = Math.max(1.9, this.player.dashMaxCooldown * 0.9);
    }

    const nextIdx = this.stageIndex + 1;
    if (nextIdx < STAGES.length) {
      this.setupStage(nextIdx, false);
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public triggerToxin(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.player.toxinCooldown > 0) return;

    soundEngine.playToxinSpray();
    this.player.toxinCooldown = this.player.toxinMaxCooldown;
    this.player.toxinPulseTimer = 0.38;
    this.addShake(0.2, 6);

    const dmg = Math.round(this.player.attack * 2.7);
    const radius = this.player.toxinRadius;

    // Clear nearby enemy projectiles
    this.projectiles = this.projectiles.filter((p) => {
      if (p.fromPlayer) return true;
      return dist(this.player.x, this.player.y, p.x, p.y) > radius * 0.9;
    });

    // Damage & poison enemies (iterate safely while damageEnemy may remove dead enemies)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy) continue;
      if (dist(this.player.x, this.player.y, enemy.x, enemy.y) <= radius + enemy.radius) {
        enemy.poisonTimer = 3.2;
        enemy.poisonTickTimer = 0.5;
        this.damageEnemy(enemy, dmg, '#A3E635');
      }
    }

    // Damage towers
    for (const tower of this.towers) {
      if (!tower.alive) continue;
      if (dist(this.player.x, this.player.y, tower.x, tower.y) <= radius + tower.radius) {
        this.damageTower(tower, Math.round(dmg * 0.95));
      }
    }

    // Damage boss
    if (this.boss) {
      if (
        dist(this.player.x, this.player.y, this.boss.x, this.boss.y) <=
        radius + this.boss.radius
      ) {
        this.boss.poisonTimer = 3.2;
        this.boss.poisonTickTimer = 0.5;
        this.damageBoss(dmg, '#A3E635');
      }
    }

    this.spawnBurst(this.player.x, this.player.y, '#84CC16', 18, 220);
    this.addFloatingText(this.player.x, this.player.y - 34, '독소 분사!', '#BEF264', 18);
    this.emitHud();
  }

  public triggerDash(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.player.dashCooldown > 0 || this.player.dashTimer > 0) return;

    soundEngine.playDash();
    const moveVec = this.getMoveInputVector();
    let dx = moveVec.x;
    let dy = moveVec.y;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(this.player.aimAngle);
      dy = Math.sin(this.player.aimAngle);
    } else {
      const mag = Math.hypot(dx, dy);
      dx /= mag;
      dy /= mag;
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashTimer = 0.2;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.34);
    this.player.dashCooldown = this.player.dashMaxCooldown;
    this.spawnBurst(this.player.x, this.player.y, '#4ADE80', 10, 140);
    this.emitHud();
  }

  private setupStage(index: number, resetPlayerPositionOnly: boolean): void {
    this.stageIndex = clamp(index, 0, STAGES.length - 1);
    const stage = this.currentStage;

    this.subPhase = 'TOWERS';
    this.boss = null;
    this.bossWarningTimer = 0;
    this.bossWarningText = null;
    this.enemies = [];
    this.projectiles = [];
    this.telegraphs = [];
    this.nutrientOrbs = [];
    this.particles = [];
    this.floatingTexts = [];

    this.player.x = stage.playerSpawn.x;
    this.player.y = stage.playerSpawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.dashTrail = [];
    this.player.slowTimer = 0;
    this.player.invulnTimer = 0.9;
    if (!resetPlayerPositionOnly) {
      this.player.toxinCooldown = Math.min(this.player.toxinCooldown, 1.5);
      this.player.dashCooldown = 0;
    }

    this.towers = stage.towers.map((bp, idx) => ({
      id: this.nextEntityId++,
      x: bp.x,
      y: bp.y,
      radius: 34,
      role: bp.role,
      hp: bp.maxHp,
      maxHp: bp.maxHp,
      shield: bp.maxShield,
      maxShield: bp.maxShield,
      shieldRegenDelay: 0,
      alive: true,
      spawnTimer: 1.4 + idx * 0.9,
      fireTimer: 1.2 + idx * 0.45,
      fireInterval: bp.fireInterval,
      spawnInterval: bp.spawnInterval,
      projectileDamage: bp.projectileDamage,
      projectileSpeed: bp.projectileSpeed,
      hitFlash: 0,
      pulsePhase: idx * 2.1,
      aimAngle: Math.PI,
    }));

    this.hazards = stage.hazards.map((h) => ({
      id: this.nextEntityId++,
      kind: h.kind,
      x: h.x,
      y: h.y,
      radius: h.radius ?? 65,
      width: h.width ?? 200,
      height: h.height ?? 70,
      dirX: h.dirX ?? 1,
      dirY: h.dirY ?? 0,
      strength: h.strength,
    }));

    // Persist highest reached stage immediately when entering a new stage during live run
    if (this.phase === 'PLAYING' || !resetPlayerPositionOnly) {
      const saved = saveBestRecord(this.score, stage.id);
      this.bestRecord = saved.record;
      if (saved.isNewBestScore) this.isNewBestScore = true;
    }
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      // NFR-2: Clamp delta time to <= 0.05s for consistent physics across devices
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      if (this.phase === 'PLAYING') {
        this.update(dt);
      } else {
        // Gentle idle background motion on title / modals
        this.elapsedTime += dt * 0.45;
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private getMoveInputVector(): { x: number; y: number } {
    let x = this.virtualMove.x;
    let y = this.virtualMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      return { x: x / len, y: y / len };
    }
    return { x, y };
  }

  private computeAutoAimAngle(): number {
    let bestTarget: { x: number; y: number; dist: number } | null = null;

    if (this.boss) {
      bestTarget = {
        x: this.boss.x,
        y: this.boss.y,
        dist: dist(this.player.x, this.player.y, this.boss.x, this.boss.y),
      };
    }

    for (const e of this.enemies) {
      const d = dist(this.player.x, this.player.y, e.x, e.y);
      if (!bestTarget || d < bestTarget.dist) {
        bestTarget = { x: e.x, y: e.y, dist: d };
      }
    }

    if (!bestTarget) {
      for (const t of this.towers) {
        if (!t.alive) continue;
        const d = dist(this.player.x, this.player.y, t.x, t.y);
        if (!bestTarget || d < bestTarget.dist) {
          bestTarget = { x: t.x, y: t.y, dist: d };
        }
      }
    }

    if (bestTarget) {
      return Math.atan2(bestTarget.y - this.player.y, bestTarget.x - this.player.x);
    }
    return this.player.aimAngle;
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    this.updateHazards(dt);
    this.updatePlayer(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateTowers(dt);
    this.updateEnemies(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateBossPhase(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateTelegraphs(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateProjectiles(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateNutrients(dt);
    this.updateParticlesAndTexts(dt);

    // Emit HUD state at ~20Hz for ultra-smooth zero-jank React overlays
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.ttl !== undefined) {
        h.ttl -= dt;
        if (h.ttl <= 0) {
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.fireTimer = Math.max(0, p.fireTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.toxinCooldown = Math.max(0, p.toxinCooldown - dt);
    p.toxinPulseTimer = Math.max(0, p.toxinPulseTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.slowTimer = Math.max(0, p.slowTimer - dt);

    // Check arena hazard effects on player
    let speedMult = p.slowTimer > 0 ? 0.62 : 1.0;
    let currentForceX = 0;
    let currentForceY = 0;
    let inMucus = false;

    for (const h of this.hazards) {
      if (h.kind === 'mucus') {
        if (dist(p.x, p.y, h.x, h.y) <= h.radius + p.radius * 0.4) {
          speedMult = Math.min(speedMult, h.strength);
          inMucus = true;
        }
      } else if (h.kind === 'current') {
        if (
          Math.abs(p.x - h.x) <= h.width / 2 &&
          Math.abs(p.y - h.y) <= h.height / 2
        ) {
          currentForceX += h.dirX * h.strength;
          currentForceY += h.dirY * h.strength;
        }
      }
    }
    this.isSlowedThisFrame = inMucus || p.slowTimer > 0;

    // Movement or Surge Dash
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      const dashSpeed = 790;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.dashTrail.push({ x: p.x, y: p.y, alpha: 0.95 });
      if (p.dashTrail.length > 7) p.dashTrail.shift();

      // Dash ram impact against enemies
      const ramDmg = Math.round(p.attack * 1.35);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e) continue;
        if (dist(p.x, p.y, e.x, e.y) <= p.radius + e.radius + 6 && e.hitFlash <= 0) {
          this.damageEnemy(e, ramDmg, '#4ADE80');
          if (e.hp > 0) {
            const pushAng = Math.atan2(e.y - p.y, e.x - p.x);
            e.x += Math.cos(pushAng) * 28;
            e.y += Math.sin(pushAng) * 28;
          }
        }
      }
    } else {
      const move = this.getMoveInputVector();
      p.vx = move.x * p.speed * speedMult + currentForceX;
      p.vy = move.y * p.speed * speedMult + currentForceY;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Fade dash trail
    for (let i = p.dashTrail.length - 1; i >= 0; i--) {
      p.dashTrail[i].alpha -= dt * 5.2;
      if (p.dashTrail[i].alpha <= 0) p.dashTrail.splice(i, 1);
    }

    // Keep player inside arena
    p.x = clamp(p.x, ARENA_PAD + p.radius, WORLD_WIDTH - ARENA_PAD - p.radius);
    p.y = clamp(p.y, ARENA_PAD + p.radius, WORLD_HEIGHT - ARENA_PAD - p.radius);

    // Keep player outside solid alive tower footprints
    for (const tower of this.towers) {
      if (!tower.alive) continue;
      const d = dist(p.x, p.y, tower.x, tower.y);
      const minD = p.radius + tower.radius;
      if (d < minD && d > 0.001) {
        const nx = (p.x - tower.x) / d;
        const ny = (p.y - tower.y) / d;
        p.x = tower.x + nx * minD;
        p.y = tower.y + ny * minD;
      }
    }

    // Aim direction
    if (this.pointerWorld.active && !this.virtualFire) {
      p.aimAngle = Math.atan2(this.pointerWorld.y - p.y, this.pointerWorld.x - p.x);
    } else {
      p.aimAngle = this.computeAutoAimAngle();
    }

    // Primary attack firing
    if ((this.mouseDown || this.virtualFire) && p.fireTimer <= 0) {
      p.fireTimer = p.fireInterval;
      this.firePlayerBolt();
    }
  }

  private firePlayerBolt(): void {
    const p = this.player;
    soundEngine.playShoot();
    const speed = 670;
    const muzzleX = p.x + Math.cos(p.aimAngle) * (p.radius + 10);
    const muzzleY = p.y + Math.sin(p.aimAngle) * (p.radius + 10);

    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(p.aimAngle) * speed,
      vy: Math.sin(p.aimAngle) * speed,
      radius: 7,
      damage: p.attack,
      life: 1.35,
      color: '#84CC16',
      shape: 'diamond',
    });
  }

  private updateTowers(dt: number): void {
    const stage = this.currentStage;
    let aliveCount = 0;

    for (const tower of this.towers) {
      if (!tower.alive) continue;
      aliveCount++;

      tower.hitFlash = Math.max(0, tower.hitFlash - dt);
      tower.aimAngle = Math.atan2(this.player.y - tower.y, this.player.x - tower.x);

      // Shield regeneration for Stage 4 & 5 towers
      if (tower.maxShield > 0 && tower.shield < tower.maxShield) {
        if (tower.shieldRegenDelay > 0) {
          tower.shieldRegenDelay -= dt;
        } else {
          tower.shield = Math.min(tower.maxShield, tower.shield + 22 * dt);
        }
      }

      // Spawn regular immune enemies around tower
      tower.spawnTimer -= dt;
      if (tower.spawnTimer <= 0) {
        tower.spawnTimer = tower.spawnInterval;
        if (this.enemies.length < stage.maxEnemies) {
          const kind =
            stage.enemyRoster[Math.floor(Math.random() * stage.enemyRoster.length)];
          const spawnAng = Math.random() * Math.PI * 2;
          const sx = clamp(
            tower.x + Math.cos(spawnAng) * (tower.radius + 26),
            ARENA_PAD + 20,
            WORLD_WIDTH - ARENA_PAD - 20
          );
          const sy = clamp(
            tower.y + Math.sin(spawnAng) * (tower.radius + 26),
            ARENA_PAD + 20,
            WORLD_HEIGHT - ARENA_PAD - 20
          );
          this.spawnEnemy(kind, sx, sy);
        }
      }

      // Tower ranged defense shots
      tower.fireTimer -= dt;
      if (tower.fireTimer <= 0) {
        tower.fireTimer = tower.fireInterval;
        const d = dist(tower.x, tower.y, this.player.x, this.player.y);
        if (d < 780) {
          const ang = tower.aimAngle;
          const count = tower.role === 'turret' && stage.id >= 3 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const spread = count === 2 ? (i === 0 ? -0.11 : 0.11) : 0;
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: tower.x + Math.cos(ang + spread) * (tower.radius + 8),
              y: tower.y + Math.sin(ang + spread) * (tower.radius + 8),
              vx: Math.cos(ang + spread) * tower.projectileSpeed,
              vy: Math.sin(ang + spread) * tower.projectileSpeed,
              radius: 7,
              damage: tower.projectileDamage,
              life: 2.6,
              color: tower.role === 'turret' ? '#F43F5E' : '#38BDF8',
              shape: tower.role === 'turret' ? 'antibody' : 'circle',
            });
          }
        }
      }
    }

    // Trigger Boss Phase once all 3 towers are destroyed
    if (aliveCount === 0 && this.subPhase === 'TOWERS') {
      this.subPhase = 'BOSS_WARNING';
      this.bossWarningTimer = 1.9;
      this.bossWarningText = `보스 출현! ${stage.boss.name}`;
      soundEngine.playBossWarning();
      this.addShake(0.35, 7);
      this.emitHud();
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): void {
    const spec = ENEMY_SPECS[kind];
    const scale = this.currentStage.enemyStatScale;
    const maxHp = Math.round(spec.hp * scale);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: spec.radius,
      hp: maxHp,
      maxHp,
      speed: spec.speed * (1 + (scale - 1) * 0.25),
      damage: Math.round(spec.damage * (1 + (scale - 1) * 0.45)),
      fireTimer: spec.fireInterval > 0 ? spec.fireInterval * (0.5 + Math.random() * 0.6) : 0,
      fireInterval: spec.fireInterval,
      hitFlash: 0,
      poisonTimer: 0,
      poisonTickTimer: 0,
      scoreValue: spec.scoreValue,
      nutrientValue: spec.nutrientValue,
      angle: Math.atan2(this.player.y - y, this.player.x - x),
    });

    this.spawnBurst(x, y, '#38BDF8', 6, 85);
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      // Poison DoT & slow
      let speedMult = 1.0;
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTickTimer -= dt;
        speedMult = 0.58;
        if (e.poisonTickTimer <= 0) {
          e.poisonTickTimer = 0.55;
          this.damageEnemy(e, Math.max(6, Math.round(p.attack * 0.35)), '#A3E635');
          if (e.hp <= 0) continue;
        }
      }

      const dToPlayer = dist(e.x, e.y, p.x, p.y);
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      e.angle = ang;

      // Ranged units prefer mid-range spacing; melee units chase relentlessly
      const isRanged = e.kind === 'antibody_archer' || e.kind === 'mucus_guard';
      let moveFactor = 1;
      if (isRanged && dToPlayer < 230) {
        moveFactor = dToPlayer < 140 ? -0.45 : 0.15;
      }

      // Soft separation between enemies
      let sepX = 0;
      let sepY = 0;
      for (const other of this.enemies) {
        if (other === e) continue;
        const od = dist(e.x, e.y, other.x, other.y);
        const minGap = e.radius + other.radius + 6;
        if (od > 0 && od < minGap) {
          sepX += ((e.x - other.x) / od) * 90;
          sepY += ((e.y - other.y) / od) * 90;
        }
      }

      e.vx = Math.cos(ang) * e.speed * speedMult * moveFactor + sepX;
      e.vy = Math.sin(ang) * e.speed * speedMult * moveFactor + sepY;
      e.x = clamp(e.x + e.vx * dt, ARENA_PAD + e.radius, WORLD_WIDTH - ARENA_PAD - e.radius);
      e.y = clamp(e.y + e.vy * dt, ARENA_PAD + e.radius, WORLD_HEIGHT - ARENA_PAD - e.radius);

      // Ranged enemy firing
      if (e.fireInterval > 0) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dToPlayer < 560) {
          e.fireTimer = e.fireInterval;
          const projSpeed = e.kind === 'antibody_archer' ? 360 : 275;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 4),
            y: e.y + Math.sin(ang) * (e.radius + 4),
            vx: Math.cos(ang) * projSpeed,
            vy: Math.sin(ang) * projSpeed,
            radius: e.kind === 'mucus_guard' ? 8 : 6.5,
            damage: e.damage,
            life: 2.3,
            color:
              e.kind === 'mucus_guard'
                ? '#A3E635'
                : e.kind === 'antibody_archer'
                  ? '#F43F5E'
                  : '#94A3B8',
            shape:
              e.kind === 'antibody_archer'
                ? 'antibody'
                : e.kind === 'mucus_guard'
                  ? 'mucus'
                  : 'circle',
            appliesSlow: e.kind === 'mucus_guard',
          });
        }
      }

      // Contact damage to player
      if (dToPlayer <= e.radius + p.radius - 2) {
        this.damagePlayer(e.damage);
        if (this.phase !== 'PLAYING') return;
      }
    }
  }

  private updateBossPhase(dt: number): void {
    if (this.subPhase === 'BOSS_WARNING') {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) {
        this.spawnBoss();
        this.subPhase = 'BOSS_FIGHT';
        this.bossWarningText = null;
        this.emitHud();
      }
      return;
    }

    if (!this.boss) return;
    const b = this.boss;
    const p = this.player;

    b.hitFlash = Math.max(0, b.hitFlash - dt);

    // Shield regen for armored bosses (Stages 4 & 5)
    if (b.maxShield > 0 && b.shield < b.maxShield) {
      if (b.shieldRegenDelay > 0) {
        b.shieldRegenDelay -= dt;
      } else {
        b.shield = Math.min(b.maxShield, b.shield + 28 * dt);
      }
    }

    // Poison DoT on boss
    if (b.poisonTimer > 0) {
      b.poisonTimer -= dt;
      b.poisonTickTimer -= dt;
      if (b.poisonTickTimer <= 0) {
        b.poisonTickTimer = 0.6;
        this.damageBoss(Math.max(8, Math.round(p.attack * 0.4)), '#A3E635');
        if (!this.boss) return;
      }
    }

    if (!b.phaseTwo && b.hp <= b.maxHp * 0.5) {
      b.phaseTwo = true;
      this.addShake(0.3, 8);
      this.spawnBurst(b.x, b.y, '#F43F5E', 24, 240);
      this.addFloatingText(b.x, b.y - b.radius - 20, '보스 광폭화!', '#FDA4AF', 22);
      soundEngine.playBossWarning();
    }

    const angToPlayer = Math.atan2(p.y - b.y, p.x - b.x);
    b.stateTimer -= dt;

    if (b.state === 'IDLE') {
      b.angle = angToPlayer;
      const moveSpd = b.speed * (b.phaseTwo ? 1.2 : 1.0);
      b.x = clamp(
        b.x + Math.cos(angToPlayer) * moveSpd * dt,
        ARENA_PAD + b.radius,
        WORLD_WIDTH - ARENA_PAD - b.radius
      );
      b.y = clamp(
        b.y + Math.sin(angToPlayer) * moveSpd * dt,
        ARENA_PAD + b.radius,
        WORLD_HEIGHT - ARENA_PAD - b.radius
      );

      if (b.stateTimer <= 0) {
        this.beginBossPattern(b, angToPlayer);
      }
    } else if (b.state === 'TELEGRAPH') {
      // Hold briefly while telegraph fills
      if (b.stateTimer <= 0) {
        b.state = 'EXECUTING';
        soundEngine.playBossAttack();
        if (b.kind === 'macrophage') {
          b.stateTimer = 0.45;
        } else if (b.kind === 'nk_cell') {
          b.stateTimer = 0.28;
        } else if (b.kind === 'cilia_giant') {
          b.stateTimer = 0.65;
          b.burstCounter = b.phaseTwo ? 3 : 2;
          b.burstTimer = 0;
        } else if (b.kind === 'dendritic_commander') {
          b.stateTimer = 0.6;
          b.burstCounter = 2;
          b.burstTimer = 0;
        } else {
          b.stateTimer = b.phaseTwo ? 1.15 : 0.85;
          b.burstCounter = b.phaseTwo ? 6 : 4;
          b.burstTimer = 0;
        }
      }
    } else if (b.state === 'EXECUTING') {
      this.executeBossPattern(b, dt);
      if (b.stateTimer <= 0) {
        b.state = 'RECOVER';
        b.stateTimer = b.phaseTwo ? 0.55 : 0.85;
      }
    } else if (b.state === 'RECOVER') {
      if (b.stateTimer <= 0) {
        b.state = 'IDLE';
        b.stateTimer = b.phaseTwo ? 0.95 : 1.35;
      }
    }

    // Contact damage
    if (dist(b.x, b.y, p.x, p.y) <= b.radius + p.radius - 3) {
      this.damagePlayer(b.contactDamage);
    }
  }

  private spawnBoss(): void {
    const cfg = this.currentStage.boss;
    const bx = WORLD_WIDTH * 0.78;
    const by = WORLD_HEIGHT * 0.5;
    this.boss = {
      kind: cfg.kind,
      name: cfg.name,
      subtitle: cfg.subtitle,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      radius: cfg.radius,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      shield: cfg.maxShield,
      maxShield: cfg.maxShield,
      shieldRegenDelay: 0,
      speed: cfg.speed,
      contactDamage: cfg.contactDamage,
      color: cfg.color,
      accentColor: cfg.accentColor,
      hitFlash: 0,
      poisonTimer: 0,
      poisonTickTimer: 0,
      angle: Math.PI,
      state: 'IDLE',
      stateTimer: 1.1,
      patternIndex: 0,
      chargeDirX: -1,
      chargeDirY: 0,
      burstCounter: 0,
      burstTimer: 0,
      phaseTwo: false,
    };

    this.spawnBurst(bx, by, cfg.accentColor, 26, 260);
    this.addShake(0.3, 9);
  }

  private beginBossPattern(b: BossEntity, angToPlayer: number): void {
    const p = this.player;
    b.state = 'TELEGRAPH';
    b.patternIndex = (b.patternIndex + 1) % 3;

    if (b.kind === 'macrophage') {
      b.chargeDirX = Math.cos(angToPlayer);
      b.chargeDirY = Math.sin(angToPlayer);
      b.angle = angToPlayer;
      b.stateTimer = b.phaseTwo ? 0.55 : 0.72;
      this.telegraphs.push({
        id: this.nextEntityId++,
        kind: 'line',
        x: b.x,
        y: b.y,
        angle: angToPlayer,
        radius: b.radius * 0.75,
        length: 340,
        elapsed: 0,
        duration: b.stateTimer,
        damage: 0,
        color: '#38BDF8',
        onTrigger: 'charge_impact',
      });
    } else if (b.kind === 'cilia_giant') {
      b.stateTimer = 0.65;
      // Drop a telegraphed mucus hazard near player
      this.telegraphs.push({
        id: this.nextEntityId++,
        kind: 'circle',
        x: clamp(p.x + p.vx * 0.25, 110, WORLD_WIDTH - 110),
        y: clamp(p.y + p.vy * 0.25, 110, WORLD_HEIGHT - 110),
        radius: 68,
        elapsed: 0,
        duration: 0.75,
        damage: 16,
        color: '#14B8A6',
        onTrigger: 'mucus_drop',
      });
    } else if (b.kind === 'nk_cell') {
      b.chargeDirX = Math.cos(angToPlayer);
      b.chargeDirY = Math.sin(angToPlayer);
      b.angle = angToPlayer;
      b.stateTimer = b.phaseTwo ? 0.45 : 0.6;
      if (b.patternIndex === 0) {
        // Precision laser telegraph
        this.telegraphs.push({
          id: this.nextEntityId++,
          kind: 'line',
          x: b.x,
          y: b.y,
          angle: angToPlayer,
          radius: 14,
          length: 760,
          elapsed: 0,
          duration: b.stateTimer,
          damage: 24,
          color: '#F43F5E',
          onTrigger: 'laser_beam',
        });
      } else {
        // High-speed dash slash telegraph
        this.telegraphs.push({
          id: this.nextEntityId++,
          kind: 'line',
          x: b.x,
          y: b.y,
          angle: angToPlayer,
          radius: b.radius * 0.7,
          length: 380,
          elapsed: 0,
          duration: b.stateTimer,
          damage: 0,
          color: '#F43F5E',
          onTrigger: 'charge_impact',
        });
      }
    } else if (b.kind === 'dendritic_commander') {
      b.stateTimer = 0.65;
      if (b.patternIndex === 0 && this.enemies.length < 7) {
        // Summon escort immune cells
        for (let i = 0; i < 2; i++) {
          const sa = angToPlayer + (i === 0 ? -0.9 : 0.9);
          this.spawnEnemy(
            i === 0 ? 'antibody_archer' : 'heavy_leukocyte',
            clamp(b.x + Math.cos(sa) * 76, 60, WORLD_WIDTH - 60),
            clamp(b.y + Math.sin(sa) * 76, 60, WORLD_HEIGHT - 60)
          );
        }
        this.addFloatingText(b.x, b.y - b.radius - 16, '호위 소환!', '#A5B4FC', 18);
      }
      this.telegraphs.push({
        id: this.nextEntityId++,
        kind: 'circle',
        x: p.x,
        y: p.y,
        radius: 82,
        elapsed: 0,
        duration: 0.85,
        damage: 22,
        color: '#6366F1',
        onTrigger: 'aoe_blast',
      });
    } else {
      // Super Antibody Master: multiple telegraphed AoE zones + spiral barrage
      b.stateTimer = b.phaseTwo ? 0.55 : 0.7;
      const blastCount = b.phaseTwo ? 3 : 2;
      for (let i = 0; i < blastCount; i++) {
        const offsetAng = (i * Math.PI * 2) / blastCount + Math.random() * 0.6;
        const tx =
          i === 0
            ? p.x
            : clamp(p.x + Math.cos(offsetAng) * 165, 100, WORLD_WIDTH - 100);
        const ty =
          i === 0
            ? p.y
            : clamp(p.y + Math.sin(offsetAng) * 165, 100, WORLD_HEIGHT - 100);
        this.telegraphs.push({
          id: this.nextEntityId++,
          kind: 'circle',
          x: tx,
          y: ty,
          radius: 84,
          elapsed: 0,
          duration: 0.92 + i * 0.12,
          damage: 26,
          color: '#F59E0B',
          onTrigger: 'aoe_blast',
        });
      }
    }
  }

  private executeBossPattern(b: BossEntity, dt: number): void {
    const p = this.player;
    const angToPlayer = Math.atan2(p.y - b.y, p.x - b.x);

    if (b.kind === 'macrophage') {
      const spd = b.phaseTwo ? 660 : 540;
      b.x = clamp(
        b.x + b.chargeDirX * spd * dt,
        ARENA_PAD + b.radius,
        WORLD_WIDTH - ARENA_PAD - b.radius
      );
      b.y = clamp(
        b.y + b.chargeDirY * spd * dt,
        ARENA_PAD + b.radius,
        WORLD_HEIGHT - ARENA_PAD - b.radius
      );
      // Release radial shockwave bolts at end of charge
      if (b.stateTimer <= dt * 1.5) {
        const count = b.phaseTwo ? 10 : 6;
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 285,
            vy: Math.sin(a) * 285,
            radius: 8,
            damage: 14,
            life: 2.2,
            color: '#38BDF8',
            shape: 'circle',
          });
        }
        this.addShake(0.18, 5);
      }
    } else if (b.kind === 'cilia_giant') {
      b.burstTimer -= dt;
      if (b.burstTimer <= 0 && b.burstCounter > 0) {
        b.burstCounter--;
        b.burstTimer = 0.24;
        const shots = b.phaseTwo ? 7 : 5;
        const spread = 1.1;
        for (let i = 0; i < shots; i++) {
          const a = angToPlayer - spread / 2 + (spread * i) / (shots - 1);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: b.x + Math.cos(a) * b.radius,
            y: b.y + Math.sin(a) * b.radius,
            vx: Math.cos(a) * 330,
            vy: Math.sin(a) * 330,
            radius: 8,
            damage: 16,
            life: 2.4,
            color: '#14B8A6',
            shape: 'mucus',
            appliesSlow: true,
          });
        }
      }
    } else if (b.kind === 'nk_cell') {
      if (b.patternIndex !== 0) {
        const spd = b.phaseTwo ? 820 : 690;
        b.x = clamp(
          b.x + b.chargeDirX * spd * dt,
          ARENA_PAD + b.radius,
          WORLD_WIDTH - ARENA_PAD - b.radius
        );
        b.y = clamp(
          b.y + b.chargeDirY * spd * dt,
          ARENA_PAD + b.radius,
          WORLD_HEIGHT - ARENA_PAD - b.radius
        );
      }
    } else if (b.kind === 'dendritic_commander') {
      b.burstTimer -= dt;
      if (b.burstTimer <= 0 && b.burstCounter > 0) {
        b.burstCounter--;
        b.burstTimer = 0.28;
        const ring = b.phaseTwo ? 12 : 9;
        const offset = b.burstCounter * 0.25;
        for (let i = 0; i < ring; i++) {
          const a = offset + (i * Math.PI * 2) / ring;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: b.x + Math.cos(a) * b.radius * 0.8,
            y: b.y + Math.sin(a) * b.radius * 0.8,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            radius: 7.5,
            damage: 17,
            life: 2.6,
            color: '#818CF8',
            shape: 'antibody',
          });
        }
      }
    } else {
      // Super Antibody Master spiral barrage
      b.burstTimer -= dt;
      if (b.burstTimer <= 0 && b.burstCounter > 0) {
        b.burstCounter--;
        b.burstTimer = 0.17;
        const arms = b.phaseTwo ? 10 : 8;
        const spin = this.elapsedTime * 2.2 + b.burstCounter * 0.28;
        for (let i = 0; i < arms; i++) {
          const a = spin + (i * Math.PI * 2) / arms;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: b.x + Math.cos(a) * b.radius * 0.7,
            y: b.y + Math.sin(a) * b.radius * 0.7,
            vx: Math.cos(a) * 345,
            vy: Math.sin(a) * 345,
            radius: 8,
            damage: 19,
            life: 2.8,
            color: b.phaseTwo ? '#FB7185' : '#F59E0B',
            shape: 'antibody',
          });
        }
      }
    }
  }

  private updateTelegraphs(dt: number): void {
    const p = this.player;
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      if (this.phase !== 'PLAYING') return;
      const t = this.telegraphs[i];
      if (!t) continue;
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        if (t.onTrigger === 'aoe_blast') {
          this.spawnBurst(t.x, t.y, t.color, 18, 220);
          this.addShake(0.22, 7);
          soundEngine.playBossAttack();
          if (dist(p.x, p.y, t.x, t.y) <= t.radius + p.radius * 0.5) {
            this.damagePlayer(t.damage);
          }
        } else if (t.onTrigger === 'mucus_drop') {
          this.spawnBurst(t.x, t.y, '#A3E635', 14, 170);
          if (dist(p.x, p.y, t.x, t.y) <= t.radius + p.radius * 0.4) {
            this.damagePlayer(t.damage);
            p.slowTimer = Math.max(p.slowTimer, 2.0);
          }
          // Spawn temporary mucus slow zone (cap total hazards)
          if (this.hazards.length < 7) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'mucus',
              x: t.x,
              y: t.y,
              radius: 58,
              width: 0,
              height: 0,
              dirX: 0,
              dirY: 0,
              strength: 0.56,
              ttl: 7.5,
            });
          }
        } else if (t.onTrigger === 'laser_beam' && t.angle !== undefined && t.length) {
          this.addShake(0.18, 6);
          soundEngine.playBossAttack();
          // Point-to-segment distance check for precision laser beam
          const dx = Math.cos(t.angle);
          const dy = Math.sin(t.angle);
          const proj = clamp((p.x - t.x) * dx + (p.y - t.y) * dy, 0, t.length);
          const cx = t.x + dx * proj;
          const cy = t.y + dy * proj;
          if (dist(p.x, p.y, cx, cy) <= t.radius + p.radius * 0.65) {
            this.damagePlayer(t.damage);
          }
          // Fire visual fast beam bolts along the line
          for (let step = 40; step < t.length; step += 70) {
            this.particles.push({
              x: t.x + dx * step,
              y: t.y + dy * step,
              vx: (Math.random() - 0.5) * 60,
              vy: (Math.random() - 0.5) * 60,
              size: 10,
              color: '#F43F5E',
              shape: 'square',
              life: 0.28,
              maxLife: 0.28,
              rotation: t.angle,
              vRot: 4,
            });
          }
        }
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.phase !== 'PLAYING') return;
      const proj = this.projectiles[i];
      if (!proj) continue;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (
        proj.life <= 0 ||
        proj.x < 10 ||
        proj.x > WORLD_WIDTH - 10 ||
        proj.y < 10 ||
        proj.y > WORLD_HEIGHT - 10
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        let hit = false;

        // Check towers
        for (const tower of this.towers) {
          if (!tower.alive) continue;
          if (dist(proj.x, proj.y, tower.x, tower.y) <= tower.radius + proj.radius) {
            this.damageTower(tower, proj.damage);
            hit = true;
            break;
          }
        }

        // Check boss
        if (!hit && this.boss) {
          if (
            dist(proj.x, proj.y, this.boss.x, this.boss.y) <=
            this.boss.radius + proj.radius
          ) {
            this.damageBoss(proj.damage);
            hit = true;
            if (this.phase !== 'PLAYING') return;
          }
        }

        // Check enemies
        if (!hit) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const enemy = this.enemies[j];
            if (!enemy) continue;
            if (dist(proj.x, proj.y, enemy.x, enemy.y) <= enemy.radius + proj.radius) {
              this.damageEnemy(enemy, proj.damage);
              hit = true;
              break;
            }
          }
        }

        if (hit) {
          this.spawnBurst(proj.x, proj.y, proj.color, 4, 95);
          if (this.projectiles[i] === proj) {
            this.projectiles.splice(i, 1);
          }
        }
      } else {
        // Enemy projectile hitting player
        if (dist(proj.x, proj.y, p.x, p.y) <= p.radius + proj.radius - 2) {
          this.damagePlayer(proj.damage);
          if (proj.appliesSlow) {
            p.slowTimer = Math.max(p.slowTimer, 1.8);
          }
          this.spawnBurst(proj.x, proj.y, proj.color, 5, 110);
          if (this.projectiles[i] === proj) {
            this.projectiles.splice(i, 1);
          }
          if (this.phase !== 'PLAYING') return;
        }
      }
    }
  }

  private damageTower(tower: TowerEntity, amount: number): void {
    if (!tower.alive) return;
    tower.hitFlash = 0.09;
    tower.shieldRegenDelay = 4.2;
    soundEngine.playHit(true);

    let remaining = amount;
    if (tower.shield > 0) {
      const absorbed = Math.min(tower.shield, remaining);
      tower.shield -= absorbed;
      remaining -= absorbed;
      this.addFloatingText(
        tower.x + (Math.random() - 0.5) * 20,
        tower.y - tower.radius - 6,
        `-${Math.round(absorbed)}`,
        '#38BDF8',
        15
      );
    }

    if (remaining > 0) {
      tower.hp -= remaining;
      this.addFloatingText(
        tower.x + (Math.random() - 0.5) * 22,
        tower.y - tower.radius,
        `-${Math.round(remaining)}`,
        '#FDE047',
        16
      );
    }

    if (tower.hp <= 0) {
      tower.alive = false;
      tower.hp = 0;
      soundEngine.playTowerDestroy();
      this.addShake(0.32, 10);
      this.spawnBurst(tower.x, tower.y, '#F43F5E', 24, 270);
      this.spawnBurst(tower.x, tower.y, '#FFFFFF', 14, 200);
      this.particles.push({
        x: tower.x,
        y: tower.y,
        vx: 0,
        vy: 0,
        size: 36,
        color: '#F43F5E',
        shape: 'ring',
        life: 0.42,
        maxLife: 0.42,
        rotation: 0,
        vRot: 0,
      });

      this.addScore(400 + this.currentStage.id * 100);
      this.spawnNutrientOrbs(tower.x, tower.y, 5, 12, 35);
      this.addFloatingText(tower.x, tower.y - 16, '타워 파괴!', '#FCA5A5', 22);
      this.emitHud();
    }
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, color = '#FEF08A'): void {
    enemy.hp -= amount;
    enemy.hitFlash = 0.09;
    soundEngine.playHit(false);
    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 14,
      enemy.y - enemy.radius - 4,
      `${amount}`,
      color,
      14
    );

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.enemiesDefeated += 1;
      this.addScore(enemy.scoreValue);
      this.spawnBurst(enemy.x, enemy.y, '#38BDF8', 9, 150);
      this.spawnNutrientOrbs(enemy.x, enemy.y, 1, enemy.nutrientValue, 25);
    }
  }

  private damageBoss(amount: number, color = '#FEF08A'): void {
    if (!this.boss) return;
    const b = this.boss;
    b.hitFlash = 0.08;
    b.shieldRegenDelay = 4.5;
    soundEngine.playHit(true);

    let remaining = amount;
    if (b.shield > 0) {
      const absorbed = Math.min(b.shield, remaining);
      b.shield -= absorbed;
      remaining -= absorbed;
      this.addFloatingText(
        b.x + (Math.random() - 0.5) * 30,
        b.y - b.radius - 6,
        `-${Math.round(absorbed)}`,
        '#38BDF8',
        16
      );
    }

    if (remaining > 0) {
      b.hp -= remaining;
      this.addFloatingText(
        b.x + (Math.random() - 0.5) * 32,
        b.y - b.radius,
        `-${Math.round(remaining)}`,
        color,
        17
      );
    }

    if (b.hp <= 0) {
      const cfg = this.currentStage.boss;
      this.spawnBurst(b.x, b.y, cfg.accentColor, 36, 320);
      this.spawnBurst(b.x, b.y, '#FFFFFF', 20, 240);
      this.addShake(0.45, 13);
      this.addScore(cfg.scoreValue);
      this.nutrients += cfg.nutrientDrop;
      this.boss = null;
      this.enemies = [];
      this.projectiles = [];
      this.telegraphs = [];

      // Check Stage 5 Victory vs Stage Clear
      if (this.stageIndex >= STAGES.length - 1) {
        const saved = saveBestRecord(this.score, STAGES.length);
        this.bestRecord = saved.record;
        if (saved.isNewBestScore) this.isNewBestScore = true;
        this.phase = 'VICTORY';
        soundEngine.playVictory();
      } else {
        // FR-05: Partial HP recovery on Stage Clear (35% Max HP)
        const healAmt = Math.round(this.player.maxHp * 0.35);
        const before = this.player.hp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.lastHealAmount = Math.max(0, Math.round(this.player.hp - before));

        const saved = saveBestRecord(this.score, this.currentStage.id);
        this.bestRecord = saved.record;
        if (saved.isNewBestScore) this.isNewBestScore = true;

        this.phase = 'STAGE_CLEAR';
        soundEngine.playStageClear();
      }

      this.keys.clear();
      this.mouseDown = false;
      this.virtualFire = false;
      this.emitHud();
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.dashTimer > 0) return;

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.62;
    p.hitFlash = 0.16;
    soundEngine.playPlayerHurt();
    this.addShake(0.22, 8);
    this.spawnBurst(p.x, p.y, '#F43F5E', 10, 160);
    this.addFloatingText(p.x, p.y - 26, `-${amount}`, '#FB7185', 18);

    if (p.hp <= 0) {
      const saved = saveBestRecord(this.score, this.currentStage.id);
      this.bestRecord = saved.record;
      if (saved.isNewBestScore) this.isNewBestScore = true;
      this.phase = 'GAME_OVER';
      this.keys.clear();
      this.mouseDown = false;
      this.virtualFire = false;
      soundEngine.playGameOver();
    }

    this.emitHud();
  }

  private spawnNutrientOrbs(
    x: number,
    y: number,
    count: number,
    nutrientVal: number,
    scoreVal: number
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 110;
      this.nutrientOrbs.push({
        id: this.nextEntityId++,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        value: nutrientVal,
        scoreValue: scoreVal,
        radius: 8,
        life: 14,
      });
    }
  }

  private updateNutrients(dt: number): void {
    const p = this.player;
    for (let i = this.nutrientOrbs.length - 1; i >= 0; i--) {
      const n = this.nutrientOrbs[i];
      n.life -= dt;
      if (n.life <= 0) {
        this.nutrientOrbs.splice(i, 1);
        continue;
      }

      n.vx *= Math.pow(0.08, dt);
      n.vy *= Math.pow(0.08, dt);

      const d = dist(n.x, n.y, p.x, p.y);
      if (d < 145) {
        const ang = Math.atan2(p.y - n.y, p.x - n.x);
        n.vx += Math.cos(ang) * 900 * dt;
        n.vy += Math.sin(ang) * 900 * dt;
      }

      n.x = clamp(n.x + n.vx * dt, ARENA_PAD, WORLD_WIDTH - ARENA_PAD);
      n.y = clamp(n.y + n.vy * dt, ARENA_PAD, WORLD_HEIGHT - ARENA_PAD);

      if (d <= p.radius + n.radius + 4) {
        this.nutrients += n.value;
        this.addScore(n.scoreValue);
        // Tiny micro-heal (+2 HP) from absorbing fresh nutrients
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 2);
        }
        soundEngine.playPickup();
        this.nutrientOrbs.splice(i, 1);
      }
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestRecord.bestScore) {
      const saved = saveBestRecord(this.score, this.currentStage.id);
      this.bestRecord = saved.record;
      this.isNewBestScore = true;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number
  ): void {
    const shapes: Array<'square' | 'triangle' | 'circle'> = [
      'square',
      'triangle',
      'circle',
    ];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const maxLife = 0.25 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 6,
        color,
        shape: shapes[i % shapes.length],
        life: maxLife,
        maxLife,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    size = 15
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -48,
      text,
      color,
      size,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private addShake(duration: number, magnitude: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  private updateParticlesAndTexts(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
      pt.rotation += pt.vRot * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.45, dt);
    }
  }

  private render(): void {
    const shakeOffset =
      this.shakeTimer > 0
        ? {
            x: (Math.random() - 0.5) * 2 * this.shakeMagnitude,
            y: (Math.random() - 0.5) * 2 * this.shakeMagnitude,
          }
        : { x: 0, y: 0 };

    const transform = renderFrame(
      this.ctx,
      this.viewportW,
      this.viewportH,
      {
        stage: this.currentStage,
        time: this.elapsedTime,
        player: this.player,
        towers: this.towers,
        enemies: this.enemies,
        boss: this.boss,
        projectiles: this.projectiles,
        hazards: this.hazards,
        telegraphs: this.telegraphs,
        nutrients: this.nutrientOrbs,
        particles: this.particles,
        floatingTexts: this.floatingTexts,
        pointerWorld: this.pointerWorld,
        shakeOffset,
      }
    );

    this.viewScale = transform.scale;
    this.viewOffsetX = transform.offsetX;
    this.viewOffsetY = transform.offsetY;
  }

  private emitHud(): void {
    const stage = this.currentStage;
    const towersDestroyed = this.towers.filter((t) => !t.alive).length;

    this.onHudUpdate({
      phase: this.phase,
      subPhase: this.subPhase,
      stageId: stage.id,
      stageName: stage.name,
      stageShortName: stage.shortName,
      stageGimmick: stage.gimmickSummary,
      isDarkArena: stage.palette.isDarkArena,
      hp: Math.ceil(this.player.hp),
      maxHp: Math.ceil(this.player.maxHp),
      score: this.score,
      nutrients: this.nutrients,
      towersDestroyed,
      towersTotal: this.towers.length,
      enemiesDefeated: this.enemiesDefeated,
      toxinCooldown: this.player.toxinCooldown,
      toxinMaxCooldown: this.player.toxinMaxCooldown,
      dashCooldown: this.player.dashCooldown,
      dashMaxCooldown: this.player.dashMaxCooldown,
      playerAttack: this.player.attack,
      playerSpeed: this.player.speed,
      upgradeLevels: { ...this.player.upgradeLevels },
      boss: this.boss
        ? {
            name: this.boss.name,
            subtitle: this.boss.subtitle,
            hp: Math.ceil(this.boss.hp),
            maxHp: Math.ceil(this.boss.maxHp),
            shield: Math.ceil(this.boss.shield),
            maxShield: Math.ceil(this.boss.maxShield),
            phaseTwo: this.boss.phaseTwo,
          }
        : null,
      bossWarningText: this.bossWarningText,
      lastHealAmount: this.lastHealAmount,
      isNewBestScore: this.isNewBestScore,
      bestRecord: this.bestRecord,
      muted: soundEngine.isMuted(),
      isSlowed: this.isSlowedThisFrame,
    });
  }
}
