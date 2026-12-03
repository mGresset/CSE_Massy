/* V12 — calendrier de diffusion : une seule bibliothèque, aucune double saisie. */
(function(root){
  'use strict';
  var C=root.CSE, App=C.app=C.app||{}, ui=C.ui, h=ui.h, D=C.dates, CO=C.compose;
  App.views=App.views||{};
  var state={ref:'',query:'',commission:'',status:'all'};
  var modes=[{id:'auto',label:'Automatique / date choisie'},{id:'open',label:'Pendant les inscriptions uniquement'},{id:'early',label:'Annoncer dès maintenant'},{id:'hidden',label:'Ne pas diffuser'}];
  function commission(p,it){return it.commission || (it.sourceImport||{}).commission || C.model.categoryName(p,it) || 'Non renseignée';}
  function date(v){return D.fmtShort(v,true)||'—';}
  function editItem(p,it,draw){
    var title=h('input',{value:it.title,maxlength:160}), com=h('input',{value:it.commission || (it.sourceImport||{}).commission || C.model.categoryName(p,it),maxlength:120});
    var access = App.access();
    if (!App.canCompose()) com = ui.selectEl(access.commissions.map(function (name) { return { id:name, label:name }; }), it.commission);
    var category=ui.selectEl([{id:'',label:'Sans catégorie'}].concat(p.categories.map(function(c){return {id:c.id,label:c.name};})),it.categoryId);
    var start=h('input',{type:'date',value:it.regStart}),end=h('input',{type:'date',value:it.regEnd}),from=h('input',{type:'date',value:it.melPublishFrom||''});
    var mode=ui.selectEl(modes,it.melPublishMode||'auto'), status=ui.selectEl(C.model.REG_STATUS,it.regStatus||'auto');
    var a=h('input',{type:'date',value:it.dateStart}), b=h('input',{type:'date',value:it.dateEnd}), error=h('p',{class:'small',role:'alert'});
    function update(){from.disabled=mode.value!=='auto';}
    mode.addEventListener('change',update);update();
    function validate(){var msg=!title.value.trim()?'Le nom de l’activité est obligatoire.':start.value&&end.value&&start.value>end.value?'La clôture précède l’ouverture.':a.value&&b.value&&a.value>b.value?'La fin de l’activité précède son début.':from.value&&end.value&&mode.value==='auto'&&from.value>end.value?'La diffusion ne peut commencer après la clôture.':'';error.textContent=msg;return !msg;}
    ui.dialog({title:'Planifier l’activité',body:h('div',{},ui.field('Nom de l’activité',title),h('div',{class:'cols'},ui.field('Commission',com),ui.field('Catégorie de diffusion',category)),h('div',{class:'cols'},ui.field('Début activité',a),ui.field('Fin activité',b)),ui.rangeInput(a,b),h('div',{class:'cols'},ui.field('Ouverture inscriptions',start),ui.field('Clôture inscriptions',end)),ui.rangeInput(start,end),ui.field('Mode de diffusion dans le MEL',mode),ui.field('Première date de diffusion (facultative)',from,{help:'Vide : délai général d’anticipation. La publication anticipée ne change pas la date d’ouverture.'}),ui.field('Statut des inscriptions',status,{help:'Le mode automatique est recommandé. Pour avancer l’ouverture, modifiez sa date ici : aucune action n’est envoyée au portail CSE.'}),error),buttons:[{label:'Annuler',value:false},{label:'Enregistrer',value:true,kind:'primary',validate:validate}]}).then(function(ok){if(!ok)return;
      Object.assign(it,{title:title.value.trim(),commission:com.value.trim(),categoryId:category.value,regStart:start.value,regEnd:end.value,dateStart:a.value,dateEnd:b.value||a.value,melPublishFrom:from.value,melPublishMode:mode.value,regStatus:status.value,updatedAt:new Date().toISOString()});
      if(it.editorialStatus==='approved')it.editorialStatus='review';
      App.save('items');draw();ui.toast('Planning enregistré. Le prochain MEL sera recalculé.','ok');
    });
  }
  function generate(p,ref,follow){
    if(!D.isValid(ref))return;
    var same=p.issues.filter(function(i){return i.refDate===ref && !CO.isFrozen(i) && i.status!=='archived';});
    var previous=p.issues.filter(function(i){return i.refDate<ref;}).sort(function(a,b){return b.refDate.localeCompare(a.refDate);});
    var choices=same.map(function(i){return {id:'update:'+i.id,label:'Actualiser le MEL existant · S'+i.week+' · '+(i.title||'Sans titre')};});
    if(previous.length)choices.push({id:'copy:'+previous[0].id,label:'Reprendre le MEL précédent · S'+previous[0].week+' et recalculer'});
    choices.push({id:'new',label:'Créer un nouveau MEL à partir de la bibliothèque'});
    var choice=ui.selectEl(choices,choices[0].id);
    var count=p.items.filter(function(it){return it.type==='activity'&&CO.publication(it,ref,p.settings).include;}).length;
    ui.dialog({title:'Générer le MEL du '+D.fmtLong(ref),body:h('div',{},h('p',{},count+' activité(s) éligible(s) selon les dates et les règles de diffusion.'),ui.field('Point de départ',choice),h('p',{class:'small muted'},'Les pages fixes et retouches sont conservées lors d’une reprise. Les activités hors période sont retirées du rendu et mises en réserve. Les numéros publiés restent figés. Relisez le MEL avant export.')),
      buttons:[{label:'Annuler',value:false},{label:'Générer',value:true,kind:'primary'}]}).then(function(ok){if(!ok)return;var val=choice.value,is,source;
        if(val.indexOf('update:')===0){is=p.issues.find(function(i){return i.id===val.slice(7);});if(!is||CO.isFrozen(is))return;is.scheduleEnabled=true;is.status='draft';is.pages=CO.refreshScheduled(p,is);}
        else if(val.indexOf('copy:')===0){source=p.issues.find(function(i){return i.id===val.slice(5);});if(!source)return;is=CO.duplicateIssue(p,source,ref,{scheduleEnabled:true,weekDate:D.addDays(ref,3)}).issue;p.issues.push(is);}
        else {is=C.model.weeklyIssue(D.addDays(ref,3));is.numbering=!!p.settings.numbering;is.scheduleEnabled=true;is.pages=CO.autoCompose(p,is);p.issues.push(is);}
        p.activeIssueId=is.id;App.save('issues');App.go((follow?'#/suivi/':'#/mel/')+encodeURIComponent(is.id));
      });
  }
  App.prepareFriday=function(ref){if(App.canCompose())generate(App.p(),ref,true);};
  App.views.activityPlanning={title:'Planning des activités',render:function(el){
    var p=App.p();if(!D.isValid(state.ref))state.ref=App.defaultRefDate();
    el.appendChild(h('div',{class:'page-head'},h('div',{},h('h1',{},'Planning des activités'),h('p',{class:'lead'},'Pilotez les prochaines communications à partir des dates d’inscription. Les activités importées depuis la Vie du CSE apparaissent ici automatiquement.')),h('div',{class:'btn-group'},App.canCreate() && h('a',{class:'btn',href:'#/import-vie-cse'},'Importer PowerPoint'),App.canCreate() && h('a',{class:'btn',href:'#/fiche/nouvelle/activity'},'+ Activité'),App.canCompose() && h('button',{class:'btn primary',type:'button',onclick:function(){generate(p,state.ref);}},'Générer le MEL'))));
    var weekHint=h('p',{class:'week-hint','aria-live':'polite'}), ref=h('input',{type:'date',value:D.addDays(state.ref,3)}), lead=h('input',{type:'number',min:0,max:365,step:1,value:p.settings.announceDays===undefined?7:p.settings.announceDays}), last=h('input',{type:'number',min:1,max:31,step:1,value:p.settings.lastDays||7});
    lead.disabled = last.disabled = !App.isAdmin();
    var query=h('input',{type:'search',placeholder:'Rechercher une activité…',value:state.query});
    var all=p.items.filter(function(it){return it.type==='activity' && !C.model.isRecoveryItem(it);});
    var commissions=Array.from(new Set(all.map(function(it){return commission(p,it);}))).sort(function(a,b){return a.localeCompare(b,'fr');});
    var cs=ui.selectEl([{id:'',label:'Toutes les commissions'}].concat(commissions.map(function(c){return {id:c,label:c};})),state.commission);
    var filters=[['all','Tous les statuts'],['eligible','Dans ce MEL'],['waiting','Programmées'],['preview','À annoncer'],['open','Inscriptions en cours'],['last','Dernière chance'],['closed','Closes'],['incomplete','À compléter'],['hidden','Masquées'],['full','Complètes'],['cancelled','Annulées'],['expired','Passées'],['archived','Archivées']];
    var st=ui.selectEl(filters.map(function(f){return {id:f[0],label:f[1]};}),state.status);
    var stats=h('div',{class:'planning-stats'}), table=h('div',{class:'planning-table-wrap'});
    el.appendChild(h('section',{class:'card planning-controls'},h('div',{class:'planning-filter-grid'},ui.field('Semaine à préparer',ref),ui.field('Annonce avant ouverture (jours)',lead),ui.field('Dernière chance (jours)',last)),weekHint,h('p',{class:'small muted'},'Les seuils sont enregistrés pour les prochains MEL. L’ouverture et la clôture sont inclusives. Les fiches sans dates complètes attendent une correction.'),stats));
    el.appendChild(h('section',{class:'card'},h('div',{class:'planning-filter-grid'},ui.field('Recherche',query),ui.field('Commission',cs),ui.field('Statut à la date choisie',st)),table));
    function draw(){
      weekHint.textContent=D.weekLabel(D.addDays(state.ref,3));
      all=p.items.filter(function(it){return it.type==='activity' && !C.model.isRecoveryItem(it);});
      var entries=all.map(function(it){return {it:it, pub:CO.publication(it,state.ref,p.settings)};});
      ui.clear(stats);[['À diffuser',entries.filter(function(e){return e.pub.include;}).length],['À annoncer',entries.filter(function(e){return e.pub.state==='preview';}).length],['Inscriptions en cours',entries.filter(function(e){return e.pub.state==='open';}).length],['Dernière chance',entries.filter(function(e){return e.pub.state==='last';}).length],['Dates à compléter',entries.filter(function(e){return e.pub.state==='incomplete';}).length]].forEach(function(k){stats.appendChild(h('div',{},h('strong',{},k[1]),h('span',{},k[0])));});
      ui.clear(table);var t=h('table',{class:'planning-table'},h('thead',{},h('tr',{},['Activité / commission','Dates activité','Ouverture','Clôture','Diffusion à partir du','Statut au '+date(state.ref),'Actions'].map(function(v){return h('th',{scope:'col'},v);})))),body=h('tbody',{});
      var q=state.query.toLocaleLowerCase('fr');
      entries.filter(function(e){var it=e.it;return (!q||(it.title+' '+commission(p,it)).toLocaleLowerCase('fr').indexOf(q)>=0)&&(!state.commission||commission(p,it)===state.commission)&&(state.status==='all'||(state.status==='eligible'?e.pub.include:e.pub.state===state.status));}).sort(function(a,b){return String(a.it.regStart||'9999').localeCompare(String(b.it.regStart||'9999'))||a.it.title.localeCompare(b.it.title,'fr');}).forEach(function(e){var it=e.it,pub=e.pub;body.appendChild(h('tr',{},h('td',{},h('a',{href:'#/fiche/'+it.id},it.title||'Sans titre'),h('div',{class:'small muted'},commission(p,it)),it.sourceImport?h('div',{class:'small muted'},'Import Vie du CSE'):null),h('td',{},D.fmtRange(it.dateStart,it.dateEnd)||'—'),h('td',{},date(it.regStart)),h('td',{},date(it.regEnd)),h('td',{},pub.from?date(pub.from):it.melPublishMode==='early'?'Dès maintenant':'—'),h('td',{},h('span',{class:'chip '+(pub.state==='last'?'last':pub.include?'new':'closed')},pub.label),it.editorialStatus!=='approved'?h('div',{class:'small muted'},'À valider'):null),h('td',{},App.canEditItem(it) && h('button',{class:'btn small',type:'button',onclick:function(){editItem(p,it,function(){App.refresh();});}},'Planifier'), ' ',h('a',{class:'btn small',href:'#/fiche/'+it.id},'Fiche'))));});
      if(!body.children.length)body.appendChild(h('tr',{},h('td',{colspan:7,class:'muted'},'Aucune activité pour ces filtres.')));t.appendChild(body);table.appendChild(t);
    }
    ref.addEventListener('change',function(){if(D.isValid(ref.value)){state.ref=D.sendFriday(ref.value);ref.value=D.addDays(state.ref,3);draw();}});
    function saveThreshold(el,key,min,max){el.addEventListener('change',function(){var n=Number(el.value);if(el.value===''||!Number.isInteger(n)||n<min||n>max){el.value=p.settings[key];return;}p.settings[key]=n;App.save('settings');draw();});}
    saveThreshold(lead,'announceDays',0,365);saveThreshold(last,'lastDays',1,31);
    query.addEventListener('input',function(){state.query=query.value;draw();});cs.addEventListener('change',function(){state.commission=cs.value;draw();});st.addEventListener('change',function(){state.status=st.value;draw();});draw();
  }};
})(window);
