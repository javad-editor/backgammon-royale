import {
  Compass,
  Crown,
  Flame,
  Gem,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { AvatarId } from "@backgammon/shared";

interface AvatarMeta {
  label: string;
  Icon: LucideIcon;
  bgClass: string;
  iconClass: string;
}

export const AVATAR_CATALOG: Record<AvatarId, AvatarMeta> = {
  crown: {
    label: "Sovereign",
    Icon: Crown,
    bgClass: "from-[#4d3716] via-[#2b1e0b] to-[#120c05]",
    iconClass: "text-gold-300",
  },
  diamond: {
    label: "Emerald Cut",
    Icon: Gem,
    bgClass: "from-[#125540] via-[#0a3125] to-[#051812]",
    iconClass: "text-emerald-300",
  },
  shield: {
    label: "Vanguard",
    Icon: Shield,
    bgClass: "from-[#2d3644] via-[#181e26] to-[#0a0d12]",
    iconClass: "text-slate-200",
  },
  flame: {
    label: "Ember",
    Icon: Flame,
    bgClass: "from-[#612316] via-[#38120a] to-[#190704]",
    iconClass: "text-amber-300",
  },
  compass: {
    label: "Navigator",
    Icon: Compass,
    bgClass: "from-[#1a3f54] via-[#0e2533] to-[#07121a]",
    iconClass: "text-sky-300",
  },
  swords: {
    label: "Duelist",
    Icon: Swords,
    bgClass: "from-[#4a2036] via-[#2b111f] to-[#14070e]",
    iconClass: "text-rose-300",
  },
  trophy: {
    label: "Champion",
    Icon: Trophy,
    bgClass: "from-[#523919] via-[#2d1e0c] to-[#140d05]",
    iconClass: "text-gold-200",
  },
  sparkles: {
    label: "Celestial",
    Icon: Sparkles,
    bgClass: "from-[#352654] via-[#1e1533] to-[#0d0917]",
    iconClass: "text-violet-300",
  },
};

interface AvatarBadgeProps {
  avatarId: AvatarId;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | undefined;
  selected?: boolean | undefined;
  className?: string | undefined;
}

const SIZE_MAP = {
  xs: { box: "h-6 w-6", icon: "h-3 w-3" },
  sm: { box: "h-7 w-7", icon: "h-3.5 w-3.5" },
  md: { box: "h-9 w-9", icon: "h-4 w-4" },
  lg: { box: "h-12 w-12", icon: "h-5 w-5" },
  xl: { box: "h-16 w-16", icon: "h-7 w-7" },
} as const;

export function AvatarBadge({
  avatarId,
  size = "md",
  selected = false,
  className = "",
}: AvatarBadgeProps) {
  const meta = AVATAR_CATALOG[avatarId];
  const dims = SIZE_MAP[size];
  const Icon = meta.Icon;

  return (
    <div
      title={meta.label}
      className={`relative flex shrink-0 items-center justify-center rounded-full border bg-gradient-to-br shadow-[inset_0_1px_2px_rgba(255,255,255,0.22),0_4px_10px_rgba(0,0,0,0.55)] ${
        meta.bgClass
      } ${dims.box} ${
        selected
          ? "border-gold-300 ring-2 ring-gold-400/80 shadow-[0_0_18px_rgba(226,190,116,0.5)]"
          : "border-gold-500/45"
      } ${className}`}
    >
      <div className="pointer-events-none absolute inset-[10%] rounded-full border border-white/10" />
      <Icon className={`relative z-10 ${dims.icon} ${meta.iconClass}`} />
    </div>
  );
}