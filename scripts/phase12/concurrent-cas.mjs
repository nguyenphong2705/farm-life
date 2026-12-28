import assert from 'node:assert/strict';
import { spawn,execFileSync } from 'node:child_process';

// Only for the disposable Phase 12 test container with fake Auth users.
const container=process.argv[2];if(container!=='farm-life-phase12-cas-qa')throw new Error('Refusing non-test container');
const sql=text=>execFileSync('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-Atc',text],{encoding:'utf8'}).trim();
function save(user,version,amount){return new Promise((resolve,reject)=>{
  const timestamp=version===null?'null':`'${version}'::timestamptz`;
  const query=`set role authenticated; set request.jwt.claim.sub='${user}'; select applied from public.farm_save_compare_and_set(${timestamp},'{"money":${amount}}'::jsonb);`;
  const proc=spawn('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-Atc',query],{windowsHide:true});let stdout='',stderr='';proc.stdout.on('data',part=>stdout+=part);proc.stderr.on('data',part=>stderr+=part);proc.on('error',reject);proc.on('close',status=>status===0?resolve(stdout.trim().split(/\r?\n/).at(-1)):reject(new Error(stderr)));
});}
const owner='00000000-0000-0000-0000-000000000011';
const version=sql(`select updated_at::text from public.farm_saves where player_id='${owner}'`);
const updates=await Promise.all([save(owner,version,121),save(owner,version,122)]);
assert.deepEqual([...updates].sort(),['f','t']);
assert.ok(['121','122'].includes(sql(`select state->>'money' from public.farm_saves where player_id='${owner}'`)));
const newOwner='00000000-0000-0000-0000-000000000013';
sql(`insert into auth.users(id,email) values ('${newOwner}','cas-c@example.invalid')`);
const inserts=await Promise.all([save(newOwner,null,1),save(newOwner,null,2)]);
assert.deepEqual([...inserts].sort(),['f','t']);
assert.equal(sql(`select count(*) from public.farm_saves where player_id='${newOwner}'`),'1');
console.log('PASS: concurrent CAS updates and first inserts each accept exactly one writer.');
