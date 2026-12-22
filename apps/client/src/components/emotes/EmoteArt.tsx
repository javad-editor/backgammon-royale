import { useId } from "react";
import { motion } from "motion/react";
import type { EmoteId } from "@backgammon/shared";

export interface EmoteMeta {
  id: EmoteId;
  label: string;
  caption: string;
}

export const EMOTE_CATALOG: Record<EmoteId, EmoteMeta> = {
  crown_tip: { id: "crown_tip", label: "Respect", caption: "Good luck" },
  laugh: { id: "laugh", label: "Haha!", caption: "Cheeky laugh" },
  sweat: { id: "sweat", label: "Whew!", caption: "Close call" },
  shock: { id: "shock", label: "Whoa!", caption: "What a roll!" },
  shades: { id: "shades", label: "Smooth", caption: "Too clean" },
  applause: { id: "applause", label: "Bravo", caption: "Well played" },
  steam: { id: "steam", label: "Grr!", caption: "Tough break" },
  cheers: { id: "cheers", label: "GG!", caption: "Cheers" },
};

interface EmoteArtProps {
  emoteId: EmoteId;
  animated?: boolean | undefined;
  className?: string | undefined;
}

export function EmoteArt({
  emoteId,
  animated = true,
  className = "h-12 w-12",
}: EmoteArtProps) {
  const uid = useId().replace(/:/g, "");
  const faceGoldId = `${uid}-face-gold`;
  const faceCrimsonId = `${uid}-face-crimson`;
  const crownGoldId = `${uid}-crown-gold`;
  const emeraldId = `${uid}-emerald`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={faceGoldId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#fff4d2" />
          <stop offset="55%" stopColor="#e4bc69" />
          <stop offset="100%" stopColor="#9e7429" />
        </radialGradient>
        <radialGradient id={faceCrimsonId} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="52%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <linearGradient id={crownGoldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff2c2" />
          <stop offset="50%" stopColor="#d8ab4e" />
          <stop offset="100%" stopColor="#8a631f" />
        </linearGradient>
        <linearGradient id={emeraldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
      </defs>

      {/* 1. ROYAL CROWN TIP */}
      {emoteId === "crown_tip" && (
        <g>
          <motion.g
            animate={animated ? { rotate: [0, -18, 6, 0], y: [0, -5, 1, 0] } : {}}
            transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "32px 42px" }}
          >
            <path
              d="M11 43L7 20L21 31L32 14L43 31L57 20L53 43H11Z"
              fill={`url(#${crownGoldId})`}
              stroke="#452b09"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect
              x="11"
              y="43"
              width="42"
              height="7"
              rx="3"
              fill="#b08330"
              stroke="#452b09"
              strokeWidth="2"
            />
            <circle cx="32" cy="34" r="3.4" fill={`url(#${emeraldId})`} />
            <circle cx="20" cy="37" r="2.2" fill="#fff7dc" />
            <circle cx="44" cy="37" r="2.2" fill="#fff7dc" />
          </motion.g>
          <motion.path
            d="M52 10L53.8 14.2L58 16L53.8 17.8L52 22L50.2 17.8L46 16L50.2 14.2L52 10Z"
            fill="#f8e9c6"
            animate={animated ? { scale: [0.4, 1.15, 0.4], opacity: [0.2, 1, 0.2] } : {}}
            transition={{ duration: 1.1, repeat: Infinity }}
            style={{ transformOrigin: "52px 16px" }}
          />
          <motion.circle
            cx="14"
            cy="13"
            r="2.2"
            fill="#f0d79e"
            animate={animated ? { scale: [0.5, 1.3, 0.5], opacity: [0.3, 1, 0.3] } : {}}
            transition={{ duration: 0.95, repeat: Infinity, delay: 0.3 }}
            style={{ transformOrigin: "14px 13px" }}
          />
        </g>
      )}

      {/* 2. CHEEKY LAUGH */}
      {emoteId === "laugh" && (
        <motion.g
          animate={animated ? { y: [0, -4, 0], rotate: [-4, 4, -4] } : {}}
          transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "32px 36px" }}
        >
          <circle
            cx="32"
            cy="35"
            r="22"
            fill={`url(#${faceGoldId})`}
            stroke="#452b09"
            strokeWidth="2.2"
          />
          <motion.path
            d="M21 15L19 7L27 11L32 5L37 11L45 7L43 15H21Z"
            fill={`url(#${crownGoldId})`}
            stroke="#452b09"
            strokeWidth="1.8"
            strokeLinejoin="round"
            animate={animated ? { y: [0, -3.5, 0] } : {}}
            transition={{ duration: 0.38, repeat: Infinity }}
          />
          <path
            d="M19 31Q23.5 25.5 28 31"
            stroke="#1b1206"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M36 31Q40.5 25.5 45 31"
            stroke="#1b1206"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M20 37H44C43.5 46.5 38 51 32 51C26 51 20.5 46.5 20 37Z"
            fill="#2b120a"
            stroke="#1b1206"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M23 39H41V42.5H23V39Z" fill="#fffdf8" />
          <ellipse cx="32" cy="47.5" rx="6" ry="2.6" fill="#e11d48" />
          <motion.path
            d="M49 32C49 32 53 36 53 38.5C53 40.5 51.2 42 49 42C46.8 42 45 40.5 45 38.5C45 36 49 32 49 32Z"
            fill="#7dd3fc"
            animate={animated ? { y: [0, 3, 0], opacity: [0.7, 1, 0.7] } : {}}
            transition={{ duration: 0.7, repeat: Infinity }}
          />
        </motion.g>
      )}

      {/* 3. NERVOUS SWEAT */}
      {emoteId === "sweat" && (
        <g>
          <motion.g
            animate={animated ? { x: [-1.2, 1.2, -1.2] } : {}}
            transition={{ duration: 0.25, repeat: Infinity }}
          >
            <circle
              cx="32"
              cy="34"
              r="22"
              fill={`url(#${faceGoldId})`}
              stroke="#452b09"
              strokeWidth="2.2"
            />
            <path d="M18 24L27 21" stroke="#2c1b07" strokeWidth="2.3" strokeLinecap="round" />
            <path d="M46 24L37 21" stroke="#2c1b07" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="24" cy="31" r="4.8" fill="#fffdf8" stroke="#2c1b07" strokeWidth="1.6" />
            <circle cx="40" cy="31" r="4.8" fill="#fffdf8" stroke="#2c1b07" strokeWidth="1.6" />
            <motion.g
              animate={animated ? { x: [-1.6, 1.8, -1.6] } : {}}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <circle cx="24" cy="31" r="2.1" fill="#0d100e" />
              <circle cx="40" cy="31" r="2.1" fill="#0d100e" />
            </motion.g>
            <path
              d="M23 44Q27.5 41 32 44Q36.5 47 41 44"
              stroke="#2c1b07"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </motion.g>
          <motion.path
            d="M49 12C49 12 55 20 55 23.5C55 26.8 52.3 29.5 49 29.5C45.7 29.5 43 26.8 43 23.5C43 20 49 12 49 12Z"
            fill="#38bdf8"
            stroke="#0369a1"
            strokeWidth="1.6"
            animate={
              animated
                ? { y: [-2, 16], opacity: [0, 1, 1, 0], scale: [0.7, 1, 1, 0.85] }
                : {}
            }
            transition={{ duration: 1.25, repeat: Infinity, ease: "easeIn" }}
            style={{ transformOrigin: "49px 20px" }}
          />
        </g>
      )}

      {/* 4. JAW DROP / SHOCK */}
      {emoteId === "shock" && (
        <g>
          <motion.g
            stroke="#f0d79e"
            strokeWidth="2.4"
            strokeLinecap="round"
            animate={animated ? { scale: [0.88, 1.08, 0.88], opacity: [0.45, 1, 0.45] } : {}}
            transition={{ duration: 0.7, repeat: Infinity }}
            style={{ transformOrigin: "32px 34px" }}
          >
            <line x1="8" y1="14" x2="14" y2="19" />
            <line x1="56" y1="14" x2="50" y2="19" />
            <line x1="32" y1="4" x2="32" y2="10" />
          </motion.g>
          <motion.g
            animate={animated ? { scale: [0.96, 1.04, 0.96] } : {}}
            transition={{ duration: 0.5, repeat: Infinity }}
            style={{ transformOrigin: "32px 35px" }}
          >
            <circle
              cx="32"
              cy="35"
              r="22"
              fill={`url(#${faceGoldId})`}
              stroke="#452b09"
              strokeWidth="2.2"
            />
            <circle cx="23.5" cy="29" r="5.8" fill="#fffdf8" stroke="#1b1206" strokeWidth="1.8" />
            <circle cx="40.5" cy="29" r="5.8" fill="#fffdf8" stroke="#1b1206" strokeWidth="1.8" />
            <motion.circle
              cx="23.5"
              cy="29"
              r="2.2"
              fill="#090b0a"
              animate={animated ? { scale: [0.7, 1.25, 0.7] } : {}}
              transition={{ duration: 0.65, repeat: Infinity }}
              style={{ transformOrigin: "23.5px 29px" }}
            />
            <motion.circle
              cx="40.5"
              cy="29"
              r="2.2"
              fill="#090b0a"
              animate={animated ? { scale: [0.7, 1.25, 0.7] } : {}}
              transition={{ duration: 0.65, repeat: Infinity }}
              style={{ transformOrigin: "40.5px 29px" }}
            />
            <motion.ellipse
              cx="32"
              cy="45"
              rx="6.2"
              ry="7.8"
              fill="#2b120a"
              stroke="#1b1206"
              strokeWidth="2"
              animate={animated ? { ry: [6.2, 8.6, 6.2] } : {}}
              transition={{ duration: 0.6, repeat: Infinity }}
            />
          </motion.g>
        </g>
      )}

      {/* 5. GOLD SHADES DROP */}
      {emoteId === "shades" && (
        <g>
          <circle
            cx="32"
            cy="35"
            r="22"
            fill={`url(#${faceGoldId})`}
            stroke="#452b09"
            strokeWidth="2.2"
          />
          <path
            d="M23 44Q32 49.5 42 42"
            stroke="#241506"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <motion.g
            initial={animated ? { y: -22, opacity: 0.2 } : false}
            animate={animated ? { y: 0, opacity: 1 } : {}}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
          >
            <rect
              x="13"
              y="24"
              width="17"
              height="11"
              rx="3.5"
              fill="#0c100e"
              stroke="#f0d79e"
              strokeWidth="2"
            />
            <rect
              x="34"
              y="24"
              width="17"
              height="11"
              rx="3.5"
              fill="#0c100e"
              stroke="#f0d79e"
              strokeWidth="2"
            />
            <line x1="30" y1="28" x2="34" y2="28" stroke="#f0d79e" strokeWidth="2.2" />
            <motion.line
              x1="17"
              y1="33"
              x2="23"
              y2="26"
              stroke="#f8e9c6"
              strokeWidth="2.2"
              strokeLinecap="round"
              animate={animated ? { opacity: [0.2, 1, 0.2] } : {}}
              transition={{ duration: 1.1, repeat: Infinity, delay: 0.25 }}
            />
            <motion.line
              x1="38"
              y1="33"
              x2="44"
              y2="26"
              stroke="#f8e9c6"
              strokeWidth="2.2"
              strokeLinecap="round"
              animate={animated ? { opacity: [0.2, 1, 0.2] } : {}}
              transition={{ duration: 1.1, repeat: Infinity, delay: 0.25 }}
            />
          </motion.g>
        </g>
      )}

      {/* 6. APPLAUSE / WELL PLAYED */}
      {emoteId === "applause" && (
        <g>
          <motion.g
            stroke="#f0d79e"
            strokeWidth="2.2"
            strokeLinecap="round"
            animate={animated ? { scale: [0.7, 1.15, 0.7], opacity: [0.2, 1, 0.2] } : {}}
            transition={{ duration: 0.45, repeat: Infinity }}
            style={{ transformOrigin: "32px 20px" }}
          >
            <line x1="32" y1="6" x2="32" y2="14" />
            <line x1="18" y1="11" x2="23" y2="17" />
            <line x1="46" y1="11" x2="41" y2="17" />
          </motion.g>
          <motion.g
            animate={animated ? { x: [-4, 2, -4], rotate: [-14, 4, -14] } : {}}
            transition={{ duration: 0.45, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "24px 48px" }}
          >
            <path
              d="M16 44L14 27C14 24.5 17.5 24 18.5 26.5L21 33L22 22C22 19.5 26 19.5 26.5 22.5L28 36L29.5 47C29.5 51.5 24.5 54 20.5 52C17.5 50.5 16 47.5 16 44Z"
              fill={`url(#${faceGoldId})`}
              stroke="#452b09"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </motion.g>
          <motion.g
            animate={animated ? { x: [4, -2, 4], rotate: [14, -4, 14] } : {}}
            transition={{ duration: 0.45, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "40px 48px" }}
          >
            <path
              d="M48 44L50 27C50 24.5 46.5 24 45.5 26.5L43 33L42 22C42 19.5 38 19.5 37.5 22.5L36 36L34.5 47C34.5 51.5 39.5 54 43.5 52C46.5 50.5 48 47.5 48 44Z"
              fill="#f5f1e8"
              stroke="#452b09"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </motion.g>
        </g>
      )}

      {/* 7. STEAMING MAD */}
      {emoteId === "steam" && (
        <g>
          <motion.g
            fill="#f5f1e8"
            animate={
              animated
                ? { x: [0, -7], y: [0, -8], opacity: [0.9, 0], scale: [0.7, 1.35] }
                : {}
            }
            transition={{ duration: 0.8, repeat: Infinity, ease: "easeOut" }}
            style={{ transformOrigin: "12px 26px" }}
          >
            <circle cx="11" cy="26" r="4" />
            <circle cx="7" cy="21" r="3" />
          </motion.g>
          <motion.g
            fill="#f5f1e8"
            animate={
              animated
                ? { x: [0, 7], y: [0, -8], opacity: [0.9, 0], scale: [0.7, 1.35] }
                : {}
            }
            transition={{ duration: 0.8, repeat: Infinity, ease: "easeOut", delay: 0.25 }}
            style={{ transformOrigin: "52px 26px" }}
          >
            <circle cx="53" cy="26" r="4" />
            <circle cx="57" cy="21" r="3" />
          </motion.g>
          <motion.g
            animate={animated ? { x: [-2, 2, -2], y: [-1, 1, -1] } : {}}
            transition={{ duration: 0.16, repeat: Infinity }}
          >
            <circle
              cx="32"
              cy="35"
              r="21"
              fill={`url(#${faceCrimsonId})`}
              stroke="#450a0a"
              strokeWidth="2.2"
            />
            <path d="M18 25L29 30" stroke="#240505" strokeWidth="3" strokeLinecap="round" />
            <path d="M46 25L35 30" stroke="#240505" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="33" r="2.6" fill="#fffdf8" />
            <circle cx="40" cy="33" r="2.6" fill="#fffdf8" />
            <rect
              x="22"
              y="42"
              width="20"
              height="6.5"
              rx="2.5"
              fill="#fffdf8"
              stroke="#240505"
              strokeWidth="2"
            />
            <line x1="28.5" y1="42" x2="28.5" y2="48.5" stroke="#240505" strokeWidth="1.4" />
            <line x1="35.5" y1="42" x2="35.5" y2="48.5" stroke="#240505" strokeWidth="1.4" />
          </motion.g>
        </g>
      )}

      {/* 8. CHEERS / GG CHALICES */}
      {emoteId === "cheers" && (
        <g>
          <motion.g
            animate={animated ? { rotate: [-14, 8, -14], x: [-2, 2, -2] } : {}}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "easeInOut",
            }}
            style={{ transformOrigin: "22px 52px" }}
          >
            <path
              d="M12 20H28L25 35C24.4 38 22 40 20 40C18 40 15.6 38 15 35L12 20Z"
              fill={`url(#${crownGoldId})`}
              stroke="#452b09"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="20" y1="40" x2="20" y2="51" stroke="#c69a47" strokeWidth="2.8" />
            <line
              x1="14"
              y1="51"
              x2="26"
              y2="51"
              stroke="#f0d79e"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </motion.g>
          <motion.g
            animate={animated ? { rotate: [14, -8, 14], x: [2, -2, 2] } : {}}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "easeInOut",
            }}
            style={{ transformOrigin: "42px 52px" }}
          >
            <path
              d="M36 20H52L49 35C48.4 38 46 40 44 40C42 40 39.6 38 39 35L36 20Z"
              fill={`url(#${crownGoldId})`}
              stroke="#452b09"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="44" y1="40" x2="44" y2="51" stroke="#c69a47" strokeWidth="2.8" />
            <line
              x1="38"
              y1="51"
              x2="50"
              y2="51"
              stroke="#f0d79e"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </motion.g>
          <motion.path
            d="M32 6L34 11.5L39.5 13.5L34 15.5L32 21L30 15.5L24.5 13.5L30 11.5L32 6Z"
            fill="#f8e9c6"
            animate={animated ? { scale: [0.3, 1.25, 0.3], opacity: [0.1, 1, 0.1] } : {}}
            transition={{ duration: 0.9, repeat: Infinity }}
            style={{ transformOrigin: "32px 13.5px" }}
          />
        </g>
      )}
    </svg>
  );
}