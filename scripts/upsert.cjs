'use strict';
const fs=require('node:fs'),D=require('./data.cjs');
try{
 const input=process.argv[2];if(!input)throw Error('Usage: node scripts/upsert.cjs <JSON file>');
 const data=D.read(),rows=JSON.parse(fs.readFileSync(input,'utf8')),incoming=Array.isArray(rows)?rows:[rows];D.validate(incoming);
 const map=new Map(data.map(x=>[x.id,x]));
 let added=0,updated=0,unchanged=0;
 for(const r of incoming){
  const previous=map.get(r.id);
  if(previous&&previous.lastVerified>r.lastVerified)throw Error('Older verification date: '+r.id);
  if(!previous)added++;
  else if(JSON.stringify(previous)===JSON.stringify(r)){unchanged++;continue;}
  else updated++;
  map.set(r.id,r);
 }
 const merged=D.validate([...map.values()]);if(added+updated){fs.writeFileSync(D.location+'.tmp',JSON.stringify(merged,null,2)+'\n');fs.renameSync(D.location+'.tmp',D.location);}
 console.log(JSON.stringify({added,updated,unchanged,total:merged.length}));
}catch(e){console.error(e.message);process.exitCode=1}
