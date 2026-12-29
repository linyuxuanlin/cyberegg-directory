'use strict';
(()=>{
 const el=document.querySelector('[data-offer-id]'),d=window.CYBER_EGG_DATA;
 const offers=new Map(d.offers.map(r=>[r.id,r])),r=offers.get(el.dataset.offerId);
 if(!r)return;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const status=x=>x.status==='expired'||(x.deadline&&x.deadline<day)?'expired':x.status==='unknown'||Date.parse(day)-Date.parse(x.lastVerified)>30*86400000?'unknown':'active';
 const s=status(r),badge=el.querySelector('.status');
 el.dataset.status=s;
 badge.className='status '+s;
 badge.replaceChildren(document.createElement('i'),d.taxonomy.statuses[s]);
 document.getElementById('status-note').textContent=window.CYBER_EGG_NOTICES[s];
 const related=el.querySelector('.related');
 if(related){
  related.querySelectorAll('[data-related]').forEach(a=>a.hidden=status(offers.get(a.dataset.related))!=='active');
  related.hidden=!related.querySelector('a:not([hidden])');
 }
 const button=el.querySelector('[data-save]'),key='cyberegg.watch.v1';
 function load(){
  try{return new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(id=>offers.has(id)))}catch{return new Set()}
 }
 function show(saved){
  const yes=saved.has(r.id);
  button.title=yes?'取消关注':'关注';
  button.setAttribute('aria-pressed',String(yes));
  button.setAttribute('aria-label',button.title+' '+r.title);
 }
 button.addEventListener('click',()=>{
  const saved=load();
  saved.has(r.id)?saved.delete(r.id):saved.add(r.id);
  try{localStorage.setItem(key,JSON.stringify([...saved]));show(saved)}
  catch{button.title='本机存储不可用'}
 });
 for(const event of ['pageshow','storage'])window.addEventListener(event,()=>show(load()));
 show(load());
 document.documentElement.classList.add('ready');
})();
