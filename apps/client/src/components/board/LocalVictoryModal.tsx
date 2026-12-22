import { motion } from "motion/react";
import {
  Check,
  Globe,
  Loader2,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from "lucide-react";
import { getWinPoints, type PlayerColor, type WinType } from "@backgammon/shared";
import { Checker } from "./Checker";

interface OnlineRematchProps {
  myVoted: boolean;
  opponentVoted: boolean;
  opponentConnected: boolean;
  opponentName: string;
  onRequestRematch: () => void;
}

interface LocalVictoryModalProps {
  winner: PlayerColor;
  winnerName: string;
  winType: WinType;
  turnCount: number;
  playerNames: Record<PlayerColor, string>;
  seriesScore: Record<PlayerColor, number>;
  /** When playing vs. Bot or Online, identifies the local player's color for Victory/Defeat styling. */
  localPlayerColor?: PlayerColor | null | undefined;
  subtitleOverride?: string | undefined;
  primaryActionLabel?: string | undefined;
  secondaryActionLabel?: string | undefined;
  onlineRematch?: OnlineRematchProps | undefined;
  onNextGame: () => void;
  onOpenSetup: () => void;
}

const WIN_TITLES: Record<WinType, string> = {
  single: "Standard Victory",
  gammon: "Gammon Victory",
  backgammon: "Backgammon Victory",
};

export function LocalVictoryModal({
  winner,
  winnerName,
  winType,
  turnCount,
  playerNames,
  seriesScore,
  localPlayerColor = null,
  subtitleOverride,
  primaryActionLabel = "Next Game",
  secondaryActionLabel = "Table Setup",
  onlineRematch,
  onNextGame,
  onOpenSetup,
}: LocalVictoryModalProps) {
  const pts = getWinPoints(winType);
  const isPersonalMatch = localPlayerColor !== null;
  const didLocalWin = !isPersonalMatch || localPlayerColor === winner;

  const headline = isPersonalMatch
    ? didLocalWin
      ? "Victory"
      : "Defeat"
    : `${winnerName} Wins`;

  const badgeText = didLocalWin
    ? `${WIN_TITLES[winType]} · +${pts} ${pts === 1 ? "pt" : "pts"}`
    : `${winnerName} · ${WIN_TITLES[winType]}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 8 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className={`surface-glass flex max-h-[92dvh] w-full max-w-sm flex-col items-center gap-4 overflow-y-auto rounded-3xl border p-5 text-center shadow-(--shadow-luxury-card) sm:gap-5 sm:p-7 ${
          didLocalWin ? "border-gold-500/45" : "border-obsidian-700"
        }`}
      >
        {/* Emblem */}
        <div className="relative flex items-center justify-center">
          <div className="h-14 w-14 sm:h-16 sm:w-16">
            <Checker owner={winner} isSelected={didLocalWin} />
          </div>
          <div
            className={`absolute -right-2 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border shadow-md ${
              didLocalWin
                ? "border-gold-300 bg-gradient-to-b from-gold-400 to-gold-600 text-obsidian-950"
                : "border-obsidian-600 bg-obsidian-800 text-ivory-300"
            }`}
          >
            {didLocalWin ? (
              <Trophy className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
          </div>
        </div>

        {/* Title & Outcome */}
        <div className="space-y-1">
          <span
            className={`inline-block rounded-full border px-3 py-0.5 text-[10px] font-semibold tracking-widest uppercase sm:text-[11px] ${
              didLocalWin
                ? "border-gold-500/35 bg-gold-500/15 text-gold-300"
                : "border-rose-500/35 bg-rose-500/12 text-rose-300"
            }`}
          >
            {badgeText}
          </span>
          <h2 className="font-display text-3xl font-semibold text-ivory-100">
            {headline}
          </h2>
          <p className="text-xs text-ivory-300/75">
            {subtitleOverride ?? `Completed in ${turnCount} turns`}
          </p>
        </div>

        {/* Series Scoreboard */}
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-obsidian-800 bg-obsidian-950/70 px-4 py-2.5 sm:py-3">
          <div className="min-w-0 text-left">
            <span className="block truncate text-[11px] font-medium text-ivory-300/75">
              {playerNames.ivory}
            </span>
            <span className="font-mono text-xl font-bold text-gold-300">
              {seriesScore.ivory}
            </span>
          </div>
          <span className="text-[10px] font-semibold tracking-widest text-ivory-300/40 uppercase">
            Series
          </span>
          <div className="min-w-0 text-right">
            <span className="block truncate text-[11px] font-medium text-ivory-300/75">
              {playerNames.obsidian}
            </span>
            <span className="font-mono text-xl font-bold text-gold-300">
              {seriesScore.obsidian}
            </span>
          </div>
        </div>

        {/* Online Rematch Live Status Pill */}
        {onlineRematch && (
          <div className="w-full">
            {!onlineRematch.opponentConnected ? (
              <div className="rounded-xl border border-obsidian-800 bg-obsidian-950/65 px-3 py-2 text-xs text-ivory-300/70">
                {onlineRematch.opponentName} left the table
              </div>
            ) : onlineRematch.opponentVoted && !onlineRematch.myVoted ? (
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                {onlineRematch.opponentName} wants a rematch!
              </div>
            ) : onlineRematch.myVoted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-gold-500/35 bg-gold-500/10 px-3 py-2 text-xs font-medium text-gold-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                Waiting for {onlineRematch.opponentName} to accept…
              </div>
            ) : null}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex w-full flex-col gap-2">
          {onlineRematch ? (
            onlineRematch.opponentConnected ? (
              <button
                type="button"
                disabled={onlineRematch.myVoted}
                onClick={onlineRematch.onRequestRematch}
                className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all disabled:cursor-default disabled:opacity-60 sm:py-3 ${
                  onlineRematch.opponentVoted && !onlineRematch.myVoted
                    ? "bg-gradient-to-b from-emerald-400 to-emerald-600 text-obsidian-950 shadow-[0_0_22px_-4px_rgba(16,185,129,0.7)] hover:brightness-110"
                    : "bg-gradient-to-b from-gold-400 to-gold-600 text-obsidian-950 shadow-(--shadow-gold-glow) hover:brightness-110"
                }`}
              >
                {onlineRematch.myVoted ? (
                  <>
                    <Check className="h-4 w-4" />
                    Rematch Requested
                  </>
                ) : onlineRematch.opponentVoted ? (
                  <>
                    <Check className="h-4 w-4" />
                    Accept Rematch
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Request Rematch
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onNextGame}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-5 py-2.5 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110 sm:py-3"
              >
                <Globe className="h-4 w-4" />
                {primaryActionLabel}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onNextGame}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-5 py-2.5 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110 sm:py-3"
            >
              <RotateCcw className="h-4 w-4" />
              {primaryActionLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSetup}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-obsidian-700 bg-obsidian-900/75 px-4 py-2 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300 sm:py-2.5"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {secondaryActionLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}