-- ISOLATED TEST DATABASE ONLY: inserts fixture users and modifies save rows.
\set ON_ERROR_STOP on
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','a@example.invalid'),
 ('00000000-0000-0000-0000-000000000002','b@example.invalid');
insert into public.farm_saves(player_id,state) values
 ('00000000-0000-0000-0000-000000000001','{"money":100,"xp":0,"level":1}'),
 ('00000000-0000-0000-0000-000000000002','{"money":50,"xp":0,"level":1}');
insert into public.farm_promotions(code,reward,max_uses) values ('TEST100',100,10);
do $$ begin
 if has_table_privilege('anon','public.farm_saves','select') then raise exception 'anon can read saves'; end if;
 if has_function_privilege('anon','public.farm_redeem_code(text)','execute') then raise exception 'anon can redeem'; end if;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ declare count_rows integer; begin
 select count(*) into count_rows from public.farm_saves;
 if count_rows<>1 then raise exception 'owner row visibility failed'; end if;
 update public.farm_saves set state='{"money":999}' where player_id='00000000-0000-0000-0000-000000000002';
 get diagnostics count_rows=row_count;
 if count_rows<>0 then raise exception 'cross-owner update allowed'; end if;
 begin
   insert into public.farm_saves(player_id,state) values ('00000000-0000-0000-0000-000000000003','{}');
   raise exception 'foreign insert unexpectedly succeeded';
 exception when insufficient_privilege then null; end;
 -- This confirms the current security gap: own balance is client writable.
 update public.farm_saves set state=jsonb_set(state,'{money}','999'::jsonb) where player_id=auth.uid()::text;
 if (select (state->>'money')::integer from public.farm_saves where player_id=auth.uid()::text)<>999 then raise exception 'unexpected owner write behavior'; end if;
 update public.farm_saves set state=jsonb_set(state,'{money}','100'::jsonb) where player_id=auth.uid()::text;
 if public.farm_redeem_code('TEST100')<>100 then raise exception 'redemption failed'; end if;
 if (select (state->>'money')::integer from public.farm_saves where player_id=auth.uid()::text)<>200 then raise exception 'redemption balance wrong'; end if;
 begin
   perform public.farm_redeem_code('TEST100');raise exception 'duplicate unexpectedly succeeded';
 exception when raise_exception then if sqlerrm='duplicate unexpectedly succeeded' then raise; end if; end;
 begin
   perform public.farm_admin_set_events(true,true);raise exception 'non-admin update unexpectedly succeeded';
 exception when raise_exception then if sqlerrm='non-admin update unexpectedly succeeded' then raise; end if; end;
end $$;
reset role;
insert into public.farm_admins(user_id) values ('00000000-0000-0000-0000-000000000001');
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ begin
 if not public.farm_is_admin() then raise exception 'admin check failed'; end if;
 perform public.farm_admin_set_events(true,false);
 if not (select double_xp from public.farm_get_events()) then raise exception 'admin event update failed'; end if;
end $$;
reset role;
\echo 'PASS: owner RLS, anon permissions, serial promo deduplication and admin RPC checks; owner balance write confirmed.'
