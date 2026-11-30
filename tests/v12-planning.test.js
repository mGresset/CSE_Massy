/* V12 : scénarios d'acceptation du planning éditorial. */
'use strict';
const {assert,test,done}=require('./lib/assert-ext');
const {load}=require('./lib/env');
const C=load(['js/core/images.js']); const M=C.model, CO=C.compose, T=C.templates;
const make=(id,extra={})=>M.normalizeItem(Object.assign(M.blankItem('activity'),{id,title:id,commission:'Voyages',categoryId:'cat-voyages',dateStart:'2027-03-20',dateEnd:'2027-03-20',regStart:'2027-01-11',regEnd:'2027-02-01',description:'Activité de test'},extra));
const project=(items)=>{const p=M.blankProject();p.items=items;return p;};
const issue=(ref)=>Object.assign(M.blankIssue(ref),{scheduleEnabled:true});
const ids=(is)=>is.pages.filter(x=>x.kind==='item').map(x=>x.itemId);
const pub=(it,ref,s)=>CO.publication(it,ref,s||M.defaultSettings());
test('Annonce à J-7, ouverture et clôture inclusives',()=>{
 const it=make('Voyage'); assert.equal(pub(it,'2027-01-03').state,'waiting'); assert.equal(pub(it,'2027-01-04').state,'preview'); assert.equal(pub(it,'2027-01-10').state,'preview'); assert.equal(pub(it,'2027-01-11').state,'open'); assert.equal(pub(it,'2027-01-25').state,'last'); assert.equal(pub(it,'2027-02-01').state,'last'); assert.equal(pub(it,'2027-02-02').state,'closed');
});
test('Seuils modifiables et modes par activité',()=>{
 const it=make('Voyage'); assert.equal(pub(it,'2027-01-04',{announceDays:0,lastDays:7}).include,false); it.melPublishMode='open'; assert.equal(pub(it,'2027-01-10').include,false); it.melPublishMode='auto';it.melPublishFrom='2026-12-01';assert.equal(pub(it,'2026-12-01').state,'preview');it.melPublishMode='early';assert.equal(pub(it,'2026-11-30').state,'preview');it.melPublishMode='hidden';assert.equal(pub(it,'2027-01-18').include,false);
});
test('Dates manquantes, incohérentes, activités closes, complètes, annulées, archivées ou passées',()=>{
 for(const it of [make('a',{regEnd:''}),make('b',{regStart:'2027-02-02'}),make('c',{regStatus:'full'}),make('d',{regStatus:'cancelled'}),make('e',{archived:true}),make('f',{dateStart:'2027-01-01',dateEnd:'2027-01-01'}),make('g',{regStatus:'closed'}),make('h',{regStart:'2027-02-30'})])assert.equal(pub(it,'2027-01-18').include,false,it.id);
});
test('Statut manuel ouvert ne fait pas annoncer une ouverture anticipée inexistante',()=>{
 const it=make('a',{regStatus:'open'});assert.equal(pub(it,'2027-01-04').state,'preview');assert.equal(pub(it,'2027-02-02').state,'closed');const c=CO.classify(it,'2027-01-04',M.defaultSettings(),issue('2027-01-04'));assert.equal(c.open,false);assert.equal(c.soon,true);assert.match(c.regLabel,/11 janvier/);
});
test('Génération par rubriques, sans fuite d’activités non éligibles dans les mosaïques et la couverture',()=>{
 const p=project([make('Annonce'),make('Nouvelle',{regStart:'2027-01-03'}),make('En cours',{regStart:'2026-12-01'}),make('Dernière',{regStart:'2026-12-01',regEnd:'2027-01-08'}),make('Clôturée',{regStart:'2026-12-01',regEnd:'2027-01-03'}),make('Lointaine',{regStart:'2027-01-25',regEnd:'2027-02-15'}),make('Incomplète',{regEnd:''}),make('Masquée',{melPublishMode:'hidden'})]); const is=issue('2027-01-04');is.pages=CO.autoCompose(p,is);
 assert.deepEqual(ids(is).sort(),['Annonce','Dernière','En cours','Nouvelle'].sort());
 const sect=id=>CO.sectionForPage(is.pages.find(x=>x.itemId===id),p,is);
 assert.equal(sect('Annonce'),'announcements');assert.equal(sect('Dernière'),'last');assert.equal(sect('Nouvelle'),'new');assert.equal(sect('En cours'),'ongoing');
 assert.equal(is.pages[0].kind,'cover');
 const cover=CO.coverData(is.pages[0],p,is);assert.deepEqual(cover.news.map(x=>x.id),['Nouvelle']);assert.deepEqual(cover.last.map(x=>x.id),['Dernière']);
 const manual=M.blankPage('last',{opts:{auto:false,ids:['En cours','Clôturée','Dernière']}});assert.deepEqual(CO.selection(manual,p,is).map(x=>x.id),['Dernière']);
});
test('Actualisation non destructive : même ID, retouches et images après report',()=>{
 const it=make('Voyage'),p=project([it]),is=issue('2027-01-11');is.pages=CO.autoCompose(p,is);const pg=is.pages.find(x=>x.itemId===it.id);pg.opts.useOverrides=true;pg.opts.override={title:'Mon titre',photos:['img:photo-reserve']};pg.opts.banner={src:'img:bandeau-reserve'};pg.included=false;
 it.regStart='2027-02-01';it.regEnd='2027-02-15';is.pages=CO.refreshScheduled(p,is);assert.ok(!ids(is).includes(it.id));assert.equal(is.scheduleParked.find(x=>x.id===pg.id).opts.override.title,'Mon titre');p.issues.push(is);assert.ok(C.images.refsOf(p).includes('img:photo-reserve'));assert.ok(C.images.refsOf(p).includes('img:bandeau-reserve'));
 is.refDate='2027-02-01';is.pages=CO.refreshScheduled(p,is);const again=is.pages.find(x=>x.itemId===it.id);assert.equal(again.id,pg.id);assert.equal(again.opts.override.title,'Mon titre');assert.equal(again.included,false);
 const serial=JSON.stringify([is.pages,is.scheduleParked]);is.pages=CO.refreshScheduled(p,is);assert.equal(JSON.stringify([is.pages,is.scheduleParked]),serial);
});
test('MEL précédent figé et retouches reprise semaine suivante',()=>{
 const it=make('Voyage'),p=project([it]),src=issue('2027-01-11');src.pages=CO.autoCompose(p,src);src.pages[0].opts.editorial='Texte de couverture';const old=JSON.stringify(src);const dup=CO.duplicateIssue(p,src,'2027-02-02',{scheduleEnabled:true}).issue;assert.equal(JSON.stringify(src),old);assert.equal(dup.pages[0].opts.editorial,'Texte de couverture');assert.ok(!ids(dup).includes(it.id));assert.ok(dup.scheduleParked.some(x=>x.itemId===it.id));CO.setIssueStatus(p,src,'published');it.title='Titre modifié';const frozen=CO.issueView(p,src);assert.equal(frozen.project.items.find(x=>x.id===it.id).title,'Voyage');assert.equal(CO.refreshScheduled(p,src),src.pages);
});
test('Sauvegarde JSON : nouveaux champs et réserves normalisés, anciens MEL en mode manuel',()=>{
 const p=project([make('Voyage',{melPublishFrom:'2026-12-01',melPublishMode:'auto'})]),is=issue('2027-01-11');is.scheduleParked=[M.blankPage('item',{itemId:p.items[0].id})];p.issues=[is,M.blankIssue('2026-12-01')];const restored=M.normalizeProject(JSON.parse(JSON.stringify(p)));assert.equal(restored.items[0].commission,'Voyages');assert.equal(restored.items[0].melPublishFrom,'2026-12-01');assert.equal(restored.issues[0].scheduleParked.length,1);assert.equal(restored.issues[1].scheduleEnabled,false);assert.equal(restored.settings.announceDays,7);
});
test('Les dates source prévalent sur une surcharge locale dans un MEL piloté par dates',()=>{
 const it=make('Voyage'),p=project([it]),is=issue('2027-01-04');is.pages=CO.autoCompose(p,is);const pg=is.pages.find(x=>x.itemId===it.id);pg.opts.useOverrides=true;pg.opts.override={title:'Titre local',regStart:'2026-12-01'};assert.equal(CO.effectiveItem(pg,it,is).regStart,it.regStart);assert.equal(CO.effectiveItem(pg,it,is).title,'Titre local');
 const texts=T.renderPage(pg,p,is).flatMap(s=>s.items.filter(x=>x.t==='text').map(x=>C.metrics.plain(x.paras))).join('\n');assert.match(texts,/Ouverture des inscriptions|Ouverture le/i);assert.match(texts,/11 janvier|11 janv\./i);
});
done();
