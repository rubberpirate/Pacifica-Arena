alter table public.markets
  add column if not exists creation_fee numeric(20, 8) not null default 5,
  add column if not exists stake_minimum numeric(20, 8) not null default 10;

alter table public.positions
  add column if not exists payout_amount numeric(20, 8) not null default 0;

create index if not exists positions_market_created_at_idx
  on public.positions (market_id, created_at desc);
