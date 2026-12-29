'use strict';
(()=>{
const el=document.querySelector('[data-offer-id]'),d=window.CYBER_EGG_DATA,r=d.offers.find(x=>x.id===el?.dataset.offerId);if(!r)return;
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const s=r.status==='expired'||(r.deadline&&r.deadline<day)?'expired':r.status==='unknown'||Date.parse(day)-Date.parse(r.lastVerified)>30*86400000?'unknown':'active';
const badge=el.querySelector('.detail-status .status');badge.className='status '+s;badge.textContent='';const dot=document.createElement('i');badge.append(dot,document.createTextNode(d.taxonomy.statuses[s]));
const notice=document.getElementById('status-note');if(notice)notice.textContent=s==='expired'?'此活动已明确结束，仅保留历史。':s==='unknown'?'官方条款尚未完整核验、领取状态不明或距上次核验已超过30天，请勿视为可用。':'公开规则可查，不代表当前账户一定符合资格。';
})();
