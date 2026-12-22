import { describe, expect, it } from "vitest";
import { chooseBotTurn, type BotDifficulty } from "./bot.ts";
import {
  applyMove,
  canConfirmTurn,
  confirmTurn,
  createInitialState,
  rollDice,
} from "./engine.ts";
import type { GameState, PointState } from "./types.ts";

function emptyBoard(): (PointState | null)[] {
  return Array.from({ length: 24 }, () => null);
}

describe("Backgammon Bot Engine", () => {
  it("returns empty array when not in moving phase", () => {
    const state = createInitialState("ivory");
    expect(chooseBotTurn(state, "master")).toEqual([]);
  });

  it("produces a strictly legal, complete turn across all difficulties", () => {
    const difficulties: BotDifficulty[] = ["casual", "club", "master"];

    for (const diff of difficulties) {
      const rolled = rollDice(createInitialState("obsidian"), [6, 1]);
      const moves = chooseBotTurn(rolled, diff);

      expect(moves.length).toBeGreaterThan(0);

      let cur = rolled;
      for (const mv of moves) {
        cur = applyMove(cur, mv);
      }
      expect(canConfirmTurn(cur)).toBe(true);
    }
  });

  it("handles doubles cleanly and uses all 4 dice when possible", () => {
    const rolled = rollDice(createInitialState("obsidian"), [3, 3]);
    const moves = chooseBotTurn(rolled, "master");

    expect(moves).toHaveLength(4);

    let cur = rolled;
    for (const mv of moves) {
      cur = applyMove(cur, mv);
    }
    expect(canConfirmTurn(cur)).toBe(true);
  });

  it("immediately takes a winning bear-off move", () => {
    const points = emptyBoard();
    points[22] = { owner: "obsidian", count: 1 };
    points[10] = { owner: "ivory", count: 2 };

    const state: GameState = {
      ...createInitialState("obsidian"),
      points,
      borneOff: { ivory: 0, obsidian: 14 },
    };

    const rolled = rollDice(state, [2, 1]);
    const moves = chooseBotTurn(rolled, "master");

    let cur = rolled;
    for (const mv of moves) {
      cur = applyMove(cur, mv);
    }

    expect(cur.phase).toBe("game_over");
    expect(cur.winner).toBe("obsidian");
  });

  it("master bot prefers hitting an opponent blot in a safe tactical position", () => {
    const points = emptyBoard();
    points[16] = { owner: "obsidian", count: 3 };
    points[19] = { owner: "ivory", count: 1 };
    points[21] = { owner: "obsidian", count: 2 };
    points[22] = { owner: "obsidian", count: 2 };
    points[23] = { owner: "obsidian", count: 2 };

    const state: GameState = {
      ...createInitialState("obsidian"),
      points,
    };

    const rolled = rollDice(state, [3, 3]);
    const moves = chooseBotTurn(rolled, "master");

    expect(moves.some((m) => m.to === 19 && m.isHit)).toBe(true);
  });

  it("completes 10 full Bot-vs-Bot games quickly without illegal moves or stalls", () => {
    for (let g = 0; g < 10; g++) {
      let state = createInitialState("ivory");
      let guard = 0;

      while (state.phase !== "game_over" && guard < 400) {
        guard += 1;
        state = rollDice(state);
        if (state.phase === "waiting_for_roll") continue; // Blocked auto-pass

        const diff: BotDifficulty = state.currentTurn === "ivory" ? "master" : "club";
        const moves = chooseBotTurn(state, diff);
        expect(moves.length).toBeGreaterThan(0);

        for (const mv of moves) {
          state = applyMove(state, mv);
          if (state.phase === "game_over") break;
        }

        if (state.phase === "moving") {
          expect(canConfirmTurn(state)).toBe(true);
          state = confirmTurn(state);
        }
      }

      expect(state.phase).toBe("game_over");
      expect(state.winner).not.toBeNull();
    }
  });
});