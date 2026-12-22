import { useState } from "react";
import { motion } from "motion/react";
import { Bot, Play, RotateCw, Users, X, ShieldBan, Globe } from "lucide-react";
import type { BotDifficulty, PlayerColor } from "@backgammon/shared";
import { Checker } from "./Checker";

export type OfflineGameMode = "bot" | "local";

export interface MatchConfig {
  mode: OfflineGameMode;
  botDifficulty: BotDifficulty;
  humanColor: PlayerColor;
  localNames: Record<PlayerColor, string>;
  autoFlipLocal: boolean;
  forbidHomeHitAndRun: boolean;
}

interface MatchSetupModalProps {
  currentConfig: MatchConfig;
  seriesScore: Record<PlayerColor, number>;
  onApply: (config: MatchConfig, resetSeries: boolean) => void;
  onClose: () => void;
  onOpenOnlineLobby: () => void;
}

const DIFFICULTIES: { id: BotDifficulty; name: string; persona: string; desc: string }[] = [
  { id: "casual", name: "Casual", persona: "Arthur", desc: "Relaxed & forgiving" },
  { id: "club", name: "Club", persona: "Sofia", desc: "Balanced tactics" },
  { id: "master", name: "Master", persona: "Viktor", desc: "Sharp primes & hits" },
];

export function MatchSetupModal({
  currentConfig,
  seriesScore,
  onApply,
  onClose,
  onOpenOnlineLobby
}: MatchSetupModalProps) {
  const [mode, setMode] = useState<OfflineGameMode>(currentConfig.mode);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(
    currentConfig.botDifficulty
  );
  const [humanColor, setHumanColor] = useState<PlayerColor>(currentConfig.humanColor);
  const [ivoryName, setIvoryName] = useState(currentConfig.localNames.ivory);
  const [obsidianName, setObsidianName] = useState(currentConfig.localNames.obsidian);
  const [autoFlipLocal, setAutoFlipLocal] = useState(currentConfig.autoFlipLocal);
  const [resetSeries, setResetSeries] = useState(false);
  const [forbidHomeHitAndRun, setForbidHomeHitAndRun] = useState(
  currentConfig.forbidHomeHitAndRun
);

  const hasScore = seriesScore.ivory > 0 || seriesScore.obsidian > 0;

  function handleSubmit() {
    onApply(
      {
        mode,
        forbidHomeHitAndRun,
        botDifficulty,
        humanColor,
        localNames: {
          ivory: ivoryName.trim() || "Player 1",
          obsidian: obsidianName.trim() || "Player 2",
        },
        autoFlipLocal,
      },
      resetSeries || mode !== currentConfig.mode
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/82 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="surface-glass flex max-h-[90dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-3xl border border-gold-500/35 p-5 shadow-(--shadow-luxury-card) sm:p-6"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-[10px] font-semibold tracking-[0.2em] text-gold-400 uppercase">
              Table Setup
            </span>
            <h2 className="font-display text-2xl font-semibold text-ivory-100">
              Choose Match Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-obsidian-700 bg-obsidian-900/75 text-ivory-300 transition-colors hover:border-gold-500/40 hover:text-ivory-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Segmented Control */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-obsidian-800 bg-obsidian-950/75 p-1.5">
        <button
          type="button"
          onClick={() => setMode("bot")}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition-all ${
            mode === "bot"
              ? "bg-gold-500/20 text-gold-300 ring-1 ring-gold-500/45"
              : "text-ivory-300/70 hover:text-ivory-100"
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          vs. Bot
        </button>
        <button
          type="button"
          onClick={() => setMode("local")}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition-all ${
            mode === "local"
              ? "bg-gold-500/20 text-gold-300 ring-1 ring-gold-500/45"
              : "text-ivory-300/70 hover:text-ivory-100"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Local 1v1
        </button>
        <button
          type="button"
          onClick={onOpenOnlineLobby}
          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold text-emerald-300 transition-all hover:bg-emerald-500/15"
        >
          <Globe className="h-3.5 w-3.5" />
          Online
        </button>
      </div>

        {/* Mode-Specific Settings */}
        {mode === "bot" ? (
          <div className="space-y-4">
            {/* Difficulty Picker */}
            <div className="space-y-2">
              <span className="block text-[11px] font-semibold tracking-wider text-ivory-300/75 uppercase">
                Bot Strength
              </span>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((tier) => {
                  const active = botDifficulty === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setBotDifficulty(tier.id)}
                      className={`flex cursor-pointer flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? "border-gold-400/70 bg-gold-500/15 text-ivory-100 shadow-[0_0_16px_-6px_rgba(207,165,83,0.55)]"
                          : "border-obsidian-800 bg-obsidian-900/60 text-ivory-300/80 hover:border-obsidian-700"
                      }`}
                    >
                      <span className="text-xs font-semibold text-gold-300">
                        {tier.name}
                      </span>
                      <span className="mt-0.5 text-[11px] font-medium text-ivory-100">
                        {tier.persona}
                      </span>
                      <span className="mt-1 text-[10px] leading-tight text-ivory-300/65">
                        {tier.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Side Picker */}
            <div className="space-y-2">
              <span className="block text-[11px] font-semibold tracking-wider text-ivory-300/75 uppercase">
                Your Checkers
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["ivory", "obsidian"] as const).map((color) => {
                  const active = humanColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setHumanColor(color)}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-all ${
                        active
                          ? "border-gold-400/70 bg-gold-500/15"
                          : "border-obsidian-800 bg-obsidian-900/60 hover:border-obsidian-700"
                      }`}
                    >
                      <div className="w-7 shrink-0">
                        <Checker owner={color} />
                      </div>
                      <div className="text-left">
                        <span className="block text-xs font-semibold text-ivory-100 capitalize">
                          {color}
                        </span>
                        <span className="text-[10px] text-ivory-300/65">
                          {color === "ivory" ? "Moves first" : "Moves second"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Local 1v1 Custom Player Names */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-ivory-300/75 uppercase">
                  <span className="inline-block w-3.5">
                    <Checker owner="ivory" />
                  </span>
                  Ivory Player
                </span>
                <input
                  type="text"
                  maxLength={18}
                  value={ivoryName}
                  onChange={(e) => setIvoryName(e.target.value)}
                  placeholder="Player 1"
                  className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950/80 px-3 py-2 text-sm text-ivory-100 outline-none transition-colors focus:border-gold-400/70"
                />
              </label>

              <label className="space-y-1.5">
                <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-ivory-300/75 uppercase">
                  <span className="inline-block w-3.5">
                    <Checker owner="obsidian" />
                  </span>
                  Obsidian Player
                </span>
                <input
                  type="text"
                  maxLength={18}
                  value={obsidianName}
                  onChange={(e) => setObsidianName(e.target.value)}
                  placeholder="Player 2"
                  className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950/80 px-3 py-2 text-sm text-ivory-100 outline-none transition-colors focus:border-gold-400/70"
                />
              </label>
            </div>

            {/* Auto-Flip Toggle for Pass-and-Play */}
            <button
              type="button"
              onClick={() => setAutoFlipLocal((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-obsidian-800 bg-obsidian-900/60 px-3.5 py-2.5 text-left transition-colors hover:border-obsidian-700"
            >
              <div className="flex items-center gap-2.5">
                <RotateCw className="h-4 w-4 text-gold-400" />
                <div>
                  <span className="block text-xs font-semibold text-ivory-100">
                    Auto-Flip Board on Turn
                  </span>
                  <span className="text-[10px] text-ivory-300/65">
                    Great when passing a phone or tablet across the table
                  </span>
                </div>
              </div>
              <div
                className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  autoFlipLocal ? "bg-gold-500" : "bg-obsidian-700"
                }`}
              >
                <div
                  className={`h-4 w-4 rounded-full bg-obsidian-950 transition-transform ${
                    autoFlipLocal ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
            </button>
          </div>
        )}

        {/* Home Hit-and-Run Rule Toggle (Takhteh Nard) */}
<button
  type="button"
  onClick={() => setForbidHomeHitAndRun((v) => !v)}
  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-obsidian-800 bg-obsidian-900/60 px-3.5 py-2.5 text-left transition-colors hover:border-obsidian-700"
>
  <div className="flex items-center gap-2.5">
    <ShieldBan className="h-4 w-4 text-gold-400" />
    <div>
      <span className="block text-xs font-semibold text-ivory-100">
        No Home Hit-and-Run
      </span>
      <span className="text-[10px] text-ivory-300/65">
        Lock checker after hitting inside your own home board
      </span>
    </div>
  </div>
  <div
    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
      forbidHomeHitAndRun ? "bg-gold-500" : "bg-obsidian-700"
    }`}
  >
    <div
      className={`h-4 w-4 rounded-full bg-obsidian-950 transition-transform ${
        forbidHomeHitAndRun ? "translate-x-4" : "translate-x-0"
      }`}
    />
  </div>
</button>

        {/* Optional Series Score Reset */}
        {hasScore && mode === currentConfig.mode && (
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-obsidian-800/80 bg-obsidian-950/50 px-3.5 py-2 text-xs text-ivory-300">
            <span>
              Reset series score ({seriesScore.ivory} – {seriesScore.obsidian})
            </span>
            <input
              type="checkbox"
              checked={resetSeries}
              onChange={(e) => setResetSeries(e.target.checked)}
              className="h-4 w-4 accent-gold-500"
            />
          </label>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-5 py-3 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110"
        >
          <Play className="h-4 w-4 fill-current" />
          Start Match
        </button>
      </motion.div>
    </motion.div>
  );
}