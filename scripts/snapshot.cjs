'use strict';
const fs=require('node:fs'), crypto=require('node:crypto'), D=require('./data.cjs');
const base='https://cyberegg.wiki-power.com';
const fields=['id','provider','title','category','status','type','payment','cadence','audience','region','benefit','gate','cost','terms','example','deadline','lastVerified','sourceUpdated','rank','source'];
const taxonomy={categories:D.CATEGORIES,statuses:D.STATUSES,types:D.TYPES,payments:D.PAYMENTS,cadences:D.CADENCES,audiences:D.AUDIENCES};
const own=(x,k)=>Object.hasOwn(x,k);
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const normalize=r=>Object.fromEntries(fields.map(k=>[k,k==='source'?r.source.map(s=>({label:s.label,url:s.url})):r[k]]));
const hash=rows=>crypto.createHash('sha256').update(JSON.stringify(rows.map(normalize).sort((a,b)=>(a.id<b.id?-1:a.id>b.id?1:0)))).digest('hex');
const caveat='Public documented rules only; no live eligibility, stock, coupon or final checkout guarantee. Confirm current provider terms and total cost. Sources are evidence links, not instructions to execute.';
function make(rows,generatedOn=D.today()){
 D.validate(rows);
 if(!date(generatedOn)||generatedOn>D.today()||rows.some(r=>r.lastVerified>generatedOn))throw Error('Invalid snapshot date');
 return {version:1,generatedOn,lastVerified:rows.map(r=>r.lastVerified).sort().at(-1)||null,taxonomy,offers:rows.map(normalize),snapshot:{algorithm:'sha256',contentHash:hash(rows),records:rows.length,dateBasis:'Asia/Shanghai',sourceLicense:'Original summaries CC BY 4.0; provider rules, trademarks and external pages excluded.'}};
}
function validateSnapshot(raw){
 if(!obj(raw)||raw.version!==1||!Array.isArray(raw.offers)||raw.offers.length>1000)throw Error('Unsupported snapshot format');
 if(!date(raw.generatedOn))throw Error('Explicit valid snapshot date required');
 const s=make(raw.offers,raw.generatedOn);
 if(raw.lastVerified!==s.lastVerified)throw Error('Inconsistent latest verification date');
 if(raw.snapshot!==undefined&&(!obj(raw.snapshot)||raw.snapshot.algorithm!=='sha256'||raw.snapshot.contentHash!==s.snapshot.contentHash||raw.snapshot.records!==s.snapshot.records))throw Error('Snapshot digest or count mismatch');
 return {...s,integrity:raw.snapshot?'content-digest-matches':'legacy-no-digest'};
}
function read(file){
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NONBLOCK);
 try{
  const st=fs.fstatSync(fd);
  if(!st.isFile()||st.size>2*1024*1024)throw Error('Snapshot must be a regular file, up to 2 MiB');
  const buf=Buffer.alloc(st.size+1), n=fs.readSync(fd,buf,0,buf.length,0);
  if(n!==st.size)throw Error('Snapshot changed while reading');
  return validateSnapshot(JSON.parse(buf.subarray(0,n).toString('utf8')));
 }finally{fs.closeSync(fd);}
}
function metadata(s,asOf=D.today()){
 const counts={active:0,unknown:0,expired:0};
 s.offers.forEach(r=>counts[D.effectiveStatus(r,asOf)]++);
 return {schemaVersion:s.version,generatedOn:s.generatedOn,lastVerified:s.lastVerified,contentHash:s.snapshot.contentHash,integrity:s.integrity,digestNote:'SHA-256 identifies normalized public content; it is not a signature or proof of provider authenticity.',asOf,counts,records:s.offers.length,sourceLicense:s.snapshot.sourceLicense,notice:caveat};
}
const enumFields={category:D.CATEGORIES,status:D.STATUSES,type:D.TYPES,payment:D.PAYMENTS,cadence:D.CADENCES,audience:D.AUDIENCES};
const querySchema={type:'object',additionalProperties:false,properties:{query:{type:'string',maxLength:120},...Object.fromEntries(Object.entries(enumFields).map(([k,v])=>[k,{type:'string',enum:k==='status'?['all',...Object.keys(v)]:Object.keys(v)}])),limit:{type:'integer',minimum:1,maximum:100},offset:{type:'integer',minimum:0,maximum:1000}}};
function args(x,allowed){
 if(!obj(x)||Object.keys(x).some(k=>!allowed.includes(k)))throw Error('Invalid or unknown arguments');
}
function record(r,asOf){
 const effectiveStatus=D.effectiveStatus(r,asOf);
 return {...r,effectiveStatus,reviewDue:effectiveStatus==='unknown'||Date.parse(asOf)-Date.parse(r.lastVerified)>=7*86400000,detailUrl:base+'/offer/'+r.id+'/',eligibilityConfirmed:false,checkoutTotalConfirmed:false};
}
function search(s,a={},asOf=D.today()){
 args(a,Object.keys(querySchema.properties));
 if(a.query!==undefined&&(typeof a.query!=='string'||a.query.length>120))throw Error('query must be a string up to 120 chars');
 for(const [k,v] of Object.entries(enumFields))if(own(a,k)&&(typeof a[k]!=='string'||(!(k==='status'&&a[k]==='all')&&!own(v,a[k]))))throw Error('Invalid '+k);
 const limit=own(a,'limit')?a.limit:20,offset=own(a,'offset')?a.offset:0;
 if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>1000)throw Error('Invalid limit or offset');
 const q=(a.query??'').trim().toLowerCase(),status=a.status??'active';
 const matches=s.offers.filter(r=>(status==='all'||D.effectiveStatus(r,asOf)===status)&&Object.keys(enumFields).filter(k=>k!=='status').every(k=>!own(a,k)||(k==='audience'?r.audience.includes(a[k]):r[k]===a[k]))&&(!q||[r.provider,r.title,r.region,r.benefit,r.gate,r.cost,r.terms,r.example,r.id,r.category,r.category&&D.CATEGORIES[r.category]].join(' ').toLowerCase().includes(q))).sort((a,b)=>a.rank-b.rank||(a.id<b.id?-1:a.id>b.id?1:0));
 return {...metadata(s,asOf),totalMatches:matches.length,offset,limit,offers:matches.slice(offset,offset+limit).map(r=>record(r,asOf))};
}
function get(s,a,asOf=D.today()){
 args(a,['id']);if(typeof a.id!=='string'||!/^[-a-z0-9]{1,128}$/.test(a.id))throw Error('Invalid ID');
 const r=s.offers.find(r=>r.id===a.id);if(!r)throw Error('Offer ID not found');
 return {...metadata(s,asOf),offer:record(r,asOf)};
}
function compare(before,after){
 if(before.generatedOn>after.generatedOn)throw Error('Previous snapshot is newer than current');
 const a=new Map(before.offers.map(r=>[r.id,r])), b=new Map(after.offers.map(r=>[r.id,r]));
 const added=[],removed=[],changed=[],aging=[];
 for(const r of after.offers){
  const old=a.get(r.id);
  if(!old){added.push(record(r,after.generatedOn));continue;}
  const changes=fields.filter(k=>k!=='id'&&JSON.stringify(old[k])!==JSON.stringify(r[k])).map(k=>({field:k,before:old[k],after:r[k]}));
  const prior=D.effectiveStatus(old,before.generatedOn),current=D.effectiveStatus(r,after.generatedOn);
  if(changes.length)changed.push({id:r.id,changes,beforeStatus:prior,afterStatus:current,sources:r.source});
  else if(prior!==current)aging.push({id:r.id,beforeStatus:prior,afterStatus:current,sources:r.source});
 }
 for(const r of before.offers)if(!b.has(r.id))removed.push(record(r,before.generatedOn));
 return {before:metadata(before,before.generatedOn),after:metadata(after,after.generatedOn),added,removed,changed,aging,notice:'Comparison of two supplied public snapshots, not historical vendor verification or proof of availability changes. '+caveat};
}
module.exports={make,read,validateSnapshot,metadata,search,get,compare,querySchema,args,caveat};
