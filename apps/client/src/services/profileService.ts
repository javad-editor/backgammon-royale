import {
  EMPTY_STATS,
  isAvatarId,
  validateUsername,
  type AvatarId,
  type MatchRecord,
  type PlayerProfile,
  type RecordMatchInput,
} from "@backgammon/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const LOCAL_PROFILE_KEY = "bg_royale_profile_v1";
const LOCAL_MATCHES_KEY = "bg_royale_matches_v1";
const MAX_HISTORY_ITEMS = 25;

interface DbProfileRow {
  id: string;
  username: string;
  avatar_id: string;
  wins: number;
  losses: number;
  current_streak: number;
  best_streak: number;
  gammons: number;
  backgammons: number;
  created_at: string;
}

interface DbMatchRow {
  id: string;
  mode: "bot" | "online";
  opponent_name: string;
  opponent_avatar: string;
  player_color: "ivory" | "obsidian";
  result: "win" | "loss";
  win_type: "single" | "gammon" | "backgammon";
  points: number;
  turns: number;
  played_at: string;
}

interface RpcRecordResponse {
  profile: DbProfileRow;
  match: DbMatchRow;
}

function mapProfileRow(row: DbProfileRow, isCloudSynced: boolean): PlayerProfile {
  return {
    id: row.id,
    username: row.username,
    avatarId: isAvatarId(row.avatar_id) ? row.avatar_id : "crown",
    stats: {
      wins: row.wins,
      losses: row.losses,
      currentStreak: row.current_streak,
      bestStreak: row.best_streak,
      gammons: row.gammons,
      backgammons: row.backgammons,
    },
    createdAt: row.created_at,
    isCloudSynced,
  };
}

function mapMatchRow(row: DbMatchRow): MatchRecord {
  return {
    id: row.id,
    mode: row.mode,
    opponentName: row.opponent_name,
    opponentAvatar: isAvatarId(row.opponent_avatar) ? row.opponent_avatar : "shield",
    playerColor: row.player_color,
    result: row.result,
    winType: row.win_type,
    points: row.points,
    turns: row.turns,
    playedAt: row.played_at,
  };
}

function readLocalProfile(): PlayerProfile | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed?.id || !parsed?.username) return null;
    return { ...parsed, isCloudSynced: false };
  } catch {
    return null;
  }
}

function writeLocalProfile(profile: PlayerProfile): void {
  window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
}

function readLocalMatches(): MatchRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_MATCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MatchRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalMatches(matches: MatchRecord[]): void {
  window.localStorage.setItem(
    LOCAL_MATCHES_KEY,
    JSON.stringify(matches.slice(0, MAX_HISTORY_ITEMS))
  );
}

export interface LoadedProfileBundle {
  profile: PlayerProfile | null;
  matches: MatchRecord[];
}

export const profileService = {
  isCloudEnabled(): boolean {
    return isSupabaseConfigured;
  },

  async load(): Promise<LoadedProfileBundle> {
    if (supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const [{ data: profileRow }, { data: matchRows }] = await Promise.all([
          supabase
            .from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle<DbProfileRow>(),
          supabase
            .from("matches")
            .select("*")
            .eq("user_id", session.user.id)
            .order("played_at", { ascending: false })
            .limit(MAX_HISTORY_ITEMS)
            .returns<DbMatchRow[]>(),
        ]);

        if (profileRow) {
          return {
            profile: mapProfileRow(profileRow, true),
            matches: (matchRows ?? []).map(mapMatchRow),
          };
        }
      }
    }

    return {
      profile: readLocalProfile(),
      matches: readLocalMatches(),
    };
  },

  async create(usernameInput: string, avatarId: AvatarId): Promise<PlayerProfile> {
    const check = validateUsername(usernameInput);
    if (!check.valid) {
      throw new Error(check.error ?? "Invalid username");
    }

    if (supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      let userId = session?.user?.id;

      if (!userId) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error || !data.user) {
          throw new Error(
            error?.message ??
              "Anonymous sign-in failed. Verify it is enabled in Supabase Auth settings."
          );
        }
        userId = data.user.id;
      }

      const { data: row, error: upsertError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: userId,
            username: check.cleaned,
            avatar_id: avatarId,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single<DbProfileRow>();

      if (upsertError || !row) {
        throw new Error(upsertError?.message ?? "Could not save profile to Supabase");
      }

      const cloudProfile = mapProfileRow(row, true);
      writeLocalProfile(cloudProfile);
      return cloudProfile;
    }

    // Local fallback when Supabase env vars are not configured yet
    const localProfile: PlayerProfile = {
      id: crypto.randomUUID(),
      username: check.cleaned,
      avatarId,
      stats: { ...EMPTY_STATS },
      createdAt: new Date().toISOString(),
      isCloudSynced: false,
    };
    writeLocalProfile(localProfile);
    return localProfile;
  },

  async update(
    current: PlayerProfile,
    usernameInput: string,
    avatarId: AvatarId
  ): Promise<PlayerProfile> {
    const check = validateUsername(usernameInput);
    if (!check.valid) {
      throw new Error(check.error ?? "Invalid username");
    }

    if (supabase && current.isCloudSynced) {
      const { data: row, error } = await supabase
        .from("profiles")
        .update({
          username: check.cleaned,
          avatar_id: avatarId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", current.id)
        .select("*")
        .single<DbProfileRow>();

      if (error || !row) {
        throw new Error(error?.message ?? "Could not update profile");
      }

      const updated = mapProfileRow(row, true);
      writeLocalProfile(updated);
      return updated;
    }

    const updated: PlayerProfile = {
      ...current,
      username: check.cleaned,
      avatarId,
    };
    writeLocalProfile(updated);
    return updated;
  },

  async recordMatch(
    current: PlayerProfile,
    input: RecordMatchInput
  ): Promise<{ profile: PlayerProfile; match: MatchRecord }> {
    if (supabase && current.isCloudSynced) {
      const { data, error } = await supabase.rpc("record_match_result", {
        p_mode: input.mode,
        p_opponent_name: input.opponentName,
        p_opponent_avatar: input.opponentAvatar,
        p_player_color: input.playerColor,
        p_result: input.result,
        p_win_type: input.winType,
        p_points: input.points,
        p_turns: Math.max(1, input.turns),
      });

      if (!error && data) {
        const payload = data as RpcRecordResponse;
        const nextProfile = mapProfileRow(payload.profile, true);
        const nextMatch = mapMatchRow(payload.match);
        writeLocalProfile(nextProfile);
        return { profile: nextProfile, match: nextMatch };
      }
    }

    // Local fallback calculation
    const nextStreak =
      input.result === "win" ? current.stats.currentStreak + 1 : 0;

    const nextProfile: PlayerProfile = {
      ...current,
      stats: {
        wins: current.stats.wins + (input.result === "win" ? 1 : 0),
        losses: current.stats.losses + (input.result === "loss" ? 1 : 0),
        currentStreak: nextStreak,
        bestStreak: Math.max(current.stats.bestStreak, nextStreak),
        gammons:
          current.stats.gammons +
          (input.result === "win" && input.winType === "gammon" ? 1 : 0),
        backgammons:
          current.stats.backgammons +
          (input.result === "win" && input.winType === "backgammon" ? 1 : 0),
      },
    };

    const nextMatch: MatchRecord = {
      id: crypto.randomUUID(),
      ...input,
      turns: Math.max(1, input.turns),
      playedAt: new Date().toISOString(),
    };

    writeLocalProfile(nextProfile);
    writeLocalMatches([nextMatch, ...readLocalMatches()]);

    return { profile: nextProfile, match: nextMatch };
  },
};