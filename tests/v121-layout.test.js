/* V12.1 – typographie exacte et garde-fous de mise en page. */
'use strict';
const {assert,test,done}=require('./lib/assert-ext');
const {load}=require('./lib/env');
const C=load(), X=C.metrics, L=C.layout, T=C.templates;
const cases=()=>require('./fixtures/v10-cases').build(C,'2026-11-09',()=> 'assets/sri-lanka.jpg');
function noBounds(s){ const errors=L.auditSlide(s).filter(w=>['bounds','text-bounds','overlap'].includes(w.code));assert.deepEqual(errors,[],s.templateId); }
test('la borne minimale exacte est essayée même avec un pas non divisible',()=>{
 const r=X.fit('Titre',200,15.1,{max:14.2,min:13,lh:1.2});assert.equal(r.size,13);assert.equal(r.overflow,false);
});
test('un cadre trop petit ne laisse pas de ligne dépasser',()=>{
 const r=X.fit('Information importante',130,5,{max:20,min:12});assert.equal(r.overflow,true);assert.equal(r.paras.length,0);assert.ok(r.hidden>0);
 const b=new L.Builder();b.text('Message',20,20,90,3,{field:'titre'});assert.ok(b.result().warnings.some(w=>w.code==='overflow'));
});
test('les capitales sont mesurées avant composition',()=>{
 const b=new L.Builder();b.text('information',20,20,94,24,{size:18,min:10,upper:true,bold:true,maxLines:1,noScale:true});const it=b.items[0];assert.ok(!it.overflow);assert.equal(X.plain(it.paras),'INFORMATION');assert.equal(X.countLines(it.paras,it.w,it.size),1);
});
test('les styles gras des runs sont mesurés comme dans le rendu',()=>{
 const b=new L.Builder();b.text([{runs:[{text:'MMMMMMMM',bold:false}]}],20,20,100,24,{size:18,min:10,bold:true,maxLines:1,noScale:true});const it=b.items[0];assert.ok(!it.overflow);assert.ok(it.paras[0].runs[0].bold);assert.equal(X.countLines(it.paras,it.w,it.size),1);
});
test('le texte tronqué ne déborde pas même avec des espaces et des mots longs',()=>{
 for(const val of ['Mot '.repeat(400),'W'.repeat(250),'Un paragraphe\n\n'+ 'Texte long '.repeat(100)]){
  const r=X.fit(val,135,45,{max:18,min:15,maxLines:2});assert.ok(r.overflow);assert.ok(X.textHeight(r.paras,135,r.size)<=45.5);assert.ok(X.countLines(r.paras,135,r.size)<=2);
 }
});
test('les 13 modèles du jeu de référence restent dans les cadres, avec photos',()=>{
 const f=cases(),slides=T.renderIssue(f.project,f.issue).flatMap(r=>r.slides);assert.equal(new Set(slides.map(s=>s.templateId)).size,13);assert.ok(slides.length>=25);for(const s of slides){noBounds(s);assert.ok(!s.overflow,s.templateId);}
});
test('bandeau réduit ou masqué : contrôle géométrique des 13 modèles',()=>{
 for(const banner of [{height:50,visible:true},{visible:false}]){const f=cases();f.project.settings.appearance.banner=C.model.normalizeBanner(banner);for(const s of T.renderIssue(f.project,f.issue).flatMap(r=>r.slides))noBounds(s);}
});
test('l’alignement justifié survit à la sauvegarde et au rendu',()=>{
 const f=cases(),page=f.issue.pages.find(p=>p.itemId==='v10-voyage-tarifs');const s=T.renderPage(page,f.project,f.issue)[0],it=s.items.find(t=>t.field==='description');assert.ok(it);page.opts.visualEdits={[it.editKey]:{match:it.editMatch,align:'justify'}};const p=C.model.normalizeProject(JSON.parse(JSON.stringify(f.project))),pg=p.issues[0].pages.find(t=>t.id===page.id);const r=T.renderPage(pg,p,p.issues[0])[0].items.find(t=>t.editKey===it.editKey);assert.equal(r.align,'justify');assert.ok(r.paras.every(p=>p.align==='justify'));
});
test('audit bloque un texte qui dépasse son propre cadre et une géométrie invalide',()=>{
 const s={items:[{t:'text',x:10,y:10,w:100,h:5,paras:X.parseRich('Un long texte'),size:15,lh:1.2},{t:'rect',x:1195,y:10,w:30,h:30}]};const a=L.auditSlide(s);assert.ok(a.some(w=>w.code==='text-bounds'&&w.level==='block'));assert.ok(a.some(w=>w.code==='bounds'&&w.level==='block'));
});
test('une vignette sans photo affiche un pictogramme, pas une catégorie coupée',()=>{
 const b=new L.Builder();b.photo('',30,30,70,65,{label:'Informations'});assert.ok(b.items.some(t=>t.t==='path'));assert.ok(!b.items.some(t=>t.t==='text'));
});
done('V12.1 – finition graphique');
