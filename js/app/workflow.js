/* V14 · Travail des commissions, échanges internes et registre de diffusion. */
(function (root) {
  'use strict';
  var C=root.CSE, App=C.app, ui=C.ui, h=ui.h, W=C.workflow;
  function shared() { return App.access().configured; }
  function guide(chapter,label) { return h('a',{class:'small',href:'guide.html'+(C.store.isVolatile()?'?demo=1':'')+'#'+chapter},label); }
  function btn(label,fn,primary) {
    return h('button',{type:'button',class:'btn small'+(primary?' primary':''),onclick:fn},label);
  }
  function dateTime(at) { return new Date(at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}); }
  function by(row) { return row.author+' · '+dateTime(row.at); }
  function errorText(err) {
    if (err.status===404 || /schema cache|could not find the function/i.test(err.message)) return 'Suivi indisponible. Vérifiez les migrations Supabase jusqu’à la V15.';
    return err.message || 'Connexion interrompue. Réessayez.';
  }
  function itemTarget(it) {
    if (!it.cloud || !it.cloud.id || C.model.isRecoveryItem(it)) throw Error('Synchronisez la fiche d’origine pour accéder à sa discussion partagée.');
    return it.cloud.id;
  }
  function changeLocal(type,id,change) {
    var p=App.p(), key='id:'+id;
    App.captureWorkflow(p);
    var old=p.workflow && p.workflow[type][key], backup=old && JSON.parse(JSON.stringify(old));
    try {
      change();
      if (!C.store.saveNow()) throw Error('Enregistrement sur cet appareil impossible. Vérifiez le stockage puis réessayez.');
    } catch (err) {
      if (p.workflow) {
        if (backup) p.workflow[type][key]=backup; else delete p.workflow[type][key];
      }
      throw err;
    }
    C.store.changed('workflow');
  }
  var pendingHistory=false, observed;
  App.startWorkflow=function () {
    observed=App.p(); W.observe(observed,false);
    C.store.on(function (kind) { if (kind==='items') pendingHistory=true; });
  };
  App.captureWorkflow=function (p) {
    if (shared()) { observed=null; pendingHistory=false; return; }
    if (!observed || observed!==p || pendingHistory) {
      W.observe(p,observed===p && pendingHistory);
      pendingHistory=false; observed=p;
    }
  };
  root.addEventListener('cse-workflow-sync',function () {
    document.querySelectorAll('[data-workflow]').forEach(function (el) {
      if (el.workflowRefresh && (el.tagName!=='DETAILS' || el.open)) el.workflowRefresh(true);
    });
  });
  // Un échec réseau conserve le texte, la date et l'identifiant de la tentative dans le dialogue.
  function actionDialog(title,body,label,action,onDone) {
    var error=h('p',{class:'field-msg warn',role:'alert'}), save=btn(label,null,true);
    ui.dialog({title:title,body:h('div',{},body,error,save),buttons:[{label:'Fermer',value:false}],
      onOpen:function (dialog,close) {
        save.onclick=async function () {
          save.disabled=true; error.textContent='';
          try { await action(); close(true); onDone(); }
          catch (err) { error.textContent=errorText(err); save.disabled=false; }
        };
      }});
  }
  function panelLoader(node,box,read,draw) {
    var serial=0, last='';
    async function refresh(quiet) {
      var mine=++serial;
      try {
        var data=await read();
        if (mine!==serial || !node.isConnected) return;
        if (node.tagName==='DETAILS') {
          var fingerprint=JSON.stringify(data);
          if (quiet===true && last===fingerprint) return;
          last=fingerprint;
        }
        ui.clear(box); draw(data);
      } catch (err) {
        if (mine!==serial || !node.isConnected) return;
        last=''; ui.clear(box); box.appendChild(h('p',{class:'alert warn',role:'status'},errorText(err),' ',btn('Réessayer',refresh)));
      }
    }
    node.workflowRefresh=refresh;
    return refresh;
  }
  function commentDialog(it,thread,refresh) {
    var input=h('textarea',{rows:3,maxlength:2000,autofocus:true});
    var entry;
    if (!shared()) entry=C.model.uid('message');
    else if (root.crypto.randomUUID) entry=root.crypto.randomUUID();
    else {
      var bytes=root.crypto.getRandomValues(new Uint8Array(16));
      bytes[6]=(bytes[6] & 15) | 64; bytes[8]=(bytes[8] & 63) | 128;
      var hex=Array.from(bytes,function (b) { return b.toString(16).padStart(2,'0'); }).join('');
      entry=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    }
    actionDialog(thread?'Répondre à la discussion':'Nouveau commentaire',ui.field('Message pour l’équipe',input),
      thread?'Publier la réponse':'Publier le commentaire',async function () {
        var message=input.value.trim();
        if (!message) throw Error('Saisissez un message.');
        var args={action:'add',entry:entry,thread:thread,message:message};
        if (shared()) await App.cloud.workflowRpc('comment',Object.assign({target:itemTarget(it)},args),true);
        else changeLocal('items',it.id,function () { W.comment(App.p(),it.id,args); });
      },refresh);
  }
  var extraLabels={created:'Création de la fiche',fixed:'Montant fixe',outside:'Tarif extérieur',percent:'Pourcentage',
    mode:'Mode',enabled:'Activé',manual:'Tarifs manuels',overrides:'Tranches personnalisées',label:'Libellé',value:'Valeur',
    notes:'Notes',url:'Adresse',amount:'Montant',date:'Date',name:'Nom',counter:'Compteur',price:'Prix',photoMeta:'Cadrage'};
  function valueText(v) {
    if (v==null || v==='') return 'Non renseigné';
    if (v===true || v===false) return v?'Oui':'Non';
    if (Array.isArray(v)) return v.map(valueText).join(' · ') || 'Aucun';
    if (typeof v==='object') return Object.entries(v).map(function (e) { return (extraLabels[e[0]] || e[0])+' : '+valueText(e[1]); }).join(' · ') || 'Aucun';
    if (typeof v==='string' && /^\d{4}-\d\d-\d\d$/.test(v) && C.dates.isValid(v)) return C.dates.fmtLong(v);
    return String(v);
  }
  function changeLines(changes) {
    var lines=[];
    function format(label,a,b) {
      if (W.canonical(a)===W.canonical(b)) return;
      if (a && b && typeof a==='object' && typeof b==='object' && !Array.isArray(a) && !Array.isArray(b)) {
        Array.from(new Set(Object.keys(a).concat(Object.keys(b)))).forEach(function (k) { format(label+' · '+(extraLabels[k] || k),a[k],b[k]); }); return;
      }
      lines.push(h('li',{},h('strong',{},label),h('div',{class:'wf-values'},h('span',{},'Avant · '+valueText(a)),h('span',{},'Après · '+valueText(b)))));
    }
    Object.entries(changes).forEach(function (e) { format(C.cloudSync.fieldNames[e[0]] || extraLabels[e[0]] || e[0], e[1][0], e[1][1]); });
    return lines;
  }
  App.itemWorkflow=function (el,it) {
    var box=h('div',{}), node=h('details',{class:'card wf-panel','data-workflow':'item'},
      h('summary',{},'Commentaires et historique'),box);
    el.appendChild(node);
    var refresh=panelLoader(node,box,function () {
      if (shared()) return App.cloud.workflowRpc('item',{target:itemTarget(it)});
      App.captureWorkflow(App.p()); return W.item(App.p(),it.id);
    },function (data) {
      var can=App.canEditItem(it) || App.access().role==='reviewer';
      box.appendChild(h('div',{class:'wf-heading'},h('h3',{},'Discussion interne'),btn('Actualiser',refresh)));
      box.appendChild(h('p',{class:'small muted'},shared()?'Visible par les membres de l’espace partagé. Les exports contiennent uniquement les diapositives.':'Ces échanges restent sur cet appareil.',' ',guide('discuter','Guide des discussions')));
      if (can) box.appendChild(btn('Nouveau commentaire',function () { commentDialog(it,null,refresh); }));
      var threads=data.comments.filter(function (c) { return !c.parent; });
      if (!threads.length) box.appendChild(h('p',{class:'muted'},'Aucune discussion sur cette fiche.'));
      threads.forEach(function (c) {
        var thread=h('article',{class:'wf-thread'},h('p',{class:'small muted'},by(c)),h('p',{class:'wf-message'},c.body));
        data.comments.filter(function (r) { return r.parent===c.id; }).forEach(function (r) {
          thread.appendChild(h('div',{class:'wf-reply'},h('small',{},by(r)),h('p',{class:'wf-message'},r.body)));
        });
        if (c.resolved_at) thread.appendChild(h('p',{class:'small'},'Résolue par '+c.resolved_by+' · '+dateTime(c.resolved_at)));
        else if (can) thread.appendChild(h('div',{class:'btn-group'},btn('Répondre',function () { commentDialog(it,c.id,refresh); }),
          btn('Résoudre',function () {
            actionDialog('Résoudre la discussion',h('p',{},'Les messages resteront consultables sur cette fiche.'),'Marquer comme résolue',async function () {
              var args={action:'resolve',thread:c.id,entry:null,message:null};
              if (shared()) await App.cloud.workflowRpc('comment',Object.assign({target:itemTarget(it)},args),true);
              else changeLocal('items',it.id,function () { W.comment(App.p(),it.id,args); });
            },refresh);
          })));
        box.appendChild(thread);
      });
      box.appendChild(h('h3',{},'Historique de la fiche'));
      if (!data.history.length) box.appendChild(h('p',{class:'muted'},'Aucune modification enregistrée depuis la V14.'));
      data.history.forEach(function (r) {
        var changes=Object.keys(r.changes).map(function (k) { return C.cloudSync.fieldNames[k] || extraLabels[k] || k; });
        box.appendChild(h('details',{class:'wf-history'},h('summary',{},changes.join(', ')+' · '+by(r)),h('ul',{},changeLines(r.changes))));
      });
    });
    node.addEventListener('toggle',function () { if (node.open) refresh(); });
  };
  App.workflowLink=function (issue) { return h('a',{class:'btn small',href:'#/suivi/'+encodeURIComponent(issue.id)},'Suivi du numéro'); };
  function pendingTeams(p,issue,state) {
    var pending=new Set();
    if (!shared()) return pending;
    var doc=p.cloud && p.cloud.docs && p.cloud.docs['issue:'+issue.id];
    if (!doc || doc.version!==state.version || !C.cloudSync.issueInSync(p,issue) || W.canonical(W.manifest(p,issue))!==W.canonical(state.sources)) return null;
    var view=C.compose.issueView(p,issue), items=new Map(view.project.items.map(function (it) { return [it.id,it]; }));
    state.groups.forEach(function (g) {
      if (!g.available || Object.entries(g.versions).some(function (pair) {
        var it=items.get(pair[0]);
        return !it || (!view.frozen && (!it.cloud || String(it.cloud.version)!==pair[1] || it.cloud.hash!==C.cloudSync.itemHash(it)));
      })) pending.add(g.key);
    });
    return pending;
  }
  App.deliveryComparison=function(issue,sentEdition) {
    var box=h('div',{role:'status'},'Recherche du dernier envoi…');
    var node=h('section',{class:'card wf-panel','data-workflow':'comparison'},h('h2',{},'Depuis le dernier MEL envoyé'),box);
    var refresh=panelLoader(node,box,function(){
      return shared()?App.cloud.workflowRpc('previous',{target:'issue:'+issue.id}):W.previous(App.p(),issue.id);
    },function(previous){
      if(!previous){box.appendChild(h('p',{},'Aucun envoi antérieur consigné pour comparer ce numéro.'));return;}
      var diff=W.compare(previous,sentEdition || W.edition(App.p(),issue));
      box.appendChild(h('p',{},'Comparaison avec le MEL de la semaine '+previous.week+' · '+previous.year+', envoyé le '+C.dates.fmtDay(previous.date)+'.'));
      if(diff.legacy)box.appendChild(h('p',{class:'small muted'},'Cet envoi est antérieur à la V15. Seuls les ajouts et les retraits peuvent être comparés.'));
      var changed=false;
      [['added','Fiches ajoutées'],['removed','Fiches retirées'],['prices','Tarifs modifiés'],['changed','Autres modifications de fiche']].forEach(function(pair){
        var rows=diff[pair[0]];if(!rows.length)return;changed=true;
        box.appendChild(h('h3',{},pair[1]+' ('+rows.length+')'));
        box.appendChild(h('ul',{},rows.map(function(r){
          var item=App.item(r.id), title=r.title || (item && item.title) || 'Ancienne fiche '+r.id;
          var end=r.regEnd, detail=pair[0]==='prices'?(r.before || 'Aucun tarif')+' → '+(r.after || 'Aucun tarif'):
            pair[0]==='removed' && end && end<issue.refDate?'Clôture des inscriptions le '+C.dates.fmtDay(end):'';
          return h('li',{},item?h('a',{href:'#/fiche/'+encodeURIComponent(r.id),onclick:function(){var dialog=node.closest('dialog');if(dialog)dialog.querySelector('.dlg-head button').click();}},title):title,detail && h('div',{class:'small'},detail));
        })));
      });
      if(!changed)box.appendChild(h('p',{},diff.legacy?'Aucun ajout ou retrait de fiche.':'Aucune fiche ajoutée, retirée ou modifiée.'));
    });
    node.comparisonReady=refresh();return node;
  };
  function fridayChecks(p,issue) {
    var selected=new Set(W.manifest(p,issue).map(function(r){return r.id;}));
    var issues=C.compose.audit(p,issue).filter(function(a){return a.level!=='info' && (!a.itemId || selected.has(a.itemId));});
    var box=h('section',{class:'card wf-panel'},h('h2',{},'Corrections avant diffusion'));
    if(!issues.length)box.appendChild(h('p',{},'Aucune anomalie de fiche signalée pour ce numéro.'));
    else box.appendChild(h('ul',{},issues.map(function(a){
      var pg=issue.pages.find(function(page){return page.id===a.pageId;});
      var openPage=C.compose.isFrozen(issue) || (App.canCompose() && pg && C.compose.hasOverrides(pg));
      var route=!openPage && a.itemId && App.item(a.itemId)?'#/fiche/'+encodeURIComponent(a.itemId):'#/mel/'+encodeURIComponent(issue.id);
      return h('li',{},h('a',{href:route,onclick:function(){if(route.startsWith('#/mel/'))App.composerSelect=a.pageId || '';}},a.msg));
    })));
    var view=C.compose.issueView(p,issue);
    var review=view.project.items.filter(function(it){return selected.has(it.id) && it.editorialStatus!=='approved';});
    if(review.length)box.appendChild(h('details',{},h('summary',{},'Fiches à relire ('+review.length+')'),
      h('ul',{},review.map(function(it){return h('li',{},App.item(it.id)?h('a',{href:'#/fiche/'+encodeURIComponent(it.id)},it.title || 'Sans titre'):it.title);}))));
    if(App.canCompose())box.appendChild(h('div',{class:'btn-group'},
      btn('Contrôle final',function(){App.finalCheckDialog(issue,function(pg){App.composerSelect=pg;App.go('#/mel/'+encodeURIComponent(issue.id));});}),
      btn('Exporter le PowerPoint',function(e){App.exportIssue(issue,e.currentTarget);},true)));
    return box;
  }
  App.views.issueWorkflow={
    title:'Suivi du numéro',
    render:function (el,args) {
      var id=args[0], issue=App.p().issues.find(function (i) { return i.id===id; });
      if (!issue) { el.appendChild(h('p',{class:'card'},'Numéro introuvable. ',h('a',{href:'#/mels'},'Retour à Mes MEL'))); return; }
      var box=h('div',{},h('p',{role:'status'},'Chargement du suivi…')), node=h('section',{'data-workflow':'issue'},box);
      el.appendChild(h('div',{class:'page-head'},h('div',{},h('a',{href:'#/mel/'+encodeURIComponent(id)},'← Ouvrir le MEL'),
        h('h1',{},'Suivi du numéro · semaine '+issue.week+' · '+issue.year),h('p',{class:'lead'},'Envoi prévu le '+C.dates.fmtDay(issue.refDate)),guide('suivi','Guide du suivi et de l’envoi'))));
      App.syncSchedule(issue);
      el.appendChild(node);
      el.appendChild(fridayChecks(App.p(),issue));
      var comparison=h('div',{}), deliveryBox=h('div',{'data-delivery':''});
      el.appendChild(comparison);el.appendChild(deliveryBox);
      comparison.appendChild(App.deliveryComparison(issue));
      function current() { return App.p().issues.find(function (i) { return i.id===id; }); }
      function check(state,team) {
        var pending=current() && pendingTeams(App.p(),current(),state);
        if (!pending || (team===undefined ? pending.size>0 : pending.has(team))) throw Error('Synchronisez les fiches et le numéro, puis actualisez le suivi avant de confirmer.');
      }
      async function write(name,args) {
        if (shared()) await App.cloud.workflowRpc(name,Object.assign({target:'issue:'+id},args),true);
        else changeLocal('issues',id,function () { W.write(App.p(),current(),args); });
      }
      var refresh=panelLoader(node,box,function () {
        return shared()?App.cloud.workflowRpc('issue',{target:'issue:'+id}):W.issue(App.p(),current());
      },function (state) {
        var groups=state.groups, sent=state.sent, ready=groups.filter(function (g) { return g.ready; }).length;
        var list=h('section',{class:'card wf-panel'},h('div',{class:'wf-heading'},h('h2',{},'Commissions'),btn('Actualiser',refresh)),
          h('p',{class:'muted'},groups.length?ready+' commission'+(ready>1?'s prêtes':' prête')+' sur '+groups.length+(sent?' lors de l’envoi.':'.'):'Aucune fiche incluse dans ce numéro.'));
        var pending=sent ? new Set() : pendingTeams(App.p(),current(),state);
        if (shared() && !sent && (!pending || pending.size)) list.appendChild(h('p',{class:'alert warn'},'Les versions de cet appareil et de l’espace partagé diffèrent. ',h('a',{href:'#/espace-partage'},'Vérifier la synchronisation')));
        var sources=C.compose.issueView(App.p(),current()).project.items;
        groups.forEach(function (g) {
          var allowed=App.canEditItem({commission:g.label}), label=g.label || 'Sans commission';
          var row=h('div',{class:'wf-row'},h('div',{},h('strong',{},label),h('div',{class:'small muted'},g.count+' fiche'+(g.count>1?'s':'')+(g.at?' · Dernière confirmation par '+g.author+' · '+dateTime(g.at):''))),
            h('span',{class:'chip '+(g.ready?'ok':'warn')},g.ready?'Prête':g.at?'À relire':'À confirmer'));
          if (allowed && !sent && !g.ready && g.available && pending && !pending.has(g.key)) row.appendChild(btn('Ma commission est prête',function () {
            actionDialog('Confirmer la commission '+label,h('p',{},'Vous confirmez avoir relu les fiches de ce numéro pour '+label+'.'),'Confirmer la relecture',async function () {
              check(state,g.key); await write('confirm',{team:g.key,expected:g.signature});
            },refresh);
          }));
          var ids=g.ids || Object.keys(g.versions || {});
          var selected=sources.filter(function (it) { return ids.includes(it.id); });
          if (selected.length) row.firstChild.appendChild(h('details',{class:'wf-sources small'},
            h('summary',{},'Voir les fiches'),h('ul',{},selected.map(function (it) {
              return h('li',{},App.item(it.id) ? h('a',{href:'#/fiche/'+encodeURIComponent(it.id)},it.title || 'Fiche sans titre') : it.title);
            }))));
          list.appendChild(row);
        });
        box.appendChild(list);
        var delivery=h('section',{class:'card wf-panel'},h('h2',{},'Envoi du MEL'));
        if (sent) delivery.appendChild(h('p',{role:'status'},h('strong',{},'Envoyé le '+C.dates.fmtDay(sent.date)), ' · semaine '+sent.week+' · '+sent.year+(sent.title?' · '+sent.title:''),
          sent.version?' · version partagée '+sent.version:'',h('br'), 'Consigné par '+by(sent)));
        else {
          delivery.appendChild(h('p',{},'Envoi à consigner après diffusion par votre messagerie habituelle.'));
          if (App.canCompose() && pending && !pending.size && groups.every(function (g) { return g.available; })) delivery.appendChild(btn('Consigner l’envoi',function () {
            var input=h('input',{type:'date',value:App.today(),max:App.today(),required:true});
            actionDialog('Consigner l’envoi du MEL',h('div',{},ui.field('Date réelle d’envoi',input),
              h('p',{},'Confirmez que le MEL de la semaine '+issue.week+' a été envoyé aux destinataires. Vérifiez que les fiches et tarifs du numéro correspondent au fichier diffusé. Ils seront enregistrés avec cette date.'),
              ready<groups.length && h('p',{class:'alert warn'},(groups.length-ready)+' commission(s) encore à confirmer.')),'Enregistrer l’envoi',async function () {
                if (!C.dates.isValid(input.value) || input.value>App.today()) throw Error('Choisissez aujourd’hui ou une date passée.');
                check(state); await write('send',{sent_on:input.value,expected_version:state.version,expected_groups:groups,edition:W.edition(App.p(),current())});
              },refresh);
          },true));
        }
        if(sent && sent.edition && !comparison.dataset.sent) {
          ui.clear(comparison);comparison.appendChild(App.deliveryComparison(issue,sent.edition));comparison.dataset.sent='1';
        }
        ui.clear(deliveryBox);deliveryBox.appendChild(delivery);
      }); refresh();
    }
  };
})(window);

