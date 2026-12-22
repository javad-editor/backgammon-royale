import type { PointerEvent as ReactPointerEvent } from "react";
import type { MoveSource, PlayerColor } from "@backgammon/shared";
import { Checker } from "./Checker";

interface BoardBarProps {
  bar: Record<PlayerColor, number>;
  perspective: PlayerColor;
  currentTurn: PlayerColor;
  isBarPlayable: boolean;
  isBarSelected: boolean;
  hideActiveBarTop: boolean;
  onBarClick: () => void;
  onBarPointerDown: (
    source: MoveSource,
    owner: PlayerColor,
    event: ReactPointerEvent<HTMLDivElement>
  ) => void;
}

function BarSlot({
  owner,
  count,
  align,
  isActiveOwner,
  isPlayable,
  isSelected,
  onClick,
  onPointerDown,
}: {
  owner: PlayerColor;
  count: number;
  align: "top" | "bottom";
  isActiveOwner: boolean;
  isPlayable: boolean;
  isSelected: boolean;
  onClick?: (() => void) | undefined;
  onPointerDown?: ((e: ReactPointerEvent<HTMLDivElement>) => void) | undefined;
}) {
  if (count === 0) return <div className="flex-1" />;

  const visibleCount = Math.min(count, 4);
  const showBadge = count > 1;

  return (
    <div
      onClick={isPlayable ? onClick : undefined}
      aria-label={`${owner} bar: ${count}`}
      className={`relative flex flex-1 items-center ${
        align === "top"
          ? "flex-col justify-end pb-2"
          : "flex-col-reverse justify-end pt-2"
      } ${isPlayable ? "cursor-pointer" : ""}`}
    >
      {Array.from({ length: visibleCount }).map((_, idx) => {
        const isFront = idx === visibleCount - 1;
        return (
          <div
            key={idx}
            data-source-anchor={isFront && isActiveOwner ? "bar" : undefined}
            onPointerDown={isFront && isPlayable ? onPointerDown : undefined}
            className={`w-[80%] ${
              isFront && isPlayable ? "touch-none cursor-grab active:cursor-grabbing" : ""
            }`}
            style={{
              marginTop: idx > 0 && align === "top" ? "-38%" : undefined,
              marginBottom: idx > 0 && align === "bottom" ? "-38%" : undefined,
              zIndex: idx + 1,
            }}
          >
            <Checker
              owner={owner}
              badgeCount={isFront && showBadge ? count : undefined}
              isPlayable={isFront && isPlayable}
              isSelected={isFront && isSelected}
            />
          </div>
        );
      })}
    </div>
  );
}

export function BoardBar({
  bar,
  perspective,
  currentTurn,
  isBarPlayable,
  isBarSelected,
  hideActiveBarTop,
  onBarClick,
  onBarPointerDown,
}: BoardBarProps) {
  const topOwner: PlayerColor = perspective === "ivory" ? "obsidian" : "ivory";
  const bottomOwner: PlayerColor = perspective;

  const topCount =
    hideActiveBarTop && topOwner === currentTurn
      ? Math.max(0, bar[topOwner] - 1)
      : bar[topOwner];
  const bottomCount =
    hideActiveBarTop && bottomOwner === currentTurn
      ? Math.max(0, bar[bottomOwner] - 1)
      : bar[bottomOwner];

  return (
    <div className="surface-walnut-vertical relative flex h-full w-full flex-col justify-between border-x border-black/80 shadow-[inset_0_0_12px_rgba(0,0,0,0.7),0_0_14px_rgba(0,0,0,0.6)]">
      {/* Top Brushed-Brass Cabinet Hinge */}
      <div
        aria-hidden="true"
        className="surface-brass mx-auto mt-[6%] h-[3.8%] w-[62%] rounded-[2px] border border-black/50 shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
      />

      {/* Captured Checker Slots */}
      <div className="flex flex-1 flex-col items-stretch py-2">
        <BarSlot
          isActiveOwner={topOwner === currentTurn}
          owner={topOwner}
          count={topCount}
          align="top"
          isPlayable={isBarPlayable && topOwner === currentTurn}
          isSelected={isBarSelected && topOwner === currentTurn}
          onClick={onBarClick}
          onPointerDown={(e) => onBarPointerDown("bar", topOwner, e)}
        />
        <div className="mx-auto h-px w-[58%] bg-gradient-to-r from-transparent via-gold-500/35 to-transparent" />
        <BarSlot
          isActiveOwner={bottomOwner === currentTurn}
          owner={bottomOwner}
          count={bottomCount}
          align="bottom"
          isPlayable={isBarPlayable && bottomOwner === currentTurn}
          isSelected={isBarSelected && bottomOwner === currentTurn}
          onClick={onBarClick}
          onPointerDown={(e) => onBarPointerDown("bar", bottomOwner, e)}
        />
      </div>

      {/* Bottom Brushed-Brass Cabinet Hinge */}
      <div
        aria-hidden="true"
        className="surface-brass mx-auto mb-[6%] h-[3.8%] w-[62%] rounded-[2px] border border-black/50 shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
      />
    </div>
  );
}