import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Gamepad2,
  Pause,
  Shield,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onToxin: () => void;
  onDash: () => void;
  onVirtualMove: (dx: number, dy: number) => void;
  onVirtualFire: (active: boolean) => void;
}

export function GameHud({
  hud,
  onPause,
  onToggleMute,
  onToxin,
  onDash,
  onVirtualMove,
  onVirtualFire,
}: GameHudProps) {
  const [showTouchPad, setShowTouchPad] = useState(false);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);

  useEffect(() => {
    const isCoarse =
      window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isCoarse) {
      setShowTouchPad(true);
    }
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const toxinReady = hud.toxinCooldown <= 0.05;
  const dashReady = hud.dashCooldown <= 0.05;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const base = stickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    setStickOffset({ x: dx, y: dy });
    onVirtualMove(dx / maxR, dy / maxR);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setStickOffset({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP HUD BAR */}
      <div className="flex flex-col gap-2.5">
        <div className="pointer-events-auto w-full max-w-[1280px] mx-auto bg-slate-950/90 border-2 border-slate-800 rounded-xl px-3.5 py-2.5 shadow-[4px_4px_0px_#020617] flex flex-wrap items-center justify-between gap-3">
          {/* Left: Stage & Tower Objective */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="min-w-0">
              <div className="text-xs text-slate-400 truncate">
                Stage {hud.stageId} / 5 · {hud.stageShortName}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs font-bold text-slate-200 whitespace-nowrap">
                  면역 타워
                </span>
                <div className="flex items-center gap-1.5" aria-label={`타워 ${hud.towersDestroyed}/${hud.towersTotal} 파괴`}>
                  {Array.from({ length: hud.towersTotal }).map((_, idx) => {
                    const destroyed = idx < hud.towersDestroyed;
                    return (
                      <span
                        key={idx}
                        className={`inline-block w-3.5 h-3.5 rounded-[3px] border-2 transition-colors ${
                          destroyed
                            ? 'bg-emerald-500 border-emerald-300'
                            : 'bg-rose-500/85 border-rose-200'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono-tabular text-xs font-bold text-slate-100 whitespace-nowrap">
                  {hud.towersDestroyed}/{hud.towersTotal} 파괴
                </span>
              </div>
            </div>
          </div>

          {/* Center: Player HP Bar with explicit text & numeric readout */}
          <div className="flex-1 min-w-[160px] max-w-xs">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-slate-200">
                세균 체력 {hud.isSlowed ? '· 점액 감속' : ''}
              </span>
              <span className="font-mono-tabular font-bold text-emerald-400">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            <div className="w-full h-3 bg-slate-800 border border-slate-700 rounded-sm overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  hpPct > 50
                    ? 'bg-emerald-500'
                    : hpPct > 25
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Right: Score, Nutrients & Action Controls */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-4 pr-1 text-right">
              <div>
                <div className="text-[11px] text-slate-400">점수</div>
                <div className="font-mono-tabular text-sm font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">영양분</div>
                <div className="font-mono-tabular text-sm font-bold text-amber-400">
                  {hud.nutrients.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex md:hidden items-center gap-2 text-xs font-mono-tabular font-bold text-white">
              <span>{hud.score.toLocaleString()}점</span>
            </div>

            <button
              type="button"
              onClick={() => setShowTouchPad((prev) => !prev)}
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border-2 transition-colors cursor-pointer ${
                showTouchPad
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
              title="터치 조이스틱 표시 전환"
              aria-label="터치 조이스틱 표시 전환"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-900 border-2 border-slate-700 text-slate-200 hover:border-slate-500 transition-colors cursor-pointer"
              title={hud.muted ? '효과음 켜기' : '효과음 끄기'}
              aria-label={hud.muted ? '효과음 켜기' : '효과음 끄기'}
            >
              {hud.muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-900 border-2 border-slate-700 text-xs font-bold text-slate-100 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="일시정지"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">일시정지</span>
            </button>
          </div>
        </div>

        {/* BOSS WARNING BANNER */}
        {hud.bossWarningText && (
          <div className="w-full max-w-md mx-auto bg-rose-600 border-2 border-slate-950 rounded-lg px-5 py-2.5 text-center shadow-[4px_4px_0px_#020617] animate-pop-in">
            <div className="flex items-center justify-center gap-2 font-display text-base sm:text-lg font-black text-white">
              <Skull className="w-5 h-5" />
              <span>{hud.bossWarningText}</span>
            </div>
          </div>
        )}

        {/* BOSS HEALTH BAR */}
        {hud.boss && (
          <div className="w-full max-w-xl mx-auto bg-slate-950/92 border-2 border-rose-500/80 rounded-xl px-4 py-2.5 shadow-[4px_4px_0px_#020617] animate-pop-in">
            <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-extrabold text-white truncate">
                  {hud.boss.name}
                </span>
                <span className="text-slate-400 hidden sm:inline truncate">
                  · {hud.boss.subtitle}
                </span>
                {hud.boss.phaseTwo && (
                  <span className="text-rose-400 font-extrabold whitespace-nowrap">
                    · 광폭화
                  </span>
                )}
              </div>
              <span className="font-mono-tabular font-bold text-rose-300 shrink-0">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>

            {hud.boss.maxShield > 0 && (
              <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden mb-1">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.boss.shield / hud.boss.maxShield) * 100))}%`,
                  }}
                />
              </div>
            )}

            <div className="w-full h-3 bg-slate-800 border border-slate-700 rounded-sm overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM CONTROLS AREA */}
      <div className="w-full max-w-[1280px] mx-auto flex items-end justify-between gap-4">
        {/* Left: Virtual Joystick (Touch Mode) OR Stage Gimmick Hint (Desktop) */}
        {showTouchPad ? (
          <div
            ref={stickBaseRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="pointer-events-auto relative w-32 h-32 rounded-full bg-slate-950/70 border-2 border-slate-600 flex items-center justify-center touch-none"
            aria-label="이동 가상 조이스틱"
          >
            <div
              className="w-14 h-14 rounded-full bg-emerald-500 border-2 border-slate-950 shadow-[2px_2px_0px_#020617]"
              style={{
                transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
              }}
            />
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-3 bg-slate-950/85 border-2 border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-300">
            <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{hud.stageGimmick}</span>
          </div>
        )}

        {/* Right: Active Skills Dock + Mobile Fire Button */}
        <div className="pointer-events-auto flex items-end gap-2.5 ml-auto">
          {/* Active Skill 1: 독소 분사 */}
          <button
            type="button"
            onClick={onToxin}
            disabled={!toxinReady}
            className={`relative min-w-[104px] sm:min-w-[132px] min-h-[52px] px-3.5 py-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
              toxinReady
                ? 'bg-slate-950/92 border-lime-400 text-white hover:bg-slate-900 shadow-[3px_3px_0px_#020617]'
                : 'bg-slate-950/80 border-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-lime-400 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5" />
                독소 분사
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">E</span>
            </div>
            <div className="mt-1 font-mono-tabular text-xs font-semibold">
              {toxinReady ? (
                <span className="text-lime-300">준비 완료</span>
              ) : (
                <span className="text-slate-300">{hud.toxinCooldown.toFixed(1)}초</span>
              )}
            </div>
          </button>

          {/* Active Skill 2: 급속 돌진 */}
          <button
            type="button"
            onClick={onDash}
            disabled={!dashReady}
            className={`relative min-w-[104px] sm:min-w-[132px] min-h-[52px] px-3.5 py-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
              dashReady
                ? 'bg-slate-950/92 border-sky-400 text-white hover:bg-slate-900 shadow-[3px_3px_0px_#020617]'
                : 'bg-slate-950/80 border-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-sky-400 whitespace-nowrap">
                <Wind className="w-3.5 h-3.5" />
                급속 돌진
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">Space</span>
            </div>
            <div className="mt-1 font-mono-tabular text-xs font-semibold">
              {dashReady ? (
                <span className="text-sky-300">준비 완료</span>
              ) : (
                <span className="text-slate-300">{hud.dashCooldown.toFixed(1)}초</span>
              )}
            </div>
          </button>

          {/* Touch Auto-Aim Fire Button */}
          {showTouchPad && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onVirtualFire(true);
              }}
              onPointerUp={() => onVirtualFire(false)}
              onPointerCancel={() => onVirtualFire(false)}
              className="w-16 h-16 rounded-full bg-emerald-500 active:bg-emerald-400 border-2 border-slate-950 text-slate-950 font-black text-xs flex flex-col items-center justify-center shadow-[3px_3px_0px_#020617] touch-none"
              aria-label="자동 조준 사격"
            >
              <Crosshair className="w-5 h-5" />
              <span>공격</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
