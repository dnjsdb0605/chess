import { useEffect, useState } from 'react';
import { Bot, Users, Shuffle, RotateCw, ArrowRight } from 'lucide-react';
import type { Difficulty, GameMode, SideChoice } from '../types/chess';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: Difficulty;
  sideChoice: SideChoice;
  autoFlip: boolean;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (difficulty: Difficulty) => void;
  onSideChoiceChange: (side: SideChoice) => void;
  onAutoFlipChange: (enabled: boolean) => void;
  onStartGame: () => void;
}

const BACKDROP_URL = `${import.meta.env.BASE_URL}src/assets/images/chess_study_backdrop_1795494883436.jpg`;

const DIFFICULTY_INFO: Record<Difficulty, { label: string; desc: string }> = {
  easy: { label: '초급', desc: '편안한 입문 대국 · 가벼운 수읽기' },
  medium: { label: '중급', desc: 'Minimax 2수 탐색 · 기물 가치 균형' },
  hard: { label: '상급', desc: 'Alpha-Beta 3수 탐색 · 포지션 평가' },
};

export function TitleScreen({
  mode,
  difficulty,
  sideChoice,
  autoFlip,
  onModeChange,
  onDifficultyChange,
  onSideChoiceChange,
  onAutoFlipChange,
  onStartGame,
}: TitleScreenProps) {
  const [imageFailed, setImageFailed] = useState(false);

  // Enter / Space shortcut to start immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          onStartGame();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartGame]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#121316] text-[#F3EFE6] flex flex-col justify-between">
      {/* Full-bleed atmospheric backdrop */}
      <div className="absolute inset-0 z-0">
        {!imageFailed ? (
          <img
            src={BACKDROP_URL}
            alt="고전적인 호두나무 체스판과 스타운튼 목각 체스 기물"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-[72%_center] sm:object-right opacity-90"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_75%_50%,#3B281B_0%,#181617_55%,#101113_100%)]" />
        )}

        {/* Measured readability scrim preserving 30-45% calm negative space on the left */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#111214] via-[#111214]/92 sm:via-[#111214]/82 to-[#111214]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111214] via-transparent to-[#111214]/55" />
      </div>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-20 py-6">
        <div className="w-full max-w-[440px] space-y-6 sm:space-y-7">
          {/* Bespoke SVG Title Lockup */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <svg
                width="36"
                height="36"
                viewBox="0 0 40 40"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="1.5"
                  y="1.5"
                  width="37"
                  height="37"
                  rx="8"
                  stroke="#C89B3C"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                  fill="#1C1A17"
                  fillOpacity="0.85"
                />
                <path
                  d="M20 8.5V13.5M17.5 10.8H22.5"
                  stroke="#D9A94E"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M13 29.5H27M14.5 26.2H25.5L27 17.5L22.6 20.5L20 14.5L17.4 20.5L13 17.5L14.5 26.2Z"
                  fill="#D9A94E"
                  fillOpacity="0.18"
                  stroke="#D9A94E"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <p className="text-xs tracking-[0.18em] text-[#C89B3C] font-medium">
                  CLASSIC TOURNAMENT CHESS
                </p>
                <h1 className="font-display text-3xl sm:text-[2.6rem] font-bold leading-[1.08] tracking-tight text-[#F6F1E7] text-balance">
                  Grandmaster Chess
                </h1>
              </div>
            </div>
            <p className="text-sm text-[#B3ADA2] leading-relaxed">
              설치 없이 바로 즐기는 클래식 웹 체스. AI와 수읽기 대국을 펼치거나 한 기기에서 2인 대전을 시작하세요.
            </p>
          </div>

          {/* Mode Selection Segmented Tabs */}
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#A9A398]">대국 모드</label>
              <div
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#1A1C20]/90 border border-white/10"
                role="tablist"
                aria-label="대국 모드 선택"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'ai'}
                  onClick={() => onModeChange('ai')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'ai'
                      ? 'bg-[#2C2822] text-[#F3EFE6] border border-[#C89B3C]/45 shadow-sm'
                      : 'text-[#A29C91] hover:text-[#F3EFE6] border border-transparent'
                  }`}
                >
                  <Bot className="w-4 h-4 text-[#D9A94E]" />
                  <span>1인용 AI 대전</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'local'}
                  onClick={() => onModeChange('local')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'local'
                      ? 'bg-[#2C2822] text-[#F3EFE6] border border-[#C89B3C]/45 shadow-sm'
                      : 'text-[#A29C91] hover:text-[#F3EFE6] border border-transparent'
                  }`}
                >
                  <Users className="w-4 h-4 text-[#D9A94E]" />
                  <span>2인용 로컬 대전</span>
                </button>
              </div>
            </div>

            {/* Mode-Specific Settings */}
            {mode === 'ai' ? (
              <div className="space-y-4">
                {/* Player Side Choice */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#A9A398]">플레이어 진영</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'w' as SideChoice, label: '백 (선공)', swatch: 'bg-[#F7F2E8] border-[#261D17]' },
                      { id: 'b' as SideChoice, label: '흑 (후공)', swatch: 'bg-[#211C18] border-[#C8B99E]' },
                      { id: 'random' as SideChoice, label: '랜덤', swatch: null },
                    ].map((opt) => {
                      const active = sideChoice === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSideChoiceChange(opt.id)}
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#262930] border-[#C89B3C]/70 text-[#F3EFE6]'
                              : 'bg-[#191B1F]/80 border-white/8 text-[#A29C91] hover:text-[#F3EFE6] hover:border-white/20'
                          }`}
                        >
                          {opt.swatch ? (
                            <span
                              className={`w-3.5 h-3.5 rounded-full border ${opt.swatch} shrink-0`}
                              aria-hidden="true"
                            />
                          ) : (
                            <Shuffle className="w-3.5 h-3.5 text-[#D9A94E] shrink-0" />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Difficulty */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="text-xs font-medium text-[#A9A398]">AI 난이도</label>
                    <span className="text-xs text-[#969086] truncate">
                      {DIFFICULTY_INFO[difficulty].desc}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                      const active = difficulty === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => onDifficultyChange(level)}
                          className={`py-2.5 px-3 rounded-lg text-sm font-medium border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#262930] border-[#C89B3C]/70 text-[#F3EFE6]'
                              : 'bg-[#191B1F]/80 border-white/8 text-[#A29C91] hover:text-[#F3EFE6] hover:border-white/20'
                          }`}
                        >
                          {DIFFICULTY_INFO[level].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 py-3.5 px-4 rounded-xl bg-[#1A1C20]/85 border border-white/10">
                <p className="text-sm text-[#D6D0C5] leading-relaxed">
                  한 대의 기기에서 백과 흑이 번갈아 수를 두는 패스 앤 플레이 모드입니다.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-white/8">
                  <div className="flex items-center gap-2 text-sm text-[#F3EFE6]">
                    <RotateCw className="w-4 h-4 text-[#D9A94E]" />
                    <span>턴마다 보드 자동 회전</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoFlip}
                    onClick={() => onAutoFlipChange(!autoFlip)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-150 cursor-pointer ${
                      autoFlip ? 'bg-[#C89B3C]' : 'bg-[#343840]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-[#141517] transition-transform duration-150 ${
                        autoFlip ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onStartGame}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-[#C89B3C] hover:bg-[#D6AA4B] active:scale-[0.99] text-[#141310] font-semibold text-base transition-all duration-150 shadow-[0_10px_28px_rgba(200,155,60,0.22)] whitespace-nowrap cursor-pointer"
            >
              <span>{mode === 'ai' ? '대국 시작' : '2인 대전 바로 시작'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Single flat control-hint line */}
      <footer className="relative z-10 px-6 sm:px-12 lg:px-20 pb-5 pt-2">
        <p className="text-xs text-[#8D887E] tracking-wide flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>클릭 또는 드래그 이동</span>
          <span aria-hidden="true">·</span>
          <span>Enter 시작</span>
          <span aria-hidden="true">·</span>
          <span>Z 무르기</span>
          <span aria-hidden="true">·</span>
          <span>F 보드 회전</span>
          <span aria-hidden="true">·</span>
          <span>M 음소거</span>
        </p>
      </footer>
    </div>
  );
}
