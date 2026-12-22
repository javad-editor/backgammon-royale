import type { PlayerColor } from "@backgammon/shared";

interface CheckerProps {
  owner: PlayerColor;
  badgeCount?: number | undefined;
  isPlayable?: boolean | undefined;
  isSelected?: boolean | undefined;
  isElevated?: boolean | undefined;
  className?: string | undefined;
}

export function Checker({
  owner,
  badgeCount,
  isPlayable = false,
  isSelected = false,
  isElevated = false,
  className = "",
}: CheckerProps) {
  const isIvory = owner === "ivory";

  const interactiveRing = isSelected
    ? "ring-2 ring-gold-300 shadow-[0_0_20px_rgba(240,215,158,0.85)] -translate-y-[3px] scale-[1.05]"
    : isElevated
      ? "ring-2 ring-gold-400/90 shadow-[0_18px_28px_rgba(0,0,0,0.75),0_0_22px_rgba(226,190,116,0.55)]"
      : isPlayable
        ? "ring-1 ring-gold-400/65 hover:ring-2 hover:ring-gold-300 hover:-translate-y-[2px]"
        : "";

  return (
    <div
      className={`relative aspect-square w-full select-none rounded-full transition-transform duration-150 ${
        isIvory
          ? "checker-ivory border border-[#9e8f75]/70"
          : "checker-obsidian border border-gold-500/40"
      } ${interactiveRing} ${className}`}
    >
      {/* Outer turned lathe groove */}
      <div
        className={`pointer-events-none absolute inset-[12%] rounded-full border ${
          isIvory
            ? "border-[#a6967a]/35 bg-gradient-to-tl from-white/35 via-transparent to-[#7e6f56]/15"
            : "border-gold-400/22 bg-gradient-to-tl from-white/[0.06] via-transparent to-black/55"
        }`}
      />

      {/* Inner recessed medallion */}
      <div
        className={`pointer-events-none absolute inset-[26%] rounded-full border ${
          isIvory
            ? "border-white/60 bg-gradient-to-br from-[#dad0bc]/40 to-white/40"
            : "border-black/60 bg-gradient-to-br from-black/50 to-white/[0.05]"
        }`}
      />

      {/* Top specular glaze */}
      <div
        className={`pointer-events-none absolute top-[9%] left-[18%] h-[22%] w-[44%] -rotate-[22deg] rounded-full blur-[1px] ${
          isIvory ? "bg-white/65" : "bg-white/14"
        }`}
      />

      {/* Stack overflow count badge */}
      {badgeCount !== undefined && badgeCount > 0 && (
        <span
          className={`absolute inset-0 flex items-center justify-center font-mono text-[clamp(0.55rem,1.45vw,0.8rem)] font-semibold leading-none tracking-tight ${
            isIvory ? "text-obsidian-900" : "text-gold-300"
          }`}
        >
          {badgeCount}
        </span>
      )}
    </div>
  );
}