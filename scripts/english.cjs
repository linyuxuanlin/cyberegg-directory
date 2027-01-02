'use strict';
const {createHash} = require('node:crypto');
const D = require('./data.cjs');
const reviews = require('../translations.en.json');

const taxonomy = {
  categories: {PCB:'PCB fabrication', FPC:'Flexible circuits', SMT:'Assembly & stencils', CNC:'CNC machining', '3D':'3D printing', Components:'Components', Materials:'Materials', Kits:'Boards & kits'},
  statuses: {active:'Documented', unknown:'Unverified', expired:'Ended'},
  types: {fabrication:'Custom fabrication', discount:'Discount', sample:'Physical sample', sponsorship:'Sponsorship'},
  payments: {zero_possible:'Zero total possible', shipping_extra:'Check shipping', conditional:'Extra costs possible', order_required:'Purchase required', discount:'Partial credit', approval:'Approval required', unknown:'Cost unverified'},
  cadences: {first:'First time', monthly:'Monthly', ongoing:'By project', limited:'Limited time'},
  audiences: {personal:'Individuals', enterprise:'Businesses', education:'Education', community:'Community groups'},
  regions: {international:'International', mainland:'Mainland China', unknown:'Other or unknown'}
};
const notices = {
  active:'Public rules are documented. Check your destination, eligibility, remaining quota and total cost with the provider.',
  unknown:'Current terms or availability are unconfirmed. Do not rely on this record to place an order.',
  expired:'This program has ended. The details below are for historical reference only.'
};

// Exact reviewed descriptions. Never infer eligibility from a domain, brand or substring.
const regions = new Map([
  ['中国大陆', 'Mainland China'],
  ['国际站 · 配送地区看结算', 'International site · delivery depends on checkout'],
  ['国际 · 企业资格/地区另审', 'International · company and region reviewed'],
  ['国际 · 中国地区清关规则适用', 'International · customs rules apply in China'],
  ['国际站 · 地区/支付方式限制', 'International site · region and payment restrictions'],
  ['国际 · 学校资格', 'International · school eligibility required'],
  ['国际 · 非营利项目', 'International · nonprofit projects'],
  ['国际 · 合作伙伴/地区审查', 'International · partner and region reviewed'],
  ['国际 · 中国配送待确认', 'International · delivery to China unconfirmed'],
  ['国际站', 'International site'],
  ['国际 · 地区及项目审核', 'International · region and project reviewed']
]);
function regionOf(region) {
  if (region === '中国大陆') return 'mainland';
  return regions.has(region) ? 'international' : 'unknown';
}

// A routine date recheck or editorial reorder leaves the translation intact.
// Include evidence order (translated labels align by position) and all other fields.
function fingerprint({lastVerified, rank, ...fields}) {
  const canonical = (_, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value;
  return createHash('sha256').update(JSON.stringify(fields, canonical)).digest('hex');
}
const textFields = ['provider','title','benefit','cost','gate','terms','example'];
const hasText = x => typeof x === 'string' && x.trim().length > 0;
function translate(r, translations = reviews) {
  const t = Object.hasOwn(translations,r.id) && translations[r.id];
  const common = {id:r.id, category:r.category, deadline:r.deadline, sourceUpdated:r.sourceUpdated,
    lastVerified:r.lastVerified, rank:r.rank};
  if (!t || t.fingerprint !== fingerprint(r) || !textFields.every(k => hasText(t[k])) ||
      !Array.isArray(t.labels) || t.labels.length !== r.source.length || !t.labels.every(hasText)) {
    return {...common, reviewed:false, provider:new URL(r.source[0].url).hostname,
      title:'English review pending · '+r.id, status:r.status==='expired'?'expired':'unknown',
      regionGroup:'unknown', region:'Region unverified', payment:'unknown', audience:[], type:null, cadence:null,
      benefit:'Original sources only', cost:'Costs have not been reviewed in English.',
      gate:'Eligibility and destination restrictions are unknown.',
      terms:'The record is new or its source information has changed. Read the original record and provider rules before relying on it.',
      example:null, source:r.source.map(({url},i)=>({url,label:'Original source '+(i+1)}))};
  }
  return {...common, reviewed:true, ...Object.fromEntries(textFields.map(k=>[k,t[k]])),
    status:r.status, type:r.type, payment:r.payment, cadence:r.cadence, audience:r.audience,
    regionGroup:regionOf(r.region), region:regions.get(r.region) || 'Other region or coverage unknown',
    source:r.source.map(({url},i)=>({url,label:t.labels[i]}))};
}
if (require.main === module) {
  for (const r of D.read()) if (!translate(r).reviewed) console.log(r.id, fingerprint(r));
}
module.exports = {taxonomy, notices, fingerprint, translate, regionOf};
