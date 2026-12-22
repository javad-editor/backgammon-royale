-- 1. Player Profiles Table (1-to-1 with Supabase Auth users, including Anonymous)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (char_length(trim(username)) between 2 and 18),
  avatar_id text not null default 'crown',
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  gammons integer not null default 0 check (gammons >= 0),
  backgammons integer not null default 0 check (backgammons >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Match History Table
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('bot', 'online')),
  opponent_name text not null,
  opponent_avatar text not null default 'knight',
  player_color text not null check (player_color in ('ivory', 'obsidian')),
  result text not null check (result in ('win', 'loss')),
  win_type text not null check (win_type in ('single', 'gammon', 'backgammon')),
  points integer not null check (points in (1, 2, 3)),
  turns integer not null check (turns >= 1),
  played_at timestamptz not null default now()
);

create index if not exists matches_user_played_idx
  on public.matches (user_id, played_at desc);

-- 3. Row-Level Security (Strict per-user isolation)
alter table public.profiles enable row level security;
alter table public.matches enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can create their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can view their own matches"
  on public.matches for select
  using (auth.uid() = user_id);

create policy "Users can insert their own matches"
  on public.matches for insert
  with check (auth.uid() = user_id);

-- 4. Atomic Match Recording RPC (updates stats + inserts match in one transaction)
create or replace function public.record_match_result(
  p_mode text,
  p_opponent_name text,
  p_opponent_avatar text,
  p_player_color text,
  p_result text,
  p_win_type text,
  p_points integer,
  p_turns integer
)
returns jsonb
language plpgsql
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_match public.matches;
  v_next_streak integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.matches (
    user_id, mode, opponent_name, opponent_avatar,
    player_color, result, win_type, points, turns
  )
  values (
    v_uid, p_mode, p_opponent_name, p_opponent_avatar,
    p_player_color, p_result, p_win_type, p_points, p_turns
  )
  returning * into v_match;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if p_result = 'win' then
    v_next_streak := v_profile.current_streak + 1;
  else
    v_next_streak := 0;
  end if;

  update public.profiles
  set
    wins = wins + case when p_result = 'win' then 1 else 0 end,
    losses = losses + case when p_result = 'loss' then 1 else 0 end,
    current_streak = v_next_streak,
    best_streak = greatest(best_streak, v_next_streak),
    gammons = gammons + case when p_result = 'win' and p_win_type = 'gammon' then 1 else 0 end,
    backgammons = backgammons + case when p_result = 'win' and p_win_type = 'backgammon' then 1 else 0 end,
    updated_at = now()
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'match', to_jsonb(v_match)
  );
end;
$$;