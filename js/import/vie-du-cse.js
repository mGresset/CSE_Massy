/* CSE Studio V11 — Importeur des diapositives « Vie du CSE ».
 * Lit un .pptm/.pptx comme une archive OOXML ; aucune macro n'est exécutée.
 * Exploite les index p:ph des zones de saisie du modèle de réunion.
 * Zéro OCR ; le modèle de travail est différent de la diapositive de diffusion.
 */
(function (root, factory) {
  'use strict';
  var mod = factory(root.CSE || {}, root);
  root.CSE = root.CSE || {};
  root.CSE.vieImporter = mod;
  if (typeof module === 'object' && module.exports) module.exports = mod;
})(typeof window !== 'undefined' ? window : globalThis, function (CSE, G) {
  'use strict';
  var FIELDS = {
    13: 'description', 14: 'title', 15: 'dates', 16: 'commission',
    17: 'totalCost', 18: 'cseBudget', 19: 'outside', 20: 'financing',
    21: 'tariffInfo', 22: 'comments', 23: 'regPeriod', 24: 'deadline',
    29: 'minPart', 30: 'maxPart', 31: 'conditions'
  };
  var FIELD_LABELS = {
    title: 'Nom de l’activité', commission: 'Commission', dates: 'Dates', description: 'Descriptif de l’activité',
    totalCost: 'Coût total', cseBudget: 'Budget prévu pour le CSE', outside: 'Prix extérieur par personne',
    financing: 'Financement', tariffInfo: 'Tarifs et autres informations', comments: 'Commentaires de réunion',
    regPeriod: 'Période d’inscription', deadline: 'Limite d’inscription / d’annulation prestataire',
    minPart: 'Participants minimum', maxPart: 'Participants maximum', conditions: 'Conditions d’inscription'
  };
  var MAX_FILE = 35 * 1024 * 1024, MAX_IMAGE = 14 * 1024 * 1024, MAX_SLIDES = 250;
  var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  function entities(s) {
    return String(s || '').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, function (whole, m) {
      var e = ENTITIES[m.toLowerCase()];
      if (e !== undefined) return e;
      if (m.charAt(0) !== '#') return whole;
      var n = m.charAt(1).toLowerCase() === 'x' ? parseInt(m.slice(2), 16) : parseInt(m.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    });
  }
  function plain(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function attr(xml, name) {
    var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var m = new RegExp('(?:^|\\s|<)' + escaped + '="([^"]*)"').exec(xml || '');
    return m ? entities(m[1]) : '';
  }
  function paragraphs(xml) {
    var out = [], pRe = /<a:p(?:\s[^>]*)?>([\s\S]*?)<\/a:p>/g, p;
    while ((p = pRe.exec(xml))) {
      var line = '', m, textRe = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g;
      while ((m = textRe.exec(p[1]))) line += entities(m[1]);
      line = line.replace(/\s+/g, ' ').trim();
      if (line) out.push(line);
    }
    if (!out.length) {
      var t = [], tRe = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g, m2;
      while ((m2 = tRe.exec(xml))) t.push(entities(m2[1]));
      if (t.length) out.push(t.join(' '));
    }
    return out.join('\n');
  }
  function placeholderIndex(xml) {
    var m = /<p:ph(?=[\s/>])([^>]*)\/?\s*>/.exec(xml);
    return m ? Number(attr(m[1], 'idx')) : -1;
  }
  function box(xml) {
    var off = /<a:off\s+([^>]*)\/?\s*>/.exec(xml), ext = /<a:ext\s+([^>]*)\/?\s*>/.exec(xml);
    if (!off || !ext) return null;
    return { x: Number(attr(off[1], 'x')) || 0, y: Number(attr(off[1], 'y')) || 0,
      w: Number(attr(ext[1], 'cx')) || 0, h: Number(attr(ext[1], 'cy')) || 0 };
  }
  // Fallback pour un bénévole qui colle une zone de texte par-dessus le cadre
  // au lieu de remplir le placeholder d'origine. Coordonnées du modèle fourni
  // (pouces 13,33 × 7,5) ; les zones d'en-tête et labels sont exclues.
  var REGIONS = {
    title: [.22, 1.27, 6.45, .48], commission: [6.82, .43, 3.32, .48], dates: [6.83, 1.28, 3.30, .48],
    description: [.22, 2.17, 9.91, 2.40], totalCost: [.33, 5.18, 1.04, .46],
    cseBudget: [.33, 6.00, 2.19, .46], outside: [.33, 6.87, 2.19, .46],
    financing: [1.48, 5.18, 1.04, .46], tariffInfo: [2.60, 5.17, 2.75, 2.17],
    comments: [6.67, 6.66, 6.36, .67], regPeriod: [9.84, 5.81, 3.29, .31],
    deadline: [9.82, 5.14, 3.29, .33], minPart: [5.72, 5.17, 1.37, .36],
    maxPart: [5.73, 5.79, 1.37, .36], conditions: [7.21, 5.17, 2.22, .97]
  };
  function positionField(bounds) {
    if (!bounds || !bounds.w || !bounds.h) return '';
    var cx = (bounds.x + bounds.w / 2) / 914400, cy = (bounds.y + bounds.h / 2) / 914400;
    return Object.keys(REGIONS).find(function (key) {
      var r = REGIONS[key];
      return cx >= r[0] + .02 && cx <= r[0] + r[2] - .02 && cy >= r[1] + .02 && cy <= r[1] + r[3] - .02;
    }) || '';
  }
  function slideData(xml) {
    var cells = {}, texts = [], shapes = [], m, re = /<p:sp(?:\s[^>]*)?>([\s\S]*?)<\/p:sp>/g;
    while ((m = re.exec(xml))) {
      var idx = placeholderIndex(m[1]), val = paragraphs(m[1]), bb = box(m[1]);
      shapes.push({ idx: idx, value: val, box: bb });
      if (idx >= 0 && FIELDS[idx] && val) cells[FIELDS[idx]] = val;
      else if (val) texts.push(val);
    }
    var l = texts.map(plain).join(' | ');
    // Ne jamais affecter un libellé de rubrique à sa propre case. Si un champ
    // identifié est vide, rechercher une éventuelle zone de texte additionnelle.
    shapes.forEach(function (sh) {
      if (sh.idx >= 0 || !sh.value) return;
      if (Object.keys(FIELD_LABELS).some(function (key) { return plain(sh.value) === plain(FIELD_LABELS[key]); })) return;
      var field = positionField(sh.box);
      if (field && !cells[field] && sh.value.length < 7000) cells[field] = sh.value;
    });
    // La fiche d'activité du fichier transmis possède précisément ces rubriques.
    var recognized = (l.indexOf('fiche d activite') >= 0 && l.indexOf('nom de l activite') >= 0) ||
      (l.indexOf('descriptif de l activite') >= 0 && l.indexOf('prix exterieur') >= 0 && shapes.some(function (s) { return s.idx === 14; }));
    var images = [], picRe = /<p:pic(?:\s[^>]*)?>([\s\S]*?)<\/p:pic>/g, pic;
    while ((pic = picRe.exec(xml))) {
      var ph = placeholderIndex(pic[1]), bb2 = box(pic[1]);
      var rel = /<a:blip(?=[\s/>])([^>]*)\/?\s*>/.exec(pic[1]);
      var rid = rel && attr(rel[1], 'r:embed');
      if (!rid) continue;
      // Les zones images du modèle : p:ph idx 27/28, ou région à droite du descriptif.
      var inPhotoArea = !!(bb2 && bb2.x > 8.6 * 914400 && bb2.y < 4.65 * 914400 && bb2.w > 0.6 * 914400);
      if (ph === 27 || ph === 28 || inPhotoArea) images.push({ relId: rid, index: ph, bounds: bb2 });
    }
    return { recognized: recognized, fields: cells, images: images, shapes: shapes };
  }
  function relationshipMap(xml) {
    var map = {}, m, re = /<Relationship(?=[\s/>])([^>]*)\/?\s*>/g;
    while ((m = re.exec(xml || ''))) {
      var id = attr(m[1], 'Id'), target = attr(m[1], 'Target'), typ = attr(m[1], 'Type');
      if (!id || !target || !/\/image$/.test(typ) || attr(m[1], 'TargetMode') === 'External') continue;
      var path = target.replace(/^\//, '');
      // Les médias doivent rester dans ppt/media : pas de suivi de chemins arbitraires.
      if (/^(\.\.\/)+media\//.test(path)) path = 'ppt/' + path.replace(/^(\.\.\/)+/, '');
      else if (/^ppt\/media\//.test(path)) { /* chemin absolu dans l'archive */ }
      else if (/^media\//.test(path)) path = 'ppt/' + path;
      else continue;
      if (/^ppt\/media\/[\w.\-]+$/.test(path)) map[id] = path;
    }
    return map;
  }
  function jszip() {
    if (G.JSZip && G.JSZip.loadAsync) return G.JSZip;
    if (typeof require === 'function') { try { return require('../../vendor/jszip.min.js'); } catch (e) { /* web only */ } }
    throw Error('Bibliothèque ZIP indisponible : vérifiez vendor/jszip.min.js.');
  }
  function readLimited(entry, max) {
    if (!entry) return Promise.resolve('');
    if (entry._data && entry._data.uncompressedSize > max) return Promise.reject(Error('Une partie du fichier dépasse la limite de sécurité.'));
    return entry.async('string').then(function (s) { if (s.length > max) throw Error('Une partie du fichier dépasse la limite de sécurité.'); return s; });
  }
  async function inspect(file, opts) {
    opts = opts || {};
    var name = opts.name || (file && file.name) || 'Présentation PowerPoint';
    if (file && file.size > MAX_FILE) throw Error('PowerPoint trop volumineux (35 Mo maximum).');
    if (file && file.name && !/\.(pptx|pptm)$/i.test(file.name)) throw Error('Utilisez un fichier .pptx ou .pptm (le modèle de réunion).');
    var buffer = file && typeof file.arrayBuffer === 'function' ? await file.arrayBuffer() : file;
    var zip = await jszip().loadAsync(buffer, { checkCRC32: true });
    var all = Object.keys(zip.files);
    if (all.length > 3000) throw Error('Ce PowerPoint contient trop de fichiers internes.');
    var paths = all.filter(function (p) { return /^ppt\/slides\/slide\d+\.xml$/.test(p); });
    paths.sort(function (a,b) { return Number(a.match(/slide(\d+)/)[1]) - Number(b.match(/slide(\d+)/)[1]); });
    if (paths.length > MAX_SLIDES) throw Error('Présentation trop longue : 250 diapositives maximum.');
    if (!paths.length) throw Error('Aucune diapositive PowerPoint reconnue.');
    var slides = [];
    for (var i = 0; i < paths.length; i++) {
      var content = await readLimited(zip.file(paths[i]), 4 * 1024 * 1024);
      var d = slideData(content);
      if (!d.recognized) continue;
      var n = Number(paths[i].match(/slide(\d+)/)[1]);
      var relXml = await readLimited(zip.file('ppt/slides/_rels/slide' + n + '.xml.rels'), 1024 * 1024);
      var rels = relationshipMap(relXml);
      var media = d.images.map(function (im) { return Object.assign({}, im, { path: rels[im.relId] || '' }); })
        .filter(function (im) { return im.path && zip.file(im.path) && /^ppt\/media\//.test(im.path); });
      var count = Object.keys(d.fields).filter(function (k) { return d.fields[k].trim(); }).length;
      slides.push({ slideNumber: n, fields: d.fields, images: media, blank: count === 0, warnings: [], count: count });
    }
    return { name: name, slideCount: paths.length, slides: slides, zip: zip };
  }
  function moneyNumber(s) {
    var m = /-?[\d\s\u00a0\u202f.,]+/.exec(String(s || ''));
    if (!m) return null;
    var n = m[0].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    // Séparateurs de milliers : 1.200,50 ou 1.200
    if ((n.match(/\./g) || []).length > 1) n = n.replace(/\.(?=.*\.)/g, '');
    if (/^\d{1,3}\.\d{3}$/.test(n)) n = n.replace('.', '');
    var x = Number(n);
    return Number.isFinite(x) ? x : null;
  }
  function normalizeMoney(value) { var x = moneyNumber(value); return x === null ? '' : String(x); }
  function pad(n) { return ('0' + Number(n)).slice(-2); }
  function iso(y, mo, d) {
    y = Number(y); mo = Number(mo); d = Number(d);
    if (y < 100) y += y < 70 ? 2000 : 1900;
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    var t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? y + '-' + pad(mo) + '-' + pad(d) : '';
  }
  var MONTHS = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
  function dateRange(s) {
    var text = String(s || '').replace(/[\u00a0\u202f]/g, ' '), dates = [], m;
    var num = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/g;
    while ((m = num.exec(text))) { var value = iso(m[3], m[2], m[1]); if (value) dates.push(value); }
    if (dates.length) return { start: dates[0], end: dates[1] || dates[0] };
    // « du 4 au 15 avril 2027 » (mois commun) ou « 4 avril au 15 mai 2027 ».
    var low = plain(text), reg = /\b(?:du\s+)?(\d{1,2})(?:\s+([a-z]+))?\s+(?:au|a|et|-)\s+(\d{1,2})\s+([a-z]+)\s+(20\d{2})\b/;
    m = reg.exec(low);
    if (m) {
      var a = MONTHS.indexOf(m[2] || m[4]) + 1, b = MONTHS.indexOf(m[4]) + 1;
      var start = iso(m[5], a, m[1]), end = iso(m[5], b, m[3]);
      if (start && end) return { start: start, end: end };
    }
    var single = /\b(\d{1,2})\s+([a-z]+)\s+(20\d{2})\b/g;
    while ((m = single.exec(low))) { var mon = MONTHS.indexOf(m[2]) + 1; var v = iso(m[3], mon, m[1]); if (v) dates.push(v); }
    return { start: dates[0] || '', end: dates[1] || dates[0] || '' };
  }
  function tariffParse(raw, outside) {
    var s = String(raw || ''), out = { enabled: false, mode: 'tranches', outside: outside || '', percent: '', fixed: '', manual: [], overrides: {}, label: '', notes: '' }, warnings = [];
    if (!s.trim()) return { pricing: out, warnings: warnings };
    // Les tarifs manuels du PowerPoint sont toujours prioritaires sur un barème CSE théorique.
    var re = /\b(?:T\s*|tranche\s*)(10|[1-9])\s*(?::|=|[-–—>])?\s*([\d\s\u00a0\u202f]+(?:[.,]\d{1,2})?)\s*(?:€|euros?)(?=\s|$|[,;.)])/gi;
    var m, values = {}, n = 0;
    while ((m = re.exec(s))) { var p = normalizeMoney(m[2]); if (p !== '') { values[Number(m[1])] = p; n++; } }
    if (n) {
      out.enabled = true; out.mode = 'manual';
      out.manual = Array.from({ length: 10 }, function (_, i) { return values[i + 1] || ''; });
      if (n !== 10) warnings.push('Seulement ' + n + ' tranche(s) identifiée(s) : aucune tranche manquante n’est inventée.');
    } else {
      var pct = /(?:subvention|subvention\s+unique|prise en charge)\s*(?:de|:|=)?\s*(\d{1,3}(?:[.,]\d+)?)\s*%/i.exec(s);
      var employee = /(?:participation|taux salarie)\s*(?:de|:|=)?\s*(\d{1,3}(?:[.,]\d+)?)\s*%/i.exec(s);
      var fixed = /(?:tarif\s+(?:unique|cse|salarie)|prix\s+unique|participation\s+(?:fixe|salarie))\s*(?::|=|de)?\s*([\d\s\u00a0\u202f]+(?:[.,]\d{1,2})?)\s*€/i.exec(s);
      if (pct && outside) { out.enabled = true; out.mode = 'subsidy'; out.percent = normalizeMoney(pct[1]); }
      else if (employee && outside) { out.enabled = true; out.mode = 'participation'; out.percent = normalizeMoney(employee[1]); }
      else if (fixed) { out.enabled = true; out.mode = 'fixed'; out.fixed = normalizeMoney(fixed[1]); }
      else warnings.push('Tarifs libres : à vérifier dans la fiche (aucun montant recalculé).');
    }
    // Conserver uniquement les mentions complémentaires : ne jamais recopier toute
    // la grille T1–T6/T10 dans « notes » (cela ferait doublon dans la diapositive).
    out.notes = (n ? s.split(/\r?\n|;/).filter(function (line) {
      return !/^\s*(?:T\s*(?:10|[1-9])|tranche\s*(?:10|[1-9]))\s*(?:[:=–—-]|\s)/i.test(line);
    }).join(' · ') : s).trim().slice(0, 400);
    return { pricing: out, warnings: warnings };
  }
  function categoryFor(commission, categories) {
    var n = plain(commission);
    if (!n) return '';
    return ((categories || []).find(function (c) { return plain(c.name) === n || plain(c.name).indexOf(n) >= 0 || n.indexOf(plain(c.name)) >= 0; }) || {}).id || '';
  }
  function toDraft(slide, settings, categories) {
    var f = slide.fields || {}, warn = [], dates = dateRange(f.dates), regs = dateRange(f.regPeriod);
    if (f.dates && !dates.start) warn.push('Dates à vérifier : ' + f.dates);
    if (f.regPeriod && !regs.start) warn.push('Période d’inscription à vérifier : ' + f.regPeriod);
    var outside = normalizeMoney(f.outside);
    var tf = tariffParse(f.tariffInfo, outside);
    warn = warn.concat(tf.warnings);
    if (!f.title) warn.push('Le modèle ne contient pas encore de nom d’activité.');
    var cat = categoryFor(f.commission, categories);
    if (f.commission && !cat) warn.push('Commission « ' + f.commission + ' » : catégorie à choisir manuellement.');
    var it = CSE.model.blankItem('activity');
    it.title = (f.title || '').slice(0, 160); it.categoryId = cat;
    it.description = (f.description || '').slice(0, 6000);
    it.dateStart = dates.start; it.dateEnd = dates.end;
    it.regStart = regs.start; it.regEnd = regs.end;
    // Les dates structurées sont déjà affichées dans la rubrique Inscriptions.
    // Ne jamais recopier la période en descriptif : cela crée un doublon.
    // Seules des modalités textuelles non convertibles restent dans regInfo.
    var infoText = [];
    if (f.regPeriod && !regs.start) infoText.push(f.regPeriod);
    if (f.deadline && !dateRange(f.deadline).start) infoText.push(f.deadline);
    it.regInfo = infoText.join('\n').slice(0, 1500);
    it.minPart = /^\d+$/.test((f.minPart || '').trim()) ? f.minPart.trim() : '';
    it.maxPart = /^\d+$/.test((f.maxPart || '').trim()) ? f.maxPart.trim() : '';
    it.conditions = (f.conditions || '').slice(0, 1500);
    it.pricing = tf.pricing;
    it.editorialStatus = 'draft';
    it.commission = f.commission || '';
    it.sourceImport = { origin: 'vie-du-cse', filename: slide.fileName || '', slideNumber: slide.slideNumber,
      commission: f.commission || '', raw: Object.assign({}, f), importedAt: '', verified: false };
    return { item: it, warnings: warn, fields: f, slideNumber: slide.slideNumber, images: slide.images || [] };
  }
  function matchingItem(items, proposed) {
    var title = plain(proposed && proposed.title);
    if (!title) return null;
    var matches = (items || []).filter(function (i) { return i.type === 'activity' && !i.archived && plain(i.title) === title && (!proposed.commission || !i.commission || plain(i.commission) === plain(proposed.commission)); });
    var exact = matches.filter(function (i) { return !proposed.dateStart || !i.dateStart || i.dateStart === proposed.dateStart; });
    return exact.length === 1 ? exact[0] : null;
  }
  async function importImages(result, slide, indexes) {
    var paths = (slide.images || []).filter(function (_, i) { return !indexes || indexes.indexOf(i) >= 0; });
    var refs = [], warns = [];
    for (var i = 0; i < paths.length; i++) {
      var entry = result.zip.file(paths[i].path);
      if (!entry) { warns.push('Image absente du fichier : ' + paths[i].path); continue; }
      if (entry._data && entry._data.uncompressedSize > MAX_IMAGE) {
        warns.push('Image trop volumineuse : ' + paths[i].path); continue;
      }
      var bytes = await entry.async('uint8array');
      if (bytes.length > MAX_IMAGE) { warns.push('Image trop volumineuse : ' + paths[i].path); continue; }
      var type = /\.png$/i.test(paths[i].path) ? 'image/png' : /\.jpe?g$/i.test(paths[i].path) ? 'image/jpeg' : /\.webp$/i.test(paths[i].path) ? 'image/webp' : /\.gif$/i.test(paths[i].path) ? 'image/gif' : '';
      if (!type) { warns.push('Format image non pris en charge : ' + paths[i].path); continue; }
      try {
        var blob = new Blob([bytes], { type: type });
        var ref = await CSE.images.importBlob(blob);
        refs.push(ref);
      } catch (e) { warns.push('Impossible d’importer une image : ' + (e.message || e)); }
    }
    return { refs: refs, warnings: warns };
  }
  return { FIELDS: FIELDS, LABELS: FIELD_LABELS, inspect: inspect, toDraft: toDraft, tariffParse: tariffParse,
    dateRange: dateRange, matchingItem: matchingItem, importImages: importImages, _slideData: slideData, _relationshipMap: relationshipMap };
});
