import { useCallback, useEffect, useRef, useState } from 'react';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import type { LastMoveInfo, PendingPromotion, PromotionPiece } from '../types/chess';
import { ChessPiece } from './ChessPiece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export interface BoardSquareData {
  square: Square;
  piece: { type: PieceSymbol; color: Color } | null;
}

interface ChessBoardProps {
  board: ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
  flipped: boolean;
  turn: Color;
  locked: boolean;
  selectedSquare: Square | null;
  validMoves: Move[];
  lastMove: LastMoveInfo | null;
  checkedKingSquare: Square | null;
  pendingPromotion: PendingPromotion | null;
  canInteractColor: Color | 'both' | null;
  onSelectSquare: (square: Square) => void;
  onExecuteMove: (from: Square, to: Square) => void;
  onSelectPromotion: (piece: PromotionPiece) => void;
  onCancelPromotion: () => void;
}

interface DragState {
  from: Square;
  piece: { type: PieceSymbol; color: Color };
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  wasAlreadySelected: boolean;
  hoverSquare: Square | null;
  squareSize: number;
}

const PROMOTION_OPTIONS: { piece: PromotionPiece; label: string }[] = [
  { piece: 'q', label: '퀸' },
  { piece: 'r', label: '룩' },
  { piece: 'b', label: '비숍' },
  { piece: 'n', label: '나이트' },
];

export function ChessBoard({
  board,
  flipped,
  turn,
  locked,
  selectedSquare,
  validMoves,
  lastMove,
  checkedKingSquare,
  pendingPromotion,
  canInteractColor,
  onSelectSquare,
  onExecuteMove,
  onSelectPromotion,
  onCancelPromotion,
}: ChessBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const validTargetMap = new Map<Square, Move>();
  for (const m of validMoves) {
    if (!validTargetMap.has(m.to)) {
      validTargetMap.set(m.to, m);
    }
  }

  const getSquareFromPoint = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const colIdx = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const rowIdx = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));

      const fileIdx = flipped ? 7 - colIdx : colIdx;
      const rankIdx = flipped ? 7 - rowIdx : rowIdx;
      return `${FILES[fileIdx]}${RANKS[rankIdx]}` as Square;
    },
    [flipped]
  );

  // Global pointer move & up listeners while dragging a piece
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;
      const movedEnough = current.isDragging || Math.hypot(dx, dy) > 5;
      const hoverSquare = movedEnough ? getSquareFromPoint(e.clientX, e.clientY) : null;

      const updated: DragState = {
        ...current,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: movedEnough,
        hoverSquare,
      };
      dragRef.current = updated;
      setDragState(updated);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const current = dragRef.current;
      dragRef.current = null;
      setDragState(null);

      if (!current) return;

      if (current.isDragging) {
        const dropSquare = getSquareFromPoint(e.clientX, e.clientY);
        if (dropSquare && dropSquare !== current.from) {
          onExecuteMove(current.from, dropSquare);
        }
      } else if (current.wasAlreadySelected) {
        // Toggle off selection on simple tap/click of an already-selected square
        onSelectSquare(current.from);
      }
    };

    const handlePointerCancel = () => {
      dragRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [dragState !== null, getSquareFromPoint, onExecuteMove, onSelectSquare]);

  const canMovePiece = (pieceColor: Color): boolean => {
    if (locked || pendingPromotion) return false;
    if (pieceColor !== turn) return false;
    if (canInteractColor === 'both') return true;
    return canInteractColor === pieceColor;
  };

  const handleSquarePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    square: Square,
    piece: { type: PieceSymbol; color: Color } | null
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (locked || pendingPromotion) return;

    // If clicking a valid move destination while a piece is already selected, move immediately
    if (selectedSquare && validTargetMap.has(square)) {
      onExecuteMove(selectedSquare, square);
      return;
    }

    // Otherwise if clicking a movable piece, select it (if not yet selected) and prepare pointer drag
    if (piece && canMovePiece(piece.color)) {
      const wasAlreadySelected = selectedSquare === square;
      if (!wasAlreadySelected) {
        onSelectSquare(square);
      }
      const rect = boardRef.current?.getBoundingClientRect();
      const squareSize = rect ? rect.width / 8 : 56;
      const nextDrag: DragState = {
        from: square,
        piece,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: false,
        wasAlreadySelected,
        hoverSquare: null,
        squareSize,
      };
      dragRef.current = nextDrag;
      setDragState(nextDrag);
      return;
    }

    // Clicking empty/opponent non-valid square clears selection
    onSelectSquare(square);
  };

  // Build visual 8x8 grid according to board orientation
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="relative select-none touch-none">
      {/* Mahogany outer tournament frame */}
      <div className="p-1.5 sm:p-2.5 rounded-xl bg-[#261B14] border border-[#C89B3C]/28 shadow-[0_22px_50px_rgba(0,0,0,0.62)]">
        <div
          ref={boardRef}
          className="relative grid grid-cols-8 grid-rows-8 w-full aspect-square rounded-[4px] overflow-hidden ring-1 ring-black/50"
          role="grid"
          aria-label="8x8 체스판"
        >
          {rows.map((r, visualRow) =>
            cols.map((c, visualCol) => {
              const square = `${FILES[c]}${RANKS[r]}` as Square;
              const cell = board[r][c];
              const piece = cell ? { type: cell.type, color: cell.color } : null;
              const isLight = (r + c) % 2 === 0;

              const isSelected = selectedSquare === square;
              const validMove = validTargetMap.get(square);
              const isValidTarget = Boolean(validMove);
              const isCaptureTarget = Boolean(
                validMove && (validMove.captured || validMove.flags.includes('e'))
              );
              const isLastMoveFrom = lastMove?.from === square;
              const isLastMoveTo = lastMove?.to === square;
              const isCheckedKing = checkedKingSquare === square;
              const isBeingDragged = dragState?.isDragging && dragState.from === square;
              const isDragHoverTarget =
                dragState?.isDragging && dragState.hoverSquare === square && isValidTarget;
              const isMovable = Boolean(piece && canMovePiece(piece.color));

              const showRankCoord = visualCol === 0;
              const showFileCoord = visualRow === 7;

              return (
                <button
                  key={square}
                  type="button"
                  role="gridcell"
                  aria-label={`${square}${piece ? ` ${piece.color === 'w' ? '백' : '흑'} ${piece.type}` : ''}`}
                  onPointerDown={(e) => handleSquarePointerDown(e, square, piece)}
                  className={`relative flex items-center justify-center w-full h-full p-0 border-0 focus:outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-[#E5B857] ${
                    isLight ? 'bg-[#E8DCC4]' : 'bg-[#8C6543]'
                  } ${isMovable || isValidTarget ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {/* Last move highlight */}
                  {(isLastMoveFrom || isLastMoveTo) && !isSelected && (
                    <span
                      className={`absolute inset-0 pointer-events-none ${
                        isLight ? 'bg-[#D9A94E]/44' : 'bg-[#D9A94E]/38'
                      }`}
                    />
                  )}

                  {/* Selected square highlight */}
                  {isSelected && (
                    <span className="absolute inset-0 pointer-events-none bg-[#E6B84C]/60" />
                  )}

                  {/* Drag hover highlight on legal square */}
                  {isDragHoverTarget && (
                    <span className="absolute inset-0 pointer-events-none ring-inset ring-3 ring-[#F4D078] bg-[#E6B84C]/28" />
                  )}

                  {/* Check alert radial crimson highlight */}
                  {isCheckedKing && (
                    <span
                      className="absolute inset-0 pointer-events-none ring-inset ring-2 ring-[#E5484D]"
                      style={{
                        background:
                          'radial-gradient(circle at center, rgba(229, 72, 77, 0.78) 0%, rgba(185, 28, 28, 0.42) 62%, rgba(185, 28, 28, 0.1) 100%)',
                      }}
                    />
                  )}

                  {/* Rank coordinate (1-8) on left edge */}
                  {showRankCoord && (
                    <span
                      className={`absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-mono-tabular font-semibold leading-none pointer-events-none ${
                        isLight ? 'text-[#735133]' : 'text-[#EADDC6]'
                      }`}
                    >
                      {RANKS[r]}
                    </span>
                  )}

                  {/* File coordinate (a-h) on bottom edge */}
                  {showFileCoord && (
                    <span
                      className={`absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-mono-tabular font-semibold leading-none pointer-events-none ${
                        isLight ? 'text-[#735133]' : 'text-[#EADDC6]'
                      }`}
                    >
                      {FILES[c]}
                    </span>
                  )}

                  {/* Piece SVG */}
                  {piece && !isBeingDragged && (
                    <div
                      key={`${square}-${piece.color}-${piece.type}-${isLastMoveTo ? 'arrived' : 'idle'}`}
                      className={`relative z-10 w-[84%] h-[84%] flex items-center justify-center transition-transform duration-150 ${
                        isLastMoveTo ? 'animate-piece-settle' : ''
                      } ${isSelected ? 'scale-[1.06]' : ''}`}
                    >
                      <ChessPiece type={piece.type} color={piece.color} />
                    </div>
                  )}

                  {/* Valid Move Indicator: centered dot for quiet moves, ring border for captures */}
                  {isValidTarget && !isCaptureTarget && (
                    <span
                      className="relative z-20 w-[30%] h-[30%] rounded-full pointer-events-none bg-[#1C1611]/35 ring-1 ring-[#1C1611]/12"
                      aria-hidden="true"
                    />
                  )}
                  {isValidTarget && isCaptureTarget && (
                    <span
                      className="absolute inset-[5%] z-20 rounded-full pointer-events-none border-[4px] sm:border-[5px] border-[#1C1611]/38"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })
          )}

          {/* Pawn Promotion Overlay inside the chessboard */}
          {pendingPromotion && (
            <div
              className="absolute inset-0 z-30 bg-[#101114]/72 flex items-center justify-center p-4"
              onClick={onCancelPromotion}
            >
              <div
                className="animate-modal-enter w-full max-w-[300px] rounded-xl bg-[#1D2025] border border-[#C89B3C]/45 p-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="프로모션 기물 선택"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#F3EFE6]">승진할 기물 선택</h3>
                  <button
                    type="button"
                    onClick={onCancelPromotion}
                    className="text-xs text-[#9C968B] hover:text-[#F3EFE6] px-1.5 py-0.5 rounded cursor-pointer"
                  >
                    취소
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOTION_OPTIONS.map((opt) => (
                    <button
                      key={opt.piece}
                      type="button"
                      onClick={() => onSelectPromotion(opt.piece)}
                      className="flex flex-col items-center justify-center gap-1 p-2 rounded-lg bg-[#282C33] hover:bg-[#35322C] border border-white/10 hover:border-[#C89B3C]/65 transition-colors duration-150 cursor-pointer"
                    >
                      <div className="w-11 h-11">
                        <ChessPiece type={opt.piece} color={pendingPromotion.color} />
                      </div>
                      <span className="text-xs font-medium text-[#E5DFD3] whitespace-nowrap">
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Dragged Piece Layer */}
      {dragState?.isDragging && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            width: `${dragState.squareSize * 1.12}px`,
            height: `${dragState.squareSize * 1.12}px`,
            left: 0,
            top: 0,
            transform: `translate3d(${dragState.currentX - dragState.squareSize * 0.56}px, ${dragState.currentY - dragState.squareSize * 0.56}px, 0)`,
          }}
        >
          <ChessPiece type={dragState.piece.type} color={dragState.piece.color} />
        </div>
      )}
    </div>
  );
}
