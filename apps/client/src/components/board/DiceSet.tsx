import { motion } from "motion/react";
import type { DieSlot, DieStatus, DieValue, PlayerColor } from "@backgammon/shared";

interface DiceSetProps {
  slots: readonly DieSlot[];
  owner: PlayerColor;
  rollId: number;
  compact?: boolean | undefined;
}

const PIP_POSITIONS: Record<DieValue, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function DieFace({
  value,
  status,
  owner,
  index,
  rollId,
  compact,
}: {
  value: DieValue;
  status: DieStatus;
  owner: PlayerColor;
  index: number;
  rollId: number;
  compact: boolean;
}) {
  const isIvory = owner === "ivory";
  const isUsed = status === "used";
  const isBlocked = status === "blocked";
  const pips = PIP_POSITIONS[value];
  const initialRotation = (index % 2 === 0 ? -1 : 1) * (165 + index * 32);

  const surfaceClass = isBlocked
    ? "border-red-400/85 bg-gradient-to-br from-[#7c1622] via-[#4a0b13] to-[#230509] shadow-[0_8px_18px_rgba(185,28,28,0.52),inset_0_1.5px_2px_rgba(254,202,202,0.28),inset_0_-2px_5px_rgba(0,0,0,0.85)]"
    : isIvory
      ? "border-[#b7a78a] bg-gradient-to-br from-[#fffdf8] via-[#f2eadb] to-[#d6cbb4] shadow-[0_8px_16px_rgba(0,0,0,0.58),inset_0_2px_2px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(88,73,50,0.35)]"
      : "border-gold-500/55 bg-gradient-to-br from-[#353d39] via-[#1b201d] to-[#0a0c0b] shadow-[0_8px_18px_rgba(0,0,0,0.72),inset_0_1.5px_2px_rgba(255,255,255,0.16),inset_0_-2px_5px_rgba(0,0,0,0.85)]";

  const pipClass = isBlocked
    ? "bg-red-200 shadow-[0_0_5px_rgba(252,165,165,0.75)]"
    : isIvory
      ? "bg-obsidian-950 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]"
      : "bg-gold-300 shadow-[0_0_4px_rgba(226,190,116,0.65)]";

  return (
    <motion.div
      key={`${rollId}-${index}`}
      initial={{
        opacity: 0,
        scale: 0.45,
        y: -26,
        rotate: initialRotation,
      }}
      animate={{
        opacity: isUsed ? 0.32 : isBlocked ? 0.92 : 1,
        scale: isUsed ? 0.86 : isBlocked ? 0.94 : 1,
        y: 0,
        rotate: isUsed ? 0 : index % 2 === 0 ? -3 : 3,
      }}
      transition={{
        type: "spring",
        stiffness: 340,
        damping: 20,
        delay: index * 0.045,
      }}
      title={isBlocked ? `Die ${value}: no legal move` : undefined}
      aria-label={`Die ${value}${isBlocked ? " (blocked)" : isUsed ? " (used)" : ""}`}
      className={`relative overflow-hidden select-none rounded-[22%] border transition-colors duration-200 ${
        compact ? "h-8 w-8 sm:h-10 sm:w-10" : "h-9 w-9 sm:h-11 sm:w-11 md:h-12 md:w-12"
      } ${surfaceClass}`}
    >
      {/* Subtle bevel dimple */}
      <div
        className={`pointer-events-none absolute inset-[10%] rounded-[20%] ${
          isBlocked
            ? "bg-gradient-to-tl from-red-300/10 to-black/40"
            : isIvory
              ? "bg-gradient-to-tl from-white/35 to-black/[0.04]"
              : "bg-gradient-to-tl from-white/[0.04] to-black/35"
        }`}
      />

      {pips.map(([cx, cy], idx) => (
        <span
          key={idx}
          style={{ left: `${cx}%`, top: `${cy}%` }}
          className={`absolute h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 rounded-full ${pipClass}`}
        />
      ))}

      {/* Crisp crimson diagonal strike on unplayable dice */}
      {isBlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-[-15%] h-[2px] w-[130%] -translate-y-1/2 -rotate-45 bg-red-300/75 shadow-[0_0_6px_rgba(248,113,113,0.9)]"
        />
      )}
    </motion.div>
  );
}

export function DiceSet({ slots, owner, rollId, compact = false }: DiceSetProps) {
  if (slots.length === 0) return null;

  return (
    <div className="pointer-events-none flex items-center justify-center gap-2 sm:gap-2.5">
      {slots.map((slot, idx) => (
        <DieFace
          key={`${idx}-${slot.value}`}
          value={slot.value}
          status={slot.status}
          owner={owner}
          index={idx}
          rollId={rollId}
          compact={compact}
        />
      ))}
    </div>
  );
}