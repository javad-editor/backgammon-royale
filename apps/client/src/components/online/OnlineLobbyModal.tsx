import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  Globe,
  Link2,
  Loader2,
  Plus,
  ShieldBan,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import {
  isValidRoomCode,
  normalizeRoomCode,
  type RoomSnapshot,
} from "@backgammon/shared";

interface OnlineLobbyModalProps {
  serverConnected: boolean;
  defaultForbidHomeHitAndRun: boolean;
  inQueue: boolean;
  queueWaitingCount: number;
  waitingRoom: RoomSnapshot | null;
  error: string | null;
  onClearError: () => void;
  onStartQuickMatch: (forbidHomeHitAndRun: boolean) => Promise<void>;
  onCancelQuickMatch: () => void;
  onCreatePrivateRoom: (forbidHomeHitAndRun: boolean) => Promise<void>;
  onJoinPrivateRoom: (code: string) => Promise<void>;
  onCancelWaitingRoom: () => void;
  onClose: () => void;
}

export function OnlineLobbyModal({
  serverConnected,
  defaultForbidHomeHitAndRun,
  inQueue,
  queueWaitingCount,
  waitingRoom,
  error,
  onClearError,
  onStartQuickMatch,
  onCancelQuickMatch,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onCancelWaitingRoom,
  onClose,
}: OnlineLobbyModalProps) {
  const [joinCode, setJoinCode] = useState("");
  const [forbidHomeHitAndRun, setForbidHomeHitAndRun] = useState(
    defaultForbidHomeHitAndRun
  );
  const [busyAction, setBusyAction] = useState<"quick" | "create" | "join" | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"code" | "link" | null>(null);

  const normalizedCode = normalizeRoomCode(joinCode);
  const inviteLink = waitingRoom
    ? `${window.location.origin}${window.location.pathname}?room=${waitingRoom.roomCode}`
    : "";

  async function copyText(text: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(kind);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard blocked on insecure context; ignore gracefully
    }
  }

  async function handleQuickMatch() {
    onClearError();
    setBusyAction("quick");
    try {
      await onStartQuickMatch(forbidHomeHitAndRun);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreatePrivate() {
    onClearError();
    setBusyAction("create");
    try {
      await onCreatePrivateRoom(forbidHomeHitAndRun);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidRoomCode(normalizedCode)) return;
    onClearError();
    setBusyAction("join");
    try {
      await onJoinPrivateRoom(normalizedCode);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => {
        if (!waitingRoom && !inQueue) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/84 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 330, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="surface-glass flex max-h-[92dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-3xl border border-gold-500/35 p-5 shadow-(--shadow-luxury-card) sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] text-gold-400 uppercase">
              <Globe className="h-3.5 w-3.5" />
              Online Salon
            </span>
            <h2 className="font-display text-2xl font-semibold text-ivory-100">
              {waitingRoom
                ? "Waiting for Opponent"
                : inQueue
                  ? "Finding a Match"
                  : "Play Online 1 vs 1"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (inQueue) onCancelQuickMatch();
              if (waitingRoom) onCancelWaitingRoom();
              onClose();
            }}
            aria-label="Close online lobby"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-obsidian-700 bg-obsidian-900/75 text-ivory-300 transition-colors hover:border-gold-500/40 hover:text-ivory-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!serverConnected && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Multiplayer server is offline. Make sure <code className="font-mono">pnpm dev</code>{" "}
            is running both client and server.
          </div>
        )}

        {/* STATE 1: Private Room Created & Waiting for Friend */}
        {waitingRoom ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-gold-500/35 bg-obsidian-950/80 p-5 text-center">
              <span className="block text-[10px] font-semibold tracking-[0.22em] text-ivory-300/60 uppercase">
                Private Table Code
              </span>
              <div className="mt-2 font-mono text-3xl font-bold tracking-[0.3em] text-gold-300 sm:text-4xl">
                {waitingRoom.roomCode}
              </div>
              <p className="mt-2 text-[11px] text-ivory-300/70">
                Share the code or link below. The match starts the instant your friend joins.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyText(inviteLink, "link")}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-3 py-2.5 text-xs font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110"
                >
                  {copiedTarget === "link" ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Copy Invite Link
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => copyText(waitingRoom.roomCode, "code")}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2.5 text-xs font-semibold text-ivory-100 transition-colors hover:border-gold-500/45 hover:text-gold-300"
                >
                  {copiedTarget === "code" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-obsidian-800 bg-obsidian-900/60 px-3.5 py-2.5 text-xs text-ivory-300">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-400" />
                Waiting for opponent to sit…
              </span>
              <span className="font-mono text-[10px] text-gold-300/80 uppercase">
                {waitingRoom.forbidHomeHitAndRun ? "Takhteh Nard" : "International"}
              </span>
            </div>

            <button
              type="button"
              onClick={onCancelWaitingRoom}
              className="w-full cursor-pointer rounded-xl border border-obsidian-700 bg-obsidian-900/75 py-2.5 text-xs font-semibold text-ivory-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              Cancel Table
            </button>
          </div>
        ) : inQueue ? (
          /* STATE 2: Searching in Quick Match Queue */
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-500/40 bg-gold-500/12">
              <Loader2 className="h-8 w-8 animate-spin text-gold-300" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-ivory-100">
                Searching for an online opponent…
              </p>
              <p className="text-xs text-ivory-300/65">
                {forbidHomeHitAndRun
                  ? "Rules: Takhteh Nard (No Home Hit-and-Run)"
                  : "Rules: International Backgammon"}{" "}
                · {queueWaitingCount} in queue
              </p>
            </div>

            <button
              type="button"
              onClick={onCancelQuickMatch}
              className="w-full cursor-pointer rounded-xl border border-obsidian-700 bg-obsidian-900/75 py-2.5 text-xs font-semibold text-ivory-200 transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              Cancel Search
            </button>
          </div>
        ) : (
          /* STATE 3: Main Online Lobby (Quick Match + Private Room) */
          <div className="space-y-4">
            {/* Quick Match Primary Card */}
            <div className="rounded-2xl border border-gold-500/30 bg-gradient-to-b from-gold-500/10 to-obsidian-950/80 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-ivory-100">Quick Match</h3>
                  <p className="text-[11px] text-ivory-300/70">
                    Instant pairing with an online opponent · 60s turn clock
                  </p>
                </div>
                <Sparkles className="h-4 w-4 text-gold-400" />
              </div>

              <button
                type="button"
                disabled={!serverConnected || busyAction !== null}
                onClick={handleQuickMatch}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-4 py-2.5 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busyAction === "quick" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
                Find Match
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-obsidian-800" />
              <span className="text-[10px] font-semibold tracking-[0.2em] text-ivory-300/45 uppercase">
                Private Table
              </span>
              <div className="h-px flex-1 bg-obsidian-800" />
            </div>

            {/* Create Private Table */}
            <button
              type="button"
              disabled={!serverConnected || busyAction !== null}
              onClick={handleCreatePrivate}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gold-500/40 bg-obsidian-900/80 px-4 py-2.5 text-xs font-semibold text-gold-300 transition-colors hover:border-gold-400/75 hover:bg-gold-500/12 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busyAction === "create" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Create Private Invite Link
            </button>

            {/* Join Existing Room by Code */}
            <form onSubmit={handleJoinSubmit} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(normalizeRoomCode(e.target.value));
                  if (error) onClearError();
                }}
                placeholder="ROOM CODE"
                className="min-w-0 flex-1 rounded-xl border border-obsidian-700 bg-obsidian-950/85 px-3.5 py-2.5 font-mono text-sm font-semibold tracking-[0.22em] text-ivory-100 uppercase outline-none placeholder:tracking-wider placeholder:text-ivory-300/35 focus:border-gold-400/75"
              />
              <button
                type="submit"
                disabled={
                  !serverConnected ||
                  !isValidRoomCode(normalizedCode) ||
                  busyAction !== null
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-800 px-4 py-2.5 text-xs font-semibold text-ivory-100 transition-colors hover:border-gold-400/60 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busyAction === "join" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                Join
              </button>
            </form>

            {/* Rule Preference Toggle */}
            <button
              type="button"
              onClick={() => setForbidHomeHitAndRun((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-obsidian-800 bg-obsidian-900/55 px-3.5 py-2 text-left transition-colors hover:border-obsidian-700"
            >
              <div className="flex items-center gap-2.5">
                <ShieldBan className="h-4 w-4 text-gold-400" />
                <div>
                  <span className="block text-xs font-semibold text-ivory-100">
                    No Home Hit-and-Run
                  </span>
                  <span className="text-[10px] text-ivory-300/60">
                    Matches with players using the same rule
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

            {error && (
              <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                {error}
              </p>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}