import type { EmoteAck, EmoteEvent, EmoteId } from "./emotes.ts";
import type { AvatarId } from "./profile.ts";
import type { DieValue, GameState, Move, PlayerColor } from "./types.ts";
import type { SystemHealth } from "./index.ts";

export const ROOM_CODE_LENGTH = 6;
export const TURN_DURATION_MS = 60_000;
export const RECONNECT_GRACE_MS = 45_000;

export type RoomStatus = "waiting" | "playing" | "finished";

export type RoomEndReason = "normal" | "resignation" | "timeout" | "abandonment";

export interface OnlinePlayerIdentity {
  playerId: string;
  username: string;
  avatarId: AvatarId;
}

export interface RoomPlayerSeat extends OnlinePlayerIdentity {
  color: PlayerColor;
  connected: boolean;
  disconnectedAt: number | null;
}

export type RoomActionEvent =
  | { type: "start" }
  | { type: "rematch"; starter: PlayerColor }
  | { type: "roll"; actor: PlayerColor; dice: [DieValue, DieValue]; autoPassed: boolean }
  | { type: "move"; actor: PlayerColor; moves: Move[] }
  | { type: "undo"; actor: PlayerColor }
  | { type: "confirm"; actor: PlayerColor }
  | { type: "resign"; actor: PlayerColor }
  | { type: "timeout"; actor: PlayerColor }
  | { type: "abandon"; actor: PlayerColor };

export interface RoomSnapshot {
  roomCode: string;
  status: RoomStatus;
  isPrivate: boolean;
  forbidHomeHitAndRun: boolean;
  seats: Record<PlayerColor, RoomPlayerSeat | null>;
  seriesScore: Record<PlayerColor, number>;
  rematchVotes: Record<PlayerColor, boolean>;
  gameState: GameState;
  diceOwner: PlayerColor;
  rollId: number;
  turnDeadline: number | null;
  turnDurationMs: number;
  reconnectGraceMs: number;
  endReason: RoomEndReason | null;
  lastAction: RoomActionEvent | null;
}

export type RoomAck =
  | { ok: true; roomCode: string; yourColor: PlayerColor; snapshot: RoomSnapshot }
  | { ok: false; error: string };

export type QueueAck =
  | { ok: true; status: "queued"; waitingCount: number }
  | { ok: true; status: "matched"; roomCode: string; yourColor: PlayerColor; snapshot: RoomSnapshot }
  | { ok: false; error: string };

export type ActionAck =
  | { ok: true; snapshot: RoomSnapshot }
  | { ok: false; error: string };

export interface ClientToServerEvents {
  "room:create": (
    payload: { player: OnlinePlayerIdentity; forbidHomeHitAndRun: boolean },
    ack: (res: RoomAck) => void
  ) => void;
  "room:join": (
    payload: { roomCode: string; player: OnlinePlayerIdentity },
    ack: (res: RoomAck) => void
  ) => void;
  "room:reconnect": (
    payload: { roomCode: string; player: OnlinePlayerIdentity },
    ack: (res: RoomAck) => void
  ) => void;
  "room:leave": () => void;
  "queue:join": (
    payload: { player: OnlinePlayerIdentity; forbidHomeHitAndRun: boolean },
    ack: (res: QueueAck) => void
  ) => void;
  "queue:leave": () => void;
  "game:roll": (ack?: (res: ActionAck) => void) => void;
  "game:move": (payload: { moves: Move[] }, ack?: (res: ActionAck) => void) => void;
  "game:undo": (ack?: (res: ActionAck) => void) => void;
  "game:confirm": (ack?: (res: ActionAck) => void) => void;
  "game:resign": (ack?: (res: ActionAck) => void) => void;
  "game:rematch": (ack?: (res: ActionAck) => void) => void;
  "game:emote": (payload: { emoteId: EmoteId }, ack?: (res: EmoteAck) => void) => void;
}

export interface ServerToClientEvents {
  "server:ready": (payload: SystemHealth) => void;
  "room:state": (snapshot: RoomSnapshot) => void;
  "room:matched": (payload: {
    roomCode: string;
    yourColor: PlayerColor;
    snapshot: RoomSnapshot;
  }) => void;
  "room:closed": (payload: { roomCode: string; reason: string }) => void;
  "queue:status": (payload: { inQueue: boolean; waitingCount: number }) => void;
  "room:emote": (payload: EmoteEvent) => void;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}