import type { Color, PieceSymbol, Square } from 'chess.js';

export type GameScreen = 'TITLE_MENU' | 'PLAYING';
export type GameMode = 'ai' | 'local';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type SideChoice = 'w' | 'b' | 'random';
export type PlayerColor = Color;
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export type GameOverReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold'
  | 'fifty-move'
  | 'insufficient'
  | 'draw';

export interface GameOverState {
  reason: GameOverReason;
  winner: PlayerColor | null;
  title: string;
  subtitle: string;
}

export interface PendingPromotion {
  from: Square;
  to: Square;
  color: PlayerColor;
}

export interface LastMoveInfo {
  from: Square;
  to: Square;
}

export interface MovePair {
  moveNumber: number;
  white?: {
    san: string;
    ply: number;
  };
  black?: {
    san: string;
    ply: number;
  };
}

export interface CapturedSummary {
  /** Pieces captured BY White (black pieces removed from board) */
  byWhite: PieceSymbol[];
  /** Pieces captured BY Black (white pieces removed from board) */
  byBlack: PieceSymbol[];
  /** Material advantage for White (> 0) or Black (< 0) */
  whiteAdvantage: number;
  blackAdvantage: number;
}

export type ConfirmDialogAction = 'new-game' | 'change-mode' | null;
