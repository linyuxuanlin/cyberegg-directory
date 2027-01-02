'use strict';
// Shared by the static directory and detail pages. No network or account access.
const CyberEgg = (() => {
  const today = () => new Intl.DateTimeFormat('en-CA', {
    timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'
  }).format(new Date());
  function statusOf(r, day) {
    if (r.status === 'expired' || (r.deadline && r.deadline < day)) return 'expired';
    if (r.status !== 'active' || r.reviewed === false || Date.parse(day)-Date.parse(r.lastVerified)>30*86400000) return 'unknown';
    return 'active';
  }
  const facets = {region:'regions',category:'categories',audience:'audiences',cadence:'cadences',payment:'payments',type:'types'};
  const normalize = value => String(value??'').normalize('NFKC').toLowerCase().trim();
  function directory(data, day) {
    const {offers,taxonomy:tax} = data, en=data.language==='en';
    const defaults = {
      status:offers.some(r=>statusOf(r,day)==='active' && (!en || r.regionGroup==='international'))?'active':'all',
      region:en?'international':'all',category:'all',audience:'all',cadence:'all',
      payment:'all',type:'all',q:'',watch:false,sort:'priority'
    };
    function readState(params) {
      const state={...defaults};
      state.watch=params.get('watch')==='1';
      if(state.watch) state.region=state.status='all';
      for(const [key,dict] of Object.entries({...facets,status:'statuses'})) {
        const value=params.get(key);
        if(value==='all' || Object.hasOwn(tax[dict],value)) state[key]=value;
      }
      state.q=(params.get('q')||'').slice(0,180);
      if(['priority','recent','deadline'].includes(params.get('sort'))) state.sort=params.get('sort');
      return state;
    }
    function writeState(params,state) {
      for(const key of Object.keys(defaults)){
        params.delete(key);
        const baseline=state.watch && ['region','status'].includes(key)?'all':defaults[key];
        if(state[key]!==baseline) params.set(key,key==='watch'?'1':String(state[key]));
      }
    }
    const searchText = new Map(offers.map(r=>[r.id,normalize([
      r.id,r.provider,r.title,r.benefit,r.terms,r.gate,r.cost,r.example,r.region,r.category,
      tax.categories[r.category],tax.payments[r.payment],tax.cadences[r.cadence],tax.types[r.type],
      ...r.audience.map(a=>tax.audiences[a]),...r.source.map(s=>s.label),
      r.type==='fabrication'?(en?'custom prototype':'自定义 自有设计 打样'):'',
      r.category==='Materials'&&r.type==='sample'?(en?'standard sample':'标准样件'):''
    ].join(' '))]));
    function query(state,saved,asOf) {
      const words=normalize(state.q).split(/\s+/).filter(Boolean);
      const categories=Object.fromEntries(['all',...Object.keys(tax.categories)].map(k=>[k,0]));
      const statuses={all:0,active:0,unknown:0,expired:0};
      const rows=[];
      for(const r of offers){
        if(state.region!=='all' && (r.regionGroup!==state.region || (en && state.region==='international' && r.reviewed!==true)))continue;
        if(state.watch && !saved.has(r.id))continue;
        if(state.audience!=='all' && !r.audience.includes(state.audience))continue;
        if(['cadence','payment','type'].some(k=>state[k]!=='all' && r[k]!==state[k]))continue;
        if(!words.every(w=>searchText.get(r.id).includes(w)))continue;
        const status=statusOf(r,asOf);
        const categoryOK=state.category==='all'||r.category===state.category;
        if(categoryOK){statuses.all++;statuses[status]++;}
        if(state.status!=='all' && state.status!==status)continue;
        categories.all++;categories[r.category]++;
        if(categoryOK)rows.push(r);
      }
      const sorters={
        priority:(a,b)=>a.rank-b.rank,
        recent:(a,b)=>b.lastVerified.localeCompare(a.lastVerified)||a.rank-b.rank,
        deadline:(a,b)=>(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31')||a.rank-b.rank
      };
      rows.sort(sorters[state.sort]);
      return {rows,categories,statuses};
    }
    return {defaults,readState,writeState,query};
  }

  const key='cyberegg.watch.v1';
  function watchlist(byId,en) {
    let saved=new Set();
    function read(){
      try {
        const ids=JSON.parse(localStorage.getItem(key)||'[]');
        saved=new Set(Array.isArray(ids)?ids.filter(id=>byId.has(id)):[]);
      } catch { saved=new Set(); }
      return saved;
    }
    function toggle(id){
      const next=new Set(read());
      if(next.has(id))next.delete(id);else next.add(id);
      try {
        localStorage.setItem(key,JSON.stringify([...next]));
        saved=next;
      } catch {
        const error=document.getElementById('storage-error');
        error.hidden=false;
        error.textContent=en?'Browser storage unavailable. Changes could not be saved.':'浏览器存储不可用，关注更改未保存。';
      }
    }
    function paint(button) {
      const id=button.dataset.save, yes=saved.has(id);
      button.title=en?(yes?'Remove from saved':'Save'):(yes?'取消关注':'关注');
      button.setAttribute('aria-pressed',String(yes));
      button.setAttribute('aria-label',button.title+' '+byId.get(id).title);
    }
    read();
    return {read,toggle,paint,get ids(){return saved;}};
  }
  function label(el,r,tax,day) {
    const s=statusOf(r,day),badge=el.querySelector('.status');
    el.dataset.status=s;
    badge.className='status '+s;
    badge.replaceChildren(document.createElement('i'),tax.statuses[s]);
    const verified=el.querySelector('.verified');
    if(verified && document.documentElement.lang==='en'){
      const due=Date.parse(day)-Date.parse(r.lastVerified)>=7*86400000;
      verified.classList.toggle('stale',due);
      if(due && !verified.querySelector('small')) {
        const flag=document.createElement('small');
        flag.textContent=' · Review due';
        verified.append(flag);
      }
    }
    return s;
  }
  return {today,statusOf,facets,directory,watchlist,label};
})();
if(typeof module==='object' && module.exports) module.exports=CyberEgg;
