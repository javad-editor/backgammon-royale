import { motion } from "motion/react";
import { Bot, Check, Clock, Dices, Flag, Globe, Undo2 } from "lucide-react";
import { canConfirmTurn, type GameState } from "@backgammon/shared";

interface TurnControlPanelProps {
  state: GameState;
  activePlayerName: string;
  isLocked?: boolean | undefined;
  lockedKind?: "bot" | "online" | undefined;
  lockedLabel?: string | undefined;
  turnSecondsLeft?: number | null | undefined;
  onRoll: () => void;
  onUndo: () => void;
  onConfirm: () => void;
  onResign?: (() => void) | undefined;
  variant: "sidebar" | "rail" | "bar";
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function TurnControlPanel({
  state,
  activePlayerName,
  isLocked = false,
  lockedKind = "bot",
  lockedLabel = "Opponent playing…",
  turnSecondsLeft = null,
  onRoll,
  onUndo,
  onConfirm,
  onResign,
  variant,
}: TurnControlPanelProps) {
  const canRoll = !isLocked && state.phase === "waiting_for_roll";
  const canUndo = !isLocked && state.phase === "moving" && state.turnHistory.length > 0;
  const readyToConfirm = !isLocked && canConfirmTurn(state);
  const LockIcon = lockedKind === "online" ? Globe : Bot;

  const isLowTime = turnSecondsLeft !== null && turnSecondsLeft <= 12;
  const isCriticalTime = turnSecondsLeft !== null && turnSecondsLeft <= 5;
  const clockClass = isCriticalTime
    ? "border-rose-500/60 bg-rose-500/15 text-rose-300 animate-pulse"
    : isLowTime
      ? "border-amber-500/50 bg-amber-500/12 text-amber-300"
      : "border-obsidian-700 bg-obsidian-950/70 text-ivory-200";

  if (variant === "rail") {
    return (
      <div className="flex flex-col gap-1.5">
        {turnSecondsLeft !== null && (
          <div
            className={`flex items-center justify-center gap-1 rounded-lg border py-1 font-mono text-[10px] font-semibold ${clockClass}`}
          >
            <Clock className="h-2.5 w-2.5" />
            {formatClock(turnSecondsLeft)}
          </div>
        )}

        {isLocked ? (
          <div className="flex h-14 w-full flex-col items-center justify-center gap-1 rounded-xl border border-gold-500/30 bg-obsidian-900/85 px-1 text-center">
            <LockIcon className="h-4 w-4 animate-pulse text-gold-400" />
            <span className="text-[8px] font-semibold tracking-wider text-gold-300 uppercase">
              {lockedKind === "online" ? "Wait" : "Bot"}
            </span>
          </div>
        ) : canRoll ? (
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={onRoll}
            aria-label="Roll dice"
            className="flex h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110"
          >
            <Dices className="h-5 w-5" />
            <span className="text-[9px] font-bold tracking-wider uppercase">Roll</span>
          </motion.button>
        ) : readyToConfirm ? (
          <motion.button
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={onConfirm}
            aria-label="Confirm turn"
            className="flex h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 text-ivory-100 shadow-[0_0_20px_-4px_rgba(16,185,129,0.65)] transition-all hover:brightness-110"
          >
            <Check className="h-5 w-5" />
            <span className="text-[9px] font-bold tracking-wider uppercase">Done</span>
          </motion.button>
        ) : (
          <div className="flex h-12 w-full flex-col items-center justify-center rounded-xl border border-gold-500/30 bg-obsidian-900/80 px-1 text-center">
            <span className="font-mono text-xs font-semibold text-gold-300">
              {state.remainingDice.join("·")}
            </span>
            <span className="text-[8px] tracking-wider text-ivory-300/60 uppercase">
              Left
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          aria-label="Undo move"
          className="flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-obsidian-800 bg-obsidian-900/75 text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-4 w-4" />
        </button>

        {onResign && (
          <button
            type="button"
            onClick={onResign}
            aria-label="Resign match"
            className="flex h-8 w-full cursor-pointer items-center justify-center rounded-xl border border-obsidian-800 bg-obsidian-900/75 text-ivory-300/75 transition-colors hover:border-rose-500/45 hover:text-rose-300"
          >
            <Flag className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  if (variant === "bar") {
    return (
      <div className="flex items-center gap-2">
        {turnSecondsLeft !== null && (
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold ${clockClass}`}
          >
            <Clock className="h-3 w-3" />
            {formatClock(turnSecondsLeft)}
          </span>
        )}

        {isLocked ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-gold-500/30 bg-obsidian-900/80 px-2.5 py-1.5 text-[11px] font-medium text-gold-300">
            <LockIcon className="h-3.5 w-3.5 animate-pulse" />
            {lockedLabel}
          </span>
        ) : canRoll ? (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onRoll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold-400 to-gold-600 px-3.5 py-1.5 text-xs font-bold text-obsidian-950 shadow-(--shadow-gold-glow)"
          >
            <Dices className="h-3.5 w-3.5" />
            Roll Dice
          </motion.button>
        ) : readyToConfirm ? (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onConfirm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-b from-emerald-500 to-emerald-700 px-3.5 py-1.5 text-xs font-bold text-ivory-100 shadow-[0_0_16px_-4px_rgba(16,185,129,0.65)]"
          >
            <Check className="h-3.5 w-3.5" />
            Confirm
          </motion.button>
        ) : (
          <span className="rounded-lg border border-gold-500/30 bg-obsidian-900/70 px-2.5 py-1 text-[11px] font-medium text-gold-300">
            {activePlayerName}: ({state.remainingDice.join(", ")})
          </span>
        )}

        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900/75 px-2.5 py-1.5 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>
      </div>
    );
  }

  return (
    <div className="surface-glass flex flex-col gap-3 rounded-2xl border border-obsidian-800/90 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.18em] text-ivory-300/55 uppercase">
          Turn {state.turnNumber}
        </span>

        {turnSecondsLeft !== null ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${clockClass}`}
          >
            <Clock className="h-3 w-3" />
            {formatClock(turnSecondsLeft)}
          </span>
        ) : (
          <span className="max-w-[125px] truncate rounded-full border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-gold-300 uppercase">
            {activePlayerName}
          </span>
        )}
      </div>

      {isLocked ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-gold-500/30 bg-obsidian-950/70 px-3 py-3 text-xs font-medium text-gold-300">
          <LockIcon className="h-4 w-4 animate-pulse" />
          <span className="truncate">{lockedLabel}</span>
        </div>
      ) : canRoll ? (
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.975 }}
          type="button"
          onClick={onRoll}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-4 py-2.5 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110"
        >
          <Dices className="h-4 w-4" />
          Roll Dice
        </motion.button>
      ) : readyToConfirm ? (
        <motion.button
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.975 }}
          type="button"
          onClick={onConfirm}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2.5 text-sm font-bold text-ivory-100 shadow-[0_0_20px_-4px_rgba(16,185,129,0.6)] transition-all hover:brightness-110"
        >
          <Check className="h-4 w-4" />
          Confirm Turn
        </motion.button>
      ) : (
        <div className="rounded-xl border border-obsidian-800 bg-obsidian-950/60 px-3 py-2 text-center">
          <span className="block text-[10px] tracking-[0.14em] text-ivory-300/55 uppercase">
            {state.bar[state.currentTurn] > 0
              ? "Re-enter from Bar"
              : "Select or Drag Checker"}
          </span>
          <span className="mt-0.5 block font-mono text-xs font-semibold text-gold-300">
            Dice left: {state.remainingDice.join(" · ")}
          </span>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-obsidian-800 bg-obsidian-900/75 px-3 py-2 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>

        {onResign && (
          <button
            type="button"
            onClick={onResign}
            title="Resign online match"
            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-obsidian-800 bg-obsidian-900/75 px-3 py-2 text-xs font-medium text-ivory-300/75 transition-colors hover:border-rose-500/45 hover:text-rose-300"
          >
            <Flag className="h-3.5 w-3.5" />
            Resign
          </button>
        )}
      </div>

      <p className="text-center text-[10px] text-ivory-300/40">
        Space: Roll/Done · Z: Undo
      </p>
    </div>
  );
}