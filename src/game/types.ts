export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type StageSubPhase = 'TOWERS' | 'BOSS_WARNING' | 'BOSS_FIGHT';

export type TowerRole = 'spawner' | 'turret' | 'bastion';

export type EnemyKind =
  | 'neutrophil'
  | 'mucus_guard'
  | 'macrophage_unit'
  | 'antibody_archer'
  | 'heavy_leukocyte';

export type BossKind =
  | 'macrophage'
  | 'cilia_giant'
  | 'nk_cell'
  | 'dendritic_commander'
  | 'super_antibody_master';

export type UpgradeOptionId = 'attack' | 'hp' | 'speed';

export interface BestRecord {
  bestScore: number;
  bestStage: number;
  updatedAt: string;
}

export interface StagePalette {
  isDarkArena: boolean;
  bgBase: string;
  bgPattern: string;
  bgAccent: string;
  borderWall: string;
  hazardFill: string;
  hazardStroke: string;
}

export interface TowerBlueprint {
  x: number;
  y: number;
  role: TowerRole;
  maxHp: number;
  maxShield: number;
  spawnInterval: number;
  fireInterval: number;
  projectileDamage: number;
  projectileSpeed: number;
}

export interface HazardBlueprint {
  kind: 'mucus' | 'current';
  x: number;
  y: number;
  radius?: number;
  width?: number;
  height?: number;
  dirX?: number;
  dirY?: number;
  strength: number;
}

export interface BossConfig {
  kind: BossKind;
  name: string;
  subtitle: string;
  maxHp: number;
  maxShield: number;
  radius: number;
  speed: number;
  contactDamage: number;
  scoreValue: number;
  nutrientDrop: number;
  color: string;
  accentColor: string;
}

export interface StageConfig {
  id: number;
  name: string;
  shortName: string;
  description: string;
  difficultyLabel: string;
  gimmickSummary: string;
  palette: StagePalette;
  playerSpawn: { x: number; y: number };
  towers: TowerBlueprint[];
  enemyRoster: EnemyKind[];
  maxEnemies: number;
  enemyStatScale: number;
  hazards: HazardBlueprint[];
  boss: BossConfig;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  attack: number;
  speed: number;
  fireInterval: number;
  fireTimer: number;
  invulnTimer: number;
  hitFlash: number;
  // Active Skill 1: Toxin Spray
  toxinCooldown: number;
  toxinMaxCooldown: number;
  toxinPulseTimer: number;
  toxinRadius: number;
  // Active Skill 2: Surge Dash
  dashCooldown: number;
  dashMaxCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  // Status & growth
  slowTimer: number;
  dashTrail: Array<{ x: number; y: number; alpha: number }>;
  upgradeLevels: {
    attack: number;
    hp: number;
    speed: number;
  };
}

export interface TowerEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  role: TowerRole;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRegenDelay: number;
  alive: boolean;
  spawnTimer: number;
  fireTimer: number;
  fireInterval: number;
  spawnInterval: number;
  projectileDamage: number;
  projectileSpeed: number;
  hitFlash: number;
  pulsePhase: number;
  aimAngle: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireTimer: number;
  fireInterval: number;
  hitFlash: number;
  poisonTimer: number;
  poisonTickTimer: number;
  scoreValue: number;
  nutrientValue: number;
  angle: number;
}

export interface TelegraphZone {
  id: number;
  kind: 'circle' | 'line' | 'cone';
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  angle?: number;
  spread?: number;
  radius: number;
  length?: number;
  elapsed: number;
  duration: number;
  damage: number;
  color: string;
  onTrigger: 'aoe_blast' | 'laser_beam' | 'charge_impact' | 'mucus_drop';
}

export interface BossEntity {
  kind: BossKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRegenDelay: number;
  speed: number;
  contactDamage: number;
  color: string;
  accentColor: string;
  hitFlash: number;
  poisonTimer: number;
  poisonTickTimer: number;
  angle: number;
  // Pattern AI
  state: 'IDLE' | 'TELEGRAPH' | 'EXECUTING' | 'RECOVER';
  stateTimer: number;
  patternIndex: number;
  chargeDirX: number;
  chargeDirY: number;
  burstCounter: number;
  burstTimer: number;
  phaseTwo: boolean;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
  shape: 'circle' | 'diamond' | 'antibody' | 'mucus' | 'beam';
  appliesSlow?: boolean;
  pierce?: number;
}

export interface HazardEntity {
  id: number;
  kind: 'mucus' | 'current';
  x: number;
  y: number;
  radius: number;
  width: number;
  height: number;
  dirX: number;
  dirY: number;
  strength: number;
  ttl?: number;
}

export interface NutrientOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  scoreValue: number;
  radius: number;
  life: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'square' | 'triangle' | 'circle' | 'ring';
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  subPhase: StageSubPhase;
  stageId: number;
  stageName: string;
  stageShortName: string;
  stageGimmick: string;
  isDarkArena: boolean;
  hp: number;
  maxHp: number;
  score: number;
  nutrients: number;
  towersDestroyed: number;
  towersTotal: number;
  enemiesDefeated: number;
  toxinCooldown: number;
  toxinMaxCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  playerAttack: number;
  playerSpeed: number;
  upgradeLevels: {
    attack: number;
    hp: number;
    speed: number;
  };
  boss: {
    name: string;
    subtitle: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    phaseTwo: boolean;
  } | null;
  bossWarningText: string | null;
  lastHealAmount: number;
  isNewBestScore: boolean;
  bestRecord: BestRecord;
  muted: boolean;
  isSlowed: boolean;
}
