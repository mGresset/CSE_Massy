/* Génère localement une diapositive de diffusion à partir d'une fiche d'essai remplie. */
'use strict';
const fs=require('fs'), path=require('path');
const {loadExport,ROOT}=require('./lib/env');
const C=loadExport();const I=require('../js/import/vie-du-cse.js');
const JSZip=globalThis.JSZip;
(async()=>{
 if (!process.argv[2]) throw Error('Indiquez le chemin du PowerPoint rempli de test : node tests/export-v11-import-demo.js fichier.pptx [sortie.pptx]');
 const raw=fs.readFileSync(process.argv[2]);
 const loaded=await I.inspect(raw,{name:'Vie du CSE / fiche fictive'});
 const slide=loaded.slides[0]; const draft=I.toDraft(slide,{},C.model.defaultCategories());
 const it=draft.item; if(!it.title) throw Error('Aucun titre, fichier source à renseigner');
 it.id='import-v11-fictif';it.template='classic'; it.editorialStatus='approved';
 const media=await loaded.zip.file(slide.images[0].path).async('base64');
 C.images.put('img:import-v11-demo','data:image/jpeg;base64,'+media);it.photos=['img:import-v11-demo'];
 const project=C.model.blankProject();project.items=[C.model.normalizeItem(it)];
 const page=C.model.blankPage('item',{itemId:it.id,template:'classic'});
 const output=C.templates.renderPage(page,project,C.model.blankIssue('2026-11-30'));
 const result=await C.pptx.toBlob(output.map((slide,i)=>({slide:slide,title:'Week-end Jura'+(i?' (suite)':'' )})),{title:'V11 · Import PowerPoint -> MEL'});
 const p=process.argv[3]||'CSE_Studio_V11_Import_Exemple.pptx';
 fs.writeFileSync(p,Buffer.from(result.buffer));
 let zip=await JSZip.loadAsync(result.buffer); console.log('OK',p,'slides',output.length,'media',Object.keys(zip.files).filter(x=>/^ppt\/media\/.*\.(?:png|jpe?g)$/.test(x)).length,'bytes',result.buffer.length);
})().catch(e=>{console.error(e);process.exit(1)});
