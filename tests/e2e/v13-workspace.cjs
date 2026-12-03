'use strict';
module.exports = async function checkV13({ send, evaluate, base, check, shot }) {
  const url = base.split('?')[0];
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function ready(expr) {
    for (let n = 0; n < 60; n++) {
      if (await evaluate('return !!(' + expr + ')')) return;
      await wait(120);
    }
    const state = await evaluate(`return {visible:document.visibilityState,online:navigator.onLine,
      requests:window.testCloud?.requests.map(r=>r.pathname).slice(-12),rows:window.testCloud?.rows.length,
      status:document.querySelector('[data-sync-status]')?.textContent,
      alerts:[...document.querySelectorAll('[role=alert],.toast')].map(e=>e.textContent).slice(-3)}`);
    throw Error('Écran attendu : ' + expr + ' · ' + JSON.stringify(state));
  }
  await send('Page.navigate', {url:new URL('guide.html#supabase',url).href});
  await ready("document.readyState==='complete' && document.querySelector('#install-site') && document.querySelector('#guide-search')");
  check('Guide intégré · accès manuel et étapes d’installation', await evaluate(`
    const steps = [...document.querySelectorAll('#supabase nav a')];
    return steps.length === 9 && steps.every(link => document.getElementById(link.hash.slice(1))) &&
      document.querySelector('#sb-sans-domaine') && document.querySelector('#sb-membres') &&
      document.querySelector('#compte-perdu') && document.querySelectorAll('#supabase a[href$=".sql"]').length === 6;
  `));
  await evaluate("const f=document.querySelector('#install-site'); f.elements.project.value='https://cse-test.supabase.co'; f.elements.publicKey.value='sb_publishable_fictif'; f.elements.version.value='5'; f.requestSubmit()");
  await ready("document.querySelectorAll('#install-result a').length===2");
  check('V15 · migration ciblée sur un projet V14.1', await evaluate(`
    const [cfg,sql] = await Promise.all([...document.querySelectorAll('#install-result a')].map(async a => (await fetch(a.href)).text()));
    return cfg.includes('CSE_CLOUD_CONFIG') && cfg.includes('sb_publishable_fictif') && cfg.includes('https://cse-test.supabase.co') &&
      sql.includes('cse15_link_target') && !sql.includes('cse15_start') && !sql.includes('cron.schedule') && !sql.includes('create table if not exists public.cse_activities');
  `));
  await evaluate("const q=document.querySelector('#guide-search'); q.value='reduction commune'; q.dispatchEvent(new Event('input'))");
  check('Guide intégré · recherche insensible aux accents', await evaluate("return !document.querySelector('#prix-visuels').hidden && document.querySelector('#demarrer').hidden"));
  await evaluate("location.hash='#sb-membres'");
  await ready("!document.querySelector('#supabase').hidden && !document.querySelector('#guide-search').value");
  await send('Emulation.setDeviceMetricsOverride', {width:320,height:820,deviceScaleFactor:1,mobile:false});
  check('Guide intégré · lecture mobile sans défilement horizontal', await evaluate("return document.documentElement.scrollWidth<=321"));
  await send('Emulation.setDeviceMetricsOverride', {width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate', { url: url + '#/parametres' });
  await ready("document.querySelector('.auth-card')");
  await evaluate("document.querySelector('.auth-card button').click()");
  await ready("window.CSE?.app?.p?.() && !document.querySelector('.auth-card') && document.querySelector('#main h1')");
  await evaluate("CSE.app.go('#/parametres')");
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
  await require('./v14-workflow.cjs')({send,evaluate,ready,check,shot});
  await send('Page.navigate', {url: base + '#/exports'});
  await ready("window.CSE?.store?.isVolatile() && document.querySelector('#main h1')");
  check('V13 · démonstration isolée des sauvegardes locales', await evaluate(`await CSE.images.gc(CSE.app.p());
    return !CSE.store.snapshots().length && !CSE.store.legacyPresent().length && !CSE.app.item('fixture-0');`));
  await send('Page.navigate', {url: url + '#/bibliotheque'});
  await ready("window.CSE?.store?.get()?.items.some(it=>it.id==='fixture-0') && document.querySelector('#main h1')");
  check('V13 · photos et instantanés intacts après la démonstration', await evaluate("return CSE.images.has(CSE.app.item('fixture-0').photos[0]) && CSE.store.snapshots().length>0"));

  // Service Auth/PostgREST simulé. La suite SQL vérifie séparément les politiques réelles.
  await send('Page.bringToFront');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `const originalFetch=window.fetch, originalTimer=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>originalTimer(fn,ms===60000?1200:ms,...args);
    window.testCloud={rows:[],requests:[],epoch:0};
    window.fetch=(url,options={})=>{
      if (!String(url).startsWith('https://cse.test/')) return originalFetch(url,options);
      const request=new URL(url), path=request.pathname;
      const api=window.testCloud; api.requests.push(request);
      if (api.down) return Promise.reject(new TypeError('Réseau indisponible'));
      const admin=sessionStorage.getItem('test-role')==='admin';
      const accounts=JSON.parse(sessionStorage.getItem('test-accounts')||'[]');
      let data=path.endsWith('/user') ? {id:'test-member',factors:admin?[{id:'one',status:'verified',factor_type:'totp'}]:[],email:admin?'admin@example.test':'sports@example.test'} :
        path.endsWith('cse_members') ? [{role:admin?'admin':'editor',commissions:admin?null:['Sports']}] : null;
      if (path.endsWith('cse_workspace_generation')) data=api.epoch;
      if (path.endsWith('cse_documents')) data=api.doc?[api.doc]:[];
      if (path.endsWith('cse14_issue')) data=api.suivi;
      if (path.endsWith('cse14_confirm')) {
        const input=JSON.parse(options.body);api.confirm=input;
        const group=api.suivi.groups.find(g=>g.key===input.team);group.ready=true;group.author='sports@example.test';group.at=new Date().toISOString();
      }
      if (path.endsWith('cse14_item')) data={comments:api.messages||[],history:[]};
      if (path.endsWith('cse14_comment')) {
        const input=JSON.parse(options.body);
        if (api.rejectComment) return Promise.resolve(new Response(JSON.stringify({message:'Connexion interrompue'}),{status:503}));
        (api.messages ||= []).push({id:input.entry,parent:input.thread,body:input.message,author:'sports@example.test',at:new Date().toISOString()});
      }
      if (path.endsWith('cse_activities')) {
        const method=options.method || 'GET';
        if (method==='GET') data=api.rows;
        if (method==='POST') { const row=JSON.parse(options.body); row.version=1;
          if (!api.rows.some(r=>r.id===row.id)) api.rows.push(row);
          data=[row];
        }
        if (method==='PATCH') {
          const row=api.rows.find(r=>'eq.'+r.id===request.searchParams.get('id') && 'eq.'+r.version===request.searchParams.get('version'));
          if(row) {Object.assign(row,JSON.parse(options.body)); row.version++;}
          data=row?[row]:[];
        }
      }
      if(path.endsWith('/challenge'))data={id:'challenge'};
      if(path.endsWith('/factors/one/verify'))data={access_token:'test.'+btoa(JSON.stringify({aal:'aal2'}))+'.test',expires_at:4102444800};
      if(path.endsWith('cse-access'))data={link:'https://example.test/#activation=fixture&type='+(JSON.parse(options.body).purpose==='create'?'invite':'recovery')};
      if(path.endsWith('cse15_mail_status')) data=0;
      if (path.endsWith('cse_list_accounts')) data=accounts;
      if (path.endsWith('cse_set_access') || (path.endsWith('cse-access') && JSON.parse(options.body).purpose==='create')) {
        const args=JSON.parse(options.body), next=accounts.filter(a=>a.email!==args.address);
        if (args.member_role) next.push({email:args.address,role:args.member_role,commissions:args.scopes,pending:true});
        sessionStorage.setItem('test-accounts',JSON.stringify(next));
      }
      return Promise.resolve(new Response(JSON.stringify(data),{status:200}));
    };` });
  await evaluate(`localStorage.setItem('cse-studio-massy:v9:cloud-config',JSON.stringify({url:'https://cse.test',key:'test'}));
    localStorage.setItem(CSE.store.KEY+':'+encodeURIComponent('https://cse.test|test-member'), JSON.stringify(CSE.app.p()));
    sessionStorage.setItem('cse-studio-massy:v9:cloud-session',JSON.stringify({access_token:'test',expires_at:4102444800}));`);
  await send('Page.navigate', { url: url + '?verification=13#/fiche/fixture-1' });
  await ready("document.querySelector('.page-head .lead')?.textContent.includes('Lecture seule')");
  check('V13 · fiche d’une autre commission en lecture', await evaluate("return !document.querySelector('.props-form,.steps') && !!document.querySelector('#main .cse-frame')"));
  await evaluate("CSE.app.go('#/fiche/fixture-0')");
  await ready("document.querySelector('.steps')");
  check('V13 · commission attribuée modifiable', await evaluate("return document.querySelector('[data-key=title] input')?.value==='Sports' && !document.querySelector('#main .page-head')?.textContent.includes('Ajouter au MEL')"));
  await ready("window.testCloud.rows.length===1 && !CSE.app.access().busy");
  check('Synchronisation automatique à la connexion, limitée à la commission', await evaluate("return testCloud.rows[0].payload.commission==='Sports' && !!CSE.app.item('fixture-0').cloud?.id"));
  await evaluate(`const field=document.querySelector('[data-key=title] input'); field.focus(); field.value='Sports en équipe';
    field.dispatchEvent(new Event('input',{bubbles:true}));`);
  await ready("testCloud.rows[0].title==='Sports en équipe' && !CSE.app.access().busy");
  check('Envoi après la saisie sans perte de focus', await evaluate("return document.activeElement===document.querySelector('[data-key=title] input') && testCloud.rows.length===1"));
  await evaluate("testCloud.rows[0].title='Sports du vendredi'; testCloud.rows[0].payload.title='Sports du vendredi'; testCloud.rows[0].version++;");
  await ready("testCloud.requests.some(r=>r.searchParams.get('select')==='id,version' && r.pathname.endsWith('cse_activities'))");
  check('Vérification périodique et protection du champ en cours', await evaluate("return document.activeElement.value==='Sports en équipe' && CSE.app.item('fixture-0').title==='Sports en équipe'"));
  await evaluate("document.activeElement.blur()");
  await ready("CSE.app.item('fixture-0').title==='Sports du vendredi' && document.querySelector('[data-key=title] input')?.value==='Sports du vendredi'");
  await evaluate("CSE.app.go('#/mel')");
  await ready("document.querySelector('.read-slide')");
  check('V13 · MEL lisible et liens d’édition limités aux fiches autorisées', await evaluate("return !document.querySelector('.composer') && !!document.querySelector('.read-slide a[href=\"#/fiche/fixture-0\"]') && !document.querySelector('.read-slide a[href=\"#/fiche/fixture-1\"]')"));
  await evaluate("CSE.app.go('#/espace-partage')");
  await ready("document.querySelector('.reset-panel')");
  await evaluate("window.testCloud.down=true; window.dispatchEvent(new Event('online'))");
  await ready("document.querySelector('[data-sync-status]')?.textContent.includes('interrompue')");
  check('Panne réseau temporaire, session et modifications locales conservées', await evaluate("return CSE.app.access().connected && CSE.app.item('fixture-0').title==='Sports du vendredi'"));
  await evaluate("testCloud.down=false; window.dispatchEvent(new Event('online'))");
  await ready("document.querySelector('[data-sync-status]')?.textContent.includes('Dernière vérification')");
  check('Reprise automatique au retour du réseau', await evaluate("return CSE.app.access().connected && testCloud.rows.length===1"));
  await evaluate("document.querySelector('[data-sync-toggle]').click();");
  check('Choix du mode manuel sur cet appareil', await evaluate("return document.querySelector('[data-sync-status]').textContent.includes('Mode manuel')"));
  await evaluate(`CSE.app.item('fixture-0').summary='Modification manuelle'; CSE.app.save('items');
    await new Promise(resolve=>setTimeout(resolve,3300));`);
  check('Mode manuel sans envoi en arrière-plan', await evaluate("return testCloud.rows[0].payload.summary!=='Modification manuelle'"));
  await evaluate("document.querySelector('button[data-sync-action].primary').click()");
  await ready("testCloud.rows[0].payload.summary==='Modification manuelle' && !CSE.app.access().busy");
  await require('./v14-shared.cjs')({evaluate,ready,check});
  await evaluate("CSE.app.go('#/tableau-de-bord')");
  await ready("document.querySelector('.friday-panel')");
  check('Accueil du vendredi limité aux commissions attribuées', await evaluate("return [...document.querySelectorAll('.friday-panel a')].some(a=>a.href.endsWith('fixture-0')) && ![...document.querySelectorAll('.friday-panel a')].some(a=>a.href.endsWith('fixture-1'))"));
  await evaluate("CSE.app.go('#/fiche/fixture-0')");
  await ready("document.querySelector('[data-item-sync]')?.textContent.includes('Partagée')");
  await evaluate(`const it=CSE.app.item('fixture-0'); it.pricing.fixed='20'; CSE.app.save('items');
    const remote=testCloud.rows[0]; remote.payload.location='Paris'; remote.version++;`);
  check('État sur la fiche · confirmation puis modification locale en mode manuel',await evaluate("return document.querySelector('[data-item-sync]').textContent.includes('manuellement')"));
  await evaluate("CSE.app.go('#/espace-partage')");
  await ready("document.querySelector('button[data-sync-action].primary')");
  await evaluate("document.querySelector('button[data-sync-action].primary').click()");
  await ready("document.querySelector('.conflict-list a')");
  await evaluate("document.querySelector('.conflict-list a').click()");
  await ready("document.querySelector('.conflict-field')");
  check('Comparaison · lieu du collègue et tarif local proposés', await evaluate("return document.querySelector('input[name=compare-location]:checked')?.value==='current' && document.querySelector('input[name=compare-pricing]:checked')?.value==='local'"));
  await evaluate("Array.from(document.querySelectorAll('#main button')).find(b=>b.textContent==='Appliquer les choix').click()");
  await ready("document.querySelector('[data-item-sync]') && CSE.app.item('fixture-0').pricing.fixed==='20' && CSE.app.item('fixture-0').location==='Paris'");
  check('Résolution · original conservé et copie archivée', await evaluate("return CSE.app.p().items.some(it=>it.cloud?.resolved && it.archived) && testCloud.rows.length===1"));
  await evaluate("CSE.app.go('#/espace-partage')");
  await ready("document.querySelector('.reset-panel')");
  await evaluate("document.querySelector('.reset-panel button').click(); document.querySelector('dialog .dlg-foot button').click();");
  check('V13 · annulation de la remise à zéro', await evaluate('return CSE.app.p().items.filter(it=>!it.archived).length===2'));
  await evaluate(`document.querySelector('.reset-panel button').click();
    const d=document.querySelector('dialog'); d.querySelector('input').value='EFFACER'; d.querySelector('.dlg-foot .danger').click();`);
  await ready("CSE.app.p()?.items.length===0 && document.querySelector('h1')?.textContent==='Votre espace CSE'");
  await evaluate('window.beforeResetReload=true');
  await send('Page.reload', {});
  await ready("!window.beforeResetReload && window.CSE?.app?.access?.()?.role==='editor' && document.querySelector('h1')?.textContent==='Votre espace CSE'");
  check('V13 · remise à zéro persistante, images et instantanés effacés', await evaluate("return CSE.app.p().issues.length===0 && CSE.images.usage().count===0 && !CSE.store.canUndo() && !CSE.store.snapshots().length && CSE.app.access().role==='editor'"));
  await evaluate("sessionStorage.setItem('test-role','admin'); sessionStorage.setItem('cse-studio-massy:v9:cloud-session',JSON.stringify({access_token:'test.'+btoa(JSON.stringify({aal:'aal2'}))+'.test',expires_at:4102444800}));");
  await send('Page.navigate', {url: url + '?verification=admin#/espace-partage'});
  await ready("document.querySelector('.accounts-panel')");
  await evaluate(`document.querySelector('.accounts-panel button').click();
    const d=document.querySelector('dialog'); d.querySelector('[type=email]').value='benevole@example.test';
    d.querySelector('textarea').value='Sports\\nCulture'; d.querySelector('.dlg-foot .primary').click();`);
  await ready("document.querySelector('dialog input[autocomplete=one-time-code]')");
  await evaluate("const d=document.querySelector('dialog');d.querySelector('input').value='123456';d.querySelector('.dlg-body button').click()");
  await ready("document.querySelector('dialog input[readonly]')?.value.includes('#activation=')");
  check('V15 · lien privé présenté après confirmation du second facteur',true);
  await evaluate("document.querySelector('dialog .dlg-foot button').click()");
  await ready("document.querySelector('.account-row')");
  await evaluate("[...document.querySelectorAll('.account-row button')].find(b=>b.textContent==='Nouveau lien privé').click()");
  await ready("document.querySelector('dialog input[autocomplete=one-time-code]')");
  await evaluate("const d=document.querySelector('dialog');d.querySelector('input').value='123456';d.querySelector('.dlg-body button').click()");
  await ready("document.querySelector('dialog input[readonly]')?.value.includes('type=recovery')");
  await evaluate("document.querySelector('dialog .dlg-foot button').click()");
  check('V13 · attribution de deux commissions par l’administrateur', await evaluate("return document.querySelector('.account-row').textContent.includes('Sports, Culture')"));
  await evaluate(`document.querySelector('.account-row button').click(); const d=document.querySelector('dialog');
    const s=d.querySelector('select');s.value='reader';s.dispatchEvent(new Event('change')); d.querySelector('.dlg-foot .primary').click();`);
  await ready("document.querySelector('.account-row')?.textContent.includes('Lecture seule')");
  await evaluate("document.querySelector('.account-row .danger').click(); document.querySelector('dialog .dlg-foot .danger').click()");
  await ready("document.querySelector('.account-list') && !document.querySelector('.account-row')");
  check('V13 · passage en lecture seule et retrait du compte', await evaluate("return sessionStorage.getItem('test-accounts')==='[]'"));
};
