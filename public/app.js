'use strict';
(()=>{
const data=window.CYBER_EGG_DATA,$=id=>document.getElementById(id);
const tax=data.taxonomy,offers=data.offers,byId=new Map(offers.map(r=>[r.id,r])),nodes=new Map([...document.querySelectorAll('[data-id]')].map(el=>[el.dataset.id,el]));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let day=today();
const statusOf=r=>r.status==='expired'||(r.deadline&&r.deadline<day)?'expired':r.status==='unknown'||Date.parse(day)-Date.parse(r.lastVerified)>30*86400000?'unknown':'active';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
const keyMap={category:'categories',audience:'audiences',cadence:'cadences',payment:'payments',type:'types'};
const defaults={status:offers.some(r=>statusOf(r)==='active')?'active':'all',category:'all',audience:'all',cadence:'all',payment:'all',type:'all',q:'',watch:false,sort:'priority'};
let state={...defaults},saved=new Set();
try{const v=JSON.parse(localStorage.getItem('cyberegg.watch.v1')||'[]');if(Array.isArray(v))saved=new Set(v.filter(s=>byId.has(s)))}catch{}
const urlState=()=>{const p=new URL(location.href).searchParams,out={...defaults};for(const k of Object.keys(keyMap)){if(Object.hasOwn(tax[keyMap[k]],p.get(k)))out[k]=p.get(k)}if(['active','unknown','expired','all'].includes(p.get('status')))out.status=p.get('status');out.q=(p.get('q')||'').slice(0,180);out.watch=p.get('watch')==='1';if(['priority','recent','deadline'].includes(p.get('sort')))out.sort=p.get('sort');return out};
state=urlState();
const advanced=$('advanced');const mq=matchMedia('(max-width: 1020px)');if(advanced){advanced.open=!mq.matches||['audience','cadence','payment','type'].some(k=>state[k]!=='all');mq.addEventListener('change',e=>{advanced.open=!e.matches;});}
function syncURL(){try{const url=new URL(location.href);for(const k of Object.keys(defaults)){url.searchParams.delete(k);if(state[k]!==defaults[k])url.searchParams.set(k,k==='watch'?'1':String(state[k]));}history.replaceState(null,'',url);}catch{}}
const textOf=r=>norm([r.id,r.provider,r.title,r.benefit,r.terms,r.gate,r.cost,r.example,r.region,tax.categories[r.category],r.type==='fabrication'?'自定义 自有设计 打样':'',r.category==='Materials'?'标准样件':'',tax.payments[r.payment],tax.cadences[r.cadence],...r.audience.map(a=>tax.audiences[a]),tax.types[r.type],...r.source.map(s=>s.label)].join(' '));
const searchText=new Map(offers.map(r=>[r.id,textOf(r)]));
function matches(r,ignoreCat=false,ignoreState=false){
 const catOk=ignoreCat||state.category==='all'||r.category===state.category;
 const statusOk=ignoreState||state.status==='all'||statusOf(r)===state.status;
 return catOk&&statusOk&&(!state.watch||saved.has(r.id))&&(state.audience==='all'||r.audience.includes(state.audience))&&['cadence','payment','type'].every(k=>state[k]==='all'||r[k]===state[k])&&norm(state.q).split(/\s+/).filter(Boolean).every(t=>searchText.get(r.id).includes(t));
}
function labelStatus(el,r){const s=statusOf(r),badge=el.querySelector('.status');el.dataset.status=s;badge.className='status '+s;badge.innerHTML='<i></i>'+esc(tax.statuses[s]);}
function render(){
 day=today();
 $('offers').dataset.view=state.status;
 const rows=offers.filter(r=>matches(r));
 if(state.sort==='recent')rows.sort((a,b)=>b.lastVerified.localeCompare(a.lastVerified)||a.rank-b.rank);
 else if(state.sort==='deadline')rows.sort((a,b)=>(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31')||a.rank-b.rank);
 else rows.sort((a,b)=>a.rank-b.rank);
 const set=new Set(rows.map(r=>r.id));
 for(const [id,el] of nodes){el.hidden=!set.has(id);labelStatus(el,byId.get(id));const b=el.querySelector('[data-save]'),yes=saved.has(id);b.setAttribute('aria-pressed',String(yes));b.setAttribute('aria-label',(yes?'取消关注 ':'关注 ')+byId.get(id).title);b.title=yes?'取消关注':'关注';}
 // Move visible nodes in chosen order without losing the current keyboard focus.
 const container=$('offers');
 rows.forEach((r,index)=>{
   const el=nodes.get(r.id);
   if(container.children[index]!==el)container.insertBefore(el,container.children[index]);
 });
 $('result-count').textContent='显示 '+rows.length+' / '+offers.length+' 条';$('no-results').hidden=!!rows.length;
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
 $('empty-reset').textContent=defaults.status==='all'?'查看全部记录':'返回规则可查';
 $('active-chips').innerHTML=chips.join('');$('quick-reset').hidden=!chips.length;syncURL();
}
function revealCategory(){
 const group=document.querySelector('.category-group'),selected=group.querySelector('[aria-pressed=true]');
 if(group.scrollWidth>group.clientWidth)group.scrollLeft=selected.offsetLeft-group.offsetLeft-(group.clientWidth-selected.offsetWidth)/2;
}
function reset(){state={...defaults};if(mq.matches)advanced.open=false;render();revealCategory();$('search').focus()}
function set(patch){Object.assign(state,patch);render()}
function saveLocal(){try{localStorage.setItem('cyberegg.watch.v1',JSON.stringify([...saved]));}catch{}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.state){set({status:b.dataset.state});return}
 if(b.dataset.category){set({category:b.dataset.category});revealCategory();return}
 if(b.dataset.remove){const k=b.dataset.remove;set({[k]:defaults[k]});revealCategory();$('search').focus();return}
 if(b.dataset.save){const id=b.dataset.save;if(saved.has(id))saved.delete(id);else saved.add(id);saveLocal();render();if(!b.closest('article').hidden)b.focus({preventScroll:true});else $('watch').focus();return}
});
$('watch').addEventListener('click',()=>{set({watch:!state.watch,status:state.watch?defaults.status:'all',category:'all',audience:'all',cadence:'all',payment:'all',type:'all',q:''});revealCategory();$('directory').scrollIntoView({block:'start'})});
$('reset').addEventListener('click',reset);$('quick-reset').addEventListener('click',reset);$('empty-reset').addEventListener('click',reset);$('clear-search').addEventListener('click',()=>{set({q:''});$('search').focus()});
$('search').addEventListener('input',e=>{if(!e.isComposing)set({q:e.target.value.slice(0,180)})});$('search').addEventListener('compositionend',e=>set({q:e.target.value.slice(0,180)}));
for(const k of ['audience','cadence','payment','type','sort'])$(k).addEventListener('change',e=>set({[k]:e.target.value}));
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();$('search').focus()}if(e.key==='Escape'&&document.activeElement===$('search')&&state.q)set({q:''})});
function refresh(){
 try{saved=new Set(JSON.parse(localStorage.getItem('cyberegg.watch.v1')||'[]').filter(id=>byId.has(id)))}catch{}
 render()
}
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
window.addEventListener('storage',e=>{if(e.key==='cyberegg.watch.v1'||!e.key)refresh()});
window.addEventListener('popstate',()=>{state=urlState();render()});
render();
document.documentElement.classList.add('ready');
revealCategory();
})();
