'use strict';
// Parcours du rédacteur avec le contrat HTTP PostgREST. Les RPC sont exercées en PostgreSQL dans la suite d’intégration.
module.exports=async function ({evaluate,ready,check}) {
  await evaluate("const p=CSE.app.p(), it=CSE.app.item('fixture-0'), issue=CSE.model.weeklyIssue('2027-03-08');"+
    "issue.id='suivi-partage';issue.pages=[CSE.model.blankPage('item',{itemId:it.id})];"+
    "const sources=CSE.workflow.manifest(p,issue); testCloud.doc={id:'issue:'+issue.id,kind:'issue',payload:{...issue,reviewItems:sources},version:1};"+
    "testCloud.suivi={version:1,sources,groups:[{label:'Sports',key:'sports',available:true,count:1,ready:false,signature:'revision-sports',versions:{[it.id]:String(it.cloud.version)}}],sent:null};"+
    "await CSE.app.cloud.sync(); CSE.app.go('#/suivi/'+issue.id);");
  const button=text=>"[...document.querySelectorAll('button')].find(b=>b.textContent==="+JSON.stringify(text)+")";
  await ready(button('Ma commission est prête')); await evaluate(button('Ma commission est prête')+'.click()');
  await ready(button('Confirmer la relecture')); await evaluate(button('Confirmer la relecture')+'.click()');
  await ready("document.querySelector('.wf-row .chip.ok')");
  check('V14 partagée · confirmation envoyée avec la commission, le numéro et la version relue',await evaluate("return testCloud.confirm.team==='sports' && testCloud.confirm.expected==='revision-sports' && testCloud.confirm.target==='issue:suivi-partage' && testCloud.confirm.epoch===0"));
  check('V14 partagée · le rédacteur ne peut pas consigner un envoi',await evaluate("return !"+button('Consigner l’envoi')));
  await evaluate("CSE.app.go('#/fiche/fixture-0')"); await ready("document.querySelector('[data-workflow=item]')");
  await evaluate("document.querySelector('[data-workflow=item]').open=true");
  await ready(button('Nouveau commentaire'));await evaluate(button('Nouveau commentaire')+'.click()');
  await evaluate("testCloud.rejectComment=true;document.querySelector('dialog textarea').value='À confirmer vendredi';"+button('Publier le commentaire')+'.click()');
  await ready("document.querySelector('dialog [role=alert]')?.textContent.includes('Connexion interrompue')");
  check('V14 partagée · une panne conserve le message dans le dialogue',await evaluate("return document.querySelector('dialog textarea').value==='À confirmer vendredi'"));
  await evaluate("testCloud.rejectComment=false;"+button('Publier le commentaire')+'.click()');
  await ready("document.querySelector('.wf-thread')?.textContent.includes('sports@example.test')");
  check('V14 partagée · message accepté une fois après la reprise',await evaluate("return testCloud.messages.length===1 && document.querySelector('.wf-message').textContent==='À confirmer vendredi'"));
  // Conserver l’isolement des scénarios de remise à zéro du service simulé.
  await evaluate("testCloud.doc=null");
};

