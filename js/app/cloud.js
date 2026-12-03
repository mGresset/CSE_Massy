/* CSE Studio V9.2 · Espace partagé Supabase (facultatif). Sans configuration, l'application reste 100 % locale.
 * Seules des valeurs PUBLIQUES sont utilisées ici (URL du projet, clé publishable/anon). Jamais de clé service_role. */
(function (root) {
  'use strict';
  var C = root.CSE, ui = C.ui, h = ui.h, App = C.app = C.app || {};
  var CONFIG_KEY = 'cse-studio-massy:v9:cloud-config', SESSION_KEY = 'cse-studio-massy:v9:cloud-session';
  var config = null, session = null, user = null, role = null, lastReport = null, busy = false, notice = '';
  var commissions = [], generation = 0;
  var authStage='', activation=null, identity='', opened=false, leaving=false;
  var OWNER='cse-studio-massy:legacy-owner', END='cse-studio-massy:logout', LOCAL='cse-studio-massy:local-mode';
  var EXIT_NOTICE='cse-studio-massy:exit-notice';
  var PENDING_KEY='cse-studio-massy:choose-password';
  var POLL_MS = 60000, EDIT_MS = 3000;
  var AUTO_KEY = 'cse-studio-massy:v13:auto-sync', enabled = true;
  var timer = 0, flight = null, dirty = true, deferred = false, redraw = false, resetRequired = false;
  var lastInput = 0, lastCheck = '', failure = '', failures = 0, retryAt = 0, listening = false;
  var ROLE_LABEL = { editor: 'Rédacteur', reviewer: 'Relecteur', admin: 'Administrateur' };

  function readJSON(store, k) { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } }
  function validOrigin(u) { try { var x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.origin : ''; } catch (e) { return ''; } }
  function loadConfig() {
    enabled = localStorage.getItem(AUTO_KEY) !== 'off';
    var c = root.CSE_CLOUD_CONFIG || readJSON(localStorage, CONFIG_KEY);
    config = c && validOrigin(c.url) && c.key ? { url: validOrigin(c.url), key: String(c.key) } : null;
    session = readJSON(sessionStorage, SESSION_KEY);
    if (session && (!config || session.origin && session.origin!==config.url)) session=null;
  }
  function headers(auth) { var hd = { apikey: config.key, 'Content-Type': 'application/json' }; if (auth !== false && session && session.access_token) hd.Authorization = 'Bearer ' + session.access_token; return hd; }
  function parse(res) {
    return res.text().then(function (t) {
      var body = t; try { body = t ? JSON.parse(t) : null; } catch (e) { /* texte brut */ }
      if (!res.ok) {
        var err = Error(body && typeof body === 'object' ? (body.message || body.error_description || body.error || body.hint || 'Erreur ' + res.status) : 'Erreur HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return body;
    });
  }
  function setSession(s) {
    session = { origin: config.url, access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (Number(s.expires_in) || 3600) };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  var refreshing=null;
  function refresh() {
    if (refreshing) return refreshing;
    if (!session || !session.refresh_token) return Promise.reject(Error('Session expirée : reconnectez-vous.'));
    var previous=session;
    refreshing=fetch(config.url+'/auth/v1/token?grant_type=refresh_token',{
      method:'POST',signal:AbortSignal.timeout(30000),headers:headers(false),
      body:JSON.stringify({refresh_token:previous.refresh_token})
    }).then(parse).then(function(next){
      if (!session || session.refresh_token!==previous.refresh_token) throw Error('La session a changé.');
      setSession(next);
    },function(e){if(e.status===400)e.status=401;throw e;}).finally(function(){refreshing=null;});
    return refreshing;
  }
  function api(path, opts) {
    opts = opts || {};
    if (!config) return Promise.reject(Error('Espace partagé non configuré.'));
    if (!session) return Promise.reject(Error('Connexion requise.'));
    var pre = (session.expires_at || 0) < Math.floor(Date.now() / 1000) + 60 ? refresh() : Promise.resolve();
    return pre.then(function () { return fetch(config.url + path, { method: opts.method || 'GET', signal: AbortSignal.timeout(30000), headers: Object.assign(headers(), { 'x-client-info': 'cse-studio/13 generation/' + generation }, opts.headers || {}), body: opts.body }); }).then(parse);
  }
  function consumeHash() {
    loadConfig();
    var params=new URLSearchParams(location.hash.slice(1));
    if (!params.has('activation') && !params.has('access_token') && !params.has('error_description')) return false;
    if (config && params.get('activation') && ['invite','recovery'].includes(params.get('type'))) {
      activation={token_hash:params.get('activation'),type:params.get('type')}; authStage='activate';
    } else notice='Ce lien est ancien ou a expiré. Contactez l’administrateur pour obtenir un nouveau lien.';
    history.replaceState(null,'',location.pathname+location.search+'#/espace-partage'); return true;
  }
  function publicPost(path,body) {
    return fetch(config.url+path,{method:'POST',headers:headers(false),signal:AbortSignal.timeout(20000),body:JSON.stringify(body)}).then(parse);
  }
  function sessionAal() {
    try { return JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).aal; } catch { return ''; }
  }
  function unconfigured() {
    return !config && (!!root.CSE_CLOUD_CONFIG || !!localStorage.getItem(OWNER) ||
      !(localStorage.getItem(LOCAL) || localStorage.getItem(C.store.KEY)));
  }
  function bootAgain() { history.replaceState(null,'',location.pathname+location.search+'#/tableau-de-bord'); location.reload(); }
  function requirePassword(enabled) {
    if (enabled) sessionStorage.setItem(PENDING_KEY,config.url);
    else sessionStorage.removeItem(PENDING_KEY);
  }
  async function login(email,password) {
    var data=await publicPost('/auth/v1/token?grant_type=password',{email:email,password:password});
    setSession(data); requirePassword(false); bootAgain();
  }
  async function activate() {
    var data=await publicPost('/auth/v1/verify',activation);
    setSession(data); requirePassword(true); activation=null; bootAgain();
  }
  async function choosePassword(password) {
    await api('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:password})});
    requirePassword(false); bootAgain();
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
      var member=Array.isArray(rows) && rows[0], pendingPassword=sessionStorage.getItem(PENDING_KEY)===config.url;
      var factors=(user.factors || []).filter(function (f) { return f.factor_type==='totp' && f.status==='verified'; });
      role=null; commissions=[]; authStage='';
      if (member && sessionAal()!=='aal2' && (member.role==='admin' || factors.length) && (!pendingPassword || factors.length)) authStage='mfa';
      else if (pendingPassword) authStage='choose';
      else if (member) { role=member.role; commissions=member.commissions; }
      else notice='Votre compte n’a pas accès à cet espace. Contactez un administrateur.';
      return role;
    });
  }
  function signOut(silent) {
    clearTimeout(timer);
    requirePassword(false); activation=null; authStage='';
    session = null; user = null; role = null; commissions = []; lastReport = null;
    dirty = true; resetRequired = deferred = redraw = false; lastCheck = failure = ''; failures = retryAt = 0;
    sessionStorage.removeItem(SESSION_KEY);
    if (!silent) notice='Vous êtes déconnecté.';
  }

  async function logout() {
    if (leaving) return;
    leaving=true;
    try {
      if (flight) await flight.catch(function () {});
      if (opened) {
        try {
          if (!role) throw Error('Session terminée.');
          var report=await syncNow();
          if (!report || report.items.errors.length || report.docs.errors.length || report.items.conflicts.length ||
            report.docs.conflicts.length || hasLocalWork()) throw Error('Des données restent sur cet appareil.');
        } catch (e) {
          var ok=await ui.dialog({title:'Travail local à conserver',body:h('div',{},
            h('p',{},'La copie locale va être effacée. Vous pouvez la sauvegarder avant de quitter.'),
            h('button',{class:'btn',type:'button',onclick:function(){App.downloadBackup();}},'Télécharger ma sauvegarde')),
            buttons:[{label:'Rester connecté',value:false},{label:'Effacer ma copie et quitter',kind:'danger',value:true}]});
          if (!ok) return;
        }
      }
      clearTimeout(timer);
      if (session) await api('/auth/v1/logout?scope=local',{method:'POST'}).catch(function () {});
      if (opened) {
        role=null; commissions=[]; busy=true;
        localStorage.setItem(END,JSON.stringify({identity:identity,at:Date.now()}));
        try { await C.store.reset(); }
        catch { sessionStorage.setItem(EXIT_NOTICE,'Session fermée. Le nettoyage du stockage a été interrompu. Sur un poste partagé, effacez les données du site dans le navigateur.'); }
      }
      signOut(); bootAgain();
    } finally { leaving=false; busy=false; if (role) schedule(EDIT_MS); }
  }
  function hasLocalWork() {
    var p=App.p();
    return !!((p.trash || []).length || p.workflow || (p.cloud && (p.cloud.settingsBackups || []).length) ||
      p.items.some(function(it){return !it.cloud || !it.cloud.id || it.cloud.deleted || C.cloudSync.isRecovery(it) || it.cloud.hash!==C.cloudSync.itemHash(it);}) ||
      p.issues.some(function(is){return !C.cloudSync.issueInSync(p,is);}));
  }
  async function enroll() {
    for (var old of (user.factors || [])) {
      if(old.status==='unverified' && (old.friendly_name || '').startsWith('CSE Studio ')) await api('/auth/v1/factors/'+encodeURIComponent(old.id),{method:'DELETE'});
    }
    return api('/auth/v1/factors',{method:'POST',body:JSON.stringify({factor_type:'totp',friendly_name:'CSE Studio '+new Date().toISOString()})});
  }
  async function confirmFactor(id,code) {
    var path='/auth/v1/factors/'+encodeURIComponent(id);
    var challenge=await api(path+'/challenge',{method:'POST',body:'{}'});
    var data=await api(path+'/verify',{method:'POST',body:JSON.stringify({challenge_id:challenge.id,code:code})});
    setSession(data);
  }
  async function verifyFactor(id,code) { await confirmFactor(id,code); bootAgain(); }
  function embed(ref) { return C.images.url(ref); }
  function intern(dataUrl) { return C.images.put(dataUrl); }
  async function activityId(localId) {
    var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('CSE Studio/activité/' + localId));
    var bytes = new Uint8Array(digest, 0, 16);
    bytes[6] = (bytes[6] & 15) | 128;
    bytes[8] = (bytes[8] & 63) | 128;
    var hex = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
  }
  var sendingItem = '';
  function itemStatus(it) {
    if (C.cloudSync.isRecovery(it)) return it.cloud && it.cloud.resolved ? 'Comparaison terminée' : 'Copie locale à comparer';
    if (C.store.isVolatile()) return 'Démonstration';
    if (!config) return 'Sur cet appareil';
    var c = it.cloud;
    if (c && c.deleted) return 'Retirée du partage';
    if (c && c.id && c.hash === C.cloudSync.itemHash(it)) {
      var date = new Date(c.confirmedAt);
      return isNaN(date.getTime()) ? 'Partagée' : 'Partagée · ' + date.toLocaleString('fr-FR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
    }
    if (!role || navigator.onLine === false) return 'En attente de connexion';
    if (sendingItem === it.id) return 'Envoi en cours…';
    if (!String(it.title).trim()) return 'À compléter avant partage';
    if (!c && it.archived && !it.autoArchived) return 'Archive locale';
    if (!C.cloudSync.canWriteItem(role, commissions, it) && !(role === 'reviewer' && c && c.id)) return 'Copie locale · lecture seule';
    if (failure) return 'En attente · consulter le bilan';
    return enabled ? 'En attente d’envoi' : 'À synchroniser manuellement';
  }
  function updateItemBadges() {
    document.querySelectorAll('[data-item-sync]').forEach(function (b) {
      var item = App.item(b.dataset.itemSync);
      if (item) { var label = itemStatus(item); if (b.textContent !== label) b.textContent = label; }
    });
  }
  function editing() {
    var field = document.activeElement;
    return Date.now() - lastInput < 1000 || document.querySelector('dialog[open], [data-preserve-sync]') ||
      (field && (field.matches('textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=button])') || field.isContentEditable));
  }
  function statusText() {
    if (!enabled && !busy) return 'Mode manuel. Cliquez sur « Synchroniser maintenant » pour partager les modifications.';
    if (navigator.onLine === false) return 'Hors ligne. La synchronisation reprendra au retour de la connexion.';
    if (failure) return failure;
    if (busy) return 'Synchronisation en cours…';
    if (deferred) return 'Modifications reçues en attente de la fin de votre saisie.';
    if (dirty) return 'Synchronisation en attente.';
    return lastCheck ? 'Dernière vérification · ' + new Date(lastCheck).toLocaleTimeString('fr-FR') : 'Synchronisation automatique activée.';
  }
  function showStatus() {
    updateItemBadges();
    var node = document.querySelector('[data-sync-status]');
    if (node) node.textContent = statusText();
    document.querySelectorAll('[data-sync-action]').forEach(function (b) { b.disabled = busy; });
  }
  function schedule(delay) {
    clearTimeout(timer);
    if (!enabled || !role || leaving || !session || resetRequired || document.hidden || navigator.onLine === false) return;
    timer = setTimeout(function () { syncNow(true).catch(function () { /* État affiché et nouvelle tentative planifiée. */ }); }, Math.max(delay, retryAt - Date.now()));
  }
  function flushView() {
    if (redraw && !editing()) { redraw = false; App.refresh(); }
  }
  function startAuto() {
    if (!listening) {
      listening = true;
      C.store.on(function () { dirty = true; updateItemBadges(); if (!busy) schedule(EDIT_MS); });
      document.addEventListener('input', function () { lastInput = Date.now(); });
      function afterInput() {
        setTimeout(function () { flushView(); if (deferred && !busy && !editing()) schedule(0); }, 1100);
      }
      document.addEventListener('focusout', afterInput);
      document.addEventListener('close', afterInput, true);
      function resume() { if (!document.hidden) { flushView(); schedule(250); } else clearTimeout(timer); }
      document.addEventListener('visibilitychange', resume);
      root.addEventListener('online', function () { retryAt = 0; resume(); showStatus(); });
      root.addEventListener('offline', function () { clearTimeout(timer); showStatus(); });
      root.addEventListener('storage', function (e) {
        if (e.key===END && e.newValue && JSON.parse(e.newValue).identity===identity) { signOut(true); location.reload(); return; }
        if (e.key !== AUTO_KEY) return;
        enabled = e.newValue !== 'off'; schedule(250);
        var toggle = document.querySelector('[data-sync-toggle]');
        if (toggle) toggle.checked = enabled;
        showStatus();
      });
    }
    schedule(250);
  }
  async function synchronize(automatic) {
    var p = App.p(), permissions = JSON.stringify([role, commissions]);
    var full = !automatic || dirty;
    dirty = false;
    var nextRole = await whoami();
    if (!nextRole && opened) { signOut(true); location.reload(); return; }
    if (permissions !== JSON.stringify([role, commissions])) { full = true; App.refresh(); }
    if (!nextRole) return;
    if (automatic && deferred && !full && editing()) return;
    function currentApi(path, opts) {
      if (p !== App.p()) throw Error('Le projet local a changé. La synchronisation va reprendre.');
      return api(path, opts);
    }
    var epoch = await rpc('cse_workspace_generation');
    if (!Number.isInteger(epoch)) throw Error('Espace partagé indisponible.');
    var known = p.cloud && p.cloud.generation || 0;
    if (epoch !== known && (p.items.length || p.issues.length || (p.trash || []).length || p.cloud && p.cloud.lastSync ||
        JSON.stringify(p.settings) !== JSON.stringify(C.model.blankProject().settings) || JSON.stringify(p.categories) !== JSON.stringify(C.model.defaultCategories()))) {
      resetRequired = true;
      throw Error('L’espace partagé a été remis à zéro. Sauvegardez vos données locales si nécessaire, puis effacez cet appareil avant la synchronisation.');
    }
    generation = epoch; resetRequired = false;
    if (!full && !await C.cloudSync.remoteChanged(p, currentApi)) { lastCheck = new Date().toISOString(); return; }
    if (!automatic) C.store.snapshot('Avant synchronisation avec l’espace partagé');
    p.cloud = p.cloud || {}; p.cloud.generation = epoch;
    var canPull = function () { return p === App.p() && (!automatic || !editing()); };
    var opts = { role: role, commissions: commissions, sending: function (id) { sendingItem = id; updateItemBadges(); }, canPull: canPull, embed: embed, intern: intern, activityId: root.crypto && root.crypto.subtle ? activityId : null,
      reviewManifest: C.workflow.manifest, exportDesignMedia: C.images.exportMap, importDesignMedia: C.images.importMap };
    var items = await C.cloudSync.syncItems(p, currentApi, opts);
    if (items.pulled || items.orphaned) redraw = true;
    var docs = await C.cloudSync.syncDocs(p, currentApi, opts);
    if (p !== App.p()) throw Error('Le projet local a changé. La synchronisation va reprendre.');
    var conflicts = items.conflicts.length + docs.conflicts.length, errors = items.errors.length + docs.errors.length;
    var received = items.pulled + docs.pulled, sent = items.pushed + items.created + docs.pushed;
    deferred = !!(items.deferred || docs.deferred);
    p.cloud.lastSync = lastCheck = new Date().toISOString();
    var report = { items: items, docs: docs };
    if (!automatic || received || sent || conflicts || errors || items.orphaned || !lastReport) lastReport = report;
    if (!automatic || received || (location.hash === '#/espace-partage' && (sent || conflicts || errors))) redraw = true;
    if (!automatic || conflicts || errors) {
      var message = 'Synchronisation · ' + received + ' reçu(s), ' + sent + ' envoyé(s)' + (conflicts ? ', ' + conflicts + ' conflit(s)' : '') + (errors ? ', ' + errors + ' erreur(s). Consultez le bilan' : '') + '.';
      if (!automatic || failure !== message) ui.toast(message, conflicts || errors ? 'error' : 'ok', 7000);
      if (errors || conflicts) { failure = message; dirty = true; }
    }
    C.store.saveNow();
    return report;
  }
  function syncNow(automatic) {
    if (flight) return flight;
    if (busy || !session) return Promise.reject(Error('Synchronisation indisponible.'));
    if (automatic && (document.hidden || navigator.onLine === false || resetRequired)) return Promise.resolve();
    clearTimeout(timer); busy = true; showStatus();
    flight = synchronize(automatic === true).then(function (report) {
      if (report && (report.items.errors.length || report.docs.errors.length || report.items.conflicts.length || report.docs.conflicts.length)) {
        retryAt = Date.now() + POLL_MS;
      } else { failure = ''; failures = retryAt = 0; root.dispatchEvent(new Event('cse-workflow-sync')); }
      return report;
    }).catch(function (e) {
      if (e.status === 401 || e.status === 403 || e.status === 400 && !role) {
        signOut(true); notice = 'Connexion à renouveler. ' + e.message; App.refresh();
      } else {
        dirty = true;
        var message = resetRequired ? e.message : 'Synchronisation interrompue. Nouvelle tentative automatique. ' + e.message;
        if (automatic && failure !== message && navigator.onLine !== false) ui.toast(message, 'error');
        failure = message; failures++; retryAt = Date.now() + Math.min(POLL_MS * 5, 5000 * Math.pow(2, Math.min(6, failures - 1)));
        // Une première série d’écritures peut déjà avoir été acceptée par le serveur.
        if (role) C.store.saveNow();
      }
      throw e;
    }).finally(function () {
      busy = false; flight = null; sendingItem = '';
      flushView(); showStatus(); schedule(dirty ? EDIT_MS : deferred && !editing() ? 1000 : POLL_MS);
    });
    return flight;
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
    async function privateLink(args) {
      var factors=(user.factors || []).filter(function(f){return f.factor_type==='totp' && f.status==='verified';});
      if(!factors.length) throw Error('Reconnectez-vous avec votre application d’authentification.');
      var pick=ui.selectEl(factors.map(function(f){return {id:f.id,label:f.friendly_name || 'Application d’authentification'};}),factors[0].id);
      var code=h('input',{autofocus:true,inputmode:'numeric',pattern:'[0-9]{6}',maxlength:6,autocomplete:'one-time-code',required:true});
      var error=h('p',{role:'alert',class:'field-msg warn'}), submit=h('button',{class:'btn primary',type:'button'},'Générer le lien privé');
      var body=h('div',{},h('p',{},args.address),factors.length>1 && ui.field('Application',pick),ui.field('Nouveau code administrateur à six chiffres',code),error,submit);
      await ui.dialog({title:'Lien privé du membre',body:body,buttons:[{label:'Fermer',value:false}],onOpen:function(dialog){
        code.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();submit.click();}});
        submit.onclick=async function(){
          if(!code.reportValidity() || submit.disabled)return;
          submit.disabled=true;error.textContent='';
          try{
            try { await confirmFactor(pick.value,code.value); } catch { throw Error('Vérification impossible. Saisissez le prochain code de votre application.'); }
            if(!dialog.open)return;
            var result=await api('/functions/v1/cse-access',{method:'POST',body:JSON.stringify(args)});
            if(!result || !result.link)throw Error('Lien indisponible. Vérifiez le déploiement de cse-access.');
            if(!dialog.open)return;
            var link=h('input',{type:'text',readonly:true,value:result.link});
            ui.clear(body);body.appendChild(h('p',{},'Remettez ce lien uniquement à '+args.address+' par un canal privé. Le membre choisira son mot de passe.'));
            body.appendChild(ui.field('Lien à usage unique',link));body.appendChild(h('button',{class:'btn',type:'button',onclick:async function(){
              try{await navigator.clipboard.writeText(link.value);ui.toast('Lien copié.','ok');}catch{link.focus();link.select();ui.toast('Copiez le lien sélectionné.');}
            }},'Copier le lien'));
          } catch(e){error.textContent=e.message;submit.disabled=false;code.value='';}
          finally{refreshList();}
        };
      }});
    }
    function form(account) {
      var email = h('input', { type: 'email', required: true, value: account ? account.email : '', disabled: !!account });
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
      ui.dialog({ title: account ? 'Modifier les droits' : 'Ajouter un membre',
        body: h('div', {}, ui.field('Adresse e-mail', email), ui.field('Accès', select), field, error),
        buttons: [{ label: 'Annuler', value: false }, { label: 'Enregistrer', value: true, kind: 'primary', validate: function () {
          error.textContent = !email.checkValidity() ? 'Saisissez une adresse e-mail valide.' :
            select.value === 'editor' && !scopes().length ? 'Ajoutez au moins une commission.' : '';
          return !error.textContent;
        } }]
      }).then(function (ok) {
        if (!ok) return;
        var m = select.value;
        var args={address:email.value.trim(),member_role:['reader','coordination'].includes(m)?'editor':m,
          scopes:m==='editor'?scopes():m==='reader'?[]:null};
        if (account) return rpc('cse_set_access',args).then(refreshList);
        return privateLink(Object.assign(args,{purpose:'create'}));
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
              h('button',{type:'button',class:'btn small',onclick:function(){privateLink({address:account.email,purpose:'recover'}).catch(failure);}},'Nouveau lien privé'),
              h('button', { type: 'button', class: 'btn small danger', onclick: function () {
                ui.confirm('Retirer cet accès ?', account.email + ' perdra l’accès à l’espace partagé.', 'Retirer', true).then(function (ok) {
                  if (ok) return rpc('cse_set_access', { address: account.email, member_role: null, scopes: null }).then(refreshList);
                }).catch(failure);
              } }, 'Retirer'))));
        });
      }, function (e) { list.textContent = 'Liste indisponible. ' + e.message; });
    }
    panel.appendChild(h('p', { class: 'small muted' }, 'Vérifiez l’identité du membre, choisissez ses droits puis remettez-lui son lien privé.'));
    panel.appendChild(h('button', { class: 'btn primary', type: 'button', onclick: function () { form(null); } }, 'Ajouter un membre'));
    panel.appendChild(list);
    var contact=h('textarea',{rows:2,maxlength:300,placeholder:'Ex. Contactez le secrétariat au bureau du CSE.'});
    rpc('cse15_contact').then(function(value){if (!contact.value && typeof value==='string')contact.value=value;}).catch(failure);
    panel.appendChild(ui.field('Contact affiché sur la page de connexion',contact,{help:'Cette consigne est publique. Indiquez un canal professionnel accessible aux nouveaux membres.'}));
    panel.appendChild(h('button',{class:'btn small',type:'button',onclick:function(){
      if(!contact.value.trim())return ui.toast('Indiquez le contact à afficher.','error');
      rpc('cse15_set_contact',{instruction:contact.value.trim()}).then(function(){ui.toast('Contact enregistré.','ok');}).catch(failure);
    }},'Enregistrer le contact'));refreshList();
    return panel;
  }
  function canShareIssue(r) { return C.cloudSync && C.cloudSync.canWriteIssue(r, commissions); }
  function settingsPanel() {
    loadConfig();
    var box = h('div');
    function draw() {
      ui.clear(box);
      box.appendChild(h('p', { class: 'small muted' }, 'Chaque navigateur garde une copie locale. Une fois connecté, votre travail est envoyé après quelques secondes. L’application vérifie les changements de l’équipe toutes les minutes lorsque l’onglet est visible.'));
      box.appendChild(h('p', { class: 'small muted' }, 'Chaque membre peut lire les diapositives de toutes les commissions. Le rédacteur modifie les fiches qui lui sont attribuées. La coordination assemble le MEL, le relecteur valide les fiches et l’administrateur gère les accès. En cas de modifications simultanées, consultez le bilan de synchronisation pour retrouver votre copie locale.'));
      if (notice) box.appendChild(h('div', { class: 'alert info small' }, notice));
      if (!config) { renderRecovery(); return; }
      box.appendChild(h('div', { class: 'row', style: { marginTop: '12px' } },
        h('span', { class: 'chip ' + (role ? 'ok' : 'warn') }, user ? (user.email || 'Connecté') + (role ? ' · ' + roleLabel(role, commissions) : ' · sans accès') : 'Vérification…'),
        role ? h('button', { class: 'btn primary', type: 'button', 'data-sync-action': '', disabled: busy, onclick: function () { syncNow().catch(function (err) { ui.toast(err.message, 'error'); }); } }, '☁ Synchroniser maintenant') : null,
        h('button', { class: 'btn ghost', type: 'button', 'data-sync-action': '', disabled: busy, onclick: function () { if (!busy) logout().catch(function(e){ui.toast(e.message,'error');}); } }, 'Se déconnecter')));
      if (role) {
        var toggle = h('input', { type: 'checkbox', 'data-sync-toggle': '', checked: enabled });
        toggle.addEventListener('change', function () {
          enabled = toggle.checked; localStorage.setItem(AUTO_KEY, enabled ? 'on' : 'off'); retryAt = 0;
          schedule(250); showStatus();
        });
        box.appendChild(h('label', { class: 'check' }, toggle, 'Synchronisation automatique sur cet appareil'));
        box.appendChild(h('p', { class: 'small muted', 'data-sync-status': '', role: 'status' }, statusText()));
      }
      if (role && App.conflictList) box.appendChild(App.conflictList());
      if (role === 'admin') box.appendChild(accountsPanel());
      var p = App.p();
      if (p.cloud && p.cloud.lastSync) box.appendChild(h('p', { class: 'small muted' }, 'Dernière synchronisation : ' + new Date(p.cloud.lastSync).toLocaleString('fr-FR')));
      if (lastReport) {
        var r = lastReport;
        box.appendChild(h('ul', { class: 'issues' },
          h('li', { class: 'ok' }, h('span', { class: 'ic' }, '✓'), h('span', {}, 'Fiches : ' + r.items.pulled + ' reçue(s), ' + (r.items.pushed + r.items.created) + ' envoyée(s)' + (r.items.orphaned ? ', ' + r.items.orphaned + ' supprimée(s) en ligne (conservées ici)' : '') + '. Documents : ' + r.docs.pulled + ' reçu(s), ' + r.docs.pushed + ' envoyé(s).')),
          r.items.conflicts.map(function (c) { return h('li', { class: 'warn' }, h('span', { class: 'ic' }, '!'), h('span', {}, 'Fiche « ' + c + ' » en conflit. Ouvrez la comparaison disponible ou relancez la synchronisation pour récupérer la dernière version.')); }),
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
                notice = 'Paramètres restaurés. Ils seront partagés à la prochaine synchronisation.';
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
    init: async function () {
      loadConfig();
      if (sessionStorage.getItem(EXIT_NOTICE)) { notice=sessionStorage.getItem(EXIT_NOTICE); sessionStorage.removeItem(EXIT_NOTICE); }
      if (config && session && !activation) {
        try { await whoami(); } catch(e) {
          if ([400,401,403].includes(e.status)) signOut(true);
          notice='Connexion à vérifier. Réessayez ou reconnectez-vous.';
        }
      }
      if (!config && !unconfigured()) return;
      if (!role) { C.images.useMemory(); return C.store.lock(); }
      identity=config.url+'|'+user.id;
      localStorage.setItem(OWNER,'shared');
      var scope=encodeURIComponent(identity);
      C.store.useAccount(scope); C.images.useAccount(scope); opened=true;
    },
    start:function(){if(role) startAuto();},
    gate:function(){return App.authScreen({configured:!!config, stage:authStage, session:!!session,
      user:user, notice:notice, login:login, activate:activate, choosePassword:choosePassword, enroll:enroll, verifyFactor:verifyFactor,
      contact:function(){return publicPost('/rest/v1/rpc/cse15_contact',{});},
      logout:logout, local: !config && !root.CSE_CLOUD_CONFIG && !localStorage.getItem(OWNER) ? function(){localStorage.setItem(LOCAL,'1');bootAgain();}:null});},
    resetData: async function (shared) {
      if (flight) await flight.catch(function () { /* La remise à zéro permet aussi de récupérer après un ancien partage. */ });
      if (busy || (shared && role !== 'admin')) throw Error('Remise à zéro indisponible.');
      busy = true;
      clearTimeout(timer);
      try {
        var epoch = shared ? await rpc('cse_reset_workspace') : undefined;
        await C.store.reset(epoch);
        lastReport = null; lastCheck = failure = ''; retryAt = failures = 0;
        dirty = true; resetRequired = deferred = redraw = false;
      } finally { busy = false; schedule(POLL_MS); }
    },

    itemBadge: function (it) { return h('span', { class: 'item-sync', dataset: {itemSync: it.id}, role: 'status' }, itemStatus(it)); },
    workflowRpc: function (name,args,write) {
      if (!role || resetRequired) return Promise.reject(Error('Connectez-vous et synchronisez cet appareil.'));
      if (write) args = Object.assign({},args,{epoch:App.p().cloud && App.p().cloud.generation || 0});
      return rpc((['previous','send'].includes(name)?'cse15_':'cse14_')+name,args);
    },
    settingsPanel: settingsPanel,
    sync: syncNow,
    state: function () { return { configured: !!config || unconfigured(), connected: !!role, role: role, commissions: commissions, busy: busy }; }
  };
})(window);
