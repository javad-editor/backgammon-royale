import {
  BOARD_SIZE,
  CHECKERS_PER_PLAYER,
  createInitialPoints,
  getDirection,
  getOpponent,
  isHomePoint,
} from "./constants.ts";
import type {
  DieSlot,
  DieValue,
  GameState,
  Move,
  PlayerColor,
  PointState,
  TurnSnapshot,
  WinType,
} from "./types.ts";

export interface LegalTurnSequence {
  moves: Move[];
  finalState: GameState;
}

function clonePoints(points: readonly (PointState | null)[]): (PointState | null)[] {
  return points.map((pt) => (pt ? { ...pt } : null));
}

function getPoint(points: readonly (PointState | null)[], index: number): PointState | null {
  return points[index] ?? null;
}

function boardSignatureKey(
  points: readonly (PointState | null)[],
  bar: Record<PlayerColor, number>,
  borneOff: Record<PlayerColor, number>,
  lockedHomePoints: readonly number[] = []
): string {
  let key = `${bar.ivory},${bar.obsidian}|${borneOff.ivory},${borneOff.obsidian}|`;
  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(points, i);
    if (!pt) {
      key += ".";
    } else {
      key += pt.owner === "ivory" ? `I${pt.count}` : `O${pt.count}`;
    }
    key += ",";
  }
  if (lockedHomePoints.length > 0) {
    key += `L:${[...lockedHomePoints].sort((a, b) => a - b).join(".")}`;
  }
  return key;
}

function createSnapshot(state: GameState): TurnSnapshot {
  return {
    points: clonePoints(state.points),
    bar: { ...state.bar },
    borneOff: { ...state.borneOff },
    remainingDice: [...state.remainingDice],
    lockedHomePoints: [...state.lockedHomePoints],
  };
}

export function createInitialState(
  startingPlayer: PlayerColor = "ivory",
  forbidHomeHitAndRun = true
): GameState {
  return {
    points: createInitialPoints(),
    bar: { ivory: 0, obsidian: 0 },
    borneOff: { ivory: 0, obsidian: 0 },
    currentTurn: startingPlayer,
    phase: "waiting_for_roll",
    dice: null,
    remainingDice: [],
    lockedHomePoints: [],
    forbidHomeHitAndRun,
    turnHistory: [],
    turnMoves: [],
    winner: null,
    winType: null,
    turnNumber: 1,
  };
}

function rollCryptoDie(): DieValue {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    const maxUnbiased = Math.floor(0x1_0000_0000 / 6) * 6;
    while (true) {
      cryptoApi.getRandomValues(buf);
      const val = buf[0] ?? 0;
      if (val < maxUnbiased) {
        return ((val % 6) + 1) as DieValue;
      }
    }
  }
  return (Math.floor(Math.random() * 6) + 1) as DieValue;
}

export function rollRandomDice(): [DieValue, DieValue] {
  return [rollCryptoDie(), rollCryptoDie()];
}

export function rollDice(
  state: GameState,
  forcedDice?: [DieValue, DieValue]
): GameState {
  if (state.phase !== "waiting_for_roll") {
    throw new Error(`Cannot roll dice during phase "${state.phase}"`);
  }

  const dice = forcedDice ?? rollRandomDice();
  const remainingDice: DieValue[] =
    dice[0] === dice[1]
      ? [dice[0], dice[0], dice[0], dice[0]]
      : [dice[0], dice[1]];

  const nextState: GameState = {
    ...state,
    points: clonePoints(state.points),
    bar: { ...state.bar },
    borneOff: { ...state.borneOff },
    phase: "moving",
    dice,
    remainingDice,
    lockedHomePoints: [],
    turnHistory: [],
    turnMoves: [],
  };

  // If no legal moves exist, pass the turn immediately (keep dice visible as blocked)
  if (getLegalMoves(nextState).length === 0) {
    return {
      ...nextState,
      currentTurn: getOpponent(state.currentTurn),
      phase: "waiting_for_roll",
      remainingDice: [],
      lockedHomePoints: [],
      turnNumber: state.turnNumber + 1,
    };
  }

  return nextState;
}

export function canBearOff(
  points: readonly (PointState | null)[],
  bar: Record<PlayerColor, number>,
  player: PlayerColor
): boolean {
  if (bar[player] > 0) return false;

  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(points, i);
    if (pt && pt.owner === player && !isHomePoint(player, i)) {
      return false;
    }
  }
  return true;
}

function hasCheckerFurtherFromOff(
  points: readonly (PointState | null)[],
  player: PlayerColor,
  fromIndex: number
): boolean {
  if (player === "ivory") {
    for (let i = fromIndex + 1; i <= 5; i++) {
      const pt = getPoint(points, i);
      if (pt && pt.owner === "ivory" && pt.count > 0) return true;
    }
  } else {
    for (let i = fromIndex - 1; i >= 18; i--) {
      const pt = getPoint(points, i);
      if (pt && pt.owner === "obsidian" && pt.count > 0) return true;
    }
  }
  return false;
}

/** Generates all raw single-die moves without applying the global max-dice/higher-die filter. */
function getRawMovesForDie(
  points: readonly (PointState | null)[],
  bar: Record<PlayerColor, number>,
  player: PlayerColor,
  die: DieValue,
  lockedHomePoints: readonly number[]
): Move[] {
  const opponent = getOpponent(player);
  const moves: Move[] = [];

  // 1. Must re-enter from bar first
  if (bar[player] > 0) {
    const targetIndex = player === "ivory" ? BOARD_SIZE - die : die - 1;
    const targetPt = getPoint(points, targetIndex);
    if (!targetPt || targetPt.owner === player || targetPt.count === 1) {
      moves.push({
        from: "bar",
        to: targetIndex,
        die,
        isHit: targetPt !== null && targetPt.owner === opponent && targetPt.count === 1,
      });
    }
    return moves;
  }

  const direction = getDirection(player);
  const bearingOffAllowed = canBearOff(points, bar, player);

  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(points, i);
    if (!pt || pt.owner !== player || pt.count === 0) continue;

    // Takhteh Nard rule: a checker that hit an opponent inside your own home board
    // cannot move again on the same turn (must remain anchored on that point).
    if (lockedHomePoints.includes(i) && pt.count <= 1) continue;

    const rawTarget = i + direction * die;

    // 2. Normal board move
    if (rawTarget >= 0 && rawTarget < BOARD_SIZE) {
      const targetPt = getPoint(points, rawTarget);
      if (!targetPt || targetPt.owner === player || targetPt.count === 1) {
        moves.push({
          from: i,
          to: rawTarget,
          die,
          isHit: targetPt !== null && targetPt.owner === opponent && targetPt.count === 1,
        });
      }
      continue;
    }

    // 3. Bearing off
    if (bearingOffAllowed) {
      const exactOff = player === "ivory" ? rawTarget === -1 : rawTarget === BOARD_SIZE;
      const overshootOff = player === "ivory" ? rawTarget < -1 : rawTarget > BOARD_SIZE;

      if (exactOff || (overshootOff && !hasCheckerFurtherFromOff(points, player, i))) {
        moves.push({
          from: i,
          to: "off",
          die,
          isHit: false,
        });
      }
    }
  }

  return moves;
}

function applyMoveToBoard(
  points: readonly (PointState | null)[],
  bar: Record<PlayerColor, number>,
  borneOff: Record<PlayerColor, number>,
  lockedHomePoints: readonly number[],
  forbidHomeHitAndRun: boolean,
  player: PlayerColor,
  move: Move
): {
  points: (PointState | null)[];
  bar: Record<PlayerColor, number>;
  borneOff: Record<PlayerColor, number>;
  lockedHomePoints: number[];
} {
  const nextPoints = clonePoints(points);
  const nextBar = { ...bar };
  const nextBorneOff = { ...borneOff };
  const nextLocked = [...lockedHomePoints];
  const opponent = getOpponent(player);

  if (move.from === "bar") {
    nextBar[player] -= 1;
  } else {
    const src = getPoint(nextPoints, move.from);
    if (!src || src.owner !== player || src.count <= 0) {
      throw new Error(`Invalid move source: point ${move.from}`);
    }
    nextPoints[move.from] = src.count === 1 ? null : { owner: player, count: src.count - 1 };
  }

  if (move.to === "off") {
    nextBorneOff[player] += 1;
  } else {
    const dst = getPoint(nextPoints, move.to);
    if (dst && dst.owner === opponent) {
      if (dst.count !== 1) {
        throw new Error(`Cannot move to blocked point ${move.to}`);
      }
      nextBar[opponent] += 1;
      nextPoints[move.to] = { owner: player, count: 1 };

      // Lock hitting checker if hit occurred inside the player's own home board
      if (
        forbidHomeHitAndRun &&
        isHomePoint(player, move.to) &&
        !nextLocked.includes(move.to)
      ) {
        nextLocked.push(move.to);
      }
    } else if (dst && dst.owner === player) {
      nextPoints[move.to] = { owner: player, count: dst.count + 1 };
    } else {
      nextPoints[move.to] = { owner: player, count: 1 };
    }
  }

  return {
    points: nextPoints,
    bar: nextBar,
    borneOff: nextBorneOff,
    lockedHomePoints: nextLocked,
  };
}

function evaluateWinType(
  points: readonly (PointState | null)[],
  bar: Record<PlayerColor, number>,
  borneOff: Record<PlayerColor, number>,
  winner: PlayerColor
): WinType {
  const loser = getOpponent(winner);
  if (borneOff[loser] > 0) return "single";

  const loserOnBar = bar[loser] > 0;
  let loserInWinnerHome = false;
  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(points, i);
    if (pt && pt.owner === loser && isHomePoint(winner, i)) {
      loserInWinnerHome = true;
      break;
    }
  }

  return loserOnBar || loserInWinnerHome ? "backgammon" : "gammon";
}

/**
 * Returns all strictly legal next moves, enforcing official Backgammon rules:
 * 1. Must use the maximum possible number of dice.
 * 2. If only 1 of 2 distinct dice can be played, must play the higher die.
 * 3. Optional Takhteh Nard rule: no hit-and-run inside your own home board.
 */
export function getLegalMoves(state: GameState): Move[] {
  if (state.phase !== "moving" || state.remainingDice.length === 0) {
    return [];
  }

  const player = state.currentTurn;
  const forbid = state.forbidHomeHitAndRun;
  const uniqueDice = Array.from(new Set(state.remainingDice));
  const depthMemo = new Map<string, number>();

  interface ScoredFirstMove {
    move: Move;
    maxDepth: number;
  }

  const scored: ScoredFirstMove[] = [];

  function findMaxDepth(
    pts: readonly (PointState | null)[],
    bar: Record<PlayerColor, number>,
    off: Record<PlayerColor, number>,
    locked: readonly number[],
    diceLeft: readonly DieValue[]
  ): number {
    if (diceLeft.length === 0 || off[player] === CHECKERS_PER_PLAYER) {
      return 0;
    }

    const memoKey = `${boardSignatureKey(pts, bar, off, locked)}#${[...diceLeft].sort().join("")}`;
    const cached = depthMemo.get(memoKey);
    if (cached !== undefined) return cached;

    let best = 0;
    const distinct = Array.from(new Set(diceLeft));

    for (const die of distinct) {
      const rawMoves = getRawMovesForDie(pts, bar, player, die, locked);
      if (rawMoves.length === 0) continue;

      const dieIndex = diceLeft.indexOf(die);
      const nextDice = [...diceLeft.slice(0, dieIndex), ...diceLeft.slice(dieIndex + 1)];

      for (const mv of rawMoves) {
        const next = applyMoveToBoard(pts, bar, off, locked, forbid, player, mv);
        const depth =
          1 +
          findMaxDepth(
            next.points,
            next.bar,
            next.borneOff,
            next.lockedHomePoints,
            nextDice
          );
        if (depth > best) best = depth;
        if (best === diceLeft.length) {
          depthMemo.set(memoKey, best);
          return best;
        }
      }
    }

    depthMemo.set(memoKey, best);
    return best;
  }

  for (const die of uniqueDice) {
    const rawMoves = getRawMovesForDie(
      state.points,
      state.bar,
      player,
      die,
      state.lockedHomePoints
    );
    const dieIndex = state.remainingDice.indexOf(die);
    const nextDice = [
      ...state.remainingDice.slice(0, dieIndex),
      ...state.remainingDice.slice(dieIndex + 1),
    ];

    for (const move of rawMoves) {
      const next = applyMoveToBoard(
        state.points,
        state.bar,
        state.borneOff,
        state.lockedHomePoints,
        forbid,
        player,
        move
      );
      const maxDepth =
        1 +
        findMaxDepth(
          next.points,
          next.bar,
          next.borneOff,
          next.lockedHomePoints,
          nextDice
        );
      scored.push({ move, maxDepth });
    }
  }

  if (scored.length === 0) return [];

  const globalMaxDepth = Math.max(...scored.map((s) => s.maxDepth));
  let filtered = scored.filter((s) => s.maxDepth === globalMaxDepth).map((s) => s.move);

  if (globalMaxDepth === 1 && uniqueDice.length === 2) {
    const highestPlayableDie = Math.max(...filtered.map((m) => m.die));
    filtered = filtered.filter((m) => m.die === highestPlayableDie);
  }

  const seen = new Set<string>();
  return filtered.filter((m) => {
    const key = `${m.from}->${m.to}:${m.die}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Fast single-pass enumeration of distinct legal complete turns for AI & die-status analysis.
 */
export function getAllLegalTurns(
  state: GameState,
  maxVisited = 650
): LegalTurnSequence[] {
  if (state.phase !== "moving" || state.remainingDice.length === 0) {
    return [];
  }

  const player = state.currentTurn;
  const forbid = state.forbidHomeHitAndRun;
  const totalDiceCount = state.remainingDice.length;
  const uniqueStartDice = Array.from(new Set(state.remainingDice));
  const visited = new Set<string>();

  interface RawTerminal {
    moves: Move[];
    depth: number;
    firstDie: DieValue;
    boardSig: string;
    finalState: GameState;
  }

  const terminals: RawTerminal[] = [];
  let foundFullDepth = false;
  const hardVisitLimit = maxVisited * 4;

  function dfs(
    pts: (PointState | null)[],
    bar: Record<PlayerColor, number>,
    off: Record<PlayerColor, number>,
    locked: number[],
    diceLeft: readonly DieValue[],
    path: Move[]
  ): void {
    const fullSig = boardSignatureKey(pts, bar, off, locked);
    const key = `${fullSig}#${[...diceLeft].sort().join("")}`;
    if (visited.has(key)) return;
    visited.add(key);

    if (off[player] === CHECKERS_PER_PLAYER) {
      const firstMove = path[0];
      if (!firstMove) return;
      const winType = evaluateWinType(pts, bar, off, player);
      foundFullDepth = true;
      terminals.push({
        moves: path,
        depth: path.length,
        firstDie: firstMove.die,
        boardSig: boardSignatureKey(pts, bar, off),
        finalState: {
          ...state,
          points: pts,
          bar,
          borneOff: off,
          lockedHomePoints: locked,
          remainingDice: [],
          phase: "game_over",
          winner: player,
          winType,
        },
      });
      return;
    }

    if (diceLeft.length === 0) {
      const firstMove = path[0];
      if (!firstMove) return;
      foundFullDepth = true;
      terminals.push({
        moves: path,
        depth: path.length,
        firstDie: firstMove.die,
        boardSig: boardSignatureKey(pts, bar, off),
        finalState: {
          ...state,
          points: pts,
          bar,
          borneOff: off,
          lockedHomePoints: locked,
          remainingDice: [],
        },
      });
      return;
    }

    if (
      (foundFullDepth && visited.size >= maxVisited) ||
      (terminals.length > 0 && visited.size >= hardVisitLimit)
    ) {
      return;
    }

    const distinct = Array.from(new Set(diceLeft));
    let anyMoveFound = false;

    for (const die of distinct) {
      const rawMoves = getRawMovesForDie(pts, bar, player, die, locked);
      if (rawMoves.length === 0) continue;
      anyMoveFound = true;

      const dieIndex = diceLeft.indexOf(die);
      const nextDice = [...diceLeft.slice(0, dieIndex), ...diceLeft.slice(dieIndex + 1)];

      for (const mv of rawMoves) {
        const next = applyMoveToBoard(pts, bar, off, locked, forbid, player, mv);
        dfs(
          next.points,
          next.bar,
          next.borneOff,
          next.lockedHomePoints,
          nextDice,
          [...path, mv]
        );
      }
    }

    if (!anyMoveFound && path.length > 0) {
      const firstMove = path[0];
      if (!firstMove) return;
      if (path.length === totalDiceCount) foundFullDepth = true;
      terminals.push({
        moves: path,
        depth: path.length,
        firstDie: firstMove.die,
        boardSig: boardSignatureKey(pts, bar, off),
        finalState: {
          ...state,
          points: pts,
          bar,
          borneOff: off,
          lockedHomePoints: locked,
          remainingDice: [...diceLeft],
        },
      });
    }
  }

  dfs(
    clonePoints(state.points),
    { ...state.bar },
    { ...state.borneOff },
    [...state.lockedHomePoints],
    state.remainingDice,
    []
  );

  if (terminals.length === 0) return [];

  const maxDepth = Math.max(...terminals.map((t) => t.depth));
  let valid = terminals.filter((t) => t.depth === maxDepth);

  if (maxDepth === 1 && uniqueStartDice.length === 2) {
    const highestDie = Math.max(...valid.map((t) => t.firstDie));
    valid = valid.filter((t) => t.firstDie === highestDie);
  }

  const deduped = new Map<string, LegalTurnSequence>();
  for (const item of valid) {
    if (!deduped.has(item.boardSig)) {
      deduped.set(item.boardSig, {
        moves: item.moves,
        finalState: item.finalState,
      });
    }
  }

  return Array.from(deduped.values());
}

/**
 * Classifies every rolled die slot as "available", "used", or "blocked" (red),
 * accurately reflecting full blocks, partial blocks, doubles, higher-die locks, and home-hit locks.
 */
export function getDiceSlots(state: GameState): DieSlot[] {
  if (!state.dice) return [];

  const [d1, d2] = state.dice;
  const isDoubles = d1 === d2;

  // Auto-passed blocked roll: dice are preserved on the felt in waiting_for_roll phase
  if (state.phase === "waiting_for_roll") {
    return isDoubles
      ? [
          { value: d1, status: "blocked" },
          { value: d1, status: "blocked" },
          { value: d1, status: "blocked" },
          { value: d1, status: "blocked" },
        ]
      : [
          { value: d1, status: "blocked" },
          { value: d2, status: "blocked" },
        ];
  }

  if (state.phase === "game_over") {
    return isDoubles
      ? [
          { value: d1, status: "used" },
          { value: d1, status: "used" },
          { value: d1, status: "used" },
          { value: d1, status: "used" },
        ]
      : [
          { value: d1, status: "used" },
          { value: d2, status: "used" },
        ];
  }

  // Moving phase: determine max playable count per die value across all legal continuations
  const turns = getAllLegalTurns(state);
  const maxUsable = new Map<DieValue, number>();

  for (const turn of turns) {
    const countsInTurn = new Map<DieValue, number>();
    for (const mv of turn.moves) {
      countsInTurn.set(mv.die, (countsInTurn.get(mv.die) ?? 0) + 1);
    }
    for (const [dieVal, count] of countsInTurn.entries()) {
      const prev = maxUsable.get(dieVal) ?? 0;
      if (count > prev) maxUsable.set(dieVal, count);
    }
  }

  if (isDoubles) {
    const remCount = state.remainingDice.length;
    const usableCount = Math.min(remCount, maxUsable.get(d1) ?? 0);
    const blockedCount = remCount - usableCount;
    const usedCount = 4 - remCount;

    const slots: DieSlot[] = [];
    for (let i = 0; i < usableCount; i++) slots.push({ value: d1, status: "available" });
    for (let i = 0; i < blockedCount; i++) slots.push({ value: d1, status: "blocked" });
    for (let i = 0; i < usedCount; i++) slots.push({ value: d1, status: "used" });
    return slots;
  }

  const remainingCopy = [...state.remainingDice];
  return [d1, d2].map((val) => {
    const remIdx = remainingCopy.indexOf(val);
    if (remIdx === -1) {
      return { value: val, status: "used" };
    }
    remainingCopy.splice(remIdx, 1);

    const usable = maxUsable.get(val) ?? 0;
    if (usable > 0) {
      maxUsable.set(val, usable - 1);
      return { value: val, status: "available" };
    }
    return { value: val, status: "blocked" };
  });
}

export function applyMove(state: GameState, move: Move): GameState {
  if (state.phase !== "moving") {
    throw new Error(`Cannot apply move during phase "${state.phase}"`);
  }

  const legal = getLegalMoves(state);
  const matched = legal.find(
    (m) => m.from === move.from && m.to === move.to && m.die === move.die
  );
  if (!matched) {
    throw new Error(`Illegal move: ${move.from} -> ${move.to} (die ${move.die})`);
  }

  const snapshot = createSnapshot(state);
  const { points, bar, borneOff, lockedHomePoints } = applyMoveToBoard(
    state.points,
    state.bar,
    state.borneOff,
    state.lockedHomePoints,
    state.forbidHomeHitAndRun,
    state.currentTurn,
    matched
  );

  const dieIndex = state.remainingDice.indexOf(matched.die);
  const remainingDice = [
    ...state.remainingDice.slice(0, dieIndex),
    ...state.remainingDice.slice(dieIndex + 1),
  ];

  if (borneOff[state.currentTurn] === CHECKERS_PER_PLAYER) {
    const winType = evaluateWinType(points, bar, borneOff, state.currentTurn);
    return {
      ...state,
      points,
      bar,
      borneOff,
      lockedHomePoints,
      remainingDice: [],
      turnHistory: [...state.turnHistory, snapshot],
      turnMoves: [...state.turnMoves, matched],
      phase: "game_over",
      winner: state.currentTurn,
      winType,
    };
  }

  return {
    ...state,
    points,
    bar,
    borneOff,
    lockedHomePoints,
    remainingDice,
    turnHistory: [...state.turnHistory, snapshot],
    turnMoves: [...state.turnMoves, matched],
  };
}

export function undoLastMove(state: GameState): GameState {
  if (state.phase !== "moving" || state.turnHistory.length === 0) {
    return state;
  }

  const lastSnapshot = state.turnHistory[state.turnHistory.length - 1];
  if (!lastSnapshot) return state;

  return {
    ...state,
    points: clonePoints(lastSnapshot.points),
    bar: { ...lastSnapshot.bar },
    borneOff: { ...lastSnapshot.borneOff },
    remainingDice: [...lastSnapshot.remainingDice],
    lockedHomePoints: [...lastSnapshot.lockedHomePoints],
    turnHistory: state.turnHistory.slice(0, -1),
    turnMoves: state.turnMoves.slice(0, -1),
  };
}

export function canConfirmTurn(state: GameState): boolean {
  if (state.phase !== "moving") return false;
  return getLegalMoves(state).length === 0;
}

export function confirmTurn(state: GameState): GameState {
  if (!canConfirmTurn(state)) {
    throw new Error("Cannot confirm turn while legal moves remain");
  }

  return {
    ...state,
    currentTurn: getOpponent(state.currentTurn),
    phase: "waiting_for_roll",
    dice: null,
    remainingDice: [],
    lockedHomePoints: [],
    turnHistory: [],
    turnMoves: [],
    turnNumber: state.turnNumber + 1,
  };
}

export function calculatePipCount(state: GameState, player: PlayerColor): number {
  let pips = state.bar[player] * 25;

  for (let i = 0; i < BOARD_SIZE; i++) {
    const pt = getPoint(state.points, i);
    if (!pt || pt.owner !== player) continue;
    const distance = player === "ivory" ? i + 1 : BOARD_SIZE - i;
    pips += distance * pt.count;
  }

  return pips;
}