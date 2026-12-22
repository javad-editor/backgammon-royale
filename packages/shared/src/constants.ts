import type { PlayerColor, PointState, WinType } from "./types.ts";

export const BOARD_SIZE = 24;
export const CHECKERS_PER_PLAYER = 15;

export function getOpponent(player: PlayerColor): PlayerColor {
  return player === "ivory" ? "obsidian" : "ivory";
}

/** Ivory moves 23 -> 0 (-1); Obsidian moves 0 -> 23 (+1). */
export function getDirection(player: PlayerColor): -1 | 1 {
  return player === "ivory" ? -1 : 1;
}

export function isHomePoint(player: PlayerColor, pointIndex: number): boolean {
  return player === "ivory"
    ? pointIndex >= 0 && pointIndex <= 5
    : pointIndex >= 18 && pointIndex <= 23;
}

export function getWinPoints(winType: WinType): number {
  switch (winType) {
    case "single":
      return 1;
    case "gammon":
      return 2;
    case "backgammon":
      return 3;
  }
}

export function createInitialPoints(): (PointState | null)[] {
  const points: (PointState | null)[] = Array.from({ length: BOARD_SIZE }, () => null);

  // Ivory (moves 23 -> 0)
  points[23] = { owner: "ivory", count: 2 };
  points[12] = { owner: "ivory", count: 5 };
  points[7] = { owner: "ivory", count: 3 };
  points[5] = { owner: "ivory", count: 5 };

  // Obsidian (moves 0 -> 23)
  points[0] = { owner: "obsidian", count: 2 };
  points[11] = { owner: "obsidian", count: 5 };
  points[16] = { owner: "obsidian", count: 3 };
  points[18] = { owner: "obsidian", count: 5 };

  return points;
}