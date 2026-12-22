import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { Cloud, Crown, Dices, HardDrive, Loader2, Sparkles } from "lucide-react";
import {
  AVATAR_IDS,
  validateUsername,
  type AvatarId,
  type PlayerProfile,
} from "@backgammon/shared";
import { profileService } from "../../services/profileService";
import { AVATAR_CATALOG, AvatarBadge } from "./AvatarBadge";

interface OnboardingModalProps {
  onComplete: (profile: PlayerProfile) => void;
}

const ROYAL_NAMES = [
  "Kourosh",
  "Aurelia",
  "Caspian",
  "Soraya",
  "Darius",
  "Valerie",
  "Nader",
  "Sienna",
  "Rostam",
  "Camille",
];

function randomHandle(): string {
  const base = ROYAL_NAMES[Math.floor(Math.random() * ROYAL_NAMES.length)] ?? "Aurelia";
  const num = Math.floor(10 + Math.random() * 89);
  return `${base}${num}`;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [username, setUsername] = useState("");
  const [avatarId, setAvatarId] = useState<AvatarId>("crown");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cloudReady = profileService.isCloudEnabled();
  const validation = validateUsername(username);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validation.valid) {
      setError(validation.error ?? "Enter a valid display name");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const profile = await profileService.create(validation.cleaned, avatarId);
      onComplete(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create profile");
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/88 p-4 backdrop-blur-md"
    >
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, scale: 0.93, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="surface-glass flex max-h-[92dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-3xl border border-gold-500/40 p-6 shadow-(--shadow-luxury-card) sm:p-7"
      >
        {/* Brand Emblem & Heading */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-gold-500/35 bg-gold-500/10 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
            <Crown className="h-3.5 w-3.5" />
            Welcome to the Club
          </div>
          <h2 className="font-display text-3xl font-semibold text-ivory-100">
            Claim Your Seat
          </h2>
          <p className="mt-1 text-xs text-ivory-300/75">
            No passwords required — choose a handle and crest to track your stats and play online.
          </p>
        </div>

        {/* Live Medallion Preview */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-obsidian-800 bg-obsidian-950/75 px-4 py-3">
          <AvatarBadge avatarId={avatarId} size="lg" selected />
          <div className="min-w-0 flex-1">
            <span className="block truncate font-display text-xl font-semibold text-ivory-100">
              {username.trim() || "Your Name"}
            </span>
            <span className="block text-[11px] font-medium tracking-wider text-gold-300/80 uppercase">
              {AVATAR_CATALOG[avatarId].label} Crest
            </span>
          </div>
          <span
            title={
              cloudReady
                ? "Synced with Supabase Cloud"
                : "Stored locally (add Supabase keys in .env.local for cloud sync)"
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              cloudReady
                ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                : "border-obsidian-700 bg-obsidian-900 text-ivory-300/70"
            }`}
          >
            {cloudReady ? (
              <>
                <Cloud className="h-3 w-3" /> Cloud
              </>
            ) : (
              <>
                <HardDrive className="h-3 w-3" /> Local
              </>
            )}
          </span>
        </div>

        {/* Display Name Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="onboarding-username"
              className="text-[11px] font-semibold tracking-wider text-ivory-300/80 uppercase"
            >
              Display Name
            </label>
            <button
              type="button"
              onClick={() => {
                setUsername(randomHandle());
                setError(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-gold-300 transition-colors hover:text-gold-200"
            >
              <Dices className="h-3 w-3" />
              Suggest
            </button>
          </div>

          <input
            id="onboarding-username"
            type="text"
            autoFocus
            maxLength={18}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Darius"
            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950/85 px-3.5 py-2.5 text-sm font-medium text-ivory-100 outline-none transition-colors placeholder:text-ivory-300/35 focus:border-gold-400/75"
          />

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}
        </div>

        {/* Luxury Crest Picker */}
        <div className="space-y-2">
          <span className="block text-[11px] font-semibold tracking-wider text-ivory-300/80 uppercase">
            Select Crest
          </span>
          <div className="grid grid-cols-4 gap-2.5">
            {AVATAR_IDS.map((id) => {
              const active = avatarId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAvatarId(id)}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border py-2.5 transition-all ${
                    active
                      ? "border-gold-400/75 bg-gold-500/15"
                      : "border-obsidian-800 bg-obsidian-900/55 hover:border-obsidian-700"
                  }`}
                >
                  <AvatarBadge avatarId={id} size="md" selected={active} />
                  <span className="text-[10px] font-medium text-ivory-200/85">
                    {AVATAR_CATALOG[id].label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submit CTA */}
        <button
          type="submit"
          disabled={submitting || !validation.valid}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-5 py-3 text-sm font-bold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparing Table…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Take Your Seat
            </>
          )}
        </button>
      </motion.form>
    </motion.div>
  );
}