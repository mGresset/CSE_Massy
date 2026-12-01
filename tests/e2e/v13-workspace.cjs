'use strict';
module.exports = async function checkV13({ send, evaluate, base, check, shot }) {
  const url = base.split('?')[0];
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function ready(expr) {
    for (let n = 0; n < 60; n++) {
      if (await evaluate('return !!(' + expr + ')')) return;
      await wait(120);
    }
    throw Error('Écran attendu : ' + expr);
  }
  await send('Page.navigate', { url: url + '#/parametres' });
  await ready("document.querySelector('#set-regles')");
  const fields = await evaluate(`const controls = [...document.querySelectorAll('#set-regles .cols input')];
    return controls.map(c => ({ top: c.getBoundingClientRect().top, left: c.getBoundingClientRect().left }));`);
  check('V13 · cadres alignés malgré les titres multilignes', fields.length >= 2 && fields[0].left !== fields[1].left && Math.abs(fields[0].top - fields[1].top) < 1);
  await evaluate("document.querySelector('#set-regles').scrollIntoView()");
  await shot('v13-parametres.png');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  check('V13 · paramètres sur mobile sans débordement horizontal', await evaluate('return document.documentElement.scrollWidth <= 391'));
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  await evaluate(`const p = CSE.model.blankProject();
    p.items = ['Sports','Voyages'].map((commission,n) => CSE.model.normalizeItem({ id:'fixture-'+n, title:commission,
      commission, regStart:'2026-10-01', regEnd:'2099-12-03', dateStart:'2099-12-10', editorial:'new' }));
    const is = CSE.model.weeklyIssue('2026-12-07'); is.scheduleEnabled = true; is.pages = CSE.compose.autoCompose(p,is);
    p.items[0].photos = [await CSE.images.put('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=')];
    p.issues=[is]; p.activeIssueId=is.id; CSE.store.set(p); CSE.store.snapshot('test');
    CSE.app.go('#/planning-activites');`);
  await ready("document.querySelector('.week-hint')");
  const hint = await evaluate(`const input = document.querySelector('.planning-controls input[type=date]');
    input.value='2025-01-01'; input.dispatchEvent(new Event('change'));
    return document.querySelector('.week-hint').textContent;`);
  check('V13 · la semaine 1 annonce son vendredi de décembre', /Semaine 1.*vendredi 27 décembre 2024/.test(hint));
  await evaluate("CSE.app.go('#/mel')");
  await ready("document.querySelector('.stage-col .cse-slide')");
  await shot('v13-couverture.png');
  check('V13 · PowerPoint de la semaine 50 avec couverture et deux fiches', await evaluate(`const is = CSE.app.activeIssue();
    const entries = CSE.app.issueEntries(is);
    const output = await CSE.pptx.toBlob(entries, {title:'MEL de contrôle'});
    return output.check.ok && output.check.slides===3 && CSE.app.melFileName(is)==='CSE_MEL_2026_Semaine_50.pptx' &&
      entries.every(e=>e.page.kind==='cover' || e.page.kind==='item');`));
  await evaluate("CSE.app.go('#/fiche/fixture-0')");
  await ready("document.querySelector('.steps')");
  await evaluate("Array.from(document.querySelectorAll('.steps button')).find(b => /Dates/.test(b.textContent)).click();");
  await ready("document.querySelector('.range-input')");
  check('V13 · saisie d’une plage en français dans la fiche', await evaluate(`const d=document.querySelector('.range-input'); d.open=true;
    d.querySelector('input').value='2 octobre - 3 décembre 2099'; d.querySelector('button').click();
    const it=CSE.app.item('fixture-0'); return it.dateStart==='2099-10-02' && it.dateEnd==='2099-12-03';`));
  for (const width of [320, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    const problems = await evaluate(`const errors=[];
      for (const route of ['tableau-de-bord','bibliotheque','planning-activites','import-vie-cse','mels','mel','modeles','parametres','exports','fiche/fixture-0','espace-partage']) {
        CSE.app.go('#/'+route); await new Promise(resolve=>setTimeout(resolve,100));
        if (!document.querySelector('#main h1') || document.querySelector('#main .alert.error') || document.documentElement.scrollWidth>window.innerWidth+1) errors.push(route);
      }
      return errors;`);
    check('V13 · onze écrans à ' + width + ' px', !problems.length, problems.join(', '));
  }
  await send('Page.navigate', {url: base + '#/exports'});
  await ready("window.CSE?.store?.isVolatile() && document.querySelector('#main h1')");
  check('V13 · démonstration isolée des sauvegardes locales', await evaluate(`await CSE.images.gc(CSE.app.p());
    return !CSE.store.snapshots().length && !CSE.store.legacyPresent().length && !CSE.app.item('fixture-0');`));
  await send('Page.navigate', {url: url + '#/bibliotheque'});
  await ready("window.CSE?.store?.get()?.items.some(it=>it.id==='fixture-0') && document.querySelector('#main h1')");
  check('V13 · photos et instantanés intacts après la démonstration', await evaluate("return CSE.images.has(CSE.app.item('fixture-0').photos[0]) && CSE.store.snapshots().length>0"));

  // Service Auth/PostgREST simulé. La suite SQL vérifie séparément les politiques réelles.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `const originalFetch=window.fetch;
    window.fetch=(url,options={})=>{
      if (!String(url).startsWith('https://cse.test/')) return originalFetch(url,options);
      const path=new URL(url).pathname;
      const admin=sessionStorage.getItem('test-role')==='admin';
      const accounts=JSON.parse(sessionStorage.getItem('test-accounts')||'[]');
      let data=path.endsWith('/user') ? {id:'test-member',email:admin?'admin@example.test':'sports@example.test'} :
        path.endsWith('cse_members') ? [{role:admin?'admin':'editor',commissions:admin?null:['Sports']}] : null;
      if (path.endsWith('cse_list_accounts')) data=accounts;
      if (path.endsWith('cse_set_access')) {
        const args=JSON.parse(options.body), next=accounts.filter(a=>a.email!==args.address);
        if (args.member_role) next.push({email:args.address,role:args.member_role,commissions:args.scopes,pending:true});
        sessionStorage.setItem('test-accounts',JSON.stringify(next));
      }
      return Promise.resolve(new Response(JSON.stringify(data),{status:200}));
    };` });
  await evaluate(`localStorage.setItem('cse-studio-massy:v9:cloud-config',JSON.stringify({url:'https://cse.test',key:'test'}));
    sessionStorage.setItem('cse-studio-massy:v9:cloud-session',JSON.stringify({access_token:'test',expires_at:4102444800}));`);
  await send('Page.navigate', { url: url + '?verification=13#/fiche/fixture-1' });
  await ready("document.querySelector('.page-head .lead')?.textContent.includes('Lecture seule')");
  check('V13 · fiche d’une autre commission en lecture', await evaluate("return !document.querySelector('.props-form,.steps') && !!document.querySelector('#main .cse-frame')"));
  await evaluate("CSE.app.go('#/fiche/fixture-0')");
  await ready("document.querySelector('.steps')");
  check('V13 · commission attribuée modifiable', await evaluate("return document.querySelector('[data-key=title] input')?.value==='Sports' && !document.querySelector('#main .page-head')?.textContent.includes('Ajouter au MEL')"));
  await evaluate("CSE.app.go('#/mel')");
  await ready("document.querySelector('.read-slide')");
  check('V13 · MEL lisible et liens d’édition limités aux fiches autorisées', await evaluate("return !document.querySelector('.composer') && !!document.querySelector('.read-slide a[href=\"#/fiche/fixture-0\"]') && !document.querySelector('.read-slide a[href=\"#/fiche/fixture-1\"]')"));
  await evaluate("CSE.app.go('#/espace-partage')");
  await ready("document.querySelector('.reset-panel')");
  await evaluate("document.querySelector('.reset-panel button').click(); document.querySelector('dialog .dlg-foot button').click();");
  check('V13 · annulation de la remise à zéro', await evaluate('return CSE.app.p().items.length===2'));
  await evaluate(`document.querySelector('.reset-panel button').click();
    const d=document.querySelector('dialog'); d.querySelector('input').value='EFFACER'; d.querySelector('.dlg-foot .danger').click();`);
  await ready("CSE.app.p()?.items.length===0 && document.querySelector('h1')?.textContent==='Votre espace CSE'");
  await send('Page.reload', {});
  await ready("document.querySelector('h1')?.textContent==='Votre espace CSE'");
  check('V13 · remise à zéro persistante, images et instantanés effacés', await evaluate("return CSE.app.p().issues.length===0 && CSE.images.usage().count===0 && !CSE.store.canUndo() && !CSE.store.snapshots().length && CSE.app.access().role==='editor'"));
  await evaluate("sessionStorage.setItem('test-role','admin')");
  await send('Page.navigate', {url: url + '?verification=admin#/espace-partage'});
  await ready("document.querySelector('.accounts-panel')");
  await evaluate(`document.querySelector('.accounts-panel button').click();
    const d=document.querySelector('dialog'); d.querySelector('[type=email]').value='benevole@example.test';
    d.querySelector('textarea').value='Sports\\nCulture'; d.querySelector('.dlg-foot .primary').click();`);
  await ready("document.querySelector('.account-row')");
  check('V13 · attribution de deux commissions par l’administrateur', await evaluate("return document.querySelector('.account-row').textContent.includes('Sports, Culture')"));
  await evaluate(`document.querySelector('.account-row button').click(); const d=document.querySelector('dialog');
    const s=d.querySelector('select');s.value='reader';s.dispatchEvent(new Event('change')); d.querySelector('.dlg-foot .primary').click();`);
  await ready("document.querySelector('.account-row')?.textContent.includes('Lecture seule')");
  await evaluate("document.querySelector('.account-row .danger').click(); document.querySelector('dialog .dlg-foot .danger').click()");
  await ready("document.querySelector('.account-list') && !document.querySelector('.account-row')");
  check('V13 · passage en lecture seule et retrait du compte', await evaluate("return sessionStorage.getItem('test-accounts')==='[]'"));
};
