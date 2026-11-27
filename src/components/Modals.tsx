import { useState } from 'react';
import { Check, Copy, RotateCcw, Home, X, Trophy, Handshake } from 'lucide-react';
import type { ConfirmDialogAction, GameOverState, MovePair } from '../types/chess';

interface ConfirmModalProps {
  action: ConfirmDialogAction;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ action, onConfirm, onCancel }: ConfirmModalProps) {
  if (!action) return null;

  const isNewGame = action === 'new-game';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/68 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="animate-modal-enter w-full max-w-sm rounded-xl bg-[#1C1F24] border border-white/12 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="space-y-1.5">
          <h2 id="confirm-modal-title" className="text-base font-semibold text-[#F3EFE6]">
            {isNewGame ? '새 대국을 시작할까요?' : '모드 선택 화면으로 이동할까요?'}
          </h2>
          <p className="text-sm text-[#A59F94] leading-relaxed">
            현재 진행 중인 대국 기록이 초기화됩니다. 계속 진행하시겠습니까?
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium text-[#CFC9BE] bg-[#282C33] hover:bg-[#323740] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            계속 두기
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-[#141310] bg-[#C89B3C] hover:bg-[#D7AA4B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isNewGame ? '새 게임 시작' : '모드 변경'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  gameOver: GameOverState | null;
  pgn: string;
  totalPlies: number;
  isAiMode: boolean;
  playerColor: 'w' | 'b';
  onNewGame: () => void;
  onChangeMode: () => void;
  onDismiss: () => void;
}

export function GameOverModal({
  gameOver,
  pgn,
  totalPlies,
  isAiMode,
  playerColor,
  onNewGame,
  onChangeMode,
  onDismiss,
}: GameOverModalProps) {
  const [copied, setCopied] = useState(false);

  if (!gameOver) return null;

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard.writeText(pgn || '*');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy if clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = pgn || '*';
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  let headline = gameOver.title;
  if (isAiMode && gameOver.winner) {
    headline = gameOver.winner === playerColor ? '승리했습니다' : 'AI 승리';
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className="animate-modal-enter w-full max-w-md rounded-2xl bg-[#1B1E23] border border-[#C89B3C]/35 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#2A261E] border border-[#C89B3C]/40 flex items-center justify-center shrink-0">
              {gameOver.winner ? (
                <Trophy className="w-5 h-5 text-[#D9A94E]" />
              ) : (
                <Handshake className="w-5 h-5 text-[#D9A94E]" />
              )}
            </div>
            <div>
              <p className="text-xs text-[#C89B3C] font-medium">
                대국 종료 · 총 <span className="tabular-nums">{totalPlies}</span>수
              </p>
              <h2
                id="gameover-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-[#F6F1E7] leading-tight"
              >
                {headline}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="결과 창 닫고 보드 보기"
            className="p-1.5 rounded-lg text-[#9C968B] hover:text-[#F3EFE6] hover:bg-white/8 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#B7B1A6] leading-relaxed">{gameOver.subtitle}</p>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onNewGame}
            className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#C89B3C] hover:bg-[#D7AA4B] text-[#141310] font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>새 게임</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyPgn}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#272B32] hover:bg-[#323740] border border-white/10 text-sm font-medium text-[#ECE7DD] transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#6BC282]" />
                  <span>복사 완료</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#C89B3C]" />
                  <span>기보 복사 (PGN)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onChangeMode}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#272B32] hover:bg-[#323740] border border-white/10 text-sm font-medium text-[#ECE7DD] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#A7A196]" />
              <span>모드 변경</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface MobileHistorySheetProps {
  open: boolean;
  movePairs: MovePair[];
  pgn: string;
  onClose: () => void;
}

export function MobileHistorySheet({ open, movePairs, pgn, onClose }: MobileHistorySheetProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pgn || '*');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 lg:hidden bg-black/65 flex items-end"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter w-full max-h-[68dvh] rounded-t-2xl bg-[#1A1D21] border-t border-white/12 flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="기보 기록"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/8">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F3EFE6]">기보 (Move History)</h3>
            <span className="text-xs text-[#918B81] font-mono-tabular">
              {movePairs.length}턴
            </span>
          </div>
          <div className="flex items-center gap-2">
            {pgn && (
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#262A31] text-xs font-medium text-[#E5DFD3] whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#6BC282]" /> : <Copy className="w-3.5 h-3.5 text-[#C89B3C]" />}
                <span>{copied ? '복사됨' : 'PGN 복사'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="기보 닫기"
              className="p-1.5 rounded-lg text-[#A19B90] hover:text-[#F3EFE6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto chess-scroll px-4 py-3">
          {movePairs.length === 0 ? (
            <p className="text-sm text-[#857F76] text-center py-8">아직 기록된 수가 없습니다.</p>
          ) : (
            <div className="divide-y divide-white/5 font-mono-tabular text-sm">
              {movePairs.map((pair) => (
                <div key={pair.moveNumber} className="grid grid-cols-[40px_1fr_1fr] py-2 items-center">
                  <span className="text-[#7D786F] text-xs">{pair.moveNumber}.</span>
                  <span className="text-[#F3EFE6]">{pair.white?.san ?? ''}</span>
                  <span className="text-[#D4CEC3]">{pair.black?.san ?? ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
