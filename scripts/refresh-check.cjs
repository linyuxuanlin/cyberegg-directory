'use strict';
const D=require('./data.cjs'),offers=D.read(),asOf=D.today();
const queue=offers.filter(r=>r.status==='unknown'||D.effectiveStatus(r,asOf)!==r.status||Date.parse(asOf)-Date.parse(r.lastVerified)>=7*86400000).map(r=>({id:r.id,title:r.title,lastVerified:r.lastVerified,status:r.status,effectiveStatus:D.effectiveStatus(r,asOf),deadline:r.deadline,source:r.source}));
console.log(JSON.stringify({asOf,total:offers.length,reviewDue:queue.length,queue,notes:'仅是复查队列。链接可访问不等于活动有效；须人工/Agent 阅读最新官方条款及日期后才更新 lastVerified，不登录领取、不自动提交申请。'},null,2));
