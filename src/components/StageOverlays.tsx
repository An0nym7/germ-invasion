import type { ReactNode } from 'react';
import {
  ArrowRight,
  Heart,
  Home,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { STAGES } from '../game/stages';
import { HudSnapshot, UpgradeOptionId } from '../game/types';

interface StageOverlaysProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSelectUpgrade: (option: UpgradeOptionId) => void;
}

export function StageOverlays({
  hud,
  onResume,
  onRestart,
  onTitle,
  onSelectUpgrade,
}: StageOverlaysProps) {
  if (hud.phase === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-[2px] p-4">
        <div className="w-full max-w-md bg-slate-900 border-2 border-slate-700 rounded-xl p-6 shadow-[6px_6px_0px_#020617] animate-pop-in">
          <div className="text-xs font-semibold text-slate-400 mb-1">
            Stage {hud.stageId} · {hud.stageShortName}
          </div>
          <h2 className="font-display text-2xl font-black text-white mb-5">
            일시정지
          </h2>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-lg border-2 border-slate-950 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>계속하기</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm rounded-lg border-2 border-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>처음부터 다시 하기</span>
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-950 hover:bg-slate-800 text-slate-300 font-semibold text-sm rounded-lg border-2 border-slate-800 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>타이틀로 돌아가기</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'STAGE_CLEAR') {
    const nextStage = STAGES[Math.min(STAGES.length - 1, hud.stageId)];
    const upgrades: Array<{
      id: UpgradeOptionId;
      title: string;
      effect: string;
      detail: string;
      level: number;
      accentClass: string;
      icon: ReactNode;
    }> = [
      {
        id: 'attack',
        title: '공격력 강화',
        effect: '기본 공격력 +28% · 연사 속도 +10%',
        detail: `현재 공격력 ${hud.playerAttack} → ${Math.round(hud.playerAttack * 1.28)} (스킬 피해 포함)`,
        level: hud.upgradeLevels.attack,
        accentClass: 'border-amber-400/80 hover:border-amber-300',
        icon: <Swords className="w-5 h-5 text-amber-400" />,
      },
      {
        id: 'hp',
        title: '최대 체력 증가',
        effect: '최대 체력 +45 · 즉시 +45 추가 회복',
        detail: `최대 체력 ${hud.maxHp} → ${hud.maxHp + 45}`,
        level: hud.upgradeLevels.hp,
        accentClass: 'border-emerald-400/80 hover:border-emerald-300',
        icon: <Heart className="w-5 h-5 text-emerald-400" />,
      },
      {
        id: 'speed',
        title: '이동 속도 향상',
        effect: '이동 속도 +14% · 스킬 쿨타임 10% 단축',
        detail: `이동 속도 ${hud.playerSpeed} → ${Math.round(hud.playerSpeed * 1.14)}`,
        level: hud.upgradeLevels.speed,
        accentClass: 'border-sky-400/80 hover:border-sky-300',
        icon: <Zap className="w-5 h-5 text-sky-400" />,
      },
    ];

    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/84 backdrop-blur-[2px] p-4 overflow-y-auto">
        <div className="w-full max-w-3xl bg-slate-900 border-2 border-emerald-500/80 rounded-xl p-6 sm:p-8 shadow-[6px_6px_0px_#020617] animate-pop-in">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-2">
            <span className="text-xs font-bold text-emerald-400">
              Stage {hud.stageId} 돌파 완료
            </span>
            <span className="font-mono-tabular text-xs text-slate-400">
              현재 점수 {hud.score.toLocaleString()} · 영양분 {hud.nutrients.toLocaleString()}
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-black text-white mb-2">
            {hud.stageShortName} 장악 성공
          </h2>

          <p className="text-sm text-slate-300 mb-6">
            스테이지 클리어 보상으로 세균 체력이{' '}
            <span className="font-mono-tabular font-bold text-emerald-400">
              +{hud.lastHealAmount} 회복
            </span>
            되었습니다 (현재 HP {hud.hp}/{hud.maxHp}). 다음 구역{' '}
            <strong className="text-white">{nextStage.shortName}</strong> 진입 전
            강화할 능력을 선택하세요.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {upgrades.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUpgrade(u.id)}
                className={`group flex flex-col justify-between text-left p-5 rounded-xl bg-slate-950 border-2 transition-all hover:-translate-y-0.5 shadow-[4px_4px_0px_#020617] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${u.accentClass}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    {u.icon}
                    <span className="font-mono-tabular text-xs text-slate-400">
                      Lv.{u.level} → Lv.{u.level + 1}
                    </span>
                  </div>
                  <div className="font-display text-lg font-extrabold text-white mb-1.5">
                    {u.title}
                  </div>
                  <div className="text-xs font-semibold text-slate-200 mb-2">
                    {u.effect}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-tabular">
                    {u.detail}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-400 group-hover:text-emerald-300">
                  <span>선택하고 다음 스테이지</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'GAME_OVER' || hud.phase === 'VICTORY') {
    const isVictory = hud.phase === 'VICTORY';
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/86 backdrop-blur-[2px] p-4">
        <div
          className={`w-full max-w-lg bg-slate-900 border-2 rounded-xl p-6 sm:p-8 shadow-[6px_6px_0px_#020617] animate-pop-in ${
            isVictory ? 'border-amber-400' : 'border-rose-500/80'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-bold ${
                isVictory ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {isVictory ? '전체 5개 스테이지 정복' : `Stage ${hud.stageId} · ${hud.stageShortName}에서 저지됨`}
            </span>
            {hud.isNewBestScore && (
              <span className="text-xs font-extrabold text-amber-300">
                최고 점수 경신!
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 mb-2">
            {isVictory && <Trophy className="w-7 h-7 text-amber-400 shrink-0" />}
            <h2 className="font-display text-3xl font-black text-white">
              {isVictory ? '심장 코어 침입 성공!' : '면역 체계에 제압됨'}
            </h2>
          </div>

          <p className="text-sm text-slate-300 mb-6">
            {isVictory
              ? '슈퍼 항체 마스터까지 격파하며 인체 모든 면역 방어선을 완벽히 돌파했습니다.'
              : '강력한 면역세포 방어선에 막혔습니다. 돌진 회피와 독소 분사를 활용해 다시 도전해보세요.'}
          </p>

          {/* Clean unboxed tabular stats grid */}
          <div className="grid grid-cols-2 gap-4 py-4 mb-6 border-y border-slate-800">
            <div>
              <div className="text-xs text-slate-400">최종 점수</div>
              <div className="font-mono-tabular text-2xl font-extrabold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">역대 최고 점수</div>
              <div className="font-mono-tabular text-2xl font-extrabold text-amber-400">
                {hud.bestRecord.bestScore.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">도달 스테이지</div>
              <div className="font-mono-tabular text-base font-bold text-slate-200">
                Stage {hud.stageId} / 5 (최고 Stage {hud.bestRecord.bestStage})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">격파한 면역세포</div>
              <div className="font-mono-tabular text-base font-bold text-slate-200">
                {hud.enemiesDefeated.toLocaleString()}기
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-lg border-2 border-slate-950 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>다시 하기</span>
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm rounded-lg border-2 border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>타이틀로</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
