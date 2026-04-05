create extension if not exists pgcrypto;

do $$
begin
  create type public.market_status as enum ('open', 'closed', 'resolved');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.market_direction as enum ('above', 'below');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.position_side as enum ('yes', 'no');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.challenge_tier as enum ('bronze', 'silver', 'gold', 'diamond');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.challenge_status as enum ('upcoming', 'active', 'completed');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.agent_mode as enum ('suggest', 'semi', 'full');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.predicted_side as enum ('yes', 'no');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.leader_type as enum ('human', 'agent');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null unique,
  privy_id text not null unique,
  username text,
  avatar text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.markets (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  asset text not null,
  target_price numeric(20, 8) not null,
  direction public.market_direction not null,
  stake_total numeric(20, 8) not null default 0,
  yes_pool numeric(20, 8) not null default 0,
  no_pool numeric(20, 8) not null default 0,
  deadline timestamptz not null,
  status public.market_status not null default 'open',
  resolution_price numeric(20, 8),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  market_id uuid not null references public.markets(id) on delete cascade,
  side public.position_side not null,
  stake_amount numeric(20, 8) not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  tier public.challenge_tier not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status public.challenge_status not null default 'upcoming',
  prize_pool numeric(20, 8) not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.challenge_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  wallet_address text not null,
  sharpe_score numeric(20, 8) not null default 0,
  pnl numeric(20, 8) not null default 0,
  rank integer,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, challenge_id)
);

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  mode public.agent_mode not null,
  risk_cap_usd numeric(20, 8) not null,
  confidence_threshold numeric(10, 4) not null,
  win_rate numeric(10, 4) not null default 0,
  roi numeric(10, 4) not null default 0,
  follower_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.agent_predictions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  market_id uuid not null references public.markets(id) on delete cascade,
  confidence_score numeric(10, 4) not null,
  predicted_side public.predicted_side not null,
  reasoning text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.copy_relations (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.users(id) on delete cascade,
  leader_id uuid not null,
  leader_type public.leader_type not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (follower_id, leader_id, leader_type)
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.users(id) on delete cascade,
  referee_id uuid not null references public.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default timezone('utc', now()),
  unique (referrer_id, referee_id)
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  badge_type text not null,
  metadata_uri text,
  earned_at timestamptz not null default timezone('utc', now())
);

create index if not exists markets_creator_id_idx on public.markets (creator_id);
create index if not exists markets_status_deadline_idx on public.markets (status, deadline);
create index if not exists positions_user_market_idx on public.positions (user_id, market_id);
create index if not exists challenges_status_time_idx on public.challenges (status, start_time, end_time);
create index if not exists challenge_entries_challenge_rank_idx on public.challenge_entries (challenge_id, rank);
create index if not exists agents_creator_id_idx on public.agents (creator_id);
create index if not exists agent_predictions_agent_id_idx on public.agent_predictions (agent_id);
create index if not exists agent_predictions_market_id_idx on public.agent_predictions (market_id);
create index if not exists copy_relations_follower_id_idx on public.copy_relations (follower_id);
create index if not exists badges_user_id_idx on public.badges (user_id);
