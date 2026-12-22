import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  getDiceSlots,
  type GameState,
  type Move,
  type MoveSource,
  type MoveTarget,
  type PlayerColor,
} from "@backgammon/shared";
import {
  getPlayableSources,
  getTargetOptionsFromSource,
} from "../../utils/movePaths";
import { BearOffTray } from "./BearOffTray";
import { BoardBar } from "./BoardBar";
import { BoardQuadrant } from "./BoardQuadrant";
import { Checker } from "./Checker";
import { DiceSet } from "./DiceSet";

export interface ExternalMoveAnimation {
  id: number;
  move: Move;
  owner: PlayerColor;
}

interface BackgammonBoardProps {
  state: GameState;
  perspective?: PlayerColor | undefined;
  showPointNumbers?: boolean | undefined;
  isInteractive?: boolean | undefined;
  rollId: number;
  diceOwner: PlayerColor;
  bannerMessage?: string | null | undefined;
  externalMove?: ExternalMoveAnimation | null | undefined;
  onExternalMoveComplete?: ((id: number) => void) | undefined;
  onExecuteMovePath: (path: readonly Move[]) => void;
  onRollFromFelt?: (() => void) | undefined;
}

interface ActiveDrag {
  source: MoveSource;
  owner: PlayerColor;
  x: number;
  y: number;
  size: number;
}

interface ActiveFlight {
  id: number;
  source: MoveSource;
  target: MoveTarget;
  owner: PlayerColor;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  size: number;
  startScale: number;
  endScale: number;
  peakLiftPx: number;
  durationSec: number;
  isBearOff: boolean;
  externalId: number | null;
  humanPath: readonly Move[] | null;
}

function getQuadrantLayout(perspective: PlayerColor) {
  if (perspective === "ivory") {
    return {
      topLeft: [12, 13, 14, 15, 16, 17],
      topRight: [18, 19, 20, 21, 22, 23],
      bottomLeft: [11, 10, 9, 8, 7, 6],
      bottomRight: [5, 4, 3, 2, 1, 0],
    };
  }

  return {
    topLeft: [11, 10, 9, 8, 7, 6],
    topRight: [5, 4, 3, 2, 1, 0],
    bottomLeft: [12, 13, 14, 15, 16, 17],
    bottomRight: [18, 19, 20, 21, 22, 23],
  };
}

function parseDropTarget(raw: string | undefined): MoveTarget | null {
  if (!raw) return null;
  if (raw === "off") return "off";
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 && num <= 23 ? num : null;
}

function clamp(min: number, value: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function BackgammonBoard({
  state,
  perspective = "ivory",
  showPointNumbers = true,
  isInteractive = true,
  rollId,
  diceOwner,
  bannerMessage = null,
  externalMove = null,
  onExternalMoveComplete,
  onExecuteMovePath,
  onRollFromFelt,
}: BackgammonBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const flightCounterRef = useRef(0);
  const completedFlightIdRef = useRef(0);
  const flightFallbackTimerRef = useRef<number | null>(null);
  const justDraggedRef = useRef(false);

  const stateRef = useRef(state);
  stateRef.current = state;

  const onExternalMoveCompleteRef = useRef(onExternalMoveComplete);
  onExternalMoveCompleteRef.current = onExternalMoveComplete;

  const onExecuteMovePathRef = useRef(onExecuteMovePath);
  onExecuteMovePathRef.current = onExecuteMovePath;

  const [selectedSource, setSelectedSource] = useState<MoveSource | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<MoveTarget | null>(null);
  const [activeFlight, setActiveFlight] = useState<ActiveFlight | null>(null);

  const layout = useMemo(() => getQuadrantLayout(perspective), [perspective]);

  const playableSources = useMemo(() => {
    if (!isInteractive) return new Set<MoveSource>();
    return getPlayableSources(state);
  }, [isInteractive, state]);

  const effectiveSelected: MoveSource | null = useMemo(() => {
    if (!isInteractive || state.phase !== "moving") return null;
    if (selectedSource !== null && playableSources.has(selectedSource)) {
      return selectedSource;
    }
    if (playableSources.size === 1 && playableSources.has("bar")) {
      return "bar";
    }
    return null;
  }, [isInteractive, state.phase, selectedSource, playableSources]);

  const targetOptions = useMemo(() => {
    if (!isInteractive || effectiveSelected === null) return new Map();
    return getTargetOptionsFromSource(state, effectiveSelected);
  }, [isInteractive, state, effectiveSelected]);

  useEffect(() => {
    setSelectedSource(null);
  }, [state.currentTurn, state.phase, state.turnNumber, isInteractive]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedSource(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (flightFallbackTimerRef.current !== null) {
        window.clearTimeout(flightFallbackTimerRef.current);
      }
    };
  }, []);

  /**
   * Computes pixel-exact start and destination checker slots (accounting for stack depth,
   * compressed 6+ stacks, hits, bar re-entry, and bearing-off rack height) so landing has zero snap.
   */
  const measureFlightRects = useCallback(
    (source: MoveSource, target: MoveTarget, owner: PlayerColor) => {
      const boardEl = boardRef.current;
      const srcEl = boardEl?.querySelector<HTMLElement>(
        `[data-source-anchor="${String(source)}"]`
      );
      const dstEl = boardEl?.querySelector<HTMLElement>(
        `[data-drop-target="${String(target)}"]`
      );
      if (!srcEl || !dstEl) return null;

      const srcRect = srcEl.getBoundingClientRect();
      const dstRect = dstEl.getBoundingClientRect();
      const srcSize = Math.max(24, srcRect.width);

      // Match the exact rendered checker size on the destination point (78% of point width)
      const targetSize =
        target === "off" ? srcSize : Math.max(24, dstRect.width * 0.78);

      const fromX = srcRect.left + (srcRect.width - targetSize) / 2;
      const fromY = srcRect.top + (srcRect.height - targetSize) / 2;
      const toX = dstRect.left + (dstRect.width - targetSize) / 2;

      let toY: number;

      if (target === "off") {
        toY = dstRect.top + (dstRect.height - targetSize) / 2;
      } else {
        const isDstTop =
          layout.topLeft.includes(target) || layout.topRight.includes(target);

        const existingPt = stateRef.current.points[target] ?? null;
        const sameOwnerCount =
          existingPt && existingPt.owner === owner ? existingPt.count : 0;
        const newCount = sameOwnerCount + 1;
        const slotIdx = sameOwnerCount;

        if (newCount <= 5) {
          // Matches BoardQuadrant's `py-[2px] gap-[1px]` uncompressed stack
          toY = isDstTop
            ? dstRect.top + 2 + slotIdx * (targetSize + 1)
            : dstRect.bottom - 2 - (slotIdx + 1) * targetSize - slotIdx;
        } else {
          // Matches BoardQuadrant's compressed front-most checker at `77%`
          toY = isDstTop
            ? dstRect.top + dstRect.height * 0.77
            : dstRect.bottom - dstRect.height * 0.77 - targetSize;
        }
      }

      const distance = Math.hypot(toX - fromX, toY - fromY);

      return {
        fromX,
        fromY,
        toX,
        toY,
        size: targetSize,
        startScale: clamp(0.82, srcSize / targetSize, 1.15),
        endScale: target === "off" ? 0.68 : 1,
        peakLiftPx: clamp(10, distance * 0.065, 28),
        distance,
      };
    },
    [layout]
  );

  // Atomically swaps the flying overlay for the real checker in one React render pass
  const finishFlight = useCallback((flight: ActiveFlight) => {
    if (completedFlightIdRef.current === flight.id) return;
    completedFlightIdRef.current = flight.id;

    if (flightFallbackTimerRef.current !== null) {
      window.clearTimeout(flightFallbackTimerRef.current);
      flightFallbackTimerRef.current = null;
    }

    setActiveFlight(null);

    if (flight.externalId !== null) {
      onExternalMoveCompleteRef.current?.(flight.externalId);
    } else if (flight.humanPath !== null) {
      onExecuteMovePathRef.current(flight.humanPath);
    }
  }, []);

  // Animate opponent (Bot or Online) moves smoothly across the board
  useEffect(() => {
    if (!externalMove) return;

    const measured = measureFlightRects(
      externalMove.move.from,
      externalMove.move.to,
      externalMove.owner
    );
    if (!measured) {
      onExternalMoveCompleteRef.current?.(externalMove.id);
      return;
    }

    // Distance-adaptive duration: nimble on short hops, graceful on cross-board runs
    const durationMs = clamp(340, Math.round(310 + measured.distance * 0.36), 540);
    flightCounterRef.current += 1;

    const flight: ActiveFlight = {
      id: flightCounterRef.current,
      source: externalMove.move.from,
      target: externalMove.move.to,
      owner: externalMove.owner,
      fromX: measured.fromX,
      fromY: measured.fromY,
      toX: measured.toX,
      toY: measured.toY,
      size: measured.size,
      startScale: measured.startScale,
      endScale: measured.endScale,
      peakLiftPx: measured.peakLiftPx,
      durationSec: durationMs / 1000,
      isBearOff: externalMove.move.to === "off",
      externalId: externalMove.id,
      humanPath: null,
    };

    setActiveFlight(flight);

    if (flightFallbackTimerRef.current !== null) {
      window.clearTimeout(flightFallbackTimerRef.current);
    }
    // Background-tab fallback in case rAF is throttled
    flightFallbackTimerRef.current = window.setTimeout(() => {
      finishFlight(flight);
    }, durationMs + 140);

    return () => {
      if (flightFallbackTimerRef.current !== null) {
        window.clearTimeout(flightFallbackTimerRef.current);
        flightFallbackTimerRef.current = null;
      }
      setActiveFlight(null);
    };
  }, [externalMove, finishFlight, measureFlightRects]);

  // Human click-to-move smooth flight
  const commitMoveWithFlight = useCallback(
    (source: MoveSource, target: MoveTarget, path: readonly Move[]) => {
      setSelectedSource(null);
      const measured = measureFlightRects(source, target, state.currentTurn);

      if (!measured) {
        onExecuteMovePath(path);
        return;
      }

      const durationMs = clamp(210, Math.round(185 + measured.distance * 0.22), 340);
      flightCounterRef.current += 1;

      const flight: ActiveFlight = {
        id: flightCounterRef.current,
        source,
        target,
        owner: state.currentTurn,
        fromX: measured.fromX,
        fromY: measured.fromY,
        toX: measured.toX,
        toY: measured.toY,
        size: measured.size,
        startScale: measured.startScale,
        endScale: measured.endScale,
        peakLiftPx: Math.min(measured.peakLiftPx, 18),
        durationSec: durationMs / 1000,
        isBearOff: target === "off",
        externalId: null,
        humanPath: path,
      };

      setActiveFlight(flight);

      if (flightFallbackTimerRef.current !== null) {
        window.clearTimeout(flightFallbackTimerRef.current);
      }
      flightFallbackTimerRef.current = window.setTimeout(() => {
        finishFlight(flight);
      }, durationMs + 140);
    },
    [finishFlight, measureFlightRects, onExecuteMovePath, state.currentTurn]
  );

  // Unified pointer drag (mouse + touch)
  const handleCheckerPointerDown = useCallback(
    (
      source: MoveSource,
      owner: PlayerColor,
      event: ReactPointerEvent<HTMLDivElement>
    ) => {
      if (!isInteractive || activeFlight !== null) return;
      if (event.button !== 0 && event.pointerType === "mouse") return;
      event.preventDefault();

      const startX = event.clientX;
      const startY = event.clientY;
      const rect = event.currentTarget.getBoundingClientRect();
      const size = Math.max(28, rect.width);

      let dragging = false;
      let latestTarget: MoveTarget | null = null;
      const optionsForSource = getTargetOptionsFromSource(state, source);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        if (!dragging && Math.hypot(dx, dy) > 6) {
          dragging = true;
          justDraggedRef.current = true;
          setSelectedSource(source);
        }

        if (!dragging) return;

        setActiveDrag({
          source,
          owner,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
          size,
        });

        const underPointer = document.elementsFromPoint(
          moveEvent.clientX,
          moveEvent.clientY
        );
        let found: MoveTarget | null = null;
        for (const el of underPointer) {
          if (el instanceof HTMLElement && el.dataset.dropTarget !== undefined) {
            const parsed = parseDropTarget(el.dataset.dropTarget);
            if (parsed !== null && optionsForSource.has(parsed)) {
              found = parsed;
              break;
            }
          }
        }
        latestTarget = found;
        setHoveredTarget(found);
      };

      const handlePointerUp = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);

        if (dragging) {
          setActiveDrag(null);
          setHoveredTarget(null);

          if (latestTarget !== null) {
            const chosen = optionsForSource.get(latestTarget);
            if (chosen) {
              setSelectedSource(null);
              onExecuteMovePath(chosen.path);
            }
          }

          window.setTimeout(() => {
            justDraggedRef.current = false;
          }, 50);
        }
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    },
    [activeFlight, isInteractive, onExecuteMovePath, state]
  );

  const handlePointClick = useCallback(
    (pointIndex: number) => {
      if (!isInteractive || justDraggedRef.current || activeFlight !== null) return;
      if (state.phase !== "moving") return;

      if (effectiveSelected !== null) {
        const option = targetOptions.get(pointIndex);
        if (option) {
          commitMoveWithFlight(effectiveSelected, pointIndex, option.path);
          return;
        }
      }

      if (effectiveSelected === pointIndex) {
        setSelectedSource(null);
        return;
      }

      if (playableSources.has(pointIndex)) {
        setSelectedSource(pointIndex);
        return;
      }

      setSelectedSource(null);
    },
    [
      activeFlight,
      commitMoveWithFlight,
      effectiveSelected,
      isInteractive,
      playableSources,
      state.phase,
      targetOptions,
    ]
  );

  const handleBarClick = useCallback(() => {
    if (!isInteractive || justDraggedRef.current || activeFlight !== null) return;
    if (!playableSources.has("bar")) return;
    setSelectedSource((prev) => (prev === "bar" ? null : "bar"));
  }, [activeFlight, isInteractive, playableSources]);

  const handleBearOffClick = useCallback(() => {
    if (!isInteractive || justDraggedRef.current || activeFlight !== null) return;
    if (effectiveSelected === null) return;
    const option = targetOptions.get("off");
    if (option) {
      commitMoveWithFlight(effectiveSelected, "off", option.path);
    }
  }, [activeFlight, commitMoveWithFlight, effectiveSelected, isInteractive, targetOptions]);

  const hiddenFromSource: MoveSource | null =
    activeDrag?.source ?? activeFlight?.source ?? null;

  const incomingTarget: MoveTarget | null = externalMove ? externalMove.move.to : null;
  const incomingIsHit = externalMove?.move.isHit ?? false;
  const diceSlots = useMemo(() => getDiceSlots(state), [state]);
  const diceOnRightHalf = diceOwner === perspective;

  return (
    <div
      ref={boardRef}
      role="region"
      aria-label="Backgammon Board"
      className="surface-walnut isolate relative flex aspect-[1.44/1] w-full flex-col rounded-xl border border-walnut-700/75 p-1.5 shadow-(--shadow-cabinet) sm:rounded-2xl sm:p-2.5 md:rounded-3xl md:p-3"
    >
      {/* Gold inlay frame */}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-gold-500/35 bg-walnut-950 p-[2px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.9)] sm:rounded-xl md:rounded-2xl">
        <div className="grid h-full w-full grid-cols-[6fr_0.85fr_6fr_1fr]">
          {/* Shared SVG point gradients */}
          <svg
            width="0"
            height="0"
            aria-hidden="true"
            className="pointer-events-none absolute"
          >
            <defs>
              <linearGradient id="point-dark-top" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#120d0a" />
                <stop offset="55%" stopColor="#261b14" />
                <stop offset="100%" stopColor="#35251b" />
              </linearGradient>
              <linearGradient id="point-dark-bottom" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#120d0a" />
                <stop offset="55%" stopColor="#261b14" />
                <stop offset="100%" stopColor="#35251b" />
              </linearGradient>
              <linearGradient id="point-light-top" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d8c6a5" />
                <stop offset="58%" stopColor="#b9a078" />
                <stop offset="100%" stopColor="#8d7450" />
              </linearGradient>
              <linearGradient id="point-light-bottom" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#d8c6a5" />
                <stop offset="58%" stopColor="#b9a078" />
                <stop offset="100%" stopColor="#8d7450" />
              </linearGradient>
            </defs>
          </svg>

          {/* Left Emerald Playing Field */}
          <div className="surface-felt relative flex h-full w-full flex-col justify-between shadow-(--shadow-felt-well)">
            <div className="h-[46.5%] w-full">
              <BoardQuadrant
                pointIndices={layout.topLeft}
                points={state.points}
                edge="top"
                perspective={perspective}
                showPointNumbers={showPointNumbers}
                playableSources={playableSources}
                selectedSource={effectiveSelected}
                targetOptions={targetOptions}
                hoveredTarget={hoveredTarget}
                hiddenFromSource={hiddenFromSource}
                incomingTarget={incomingTarget}
                incomingIsHit={incomingIsHit}
                onPointClick={handlePointClick}
                onCheckerPointerDown={handleCheckerPointerDown}
              />
            </div>

            {diceSlots.length > 0 && !diceOnRightHalf && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2">
                  <DiceSet slots={diceSlots} owner={diceOwner} rollId={rollId} />
                </div>
              )}

            <div className="h-[46.5%] w-full">
              <BoardQuadrant
                pointIndices={layout.bottomLeft}
                points={state.points}
                edge="bottom"
                perspective={perspective}
                showPointNumbers={showPointNumbers}
                playableSources={playableSources}
                selectedSource={effectiveSelected}
                targetOptions={targetOptions}
                hoveredTarget={hoveredTarget}
                hiddenFromSource={hiddenFromSource}
                incomingTarget={incomingTarget}
                incomingIsHit={incomingIsHit}
                onPointClick={handlePointClick}
                onCheckerPointerDown={handleCheckerPointerDown}
              />
            </div>
          </div>

          {/* Center Bar */}
          <BoardBar
            bar={state.bar}
            perspective={perspective}
            currentTurn={state.currentTurn}
            isBarPlayable={playableSources.has("bar")}
            isBarSelected={effectiveSelected === "bar"}
            hideActiveBarTop={hiddenFromSource === "bar"}
            onBarClick={handleBarClick}
            onBarPointerDown={handleCheckerPointerDown}
          />

          {/* Right Emerald Playing Field */}
          <div className="surface-felt relative flex h-full w-full flex-col justify-between shadow-(--shadow-felt-well)">
            <div className="h-[46.5%] w-full">
              <BoardQuadrant
                pointIndices={layout.topRight}
                points={state.points}
                edge="top"
                perspective={perspective}
                showPointNumbers={showPointNumbers}
                playableSources={playableSources}
                selectedSource={effectiveSelected}
                targetOptions={targetOptions}
                hoveredTarget={hoveredTarget}
                hiddenFromSource={hiddenFromSource}
                incomingTarget={incomingTarget}
                incomingIsHit={incomingIsHit}
                onPointClick={handlePointClick}
                onCheckerPointerDown={handleCheckerPointerDown}
              />
            </div>

            {diceSlots.length > 0 && diceOnRightHalf && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2">
                <DiceSet slots={diceSlots} owner={diceOwner} rollId={rollId} />
              </div>
            )}

            {isInteractive &&
              state.phase === "waiting_for_roll" &&
              !(diceSlots.length > 0 && diceOnRightHalf) &&
              onRollFromFelt && (
                <div className="absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center">
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={onRollFromFelt}
                    className="cursor-pointer rounded-full border border-gold-400/60 bg-obsidian-950/75 px-4 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-gold-300 uppercase shadow-[0_6px_20px_rgba(0,0,0,0.65)] backdrop-blur-md transition-colors hover:bg-gold-500/20 sm:px-5 sm:py-2 sm:text-xs"
                  >
                    Tap to Roll · {state.currentTurn}
                  </motion.button>
                </div>
              )}

            <div className="h-[46.5%] w-full">
              <BoardQuadrant
                pointIndices={layout.bottomRight}
                points={state.points}
                edge="bottom"
                perspective={perspective}
                showPointNumbers={showPointNumbers}
                playableSources={playableSources}
                selectedSource={effectiveSelected}
                targetOptions={targetOptions}
                hoveredTarget={hoveredTarget}
                hiddenFromSource={hiddenFromSource}
                incomingTarget={incomingTarget}
                incomingIsHit={incomingIsHit}
                onPointClick={handlePointClick}
                onCheckerPointerDown={handleCheckerPointerDown}
              />
            </div>
          </div>

          {/* Bearing-Off Rack */}
          <BearOffTray
            borneOff={state.borneOff}
            perspective={perspective}
            currentTurn={state.currentTurn}
            canBearOffNow={targetOptions.has("off")}
            isHovered={hoveredTarget === "off" || incomingTarget === "off"}
            onBearOffClick={handleBearOffClick}
          />
        </div>

        {/* Transient Felt Notification */}
        <AnimatePresence>
          {bannerMessage && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex justify-center px-3"
            >
              <div className="rounded-full border border-gold-500/45 bg-obsidian-950/90 px-4 py-1.5 text-xs font-medium text-gold-200 shadow-lg backdrop-blur-md">
                {bannerMessage}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Lifted Dragging Checker Overlay */}
      {activeDrag && (
        <div
          aria-hidden="true"
          style={{
            width: activeDrag.size,
            height: activeDrag.size,
            transform: `translate3d(${activeDrag.x - activeDrag.size / 2}px, ${
              activeDrag.y - activeDrag.size / 2
            }px, 0) scale(1.12)`,
          }}
          className="pointer-events-none fixed top-0 left-0 z-50 will-change-transform"
        >
          <Checker owner={activeDrag.owner} isElevated />
        </div>
      )}

      {/* Smooth 3D-Arc Flying Checker Overlay (Zero-Snap Atomic Swap) */}
      {activeFlight && (
        <motion.div
          key={activeFlight.id}
          aria-hidden="true"
          initial={{
            x: activeFlight.fromX,
            y: activeFlight.fromY,
          }}
          animate={{
            x: activeFlight.toX,
            y: activeFlight.toY,
          }}
          transition={{
            duration: activeFlight.durationSec,
            ease: [0.22, 1, 0.36, 1],
          }}
          onAnimationComplete={() => finishFlight(activeFlight)}
          style={{
            width: activeFlight.size,
            height: activeFlight.size,
          }}
          className="pointer-events-none fixed top-0 left-0 z-50 will-change-transform"
        >
          {/* Inner lift arc: gently rises off the felt mid-flight and settles cleanly */}
          <motion.div
            initial={{
              y: 0,
              scale: activeFlight.startScale,
              opacity: 1,
            }}
            animate={{
              y: [0, -activeFlight.peakLiftPx, -activeFlight.peakLiftPx * 0.35, 0],
              scale: [
                activeFlight.startScale,
                1.14,
                1.05,
                activeFlight.endScale,
              ],
              opacity: activeFlight.isBearOff ? [1, 1, 0.92, 0.72] : 1,
            }}
            transition={{
              duration: activeFlight.durationSec,
              times: [0, 0.38, 0.76, 1],
              ease: "easeInOut",
            }}
            className="h-full w-full will-change-transform"
          >
            <Checker owner={activeFlight.owner} isElevated />
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}