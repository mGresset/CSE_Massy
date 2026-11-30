/* Fiches de contrôle fictives : node tests/export-v121-review.js [sortie.pptx]. */
'use strict';
const fs=require('fs');const C=require('./lib/env').loadExport();
const f=require('./fixtures/v10-cases').build(C,'2026-11-09',()=> 'assets/sri-lanka.jpg');
const entries=C.templates.renderIssue(f.project,f.issue).flatMap(r=>r.slides.map(s=>({slide:s,title:s.templateId})));
console.log('Diapositives :',entries.length,'; modèles :',new Set(entries.map(e=>e.slide.templateId)).size);
C.pptx.toBlob(entries,{title:'CSE Studio V12.1 – contrôle graphique (données fictives)'}).then(r=>{fs.writeFileSync(process.argv[2]||'controle-v121.pptx',r.buffer);console.log(JSON.stringify(r.check));}).catch(e=>{console.error(e);process.exit(1);});
