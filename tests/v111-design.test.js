'use strict';
const {assert,test,done}=require('./lib/assert-ext');
const {loadExport,ROOT}=require('./lib/env');
const fs=require('fs'),path=require('path');
const C=loadExport(null), zip=globalThis.JSZip;
const P=C.demo.build('2026-11-09');
const I=P.issues[0];
const cover=I.pages.find(p=>p.kind==='cover');
const activity=I.pages.find(p=>p.kind==='item'&&C.compose.findItem(P,p.itemId).type==='activity');
const render=(p)=>C.templates.renderPage(p,P,I,{});
const txt=(it)=>it.paras.map(p=>p.runs.map(r=>r.text).join('')).join('\n');
const banner=(s)=>s.items.find(i=>i.role==='banner');
(async()=>{
 const s0=render(cover)[0];
 test('bandeau et identité par défaut inchangés',()=>{assert.equal(banner(s0).src,'assets/bandeau-cse.jpg');assert.equal(banner(s0).h,176.25);});
 const bannerSrc=process.env.V111_BANNER ? 'data:image/png;base64,'+fs.readFileSync(process.env.V111_BANNER).toString('base64') : 'assets/sri-lanka.jpg';
 const a=P.settings.appearance=C.model.normalizeAppearance({banner:{src:bannerSrc,height:84,fit:'cover',fx:60},colors:{'#1C3474':'#005F60'},labels:{'Tarifs CSE':'Prix membres'}});
 const s1=render(cover)[0];
 test('bandeau et couleurs globaux, espace récupéré',()=>{assert.equal(banner(s1).src,bannerSrc);assert.equal(banner(s1).h,84);assert.equal(banner(s1).fit,'cover');assert.equal(banner(s1).fx,60);const t=s1.items.find(i=>i.field==='titre');assert.ok(t.y<s0.items.find(i=>i.field==='titre').y);assert.equal(t.color,'#005F60');assert.ok(s1.items.every(i=>i.y>=-0.5&&i.y+i.h<=675.5));});
 cover.opts.banner=C.model.normalizeBanner({visible:false});
 test('désactivation locale du bandeau',()=>assert.ok(!banner(render(cover)[0])));
 delete cover.opts.banner;
 const base=render(cover)[0],title=base.items.find(i=>i.field==='titre');
 cover.opts.visualEdits={[title.editKey]:{match:title.editMatch,text:'LE JOURNAL DU CSE',size:28,align:'left',color:'#112233',x:70,w:800}};
 const edited=render(cover)[0];
 test('personnalisation texte et position sans modifier le contenu source',()=>{const t=edited.items.find(i=>i.editKey===title.editKey);assert.equal(txt(t),'LE JOURNAL DU CSE');assert.equal(t.x,70);assert.equal(t.w,800);assert.equal(t.align,'left');assert.equal(t.color,'#112233');assert.notEqual(P.settings.melTitle,'LE JOURNAL DU CSE');});
 test('garde-fou si le contenu de la semaine change',()=>{const old=I.week;I.week++;const s=render(cover)[0];assert.ok(s.warnings.some(w=>w.code==='visual-stale'));assert.ok(!s.items.some(i=>i.t==='text'&&txt(i)==='LE JOURNAL DU CSE'));I.week=old;});
 const parsed=C.model.normalizeProject(JSON.parse(JSON.stringify(P)));
 test('sauvegarde JSON conserve les personnalisations',()=>{assert.equal(parsed.settings.appearance.banner.height,84);assert.equal(parsed.issues[0].pages.find(p=>p.id===cover.id).opts.visualEdits[title.editKey].text,'LE JOURNAL DU CSE');});
 const before=render(cover)[0];C.compose.freezeIssue(P,I);I.status='published';P.settings.appearance.banner.visible=false;
 test('MEL publié conserve son bandeau',()=>{const r=C.templates.renderIssue(P,I).find(r=>r.page.id===cover.id);assert.equal(banner(r.slides[0]).src,bannerSrc);});
 I.status='draft';delete I.snapshot;P.settings.appearance.banner.visible=true;
 // Vérification des objets natifs dans le PPTX : personnalisé, standard, absent.
 // Les tests de déplacement précédents ont volontairement déplacé le titre sur une ligne. Pour la démo, le titre reste centré.
 cover.opts.visualEdits[title.editKey]={match:title.editMatch,text:'LE JOURNAL DU CSE',size:28,align:'center',color:'#112233'};
 const custom=render(cover)[0];cover.opts.banner=C.model.defaultBanner();const standard=render(cover)[0];cover.opts.banner=C.model.normalizeBanner({visible:false});const none=render(cover)[0];
 const res=await C.pptx.toBlob([custom,standard,none].map((slide,i)=>({slide,title:'Contrôle '+i})),{title:'V11.1 – personnalisation',author:'CSE Exemple'});
 const z=await zip.loadAsync(res.buffer), xml=await Promise.all([1,2,3].map(i=>z.file('ppt/slides/slide'+i+'.xml').async('string')));
 test('export PPTX : image personnalisée native, masque standard, absence locale',()=>{assert.ok(res.check.ok);assert.ok(xml[0].includes('<p:pic>'));assert.ok(xml[0].includes('LE JOURNAL DU CSE'));assert.ok(!xml[1].includes('<p:pic>')||standard.items.some(i=>i.t==='image'&&i.role!=='banner'));assert.ok(!xml[2].includes('<p:pic>')||none.items.some(i=>i.t==='image'));});
 // Export un MEL sans aucun bandeau ne doit pas compter un média fantôme.
 const only=await C.pptx.toBlob([{slide:none,title:'Sans bandeau'}]);test('contrôle médias sans bandeau',()=>assert.ok(only.check.ok));
 const item=C.compose.findItem(P,activity.itemId);item.photos=['assets/sri-lanka.jpg'];
 const act=render(activity)[0], im=act.items.find(i=>i.t==='image'&&i.role==='photo');
 test('libellé global des tarifs et photo modifiable',()=>{assert.ok(im);if(act.items.some(i=>i.t==='text'&&/Tarifs CSE/.test(txt(i))))throw Error('Libellé non remplacé');});
 activity.opts.visualEdits={[im.editKey]:{match:im.editMatch,src:'assets/bandeau-cse.jpg',fit:'contain',fx:30}};
 const act2=render(activity)[0];test('remplacement du visuel avec cadrage, source inchangée',()=>{const im2=act2.items.find(i=>i.editKey===im.editKey);assert.equal(im2.src,'assets/bandeau-cse.jpg');assert.equal(im2.fit,'contain');assert.equal(item.photos[0],'assets/sri-lanka.jpg');});
 // L'image personnalisée doit rester dans les sauvegardes y compris pour un MEL figé.
 require('vm').runInThisContext(fs.readFileSync(path.join(ROOT,'js/core/images.js'),'utf8'));
 P.settings.appearance.banner.src='img:banner-test';activity.opts.visualEdits[im.editKey].src='img:photo-test';
 test('références des images de design protégées pour les sauvegardes',()=>{const refs=C.images.refsOf(P);assert.ok(refs.includes('img:banner-test'));assert.ok(refs.includes('img:photo-test'));});
 if(process.env.V111_DEMO) fs.writeFileSync(process.env.V111_DEMO,res.buffer);
 done('V11.1 – identité et retouches graphiques');
})().catch(e=>{console.error(e);process.exit(1);});
