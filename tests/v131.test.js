/* V13.1 · tâches du vendredi et liens du manuel embarqué. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { assert, test, done } = require('./lib/assert-ext');
const { load, ROOT } = require('./lib/env');
const C = load(['js/core/cloud-sync.js']);
const app = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT,'js/app/team.js'),'utf8'), {window:{CSE:{...C,app,ui:{}}}});
const p = C.model.blankProject(), ref = '2026-12-04';
function activity(id, props) {
  return C.model.normalizeItem({...C.model.blankItem('activity'),id,title:id,commission:'Sports',dateStart:'2026-12-18',
    regStart:'2026-11-25',regEnd:'2026-12-04',editorialStatus:'review',...props});
}
p.items = [activity('Patinoire'),activity('Concert',{commission:'Culture'}),activity('Ancienne',{regEnd:'2026-12-03'}),
  activity('Masquée',{melPublishMode:'hidden'}),activity('Future',{regStart:'2027-02-01',regEnd:''}),
  activity('Musée',{regStart:'',regEnd:''}),activity('Validée',{editorialStatus:'approved'}),
  activity('Conflit',{cloud:{conflictOf:'Patinoire'}})];
const allowed = it => C.cloudSync.canWriteItem('editor',['Sports'],it);
test('vendredi inclus, rôle, clôtures passées, brouillons incomplets et copies en conflit',()=>{
  const tasks=app.fridayTasks(p,ref,null,allowed);
  assert.deepEqual(Array.from(tasks,t=>t.item.id),['Musée','Patinoire']);
  assert.ok(tasks[0].reasons.includes('Dates à compléter / corriger'));
  assert.ok(app.fridayTasks(p,ref,null,()=>true).some(t=>t.item.id==='Concert'));
});
test('la liste suit le numéro manuel et respecte les exclusions et les fiches validées en erreur',()=>{
  const draft=C.model.weeklyIssue('2026-12-07');
  draft.scheduleEnabled=false;
  draft.pages=[C.model.blankPage('item',{itemId:'Patinoire'}),C.model.blankPage('item',{itemId:'Concert',included:false})];
  assert.deepEqual(Array.from(app.fridayTasks(p,ref,draft,()=>true),t=>t.item.id),['Patinoire']);
  draft.scheduleEnabled=true; draft.suppressed=['item:Patinoire'];
  p.items.find(it=>it.id==='Validée').link={type:'custom',url:'invalide'};
  const tasks=app.fridayTasks(p,ref,draft,()=>true);
  assert.ok(!tasks.some(t=>t.item.id==='Concert'||t.item.id==='Patinoire'));
  assert.ok(tasks.find(t=>t.item.id==='Validée').reasons.some(r=>r.includes('https')));
});
test('chaque chapitre du sommaire et chaque fichier local du guide existent',()=>{
  const guide=fs.readFileSync(path.join(ROOT,'guide.html'),'utf8');
  for(const [,url] of guide.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if(url.startsWith('https://')) continue;
    if(url.startsWith('#')) assert.ok(guide.includes('id="'+url.slice(1)+'"'),url);
    else assert.ok(fs.existsSync(path.join(ROOT,url.split(/[?#]/)[0])),url);
  }
  for(const entry of ['index.html','mel.html']) assert.ok(fs.readFileSync(path.join(ROOT,entry),'utf8').includes('href="guide.html"'));
});
done('V13.1 · préparation par commission et guide embarqué');
