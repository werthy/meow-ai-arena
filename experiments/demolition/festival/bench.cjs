'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {scenes}=require('./practice.cjs');
const demos=[...require('../tour/controls.cjs'),
  ['草莓大逃亡',[{type:'blade',path:[[0,-3,17,0],[17,-3,3.7,0],[26,5.4,3.7,0],[45,5.4,17,0]]}]],
  ['翻转 50',[{type:'pulse',at:10,power:50}]],['翻转 70',[{type:'pulse',at:10,power:70}]]];
async function main(){
  const hidden=require(fs.existsSync(__dirname+'/hidden.json')?'./hidden.json':'../.local/fair-hidden.json');
  assert.deepEqual(require('./pack.cjs').manifest(hidden),require('./freeze.json'));
  const all=[...scenes,...hidden],rows=[];
  for(const scene of all){
    const row=[];
    for(const [,plan] of demos)row.push((await Festival.play(scene,plan)).result);
    rows.push(row);
    console.log(scene.mode,row.map(j=>j.score).join(' '));
  }
  const out='globalThis.FairBench='+JSON.stringify({all,demos,rows})+';';
  const file=__dirname+'/bench.js';
  if(process.argv.includes('--write'))fs.writeFileSync(file,out+'\n');
  else assert.equal(require('./pack.cjs').hash(fs.readFileSync(file,'utf8')),require('./pack.cjs').hash(out+'\n'));
}
main().catch(e=>{console.error(e);process.exitCode=1});
