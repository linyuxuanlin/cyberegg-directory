const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),D=require('./data.cjs');
const data=D.read();assert.ok(data.length>=15);assert.equal(new Set(data.map(x=>x.id)).size,data.length);
for(const r of data){assert.ok(fs.existsSync(path.join(D.root,'public/offer',r.id,'index.html')));const html=fs.readFileSync(path.join(D.root,'public/offer',r.id,'index.html'),'utf8');assert.ok(html.includes(r.lastVerified));assert.match(html,/<link rel="canonical"/);assert.ok(r.source.every(s=>html.includes(s.url)));assert.ok(r.gate);}
assert.equal(D.effectiveStatus({status:'active',deadline:'2026-12-02',lastVerified:'2026-12-01'},'2026-12-29'),'expired');
assert.equal(D.effectiveStatus({status:'active',deadline:null,lastVerified:'2026-10-01'},'2026-12-29'),'unknown');
assert.equal(D.effectiveStatus({status:'active',deadline:null,lastVerified:'2026-12-29'},'2026-12-29'),'active');
assert.throws(()=>D.validate([...data,data[0]]),/Duplicate/);
assert.throws(()=>D.validate([{...data[0],source:[{url:'http://unsafe.example',label:'x'}]}]),/Source invalid/);
assert.equal(JSON.parse(fs.readFileSync(path.join(D.root,'public/data.json'),'utf8')).offers.length,data.length);
const sitemap=fs.readFileSync(path.join(D.root,'public/sitemap.xml'),'utf8');assert.equal((sitemap.match(/<loc>/g)||[]).length,data.length+2);
console.log('PASS',data.length,'unique records, sources, dates, taxonomy, aging/expiry, detail pages, sitemap, public data');
