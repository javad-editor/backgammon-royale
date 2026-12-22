import { CHECKERS_PER_PLAYER, type PlayerColor } from "@backgammon/shared";

interface BearOffTrayProps {
  borneOff: Record<PlayerColor, number>;
  perspective: PlayerColor;
  currentTurn: PlayerColor;
  canBearOffNow: boolean;
  isHovered: boolean;
  onBearOffClick: () => void;
}

function TraySlot({
  owner,
  count,
  align,
  isActiveOwner,
  isTarget,
  isHovered,
  onClick,
}: {
  owner: PlayerColor;
  count: number;
  align: "top" | "bottom";
  isActiveOwner: boolean;
  isTarget: boolean;
  isHovered: boolean;
  onClick?: (() => void) | undefined;
}) {
  const isIvory = owner === "ivory";

  return (
    <div
      data-drop-target={isActiveOwner ? "off" : undefined}
      onClick={isTarget ? onClick : undefined}
      aria-label={`${owner} borne off: ${count} of ${CHECKERS_PER_PLAYER}`}
      className={`relative flex min-h-0 flex-1 flex-col rounded-[6px] border p-[8%] shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)] transition-all ${
        isTarget
          ? isHovered
            ? "cursor-pointer border-gold-300 bg-gold-500/22 ring-2 ring-gold-300 shadow-[0_0_24px_rgba(240,215,158,0.65)]"
            : "cursor-pointer border-gold-400/85 bg-[#123124] ring-1 ring-gold-400/70 shadow-[0_0_16px_rgba(207,165,83,0.45)]"
          : "border-black/75 bg-[#091812]"
      }`}
    >
      {align === "top" && (
        <span className="mb-1 text-center font-mono text-[clamp(0.5rem,0.95vw,0.68rem)] font-medium leading-none text-gold-300/80">
          {count}
        </span>
      )}

      {/* 15-slot edge-on checker rack */}
      <div
        className={`grid min-h-0 flex-1 grid-rows-[repeat(15,minmax(0,1fr))] gap-[1.5px] ${
          align === "bottom" ? "rotate-180" : ""
        }`}
      >
        {Array.from({ length: CHECKERS_PER_PLAYER }).map((_, slotIdx) => {
          const filled = slotIdx < count;
          if (!filled) {
            return <div key={slotIdx} />;
          }

          return (
            <div
              key={slotIdx}
              className={`h-full w-full rounded-[2px] ${
                isIvory
                  ? "border border-[#918268]/60 bg-gradient-to-r from-[#bfb49d] via-[#f6f1e6] to-[#b5a990] shadow-[0_1px_1px_rgba(0,0,0,0.65)]"
                  : "border border-gold-500/35 bg-gradient-to-r from-[#0d100e] via-[#343c38] to-[#0a0c0b] shadow-[0_1px_1px_rgba(0,0,0,0.8)]"
              }`}
            />
          );
        })}
      </div>

      {isTarget && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
          <span className="rounded bg-gold-500/90 px-1 py-0.5 font-mono text-[8px] font-bold tracking-wider text-obsidian-950 uppercase shadow">
            OFF
          </span>
        </div>
      )}

      {align === "bottom" && (
        <span className="mt-1 text-center font-mono text-[clamp(0.5rem,0.95vw,0.68rem)] font-medium leading-none text-gold-300/80">
          {count}
        </span>
      )}
    </div>
  );
}

export function BearOffTray({
  borneOff,
  perspective,
  currentTurn,
  canBearOffNow,
  isHovered,
  onBearOffClick,
}: BearOffTrayProps) {
  const topOwner: PlayerColor = perspective === "ivory" ? "obsidian" : "ivory";
  const bottomOwner: PlayerColor = perspective;

  return (
    <div className="surface-walnut flex h-full w-full flex-col gap-[6%] border-l border-black/80 px-[10%] py-[12%] shadow-[inset_0_0_10px_rgba(0,0,0,0.65)]">
      <TraySlot
        isActiveOwner={topOwner === currentTurn}
        owner={topOwner}
        count={borneOff[topOwner]}
        align="top"
        isTarget={canBearOffNow && topOwner === currentTurn}
        isHovered={isHovered && topOwner === currentTurn}
        onClick={onBearOffClick}
      />
      <div className="mx-auto h-px w-[75%] bg-gradient-to-r from-transparent via-gold-500/35 to-transparent" />
      <TraySlot
        isActiveOwner={bottomOwner === currentTurn}
        owner={bottomOwner}
        count={borneOff[bottomOwner]}
        align="bottom"
        isTarget={canBearOffNow && bottomOwner === currentTurn}
        isHovered={isHovered && bottomOwner === currentTurn}
        onClick={onBearOffClick}
      />
    </div>
  );
}