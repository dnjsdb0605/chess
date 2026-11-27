import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  Undo2,
  RotateCw,
  Volume2,
  VolumeX,
  RotateCcw,
  Home,
  Copy,
  Check,
  ScrollText,
  Loader2,
  AlertTriangle,
  Trophy,
} from 'lucide-react';
import type {
  ConfirmDialogAction,
  Difficulty,
  GameMode,
  GameOverState,
  GameScreen,
  LastMoveInfo,
  PendingPromotion,
  PlayerColor,
  PromotionPiece,
  SideChoice,
} from './types/chess';
import {
  buildMovePairs,
  computeBestMove,
  computeCapturedSummary,
  evaluateGameOver,
} from './engine/chessAI';
import { chessSound } from './engine/sound';
import { TitleScreen } from './components/TitleScreen';
import { ChessBoard } from './components/ChessBoard';
import { ChessPiece } from './components/ChessPiece';
import { ConfirmModal, GameOverModal, MobileHistorySheet } from './components/Modals';

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: '초급',
  medium: '중급',
  hard: '상급',
};

function findKingSquare(chess: Chess, color: Color): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

interface PlayerBarProps {
  name: string;
  color: Color;
  isActiveTurn: boolean;
  isThinking?: boolean;
  captured: PieceSymbol[];
  advantage: number;
  compact?: boolean;
}

function PlayerBar({
  name,
  color,
  isActiveTurn,
  isThinking = false,
  captured,
  advantage,
  compact = false,
}: PlayerBarProps) {
  const capturedPieceColor: Color = color === 'w' ? 'b' : 'w';

  return (
    <div
      className={`w-full flex items-center justify-between gap-2 rounded-lg transition-colors duration-150 ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
      } ${
        isActiveTurn
          ? 'bg-[#22252B] border border-[#C89B3C]/45'
          : 'bg-[#191C20] border border-white/7'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
            color === 'w'
              ? 'bg-[#F7F2E8] border-[#261D17]'
              : 'bg-[#1E1A17] border-[#C8B99E]'
          }`}
          aria-hidden="true"
        />
        <span className="text-xs sm:text-sm font-semibold text-[#F3EFE6] truncate">{name}</span>
        {isThinking && (
          <span className="flex items-center gap-1 text-[11px] sm:text-xs text-[#D9A94E] whitespace-nowrap shrink-0">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>생각 중</span>
          </span>
        )}
        {!isThinking && isActiveTurn && (
          <span className="text-[11px] sm:text-xs text-[#D9A94E] whitespace-nowrap shrink-0">
            · 차례
          </span>
        )}
      </div>

      {/* Captured pieces & material advantage */}
      <div className="flex items-center gap-1.5 min-w-0 justify-end">
        <div className="flex items-center -space-x-1.5 overflow-hidden max-w-[160px] sm:max-w-[240px]">
          {captured.map((piece, idx) => (
            <div key={`${piece}-${idx}`} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0">
              <ChessPiece type={piece} color={capturedPieceColor} />
            </div>
          ))}
        </div>
        {advantage > 0 && (
          <span className="text-xs font-mono-tabular font-semibold text-[#D9A94E] whitespace-nowrap shrink-0 pl-0.5">
            +{advantage}
          </span>
        )}
      </div>
    </div>
  );
}

export default function App() {
  // Game shell & configuration state
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [sideChoice, setSideChoice] = useState<SideChoice>('w');
  const [playerColor, setPlayerColor] = useState<PlayerColor>('w');
  const [autoFlip, setAutoFlip] = useState<boolean>(false);
  const [manualFlip, setManualFlip] = useState<boolean>(false);

  // Core chess engine ref + reactive render counter
  const chessRef = useRef<Chess>(new Chess());
  const sessionIdRef = useRef<number>(0);
  const aiTimerRef = useRef<number | null>(null);
  const historyEndRef = useRef<HTMLDivElement | null>(null);

  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [validMoves, setValidMoves] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<LastMoveInfo | null>(null);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [gameOver, setGameOver] = useState<GameOverState | null>(null);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmDialogAction>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [pgnCopied, setPgnCopied] = useState<boolean>(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState<boolean>(false);

  const clearPendingAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  // Derived chess snapshots synchronized to `fen`
  const chess = chessRef.current;
  const board = useMemo(() => chess.board(), [fen, chess]);
  const turn = chess.turn();
  const inCheck = chess.isCheck();
  const checkedKingSquare = inCheck ? findKingSquare(chess, turn) : null;
  const movePairs = useMemo(() => buildMovePairs(chess), [fen, chess]);
  const capturedSummary = useMemo(() => computeCapturedSummary(chess), [fen, chess]);
  const totalPlies = chess.history().length;
  const currentPgn = useMemo(() => chess.pgn(), [fen, chess]);

  // Board perspective calculation
  const isBoardFlipped = useMemo(() => {
    if (mode === 'ai') {
      const baseFlipped = playerColor === 'b';
      return manualFlip ? !baseFlipped : baseFlipped;
    }
    if (autoFlip) {
      return turn === 'b';
    }
    return manualFlip;
  }, [mode, playerColor, manualFlip, autoFlip, turn]);

  // Auto-scroll move history to newest ply
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [totalPlies]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      clearPendingAiTimer();
    };
  }, [clearPendingAiTimer]);

  const playSoundForMove = useCallback(
    (move: Move, currentChess: Chess, overState: GameOverState | null) => {
      if (overState) {
        if (!overState.winner) {
          chessSound.playGameOver('draw');
        } else if (mode === 'ai') {
          chessSound.playGameOver(overState.winner === playerColor ? 'win' : 'lose');
        } else {
          chessSound.playGameOver('win');
        }
        return;
      }

      if (currentChess.isCheck()) {
        chessSound.playCheck();
      } else if (move.promotion) {
        chessSound.playPromote();
      } else if (move.flags.includes('k') || move.flags.includes('q')) {
        chessSound.playCastle();
      } else if (move.captured) {
        chessSound.playCapture();
      } else {
        chessSound.playMove();
      }
    },
    [mode, playerColor]
  );

  const commitMove = useCallback(
    (from: Square, to: Square, promotion?: PromotionPiece): boolean => {
      const game = chessRef.current;
      let move: Move | null = null;
      try {
        move = game.move({ from, to, promotion });
      } catch {
        return false;
      }

      if (!move) return false;

      setSelectedSquare(null);
      setValidMoves([]);
      setPendingPromotion(null);
      setLastMove({ from: move.from, to: move.to });
      setFen(game.fen());

      const overState = evaluateGameOver(game);
      if (overState) {
        setGameOver(overState);
        setShowGameOverModal(true);
      } else {
        setGameOver(null);
        setShowGameOverModal(false);
      }

      playSoundForMove(move, game, overState);
      return true;
    },
    [playSoundForMove]
  );

  // Trigger AI move automatically when it's AI's turn in 1P mode
  useEffect(() => {
    if (screen !== 'PLAYING' || mode !== 'ai' || gameOver || pendingPromotion) {
      return;
    }

    const currentTurn = chessRef.current.turn();
    if (currentTurn === playerColor) {
      return;
    }

    const activeSession = sessionIdRef.current;
    setIsThinking(true);
    setSelectedSquare(null);
    setValidMoves([]);

    // Natural thinking cadence (~400ms - 650ms total) while keeping input strictly locked
    const delayMs = difficulty === 'easy' ? 380 : difficulty === 'medium' ? 320 : 160;
    const fenSnapshot = chessRef.current.fen();

    clearPendingAiTimer();
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      if (sessionIdRef.current !== activeSession) {
        setIsThinking(false);
        return;
      }

      const aiMove = computeBestMove(fenSnapshot, difficulty);
      if (sessionIdRef.current !== activeSession) {
        setIsThinking(false);
        return;
      }

      setIsThinking(false);
      if (aiMove) {
        commitMove(
          aiMove.from,
          aiMove.to,
          aiMove.promotion as PromotionPiece | undefined
        );
      }
    }, delayMs);

    return () => {
      clearPendingAiTimer();
    };
  }, [
    screen,
    mode,
    playerColor,
    difficulty,
    fen,
    gameOver,
    pendingPromotion,
    clearPendingAiTimer,
    commitMove,
  ]);

  const startFreshMatch = useCallback(
    (resolvedColor?: PlayerColor) => {
      sessionIdRef.current += 1;
      clearPendingAiTimer();

      const nextColor: PlayerColor =
        resolvedColor ??
        (sideChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sideChoice);

      chessRef.current = new Chess();
      setPlayerColor(nextColor);
      setManualFlip(false);
      setSelectedSquare(null);
      setValidMoves([]);
      setLastMove(null);
      setIsThinking(false);
      setPendingPromotion(null);
      setGameOver(null);
      setShowGameOverModal(false);
      setConfirmAction(null);
      setMobileHistoryOpen(false);
      setFen(chessRef.current.fen());
      setScreen('PLAYING');
    },
    [sideChoice, clearPendingAiTimer]
  );

  const handleSelectSquare = useCallback(
    (square: Square) => {
      if (isThinking || gameOver || pendingPromotion) return;

      const game = chessRef.current;
      const currentTurn = game.turn();

      // In AI mode, only allow interacting with player's own pieces on player's turn
      if (mode === 'ai' && currentTurn !== playerColor) return;

      // Toggle deselect if clicking the currently selected square
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setValidMoves([]);
        return;
      }

      const piece = game.get(square);
      if (piece && piece.color === currentTurn) {
        const legal = game.moves({ square, verbose: true });
        setSelectedSquare(square);
        setValidMoves(legal);
        return;
      }

      setSelectedSquare(null);
      setValidMoves([]);
    },
    [isThinking, gameOver, pendingPromotion, mode, playerColor, selectedSquare]
  );

  const handleExecuteMove = useCallback(
    (from: Square, to: Square) => {
      if (isThinking || gameOver || pendingPromotion) return;

      const game = chessRef.current;
      const currentTurn = game.turn();
      if (mode === 'ai' && currentTurn !== playerColor) return;

      const candidates = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
      if (candidates.length === 0) {
        // If user dropped on another own piece, switch selection cleanly
        const targetPiece = game.get(to);
        if (targetPiece && targetPiece.color === currentTurn) {
          setSelectedSquare(to);
          setValidMoves(game.moves({ square: to, verbose: true }));
        } else {
          setSelectedSquare(null);
          setValidMoves([]);
        }
        return;
      }

      // Check if this move is a pawn promotion
      const isPromotion = candidates.some((m) => Boolean(m.promotion));
      if (isPromotion) {
        setPendingPromotion({ from, to, color: currentTurn });
        setSelectedSquare(from);
        return;
      }

      commitMove(from, to);
    },
    [isThinking, gameOver, pendingPromotion, mode, playerColor, commitMove]
  );

  const handleSelectPromotion = useCallback(
    (piece: PromotionPiece) => {
      if (!pendingPromotion) return;
      commitMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
    [pendingPromotion, commitMove]
  );

  const handleCancelPromotion = useCallback(() => {
    setPendingPromotion(null);
    setSelectedSquare(null);
    setValidMoves([]);
  }, []);

  // Undo logic: 2 plies in AI mode (user + AI), 1 ply in local 2P mode
  const canUndo = useMemo(() => {
    if (isThinking || pendingPromotion) return false;
    if (mode === 'local') return totalPlies > 0;
    // In AI mode: if player is Black and only White's opening 1st move happened, player hasn't moved yet
    if (playerColor === 'b' && totalPlies < 2) return false;
    return totalPlies > 0;
  }, [isThinking, pendingPromotion, mode, totalPlies, playerColor]);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;

    sessionIdRef.current += 1;
    clearPendingAiTimer();

    const game = chessRef.current;

    if (mode === 'ai') {
      // If it's currently player's turn (normal case), undo AI's move + player's previous move (2 plies).
      // If game just ended on player's own winning/drawing move (turn switched to AI), undo just 1 ply.
      const pliesToUndo = game.turn() === playerColor ? 2 : 1;
      for (let i = 0; i < pliesToUndo; i++) {
        if (game.history().length === 0) break;
        game.undo();
      }
    } else {
      game.undo();
    }

    const remainingHistory = game.history({ verbose: true });
    const prev = remainingHistory[remainingHistory.length - 1];
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setSelectedSquare(null);
    setValidMoves([]);
    setPendingPromotion(null);
    setGameOver(null);
    setShowGameOverModal(false);
    setFen(game.fen());
    chessSound.playMove();
  }, [canUndo, clearPendingAiTimer, mode, playerColor]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      chessSound.setMuted(next);
      return next;
    });
  }, []);

  const handleRequestNewGame = useCallback(() => {
    if (totalPlies > 0 && !gameOver) {
      setConfirmAction('new-game');
    } else {
      startFreshMatch();
    }
  }, [totalPlies, gameOver, startFreshMatch]);

  const handleRequestChangeMode = useCallback(() => {
    if (totalPlies > 0 && !gameOver) {
      setConfirmAction('change-mode');
    } else {
      sessionIdRef.current += 1;
      clearPendingAiTimer();
      setIsThinking(false);
      setShowGameOverModal(false);
      setScreen('TITLE_MENU');
    }
  }, [totalPlies, gameOver, clearPendingAiTimer]);

  const handleConfirmDialog = useCallback(() => {
    if (confirmAction === 'new-game') {
      startFreshMatch();
    } else if (confirmAction === 'change-mode') {
      sessionIdRef.current += 1;
      clearPendingAiTimer();
      setIsThinking(false);
      setConfirmAction(null);
      setShowGameOverModal(false);
      setScreen('TITLE_MENU');
    }
  }, [confirmAction, startFreshMatch, clearPendingAiTimer]);

  const handleCopyPgn = useCallback(async () => {
    if (!currentPgn) return;
    try {
      await navigator.clipboard.writeText(currentPgn);
      setPgnCopied(true);
      window.setTimeout(() => setPgnCopied(false), 1800);
    } catch {
      // Fallback
    }
  }, [currentPgn]);

  // Global keyboard shortcuts during gameplay
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) {
          setConfirmAction(null);
        } else if (pendingPromotion) {
          handleCancelPromotion();
        } else if (mobileHistoryOpen) {
          setMobileHistoryOpen(false);
        } else if (selectedSquare) {
          setSelectedSquare(null);
          setValidMoves([]);
        }
        return;
      }

      if (confirmAction || showGameOverModal) return;

      const key = e.key.toLowerCase();
      if ((key === 'z' && !e.metaKey && !e.ctrlKey) || ((e.metaKey || e.ctrlKey) && key === 'z')) {
        e.preventDefault();
        handleUndo();
      } else if (key === 'm') {
        handleToggleMute();
      } else if (key === 'f') {
        if (mode === 'local' && autoFlip) {
          setAutoFlip(false);
        }
        setManualFlip((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    screen,
    confirmAction,
    pendingPromotion,
    mobileHistoryOpen,
    selectedSquare,
    showGameOverModal,
    handleCancelPromotion,
    handleUndo,
    handleToggleMute,
    mode,
    autoFlip,
  ]);

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        mode={mode}
        difficulty={difficulty}
        sideChoice={sideChoice}
        autoFlip={autoFlip}
        onModeChange={setMode}
        onDifficultyChange={setDifficulty}
        onSideChoiceChange={setSideChoice}
        onAutoFlipChange={setAutoFlip}
        onStartGame={() => startFreshMatch()}
      />
    );
  }

  // Determine top & bottom player identity based on board orientation
  const bottomColor: Color = isBoardFlipped ? 'b' : 'w';
  const topColor: Color = bottomColor === 'w' ? 'b' : 'w';

  const getPlayerLabel = (color: Color): string => {
    if (mode === 'ai') {
      return color === playerColor ? '나 (플레이어)' : `AI (${DIFFICULTY_LABEL[difficulty]})`;
    }
    return color === 'w' ? '플레이어 1 (백)' : '플레이어 2 (흑)';
  };

  const getCapturedFor = (color: Color): PieceSymbol[] =>
    color === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;

  const getAdvantageFor = (color: Color): number =>
    color === 'w' ? capturedSummary.whiteAdvantage : capturedSummary.blackAdvantage;

  const turnLabel = turn === 'w' ? '백의 차례' : '흑의 차례';
  const canInteractColor: Color | 'both' | null =
    isThinking || gameOver ? null : mode === 'ai' ? playerColor : 'both';

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#141517] text-[#F3EFE6] flex flex-col lg:flex-row">
      {/* Mobile Compact Header (< lg) */}
      <header className="lg:hidden shrink-0 h-11 px-3 border-b border-white/8 bg-[#181A1E] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleRequestChangeMode}
          className="flex items-center gap-1.5 text-xs font-medium text-[#C9C3B8] hover:text-[#F3EFE6] py-1.5 px-2 -ml-1 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Home className="w-3.5 h-3.5 text-[#D9A94E]" />
          <span>메뉴</span>
        </button>

        {/* Live Status Center */}
        <div className="flex items-center gap-1.5 text-xs font-medium truncate">
          {gameOver ? (
            <button
              type="button"
              onClick={() => setShowGameOverModal(true)}
              className="flex items-center gap-1 text-[#D9A94E] font-semibold cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>{gameOver.title} · 결과 보기</span>
            </button>
          ) : isThinking ? (
            <span className="flex items-center gap-1.5 text-[#D9A94E]">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>AI 계산 중...</span>
            </span>
          ) : inCheck ? (
            <span className="flex items-center gap-1 text-[#F06469] font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{turnLabel} · 체크!</span>
            </span>
          ) : (
            <span className="text-[#E6E1D6]">
              {turnLabel}
              <span className="text-[#8B867C]">
                {' '}
                · {mode === 'ai' ? `AI ${DIFFICULTY_LABEL[difficulty]}` : '2인 대전'}
              </span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={isMuted ? '소리 켜기' : '음소거'}
          className="p-2 rounded-lg text-[#B6B0A5] hover:text-[#F3EFE6] cursor-pointer shrink-0"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Play Stage (Centered Chessboard + Player Strips) */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-2 py-1.5 sm:px-4 lg:p-6">
        <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 w-full max-w-[min(calc(100vw-16px),calc(100dvh-196px),540px)] lg:max-w-[min(calc(100vw-404px),calc(100dvh-152px),680px)]">
          {/* Desktop slightly larger board allowance because mobile header/footer aren't present */}
          <div className="w-full lg:hidden">
            <PlayerBar
              name={getPlayerLabel(topColor)}
              color={topColor}
              isActiveTurn={!gameOver && turn === topColor}
              isThinking={isThinking && mode === 'ai' && topColor !== playerColor}
              captured={getCapturedFor(topColor)}
              advantage={getAdvantageFor(topColor)}
              compact
            />
          </div>

          <div className="hidden lg:block w-full">
            <PlayerBar
              name={getPlayerLabel(topColor)}
              color={topColor}
              isActiveTurn={!gameOver && turn === topColor}
              isThinking={isThinking && mode === 'ai' && topColor !== playerColor}
              captured={getCapturedFor(topColor)}
              advantage={getAdvantageFor(topColor)}
            />
          </div>

          {/* 8x8 Board */}
          <div className="w-full">
            <ChessBoard
              board={board}
              flipped={isBoardFlipped}
              turn={turn}
              locked={isThinking || Boolean(gameOver)}
              selectedSquare={selectedSquare}
              validMoves={validMoves}
              lastMove={lastMove}
              checkedKingSquare={checkedKingSquare}
              pendingPromotion={pendingPromotion}
              canInteractColor={canInteractColor}
              onSelectSquare={handleSelectSquare}
              onExecuteMove={handleExecuteMove}
              onSelectPromotion={handleSelectPromotion}
              onCancelPromotion={handleCancelPromotion}
            />
          </div>

          <div className="w-full lg:hidden">
            <PlayerBar
              name={getPlayerLabel(bottomColor)}
              color={bottomColor}
              isActiveTurn={!gameOver && turn === bottomColor}
              isThinking={isThinking && mode === 'ai' && bottomColor !== playerColor}
              captured={getCapturedFor(bottomColor)}
              advantage={getAdvantageFor(bottomColor)}
              compact
            />
          </div>

          <div className="hidden lg:block w-full">
            <PlayerBar
              name={getPlayerLabel(bottomColor)}
              color={bottomColor}
              isActiveTurn={!gameOver && turn === bottomColor}
              isThinking={isThinking && mode === 'ai' && bottomColor !== playerColor}
              captured={getCapturedFor(bottomColor)}
              advantage={getAdvantageFor(bottomColor)}
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Single-Row Quick Controls (< lg) */}
      <nav
        aria-label="모바일 대국 컨트롤"
        className="lg:hidden shrink-0 h-14 px-2 pb-1 bg-[#181A1E] border-t border-white/8 grid grid-cols-4 gap-1.5 items-center"
      >
        <button
          type="button"
          onClick={handleUndo}
          disabled={!canUndo}
          className="h-10 flex items-center justify-center gap-1.5 rounded-lg bg-[#23262C] text-xs font-medium text-[#E8E3D8] disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>무르기</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (mode === 'local') {
              setAutoFlip((prev) => !prev);
            } else {
              setManualFlip((prev) => !prev);
            }
          }}
          className={`h-10 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
            mode === 'local' && autoFlip
              ? 'bg-[#2C2820] text-[#E5B857] border border-[#C89B3C]/45'
              : 'bg-[#23262C] text-[#E8E3D8]'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>{mode === 'local' ? (autoFlip ? '자동회전' : '회전끔') : '보드회전'}</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileHistoryOpen(true)}
          className="h-10 flex items-center justify-center gap-1.5 rounded-lg bg-[#23262C] text-xs font-medium text-[#E8E3D8] whitespace-nowrap cursor-pointer"
        >
          <ScrollText className="w-3.5 h-3.5 text-[#D9A94E]" />
          <span>기보 ({totalPlies})</span>
        </button>

        <button
          type="button"
          onClick={handleRequestNewGame}
          className="h-10 flex items-center justify-center gap-1.5 rounded-lg bg-[#C89B3C] text-xs font-semibold text-[#141310] whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>새 게임</span>
        </button>
      </nav>

      {/* Desktop Right Grandmaster Side Panel (lg+) */}
      <aside className="hidden lg:flex w-[340px] xl:w-[372px] shrink-0 h-full flex-col bg-[#191B1F] border-l border-white/8">
        {/* Top Mode & Title Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-[#F5F0E6] leading-tight truncate">
              Grandmaster Chess
            </h1>
            <p className="text-xs text-[#9C968B] mt-0.5 truncate">
              {mode === 'ai'
                ? `1인용 AI 대전 · ${DIFFICULTY_LABEL[difficulty]} · ${playerColor === 'w' ? '백' : '흑'}`
                : '2인용 로컬 대전 · 패스 앤 플레이'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? '소리 켜기' : '음소거'}
            title={isMuted ? '소리 켜기 (M)' : '음소거 (M)'}
            className="p-2 rounded-lg bg-[#23262C] hover:bg-[#2C3038] text-[#CFC9BE] hover:text-[#F3EFE6] transition-colors shrink-0 cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Turn / Check / Game Over Status Block */}
        <div className="px-5 py-3.5 border-b border-white/8">
          {gameOver ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#D9A94E] font-medium">대국 종료</p>
                <p className="text-base font-semibold text-[#F3EFE6]">{gameOver.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGameOverModal(true)}
                className="px-3 py-1.5 rounded-lg bg-[#2B271F] border border-[#C89B3C]/45 text-xs font-medium text-[#E5B857] hover:bg-[#363024] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                결과 보기
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-4 h-4 rounded-full border shrink-0 ${
                    turn === 'w'
                      ? 'bg-[#F7F2E8] border-[#261D17]'
                      : 'bg-[#1E1A17] border-[#C8B99E]'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[#F3EFE6]">{turnLabel}</p>
                  {isThinking ? (
                    <p className="text-xs text-[#D9A94E] flex items-center gap-1.5 mt-0.5">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>AI가 다음 수를 탐색 중입니다...</span>
                    </p>
                  ) : inCheck ? (
                    <p className="text-xs text-[#F06469] font-medium flex items-center gap-1 mt-0.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>체크! 킹을 안전하게 보호하세요.</span>
                    </p>
                  ) : (
                    <p className="text-xs text-[#918B81] mt-0.5">
                      기물을 클릭하거나 드래그하여 이동
                    </p>
                  )}
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-[#8E887E] whitespace-nowrap shrink-0">
                {totalPlies}수
              </span>
            </div>
          )}
        </div>

        {/* 2P Auto-Flip Switch Row */}
        {mode === 'local' && (
          <div className="px-5 py-2.5 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs text-[#B5AFA4]">턴마다 보드 자동 회전</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoFlip}
              onClick={() => setAutoFlip((prev) => !prev)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-150 cursor-pointer ${
                autoFlip ? 'bg-[#C89B3C]' : 'bg-[#343840]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#141517] transition-transform duration-150 ${
                  autoFlip ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        )}

        {/* Algebraic Move History Table */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-5 py-2.5 flex items-center justify-between border-b border-white/6">
            <span className="text-xs font-medium text-[#A19B90]">기보 (Move History)</span>
            {currentPgn && (
              <button
                type="button"
                onClick={handleCopyPgn}
                className="flex items-center gap-1 text-xs text-[#B7B1A6] hover:text-[#F3EFE6] transition-colors whitespace-nowrap cursor-pointer"
              >
                {pgnCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#6BC282]" />
                    <span className="text-[#6BC282]">복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#C89B3C]" />
                    <span>PGN 복사</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto chess-scroll px-5 py-2">
            {movePairs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center px-4">
                <p className="text-xs text-[#7D776E] leading-relaxed">
                  첫 수를 두면 대수 기보(Algebraic Notation)가 이곳에 실시간으로 기록됩니다.
                </p>
              </div>
            ) : (
              <div className="font-mono-tabular text-xs sm:text-[13px] space-y-0.5">
                {movePairs.map((pair, idx) => {
                  const isLatestRow = idx === movePairs.length - 1;
                  return (
                    <div
                      key={pair.moveNumber}
                      className={`grid grid-cols-[36px_1fr_1fr] items-center px-2 py-1.5 rounded-md ${
                        isLatestRow ? 'bg-white/[0.04]' : ''
                      }`}
                    >
                      <span className="text-[#787269]">{pair.moveNumber}.</span>
                      <span
                        className={
                          isLatestRow && !pair.black
                            ? 'text-[#E5B857] font-semibold'
                            : 'text-[#F1ECE2]'
                        }
                      >
                        {pair.white?.san ?? ''}
                      </span>
                      <span
                        className={
                          isLatestRow && pair.black
                            ? 'text-[#E5B857] font-semibold'
                            : 'text-[#CFC9BE]'
                        }
                      >
                        {pair.black?.san ?? ''}
                      </span>
                    </div>
                  );
                })}
                <div ref={historyEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Bottom Action Toolbar */}
        <div className="p-4 border-t border-white/8 bg-[#16181C] space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title={mode === 'ai' ? '내 수와 AI 수 되돌리기 (Z)' : '직전 수 되돌리기 (Z)'}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#23262C] hover:bg-[#2C3038] border border-white/8 text-xs font-medium text-[#EFEAE0] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>무르기</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (mode === 'local' && autoFlip) {
                  setAutoFlip(false);
                }
                setManualFlip((prev) => !prev);
              }}
              title="보드 시점 회전 (F)"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#23262C] hover:bg-[#2C3038] border border-white/8 text-xs font-medium text-[#EFEAE0] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>보드 회전</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRequestNewGame}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#C89B3C] hover:bg-[#D7AA4B] text-xs font-semibold text-[#141310] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>새 게임</span>
            </button>

            <button
              type="button"
              onClick={handleRequestChangeMode}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#23262C] hover:bg-[#2C3038] border border-white/8 text-xs font-medium text-[#CFC9BE] hover:text-[#F3EFE6] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>모드 변경</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Modals & Mobile Move History Sheet */}
      <ConfirmModal
        action={confirmAction}
        onConfirm={handleConfirmDialog}
        onCancel={() => setConfirmAction(null)}
      />

      <GameOverModal
        gameOver={showGameOverModal ? gameOver : null}
        pgn={currentPgn}
        totalPlies={totalPlies}
        isAiMode={mode === 'ai'}
        playerColor={playerColor}
        onNewGame={() => startFreshMatch()}
        onChangeMode={() => {
          sessionIdRef.current += 1;
          clearPendingAiTimer();
          setIsThinking(false);
          setShowGameOverModal(false);
          setScreen('TITLE_MENU');
        }}
        onDismiss={() => setShowGameOverModal(false)}
      />

      <MobileHistorySheet
        open={mobileHistoryOpen}
        movePairs={movePairs}
        pgn={currentPgn}
        onClose={() => setMobileHistoryOpen(false)}
      />
    </div>
  );
}
