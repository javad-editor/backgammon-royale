import type { PlayerColor, WinType } from "./types.ts";

export const AVATAR_IDS = [
  "crown",
  "diamond",
  "shield",
  "flame",
  "compass",
  "swords",
  "trophy",
  "sparkles",
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export type MatchMode = "bot" | "online";
export type MatchResult = "win" | "loss";

export interface PlayerStats {
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
  gammons: number;
  backgammons: number;
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatarId: AvatarId;
  stats: PlayerStats;
  createdAt: string;
  isCloudSynced: boolean;
}

export interface MatchRecord {
  id: string;
  mode: MatchMode;
  opponentName: string;
  opponentAvatar: AvatarId;
  playerColor: PlayerColor;
  result: MatchResult;
  winType: WinType;
  points: number;
  turns: number;
  playedAt: string;
}

export interface RecordMatchInput {
  mode: MatchMode;
  opponentName: string;
  opponentAvatar: AvatarId;
  playerColor: PlayerColor;
  result: MatchResult;
  winType: WinType;
  points: number;
  turns: number;
}

export const EMPTY_STATS: PlayerStats = {
  wins: 0,
  losses: 0,
  currentStreak: 0,
  bestStreak: 0,
  gammons: 0,
  backgammons: 0,
};

export function isAvatarId(value: string): value is AvatarId {
  return (AVATAR_IDS as readonly string[]).includes(value);
}

export function validateUsername(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length < 2) {
    return { valid: false, cleaned, error: "Use at least 2 characters" };
  }
  if (cleaned.length > 18) {
    return { valid: false, cleaned, error: "Maximum 18 characters" };
  }
  if (!/^[\p{L}\p{N}_\- ]+$/u.test(cleaned)) {
    return { valid: false, cleaned, error: "Letters, numbers, spaces, - and _ only" };
  }
  return { valid: true, cleaned };
}