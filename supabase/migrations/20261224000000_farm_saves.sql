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
