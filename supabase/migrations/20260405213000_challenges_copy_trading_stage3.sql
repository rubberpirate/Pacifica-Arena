create table if not exists public.copy_trade_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  pacifica_account text not null,
  agent_wallet text,
  private_key text not null,
  allocation_ratio numeric(10, 4) not null default 1,
  slippage_percent numeric(10, 4) not null default 0.5,
  is_enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.copied_trades (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null references public.users(id) on delete cascade,
  follower_id uuid not null references public.users(id) on delete cascade,
  source_trade_id text not null,
  source_account text not null,
  follower_account text not null,
  symbol text not null,
  side text not null,
  leader_amount numeric(20, 8) not null,
  follower_amount numeric(20, 8) not null,
  builder_code text,
  status text not null default 'pending',
  pacifica_response jsonb,
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (follower_id, source_trade_id)
);

create index if not exists copy_trade_credentials_user_id_idx
  on public.copy_trade_credentials (user_id);

create index if not exists copied_trades_leader_id_idx
  on public.copied_trades (leader_id);

create index if not exists copied_trades_follower_id_idx
  on public.copied_trades (follower_id);

create index if not exists copied_trades_status_created_at_idx
  on public.copied_trades (status, created_at desc);
