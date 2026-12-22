import type { PointerEvent as ReactPointerEvent } from "react";
import type { MoveSource, MoveTarget, PlayerColor, PointState } from "@backgammon/shared";
import type { TargetOption } from "../../utils/movePaths";
import { Checker } from "./Checker";

interface BoardQuadrantProps {
  pointIndices: readonly number[];
  points: readonly (PointState | null)[];
  edge: "top" | "bottom";
  perspective: PlayerColor;
  showPointNumbers: boolean;
  playableSources: ReadonlySet<MoveSource>;
  selectedSource: MoveSource | null;
  targetOptions: ReadonlyMap<MoveTarget, TargetOption>;
  hoveredTarget: MoveTarget | null;
  hiddenFromSource: MoveSource | null;
  incomingTarget?: MoveTarget | null | undefined;
  incomingIsHit?: boolean | undefined;
  onPointClick: (pointIndex: number) => void;
  onCheckerPointerDown: (
    source: MoveSource,
    owner: PlayerColor,
    event: ReactPointerEvent<HTMLDivElement>
  ) => void;
}

const MAX_UNCOMPRESSED = 5;

function getDisplayNumber(pointIndex: number, perspective: PlayerColor): number {
  return perspective === "ivory" ? pointIndex + 1 : 24 - pointIndex;
}

export function BoardQuadrant({
  pointIndices,
  points,
  edge,
  perspective,
  showPointNumbers,
  playableSources,
  selectedSource,
  targetOptions,
  hoveredTarget,
  hiddenFromSource,
  incomingTarget = null,
  incomingIsHit = false,
  onPointClick,
  onCheckerPointerDown,
}: BoardQuadrantProps) {
  const isTop = edge === "top";

  return (
    <div className="grid h-full w-full grid-cols-6">
      {pointIndices.map((pointIndex) => {
        const pt = points[pointIndex] ?? null;
        const isDarkPoint = pointIndex % 2 === 0;
        const rawCount = pt?.count ?? 0;
        const count = hiddenFromSource === pointIndex ? Math.max(0, rawCount - 1) : rawCount;
        const isCompressed = count > MAX_UNCOMPRESSED;
        const displayNum = getDisplayNumber(pointIndex, perspective);

        const isPlayable = playableSources.has(pointIndex);
        const isSelected = selectedSource === pointIndex;
        const targetOption = targetOptions.get(pointIndex);
        const isValidTarget = targetOption !== undefined;
        const isHovered = hoveredTarget === pointIndex && isValidTarget;
        const isHitTarget = targetOption?.hasHit ?? false;
        const isIncoming = incomingTarget === pointIndex;

        const fillColor = isDarkPoint
          ? isTop
            ? "url(#point-dark-top)"
            : "url(#point-dark-bottom)"
          : isTop
            ? "url(#point-light-top)"
            : "url(#point-light-bottom)";

        const strokeColor = isIncoming
          ? incomingIsHit
            ? "rgba(245, 158, 11, 0.85)"
            : "rgba(240, 215, 158, 0.78)"
          : isValidTarget
            ? isHitTarget
              ? "rgba(245, 158, 11, 0.9)"
              : "rgba(240, 215, 158, 0.9)"
            : isDarkPoint
              ? "rgba(207, 165, 83, 0.22)"
              : "rgba(38, 24, 14, 0.38)";

        return (
          <div
            key={pointIndex}
            data-point-index={pointIndex}
            data-drop-target={String(pointIndex)}
            onClick={() => onPointClick(pointIndex)}
            aria-label={
              pt
                ? `Point ${displayNum}: ${pt.count} ${pt.owner}`
                : `Point ${displayNum}: empty`
            }
            className={`relative flex h-full w-full flex-col items-center transition-colors duration-200 ${
              isPlayable || isValidTarget ? "cursor-pointer" : ""
            } ${
              isIncoming
                ? incomingIsHit
                  ? "bg-amber-500/14"
                  : "bg-gold-400/10"
                : isHovered
                  ? isHitTarget
                    ? "bg-amber-500/18"
                    : "bg-gold-400/16"
                  : ""
            }`}
          >
            {/* Vector Point Triangle */}
            <svg
              viewBox="0 0 100 220"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {isTop ? (
                <polygon
                  points="4,0 96,0 50,214"
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isValidTarget || isIncoming ? "2.4" : "1.25"}
                />
              ) : (
                <polygon
                  points="4,220 96,220 50,6"
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isValidTarget || isIncoming ? "2.4" : "1.25"}
                />
              )}
            </svg>

            {/* Point coordinate */}
            {showPointNumbers && (
              <span
                className={`pointer-events-none absolute z-0 font-mono text-[clamp(0.45rem,0.9vw,0.625rem)] font-medium tracking-tight opacity-55 ${
                  isTop ? "bottom-0.5" : "top-0.5"
                } text-gold-200`}
              >
                {displayNum}
              </span>
            )}

            {/* Valid Destination Beacon */}
            {isValidTarget && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute z-20 flex items-center justify-center rounded-full border font-mono text-[clamp(0.5rem,1vw,0.68rem)] font-bold transition-transform ${
                  isTop ? "bottom-[8%]" : "top-[8%]"
                } ${isHovered ? "scale-125" : "scale-100"} ${
                  isHitTarget
                    ? "h-5 w-5 border-amber-300 bg-amber-500/90 text-obsidian-950 shadow-[0_0_16px_rgba(245,158,11,0.95)] sm:h-6 sm:w-6"
                    : "h-5 w-5 border-gold-200 bg-gold-500/85 text-obsidian-950 shadow-[0_0_14px_rgba(226,190,116,0.9)] sm:h-6 sm:w-6"
                }`}
              >
                {targetOption.totalPips}
              </div>
            )}

            {/* Checker Stack (front-most checker is ALWAYS stackIdx === count - 1) */}
            {pt && count > 0 && (
              <div
                className={`relative z-10 h-full w-[78%] ${
                  isCompressed
                    ? ""
                    : `flex gap-[1px] py-[2px] ${
                        isTop
                          ? "flex-col justify-start"
                          : "flex-col-reverse justify-start"
                      }`
                }`}
              >
                {isCompressed
                  ? Array.from({ length: count }).map((_, stackIdx) => {
                      const spanPercent = 76;
                      const step = spanPercent / (count - 1);
                      const isFront = stackIdx === count - 1;
                      const style = isTop
                        ? { top: `${1 + stackIdx * step}%`, zIndex: stackIdx + 1 }
                        : { bottom: `${1 + stackIdx * step}%`, zIndex: stackIdx + 1 };

                      return (
                        <div
                          key={stackIdx}
                          style={style}
                          data-source-anchor={isFront ? String(pointIndex) : undefined}
                          onPointerDown={
                            isFront && isPlayable
                              ? (e) => onCheckerPointerDown(pointIndex, pt.owner, e)
                              : undefined
                          }
                          className={`absolute left-0 right-0 ${
                            isFront && isPlayable
                              ? "touch-none cursor-grab active:cursor-grabbing"
                              : ""
                          }`}
                        >
                          <Checker
                            owner={pt.owner}
                            badgeCount={isFront ? count : undefined}
                            isPlayable={isFront && isPlayable}
                            isSelected={isFront && isSelected}
                          />
                        </div>
                      );
                    })
                  : Array.from({ length: count }).map((_, stackIdx) => {
                      const isFront = stackIdx === count - 1;
                      return (
                        <div
                          key={stackIdx}
                          data-source-anchor={isFront ? String(pointIndex) : undefined}
                          onPointerDown={
                            isFront && isPlayable
                              ? (e) => onCheckerPointerDown(pointIndex, pt.owner, e)
                              : undefined
                          }
                          className={
                            isFront && isPlayable
                              ? "touch-none cursor-grab active:cursor-grabbing"
                              : ""
                          }
                        >
                          <Checker
                            owner={pt.owner}
                            isPlayable={isFront && isPlayable}
                            isSelected={isFront && isSelected}
                          />
                        </div>
                      );
                    })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}