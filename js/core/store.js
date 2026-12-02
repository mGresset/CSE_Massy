/* CSE Studio V9 · Persistance locale (localStorage + images IndexedDB), instantanés et corbeille.
 * - Clé principale : cse-studio-massy:v9:project (le JSON du projet, sans les images).
 * - Les anciennes clés V6/V7/V8 sont lues pour la migration et JAMAIS effacées.
 * - Avant toute migration, restauration ou remplacement : instantané automatique (3 derniers conservés). */
(function (root, factory) {
  'use strict';
  var mod = factory(root.CSE || {}, root);
  root.CSE = root.CSE || {};
  root.CSE.store = mod;
})(typeof window !== 'undefined' ? window : globalThis, function (CSE, G) {
  'use strict';
  var KEY = 'cse-studio-massy:v9:project';
  var SNAP_KEY = 'cse-studio-massy:v9:snapshots';
  var RESET_KEY = 'cse-studio-massy:v13:reset', resetToken = '';
  var accountScope='', locked=false;
  function useAccount(scope) {
    accountScope=scope;
    if (scope) { KEY+=':'+scope; SNAP_KEY+=':'+scope; RESET_KEY+=':'+scope; }
  }
  function lock() { locked=true; project=CSE.model.blankProject(); return {project:project}; }
  var project = null, timer = 0, listeners = [], lastError = '', migrationReport = null;
  /* V10 : historique des modifications (annuler / rétablir), par points de contrôle regroupés. */
  var hist = { undo: [], redo: [], last: '', timer: 0, max: 30 };
  var ls = function () { try { return G.localStorage; } catch (e) { return null; } };

  function emit(kind) { listeners.forEach(function (fn) { try { fn(kind); } catch (e) { console.error(e); } }); }
  function on(fn) { listeners.push(fn); }

  /** Remplace les photos « data:image » par des références IndexedDB « img:… ». */
  function internImages(p) {
    var jobs = [];
    p.items.forEach(function (it) {
      it.photos = it.photos || [];
      it.photos.forEach(function (ph, i) {
        if (/^data:image\//.test(ph)) jobs.push(CSE.images.compress(ph, {}).catch(function () { return ph; }).then(CSE.images.put).then(function (ref) { it.photos[i] = ref; }).catch(function () { /* garde la data URL */ }));
      });
    });
    return Promise.all(jobs).then(function () { return p; });
  }
  function serialize(p) { return JSON.stringify(p); }

  function load() {
    if (volatile) { project = CSE.model.blankProject(); return Promise.resolve({ project: project, fresh: true }); }
    var st = ls();
    resetToken = st && st.getItem(RESET_KEY) || '';
    if (!volatile && resetToken.indexOf('pending:') === 0) return resumeReset(st, resetToken);
    var raw = st ? st.getItem(KEY) : null;
    if (raw) {
      try {
        project = CSE.model.normalizeProject(JSON.parse(raw));
        // Projet V9 encore vide alors que des données V6–V8 existent : la migration reste proposée automatiquement.
        var empty = !project.items.length && !project.issues.length && !project.migration && !(project.trash || []).length;
        if (!empty || !legacyPresent().length) return Promise.resolve({ project: project, migrated: false });
      } catch (e) { lastError = 'Sauvegarde locale V9 illisible : ' + e.message + '. Elle est conservée telle quelle sous une clé de secours.'; console.error(e); try { st.setItem(KEY + ':illisible-' + Date.now(), raw); } catch (e2) { /* ignoré */ } }
    }
    var legacy = st && !accountScope ? CSE.migrate.fromLegacyStorage(st) : null;
    if (legacy) {
      project = legacy.project;
      migrationReport = legacy.report;
      return internImages(project).then(function () {
        saveNow();
        snapshot('Résultat de la migration V6/V8 → V9 (les données d’origine restent dans leurs clés)', project, true);
        return { project: project, migrated: true, report: legacy.report };
      });
    }
    project = CSE.model.blankProject();
    return Promise.resolve({ project: project, migrated: false, fresh: true });
  }
  function get() { return project; }
  function set(p, reason) { checkpoint(); project = CSE.model.normalizeProject(p); saveNow(); checkpoint(); emit(reason || 'replace'); }
  /** Signale une modification : sauvegarde différée et notification des vues. */
  function changed(kind) {
    clearTimeout(timer);
    emit(kind || 'change');
    status('pending');
    timer = setTimeout(saveNow, 250);
    clearTimeout(hist.timer);
    hist.timer = setTimeout(checkpoint, 900);
  }
  /** Point de contrôle de l'historique (une saisie continue forme une seule étape). */
  function checkpoint() {
    clearTimeout(hist.timer);
    if (!project) return;
    var cur = serialize(project);
    if (!hist.last) { hist.last = cur; return; }
    if (cur === hist.last) return;
    hist.undo.push(hist.last);
    if (hist.undo.length > hist.max) hist.undo.shift();
    hist.redo = [];
    hist.last = cur;
  }
  function restoreState(json) {
    project = CSE.model.normalizeProject(JSON.parse(json));
    hist.last = json;
    saveNow();
    emit('replace');
  }
  /** Annule la dernière étape (fiches, MEL, paramètres). Renvoie false s'il n'y a rien à annuler. */
  function undo() {
    checkpoint();
    if (!hist.undo.length) return false;
    hist.redo.push(hist.last);
    restoreState(hist.undo.pop());
    return true;
  }
  function redo() {
    checkpoint();
    if (!hist.redo.length) return false;
    hist.undo.push(hist.last);
    restoreState(hist.redo.pop());
    return true;
  }
  function canUndo() { return hist.undo.length > 0 || (!!project && !!hist.last && serialize(project) !== hist.last); }
  function canRedo() { return hist.redo.length > 0; }
  var statusFns = [];
  function onStatus(fn) { statusFns.push(fn); }
  function status(s, msg) { statusFns.forEach(function (fn) { fn(s, msg); }); }
  var volatile = false;
  /** Mode démonstration : rien n'est écrit dans le navigateur. */
  function setVolatile(v) { volatile = !!v; }
  function saveNow() {
    clearTimeout(timer);
    if (locked) return false;
    if (project && CSE.app && CSE.app.captureWorkflow) CSE.app.captureWorkflow(project);
    if (volatile) { status('demo'); return true; }
    var st = ls();
    if (!st || !project || (st.getItem(RESET_KEY) || '') !== resetToken) return false;
    try {
      st.setItem(KEY, serialize(project));
      status('saved');
      return true;
    } catch (e) {
      lastError = 'Espace de stockage du navigateur saturé : téléchargez une sauvegarde JSON, puis videz la corbeille ou réduisez les images.';
      status('error', lastError);
      return false;
    }
  }
  /* ---------- Instantanés ---------- */
  function snapshots() { if (volatile || locked) return []; try { return JSON.parse((ls() || { getItem: function () { return null; } }).getItem(SNAP_KEY) || '[]'); } catch (e) { return []; } }
  function snapshot(reason, p, silent) {
    var st = ls(); if (!st || volatile) return;
    var list = snapshots();
    list.unshift({ at: new Date().toISOString(), reason: reason, project: JSON.parse(serialize(p || project)) });
    list = list.slice(0, 3);
    try { st.setItem(SNAP_KEY, JSON.stringify(list)); }
    catch (e) {
      try { st.setItem(SNAP_KEY, JSON.stringify(list.slice(0, 1))); } catch (e2) { if (!silent) status('error', 'Instantané impossible (stockage plein).'); }
    }
  }
  function restoreSnapshot(i) {
    var s = snapshots()[i];
    if (!s) return false;
    snapshot('Avant restauration d’un instantané');
    set(s.project, 'replace');
    return true;
  }
  /* ---------- Sauvegarde complète ---------- */
  function backupObject() {
    var refs = CSE.images.refsOf(project);
    var images = CSE.images.exportMap(refs);
    // Signale explicitement des photos manquantes au lieu d’annoncer une sauvegarde complète à tort.
    var missing = refs.filter(function (ref) { return !Object.prototype.hasOwnProperty.call(images, ref); });
    return Object.assign({ schema: CSE.model.SCHEMA, app: 'CSE Studio V14.1', exportedAt: new Date().toISOString() }, JSON.parse(serialize(project)),
      { images: images, backupWarnings: missing.length ? ['Images absentes du stockage local : ' + missing.length + ' référence(s).'] : [] });
  }
  /** Importe une sauvegarde : mode 'merge' (ajout) ou 'replace' (instantané préalable). */
  function importBackup(obj, mode) {
    var r = CSE.migrate.fromBackup(obj, project);
    var imgs = r.images || {};
    return CSE.images.importMap(imgs).then(function (count) {
      snapshot('Avant import (' + (mode === 'replace' ? 'remplacement' : 'fusion') + ')');
      var next;
      if (mode === 'replace' && r.full) next = r.project;
      else if (mode === 'replace') next = Object.assign(CSE.model.blankProject(), { settings: r.project.settings, categories: r.project.categories, items: r.project.items, issues: r.project.issues });
      else next = CSE.migrate.merge(project, r.project);
      next = CSE.model.normalizeProject(next);
      if (!next.activeIssueId && next.issues[0]) next.activeIssueId = next.issues[0].id;
      return internImages(next).then(function () { set(next, 'replace'); r.report.images = count; return r.report; });
    });
  }
  /* ---------- Corbeille ---------- */
  function trashItem(id) {
    var i = project.items.findIndex(function (x) { return x.id === id; });
    if (i < 0) return null;
    var it = project.items.splice(i, 1)[0];
    project.trash = project.trash || [];
    project.trash.unshift({ at: new Date().toISOString(), item: it });
    changed('items');
    return it;
  }
  function restoreTrash(i) {
    var e = (project.trash || [])[i];
    if (!e) return null;
    project.trash.splice(i, 1);
    project.items.push(e.item);
    changed('items');
    return e.item;
  }
  function emptyTrash() {
    if (project.cloud) {
      var hidden = new Set(project.cloud.hiddenItems || []);
      (project.trash || []).forEach(function (e) { if (e.item.cloud && e.item.cloud.id) hidden.add(e.item.cloud.id); });
      project.cloud.hiddenItems = Array.from(hidden);
    }
    if (project.workflow) (project.trash || []).forEach(function (entry) { delete project.workflow.items['id:'+entry.item.id]; });
    project.trash = []; changed('items');
  }
  function legacyPresent() {
    if (accountScope || volatile || locked) return [];
    var st = ls(); if (!st) return [];
    return Object.keys(CSE.migrate.KEYS).filter(function (k) { return k !== 'v9' && st.getItem(CSE.migrate.KEYS[k]); }).map(function (k) { return CSE.migrate.KEYS[k]; });
  }
  function legacyDump() {
    var st = ls(), o = { exportedAt: new Date().toISOString(), note: 'Données brutes des versions V6–V8 conservées dans ce navigateur.' };
    legacyPresent().forEach(function (k) { try { o[k] = JSON.parse(st.getItem(k)); } catch (e) { o[k] = st.getItem(k); } });
    return o;
  }
  async function resumeReset(st, pending) {
    // Un autre onglet est peut-être en train d'effacer IndexedDB.
    for (var i = 0; i < 20; i++) {
      await new Promise(function (resolve) { setTimeout(resolve, 100); });
      if (st.getItem(RESET_KEY) !== pending) return load();
    }
    // Reprendre une remise à zéro confirmée mais interrompue (fermeture du navigateur).
    var epoch = pending.split(':')[1];
    await reset(epoch ? Number(epoch) : undefined);
    return { project: project, fresh: true };
  }
  async function reset(generation) {
    if (volatile) throw Error('La démonstration utilise des données temporaires.');
    var st = ls();
    if (!st) throw Error('Stockage local inaccessible.');
    var next = CSE.model.blankProject();
    if (Number.isInteger(generation)) next.cloud = { generation: generation };
    clearTimeout(timer);
    clearTimeout(hist.timer);
    var token = CSE.model.uid('reset');
    var pending = 'pending:' + (Number.isInteger(generation) ? generation : '') + ':' + token;
    st.setItem(RESET_KEY, pending);
    resetToken = pending;
    project = next;
    // Nettoyer aussi les copies de secours illisibles et les sources migrées.
    var keys = legacyPresent().concat([KEY, SNAP_KEY]);
    for (var i = 0; i < st.length; i++) {
      var k = st.key(i);
      if (k.indexOf(KEY + ':illisible-') === 0) keys.push(k);
    }
    keys.forEach(function (key) { st.removeItem(key); });
    hist.undo = []; hist.redo = []; hist.last = serialize(next);
    lastError = ''; migrationReport = null;
    if (!saveNow()) throw Error('Enregistrement du projet vide impossible.');
    await CSE.images.clearAll();
    if (st.getItem(RESET_KEY) !== pending) return;
    st.setItem(RESET_KEY, token);
    resetToken = token;
    emit('replace');
  }
  function storageUsage() {
    if (volatile) return { localBytes: 0, images: CSE.images.usage() };
    var st = ls(), bytes = 0;
    try { for (var i = 0; i < st.length; i++) { var k = st.key(i); bytes += (k.length + (st.getItem(k) || '').length) * 2; } } catch (e) { /* ignoré */ }
    return { localBytes: bytes, images: CSE.images.usage() };
  }
  return { lock:lock, useAccount:useAccount, reset: reset, get RESET_KEY(){return RESET_KEY;}, get KEY(){return KEY;}, undo: undo, redo: redo, canUndo: canUndo, canRedo: canRedo, checkpoint: checkpoint, setVolatile: setVolatile, isVolatile: function () { return volatile; }, load: load, get: get, set: set, changed: changed, saveNow: saveNow, on: on, onStatus: onStatus, snapshot: snapshot, snapshots: snapshots,
    restoreSnapshot: restoreSnapshot, backupObject: backupObject, importBackup: importBackup, trashItem: trashItem, restoreTrash: restoreTrash, emptyTrash: emptyTrash,
    legacyPresent: legacyPresent, legacyDump: legacyDump, storageUsage: storageUsage, internImages: internImages,
    lastError: function () { return lastError; }, migrationReport: function () { return migrationReport; } };
});
