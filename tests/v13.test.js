'use strict';
const { assert, test, done } = require('./lib/assert-ext');
const { load } = require('./lib/env');
const C = load(['js/core/cloud-sync.js', 'js/import/vie-du-cse.js']);
const { dates: D, model: M, compose: CO, cloudSync: S } = C;

test('la semaine ISO et la clôture se calculent sur deux dates distinctes', () => {
  const issue = M.weeklyIssue('2025-01-01');
  assert.deepEqual([issue.week, issue.year, issue.refDate], [1, 2025, '2024-12-27']);
  const it = M.normalizeItem({ type: 'activity', regStart: '2024-12-01', regEnd: '2024-12-27' });
  assert.equal(CO.publication(it, issue.refDate, {}).state, 'last');
  assert.equal(D.nextSendFriday('2026-12-04'), '2026-12-04');
  assert.equal(D.nextSendFriday('2026-12-05'), '2026-12-11');
  const p = M.blankProject();
  const copy = CO.duplicateIssue(p, issue, '', { weekDate: '2025-01-06', scheduleEnabled: true }).issue;
  assert.deepEqual([copy.week, copy.year, copy.refDate], [2, 2025, '2025-01-03']);
});
test('les plages françaises ont des bornes valides, y compris au changement d’année', () => {
  for (const [source, start, end] of [
    ['2 octobre - 3 décembre', '2026-10-02', '2026-12-03'],
    ['du 1er au 15 août 2027', '2027-08-01', '2027-08-15'],
    ['27 décembre–3 janvier', '2026-12-27', '2027-01-03'],
    ['27 décembre au 3 janvier 2026', '2025-12-27', '2026-01-03'],
    ['du 3 décembre 2027 au 2 octobre 2026', '', ''],
    ['30 février – 2 mars 2026', '', ''],
    ['02/10/26 - 03/12/26', '2026-10-02', '2026-12-03']
  ]) assert.deepEqual(D.parseRange(source, 2026), { start, end }, source);
  assert.deepEqual(C.vieImporter.dateRange('2 octobre - 3 décembre 2026'), { start: '2026-10-02', end: '2026-12-03' });
});
test('archivage après le dernier jour, réouverture et conservation des archives manuelles', () => {
  const p = M.blankProject();
  p.items = [M.normalizeItem({ title: 'Sport', regEnd: '2026-10-02' }),
    M.normalizeItem({ type: 'info', regEnd: '2026-10-02' }),
    M.normalizeItem({ archived: true, regEnd: '2026-10-02' })];
  assert.equal(CO.updateArchives(p.items, '2026-10-02'), false);
  const hash = S.itemHash(p.items[0]);
  assert.equal(CO.updateArchives(p.items, '2026-10-03'), true);
  assert.equal(S.itemHash(p.items[0]), hash, 'une échéance locale ne crée pas de conflit de rédaction');
  assert.deepEqual(p.items.map(i => i.archived), [true, false, true]);
  assert.equal(CO.updateArchives(p.items, '2026-10-03'), false);
  p.items[0].regEnd = '2026-10-09';
  CO.updateArchives(p.items, '2026-10-03');
  assert.deepEqual(p.items.map(i => i.archived), [false, false, true]);
});
test('les anciens brouillons remplacent les mosaïques seules sans doublon ni perte de retouche', () => {
  const p = M.blankProject(), issue = M.blankIssue('2026-11-09');
  p.items = ['A','B'].map(title => M.normalizeItem({ title, editorial: 'new' }));
  const existing = M.blankPage('item', { itemId: p.items[0].id, included: false });
  issue.pages = [M.blankPage('cover'), M.normalizePage({ kind: 'news', opts: { auto: false, ids: p.items.map(i=>i.id) } }), existing];
  assert.equal(CO.prepareDraft(p, issue), true);
  assert.equal(issue.refDate, '2026-11-06');
  assert.deepEqual(issue.pages.map(pg => pg.kind), ['cover','item','item']);
  assert.ok(issue.pages.includes(existing));
  assert.equal(CO.prepareDraft(p, issue), false);
  CO.setIssueStatus(p, issue, 'published');
  const frozen = JSON.stringify(issue);
  assert.equal(CO.prepareDraft(p, issue), false);
  assert.equal(JSON.stringify(issue), frozen);
});
test('plusieurs commissions, lecture seule et coordination explicite', () => {
  assert.equal(S.canWriteItem('editor', ['Sports','Culture'], {commission:' culture '}), true);
  assert.equal(S.canWriteItem('editor', ['Sports'], {commission:'Voyages'}), false);
  assert.equal(S.canWriteItem('editor', ['Sports'], {categoryId:'Sports'}), false);
  assert.equal(S.canWriteItem('editor', [], {commission:'Sports'}), false);
  assert.equal(S.canWriteItem('editor', undefined, {commission:'Sports'}), false);
  assert.equal(S.canWriteIssue('editor', ['Sports']), false);
  assert.equal(S.canWriteIssue('editor', null), true);
});
(async () => {
  const rows = Array.from({length: 205}, (_, n) => {
    const id = 'fiche-' + String(n).padStart(3, '0');
    return { id, title: id, editorial_status: 'draft', version: 1, payload: { id, commission: n ? 'Voyages' : 'Sports' } };
  });
  const sent = [];
  async function api(path, opts) {
    const params = new URL(path, 'https://example.test').searchParams;
    if (!opts) return rows.filter(r => r.id > (params.get('id') || '').replace(/^gt\./, '')).slice(0, +params.get('limit'));
    sent.push(params.get('id'));
    return [{ id: rows[0].id, version: 2, editorial_status: 'review' }];
  }
  const p = M.blankProject(), access = { role: 'editor', commissions: ['Sports'] };
  await S.syncItems(p, api, access);
  p.items[0].title = 'Piscine';
  p.items[204].title = 'Retouche hors commission';
  const result = await S.syncItems(p, api, access);
  test('toutes les pages sont reçues, seules les modifications autorisées sont envoyées', () => {
    assert.equal(p.items.length, rows.length);
    assert.equal(result.orphaned, 0);
    assert.equal(result.errors.length, 1);
    assert.deepEqual(sent, ['eq.fiche-000']);
  });
  done('V13 · semaines, import, archives, compatibilité et accès');
})().catch(err => { console.error(err); process.exitCode = 1; });
