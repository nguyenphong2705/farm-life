-- Farm-Life Supabase schema (no player data or admin credentials).
-- Review before running: this file replaces farm_saves policies and function definitions.
-- Run in the Supabase SQL Editor after making a backup of any existing project.
BEGIN;

-- Source: supabase/migrations/20261224000000_farm_saves.sql
-- One row per authenticated player. The JSON document preserves the existing
-- GameState, including plots, inventory, orders, structures and worker data.
create table if not exists public.farm_saves (
  player_id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.farm_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists farm_saves_updated_at on public.farm_saves;
create trigger farm_saves_updated_at before insert or update on public.farm_saves
for each row execute function public.farm_set_updated_at();

alter table public.farm_saves enable row level security;
revoke all on public.farm_saves from anon;
grant select, insert, update on public.farm_saves to authenticated;
drop policy if exists "local anon can read saves" on public.farm_saves;
drop policy if exists "local anon can insert saves" on public.farm_saves;
drop policy if exists "local anon can update saves" on public.farm_saves;
drop policy if exists "farm owner reads" on public.farm_saves;
drop policy if exists "farm owner inserts" on public.farm_saves;
drop policy if exists "farm owner updates" on public.farm_saves;
create policy "farm owner reads" on public.farm_saves for select to authenticated using (player_id = (select auth.uid())::text);
create policy "farm owner inserts" on public.farm_saves for insert to authenticated with check (player_id = (select auth.uid())::text);
create policy "farm owner updates" on public.farm_saves for update to authenticated using (player_id = (select auth.uid())::text) with check (player_id = (select auth.uid())::text);

create or replace function public.farm_server_time() returns timestamptz
language sql stable set search_path = '' as $$ select now(); $$;
revoke all on function public.farm_server_time() from public;
grant execute on function public.farm_server_time() to authenticated;

-- Source: supabase/migrations/20261225000000_admin_promotions.sql
-- Run after the farm_saves migration. Admin membership is assigned manually
-- in the SQL editor to a verified Supabase Auth user, never by the client.
create table if not exists public.farm_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.farm_promotions (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,32}$'),
  reward integer not null check (reward between 1 and 1000000),
  max_uses integer not null check (max_uses between 1 and 1000000),
  enabled boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.farm_promotion_redemptions (
  code text not null references public.farm_promotions(code),
  player_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, player_id)
);
alter table public.farm_admins enable row level security;
alter table public.farm_promotions enable row level security;
alter table public.farm_promotion_redemptions enable row level security;
revoke all on public.farm_admins, public.farm_promotions, public.farm_promotion_redemptions from public, anon, authenticated;

create or replace function public.farm_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.farm_admins where user_id = auth.uid());
$$;

create or replace function public.farm_admin_players()
returns table (player_id uuid, email text, display_name text, level integer, money numeric, last_saved timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.farm_is_admin() then raise exception 'Không có quyền quản trị'; end if;
  return query select u.id, u.email::text, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''),
    case when s.state->>'level' ~ '^[0-9]{1,8}$' then (s.state->>'level')::integer else null end,
    case when s.state->>'money' ~ '^[0-9]{1,12}(\.[0-9]{1,2})?$' then (s.state->>'money')::numeric else null end,
    s.updated_at from auth.users u left join public.farm_saves s on s.player_id = u.id::text
    order by u.created_at desc limit 500;
end;
$$;

create or replace function public.farm_admin_codes()
returns table (code text, reward integer, max_uses integer, uses bigint, enabled boolean, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.farm_is_admin() then raise exception 'Không có quyền quản trị'; end if;
  return query select p.code, p.reward, p.max_uses, count(r.player_id), p.enabled, p.expires_at
    from public.farm_promotions p left join public.farm_promotion_redemptions r on r.code = p.code
    group by p.code order by p.created_at desc limit 500;
end;
$$;

create or replace function public.farm_admin_create_code(p_code text, p_reward integer, p_max_uses integer, p_expires_at timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.farm_is_admin() then raise exception 'Không có quyền quản trị'; end if;
  insert into public.farm_promotions(code, reward, max_uses, expires_at)
    values (upper(trim(p_code)), p_reward, p_max_uses, p_expires_at);
end;
$$;
create or replace function public.farm_admin_toggle_code(p_code text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.farm_is_admin() then raise exception 'Không có quyền quản trị'; end if;
  update public.farm_promotions set enabled = p_enabled where code = p_code;
end;
$$;

-- The row lock serializes the usage limit and the unique key enforces one use per player.
create or replace function public.farm_redeem_code(p_code text) returns integer
language plpgsql security definer set search_path = '' as $$
declare promo public.farm_promotions%rowtype; used bigint;
begin
  if auth.uid() is null then raise exception 'Vui lòng đăng nhập'; end if;
  select * into promo from public.farm_promotions where code = upper(trim(p_code)) for update;
  if not found or not promo.enabled or (promo.expires_at is not null and promo.expires_at <= now()) then raise exception 'Mã không hợp lệ hoặc đã hết hạn'; end if;
  select count(*) into used from public.farm_promotion_redemptions where code = promo.code;
  if used >= promo.max_uses then raise exception 'Mã đã hết lượt sử dụng'; end if;
  if exists (select 1 from public.farm_promotion_redemptions where code = promo.code and player_id = auth.uid()) then raise exception 'Bạn đã sử dụng mã này'; end if;
  update public.farm_saves set state = jsonb_set(state, '{money}', to_jsonb(coalesce((state->>'money')::numeric, 0) + promo.reward)) where player_id = auth.uid()::text;
  if not found then raise exception 'Nông trại chưa được đồng bộ'; end if;
  insert into public.farm_promotion_redemptions(code, player_id) values (promo.code, auth.uid());
  return promo.reward;
end;
$$;
revoke all on function public.farm_is_admin(), public.farm_admin_players(), public.farm_admin_codes(), public.farm_admin_create_code(text, integer, integer, timestamptz), public.farm_admin_toggle_code(text, boolean), public.farm_redeem_code(text) from public, anon;
grant execute on function public.farm_is_admin(), public.farm_admin_players(), public.farm_admin_codes(), public.farm_admin_create_code(text, integer, integer, timestamptz), public.farm_admin_toggle_code(text, boolean), public.farm_redeem_code(text) to authenticated;

-- Source: supabase/migrations/20261226000000_farm_events.sql
-- Event flags are readable through the authenticated RPC; only a manually
-- assigned farm administrator may update them.
create table if not exists public.farm_events (
  id boolean primary key default true check (id),
  double_xp boolean not null default false,
  upgrade_discount boolean not null default false
);
insert into public.farm_events(id) values (true) on conflict do nothing;
alter table public.farm_events enable row level security;
revoke all on public.farm_events from public, anon, authenticated;
create or replace function public.farm_get_events()
returns table(double_xp boolean, upgrade_discount boolean)
language sql stable security definer set search_path = '' as $$
  select e.double_xp, e.upgrade_discount from public.farm_events e where e.id;
$$;
create or replace function public.farm_admin_set_events(p_double_xp boolean, p_upgrade_discount boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.farm_is_admin() then raise exception 'Không có quyền quản trị'; end if;
  update public.farm_events set double_xp = p_double_xp, upgrade_discount = p_upgrade_discount where id;
end;
$$;
revoke all on function public.farm_get_events(), public.farm_admin_set_events(boolean, boolean) from public, anon;
grant execute on function public.farm_get_events(), public.farm_admin_set_events(boolean, boolean) to authenticated;

-- Source: supabase/migrations/20261229000000_farm_save_cas.sql
-- Optional concurrency primitive; legacy clients still use direct writes.
create or replace function public.farm_save_compare_and_set(
  p_expected_updated_at timestamptz, p_state jsonb
) returns table(applied boolean, current_updated_at timestamptz)
language plpgsql security invoker set search_path = '' as $$
declare v_player_id text; v_updated_at timestamptz;
begin
  if auth.uid() is null then raise exception 'Vui lòng đăng nhập'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'Dữ liệu lưu không hợp lệ'; end if;
  v_player_id := auth.uid()::text;
  if p_expected_updated_at is null then
    insert into public.farm_saves(player_id,state) values (v_player_id,p_state)
      on conflict (player_id) do nothing returning updated_at into v_updated_at;
  else
    update public.farm_saves set state=p_state where player_id=v_player_id and updated_at=p_expected_updated_at
      returning updated_at into v_updated_at;
  end if;
  if found then return query select true,v_updated_at; return; end if;
  select s.updated_at into v_updated_at from public.farm_saves s where s.player_id=v_player_id;
  return query select false,v_updated_at;
end;
$$;
revoke all on function public.farm_save_compare_and_set(timestamptz,jsonb) from public, anon;
grant execute on function public.farm_save_compare_and_set(timestamptz,jsonb) to authenticated;

COMMIT;
