'use strict';
const assert=require('node:assert/strict');
module.exports=async function({db,login,scalar,admin,editor}){
  const first='owner@example.test', guest='new-member@example.test';
  async function service(){await db.exec('reset role; set role service_role');}
  async function start(email,purpose='request'){
    return db.query('select cse15_start($1,$2,$3,$4,$5)',[email,purpose,'Bénévole','Sports',first]);
  }
  async function factor(aal){await db.query("select set_config('test.aal',$1,false)",[aal]);}
  const job=()=>scalar('select cse15_take_mail()');
  const finish=j=>db.query('select cse15_finish_mail($1,$2,true)',[j.id,j.lease]);
  await login(admin);await factor('aal1');
  assert.equal(await scalar('select count(*)::int from cse_activities'),0);
  assert.equal(await scalar("select private.cse_can_write('{}')"),false);
  await assert.rejects(db.exec('select cse15_requests()'),/double authentification/);
  await assert.rejects(db.exec('select cse_reset_workspace()'),/Administration/);
  await assert.rejects(start(first),/permission denied/);
  await service();await start(first,'recover');assert.equal(await job(),null);
  await start(guest);await start(guest);const alert=await job();
  assert.equal(alert.kind,'notify');assert.deepEqual(alert.recipients,['admin@example.test']);await finish(alert);
  await login(editor);await assert.rejects(db.exec('select cse15_requests()'),/Administration/);
  await login(admin);await factor('aal2');
  const request=(await db.query('select * from cse15_requests()')).rows[0];assert.equal(request.email,guest);
  const grant=()=>db.query("select cse15_decide($1,'editor',array['Sports'],$2,'invite')",[guest,request.id]);
  await grant();await assert.rejects(grant(),/déjà été traitée/);
  await service();const invite=await job();assert.equal(invite.link_type,'invite');assert.deepEqual(invite.recipients,[guest]);
  assert.equal(await job(),null);await finish(invite);
  await db.exec('reset role');
  const id='00000000-0000-4000-8000-000000000022';
  await db.query('insert into auth.users values($1,$2,now())',[id,guest]);
  await login(id);await db.exec('select cse_claim_access()');
  assert.equal(await scalar("select private.cse_can_write('{\"commission\":\"Sports\"}')"),true);
  assert.equal(await scalar("select private.cse_can_write('{\"commission\":\"Culture\"}')"),false);
  await service();await start(guest,'recover'); const recovery=await job();assert.equal(recovery.link_type,'recovery'); await finish(recovery);
  await start(guest,'recover'); assert.equal(await job(),null); // quatrième demande sur l'heure.
  await start('denied@example.test'); await login(admin); const pending=(await db.query('select * from cse15_requests()')).rows[0];
  await db.query("select cse15_decide($1,null,null,$2,'reject')",[pending.email,pending.id]); await service();assert.equal(await job(),null);
  // Nouvelle installation, isolée par une transaction annulée.
  await db.exec('reset role; begin; delete from private.cse_first_admin; delete from public.cse_members; delete from private.cse_pending; delete from private.cse_access_limits');
  await service();await start('other@example.test','recover');assert.equal(await job(),null);
  await start(first,'recover');const ownerJob=await job();assert.deepEqual(ownerJob.recipients,[first]); await finish(ownerJob);
  await db.exec('reset role');assert.equal(await scalar("select role from private.cse_pending where email=$1",[first]),'admin');
  await db.exec('delete from private.cse_pending');await service();await start(first,'recover');assert.equal(await job(),null);
  await db.exec('reset role; rollback');
  console.log('Comptes 14.1 · installation unique, droits avec second facteur, approbation, refus, quotas et file de livraison vérifiés.');
};

