-- ISOLATED TEST DATABASE ONLY. Uses fixture Auth roles and fake users.
\set ON_ERROR_STOP on
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000011','cas-a@example.invalid'),
 ('00000000-0000-0000-0000-000000000012','cas-b@example.invalid');
insert into public.farm_promotions(code,reward,max_uses) values ('CASPROMO',10,10);
do $$ begin
 if has_function_privilege('anon','public.farm_save_compare_and_set(timestamptz,jsonb)','execute') then raise exception 'anon can call CAS'; end if;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000011';
do $$ declare first_version timestamptz; second_version timestamptz; ok boolean; begin
 select applied,current_updated_at into ok,first_version from public.farm_save_compare_and_set(null,'{"money":100}');
 if not ok or first_version is null then raise exception 'initial insert failed'; end if;
 select applied into ok from public.farm_save_compare_and_set(null,'{"money":999}');
 if ok then raise exception 'existing row accepted as new'; end if;
 select applied,current_updated_at into ok,second_version from public.farm_save_compare_and_set(first_version,'{"money":110}');
 if not ok or second_version is null then raise exception 'matching update failed'; end if;
 select applied into ok from public.farm_save_compare_and_set(first_version,'{"money":999}');
 if ok then raise exception 'stale update accepted'; end if;
 if (select (state->>'money')::numeric from public.farm_saves where player_id=auth.uid()::text)<>110 then raise exception 'stale update changed save'; end if;
 perform public.farm_redeem_code('CASPROMO');
 select applied into ok from public.farm_save_compare_and_set(second_version,'{"money":0}');
 if ok then raise exception 'stale snapshot overwrote promo'; end if;
 if (select (state->>'money')::numeric from public.farm_saves where player_id=auth.uid()::text)<>120 then raise exception 'promo balance changed'; end if;
 begin
   perform public.farm_save_compare_and_set(null,'[]'::jsonb);raise exception 'invalid payload accepted';
 exception when raise_exception then if sqlerrm='invalid payload accepted' then raise; end if; end;
end $$;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000012';
do $$ declare ok boolean; begin
 select applied into ok from public.farm_save_compare_and_set(null,'{"money":50}');
 if not ok then raise exception 'second owner insert failed'; end if;
 if (select count(*) from public.farm_saves)<>1 then raise exception 'cross-owner row visible'; end if;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub='';
do $$ begin
 begin
   perform public.farm_save_compare_and_set(null,'{}'::jsonb);raise exception 'unauthenticated call accepted';
 exception when raise_exception then if sqlerrm='unauthenticated call accepted' then raise; end if; end;
end $$;
reset role;
\echo 'PASS: CAS creation, stale write, promo conflict, input validation and owner isolation.'
