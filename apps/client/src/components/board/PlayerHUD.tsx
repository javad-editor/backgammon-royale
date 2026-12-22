import { CHECKERS_PER_PLAYER, type AvatarId, type PlayerColor } from "@backgammon/shared";
import { AvatarBadge } from "../profile/AvatarBadge";
import { Checker } from "./Checker";

interface PlayerHUDProps {
  name: string;
  subtitle?: string | undefined;
  avatarId?: AvatarId | undefined;
  color: PlayerColor;
  score: number;
  pips: number;
  showPips?: boolean | undefined;
  borneOff: number;
  barCount: number;
  isActiveTurn: boolean;
  isDisconnected?: boolean | undefined;
  reconnectSecondsLeft?: number | null | undefined;
  variant?: "bar" | "card" | "micro" | undefined;
}

function IdentityToken({
  avatarId,
  color,
  size,
}: {
  avatarId?: AvatarId | undefined;
  color: PlayerColor;
  size: "micro" | "bar" | "card";
}) {
  if (!avatarId) {
    const widthClass = size === "card" ? "w-9" : size === "bar" ? "w-7" : "w-5";
    return (
      <div className={`${widthClass} shrink-0`}>
        <Checker owner={color} />
      </div>
    );
  }

  const badgeSize = size === "card" ? "md" : size === "bar" ? "sm" : "xs";
  const pipSize =
    size === "card"
      ? "w-4 -right-1 -bottom-1"
      : size === "bar"
        ? "w-3.5 -right-0.5 -bottom-0.5"
        : "w-3 -right-0.5 -bottom-0.5";

  return (
    <div className="relative shrink-0">
      <AvatarBadge avatarId={avatarId} size={badgeSize} />
      <div className={`absolute ${pipSize}`}>
        <Checker owner={color} />
      </div>
    </div>
  );
}

export function PlayerHUD({
  name,
  subtitle,
  avatarId,
  color,
  score,
  pips,
  showPips = true,
  borneOff,
  barCount,
  isActiveTurn,
  isDisconnected = false,
  reconnectSecondsLeft = null,
  variant = "bar",
}: PlayerHUDProps) {
  const activeRing = isActiveTurn
    ? "border-gold-500/55 shadow-[0_0_20px_-8px_rgba(207,165,83,0.55)]"
    : "border-obsidian-800";

  const roleLine = isDisconnected
    ? reconnectSecondsLeft !== null
      ? `Reconnecting · ${reconnectSecondsLeft}s`
      : "Reconnecting…"
    : (subtitle ?? (color === "ivory" ? "Ivory" : "Obsidian"));

  if (variant === "card") {
    return (
      <div
        className={`surface-glass flex flex-col gap-3 rounded-2xl border p-3.5 transition-colors ${activeRing}`}
      >
        <div className="flex items-center gap-3">
          <IdentityToken avatarId={avatarId} color={color} size="card" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-ivory-100">
                {name}
              </span>
              {isActiveTurn && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400 shadow-[0_0_8px_rgba(226,190,116,0.9)]" />
              )}
            </div>
            <p
              className={`truncate text-[10px] font-medium tracking-[0.14em] uppercase ${
                isDisconnected ? "animate-pulse text-amber-300" : "text-ivory-300/70"
              }`}
            >
              {roleLine}
            </p>
          </div>

          <div
            title="Series Score"
            className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg border border-gold-500/35 bg-gold-500/12 px-2 font-mono text-xs font-bold text-gold-300"
          >
            {score}
          </div>
        </div>

        <div
          className={`grid gap-2 border-t border-obsidian-800/90 pt-2.5 font-mono ${
            showPips ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          {showPips && (
            <div>
              <span className="block text-[9px] tracking-[0.16em] text-ivory-300/55 uppercase">
                Pips
              </span>
              <span className="text-base font-semibold text-gold-300">{pips}</span>
            </div>
          )}
          <div>
            <span className="block text-[9px] tracking-[0.16em] text-ivory-300/55 uppercase">
              Off
            </span>
            <span className="text-base font-semibold text-ivory-100">
              {borneOff}
              <span className="text-xs text-ivory-300/45">/{CHECKERS_PER_PLAYER}</span>
            </span>
          </div>
        </div>

        {barCount > 0 && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-center font-mono text-[11px] font-medium text-amber-300">
            ON BAR · {barCount}
          </div>
        )}
      </div>
    );
  }

  if (variant === "micro") {
    return (
      <div
        className={`surface-glass flex flex-col gap-1.5 rounded-xl border p-2 transition-colors ${activeRing}`}
      >
        <div className="flex items-center gap-1.5">
          <IdentityToken avatarId={avatarId} color={color} size="micro" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="truncate text-[11px] font-semibold leading-tight text-ivory-100">
                {name}
              </span>
              {isActiveTurn && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400 shadow-[0_0_6px_rgba(226,190,116,0.9)]" />
              )}
            </div>
            <span
              className={`block truncate text-[8px] tracking-wider uppercase ${
                isDisconnected ? "animate-pulse text-amber-300" : "text-ivory-300/60"
              }`}
            >
              {roleLine}
            </span>
          </div>
          <span className="rounded border border-gold-500/30 bg-gold-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold-300">
            {score}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-obsidian-800/80 pt-1 font-mono text-[11px]">
          {showPips && <span className="font-semibold text-gold-300">{pips}p</span>}
          <span className="text-ivory-200">
            {borneOff}
            <span className="text-ivory-300/45">/{CHECKERS_PER_PLAYER}</span>
          </span>
          {barCount > 0 && (
            <span className="rounded bg-amber-500/15 px-1 text-[9px] font-semibold text-amber-300">
              B{barCount}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`surface-glass flex items-center justify-between gap-3 rounded-xl border px-3 py-1.5 transition-colors sm:px-4 ${activeRing}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <IdentityToken avatarId={avatarId} color={color} size="bar" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-ivory-100">
              {name}
            </span>
            {isActiveTurn && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400 shadow-[0_0_8px_rgba(226,190,116,0.9)]" />
            )}
          </div>
          <p
            className={`truncate text-[10px] font-medium tracking-wider uppercase ${
              isDisconnected ? "animate-pulse text-amber-300" : "text-ivory-300/75"
            }`}
          >
            {roleLine}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs">
        <span className="rounded-md border border-gold-500/35 bg-gold-500/12 px-2 py-0.5 text-xs font-bold text-gold-300">
          {score}
        </span>
        {barCount > 0 && (
          <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
            BAR {barCount}
          </div>
        )}
        <div className="text-right">
          <span className="block text-[9px] tracking-[0.16em] text-ivory-300/60 uppercase">
            Off
          </span>
          <span className="font-semibold text-ivory-100">
            {borneOff}
            <span className="text-ivory-300/45">/{CHECKERS_PER_PLAYER}</span>
          </span>
        </div>
        {showPips && (
          <>
            <div className="h-5 w-px bg-obsidian-700" />
            <div className="text-right">
              <span className="block text-[9px] tracking-[0.16em] text-ivory-300/60 uppercase">
                Pips
              </span>
              <span className="font-semibold text-gold-300">{pips}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}