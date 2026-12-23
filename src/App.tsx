import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StageOverlays } from './components/StageOverlays';
import { TitleScreen } from './components/TitleScreen';
import { GermInvasionEngine } from './game/engine';
import { STAGES } from './game/stages';
import { loadBestRecord, loadMutedPreference } from './game/storage';
import { HudSnapshot, UpgradeOptionId } from './game/types';

function createInitialSnapshot(): HudSnapshot {
  const first = STAGES[0];
  return {
    phase: 'TITLE',
    subPhase: 'TOWERS',
    stageId: first.id,
    stageName: first.name,
    stageShortName: first.shortName,
    stageGimmick: first.gimmickSummary,
    isDarkArena: first.palette.isDarkArena,
    hp: 145,
    maxHp: 145,
    score: 0,
    nutrients: 0,
    towersDestroyed: 0,
    towersTotal: first.towers.length,
    enemiesDefeated: 0,
    toxinCooldown: 0,
    toxinMaxCooldown: 6.2,
    dashCooldown: 0,
    dashMaxCooldown: 3.4,
    playerAttack: 24,
    playerSpeed: 260,
    upgradeLevels: { attack: 0, hp: 0, speed: 0 },
    boss: null,
    bossWarningText: null,
    lastHealAmount: 0,
    isNewBestScore: false,
    bestRecord: loadBestRecord(),
    muted: loadMutedPreference(),
    isSlowed: false,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GermInvasionEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialSnapshot());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GermInvasionEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToxin = useCallback(() => {
    engineRef.current?.triggerToxin();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleVirtualMove = useCallback((dx: number, dy: number) => {
    engineRef.current?.setVirtualMove(dx, dy);
  }, []);

  const handleVirtualFire = useCallback((active: boolean) => {
    engineRef.current?.setVirtualFire(active);
  }, []);

  const handleSelectUpgrade = useCallback((option: UpgradeOptionId) => {
    engineRef.current?.applyUpgradeAndProceed(option);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090D16]">
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${hud.phase === 'PLAYING' ? 'cursor-crosshair' : 'cursor-default'}`}
        aria-label="세균의 몸속 침입 대작전 게임 화면"
      />

      {hud.phase === 'TITLE' && (
        <TitleScreen
          bestRecord={hud.bestRecord}
          muted={hud.muted}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <GameHud
          hud={hud}
          onPause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToxin={handleToxin}
          onDash={handleDash}
          onVirtualMove={handleVirtualMove}
          onVirtualFire={handleVirtualFire}
        />
      )}

      <StageOverlays
        hud={hud}
        onResume={handleTogglePause}
        onRestart={handleStart}
        onTitle={handleReturnTitle}
        onSelectUpgrade={handleSelectUpgrade}
      />
    </div>
  );
}
