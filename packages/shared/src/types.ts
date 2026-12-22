export type PlayerColor = "ivory" | "obsidian";

export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

export type DieStatus = "available" | "used" | "blocked";

export interface DieSlot {
  value: DieValue;
  status: DieStatus;
}

export type MoveSource = number | "bar";
export type MoveTarget = number | "off";

export type TurnPhase = "waiting_for_roll" | "moving" | "game_over";

export type WinType = "single" | "gammon" | "backgammon";

export interface PointState {
  owner: PlayerColor;
  count: number;
}

export interface Move {
  from: MoveSource;
  to: MoveTarget;
  die: DieValue;
  isHit: boolean;
}

export interface TurnSnapshot {
  points: (PointState | null)[];
  bar: Record<PlayerColor, number>;
  borneOff: Record<PlayerColor, number>;
  remainingDice: DieValue[];
  lockedHomePoints: number[];
}

export interface GameState {
  points: (PointState | null)[]; // Length 24 (indices 0..23)
  bar: Record<PlayerColor, number>;
  borneOff: Record<PlayerColor, number>;
  currentTurn: PlayerColor;
  phase: TurnPhase;
  dice: [DieValue, DieValue] | null;
  remainingDice: DieValue[];
  lockedHomePoints: number[]; // Home points where a hit occurred this turn (cannot move hitting checker)
  forbidHomeHitAndRun: boolean; // Takhteh Nard rule (default true)
  turnHistory: TurnSnapshot[];
  turnMoves: Move[];
  winner: PlayerColor | null;
  winType: WinType | null;
  turnNumber: number;
}