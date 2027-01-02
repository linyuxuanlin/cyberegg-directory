'use strict';
(()=>{
  const source=window.CYBER_EGG_DATA, regions=window.CYBER_EGG_REGIONS;
  const $=id=>document.getElementById(id);
  const data=regions ? {...source,taxonomy:{...source.taxonomy,regions:regions.labels},
    offers:source.offers.map(r=>({...r,regionGroup:regions.groups[r.id]}))} : source;
  const {taxonomy:tax,offers}=data, en=data.language==='en';
  const byId=new Map(offers.map(r=>[r.id,r]));
  const nodes=new Map([...document.querySelectorAll('[data-id]')].map(el=>[el.dataset.id,el]));
  if(nodes.size!==byId.size || offers.some(r=>!nodes.has(r.id)))return;
  const watch=CyberEgg.watchlist(byId,en);
  const {defaults,readState,writeState,query}=CyberEgg.directory(data,CyberEgg.today());
  const fromURL=()=>readState(new URL(location.href).searchParams);
  const advanced=$('advanced'), mq=matchMedia('(max-width: 1020px)');
  const filters=['audience','cadence','payment','type'];
  let state=fromURL(),previous;
  function adjustFilters(){advanced.open=!mq.matches || filters.some(k=>state[k]!=='all')}
  adjustFilters();
  mq.addEventListener('change',adjustFilters);
  function syncURL(){
    try {
      const url=new URL(location.href);
      writeState(url.searchParams,state);
      if(location.href!==url.href)history.replaceState(null,'',url);
    }catch{}
  }
  function chips(){
    const box=$('active-chips');
    box.replaceChildren();
    for(const [k,v] of Object.entries(state)){
      if(k==='sort'||v===defaults[k])continue;
      const all={status:en?'All statuses':'全部状态',region:en?'All regions':'全部地区'};
      const name=k==='q'?(en?'Search · ':'关键词 ')+v:k==='watch'?(en?'Saved':'我的关注'):
        v==='all'?all[k]:k==='status'?tax.statuses[v]:tax[CyberEgg.facets[k]][v];
      const chip=document.createElement('button');
      chip.type='button';chip.className='chip';chip.dataset.remove=k;
      chip.setAttribute('aria-label',(en?'Remove filter ':'移除筛选 ')+name);
      const x=document.createElement('span');
      x.setAttribute('aria-hidden','true');x.textContent='×';
      chip.append(name,x);box.append(chip);
    }
    $('quick-reset').hidden=!box.childElementCount && state.sort===defaults.sort;
  }
  function compare(rows,day){
    const panel=$('compare');
    panel.hidden=!state.watch || rows.length<2;
    if(panel.hidden){panel.open=false;return;}
    const table=panel.querySelector('table');
    table.replaceChildren();
    const fields=[
      [en?'Resource':'资源',r=>r.provider+' · '+r.title],
      [en?'Status':'状态',r=>tax.statuses[CyberEgg.statusOf(r,day)]],
      [en?'Region':'地区',r=>r.region],
      [en?'Coverage':'范围',r=>r.benefit],
      [en?'Costs':'费用',r=>r.cost],
      [en?'Eligibility':'资格',r=>r.gate],
      [en?'Limits':'限制',r=>r.terms],
      [en?'Deadline':'截止',r=>r.deadline||(en?'Not listed':'未列明')],
      [en?'Verified':'核验',r=>r.lastVerified]
    ];
    for(const [index,[title,value]] of fields.entries()){
      const tr=document.createElement('tr'),heading=document.createElement('th');
      table.append(tr);
      heading.scope='row';heading.textContent=title;tr.append(heading);
      for(const r of rows){
        if(index){const td=document.createElement('td');td.textContent=value(r);tr.append(td)}
        else{
          const th=document.createElement('th'),a=document.createElement('a');
          th.scope='col';a.href='offer/'+r.id+'/';a.textContent=value(r);
          th.append(a);tr.append(th);
        }
      }
    }
  }
  function render(){
    const day=CyberEgg.today();
    const {rows,categories,statuses}=query(state,watch.ids,day);
    const container=$('offers');
    container.dataset.view=state.status;
    const visible=new Set(rows.map(r=>r.id));
    for(const [id,el] of nodes){
      el.hidden=!visible.has(id);
      CyberEgg.label(el,byId.get(id),tax,day);
      watch.paint(el.querySelector('[data-save]'));
    }
    rows.forEach((r,index)=>{
      const el=nodes.get(r.id);
      if(container.children[index]!==el)container.insertBefore(el,container.children[index]);
    });
    $('result-count').textContent=en?rows.length+' of '+offers.length+' resources':'显示 '+rows.length+' / '+offers.length+' 条';
    $('no-results').hidden=!!rows.length;
    for(const b of document.querySelectorAll('[data-state]')){
      const k=b.dataset.state;
      b.setAttribute('aria-pressed',String(k===state.status));
      $('state-'+k).textContent=statuses[k];
    }
    for(const b of document.querySelectorAll('[data-category]')){
      const k=b.dataset.category;
      b.setAttribute('aria-pressed',String(k===state.category));
      $('cat-'+k).textContent=categories[k];
    }
    for(const k of [...filters,'region','sort'])$(k).value=state[k];
    if($('search').value!==state.q)$('search').value=state.q;
    $('clear-search').hidden=!state.q;
    $('watch').setAttribute('aria-pressed',String(state.watch));
    $('watch-count').textContent=watch.ids.size;
    $('empty-reset').textContent=en?'Reset filters':defaults.status==='all'?'查看全部记录':'返回规则可查';
    const emptyWatch=state.watch && !watch.ids.size;
    $('no-results').querySelector('h2').textContent=en?(emptyWatch?'Nothing saved yet':'No matching resources'):(emptyWatch?'还没有关注资源':'没有匹配的资源');
    $('no-results').querySelector('p').textContent=en?(emptyWatch?'Use the bookmark on a resource to save it here. Save two or more to compare them.':'Try another region, status or search term.'):(emptyWatch?'点击书签关注资源，关注两条后即可对比。':'试试其他地区、关键词或记录状态。');
    const elsewhere=!rows.length && state.region!=='all'
      ? query({...state,region:'all'},watch.ids,day).rows.length : 0;
    $('all-regions').hidden=!elsewhere;
    if(elsewhere)$('all-regions').textContent=en?'Show all regions ('+elsewhere+')':'查看全部地区（'+elsewhere+'）';
    compare(rows,day);
    chips();syncURL();
  }
  function revealCategory(){
    const group=document.querySelector('.category-group'),selected=group.querySelector('[aria-pressed=true]');
    if(group.scrollWidth>group.clientWidth)group.scrollLeft=selected.offsetLeft-group.offsetLeft-(group.clientWidth-selected.offsetWidth)/2;
  }
  function reset(){
    state={...defaults};previous=null;
    adjustFilters();render();revealCategory();$('search').focus();
  }
  function set(patch){Object.assign(state,patch);render()}
  function toggleSaved(){
    if(state.watch)state=previous||{...defaults};
    else {
      previous={...state};
      state={...defaults,watch:true,status:'all',region:'all'};
    }
    adjustFilters();render();revealCategory();
    $('directory').scrollIntoView({block:'start'});
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.state){set({status:b.dataset.state});return}
    if(b.dataset.category){set({category:b.dataset.category});revealCategory();return}
    if(b.dataset.remove){
      const k=b.dataset.remove;
      if(k==='watch')toggleSaved();
      else set({[k]:defaults[k]});
      revealCategory();$('search').focus();return;
    }
    if(b.dataset.save){
      watch.toggle(b.dataset.save);render();
      if(!b.closest('article').hidden)b.focus({preventScroll:true});
      else $('watch').focus();
    }
  });
  $('watch').addEventListener('click',toggleSaved);
  $('all-regions').addEventListener('click',()=>{
    set({region:'all'});
    $('region').focus();
  });
  for(const id of ['reset','quick-reset','empty-reset'])$(id).addEventListener('click',reset);
  $('clear-search').addEventListener('click',()=>{set({q:''});$('search').focus()});
  $('search').addEventListener('input',e=>{if(!e.isComposing)set({q:e.target.value.slice(0,180)})});
  $('search').addEventListener('compositionend',e=>set({q:e.target.value.slice(0,180)}));
  for(const k of [...filters,'region','sort'])$(k).addEventListener('change',e=>set({[k]:e.target.value}));
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();$('search').focus();
    }
    if(e.key==='Escape'&&document.activeElement===$('search')&&state.q)set({q:''});
  });
  function refresh(){watch.read();render()}
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
  window.addEventListener('storage',e=>{if(e.key==='cyberegg.watch.v1'||!e.key)refresh()});
  window.addEventListener('popstate',()=>{state=fromURL();adjustFilters();render();revealCategory()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  render();document.documentElement.classList.add('ready');revealCategory();
})();
