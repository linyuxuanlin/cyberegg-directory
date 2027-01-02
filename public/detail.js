'use strict';
(()=>{
  const el=document.querySelector('[data-offer-id]'), data=window.CYBER_EGG_DATA;
  const offers=new Map(data.offers.map(r=>[r.id,r])),r=offers.get(el.dataset.offerId);
  if(!r)return;
  const watch=CyberEgg.watchlist(offers,data.language==='en');
  const button=el.querySelector('[data-save]');
  function refresh(){
    const day=CyberEgg.today();
    const status=CyberEgg.label(el,r,data.taxonomy,day);
    document.getElementById('status-note').textContent=window.CYBER_EGG_NOTICES[status];
    const related=el.querySelector('.related');
    if(related){
      for(const a of related.querySelectorAll('[data-related]')){
        const item=offers.get(a.dataset.related);
        a.hidden=!item || CyberEgg.statusOf(item,day)!=='active';
      }
      related.hidden=!related.querySelector('a:not([hidden])');
    }
    watch.read();
    watch.paint(button);
  }
  button.addEventListener('click',()=>{watch.toggle(r.id);watch.paint(button)});
  for(const event of ['pageshow','storage','focus'])window.addEventListener(event,refresh);
  refresh();
  document.documentElement.classList.add('ready');
})();
