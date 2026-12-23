import { Play, Volume2, VolumeX } from 'lucide-react';
import { STAGES } from '../game/stages';
import { BestRecord } from '../game/types';

interface TitleScreenProps {
  bestRecord: BestRecord;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  bestRecord,
  muted,
  onStart,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between bg-slate-950/88 backdrop-blur-[2px] text-slate-50 overflow-y-auto">
      {/* Top Bar: Clean 3-zone structure */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8 border-b border-slate-800/90">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <svg
            width="28"
            height="28"
            viewBox="0 0 36 36"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon
              points="18,2 22,9 30,7 27,15 34,20 26,23 28,31 20,28 16,35 13,27 5,29 9,21 2,16 10,13 8,5 15,9"
              fill="#16A34A"
              stroke="#0F172A"
              strokeWidth="2.4"
            />
            <circle cx="18" cy="18" r="10.5" fill="#4ADE80" stroke="#0F172A" strokeWidth="2.4" />
            <circle cx="21" cy="15" r="2.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.4" />
            <circle cx="21" cy="21" r="2.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.4" />
            <circle cx="22" cy="15" r="1.2" fill="#0F172A" />
            <circle cx="22" cy="21" r="1.2" fill="#0F172A" />
          </svg>
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            Germ Invasion
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-xs text-slate-400 whitespace-nowrap">
          <span>역 타워 디펜스 액션</span>
          <span aria-hidden="true">·</span>
          <span>5개 인체 기관</span>
          <span aria-hidden="true">·</span>
          <span>타워 3개 파괴 후 보스 돌파</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-900 border-2 border-slate-700 rounded-lg hover:border-slate-500 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
          aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          <span>{muted ? '음소거됨' : '효과음 켜짐'}</span>
        </button>
      </header>

      {/* Center Hero & Invasion Roadmap */}
      <main className="w-full max-w-6xl mx-auto px-6 py-6 md:py-10 flex-1 flex flex-col justify-center gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 flex flex-col items-start gap-5">
            <div className="text-sm font-semibold text-emerald-400 tracking-wide">
              역발상 면역 방어선 돌파 액션
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-black leading-[1.12] tracking-tight text-white [text-wrap:balance]">
              세균의 몸속 침입 대작전
            </h1>

            <p className="text-slate-300 text-base leading-relaxed max-w-xl">
              면역세포의 방어를 뚫는 주인공은 바로 세균입니다. 각 신체 기관에 배치된
              면역세포 타워 3개를 모두 파괴하고, 기관을 지키는 보스를 쓰러뜨려 심장
              코어까지 침투하세요.
            </p>

            {/* Primary Action + Best Record Inline Summary */}
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-slate-950 font-extrabold text-base rounded-lg border-2 border-slate-950 shadow-[4px_4px_0px_#052E16] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                <span>침입 시작</span>
              </button>

              <div className="flex items-center gap-6 pl-1">
                <div>
                  <div className="text-xs text-slate-400">최고 점수</div>
                  <div className="font-mono-tabular text-xl font-bold text-amber-400">
                    {bestRecord.bestScore.toLocaleString()}
                  </div>
                </div>
                <div className="w-px h-8 bg-slate-800" aria-hidden="true" />
                <div>
                  <div className="text-xs text-slate-400">최고 도달</div>
                  <div className="font-mono-tabular text-xl font-bold text-slate-100">
                    {bestRecord.bestStage > 0
                      ? `Stage ${bestRecord.bestStage} / 5`
                      : '기록 없음'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Controls & Combat Summary Panel */}
          <div className="lg:col-span-5 bg-slate-900 border-2 border-slate-800 rounded-xl p-6 shadow-[6px_6px_0px_#020617]">
            <h2 className="text-sm font-bold text-slate-100 mb-4 pb-3 border-b border-slate-800">
              전투 및 조작 안내
            </h2>

            <dl className="space-y-3.5 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-slate-400 shrink-0">이동</dt>
                <dd className="font-mono-tabular text-slate-100 text-right">
                  WASD / 방향키 · 모바일 조이스틱
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-slate-400 shrink-0">조준 및 사격</dt>
                <dd className="font-mono-tabular text-slate-100 text-right">
                  마우스 조준 + 좌클릭 유지
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-emerald-400 font-semibold shrink-0">독소 분사</dt>
                <dd className="text-slate-200 text-right">
                  <span className="font-mono-tabular text-white font-semibold">E / 우클릭</span>
                  <span className="text-slate-400"> · 광역 피해 및 적 둔화</span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sky-400 font-semibold shrink-0">급속 돌진</dt>
                <dd className="text-slate-200 text-right">
                  <span className="font-mono-tabular text-white font-semibold">Space / Shift</span>
                  <span className="text-slate-400"> · 무적 회피 및 돌파</span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-slate-400 shrink-0">일시정지</dt>
                <dd className="font-mono-tabular text-slate-200 text-right">Esc / P</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* 5-Stage Invasion Path Strip */}
        <section aria-label="5단계 인체 침입 경로" className="pt-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold text-slate-400">
              인체 침입 경로 (총 5개 스테이지)
            </h2>
            <span className="text-xs text-slate-500">
              각 기관 타워 3개 파괴 시 보스 등장
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {STAGES.map((stage) => {
              const reached = bestRecord.bestStage >= stage.id;
              return (
                <div
                  key={stage.id}
                  className={`p-3.5 rounded-lg border-2 transition-colors ${
                    reached
                      ? 'bg-slate-900 border-emerald-500/60'
                      : 'bg-slate-900/75 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono-tabular font-bold text-slate-300">
                      Stage {stage.id}
                    </span>
                    <span className={reached ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                      {reached ? '도달함' : stage.difficultyLabel}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-white mb-1 truncate">
                    {stage.shortName}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    보스: {stage.boss.name}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-3 flex items-center justify-between text-xs text-slate-500 border-t border-slate-900">
        <span>세균의 몸속 침입 대작전</span>
        <span>브라우저 로컬 저장 지원 · PC 및 모바일 대응</span>
      </footer>
    </div>
  );
}
