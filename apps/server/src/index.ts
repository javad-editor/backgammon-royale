import Fastify from "fastify";
import cors from "@fastify/cors";
import { Server as SocketIOServer } from "socket.io";
import {
  getEngineHealth,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@backgammon/shared";
import { RoomManager } from "./roomManager.ts";

const PORT = Number(process.env.PORT ?? 4000);
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: CLIENT_ORIGINS,
  credentials: true,
});

const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(app.server, {
  cors: {
    origin: CLIENT_ORIGINS,
    credentials: true,
  },
});

const roomManager = new RoomManager({
  onEmitEmote(socketIds, payload) {
    for (const sid of socketIds) {
      io.to(sid).emit("room:emote", payload);
    }
  },
  onEmitRoomState(socketIds, snapshot) {
    for (const sid of socketIds) {
      io.to(sid).emit("room:state", snapshot);
    }
  },
  onEmitMatched(socketId, payload) {
    io.to(socketId).emit("room:matched", payload);
  },
  onEmitRoomClosed(socketIds, payload) {
    for (const sid of socketIds) {
      io.to(sid).emit("room:closed", payload);
    }
  },
  onEmitQueueStatus(socketId, payload) {
    io.to(socketId).emit("queue:status", payload);
  },
});

app.get("/health", async () => ({
  service: "backgammon-royale-server",
  ...getEngineHealth(),
  ...roomManager.getMetrics(),
  timestamp: new Date().toISOString(),
}));

io.on("connection", (socket) => {
  app.log.info({ socketId: socket.id }, "Client connected");
  socket.emit("server:ready", getEngineHealth());

  socket.on("room:create", (payload, ack) => {
    const res = roomManager.createPrivateRoom(
      socket.id,
      payload.player,
      Boolean(payload.forbidHomeHitAndRun)
    );
    ack(res);
  });

  socket.on("room:join", (payload, ack) => {
    const res = roomManager.joinRoom(socket.id, payload.roomCode, payload.player);
    ack(res);
  });

  socket.on("room:reconnect", (payload, ack) => {
    const res = roomManager.reconnectRoom(socket.id, payload.roomCode, payload.player);
    ack(res);
  });

  socket.on("room:leave", () => {
    roomManager.leaveRoom(socket.id);
  });

  socket.on("queue:join", (payload, ack) => {
    const res = roomManager.joinQuickMatch(
      socket.id,
      payload.player,
      Boolean(payload.forbidHomeHitAndRun)
    );
    ack(res);
  });

  socket.on("queue:leave", () => {
    roomManager.leaveQueue(socket.id);
  });

  socket.on("game:roll", (ack) => {
    const res = roomManager.handleRoll(socket.id);
    ack?.(res);
  });

  socket.on("game:move", (payload, ack) => {
    const res = roomManager.handleMove(socket.id, payload.moves);
    ack?.(res);
  });

  socket.on("game:undo", (ack) => {
    const res = roomManager.handleUndo(socket.id);
    ack?.(res);
  });

  socket.on("game:confirm", (ack) => {
    const res = roomManager.handleConfirm(socket.id);
    ack?.(res);
  });

  socket.on("game:resign", (ack) => {
    const res = roomManager.handleResign(socket.id);
    ack?.(res);
  });

  socket.on("game:rematch", (ack) => {
    const res = roomManager.handleRematch(socket.id);
    ack?.(res);
  });

  socket.on("game:emote", (payload, ack) => {
    const res = roomManager.handleEmote(socket.id, payload.emoteId);
    ack?.(res);
  });

  socket.on("disconnect", (reason) => {
    app.log.info({ socketId: socket.id, reason }, "Client disconnected");
    roomManager.handleDisconnect(socket.id);
  });
});

await app.listen({ port: PORT, host: "0.0.0.0" });