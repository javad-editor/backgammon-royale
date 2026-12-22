import { useState } from "react";
import { motion } from "motion/react";
import { Maximize2, Smartphone } from "lucide-react";

interface RotatePromptProps {
  onDismiss: () => void;
  onEnterLandscape: () => Promise<boolean>;
}

export function RotatePrompt({ onDismiss, onEnterLandscape }: RotatePromptProps) {
  const [hint, setHint] = useState<string | null>(null);

  async function handleRotateClick() {
    const locked = await onEnterLandscape();
    if (!locked) {
      setHint("Turn your phone sideways — your browser blocks auto-rotation.");
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian-950/92 p-6 text-center backdrop-blur-md"
    >
      <div className="surface-glass flex w-full max-w-xs flex-col items-center gap-5 rounded-3xl border border-gold-500/30 p-7 shadow-(--shadow-luxury-card)">
        <motion.div
          animate={{ rotate: [0, -90, -90, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 0.9, ease: "easeInOut" }}
          className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/10 text-gold-300"
        >
          <Smartphone className="h-8 w-8" />
        </motion.div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-semibold text-ivory-100">
            Rotate for the Full Table
          </h2>
          <p className="text-xs leading-relaxed text-ivory-300/80">
            Backgammon Royale plays best horizontally with full-size checkers and thumb controls.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={handleRotateClick}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-4 py-2.5 text-sm font-semibold text-obsidian-950 shadow-(--shadow-gold-glow) transition-all hover:brightness-110"
          >
            <Maximize2 className="h-4 w-4" />
            Enter Landscape
          </button>

          {hint && (
            <p className="text-[11px] leading-snug text-gold-300/90">{hint}</p>
          )}

          <button
            type="button"
            onClick={onDismiss}
            className="cursor-pointer py-1 text-xs font-medium text-ivory-300/65 transition-colors hover:text-ivory-100"
          >
            Continue in portrait anyway
          </button>
        </div>
      </div>
    </motion.div>
  );
}