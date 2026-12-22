export const ENGINE_VERSION = "0.6.5";

export interface SystemHealth {
  engineVersion: string;
  status: "ready";
}

export function getEngineHealth(): SystemHealth {
  return {
    engineVersion: ENGINE_VERSION,
    status: "ready",
  };
}

export * from "./types.ts";
export * from "./constants.ts";
export * from "./engine.ts";
export * from "./bot.ts";
export * from "./profile.ts";
export * from "./emotes.ts";
export * from "./multiplayer.ts";