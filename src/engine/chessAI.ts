import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';
import type { CapturedSummary, Difficulty, GameOverState, MovePair } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export const MATERIAL_POINTS: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

// Standard Piece-Square Tables (from White's perspective: index 0 = a8, index 63 = h1)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 12, 16, 16, 12, 0, -30,
  -30, 5, 16, 22, 22, 16, 5, -30,
  -30, 0, 16, 22, 22, 16, 0, -30,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 8, 14, 14, 8, 6, -10,
  -10, 0, 12, 14, 14, 12, 0, -10,
  -10, 10, 10, 12, 12, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  6, 12, 12, 12, 12, 12, 12, 6,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 6, 6, 0, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 32, 12, 0, 0, 12, 32, 20,
];

const KING_END_PST = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

const PST_MAP: Record<Exclude<PieceSymbol, 'k'>, number[]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
};

function evaluateBoard(chess: Chess, usePositional: boolean): number {
  const board = chess.board();
  let score = 0;
  let nonPawnMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  if (usePositional) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'p' && p.type !== 'k') {
          nonPawnMaterial += PIECE_VALUES[p.type];
        }
      }
    }
  }

  const isEndgame = nonPawnMaterial <= 2600;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      let value = PIECE_VALUES[piece.type];

      if (usePositional) {
        const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
        if (piece.type === 'k') {
          value += isEndgame ? KING_END_PST[idx] : KING_MID_PST[idx];
        } else {
          value += PST_MAP[piece.type][idx];
        }

        if (piece.type === 'b') {
          if (piece.color === 'w') whiteBishops++;
          else blackBishops++;
        }
      }

      score += piece.color === 'w' ? value : -value;
    }
  }

  if (usePositional) {
    if (whiteBishops >= 2) score += 30;
    if (blackBishops >= 2) score -= 30;
  }

  return score;
}

/** Order moves to maximize Alpha-Beta pruning: MVV-LVA captures & promotions first */
function orderMoves(moves: Move[], pvMoveKey?: string): Move[] {
  return moves.sort((a, b) => scoreMoveHeuristic(b, pvMoveKey) - scoreMoveHeuristic(a, pvMoveKey));
}

function moveKey(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

function scoreMoveHeuristic(move: Move, pvMoveKey?: string): number {
  let score = 0;
  if (pvMoveKey && moveKey(move) === pvMoveKey) {
    return 100000;
  }
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion];
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 40;
  }
  return score;
}

const MATE_SCORE = 100000;

interface SearchControl {
  deadline: number;
  nodes: number;
  aborted: boolean;
}

function checkTime(ctrl: SearchControl): boolean {
  ctrl.nodes++;
  if ((ctrl.nodes & 255) === 0 && performance.now() >= ctrl.deadline) {
    ctrl.aborted = true;
  }
  return ctrl.aborted;
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  usePositional: boolean,
  ply: number,
  ctrl: SearchControl
): number {
  if (checkTime(ctrl)) return 0;

  if (chess.isCheckmate()) {
    return maximizing ? -MATE_SCORE + ply : MATE_SCORE - ply;
  }
  if (
    chess.isStalemate() ||
    chess.isThreefoldRepetition() ||
    chess.isInsufficientMaterial()
  ) {
    return 0;
  }

  if (depth === 0) {
    return evaluateBoard(chess, usePositional);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return 0;

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalScore = alphaBeta(
        chess,
        depth - 1,
        alpha,
        beta,
        false,
        usePositional,
        ply + 1,
        ctrl
      );
      chess.undo();
      if (ctrl.aborted) return 0;

      if (evalScore > maxEval) maxEval = evalScore;
      if (evalScore > alpha) alpha = evalScore;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalScore = alphaBeta(
        chess,
        depth - 1,
        alpha,
        beta,
        true,
        usePositional,
        ply + 1,
        ctrl
      );
      chess.undo();
      if (ctrl.aborted) return 0;

      if (evalScore < minEval) minEval = evalScore;
      if (evalScore < beta) beta = evalScore;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

/**
 * Compute best AI move for the given FEN and difficulty.
 * - easy: Light capture awareness mixed with random choice for beginner-friendly play
 * - medium: Minimax + Alpha-Beta depth 2 with piece values and subtle variety
 * - hard: Iterative-deepening Alpha-Beta up to depth 3-4 with MVV-LVA ordering + Piece-Square Tables within a responsive 420ms budget
 */
export function computeBestMove(fen: string, difficulty: Difficulty): Move | null {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;
  if (legalMoves.length === 1) return legalMoves[0];

  const isWhiteTurn = chess.turn() === 'w';

  if (difficulty === 'easy') {
    if (Math.random() < 0.45) {
      return legalMoves[Math.floor(Math.random() * legalMoves.length)];
    }

    let bestMove = legalMoves[0];
    let bestScore = isWhiteTurn ? -Infinity : Infinity;

    for (const move of legalMoves) {
      chess.move(move);
      const noise = (Math.random() - 0.5) * 220;
      const score = evaluateBoard(chess, false) + noise;
      chess.undo();

      if (isWhiteTurn ? score > bestScore : score < bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
    return bestMove;
  }

  const maxDepth = difficulty === 'medium' ? 2 : 4;
  const timeBudgetMs = difficulty === 'medium' ? 180 : 420;
  const usePositional = difficulty === 'hard';

  const ctrl: SearchControl = {
    deadline: performance.now() + timeBudgetMs,
    nodes: 0,
    aborted: false,
  };

  let bestMove = legalMoves[0];
  let pvKey: string | undefined;

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    const ordered = orderMoves([...legalMoves], pvKey);
    let iterBestMove = ordered[0];
    let iterBestScore = isWhiteTurn ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;

    for (const move of ordered) {
      chess.move(move);
      let score = alphaBeta(
        chess,
        currentDepth - 1,
        alpha,
        beta,
        !isWhiteTurn,
        usePositional,
        1,
        ctrl
      );
      chess.undo();

      if (ctrl.aborted) break;

      if (Math.abs(score) < MATE_SCORE - 1000) {
        score += (Math.random() - 0.5) * (difficulty === 'medium' ? 14 : 4);
      }

      if (isWhiteTurn) {
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        if (score > alpha) alpha = score;
      } else {
        if (score < iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        if (score < beta) beta = score;
      }
    }

    if (!ctrl.aborted) {
      bestMove = iterBestMove;
      pvKey = moveKey(bestMove);

      // Stop early if forced checkmate is found
      if (Math.abs(iterBestScore) >= MATE_SCORE - 100) {
        break;
      }
    } else {
      break;
    }
  }

  return bestMove;
}

/** Determine full GameOverState if the game has ended */
export function evaluateGameOver(chess: Chess): GameOverState | null {
  if (!chess.isGameOver()) return null;

  if (chess.isCheckmate()) {
    const winner: Color = chess.turn() === 'w' ? 'b' : 'w';
    return {
      reason: 'checkmate',
      winner,
      title: winner === 'w' ? '백 승리' : '흑 승리',
      subtitle: '체크메이트로 대국이 종료되었습니다.',
    };
  }

  if (chess.isStalemate()) {
    return {
      reason: 'stalemate',
      winner: null,
      title: '무승부',
      subtitle: '스테일메이트 — 합법적인 이동이 없습니다.',
    };
  }

  if (chess.isThreefoldRepetition()) {
    return {
      reason: 'threefold',
      winner: null,
      title: '무승부',
      subtitle: '3회 동형반복 규칙에 따라 무승부 처리되었습니다.',
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      reason: 'insufficient',
      winner: null,
      title: '무승부',
      subtitle: '양측 모두 체크메이트가 불가능한 기물 부족 상태입니다.',
    };
  }

  const halfMoveClock = Number(chess.fen().split(' ')[4] || 0);
  if (halfMoveClock >= 100) {
    return {
      reason: 'fifty-move',
      winner: null,
      title: '무승부',
      subtitle: '50수 규칙(폰 이동 및 포획 없음)으로 무승부 처리되었습니다.',
    };
  }

  return {
    reason: 'draw',
    winner: null,
    title: '무승부',
    subtitle: '규칙에 따라 무승부로 대국이 종료되었습니다.',
  };
}

const CAPTURE_SORT_ORDER: Record<PieceSymbol, number> = {
  q: 1,
  r: 2,
  b: 3,
  n: 4,
  p: 5,
  k: 6,
};

/** Compute captured pieces lists from history and real-time board material advantage */
export function computeCapturedSummary(chess: Chess): CapturedSummary {
  const history = chess.history({ verbose: true });
  const byWhite: PieceSymbol[] = [];
  const byBlack: PieceSymbol[] = [];

  for (const move of history) {
    if (move.captured) {
      if (move.color === 'w') {
        byWhite.push(move.captured);
      } else {
        byBlack.push(move.captured);
      }
    }
  }

  byWhite.sort((a, b) => CAPTURE_SORT_ORDER[a] - CAPTURE_SORT_ORDER[b]);
  byBlack.sort((a, b) => CAPTURE_SORT_ORDER[a] - CAPTURE_SORT_ORDER[b]);

  // Real-time material balance on the board (accurately reflects promotions)
  let whiteMaterial = 0;
  let blackMaterial = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.color === 'w') whiteMaterial += MATERIAL_POINTS[piece.type];
      else blackMaterial += MATERIAL_POINTS[piece.type];
    }
  }

  const diff = whiteMaterial - blackMaterial;

  return {
    byWhite,
    byBlack,
    whiteAdvantage: diff > 0 ? diff : 0,
    blackAdvantage: diff < 0 ? Math.abs(diff) : 0,
  };
}

/** Build structured move pairs for the algebraic notation history list */
export function buildMovePairs(chess: Chess): MovePair[] {
  const history = chess.history();
  const pairs: MovePair[] = [];

  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: {
        san: history[i],
        ply: i + 1,
      },
      black: history[i + 1]
        ? {
            san: history[i + 1],
            ply: i + 2,
          }
        : undefined,
    });
  }

  return pairs;
}
