/* CSE Studio V9.2 · Espace partagé Supabase (facultatif). Sans configuration, l'application reste 100 % locale.
 * Seules des valeurs PUBLIQUES sont utilisées ici (URL du projet, clé publishable/anon). Jamais de clé service_role. */
(function (root) {
  'use strict';
  var C = root.CSE, ui = C.ui, h = ui.h, App = C.app = C.app || {};
  var CONFIG_KEY = 'cse-studio-massy:v9:cloud-config', SESSION_KEY = 'cse-studio-massy:v9:cloud-session';
  var config = null, session = null, user = null, role = null, lastReport = null, busy = false, notice = '';
  var commissions = [], generation = 0;
  var ROLE_LABEL = { editor: 'Rédacteur', reviewer: 'Relecteur', admin: 'Administrateur' };

  function readJSON(store, k) { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } }
  function validOrigin(u) { try { var x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.origin : ''; } catch (e) { return ''; } }
  function loadConfig() {
    var c = root.CSE_CLOUD_CONFIG || readJSON(localStorage, CONFIG_KEY);
    config = c && validOrigin(c.url) && c.key ? { url: validOrigin(c.url), key: String(c.key) } : null;
    session = readJSON(sessionStorage, SESSION_KEY);
  }
  function headers(auth) { var hd = { apikey: config.key, 'Content-Type': 'application/json' }; if (auth !== false && session && session.access_token) hd.Authorization = 'Bearer ' + session.access_token; return hd; }
  function parse(res) {
    return res.text().then(function (t) {
      var body = t; try { body = t ? JSON.parse(t) : null; } catch (e) { /* texte brut */ }
      if (!res.ok) throw Error(body && typeof body === 'object' ? (body.message || body.error_description || body.error || body.hint || 'Erreur ' + res.status) : 'Erreur HTTP ' + res.status);
      return body;
    });
  }
  function setSession(s) {
    session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (Number(s.expires_in) || 3600) };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  function refresh() {
    if (!session || !session.refresh_token) return Promise.reject(Error('Session expirée : reconnectez-vous.'));
    return fetch(config.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: headers(false), body: JSON.stringify({ refresh_token: session.refresh_token }) }).then(parse).then(setSession);
  }
  function api(path, opts) {
    opts = opts || {};
    if (!config) return Promise.reject(Error('Espace partagé non configuré.'));
    if (!session) return Promise.reject(Error('Connexion requise.'));
    var pre = (session.expires_at || 0) < Math.floor(Date.now() / 1000) + 60 ? refresh() : Promise.resolve();
    return pre.then(function () { return fetch(config.url + path, { method: opts.method || 'GET', headers: Object.assign(headers(), { 'x-client-info': 'cse-studio/13 generation/' + generation }, opts.headers || {}), body: opts.body }); }).then(parse);
  }
  /** Lien magique reçu : #access_token=…&refresh_token=… (à traiter avant la navigation). */
  function consumeHash() {
    loadConfig();
    var hs = location.hash.replace(/^#/, '');
    if (!/access_token=|error_description=/.test(hs)) return false;
    var p = new URLSearchParams(hs);
    if (p.get('access_token') && p.get('refresh_token')) { setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in') }); notice = 'Lien de connexion reçu : vérification des droits…'; }
    if (p.get('error_description')) notice = 'Authentification : ' + p.get('error_description');
    history.replaceState(null, '', location.pathname + location.search + '#/espace-partage');
    return true;
  }
  function rpc(name, args) {
    return api('/rest/v1/rpc/' + name, { method: 'POST', body: JSON.stringify(args || {}) });
  }
  function whoami() {
    if (!config || !session) return Promise.resolve(null);
    return api('/auth/v1/user').then(function (u) {
      user = u;
      return rpc('cse_claim_access').then(function () { return api('/rest/v1/cse_members?select=role,commissions&user_id=eq.' + encodeURIComponent(u.id)); });
    }).then(function (rows) {
      role = Array.isArray(rows) && rows[0] ? rows[0].role : null;
      commissions = role ? rows[0].commissions : [];
      if (!role) notice = 'Adresse vérifiée. Demandez à l’administrateur de vous accorder un accès.';
      return role;
    }).catch(function (e) { notice = 'Connexion impossible : ' + e.message; signOut(true); });
  }
  function signIn(email) {
    var redirect = location.origin + location.pathname;
    return fetch(config.url + '/auth/v1/otp?redirect_to=' + encodeURIComponent(redirect), { method: 'POST', headers: headers(false), body: JSON.stringify({ email: email, create_user: true }) }).then(parse);
  }
  function signOut(silent) { session = null; user = null; role = null; commissions = []; lastReport = null; sessionStorage.removeItem(SESSION_KEY); if (!silent) notice = 'Déconnecté. Les données locales restent disponibles.'; }

  function embed(ref) { return C.images.url(ref); }
  function intern(dataUrl) { return C.images.put(dataUrl); }
  /** Synchronisation complète : fiches puis documents (paramètres, catégories, MEL). */
  function syncNow() {
    if (busy) return Promise.resolve(lastReport);
    if (!role) return Promise.reject(Error('Connectez-vous avec un compte autorisé.'));
    busy = true;
    var p = App.p();
    C.store.snapshot('Avant synchronisation avec l’espace partagé');
    var rep = {};
    return whoami().then(function () {
      if (!role) throw Error(notice || 'Accès révoqué.');
      return rpc('cse_workspace_generation');
    }).then(function (epoch) {
      if (!Number.isInteger(epoch)) throw Error('Espace partagé indisponible.');
      var known = p.cloud && p.cloud.generation || 0;
      if (epoch !== known && (p.items.length || p.issues.length || (p.trash || []).length || p.cloud && p.cloud.lastSync ||
          JSON.stringify(p.settings) !== JSON.stringify(C.model.blankProject().settings) || JSON.stringify(p.categories) !== JSON.stringify(C.model.defaultCategories()))) {
        throw Error('L’espace partagé a été remis à zéro. Sauvegardez vos données locales si nécessaire, puis effacez cet appareil avant la synchronisation.');
      }
      generation = epoch;
      p.cloud = p.cloud || {}; p.cloud.generation = epoch;
      return C.cloudSync.syncItems(p, api, { role: role, commissions: commissions, embed: embed, intern: intern });
    }).then(function (r1) {
      rep.items = r1;
      return C.cloudSync.syncDocs(p, api, { role: role, commissions: commissions, exportDesignMedia:C.images.exportMap, importDesignMedia:C.images.importMap });
    }).then(function (r2) {
      rep.docs = r2;
      p.cloud = p.cloud || {}; p.cloud.lastSync = new Date().toISOString();
      lastReport = rep;
      busy = false;
      C.store.set(p, 'replace');
      var conflicts = rep.items.conflicts.length + rep.docs.conflicts.length;
      var errors = rep.items.errors.length + rep.docs.errors.length;
      ui.toast('Synchronisation · ' + (rep.items.pulled + rep.docs.pulled) + ' reçu(s), ' + (rep.items.pushed + rep.items.created + rep.docs.pushed) + ' envoyé(s)' + (conflicts ? ', ' + conflicts + ' conflit(s)' : '') + (errors ? ', ' + errors + ' erreur(s). Consultez le bilan' : '') + '.', conflicts || errors ? 'error' : 'ok', 7000);
      return rep;
    }).finally(function () { if (busy) { busy = false; App.refresh(); } });
  }

  function roleLabel(r, scopes) {
    if (r !== 'editor') return ROLE_LABEL[r] || 'Sans accès';
    if (scopes === null) return 'Coordination';
    return scopes && scopes.length ? 'Rédaction · ' + scopes.join(', ') : 'Lecture seule';
  }
  function accountsPanel() {
    var panel = h('section', { class: 'accounts-panel' }, h('h3', {}, 'Comptes et commissions'));
    var list = h('div', { class: 'account-list', 'aria-live': 'polite' }, 'Chargement des comptes…');
    function failure(e) { ui.toast(e.message, 'error'); }
    function form(account) {
      var email = h('input', { type: 'email', required: true, value: account && account.email, disabled: !!account });
      var mode = account && account.role === 'editor' ? (account.commissions === null ? 'coordination' : account.commissions.length ? 'editor' : 'reader') : account && account.role;
      var select = ui.selectEl([
        { id: 'editor', label: 'Rédaction par commission' }, { id: 'reader', label: 'Lecture seule' },
        { id: 'reviewer', label: 'Relecture et validation' }, { id: 'coordination', label: 'Coordination de toutes les commissions et des MEL' },
        { id: 'admin', label: 'Administration' }
      ], mode || 'editor');
      var names = h('textarea', { rows: 3, placeholder: 'Voyages\nSports' });
      names.value = (account && account.commissions || []).join('\n');
      var choices = Array.from(new Set(App.p().items.map(function (it) { return it.commission; }).filter(Boolean))).sort();
      var field = ui.field('Commissions autorisées', names, { help: 'Un nom par ligne. Reprenez le nom indiqué dans la fiche.' });
      choices.forEach(function (name) {
        field.appendChild(h('button', { type: 'button', class: 'btn small', onclick: function () {
          var selected = names.value.split('\n').map(function (v) { return v.trim(); }).filter(Boolean);
          if (selected.indexOf(name) < 0) names.value = selected.concat(name).join('\n');
        } }, name));
      });
      function visibility() { field.hidden = select.value !== 'editor'; }
      select.addEventListener('change', visibility); visibility();
      var error = h('p', { class: 'field-msg warn', role: 'alert' });
      function scopes() { return names.value.split('\n').map(function (v) { return v.trim(); }).filter(Boolean); }
      ui.dialog({ title: account ? 'Modifier les droits' : 'Autoriser un compte',
        body: h('div', {}, ui.field('Adresse e-mail', email), ui.field('Accès', select), field, error),
        buttons: [{ label: 'Annuler', value: false }, { label: 'Enregistrer', value: true, kind: 'primary', validate: function () {
          error.textContent = !email.checkValidity() ? 'Saisissez une adresse e-mail valide.' :
            select.value === 'editor' && !scopes().length ? 'Ajoutez au moins une commission.' : '';
          return !error.textContent;
        } }]
      }).then(function (ok) {
        if (!ok) return;
        var m = select.value;
        return rpc('cse_set_access', { address: email.value.trim(), member_role: ['reader','coordination'].includes(m) ? 'editor' : m,
          scopes: m === 'editor' ? scopes() : m === 'reader' ? [] : null }).then(refreshList);
      }).catch(failure);
    }
    function refreshList() {
      return rpc('cse_list_accounts').then(function (accounts) {
        ui.clear(list);
        accounts.forEach(function (account) {
          var own = account.email === (user.email || '').toLowerCase();
          list.appendChild(h('div', { class: 'account-row' }, h('div', { class: 'grow' }, h('b', {}, account.email),
            h('div', { class: 'small muted' }, roleLabel(account.role, account.commissions) + (account.pending ? ' · première connexion attendue' : ''))),
            own ? 'Votre compte' : h('div', { class: 'btn-group' },
              h('button', { type: 'button', class: 'btn small', onclick: function () { form(account); } }, 'Modifier'),
              h('button', { type: 'button', class: 'btn small danger', onclick: function () {
                ui.confirm('Retirer cet accès ?', account.email + ' perdra l’accès à l’espace partagé.', 'Retirer', true).then(function (ok) {
                  if (ok) return rpc('cse_set_access', { address: account.email, member_role: null, scopes: null }).then(refreshList);
                }).catch(failure);
              } }, 'Retirer'))));
        });
      }, function (e) { list.textContent = 'Liste indisponible. ' + e.message; });
    }
    panel.appendChild(h('p', { class: 'small muted' }, 'Autorisez une adresse, puis demandez au bénévole d’ouvrir l’espace partagé et de demander son lien de connexion.'));
    panel.appendChild(h('button', { class: 'btn primary', type: 'button', onclick: function () { form(null); } }, 'Autoriser un compte'));
    panel.appendChild(list); refreshList();
    return panel;
  }
  function canShareIssue(r) { return C.cloudSync && C.cloudSync.canWriteIssue(r, commissions); }
  function settingsPanel() {
    loadConfig();
    var box = h('div');
    function draw() {
      ui.clear(box);
      box.appendChild(h('p', { class: 'small muted' }, 'Les fiches, les photos, les réglages et les MEL sont enregistrés sur cet appareil. Pour travailler à plusieurs, connectez-vous par e-mail, puis cliquez sur « Synchroniser » avant de commencer et après vos modifications.'));
      box.appendChild(h('p', { class: 'small muted' }, 'Chaque membre peut lire les diapositives de toutes les commissions. Le rédacteur modifie les fiches qui lui sont attribuées. La coordination assemble le MEL, le relecteur valide les fiches et l’administrateur gère les accès. En cas de modifications simultanées, consultez le bilan de synchronisation pour retrouver votre copie locale.'));
      if (notice) box.appendChild(h('div', { class: 'alert info small' }, notice));
      var url = h('input', { type: 'url', value: config ? config.url : '', placeholder: 'https://votre-projet.supabase.co' });
      var key = h('input', { value: config ? config.key : '', placeholder: 'sb_publishable_… ou clé anon publique' });
      var save = h('button', { class: 'btn', type: 'button', onclick: async function () {
        var o = validOrigin(url.value.trim()), k = key.value.trim();
        if (!o || !k) return ui.toast('URL HTTPS et clé publique requises.', 'error');
        var publicKey = /^sb_publishable_[a-zA-Z0-9_-]+$/.test(k);
        if (!publicKey) {
          try { publicKey = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'; } catch (e) { /* format inconnu */ }
        }
        if (!publicKey) return ui.toast('Utilisez la clé publique publishable ou anon du projet.', 'error');
        save.disabled = true;
        try {
          await fetch(o + '/auth/v1/settings', { headers: { apikey: k } }).then(parse);
          localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: o, key: k }));
          loadConfig(); signOut(true); notice = 'Configuration enregistrée sur cet appareil.'; App.refresh();
        } catch (e) { ui.toast('Configuration à vérifier. ' + e.message, 'error'); }
        finally { save.disabled = false; }
      } }, 'Enregistrer la configuration');
      if (!root.CSE_CLOUD_CONFIG && (!config || role === 'admin')) box.appendChild(h('details', { open: !config }, h('summary', {}, 'Configuration (administrateur)'),
        h('div', { style: { marginTop: '10px' } }, ui.field('URL du projet Supabase', url), ui.field('Clé publique (publishable / anon)', key, { help: 'Clé publique uniquement. Appliquer d’abord schema.sql, v9_migration.sql puis v13_migration.sql (voir README).' }), save,
          config ? h('button', { class: 'btn ghost', type: 'button', onclick: function () { localStorage.removeItem(CONFIG_KEY); signOut(true); loadConfig(); notice = 'Configuration supprimée.'; App.refresh(); } }, 'Retirer') : null)));
      if (!config) { renderRecovery(); return; }
      if (!session) {
        var email = h('input', { type: 'email', placeholder: 'prenom.nom@…', autocomplete: 'email' });
        box.appendChild(h('div', { class: 'row', style: { marginTop: '12px' } }, h('div', { style: { flex: 1, minWidth: '220px' } }, ui.field('Adresse e-mail d’un bénévole autorisé', email)),
          h('button', { class: 'btn primary', type: 'button', onclick: function (e) {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return ui.toast('Adresse e-mail invalide.', 'error');
            e.currentTarget.disabled = true;
            signIn(email.value.trim()).then(function () { notice = 'Lien de connexion envoyé : ouvrez l’e-mail sur cet appareil.'; draw(); }, function (err) { ui.toast('Envoi impossible : ' + err.message, 'error'); draw(); });
          } }, '✉ Recevoir un lien de connexion')));
        return;
      }
      box.appendChild(h('div', { class: 'row', style: { marginTop: '12px' } },
        h('span', { class: 'chip ' + (role ? 'ok' : 'warn') }, user ? (user.email || 'Connecté') + (role ? ' · ' + roleLabel(role, commissions) : ' · sans accès') : 'Vérification…'),
        role ? h('button', { class: 'btn primary', type: 'button', disabled: busy, onclick: function (e) { var b = e.currentTarget; b.disabled = true; b.textContent = 'Synchronisation…'; syncNow().catch(function (err) { ui.toast(err.message, 'error'); }); } }, '☁ Synchroniser maintenant') : null,
        h('button', { class: 'btn ghost', type: 'button', disabled: busy, onclick: function () { signOut(); App.refresh(); } }, 'Se déconnecter')));
      if (role === 'admin') box.appendChild(accountsPanel());
      var p = App.p();
      if (p.cloud && p.cloud.lastSync) box.appendChild(h('p', { class: 'small muted' }, 'Dernière synchronisation : ' + new Date(p.cloud.lastSync).toLocaleString('fr-FR')));
      if (lastReport) {
        var r = lastReport;
        box.appendChild(h('ul', { class: 'issues' },
          h('li', { class: 'ok' }, h('span', { class: 'ic' }, '✓'), h('span', {}, 'Fiches : ' + r.items.pulled + ' reçue(s), ' + (r.items.pushed + r.items.created) + ' envoyée(s)' + (r.items.orphaned ? ', ' + r.items.orphaned + ' supprimée(s) en ligne (conservées ici)' : '') + '. Documents : ' + r.docs.pulled + ' reçu(s), ' + r.docs.pushed + ' envoyé(s).')),
          r.items.conflicts.map(function (c) { return h('li', { class: 'warn' }, h('span', { class: 'ic' }, '!'), h('span', {}, 'Fiche « ' + c + ' » en conflit : retrouvez sa version locale dans la Bibliothèque, sous « (version locale en conflit) ».')); }),
          r.docs.conflicts.map(function (c) { return h('li', { class: 'warn' }, h('span', { class: 'ic' }, '!'), h('span', {}, 'Document « ' + c + ' » en conflit : consultez les copies locales ci-dessous. Si le serveur a refusé l’envoi, les changements restent locaux jusqu’à la prochaine synchronisation.')); }),
          r.items.errors.concat(r.docs.errors).map(function (c) { return h('li', { class: 'block' }, h('span', { class: 'ic' }, '✕'), h('span', {}, c)); })));
      }
      if (role) renderRecovery();
    }
    function renderRecovery() {
      var p = App.p();
      // Les versions de récupération ne doivent jamais être envoyées en arrière-plan.
      // L'utilisateur peut les consulter et décider explicitement de leur publication.
      var localCopies = (p.issues || []).filter(function (is) { return is.cloudConflict && is.cloudConflict.localOnly; });
      if (localCopies.length) {
        var recover = h('div', { class: 'card', style: { marginTop: '12px', padding: '12px' } },
          h('h3', {}, 'MEL locaux récupérés après conflit'),
          h('p', { class: 'small muted' }, 'Ces copies sont conservées sur cet appareil et incluses dans les sauvegardes JSON. Elles ne sont pas envoyées à Supabase tant que vous ne choisissez pas de les partager.'));
        localCopies.forEach(function (is) {
          recover.appendChild(h('div', { class: 'row', style: { marginBottom: '8px' } },
            h('a', { href: '#/mel/' + encodeURIComponent(is.id), class: 'btn small' }, 'Ouvrir : ' + (is.title || 'MEL')), 
            canShareIssue(role) ? h('button', { class: 'btn small', type: 'button', onclick: function () {
              ui.confirm('Partager cette copie comme un nouveau MEL ?', 'Le MEL original en ligne ne sera pas remplacé. Cette copie sera envoyée comme un document distinct lors de la prochaine synchronisation.', 'Autoriser le partage').then(function (ok) {
                if (!ok) return;
                delete is.cloudConflict;
                C.store.set(p, 'replace');
                notice = 'Copie prête pour la prochaine synchronisation. Elle sera publiée comme un nouveau MEL.';
                draw();
              });
            } }, 'Autoriser le partage') : null));
        });
        box.appendChild(recover);
      }
      var settingsBackups = p.cloud && p.cloud.settingsBackups || [];
      if (settingsBackups.length && (!config || role === 'admin')) {
        var settingsRecover = h('div', { class: 'card', style: { marginTop: '12px', padding: '12px' } },
          h('h3', {}, 'Paramètres locaux récupérés après conflit'),
          h('p', { class: 'small muted' }, 'La version distante reste active. Choisissez une sauvegarde pour rétablir localement les anciens paramètres et catégories. Une synchronisation administrateur pourra ensuite les envoyer.'));
        settingsBackups.forEach(function (entry) {
          settingsRecover.appendChild(h('div', { class: 'row', style: { marginBottom: '8px' } },
            h('span', { class: 'small' }, 'Copie du ' + new Date(entry.savedAt).toLocaleString('fr-FR')),
            h('button', { class: 'btn small', type: 'button', onclick: function () {
              ui.confirm('Restaurer les paramètres locaux ?', 'Les paramètres et catégories actuels de cet appareil seront remplacés par cette copie. Un instantané de sécurité sera créé avant la restauration.', 'Restaurer').then(function (ok) {
                if (!ok) return;
                C.store.snapshot('Avant restauration des paramètres locaux après conflit');
                p.settings = C.model.normalizeSettings(entry.settings);
                p.categories = C.model.normalizeCategories(entry.categories);
                C.store.set(p, 'replace');
                notice = 'Paramètres restaurés sur cet appareil. Aucune donnée n’a été publiée automatiquement.';
                draw();
              });
            } }, 'Restaurer ici')));
        });
        box.appendChild(settingsRecover);
      }
    }
    draw();
    return box;
  }
  App.cloud = {
    consumeHash: consumeHash,
    init: function () { loadConfig(); return config && session ? whoami() : Promise.resolve(); },
    resetData: async function (shared) {
      if (busy || (shared && role !== 'admin')) throw Error('Remise à zéro indisponible.');
      busy = true;
      try {
        var epoch = shared ? await rpc('cse_reset_workspace') : undefined;
        await C.store.reset(epoch);
        lastReport = null;
      } finally { busy = false; }
    },

    settingsPanel: settingsPanel,
    sync: syncNow,
    state: function () { return { configured: !!config, connected: !!role, role: role, commissions: commissions, busy: busy }; }
  };
})(window);
