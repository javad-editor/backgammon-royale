import {
  BOARD_SIZE,
  getDirection,
  getOpponent,
  getWinPoints,
  isHomePoint,
} from "./constants.ts";
import { calculatePipCount, getAllLegalTurns } from "./engine.ts";
import type { GameState, Move, PlayerColor, PointState } from "./types.ts";

export type BotDifficulty = "casual" | "club" | "master";

function getPoint(points: readonly (PointState | null)[], index: number): PointState | null {
  return points[index] ?? null;
}

function isPureRace(state: GameState): boolean {
  if (state.bar.ivory > 0 || state.bar.obsidian > 0) return false;

  let maxIvory = -1;
  let minObsidian = BOARD_SIZE;

  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(state.points, i);
    if (!pt || pt.count === 0) continue;
    if (pt.owner === "ivory" && i > maxIvory) maxIvory = i;
    if (pt.owner === "obsidian" && i < minObsidian) minObsidian = i;
  }

  return maxIvory < minObsidian;
}

function countOpponentShotsOnBlot(
  state: GameState,
  victim: PlayerColor,
  pointIndex: number
): { direct: number; indirect: number } {
  const attacker = getOpponent(victim);
  const attackerDir = getDirection(attacker);

  let direct = 0;
  let indirect = 0;

  if (state.bar[attacker] > 0 && isHomePoint(victim, pointIndex)) {
    direct += 2;
  }

  for (let d = 1; d <= 6; d++) {
    const src = pointIndex - attackerDir * d;
    if (src < 0 || src >= BOARD_SIZE) continue;
    const pt = getPoint(state.points, src);
    if (pt && pt.owner === attacker && pt.count > 0) {
      direct += 1;
    }
  }

  for (let d = 7; d <= 12; d++) {
    const src = pointIndex - attackerDir * d;
    if (src < 0 || src >= BOARD_SIZE) continue;
    const pt = getPoint(state.points, src);
    if (pt && pt.owner === attacker && pt.count > 0) {
      indirect += 1;
    }
  }

  return { direct, indirect };
}

function hasOpponentBehind(
  state: GameState,
  player: PlayerColor,
  primeStart: number,
  primeEnd: number
): boolean {
  const opponent = getOpponent(player);
  if (state.bar[opponent] > 0) return true;

  if (player === "ivory") {
    for (let i = 0; i < primeStart; i++) {
      const pt = getPoint(state.points, i);
      if (pt && pt.owner === opponent && pt.count > 0) return true;
    }
  } else {
    for (let i = primeEnd + 1; i < BOARD_SIZE; i++) {
      const pt = getPoint(state.points, i);
      if (pt && pt.owner === opponent && pt.count > 0) return true;
    }
  }

  return false;
}

const HOME_POINT_VALUES: readonly number[] = [2.2, 3.0, 3.8, 4.6, 5.4, 4.4];

export function evaluatePosition(state: GameState, player: PlayerColor): number {
  if (state.winner === player && state.winType) {
    return 10_000 + getWinPoints(state.winType) * 1000;
  }

  const opponent = getOpponent(player);
  const myPips = calculatePipCount(state, player);
  const oppPips = calculatePipCount(state, opponent);

  // 1. Pure Race Evaluation
  if (isPureRace(state)) {
    let score = (oppPips - myPips) * 1.45 + state.borneOff[player] * 6.5;

    for (let i = 0; i < BOARD_SIZE; i++) {
      const pt = getPoint(state.points, i);
      if (!pt || pt.owner !== player) continue;

      if (!isHomePoint(player, i)) {
        score -= pt.count * 2.2;
      } else if (pt.count > 3) {
        score -= (pt.count - 3) * 0.4;
      }
    }

    return score;
  }

  // 2. Contact Game Evaluation
  let score = (oppPips - myPips) * 0.35 + state.borneOff[player] * 5.0;

  let myHomePointsMade = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(state.points, i);
    if (pt && pt.owner === player && pt.count >= 2 && isHomePoint(player, i)) {
      myHomePointsMade += 1;
    }
  }

  score -= state.bar[player] * 14.5;
  score += state.bar[opponent] * (11.5 + myHomePointsMade * 2.5);

  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(state.points, i);
    if (!pt || pt.owner !== player) continue;

    const distFromOff = player === "ivory" ? i + 1 : BOARD_SIZE - i;

    if (pt.count >= 2) {
      if (distFromOff <= 6) {
        score += HOME_POINT_VALUES[distFromOff - 1] ?? 3.0;
      } else if (distFromOff === 7) {
        score += 4.2;
      } else if (distFromOff <= 12) {
        score += 2.2;
      } else if (distFromOff === 20) {
        score += 4.6;
      } else if (distFromOff >= 19) {
        score += 3.2;
      } else {
        score += 1.0;
      }

      if (pt.count > 4) {
        score -= (pt.count - 4) * 0.75;
      }
    } else if (pt.count === 1) {
      const { direct, indirect } = countOpponentShotsOnBlot(state, player, i);
      if (direct > 0 || indirect > 0) {
        const progressWeight = (25 - distFromOff) * 0.18;
        score -= direct * (4.2 + progressWeight);
        score -= indirect * (0.85 + progressWeight * 0.25);
      } else {
        score += 0.45;
      }
    }
  }

  // Consecutive prime detection
  let streak = 0;
  let streakStart = 0;
  for (let i = 0; i <= BOARD_SIZE; i++) {
    const pt = i < BOARD_SIZE ? getPoint(state.points, i) : null;
    const isMade = pt !== null && pt.owner === player && pt.count >= 2;

    if (isMade) {
      if (streak === 0) streakStart = i;
      streak += 1;
    } else {
      if (streak >= 3) {
        const primeEnd = i - 1;
        const baseBonus =
          streak === 3 ? 4.5 : streak === 4 ? 10 : streak === 5 ? 17 : 26;
        const trapsOpponent = hasOpponentBehind(state, player, streakStart, primeEnd);
        score += trapsOpponent ? baseBonus * 1.45 : baseBonus * 0.75;
      }
      streak = 0;
    }
  }

  return score;
}

/**
 * Selects a complete, strictly legal move sequence for the active player in milliseconds.
 */
export function chooseBotTurn(
  state: GameState,
  difficulty: BotDifficulty = "club"
): Move[] {
  if (state.phase !== "moving" || state.remainingDice.length === 0) {
    return [];
  }

  const terminals = getAllLegalTurns(state);
  if (terminals.length === 0) return [];
  if (terminals.length === 1) return terminals[0]!.moves;

  const player = state.currentTurn;
  const scored = terminals.map((turn) => ({
    turn,
    score: evaluatePosition(turn.finalState, player),
  }));

  scored.sort((a, b) => b.score - a.score);

  if (difficulty === "master") {
    return scored[0]!.turn.moves;
  }

  if (difficulty === "club") {
    const topScore = scored[0]!.score;
    const pool = scored.slice(0, 3).filter((c) => topScore - c.score <= 4.5);
    const pickIdx = Math.floor(Math.random() * pool.length);
    return (pool[pickIdx] ?? scored[0]!).turn.moves;
  }

  if (scored[0]!.turn.finalState.phase === "game_over") {
    return scored[0]!.turn.moves;
  }

  const casualPoolSize = Math.max(2, Math.ceil(scored.length * 0.45));
  const pool = scored.slice(0, Math.min(casualPoolSize, scored.length));
  const weightedIdx = Math.floor(Math.pow(Math.random(), 1.35) * pool.length);
  return (pool[weightedIdx] ?? scored[0]!).turn.moves;
}