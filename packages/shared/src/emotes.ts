import type { PlayerColor } from "./types.ts";

export const EMOTE_IDS = [
  "crown_tip",
  "laugh",
  "sweat",
  "shock",
  "shades",
  "applause",
  "steam",
  "cheers",
] as const;

export type EmoteId = (typeof EMOTE_IDS)[number];

export const EMOTE_COOLDOWN_MS = 2500;
export const EMOTE_DISPLAY_MS = 2700;

export interface EmoteEvent {
  id: string;
  sender: PlayerColor;
  senderName: string;
  emoteId: EmoteId;
  sentAt: number;
}

export type EmoteAck =
  | { ok: true; event: EmoteEvent }
  | { ok: false; error: string; retryAfterMs?: number };

export function isEmoteId(value: string): value is EmoteId {
  return (EMOTE_IDS as readonly string[]).includes(value);
}