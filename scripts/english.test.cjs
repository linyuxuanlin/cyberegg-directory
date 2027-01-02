'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const D=require('./data.cjs');
const {base,E}=require('./web.cjs');
const {translate,fingerprint,regionOf}=require('./english.cjs');
const client=require('../public/client.js');
const feed=require('../public/en/data.json');
const translations=require('../translations.en.json');
const rows=D.read();
const file=name=>fs.readFileSync(path.join(D.root,'public',name),'utf8');
const translated=id=>feed.offers.find(r=>r.id===id);
const lcsc=rows.find(r=>r.id==='lcsc-samples');
const day=feed.generatedOn;
const urls=r=>r.source.map(x=>x.url);
const englishIds=['lcsc-samples','ti-samples','adi-samples','jlccnc-new-user','seeed-fusion-education',
  'pcbway-education','seeed-robotics-workshop','formlabs-samples','seeed-xiao-ch32x035-sponsorship',
  'pcbway-christmas-2026','jlccnc-black-friday-2026'];
const mainlandIds=['jlc-cnc-monthly','jlc-fpc-first','jlc-3dp-first','jlc-pcb-monthly','igus-3dp',
  'jlc-fpc-recurring','jlc-3dp-recurring','jlc-smt-blindbox','jlc-stencil','szlcsc-sea-plan',
  'jlc-paper-stock-sample','jlc-paper-first-custom','jlc-paper-referral-custom','jlcfa-pulley-first'];

test('review inventory covers the original 25 IDs and retains exact evidence, restrictions and classifications',()=>{
  assert.equal(feed.offers.length,rows.length);
  if(require('../public/data.json').snapshot.contentHash==='b980a09758aa885f58ba82e37ea1533b8f3c488d22a744db498467f24a42f4e1'){
    assert.equal(feed.offers.filter(r=>r.reviewed).length,25);
    assert.deepEqual(feed.offers.filter(r=>r.regionGroup==='international').map(r=>r.id).sort(),[...englishIds].sort());
  }
  for(const id of [...englishIds,...mainlandIds]){
    assert.match(translations[id].fingerprint,/^[a-f0-9]{64}$/);
    const source=rows.find(r=>r.id===id);
    const r=translated(id);
    assert.ok(r && source);
    assert.equal(r.reviewed,translations[id].fingerprint===fingerprint(source),id);
    if(r.reviewed)assert.equal(r.regionGroup,englishIds.includes(id)?'international':'mainland',id);
    else assert.equal(r.regionGroup,'unknown');
  }
  for(const source of rows){
    const r=translated(source.id), expected=translate(source);
    assert.equal(r.reviewed,expected.reviewed);
    assert.equal(r.status,D.effectiveStatus(expected,day));
    assert.deepEqual(urls(r),urls(source));
    for(const k of ['deadline','lastVerified','sourceUpdated','category'])assert.equal(r[k],source[k]);
    if(r.reviewed){
      for(const k of ['payment','audience','type','cadence'])assert.deepEqual(r[k],source[k]);
      assert.doesNotMatch(JSON.stringify(r),/[\u3400-\u9fff]|worldwide/i);
    }
    const html=file('en/offer/'+r.id+'/index.html');
    for(const value of [r.provider,r.title,r.region,r.benefit,r.cost,r.gate,r.terms,r.example,r.lastVerified,r.deadline,r.sourceUpdated].filter(Boolean)){
      assert.ok(html.includes(E(value)),r.id+' '+value);
    }
    const links=[...html.matchAll(/href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)].map(m=>m[1]);
    assert.deepEqual(links.sort(),urls(r).map(E).sort());
    assert.deepEqual(JSON.parse(html.match(/application\/ld\+json">([^<]+)/)[1]).citation,urls(r));
    assert.ok(html.includes('data-status="'+r.status+'"'));
  }
});
test('reviewed terms preserve critical thresholds, exclusions and historical warnings',()=>{
  const check=(id,field,re)=>{const r=translated(id);if(r.reviewed)assert.match(r[field],re)};
  check('lcsc-samples','gate',/exceed \$50/);
  check('lcsc-samples','benefit',/\$10 per order, 3 SKUs per month/);
  check('jlccnc-new-user','benefit',/\$70 combined face value, one coupon per batch/);
  check('seeed-fusion-education','benefit',/\$30 to \$100/);
  check('seeed-robotics-workshop','cost',/must be returned/);
  check('seeed-xiao-ch32x035-sponsorship','terms',/\$1 each, up to 20/);
  check('formlabs-samples','gate',/Custom models are excluded/);
  check('pcbway-christmas-2026','gate',/end notice/);
  check('pcbway-education','cost',/pay shipping/);
  check('jlc-cnc-monthly','cost',/Shipping is extra/);
});
test('only rechecks, editorial ordering and object-key order can reuse a reviewed translation',()=>{
  const reordered={...Object.fromEntries(Object.entries(lcsc).reverse()),source:lcsc.source.map(({url,label})=>({url,label}))};
  for(const row of [reordered,{...lcsc,rank:99},{...lcsc,lastVerified:'2027-01-01'}]){
    assert.equal(fingerprint(row),fingerprint(lcsc));
  }
  for(const key of Object.keys(lcsc).filter(k=>!['lastVerified','rank'].includes(k))){
    const changed={...lcsc,[key]:key==='source'?lcsc.source.slice().reverse():'different'};
    assert.notEqual(fingerprint(changed),fingerprint(lcsc),key);
    assert.equal(translate(changed).reviewed,false);
  }
  for(const source of [lcsc.source.map(s=>({...s,label:'New'})),lcsc.source.map(s=>({...s,url:'https://example.org/changed'}))]){
    assert.equal(translate({...lcsc,source}).reviewed,false);
  }
  for(const edit of [{gate:''},{labels:[]},{labels:['x',null]},{fingerprint:null}]){
    assert.equal(translate(lcsc,{[lcsc.id]:{...translations[lcsc.id],...edit}}).reviewed,false);
  }
});
test('future records and same-day corrections fail closed through HTML, JSON, search and machine discovery',()=>{
  const future=[
    {...lcsc,id:'new-entry',region:'国际站',payment:'zero_possible',status:'active'},
    {...lcsc,cost:'Different terms',source:[{label:'Updated',url:'https://example.org/new?x=1&y=2'}]},
    {...lcsc,id:'new-ended',deadline:'2026-01-01'},
  ];
  const output={};
  const guide=require('./build-en.cjs')({write:(p,s)=>output[p]=s,data:future,asOf:day,latest:day,basis:r=>r.source[0],icon:''});
  const generated=JSON.parse(output['en/data.json']);
  const model=client.directory(generated,day);
  const get=patch=>model.query({...model.defaults,status:'all',...patch},new Set(),day).rows;
  assert.equal(get({region:'international'}).length,0);
  assert.equal(get({region:'unknown'}).length,3);
  assert.equal(get({region:'all',payment:'zero_possible'}).length,0);
  assert.equal(get({region:'all',status:'active'}).length,0);
  assert.equal(get({region:'unknown',status:'expired'}).length,1);
  for(const r of generated.offers){
    assert.equal(r.reviewed,false);
    assert.equal(r.payment,'unknown');
    assert.deepEqual(r.audience,[]);
    assert.equal(r.regionGroup,'unknown');
    assert.ok(['expired','unknown'].includes(r.status));
    const html=output['en/offer/'+r.id+'/index.html'];
    assert.match(html,/English review pending/);
    assert.match(html,/Original Chinese record/);
    assert.ok(urls(r).every(url=>html.includes('href="'+E(url)+'"')));
    assert.deepEqual(urls(r),urls(future.find(x=>x.id===r.id)));
  }
  for(const value of [guide,...Object.values(output)])assert.ok(!value.includes(translations[lcsc.id].benefit));
  assert.equal(regionOf('国际站 · 中国大陆限定'),'unknown');
  assert.equal(regionOf('未核实'),'unknown');
});
test('browser query, region boundaries, combined facets, URL state, watchlist and aging',()=>{
  const model=client.directory(feed,day);
  const saved=new Set(['jlc-cnc-monthly','ti-samples']);
  const query=patch=>model.query({...model.defaults,...patch},saved,day);
  assert.equal(model.defaults.region,'international');
  const allIntl=query({status:'all'});
  assert.ok(allIntl.rows.every(r=>r.reviewed && r.regionGroup==='international' && !mainlandIds.includes(r.id)));
  assert.deepEqual(allIntl.rows.map(r=>r.id),feed.offers.filter(r=>r.regionGroup==='international').sort((a,b)=>a.rank-b.rank).map(r=>r.id));
  assert.ok(query({region:'mainland',status:'all'}).rows.every(r=>r.regionGroup==='mainland'));
  assert.equal(query({region:'all',status:'all'}).rows.length,rows.length);
  assert.ok(!query({status:'all',q:'STEP'}).rows.some(r=>r.id==='jlc-cnc-monthly'));
  assert.equal(query({status:'all',region:'all',category:'CNC',q:'STEP'}).rows.some(r=>r.id==='jlc-cnc-monthly'),translated('jlc-cnc-monthly').reviewed);
  assert.deepEqual(query({status:'all',category:'Components',payment:'order_required',cadence:'monthly',audience:'personal',type:'sample',q:'LCSC SKU'}).rows.map(r=>r.id),translated('lcsc-samples').reviewed?['lcsc-samples']:[]);
  const state=model.readState(new URLSearchParams('watch=1'));
  assert.equal(query(state).rows.length,2);
  for(const region of ['international','mainland','unknown','all'])for(const watch of [true,false]){
    const current={...model.defaults,region,watch,status:'active',q:'A&B',sort:'recent'};
    const url=new URLSearchParams();
    model.writeState(url,current);
    assert.deepEqual(model.readState(url),current);
  }
  assert.deepEqual(model.readState(new URLSearchParams('region=constructor&payment=toString&sort=invalid')),model.defaults);
  for(const asOf of ['2026-12-31','2027-01-29','2027-04-02']){
    for(const r of rows)assert.equal(client.statusOf(r,asOf),D.effectiveStatus(r,asOf));
  }
});
test('static fallback, reciprocal URLs, local-only assets and both sitemaps resolve without scripts',()=>{
  const guide=file('llms.txt'),robots=file('robots.txt');
  for(const lang of ['','en/']){
    const sitemap=lang?'sitemap-en.xml':'sitemap.xml',xml=file(sitemap);
    assert.ok(robots.includes(base+'/'+sitemap));
    assert.equal((xml.match(/<loc>/g)||[]).length,rows.length+2);
    const index=file(lang+'index.html');
    assert.equal((index.match(/<article class="offer"/g)||[]).length,rows.length);
    assert.ok(index.includes('<noscript>'));
    for(const suffix of ['','method/',...rows.map(r=>'offer/'+r.id+'/')]){
      const url=base+'/'+lang+suffix, html=file(lang+suffix+'index.html');
      assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url);
      for(const [code,prefix] of [['zh-CN','/'],['en','/en/']]){
        const alternate='hreflang="'+code+'" href="'+base+prefix+suffix+'"';
        assert.ok(html.includes(alternate) && xml.includes(alternate));
      }
      assert.ok(xml.includes('<loc>'+url+'</loc>'));
      assert.ok(guide.includes(']('+url+')'));
      const target=new URL(html.match(/class="language"[^>]*href="([^"]+)"/)[1],url);
      assert.equal(target.href,base+(lang?'/':'/en/')+suffix);
      assert.doesNotMatch(html,/<(?:script|img|iframe|form)\b[^>]*(?:src|action)="https?:/i);
      for(const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
        const u=new URL(ref,url);
        if(u.origin!==base)continue;
        assert.ok(fs.statSync(path.join(D.root,'public',u.pathname,u.pathname.endsWith('/')?'index.html':'')).isFile(),u.href);
      }
    }
    const global={window:{}};
    vm.runInNewContext(file(lang+'data.js'),global);
    assert.deepEqual(JSON.parse(JSON.stringify(global.window.CYBER_EGG_DATA)),JSON.parse(file(lang+'data.json')));
  }
  assert.deepEqual(require('../public/data.json'),require('./snapshot.cjs').make(rows,day));
  assert.ok(guide.includes(base+'/en/data.json'));
});
test('candidate notes and tooling stay out of published files',()=>{
  const candidates=require('../candidates.json');
  assert.equal(candidates.length,2);
  for(const c of candidates){
    assert.ok(c.sources.every(x=>new URL(x).protocol==='https:'));
    for(const name of ['index.html','en/index.html','data.json','en/data.json','llms.txt','ai-tool.json']){
      assert.ok(c.sources.every(url=>rows.some(r=>urls(r).includes(url))||!file(name).includes(url)));
    }
  }
  assert.ok(!fs.existsSync(path.join(D.root,'public/candidates.json')));
});
