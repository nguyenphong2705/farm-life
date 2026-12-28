-- Optional optimistic-concurrency primitive for the player's own snapshot.
-- This does not secure client-controlled money, XP or ownership and does not
-- revoke legacy direct writes. Integrate clients only after staging tests.
alter table public.farm_saves add column if not exists revision bigint not null default 0;
create or replace function public.farm_increment_save_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
drop trigger if exists farm_saves_revision on public.farm_saves;
create trigger farm_saves_revision before update on public.farm_saves
for each row execute function public.farm_increment_save_revision();

create or replace function public.farm_save_compare_and_set(
  p_expected_revision text,
  p_state jsonb
) returns table(applied boolean, current_revision text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_player_id text;
  v_revision text;
  v_expected bigint;
begin
  if auth.uid() is null then raise exception 'Vui lòng đăng nhập'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'Dữ liệu lưu không hợp lệ'; end if;
  if p_expected_revision is not null then
    if p_expected_revision !~ '^(0|[1-9][0-9]{0,18})$' then raise exception 'Phiên bản lưu không hợp lệ'; end if;
    begin v_expected := p_expected_revision::bigint;
    exception when numeric_value_out_of_range then raise exception 'Phiên bản lưu không hợp lệ'; end;
  end if;
  v_player_id := auth.uid()::text;
  if p_expected_revision is null then
    insert into public.farm_saves(player_id,state) values (v_player_id,p_state)
      on conflict (player_id) do nothing returning revision::text into v_revision;
  else
    update public.farm_saves set state=p_state
      where player_id=v_player_id and revision=v_expected
      returning revision::text into v_revision;
  end if;
  if found then return query select true,v_revision; return; end if;
  select s.revision::text into v_revision from public.farm_saves s where s.player_id=v_player_id;
  return query select false,v_revision;
end;
$$;
revoke all on function public.farm_save_compare_and_set(text,jsonb) from public, anon;
grant execute on function public.farm_save_compare_and_set(text,jsonb) to authenticated;
