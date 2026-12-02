/* Accueil public et mise en service des comptes. Aucun contenu de travail dans cette vue. */
(function(root){
  'use strict';
  var C=root.CSE,App=C.app,ui=C.ui,h=ui.h;
  App.authScreen=function(auth){
    var box=h('section',{class:'card auth-card'}), mode=auth.stage || (auth.session?'session':'login'), factor=null;
    var factors=(auth.user && auth.user.factors || []).filter(function(f){return f.factor_type==='totp' && f.status==='verified';});
    function action(label,fn){return h('button',{class:'btn ghost',type:'button',onclick:fn},label);}
    function show(next){mode=next; draw();}
    function draw(){
      ui.clear(box);
      if(!auth.configured){
        box.appendChild(h('h1',{},'Bienvenue dans CSE Studio'));
        box.appendChild(h('p',{},'L’espace de votre équipe doit être relié au site une fois par la personne qui l’installe.'));
        box.appendChild(h('a',{class:'btn primary',href:'guide.html#supabase'},'Installer l’espace partagé'));
        if(auth.local) box.appendChild(action('Travailler sur cet appareil',auth.local));
        box.appendChild(h('a',{class:'btn ghost',href:'index.html?demo=1'},'Essayer la démonstration'));
        return;
      }
      var titles={login:'Se connecter',request:'Demander un accès',recover:'Recevoir un lien personnel',
        activate:'Activer mon lien',choose:'Choisir mon mot de passe',mfa:'Vérification en deux étapes',session:'Mon accès'};
      box.appendChild(h('h1',{},titles[mode]));
      if(auth.notice && (mode==='login' || mode==='session')) box.appendChild(h('p',{class:'alert info'},auth.notice));
      var form=h('form',{}), msg=h('p',{role:'status',class:'field-msg'}), actions=h('div',{class:'auth-actions'});
      box.appendChild(form);box.appendChild(msg);box.appendChild(actions);
      function field(label,type,extra){var input=h('input',Object.assign({type:type,required:true},extra));form.appendChild(ui.field(label,input));return input;}
      function submit(label,fn){
        var b=h('button',{class:'btn primary',type:'submit'},label);form.appendChild(b);
        form.onsubmit=async function(e){
          e.preventDefault();if(b.disabled || !form.reportValidity())return;
          b.disabled=true;msg.textContent='';
          try{await fn();}catch(err){msg.textContent=err.message || 'Opération indisponible. Réessayez.';}
          finally{b.disabled=false;}
        };
      }
      function done(message){ui.clear(form);msg.textContent=message;}
      if(mode==='login'){
        var email=field('Adresse e-mail','email',{autocomplete:'username'}), pass=field('Mot de passe','password',{autocomplete:'current-password'});
        submit('Se connecter',async function(){
          try{await auth.login(email.value.trim(),pass.value);}catch(e){if(e.status===400 || e.status===401)throw Error('Adresse ou mot de passe incorrect.');throw e;}
        });
        actions.appendChild(action('Mot de passe oublié / première activation',function(){show('recover');}));
        actions.appendChild(action('Demander un accès',function(){show('request');}));
      } else if(mode==='request' || mode==='recover'){
        var name,team;
        if(mode==='request')name=field('Nom et prénom','text',{maxlength:120,autocomplete:'name'});
        var address=field('Adresse e-mail','email',{maxlength:254,autocomplete:'email'});
        if(mode==='request')team=field('Commission souhaitée','text',{maxlength:120,placeholder:'Ex. Sports'});
        submit(mode==='request'?'Transmettre ma demande':'Recevoir mon lien',async function(){
          if(mode==='request'){await auth.request({name:name.value.trim(),email:address.value.trim(),commission:team.value.trim()});done('Demande prise en compte. Si elle est approuvée, vous recevrez un e-mail.');}
          else {await auth.recover(address.value.trim());done('Si cette adresse est autorisée, un lien personnel lui sera envoyé. Vérifiez aussi les indésirables.');}
        });
        actions.appendChild(action('Retour à la connexion',function(){show('login');}));
      } else if(mode==='activate'){
        form.appendChild(h('p',{},'Continuez pour vérifier votre adresse et choisir votre mot de passe.'));
        submit('Continuer',async function(){try{await auth.activate();}catch{throw Error('Lien expiré ou déjà utilisé. Demandez un nouveau lien personnel.');}});
        actions.appendChild(action('Demander un nouveau lien',function(){show('recover');}));
      } else if(mode==='choose'){
        var password=field('Nouveau mot de passe','password',{minlength:12,autocomplete:'new-password'});
        var confirm=field('Confirmer le mot de passe','password',{minlength:12,autocomplete:'new-password'});
        form.appendChild(h('p',{class:'small muted'},'Utilisez au moins 12 caractères.'));
        submit('Enregistrer mon mot de passe',function(){
          if(password.value!==confirm.value)throw Error('Les mots de passe doivent correspondre.');
          return auth.choosePassword(password.value);
        });
      } else if(mode==='mfa'){
        if(!factor && !factors.length){
          form.appendChild(h('p',{},'Protégez votre compte avec une application d’authentification sur votre téléphone.'));
          submit('Configurer mon application',async function(){factor=await auth.enroll();draw();});
        }else{
          if(factor){
            var qr=factor.totp.qr_code;
            form.appendChild(h('p',{},'Scannez ce code dans votre application d’authentification.'));
            form.appendChild(h('img',{class:'auth-qr',alt:'Code à scanner pour ajouter CSE Studio',src:qr.startsWith('data:image/svg+xml')?qr:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr)}));
            form.appendChild(h('details',{},h('summary',{},'Saisir la clé manuellement'),h('code',{},factor.totp.secret)));
          }
          var pick;
          if(factors.length>1){pick=ui.selectEl(factors.map(function(f){return {id:f.id,label:f.friendly_name || f.id};}),factors[0].id);form.appendChild(ui.field('Application',pick));}
          var code=field('Code à six chiffres','text',{inputmode:'numeric',pattern:'[0-9]{6}',maxlength:6,autocomplete:'one-time-code'});
          submit('Vérifier le code',async function(){
            try{await auth.verifyFactor(factor?factor.id:pick?pick.value:factors[0].id,code.value);}catch{throw Error('Code refusé ou expiré. Saisissez le code actuellement affiché.');}
          });
        }
      }
      if(auth.session && mode!=='login')actions.appendChild(action('Se déconnecter',function(){auth.logout().catch(function(e){msg.textContent=e.message;});}));
    }
    draw();return box;
  };
})(window);

