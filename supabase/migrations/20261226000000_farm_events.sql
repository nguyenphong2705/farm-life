-- Global events are separate from redeemable promotion codes.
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
