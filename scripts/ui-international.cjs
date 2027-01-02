'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const D=require('./data.cjs');
const {base}=require('./web.cjs');
const {translate}=require('./english.cjs');
const root=path.join(D.root,'public');
const data=D.read(), english=data.map(r=>translate(r));
const live=r=>D.effectiveStatus(r)==='active';
const ids=rows=>rows.slice().sort((a,b)=>a.rank-b.rank).map(r=>r.id);
const intl=english.filter(r=>r.regionGroup==='international');
const local='https://cyberegg.test/';
const types={'.html':'text/html','.svg':'image/svg+xml','.css':'text/css','.js':'application/javascript','.json':'application/json'};

// Serve the built bytes directly from disk. Fail on *any* external request.
// Verify href values without following provider links, including login pages.
async function offline(browser,width,javaScriptEnabled,fn){
  const c=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce',
    javaScriptEnabled, serviceWorkers:'block', offline:true});
  try {
    const errors=[];
    await c.route('**/*',async route=>{
      const u=new URL(route.request().url());
      const filename=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(u.origin!==new URL(local).origin || !filename.startsWith(root+path.sep) ||
        !fs.existsSync(filename) || !types[path.extname(filename)]){
        errors.push('Unexpected request '+u.href);
        return route.abort();
      }
      await route.fulfill({path:filename,contentType:types[path.extname(filename)]+'; charset=utf-8'});
    });
    const p=await c.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    await fn(p);
    assert.deepEqual(errors,[]);
  } finally {await c.close()}
}
async function fits(p){
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
    'Overflow at '+p.url()+' width '+p.viewportSize().width);
  if(await p.locator('.state-tabs').isVisible()){
    const bounds=await p.locator('.state-tabs, .result-bar').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()));
    const [a,b]=bounds;
    assert.ok(a.right<=b.left+1 || a.bottom<=b.top+1,'Overlapping controls at '+p.viewportSize().width);
  }
}
async function sources(p,id){
  const original=data.find(x=>x.id===id);
  assert.deepEqual((await p.locator('.source-list a[target="_blank"][rel="noopener noreferrer"]').evaluateAll(els=>els.map(a=>a.getAttribute('href')))).sort(),original.source.map(x=>x.url).sort());
  assert.equal(await p.locator('.verified time').getAttribute('datetime'),original.lastVerified);
}
async function staticChecks(p,width){
  for(const lang of ['','en/']){
    await p.goto(local+lang);
    assert.equal(await p.locator('.offer:visible').count(),data.length);
    assert.equal(await p.locator('.js:visible').count(),0);
    assert.ok(await p.locator('noscript p').isVisible());
    await fits(p);
    await p.locator('[data-id=lcsc-samples] .open-offer').click();
    await sources(p,'lcsc-samples');
    assert.match(await p.locator('.value-box').innerText(),/\$50/);
    assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),base+'/'+lang+'offer/lcsc-samples/');
    await fits(p);
    await p.locator('.language').click();
    assert.equal(await p.locator('html').getAttribute('lang'),lang?'zh-CN':'en');
    await sources(p,'lcsc-samples');
    await p.goto(local+lang+'method/');
    await fits(p);
    assert.ok(await p.locator('.status-guide').isVisible());
  }
  console.log('PASS offline no-JS both languages',width);
}
async function flow(p,width,out){
  const el=selector=>p.locator(selector);
  const shown=()=>el('.offer:visible').evaluateAll(els=>els.map(e=>e.dataset.id));
  const category=k=>el('[data-category="'+k+'"]').click();
  const status=k=>el('[data-state="'+k+'"]').click();
  const select=(key,value)=>el('#'+key).selectOption(value);
  const save=id=>el('[data-save="'+id+'"]');
  await p.goto(local+'en/');
  await p.waitForSelector('html.ready');
  assert.equal(await el('#region').inputValue(),'international');
  assert.ok(await el('#region').isVisible());
  assert.deepEqual(await shown(),ids(intl.filter(live)));
  await fits(p);
  assert.equal(await el('.offer:visible .offer-main .meta .region').first().evaluate(e=>getComputedStyle(e).display),'block');
  await p.screenshot({path:path.join(out,'en-home-'+width+'.png')});
  await p.keyboard.press('/');
  assert.ok(await el('#search').evaluate(e=>e===document.activeElement));
  await p.keyboard.type('STEP');
  assert.deepEqual(await shown(),[]);
  assert.ok(await el('#all-regions').isVisible());
  await p.keyboard.press('Escape');
  assert.deepEqual(await shown(),ids(intl.filter(live)));
  await el('#search').fill('STEP');
  await el('#all-regions').click();
  assert.deepEqual(await shown(),['jlc-cnc-monthly']);
  assert.equal(await el('#region').inputValue(),'all');
  await el('#quick-reset').click();
  await status('unknown');
  assert.deepEqual(await shown(),ids(intl.filter(r=>D.effectiveStatus(r)==='unknown')));
  await status('expired');
  assert.deepEqual(await shown(),ids(intl.filter(r=>D.effectiveStatus(r)==='expired')));
  await status('all');
  assert.deepEqual(await shown(),ids(intl));
  for(const region of ['mainland','unknown','all']){
    await select('region',region);
    assert.deepEqual(await shown(),ids(english.filter(r=>region==='all'||r.regionGroup===region)));
  }
  await el('#quick-reset').click();
  await category('Components');
  if(!await el('#payment').isVisible())await el('#advanced summary').click();
  await select('audience','personal');
  await select('payment','order_required');
  await select('cadence','monthly');
  await select('type','sample');
  await el('#search').fill('LCSC SKU');
  assert.deepEqual(await shown(),['lcsc-samples']);
  await fits(p);
  await p.reload();
  assert.deepEqual(await shown(),['lcsc-samples']);
  assert.equal(await el('#payment').inputValue(),'order_required');
  await el('.offer:visible .open-offer').press('Enter');
  await p.waitForURL(local+'en/offer/lcsc-samples/');
  await sources(p,'lcsc-samples');
  assert.match(await el('.value-box').innerText(),/exceed \$50/);
  assert.match(await el('.body-copy').innerText(),/cannot ship separately/);
  await fits(p);
  await p.screenshot({path:path.join(out,'en-detail-'+width+'.png')});
  await save('lcsc-samples').press('Space');
  assert.equal(await save('lcsc-samples').getAttribute('aria-pressed'),'true');
  await el('.language').click();
  await p.waitForURL(local+'offer/lcsc-samples/');
  assert.equal(await save('lcsc-samples').getAttribute('aria-pressed'),'true');
  await el('header .brand').click();
  await p.waitForURL(local);
  assert.equal(await el('#region').inputValue(),'all');
  await select('region','international');
  assert.deepEqual(await shown(),ids(data.filter(r=>r.region.startsWith('国际')&&live(r))));
  await select('region','mainland');
  assert.ok(!(await shown()).includes('lcsc-samples'));
  await save('jlc-cnc-monthly').click();
  await el('#watch').click();
  assert.deepEqual(await shown(),['jlc-cnc-monthly','lcsc-samples']);
  await el('#compare summary').click();
  await fits(p);
  await el('.language').click();
  await p.waitForURL(local+'en/');
  await el('#watch').click();
  await p.reload();
  assert.deepEqual(await shown(),['jlc-cnc-monthly','lcsc-samples']);
  assert.equal(await el('#region').inputValue(),'all');
  await el('#compare summary').click();
  assert.match(await el('#compare table').innerText(),/Shipping is extra/);
  assert.match(await el('#compare table').innerText(),/exceed \$50/);
  await fits(p);
  await save('jlc-cnc-monthly').click();
  assert.ok(await el('#compare').isHidden());
  await save('lcsc-samples').click();
  assert.ok(await el('#no-results').isVisible());
  await el('#empty-reset').click();
  await select('sort','recent');
  assert.equal((await shown())[0],'seeed-xiao-ch32x035-sponsorship');
  await select('region','all');
  await select('sort','deadline');
  assert.equal((await shown())[0],'jlc-cnc-monthly');
  await el('.offer:visible').first().locator('.open-offer').click();
  assert.match(await el('.value-box').innerText(),/Mainland China/);
  assert.ok(await el('.deadline time[datetime="2027-04-01"]').isVisible());
  await sources(p,'jlc-cnc-monthly');
  await fits(p);
  console.log('PASS offline regional filters, saved comparison, detail and keyboard',width);
}
module.exports=async function run(browser,out){
  for(const width of [1440,768,390,320]){
    await offline(browser,width,false,p=>staticChecks(p,width));
    await offline(browser,width,true,p=>flow(p,width,out));
  }
};
