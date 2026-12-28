-- ISOLATED TEST DATABASE ONLY: intentionally overwrites a fixture save.
\set ON_ERROR_STOP on
insert into public.farm_promotions(code,reward,max_uses) values ('STALE1',13,10);
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ declare a jsonb; b jsonb; snapshot jsonb; expected numeric; begin
  select state into a from public.farm_saves where player_id=auth.uid()::text;
  b:=a;
  a:=jsonb_set(a,'{money}',to_jsonb((a->>'money')::numeric+10));
  b:=jsonb_set(b,'{money}',to_jsonb((b->>'money')::numeric+20));
  update public.farm_saves set state=a where player_id=auth.uid()::text;
  update public.farm_saves set state=b where player_id=auth.uid()::text;
  if (select state from public.farm_saves where player_id=auth.uid()::text)<>b then raise exception 'unexpected stale-write result'; end if;
  select state into snapshot from public.farm_saves where player_id=auth.uid()::text;
  expected:=(snapshot->>'money')::numeric;
  perform public.farm_redeem_code('STALE1');
  update public.farm_saves set state=snapshot where player_id=auth.uid()::text;
  if (select (state->>'money')::numeric from public.farm_saves where player_id=auth.uid()::text)<>expected then raise exception 'unexpected balance after stale overwrite'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.farm_promotion_redemptions where code='STALE1') then raise exception 'redemption record missing'; end if;
end $$;
\echo 'CONFIRMED: stale owner snapshots overwrite earlier changes and can erase a credited promo while leaving its redemption record.'
