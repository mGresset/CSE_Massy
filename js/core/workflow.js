/* Suivi d'un numéro et données de travail conservées uniquement sur cet appareil. */
(function (root) {
  'use strict';
  var C = root.CSE, actor = 'Cet appareil';
  function canonical(value) {
    return JSON.stringify(value, function (_, v) {
      return v && typeof v === 'object' && !Array.isArray(v) ?
        Object.fromEntries(Object.keys(v).sort().map(function (k) { return [k,v[k]]; })) : v;
    });
  }
  function stamp(v) {
    var s = canonical(v), n = 2166136261;
    for (var i=0; i<s.length; i++) n = Math.imul(n ^ s.charCodeAt(i),16777619);
    return (n>>>0).toString(36) + '-' + s.length;
  }
  function manifest(p, issue) {
    var view=C.compose.issueView(p,issue), layout=view.issue.pages;
    if (issue.scheduleEnabled && !view.frozen && issue.status!=='archived') {
      layout=C.compose.refreshScheduled(view.project,Object.assign({},view.issue));
    }
    var pages=layout.filter(function (pg) { return pg.included!==false; });
    var direct = new Map(), items = new Map(view.project.items.map(function (it) { return [it.id,it]; }));
    pages.forEach(function (pg) {
      if (pg.kind !== 'item') return;
      var layouts = direct.get(pg.itemId) || [];
      layouts.push([pg.template,pg.density,pg.split,pg.opts]); direct.set(pg.itemId,layouts);
    });
    return C.compose.usedItemIds(view.project,Object.assign({},view.issue,{pages:pages})).sort().map(function (id) {
      var it = items.get(id), source = {id:id,layout:stamp([issue.week,issue.year,issue.refDate,direct.get(id) || []])};
      if (it && it.cloud && it.cloud.id) source.cloudId=it.cloud.id;
      if (view.frozen && it) {
        source.frozen = String(it.cloud && it.cloud.version && C.cloudSync.matchesConfirmed(it) ? it.cloud.version : stamp(fields(it)));
        source.commission = it.commission || '';
      }
      return source;
    });
  }
  function fields(it) {
    var values = Object.create(null);
    Object.keys(C.cloudSync.fieldNames).forEach(function (k) {
      values[k] = k === 'photos' ? (it.photos || []).map(function (ref) {
        return {image:stamp(ref),cadrage:(it.photoMeta || {})[ref] || null};
      }) : it[k] == null ? null : it[k];
    });
    if (it.autoArchived) values.archived=false;
    return JSON.parse(JSON.stringify(values));
  }
  function records(p) { return p.workflow || (p.workflow = {items:{},issues:{}}); }
  // Préfixer les identifiants importés pour les distinguer des propriétés natives d'un objet.
  function bucket(p, type, id, readOnly) {
    var key='id:'+id, all=p.workflow && p.workflow[type];
    if (all && all[key]) return all[key];
    var empty=type==='items' ? {comments:[],history:[]} : {ready:{},sent:null};
    if (!readOnly) records(p)[type][key]=empty;
    return empty;
  }
  var previousProject, baseline;
  function observe(p, record) {
    if (!p) return;
    var next = new Map();
    p.items.forEach(function (it) {
      var values = fields(it), before = previousProject === p && baseline && baseline.get(it.id);
      if (record && previousProject === p) {
        var changes = {};
        if (!before) changes.created = [null,it.title];
        else Object.keys(values).forEach(function (k) {
          if (canonical(before[k]) !== canonical(values[k])) changes[k] = [before[k],values[k]];
        });
        if (Object.keys(changes).length) bucket(p,'items',it.id).history.unshift({author:actor,at:new Date().toISOString(),changes:changes});
      }
      next.set(it.id,values);
    });
    (p.trash || []).forEach(function (entry) {
      var it=entry.item;
      if (!next.has(it.id)) next.set(it.id,previousProject===p && baseline.get(it.id) || fields(it));
    });
    previousProject = p; baseline = next;
  }
  function localIssue(p,issue) {
    var saved = bucket(p,'issues',issue.id,true), view = C.compose.issueView(p,issue), groups = new Map();
    if (saved.sent) return {groups:saved.sent.groups,sent:saved.sent};
    var items = new Map(view.project.items.map(function (it) { return [it.id,it]; }));
    manifest(p,issue).forEach(function (s) {
      var it = items.get(s.id), label = it && it.commission || '', key = label.trim().toLowerCase();
      var group = groups.get(key) || {key:key,label:label,count:0,available:true,parts:[],ids:[]};
      group.count++; group.available = group.available && !!it;
      group.ids.push(s.id);
      group.parts.push([s.id,s.layout,it && it.updatedAt,it && stamp(fields(it))]); groups.set(key,group);
    });
    var rows = Array.from(groups.values()).sort(function (a,b) { return a.key.localeCompare(b.key,'fr'); });
    rows.forEach(function (g) {
      g.signature = stamp(g.parts); delete g.parts;
      var r = saved.ready['team:'+g.key];
      g.ready = !!r && r.signature === g.signature; g.at = r && r.at; g.author = r && r.author;
    });
    return {version:stamp([issue.week,issue.year,issue.title,issue.pages,issue.updatedAt,rows]),groups:rows,sent:null};
  }
  function localWrite(p,issue,args) {
    var saved = bucket(p,'issues',issue.id), state = localIssue(p,issue);
    if (saved.sent) {
      if (args.team!==undefined || saved.sent.date!==args.sent_on) throw Error('Envoi déjà consigné le '+C.dates.fmtDay(saved.sent.date)+'.');
      return;
    }
    if (args.team !== undefined) {
      var g = state.groups.find(function (g) { return g.key === args.team; });
      if (!g || !g.available || g.signature !== args.expected) throw Error('La sélection a changé. Relisez les fiches.');
      if (!g.ready) saved.ready['team:'+g.key] = {signature:g.signature,at:new Date().toISOString(),author:actor};
    } else {
      if (args.expected_version !== state.version || state.groups.some(function (g) { return !g.available; })) throw Error('Le numéro a changé. Actualisez son suivi.');
      if (!C.dates.isValid(args.sent_on) || args.sent_on > C.dates.todayParis()) throw Error('Vérifiez la date réelle d’envoi.');
      saved.sent = {date:args.sent_on,at:new Date().toISOString(),author:actor,issue:issue.id,week:issue.week,year:issue.year,title:issue.title,groups:state.groups};
    }
  }
  function localComment(p,id,args) {
    var rows = bucket(p,'items',id).comments;
    if (rows.some(function (x) { return x.id === args.entry; })) return;
    var parent = rows.find(function (r) { return r.id === args.thread && !r.parent; });
    if (args.thread && !parent) throw Error('Discussion introuvable.');
    if (args.action === 'resolve' && parent) {
      if (!parent.resolved_at) { parent.resolved_at = new Date().toISOString(); parent.resolved_by = actor; }
      return;
    }
    var body = (args.message || '').trim();
    if (parent && parent.resolved_at || !body || body.length>2000) throw Error('Vérifiez le commentaire et l’état de la discussion.');
    rows.push({id:args.entry,parent:args.thread,body:body,at:new Date().toISOString(),author:actor});
  }
  C.workflow = {manifest:manifest,canonical:canonical,observe:observe,item:function (p,id) { return bucket(p,'items',id,true); },
    issue:localIssue,write:localWrite,comment:localComment};
})(typeof window !== 'undefined' ? window : globalThis);

