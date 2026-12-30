const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),D=require('./data.cjs'),S=require('./snapshot.cjs');
const rows=D.read(),s=S.validateSnapshot(S.make(rows));
test('full source fidelity, dates, hash stable across ordering/build date',()=>{
 assert.equal(s.offers.length,rows.length);
 for(const orig of rows){const res=S.get(s,{id:orig.id}).offer;for(const key of Object.keys(orig))assert.deepEqual(res[key],orig[key]);assert.equal(res.eligibilityConfirmed,false);assert.equal(res.checkoutTotalConfirmed,false)}
 assert.equal(S.make([...rows].reverse()).snapshot.contentHash,s.snapshot.contentHash);
 assert.deepEqual(S.metadata(s).counts,{active:rows.filter(r=>D.effectiveStatus(r)==='active').length,unknown:rows.filter(r=>D.effectiveStatus(r)==='unknown').length,expired:rows.filter(r=>D.effectiveStatus(r)==='expired').length});
});
test('active default, all explicit, combinations, pagination and lookup',()=>{
 assert.ok(S.search(s).offers.every(r=>r.effectiveStatus==='active'));
 assert.equal(S.search(s,{status:'all',limit:100}).totalMatches,rows.length);
 assert.equal(S.search(s,{status:'all',limit:1,offset:1}).offers[0].id,S.search(s,{status:'all'}).offers[1].id);
 const found=S.search(s,{category:'PCB',audience:'personal',status:'all'});assert.ok(found.offers.length);
 assert.ok(found.offers.every(r=>r.category==='PCB'&&r.audience.includes('personal')));
 assert.equal(S.get(s,{id:'jlc-cnc-monthly'}).offer.payment,'shipping_extra');
 assert.equal(S.search(s,{query:'极其不可能的输入'}).totalMatches,0);
});
test('invalid input, tampered digest, legacy marker, no arbitrary args',()=>{
 for(const a of [{category:['PCB']},{status:null},{query:55},{offset:1.5},{limit:0},{limit:null},{path:'/etc/passwd'},{unknown:true}])assert.throws(()=>S.search(s,a));
 assert.throws(()=>S.get(s,{id:'../secret'}));assert.throws(()=>S.get(s,{id:'nonexistent'}));
 const bad=S.make(rows);bad.offers[0].cost='free';assert.throws(()=>S.validateSnapshot(bad),/digest/);
 const legacy=S.make(rows);delete legacy.snapshot;assert.equal(S.validateSnapshot(legacy).integrity,'legacy-no-digest');
 assert.throws(()=>S.validateSnapshot({...legacy,generatedOn:'2026-02-31'}));assert.throws(()=>S.validateSnapshot({...legacy,lastVerified:'1900-01-01'}));
});
test('explicit comparison: changes, added/removed, no changes, date-based aging',()=>{
 const prior=S.validateSnapshot(S.make(rows)); const changed=rows.map(r=>({...r}));changed[0].cost+=' (synthetic test)';changed.pop();changed.push({...rows[0],id:'synthetic-test-only'});
 const delta=S.compare(prior,S.validateSnapshot(S.make(changed)));
 assert.equal(delta.changed.length,1);assert.equal(delta.changed[0].changes[0].field,'cost');assert.equal(delta.added.length,1);assert.equal(delta.removed.length,1);
 assert.equal(S.compare(prior,prior).changed.length,0);
 const dated={...rows[0],lastVerified:'2026-10-01',sourceUpdated:null,deadline:'2026-11-01',status:'active',payment:'shipping_extra'};
 const before=S.validateSnapshot(S.make([dated],'2026-10-01')),after=S.validateSnapshot(S.make([dated],'2026-11-02'));
 assert.equal(S.compare(before,after).aging[0].afterStatus,'expired');
 assert.throws(()=>S.compare(after,before));
 assert.equal(S.get(after,{id:dated.id}).offer.effectiveStatus,'expired');
});
test('local CLI and stdio MCP real process, read-only arguments',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cyberegg-test-'));
 try{
  const snap=path.join(tmp,'public-snapshot.json');fs.writeFileSync(snap,JSON.stringify(S.make(rows)));
  const p=cp.spawnSync(process.execPath,['bin/cyberegg.cjs','--snapshot',snap,'get','jlc-cnc-monthly'],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);assert.equal(JSON.parse(p.stdout).offer.id,'jlc-cnc-monthly');
  const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params}),call=(id,name,args)=>req(id,'tools/call',{name,arguments:args});
  const lines=[req(1,'initialize',{protocolVersion:'2025-06-18'}),req(2,'tools/list',{}),call(3,'search_maker_benefits',{category:'PCB',status:'all'}),call(4,'get_maker_benefit',{id:'jlc-cnc-monthly'}),call(5,'get_snapshot_info',{}),call(6,'compare_maker_snapshots',{}),call(7,'get_snapshot_info',{file:'/etc/passwd'}),call(8,'search_maker_benefits',null),{jsonrpc:'2.0',method:'notifications/initialized'}].map(x=>JSON.stringify(x)).join('\n')+'\n';
  const m=cp.spawnSync(process.execPath,['bin/mcp.cjs','--snapshot',snap,'--previous',snap],{input:lines,encoding:'utf8'});assert.equal(m.status,0,m.stderr);
  const out=m.stdout.trim().split('\n').map(JSON.parse);assert.equal(out.length,8);assert.equal(out[0].result.protocolVersion,'2025-06-18');assert.equal(out[1].result.tools.length,4);assert.ok(out[2].result.structuredContent.offers.length);assert.equal(out[3].result.structuredContent.offer.id,'jlc-cnc-monthly');assert.equal(out[4].result.structuredContent.records,rows.length);assert.equal(out[5].result.structuredContent.changed.length,0);assert.equal(out[6].result.isError,true);assert.equal(out[7].result.isError,true);
  assert.equal(S.read(snap).snapshot.contentHash,s.snapshot.contentHash);
  const tooBig=path.join(tmp,'large');fs.writeFileSync(tooBig,Buffer.alloc(2*1024*1024+1));assert.throws(()=>S.read(tooBig),/2 MiB/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});

test('malformed taxonomy and missing snapshot dates fail closed in core and actual processes',()=>{
 const valid=S.make(rows);
 // Explicitly reject all coerced scalar and audience classifications before
 // effective status or any generated snapshot digest can be returned.
 for(const field of ['category','status','type','payment','cadence']){
  const bad=structuredClone(valid);bad.offers[0][field]=[bad.offers[0][field]];assert.throws(()=>S.validateSnapshot(bad),/taxonomy/);
  delete bad.snapshot;assert.throws(()=>S.validateSnapshot(bad),/taxonomy/);
  assert.throws(()=>S.make(bad.offers),/taxonomy/);
 }
 const badAudience=structuredClone(valid);badAudience.offers[0].audience=[['personal']];assert.throws(()=>S.validateSnapshot(badAudience),/Audience/);
 const badId=structuredClone(valid);badId.offers[0].id='x'.repeat(129);assert.throws(()=>S.validateSnapshot(badId),/invalid id/);
 const aged={...rows[0],status:'active',payment:'shipping_extra',deadline:null,lastVerified:'2026-10-01',sourceUpdated:null};
 const prior=S.make([aged],'2026-10-01'),after=S.make([aged],'2026-12-30');
 assert.equal(S.compare(S.validateSnapshot(prior),S.validateSnapshot(after)).aging[0].afterStatus,'unknown');
 const missing=structuredClone(prior);delete missing.generatedOn;
 assert.throws(()=>S.validateSnapshot(missing),/Explicit valid snapshot date/);
 const legacy=structuredClone(missing);delete legacy.snapshot;assert.throws(()=>S.validateSnapshot(legacy),/Explicit valid snapshot date/);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cyberegg-invalid-'));
 try{
  const file=path.join(tmp,'snapshot.json'),current=path.join(tmp,'current.json');fs.writeFileSync(current,JSON.stringify(valid));
  for(const status of [['unknown'],['expired']]){
   const malformed=structuredClone(valid);delete malformed.snapshot;malformed.offers[0].status=status;fs.writeFileSync(file,JSON.stringify(malformed));
   for(const args of [['bin/cyberegg.cjs','--snapshot',file,'search'],['bin/mcp.cjs','--snapshot',file]]){
    const r=cp.spawnSync(process.execPath,args,{encoding:'utf8',input:''});assert.notEqual(r.status,0);assert.match(r.stderr,/Invalid taxonomy/);assert.equal(r.stdout,'');
   }
  }
  fs.writeFileSync(file,JSON.stringify(missing));
  for(const args of [['bin/cyberegg.cjs','--snapshot',current,'--previous',file,'compare'],['bin/mcp.cjs','--snapshot',current,'--previous',file]]){
   const r=cp.spawnSync(process.execPath,args,{encoding:'utf8',input:''});assert.notEqual(r.status,0);assert.match(r.stderr,/Explicit valid snapshot date/);assert.equal(r.stdout,'');
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
