#!/usr/bin/env node
'use strict';
const path=require('node:path'), S=require('../scripts/snapshot.cjs');
const bundled=path.join(__dirname,'../public/data.json');
function parse(argv){
 let snapshot=bundled, previous=null;
 while(argv[0]==='--snapshot'||argv[0]==='--previous'){
  const flag=argv.shift(),file=argv.shift();
  if(!file||!path.isAbsolute(file))throw Error('Use explicit absolute snapshot paths');
  if(flag==='--snapshot')snapshot=file;else previous=file;
 }
 return {snapshot,previous,argv};
}
function main(){
 const {snapshot,previous,argv}=parse(process.argv.slice(2));
 const cmd=argv.shift()||'help';
 if(cmd==='help'){console.log('Usage: cyberegg [--snapshot /absolute/current.json] [--previous /absolute/previous.json] info | search [JSON filters] | get ID | compare');return;}
 const s=S.read(snapshot);
 let result;
 if(cmd==='info'&&!argv.length)result=S.metadata(s);
 else if(cmd==='search'&&argv.length<=1)result=S.search(s,argv.length?JSON.parse(argv[0]):{});
 else if(cmd==='get'&&argv.length===1)result=S.get(s,{id:argv[0]});
 else if(cmd==='compare'&&!argv.length){
  if(!previous)throw Error('Comparison requires --previous with an absolute snapshot path');
  result=S.compare(S.read(previous),s);
 }
 else throw Error('Invalid command; run cyberegg help');
 console.log(JSON.stringify(result,null,2));
}
function reportError(e){
 // Node's file and parse errors can include local paths or excerpts of input.
 if(e.path!==undefined||['open','read','fstat','close'].includes(e.syscall))console.error('Cannot read snapshot file');
 else if(e instanceof SyntaxError)console.error('Invalid JSON');
 else if(/^(Duplicate or invalid id|Invalid taxonomy|Audience invalid|Date invalid|Rank invalid|Source invalid|Unconfirmed 0 yuan claim):/.test(e.message))console.error(e.message.split(':',1)[0]);
 else console.error(e.message);
 process.exitCode=1;
}
if(require.main===module)try{main()}catch(e){reportError(e)}
module.exports={parse,bundled,reportError};
