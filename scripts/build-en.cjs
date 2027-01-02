'use strict';
const {effectiveStatus} = require('./data.cjs');
const {taxonomy:tax, translate, notices} = require('./english.cjs');
const {base,E,J,link,time,alternates,directory} = require('./web.cjs');
const {glyph:g, drawing} = require('./art.cjs');

module.exports = function buildEnglish({write,data,asOf,latest,basis,icon}) {
  const home = base+'/en/';
  const pathOf = r=>'offer/'+r.id+'/';
  const status = r=>effectiveStatus(r,asOf);
  const detailUrl = r=>home+pathOf(r);
  const original = new Map(data.map(r=>[r.id,r]));
  const primary = r=>r.source[original.get(r.id).source.indexOf(basis(original.get(r.id)))];
  const records = data.map(r=>translate(r));
  const ordered = records.slice().sort((a,b)=>
    Number(b.regionGroup==='international')-Number(a.regionGroup==='international') ||
    Number(status(b)==='active')-Number(status(a)==='active') || a.rank-b.rank);
  const summary = 'Compare hardware prototyping, component samples and project sponsorships by region, eligibility and out-of-pocket costs.';
  const website = {'@type':'WebSite',name:'Cyber Egg',url:base+'/',inLanguage:['zh-CN','en']};
  const outside=g('outside'), arrow=g('next'), bookmark=g('bookmark');
  function page(path,title,description,content,extra={}) {
    const url=home+path, root='../'.repeat(path.split('/').length), prefix=root.slice(3)||'./';
    const schema={'@context':'https://schema.org','@type':'WebPage',inLanguage:'en',isPartOf:website,
      name:title,description,url,...extra};
    const brand=`<a class="brand" href="${prefix}" aria-label="Cyber Egg home">${icon}<span>Cyber Egg</span></a>`;
    const watch=path ? '' : `<button id="watch" class="watch js" aria-pressed="false">${bookmark}Saved <b id="watch-count">0</b></button>`;
    write('en/'+path+'index.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f8f8f4"><meta name="robots" content="index,follow">
<title>${E(title)}</title><meta name="description" content="${E(description)}">
<link rel="canonical" href="${url}">${alternates('/'+path)}
<link rel="alternate" type="application/json" title="English directory" href="${home}data.json">
<meta property="og:type" content="website"><meta property="og:title" content="${E(title)}">
<meta property="og:description" content="${E(description)}"><meta property="og:url" content="${url}">
<link rel="icon" type="image/svg+xml" href="${root}favicon.svg">
<link rel="stylesheet" href="${root}style.css"><link rel="stylesheet" href="${root}english.css">
<script type="application/ld+json">${J(schema)}</script></head><body>
<a class="skip" href="#main">Skip to content</a>
<header><div class="wrap nav">${brand}
<nav aria-label="Main">
<a href="${prefix}#directory" ${path?'':'aria-current="page"'}>Directory</a>
<a href="${prefix}method/" ${path==='method/'?'aria-current="page"':''}>Guide</a>
<a class="data-link" href="${prefix}data.json">Data ${outside}</a></nav>
<a class="language" hreflang="zh-CN" lang="zh-CN" href="${root+path}">中文</a>${watch}
</div><div role="alert" id="storage-error" hidden></div></header>
${content}
<footer><div class="wrap"><div>${brand}<p>Independent summaries of public rules. Saved items stay in this browser.</p></div>
<div><a href="${prefix}#directory">Directory</a><a href="${prefix}method/">Review guide</a><a href="${prefix}data.json">English JSON</a><a href="${root}llms.txt">AI guide</a></div></div></footer>
${path==='method/'?'':`<script src="${prefix}data.js" defer></script><script src="${root}client.js" defer></script><script src="${root}${path?'detail':'app'}.js" defer></script>`}
</body></html>`);
  }
  const badge=s=>`<span class="status ${s}"><i></i>${tax.statuses[s]}</span>`;
  const save=r=>`<button class="save js" data-save="${r.id}" aria-label="Save ${E(r.title)}" aria-pressed="false" title="Save">${bookmark}</button>`;
  const who=r=>r.audience.map(a=>tax.audiences[a]).join(' / ') || 'Eligibility unknown';
  const verified=r=>`<span class="verified">Last verified ${time(r.lastVerified)}</span>`;
  const deadline=r=>r.deadline?`<span class="deadline">Deadline ${time(r.deadline)}</span>`:'No deadline listed';
  function row(r) {
    const s=status(r), source=primary(r);
    return `<article class="offer" data-id="${r.id}" data-region="${r.regionGroup}" data-status="${s}" data-payment="${r.payment}">
<div class="offer-main">
<div class="kicker">${g(r.category)}${E(r.provider)}${badge(s)}</div>
<h2><a class="open-offer" href="${pathOf(r)}">${E(r.title)} ${arrow}</a></h2>
<div class="meta">${who(r)}<span class="region">${E(r.region)}</span></div>
</div>
<div class="value"><strong>${E(r.benefit)}</strong><p class="cost-note">${E(r.cost)}</p></div>
<div class="gate"><p>${E(r.gate)}</p><div class="meta">${r.reviewed?tax.cadences[r.cadence]+' · '+tax.types[r.type]:'English review pending'}${r.deadline?' · '+deadline(r):''}</div></div>
<div class="evidence"><a ${link(source)} title="${E(source.label)} · ${E(new URL(source.url).hostname)}">Official source ${outside}</a>${verified(r)}</div>${save(r)}
</article>`;
  }
  page('', 'Cyber Egg International | Hardware resources for makers',summary,`<main class="wrap" id="main">
<section class="mast"><div><div class="eyebrow"><i></i> International maker index</div>
<h1>Hardware resources</h1>
<p>Compare samples, prototyping costs and project sponsorships.</p></div>
${drawing(true)}<div class="edition"><b>${records.length} RECORDS</b><span>Latest check</span>${time(latest)}</div></section>
<div class="scope">${g('globe')}<span>International listings may still exclude your destination. Check shipping, eligibility and taxes for each program.</span><a href="method/">How we verify ${arrow}</a></div>
${directory({data:ordered,asOf,rows:ordered.map(row).join(''),tax,en:true})}
<section class="notes"><h2>Before you decide</h2>
<p><b>Check the part</b>Catalog samples use the supplier’s design. Custom prototyping may require permission to display your work.</p>
<p><b>Price the whole order</b>Include shipping, duties, materials and any minimum purchase when comparing programs.</p>
<p><b>Check eligibility</b>Published rules cannot confirm your account, remaining quota or approval.</p>
<a href="method/">Review guide ${arrow}</a></section>
</main>`,{'@type':'CollectionPage',dateModified:latest,mainEntity:{'@type':'ItemList',itemListElement:ordered.map((r,i)=>({'@type':'ListItem',position:i+1,url:detailUrl(r),name:r.title}))}});
  for (const r of records) {
    const s=status(r), first=primary(r), sources=[first,...r.source.filter(x=>x!==first)];
    const related=r.reviewed ? ordered.filter(x=>x.id!==r.id && x.category===r.category && x.regionGroup===r.regionGroup && status(x)==='active').slice(0,3) : [];
    const directoryPath='../../?region='+r.regionGroup+'&amp;status=all';
    page(pathOf(r), r.title+' | '+r.provider+' | Cyber Egg',
      [tax.statuses[s],r.region,r.cost,r.gate].join(' · '),
      `<main id="main" class="wrap detail" data-offer-id="${r.id}" data-status="${s}">
<div class="breadcrumb"><a href="../../#directory">Directory</a> / <a href="${directoryPath}&amp;category=${r.category}#directory">${tax.categories[r.category]}</a> / ${tax.regions[r.regionGroup]}</div>
<div class="detail-title"><div class="detail-status">${badge(s)}<span>${E(r.provider)}${r.reviewed?' · '+tax.types[r.type]:''}</span></div>
<h1>${E(r.title)}</h1>${save(r)}<p id="status-note">${notices[s]}</p>
<noscript>Status as of ${time(asOf)}. Check the original rules for changes.</noscript></div>
<div class="detail-layout">
<section class="value-box"><h2>${E(r.benefit)}</h2>
<dl><dt>Cost</dt><dd class="cost-note"><span class="payment">${tax.payments[r.payment]}</span>${E(r.cost)}</dd>
<dt>Region</dt><dd>${E(r.region)}</dd>
<dt>Audience</dt><dd>${who(r)}</dd>
<dt>Eligibility</dt><dd>${E(r.gate)}</dd>
<dt>Timing</dt><dd>${r.reviewed?tax.cadences[r.cadence]+' · ':''}${deadline(r)}</dd></dl></section>
<section class="sources"><h2>${g('book')}Official sources <small>${sources.length}</small></h2>
<div class="dates">${verified(r)}${r.sourceUpdated?'<span>Source updated '+time(r.sourceUpdated)+'</span>':''}</div>
<ul class="source-list">${sources.map(source=>`<li><a ${link(source)}><span>${E(source.label)}<small>${E(new URL(source.url).hostname)}</small></span>${outside}</a></li>`).join('')}</ul>
<small><a href="../../../${pathOf(r)}" hreflang="zh-CN">Original Chinese record</a> · <a href="../../method/">Review guide</a></small>
</section>
<div class="body-copy"><section><h2>Limits and conditions</h2><p>${E(r.terms)}</p></section>
${r.example?`<section><h2>${s==='expired'?'Historical note':'Project example'}</h2><p>${E(r.example)}</p></section>`:''}</div>
<aside class="check"><h2>What to confirm</h2><ul>
<li>Do your location, role and project qualify?</li><li>What remains after shipping, taxes and any order minimum?</li><li>Can you share the files or meet any return obligations?</li></ul></aside></div>
${related.length?`<section class="related"><h2>In the same category and region</h2>${related.map(x=>`<a href="../${x.id}/" data-related="${x.id}"><span>${E(x.provider)}</span><b>${E(x.title)}</b><span>${E(x.benefit)}</span>${arrow}</a>`).join('')}</section>`:''}
<a class="back" href="${directoryPath}#directory">← Back to directory · ${tax.regions[r.regionGroup]}</a></main>`,
      {dateModified:r.lastVerified,citation:r.source.map(x=>x.url)});
  }
  const costs = {
    zero_possible:'A zero total depends on the specifications, review and shipping terms. Check the actual total.',
    shipping_extra:'Even with fabrication covered, shipping may be separate. Check any exceptions for the chosen service.',
    conditional:'Extra processes, shipping, taxes or destination charges may apply.',
    order_required:'Samples depend on a qualifying purchase. Include the minimum order in your budget.',
    discount:'Only the applicable coupon or credit reduces the balance. Check thresholds and stacking limits.',
    approval:'The provider reviews the applicant, project or part. Coverage and your share of costs depend on that decision.',
    unknown:'The evidence does not establish which costs are covered.'
  };
  page('method/','How we review hardware resources | Cyber Egg','How to read region, status, eligibility, review dates and costs in the Cyber Egg directory.',
    `<main id="main" class="wrap method"><div class="breadcrumb"><a href="../">Directory</a> / Guide</div>
<h1>How we review resources</h1><p class="lede">Use the directory to narrow a parts list, compare costs and check the evidence behind each program.</p>
<div class="method-content"><section><h2>Start with your region</h2>
<p>International covers programs described on an international site or with explicit international terms. Delivery, local customs, payment methods and approval can still restrict access. Mainland China records describe a separate market, even when the same company operates abroad.</p>
<p>Other or unknown includes programs without reviewed regional coverage. When the source record changes, its English summary is withheld until reviewed. Use the Chinese record and original links for evidence.</p></section>
<section><h2>Read the status</h2><dl class="status-guide">
<dt>${badge('active')}</dt><dd>The provider publishes rules. We cannot confirm your approval, stock or coupon availability.</dd>
<dt>${badge('unknown')}</dt><dd>The evidence is incomplete, the campaign has conflicting notices, English review is pending or the last check was over 30 days ago.</dd>
<dt>${badge('expired')}</dt><dd>The deadline passed or the provider ended the campaign. These records are historical.</dd></dl>
<p>Last verified is the directory’s most recent check of the public record. Source updated is the date given by the provider, where available. Records enter review after seven days. Dates use Shanghai time unless a campaign specifies otherwise. With JavaScript disabled, statuses reflect the build date.</p></section>
<section><h2>What might you pay?</h2><dl class="cost-guide">${Object.entries(costs).map(([k,v])=>`<dt>${tax.payments[k]}</dt><dd>${v}</dd>`).join('')}</dl></section>
<section><h2>Privacy and evidence</h2><p>We summarize public provider pages and documentation. We never access accounts, claim benefits or place orders. Protect confidential designs and check display rights. Only share files you are authorized to disclose.</p>
<p>Saved resources use local browser storage shared by the two languages. Search terms and filters appear in the page URL. Keep private details out of searches and shared links.</p>
<p>The English feed is a reading aid. The Chinese v1 snapshot remains the data source for the offline CLI and MCP tools. Neither feed checks live availability.</p>
<a class="secondary" href="../data.json">English data ${outside}</a><a class="secondary" href="../../data.json">Chinese v1 ${outside}</a><a class="secondary" href="../../ai-tool.json">CLI / MCP ${outside}</a></section></div></main>`);
  const notice='International describes documented scope only. Confirm destination, eligibility, stock, shipping, tax and total separately. Status is as of the build date. After the deadline treat as ended, and after 30 days without verification treat documented records as unverified.';
  const feed={language:'en',generatedOn:asOf,dateBasis:'Asia/Shanghai',notice,taxonomy:tax,
    offers:ordered.map(r=>({...r,status:status(r),detailUrl:detailUrl(r),originalUrl:base+'/'+pathOf(r)}))};
  write('en/data.json',JSON.stringify(feed,null,2));
  write('en/data.js','window.CYBER_EGG_DATA = '+J(feed)+';\nwindow.CYBER_EGG_NOTICES = '+J(notices)+';');
  const pending=records.filter(r=>!r.reviewed);
  if(pending.length)console.warn('English review pending:',pending.map(r=>r.id).join(', '));
  return `## English directory

- [Cyber Egg International](${home})
- [Region, cost and status guide](${home}method/)
- [English JSON](${home}data.json) with stable IDs, regional scope, review flags, costs, terms and official links
- [English sitemap](${base}/sitemap-en.xml)

${notice} Snapshot date ${asOf} (Asia/Shanghai). For unreviewed summaries consult the original sources.

${ordered.map(r=>`- [${r.title}](${detailUrl(r)}) · ${tax.statuses[status(r)]} · ${r.region} · ${r.gate} ${r.cost} ${r.deadline?'Deadline '+r.deadline+'. ':''}Last verified ${r.lastVerified}. [Official source](${primary(r).url})`).join('\n')}`;
};
