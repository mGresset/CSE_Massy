/* V11.1 — identité graphique et retouches locales sur les éléments de rendu. */
(function(root){
 'use strict';
 var C=root.CSE, ui=C.ui, h=ui.h, App=C.app=C.app||{};
 function button(label, fn){return h('button',{class:'btn small',type:'button',onclick:fn},label);}
 function select(values,value,fn){var s=ui.selectEl(values.map(function(v){return typeof v==='string'?{id:v,label:v}:v;}),value);s.addEventListener('change',function(){fn(s.value);});return s;}
 function input(type,value,fn,attrs){var e=h('input',Object.assign({type:type,value:value},attrs||{}));e.addEventListener('change',function(){fn(e.value);});return e;}
 function imageUrl(src){return /^img:/.test(src||'')?C.images.url(src):src;}
 function importControls(set, banner){
   var busy=false, err=h('p',{class:'small muted',role:'status'}), url=h('input',{type:'url',placeholder:'https://…/image.jpg'});
   function run(p){if(busy)return;busy=true;err.textContent='Import en cours…';p.then(function(ref){set(ref);err.textContent='Image intégrée.';},function(e){err.textContent=e.message+' Utilisez un fichier ou copiez l’image.';ui.toast(e.message,'error');}).finally(function(){busy=false;});}
   function local(file){if(file)run(C.images.importBlob(file,banner?{maxW:2200,maxH:900,quality:0.9}:{}));}
   var zone=h('div',{class:'design-import',tabindex:'0',title:'Cliquez ici puis Ctrl+V pour coller une image'},
     h('div',{class:'row'},button('Importer un fichier',function(){ui.pickFile('image/png,image/jpeg,image/webp,image/gif',false).then(function(files){if(!busy)local(files[0]);});}),h('span',{class:'small muted'},'ou coller une image ici (Ctrl+V)')),
     h('div',{class:'row'},url,button('Importer le lien',function(){if(!busy)run(C.images.importUrl(url.value.trim()));})),err);
   zone.addEventListener('paste',function(e){var list=Array.from(e.clipboardData&&e.clipboardData.items||[]);var item=list.find(function(x){return x.kind==='file'&&/^image\//.test(x.type);});if(item&&!busy){e.preventDefault();local(item.getAsFile());}});
   return zone;
 }
 function bannerPanel(b,changed){
   var box=h('div'), pic=h('img',{alt:'Aperçu du bandeau',style:{width:'100%',display:'block',background:'#fff',border:'1px solid #d7e0ee'}});
   function preview(){pic.src=imageUrl(b.src)||'';pic.style.height=(b.height/1200*100)+'cqw';pic.style.aspectRatio='1200 / '+b.height;pic.style.objectFit=b.fit==='stretch'?'fill':b.fit;pic.style.objectPosition=b.fx+'% '+b.fy+'%';pic.style.display=b.visible?'block':'none';}
   function update(){preview();changed();}
   var show=h('input',{type:'checkbox',checked:b.visible,onchange:function(e){b.visible=e.currentTarget.checked;update();}});
   box.appendChild(h('label',{class:'check'},show,'Afficher le bandeau'));
   box.appendChild(h('div',{style:{containerType:'inline-size',margin:'8px 0'}},pic));
   box.appendChild(importControls(function(ref){b.src=ref;b.fit='contain';b.visible=true;show.checked=true;fit.value=b.fit;update();},true));
   var height=input('number',b.height,function(v){b.height=Math.max(35,Math.min(176.25,Number(v)||176.25));height.value=b.height;update();},{min:35,max:176.25,step:0.25});
   var fit=select([{id:'contain',label:'Image entière (sans déformation)'},{id:'cover',label:'Remplir (recadrage)'},{id:'stretch',label:'Étirer'}],b.fit,function(v){b.fit=v;update();});
   var fx=input('number',b.fx,function(v){b.fx=Math.max(0,Math.min(100,Number(v)||0));update();},{min:0,max:100});
   var fy=input('number',b.fy,function(v){b.fy=Math.max(0,Math.min(100,Number(v)||0));update();},{min:0,max:100});
   box.appendChild(h('div',{class:'cols'},ui.field('Hauteur du bandeau (35 à 176,25 px)',height,{help:'La surface libérée est redistribuée dans la page.'}),ui.field('Mode de cadrage',fit),ui.field('Point focal horizontal (%)',fx),ui.field('Point focal vertical (%)',fy)));
   box.appendChild(button('Rétablir le bandeau officiel',function(){Object.assign(b,C.model.defaultBanner());show.checked=b.visible;height.value=b.height;fit.value=b.fit;fx.value=b.fx;fy.value=b.fy;update();}));
   preview();return box;
 }
 var COLORS=[['#1C3474','Titres et boutons'],['#6236C9','Accents violets et tarifs'],['#3B4BA3','Barre de pied de page'],['#1F2937','Corps de texte'],['#56657C','Texte secondaire'],['#F8F6FE','Fond des tarifs'],['#E6DFFA','Bordure des tarifs'],['#FFFFFF','Blanc et texte sur fond coloré'],['#EEF3FB','Fond bleu clair'],['#D7E0EE','Bordures']];
 var LABELS=['Tarifs CSE','Extérieur','Contact','Contacts','Plus d’infos','Nouveauté','Dernière chance','Inscriptions','Inscriptions jusqu’au','Participants','Points','Public','Bilan carbone','Portail CSE','Important','À ne pas manquer','Temps forts','Suite page suivante'];
 function settingsPanel(s,save){
   s.appearance=C.model.normalizeAppearance(s.appearance);var a=s.appearance;
   var box=h('div',{},h('p',{class:'small muted'},'Les réglages s’appliquent aux aperçus et aux exports des MEL en brouillon. Les MEL publiés conservent leur ancienne identité. Les catégories restent réglables séparément.'));
   box.appendChild(h('fieldset',{},h('legend',{},'Bandeau des diapositives'),bannerPanel(a.banner,save)));
   var colors=h('div',{class:'cols'});COLORS.forEach(function(c){colors.appendChild(ui.field(c[1],input('color',a.colors[c[0]]||c[0],function(v){if(v.toUpperCase()===c[0])delete a.colors[c[0]];else a.colors[c[0]]=v.toUpperCase();save();})));});
   box.appendChild(h('fieldset',{},h('legend',{},'Palette des diapositives'),colors,button('Rétablir les couleurs',function(){a.colors={};save();App.refresh();})));
   var labs=h('div',{class:'cols'});function drawLabels(){ui.clear(labs);Array.from(new Set(LABELS.concat(Object.keys(a.labels)))).forEach(function(k){var i=input('text',Object.prototype.hasOwnProperty.call(a.labels,k)?a.labels[k]:k,function(v){if(v===k)delete a.labels[k];else a.labels[k]=v;save();},{maxlength:200});labs.appendChild(ui.field(k,i));});}
   drawLabels();var key=h('input',{placeholder:'Libellé actuel, exactement',maxlength:160}), val=h('input',{placeholder:'Nouveau libellé',maxlength:200});
   box.appendChild(h('fieldset',{},h('legend',{},'Libellés récurrents'),h('p',{class:'small muted'},'Remplace les libellés générés quand ils correspondent exactement au texte ou au début d’une rubrique. Les textes des fiches restent éditables dans la bibliothèque.'),labs,h('div',{class:'cols'},ui.field('Autre libellé existant',key),ui.field('Texte de remplacement',val)),button('Ajouter ce remplacement',function(){var k=key.value.trim();if(!k||['__proto__','constructor','prototype'].indexOf(k)>=0)return; a.labels[k]=val.value;save();drawLabels();key.value='';val.value='';}),button('Rétablir les libellés',function(){a.labels={};save();drawLabels();})));
   return box;
 }
 function textOf(it){return (it.paras||[]).map(function(p){return (p.bullet?'• ':'')+p.runs.map(function(r){return r.text;}).join('');}).join('\n');}
 function pageDialog(pg,getSlides,save){
   pg.opts=pg.opts||{};var o=pg.opts, box=h('div',{class:'design-dialog'}), host=h('div'), panel=h('div'), bannerHost=h('div'), chosen='', part=0;
   var globalBanner=C.model.normalizeAppearance(App.p().settings.appearance).banner;
   function update(){save();drawPreview();}
   function drawBanner(){ui.clear(bannerHost);var local=h('input',{type:'checkbox',checked:!!o.banner,onchange:function(e){if(e.currentTarget.checked)o.banner=Object.assign({},globalBanner);else delete o.banner;update();drawBanner();drawElements();}});bannerHost.appendChild(h('label',{class:'check'},local,'Bandeau spécifique à cette page'));if(o.banner)bannerHost.appendChild(bannerPanel(o.banner,function(){update();drawElements();}));else bannerHost.appendChild(h('p',{class:'small muted'},'La page utilise le bandeau réglé dans Paramètres.'));}
   var slideList=[], preview=h('div',{class:'design-preview'}), choice=h('div',{class:'design-choice'});
   function drawPreview(){slideList=getSlides();part=Math.max(0,Math.min(part,slideList.length-1));ui.clear(preview);if(slideList[part]){preview.appendChild(ui.slideFrame(slideList[part],{checkOverflow:true}).frame);var alerts=slideList[part].warnings.filter(function(w){return w.code==='visual-overlap'||w.code==='visual-stale'||w.code==='overlap'||w.code==='overflow'||w.code==='image';});if(alerts.length)preview.appendChild(h('ul',{class:'issues'},alerts.slice(0,8).map(function(w){return h('li',{class:w.level},h('span',{class:'ic'},'!'),h('span',{},w.msg));})));}}
   function commit(key,match,patch){o.visualEdits=o.visualEdits||{};var old=o.visualEdits[key];o.visualEdits[key]=Object.assign({},old&&old.match===match?old:{match:match},patch);update();}
   function drawEditor(it){ui.clear(panel);if(!it)return;var key=it.editKey, match=it.editMatch;var existing=(o.visualEdits||{})[key]||{};
     panel.appendChild(h('p',{class:'small muted'},'Modification locale : la fiche de la bibliothèque reste inchangée.'));
     if(it.t==='text'){
       var ta=h('textarea',{rows:4,value:textOf(it)});ta.value=textOf(it);var size=input('number',it.size,function(v){commit(key,match,{size:Number(v)});},{min:10,max:64,step:0.5});
       panel.appendChild(ui.field('Texte',ta));panel.appendChild(button('Appliquer le texte',function(){commit(key,match,{text:ta.value});}));
       panel.appendChild(h('div',{class:'cols'},ui.field('Taille cible (px de diapositive)',size),ui.field('Alignement',select([{id:'left',label:'À gauche'},{id:'center',label:'Centré'},{id:'right',label:'À droite'},{id:'justify',label:'Justifié'}],it.align||'left',function(v){commit(key,match,{align:v});})),ui.field('Couleur du texte',input('color',it.color||'#1F2937',function(v){commit(key,match,{color:v});}))));
       var bold=h('input',{type:'checkbox',checked:it.bold,onchange:function(e){commit(key,match,{bold:e.currentTarget.checked});}});panel.appendChild(h('label',{class:'check'},bold,'Gras'));
     }else if(it.t==='image'){
       panel.appendChild(importControls(function(ref){commit(key,match,{src:ref});},false));
       panel.appendChild(h('div',{class:'cols'},ui.field('Cadrage',select(['cover','contain','stretch'],it.fit||'cover',function(v){commit(key,match,{fit:v});})),ui.field('Point focal horizontal (%)',input('number',it.fx===undefined?50:it.fx,function(v){commit(key,match,{fx:Number(v)});},{min:0,max:100})),ui.field('Point focal vertical (%)',input('number',it.fy===undefined?50:it.fy,function(v){commit(key,match,{fy:Number(v)});},{min:0,max:100}))));
     }else panel.appendChild(ui.field('Couleur de remplissage',input('color',it.fill||'#FFFFFF',function(v){commit(key,match,{color:v});})));
     var coords=h('div',{class:'cols'}), vals={};[['x','Position X'],['y','Position Y'],['w','Largeur'],['h','Hauteur']].forEach(function(v){var k=v[0];vals[k]=h('input',{type:'number',step:0.5,value:Math.round(it[k]*10)/10,min:k==='w'||k==='h'?1:0,max:k==='x'||k==='w'?1200:675});coords.appendChild(ui.field(v[1],vals[k]));});
     panel.appendChild(coords);panel.appendChild(button('Appliquer les dimensions et la position',function(){var patch={};Object.keys(vals).forEach(function(k){patch[k]=Number(vals[k].value);});commit(key,match,patch);drawElements();}));
     panel.appendChild(h('div',{class:'row'},button('Masquer cet élément',function(){commit(key,match,{hidden:true});chosen='';drawElements();}),button('Rétablir cet élément',function(){if(o.visualEdits)delete o.visualEdits[key];update();drawElements();})));
   }
   function drawElements(){drawPreview();ui.clear(choice);var s=slideList[part];if(!s){ui.clear(panel);return;}
     if(slideList.length>1)choice.appendChild(ui.field('Diapositive',select(slideList.map(function(_,i){return{id:String(i),label:'Diapositive '+(i+1)};}),String(part),function(v){part=Number(v);chosen='';drawElements();})));
     var els=s.items.filter(function(it){return it.role!=='banner' && it.editKey && ['text','image','rect','ellipse'].indexOf(it.t)>=0;});
     var target=els.find(function(it){return it.editKey===chosen;})||els[0];chosen=target?target.editKey:'';
     var opts=els.map(function(it){var label=it.t==='text'?(it.field?it.field+' — ':'')+textOf(it).replace(/\n/g,' ').slice(0,75):it.t==='image'?'Image '+it.editKey:'Forme '+it.editKey;return{id:it.editKey,label:label||'Texte '+it.editKey};});
     if(target)choice.appendChild(ui.field('Élément de la page',uiSelect(opts,chosen,function(v){chosen=v;drawEditor(els.find(function(it){return it.editKey===v;}));})));
     drawEditor(target);var hidden=Object.keys(o.visualEdits||{}).filter(function(k){return o.visualEdits[k].hidden;});if(hidden.length){choice.appendChild(ui.field('Rétablir un élément masqué',uiSelect([{id:'',label:'Choisir…'}].concat(hidden.map(function(k){return{id:k,label:'Élément '+k};})), '',function(k){if(k){delete o.visualEdits[k];update();drawElements();}})));}
   }
   function uiSelect(items,v,fn){var e=ui.selectEl(items,v);e.addEventListener('change',function(){fn(e.value);});return e;}
   box.appendChild(h('p',{class:'small muted'},'Retouches graphiques propres à cette page. Les libellés dynamiques qui changent après recomposition sont signalés, pas remplacés sur un autre élément. Préférez les champs métier pour les dates et les tarifs.'));
   box.appendChild(h('fieldset',{},h('legend',{},'Bandeau'),bannerHost));box.appendChild(h('div',{class:'design-workspace'},preview,h('div',{},choice,panel)));
   box.appendChild(button('Réinitialiser toutes les retouches de cette page',function(){ui.confirm('Réinitialiser','Supprimer les retouches graphiques et le bandeau spécifique de cette page ?', 'Réinitialiser',true).then(function(ok){if(ok){delete o.visualEdits;delete o.banner;chosen='';update();drawBanner();drawElements();}});}));
   drawBanner();drawElements();ui.dialog({title:'Personnalisation graphique avancée',body:box,buttons:[{label:'Terminer',kind:'primary',value:true}]});
 }
 App.design={settingsPanel:settingsPanel,pageDialog:pageDialog};
})(window);
