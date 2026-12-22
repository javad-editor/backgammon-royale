import { createInitialState, type GameState, type PointState } from "@backgammon/shared";

export type PreviewPreset = "opening" | "midgame" | "endgame";

function emptyBoard(): (PointState | null)[] {
  return Array.from({ length: 24 }, () => null);
}

export function getPreviewState(preset: PreviewPreset): GameState {
  if (preset === "opening") {
    return createInitialState("ivory");
  }

  if (preset === "midgame") {
    const points = emptyBoard();
    // Ivory (15 total: 6 + 3 + 2 + 1 + 2 + 1 bar)
    points[5] = { owner: "ivory", count: 6 };
    points[7] = { owner: "ivory", count: 3 };
    points[11] = { owner: "ivory", count: 2 };
    points[14] = { owner: "ivory", count: 1 }; // Exposed blot
    points[19] = { owner: "ivory", count: 2 };

    // Obsidian (15 total: 5 + 3 + 2 + 1 + 2 + 2 bar)
    points[18] = { owner: "obsidian", count: 5 };
    points[16] = { owner: "obsidian", count: 3 };
    points[12] = { owner: "obsidian", count: 2 };
    points[9] = { owner: "obsidian", count: 1 }; // Exposed blot
    points[4] = { owner: "obsidian", count: 2 };

    return {
      ...createInitialState("ivory"),
      points,
      bar: { ivory: 1, obsidian: 2 },
      borneOff: { ivory: 0, obsidian: 0 },
      turnNumber: 14,
    };
  }

  // Endgame: active bearing-off race with both players having borne off and re-entered
  const points = emptyBoard();
  // Ivory (15 total: 6 + 2 + 2 + 1 + 1 bar + 3 off)
  points[5] = { owner: "ivory", count: 6 };
  points[4] = { owner: "ivory", count: 2 };
  points[2] = { owner: "ivory", count: 2 };
  points[0] = { owner: "ivory", count: 1 };

  // Obsidian (15 total: 5 + 2 + 2 + 1 + 1 bar + 4 off)
  points[18] = { owner: "obsidian", count: 5 };
  points[19] = { owner: "obsidian", count: 2 };
  points[21] = { owner: "obsidian", count: 2 };
  points[23] = { owner: "obsidian", count: 1 };

  return {
    ...createInitialState("obsidian"),
    points,
    bar: { ivory: 1, obsidian: 1 },
    borneOff: { ivory: 3, obsidian: 4 },
    turnNumber: 29,
  };
}