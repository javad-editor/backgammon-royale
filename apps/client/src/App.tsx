import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bot,
  Calculator,
  Crown,
  Flag,
  Globe,
  Hash,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  EMOTE_COOLDOWN_MS,
  EMOTE_DISPLAY_MS,
  applyMove,
  calculatePipCount,
  canConfirmTurn,
  chooseBotTurn,
  confirmTurn,
  createInitialState,
  getEngineHealth,
  getLegalMoves,
  getOpponent,
  getWinPoints,
  isValidRoomCode,
  normalizeRoomCode,
  rollDice,
  undoLastMove,
  type AvatarId,
  type BotDifficulty,
  type EmoteEvent,
  type EmoteId,
  type GameState,
  type MatchRecord,
  type Move,
  type OnlinePlayerIdentity,
  type PlayerColor,
  type PlayerProfile,
  type RoomEndReason,
  type RoomSnapshot,
  type SystemHealth,
} from "@backgammon/shared";
import { soundEngine } from "./audio/soundEngine";
import {
  BackgammonBoard,
  type ExternalMoveAnimation,
} from "./components/board/BackgammonBoard";
import { LocalVictoryModal } from "./components/board/LocalVictoryModal";
import {
  MatchSetupModal,
  type MatchConfig,
} from "./components/board/MatchSetupModal";
import { PlayerHUD } from "./components/board/PlayerHUD";
import { ResignConfirmModal } from "./components/board/ResignConfirmModal";
import { RotatePrompt } from "./components/board/RotatePrompt";
import { TurnControlPanel } from "./components/board/TurnControlPanel";
import { EmoteBubble } from "./components/emotes/EmoteBubble";
import { EmotePicker } from "./components/emotes/EmotePicker";
import { OnlineLobbyModal } from "./components/online/OnlineLobbyModal";
import { AvatarBadge } from "./components/profile/AvatarBadge";
import { OnboardingModal } from "./components/profile/OnboardingModal";
import { ProfileDrawer } from "./components/profile/ProfileDrawer";
import { useViewportMode } from "./hooks/useViewportMode";
import {
  getSavedRoomCode,
  multiplayerClient,
  saveActiveRoomCode,
} from "./services/multiplayerClient";
import { profileService } from "./services/profileService";
import { applyMovePath } from "./utils/movePaths";

interface LockableOrientation {
  lock?: (orientation: "landscape") => Promise<void>;
}

const SHOW_PIPS_STORAGE_KEY = "bg_royale_show_pips_v1";
const EMOTES_MUTED_STORAGE_KEY = "bg_royale_emotes_muted_v1";

const BOT_PERSONAS: Record<
  BotDifficulty,
  { name: string; label: string; avatar: AvatarId }
> = {
  casual: { name: "Arthur", label: "Bot · Casual", avatar: "compass" },
  club: { name: "Sofia", label: "Bot · Club", avatar: "diamond" },
  master: { name: "Viktor", label: "Bot · Master", avatar: "swords" },
};

const INITIAL_CONFIG: MatchConfig = {
  mode: "bot",
  botDifficulty: "club",
  humanColor: "ivory",
  localNames: { ivory: "Player 1", obsidian: "Player 2" },
  autoFlipLocal: false,
  forbidHomeHitAndRun: true,
};

function describeEndReason(reason: RoomEndReason | null, turns: number): string {
  switch (reason) {
    case "resignation":
      return `Decided by resignation on turn ${turns}`;
    case "timeout":
      return `Decided by clock expiration on turn ${turns}`;
    case "abandonment":
      return `Decided by disconnect after ${turns} turns`;
    default:
      return `Completed in ${turns} turns`;
  }
}

export function App() {
  const localEngine = getEngineHealth();
  const { isPhoneLandscape, isPhonePortrait } = useViewportMode();

  const [serverHealth, setServerHealth] = useState<SystemHealth | null>(null);
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(INITIAL_CONFIG);
  const [setupOpen, setSetupOpen] = useState(false);
  const [resignConfirmOpen, setResignConfirmOpen] = useState(false);

  // Player Profile & Match History State
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);

  // Online Multiplayer State
  const [onlineLobbyOpen, setOnlineLobbyOpen] = useState(false);
  const [inQueue, setInQueue] = useState(false);
  const [queueWaitingCount, setQueueWaitingCount] = useState(0);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<RoomSnapshot | null>(null);
  const [onlineColor, setOnlineColor] = useState<PlayerColor | null>(null);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number | null>(null);
  const [reconnectSecondsLeft, setReconnectSecondsLeft] = useState<number | null>(null);

  // Active Board State
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialState("ivory", INITIAL_CONFIG.forbidHomeHitAndRun)
  );
  const [seriesScore, setSeriesScore] = useState<Record<PlayerColor, number>>({
    ivory: 0,
    obsidian: 0,
  });

  const [rollId, setRollId] = useState(0);
  const [diceOwner, setDiceOwner] = useState<PlayerColor>("ivory");
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [perspective, setPerspective] = useState<PlayerColor>("ivory");
  const [showNumbers, setShowNumbers] = useState(true);
  const [showPips, setShowPips] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem(SHOW_PIPS_STORAGE_KEY) !== "false";
  });
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Royale Animated Emotes State
  const [activeEmotes, setActiveEmotes] = useState<
    Record<PlayerColor, { id: string; emoteId: EmoteId; senderName: string } | null>
  >({ ivory: null, obsidian: null });
  const [emotesMuted, setEmotesMuted] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(EMOTES_MUTED_STORAGE_KEY) === "true";
  });
  const [emoteCooldownUntil, setEmoteCooldownUntil] = useState(0);
  const [emoteCooldownSec, setEmoteCooldownSec] = useState(0);

  const emotesMutedRef = useRef(emotesMuted);
  emotesMutedRef.current = emotesMuted;
  const emoteTimersRef = useRef<Record<PlayerColor, number | null>>({
    ivory: null,
    obsidian: null,
  });
  const botLastEmoteAtRef = useRef(0);

  // Shared Opponent Flight Animation State
  const [externalMove, setExternalMove] = useState<ExternalMoveAnimation | null>(null);
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const externalMoveRef = useRef(externalMove);
  externalMoveRef.current = externalMove;

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const onlineRoomRef = useRef(onlineRoom);
  onlineRoomRef.current = onlineRoom;

  const onlineColorRef = useRef(onlineColor);
  onlineColorRef.current = onlineColor;

  const onlineMoveQueueRef = useRef<{ owner: PlayerColor; moves: Move[] } | null>(null);
  const pendingOnlineSnapshotRef = useRef<RoomSnapshot | null>(null);
  const botPlanRef = useRef<{ turnNumber: number; moves: Move[] } | null>(null);
  const externalMoveIdRef = useRef(0);
  const completedMoveIdRef = useRef(0);
  const scoredMatchRef = useRef(false);
  const pendingInviteCodeRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const isOnlineActive =
    onlineRoom !== null && onlineColor !== null && onlineRoom.status !== "waiting";
  const waitingRoom =
    onlineRoom !== null && onlineRoom.status === "waiting" ? onlineRoom : null;

  const botColor: PlayerColor | null =
    !isOnlineActive && matchConfig.mode === "bot"
      ? getOpponent(matchConfig.humanColor)
      : null;

  const isBotTurn =
    !isOnlineActive &&
    matchConfig.mode === "bot" &&
    gameState.phase !== "game_over" &&
    gameState.currentTurn === botColor;

  const isOnlineOpponentTurn =
    isOnlineActive &&
    onlineRoom.status === "playing" &&
    gameState.phase !== "game_over" &&
    gameState.currentTurn !== onlineColor;

  const isBoardLocked =
    isBotTurn ||
    isOnlineOpponentTurn ||
    externalMove !== null ||
    (isOnlineActive && onlineRoom.status !== "playing");

  const botPersona = BOT_PERSONAS[matchConfig.botDifficulty];
  const humanDisplayName = profile?.username ?? "You";

  const playerNames: Record<PlayerColor, string> = useMemo(() => {
    if (isOnlineActive && onlineRoom) {
      return {
        ivory: onlineRoom.seats.ivory?.username ?? "Ivory",
        obsidian: onlineRoom.seats.obsidian?.username ?? "Obsidian",
      };
    }
    if (matchConfig.mode === "bot") {
      return {
        ivory: matchConfig.humanColor === "ivory" ? humanDisplayName : botPersona.name,
        obsidian:
          matchConfig.humanColor === "obsidian" ? humanDisplayName : botPersona.name,
      };
    }
    return matchConfig.localNames;
  }, [
    botPersona.name,
    humanDisplayName,
    isOnlineActive,
    matchConfig.humanColor,
    matchConfig.localNames,
    matchConfig.mode,
    onlineRoom,
  ]);

  const playerSubtitles: Record<PlayerColor, string> = useMemo(() => {
    if (isOnlineActive && onlineColor) {
      return {
        ivory: onlineColor === "ivory" ? "Ivory · You" : "Ivory · Online",
        obsidian: onlineColor === "obsidian" ? "Obsidian · You" : "Obsidian · Online",
      };
    }
    if (matchConfig.mode === "bot") {
      return {
        ivory: matchConfig.humanColor === "ivory" ? "Ivory · You" : botPersona.label,
        obsidian:
          matchConfig.humanColor === "obsidian" ? "Obsidian · You" : botPersona.label,
      };
    }
    return {
      ivory: "Ivory · Local",
      obsidian: "Obsidian · Local",
    };
  }, [botPersona.label, isOnlineActive, matchConfig.humanColor, matchConfig.mode, onlineColor]);

  const playerAvatars: Record<PlayerColor, AvatarId | undefined> = useMemo(() => {
    if (isOnlineActive && onlineRoom) {
      return {
        ivory: onlineRoom.seats.ivory?.avatarId,
        obsidian: onlineRoom.seats.obsidian?.avatarId,
      };
    }
    if (matchConfig.mode === "bot") {
      return {
        ivory:
          matchConfig.humanColor === "ivory" ? profile?.avatarId : botPersona.avatar,
        obsidian:
          matchConfig.humanColor === "obsidian" ? profile?.avatarId : botPersona.avatar,
      };
    }
    return { ivory: undefined, obsidian: undefined };
  }, [
    botPersona.avatar,
    isOnlineActive,
    matchConfig.humanColor,
    matchConfig.mode,
    onlineRoom,
    profile?.avatarId,
  ]);

  const playerDisconnected: Record<PlayerColor, boolean> = useMemo(() => {
    if (!isOnlineActive || !onlineRoom) {
      return { ivory: false, obsidian: false };
    }
    return {
      ivory: onlineRoom.seats.ivory !== null && !onlineRoom.seats.ivory.connected,
      obsidian: onlineRoom.seats.obsidian !== null && !onlineRoom.seats.obsidian.connected,
    };
  }, [isOnlineActive, onlineRoom]);

  const onlineOpponentColor: PlayerColor | null =
    isOnlineActive && onlineColor ? getOpponent(onlineColor) : null;
  const onlineOpponentSeat =
    isOnlineActive && onlineRoom && onlineOpponentColor
      ? onlineRoom.seats[onlineOpponentColor]
      : null;

  const topPlayer: PlayerColor = perspective === "ivory" ? "obsidian" : "ivory";
  const bottomPlayer: PlayerColor = perspective;

  const showBanner = useCallback((message: string) => {
    setBannerMessage(message);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerMessage(null);
    }, 2800);
  }, []);

  const getOnlineIdentity = useCallback((): OnlinePlayerIdentity | null => {
    const p = profileRef.current;
    if (!p) return null;
    return {
      playerId: p.id,
      username: p.username,
      avatarId: p.avatarId,
    };
  }, []);

  const displayEmote = useCallback(
    (
      sender: PlayerColor,
      emoteId: EmoteId,
      senderName: string,
      id = `${Date.now()}-${Math.random()}`
    ) => {
      const existingTimer = emoteTimersRef.current[sender];
      if (existingTimer !== null) {
        window.clearTimeout(existingTimer);
      }

      setActiveEmotes((prev) => ({
        ...prev,
        [sender]: { id, emoteId, senderName },
      }));
      soundEngine.playEmote(emoteId);

      emoteTimersRef.current[sender] = window.setTimeout(() => {
        setActiveEmotes((prev) =>
          prev[sender]?.id === id ? { ...prev, [sender]: null } : prev
        );
        emoteTimersRef.current[sender] = null;
      }, EMOTE_DISPLAY_MS);
    },
    []
  );

  // Organic contextual Bot emote reactions (respects Mute Emotes + 10s cooldown)
  const maybeTriggerBotEmote = useCallback(
    (emoteId: EmoteId, chance: number, delayMs = 320) => {
      if (isOnlineActive || matchConfig.mode !== "bot" || !botColor) return;
      if (emotesMutedRef.current) return;
      const now = Date.now();
      if (now - botLastEmoteAtRef.current < 4_500) return;
      if (Math.random() > chance) return;

      botLastEmoteAtRef.current = now;
      const name = botPersona.name;
      const color = botColor;
      window.setTimeout(() => {
        if (emotesMutedRef.current) return;
        displayEmote(color, emoteId, name);
      }, delayMs);
    },
    [botColor, botPersona.name, displayEmote, isOnlineActive, matchConfig.mode]
  );

  const toggleMuteEmotes = useCallback(() => {
    setEmotesMuted((prev) => {
      const next = !prev;
      window.localStorage.setItem(EMOTES_MUTED_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const handleSendEmote = useCallback(
    (emoteId: EmoteId) => {
      const now = Date.now();
      if (now < emoteCooldownUntil) return;

      setEmoteCooldownUntil(now + EMOTE_COOLDOWN_MS);

      if (isOnlineActive) {
        void multiplayerClient.sendEmote(emoteId).then((res) => {
          if (!res.ok) {
            if (res.retryAfterMs) {
              setEmoteCooldownUntil(Date.now() + res.retryAfterMs);
            }
            showBanner(res.error);
          }
        });
        return;
      }

      const sender: PlayerColor =
        matchConfig.mode === "bot"
          ? matchConfig.humanColor
          : gameStateRef.current.currentTurn;
      displayEmote(sender, emoteId, playerNames[sender]);

      if (matchConfig.mode === "bot") {
        const replyMap: Record<EmoteId, EmoteId> = {
          crown_tip: "crown_tip",
          cheers: "cheers",
          applause: "crown_tip",
          laugh: "shades",
          shades: "laugh",
          sweat: "shades",
          shock: "laugh",
          steam: "cheers",
        };
        maybeTriggerBotEmote(replyMap[emoteId], 0.85, 750);
      }
    },
    [
      displayEmote,
      emoteCooldownUntil,
      isOnlineActive,
      matchConfig.humanColor,
      matchConfig.mode,
      maybeTriggerBotEmote,
      playerNames,
      showBanner,
    ]
  );

  // Emote cooldown ticker
  useEffect(() => {
    if (emoteCooldownUntil <= Date.now()) {
      setEmoteCooldownSec(0);
      return;
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((emoteCooldownUntil - Date.now()) / 1000));
      setEmoteCooldownSec(left);
    };
    tick();
    const interval = window.setInterval(tick, 200);
    return () => window.clearInterval(interval);
  }, [emoteCooldownUntil]);

  // Clean up emote bubble timers on unmount
  useEffect(() => {
    return () => {
      if (emoteTimersRef.current.ivory !== null) {
        window.clearTimeout(emoteTimersRef.current.ivory);
      }
      if (emoteTimersRef.current.obsidian !== null) {
        window.clearTimeout(emoteTimersRef.current.obsidian);
      }
    };
  }, []);

  // Capture ?room=XXXXXX invite link from URL on initial mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawCode = params.get("room");
    if (rawCode) {
      const normalized = normalizeRoomCode(rawCode);
      if (isValidRoomCode(normalized)) {
        pendingInviteCodeRef.current = normalized;
      }
      params.delete("room");
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  // Load existing profile + recent match history on startup
  useEffect(() => {
    let active = true;
    profileService
      .load()
      .then((bundle) => {
        if (!active) return;
        setProfile(bundle.profile);
        setMatchHistory(bundle.matches);
        setProfileLoaded(true);
      })
      .catch(() => {
        if (active) setProfileLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync authoritative room snapshot from server
  const applyIncomingRoomSnapshot = useCallback(
    (snapshot: RoomSnapshot, explicitColor?: PlayerColor) => {
      const myColor = explicitColor ?? onlineColorRef.current;
      onlineRoomRef.current = snapshot;
      setOnlineRoom(snapshot);
      setSeriesScore(snapshot.seriesScore);

      if (snapshot.status === "waiting") {
        setOnlineLobbyOpen(true);
        return;
      }

      setOnlineLobbyOpen(false);
      setInQueue(false);
      if (snapshot.status !== "playing") {
        setResignConfirmOpen(false);
      }

      const action = snapshot.lastAction;

      if (
        action &&
        action.type === "move" &&
        myColor !== null &&
        action.actor !== myColor &&
        action.moves.length > 0
      ) {
        pendingOnlineSnapshotRef.current = snapshot;
        const existingQueue = onlineMoveQueueRef.current?.moves ?? [];
        onlineMoveQueueRef.current = {
          owner: action.actor,
          moves: [...existingQueue, ...action.moves],
        };
        return;
      }

      onlineMoveQueueRef.current = null;
      pendingOnlineSnapshotRef.current = null;
      externalMoveRef.current = null;
      setExternalMove(null);

      gameStateRef.current = snapshot.gameState;
      setGameState(snapshot.gameState);
      setDiceOwner(snapshot.diceOwner);
      setRollId(snapshot.rollId);

      if (!action) return;

      if (action.type === "start") {
        scoredMatchRef.current = false;
        if (myColor) setPerspective(myColor);
        showBanner("Match live — Ivory rolls first");
      } else if (action.type === "rematch") {
        scoredMatchRef.current = false;
        soundEngine.playCheckerMove();
        const starterName = snapshot.seats[action.starter]?.username ?? action.starter;
        showBanner(`Rematch started — ${starterName} rolls first`);
      } else if (action.type === "roll") {
        soundEngine.playDiceRoll();
        if (action.autoPassed) {
          const actorName = snapshot.seats[action.actor]?.username ?? action.actor;
          window.setTimeout(() => soundEngine.playTurnPass(), 260);
          showBanner(
            `No legal moves for ${actorName} (${action.dice[0]}-${action.dice[1]}) — Turn passed`
          );
        }
      } else if (action.type === "undo" && action.actor !== myColor) {
        soundEngine.playUndo();
      } else if (action.type === "confirm" && action.actor !== myColor) {
        soundEngine.playCheckerMove();
      } else if (
        action.type === "resign" ||
        action.type === "timeout" ||
        action.type === "abandon"
      ) {
        soundEngine.playVictory();
      }
    },
    [showBanner]
  );

  // Unified Socket.io event bindings & automatic mid-game reconnection
  useEffect(() => {
    const socket = multiplayerClient.socket();

    const onServerReady = (payload: SystemHealth) => {
      setServerHealth(payload);

      const savedCode = getSavedRoomCode();
      const identity = getOnlineIdentity();
      if (savedCode && identity && !onlineRoomRef.current) {
        void multiplayerClient.reconnectRoom(savedCode, identity).then((res) => {
          if (res.ok) {
            onlineColorRef.current = res.yourColor;
            setOnlineColor(res.yourColor);
            setPerspective(res.yourColor);
            applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
            showBanner("Reconnected to your match");
          }
        });
      }
    };

    const onDisconnect = () => {
      setServerHealth(null);
    };

    const onRoomState = (snapshot: RoomSnapshot) => {
      applyIncomingRoomSnapshot(snapshot);
    };

    const onRoomMatched = (payload: {
      roomCode: string;
      yourColor: PlayerColor;
      snapshot: RoomSnapshot;
    }) => {
      saveActiveRoomCode(payload.roomCode);
      onlineColorRef.current = payload.yourColor;
      setOnlineColor(payload.yourColor);
      setPerspective(payload.yourColor);
      setInQueue(false);
      applyIncomingRoomSnapshot(payload.snapshot, payload.yourColor);
    };

    const onRoomClosed = (payload: { roomCode: string; reason: string }) => {
      if (onlineRoomRef.current?.roomCode !== payload.roomCode) return;
      saveActiveRoomCode(null);
      onlineRoomRef.current = null;
      onlineColorRef.current = null;
      setOnlineRoom(null);
      setOnlineColor(null);
      setResignConfirmOpen(false);
      showBanner(payload.reason);
    };

    const onQueueStatus = (payload: { inQueue: boolean; waitingCount: number }) => {
      setInQueue(payload.inQueue);
      setQueueWaitingCount(payload.waitingCount);
    };

    const onRoomEmote = (payload: EmoteEvent) => {
      const myColor = onlineColorRef.current;
      if (myColor !== null && payload.sender !== myColor && emotesMutedRef.current) {
        return;
      }
      displayEmote(payload.sender, payload.emoteId, payload.senderName, payload.id);
    };

    socket.on("server:ready", onServerReady);
    socket.on("disconnect", onDisconnect);
    socket.on("room:state", onRoomState);
    socket.on("room:matched", onRoomMatched);
    socket.on("room:closed", onRoomClosed);
    socket.on("queue:status", onQueueStatus);
    socket.on("room:emote", onRoomEmote);

    return () => {
      socket.off("server:ready", onServerReady);
      socket.off("disconnect", onDisconnect);
      socket.off("room:state", onRoomState);
      socket.off("room:matched", onRoomMatched);
      socket.off("room:closed", onRoomClosed);
      socket.off("queue:status", onQueueStatus);
      socket.off("room:emote", onRoomEmote);
    };
  }, [applyIncomingRoomSnapshot, displayEmote, getOnlineIdentity, showBanner]);

  // Auto-join ?room=CODE invite link OR reconnect saved room once profile + server are ready
  useEffect(() => {
    if (!profile || !serverHealth) return;

    const inviteCode = pendingInviteCodeRef.current;
    if (inviteCode) {
      pendingInviteCodeRef.current = null;
      const identity: OnlinePlayerIdentity = {
        playerId: profile.id,
        username: profile.username,
        avatarId: profile.avatarId,
      };
      void multiplayerClient.joinRoom(inviteCode, identity).then((res) => {
        if (res.ok) {
          onlineColorRef.current = res.yourColor;
          setOnlineColor(res.yourColor);
          setPerspective(res.yourColor);
          applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
        } else {
          setOnlineError(res.error);
          setOnlineLobbyOpen(true);
        }
      });
      return;
    }

    const savedCode = getSavedRoomCode();
    if (savedCode && !onlineRoomRef.current) {
      const identity: OnlinePlayerIdentity = {
        playerId: profile.id,
        username: profile.username,
        avatarId: profile.avatarId,
      };
      void multiplayerClient.reconnectRoom(savedCode, identity).then((res) => {
        if (res.ok) {
          onlineColorRef.current = res.yourColor;
          setOnlineColor(res.yourColor);
          setPerspective(res.yourColor);
          applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
          showBanner("Restored your live match");
        }
      });
    }
  }, [applyIncomingRoomSnapshot, profile, serverHealth, showBanner]);

  // Live 1-second turn clock ticker for active online matches
  useEffect(() => {
    if (!isOnlineActive || !onlineRoom?.turnDeadline || onlineRoom.status !== "playing") {
      setTurnSecondsLeft(null);
      return;
    }

    const update = () => {
      const remaining = Math.max(
        0,
        Math.ceil((onlineRoom.turnDeadline! - Date.now()) / 1000)
      );
      setTurnSecondsLeft(remaining);
    };

    update();
    const interval = window.setInterval(update, 250);
    return () => window.clearInterval(interval);
  }, [isOnlineActive, onlineRoom?.status, onlineRoom?.turnDeadline]);

  // Live opponent reconnect grace countdown ticker
  useEffect(() => {
    if (
      !isOnlineActive ||
      !onlineRoom ||
      onlineRoom.status !== "playing" ||
      !onlineOpponentSeat ||
      onlineOpponentSeat.connected ||
      !onlineOpponentSeat.disconnectedAt
    ) {
      setReconnectSecondsLeft(null);
      return;
    }

    const deadline = onlineOpponentSeat.disconnectedAt + onlineRoom.reconnectGraceMs;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setReconnectSecondsLeft(remaining);
    };

    update();
    const interval = window.setInterval(update, 500);
    return () => window.clearInterval(interval);
  }, [isOnlineActive, onlineOpponentSeat, onlineRoom]);

  // Award offline series points AND persist completed Bot + Online matches to Supabase
  useEffect(() => {
    if (gameState.phase === "game_over" && gameState.winner && gameState.winType) {
      if (!scoredMatchRef.current) {
        scoredMatchRef.current = true;
        const pts = getWinPoints(gameState.winType);
        const winner = gameState.winner;

        if (!isOnlineActive) {
          setSeriesScore((prev) => ({
            ...prev,
            [winner]: prev[winner] + pts,
          }));
        }

        const activeProfile = profileRef.current;
        if (!activeProfile) return;

        if (isOnlineActive && onlineRoom && onlineColor) {
          const oppColor = getOpponent(onlineColor);
          const oppSeat = onlineRoom.seats[oppColor];
          const didWin = winner === onlineColor;

          void profileService
            .recordMatch(activeProfile, {
              mode: "online",
              opponentName: oppSeat?.username ?? "Online Opponent",
              opponentAvatar: oppSeat?.avatarId ?? "shield",
              playerColor: onlineColor,
              result: didWin ? "win" : "loss",
              winType: gameState.winType,
              points: pts,
              turns: gameState.turnNumber,
            })
            .then(({ profile: updatedProfile, match }) => {
              setProfile(updatedProfile);
              setMatchHistory((prev) => [match, ...prev].slice(0, 25));
            })
            .catch(() => {});
        } else if (matchConfig.mode === "bot") {
          const didHumanWin = winner === matchConfig.humanColor;
          void profileService
            .recordMatch(activeProfile, {
              mode: "bot",
              opponentName: `${botPersona.name} (${matchConfig.botDifficulty})`,
              opponentAvatar: botPersona.avatar,
              playerColor: matchConfig.humanColor,
              result: didHumanWin ? "win" : "loss",
              winType: gameState.winType,
              points: pts,
              turns: gameState.turnNumber,
            })
            .then(({ profile: updatedProfile, match }) => {
              setProfile(updatedProfile);
              setMatchHistory((prev) => [match, ...prev].slice(0, 25));
            })
            .catch(() => {});
        }
      }
    } else {
      scoredMatchRef.current = false;
    }
  }, [
    botPersona.avatar,
    botPersona.name,
    gameState.phase,
    gameState.turnNumber,
    gameState.winType,
    gameState.winner,
    isOnlineActive,
    matchConfig.botDifficulty,
    matchConfig.humanColor,
    matchConfig.mode,
    onlineColor,
    onlineRoom,
  ]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(document.fullscreenElement !== null);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  // Atomically lands the flying opponent checker (Bot OR Online Opponent)
  const completeExternalMove = useCallback(
    (completedId: number) => {
      if (completedMoveIdRef.current === completedId) return;
      const active = externalMoveRef.current;
      if (!active || active.id !== completedId) return;

      completedMoveIdRef.current = completedId;
      externalMoveRef.current = null;
      setExternalMove(null);

      // Online opponent move completion
      if (onlineMoveQueueRef.current) {
        onlineMoveQueueRef.current.moves.shift();
        const remaining = onlineMoveQueueRef.current.moves.length;

        const prev = gameStateRef.current;
        let next = prev;
        try {
          if (prev.phase === "moving") {
            next = applyMove(prev, active.move);
          }
        } catch {
          if (pendingOnlineSnapshotRef.current) {
            next = pendingOnlineSnapshotRef.current.gameState;
            onlineMoveQueueRef.current = null;
          }
        }

        if (remaining === 0) {
          onlineMoveQueueRef.current = null;
          if (pendingOnlineSnapshotRef.current) {
            next = pendingOnlineSnapshotRef.current.gameState;
            setDiceOwner(pendingOnlineSnapshotRef.current.diceOwner);
            setRollId(pendingOnlineSnapshotRef.current.rollId);
            pendingOnlineSnapshotRef.current = null;
          }
        }

        gameStateRef.current = next;
        setGameState(next);

        if (next.phase === "game_over") {
          soundEngine.playVictory();
        } else if (active.move.isHit) {
          soundEngine.playCheckerHit();
        } else if (active.move.to === "off") {
          soundEngine.playBearOff();
        } else {
          soundEngine.playCheckerMove();
        }
        return;
      }

      // Bot move completion
      if (botPlanRef.current && botPlanRef.current.moves.length > 0) {
        botPlanRef.current.moves.shift();
      }

      const prev = gameStateRef.current;
      if (prev.phase !== "moving") return;

      let next: GameState;
      try {
        next = applyMove(prev, active.move);
      } catch {
        botPlanRef.current = null;
        const fallback = getLegalMoves(prev)[0];
        if (!fallback) return;
        next = applyMove(prev, fallback);
      }

      gameStateRef.current = next;
      setGameState(next);

      if (next.phase === "game_over") {
        soundEngine.playVictory();
        maybeTriggerBotEmote("cheers", 0.9, 450);
      } else if (active.move.isHit) {
        soundEngine.playCheckerHit();
        maybeTriggerBotEmote(Math.random() < 0.6 ? "shades" : "laugh", 0.55, 320);
      } else if (active.move.to === "off") {
        soundEngine.playBearOff();
      } else {
        soundEngine.playCheckerMove();
      }
    },
    [maybeTriggerBotEmote]
  );

  // Launch queued remote opponent moves smoothly one by one
  useEffect(() => {
    if (!isOnlineActive || externalMove !== null) return;
    const queue = onlineMoveQueueRef.current;
    if (!queue || queue.moves.length === 0) return;

    const nextMove = queue.moves[0];
    if (!nextMove) return;

    const timer = window.setTimeout(() => {
      externalMoveIdRef.current += 1;
      const anim: ExternalMoveAnimation = {
        id: externalMoveIdRef.current,
        move: nextMove,
        owner: queue.owner,
      };
      externalMoveRef.current = anim;
      setExternalMove(anim);
    }, 90);

    return () => window.clearTimeout(timer);
  }, [externalMove, gameState, isOnlineActive, onlineRoom]);

  // Safety net if tab is backgrounded mid-flight
  useEffect(() => {
    if (!externalMove) return;
    const id = externalMove.id;
    const fallbackTimer = window.setTimeout(() => {
      completeExternalMove(id);
    }, 1050);
    return () => window.clearTimeout(fallbackTimer);
  }, [completeExternalMove, externalMove]);

  const showOnboarding = profileLoaded && profile === null;

  // Declarative Bot Loop
  useEffect(() => {
    if (isOnlineActive || showOnboarding || !isBotTurn || !botColor || externalMove !== null) {
      return;
    }

    if (gameState.phase === "waiting_for_roll") {
      botPlanRef.current = null;
      const timer = window.setTimeout(() => {
        const current = gameStateRef.current;
        if (current.phase !== "waiting_for_roll") return;

        const rolled = rollDice(current);
        gameStateRef.current = rolled;
        setDiceOwner(botColor);
        setRollId((id) => id + 1);
        setGameState(rolled);
        soundEngine.playDiceRoll();

        if (rolled.phase === "waiting_for_roll" && rolled.dice) {
          window.setTimeout(() => soundEngine.playTurnPass(), 260);
          showBanner(
            `${botPersona.name} has no legal moves (${rolled.dice[0]}-${rolled.dice[1]}) — Your turn`
          );
        }
      }, 540);

      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === "moving") {
      if (canConfirmTurn(gameState)) {
        botPlanRef.current = null;
        const timer = window.setTimeout(() => {
          const current = gameStateRef.current;
          if (current.phase === "moving" && canConfirmTurn(current)) {
            const next = confirmTurn(current);
            gameStateRef.current = next;
            setGameState(next);
          }
        }, 520);
        return () => window.clearTimeout(timer);
      }

      if (
        !botPlanRef.current ||
        botPlanRef.current.turnNumber !== gameState.turnNumber ||
        botPlanRef.current.moves.length === 0
      ) {
        const planned = chooseBotTurn(gameState, matchConfig.botDifficulty);
        botPlanRef.current = {
          turnNumber: gameState.turnNumber,
          moves: [...planned],
        };
      }

      const nextMove = botPlanRef.current.moves[0] ?? getLegalMoves(gameState)[0];
      if (!nextMove) return;

      const delayMs = gameState.turnMoves.length === 0 ? 640 : 300;

      const timer = window.setTimeout(() => {
        externalMoveIdRef.current += 1;
        const anim: ExternalMoveAnimation = {
          id: externalMoveIdRef.current,
          move: nextMove,
          owner: botColor,
        };
        externalMoveRef.current = anim;
        setExternalMove(anim);
      }, delayMs);

      return () => window.clearTimeout(timer);
    }
  }, [
    botColor,
    botPersona.name,
    externalMove,
    gameState,
    isBotTurn,
    isOnlineActive,
    matchConfig.botDifficulty,
    showBanner,
    showOnboarding,
  ]);

  // Roll Handler
  const handleRoll = useCallback(() => {
    if (isBoardLocked || gameStateRef.current.phase !== "waiting_for_roll") return;

    if (isOnlineActive) {
      void multiplayerClient.roll().then((res) => {
        if (!res.ok) showBanner(res.error);
      });
      return;
    }

    const current = gameStateRef.current;
    const roller = current.currentTurn;
    const nextState = rollDice(current);

    gameStateRef.current = nextState;
    setDiceOwner(roller);
    setRollId((id) => id + 1);
    setGameState(nextState);
    soundEngine.playDiceRoll();

    if (
      matchConfig.mode === "bot" &&
      nextState.dice &&
      nextState.dice[0] === nextState.dice[1] &&
      nextState.dice[0] >= 5
    ) {
      maybeTriggerBotEmote("shock", 0.55, 500);
    }

    if (nextState.phase === "waiting_for_roll" && nextState.dice) {
      window.setTimeout(() => soundEngine.playTurnPass(), 260);
      showBanner(
        `No legal moves for ${playerNames[roller]} (${nextState.dice[0]}-${nextState.dice[1]}) — Turn passed`
      );
      if (matchConfig.mode === "local" && matchConfig.autoFlipLocal) {
        setPerspective(nextState.currentTurn);
      }
    }
  }, [
    isBoardLocked,
    isOnlineActive,
    matchConfig.autoFlipLocal,
    matchConfig.mode,
    maybeTriggerBotEmote,
    playerNames,
    showBanner,
  ]);

  // Move Handler
  const handleExecuteMovePath = useCallback(
    (path: readonly Move[]) => {
      if (isBoardLocked || path.length === 0) return;

      const prev = gameStateRef.current;
      if (prev.phase !== "moving") return;

      const next = applyMovePath(prev, path);
      gameStateRef.current = next;
      setGameState(next);

      const anyHit = path.some((m) => m.isHit);
      const anyBearOff = path.some((m) => m.to === "off");

      if (next.phase === "game_over") {
        soundEngine.playVictory();
      } else if (anyHit) {
        soundEngine.playCheckerHit();
      } else if (anyBearOff) {
        soundEngine.playBearOff();
      } else {
        soundEngine.playCheckerMove();
      }

      if (!isOnlineActive && matchConfig.mode === "bot") {
        if (next.phase === "game_over") {
          maybeTriggerBotEmote("applause", 0.9, 550);
        } else if (anyHit) {
          maybeTriggerBotEmote(Math.random() < 0.5 ? "sweat" : "steam", 0.55, 450);
        }
      }

      if (isOnlineActive) {
        void multiplayerClient.move([...path]).then((res) => {
          if (!res.ok) {
            if (onlineRoomRef.current) {
              gameStateRef.current = onlineRoomRef.current.gameState;
              setGameState(onlineRoomRef.current.gameState);
            }
            showBanner(res.error);
          }
        });
      }
    },
    [isBoardLocked, isOnlineActive, matchConfig.mode, maybeTriggerBotEmote, showBanner]
  );

  // Undo Handler
  const handleUndo = useCallback(() => {
    const prev = gameStateRef.current;
    if (isBoardLocked || prev.phase !== "moving" || prev.turnHistory.length === 0) {
      return;
    }

    if (isOnlineActive) {
      soundEngine.playUndo();
      void multiplayerClient.undo().then((res) => {
        if (!res.ok) showBanner(res.error);
      });
      return;
    }

    const next = undoLastMove(prev);
    gameStateRef.current = next;
    setGameState(next);
    soundEngine.playUndo();
  }, [isBoardLocked, isOnlineActive, showBanner]);

  // Confirm Turn Handler
  const handleConfirmTurn = useCallback(() => {
    const prev = gameStateRef.current;
    if (isBoardLocked || !canConfirmTurn(prev)) return;

    if (isOnlineActive) {
      soundEngine.playCheckerMove();
      void multiplayerClient.confirm().then((res) => {
        if (!res.ok) showBanner(res.error);
      });
      return;
    }

    const next = confirmTurn(prev);
    gameStateRef.current = next;
    setGameState(next);
    soundEngine.playCheckerMove();

    if (matchConfig.mode === "local" && matchConfig.autoFlipLocal) {
      setPerspective(next.currentTurn);
    }
  }, [isBoardLocked, isOnlineActive, matchConfig.autoFlipLocal, matchConfig.mode, showBanner]);

  const confirmResignOnline = useCallback(() => {
    setResignConfirmOpen(false);
    if (!isOnlineActive || onlineRoom?.status !== "playing") return;
    void multiplayerClient.resign().then((res) => {
      if (!res.ok) showBanner(res.error);
    });
  }, [isOnlineActive, onlineRoom?.status, showBanner]);

  const handleRequestRematch = useCallback(() => {
    if (!isOnlineActive || onlineRoom?.status !== "finished") return;
    void multiplayerClient.requestRematch().then((res) => {
      if (!res.ok) showBanner(res.error);
    });
  }, [isOnlineActive, onlineRoom?.status, showBanner]);

  const exitOnlineToOffline = useCallback(() => {
    setResignConfirmOpen(false);
    multiplayerClient.leaveRoom();
    multiplayerClient.leaveQueue();
    onlineRoomRef.current = null;
    onlineColorRef.current = null;
    onlineMoveQueueRef.current = null;
    pendingOnlineSnapshotRef.current = null;
    externalMoveRef.current = null;
    setExternalMove(null);
    setOnlineRoom(null);
    setOnlineColor(null);
    setInQueue(false);
    setSeriesScore({ ivory: 0, obsidian: 0 });
    scoredMatchRef.current = false;

    const fresh = createInitialState("ivory", matchConfig.forbidHomeHitAndRun);
    gameStateRef.current = fresh;
    setGameState(fresh);
    setDiceOwner("ivory");
    setRollId(0);
    setPerspective(matchConfig.mode === "bot" ? matchConfig.humanColor : "ivory");
  }, [matchConfig.forbidHomeHitAndRun, matchConfig.humanColor, matchConfig.mode]);

  // Online Lobby Actions
  const handleStartQuickMatch = useCallback(
    async (forbidRule: boolean) => {
      const identity = getOnlineIdentity();
      if (!identity) return;
      const res = await multiplayerClient.joinQuickMatch(identity, forbidRule);
      if (!res.ok) {
        setOnlineError(res.error);
        return;
      }
      if (res.status === "queued") {
        setInQueue(true);
        setQueueWaitingCount(res.waitingCount);
      } else {
        onlineColorRef.current = res.yourColor;
        setOnlineColor(res.yourColor);
        setPerspective(res.yourColor);
        applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
      }
    },
    [applyIncomingRoomSnapshot, getOnlineIdentity]
  );

  const handleCreatePrivateRoom = useCallback(
    async (forbidRule: boolean) => {
      const identity = getOnlineIdentity();
      if (!identity) return;
      const res = await multiplayerClient.createRoom(identity, forbidRule);
      if (!res.ok) {
        setOnlineError(res.error);
        return;
      }
      onlineColorRef.current = res.yourColor;
      setOnlineColor(res.yourColor);
      setPerspective(res.yourColor);
      applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
    },
    [applyIncomingRoomSnapshot, getOnlineIdentity]
  );

  const handleJoinPrivateRoom = useCallback(
    async (code: string) => {
      const identity = getOnlineIdentity();
      if (!identity) return;
      const res = await multiplayerClient.joinRoom(code, identity);
      if (!res.ok) {
        setOnlineError(res.error);
        return;
      }
      onlineColorRef.current = res.yourColor;
      setOnlineColor(res.yourColor);
      setPerspective(res.yourColor);
      applyIncomingRoomSnapshot(res.snapshot, res.yourColor);
    },
    [applyIncomingRoomSnapshot, getOnlineIdentity]
  );

  const startFreshGame = useCallback(
    (targetPerspective?: PlayerColor, forbidHomeHitAndRun?: boolean) => {
      if (isOnlineActive) {
        exitOnlineToOffline();
        return;
      }
      botPlanRef.current = null;
      externalMoveRef.current = null;
      setExternalMove(null);
      scoredMatchRef.current = false;

      const useRule = forbidHomeHitAndRun ?? matchConfig.forbidHomeHitAndRun;
      const fresh = createInitialState("ivory", useRule);
      gameStateRef.current = fresh;
      setGameState(fresh);
      setDiceOwner("ivory");
      setBannerMessage(null);
      setRollId(0);
      if (targetPerspective) {
        setPerspective(targetPerspective);
      }
    },
    [exitOnlineToOffline, isOnlineActive, matchConfig.forbidHomeHitAndRun]
  );

  const handleApplySetup = useCallback(
    (nextConfig: MatchConfig, resetSeries: boolean) => {
      if (isOnlineActive || waitingRoom) {
        multiplayerClient.leaveRoom();
        onlineRoomRef.current = null;
        onlineColorRef.current = null;
        setOnlineRoom(null);
        setOnlineColor(null);
      }
      setMatchConfig(nextConfig);
      if (resetSeries) {
        setSeriesScore({ ivory: 0, obsidian: 0 });
      }
      setSetupOpen(false);

      botPlanRef.current = null;
      externalMoveRef.current = null;
      setExternalMove(null);
      scoredMatchRef.current = false;

      const fresh = createInitialState("ivory", nextConfig.forbidHomeHitAndRun);
      gameStateRef.current = fresh;
      setGameState(fresh);
      setDiceOwner("ivory");
      setBannerMessage(null);
      setRollId(0);
      setPerspective(nextConfig.mode === "bot" ? nextConfig.humanColor : "ivory");
    },
    [isOnlineActive, waitingRoom]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const toggleShowPips = useCallback(() => {
    setShowPips((prev) => {
      const next = !prev;
      window.localStorage.setItem(SHOW_PIPS_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        setupOpen ||
        onlineLobbyOpen ||
        resignConfirmOpen ||
        showOnboarding ||
        profileDrawerOpen ||
        isBoardLocked
      ) {
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === "Space" || e.code === "Enter") {
        if (gameState.phase === "waiting_for_roll") {
          e.preventDefault();
          handleRoll();
        } else if (canConfirmTurn(gameState)) {
          e.preventDefault();
          handleConfirmTurn();
        }
      } else if (
        (e.key === "z" || e.key === "Z" || e.key === "Backspace") &&
        gameState.phase === "moving" &&
        gameState.turnHistory.length > 0
      ) {
        e.preventDefault();
        handleUndo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    gameState,
    handleConfirmTurn,
    handleRoll,
    handleUndo,
    isBoardLocked,
    onlineLobbyOpen,
    profileDrawerOpen,
    resignConfirmOpen,
    setupOpen,
    showOnboarding,
  ]);

  async function enterLandscape(): Promise<boolean> {
    try {
      const root = document.documentElement;
      if (typeof root.requestFullscreen === "function" && !document.fullscreenElement) {
        await root.requestFullscreen();
      }
      const orientation = screen.orientation as LockableOrientation | undefined;
      if (typeof orientation?.lock === "function") {
        await orientation.lock("landscape");
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    await enterLandscape();
  }

  const flipBoard = () =>
    setPerspective((prev) => (prev === "ivory" ? "obsidian" : "ivory"));

  const showRotateOverlay =
    isPhonePortrait && !portraitDismissed && !showOnboarding && !onlineLobbyOpen;

  const modePillLabel = isOnlineActive
    ? `Online · ${onlineRoom.roomCode}`
    : matchConfig.mode === "bot"
      ? `vs. ${botPersona.name} · ${matchConfig.botDifficulty}`
      : "Local 1 vs 1";

  const lockedKind: "bot" | "online" = isOnlineActive ? "online" : "bot";
  const lockedLabel = isOnlineActive
    ? `${playerNames[gameState.currentTurn]}'s turn…`
    : `${botPersona.name} is playing…`;
  const compactLockedLabel = isOnlineActive ? "Opponent…" : `${botPersona.name}…`;

  const effectiveBannerMessage =
    isOnlineActive &&
    onlineRoom.status === "playing" &&
    onlineOpponentSeat &&
    !onlineOpponentSeat.connected
      ? `${onlineOpponentSeat.username} disconnected — waiting ${reconnectSecondsLeft ?? 0}s to reconnect…`
      : bannerMessage;

  const localPlayerColor: PlayerColor | null = isOnlineActive
    ? onlineColor
    : matchConfig.mode === "bot"
      ? matchConfig.humanColor
      : null;

  const emoteStageOverlay = (
  <>
    <div className="pointer-events-none absolute top-2 left-2 z-[60] sm:top-3 sm:left-3">
      <AnimatePresence mode="wait">
        {activeEmotes[topPlayer] && (
          <EmoteBubble
            key={activeEmotes[topPlayer]!.id}
            emoteId={activeEmotes[topPlayer]!.emoteId}
            senderName={activeEmotes[topPlayer]!.senderName}
            position="top"
            variant={localPlayerColor === topPlayer ? "outgoing" : "incoming"}
          />
        )}
      </AnimatePresence>
    </div>

    <div className="pointer-events-none absolute right-2 bottom-2 z-[60] sm:right-3 sm:bottom-3">
      <AnimatePresence mode="wait">
        {activeEmotes[bottomPlayer] && (
          <EmoteBubble
            key={activeEmotes[bottomPlayer]!.id}
            emoteId={activeEmotes[bottomPlayer]!.emoteId}
            senderName={activeEmotes[bottomPlayer]!.senderName}
            position="bottom"
            variant={localPlayerColor === bottomPlayer ? "outgoing" : "incoming"}
          />
        )}
      </AnimatePresence>
    </div>
  </>
);

  const sharedModals = (
    <AnimatePresence>
      {showOnboarding && (
        <OnboardingModal
          onComplete={(created) => {
            setProfile(created);
            showBanner(`Welcome to the table, ${created.username}`);
          }}
        />
      )}
      {profileDrawerOpen && profile && (
        <ProfileDrawer
          profile={profile}
          matches={matchHistory}
          onProfileUpdated={(updated) => setProfile(updated)}
          onClose={() => setProfileDrawerOpen(false)}
        />
      )}
      {resignConfirmOpen && isOnlineActive && onlineOpponentSeat && (
        <ResignConfirmModal
          opponentName={onlineOpponentSeat.username}
          onConfirm={confirmResignOnline}
          onCancel={() => setResignConfirmOpen(false)}
        />
      )}
      {onlineLobbyOpen && (
        <OnlineLobbyModal
          serverConnected={serverHealth !== null}
          defaultForbidHomeHitAndRun={matchConfig.forbidHomeHitAndRun}
          inQueue={inQueue}
          queueWaitingCount={queueWaitingCount}
          waitingRoom={waitingRoom}
          error={onlineError}
          onClearError={() => setOnlineError(null)}
          onStartQuickMatch={handleStartQuickMatch}
          onCancelQuickMatch={() => {
            multiplayerClient.leaveQueue();
            setInQueue(false);
          }}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinPrivateRoom={handleJoinPrivateRoom}
          onCancelWaitingRoom={() => {
            multiplayerClient.leaveRoom();
            onlineRoomRef.current = null;
            onlineColorRef.current = null;
            setOnlineRoom(null);
            setOnlineColor(null);
          }}
          onClose={() => setOnlineLobbyOpen(false)}
        />
      )}
      {setupOpen && (
        <MatchSetupModal
          currentConfig={matchConfig}
          seriesScore={seriesScore}
          onApply={handleApplySetup}
          onOpenOnlineLobby={() => {
            setSetupOpen(false);
            setOnlineError(null);
            setOnlineLobbyOpen(true);
          }}
          onClose={() => setSetupOpen(false)}
        />
      )}
      {gameState.phase === "game_over" && gameState.winner && gameState.winType && (
        <LocalVictoryModal
          winner={gameState.winner}
          winnerName={playerNames[gameState.winner]}
          winType={gameState.winType}
          turnCount={gameState.turnNumber}
          playerNames={playerNames}
          seriesScore={seriesScore}
          localPlayerColor={localPlayerColor}
          subtitleOverride={
            isOnlineActive
              ? describeEndReason(onlineRoom.endReason, gameState.turnNumber)
              : undefined
          }
          primaryActionLabel={isOnlineActive ? "Find New Online Match" : "Next Game"}
          secondaryActionLabel={isOnlineActive ? "Leave Table" : "Table Setup"}
          onlineRematch={
            isOnlineActive && onlineRoom && onlineColor && onlineOpponentColor
              ? {
                  myVoted: onlineRoom.rematchVotes[onlineColor],
                  opponentVoted: onlineRoom.rematchVotes[onlineOpponentColor],
                  opponentConnected: Boolean(onlineOpponentSeat?.connected),
                  opponentName: onlineOpponentSeat?.username ?? "Opponent",
                  onRequestRematch: handleRequestRematch,
                }
              : undefined
          }
          onNextGame={() => {
            if (isOnlineActive) {
              exitOnlineToOffline();
              setOnlineError(null);
              setOnlineLobbyOpen(true);
            } else {
              startFreshGame(
                matchConfig.mode === "bot" ? matchConfig.humanColor : perspective
              );
            }
          }}
          onOpenSetup={() => {
            if (isOnlineActive) {
              exitOnlineToOffline();
            } else {
              setSetupOpen(true);
            }
          }}
        />
      )}
    </AnimatePresence>
  );

  // --- 1. Dedicated Phone Landscape Cockpit ---
  if (isPhoneLandscape) {
    return (
      <main className="flex h-dvh w-screen overflow-hidden bg-[radial-gradient(ellipse_at_center,#14201c_0%,#090b0a_70%)] py-1.5 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] font-sans text-ivory-100">
        {sharedModals}

        <div className="flex h-full w-full items-stretch gap-2">
          {/* Left Player Rail */}
          <aside className="flex w-[136px] shrink-0 flex-col justify-between gap-2 py-0.5">
            <div className="flex items-center gap-1">
              {profile && (
                <button
                  type="button"
                  onClick={() => setProfileDrawerOpen(true)}
                  aria-label="Open player profile"
                  className="shrink-0 cursor-pointer rounded-full transition-transform hover:scale-105"
                >
                  <AvatarBadge avatarId={profile.avatarId} size="xs" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isOnlineActive) {
                    exitOnlineToOffline();
                  } else {
                    setSetupOpen(true);
                  }
                }}
                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between rounded-lg border border-gold-500/30 bg-obsidian-900/80 px-2 py-1 text-left transition-colors hover:border-gold-400/60"
              >
                <div className="flex min-w-0 items-center gap-1">
                  {isOnlineActive ? (
                    <Globe className="h-3 w-3 shrink-0 text-emerald-400" />
                  ) : matchConfig.mode === "bot" ? (
                    <Bot className="h-3 w-3 shrink-0 text-gold-400" />
                  ) : (
                    <Users className="h-3 w-3 shrink-0 text-gold-400" />
                  )}
                  <span className="truncate text-[10px] font-semibold text-ivory-100 capitalize">
                    {isOnlineActive
                      ? onlineRoom.roomCode
                      : matchConfig.mode === "bot"
                        ? botPersona.name
                        : "Local"}
                  </span>
                </div>
                {isOnlineActive ? (
                  <LogOut className="h-2.5 w-2.5 shrink-0 text-rose-300" />
                ) : (
                  <SlidersHorizontal className="h-2.5 w-2.5 shrink-0 text-gold-300/80" />
                )}
              </button>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-2">
              <PlayerHUD
                name={playerNames[topPlayer]}
                subtitle={playerSubtitles[topPlayer]}
                avatarId={playerAvatars[topPlayer]}
                color={topPlayer}
                score={seriesScore[topPlayer]}
                pips={calculatePipCount(gameState, topPlayer)}
                showPips={showPips}
                borneOff={gameState.borneOff[topPlayer]}
                barCount={gameState.bar[topPlayer]}
                isActiveTurn={gameState.currentTurn === topPlayer}
                isDisconnected={playerDisconnected[topPlayer]}
                reconnectSecondsLeft={
                  playerDisconnected[topPlayer] ? reconnectSecondsLeft : null
                }
                variant="micro"
              />
              <PlayerHUD
                name={playerNames[bottomPlayer]}
                subtitle={playerSubtitles[bottomPlayer]}
                avatarId={playerAvatars[bottomPlayer]}
                color={bottomPlayer}
                score={seriesScore[bottomPlayer]}
                pips={calculatePipCount(gameState, bottomPlayer)}
                showPips={showPips}
                borneOff={gameState.borneOff[bottomPlayer]}
                barCount={gameState.bar[bottomPlayer]}
                isActiveTurn={gameState.currentTurn === bottomPlayer}
                isDisconnected={playerDisconnected[bottomPlayer]}
                reconnectSecondsLeft={
                  playerDisconnected[bottomPlayer] ? reconnectSecondsLeft : null
                }
                variant="micro"
              />
            </div>
          </aside>

          {/* Center Full-Height Board Stage */}
          <section className="flex min-h-0 min-w-0 flex-1 items-center justify-center [container-type:size]">
            <div className="relative w-[min(100cqw,calc(100cqh*1.44))]">
              <BackgammonBoard
                state={gameState}
                perspective={perspective}
                showPointNumbers={showNumbers}
                isInteractive={!isBoardLocked}
                rollId={rollId}
                diceOwner={diceOwner}
                bannerMessage={effectiveBannerMessage}
                externalMove={externalMove}
                onExternalMoveComplete={completeExternalMove}
                onExecuteMovePath={handleExecuteMovePath}
                onRollFromFelt={handleRoll}
              />
              {emoteStageOverlay}
            </div>
          </section>

          {/* Right Thumb-Action Rail */}
          <aside className="flex w-[64px] shrink-0 flex-col justify-between gap-1.5 py-0.5">
            <TurnControlPanel
              state={gameState}
              activePlayerName={playerNames[gameState.currentTurn]}
              isLocked={isBoardLocked}
              lockedKind={lockedKind}
              lockedLabel={compactLockedLabel}
              turnSecondsLeft={turnSecondsLeft}
              onRoll={handleRoll}
              onUndo={handleUndo}
              onConfirm={handleConfirmTurn}
              onResign={
                isOnlineActive && onlineRoom.status === "playing"
                  ? () => setResignConfirmOpen(true)
                  : undefined
              }
              variant="rail"
            />

            <div className="flex flex-col gap-1">
              <EmotePicker
                cooldownSecondsLeft={emoteCooldownSec}
                emotesMuted={emotesMuted}
                onToggleMuteEmotes={toggleMuteEmotes}
                onSelectEmote={handleSendEmote}
                variant="rail"
              />

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label="Toggle sound"
                  className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-obsidian-800 bg-obsidian-900/75 text-ivory-200"
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleShowPips}
                  aria-label="Toggle pip count"
                  className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border ${
                    showPips
                      ? "border-gold-500/45 bg-gold-500/15 text-gold-300"
                      : "border-obsidian-800 bg-obsidian-900/75 text-ivory-300/75"
                  }`}
                >
                  <Calculator className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowNumbers((v) => !v)}
                  aria-label="Toggle point numbers"
                  className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border ${
                    showNumbers
                      ? "border-gold-500/45 bg-gold-500/15 text-gold-300"
                      : "border-obsidian-800 bg-obsidian-900/75 text-ivory-300/75"
                  }`}
                >
                  <Hash className="h-3.5 w-3.5" />
                </button>
                {!isOnlineActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineError(null);
                      setOnlineLobbyOpen(true);
                    }}
                    aria-label="Play online"
                    className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                  >
                    <Globe className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={flipBoard}
                    aria-label="Flip board"
                    className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-obsidian-800 bg-obsidian-900/75 text-ivory-200"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>
    );
  }

  // --- 2. Desktop Zero-Scroll Cockpit & Portrait Fallback ---
  return (
    <main className="flex h-dvh w-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,#16201c_0%,#090b0a_58%)] px-3 py-2.5 font-sans text-ivory-100 sm:px-5 sm:py-3">
      <AnimatePresence>
        {showRotateOverlay && (
          <RotatePrompt
            onDismiss={() => setPortraitDismissed(true)}
            onEnterLandscape={enterLandscape}
          />
        )}
      </AnimatePresence>
      {sharedModals}

      {/* Slim Unified Top Header */}
      <header className="mb-2.5 flex shrink-0 items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-gold-400 sm:h-5 sm:w-5" />
            <h1 className="font-display text-xl font-semibold tracking-wide text-ivory-100 sm:text-2xl">
              Backgammon Royale
            </h1>
          </div>

          {isOnlineActive ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 sm:px-3">
              <Globe className="h-3.5 w-3.5" />
              <span className="font-mono">{modePillLabel}</span>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSetupOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gold-500/35 bg-gold-500/12 px-2.5 py-1 text-[11px] font-semibold text-gold-300 capitalize transition-all hover:border-gold-400/70 hover:bg-gold-500/20 sm:px-3"
              >
                {matchConfig.mode === "bot" ? (
                  <Bot className="h-3.5 w-3.5" />
                ) : (
                  <Users className="h-3.5 w-3.5" />
                )}
                <span>{modePillLabel}</span>
                <SlidersHorizontal className="ml-0.5 h-3 w-3 opacity-75" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOnlineError(null);
                  setOnlineLobbyOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-all hover:border-emerald-400/80 hover:bg-emerald-500/22 sm:px-3"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Play Online</span>
              </button>
            </>
          )}
        </div>

        {/* Desktop Table Utilities */}
        <div className="hidden items-center gap-1.5 lg:gap-2 md:flex">
          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-obsidian-800 bg-obsidian-900/75 px-2.5 py-1 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden lg:inline">{isMuted ? "Muted" : "Sound"}</span>
          </button>

          <button
            type="button"
            onClick={toggleShowPips}
            title="Toggle pip count display"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showPips
                ? "border-gold-500/40 bg-gold-500/15 text-gold-300"
                : "border-obsidian-800 bg-obsidian-900/75 text-ivory-300/75 hover:text-ivory-100"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Pips</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNumbers((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showNumbers
                ? "border-gold-500/40 bg-gold-500/15 text-gold-300"
                : "border-obsidian-800 bg-obsidian-900/75 text-ivory-300/75 hover:text-ivory-100"
            }`}
          >
            <Hash className="h-3.5 w-3.5" />
            <span>Points</span>
          </button>

          <button
            type="button"
            onClick={flipBoard}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-obsidian-800 bg-obsidian-900/75 px-2.5 py-1 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Flip</span>
          </button>

          {isOnlineActive ? (
            <button
              type="button"
              onClick={exitOnlineToOffline}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition-colors hover:border-rose-400/70"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Leave</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startFreshGame()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-obsidian-800 bg-obsidian-900/75 px-2.5 py-1 text-xs font-medium text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-obsidian-800 bg-obsidian-900/75 p-1.5 text-ivory-200 transition-colors hover:border-gold-500/40 hover:text-gold-300"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Right Cluster: Profile Pill + Engine Status */}
        <div className="flex items-center gap-2">
          {profile && (
            <button
              type="button"
              onClick={() => setProfileDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-gold-500/35 bg-obsidian-900/85 py-0.5 pr-3 pl-1 text-xs font-semibold text-ivory-100 transition-all hover:border-gold-400/70 hover:bg-obsidian-800/90"
            >
              <AvatarBadge avatarId={profile.avatarId} size="xs" />
              <span className="max-w-[96px] truncate">{profile.username}</span>
              <span className="hidden font-mono text-[10px] text-gold-300/90 sm:inline">
                {profile.stats.wins}W–{profile.stats.losses}L
              </span>
            </button>
          )}

          <div
            title={
              serverHealth
                ? `Connected to server v${serverHealth.engineVersion}`
                : `Local engine v${localEngine.engineVersion}`
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-obsidian-800 bg-obsidian-900/80 px-2.5 py-1 text-[11px] font-medium"
          >
            {serverHealth ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
            )}
            <span className="hidden font-mono text-gold-400 sm:inline">
              v{serverHealth?.engineVersion ?? localEngine.engineVersion}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row md:items-stretch md:justify-center md:gap-5">
        {/* Desktop Left Player & Turn Sidebar */}
        <aside className="hidden w-[224px] shrink-0 flex-col justify-between py-1 md:flex lg:w-[244px]">
          <PlayerHUD
            name={playerNames[topPlayer]}
            subtitle={playerSubtitles[topPlayer]}
            avatarId={playerAvatars[topPlayer]}
            color={topPlayer}
            score={seriesScore[topPlayer]}
            pips={calculatePipCount(gameState, topPlayer)}
            showPips={showPips}
            borneOff={gameState.borneOff[topPlayer]}
            barCount={gameState.bar[topPlayer]}
            isActiveTurn={gameState.currentTurn === topPlayer}
            isDisconnected={playerDisconnected[topPlayer]}
            reconnectSecondsLeft={
              playerDisconnected[topPlayer] ? reconnectSecondsLeft : null
            }
            variant="card"
          />

          <div className="flex flex-col gap-2">
            <TurnControlPanel
              state={gameState}
              activePlayerName={playerNames[gameState.currentTurn]}
              isLocked={isBoardLocked}
              lockedKind={lockedKind}
              lockedLabel={lockedLabel}
              turnSecondsLeft={turnSecondsLeft}
              onRoll={handleRoll}
              onUndo={handleUndo}
              onConfirm={handleConfirmTurn}
              onResign={
                isOnlineActive && onlineRoom.status === "playing"
                  ? () => setResignConfirmOpen(true)
                  : undefined
              }
              variant="sidebar"
            />
            <EmotePicker
              cooldownSecondsLeft={emoteCooldownSec}
              emotesMuted={emotesMuted}
              onToggleMuteEmotes={toggleMuteEmotes}
              onSelectEmote={handleSendEmote}
              variant="sidebar"
            />
          </div>

          <PlayerHUD
            name={playerNames[bottomPlayer]}
            subtitle={playerSubtitles[bottomPlayer]}
            avatarId={playerAvatars[bottomPlayer]}
            color={bottomPlayer}
            score={seriesScore[bottomPlayer]}
            pips={calculatePipCount(gameState, bottomPlayer)}
            showPips={showPips}
            borneOff={gameState.borneOff[bottomPlayer]}
            barCount={gameState.bar[bottomPlayer]}
            isActiveTurn={gameState.currentTurn === bottomPlayer}
            isDisconnected={playerDisconnected[bottomPlayer]}
            reconnectSecondsLeft={
              playerDisconnected[bottomPlayer] ? reconnectSecondsLeft : null
            }
            variant="card"
          />
        </aside>

        {/* Portrait Top Player Bar */}
        <div className="shrink-0 md:hidden">
          <PlayerHUD
            name={playerNames[topPlayer]}
            subtitle={playerSubtitles[topPlayer]}
            avatarId={playerAvatars[topPlayer]}
            color={topPlayer}
            score={seriesScore[topPlayer]}
            pips={calculatePipCount(gameState, topPlayer)}
            showPips={showPips}
            borneOff={gameState.borneOff[topPlayer]}
            barCount={gameState.bar[topPlayer]}
            isActiveTurn={gameState.currentTurn === topPlayer}
            isDisconnected={playerDisconnected[topPlayer]}
            reconnectSecondsLeft={
              playerDisconnected[topPlayer] ? reconnectSecondsLeft : null
            }
          />
        </div>

        {/* Auto-Fitted Board Stage */}
        <motion.section
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex min-h-0 min-w-0 flex-1 items-center justify-center [container-type:size] md:max-w-[1240px]"
        >
          <div className="relative w-[min(100cqw,calc(100cqh*1.44),1240px)]">
            <BackgammonBoard
              state={gameState}
              perspective={perspective}
              showPointNumbers={showNumbers}
              isInteractive={!isBoardLocked}
              rollId={rollId}
              diceOwner={diceOwner}
              bannerMessage={effectiveBannerMessage}
              externalMove={externalMove}
              onExternalMoveComplete={completeExternalMove}
              onExecuteMovePath={handleExecuteMovePath}
              onRollFromFelt={handleRoll}
            />
            {emoteStageOverlay}
          </div>
        </motion.section>

        {/* Portrait Bottom Player Bar */}
        <div className="shrink-0 md:hidden">
          <PlayerHUD
            name={playerNames[bottomPlayer]}
            subtitle={playerSubtitles[bottomPlayer]}
            avatarId={playerAvatars[bottomPlayer]}
            color={bottomPlayer}
            score={seriesScore[bottomPlayer]}
            pips={calculatePipCount(gameState, bottomPlayer)}
            showPips={showPips}
            borneOff={gameState.borneOff[bottomPlayer]}
            barCount={gameState.bar[bottomPlayer]}
            isActiveTurn={gameState.currentTurn === bottomPlayer}
            isDisconnected={playerDisconnected[bottomPlayer]}
            reconnectSecondsLeft={
              playerDisconnected[bottomPlayer] ? reconnectSecondsLeft : null
            }
          />
        </div>
      </div>

      {/* Portrait Fallback Action Bar */}
      <footer className="surface-glass mt-2 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-obsidian-800 px-2.5 py-1.5 md:hidden">
        <TurnControlPanel
          state={gameState}
          activePlayerName={playerNames[gameState.currentTurn]}
          isLocked={isBoardLocked}
          lockedKind={lockedKind}
          lockedLabel={compactLockedLabel}
          turnSecondsLeft={turnSecondsLeft}
          onRoll={handleRoll}
          onUndo={handleUndo}
          onConfirm={handleConfirmTurn}
          variant="bar"
        />

        <div className="flex items-center gap-1">
          <EmotePicker
            cooldownSecondsLeft={emoteCooldownSec}
            emotesMuted={emotesMuted}
            onToggleMuteEmotes={toggleMuteEmotes}
            onSelectEmote={handleSendEmote}
            variant="bar"
          />
          <button
            type="button"
            onClick={toggleShowPips}
            aria-label="Toggle pip count"
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border ${
              showPips
                ? "border-gold-500/45 bg-gold-500/15 text-gold-300"
                : "border-obsidian-700 bg-obsidian-900/60 text-ivory-300/75"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Toggle sound"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-obsidian-700 bg-obsidian-900/60 text-ivory-200"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          {isOnlineActive && onlineRoom.status === "playing" ? (
            <button
              type="button"
              onClick={() => setResignConfirmOpen(true)}
              aria-label="Resign match"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/12 text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" />
            </button>
          ) : isOnlineActive ? (
            <button
              type="button"
              onClick={exitOnlineToOffline}
              aria-label="Leave table"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/12 text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startFreshGame()}
              aria-label="New game"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-obsidian-700 bg-obsidian-900/60 text-ivory-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}