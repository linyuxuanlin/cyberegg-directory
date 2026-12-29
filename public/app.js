'use strict';
(()=>{
const data=window.CYBER_EGG_DATA,$=id=>document.getElementById(id);
const tax=data.taxonomy,offers=data.offers,byId=new Map(offers.map(r=>[r.id,r])),nodes=new Map([...document.querySelectorAll('[data-id]')].map(el=>[el.dataset.id,el]));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const statusOf=r=>r.status==='expired'||(r.deadline&&r.deadline<today())?'expired':r.status==='unknown'||Date.parse(today())-Date.parse(r.lastVerified)>30*86400000?'unknown':'active';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
const keyMap={category:'categories',audience:'audiences',cadence:'cadences',payment:'payments',type:'types'};
const defaults={status:'active',category:'all',audience:'all',cadence:'all',payment:'all',type:'all',q:'',watch:false,sort:'priority'};
let state={...defaults},saved=new Set();
try{const v=JSON.parse(localStorage.getItem('cyberegg.watch.v1')||'[]');if(Array.isArray(v))saved=new Set(v.filter(s=>byId.has(s)))}catch{}
const urlState=()=>{const p=new URL(location.href).searchParams,out={...defaults};for(const k of Object.keys(keyMap)){if(Object.hasOwn(tax[keyMap[k]],p.get(k)))out[k]=p.get(k)}if(['active','unknown','expired','all'].includes(p.get('status')))out.status=p.get('status');out.q=(p.get('q')||'').slice(0,180);out.watch=p.get('watch')==='1';if(['priority','recent','deadline'].includes(p.get('sort')))out.sort=p.get('sort');return out};
state=urlState();
const advanced=$('advanced');const mq=matchMedia('(max-width: 820px)');if(advanced){advanced.open=!mq.matches||['audience','cadence','payment','type'].some(k=>state[k]!=='all');mq.addEventListener('change',e=>{if(!e.matches)advanced.open=true;});}
function syncURL(){try{const url=new URL(location.href);for(const k of Object.keys(defaults)){url.searchParams.delete(k);if(state[k]!==defaults[k])url.searchParams.set(k,k==='watch'?'1':String(state[k]));}history.replaceState(null,'',url);}catch{}}
const textOf=r=>norm([r.id,r.provider,r.title,r.benefit,r.terms,r.gate,r.cost,r.example,r.region,tax.categories[r.category],tax.payments[r.payment],tax.cadences[r.cadence],...r.audience.map(a=>tax.audiences[a]),tax.types[r.type],...r.source.map(s=>s.label)].join(' '));
const searchText=new Map(offers.map(r=>[r.id,textOf(r)]));
function matches(r,ignoreCat=false,ignoreState=false){
 const catOk=ignoreCat||state.category==='all'||r.category===state.category;
 const statusOk=ignoreState||state.status==='all'||statusOf(r)===state.status;
 return catOk&&statusOk&&(!state.watch||saved.has(r.id))&&(state.audience==='all'||r.audience.includes(state.audience))&&['cadence','payment','type'].every(k=>state[k]==='all'||r[k]===state[k])&&norm(state.q).split(/\s+/).filter(Boolean).every(t=>searchText.get(r.id).includes(t));
}
function labelStatus(el,r){const s=statusOf(r),badge=el.querySelector('.status');el.dataset.status=s;badge.className='status '+s;badge.innerHTML='<i></i>'+esc(tax.statuses[s]);}
function render(){
 const rows=offers.filter(r=>matches(r));
 if(state.sort==='recent')rows.sort((a,b)=>b.lastVerified.localeCompare(a.lastVerified)||a.rank-b.rank);
 else if(state.sort==='deadline')rows.sort((a,b)=>(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31')||a.rank-b.rank);
 else rows.sort((a,b)=>a.rank-b.rank);
 const set=new Set(rows.map(r=>r.id));
 for(const [id,el] of nodes){el.hidden=!set.has(id);labelStatus(el,byId.get(id));const b=el.querySelector('[data-save]'),yes=saved.has(id);b.setAttribute('aria-pressed',String(yes));b.setAttribute('aria-label',(yes?'取消关注 ':'关注 ')+byId.get(id).title);b.title=yes?'取消关注':'关注';}
 // Move visible nodes in chosen order without losing the current keyboard focus.
 const container=$('offers');for(const r of rows)container.append(nodes.get(r.id));for(const r of offers)if(!set.has(r.id))container.append(nodes.get(r.id));
 $('result-count').textContent='显示 '+rows.length+' / '+offers.length+' 条资源';$('no-results').hidden=!!rows.length;
 $('hero-all').textContent=offers.length;$('hero-active').textContent=offers.filter(r=>statusOf(r)==='active').length;$('hero-unknown').textContent=offers.filter(r=>statusOf(r)==='unknown').length;
 for(const b of document.querySelectorAll('[data-state]')){const k=b.dataset.state,yes=k===state.status;b.setAttribute('aria-pressed',String(yes));b.classList.toggle('active',yes);$('state-'+k).textContent=offers.filter(r=>k==='all'||statusOf(r)===k).length;}
 for(const b of document.querySelectorAll('[data-category]')){const k=b.dataset.category;b.setAttribute('aria-pressed',String(k===state.category));$('cat-'+k).textContent=offers.filter(r=>matches(r,true)&&(k==='all'||r.category===k)).length;}
 for(const k of ['audience','cadence','payment','type','sort'])$(k).value=state[k];
 if($('search').value!==state.q)$('search').value=state.q;$('clear-search').hidden=!state.q;
 $('watch').setAttribute('aria-pressed',String(state.watch));$('watch-count').textContent=saved.size;
 const chips=[];
 for(const [k,v] of Object.entries(state))if(v!==defaults[k]&&k!=='sort'){
  const name=k==='q'?'关键词：'+v:k==='watch'?'我的关注':k==='status'?v==='all'?'全部状态':tax.statuses[v]:tax[keyMap[k]][v];
  chips.push('<button type="button" class="chip" data-remove="'+k+'" aria-label="移除筛选 '+esc(name)+'">'+esc(name)+' <span aria-hidden="true">×</span></button>');
 }
 $('active-chips').innerHTML=chips.join('');$('quick-reset').hidden=!chips.length;syncURL();
}
function reset(){state={...defaults};render();$('search').focus()}
function set(patch){Object.assign(state,patch);render()}
function saveLocal(){try{localStorage.setItem('cyberegg.watch.v1',JSON.stringify([...saved]));}catch{}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.state){set({status:b.dataset.state});return}
 if(b.dataset.category){set({category:b.dataset.category});return}
 if(b.dataset.remove){const k=b.dataset.remove;set({[k]:defaults[k]});$('search').focus();return}
 if(b.dataset.save){const id=b.dataset.save;if(saved.has(id))saved.delete(id);else saved.add(id);saveLocal();render();if(!b.closest('article').hidden)b.focus({preventScroll:true});else $('watch').focus();return}
});
$('watch').addEventListener('click',()=>set({watch:!state.watch,status:state.watch?'active':'all',category:'all',audience:'all',cadence:'all',payment:'all',type:'all',q:''}));
$('reset').addEventListener('click',reset);$('quick-reset').addEventListener('click',reset);$('empty-reset').addEventListener('click',reset);$('clear-search').addEventListener('click',()=>{set({q:''});$('search').focus()});
$('search').addEventListener('input',e=>{if(!e.isComposing)set({q:e.target.value.slice(0,180)})});$('search').addEventListener('compositionend',e=>set({q:e.target.value.slice(0,180)}));
for(const k of ['audience','cadence','payment','type','sort'])$(k).addEventListener('change',e=>set({[k]:e.target.value}));
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();$('search').focus()}if(e.key==='Escape'&&document.activeElement===$('search')&&state.q)set({q:''})});
window.addEventListener('popstate',()=>{state=urlState();render()});
render();
})();
