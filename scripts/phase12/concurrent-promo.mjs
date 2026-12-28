import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';

// Run only against the disposable, network-isolated Phase 12 test container.
const container=process.argv[2];
if(container!=='farm-life-phase12-qa-20261229')throw new Error('Refusing non-test container');
const code=`RACE${Date.now()}`;
const psql=sql=>execFileSync('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-Atc',sql],{encoding:'utf8'}).trim();
const baseline=Number(psql("select sum((state->>'money')::numeric) from public.farm_saves"));
psql(`insert into public.farm_promotions(code,reward,max_uses) values ('${code}',7,1)`);
function claim(id,promo=code){return new Promise((resolve,reject)=>{const sql=`set role authenticated; set request.jwt.claim.sub='${id}'; select public.farm_redeem_code('${promo}');`;const proc=spawn('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-Atc',sql],{windowsHide:true});let stderr='';proc.stderr.on('data',part=>stderr+=part);proc.on('error',reject);proc.on('close',status=>resolve({status,stderr}));});}
const results=await Promise.all([claim('00000000-0000-0000-0000-000000000001'),claim('00000000-0000-0000-0000-000000000002')]);
assert.equal(results.filter(item=>item.status===0).length,1,'exactly one simultaneous claim should succeed');
assert.equal(results.filter(item=>item.status!==0).length,1);
assert.equal(psql(`select count(*) from public.farm_promotion_redemptions where code='${code}'`),'1');
assert.equal(Number(psql("select sum((state->>'money')::numeric) from public.farm_saves")),baseline+7);
const second=`DUP${Date.now()}`;
psql(`insert into public.farm_promotions(code,reward,max_uses) values ('${second}',11,10)`);
const duplicate=await Promise.all([claim('00000000-0000-0000-0000-000000000001',second),claim('00000000-0000-0000-0000-000000000001',second)]);
assert.equal(duplicate.filter(item=>item.status===0).length,1,'same user should redeem only once');
assert.equal(psql(`select count(*) from public.farm_promotion_redemptions where code='${second}'`),'1');
assert.equal(Number(psql("select sum((state->>'money')::numeric) from public.farm_saves")),baseline+18);
console.log('PASS: concurrent one-use limit and same-user duplicate claims credit exactly once.');
