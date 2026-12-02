/* Accueil des commissions, consultation des MEL et remise à zéro. */
(function (root) {
  'use strict';
  var C = root.CSE, App = C.app, ui = C.ui, h = ui.h;

  App.views.shared = {
    title: 'Espace partagé',
    render: function (el) {
      if (App.access().configured && !App.access().role) { el.appendChild(App.cloud.gate()); return; }
      el.appendChild(h('div', { class: 'page-head' }, h('h1', {}, 'Espace partagé'), h('a', {class:'btn',href:'guide.html'+(C.store.isVolatile() ? '?demo=1' : '')+'#supabase'}, 'Guide du partage et de Supabase')));
      if (C.store.isVolatile()) {
        el.appendChild(h('p', { class: 'card' }, 'La démonstration utilise des données fictives. Ouvrez l’application normale pour vous connecter.'));
        return;
      }
      el.appendChild(h('section', { class: 'card shared-panel' }, App.cloud.settingsPanel()));
      if (App.access().configured) el.appendChild(App.resetPanel());
    }
  };
  App.views.memberHome = {
    title: 'Accueil',
    render: function (el) {
      var a = App.access();
      el.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Votre espace CSE'),
        h('p', { class: 'lead' }, a.commissions && a.commissions.length ? 'Vos commissions · ' + a.commissions.join(', ') : 'Consultez les fiches et les MEL de toutes les commissions.'))));
      el.appendChild(App.fridayPanel());
      var links = [
        ['#/bibliotheque', 'Bibliothèque', App.canCreate() ? 'Rédiger vos fiches et consulter les autres commissions.' : 'Consulter les fiches des commissions.'],
        ['#/mels', 'Mes MEL', 'Lire les numéros et leurs diapositives.'],
        ['#/espace-partage', 'Espace partagé', 'Récupérer les dernières fiches et envoyer votre travail.']
      ];
      el.appendChild(h('div', { class: 'grid cols-3' }, links.map(function (l) {
        return h('a', { class: 'card workspace-link', href: l[0] }, h('h2', {}, l[1]), h('span', {}, l[2]));
      })));
    }
  };
  App.readItem = function (el, it) {
    var review = App.access().role === 'reviewer' && it.cloud && it.cloud.id;
    el.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('a', { href: '#/bibliotheque' }, '← Bibliothèque'),
      h('h1', {}, it.title || 'Fiche'), App.cloud.itemBadge(it), h('p', { class: 'lead' }, [it.commission, 'Lecture seule'].filter(Boolean).join(' · ')))));
    App.sourceConflicts(el, it);
    App.itemWorkflow(el,it);
    if (review) {
      var select = ui.selectEl([{ id: 'draft', label: 'Brouillon' }, { id: 'review', label: 'À relire' }, { id: 'approved', label: 'Validée pour diffusion' }], it.editorialStatus);
      select.addEventListener('change', function () { it.editorialStatus = select.value; App.save('items'); });
      el.appendChild(ui.field('Validation éditoriale', select, { help: 'Votre décision sera partagée à la prochaine synchronisation.' }));
    }
    C.templates.renderItem(it, App.p(), { refDate: App.refDate(), issue: App.activeIssue() }).forEach(function (slide) {
      el.appendChild(ui.slideFrame(slide, { lazy: true }).frame);
    });
  };
  App.views.readIssues = {
    title: 'Consulter les MEL',
    render: function (el, args) {
      var issues = App.p().issues.slice().sort(function (a, b) { return b.refDate.localeCompare(a.refDate); });
      var issue = issues.find(function (is) { return is.id === args[0]; });
      if (!issue && location.hash.split('?')[0] === '#/mel') issue = issues[0];
      el.appendChild(h('div', { class: 'page-head' }, h('div', {}, issue && h('a', { href: '#/mels' }, '← Mes MEL'),
        h('h1', {}, issue ? 'MEL · semaine ' + issue.week + ' · ' + issue.year : 'Mes MEL'),
        h('p', { class: 'lead' }, issue ? 'Diffusion le ' + C.dates.fmtDay(issue.refDate) + ' · lecture seule' : 'Choisissez un numéro pour lire ses diapositives.'))));
      if (issue) {
        el.appendChild(App.workflowLink(issue));
        // Recalculer l'aperçu avec la bibliothèque reçue, sans modifier le document partagé.
        if (!C.compose.isFrozen(issue) && issue.status !== 'archived') {
          issue = C.model.normalizeIssue(JSON.parse(JSON.stringify(issue)));
          C.compose.prepareDraft(App.p(), issue);
          if (issue.scheduleEnabled) issue.pages = C.compose.refreshScheduled(App.p(), issue);
        }
        var entries = App.issueEntries(issue);
        var slides = entries.map(function (entry) { return entry.slide; });
        if (slides.length) el.appendChild(h('button', { type: 'button', class: 'btn', onclick: function () { App.fullscreen(slides); } }, 'Voir en plein écran'));
        else el.appendChild(h('p', {}, 'Ce numéro ne contient aucune diapositive.'));
        entries.forEach(function (entry) {
          var source = App.item(entry.page.itemId);
          var caption = source && App.canEditItem(source) ? h('a', { class: 'btn small', href: '#/fiche/' + source.id }, 'Modifier la fiche de ' + (source.commission || 'la commission')) : null;
          el.appendChild(h('figure', { class: 'read-slide' }, ui.slideFrame(entry.slide, { lazy: true }).frame, caption && h('figcaption', {}, caption)));
        });
        return;
      }
      if (!issues.length) el.appendChild(h('p', { class: 'card' }, 'Aucun MEL disponible. Synchronisez l’espace partagé pour recevoir les numéros.'));
      el.appendChild(h('div', { class: 'grid cols-3' }, issues.map(function (is) {
        return h('a', { href: '#/mel/' + is.id, class: 'card workspace-link' }, h('h2', {}, 'Semaine ' + is.week + ' · ' + is.year), 'Diffusion le ' + C.dates.fmtDay(is.refDate));
      })));
    }
  };

  App.resetPanel = function () {
    var a = App.access();
    function reset(shared) {
      var title = shared ? 'Effacer les données pour tous les membres' : 'Repartir de zéro sur cet appareil';
      var confirmation = h('input', { type: 'text', autocomplete: 'off' });
      var error = h('p', { class: 'field-msg warn', role: 'alert' });
      var message = shared ? 'Les fiches, MEL, réglages, discussions, historiques, confirmations et envois consignés seront effacés pour toute l’équipe. Les comptes et leurs droits seront conservés. Cet appareil sera vidé. Les autres postes devront effacer leur copie avant leur prochaine synchronisation.' :
        'Les fiches, MEL, réglages, photos, archives, anciennes données et sauvegardes internes de ce navigateur seront effacés. Les fichiers téléchargés et l’espace partagé sont conservés.';
      ui.dialog({ title: title, body: h('div', {}, h('p', {}, message),
        (!a.configured || a.connected) && h('button', { class: 'btn', type: 'button', onclick: function () { App.downloadBackup(); } }, 'Télécharger une sauvegarde de cet appareil'),
        ui.field('Saisissez EFFACER pour confirmer', confirmation), error),
        buttons: [{ label: 'Annuler', value: false }, { label: 'Effacer définitivement', kind: 'danger', value: true, validate: function () {
          error.textContent = confirmation.value === 'EFFACER' ? '' : 'Recopiez le mot EFFACER.';
          return !error.textContent;
        } }]
      }).then(async function (ok) {
        if (!ok) return;
        await App.cloud.resetData(shared);
        App.go('#/tableau-de-bord');
        ui.toast(shared ? 'L’espace partagé et cet appareil ont été vidés.' : 'Cet appareil est prêt pour un nouveau départ.', 'ok');
      }).catch(function (e) { ui.toast(e.message, 'error'); });
    }
    return h('section', { class: 'card reset-panel' }, h('h2', {}, 'Repartir de zéro'),
      h('p', { class: 'small muted' }, 'Effacez la bibliothèque, les MEL, les photos et les sauvegardes internes. Cette opération est définitive.'),
      h('div', { class: 'btn-group' }, h('button', { class: 'btn danger', type: 'button', 'data-sync-action': !C.store.isVolatile(), disabled: C.store.isVolatile() || a.busy, onclick: function () { reset(false); } }, 'Effacer cet appareil'),
        a.role === 'admin' && h('button', { class: 'btn danger', type: 'button', 'data-sync-action': '', disabled: a.busy, onclick: function () { reset(true); } }, 'Effacer aussi l’espace partagé')));
  };
})(window);
