import { motion } from "motion/react";
import { Send } from "lucide-react";
import type { EmoteId } from "@backgammon/shared";
import { EMOTE_CATALOG, EmoteArt } from "./EmoteArt";

interface EmoteBubbleProps {
  emoteId: EmoteId;
  senderName: string;
  position: "top" | "bottom";
  variant?: "incoming" | "outgoing" | undefined;
}

export function EmoteBubble({
  emoteId,
  senderName,
  position,
  variant = "incoming",
}: EmoteBubbleProps) {
  const meta = EMOTE_CATALOG[emoteId];
  const isTop = position === "top";

  if (variant === "outgoing") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.7, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 6 }}
        transition={{ type: "spring", stiffness: 420, damping: 24 }}
        className="pointer-events-none flex items-center gap-2 rounded-full border border-emerald-400/50 bg-obsidian-950/90 py-1 pr-3 pl-1.5 shadow-[0_10px_26px_rgba(0,0,0,0.75)] backdrop-blur-md"
      >
        <EmoteArt emoteId={emoteId} animated className="h-8 w-8 shrink-0" />
        <div className="min-w-0">
          <span className="flex items-center gap-1 text-[9px] font-semibold tracking-[0.14em] text-emerald-300 uppercase">
            <Send className="h-2.5 w-2.5" />
            Sent
          </span>
          <span className="block font-display text-sm font-semibold leading-tight text-ivory-100">
            {meta.label}
          </span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.45,
        y: isTop ? -12 : 12,
      }}
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
      }}
      exit={{
        opacity: 0,
        scale: 0.72,
        y: isTop ? -8 : 8,
      }}
      transition={{
        type: "spring",
        stiffness: 420,
        damping: 22,
      }}
      className="pointer-events-none relative flex items-center gap-2.5 rounded-2xl border border-gold-400/75 bg-obsidian-950/92 px-3 py-2 shadow-[0_14px_34px_rgba(0,0,0,0.82),0_0_24px_-4px_rgba(207,165,83,0.45)] backdrop-blur-md"
    >
      <EmoteArt emoteId={emoteId} animated className="h-11 w-11 shrink-0 sm:h-12 sm:w-12" />

      <div className="min-w-0 pr-1">
        <span className="block max-w-[96px] truncate text-[9px] font-semibold tracking-[0.14em] text-ivory-300/65 uppercase">
          {senderName}
        </span>
        <span className="block font-display text-lg font-semibold leading-tight text-gold-300">
          {meta.label}
        </span>
      </div>
    </motion.div>
  );
}