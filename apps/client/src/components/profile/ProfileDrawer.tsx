import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import {
  Bot,
  Check,
  Cloud,
  Flame,
  Globe,
  HardDrive,
  Loader2,
  Pencil,
  Trophy,
  X,
} from "lucide-react";
import {
  AVATAR_IDS,
  validateUsername,
  type AvatarId,
  type MatchRecord,
  type PlayerProfile,
} from "@backgammon/shared";
import { profileService } from "../../services/profileService";
import { AvatarBadge } from "./AvatarBadge";

interface ProfileDrawerProps {
  profile: PlayerProfile;
  matches: readonly MatchRecord[];
  onProfileUpdated: (profile: PlayerProfile) => void;
  onClose: () => void;
}

function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function ProfileDrawer({
  profile,
  matches,
  onProfileUpdated,
  onClose,
}: ProfileDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.username);
  const [draftAvatar, setDraftAvatar] = useState<AvatarId>(profile.avatarId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalGames = profile.stats.wins + profile.stats.losses;
  const winRate =
    totalGames > 0 ? Math.round((profile.stats.wins / totalGames) * 100) : 0;

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    const check = validateUsername(draftName);
    if (!check.valid) {
      setError(check.error ?? "Invalid name");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await profileService.update(profile, check.cleaned, draftAvatar);
      onProfileUpdated(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-obsidian-950/75 backdrop-blur-sm"
    >
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 330, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="surface-glass flex h-full w-full max-w-md flex-col border-l border-gold-500/30 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-obsidian-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <AvatarBadge avatarId={profile.avatarId} size="lg" selected />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-2xl font-semibold text-ivory-100">
                  {profile.username}
                </h2>
              </div>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium tracking-wider uppercase ${
                  profile.isCloudSynced ? "text-emerald-300" : "text-ivory-300/65"
                }`}
              >
                {profile.isCloudSynced ? (
                  <>
                    <Cloud className="h-3 w-3" /> Cloud Synced
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3 w-3" /> Local Profile
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setDraftName(profile.username);
                  setDraftAvatar(profile.avatarId);
                  setError(null);
                  setEditing(true);
                }}
                aria-label="Edit profile"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-obsidian-700 bg-obsidian-900/75 text-ivory-200 transition-colors hover:border-gold-500/45 hover:text-gold-300"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile drawer"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-obsidian-700 bg-obsidian-900/75 text-ivory-300 transition-colors hover:border-gold-500/45 hover:text-ivory-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Inline Edit Panel */}
          {editing && (
            <form
              onSubmit={handleSaveEdit}
              className="space-y-3 rounded-2xl border border-gold-500/35 bg-obsidian-950/75 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-gold-300 uppercase">
                  Edit Identity
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="cursor-pointer text-xs text-ivory-300/70 hover:text-ivory-100"
                >
                  Cancel
                </button>
              </div>

              <input
                type="text"
                maxLength={18}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-sm text-ivory-100 outline-none focus:border-gold-400/70"
              />

              <div className="grid grid-cols-4 gap-2">
                {AVATAR_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraftAvatar(id)}
                    className={`flex cursor-pointer items-center justify-center rounded-xl border py-2 transition-colors ${
                      draftAvatar === id
                        ? "border-gold-400/75 bg-gold-500/15"
                        : "border-obsidian-800 bg-obsidian-900/50"
                    }`}
                  >
                    <AvatarBadge avatarId={id} size="sm" selected={draftAvatar === id} />
                  </button>
                ))}
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 py-2 text-xs font-bold text-obsidian-950 shadow-(--shadow-gold-glow) disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Save Profile
              </button>
            </form>
          )}

          {/* KPI Stats Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-obsidian-800 bg-obsidian-950/65 p-3.5">
              <span className="block text-[10px] font-semibold tracking-[0.16em] text-ivory-300/55 uppercase">
                Win Rate
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-gold-300">
                {winRate}%
              </span>
              <span className="text-[11px] text-ivory-300/60">
                {totalGames} {totalGames === 1 ? "match" : "matches"}
              </span>
            </div>

            <div className="rounded-2xl border border-obsidian-800 bg-obsidian-950/65 p-3.5">
              <span className="block text-[10px] font-semibold tracking-[0.16em] text-ivory-300/55 uppercase">
                Record
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-ivory-100">
                {profile.stats.wins}
                <span className="mx-1 text-base text-ivory-300/40">–</span>
                {profile.stats.losses}
              </span>
              <span className="text-[11px] text-ivory-300/60">Wins – Losses</span>
            </div>

            <div className="rounded-2xl border border-obsidian-800 bg-obsidian-950/65 p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.16em] text-ivory-300/55 uppercase">
                <Flame className="h-3 w-3 text-amber-400" />
                Streak
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-ivory-100">
                {profile.stats.currentStreak}
              </span>
              <span className="text-[11px] text-ivory-300/60">
                Best: {profile.stats.bestStreak}
              </span>
            </div>

            <div className="rounded-2xl border border-obsidian-800 bg-obsidian-950/65 p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.16em] text-ivory-300/55 uppercase">
                <Trophy className="h-3 w-3 text-gold-400" />
                Specials
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-ivory-100">
                {profile.stats.gammons + profile.stats.backgammons}
              </span>
              <span className="text-[11px] text-ivory-300/60">
                {profile.stats.gammons}G · {profile.stats.backgammons}BG
              </span>
            </div>
          </div>

          {/* Match History Feed */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-[0.18em] text-gold-400 uppercase">
                Recent Matches
              </span>
              <span className="font-mono text-[11px] text-ivory-300/50">
                Last {matches.length}
              </span>
            </div>

            {matches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-obsidian-800 bg-obsidian-950/40 px-4 py-8 text-center">
                <p className="text-xs font-medium text-ivory-300/75">
                  No completed matches yet.
                </p>
                <p className="mt-1 text-[11px] text-ivory-300/50">
                  Finish a game vs. Bot (or Online in Step 6) to build your record.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {matches.map((m) => {
                  const isWin = m.result === "win";
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-obsidian-800/90 bg-obsidian-950/65 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge avatarId={m.opponentAvatar} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-ivory-100">
                              vs. {m.opponentName}
                            </span>
                            {m.mode === "bot" ? (
                              <Bot className="h-3 w-3 shrink-0 text-ivory-300/55" />
                            ) : (
                              <Globe className="h-3 w-3 shrink-0 text-emerald-400" />
                            )}
                          </div>
                          <span className="block text-[10px] text-ivory-300/55">
                            {m.turns} turns · {formatRelativeTime(m.playedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            isWin
                              ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                              : "border-rose-500/40 bg-rose-500/12 text-rose-300"
                          }`}
                        >
                          {isWin ? `+${m.points}W` : `-${m.points}L`}
                        </span>
                        {m.winType !== "single" && (
                          <span className="mt-0.5 block text-[9px] font-semibold tracking-wider text-gold-300 uppercase">
                            {m.winType}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </motion.div>
  );
}