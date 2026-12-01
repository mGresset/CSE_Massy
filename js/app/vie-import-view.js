/* CSE Studio V11 — écran d'import du PowerPoint « Vie du CSE ». */
(function (root) {
  'use strict';
  var C = root.CSE, App = C.app = C.app || {}, ui = C.ui, h = ui.h, I = C.vieImporter;
  App.views = App.views || {};
  var session = null;
  function input(label, value, onChange, type) {
    var el = h('input', { type: type || 'text', value: value || '' });
    el.addEventListener('change', function () { onChange(el.value); });
    return ui.field(label, el);
  }
  function textarea(label, value, onChange, rows) {
    var el = h('textarea', { rows: rows || 3, value: value || '' });
    el.value = value || '';
    el.addEventListener('change', function () { onChange(el.value); });
    return ui.field(label, el);
  }
  function oneRow(label, v) { return h('div', { class: 'vie-import-data-row' }, h('strong', {}, label), h('span', {}, String(v || '—'))); }
  function draftFor(slide, p, fileName) {
    var d = I.toDraft(Object.assign({}, slide, { fileName: fileName }), p.settings, p.categories);
    d.selected = !slide.blank && !!d.item.title && App.canEditItem(d.item);
    d.updateId = (I.matchingItem(p.items, d.item) || {}).id || '';
    d.addToMel = false;
    d.extractedTariffs = slide.fields.tariffInfo || '';
    d.extraPhoto = null;
    d.imageChoices = (slide.images || []).map(function () { return true; });
    return d;
  }
  function importOne(res, d, p) {
    return (async function () {
      var old = d.updateId ? p.items.find(function (it) { return it.id === d.updateId; }) : null;
      if ((old && !App.canEditItem(old)) || !App.canEditItem({ commission: d.fields.commission || (old && old.commission) || '' })) throw Error('Commission hors de vos droits.');
      if (!d.item.title.trim()) throw Error('Titre manquant à la diapositive ' + d.slideNumber + '.');
      var pricing = I.tariffParse(d.extractedTariffs, d.item.pricing.outside);
      d.item.pricing = pricing.pricing;
      var picIndexes = d.imageChoices.map(function (b, i) { return b ? i : -1; }).filter(function (x) { return x >= 0; });
      var sourceSlide = res.slides.find(function (s) { return s.slideNumber === d.slideNumber; });
      var images = await I.importImages(res, sourceSlide, picIndexes);
      if (d.extraPhoto) {
        try { images.refs.push(await C.images.importFile(d.extraPhoto)); }
        catch (e) { images.warnings.push('Photo ajoutée : ' + (e.message || e)); }
      }
      var it = old ? C.model.normalizeItem(Object.assign({}, old)) : C.model.blankItem('activity');
      var u = d.item;
      var keys = ['title', 'categoryId', 'description', 'dateStart', 'dateEnd', 'regStart', 'regEnd', 'regInfo', 'minPart', 'maxPart', 'conditions', 'pricing'];
      keys.forEach(function (k) {
        if (old && (u[k] === '' || u[k] === undefined || u[k] === null)) return;
        it[k] = u[k];
      });
      it.photos = images.refs.length ? images.refs.concat(old ? old.photos.filter(function (ref) { return images.refs.indexOf(ref) < 0; }).slice(0, 6 - images.refs.length) : []).slice(0, 6) : (old ? old.photos : []);
      it.commission = String(d.fields.commission || it.commission || '').trim();
      it.sourceImport = Object.assign({}, u.sourceImport, { filename: res.name, slideNumber: d.slideNumber, importedAt: new Date().toISOString(), verified: true });
      it.updatedAt = new Date().toISOString();
      it.editorialStatus = 'draft'; // Validation humaine obligatoire avant diffusion.
      if (old) { var at = p.items.findIndex(function (x) { return x.id === old.id; }); p.items[at] = C.model.normalizeItem(it); }
      else { it = C.model.normalizeItem(it); p.items.push(it); }
      App.save('items');
      if (d.addToMel) App.addToIssue(it);
      return { item: it, warnings: images.warnings.concat(pricing.warnings) };
    })();
  }
  function drawDrafts(holder, res) {
    ui.clear(holder);
    var p = App.p(), drafts = session.drafts;
    var pageHeading = h('div', { class: 'alert info' }, res.slideCount + ' diapositives analysées · ' + drafts.length + ' fiche(s) d’activité détectée(s). ',
      'Les autres diapositives de réunion ne seront pas importées. Les décisions, budgets et commentaires restent internes.');
    holder.appendChild(pageHeading);
    if (!drafts.length) {
      holder.appendChild(h('div', { class: 'alert warn' }, 'Aucune fiche d’activité reconnue. Importez un PowerPoint utilisant le modèle « Vie du CSE » fourni.'));
      return;
    }
    var list = h('div', { class: 'vie-import-list' });
    drafts.forEach(function (d) {
      var f = d.fields, it = d.item, card = h('section', { class: 'card vie-import-card' });
      if (!App.canEditItem(it)) { list.appendChild(h('p', { class: 'card small muted' }, (it.title || 'Fiche') + ' · hors de vos commissions.')); return; }
      var sel = h('input', { type: 'checkbox', checked: d.selected, 'aria-label': 'Importer la diapositive ' + d.slideNumber });
      sel.addEventListener('change', function () { d.selected = sel.checked; });
      card.appendChild(h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
        h('div', {}, h('h2', {}, 'Diapositive ' + d.slideNumber + ' · ' + (it.title || 'Modèle vierge')), d.warnings.length ? h('p', { class: 'small muted' }, d.warnings.join(' · ')) : null),
        h('label', { class: 'check' }, sel, 'Importer cette activité')));
      if (!d.selected && !it.title) card.appendChild(h('p', { class: 'small muted' }, 'La fiche d’origine est vide : aucun contenu n’est inventé. Fournis une diapositive complétée pour créer une activité.'));
      var grid = h('div', { class: 'grid cols-2 vie-import-fields' });
      grid.appendChild(input('Titre de l’activité', it.title, function (v) { it.title = v; }));
      grid.appendChild(ui.field('Catégorie de diffusion', (function () {
        var choices = [{ id: '', label: 'À choisir' }].concat(p.categories.map(function (cat) { return { id: cat.id, label: cat.name }; }));
        var s = ui.selectEl(choices, it.categoryId);
        s.addEventListener('change', function () { it.categoryId = s.value; });
        return s;
      })()));
      grid.appendChild(input('Début de l’activité', it.dateStart, function (v) { it.dateStart = v; if (v && (!it.dateEnd || it.dateEnd < v)) it.dateEnd = v; }, 'date'));
      grid.appendChild(input('Fin de l’activité', it.dateEnd, function (v) { it.dateEnd = v; }, 'date'));
      grid.appendChild(input('Début inscriptions', it.regStart, function (v) { it.regStart = v; }, 'date'));
      grid.appendChild(input('Fin inscriptions', it.regEnd, function (v) { it.regEnd = v; }, 'date'));
      grid.appendChild(input('Prix extérieur (€)', it.pricing.outside, function (v) { it.pricing.outside = v; }));
      grid.appendChild(input('Participants minimum', it.minPart, function (v) { it.minPart = v; }, 'number'));
      grid.appendChild(input('Participants maximum', it.maxPart, function (v) { it.maxPart = v; }, 'number'));
      card.appendChild(grid);
      card.appendChild(textarea('Description / programme extrait', it.description, function (v) { it.description = v; }, 4));
      card.appendChild(textarea('Tarifs source (tranches ou subvention unique)', d.extractedTariffs, function (v) { d.extractedTariffs = v; }, 3));
      if (f.commission) card.appendChild(h('div', { class: 'alert info small' }, 'Commission source : ', h('b', {}, f.commission), '. Ne sera pas publiée comme rubrique interne.'));
      if (d.images.length) {
        var photoWrap = h('div', {}, h('h4', {}, 'Photos intégrées dans la diapositive (' + d.images.length + ')'));
        d.images.forEach(function (im, i) {
          var box = h('label', { class: 'check' });
          var chk = h('input', { type: 'checkbox', checked: d.imageChoices[i] });
          chk.addEventListener('change', function () { d.imageChoices[i] = chk.checked; });
          box.appendChild(chk); box.appendChild(h('span', {}, 'Image ' + (i + 1)));
          var entry = res.zip.file(im.path);
          if (entry && /^\.(?:png|jpe?g|webp|gif)$/i.test(im.path.slice(im.path.lastIndexOf('.')))) {
            entry.async('blob').then(function (blob) {
              if (!box.isConnected) return;
              var url = URL.createObjectURL(blob);
              var img = h('img', { alt: 'Image PowerPoint ' + (i + 1), style: { width: '130px', maxHeight: '90px', objectFit: 'cover', borderRadius: '6px', marginLeft: '8px' } });
              img.src = url;
              img.addEventListener('load', function () { setTimeout(function () { URL.revokeObjectURL(url); }, 2000); }, { once: true });
              box.appendChild(img);
            }).catch(function () {});
          }
          photoWrap.appendChild(box);
        });
        card.appendChild(photoWrap);
      }
      var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
      file.addEventListener('change', function () { d.extraPhoto = file.files && file.files[0] || null; });
      card.appendChild(ui.field('Ajouter une photo complémentaire (facultatif)', file));
      var existing=p.items.filter(function(it){return it.type==='activity'&&!it.archived && App.canEditItem(it);}).sort(function(a,b){return a.title.localeCompare(b.title,'fr');});
      if(existing.length){
        var updateChoice=ui.selectEl([{id:'',label:'Créer une nouvelle fiche'}].concat(existing.map(function(x){return {id:x.id,label:'Mettre à jour · '+x.title+' · '+(x.commission||C.model.categoryName(p,x)||'')+' · '+(C.dates.fmtShort(x.dateStart,true)||'date à préciser')};})),d.updateId);
        updateChoice.addEventListener('change',function(){d.updateId=updateChoice.value;});
        card.appendChild(ui.field('Créer ou actualiser une activité existante',updateChoice,{help:'La correspondance titre / commission / date est proposée automatiquement si elle est unique. Si la date de l’activité a changé, choisissez explicitement la fiche à actualiser.'}));
      }
      var inMel = h('input', { type: 'checkbox', checked: d.addToMel });
      inMel.addEventListener('change', function () { d.addToMel = inMel.checked; });
      if (App.canCompose()) card.appendChild(h('label', { class: 'check' }, inMel, 'Ajouter au MEL en cours si la période de diffusion le permet'));
      var details = h('details', {}, h('summary', {}, 'Voir toutes les rubriques du PowerPoint, y compris les informations internes'));
      Object.keys(I.LABELS).forEach(function (key) { if (f[key]) details.appendChild(oneRow(I.LABELS[key], f[key])); });
      card.appendChild(details);
      list.appendChild(card);
    });
    holder.appendChild(list);
    var action = h('button', { type: 'button', class: 'btn primary' }, '✓ Importer les fiches sélectionnées');
    action.addEventListener('click', async function () {
      var selected = drafts.filter(function (d) { return d.selected; });
      if (!selected.length) { ui.toast('Sélectionnez une fiche remplie.', 'error'); return; }
      if (selected.some(function (d) { return !d.item.title.trim(); })) { ui.toast('Une fiche sélectionnée n’a pas de titre.', 'error'); return; }
      if(selected.some(function(d){return (d.item.regStart&&d.item.regEnd&&d.item.regStart>d.item.regEnd)||(d.item.dateStart&&d.item.dateEnd&&d.item.dateStart>d.item.dateEnd);})){ui.toast('Corrigez les périodes inversées avant import.','error');return;}
      var ids=selected.map(function(d){return d.updateId;}).filter(Boolean);if(new Set(ids).size!==ids.length){ui.toast('Plusieurs diapositives visent la même fiche : choisissez une seule mise à jour.','error');return;}
      var anyFrozen = selected.some(function (d) { return d.addToMel; }) && App.activeIssue() && C.compose.isFrozen(App.activeIssue());
      if (anyFrozen) { ui.toast('Le MEL en cours est publié : créez d’abord un MEL brouillon pour y ajouter les nouvelles fiches.', 'error', 7500); return; }
      action.disabled = true; action.textContent = 'Import en cours…';
      var done = [], failures = [];
      for (var i = 0; i < selected.length; i++) {
        try { done.push(await importOne(res, selected[i], p)); }
        catch (e) { failures.push('Diapo ' + selected[i].slideNumber + ' : ' + e.message); }
      }
      C.store.saveNow();
      session = null;
      ui.clear(holder);
      holder.appendChild(h('div', { class: 'alert ' + (failures.length ? 'warn' : 'success') },
        done.length + ' fiche(s) créée(s) / mises à jour. Elles restent à valider avant diffusion.', failures.length ? ' Erreurs : ' + failures.join(' ; ') : ''));
      var links = h('div', { class: 'btn-group' });
      done.forEach(function (e) {
        links.appendChild(h('a', { class: 'btn', href: '#/fiche/' + e.item.id }, 'Modifier « ' + e.item.title + ' »'));
        if (e.warnings.length) holder.appendChild(h('p', { class: 'small muted' }, e.item.title + ' : ' + e.warnings.join(' · ')));
      });
      links.appendChild(h('a', { class: 'btn primary', href: '#/planning-activites' }, 'Planifier les activités et générer le MEL'));
      links.appendChild(h('a', { class: 'btn', href: '#/mel' }, 'Vérifier le MEL et exporter'));
      holder.appendChild(links);
      ui.toast('Import terminé. Vérifiez les diapositives et validez les fiches avant publication.', 'ok', 6500);
    });
    holder.appendChild(h('div', { style: { margin: '18px 0' } }, action));
  }
  App.views.vieImport = {
    title: 'Importer la Vie du CSE',
    render: function (el) {
      el.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Importer les activités de la Vie du CSE'),
        h('p', { class: 'lead' }, 'Déposez le PowerPoint de commission (.pptm ou .pptx). L’application lit les champs de la « Fiche d’activité », préremplit vos fiches, puis prépare leur diffusion dans le MEL.'))));
      el.appendChild(h('div', { class: 'alert info' }, 'Le PowerPoint d’origine n’est pas reproduit : il sert à extraire les données. Les quatre autres types de pages de la réunion sont ignorés. Aucune macro n’est exécutée. Les budgets et décisions restent internes.'));
      var choose = h('input', { type: 'file', accept: '.pptm,.pptx,application/vnd.ms-powerpoint.presentation.macroEnabled.12,application/vnd.openxmlformats-officedocument.presentationml.presentation' });
      var upload = h('div', { class: 'card vie-import-upload' }, h('h2', {}, '1. Sélectionner la présentation des commissions'), ui.field('Fichier PowerPoint (.pptm ou .pptx)', choose,
        { help: 'Maximum 35 Mo. Le fichier est analysé dans votre navigateur, sans envoi à un serveur.' }));
      el.appendChild(upload);
      var host = h('div', { class: 'vie-import-results' }); el.appendChild(host);
      if (session && session.result) drawDrafts(host, session.result);
      choose.addEventListener('change', async function () {
        var file = choose.files && choose.files[0]; if (!file) return;
        ui.clear(host); host.appendChild(h('div', { class: 'alert info' }, 'Analyse du PowerPoint en cours…'));
        try {
          var res = await I.inspect(file);
          session = { result: res, drafts: res.slides.map(function (s) { return draftFor(s, App.p(), res.name); }) };
          drawDrafts(host, res);
        } catch (e) {
          session = null;
          ui.clear(host); host.appendChild(h('div', { class: 'alert error' }, 'Impossible de lire le PowerPoint : ' + e.message));
        }
      });
    }
  };
})(window);
