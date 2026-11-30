# Banc de rendu Chromium isolé (sans navigation ni serveur, sans accès réseau).
# Prérequis : Python, Playwright et Chromium. Usage :
# python tests/e2e/visual-audit.py . /tmp/cse-audit-v121
# localStorage et sessionStorage simulés en mémoire. Ce test ne remplace pas un E2E GitHub Pages.
from pathlib import Path
import re,json,sys,base64
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
html=(root/'index.html').read_text();scripts=re.findall(r'<script src="([^"?]+)[^"]*" defer></script>',html);html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1440,'height':1000});page.route('**/*',lambda route:route.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 page.evaluate("()=>{let m=new Map();Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>Array.from(m.keys())[i],get length(){return m.size}}});Object.defineProperty(window,'sessionStorage',{configurable:true,value:window.localStorage})}")
 for s in ['css/app.css','css/slide.css']:page.add_style_tag(content=(root/s).read_text())
 for s in scripts:page.add_script_tag(content=(root/s).read_text())
 page.wait_for_timeout(300);page.evaluate("()=>{CSE.store.setVolatile(true);CSE.store.set(CSE.demo.build('2026-11-09'),'demo');CSE.app.updateBrand()}")
 # Embed the bundled images directly in the isolated renderer, without accessing the network.
 pics={f'assets/{n}':'data:image/jpeg;base64,'+base64.b64encode((root/'assets'/n).read_bytes()).decode() for n in ['bandeau-cse.jpg','sri-lanka.jpg']}
 page.evaluate("pics=>{window.__pics=pics;let original=CSE.renderHTML.resolve; /* renderHTML closure uses src directly; prepare fixtures with data URIs */ let p=CSE.store.get();p.settings.appearance.banner.src=pics['assets/bandeau-cse.jpg'];p.items.filter(i=>i.type==='activity').forEach(i=>i.photos=[pics['assets/sri-lanka.jpg']]);}",pics)
 views=['dashboard','library','activityPlanning','vieImport','issues','composer','templates','settings','exports','editor'];results=[]
 for width in [1440,1024,390,320]:
  page.set_viewport_size({'width':width,'height':1000})
  for v in views:
   try:
    page.evaluate("v=>{const el=document.querySelector('#main');el.replaceChildren();let p=CSE.store.get();let args=v==='editor'?[p.items.find(i=>i.type==='activity').id]:v==='composer'?[p.activeIssueId]:[];CSE.app.views[v].render(el,args)}",v);page.wait_for_timeout(180)
    res=page.evaluate('''()=>{let W=document.documentElement.clientWidth;let bad=[];for(let e of document.querySelectorAll('#main .btn,#main .card,#main .field,#main .chip,#main h1,#main h2,#main h3,#main .planning-stats>div,#main .pg,#main .cat-row,#main .steps button,#main .workflow-step')){if(!e.getClientRects().length||e.closest('.planning-table-wrap'))continue;let r=e.getBoundingClientRect();if(r.right>W+2||r.left< -2||e.scrollWidth>e.clientWidth+3&&getComputedStyle(e).overflowX==='visible')bad.push([e.className,e.textContent.trim().slice(0,55),Math.round(r.right),e.scrollWidth-e.clientWidth]);}return{docWidth:document.documentElement.scrollWidth,bad,slides:document.querySelectorAll('.cse-slide').length,domOverflow:document.querySelectorAll('.cse-dom-overflow').length,head:document.querySelector('h1')?.textContent};}''');results.append({'view':v,'width':width,**res});print(width,v,res['docWidth'],res['bad'][:3],res['domOverflow'],flush=True)
    if width in [1440,390] and v in ['activityPlanning','composer','settings','library','editor']:page.screenshot(path=str(out/f'{width}-{v}.png'),timeout=3000)
   except Exception as e:results.append({'view':v,'width':width,'error':str(e)});print('ERROR',v,str(e)[:200],flush=True)
 page.add_script_tag(content=(root/'tests/fixtures/v10-cases.js').read_text());page.set_viewport_size({'width':1440,'height':1000})
 checks=page.evaluate('''()=>{let x=CSE_V10_CASES.build(CSE,'2026-11-09',()=>window.__pics['assets/sri-lanka.jpg']);x.project.settings.appearance.banner.src=window.__pics['assets/bandeau-cse.jpg'];let el=document.querySelector('#main');el.replaceChildren();let all=CSE.templates.renderIssue(x.project,x.issue).flatMap(r=>r.slides);let failures=[];for(let i=0;i<all.length;i++){let frame=document.createElement('div');frame.style.width='1200px';el.appendChild(frame);let r=CSE.renderHTML.render(all[i],frame);if(r.domOverflow.length)failures.push({slide:i+1,template:all[i].templateId,fields:r.domOverflow});frame.remove()}return{total:all.length,failures};}''');print('SLIDES',checks,flush=True)
 (out/'browser.json').write_text(json.dumps({'results':results,'errors':errors,'slides':checks},ensure_ascii=False,indent=2));b.close()
