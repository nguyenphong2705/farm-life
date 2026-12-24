create schema if not exists public;

do $$
begin
  if not exists (select from pg_catalog.pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
end
$$;

create table if not exists public.farm_saves (
  player_id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.farm_saves enable row level security;
grant usage on schema public to anon;
grant select, insert, update on public.farm_saves to anon;

drop policy if exists "local anon can read saves" on public.farm_saves;
drop policy if exists "local anon can insert saves" on public.farm_saves;
drop policy if exists "local anon can update saves" on public.farm_saves;

create policy "local anon can read saves" on public.farm_saves for select to anon using (true);
create policy "local anon can insert saves" on public.farm_saves for insert to anon with check (true);
create policy "local anon can update saves" on public.farm_saves for update to anon using (true) with check (true);

notify pgrst, 'reload schema';

-- The local PostgREST stack uses the same server-side save timestamp.
create or replace function public.farm_set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists farm_saves_updated_at on public.farm_saves;
create trigger farm_saves_updated_at before insert or update on public.farm_saves
for each row execute function public.farm_set_updated_at();
create or replace function public.farm_server_time() returns timestamptz
language sql stable set search_path = '' as $$ select now(); $$;
grant execute on function public.farm_server_time() to anon;
notify pgrst, 'reload schema';
