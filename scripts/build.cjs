const fs=require('node:fs'),path=require('node:path'),D=require('./data.cjs'),data=D.read(),asOf=D.today();
const base='https://cyberegg.wiki-power.com',pub=path.join(D.root,'public');
const E=x=>String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const J=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const write=(file,s)=>{const p=path.join(pub,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s+'\n');};
const counts={active:0,unknown:0,expired:0};data.forEach(r=>counts[D.effectiveStatus(r,asOf)]++);
const latest=data.map(r=>r.lastVerified).sort().at(-1);
const siteTitle='赛博鸡蛋 · Cyber Egg';
const icon='<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 7C20 7 10 26 10 38c0 13 9 20 22 20s22-7 22-20C54 26 44 7 32 7Z" fill="#ffcc00" stroke="currentColor" stroke-width="2.7"/><path d="M21 31h22M32 20v22" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="31" r="5" fill="#f8f4e7" stroke="currentColor" stroke-width="2.5"/></svg>';
const head=(title,desc,url,prefix='',schema={})=>`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#faf8f4"><meta name="robots" content="index,follow"><title>${E(title)}</title><meta name="description" content="${E(desc)}"><link rel="canonical" href="${E(url)}"><meta property="og:type" content="website"><meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:url" content="${E(url)}"><link rel="icon" type="image/svg+xml" href="${prefix}favicon.svg"><link rel="stylesheet" href="${prefix}style.css"><script type="application/ld+json">${J(schema)}</script></head>`;
const options=(dict)=>Object.entries(dict).map(([key,v])=>`<option value="${E(key)}">${E(v)}</option>`).join('');
const schema={'@context':'https://schema.org','@graph':[{'@type':'WebSite',name:'Cyber Egg 赛博鸡蛋',url:base+'/',inLanguage:'zh-CN',description:'官方硬件打样、元器件样品和研发赞助规则目录，区分首次、复领、适用对象与真实成本。'},{'@type':'CollectionPage',name:'赛博鸡蛋硬件资源目录',url:base+'/',inLanguage:'zh-CN',dateModified:latest,mainEntity:{'@type':'ItemList',itemListElement:data.map((r,i)=>({'@type':'ListItem',position:i+1,url:base+'/offer/'+r.id+'/',name:r.title}))}}]};
const {drawing,glyph:g}=require('./art.cjs');
const ext=g('outside'),arrow=g('next'),bookmark=g('bookmark');
const brand=p=>`<a class="brand" href="${p||'./'}" aria-label="赛博鸡蛋首页">${icon}<span>Cyber Egg</span><small>赛博鸡蛋</small></a>`;
const nav=(p='',current='')=>`<a class="skip" href="#main">跳至主要内容</a>
<header><div class="wrap nav">${brand(p)}
<nav aria-label="主导航">
<a href="${p||'./'}#directory" ${current==='index'?'aria-current="page"':''}>资源目录</a>
<a href="${p}method/" ${current==='method'?'aria-current="page"':''}>核验标准</a>
<a class="data-link" href="${p}data.json">开放数据 ${ext}</a>
</nav>
${current==='index'?`<button id="watch" class="watch js" aria-pressed="false">${bookmark}我的关注 <b id="watch-count">0</b></button>`:''}
</div></header>`;
const footer=(p='')=>`<footer><div class="wrap">
<div>${brand(p)}<p>只整理公开规则，不代领、不下单。关注记录仅保存在本机浏览器。</p></div>
<div><a href="${p||'./'}#directory">资源目录</a><a href="${p}method/">收录与核验</a><a href="${p}data.json">JSON 数据</a><a href="${p}llms.txt">AI 导览</a></div></div></footer>`;
const pad=x=>String(x).padStart(2,'0');
const time=d=>`<time datetime="${d}">${d}</time>`;
const nearDeadline=r=>r.deadline&&r.deadline>=asOf&&(Date.parse(r.deadline)-Date.parse(asOf))/86400000<=7;
const needsReview=r=>(Date.parse(asOf)-Date.parse(r.lastVerified))/86400000>=7;
const deadline=r=>`<span class="deadline${nearDeadline(r)?' imminent':''}">截止 ${time(r.deadline)}${nearDeadline(r)?' · 临近':''}</span>`;
const badge=s=>`<span class="status ${s}"><i></i>${D.STATUSES[s]}</span>`;

const who=r=>E(r.audience.map(a=>D.AUDIENCES[a]).join(' / '));
const save=r=>`<button class="save js" data-save="${r.id}" aria-label="关注 ${E(r.title)}" aria-pressed="false" title="关注">${bookmark}</button>`;
const link=s=>`href="${E(s.url)}" target="_blank" rel="noopener noreferrer"`;
const basis=r=>r.source.find(s=>/规则|细则/.test(s.label))||r.source[0];
const stateOf=r=>D.effectiveStatus(r,asOf);

function row(r){
 const s=stateOf(r),source=basis(r);
 return `<article class="offer" data-id="${r.id}" data-status="${s}" data-payment="${r.payment}">
 <div class="offer-main">
 <div class="kicker"><span class="serial">${pad(r.rank)}</span>${E(r.provider)}${badge(s)}</div>
 <h2><a class="open-offer" href="offer/${r.id}/">${E(r.title)} ${arrow}</a></h2>
 <div class="meta">${who(r)}<span class="region">${E(r.region)}</span></div>
 </div>
 <div class="value"><strong>${E(r.benefit)}</strong><p class="cost-note">${E(r.cost)}</p></div>
 <div class="gate"><p>${E(r.gate)}</p><div class="meta">${E(D.CADENCES[r.cadence])} · ${E(D.TYPES[r.type])}${r.deadline?' · '+deadline(r):''}</div></div>
 <div class="evidence"><a ${link(source)} title="${E(source.label)} · ${E(new URL(source.url).hostname)}">官方来源 ${ext}</a><span class="verified${needsReview(r)?' stale':''}">核验 ${time(r.lastVerified)}${needsReview(r)?' · 待复查':''}</span></div>
 ${save(r)}
 </article>`;
}
const categories=['all','CNC','FPC','3D','PCB','SMT','Components','Materials','Kits'];
const filters=[['audience','适用对象','所有对象',D.AUDIENCES],['cadence','申请频次','不限周期',D.CADENCES],['payment','费用条件','全部费用条件',D.PAYMENTS],['type','资源形式','全部形式',D.TYPES]];
const statuses={...D.STATUSES,all:'全部'};
write('index.html',head(siteTitle+'｜硬件打样、样品与研发支持索引','对照 PCB、FPC、SMT、CNC、3D 打印、元器件和套件的申请条件、实际费用、官方来源与核验日期。',base+'/', '',schema)+`<body>
${nav('','index')}
<main class="wrap" id="main">
<section class="mast"><div><h1>硬件资源索引</h1>
<p>打样、样品与研发支持<span>。对照申请条件和自付费用，查阅官方原文。</span></p></div>
${drawing()}<div class="edition"><b>MAKER INDEX</b><span>共 ${data.length} 条记录</span><span>最近核验 ${time(latest)}</span></div></section>
<section id="directory" class="directory" aria-label="资源目录">
<div class="search js">${g('search')}<input type="search" id="search" maxlength="180" placeholder="搜索工艺、厂商、材料…" aria-label="搜索资源" autocomplete="off"><kbd>/</kbd><button id="clear-search" aria-label="清除关键词" hidden>×</button></div>
<div class="state-tabs js" role="group" aria-label="记录状态">
${Object.entries(statuses).map(([k,v])=>`<button data-state="${k}" aria-pressed="${k==='active'}">${v}<b id="state-${k}">${counts[k]??data.length}</b></button>`).join('')}
</div>
<div class="facets js"><div class="category-group js" role="group" aria-label="资源类别">
${categories.map(k=>`<button data-category="${k}" aria-pressed="${k==='all'}">${g(k)}${D.CATEGORIES[k]||'全部类别'}<b id="cat-${k}"></b></button>`).join('')}
</div>
<details class="advanced js" id="advanced"><summary>${g('filter')}筛选</summary><div class="filter-selects">
<div class="filter-title"><b>筛选条件</b><button id="reset" class="text">重置</button></div>
${filters.map(([id,name,all,dict])=>`<label>${name}<select id="${id}"><option value="all">${all}</option>${options(dict)}</select></label>`).join('')}
</div></details></div>
<div class="result-bar js"><span id="result-count" role="status">显示 ${counts.active} / ${data.length} 条</span><button id="quick-reset" class="text" hidden>清除筛选</button>
<label class="sort"><select aria-label="排序" id="sort"><option value="priority">精选顺序</option><option value="recent">最近核验</option><option value="deadline">到期优先</option></select>${g('down')}</label></div>
<div class="results"><div id="active-chips" class="chips js" aria-label="已选筛选"></div>
<noscript><p>以下为构建时的全部 ${data.length} 条记录，含待核验和已结束项目。筛选和关注需要 JavaScript。</p></noscript>
<div class="ledger-head"><span>资源 / 适用对象</span><span>减免范围与自付费用</span><span>申请条件与限制</span><span>来源与核验</span></div>
<div id="offers">${data.map(row).join('')}</div>
<div id="no-results" hidden><h2>没有匹配的资源</h2><p>试试其他关键词或切换记录状态。</p><button id="empty-reset" class="primary">返回规则可查</button></div>
<a class="back" href="#directory">↑ 返回目录顶部</a></div>
</section>
<section class="notes"><h2>申请前核对</h2><p><b>用途</b>自有设计打样与厂商标准样件分开看。提交模型前，先检查保密和展示授权。</p><p><b>总价</b>确认运费、税费、材料和额外工艺费。需要配购时，只按原有采购需求计算。</p><p><b>资格</b>规则可查不保证账号有额度。只使用本人真实身份，通过官方渠道申请。</p><a href="method/">核验标准 ${arrow}</a></section>
</main>${footer()}<script src="data.js" defer></script><script src="app.js" defer></script></body></html>`);
const notices={
 active:'请在官网确认账号资格、剩余额度和结算金额。',
 unknown:'规则尚未核实、领取状态不明或核验已超过 30 天。请勿据此下单。',
 expired:'活动已结束。以下为历史条款，不可作为当前申请依据。'
};
for(const r of data){
 const p='../../',status=stateOf(r),related=data.filter(x=>x.id!==r.id&&x.category===r.category&&stateOf(x)==='active').slice(0,3);
 const pageSchema={'@context':'https://schema.org','@type':'WebPage',name:r.title+'｜赛博鸡蛋',description:r.cost+' '+r.gate,url:base+'/offer/'+r.id+'/',inLanguage:'zh-CN',dateModified:r.lastVerified,isPartOf:{'@type':'WebSite',name:'Cyber Egg 赛博鸡蛋',url:base+'/'},citation:r.source.map(s=>s.url)};
 const primary=basis(r);
 write('offer/'+r.id+'/index.html',head(r.title+'｜'+siteTitle,r.cost+' '+r.gate,base+'/offer/'+r.id+'/',p,pageSchema)+`<body>${nav(p)}
 <main id="main" class="wrap detail" data-offer-id="${r.id}" data-status="${status}">
 <div class="breadcrumb"><a href="${p}#directory">资源目录</a> / <a href="${p}?category=${r.category}&amp;status=all#directory">${E(D.CATEGORIES[r.category])}</a> / ${pad(r.rank)}</div>
 <div class="detail-title"><div class="detail-status">${badge(status)} ${E(r.provider)} · ${E(D.TYPES[r.type])}</div>
 <h1>${E(r.title)}</h1>${save(r)}
 <p id="status-note">${notices[status]}</p></div>
 <div class="detail-layout">
 <section class="value-box">
 <h2>${E(r.benefit)}</h2>
 <dl>
 <dt>费用条件</dt><dd class="cost-note">${E(r.cost)}</dd>
 <dt>适用对象</dt><dd>${who(r)} · ${E(r.region)}</dd>
 <dt>申请条件</dt><dd>${E(r.gate)}</dd>
 <dt>申请频次</dt><dd>${D.CADENCES[r.cadence]}${r.deadline?' · 活动'+deadline(r):' · 未列明截止日期'}</dd>
 </dl>
 </section>
 <section class="sources"><h2>${g('book')}官方依据 <small>${r.source.length} 项</small></h2>
 <div class="dates"><span class="verified${needsReview(r)?' stale':''}">目录核验 ${time(r.lastVerified)}${needsReview(r)?' · 待复查':''}</span>${r.sourceUpdated?'<span>规则日期 '+time(r.sourceUpdated)+'</span>':''}</div>
 <ul class="source-list">${[primary,...r.source.filter(s=>s!==primary)].map((s,i)=>`<li><a ${link(s)}><span>${E(s.label)}<small>${E(new URL(s.url).hostname)}</small></span>${ext}</a></li>`).join('')}</ul>
 <small>未登录、领券或支付。<a href="${p}method/">核验标准</a></small>
 </section>
 <div class="body-copy">
 <section><h2>详细限制</h2><p>${E(r.terms)}</p></section>
 <section><h2>${status==='expired'?'历史说明':'用途示例'}</h2><p>${E(r.example)}</p></section>
 </div>
 <aside class="check"><h2>申请前核对</h2>
 <ul><li>身份、地区和用途是否符合要求？</li><li>额度、有效期与结算金额是否确认？</li><li>文件是否涉及保密或展示授权？</li></ul></aside>
 </div>
${related.length?`<section class="related"><h2>同类资源</h2>${related.map(x=>`<a href="../${x.id}/" data-related="${x.id}"><span>${E(x.provider)}</span><b>${E(x.title)}</b><span>${E(x.benefit)}</span>${arrow}</a>`).join('')}</section>`:''}
 <a class="back" href="${p}#directory">← 返回完整目录</a></main>${footer(p)}<script src="${p}data.js" defer></script><script src="${p}detail.js" defer></script></body></html>`);
}
write('method/index.html',head('收录与核验标准｜'+siteTitle,'说明赛博鸡蛋的官方来源、状态分级、实际费用、资格、复查与隐私规则。',base+'/method/','../',{'@context':'https://schema.org','@type':'WebPage',name:'赛博鸡蛋收录与核验标准',url:base+'/method/',inLanguage:'zh-CN'})+`<body>${nav('../','method')}<main id="main" class="wrap method"><div class="breadcrumb"><a href="../">资源目录</a> / 收录标准</div><h1>收录与核验标准</h1><p class="lede">从活动页或帮助文档追溯每条记录，分别判断资格、费用和有效期。</p><div class="method-content"><section><h2>收录哪些资源？</h2><p>收录 PCB、FPC、SMT、CNC 和 3D 打印的加工减免，以及元器件、材料样件、教育与非营利项目赞助。我们不收录来源不明的群聊截图、私下转让券、漏洞或虚假身份申请方式。</p><p>自定义加工使用你的设计文件，标准样件由厂商预制。先核对适用对象和申请频次，再看费用与审批范围。目录核验日期记录最近一次检查，规则日期取自厂商原文。</p></section><section><h2>三种状态</h2><dl class="status-guide"><dt>${badge('active')}</dt><dd>官方页面或规则有可查证的当前说明。未代领券或登录账户检查剩余额度。规则可能变化。</dd><dt>${badge('unknown')}</dt><dd>规则不完整、活动状态矛盾、渠道需登录才可核实，或最近核验已超过 30 天。默认不显示在当前推荐列表。</dd><dt>${badge('expired')}</dt><dd>官方日期已过或活动明确结束。保留历史记录，避免旧活动误传。</dd></dl></section><section><h2>费用分类</h2><dl class="cost-guide">${Object.entries(D.PAYMENTS).map(([k,v])=>`<dt><span class="payment ${k}">${v}</span></dt><dd>${E(({zero_possible:'在规格、审批与配送条件同时符合时，官方说明可以零元结算。仍需逐单核对。',shipping_extra:'加工费或板费可能减免，运费通常另计。有包邮政策时请核对券面和结算页。',conditional:'额外加工、区域、税费或配送未明确，须在结算页确认。',order_required:'只在搭配真实购买并满足订单金额时提供附加样品。',discount:'券包、满减或折扣只能按规则抵扣，仍需核算订单余款。',approval:'须真实身份、项目或型号审批，最终批准内容决定实际费用。',unknown:'规则或费用还不完整，不能按免费推荐。'})[k])}</dd>`).join('')}</dl></section><section><h2>复查与开放数据</h2><p>收录日期以北京时间记录。满 7 天进入复查队列，人工核对公开官方条款，只有新证据、规则变化或确认过期才修改记录。链接可访问不等同于活动有效。明确截止日期过后自动归入历史，超过 30 天未复核则标记待核验。公开机器数据包含来源、资格、期限与核验日期，以及内容摘要 SHA-256。通过本地只读 CLI / MCP 查询，不代领，不访问私人账号。</p><a href="../data.json" class="secondary">开放 JSON 数据 ${ext}</a><a href="../llms.txt" class="secondary">AI 导览 ${ext}</a><a href="../ai-tool.json" class="secondary">CLI / MCP ${ext}</a></section><section><h2>珍惜真实研发资源</h2><p>不代领券、不办理下单、不存储账号或联系方式。避免多账号、虚假身份、转售免费样品、无实际用途的打样。申请前保护第三方权利和公司保密设计，切勿上传无授权文件。厂商的正式条款及下单时金额为准。</p></section></div></main>${footer('../')}</body></html>`);
const payload=require('./snapshot.cjs').make(data,asOf);
write('data.json',JSON.stringify(payload,null,2));
const pkg=require('../package.json');
const setup=`Verify cyberegg-directory-${pkg.version}.tgz against its release SHA-256. From a fresh local directory run npm install --prefix . --offline --ignore-scripts --no-audit --no-fund --no-save /absolute/path/cyberegg-directory-${pkg.version}.tgz. Use the absolute path to node_modules/.bin/cyberegg-mcp for stdio (serverInfo.name cyberegg). The included snapshot is fixed. Only comparison requires --previous with an absolute public snapshot path. See README for details.`;
write('ai-tool.json',JSON.stringify({name:'Cyber Egg',version:pkg.version,description:'Read-only offline search and comparison of public maker benefit snapshots. Not a redemption or eligibility service.',website:base+'/',repository:'https://github.com/linyuxuanlin/cyberegg-directory',data:base+'/data.json',documentation:'https://github.com/linyuxuanlin/cyberegg-directory#local-cli-and-mcp',transport:'stdio',setup,command:'cyberegg-mcp',tools:[{name:'search_maker_benefits',description:'Filter documented public benefits; defaults to effective active status',inputSchema:require('./snapshot.cjs').querySchema},{name:'get_maker_benefit',description:'Read a stable ID with official links, effective status and caveats',inputSchema:{type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',maxLength:128}}}},{name:'get_snapshot_info',description:'Read date, digest and status coverage',inputSchema:{type:'object',additionalProperties:false}},{name:'compare_maker_snapshots',description:'Compare startup-configured previous and current local snapshots; requires --previous at launch',inputSchema:{type:'object',additionalProperties:false}}]},null,2));
write('data.js','window.CYBER_EGG_DATA = '+JSON.stringify(payload)+';\nwindow.CYBER_EGG_NOTICES = '+J(notices)+';');
const urls=['/','/method/',...data.map(r=>'/offer/'+r.id+'/')];
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>'<url><loc>'+base+url+'</loc><lastmod>'+((url.startsWith('/offer/')&&data.find(r=>url==='/offer/'+r.id+'/')?.lastVerified)||latest)+'</lastmod></url>').join('')+'</urlset>');
write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'/sitemap.xml');
write('llms.txt','# Cyber Egg / 赛博鸡蛋\n\n> Public directory of official hardware prototyping benefits, maker samples, and research sponsorships. No account access, no redemption, no guarantees. Verify eligibility, real cost and current terms with each provider.\n\n- [Directory]('+base+'/): PCB/FPC/SMT/CNC/3D/components/material samples/kits; filter by status, audience, cadence and cost.\n- [Methodology]('+base+'/method/): evidence and status definitions; active means publicly documented rules only.\n- [Structured JSON]('+base+'/data.json): stable IDs, verified dates, cost conditions, provider sources and examples.\n- [Local CLI and MCP]('+base+'/ai-tool.json): installable offline search, detail, snapshot metadata, and explicit two-snapshot comparison; no remote requests or claims.\n- [Sitemap]('+base+'/sitemap.xml): crawlable static detail pages.\n\n## Official benefit records\n'+data.map(r=>'- ['+r.title+']('+base+'/offer/'+r.id+'/): '+D.STATUSES[stateOf(r)]+' · '+r.audience.map(a=>D.AUDIENCES[a]).join('/')+' · '+r.region+' · '+r.benefit+'。'+r.cost+r.gate+(r.deadline?'截止 '+r.deadline+'。':'')+'最后核验 '+r.lastVerified+' [官方来源]('+basis(r).url+')').join('\n')+'\n\nDo not claim free checkout without verifying current eligibility; unknown or expired records must not be presented as active. No personal data or coupon abuse.');
console.log('Built',urls.length,'static pages,',data.length,'offers');
