/* Base PostgreSQL éphémère. Usage : node tests/integration/v13-access.cjs [module PGlite] */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.argv[2] || '@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  const admin = '00000000-0000-4000-8000-000000000001';
  const editor = '00000000-0000-4000-8000-000000000002';
  const viewer = '00000000-0000-4000-8000-000000000003';
  async function login(id) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec('set role authenticated');
  }
  async function scalar(sql, params) {
    const result = await db.query(sql, params);
    return Object.values(result.rows[0])[0];
  }
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal',current_setting('test.aal',true),'amr',coalesce(nullif(current_setting('test.amr',true),''),'[]')::jsonb) $$;
      grant usage on schema auth to authenticated;
    `);
    const migrate = file => db.exec(fs.readFileSync(path.resolve(__dirname, '../../supabase', file), 'utf8'));
    for (const file of ['schema.sql', 'v9_migration.sql', 'v13_migration.sql', 'v13_migration.sql','v14_migration.sql','v14_migration.sql']) await migrate(file);
    await db.query("insert into auth.users values ($1,'admin@example.test',now()),($2,'sports@example.test',now())", [admin, editor]);
    await db.query("insert into cse_members(user_id,role) values($1,'admin')", [admin]);
    await migrate('v14_1_accounts.sql'); await migrate('v14_1_accounts.sql');
    await migrate('v15_migration.sql'); await migrate('v15_migration.sql');
    await db.query("select set_config('test.aal','aal2',false)");
    await login(admin);
    const grant = (email, role, scopes) => db.query('select cse_set_access($1,$2,$3)', [email,role,scopes]);
    await grant('sports@example.test','editor',['Sports','Culture']);
    await grant('reader@example.test','editor',[]);
    assert.equal(await scalar('select count(*)::int from cse_list_accounts() where pending'), 1);
    await assert.rejects(grant('admin@example.test',null,null), /propre accès/);
    const add = commission => db.query("insert into cse_activities(title,payload) values($1,jsonb_build_object('type','activity','commission',$1::text))", [commission]);
    await add('Voyages');
    await db.exec("insert into cse_documents(id,kind,payload) values('issue:demo','issue','{}')");
    await login(editor);
    await add('Sports'); await add('Culture');
    assert.equal(await scalar('select count(*)::int from cse_activities'), 3);
    assert.equal(await scalar('select count(*)::int from cse_documents'), 1);
    assert.equal((await db.query("update cse_activities set title='Piscine' where title='Sports' returning id")).rows.length, 1);
    assert.equal((await db.query("update cse_activities set title='Voyage' where title='Voyages' returning id")).rows.length, 0);
    await assert.rejects(add('Voyages'), /row-level security/);
    await assert.rejects(db.exec("update cse_activities set payload=payload||'{\"commission\":\"Voyages\"}' where title='Piscine'"), /row-level security/);
    assert.equal((await db.query("update cse_documents set payload='{}' returning id")).rows.length, 0);
    await assert.rejects(db.exec("insert into cse_documents(id,kind) values('issue:test','issue')"), /row-level security/);
    await assert.rejects(grant('sports@example.test','admin',null), /Administration/);
    await assert.rejects(db.exec('select cse_reset_workspace()'), /Administration/);
    await db.exec('reset role');
    await db.query("insert into auth.users values($1,'reader@example.test',now())", [viewer]);
    await login(viewer);
    await db.exec('select cse_claim_access()');
    assert.equal(await scalar('select count(*)::int from cse_activities'), 3);
    await assert.rejects(add('Sports'), /row-level security/);
    await login(admin);
    await require('./v14-workflow.cjs')({db,login,scalar,admin,editor,viewer});
    await login(admin);
    const link=(address,purpose)=>scalar('select cse15_link_target($1,$2,$3,$4)',[address,purpose,'editor',['Sports']]);
    await assert.rejects(link('new@example.test','create'),/code administrateur/);
    const factor=age=>db.query("select set_config('test.amr',$1,false)",[JSON.stringify([{method:'totp',timestamp:Math.floor(Date.now()/1000)-age}])]);
    await factor(3600);await assert.rejects(link('new@example.test','create'),/code administrateur/);
    await factor(0);
    await db.query("select set_config('test.aal','aal1',false)");
    await assert.rejects(link('new@example.test','create'),/code administrateur/);
    await db.query("select set_config('test.aal','aal2',false)");
    assert.equal(await link('new@example.test','create'),'invite');
    await assert.rejects(link('new@example.test','create'),/existe déjà/);
    assert.equal(await link('new@example.test','recover'),'invite');
    assert.equal(await link('sports@example.test','recover'),'recovery');
    await db.exec("select cse15_set_contact('Secrétariat du CSE')");
    await login(editor); await assert.rejects(link('new@example.test','recover'),/code administrateur/);
    await db.exec('set role anon'); assert.equal(await scalar('select cse15_contact()'),'Secrétariat du CSE');
    await assert.rejects(db.exec("select cse15_set_contact('Autre')"),/permission denied/);
    await login(admin);
    await grant('new@example.test',null,null);
    await assert.rejects(link('new@example.test','recover'),/non autorisé/);
    await grant('sports@example.test',null,null);
    await login(editor);
    assert.equal(await scalar('select count(*)::int from cse_activities'), 0);
    await login(admin);
    assert.equal(await scalar('select cse_reset_workspace()'), 1);
    for (const table of ['cse_activities','cse_documents','cse_changes']) assert.equal(await scalar('select count(*)::int from ' + table), 0);
    assert.equal(await scalar('select count(*)::int from cse_list_accounts()'), 2);
    await db.exec('reset role');
    for (const table of ['cse14_ready','cse14_delivery','cse14_history','cse14_comments']) assert.equal(await scalar('select count(*)::int from private.'+table),0);
    await login(admin);
    await assert.rejects(add('Sports'), /remise à zéro/);
    await db.query("select set_config('request.headers',$1,false)", [JSON.stringify({'x-client-info':'cse-studio/13 generation/1'})]);
    await add('Sports');
    await require('./v141-accounts.cjs')({db,login,scalar,admin,editor});
    console.log('PostgreSQL · migrations, lecture, rédaction par commission, attribution, révocation et remise à zéro vérifiées.');
  } finally { await db.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
