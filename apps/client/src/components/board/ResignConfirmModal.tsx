import { motion } from "motion/react";
import { Flag } from "lucide-react";

interface ResignConfirmModalProps {
  opponentName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResignConfirmModal({
  opponentName,
  onConfirm,
  onCancel,
}: ResignConfirmModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/82 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ type: "spring", stiffness: 350, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="surface-glass flex w-full max-w-xs flex-col items-center gap-4 rounded-3xl border border-rose-500/35 p-6 text-center shadow-(--shadow-luxury-card)"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/12 text-rose-300">
          <Flag className="h-5 w-5" />
        </div>

        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-ivory-100">
            Resign Match?
          </h2>
          <p className="text-xs leading-relaxed text-ivory-300/75">
            This awards 1 point to <span className="font-semibold text-ivory-100">{opponentName}</span> and counts as a loss on your profile.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-xl border border-obsidian-700 bg-obsidian-900/80 py-2.5 text-xs font-semibold text-ivory-100 transition-colors hover:border-gold-500/45 hover:text-gold-300"
          >
            Keep Playing
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer rounded-xl border border-rose-400/50 bg-gradient-to-b from-rose-500 to-rose-700 py-2.5 text-xs font-bold text-ivory-100 shadow-[0_0_18px_-4px_rgba(244,63,94,0.6)] transition-all hover:brightness-110"
          >
            Confirm Resign
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}