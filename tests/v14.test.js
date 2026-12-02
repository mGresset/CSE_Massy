'use strict';
const {assert,test,done}=require('./lib/assert-ext');
const {load}=require('./lib/env');
const C=load(['js/core/images.js','js/core/cloud-sync.js','js/core/workflow.js']), W=C.workflow, M=C.model;
function fixture() {
  const p=M.blankProject();
  p.items=['Sports','Culture','Voyages'].map(commission=>M.normalizeItem({id:commission,title:commission,commission,dateStart:'2026-12-10'}));
  const issue=M.weeklyIssue('2026-12-07');
  issue.pages=[M.blankPage('item',{itemId:'Sports'}),M.blankPage('item',{itemId:'Voyages',included:false}),
    M.blankPage('upcoming',{opts:{auto:false,rows:[{itemId:'Culture',title:'Concert',date:'2026-12-12'}]}})];
  p.issues=[issue]; return {p,issue};
}
test('les sources incluent le programme et écartent les pages exclues',()=>{
  const {p,issue}=fixture();assert.deepEqual(W.manifest(p,issue).map(s=>s.id),['Culture','Sports']);
  assert.equal(p.workflow,undefined);W.issue(p,issue);W.item(p,'Culture');assert.equal(p.workflow,undefined);
});
test('suivi indépendant par commission, numéro et instantané publié',()=>{
  const {p,issue}=fixture();
  const confirm=()=>W.issue(p,issue).groups.forEach(g=>W.write(p,issue,{team:g.key,expected:g.signature}));
  confirm(); p.items[0].regEnd='2026-12-03';
  assert.deepEqual(W.issue(p,issue).groups.map(g=>g.ready),[true,false]);
  confirm();C.compose.setIssueStatus(p,issue,'published');
  p.items[0].regEnd='2026-12-06';assert.ok(W.issue(p,issue).groups.every(g=>g.ready));
  const s=W.issue(p,issue);W.write(p,issue,{sent_on:'2020-12-04',expected_version:s.version});
  assert.equal(W.issue(p,issue).sent.week,50);
  const next=C.compose.duplicateIssue(p,issue,'2026-12-11').issue;
  assert.equal(W.issue(p,next).sent,null); assert.ok(W.issue(p,next).groups.every(g=>!g.ready));
});
test('historique local, sauvegarde et fusion en présence de collisions',()=>{
  const {p,issue}=fixture(); W.observe(p,false); p.items[0].pricing.fixed='18';W.observe(p,true);
  W.comment(p,'Sports',{action:'add',entry:'c',message:'Interne',thread:null});
  const state=W.issue(p,issue); W.write(p,issue,{sent_on:'2020-12-04',expected_version:state.version});
  const restored=C.migrate.fromBackup(JSON.parse(JSON.stringify(p)),M.blankProject()).project;
  assert.equal(W.item(restored,'Sports').comments[0].body,'Interne');
  assert.equal(W.item(restored,'Sports').history[0].changes.pricing[1].fixed,'18');
  assert.equal(W.issue(restored,restored.issues[0]).sent.date,'2020-12-04');
  const combined=C.migrate.merge(p,restored), copy=combined.items.find(it=>it.title==='Sports' && it.id!=='Sports');
  assert.equal(W.item(combined,copy.id).comments[0].body,'Interne');
  assert.equal(W.issue(combined,combined.issues[1]).sent.issue,combined.issues[1].id);
  assert.ok(!JSON.stringify(C.cloudSync.payloadOf(copy)).includes('Interne'));
});
(async()=>{
  const {p,issue}=fixture();const table=new Map();
  const api=async(path,opts={})=>{
    if (!opts.method) return structuredClone([...table.values()]);
    const body=JSON.parse(opts.body);
    const id=body.id || new URL(path,'http://local').searchParams.get('id').slice(3);
    const row=table.get(id) || {id,kind:body.kind,version:0};
    row.payload=body.payload;row.version++;table.set(id,row);return [{id,version:row.version}];
  };
  const id='issue:'+issue.id, opts={role:'admin',commissions:null,reviewManifest:W.manifest,exportDesignMedia:C.images.exportMap};
  await C.cloudSync.syncDocs(p,api,{role:'admin',commissions:null});
  await C.cloudSync.syncDocs(p,api,opts);
  test('un numéro V13 reçoit sa sélection V14 sans copie de conflit',()=>{
    assert.deepEqual(table.get(id).payload.reviewItems.map(s=>s.id),['Culture','Sports']);assert.equal(p.issues.length,1);
    assert.ok(C.cloudSync.issueInSync(p,issue));assert.equal(table.get(id).version,2);
  });
  const reader=M.blankProject();reader.items=structuredClone(p.items);
  await C.cloudSync.syncDocs(reader,api,{...opts,role:'editor',commissions:['Sports']});
  test('le second poste retrouve un numéro synchronisé et une sélection identique',()=>{
    assert.ok(C.cloudSync.issueInSync(reader,reader.issues[0]));
    assert.equal(W.canonical(W.manifest(reader,reader.issues[0])),W.canonical(table.get(id).payload.reviewItems));
    assert.equal(reader.issues[0].reviewItems,undefined);
  });
  await C.cloudSync.syncDocs(p,api,opts);
  test('une vérification sans changement conserve la version partagée',()=>assert.equal(table.get(id).version,2));
  done('V14 · sélection, compatibilité V13, lecture partagée, sauvegardes et suivi local');
})().catch(err=>{console.error(err);process.exitCode=1;});

