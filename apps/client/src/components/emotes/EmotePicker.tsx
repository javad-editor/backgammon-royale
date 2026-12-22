import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { BellOff, BellRing, Smile } from "lucide-react";
import { EMOTE_IDS, type EmoteId } from "@backgammon/shared";
import { EMOTE_CATALOG, EmoteArt } from "./EmoteArt";

interface EmotePickerProps {
  cooldownSecondsLeft: number;
  emotesMuted: boolean;
  onToggleMuteEmotes: () => void;
  onSelectEmote: (emoteId: EmoteId) => void;
  variant: "sidebar" | "rail" | "bar";
}

interface PopoverPos {
  left: number;
  bottom: number;
  width: number;
}

function clamp(min: number, val: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function EmotePicker({
  cooldownSecondsLeft,
  emotesMuted,
  onToggleMuteEmotes,
  onSelectEmote,
  variant,
}: EmotePickerProps) {
  const [open, setOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<PopoverPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isCoolingDown = cooldownSecondsLeft > 0;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const width = Math.min(vw >= 640 ? 284 : 264, vw - margin * 2);

    let left: number;
    let bottom: number;

    if (variant === "rail") {
      left = clamp(margin, rect.left - width - margin, vw - width - margin);
      bottom = clamp(margin, vh - rect.bottom, Math.max(margin, vh - 220));
    } else if (variant === "bar") {
      left = clamp(margin, rect.right - width, vw - width - margin);
      bottom = clamp(margin, vh - rect.top + margin, Math.max(margin, vh - 220));
    } else {
      left = clamp(margin, rect.left, vw - width - margin);
      bottom = clamp(margin, vh - rect.top + margin, Math.max(margin, vh - 220));
    }

    setPopoverPos({ left, bottom, width });
  }, [variant]);

  useEffect(() => {
    if (!open) return;

    updatePosition();

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  function handleToggle() {
    if (!open) {
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  }

  function handlePick(emoteId: EmoteId) {
    if (isCoolingDown) return;
    onSelectEmote(emoteId);
    setOpen(false);
  }

  const popoverNode =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && popoverPos && (
              <motion.div
                ref={popoverRef}
                initial={{ opacity: 0, scale: 0.92, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 6 }}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                style={{
                  left: popoverPos.left,
                  bottom: popoverPos.bottom,
                  width: popoverPos.width,
                }}
                className="surface-glass fixed z-[70] rounded-2xl border border-gold-500/40 p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.88)]"
              >
                {/* Header + 1-Tap Mute Opponent Emotes */}
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-gold-400 uppercase">
                    Royale Emotes
                  </span>

                  <button
                    type="button"
                    onClick={onToggleMuteEmotes}
                    title="Mute opponent emotes"
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      emotesMuted
                        ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                        : "border-obsidian-700 bg-obsidian-900/75 text-ivory-300/75 hover:border-gold-500/40 hover:text-ivory-100"
                    }`}
                  >
                    {emotesMuted ? (
                      <>
                        <BellOff className="h-3 w-3" />
                        Muted
                      </>
                    ) : (
                      <>
                        <BellRing className="h-3 w-3" />
                        Mute
                      </>
                    )}
                  </button>
                </div>

                {/* 4x2 Static-Thumbnail Grid (60fps on every screen) */}
                <div className="grid grid-cols-4 gap-1.5">
                  {EMOTE_IDS.map((id) => {
                    const meta = EMOTE_CATALOG[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={isCoolingDown}
                        onClick={() => handlePick(id)}
                        title={meta.caption}
                        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-obsidian-800/90 bg-obsidian-950/75 px-1 py-2 transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105 hover:border-gold-400/65 hover:bg-gold-500/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <EmoteArt
                          emoteId={id}
                          animated={false}
                          className="h-9 w-9 sm:h-10 sm:w-10"
                        />
                        <span className="text-[9px] font-medium text-ivory-200/85">
                          {meta.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div className="relative">
      {variant === "sidebar" ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          className={`inline-flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
            open
              ? "border-gold-400/75 bg-gold-500/18 text-gold-200"
              : "border-obsidian-800 bg-obsidian-900/75 text-ivory-200 hover:border-gold-500/45 hover:text-gold-300"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Smile className="h-4 w-4 text-gold-400" />
            Emotes
          </span>
          {isCoolingDown ? (
            <span className="font-mono text-[10px] text-gold-300">
              {cooldownSecondsLeft}s
            </span>
          ) : emotesMuted ? (
            <BellOff className="h-3.5 w-3.5 text-rose-300" />
          ) : (
            <span className="text-[10px] font-medium tracking-wider text-ivory-300/50 uppercase">
              8
            </span>
          )}
        </button>
      ) : variant === "rail" ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label="Send emote"
          className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border transition-colors ${
            open
              ? "border-gold-400/75 bg-gold-500/20 text-gold-300"
              : "border-obsidian-800 bg-obsidian-900/75 text-gold-300/90 hover:border-gold-500/45"
          }`}
        >
          {isCoolingDown ? (
            <span className="font-mono text-[10px] font-bold">{cooldownSecondsLeft}s</span>
          ) : (
            <Smile className="h-4 w-4" />
          )}
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label="Send emote"
          className={`flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors ${
            open
              ? "border-gold-400/75 bg-gold-500/20 text-gold-300"
              : "border-obsidian-700 bg-obsidian-900/60 text-gold-300"
          }`}
        >
          {isCoolingDown ? (
            <span className="font-mono text-[10px]">{cooldownSecondsLeft}s</span>
          ) : (
            <Smile className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {popoverNode}
    </div>
  );
}