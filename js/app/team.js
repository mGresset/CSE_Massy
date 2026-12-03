/* V13.1 · Travail du vendredi et rapprochement des fiches de l’équipe. */
(function (root) {
  'use strict';
  var C = root.CSE, App = C.app, ui = C.ui, h = ui.h, S = C.cloudSync;
  function itemLink(it) { return '#/fiche/' + encodeURIComponent(it.id); }
  function unresolved(it) { return S.isRecovery(it) && !(it.cloud && it.cloud.resolved); }
  function sourceFor(copy) {
    var meta = copy.cloud;
    if (!meta || !meta.conflictOf) return null;
    return App.p().items.find(function (it) {
      return it.id === meta.conflictOf && it.cloud && it.cloud.id && (!meta.remoteId || meta.remoteId === it.cloud.id);
    });
  }
  App.conflictList = function () {
    var copies = App.p().items.filter(unresolved);
    if (!copies.length) return h('div');
    return h('section', { class: 'conflict-list' }, h('h3', {}, 'Fiches à comparer'),
      copies.map(function (copy) { var src = sourceFor(copy); return h('p', {}, h('a', {href: itemLink(copy)}, (src && src.title || copy.title || 'Fiche') + ' · Comparer les versions')); }));
  };
  App.sourceConflicts = function (el, it) {
    App.p().items.filter(function (c) { return unresolved(c) && sourceFor(c) === it; }).forEach(function (copy) {
      el.appendChild(h('p', {class:'alert warn'}, 'Cet appareil conserve une autre version de cette fiche. ', h('a', {href:itemLink(copy)}, 'Comparer les versions')));
    });
  };
  var labels = { enabled:'Activé', mode:'Mode', outside:'Prix extérieur', percent:'Pourcentage', fixed:'Montant fixe', manual:'Tranches', overrides:'Montants personnalisés', notes:'Notes', label:'Libellé', type:'Type', url:'Adresse', photos:'Photos', photoMeta:'Cadrages', value:'Valeur', counter:'Compteur', month:'Mois', days:'Jours', dayHours:'Horaires par jour', openHours:'Heures d’ouverture', service:'Service', hours:'Horaires', catalogUrl:'Lien catalogue', catalogLabel:'Libellé du catalogue', note:'Mention', statuses:'Légende', offer:'Offre', amount:'Montant', code:'Code', validUntil:'Valable jusqu’au' };
  function formatValue(v) {
    if (v == null || v === '') return 'Non renseigné';
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    if (Array.isArray(v)) return v.map(formatValue).join(' · ') || 'Aucun';
    if (typeof v === 'object') return Object.entries(v).filter(function (e) { return e[1] !== '' && e[1] != null && !(typeof e[1] === 'object' && !Object.keys(e[1]).length); })
      .map(function (e) { return (labels[e[0]] || e[0]) + ' · ' + formatValue(e[1]); }).join('\n') || 'Aucun';
    if (typeof v === 'string' && v.startsWith('data:image/')) return 'Image intégrée';
    return String(v);
  }
  function preview(field, value) {
    if (field.key === 'photos' && value.photos.length) return h('div', {}, value.photos.map(function (ref) {
      var safe = C.images.url(ref) || ref;
      return /^(data:image\/|https?:\/\/|blob:|assets\/)/i.test(safe) ? h('figure', {}, h('img', {src:safe, alt:'Photo de la fiche', loading:'lazy'}), h('figcaption', {}, formatValue(value.photoMeta[ref] || {}))) : h('span', {}, 'Photo indisponible');
    }));
    if (['dateStart','dateEnd','regStart','regEnd','melPublishFrom'].includes(field.key) && C.dates.isValid(value)) return C.dates.fmtLong(value);
    if (field.key === 'categoryId') { var cat = App.p().categories.find(function (c) { return c.id === value; }); if (cat) return cat.name; }
    if (field.key === 'editorialStatus') return {draft:'Brouillon',review:'À relire',approved:'Validée'}[value] || formatValue(value);
    return formatValue(value);
  }
  App.recoveryView = function (el, copy) {
    var p = App.p(), source = sourceFor(copy);
    el.appendChild(h('div', {class:'page-head'}, h('div', {}, h('a', {href:'#/espace-partage'}, '← Espace partagé'), h('h1', {}, 'Comparer les versions'), h('p', {class:'lead'}, copy.cloud && copy.cloud.originalTitle || copy.title))));
    var resolved = !!(copy.cloud && copy.cloud.resolved);
    if (resolved) el.appendChild(h('p', {class:'card'}, 'Cette comparaison est terminée. La copie archivée reste consultable. ', source && h('a', {href:itemLink(source)}, 'Ouvrir la fiche')));
    var localPreview = h('details', {class:'card'}, h('summary', {}, 'Consulter la copie locale'));
    localPreview.addEventListener('toggle', function () {
      if (!localPreview.open || localPreview.querySelector('.cse-frame')) return;
      var view = Object.assign({}, copy, {title:copy.cloud && copy.cloud.originalTitle || copy.title});
      C.templates.renderItem(view,p,{refDate:App.refDate(),issue:App.activeIssue()}).forEach(function (slide) { localPreview.appendChild(ui.slideFrame(slide,{lazy:true}).frame); });
    });
    el.appendChild(localPreview);
    var body = h('div', {'data-preserve-sync': !resolved}); el.appendChild(body);
    if (!source && !(copy.cloud && copy.cloud.conflictOf)) {
      var options = p.items.filter(function (it) { return it.cloud && it.cloud.id && !S.isRecovery(it); }).sort(function (a,b) { return a.title.localeCompare(b.title,'fr'); });
      var select = ui.selectEl([{id:'',label:'Choisir la fiche correspondante'}].concat(options.map(function (it) { return { id:it.id, label:it.title + ' · ' + (it.commission || 'Sans commission') }; })), '');
      el.insertBefore(ui.field('Fiche d’origine de cette ancienne copie', select), body);
      select.addEventListener('change', function () { source = App.item(select.value); draw(); });
    }
    function draw() {
      ui.clear(body);
      if (!source) { body.appendChild(h('p', {class:'card'}, 'La fiche d’origine doit être présente sur cet appareil pour comparer les versions.')); return; }
      var fields = S.compareItems(source, copy), choices = {}, canEdit = !resolved && App.canEditItem(source);
      var sourceHash = S.itemHash(source), localHash = S.itemHash(copy), version = source.cloud.version;
      body.appendChild(h('p', {}, 'Les différences apparaissent ci-dessous. Un choix est proposé quand un seul côté a changé depuis le dernier partage commun.'));
      if (!fields.length) body.appendChild(h('p', {class:'card'}, 'Les deux versions ont le même contenu.'));
      fields.forEach(function (f) {
        choices[f.key] = f.choice;
        var group = h('fieldset', {class:'card conflict-field'}, h('legend', {}, f.label));
        ['current','local'].forEach(function (side) {
          var input = h('input', {type:'radio', name:'compare-'+f.key, value:side, checked:f.choice === side, disabled:!canEdit});
          input.addEventListener('change', function () { choices[f.key] = side; });
          group.appendChild(h('label', {}, h('span', {}, input, side === 'current' ? ' Fiche actuelle' : ' Copie locale'), h('div', {class:'comparison-value'}, preview(f, f[side]))));
        });
        body.appendChild(group);
      });
      var error = h('p', {class:'field-msg warn',role:'alert'});
      if (resolved) return;
      if (!canEdit) { body.appendChild(h('p', {}, 'La résolution est réservée aux personnes qui peuvent modifier la fiche d’origine.')); return; }
      body.appendChild(error);
      body.appendChild(h('button', {class:'btn primary', type:'button', onclick:function () {
        try {
          if (App.access().busy) throw Error('Une synchronisation est en cours. Réessayez dans un instant.');
          if (App.item(source.id) !== source || App.item(copy.id) !== copy || source.cloud.version !== version || S.itemHash(source) !== sourceHash || S.itemHash(copy) !== localHash || !unresolved(copy))
            throw Error('Une version a changé. Rouvrez la comparaison pour revoir les différences.');
          var merged = S.mergeItem(source,copy,choices);
          if (!App.canEditItem(source) || !App.canEditItem(merged)) throw Error('La commission sélectionnée dépasse vos droits.');
          if (merged.editorialStatus === 'approved' && source.editorialStatus !== 'approved' && !App.isAdmin()) merged.editorialStatus = 'review';
          C.store.snapshot('Avant rapprochement des deux versions de la fiche');
          if (S.itemHash(merged) !== sourceHash) { merged.updatedAt = new Date().toISOString(); Object.assign(source,merged); if (!merged.autoArchived) delete source.autoArchived; if (!merged.sourceImport) delete source.sourceImport; }
          copy.cloud = Object.assign({conflictOf:source.id, remoteId:source.cloud.id, originalTitle:copy.title},copy.cloud,{resolved:true, originalArchived:!!copy.archived && !copy.autoArchived});
          copy.archived = true; delete copy.autoArchived;
          App.save('items'); App.go(itemLink(source)); ui.toast('Comparaison terminée. La copie locale est conservée dans les archives.', 'ok');
        } catch (e) { error.textContent = e.message; }
      }}, 'Appliquer les choix'));
    }
    draw();
  };

  function fridayTasks(p, ref, issue, allowed) {
    var included = new Set(), excluded = new Set(issue && issue.suppressed || []);
    if (issue) issue.pages.forEach(function (pg) {
      if (pg.kind !== 'item') return;
      if (pg.included === false) excluded.add(C.compose.pageKey(pg)); else included.add(pg.itemId);
    });
    return p.items.flatMap(function (it) {
      if (!allowed(it) || it.archived || S.isRecovery(it) || excluded.has('item:'+it.id)) return [];
      var reasons = [], planned = included.has(it.id);
      if (it.type === 'activity') {
        var pub = C.compose.publication(it, ref, p.settings);
        if (issue && issue.scheduleEnabled && ['waiting','expired','hidden','full','closed','cancelled'].includes(pub.state)) return [];
        if (planned && pub.state === 'incomplete') reasons.push(pub.label);
        if (!planned) {
          if (issue && !issue.scheduleEnabled) return [];
          if (pub.state === 'incomplete') {
            if ((it.regEnd && it.regEnd < ref) || ['full','closed'].includes(it.regStatus)) return [];
            var from = it.melPublishFrom || (it.regStart && C.dates.addDays(it.regStart, -(p.settings.announceDays || 0)));
            if (it.melPublishMode !== 'early' && from && from > ref) return [];
            reasons.push(pub.label);
          }
          else if (!pub.include) return [];
        }
      } else if (!planned) {
        if (issue && !issue.scheduleEnabled || ['expired','archived','cancelled','closed','hidden'].includes(C.compose.classify(it,ref,p.settings,issue).rubric)) return [];
      }
      var blocking = C.compose.checkItem(it,p,ref).filter(function (problem) { return problem[0] === 'block'; }).map(function (problem) { return problem[1]; });
      if (C.images && C.images.status && it.photos.some(function (ref) { return C.images.status(ref) !== 'ready'; })) blocking.push('Photo à réimporter avant l’export');
      reasons = reasons.concat(blocking);
      if (it.type === 'activity' && !it.dateStart && it.editorial !== 'permanent') reasons.push('Date de l’activité à compléter');
      if (!it.commission && it.type === 'activity') reasons.push('Commission à renseigner');
      if (it.editorialStatus !== 'approved') reasons.push(it.editorialStatus === 'review' ? 'À relire' : 'Brouillon à compléter');
      return reasons.length ? [{item:it, reasons:reasons, priority:blocking.length || reasons[0] === 'Dates à compléter / corriger' ? 0 : it.editorialStatus === 'review' ? 1 : 2}] : [];
    }).sort(function (a,b) { return a.priority-b.priority || a.item.title.localeCompare(b.item.title,'fr'); });
  }
  App.fridayTasks = fridayTasks;
  App.fridayPanel = function () {
    var p = App.p(), a = App.access(), ref = App.defaultRefDate();

    var matches = p.issues.filter(function (is) { return is.refDate === ref && !(is.cloudConflict && is.cloudConflict.localOnly); });
    var draft = matches.find(function (is) { return is.id === p.activeIssueId && !C.compose.isFrozen(is) && is.status !== 'archived'; }) ||
      matches.find(function (is) { return !C.compose.isFrozen(is) && is.status !== 'archived'; });
    var panel = h('section', {class:'card friday-panel'}, h('h2', {}, 'À préparer pour le ' + C.dates.fmtDay(ref)));
    if (!draft && matches.some(C.compose.isFrozen)) { panel.appendChild(h('p', {}, 'Le MEL de ce vendredi a été publié. ', App.workflowLink(matches.find(C.compose.isFrozen)))); return panel; }
    var tasks = fridayTasks(p,ref,draft,function (it) { return App.canCompose() || a.role === 'reviewer' || App.canEditItem(it); });
    var scope=App.canCompose() || a.role==='reviewer'?'Toutes les commissions':(a.commissions || []).join(', ') || 'Lecture seule';
    panel.appendChild(h('p', {class:'small muted'}, (draft ? 'MEL en préparation' : 'Préparation du prochain MEL') + ' · ' + scope));
    if (draft) panel.appendChild(h('a',{class:'btn primary',href:'#/suivi/'+encodeURIComponent(draft.id)},'Reprendre le MEL de vendredi'));
    else if(App.canCompose()) panel.appendChild(h('button',{class:'btn primary',type:'button',onclick:function(){App.prepareFriday(ref);}},'Préparer le MEL de vendredi'));
    if (draft && App.canCompose()) {
      var problems = C.compose.audit(p,draft).filter(function (a) { return a.level === 'block' && !a.itemId; });
      if (problems.length) panel.appendChild(h('ul', {}, problems.map(function (problem) {
        return h('li', {}, h('a', {href:'#/mel/'+encodeURIComponent(draft.id), onclick:function () { App.composerSelect = problem.pageId || ''; }}, problem.msg), h('small', {}, 'Ouvrir le compositeur'));
      })));
    }
    if(a.configured && !App.canCreate() && a.role!=='reviewer')return panel;
    if (!tasks.length) { panel.appendChild(h('p', {}, 'Aucune fiche à compléter ou à relire pour ce vendredi.')); return panel; }
    function row(t) { return h('li', {}, h('a', {href:itemLink(t.item)}, t.item.title || 'Fiche sans titre'), h('small', {}, [t.item.commission].concat(t.reasons).filter(Boolean).join(' · '))); }
    panel.appendChild(h('ul', {}, tasks.slice(0,5).map(row)));
    if (tasks.length > 5) panel.appendChild(h('details', {}, h('summary', {}, 'Voir les '+(tasks.length-5)+' autres fiches'), h('ul', {},tasks.slice(5).map(row))));
    return panel;
  };
})(window);
