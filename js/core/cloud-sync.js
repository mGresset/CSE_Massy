/* CSE Studio V9.2 · Synchronisation facultative avec Supabase (logique pure, testable sans réseau).
 * Sécurité : la clé publique (publishable/anon) ne donne aucun droit à elle seule ; les autorisations
 * sont appliquées côté serveur par la RLS et les déclencheurs SQL (supabase/v9_migration.sql).
 * Concurrence : chaque écriture filtre sur la version connue (version=eq.N) ; si une autre personne a
 * modifié la fiche entre-temps, aucune ligne n'est mise à jour → conflit signalé, rien n'est écrasé. */
(function (root, factory) {
  'use strict';
  var mod = factory(root.CSE || {});
  root.CSE = root.CSE || {};
  root.CSE.cloudSync = mod;
  if (typeof module === 'object' && module.exports) module.exports = mod;
})(typeof window !== 'undefined' ? window : globalThis, function (CSE) {
  'use strict';
  var ACT = '/rest/v1/cse_activities';
  var DOC = '/rest/v1/cse_documents';

  async function readRows(api, table, columns) {
    var results = [], after = '', batch = 200;
    for (;;) {
      var path = table + '?select=' + columns + '&order=id.asc&limit=' + batch;
      var rows = await api(path + (after ? '&id=gt.' + encodeURIComponent(after) : ''));
      if (!Array.isArray(rows)) throw Error('Réponse de synchronisation incomplète.');
      results = results.concat(rows);
      if (rows.length < batch) return results;
      var last = rows[rows.length - 1].id;
      if (!last || last === after) throw Error('Lecture interrompue. Relancez la synchronisation.');
      after = last;
    }
  }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
  function hiddenItems(project) {
    var hidden = new Set(project.cloud && project.cloud.hiddenItems || []);
    (project.trash || []).forEach(function (e) { if (e.item.cloud && e.item.cloud.id) hidden.add(e.item.cloud.id); });
    project.items.forEach(function (it) { if (it.cloud) hidden.delete(it.cloud.id); });
    return hidden;
  }
  // Lors d’une vérification sans saisie locale, seules les versions traversent le réseau.
  async function remoteChanged(project, api) {
    var versions = await Promise.all([readRows(api, ACT, 'id,version'), readRows(api, DOC, 'id,version')]);
    var items = new Map(project.items.filter(function (it) { return it.cloud && it.cloud.id; }).map(function (it) { return [it.cloud.id, it.cloud.version]; }));
    var docs = project.cloud && project.cloud.docs || {};
    var hidden = hiddenItems(project), visible = versions[0].filter(function (r) { return !hidden.has(r.id); });
    return visible.length !== items.size || visible.some(function (r) { return items.get(r.id) !== r.version; }) ||
      versions[1].some(function (r) { return !docs[r.id] || !docs[r.id].localRemoved && docs[r.id].version !== r.version; });
  }
  /** Empreinte du contenu d'une fiche (hors métadonnées de synchronisation). */
  function itemHash(it) {
    var c = Object.assign({}, it);
    if (c.autoArchived) { c.archived = false; delete c.autoArchived; }
    delete c.cloud; delete c.updatedAt; delete c.version;
    return fnv(JSON.stringify(c));
  }
  /** Remplace le contenu d'une fiche SANS changer d'objet (les vues ouvertes gardent une référence valide). */
  function replaceInPlace(target, src) {
    Object.keys(target).forEach(function (k) { if (!(k in src)) delete target[k]; });
    Object.keys(src).forEach(function (k) { target[k] = src[k]; });
    return target;
  }
  /** Empreinte métier portable : compare les photos locales img: via leur data URL si possible. */
  function portableItemHash(item, embed) {
    var copy = Object.assign({}, item);
    copy.photoMeta = (item.photos || []).map(function (p) { return item.photoMeta && item.photoMeta[p] || null; });
    copy.photos = (item.photos || []).map(function (p) {
      return /^img:/.test(p) && embed ? (embed(p) || p) : p;
    });
    return itemHash(copy);
  }
  // Seules les empreintes des rubriques de la dernière version confirmée sont gardées.
  // Une rubrique composée (tarifs, calendrier, photos) se reprend en un seul choix cohérent.
  var fieldNames = {
    title:'Titre', subtitle:'Sous-titre', type:'Type de fiche', categoryId:'Catégorie', commission:'Commission responsable',
    summary:'Résumé', description:'Description', program:'Programme', highlights:'Points forts', location:'Lieu', address:'Adresse',
    dateStart:'Début de l’activité', dateEnd:'Fin de l’activité', timeStart:'Heure de début', timeEnd:'Heure de fin',
    regStart:'Ouverture des inscriptions', regEnd:'Clôture des inscriptions', regInfo:'Modalités d’inscription',
    editorial:'Rubrique éditoriale', melSection:'Placement dans le MEL', regStatus:'Statut des inscriptions',
    forceLast:'Forcer la dernière chance', excludeLast:'Exclure des dernières chances', melPublishFrom:'Première diffusion', melPublishMode:'Mode de diffusion',
    contacts:'Référents', audience:'Public', minAge:'Âge minimum', minPart:'Minimum de participants', maxPart:'Maximum de participants',
    notes:'Notes', conditions:'Conditions', transport:'Transport', lodging:'Hébergement', carbon:'Bilan carbone', photos:'Photos et cadrage',
    pricing:'Tarifs', points:'Points', link:'Lien', partner:'Offre partenaire', calendar:'Calendrier',
    template:'Modèle', density:'Densité', archived:'Archivage manuel', editorialStatus:'Validation éditoriale', sourceImport:'Informations importées'
  };
  function fieldValue(it, key) {
    if (key === 'photos') return { photos: it.photos || [], photoMeta: it.photoMeta || {} };
    if (key === 'title' && it.cloud && it.cloud.conflictOf) return it.cloud.originalTitle;
    if (key === 'title' && isRecovery(it)) return it.title.replace(/ \(version locale en conflit\)$/, '');
    if (key === 'archived' && it.cloud && it.cloud.resolved) return !!it.cloud.originalArchived;
    if (key === 'archived' && it.autoArchived) return false;
    return it[key] === undefined ? null : it[key];
  }
  function isRecovery(it) {
    return CSE.model.isRecoveryItem(it);
  }
  function encodeField(value) {
    return JSON.stringify(value, function (k,v) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
      return Object.fromEntries(Object.keys(v).sort().map(function (key) { return [key,v[key]]; }));
    });
  }
  function fieldHash(value) { return fnv(encodeField(value)); }
  function fieldHashes(it) {
    var hashes = {};
    Object.keys(fieldNames).forEach(function (key) { hashes[key] = fieldHash(fieldValue(it, key)); });
    return hashes;
  }
  function matchesConfirmed(it) {
    if (!it.cloud) return false;
    if (!it.cloud.fields) return it.cloud.hash===itemHash(it);
    var current=fieldHashes(it);
    return Object.keys(current).every(function (key) { return current[key]===it.cloud.fields[key]; });
  }
  function confirmed(row, hash, fields) {
    return { id: row.id, version: row.version, hash: hash, fields: fields, confirmedAt: row.updated_at || new Date().toISOString() };
  }
  function compareItems(current, copy) {
    var base = copy.cloud && copy.cloud.base || {};
    return Object.keys(fieldNames).flatMap(function (key) {
      var local = fieldValue(copy, key), shared = fieldValue(current, key);
      if (encodeField(local) === encodeField(shared)) return [];
      var choice = base[key] === fieldHash(shared) ? 'local' : base[key] === fieldHash(local) ? 'current' : '';
      return [{ key: key, label: fieldNames[key], current: shared, local: local, choice: choice }];
    });
  }
  function mergeItem(current, copy, choices) {
    var merged = JSON.parse(JSON.stringify(current)), changed = false;
    compareItems(current, copy).forEach(function (field) {
      if (!['local','current'].includes(choices[field.key])) throw Error('Choisissez une version pour « ' + field.label + ' ».');
      if (choices[field.key] === 'current') return;
      var value = JSON.parse(JSON.stringify(field.local));
      if (field.key === 'photos') { merged.photos = value.photos; merged.photoMeta = value.photoMeta; }
      else if (field.key === 'archived') { merged.archived = value; delete merged.autoArchived; }
      else if (value === null) delete merged[field.key];
      else merged[field.key] = value;
      if (field.key !== 'editorialStatus') changed = true;
    });
    if (changed && merged.editorialStatus === 'approved') merged.editorialStatus = 'review';
    return CSE.model.normalizeItem(merged);
  }
  function copyActivityConflict(project, local, remoteId) {
    var copy = JSON.parse(JSON.stringify(local));
    copy.id = CSE.model.uid('fiche');
    copy.title = (local.title || 'Fiche') + ' (version locale en conflit)';
    copy.cloud = { conflictOf: local.id, remoteId: remoteId, originalTitle: local.title, base: local.cloud && local.cloud.fields || {}, savedAt: new Date().toISOString() };
    project.items.push(CSE.model.normalizeItem(copy));
    return copy.id;
  }
  /** Les brouillons en conflit doivent rester LOCAUX, jusqu'à une décision de l'utilisateur. */
  function copyIssueConflict(project, id, localDoc) {
    var signature = fnv(JSON.stringify(localDoc.payload));
    var found = project.issues.find(function (issue) {
      return issue.cloudConflict && issue.cloudConflict.sourceId === id && issue.cloudConflict.signature === signature;
    });
    if (found) return found.id;
    var local = CSE.model.normalizeIssue(JSON.parse(JSON.stringify(localDoc.payload)));
    local.id = CSE.model.uid('mel');
    local.title = ((local.title || ('MEL semaine ' + local.week)) + ' (version locale en conflit)').slice(0, 120);
    local.status = 'draft';
    local.cloudConflict = { localOnly: true, sourceId: id, signature: signature, savedAt: new Date().toISOString() };
    project.issues.push(local);
    return local.id;
  }
  /** Sauvegarde persistante et restaurable des paramètres et catégories d'avant conflit. */
  function copySettingsConflict(project, id, localDoc) {
    project.cloud = project.cloud || {};
    var backups = project.cloud.settingsBackups = project.cloud.settingsBackups || [];
    var signature = fnv(JSON.stringify(localDoc.payload));
    var found = backups.find(function (x) { return x.sourceId === id && x.signature === signature; });
    if (found) return found.id;
    var entry = { id: CSE.model.uid('parametres'), sourceId: id, signature: signature,
      savedAt: new Date().toISOString(), settings: JSON.parse(JSON.stringify(localDoc.payload.settings || {})),
      categories: JSON.parse(JSON.stringify(localDoc.payload.categories || [])) };
    backups.unshift(entry);
    project.cloud.settingsBackups = backups.slice(0, 10);
    return entry.id;
  }
  function preserveDocumentConflict(project, row, localDoc, report) {
    if (!localDoc) return;
    if (row.kind === 'issue') {
      var issueId = copyIssueConflict(project, row.id, localDoc);
      report.savedCopies.push({ kind: 'issue', sourceId: row.id, id: issueId });
    } else if (row.kind === 'settings') {
      var settingsId = copySettingsConflict(project, row.id, localDoc);
      report.savedCopies.push({ kind: 'settings', sourceId: row.id, id: settingsId });
    }
  }
  function canEdit(role) { return role === 'editor' || role === 'admin'; }
  function canWriteItem(role, commissions, item) {
    if (role === 'admin') return true;
    if (role !== 'editor') return false;
    if (commissions === null) return true;
    var name = String(item.commission === undefined ? (item.sourceImport || {}).commission || '' : item.commission).trim().toLowerCase();
    return !!name && Array.isArray(commissions) && commissions.some(function (c) { return c.trim().toLowerCase() === name; });
  }
  function canWriteIssue(role, commissions) { return role === 'admin' || (role === 'editor' && commissions === null); }
  function canApprove(role) { return role === 'reviewer' || role === 'admin'; }
  function statusFor(item, role) {
    if (item.editorialStatus === 'approved' && !canApprove(role)) return 'review';
    return item.editorialStatus || 'draft';
  }
  /** Prépare la charge utile : les images locales « img:… » sont embarquées (data URL). */
  function payloadOf(item, embed) {
    var c = JSON.parse(JSON.stringify(item));
    delete c.cloud;
    if (c.autoArchived) { c.archived = false; delete c.autoArchived; }
    c.photos = (c.photos || []).map(function (p) { return /^img:/.test(p) && embed ? (embed(p) || '') : p; }).filter(Boolean);
    return c;
  }
  function fromRow(row) {
    var it = CSE.model.normalizeItem(Object.assign({}, row.payload || {}, { title: row.title, editorialStatus: row.editorial_status }));
    return it;
  }

  /** Synchronise les fiches. api(path, {method, headers, body}) → Promise(JSON).
   * opts = {role, embed(ref)→dataURL, intern(dataURL)→Promise(ref)}. Modifie project en place. */
  function syncItems(project, api, opts) {
    var role = opts.role, commissions = opts.commissions;
    var report = { pulled: 0, pushed: 0, created: 0, conflicts: [], errors: [], orphaned: 0 };
    return readRows(api, ACT, 'id,title,payload,editorial_status,version,updated_at').then(function (rows) {
      var seen = {}, matched = new Set(), hidden = hiddenItems(project);
      var chain = Promise.resolve();
      rows.forEach(function (row) {
        seen[row.id] = 1;
        if (hidden.has(row.id)) return;
        chain = chain.then(function () {
          var local = project.items.find(function (i) { return i.cloud && i.cloud.id === row.id; });
          if (!local) {
            var it = fromRow(row);
            var trashed = (project.trash || []).find(function (entry) { return entry.item.id === it.id && !entry.item.cloud; });
            if (trashed) { trashed.item.cloud = { id: row.id, version: 0 }; return; }
            // Premier raccordement : une fiche restaurée sur un deuxième poste garde son identifiant métier.
            // Ne JAMAIS la pousser en doublon si le serveur la connaît déjà sous un UUID différent.
            var byBusinessId = project.items.find(function (x) { return x.id === it.id; });
            if (byBusinessId && (!byBusinessId.cloud || !byBusinessId.cloud.id)) {
              matched.add(byBusinessId);
              return internPhotos(it, opts, row).then(function () {
                if (opts.canPull && !opts.canPull()) { report.deferred = true; return; }
                if (portableItemHash(byBusinessId, opts.embed) !== portableItemHash(it, opts.embed)) {
                  copyActivityConflict(project, byBusinessId, row.id);
                  report.conflicts.push(byBusinessId.title);
                }
                it.id = byBusinessId.id;
                it.cloud = confirmed(row, itemHash(it), fieldHashes(it));
                replaceInPlace(byBusinessId, it); report.pulled++;
              });
            }
            // Deux fiches distantes différentes peuvent partager un id métier (ancien état).
            // Conserver les deux sans réécrire une fiche déjà synchronisée.
            if (byBusinessId) it.id = CSE.model.uid('fiche');
            return internPhotos(it, opts, row).then(function () {
              if (opts.canPull && !opts.canPull()) { report.deferred = true; return; }
              it.cloud = confirmed(row, itemHash(it), fieldHashes(it));
              project.items.push(it); report.pulled++;
            });
          }
          var localChanged = itemHash(local) !== (local.cloud.hash || '');
          var remoteChanged = row.version !== local.cloud.version;
          if (remoteChanged) {
            var remote = fromRow(row);
            remote.id = local.id;
            return internPhotos(remote, opts, row).then(function () {
              if (opts.canPull && !opts.canPull()) { report.deferred = true; return; }
              if (itemHash(local) !== local.cloud.hash) {
                // Conflit : la version en ligne est reprise, la version locale est conservée en copie.
                copyActivityConflict(project, local, row.id);
                report.conflicts.push(local.title);
              }
              remote.cloud = confirmed(row, itemHash(remote), fieldHashes(remote));
              replaceInPlace(local, remote);
              report.pulled++;
            });
          }
          if (!localChanged && !local.cloud.fields) local.cloud = confirmed(row, itemHash(local), fieldHashes(local));
          if (localChanged) {
            if (!(canWriteItem(role, commissions, local) && canWriteItem(role, commissions, row.payload)) && !(role === 'reviewer' && onlyStatusChanged(local, row))) { report.errors.push('« ' + local.title + ' » : modification locale non envoyée (rôle ' + role + ').'); return; }
            // Empreinte figée AVANT l'envoi : une modification faite pendant la requête restera « à envoyer ».
            var sentHash = itemHash(local), sentFields = fieldHashes(local);
            if (opts.sending) opts.sending(local.id);
            var body = canEdit(role) ? { title: local.title, payload: payloadOf(local, opts.embed), editorial_status: statusFor(local, role) } : { editorial_status: statusFor(local, role) };
            return api(ACT + '?id=eq.' + encodeURIComponent(row.id) + '&version=eq.' + row.version + '&select=id,version,editorial_status,updated_at', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }).then(function (res) {
              if (!res || !res.length) { report.conflicts.push(local.title); return; }
              if (itemHash(local) === sentHash) { local.editorialStatus = res[0].editorial_status; local.cloud = confirmed(res[0], itemHash(local), fieldHashes(local)); }
              else local.cloud = confirmed(res[0], sentHash, sentFields);
              report.pushed++;
            }, function (e) { report.errors.push('« ' + local.title + ' » : ' + e.message); });
          }
        });
      });
      return chain.then(function () {
        // Fiches supprimées en ligne : conservées localement, simplement détachées.
        project.items.forEach(function (it) { if (it.cloud && it.cloud.id && !seen[it.cloud.id]) { it.cloud = { deleted: true }; report.orphaned++; } });
        if (!canEdit(role)) return;
        var news = project.items.filter(function (it) { return !matched.has(it) && canWriteItem(role, commissions, it) && !it.cloud && (!it.archived || it.autoArchived) && String(it.title).trim() && !/\(version locale en conflit\)$/.test(it.title); });
        var c2 = Promise.resolve();
        news.forEach(function (it) {
          c2 = c2.then(async function () {
            if (project.items.indexOf(it) < 0) return;
            var sentHash = itemHash(it), sentFields = fieldHashes(it);
            if (opts.sending) opts.sending(it.id);
            var body = { title: it.title, payload: payloadOf(it, opts.embed), editorial_status: statusFor(it, role) === 'approved' ? 'review' : statusFor(it, role) };
            // Deux onglets qui découvrent la même fiche locale utilisent la même clé de création.
            if (opts.activityId) body.id = await opts.activityId(it.id);
            return api(ACT + '?select=id,version,editorial_status,updated_at', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(body) })
              .then(function (res) {
                if (!res || !res[0]) return;
                if (itemHash(it) === sentHash) { it.editorialStatus = res[0].editorial_status; it.cloud = confirmed(res[0], itemHash(it), fieldHashes(it)); }
                else it.cloud = confirmed(res[0], sentHash, sentFields);
                report.created++;
              }, function (e) { report.errors.push('« ' + it.title + ' » : ' + e.message); });
          });
        });
        return c2;
      });
    }).then(function () { return report; });
  }
  function onlyStatusChanged(local, row) {
    if (itemHash(Object.assign({}, local, { editorialStatus: row.editorial_status })) === local.cloud.hash) return true;
    var a = Object.assign({}, local); delete a.cloud; delete a.editorialStatus; delete a.updatedAt; delete a.version;
    var b = Object.assign({}, fromRow(row)); delete b.cloud; delete b.editorialStatus; delete b.updatedAt; delete b.version; b.id = a.id;
    return fnv(JSON.stringify(CSE.model.normalizeItem(a))) === fnv(JSON.stringify(CSE.model.normalizeItem(b)));
  }
  function internPhotos(it, opts, row) {
    if (!opts.intern) return Promise.resolve();
    return Promise.all((it.photos || []).map(function (p, i) {
      if (/^data:image\//.test(p)) return opts.intern(p).then(function (ref) {
        it.photos[i] = ref;
        var meta = row.payload && row.payload.photoMeta || {};
        var framing = meta[ref] || meta[p];
        if (framing) it.photoMeta[ref] = framing;
        if (ref !== p) delete it.photoMeta[p];
      }, function () { /* garde la data URL */ });
      return null;
    }));
  }

  /** Documents partagés : paramètres + catégories (administrateur) et MEL (rédacteurs). */
  function syncDocs(project, api, opts) {
    var role = opts.role, report = { pulled: 0, pushed: 0, conflicts: [], savedCopies: [], errors: [] };
    project.cloud = project.cloud || {};
    var meta = project.cloud.docs = project.cloud.docs || {};
    function withDesignMedia(payload, scope) {
      if (!opts.exportDesignMedia || !CSE.images || !CSE.images.designRefsOf) return payload;
      var media = opts.exportDesignMedia(CSE.images.refsOf ? CSE.images.refsOf(scope) : CSE.images.designRefsOf(scope));
      return Object.keys(media).length ? Object.assign({}, payload, { designMedia: media }) : payload;
    }
    function localDoc(id) {
      if (id === 'settings') return { kind: 'settings', payload: withDesignMedia({ settings: project.settings, categories: project.categories }, {settings:project.settings}) };
      var is = project.issues.find(function (issue) { return 'issue:' + issue.id === id; });
      if (is && !(is.cloudConflict && is.cloudConflict.localOnly)) return { kind: 'issue', payload: withDesignMedia(is, {issues:[is]}) };
    }
    function withReview(doc, original) {
      if (!opts.reviewManifest || doc.kind !== 'issue') return doc.payload;
      return Object.assign({},original || doc.payload,{reviewItems:opts.reviewManifest(project,doc.payload)});
    }
    function reviewChanged(row,loc) {
      return !!(opts.reviewManifest && loc && row.kind === 'issue' && canWriteIssue(role,opts.commissions) &&
        CSE.workflow.canonical(row.payload.reviewItems) !== CSE.workflow.canonical(opts.reviewManifest(project,loc.payload)));
    }
    function pushDoc(row,payload,hash) {
      return api(DOC+'?id=eq.'+encodeURIComponent(row.id)+'&version=eq.'+row.version+'&select=id,version', {
        method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({payload:payload})
      }).then(function (res) {
        if (!res || !res.length) report.conflicts.push(row.id+' (modification locale conservée ; relancer la synchronisation)');
        else { meta[row.id]={version:res[0].version,hash:hash}; report.pushed++; }
      },function (err) { report.errors.push(row.id+' : '+err.message); });
    }
    function localDocs() {
      var docs = { settings: localDoc('settings') };
      project.issues.forEach(function (is) {
        // Copie locale de récupération : visible dans Composer le MEL, jamais publiée sans décision.
        if (is.cloudConflict && is.cloudConflict.localOnly) return;
        docs['issue:' + is.id] = { kind: 'issue', payload: withDesignMedia(is,{issues:[is]}) };
      });
      return docs;
    }
    return readRows(api, DOC, 'id,kind,payload,version,updated_at').then(function (rows) {
      var chain = Promise.resolve();
      rows.forEach(function (row) {
        chain = chain.then(function () {
          var m = meta[row.id], loc = localDoc(row.id);
          if (m && m.localRemoved && !loc) return;
          var locHash = loc ? fnv(JSON.stringify(loc.payload)) : '';
          var localChanged = !!(m && loc && locHash !== m.hash);
          if (!m || !loc || row.version !== m.version) {
            // Cas 1 : deux postes se raccordent pour la première fois, avec le MÊME identifiant de MEL.
            // Cas 2 : la version distante a changé pendant que le bénévole travaillait.
            // Dans les deux cas, conserver une copie LOCALE avant toute substitution.
            if (opts.canPull && !opts.canPull()) { report.deferred = true; return; }
            var media = row.payload && row.payload.designMedia;
            return Promise.resolve(media && opts.importDesignMedia ? opts.importDesignMedia(media) : null).then(function(){
              if (opts.canPull && !opts.canPull()) { report.deferred = true; return; }
              var current = localDoc(row.id);
              var currentHash = current && fnv(JSON.stringify(current.payload));
              var source = Object.assign({},row.payload); delete source.reviewItems;
              if (current && (!m || currentHash !== m.hash) && fnv(JSON.stringify(source)) !== currentHash) {
                preserveDocumentConflict(project, row, current, report);
                report.conflicts.push(row.id === 'settings' ? 'Paramètres' : 'MEL ' + current.payload.week);
              }
              var clean = Object.assign({},row,{payload:Object.assign({},row.payload)});delete clean.payload.designMedia;
              applyDoc(project, clean);
              var updated = localDoc(row.id);
              meta[row.id] = { version: row.version, hash: fnv(JSON.stringify(updated ? updated.payload : row.payload)) };
              report.pulled++;
              if (reviewChanged(row,updated)) {
                return pushDoc(row,withReview(updated,row.payload),meta[row.id].hash);
              }
            });
          }
          if ((localChanged || reviewChanged(row,loc)) && mayWrite(row.kind, role, opts.commissions)) {
            return pushDoc(row,withReview(loc,localChanged ? null : row.payload),locHash);
          }
        });
      });
      return chain.then(function () {
        var remoteIds = {}; rows.forEach(function (r) { remoteIds[r.id] = 1; });
        var c2 = Promise.resolve();
        var docs = localDocs();
        Object.keys(docs).forEach(function (id) {
          var d = docs[id];
          if (remoteIds[id] || !mayWrite(d.kind, role, opts.commissions)) return;
          c2 = c2.then(function () {
            var sentHash = fnv(JSON.stringify(d.payload));
            return api(DOC + '?select=id,version', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ id: id, kind: d.kind, payload: withReview(d) }) })
              .then(function (res) { if (res && res[0]) { meta[id] = { version: res[0].version, hash: sentHash }; report.pushed++; } }, function (e) { report.errors.push(id + ' : ' + e.message); });
          });
        });
        return c2;
      });
    }).then(function () { return report; });
  }
  function mayWrite(kind, role, commissions) { return kind === 'settings' ? role === 'admin' : canWriteIssue(role, commissions); }
  function applyDoc(project, row) {
    if (row.kind === 'settings' && row.payload) {
      if (row.payload.settings) project.settings = CSE.model.normalizeSettings(row.payload.settings);
      if (row.payload.categories) project.categories = CSE.model.normalizeCategories(row.payload.categories);
    } else if (row.kind === 'issue' && row.payload) {
      var is = CSE.model.normalizeIssue(row.payload);
      var i = project.issues.findIndex(function (x) { return x.id === is.id; });
      if (i >= 0) project.issues[i] = is; else project.issues.push(is);
    }
  }
  function issueInSync(p,issue) {
    var meta=p.cloud && p.cloud.docs && p.cloud.docs['issue:'+issue.id];
    if (!meta) return false;
    var media=CSE.images.exportMap(CSE.images.refsOf({issues:[issue]}));
    var payload=Object.keys(media).length ? Object.assign({},issue,{designMedia:media}) : issue;
    return fnv(JSON.stringify(payload))===meta.hash;
  }
  return { matchesConfirmed:matchesConfirmed, issueInSync:issueInSync, fieldNames: fieldNames, compareItems: compareItems, mergeItem: mergeItem, isRecovery: isRecovery, remoteChanged: remoteChanged, canWriteItem: canWriteItem, canWriteIssue: canWriteIssue, itemHash: itemHash, syncItems: syncItems, syncDocs: syncDocs, canEdit: canEdit, canApprove: canApprove, statusFor: statusFor, payloadOf: payloadOf };
});
