'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const location=path.join(root,'offers.json');
const CATEGORIES={PCB:'PCB 制板',FPC:'FPC 柔性板',SMT:'SMT / 钢网',CNC:'CNC 加工','3D':'3D 打印',Components:'元器件',Materials:'材料样件',Kits:'开发套件'};
const STATUSES={active:'规则可查',unknown:'待核验',expired:'已结束'};
const TYPES={fabrication:'打样减免',discount:'优惠券',sample:'实物样品',sponsorship:'项目赞助'};
const PAYMENTS={zero_possible:'符合条件可 0 元',shipping_extra:'加工减免，另核运费',conditional:'需确认额外费用',order_required:'需搭配消费',discount:'满减 / 抵扣',approval:'资格审核',unknown:'费用未核实'};
const CADENCES={first:'首次',monthly:'每月',ongoing:'按项目申请',limited:'限时'};
const AUDIENCES={personal:'个人创客',enterprise:'企业研发',education:'高校教育',community:'社群组织'};
const isDate=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const own=(a,k)=>typeof k==='string'&&Object.hasOwn(a,k);
function validate(list){
 if(!Array.isArray(list))throw Error('offers must be an array');
 const ids=new Set();
 for(const r of list){
  if(!r||typeof r!=='object'||!['id','provider','title','region','benefit','gate','cost','terms','example'].every(k=>typeof r[k]==='string'&&r[k].trim()))throw Error('Missing field');
  if(!/^[a-z0-9-]{1,128}$/.test(r.id)||ids.has(r.id))throw Error('Duplicate or invalid id: '+r.id);
  ids.add(r.id);
  if(!own(CATEGORIES,r.category)||!own(STATUSES,r.status)||!own(TYPES,r.type)||!own(PAYMENTS,r.payment)||!own(CADENCES,r.cadence))throw Error('Invalid taxonomy: '+r.id);
  if(!Array.isArray(r.audience)||!r.audience.length||r.audience.some(a=>!own(AUDIENCES,a))||new Set(r.audience).size!==r.audience.length)throw Error('Audience invalid: '+r.id);
  if(!isDate(r.lastVerified)||(r.deadline!==null&&!isDate(r.deadline))||(r.sourceUpdated!==null&&!isDate(r.sourceUpdated))||r.lastVerified>today()||r.sourceUpdated>r.lastVerified)throw Error('Date invalid: '+r.id);
  if(!Number.isInteger(r.rank)||r.rank<1)throw Error('Rank invalid: '+r.id);
  if(!Array.isArray(r.source)||!r.source.length||r.source.some(s=>!s||typeof s.label!=='string'||!s.label.trim()||typeof s.url!=='string'||!safeURL(s.url)))throw Error('Source invalid: '+r.id);
  if(r.payment==='zero_possible'&&r.status!=='active')throw Error('Unconfirmed 0 yuan claim: '+r.id);
 }
 return list;
}
function safeURL(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.');}catch{return false}}
function effectiveStatus(r,asOf=today()){
 if(r.status==='expired'||(r.deadline&&r.deadline<asOf))return 'expired';
 if(r.status==='unknown'||Date.parse(asOf)-Date.parse(r.lastVerified)>30*86400000)return 'unknown';
 return 'active';
}
function read(){return validate(JSON.parse(fs.readFileSync(location,'utf8')))}
module.exports={root,location,CATEGORIES,STATUSES,TYPES,PAYMENTS,CADENCES,AUDIENCES,today,validate,read,effectiveStatus};
