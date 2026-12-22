import { randomInt, randomUUID } from "node:crypto";
import {
  RECONNECT_GRACE_MS,
  ROOM_CODE_LENGTH,
  TURN_DURATION_MS,
  applyMove,
  canConfirmTurn,
  confirmTurn,
  createInitialState,
  getOpponent,
  getWinPoints,
  isAvatarId,
  isValidRoomCode,
  normalizeRoomCode,
  rollDice,
  undoLastMove,
  validateUsername,
  EMOTE_COOLDOWN_MS,
  isEmoteId,
  type EmoteAck,
  type EmoteEvent,
  type EmoteId,
  type ActionAck,
  type GameState,
  type Move,
  type OnlinePlayerIdentity,
  type PlayerColor,
  type QueueAck,
  type RoomAck,
  type RoomActionEvent,
  type RoomEndReason,
  type RoomPlayerSeat,
  type RoomSnapshot,
  type RoomStatus,
} from "@backgammon/shared";

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const FINISHED_ROOM_TTL_MS = 10 * 60 * 1000;

interface InternalSeat extends RoomPlayerSeat {
  socketId: string | null;
  reconnectTimer: NodeJS.Timeout | null;
}

interface InternalRoom {
  roomCode: string;
  status: RoomStatus;
  isPrivate: boolean;
  forbidHomeHitAndRun: boolean;
  seats: Record<PlayerColor, InternalSeat | null>;
  seriesScore: Record<PlayerColor, number>;
  rematchVotes: Record<PlayerColor, boolean>;
  lastStarter: PlayerColor;
  gameState: GameState;
  diceOwner: PlayerColor;
  rollId: number;
  turnDeadline: number | null;
  turnTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  endReason: RoomEndReason | null;
  lastAction: RoomActionEvent | null;
}

interface QueueEntry {
  socketId: string;
  player: OnlinePlayerIdentity;
  forbidHomeHitAndRun: boolean;
  enqueuedAt: number;
}

export interface RoomManagerCallbacks {
  onEmitEmote: (socketIds: string[], payload: EmoteEvent) => void;
  onEmitRoomState: (socketIds: string[], snapshot: RoomSnapshot) => void;
  onEmitMatched: (
    socketId: string,
    payload: { roomCode: string; yourColor: PlayerColor; snapshot: RoomSnapshot }
  ) => void;
  onEmitRoomClosed: (socketIds: string[], payload: { roomCode: string; reason: string }) => void;
  onEmitQueueStatus: (
    socketId: string,
    payload: { inQueue: boolean; waitingCount: number }
  ) => void;
}

function sanitizeIdentity(raw: OnlinePlayerIdentity): OnlinePlayerIdentity | null {
  const playerId = raw?.playerId?.trim();
  if (!playerId || playerId.length > 80) return null;

  const nameCheck = validateUsername(raw.username ?? "");
  const username = nameCheck.valid ? nameCheck.cleaned : "Guest";
  const avatarId = isAvatarId(raw.avatarId) ? raw.avatarId : "crown";

  return { playerId, username, avatarId };
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketToRoom = new Map<string, { roomCode: string; color: PlayerColor }>();
  private readonly queue: QueueEntry[] = [];
  private readonly lastEmoteAt = new Map<string, number>();
  private readonly callbacks: RoomManagerCallbacks;

  constructor(callbacks: RoomManagerCallbacks) {
    this.callbacks = callbacks;
  }

  public getMetrics(): { activeRooms: number; queueSize: number } {
    return {
      activeRooms: this.rooms.size,
      queueSize: this.queue.length,
    };
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 40; attempt++) {
      let code = "";
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error("Could not allocate a unique room code");
  }

  private toSnapshot(room: InternalRoom): RoomSnapshot {
    const mapSeat = (seat: InternalSeat | null): RoomPlayerSeat | null => {
      if (!seat) return null;
      return {
        playerId: seat.playerId,
        username: seat.username,
        avatarId: seat.avatarId,
        color: seat.color,
        connected: seat.connected,
        disconnectedAt: seat.disconnectedAt,
      };
    };

    return {
      roomCode: room.roomCode,
      status: room.status,
      isPrivate: room.isPrivate,
      forbidHomeHitAndRun: room.forbidHomeHitAndRun,
      seats: {
        ivory: mapSeat(room.seats.ivory),
        obsidian: mapSeat(room.seats.obsidian),
      },
      seriesScore: { ...room.seriesScore },
      rematchVotes: { ...room.rematchVotes },
      gameState: room.gameState,
      diceOwner: room.diceOwner,
      rollId: room.rollId,
      turnDeadline: room.turnDeadline,
      turnDurationMs: TURN_DURATION_MS,
      reconnectGraceMs: RECONNECT_GRACE_MS,
      endReason: room.endReason,
      lastAction: room.lastAction,
    };
  }

  private getRoomSocketIds(room: InternalRoom): string[] {
    const ids: string[] = [];
    if (room.seats.ivory?.socketId) ids.push(room.seats.ivory.socketId);
    if (room.seats.obsidian?.socketId) ids.push(room.seats.obsidian.socketId);
    return ids;
  }

  private broadcastRoom(room: InternalRoom): void {
    const socketIds = this.getRoomSocketIds(room);
    if (socketIds.length === 0) return;
    this.callbacks.onEmitRoomState(socketIds, this.toSnapshot(room));
  }

  private clearTurnTimer(room: InternalRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    room.turnDeadline = null;
  }

  private scheduleTurnTimer(room: InternalRoom): void {
    this.clearTurnTimer(room);
    if (room.status !== "playing" || room.gameState.phase === "game_over") return;

    const activeColor = room.gameState.currentTurn;
    room.turnDeadline = Date.now() + TURN_DURATION_MS;

    room.turnTimer = setTimeout(() => {
      if (room.status !== "playing" || room.gameState.currentTurn !== activeColor) {
        return;
      }
      this.finishByForfeit(room, activeColor, "timeout");
    }, TURN_DURATION_MS);
  }

  private scheduleRoomCleanup(room: InternalRoom): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
      this.destroyRoom(room.roomCode, "Room expired");
    }, FINISHED_ROOM_TTL_MS);
  }

  private clearSeatTimers(seat: InternalSeat | null): void {
    if (seat?.reconnectTimer) {
      clearTimeout(seat.reconnectTimer);
      seat.reconnectTimer = null;
    }
  }

  private finishByForfeit(
    room: InternalRoom,
    loser: PlayerColor,
    reason: Exclude<RoomEndReason, "normal">
  ): void {
    if (room.status !== "playing") return;

    const winner = getOpponent(loser);
    this.clearTurnTimer(room);
    this.clearSeatTimers(room.seats.ivory);
    this.clearSeatTimers(room.seats.obsidian);

    room.gameState = {
      ...room.gameState,
      phase: "game_over",
      winner,
      winType: "single",
      remainingDice: [],
    };
    room.status = "finished";
    room.endReason = reason;
    room.rematchVotes = { ivory: false, obsidian: false };
    room.seriesScore[winner] += 1;
    room.lastAction =
      reason === "resignation"
        ? { type: "resign", actor: loser }
        : reason === "timeout"
          ? { type: "timeout", actor: loser }
          : { type: "abandon", actor: loser };

    this.broadcastRoom(room);
    this.scheduleRoomCleanup(room);
  }

  private destroyRoom(roomCode: string, reason: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    this.clearTurnTimer(room);
    this.clearSeatTimers(room.seats.ivory);
    this.clearSeatTimers(room.seats.obsidian);
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    const sockets = this.getRoomSocketIds(room);
    for (const sid of sockets) {
      this.socketToRoom.delete(sid);
    }

    this.rooms.delete(roomCode);
    if (sockets.length > 0) {
      this.callbacks.onEmitRoomClosed(sockets, { roomCode, reason });
    }
  }

  public leaveQueue(socketId: string): void {
    const idx = this.queue.findIndex((entry) => entry.socketId === socketId);
    if (idx === -1) return;
    this.queue.splice(idx, 1);
    this.callbacks.onEmitQueueStatus(socketId, {
      inQueue: false,
      waitingCount: this.queue.length,
    });
  }

  public createPrivateRoom(
    socketId: string,
    rawPlayer: OnlinePlayerIdentity,
    forbidHomeHitAndRun: boolean
  ): RoomAck {
    const player = sanitizeIdentity(rawPlayer);
    if (!player) return { ok: false, error: "Invalid player profile" };

    this.leaveQueue(socketId);
    this.leaveRoom(socketId);

    const roomCode = this.generateRoomCode();
    const room: InternalRoom = {
      roomCode,
      status: "waiting",
      isPrivate: true,
      forbidHomeHitAndRun,
      seats: {
        ivory: {
          ...player,
          color: "ivory",
          connected: true,
          disconnectedAt: null,
          socketId,
          reconnectTimer: null,
        },
        obsidian: null,
      },
      seriesScore: { ivory: 0, obsidian: 0 },
      rematchVotes: { ivory: false, obsidian: false },
      lastStarter: "ivory",
      gameState: createInitialState("ivory", forbidHomeHitAndRun),
      diceOwner: "ivory",
      rollId: 0,
      turnDeadline: null,
      turnTimer: null,
      cleanupTimer: null,
      endReason: null,
      lastAction: null,
    };

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(socketId, { roomCode, color: "ivory" });

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, roomCode, yourColor: "ivory", snapshot };
  }

  public joinRoom(
    socketId: string,
    rawCode: string,
    rawPlayer: OnlinePlayerIdentity
  ): RoomAck {
    const player = sanitizeIdentity(rawPlayer);
    if (!player) return { ok: false, error: "Invalid player profile" };

    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return { ok: false, error: "Enter a valid 6-character room code" };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Table "${code}" was not found or has closed` };
    }

    for (const color of ["ivory", "obsidian"] as const) {
      const seat = room.seats[color];
      if (seat && seat.playerId === player.playerId) {
        if (!seat.connected || seat.socketId === socketId) {
          return this.reattachSeat(socketId, room, seat, player);
        }
        return {
          ok: false,
          error:
            "You are already seated at this table. Open a Private/Incognito window to play against yourself.",
        };
      }
    }

    if (room.status !== "waiting" || room.seats.obsidian !== null) {
      return { ok: false, error: "This table is already full" };
    }

    this.leaveQueue(socketId);
    this.leaveRoom(socketId);

    room.seats.obsidian = {
      ...player,
      color: "obsidian",
      connected: true,
      disconnectedAt: null,
      socketId,
      reconnectTimer: null,
    };

    room.status = "playing";
    room.lastStarter = "ivory";
    room.rematchVotes = { ivory: false, obsidian: false };
    room.gameState = createInitialState("ivory", room.forbidHomeHitAndRun);
    room.diceOwner = "ivory";
    room.rollId = 0;
    room.endReason = null;
    room.lastAction = { type: "start" };

    this.socketToRoom.set(socketId, { roomCode: code, color: "obsidian" });
    this.scheduleTurnTimer(room);

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, roomCode: code, yourColor: "obsidian", snapshot };
  }

  public reconnectRoom(
    socketId: string,
    rawCode: string,
    rawPlayer: OnlinePlayerIdentity
  ): RoomAck {
    const player = sanitizeIdentity(rawPlayer);
    if (!player) return { ok: false, error: "Invalid player profile" };

    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: "Match no longer exists" };
    }

    for (const color of ["ivory", "obsidian"] as const) {
      const seat = room.seats[color];
      if (seat && seat.playerId === player.playerId) {
        return this.reattachSeat(socketId, room, seat, player);
      }
    }

    return { ok: false, error: "You are not a player in this match" };
  }

  private reattachSeat(
    socketId: string,
    room: InternalRoom,
    seat: InternalSeat,
    freshIdentity: OnlinePlayerIdentity
  ): RoomAck {
    this.leaveQueue(socketId);

    if (seat.socketId && seat.socketId !== socketId) {
      this.socketToRoom.delete(seat.socketId);
    }

    this.clearSeatTimers(seat);
    seat.socketId = socketId;
    seat.connected = true;
    seat.disconnectedAt = null;
    seat.username = freshIdentity.username;
    seat.avatarId = freshIdentity.avatarId;

    this.socketToRoom.set(socketId, { roomCode: room.roomCode, color: seat.color });

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, roomCode: room.roomCode, yourColor: seat.color, snapshot };
  }

  public joinQuickMatch(
    socketId: string,
    rawPlayer: OnlinePlayerIdentity,
    forbidHomeHitAndRun: boolean
  ): QueueAck {
    const player = sanitizeIdentity(rawPlayer);
    if (!player) return { ok: false, error: "Invalid player profile" };

    this.leaveRoom(socketId);
    this.leaveQueue(socketId);

    const matchIdx = this.queue.findIndex(
      (entry) =>
        entry.forbidHomeHitAndRun === forbidHomeHitAndRun &&
        entry.player.playerId !== player.playerId
    );

    if (matchIdx === -1) {
      this.queue.push({
        socketId,
        player,
        forbidHomeHitAndRun,
        enqueuedAt: Date.now(),
      });

      const waitingCount = this.queue.length;
      this.callbacks.onEmitQueueStatus(socketId, { inQueue: true, waitingCount });
      return { ok: true, status: "queued", waitingCount };
    }

    const opponentEntry = this.queue.splice(matchIdx, 1)[0]!;
    const roomCode = this.generateRoomCode();

    const newcomerIsIvory = randomInt(0, 2) === 0;
    const ivoryPlayer = newcomerIsIvory ? player : opponentEntry.player;
    const ivorySocket = newcomerIsIvory ? socketId : opponentEntry.socketId;
    const obsidianPlayer = newcomerIsIvory ? opponentEntry.player : player;
    const obsidianSocket = newcomerIsIvory ? opponentEntry.socketId : socketId;

    const room: InternalRoom = {
      roomCode,
      status: "playing",
      isPrivate: false,
      forbidHomeHitAndRun,
      seats: {
        ivory: {
          ...ivoryPlayer,
          color: "ivory",
          connected: true,
          disconnectedAt: null,
          socketId: ivorySocket,
          reconnectTimer: null,
        },
        obsidian: {
          ...obsidianPlayer,
          color: "obsidian",
          connected: true,
          disconnectedAt: null,
          socketId: obsidianSocket,
          reconnectTimer: null,
        },
      },
      seriesScore: { ivory: 0, obsidian: 0 },
      rematchVotes: { ivory: false, obsidian: false },
      lastStarter: "ivory",
      gameState: createInitialState("ivory", forbidHomeHitAndRun),
      diceOwner: "ivory",
      rollId: 0,
      turnDeadline: null,
      turnTimer: null,
      cleanupTimer: null,
      endReason: null,
      lastAction: { type: "start" },
    };

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(ivorySocket, { roomCode, color: "ivory" });
    this.socketToRoom.set(obsidianSocket, { roomCode, color: "obsidian" });
    this.scheduleTurnTimer(room);

    const snapshot = this.toSnapshot(room);
    const opponentColor: PlayerColor = newcomerIsIvory ? "obsidian" : "ivory";
    const newcomerColor: PlayerColor = newcomerIsIvory ? "ivory" : "obsidian";

    this.callbacks.onEmitMatched(opponentEntry.socketId, {
      roomCode,
      yourColor: opponentColor,
      snapshot,
    });
    this.callbacks.onEmitRoomState([ivorySocket, obsidianSocket], snapshot);

    return {
      ok: true,
      status: "matched",
      roomCode,
      yourColor: newcomerColor,
      snapshot,
    };
  }

  public leaveRoom(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;

    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    if (room.status === "waiting") {
      this.destroyRoom(room.roomCode, "Host closed the waiting table");
      return;
    }

    if (room.status === "playing") {
      const seat = room.seats[binding.color];
      if (seat) {
        this.clearSeatTimers(seat);
        seat.connected = false;
        seat.socketId = null;
      }
      this.finishByForfeit(room, binding.color, "resignation");
      return;
    }

    // Finished room: notify remaining opponent immediately so rematch UI updates
    const seat = room.seats[binding.color];
    if (seat) {
      seat.connected = false;
      seat.socketId = null;
      seat.disconnectedAt = Date.now();
    }
    room.rematchVotes[binding.color] = false;

    if (this.getRoomSocketIds(room).length === 0) {
      this.destroyRoom(room.roomCode, "All players left");
    } else {
      this.broadcastRoom(room);
    }
  }

  public handleDisconnect(socketId: string): void {
    this.lastEmoteAt.delete(socketId);
    this.leaveQueue(socketId);

    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;

    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const seat = room.seats[binding.color];
    if (!seat || seat.socketId !== socketId) return;

    seat.socketId = null;
    seat.connected = false;
    seat.disconnectedAt = Date.now();

    if (room.status === "waiting") {
      seat.reconnectTimer = setTimeout(() => {
        if (!seat.connected) {
          this.destroyRoom(room.roomCode, "Host disconnected");
        }
      }, RECONNECT_GRACE_MS);
      return;
    }

    if (room.status === "playing") {
      this.broadcastRoom(room);
      seat.reconnectTimer = setTimeout(() => {
        if (!seat.connected && room.status === "playing") {
          this.finishByForfeit(room, seat.color, "abandonment");
        }
      }, RECONNECT_GRACE_MS);
      return;
    }

    room.rematchVotes[binding.color] = false;
    if (this.getRoomSocketIds(room).length === 0) {
      this.destroyRoom(room.roomCode, "All players disconnected");
    } else {
      this.broadcastRoom(room);
    }
  }

  private getAuthorizedTurnContext(
    socketId: string
  ): { room: InternalRoom; color: PlayerColor } | { error: string } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { error: "You are not seated at an online table" };

    const room = this.rooms.get(binding.roomCode);
    if (!room) return { error: "Room not found" };
    if (room.status !== "playing") return { error: "Match is not active" };
    if (room.gameState.currentTurn !== binding.color) {
      return { error: "It is not your turn" };
    }

    return { room, color: binding.color };
  }

  public handleRoll(socketId: string): ActionAck {
    const ctx = this.getAuthorizedTurnContext(socketId);
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const { room, color } = ctx;
    if (room.gameState.phase !== "waiting_for_roll") {
      return { ok: false, error: "Dice have already been rolled" };
    }

    const next = rollDice(room.gameState);
    const rolledDice = next.dice;
    const autoPassed = next.phase === "waiting_for_roll";

    room.gameState = next;
    room.diceOwner = color;
    room.rollId += 1;
    room.lastAction = rolledDice
      ? { type: "roll", actor: color, dice: rolledDice, autoPassed }
      : null;

    if (autoPassed) {
      this.scheduleTurnTimer(room);
    }

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, snapshot };
  }

  public handleMove(socketId: string, moves: readonly Move[]): ActionAck {
    const ctx = this.getAuthorizedTurnContext(socketId);
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const { room, color } = ctx;
    if (room.gameState.phase !== "moving") {
      return { ok: false, error: "Roll the dice before moving" };
    }
    if (!Array.isArray(moves) || moves.length === 0 || moves.length > 4) {
      return { ok: false, error: "Invalid move sequence" };
    }

    let nextState = room.gameState;
    const validatedMoves: Move[] = [];

    try {
      for (const mv of moves) {
        nextState = applyMove(nextState, mv);
        const applied = nextState.turnMoves[nextState.turnMoves.length - 1];
        if (applied) validatedMoves.push(applied);
        if (nextState.phase === "game_over") break;
      }
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Illegal move",
      };
    }

    room.gameState = nextState;
    room.lastAction = { type: "move", actor: color, moves: validatedMoves };

    if (nextState.phase === "game_over" && nextState.winner && nextState.winType) {
      this.clearTurnTimer(room);
      room.status = "finished";
      room.endReason = "normal";
      room.rematchVotes = { ivory: false, obsidian: false };
      room.seriesScore[nextState.winner] += getWinPoints(nextState.winType);
      this.scheduleRoomCleanup(room);
    }

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, snapshot };
  }

  public handleUndo(socketId: string): ActionAck {
    const ctx = this.getAuthorizedTurnContext(socketId);
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const { room, color } = ctx;
    if (room.gameState.phase !== "moving" || room.gameState.turnHistory.length === 0) {
      return { ok: false, error: "Nothing to undo" };
    }

    room.gameState = undoLastMove(room.gameState);
    room.lastAction = { type: "undo", actor: color };

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, snapshot };
  }

  public handleConfirm(socketId: string): ActionAck {
    const ctx = this.getAuthorizedTurnContext(socketId);
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const { room, color } = ctx;
    if (!canConfirmTurn(room.gameState)) {
      return { ok: false, error: "Finish all playable dice before confirming" };
    }

    room.gameState = confirmTurn(room.gameState);
    room.lastAction = { type: "confirm", actor: color };
    this.scheduleTurnTimer(room);

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, snapshot };
  }

  public handleResign(socketId: string): ActionAck {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { ok: false, error: "Not in a room" };

    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== "playing") {
      return { ok: false, error: "No active match to resign" };
    }

    this.finishByForfeit(room, binding.color, "resignation");
    return { ok: true, snapshot: this.toSnapshot(room) };
  }

  public handleRematch(socketId: string): ActionAck {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { ok: false, error: "Not seated at an online table" };

    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== "finished") {
      return { ok: false, error: "Match is not finished yet" };
    }

    const oppColor = getOpponent(binding.color);
    const oppSeat = room.seats[oppColor];
    if (!oppSeat || !oppSeat.connected) {
      return { ok: false, error: "Opponent has left the table" };
    }

    room.rematchVotes[binding.color] = true;

    // Start the next game in the series as soon as both players agree
    if (room.rematchVotes.ivory && room.rematchVotes.obsidian) {
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }

      const nextStarter = getOpponent(room.lastStarter);
      room.lastStarter = nextStarter;
      room.status = "playing";
      room.endReason = null;
      room.rematchVotes = { ivory: false, obsidian: false };
      room.gameState = createInitialState(nextStarter, room.forbidHomeHitAndRun);
      room.diceOwner = nextStarter;
      room.rollId = 0;
      room.lastAction = { type: "rematch", starter: nextStarter };

      this.scheduleTurnTimer(room);
    }

    const snapshot = this.toSnapshot(room);
    this.broadcastRoom(room);
    return { ok: true, snapshot };
  }

  public handleEmote(socketId: string, rawEmoteId: EmoteId): EmoteAck {
  if (!isEmoteId(rawEmoteId)) {
    return { ok: false, error: "Unknown emote" };
  }

  const binding = this.socketToRoom.get(socketId);
  if (!binding) {
    return { ok: false, error: "Join a match to send emotes" };
  }

  const room = this.rooms.get(binding.roomCode);
  if (!room || room.status === "waiting") {
    return { ok: false, error: "Waiting for opponent to join" };
  }

  const now = Date.now();
  const prevSent = this.lastEmoteAt.get(socketId) ?? 0;
  const elapsed = now - prevSent;
  if (elapsed < EMOTE_COOLDOWN_MS) {
    return {
      ok: false,
      error: "Emote cooling down",
      retryAfterMs: EMOTE_COOLDOWN_MS - elapsed,
    };
  }

  this.lastEmoteAt.set(socketId, now);
  const seat = room.seats[binding.color];
  const event: EmoteEvent = {
    id: randomUUID(),
    sender: binding.color,
    senderName: seat?.username ?? binding.color,
    emoteId: rawEmoteId,
    sentAt: now,
  };

  this.callbacks.onEmitEmote(this.getRoomSocketIds(room), event);
  return { ok: true, event };
}
}