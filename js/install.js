/* Assistant d’installation du site statique. Seules les coordonnées publiques passent par cette page. */
(function(){
  'use strict';
  var form=document.getElementById('install-site');
  if(!form)return;
  var result=document.getElementById('install-result'), status=document.getElementById('install-status'), urls=[];
  function link(name,body,type){
    var a=document.createElement('a'), url=URL.createObjectURL(new Blob([body],{type:type}));
    urls.push(url); a.href=url; a.download=name; a.textContent='Télécharger '+name; a.className='btn'; result.appendChild(a);
  }
  function publicKey(key){
    if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
    try{return JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}catch{return false;}
  }
  var fromDisk=location.protocol==='file:';
  document.getElementById('install-local').hidden=!fromDisk;
  var files=['schema.sql','v9_migration.sql','v13_migration.sql','v14_migration.sql','v14_1_accounts.sql','account_mail_cron.sql'];
  form.onsubmit=async function(e){
    e.preventDefault();form.querySelector('button').disabled=true;
    urls.forEach(URL.revokeObjectURL);urls=[];result.replaceChildren();
    try{
      var origin=new URL(form.elements.project.value.trim()), key=form.elements.publicKey.value.trim();
      if(origin.protocol!=='https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(origin.hostname) || origin.href!==origin.origin+'/')throw Error('Indiquez l’URL HTTPS du projet, par exemple https://votre-projet.supabase.co.');
      if(!publicKey(key))throw Error('Utilisez la clé publique publishable ou anon du projet.');
      var batch=files.slice(Number(form.elements.version.value));
      var scripts=await Promise.all(batch.map(async function(file){
        if(fromDisk){
          var selected=Array.from(form.elements.sqlFiles.files).find(function(f){return f.name===file;});
          if(!selected)throw Error('Sélectionnez le fichier '+file+' dans le dossier supabase.');
          return selected.text();
        }
        var r=await fetch('supabase/'+file);if(!r.ok)throw Error('Script SQL indisponible.');return r.text();
      }));
      scripts[scripts.length-1]=scripts[scripts.length-1].replaceAll('PROJECT_URL',origin.origin);
      link('cloud-config.js','window.CSE_CLOUD_CONFIG = '+JSON.stringify({url:origin.origin,key:key},null,2)+';\n','text/javascript');
      link('installer-cse.sql',scripts.join('\n\n'),'text/plain');
      document.getElementById('deploy-command').textContent='npx supabase functions deploy cse-accounts --project-ref '+origin.hostname.split('.')[0];
      status.textContent='Fichiers prêts pour ce projet. Suivez les étapes ci-dessous.';
    }catch(err){status.textContent=err.message;}
    finally{form.querySelector('button').disabled=false;}
  };
})();

