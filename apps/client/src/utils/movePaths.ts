import {
  applyMove,
  getLegalMoves,
  type GameState,
  type Move,
  type MoveSource,
  type MoveTarget,
} from "@backgammon/shared";

export interface TargetOption {
  target: MoveTarget;
  path: Move[];
  totalPips: number;
  hasHit: boolean;
}

export function getPlayableSources(state: GameState): Set<MoveSource> {
  const sources = new Set<MoveSource>();
  if (state.phase !== "moving") return sources;
  for (const move of getLegalMoves(state)) {
    sources.add(move.from);
  }
  return sources;
}

export function getTargetOptionsFromSource(
  state: GameState,
  source: MoveSource
): Map<MoveTarget, TargetOption> {
  const options = new Map<MoveTarget, TargetOption>();
  if (state.phase !== "moving") return options;

  function explore(
    currentState: GameState,
    currentSource: MoveSource,
    pathSoFar: Move[],
    pipsSoFar: number,
    hitSoFar: boolean
  ) {
    const legal = getLegalMoves(currentState);
    const matching = legal.filter((m) => m.from === currentSource);

    for (const move of matching) {
      const nextPath = [...pathSoFar, move];
      const nextPips = pipsSoFar + move.die;
      const nextHit = hitSoFar || move.isHit;

      const existing = options.get(move.to);
      if (
        !existing ||
        nextPath.length < existing.path.length ||
        (nextPath.length === existing.path.length && nextHit && !existing.hasHit)
      ) {
        options.set(move.to, {
          target: move.to,
          path: nextPath,
          totalPips: nextPips,
          hasHit: nextHit,
        });
      }

      // Allow smooth chaining across remaining dice (including doubles)
      if (move.to !== "off") {
        const nextState = applyMove(currentState, move);
        if (nextState.phase === "moving" && nextState.remainingDice.length > 0) {
          explore(nextState, move.to, nextPath, nextPips, nextHit);
        }
      }
    }
  }

  explore(state, source, [], 0, false);
  return options;
}

export function applyMovePath(state: GameState, path: readonly Move[]): GameState {
  let next = state;
  for (const move of path) {
    next = applyMove(next, move);
  }
  return next;
}