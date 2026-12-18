'use strict';
// Copy only program source, notes and public trial inputs. Does not execute submissions.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {manifest}=require('./pack.cjs'),freeze=require('./freeze.json');
const hidden=require('../.local/fair-hidden.json');
assert.deepEqual(manifest(hidden),freeze);
const trials={};
fs.mkdirSync(__dirname+'/entries',{recursive:true});
for(const id of ['A','B','C']){
  const dir=__dirname+'/../.local/round3/'+id;
  assert.deepEqual(manifest(hidden,dir),freeze);
  for(const [src,ext] of [['solve.cjs','.cjs'],['notes.md','.md']]){
    const source=fs.readFileSync(dir+'/'+src,'utf8').replaceAll('\r\n','\n').trimEnd()+'\n';
    fs.writeFileSync(__dirname+'/entries/'+id+ext,source,{flag:'wx'});
  }
  trials[id]=fs.readFileSync(dir+'/trials.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert(trials[id].length<=48);
}
fs.writeFileSync(__dirname+'/entries/trials.json',JSON.stringify(trials)+'\n',{flag:'wx'});
fs.writeFileSync(__dirname+'/hidden.json',JSON.stringify(hidden,null,2)+'\n',{flag:'wx'});
