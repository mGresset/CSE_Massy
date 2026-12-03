// Fonction d'administration V15. Aucun envoi de courriel.
type Environment = Record<string, string | undefined>;
function projectKey(env: Environment, dictionary: string, legacy: string) {
  const values = JSON.parse(env[dictionary] || '{}');
  return values.default || env[legacy];
}
export function createAccessHandler(env: Environment, send: typeof fetch = fetch) {
  const site = new URL(env.CSE_SITE_URL || 'https://mgresset.github.io/CSE_Massy/index.html');
  if (site.protocol !== 'https:' || site.search || site.hash || site.username || site.password) throw Error('Adresse du site invalide');
  const headers = {
    'Access-Control-Allow-Origin': site.origin, 'Vary': 'Origin', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json'
  };
  const reply = (status: number, data: object) => new Response(JSON.stringify(data), {status, headers});
  return async (request: Request) => {
    const origin = request.headers.get('origin');
    if (origin && origin !== site.origin) return reply(403, {});
    if (request.method === 'OPTIONS') return new Response(null, {status:204, headers});
    if (request.method !== 'POST') return reply(405, {});
    const bearer = request.headers.get('authorization') || '';
    if (!/^Bearer \S+$/i.test(bearer)) return reply(401, {message:'Connexion requise.'});
    const publicKey = projectKey(env,'SUPABASE_PUBLISHABLE_KEYS','SUPABASE_ANON_KEY');
    const secret = projectKey(env,'SUPABASE_SECRET_KEYS','SUPABASE_SERVICE_ROLE_KEY');
    if (!secret || !publicKey || !env.SUPABASE_URL) return reply(503,{message:'Configuration Supabase incomplète.'});
    const input = request.body?.getReader();
    if (!input) return reply(400,{});
    let size = 0, text = '';
    const decoder = new TextDecoder();
    try {
      while (true) {
        const {done, value} = await input.read();
        if (done) break;
        size += value.byteLength;
        if (size > 8192) { await input.cancel(); return reply(413,{}); }
        text += decoder.decode(value,{stream:true});
      }
      text += decoder.decode();
    } catch { return reply(400,{}); }
    let body;
    try { body = JSON.parse(text); } catch { return reply(400,{}); }
    if (!body || !['create','recover'].includes(body.purpose) || typeof body.address !== 'string') return reply(400,{});
    const address = body.address.trim().toLowerCase();
    const authorize = (purpose: string) => send(env.SUPABASE_URL+'/rest/v1/rpc/cse15_link_target',{
      method:'POST', headers:{apikey:publicKey, Authorization:bearer,'Content-Type':'application/json'},
      body:JSON.stringify({address,purpose,member_role:body.member_role || null,scopes:body.scopes ?? null}),
      signal:AbortSignal.timeout(10000)
    });
    try {
      const allowed = await authorize(body.purpose);
      if (!allowed.ok) {
        const detail = await allowed.json().catch(()=>({}));
        return reply(allowed.status===404?503:403,{message:detail.code==='P0001'?detail.message:'Droits, second facteur ou migration V15 à vérifier.'});
      }
      const type = await allowed.json();
      if (type !== 'invite' && type !== 'recovery') return reply(403,{});
      const adminHeaders: Record<string,string> = {apikey:secret,'Content-Type':'application/json'};
      if (!secret.startsWith('sb_secret_')) adminHeaders.Authorization = 'Bearer '+secret;
      const response = await send(env.SUPABASE_URL+'/auth/v1/admin/generate_link',{
        method:'POST',headers:adminHeaders,body:JSON.stringify({type,email:address,redirect_to:site.href}),signal:AbortSignal.timeout(10000)
      });
      if (!response.ok) return reply(502,{message:'Lien indisponible. Retrouvez le membre dans la liste pour générer un nouveau lien.'});
      const token = (await response.json()).hashed_token;
      if (typeof token !== 'string' || !token) return reply(502,{message:'Lien indisponible.'});
      if (!(await authorize('recover')).ok) return reply(403,{message:'Les droits ont changé. Actualisez la liste.'});
      const link = new URL(site);
      link.hash = new URLSearchParams({activation:token,type}).toString();
      return reply(200,{link:link.href});
    } catch { return reply(503,{message:'Service indisponible. Actualisez la liste des membres et réessayez.'}); }
  };
}
if (typeof Deno !== 'undefined') Deno.serve(createAccessHandler(Deno.env.toObject()));
