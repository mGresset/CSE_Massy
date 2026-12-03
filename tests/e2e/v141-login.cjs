'use strict';
module.exports=async function({send,evaluate,base,check,shot}){
  const url=base.split('?')[0]+'?comptes=1';
  async function wait(expr){
    for(let i=0;i<100;i++){
      if(await evaluate('return !!('+expr+')'))return;
      await new Promise(resolve=>setTimeout(resolve,80));
    }
    throw Error('Connexion · attente de '+expr+' · '+await evaluate("return document.querySelector('#main')?.textContent?.slice(0,480)"));
  }
  async function click(label){
    const button="[...document.querySelectorAll('button')].find(b=>b.textContent==="+JSON.stringify(label)+")";
    await wait(button+' && !('+button+').disabled');await evaluate(button+'.click()');
  }
  async function fill(values){
    await evaluate("const inputs=[...document.querySelectorAll('.auth-card form input')];"+
      JSON.stringify(values)+".forEach((value,i)=>inputs[i].value=value);");
  }
  await evaluate("sessionStorage.removeItem('cse-studio-massy:v9:cloud-session')");
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"("+function(){
    window.CSE_CLOUD_CONFIG={url:'https://accounts.test',key:'public-fixture'};
    const original=window.fetch;
    window.fetch=async function(input,options={}){
      if(!String(input).startsWith('https://accounts.test'))return original(input,options);
      const path=new URL(input).pathname, args=JSON.parse(options.body||'{}');
      let data=null,status=200;
      const session=aal=>({access_token:'test.'+btoa(JSON.stringify({aal}))+'.test',refresh_token:'fixture-refresh',expires_at:4102444800});
      if(path.endsWith('/cse15_contact'))data='Secrétariat du CSE · bureau A';
      else if(path.endsWith('/verify') && !path.includes('/factors/')){
        if(sessionStorage.getItem('used-'+args.token_hash))status=400;
        else {sessionStorage.setItem('used-'+args.token_hash,'1');data=session('aal1');}
      }
      else if(path.endsWith('/token')){if(!sessionStorage.getItem('test-password-set'))status=400;else data=session('aal1');}
      else if(path.endsWith('/user') && options.method==='PUT'){sessionStorage.setItem('test-password-set','1');data={id:'owner'};}
      else if(path.endsWith('/user'))data={id:'owner',email:'owner@example.test',factors:sessionStorage.getItem('test-enrolled')?[{id:'one',status:'verified',factor_type:'totp'}]:[]};
      else if(path.endsWith('/factors'))data={id:'one',totp:{qr_code:'<svg xmlns="http://www.w3.org/2000/svg"/>',secret:'DEMO'}};
      else if(path.endsWith('/challenge'))data={id:'challenge'};
      else if(path.endsWith('/factors/one/verify')){if(args.code!=='123456')status=400;else{sessionStorage.setItem('test-enrolled','1');data=session('aal2');}}
      else if(path.endsWith('/cse_members'))data=[{role:'admin',commissions:null}];
      else if(path.endsWith('/cse_workspace_generation')||path.endsWith('/cse15_mail_status'))data=0;
      else if(path.endsWith('/cse_documents'))data=options.method==='POST'?[{id:args.id,version:1}]:[];
      else if(path.includes('/rest/'))data=[];
      return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
    };
  }.toString()+")()"});
  await send('Page.navigate',{url:url+'#/bibliotheque'});
  await wait("document.querySelector('.auth-card input[autocomplete=username]')");
  check('14.1 · entrée directe et cache fermé avant connexion',await evaluate("return CSE.app.p().items.length===0 && !document.querySelector('.reset-panel') && !document.querySelector('.steps')"));
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:820,deviceScaleFactor:1,mobile:false});
  check('14.1 · connexion et guide lisibles sur téléphone',await evaluate("const visible=s=>document.querySelector(s).getBoundingClientRect().height>0; return document.documentElement.scrollWidth<=321 && visible('.public-guide') && !visible('.mainnav') && document.querySelector('input[type=email]').offsetHeight===document.querySelector('input[type=password]').offsetHeight"));
  await shot('v141-connexion-mobile.png');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await click('Contacter l’administrateur');
  await wait("document.querySelector('.auth-card')?.textContent.includes('Secrétariat du CSE · bureau A')");
  await click('Retour à la connexion');
  check('V15 · seul le contact choisi est affiché avant connexion',await evaluate("return !document.querySelector('.auth-card').textContent.includes('Recevoir mon lien')"));
  await send('Page.navigate',{url:url+'&activation=1#activation=jeton-test&type=invite'});
  await click('Continuer');await wait("document.querySelector('.auth-card input[autocomplete=new-password]')");
  const phrase='fixture-'+Date.now();
  await fill([phrase,phrase]);await click('Enregistrer mon mot de passe');await click('Configurer mon application');
  await wait("document.querySelector('.auth-qr')");await fill(['111111']);await click('Vérifier le code');
  await wait("document.querySelector('.auth-card')?.textContent.includes('Code refusé')");
  check('14.1 · administration verrouillée pendant l’enrôlement TOTP',await evaluate("return !CSE.app.access().role && CSE.app.p().items.length===0"));
  await fill(['123456']);await click('Vérifier le code');await wait("window.CSE?.app?.access?.()?.role==='admin' && !document.querySelector('.auth-card') && document.querySelector('#main h1')");
  check('14.1 · invitation, création du mot de passe et double authentification',true);
  await evaluate("CSE.app.go('#/espace-partage');window.accountKey=CSE.store.KEY;sessionStorage.setItem('test-account-key',accountKey);CSE.app.p().workflow={items:{},issues:{}};CSE.store.saveNow()");
  await click('Se déconnecter');await wait("document.querySelector('dialog[open]')");
  await click('Rester connecté');await wait("!document.querySelector('dialog[open]')");
  check('14.1 · la déconnexion permet de conserver un travail local',await evaluate("return CSE.app.access().role==='admin' && !!CSE.app.p().workflow"));
  await evaluate('window.beforeLogout=true');
  await click('Se déconnecter');await click('Effacer ma copie et quitter');
  await wait("!window.beforeLogout && document.querySelector('.auth-card input[autocomplete=username]') && !sessionStorage.getItem('cse-studio-massy:v9:cloud-session')");
  check('14.1 · déconnexion, purge du cache et retour à la connexion',await evaluate("return !JSON.parse(localStorage.getItem(sessionStorage.getItem('test-account-key'))||'{}').workflow && localStorage.getItem('cse-studio-massy:v9:project')!==null"));
  await fill(['owner@example.test',phrase]);await click('Se connecter');await wait("document.querySelector('.auth-card input[autocomplete=one-time-code]')");
  await fill(['123456']);await click('Vérifier le code');await wait("window.CSE?.app?.access?.()?.role==='admin' && document.querySelector('#main h1') && !document.querySelector('.auth-card')");
  check('14.1 · seconde connexion par mot de passe et code sans nouveau lien',true);
  await send('Page.navigate',{url:url+'&recovery=1#activation=second-jeton&type=recovery'});
  await click('Continuer');await wait("document.querySelector('.auth-card input[autocomplete=one-time-code]')");
  await fill(['123456']);await click('Vérifier le code');
  await wait("document.querySelector('.auth-card input[autocomplete=new-password]')");
  await fill([phrase+'x',phrase+'x']);await click('Enregistrer mon mot de passe');
  await wait("window.CSE?.app?.access?.()?.role==='admin' && !document.querySelector('.auth-card')");
  await send('Page.navigate',{url:url+'&recovery=2#activation=second-jeton&type=recovery'});
  await click('Continuer');await wait("document.querySelector('.auth-card')?.textContent.includes('déjà utilisé')");
  check('V15 · récupération avec second facteur et lien déjà utilisé',true);
};

