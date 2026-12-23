import {
  BossEntity,
  EnemyEntity,
  FloatingText,
  HazardEntity,
  NutrientOrb,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  StageConfig,
  TelegraphZone,
  TowerEntity,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export interface RenderState {
  stage: StageConfig;
  time: number;
  player: PlayerState;
  towers: TowerEntity[];
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  projectiles: ProjectileEntity[];
  hazards: HazardEntity[];
  telegraphs: TelegraphZone[];
  nutrients: NutrientOrb[];
  particles: ParticleEntity[];
  floatingTexts: FloatingText[];
  pointerWorld: { x: number; y: number; active: boolean };
  shakeOffset: { x: number; y: number };
}

const INK = '#0F172A';
const SHADOW = 'rgba(15, 23, 42, 0.22)';

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i * Math.PI * 2) / sides;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  stage: StageConfig,
  time: number
): void {
  const { palette } = stage;

  // Base flat fill
  ctx.fillStyle = palette.bgBase;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  ctx.strokeStyle = palette.bgPattern;
  ctx.fillStyle = palette.bgPattern;

  if (stage.id === 1) {
    // Skin Barrier: flat geometric dermal hexagonal grid
    ctx.lineWidth = 2;
    const hexR = 44;
    const dx = hexR * 1.5;
    const dy = hexR * Math.sqrt(3);
    for (let col = -1; col < WORLD_WIDTH / dx + 2; col++) {
      for (let row = -1; row < WORLD_HEIGHT / dy + 2; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        drawPolygon(ctx, cx, cy, hexR - 4, 6, 0);
        ctx.stroke();
      }
    }
  } else if (stage.id === 2) {
    // Airway & Mucosa: rounded cellular tiles
    ctx.lineWidth = 2;
    const step = 76;
    for (let x = 38; x < WORLD_WIDTH; x += step) {
      for (let y = 38; y < WORLD_HEIGHT; y += step) {
        const offset = ((Math.floor(x / step) + Math.floor(y / step)) % 2) * 8;
        ctx.beginPath();
        ctx.roundRect(x - 28 + offset * 0.4, y - 28, 52, 52, 16);
        ctx.stroke();
      }
    }
  } else if (stage.id === 3) {
    // Blood Highway: clean horizontal vascular track bands
    ctx.fillStyle = palette.bgPattern;
    for (let y = 60; y < WORLD_HEIGHT; y += 120) {
      ctx.fillRect(0, y, WORLD_WIDTH, 48);
    }
    ctx.strokeStyle = palette.bgAccent;
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 18]);
    ctx.lineDashOffset = -time * 45;
    for (let y = 120; y < WORLD_HEIGHT; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else if (stage.id === 4) {
    // Lymph Node Fortress: tactical grid + defensive octagon markers
    ctx.lineWidth = 1.5;
    const grid = 64;
    for (let x = 0; x <= WORLD_WIDTH; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.bgAccent;
    ctx.lineWidth = 2;
    drawPolygon(ctx, WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5, 220, 8, Math.PI / 8);
    ctx.stroke();
  } else {
    // Stage 5: Heart Core rhythmic concentric pulse rings
    const beat = Math.pow(Math.max(0, Math.sin(time * 3.8)), 4);
    const cx = WORLD_WIDTH * 0.62;
    const cy = WORLD_HEIGHT * 0.5;
    for (let i = 1; i <= 6; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, i * 110 + beat * 12, 0, Math.PI * 2);
      ctx.lineWidth = i === 2 || i === 4 ? 3 : 2;
      ctx.strokeStyle = i % 2 === 0 ? palette.bgAccent : palette.bgPattern;
      ctx.stroke();
    }
    // Cross axes
    ctx.strokeStyle = palette.bgPattern;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(WORLD_WIDTH, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, WORLD_HEIGHT);
    ctx.stroke();
  }

  // Crisp flat inner arena wall frame
  ctx.strokeStyle = palette.borderWall;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, WORLD_WIDTH - 12, WORLD_HEIGHT - 12);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, WORLD_WIDTH - 24, WORLD_HEIGHT - 24);
  ctx.restore();
}

function drawHazards(
  ctx: CanvasRenderingContext2D,
  hazards: HazardEntity[],
  stage: StageConfig,
  time: number
): void {
  const { palette } = stage;

  for (const h of hazards) {
    ctx.save();
    if (h.kind === 'mucus') {
      const alpha = h.ttl !== undefined ? Math.min(1, h.ttl / 1.5) : 1;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = palette.hazardFill;
      ctx.fill();

      // Diagonal flat vector stripe hatch clipped to circle
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = palette.hazardStroke;
      ctx.globalAlpha = alpha * 0.25;
      ctx.lineWidth = 6;
      for (let d = -h.radius * 2; d <= h.radius * 2; d += 20) {
        ctx.beginPath();
        ctx.moveTo(h.x + d - h.radius, h.y - h.radius);
        ctx.lineTo(h.x + d + h.radius, h.y + h.radius);
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.strokeStyle = palette.hazardStroke;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small "감속" vector indicator
      ctx.fillStyle = palette.hazardStroke;
      ctx.font = '700 12px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('점액 감속', h.x, h.y);
    } else if (h.kind === 'current') {
      const left = h.x - h.width / 2;
      const top = h.y - h.height / 2;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
      ctx.beginPath();
      ctx.roundRect(left, top, h.width, h.height, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Animated flat vector chevrons
      const dir = h.dirX >= 0 ? 1 : -1;
      const spacing = 76;
      const shift = ((time * 110 * dir) % spacing + spacing) % spacing;
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let x = left + shift; x < left + h.width - 14; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x - 8 * dir, h.y - 12);
        ctx.lineTo(x + 6 * dir, h.y);
        ctx.lineTo(x - 8 * dir, h.y + 12);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawTelegraphs(
  ctx: CanvasRenderingContext2D,
  telegraphs: TelegraphZone[]
): void {
  for (const t of telegraphs) {
    const progress = Math.min(1, t.elapsed / t.duration);
    ctx.save();
    if (t.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.fill();
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Expanding inner fill showing exact detonation timing
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * progress, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
      ctx.fill();
    } else if (t.kind === 'line' && t.angle !== undefined && t.length) {
      const ex = t.x + Math.cos(t.angle) * t.length;
      const ey = t.y + Math.sin(t.angle) * t.length;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.lineWidth = t.radius * 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = t.color;
      ctx.lineWidth = Math.max(2, t.radius * 2 * progress * 0.6);
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTowers(
  ctx: CanvasRenderingContext2D,
  towers: TowerEntity[],
  time: number
): void {
  for (const tower of towers) {
    ctx.save();
    if (!tower.alive) {
      // Destroyed flat crater
      drawPolygon(ctx, tower.x, tower.y, tower.radius * 0.88, 8, Math.PI / 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tower.x - 14, tower.y - 14);
      ctx.lineTo(tower.x + 14, tower.y + 14);
      ctx.moveTo(tower.x + 14, tower.y - 14);
      ctx.lineTo(tower.x - 14, tower.y + 14);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const pulse = 1 + Math.sin(time * 4 + tower.pulsePhase) * 0.03;
    const r = tower.radius * pulse;

    // Flat offset drop shadow
    drawPolygon(ctx, tower.x + 4, tower.y + 5, r + 2, 6, Math.PI / 6);
    ctx.fillStyle = SHADOW;
    ctx.fill();

    // Base chassis
    const bodyColor =
      tower.hitFlash > 0
        ? '#FFFFFF'
        : tower.role === 'turret'
          ? '#FFF1F2'
          : tower.role === 'bastion'
            ? '#E0F2FE'
            : '#F8FAFC';

    const accentColor =
      tower.role === 'turret'
        ? '#F43F5E'
        : tower.role === 'bastion'
          ? '#0284C7'
          : '#38BDF8';

    drawPolygon(ctx, tower.x, tower.y, r, tower.role === 'bastion' ? 8 : 6, Math.PI / 6);
    ctx.fillStyle = bodyColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Inner core plate
    drawPolygon(ctx, tower.x, tower.y, r * 0.58, 6, -time * 0.8);
    ctx.fillStyle = tower.hitFlash > 0 ? '#FEF08A' : accentColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Role-specific top turret detail
    if (tower.role === 'turret' || tower.role === 'bastion') {
      ctx.save();
      ctx.translate(tower.x, tower.y);
      ctx.rotate(tower.aimAngle);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(4, -7, r * 0.72, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Spawner portal ring
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Active Shield Ring (Stage 4 & 5)
    if (tower.shield > 0) {
      drawPolygon(ctx, tower.x, tower.y, r + 10, 8, time * 0.6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Flat Vector Health & Shield Bars
    const barW = 74;
    const barH = 9;
    const bx = tower.x - barW / 2;
    const by = tower.y - tower.radius - 24;

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, barW + 4, barH + 4, 4);
    ctx.fill();

    const hpPct = Math.max(0, tower.hp / tower.maxHp);
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = hpPct > 0.45 ? '#F43F5E' : '#FB923C';
    ctx.fillRect(bx, by, barW * hpPct, barH);

    if (tower.maxShield > 0) {
      const sy = by - 9;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(bx - 2, sy - 2, barW + 4, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(bx, sy, barW, 4);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(bx, sy, barW * Math.max(0, tower.shield / tower.maxShield), 4);
    }

    ctx.restore();
  }
}

function drawEnemies(
  ctx: CanvasRenderingContext2D,
  enemies: EnemyEntity[],
  time: number
): void {
  for (const e of enemies) {
    ctx.save();

    // Shadow
    ctx.beginPath();
    ctx.arc(e.x + 3, e.y + 4, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = SHADOW;
    ctx.fill();

    const flash = e.hitFlash > 0;
    const poisoned = e.poisonTimer > 0;

    if (e.kind === 'neutrophil') {
      drawStar(ctx, e.x, e.y, e.radius + 3, e.radius - 3, 6, time * 2.4 + e.id);
      ctx.fillStyle = flash ? '#FFFFFF' : '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = poisoned ? '#15803D' : INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#FDE047' : '#38BDF8';
      ctx.fill();
    } else if (e.kind === 'mucus_guard') {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#FFFFFF' : '#ECFCCB';
      ctx.fill();
      ctx.strokeStyle = poisoned ? '#15803D' : INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      drawPolygon(ctx, e.x, e.y, e.radius * 0.52, 5, e.angle);
      ctx.fillStyle = '#65A30D';
      ctx.fill();
    } else if (e.kind === 'macrophage_unit') {
      drawPolygon(ctx, e.x, e.y, e.radius, 6, e.angle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = poisoned ? '#15803D' : INK;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Forward jaw accent
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(4, 0, e.radius * 0.42, -0.7, 0.7);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (e.kind === 'antibody_archer') {
      // Crisp Y-shaped antibody archer
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#FFF1F2';
      ctx.strokeStyle = poisoned ? '#15803D' : INK;
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.moveTo(-e.radius, -5);
      ctx.lineTo(-2, -5);
      ctx.lineTo(e.radius, -e.radius * 0.85);
      ctx.lineTo(e.radius + 3, -e.radius * 0.45);
      ctx.lineTo(5, 0);
      ctx.lineTo(e.radius + 3, e.radius * 0.45);
      ctx.lineTo(e.radius, e.radius * 0.85);
      ctx.lineTo(-2, 5);
      ctx.lineTo(-e.radius, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#F43F5E';
      ctx.fill();
      ctx.restore();
    } else {
      // Heavy Leukocyte: armored octagon
      drawPolygon(ctx, e.x, e.y, e.radius, 8, Math.PI / 8);
      ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
      ctx.fill();
      ctx.strokeStyle = poisoned ? '#15803D' : INK;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      drawPolygon(ctx, e.x, e.y, e.radius * 0.56, 4, e.angle);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Poison indicator dot
    if (poisoned) {
      ctx.beginPath();
      ctx.arc(e.x + e.radius * 0.65, e.y - e.radius * 0.65, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#84CC16';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Mini HP bar when damaged
    if (e.hp < e.maxHp) {
      const bw = Math.max(26, e.radius * 1.9);
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 11;
      ctx.fillStyle = INK;
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
    }

    ctx.restore();
  }
}

function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: BossEntity,
  time: number
): void {
  ctx.save();
  const flash = boss.hitFlash > 0;
  const r = boss.radius;

  // Ground shadow
  ctx.beginPath();
  ctx.arc(boss.x + 6, boss.y + 8, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fill();

  // Boss outer phase aura
  if (boss.phaseTwo) {
    drawStar(ctx, boss.x, boss.y, r + 16, r + 6, 12, time * 1.8);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
    ctx.fill();
  }

  ctx.save();
  ctx.translate(boss.x, boss.y);

  if (boss.kind === 'macrophage') {
    ctx.rotate(boss.angle);
    drawPolygon(ctx, 0, 0, r, 6, 0);
    ctx.fillStyle = flash ? '#FFFFFF' : boss.color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Heavy maw & core
    ctx.fillStyle = boss.accentColor;
    ctx.beginPath();
    ctx.arc(6, 0, r * 0.56, -0.75, 0.75);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-8, -11, 6, 0, Math.PI * 2);
    ctx.arc(-8, 11, 6, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  } else if (boss.kind === 'cilia_giant') {
    // Waving cilia fringe
    drawStar(ctx, 0, 0, r + 11, r - 4, 14, time * 1.1);
    ctx.fillStyle = flash ? '#FFFFFF' : boss.accentColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#FEF08A' : boss.color;
    ctx.fill();
    ctx.stroke();

    // Center eye core
    ctx.beginPath();
    ctx.arc(Math.cos(boss.angle) * 8, Math.sin(boss.angle) * 8, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#0F766E';
    ctx.fill();
    ctx.stroke();
  } else if (boss.kind === 'nk_cell') {
    ctx.rotate(boss.angle);
    drawStar(ctx, 0, 0, r + 8, r * 0.55, 4, 0);
    ctx.fillStyle = flash ? '#FFFFFF' : boss.accentColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawPolygon(ctx, 0, 0, r * 0.55, 4, Math.PI / 4);
    ctx.fillStyle = boss.color;
    ctx.fill();
    ctx.stroke();

    // Assassin visor
    ctx.fillStyle = INK;
    ctx.fillRect(6, -12, 10, 24);
  } else if (boss.kind === 'dendritic_commander') {
    drawStar(ctx, 0, 0, r + 12, r * 0.58, 6, time * 0.7);
    ctx.fillStyle = flash ? '#FFFFFF' : boss.color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawPolygon(ctx, 0, 0, r * 0.56, 6, -time);
    ctx.fillStyle = boss.accentColor;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();
  } else {
    // Super Antibody Master: grand triple-crest star
    drawStar(ctx, 0, 0, r + 14, r * 0.62, 8, time * 0.9);
    ctx.fillStyle = flash ? '#FFFFFF' : boss.phaseTwo ? '#F43F5E' : boss.accentColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawPolygon(ctx, 0, 0, r * 0.72, 6, -time * 0.6);
    ctx.fillStyle = boss.color;
    ctx.fill();
    ctx.stroke();

    // Triple Y crest
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(time * 1.4 + (i * Math.PI * 2) / 3);
      ctx.fillStyle = boss.phaseTwo ? '#E11D48' : '#D97706';
      ctx.beginPath();
      ctx.roundRect(6, -5, r * 0.55, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  ctx.restore();

  // Boss shield shell
  if (boss.shield > 0) {
    drawPolygon(ctx, boss.x, boss.y, r + 16, 8, -time * 0.8);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  pointerWorld: { x: number; y: number; active: boolean }
): void {
  ctx.save();

  // Toxin spray expanding vector shockwave
  if (player.toxinPulseTimer > 0) {
    const progress = 1 - player.toxinPulseTimer / 0.38;
    const ringR = player.toxinRadius * (0.28 + progress * 0.8);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.beginPath();
    ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(132, 204, 22, 0.25)';
    ctx.fill();
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 6 * (1 - progress * 0.5);
    ctx.stroke();

    drawStar(ctx, player.x, player.y, ringR * 0.92, ringR * 0.72, 12, progress * 1.6);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Dash afterimage trail
  for (const ghost of player.dashTrail) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.45;
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, player.radius * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = '#A3E635';
    ctx.fill();
    ctx.restore();
  }

  // Subtle dashed aim sightline on desktop
  if (pointerWorld.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(
      player.x + Math.cos(player.aimAngle) * (player.radius + 8),
      player.y + Math.sin(player.aimAngle) * (player.radius + 8)
    );
    ctx.lineTo(pointerWorld.x, pointerWorld.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp flat crosshair reticle
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pointerWorld.x, pointerWorld.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pointerWorld.x - 15, pointerWorld.y);
    ctx.lineTo(pointerWorld.x - 6, pointerWorld.y);
    ctx.moveTo(pointerWorld.x + 6, pointerWorld.y);
    ctx.lineTo(pointerWorld.x + 15, pointerWorld.y);
    ctx.moveTo(pointerWorld.x, pointerWorld.y - 15);
    ctx.lineTo(pointerWorld.x, pointerWorld.y - 6);
    ctx.moveTo(pointerWorld.x, pointerWorld.y + 6);
    ctx.lineTo(pointerWorld.x, pointerWorld.y + 15);
    ctx.stroke();
    ctx.restore();
  }

  // Blink opacity slightly on invulnerability frames
  if (player.invulnTimer > 0 && player.dashTimer <= 0 && Math.floor(time * 24) % 2 === 0) {
    ctx.globalAlpha = 0.6;
  }

  // Shadow
  ctx.beginPath();
  ctx.arc(player.x + 3, player.y + 4, player.radius + 1, 0, Math.PI * 2);
  ctx.fillStyle = SHADOW;
  ctx.fill();

  // Animated orbiting germ flagella spikes
  drawStar(ctx, player.x, player.y, player.radius + 6, player.radius - 2, 9, time * 2.6);
  ctx.fillStyle = player.hitFlash > 0 ? '#FFFFFF' : '#16A34A';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Main germ body
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius * 0.86, 0, Math.PI * 2);
  ctx.fillStyle =
    player.hitFlash > 0
      ? '#FFFFFF'
      : player.dashTimer > 0
        ? '#D9F99D'
        : '#4ADE80';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Directional toxin nozzle + fierce arcade eyes
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aimAngle);

  // Nozzle barrel
  ctx.fillStyle = '#84CC16';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(player.radius * 0.45, -5.5, 13, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Two crisp eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(4, -5.5, 4.2, 0, Math.PI * 2);
  ctx.arc(4, 5.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(5.5, -5.2, 2, 0, Math.PI * 2);
  ctx.arc(5.5, 5.2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawNutrients(
  ctx: CanvasRenderingContext2D,
  nutrients: NutrientOrb[],
  time: number
): void {
  for (const n of nutrients) {
    ctx.save();
    const bob = Math.sin(time * 6 + n.id) * 1.5;
    drawPolygon(ctx, n.x, n.y + bob, n.radius, 4, Math.PI / 4 + time * 1.4);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(n.x, n.y + bob, n.radius * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.restore();
  }
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileEntity[]
): void {
  for (const p of projectiles) {
    ctx.save();
    if (p.shape === 'diamond') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.45, 0);
      ctx.lineTo(0, p.radius * 0.85);
      ctx.lineTo(-p.radius * 1.2, 0);
      ctx.lineTo(0, -p.radius * 0.85);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (p.shape === 'antibody') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-p.radius, 0);
      ctx.lineTo(1, 0);
      ctx.lineTo(p.radius, -p.radius * 0.8);
      ctx.moveTo(1, 0);
      ctx.lineTo(p.radius, p.radius * 0.8);
      ctx.stroke();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (p.shape === 'beam') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-p.radius * 1.9, -p.radius * 0.65, p.radius * 3.8, p.radius * 1.3, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: ParticleEntity[]
): void {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);

    if (pt.shape === 'ring') {
      const expand = 1 + (1 - alpha) * 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * expand, 0, Math.PI * 2);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4 * alpha;
      ctx.stroke();
    } else if (pt.shape === 'square') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
    } else if (pt.shape === 'triangle') {
      drawPolygon(ctx, 0, 0, pt.size, 3, 0);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[]
): void {
  for (const ft of texts) {
    const alpha = Math.max(0, Math.min(1, ft.life / (ft.maxLife * 0.65)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${ft.size}px "Outfit", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  viewportW: number,
  viewportH: number,
  state: RenderState
): { scale: number; offsetX: number; offsetY: number } {
  // Fill outer letterbox with clean dark ink
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, viewportW, viewportH);

  const scale = Math.min(viewportW / WORLD_WIDTH, viewportH / WORLD_HEIGHT);
  const offsetX = (viewportW - WORLD_WIDTH * scale) / 2;
  const offsetY = (viewportH - WORLD_HEIGHT * scale) / 2;

  ctx.save();
  ctx.translate(
    offsetX + state.shakeOffset.x * scale,
    offsetY + state.shakeOffset.y * scale
  );
  ctx.scale(scale, scale);

  // Clip strictly to arena bounds
  ctx.beginPath();
  ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.clip();

  drawArenaBackground(ctx, state.stage, state.time);
  drawHazards(ctx, state.hazards, state.stage, state.time);
  drawTelegraphs(ctx, state.telegraphs);
  drawNutrients(ctx, state.nutrients, state.time);
  drawTowers(ctx, state.towers, state.time);
  drawEnemies(ctx, state.enemies, state.time);
  if (state.boss) {
    drawBoss(ctx, state.boss, state.time);
  }
  drawPlayer(ctx, state.player, state.time, state.pointerWorld);
  drawProjectiles(ctx, state.projectiles);
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();

  return { scale, offsetX, offsetY };
}
