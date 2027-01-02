'use strict';
const {glyph:g} = require('./art.cjs');
const D = require('./data.cjs');
const base = 'https://cyberegg.wiki-power.com';
const E = x=>String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const J = x=>JSON.stringify(x).replace(/</g,'\\u003c');
const link = s=>`href="${E(s.url)}" target="_blank" rel="noopener noreferrer"`;
const time = d=>`<time datetime="${d}">${d}</time>`;
const paths = path=>({'zh-CN':base+path, en:base+'/en'+path});
function alternates(path, tag='link') {
  return Object.entries(paths(path)).map(([lang,href])=>
    `<${tag} rel="alternate" hreflang="${lang}" href="${href}"/>`).join('');
}
function sitemap(data,latest,lang) {
  const entries = [['/',latest],['/method/',latest],...data.map(r=>['/offer/'+r.id+'/',r.lastVerified])];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+
    entries.map(([path,date])=>`<url><loc>${paths(path)[lang]}</loc><lastmod>${date}</lastmod>${alternates(path,'xhtml:link')}</url>`).join('\n')+'\n</urlset>';
}

const zh = {categories:D.CATEGORIES,statuses:D.STATUSES,types:D.TYPES,payments:D.PAYMENTS,
  cadences:D.CADENCES,audiences:D.AUDIENCES,regions:{international:'国际渠道', mainland:'中国大陆',unknown:'其他或未核实'}};
const options = dict=>Object.entries(dict).map(([key,v])=>`<option value="${E(key)}">${E(v)}</option>`).join('');
function directory({data,asOf,rows,tax=zh,en=false}) {
  const categories=en?['all','Components','PCB','SMT','Kits','CNC','Materials','FPC','3D']:['all','CNC','FPC','3D','PCB','SMT','Components','Materials','Kits'];
  const filters=[
    ['audience',en?'Eligibility':'适用对象',en?'All audiences':'所有对象',tax.audiences],
    ['payment',en?'Cost & payment':'费用条件',en?'All cost conditions':'全部费用条件',tax.payments],
    ['type',en?'Resource type':'资源形式',en?'All types':'全部形式',tax.types],
    ['cadence',en?'Frequency':'申请频次',en?'Any frequency':'不限周期',tax.cadences]
  ];
  const counts={active:0,unknown:0,expired:0,all:data.length};
  data.forEach(r=>counts[D.effectiveStatus(r,asOf)]++);
  const statuses={...tax.statuses,all:en?'All':'全部'};
  return `<section id="directory" class="directory" aria-label="${en?'Resource directory':'资源目录'}">
<div class="search js">${g('search')}<input type="search" id="search" maxlength="180" placeholder="${en?'Search parts, providers, processes…':'搜索工艺、厂商、材料…'}" aria-label="${en?'Search resources':'搜索资源'}" autocomplete="off"><kbd>/</kbd><button id="clear-search" aria-label="${en?'Clear search':'清除关键词'}" hidden>×</button></div>
<label class="region-select js">${g('globe')}<span>${en?'Region':'地区'}</span><select id="region"><option value="all">${en?'All regions':'全部地区'}</option>${options(tax.regions)}</select>${g('down')}</label>
<div class="state-tabs js" role="group" aria-label="${en?'Rule status':'记录状态'}">
${Object.entries(statuses).map(([k,v])=>`<button data-state="${k}" aria-pressed="${k==='active'}">${v}<b id="state-${k}">${counts[k]}</b></button>`).join('')}
</div>
<div class="facets js"><div class="category-group js" role="group" aria-label="${en?'Resource category':'资源类别'}">
${categories.map(k=>`<button data-category="${k}" aria-pressed="${k==='all'}">${g(k)}${tax.categories[k]||(en?'All categories':'全部类别')}<b id="cat-${k}"></b></button>`).join('')}
</div>
<details class="advanced js" id="advanced"><summary>${g('filter')}${en?'Filters':'筛选'}</summary><div class="filter-selects">
<div class="filter-title"><b>${en?'Filters':'筛选条件'}</b><button id="reset" class="text">${en?'Reset':'重置'}</button></div>
${filters.map(([id,name,all,dict])=>`<label>${name}<select id="${id}"><option value="all">${all}</option>${options(dict)}</select></label>`).join('')}
</div></details></div>
<div class="result-bar js"><span id="result-count" role="status"></span><button id="quick-reset" class="text" hidden>${en?'Reset':'清除筛选'}</button>
<label class="sort"><select aria-label="${en?'Sort resources':'排序'}" id="sort"><option value="priority">${en?'Featured':'精选顺序'}</option><option value="recent">${en?'Last verified':'最近核验'}</option><option value="deadline">${en?'Deadline':'到期优先'}</option></select>${g('down')}</label></div>
<div class="results"><div id="active-chips" class="chips js" aria-label="${en?'Selected filters':'已选筛选'}"></div>
<noscript><p>${en?`All ${data.length} records as of ${asOf}, including mainland China, unverified and ended programs. Filtering and saving require JavaScript.`:`以下为 ${asOf} 构建时的全部 ${data.length} 条记录，含待核验和已结束项目。筛选和关注需要 JavaScript。`}</p></noscript>
<details id="compare" hidden><summary>${en?'Compare saved resources':'对比关注的资源'}</summary>
<div tabindex="0" role="region" aria-label="${en?'Comparison table':'资源对比表'}"><table></table></div></details>
<div class="ledger-head">${(en?['Resource & audience','Coverage & costs','Requirements','Evidence']:['资源 / 适用对象','减免范围与自付费用','申请条件与限制','来源与核验']).map(x=>'<span>'+x+'</span>').join('')}</div>
<div id="offers">${rows}</div>
<div id="no-results" hidden><h2>${en?'No matching resources':'没有匹配的资源'}</h2><p>${en?'Try another region, status or search term.':'试试其他关键词或切换记录状态。'}</p><button id="all-regions" class="secondary" hidden></button><button id="empty-reset" class="primary">${en?'Reset filters':'返回规则可查'}</button></div>
<a class="back" href="#directory">↑ ${en?'Back to filters':'返回目录顶部'}</a></div>
</section>`;
}
module.exports={base,E,J,link,time,alternates,sitemap,directory,zh};
