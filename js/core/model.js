/* CSE Studio V9 · Modèle de données unifié.
 * - Une « fiche » (item) est saisie une seule fois dans la bibliothèque : activité, information,
 *   offre partenaire, calendrier de permanences, règlement ou page permanente.
 * - Un « MEL » (issue) référence les fiches par identifiant : aucune recopie, donc une fiche
 *   modifiée est à jour dans tous les MEL qui l'utilisent.
 * Toutes les fonctions normalize*() sont tolérantes : champs inconnus conservés, types corrigés. */
(function (root, factory) {
  'use strict';
  var mod = factory(root.CSE || {});
  root.CSE = root.CSE || {};
  root.CSE.model = mod;
  if (typeof module === 'object' && module.exports) module.exports = mod;
})(typeof window !== 'undefined' ? window : globalThis, function (CSE) {
  'use strict';
  var SCHEMA = 'cse-studio:v9';
  var PORTAL = 'https://cethaleslasmassy.portailce.com/';
  var CANVA = 'https://canva.link/rewv8gx5iilr8kz';

  var DEFAULT_CATEGORY_NAMES = ['Informations', 'Voyages', 'Week-ends', 'Sorties culturelles', 'Animations', 'Musique', 'Œnologie', 'Randonnées',
    'Sport', 'Sports mécaniques', 'Parapente', 'Couture', 'Dessin', 'La Ruche'];
  var PALETTE = ['#2F5DA8', '#1B7F79', '#7A4FD6', '#C2185B', '#E07A1F', '#8E44AD', '#8B1E3F', '#2E7D32', '#1565C0', '#C62828', '#00838F', '#AD1457', '#6D4C41', '#F9A825'];

  var TYPES = [
    { id: 'activity', label: 'Activité', hint: 'Voyage, week-end, sortie, spectacle, atelier, animation, sport…' },
    { id: 'info', label: 'Information', hint: 'Message administratif, rappel, procédure. Ni date ni tarif obligatoires.' },
    { id: 'partner', label: 'Offre partenaire', hint: 'Enseigne, offre, remise, code promo, échéance, lien.' },
    { id: 'calendar', label: 'Calendrier de permanences', hint: 'Permanences CSE, prêt de matériel… calendrier mensuel coloré.' },
    { id: 'page', label: 'Page permanente', hint: 'Ludothèque, service permanent : texte, visuel et lien réutilisés chaque semaine.' },
    { id: 'rules', label: 'Règlement / modalités', hint: 'Modalités d’inscription et règlement, toujours placés en fin de MEL.' }
  ];
  var EDITORIAL = [
    { id: 'auto', label: 'Automatique (selon les dates)' },
    { id: 'new', label: 'Nouveauté' },
    { id: 'ongoing', label: 'En cours' },
    { id: 'upcoming', label: 'À venir (programme)' },
    { id: 'permanent', label: 'Permanent' }
  ];
  var REG_STATUS = [
    { id: 'auto', label: 'Automatique (selon les dates d’inscription)' },
    { id: 'open', label: 'Inscriptions ouvertes' },
    { id: 'soon', label: 'Inscriptions prochainement' },
    { id: 'full', label: 'Complet' },
    { id: 'closed', label: 'Inscriptions closes' },
    { id: 'cancelled', label: 'Annulé' }
  ];
  var COUNTERS = [
    { id: '', label: 'Aucun compteur' },
    { id: 'long', label: 'Séjour long' },
    { id: 'short', label: 'Séjour court' },
    { id: 'france', label: 'Séjour FRANCE' }
  ];
  var DENSITIES = [
    { id: 'auto', label: 'Automatique' },
    { id: 'airy', label: 'Aéré' },
    { id: 'compact', label: 'Compact' }
  ];
  /* Calendrier V9.1 : trois états fixes. « Horaire particulier » porte un horaire libre par jour (dayHours). */
  var CAL_STATES = {
    open: { label: 'Ouvert', color: '#8BC34A' },
    special: { label: 'Horaire particulier', color: '#F7B05B' },
    closed: { label: 'Fermé', color: '#E5484D' }
  };
  /** Extrait l'horaire d'un ancien libellé V9 (« Permanence 13h–16h » → « 13h–16h »). */
  function hoursFromLabel(label) {
    var t = String(label || '').trim();
    var m = /^(?:permanences?|ouvertures?|ouvert|horaires?)\s*:?\s*(\d.*)$/i.exec(t);
    return m ? m[1].trim() : (/^\d/.test(t) ? t : '');
  }
  /** État d'un jour : {state:'open'|'special'|'closed', hours} ou null. Compatible avec les calendriers V9. */
  function calendarDay(cal, date) {
    var v = cal && cal.days ? cal.days[date] : null;
    if (!v || v === 'none') return null;
    var hours = cal.dayHours && cal.dayHours[date] ? String(cal.dayHours[date]) : '';
    if (v === 'open' || v === 'closed') return { state: v, hours: v === 'open' ? (hours || cal.openHours || '') : '' };
    if (v === 'special') return { state: 'special', hours: hours };
    var st = (cal.statuses || []).find(function (x) { return x.key === v; });
    return { state: 'special', hours: hours || hoursFromLabel(st && st.label) || (st ? st.label : '') };
  }
  /** Clic sur un jour : vide → Ouvert → Horaire particulier → Fermé → vide (les autres dates ne changent pas). */
  function cycleCalendarDay(cal, date, defaultHours) {
    cal.days = cal.days || {}; cal.dayHours = cal.dayHours || {};
    var cur = calendarDay(cal, date), order = ['none', 'open', 'special', 'closed'];
    var next = order[(order.indexOf(cur ? cur.state : 'none') + 1) % order.length];
    if (next === 'none') { delete cal.days[date]; delete cal.dayHours[date]; return null; }
    cal.days[date] = next;
    if (next === 'special') { if (!cal.dayHours[date] && String(defaultHours || '').trim()) cal.dayHours[date] = String(defaultHours).trim(); }
    else if (next !== 'special' && cur && cur.state === 'special') { /* l'horaire saisi est conservé en mémoire du jour */ }
    return next;
  }
  var DEFAULT_STATUSES = [
    { key: 'open', label: 'Permanence 13h–16h', color: '#8BC34A' },
    { key: 'short', label: 'Ouverture 14h30–16h', color: '#FFE45C' },
    { key: 'closed', label: 'Fermé', color: '#E5484D' }
  ];

  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function str(v, max) { var s = v === undefined || v === null ? '' : String(v); return max ? s.slice(0, max) : s; }
  function oneOf(v, list, def) { return list.some(function (x) { return (x.id !== undefined ? x.id : x) === v; }) ? v : def; }
  function bool(v) { return v === true || v === 'true' || v === 1; }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'cat';
  }

  /* ---------- Catégories ---------- */
  function defaultCategories(names) {
    return (names || DEFAULT_CATEGORY_NAMES).map(function (n, i) { return { id: 'cat-' + slug(n), name: n, color: PALETTE[i % PALETTE.length] }; });
  }
  /** Normalise la liste : identifiants uniques, noms non vides, « Informations » toujours en premier. */
  function normalizeCategories(list) {
    var out = [], seenId = {}, seenName = {};
    (Array.isArray(list) ? list : []).forEach(function (c, i) {
      var o = typeof c === 'string' ? { name: c } : (isObj(c) ? c : null);
      if (!o) return;
      var name = str(o.name).trim().replace(/\s+/g, ' ').slice(0, 45);
      if (!name || seenName[name.toLocaleLowerCase('fr')]) return;
      var id = str(o.id).trim() || 'cat-' + slug(name);
      while (seenId[id]) id = id + '-' + (i + 1);
      seenId[id] = 1; seenName[name.toLocaleLowerCase('fr')] = 1;
      var cat = { id: id, name: name, color: /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color.toUpperCase() : PALETTE[out.length % PALETTE.length] };
      if (o.icon && /^[a-z]{2,20}$/.test(o.icon)) cat.icon = o.icon;
      out.push(cat);
    });
    if (!out.length) out = defaultCategories();
    var info = out.findIndex(function (c) { return c.name.toLocaleLowerCase('fr') === 'informations'; });
    if (info > 0) out.unshift(out.splice(info, 1)[0]);
    if (info < 0) out.unshift({ id: 'cat-informations', name: 'Informations', color: PALETTE[0] });
    return out;
  }

  /* ---------- Paramètres du CSE ---------- */
  function defaultSettings() {
    return {
      orgName: 'CSE THALES LAS MASSY',
      appearance: { banner: defaultBanner(), colors: {}, labels: {} },
      melTitle: 'MEL DU CSE',
      portalUrl: PORTAL,
      canvaUrl: CANVA,
      planningUrl: '',
      planningLabel: 'Vue d’ensemble des activités du CSE : consultez le portail',
      footerNote: '',
      pricingModule: true,
      rates: [70, 65, 60, 55, 50, 45, 40, 35, 30, 25],
      rounding: { step: 'unit', mode: 'nearest' },
      newDays: 7,
      lastDays: 7,
      announceDays: 7,
      newMaxWeeks: 2,
      repoUrl: 'https://github.com/mGresset/CSE_Massy',
      siteUrl: 'https://mgresset.github.io/CSE_Massy/',
      composerUrl: 'https://mgresset.github.io/CSE_Massy/mel.html',
      defaultDensity: 'auto',
      numbering: false,
      qrCodes: false,
      referents: [],
      mentions: { calendar: '* Jours et horaires susceptibles de changer en fonction de l’actualité.', upcoming: 'Programmation prévisionnelle : les dates et modalités peuvent évoluer.' }
    };
  }
  function defaultBanner() { return { src: 'assets/bandeau-cse.jpg', height: 176.25, fit: 'stretch', fx: 50, fy: 50, visible: true }; }
  function designImage(v) {
    v = str(v).trim();
    return /^(img:[a-z0-9_-]+|assets\/[a-z0-9_./-]+)$/i.test(v) && v.indexOf('..') < 0 || /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(v) ? v : '';
  }
  function numberRange(v, min, max, fallback) { var n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; }
  function normalizeBanner(raw) {
    var o = isObj(raw) ? raw : {}, d = defaultBanner();
    return { src: designImage(o.src) || d.src, height: numberRange(o.height, 35, 176.25, d.height), fit: oneOf(o.fit, ['stretch', 'cover', 'contain'], d.fit), fx: numberRange(o.fx, 0, 100, 50), fy: numberRange(o.fy, 0, 100, 50), visible: o.visible !== false };
  }
  function normalizeAppearance(raw) {
    var o = isObj(raw) ? raw : {}, colors = {}, labels = {};
    Object.keys(isObj(o.colors) ? o.colors : {}).slice(0, 40).forEach(function (k) { if (/^#[0-9a-f]{6}$/i.test(k) && /^#[0-9a-f]{6}$/i.test(o.colors[k])) colors[k.toUpperCase()] = o.colors[k].toUpperCase(); });
    Object.keys(isObj(o.labels) ? o.labels : {}).slice(0, 80).forEach(function (k) { if (k && k.length <= 160 && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') labels[k] = str(o.labels[k], 200); });
    return { banner: normalizeBanner(o.banner), colors: colors, labels: labels };
  }
  function normalizeVisualEdits(raw) {
    var result = {};
    Object.keys(isObj(raw) ? raw : {}).slice(0, 500).forEach(function (k) {
      var e = raw[k]; if (!/^\d+:\d+$/.test(k) || !isObj(e) || typeof e.match !== 'string') return;
      var v = { match: str(e.match, 120), hidden: e.hidden === true };
      if (typeof e.text === 'string') v.text = str(e.text, 12000);
      if (designImage(e.src)) v.src = designImage(e.src);
      if (['cover','contain','stretch'].indexOf(e.fit) >= 0) v.fit = e.fit;
      if (['left','center','right','justify'].indexOf(e.align) >= 0) v.align = e.align;
      if (typeof e.bold === 'boolean') v.bold = e.bold;
      if (/^#[0-9a-f]{6}$/i.test(e.color)) v.color = e.color;
      ['x','y','w','h','size','fx','fy'].forEach(function (f) { if (e[f] !== '' && e[f] != null && Number.isFinite(Number(e[f]))) v[f] = Number(e[f]); });
      result[k] = v;
    });
    return result;
  }
  function normalizeSettings(s) {
    var d = defaultSettings(), o = isObj(s) ? s : {};
    var out = Object.assign({}, d, o);
    out.appearance = normalizeAppearance(o.appearance);
    out.rates = Array.from({ length: 10 }, function (_, i) {
      var v = Array.isArray(o.rates) ? Number(o.rates[i]) : NaN;
      return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d.rates[i];
    });
    out.rounding = Object.assign({}, d.rounding, isObj(o.rounding) ? o.rounding : {});
    out.rounding.step = oneOf(out.rounding.step, ['cent', 'half', 'unit', 'five'], 'unit');
    out.rounding.mode = oneOf(out.rounding.mode, ['nearest', 'down', 'up'], 'nearest');
    out.pricingModule = o.pricingModule === undefined ? true : bool(o.pricingModule);
    out.numbering = bool(o.numbering);
    out.qrCodes = bool(o.qrCodes);
    out.newDays = clampInt(o.newDays, 0, 90, d.newDays);
    out.lastDays = clampInt(o.lastDays, 1, 31, d.lastDays);
    out.announceDays = clampInt(o.announceDays, 0, 365, d.announceDays);
    out.newMaxWeeks = clampInt(o.newMaxWeeks, 1, 8, d.newMaxWeeks);
    out.defaultDensity = oneOf(o.defaultDensity, DENSITIES, 'auto');
    out.referents = normalizeContacts(o.referents);
    out.mentions = Object.assign({}, d.mentions, isObj(o.mentions) ? o.mentions : {});
    ['orgName', 'melTitle', 'portalUrl', 'canvaUrl', 'planningUrl', 'planningLabel', 'footerNote', 'repoUrl', 'siteUrl', 'composerUrl'].forEach(function (k) { out[k] = str(out[k], 400); });
    return out;
  }
  function clampInt(v, a, b, def) { var n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : def; }

  function normalizeContacts(list) {
    return (Array.isArray(list) ? list : []).slice(0, 20).map(function (c) {
      c = isObj(c) ? c : { name: str(c) };
      return { name: str(c.name, 90).trim(), email: str(c.email, 140).trim(), phone: str(c.phone, 40).trim(), role: str(c.role, 80).trim() };
    }).filter(function (c) { return c.name || c.email || c.phone; });
  }

  /* ---------- Fiches ---------- */
  function blankItem(type) {
    var now = new Date().toISOString();
    return {
      id: uid('fiche'), type: oneOf(type, TYPES, 'activity'),
      title: '', subtitle: '', categoryId: type === 'info' || type === 'rules' || type === 'calendar' || type === 'page' ? 'cat-informations' : '',
      editorial: 'auto', melSection: 'auto', regStatus: 'auto', forceLast: false, excludeLast: false,
      summary: '', description: '', program: '', highlights: '',
      location: '', address: '',
      dateStart: '', dateEnd: '', timeStart: '', timeEnd: '',
      regStart: '', regEnd: '', regInfo: '', commission: '', melPublishFrom: '', melPublishMode: 'auto',
      contacts: [], audience: '', minAge: '', minPart: '', maxPart: '',
      notes: '', conditions: '', transport: '', lodging: '', carbon: '',
      photos: [],
      pricing: { enabled: false, mode: 'tranches', outside: '', percent: '', fixed: '', manual: [], overrides: {}, label: '', notes: '' },
      points: { value: '', counter: '' },
      link: { type: type === 'calendar' ? 'none' : 'portal', url: '', label: 'Plus d’infos' },
      partner: { offer: '', amount: '', code: '', validUntil: '' },
      calendar: { month: '', days: {}, dayHours: {}, openHours: '13h–16h', statuses: DEFAULT_STATUSES.map(function (s) { return Object.assign({}, s); }), service: '', hours: '', catalogUrl: '', catalogLabel: 'Catalogue', note: '' },
      template: 'auto', density: 'auto',
      archived: false, editorialStatus: 'draft',
      createdAt: now, updatedAt: now, version: 1
    };
  }
  var TEXT_FIELDS = { title: 160, subtitle: 200, summary: 1200, description: 6000, program: 4000, highlights: 2000, location: 200, address: 300,
    regInfo: 1500, audience: 200, notes: 1500, conditions: 1500, transport: 600, lodging: 600, carbon: 80, minAge: 40, minPart: 10, maxPart: 10,
    timeStart: 10, timeEnd: 10 };
  var DATE_FIELDS = ['dateStart', 'dateEnd', 'regStart', 'regEnd'];

  /** Cadrage des photos (V10) : { [référence]: { fit: 'cover'|'contain', fx, fy (0–100), alt, source } }. */
  function normalizePhotoMeta(raw, photos) {
    var out = {};
    if (!isObj(raw)) return out;
    (photos || []).forEach(function (ref) {
      var m = raw[ref];
      if (!isObj(m)) return;
      var e = {};
      if (m.fit === 'contain' || m.fit === 'cover') e.fit = m.fit;
      ['fx', 'fy'].forEach(function (k) { var n = Number(m[k]); if (Number.isFinite(n)) e[k] = Math.max(0, Math.min(100, Math.round(n))); });
      if (m.alt) e.alt = str(m.alt, 200);
      if (m.source && /^https?:\/\//i.test(String(m.source))) e.source = str(m.source, 600);
      if (Object.keys(e).length) out[ref] = e;
    });
    return out;
  }
  function isRecoveryItem(it) {
    return !!(it.cloud && it.cloud.conflictOf || !(it.cloud && it.cloud.id) && / \(version locale en conflit\)$/.test(it.title));
  }
  function normalizeItem(raw) {
    var o = isObj(raw) ? raw : {};
    var b = blankItem(o.type);
    var it = Object.assign({}, b, o);
    it.id = str(o.id).trim() || b.id;
    it.type = oneOf(o.type, TYPES, 'activity');
    Object.keys(TEXT_FIELDS).forEach(function (k) { it[k] = str(it[k], TEXT_FIELDS[k]); });
    DATE_FIELDS.forEach(function (k) { it[k] = /^\d{4}-\d{2}-\d{2}$/.test(str(o[k])) ? o[k] : ''; });
    it.categoryId = str(o.categoryId).trim() || b.categoryId;
    it.editorial = oneOf(o.editorial, EDITORIAL, 'auto');
    // Placement éditorial optionnel, distinct de la catégorie d'activité.
    it.melSection = oneOf(o.melSection, ['auto', 'important', 'announcements', 'planning'], 'auto');
    it.regStatus = oneOf(o.regStatus, REG_STATUS, 'auto');
    it.commission = str(o.commission === undefined ? (o.sourceImport || {}).commission : o.commission, 120).trim();
    it.melPublishMode = oneOf(o.melPublishMode, ['auto', 'open', 'early', 'hidden'], 'auto');
    it.melPublishFrom = CSE.dates && CSE.dates.isValid(o.melPublishFrom) ? o.melPublishFrom : '';
    it.forceLast = bool(o.forceLast); it.excludeLast = bool(o.excludeLast);
    it.contacts = normalizeContacts(o.contacts);
    it.photos = (Array.isArray(o.photos) ? o.photos : []).map(function (p) { return str(p).trim(); }).filter(Boolean).slice(0, 6);
    it.photoMeta = normalizePhotoMeta(o.photoMeta, it.photos);
    var pr = isObj(o.pricing) ? o.pricing : {};
    it.pricing = Object.assign({}, b.pricing, pr);
    it.pricing.enabled = bool(pr.enabled);
    it.pricing.mode = oneOf(pr.mode, ['tranches', 'manual', 'subsidy', 'participation', 'fixed', 'single'], 'tranches');
    ['outside', 'percent', 'fixed', 'label', 'notes'].forEach(function (k) { it.pricing[k] = str(it.pricing[k], k === 'notes' ? 400 : 120); });
    it.pricing.manual = (Array.isArray(pr.manual) ? pr.manual : []).slice(0, 10).map(function (v) { return str(v, 12); });
    it.pricing.overrides = isObj(pr.overrides) ? pr.overrides : {};
    var pt = isObj(o.points) ? o.points : {};
    it.points = { value: str(pt.value, 10).replace(/[^\d.,]/g, ''), counter: oneOf(pt.counter, COUNTERS, '') };
    var ln = isObj(o.link) ? o.link : {};
    it.link = { type: oneOf(ln.type, ['portal', 'custom', 'none'], it.type === 'calendar' ? 'none' : 'portal'), url: str(ln.url, 600).trim(), label: str(ln.label === undefined ? 'Plus d’infos' : ln.label, 60) };
    var pa = isObj(o.partner) ? o.partner : {};
    it.partner = { offer: str(pa.offer, 300), amount: str(pa.amount, 40), code: str(pa.code, 60), validUntil: /^\d{4}-\d{2}-\d{2}$/.test(str(pa.validUntil)) ? pa.validUntil : '' };
    var ca = isObj(o.calendar) ? o.calendar : {};
    it.calendar = Object.assign({}, b.calendar, ca);
    it.calendar.month = /^\d{4}-\d{2}$/.test(str(ca.month)) ? ca.month : '';
    it.calendar.days = isObj(ca.days) ? Object.keys(ca.days).reduce(function (acc, k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && ca.days[k] && ca.days[k] !== 'none') acc[k] = str(ca.days[k], 20); return acc; }, {}) : {};
    it.calendar.statuses = (Array.isArray(ca.statuses) && ca.statuses.length ? ca.statuses : DEFAULT_STATUSES).slice(0, 6).map(function (s, i) {
      return { key: str(s.key).trim() || 'st' + i, label: str(s.label, 80), color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : DEFAULT_STATUSES[i % 3].color };
    });
    ['service', 'hours', 'catalogUrl', 'catalogLabel', 'note'].forEach(function (k) { it.calendar[k] = str(it.calendar[k], 400); });
    // V9.1 : horaires du jour et horaire standard ; reprise explicite des anciens statuts personnalisés (statuses conservés).
    it.calendar.dayHours = isObj(ca.dayHours) ? Object.keys(ca.dayHours).reduce(function (acc, k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && str(ca.dayHours[k]).trim()) acc[k] = str(ca.dayHours[k], 60).trim(); return acc; }, {}) : {};
    if (ca.openHours === undefined) {
      var openSt = it.calendar.statuses.find(function (x) { return x.key === 'open'; });
      it.calendar.openHours = openSt ? hoursFromLabel(openSt.label) : '';
    } else it.calendar.openHours = str(ca.openHours, 60);
    Object.keys(it.calendar.days).forEach(function (k) {
      var v = it.calendar.days[k];
      if (v === 'open' || v === 'closed' || v === 'special') return;
      var st = it.calendar.statuses.find(function (x) { return x.key === v; });
      if (!it.calendar.dayHours[k]) { var hh = hoursFromLabel(st && st.label) || (st ? st.label : ''); if (hh) it.calendar.dayHours[k] = hh; }
      it.calendar.days[k] = 'special';
    });
    it.template = str(o.template || 'auto', 40);
    it.density = oneOf(o.density, DENSITIES, 'auto');
    it.archived = bool(o.archived);
    it.editorialStatus = oneOf(o.editorialStatus, ['draft', 'review', 'approved'], 'draft');
    it.createdAt = str(o.createdAt) || b.createdAt;
    it.updatedAt = str(o.updatedAt) || it.createdAt;
    it.version = clampInt(o.version, 1, 1e9, 1);
    return it;
  }

  /* ---------- MEL ---------- */
  var PAGE_KINDS = ['cover', 'item', 'news', 'last', 'upcoming'];
  function blankPage(kind, extra) {
    var p = { id: uid('page'), kind: oneOf(kind, PAGE_KINDS, 'item'), itemId: '', template: 'auto', density: 'auto', included: true, split: 'auto', opts: {} };
    if (p.kind === 'cover') p.opts = { important: { label: 'Important', title: '', text: '' }, mustSee: { auto: true, text: '' }, newsAuto: true, newsIds: [], editorial: '', extraNotes: [], showPlanning: true };
    if (p.kind === 'news') p.opts = { auto: true, ids: [], categoryId: '', title: 'Les nouveautés de la semaine', subtitle: '' };
    if (p.kind === 'last') p.opts = { auto: true, ids: [], categoryId: '', title: 'Dernière chance !', subtitle: '' };
    if (p.kind === 'upcoming') p.opts = { style: 'list', auto: true, categoryId: '', from: '', to: '', rows: [], title: 'Programme des prochaines activités', subtitle: '', note: '' };
    return Object.assign(p, extra || {});
  }
  function normalizePage(raw) {
    var o = isObj(raw) ? raw : {};
    var b = blankPage(o.kind);
    var p = Object.assign({}, b, o);
    p.id = str(o.id).trim() || b.id;
    p.kind = b.kind;
    p.itemId = str(o.itemId);
    p.template = str(o.template || 'auto', 40);
    p.density = oneOf(o.density, DENSITIES, 'auto');
    p.included = o.included !== false;
    p.split = o.split === true || o.split === 'force' ? 'force' : o.split === 'off' ? 'off' : 'auto';
    p.opts = Object.assign({}, b.opts, isObj(o.opts) ? o.opts : {});
    if (p.kind === 'cover') p.opts.extraNotes = (Array.isArray(p.opts.extraNotes) ? p.opts.extraNotes : []).slice(0, 4).map(function (s) { return str(s, 280).trim(); }).filter(Boolean);
    if (Array.isArray(p.opts.ids)) p.opts.ids = p.opts.ids.map(String).slice(0, 24);
    if (Array.isArray(p.opts.newsIds)) p.opts.newsIds = p.opts.newsIds.map(String).slice(0, 4);
    if (Array.isArray(p.opts.rows)) p.opts.rows = p.opts.rows.slice(0, 120).map(function (r) {
      r = isObj(r) ? r : {};
      var row = { date: str(r.date, 10), title: str(r.title, 160), location: str(r.location, 120), type: str(r.type || r.status, 80) };
      if (r.dateEnd) row.dateEnd = str(r.dateEnd, 10);
      if (r.status && r.type) row.status = str(r.status, 80);
      if (r.itemId) row.itemId = str(r.itemId, 80);
      return row;
    });
    if (p.opts.banner) p.opts.banner = normalizeBanner(p.opts.banner);
    if (p.opts.visualEdits) p.opts.visualEdits = normalizeVisualEdits(p.opts.visualEdits);
    if (p.opts.override !== undefined && !isObj(p.opts.override)) delete p.opts.override;
    return p;
  }
  function blankIssue(refDate) {
    var D = CSE.dates;
    var ref = refDate || (D ? D.todayParis() : new Date().toISOString().slice(0, 10));
    var wk = D ? D.isoWeek(ref) : { week: 1, year: 2026 };
    var now = new Date().toISOString();
    return { id: uid('mel'), refDate: ref, week: wk.week, year: wk.year, title: '', numbering: false, status: 'draft', pages: [], suppressed: [], newSeen: {}, createdAt: now, updatedAt: now, version: 1 };
  }
  function setIssueWeek(issue, weekDate) {
    var d = CSE.dates, week = d.isoWeek(weekDate);
    if (!week) return;
    issue.week = week.week;
    issue.year = week.year;
    issue.refDate = d.sendFriday(weekDate);
  }
  function weeklyIssue(weekDate) {
    var issue = blankIssue();
    setIssueWeek(issue, weekDate);
    return issue;
  }
  function normalizeIssue(raw) {
    var o = isObj(raw) ? raw : {};
    var b = blankIssue(CSE.dates.isValid(o.refDate) ? o.refDate : '');
    var is = Object.assign({}, b, o);
    delete is.reviewItems;
    is.id = str(o.id).trim() || b.id;
    is.refDate = CSE.dates.isValid(o.refDate) ? o.refDate : b.refDate;
    is.week = clampInt(o.week, 1, 53, b.week);
    is.year = clampInt(o.year, 2000, 2100, b.year);
    is.title = str(o.title, 120);
    is.numbering = bool(o.numbering);
    is.pages = (Array.isArray(o.pages) ? o.pages : []).slice(0, 300).map(normalizePage);
    is.scheduleEnabled = o.scheduleEnabled === true;
    is.scheduleParked = (Array.isArray(o.scheduleParked) ? o.scheduleParked : []).slice(0, 300).map(normalizePage);
    is.suppressed = (Array.isArray(o.suppressed) ? o.suppressed : []).slice(0, 300).map(function (x) { return str(x, 150); });
    // V10 : statut éditorial du numéro, historique des nouveautés, instantané du MEL publié.
    is.status = oneOf(o.status, ['draft', 'review', 'validated', 'published', 'archived'], 'draft');
    is.newSeen = isObj(o.newSeen) ? Object.keys(o.newSeen).reduce(function (acc, k) { if (/^\d{4}-\d{2}-\d{2}$/.test(str(o.newSeen[k]))) acc[str(k, 80)] = o.newSeen[k]; return acc; }, {}) : {};
    if (isObj(o.snapshot)) {
      var sn = o.snapshot;
      is.snapshot = { frozenAt: str(sn.frozenAt), refDate: str(sn.refDate) || is.refDate, pages: (Array.isArray(sn.pages) ? sn.pages : []).map(normalizePage),
        items: (Array.isArray(sn.items) ? sn.items : []).map(normalizeItem), categories: normalizeCategories(sn.categories), settings: normalizeSettings(sn.settings), newSeen: isObj(sn.newSeen) ? sn.newSeen : {} };
    } else delete is.snapshot;
    if (is.status === 'published' && !is.snapshot) is.status = 'validated'; // un MEL « publié » sans instantané n'est pas figé
    if (Array.isArray(o.previousSnapshots)) is.previousSnapshots = o.previousSnapshots.slice(-3); else delete is.previousSnapshots;
    is.sourceIssueId = str(o.sourceIssueId, 80);
    if (!isObj(o.diffReport)) delete is.diffReport;
    is.version = clampInt(o.version, 1, 1e9, 1);
    return is;
  }

  /* ---------- Projet complet ---------- */
  function blankProject() {
    return { schema: SCHEMA, settings: defaultSettings(), categories: defaultCategories(), items: [], issues: [], activeIssueId: '' };
  }
  function normalizeProject(raw) {
    var o = isObj(raw) ? raw : {};
    var p = { schema: SCHEMA };
    p.settings = normalizeSettings(o.settings);
    p.categories = normalizeCategories(o.categories);
    var seen = {};
    p.items = (Array.isArray(o.items) ? o.items : []).map(normalizeItem).filter(function (it) { if (seen[it.id]) { it.id = uid('fiche'); } seen[it.id] = 1; return true; });
    p.issues = (Array.isArray(o.issues) ? o.issues : []).map(normalizeIssue);
    p.activeIssueId = str(o.activeIssueId);
    if (o.legacy) p.legacy = o.legacy;
    if (isObj(o.migration)) p.migration = o.migration;
    if (isObj(o.cloud)) p.cloud = o.cloud;
    if (isObj(o.workflow) && isObj(o.workflow.items) && isObj(o.workflow.issues)) p.workflow = o.workflow;
    p.trash = (Array.isArray(o.trash) ? o.trash : []).filter(function (t) { return isObj(t) && isObj(t.item); }).map(function (t) { return { at: str(t.at), item: normalizeItem(t.item) }; });
    // Catégories référencées mais absentes : recréées pour ne rien perdre.
    p.items.forEach(function (it) {
      if (it.categoryId && !p.categories.some(function (c) { return c.id === it.categoryId; })) {
        p.categories.push({ id: it.categoryId, name: it.categoryId.replace(/^cat-/, '').replace(/-/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }), color: PALETTE[p.categories.length % PALETTE.length] });
      }
    });
    return p;
  }

  function categoryOf(project, item) {
    var id = item && item.categoryId;
    return (project.categories || []).find(function (c) { return c.id === id; }) || null;
  }
  function categoryName(project, item) { var c = categoryOf(project, item); return c ? c.name : ''; }

  return {
    SCHEMA: SCHEMA, PORTAL: PORTAL, CANVA: CANVA, DEFAULT_CATEGORY_NAMES: DEFAULT_CATEGORY_NAMES, PALETTE: PALETTE, TYPES: TYPES, EDITORIAL: EDITORIAL,
    REG_STATUS: REG_STATUS, COUNTERS: COUNTERS, DENSITIES: DENSITIES, DEFAULT_STATUSES: DEFAULT_STATUSES, PAGE_KINDS: PAGE_KINDS,
    CAL_STATES: CAL_STATES, calendarDay: calendarDay, hoursFromLabel: hoursFromLabel, cycleCalendarDay: cycleCalendarDay,
    uid: uid, slug: slug, defaultCategories: defaultCategories, normalizeCategories: normalizeCategories, defaultSettings: defaultSettings,
    defaultBanner: defaultBanner, normalizeBanner: normalizeBanner, normalizeAppearance: normalizeAppearance, normalizeVisualEdits: normalizeVisualEdits,
    normalizeSettings: normalizeSettings, normalizeContacts: normalizeContacts, isRecoveryItem: isRecoveryItem, blankItem: blankItem, normalizeItem: normalizeItem,
    blankPage: blankPage, normalizePage: normalizePage, blankIssue: blankIssue, weeklyIssue: weeklyIssue, setIssueWeek: setIssueWeek, normalizeIssue: normalizeIssue,
    blankProject: blankProject, normalizeProject: normalizeProject, categoryOf: categoryOf, categoryName: categoryName
  };
});
