import { io, type Socket } from "socket.io-client";
import type {
  ActionAck,
  ClientToServerEvents,
  EmoteAck,
  EmoteId,
  Move,
  OnlinePlayerIdentity,
  QueueAck,
  RoomAck,
  ServerToClientEvents,
} from "@backgammon/shared";

const ACTIVE_ROOM_STORAGE_KEY = "bg_royale_active_room_v1";
const SERVER_URL =
  (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim() ||
  (import.meta.env.DEV
    ? "http://localhost:4000"
    : typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:4000");

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: TypedSocket | null = null;

export function getMultiplayerSocket(): TypedSocket {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL, {
      transports: ["websocket"],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });
  }
  return socketInstance;
}

export function saveActiveRoomCode(roomCode: string | null): void {
  if (typeof window === "undefined") return;
  if (!roomCode) {
    window.sessionStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, roomCode);
  }
}

export function getSavedRoomCode(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACTIVE_ROOM_STORAGE_KEY);
}

export const multiplayerClient = {
  socket(): TypedSocket {
    return getMultiplayerSocket();
  },

  createRoom(
    player: OnlinePlayerIdentity,
    forbidHomeHitAndRun: boolean
  ): Promise<RoomAck> {
    return new Promise((resolve) => {
      const sock = getMultiplayerSocket();
      if (!sock.connected) {
        resolve({ ok: false, error: "Server offline. Start the backend with pnpm dev." });
        return;
      }
      sock.emit("room:create", { player, forbidHomeHitAndRun }, (res: RoomAck) => {
        if (res.ok) saveActiveRoomCode(res.roomCode);
        resolve(res);
      });
    });
  },

  joinRoom(roomCode: string, player: OnlinePlayerIdentity): Promise<RoomAck> {
    return new Promise((resolve) => {
      const sock = getMultiplayerSocket();
      if (!sock.connected) {
        resolve({ ok: false, error: "Server offline. Start the backend with pnpm dev." });
        return;
      }
      sock.emit("room:join", { roomCode, player }, (res: RoomAck) => {
        if (res.ok) saveActiveRoomCode(res.roomCode);
        resolve(res);
      });
    });
  },

  reconnectRoom(roomCode: string, player: OnlinePlayerIdentity): Promise<RoomAck> {
    return new Promise((resolve) => {
      const sock = getMultiplayerSocket();
      if (!sock.connected) {
        resolve({ ok: false, error: "Not connected to server" });
        return;
      }
      sock.emit("room:reconnect", { roomCode, player }, (res: RoomAck) => {
        if (res.ok) {
          saveActiveRoomCode(res.roomCode);
        } else {
          saveActiveRoomCode(null);
        }
        resolve(res);
      });
    });
  },

  leaveRoom(): void {
    saveActiveRoomCode(null);
    getMultiplayerSocket().emit("room:leave");
  },

  joinQuickMatch(
    player: OnlinePlayerIdentity,
    forbidHomeHitAndRun: boolean
  ): Promise<QueueAck> {
    return new Promise((resolve) => {
      const sock = getMultiplayerSocket();
      if (!sock.connected) {
        resolve({ ok: false, error: "Server offline. Start the backend with pnpm dev." });
        return;
      }
      sock.emit("queue:join", { player, forbidHomeHitAndRun }, (res: QueueAck) => {
        if (res.ok && res.status === "matched") {
          saveActiveRoomCode(res.roomCode);
        }
        resolve(res);
      });
    });
  },

  leaveQueue(): void {
    getMultiplayerSocket().emit("queue:leave");
  },

  roll(): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:roll", (res: ActionAck) => resolve(res));
    });
  },

  move(moves: Move[]): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:move", { moves }, (res: ActionAck) =>
        resolve(res)
      );
    });
  },

  undo(): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:undo", (res: ActionAck) => resolve(res));
    });
  },

  confirm(): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:confirm", (res: ActionAck) => resolve(res));
    });
  },

  resign(): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:resign", (res: ActionAck) => resolve(res));
    });
  },

  requestRematch(): Promise<ActionAck> {
    return new Promise((resolve) => {
      getMultiplayerSocket().emit("game:rematch", (res: ActionAck) => resolve(res));
    });
  },

  sendEmote(emoteId: EmoteId): Promise<EmoteAck> {
    return new Promise((resolve) => {
      const sock = getMultiplayerSocket();
      if (!sock.connected) {
        resolve({ ok: false, error: "Not connected" });
        return;
      }
      sock.emit("game:emote", { emoteId }, (res: EmoteAck) => resolve(res));
    });
  },
};