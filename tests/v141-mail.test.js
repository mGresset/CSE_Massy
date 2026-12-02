'use strict';
const {assert,test,done}=require('./lib/assert-ext');
(async()=>{
  const {createHandler}=await import('../supabase/functions/cse-accounts/handler.js');
  const env={SUPABASE_URL:'https://project.example',SUPABASE_SERVICE_ROLE_KEY:'server-fixture',SUPABASE_ANON_KEY:'public-fixture',
    CSE_SITE_URL:'https://studio.example/index.html',RESEND_API_KEY:'provider-fixture',CSE_MAIL_FROM:'studio@example.test',CSE_FIRST_ADMIN_EMAIL:'owner@example.test'};
  let job=null, finished, sent=[], pending=[], calls=[], allowAdmin=false, failMail=false;
  async function fake(url,options){
    const original=JSON.parse(options.body),path=new URL(url).pathname; calls.push({path,body:original,headers:options.headers});
    let body=null,status=200;
    if(path.endsWith('cse15_take_mail')){body=job;job=null;}
    if(path.endsWith('cse15_finish_mail'))finished=original;
    if(path.endsWith('cse15_mail_status')&&!allowAdmin)status=403;
    if(path.endsWith('cse15_worker_ok'))body=original.worker_token==='clock-fixture';
    if(path.endsWith('generate_link'))body={hashed_token:'opaque-token'};
    if(url.includes('resend.com')){sent.push(original);if(failMail)status=503;}
    return new Response(JSON.stringify(body),{status});
  }
  const handler=createHandler(env,fake,p=>pending.push(p));
  const invoke=(data,headers={})=>handler(new Request('https://edge.example/',{method:'POST',headers,body:JSON.stringify(data)}));
  job={id:'j1',lease:'lease',kind:'activate',recipients:['member@example.test'],link_type:'invite'};
  let res=await invoke({action:'request',email:'member@example.test',name:'Member',commission:'Sports',owner_email:'untrusted@example.test',role:'admin',redirect_to:'https://untrusted.example'});
  const response=await res.text(); await Promise.all(pending);pending=[];
  test('le service utilise le propriétaire privé et le lien du site déployé',()=>{
    assert.equal(res.status,202);assert.deepEqual(JSON.parse(response),{ok:true});
    const {body}=calls.find(c=>c.path.endsWith('cse15_start'));assert.equal(body.owner_email,env.CSE_FIRST_ADMIN_EMAIL);assert.equal(body.member_role,undefined);
    assert.ok(sent[0].text.includes('https://studio.example/index.html#activation=opaque-token&type=invite'));
    assert.equal(sent[0].to[0],'member@example.test');assert.ok(finished.delivered);assert.ok(!response.includes('opaque-token'));
  });
  res=await invoke({action:'recover',email:'unknown@example.test'});await Promise.all(pending);
  test('récupération publique sans divulgation d’identité',()=>assert.equal(res.status,202));
  res=await invoke({action:'dispatch'},{Authorization:'Bearer member'});
  test('seul un administrateur vérifié ou le travail planifié peut relancer',()=>assert.equal(res.status,403));
  job={id:'j2',lease:'lease2',kind:'notify',recipients:['admin-a@example.test','admin-b@example.test']};sent=[];
  await invoke({action:'dispatch'},{Authorization:'Bearer clock-fixture','x-cse-worker':'1'});
  test('chaque administrateur reçoit une notification personnelle',()=>{assert.equal(sent.length,2);assert.ok(sent.every(m=>m.to.length===1 && m.text.includes('#/espace-partage')));});
  allowAdmin=true; failMail=true; job={id:'j3',lease:'lease3',kind:'activate',recipients:['member@example.test'],link_type:'recovery'};
  await invoke({action:'dispatch'},{Authorization:'Bearer admin'});
  test('une panne de messagerie libère le travail pour une nouvelle tentative',()=>assert.deepEqual(finished,{job_id:'j3',token:'lease3',delivered:false}));
  res=await invoke({action:'recover',email:'member@example.test'},{Origin:'https://another.example'});
  test('les requêtes provenant d’un autre site sont refusées',()=>assert.equal(res.status,403));
  done('V14.1 · service de demandes et distribution des courriels');
})().catch(err=>{console.error(err);process.exitCode=1;});

