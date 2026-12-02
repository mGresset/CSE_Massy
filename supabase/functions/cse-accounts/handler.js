export function createHandler(env, send, background) {
  const base=env.SUPABASE_URL, service=env.SUPABASE_SERVICE_ROLE_KEY;
  const site=new URL(env.CSE_SITE_URL);
  if (site.protocol!=='https:' || site.search || site.hash || site.username || site.password) throw Error('CSE_SITE_URL invalide');
  const headers={'Access-Control-Allow-Origin':site.origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
  function reply(status,body) { return new Response(JSON.stringify(body),{status,headers}); }
  async function post(url,body,key,extra={}) {
    const res=await send(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,...extra},
      signal:AbortSignal.timeout(12000),body:JSON.stringify(body)});
    if (!res.ok) throw Error('Service indisponible ('+res.status+')');
    const text=await res.text(); return text?JSON.parse(text):null;
  }
  const rpc=(name,args={},token=service)=>post(base+'/rest/v1/rpc/'+name,args,token,{apikey:token===service?service:env.SUPABASE_ANON_KEY});
  async function readInput(request) {
    const reader=request.body?.getReader();
    if (!reader) throw Error('missing');
    const bytes=new Uint8Array(4096);
    let used=0;
    for (;;) {
      const {value,done}=await reader.read();
      if (done) break;
      if (used+value.length>bytes.length) { await reader.cancel(); throw RangeError('size'); }
      bytes.set(value,used); used+=value.length;
    }
    const input=JSON.parse(new TextDecoder().decode(bytes.subarray(0,used)));
    if (!input || typeof input!=='object' || Array.isArray(input)) throw Error('invalid');
    return input;
  }
  async function deliver(job) {
    let url=new URL(site), subject='Demande d’accès à CSE Studio', text;
    if (job.kind==='activate') {
      const result=await post(base+'/auth/v1/admin/generate_link',{type:job.link_type,email:job.recipients[0],redirect_to:site.href},service,{apikey:service});
      if (!result.hashed_token) throw Error('Lien indisponible');
      url.hash=new URLSearchParams({activation:result.hashed_token,type:job.link_type}).toString();
      subject='Choisissez votre mot de passe CSE Studio';
      text='Ouvrez ce lien personnel pour définir votre mot de passe. Si vous n’attendiez pas ce message, vous pouvez l’ignorer.';
    } else {
      url.hash='/espace-partage';
      text='Une demande vous attend dans Comptes et commissions → Demandes en attente. Connectez-vous pour la traiter.';
    }
    for (const address of job.recipients) {
      const extra={};
      if(job.kind==='notify') {
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(address));
        extra['Idempotency-Key']=job.id+'/'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      }
      await post('https://api.resend.com/emails',{from:env.CSE_MAIL_FROM,to:[address],subject,text:text+'\n\n'+url.href},env.RESEND_API_KEY,extra);
    }
  }
  async function drain() {
    for (let i=0;i<8;i++) {
      const job=await rpc('cse15_take_mail');
      if (!job) break;
      if (job.skip) continue;
      let delivered=false;
      try { await deliver(job); delivered=true; }
      catch { console.warn('CSE Studio : livraison différée',job.id); }
      await rpc('cse15_finish_mail',{job_id:job.id,token:job.lease,delivered});
    }
  }
  return async function handle(request) {
    if (request.headers.get('origin') && request.headers.get('origin')!==site.origin) return reply(403,{});
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if (request.method!=='POST') return reply(405,{});
    if (!env.RESEND_API_KEY || !env.CSE_MAIL_FROM || !service) return reply(503,{message:'Le service de messagerie doit être configuré.'});
    try {
      if (Number(request.headers.get('content-length'))>4096) return reply(413,{});
      let data;
      try { data=await readInput(request); } catch (e) { return reply(e instanceof RangeError?413:400,{message:'Formulaire invalide.'}); }
      if (data.action==='dispatch') {
        const bearer=request.headers.get('authorization') || '';
        if (!bearer.startsWith('Bearer ')) return reply(403,{});
        const token=bearer.slice(7);
        if (token!==service && !(request.headers.get('x-cse-worker')==='1' && await rpc('cse15_worker_ok',{worker_token:token}))) {
          try { await rpc('cse15_mail_status',{},token); } catch { return reply(403,{}); }
        }
        await drain(); return reply(200,{ok:true});
      }
      if (!['request','recover'].includes(data.action) || typeof data.email!=='string' || data.email.length>254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return reply(400,{message:'Vérifiez votre adresse e-mail.'});
      const person=String(data.name || '').trim(), team=String(data.commission || '').trim();
      if (data.action==='request' && (!person || !team || person.length>120 || team.length>120)) return reply(400,{message:'Vérifiez votre nom et votre commission.'});
      await rpc('cse15_start',{address:data.email,purpose:data.action,person,team,owner_email:env.CSE_FIRST_ADMIN_EMAIL || ''});
      background(drain().catch(()=>console.warn('CSE Studio : nouvelle tentative de livraison nécessaire')));
      return reply(202,{ok:true});
    } catch { return reply(503,{message:'Service temporairement indisponible. Réessayez dans quelques minutes.'}); }
  };
}

