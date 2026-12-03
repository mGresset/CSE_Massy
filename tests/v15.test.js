'use strict';
const assert=require('node:assert/strict');
const {load}=require('./lib/env');
const C=load(['js/core/cloud-sync.js','js/core/workflow.js']), W=C.workflow, M=C.model;
function comparison(){
  const p=M.blankProject(), issue=M.weeklyIssue('2026-12-07'), next=M.weeklyIssue('2026-12-14');
  p.items=['Skate','Concert','Patinage'].map(id=>M.normalizeItem({id,title:id,regEnd:'2026-12-04'}));
  p.issues=[issue,next];
  const page=id=>M.blankPage('item',{itemId:id});
  issue.pages=[page('Skate'),page('Concert')];next.pages=[page('Skate'),page('Patinage')];
  p.items[0].pricing={enabled:true,mode:'fixed',fixed:'10'};
  assert.equal(W.previous(p,next.id),null);
  W.write(p,issue,{expected_version:W.issue(p,issue).version,sent_on:'2020-12-04'});
  const receipt=W.previous(p,next.id), expected=JSON.stringify(receipt.edition);
  C.compose.setOverrides(next.pages[0],p.items[0],Object.assign({},p.items[0],{pricing:{enabled:true,mode:'fixed',fixed:'18'}}));
  p.items[0].editorialStatus='approved';
  const diff=W.compare(receipt,W.edition(p,next));
  assert.deepEqual(diff.added.map(x=>x.title),['Patinage']);
  assert.deepEqual(diff.removed.map(x=>x.regEnd),['2026-12-04']);
  assert.match(diff.prices[0].before,/10/);assert.match(diff.prices[0].after,/18/);
  assert.equal(diff.changed.length,0);
  C.compose.setIssueStatus(p,next,'published');p.items[0].title='Revu après publication';
  assert.equal(W.previous(p,issue.id),null);
  assert.deepEqual(W.edition(p,next).map(x=>x.title),['Patinage','Skate']);
  assert.equal(JSON.stringify(receipt.edition),expected);
  const old=Object.assign({},receipt);delete old.edition;
  const legacy=W.compare(old,W.edition(p,next));assert.ok(legacy.legacy);assert.equal(legacy.prices.length,0);assert.equal(legacy.added.length,1);
}
async function accountLinks(){
  const {createAccessHandler}=await import('../supabase/functions/cse-access/index.ts');
  const env={SUPABASE_URL:'https://project.example',SUPABASE_SERVICE_ROLE_KEY:'server-fixture',SUPABASE_ANON_KEY:'public-fixture',CSE_SITE_URL:'https://studio.example/index.html'};
  let allowed=false, revoked=false, calls=[];
  const handler=createAccessHandler(env,async(url,request)=>{
    const args=JSON.parse(request.body);calls.push(url);
    if(url.endsWith('cse15_link_target')){
      assert.equal(request.headers.Authorization,'Bearer user-fixture');assert.equal(request.headers.apikey,'public-fixture');
      return new Response(JSON.stringify(allowed && !(revoked && args.purpose==='recover') ? (args.purpose==='create'?'invite':'recovery') : {}),{status:allowed && !(revoked && args.purpose==='recover')?200:403});
    }
    assert.ok(url.endsWith('/admin/generate_link'));
    assert.equal(request.headers.apikey,'server-fixture');return Response.json({hashed_token:'opaque',action_link:'https://ignored.example'});
  });
  const invoke=(purpose,headers)=>handler(new Request('https://edge.example/',{method:'POST',headers,body:JSON.stringify({address:'user@example.test',purpose,member_role:'editor',scopes:['Sports']})}));
  const auth={authorization:'Bearer user-fixture',origin:'https://studio.example'};
  assert.equal((await invoke('create',{})).status,401);
  assert.equal((await invoke('create',Object.assign({},auth,{origin:'https://unrelated.example'}))).status,403);
  assert.equal(calls.length,0);assert.equal((await invoke('create',auth)).status,403);assert.equal(calls.length,1);
  allowed=true;
  const res=await invoke('create',auth);assert.equal(res.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await res.json(),{link:'https://studio.example/index.html#activation=opaque&type=invite'});
  assert.match((await (await invoke('recover',auth)).json()).link,/type=recovery$/);
  revoked=true;assert.equal((await invoke('create',auth)).status,403);
}
comparison();accountLinks().then(()=>console.log('V15 · comparaison des envois et génération de liens privés vérifiées.')).catch(e=>{console.error(e);process.exitCode=1;});
