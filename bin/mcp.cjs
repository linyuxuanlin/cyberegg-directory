#!/usr/bin/env node
'use strict';
const {once}=require('node:events'), S=require('../scripts/snapshot.cjs'),{parse}=require('./cyberegg.cjs'),pkg=require('../package.json');
const empty={type:'object',additionalProperties:false};
const listing=[
{name:'search_maker_benefits',description:'Search public maker benefit records, defaults to current effective active status. '+S.caveat,inputSchema:S.querySchema,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
{name:'get_maker_benefit',description:'Get public offer by stable ID, including cost, date, sources and effective status. '+S.caveat,inputSchema:{type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',maxLength:128}}},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
{name:'get_snapshot_info',description:'Get local snapshot coverage, date and content digest.',inputSchema:empty,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
{name:'compare_maker_snapshots',description:'Compare prior and current startup-configured local snapshots, not vendor live changes.',inputSchema:empty,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}}];
async function* frames(stream){
 const max=1024*1024;let parts=[],size=0;
 for await(const b of stream){let start=0;while(start<b.length){const nl=b.indexOf(10,start),end=nl<0?b.length:nl;size+=end-start;if(size<=max)parts.push(b.subarray(start,end));if(nl<0)break;if(size)yield size<=max?Buffer.concat(parts):null;parts=[];size=0;start=nl+1;}}
 if(size)yield size<=max?Buffer.concat(parts):null;
}
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
function createHandler(s,previous){
 return frame=>{
  let q;
  const err=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  try{if(!frame)throw Error();q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(frame));}catch{return err(null,-32700,'Invalid JSON or frame exceeds 1 MiB')}
  if(!object(q)||q.jsonrpc!=='2.0'||typeof q.method!=='string'||('id'in q&&typeof q.id!=='string'&&!Number.isSafeInteger(q.id)))return err(null,-32600,'Invalid request');
  if(!('id'in q))return;
  const ok=result=>({jsonrpc:'2.0',id:q.id,result});
  const p=Object.hasOwn(q,'params')?q.params:{};
  if(!object(p))return err(q.id,-32602,'Invalid parameters');
  if(q.method==='initialize')return ok({protocolVersion:['2025-11-25','2025-06-18','2025-03-26','2024-11-05'].includes(p.protocolVersion)?p.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'cyberegg',version:pkg.version}});
  if(q.method==='ping')return ok({});
  if(q.method==='tools/list')return ok({tools:listing});
  if(q.method!=='tools/call')return err(q.id,-32601,'Method not found');
  const a=Object.hasOwn(p,'arguments')?p.arguments:{};
  const result=(x,isError=false)=>ok({content:[{type:'text',text:JSON.stringify(x)}],structuredContent:x,isError});
  try{
   S.args(p,['name','arguments','_meta']);
   if(p.name===listing[0].name)return result(S.search(s,a));
   if(p.name===listing[1].name)return result(S.get(s,a));
   S.args(a,[]);
   if(p.name===listing[2].name)return result(S.metadata(s));
   if(p.name===listing[3].name){if(!previous)throw Error('Launch with --previous /absolute/previous.json to compare');return result(S.compare(previous,s));}
   throw Error('Unknown tool');
  }catch(e){return result({error:e.message},true);}
 };
}
async function main(){
 const {snapshot,previous,argv}=parse(process.argv.slice(2));
 if(argv.length)throw Error('Only --snapshot and --previous absolute paths are accepted');
 const handler=createHandler(S.read(snapshot),previous?S.read(previous):null);
 for await(const f of frames(process.stdin)){const r=handler(f);if(r&&!process.stdout.write(JSON.stringify(r)+'\n'))await once(process.stdout,'drain');}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
