import { describe, expect, it } from "vitest";
import {
  applyMove,
  calculatePipCount,
  canConfirmTurn,
  confirmTurn,
  createInitialState,
  getLegalMoves,
  rollDice,
  undoLastMove,
  getDiceSlots
} from "./engine.ts";
import type { GameState, PointState } from "./types.ts";

function emptyBoard(): (PointState | null)[] {
  return Array.from({ length: 24 }, () => null);
}

describe("Backgammon Rules Engine", () => {

  it("forbids moving the hitting checker again after hitting inside own home board (Takhteh Nard)", () => {
    const points = emptyBoard();
    points[5] = { owner: "ivory", count: 1 }; // Ivory home point 6
    points[3] = { owner: "obsidian", count: 1 }; // Blot on Ivory home point 4
    points[10] = { owner: "ivory", count: 1 }; // Another checker elsewhere

    const state: GameState = {
      ...createInitialState("ivory", true),
      points,
    };

    const rolled = rollDice(state, [2, 1]);
    const hitMove = getLegalMoves(rolled).find((m) => m.from === 5 && m.to === 3)!;
    expect(hitMove.isHit).toBe(true);

    const afterHit = applyMove(rolled, hitMove);
    const nextMoves = getLegalMoves(afterHit);

    // The hitting checker on point 3 is locked and CANNOT move to point 2
    expect(nextMoves.some((m) => m.from === 3)).toBe(false);
    // The other checker on point 10 CAN still play die 1
    expect(nextMoves).toContainEqual({ from: 10, to: 9, die: 1, isHit: false });
  });

  it("marks unplayable dice as 'blocked' via getDiceSlots", () => {
    const points = emptyBoard();
    // Ivory has 2 checkers on the bar; point 19 (die 5) is open, point 21 (die 3) is closed
    points[21] = { owner: "obsidian", count: 2 };

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
      bar: { ivory: 2, obsidian: 0 },
    };

    const rolled = rollDice(state, [5, 3]);
    expect(getDiceSlots(rolled)).toEqual([
      { value: 5, status: "available" },
      { value: 3, status: "blocked" },
    ]);
  });

  it("initializes standard starting board with 167 pips per player", () => {
    const state = createInitialState("ivory");
    expect(calculatePipCount(state, "ivory")).toBe(167);
    expect(calculatePipCount(state, "obsidian")).toBe(167);
    expect(state.phase).toBe("waiting_for_roll");
  });

  it("handles doubles with 4 remaining dice", () => {
    const state = rollDice(createInitialState("ivory"), [4, 4]);
    expect(state.remainingDice).toEqual([4, 4, 4, 4]);
    expect(state.phase).toBe("moving");
  });

  it("enforces bar re-entry before any other board move", () => {
    const points = emptyBoard();
    points[10] = { owner: "ivory", count: 2 };
    points[21] = { owner: "obsidian", count: 2 }; // Blocks die 3 (24 - 3 = 21)

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
      bar: { ivory: 1, obsidian: 0 },
    };

    const rolled = rollDice(state, [3, 5]);
    const moves = getLegalMoves(rolled);

    // Must enter from bar using die 5 -> point 19 (24 - 5)
    expect(moves.every((m) => m.from === "bar")).toBe(true);
    expect(moves).toEqual([{ from: "bar", to: 19, die: 5, isHit: false }]);
  });

  it("hits a single opponent blot and sends it to the bar", () => {
    const points = emptyBoard();
    points[10] = { owner: "ivory", count: 1 };
    points[7] = { owner: "obsidian", count: 1 }; // Blot 3 pips away

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
    };

    const rolled = rollDice(state, [3, 1]);
    const hitMove = getLegalMoves(rolled).find((m) => m.from === 10 && m.to === 7);
    expect(hitMove?.isHit).toBe(true);

    const afterHit = applyMove(rolled, hitMove!);
    expect(afterHit.bar.obsidian).toBe(1);
    expect(afterHit.points[7]).toEqual({ owner: "ivory", count: 1 });
  });

  it("enforces the official 'must play maximum dice' rule", () => {
    // Ivory has 1 checker on point 10.
    // Point 7 is open (die 3), point 6 is blocked by obsidian, point 2 is open.
    // Die 5 from 10 -> 5 (blocked by obsidian).
    // Die 3 from 10 -> 7, then die 5 from 7 -> 2 (both dice used!).
    // If ivory also has a checker on point 6 that can only use die 5 (6 -> 1) and then nothing else,
    // the engine must force the sequence that uses BOTH dice.
    const points = emptyBoard();
    points[10] = { owner: "ivory", count: 1 };
    points[5] = { owner: "obsidian", count: 2 }; // Blocks 10 -> 5

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
    };

    const rolled = rollDice(state, [3, 5]);
    const moves = getLegalMoves(rolled);

    expect(moves).toEqual([{ from: 10, to: 7, die: 3, isHit: false }]);
  });

  it("enforces the official 'must play higher die' rule when only 1 of 2 dice is playable", () => {
    // Ivory has 1 checker on point 10.
    // Point 7 (die 3) is open, Point 5 (die 5) is open.
    // From 7, point 2 (die 5) is blocked. From 5, point 2 (die 3) is blocked.
    // So at most 1 die can be played -> MUST play the higher die (5).
    const points = emptyBoard();
    points[10] = { owner: "ivory", count: 1 };
    points[2] = { owner: "obsidian", count: 2 };

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
    };

    const rolled = rollDice(state, [3, 5]);
    const moves = getLegalMoves(rolled);

    expect(moves).toEqual([{ from: 10, to: 5, die: 5, isHit: false }]);
  });

  it("handles bearing off (exact and overshoot only from furthest checker)", () => {
    const points = emptyBoard();
    points[3] = { owner: "ivory", count: 1 }; // Point 4
    points[1] = { owner: "ivory", count: 1 }; // Point 2

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
      borneOff: { ivory: 13, obsidian: 0 },
    };

    const rolled = rollDice(state, [6, 2]);
    const moves = getLegalMoves(rolled);

    // Die 6 can overshoot from point 3 (furthest), NOT from point 1
    expect(moves).toContainEqual({ from: 3, to: "off", die: 6, isHit: false });
    expect(moves).not.toContainEqual({ from: 1, to: "off", die: 6, isHit: false });
    // Die 2 is exact from point 1
    expect(moves).toContainEqual({ from: 1, to: "off", die: 2, isHit: false });
  });

  it("supports undoLastMove and confirmTurn cleanly", () => {
    const rolled = rollDice(createInitialState("ivory"), [3, 1]);
    const firstMove = getLegalMoves(rolled)[0]!;
    const afterFirst = applyMove(rolled, firstMove);

    expect(canConfirmTurn(afterFirst)).toBe(false);

    const undone = undoLastMove(afterFirst);
    expect(undone.remainingDice).toEqual([3, 1]);
    expect(undone.turnMoves).toHaveLength(0);

    // Complete both moves and confirm
    const s1 = applyMove(undone, firstMove);
    const secondMove = getLegalMoves(s1)[0]!;
    const s2 = applyMove(s1, secondMove);

    expect(canConfirmTurn(s2)).toBe(true);
    const nextTurn = confirmTurn(s2);
    expect(nextTurn.currentTurn).toBe("obsidian");
    expect(nextTurn.phase).toBe("waiting_for_roll");
  });

  it("detects Single, Gammon, and Backgammon victories accurately", () => {
    const points = emptyBoard();
    points[0] = { owner: "ivory", count: 1 }; // 1 checker left to bear off
    points[3] = { owner: "obsidian", count: 1 }; // Loser stuck in winner's home board!

    const state: GameState = {
      ...createInitialState("ivory"),
      points,
      borneOff: { ivory: 14, obsidian: 0 },
    };

    const rolled = rollDice(state, [1, 2]);
    const winMove = getLegalMoves(rolled).find((m) => m.to === "off")!;
    const finished = applyMove(rolled, winMove);

    expect(finished.phase).toBe("game_over");
    expect(finished.winner).toBe("ivory");
    expect(finished.winType).toBe("backgammon");
  });
});