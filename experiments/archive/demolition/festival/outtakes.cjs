'use strict';
// Practice inputs from the three seats, deduplicated for simulation only.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {scenes}=require('./practice.cjs'),archive=require('./entries/trials.json');
async function main(){
  const cache=new Map(),outtakes=[];
  for(const [seat,attempts] of Object.entries(archive)){
    let accidents=0;
    for(const [index,{i,plan}] of attempts.entries()){
      const key=JSON.stringify([i,plan]);
      if(!cache.has(key))cache.set(key,(await Festival.play(scenes[i],plan)).result);
      const result=cache.get(key);
      if(!result.damage.length)continue;
      outtakes.push({seat,trial:index+1,i,plan,result});
      if(result.damage.some(d=>d.label.includes('店')))accidents++;
    }
    console.log(seat,attempts.length,'shop damage',accidents);
  }
  const out='globalThis.Outtakes='+JSON.stringify(outtakes)+';\n';
  const file=__dirname+'/outtakes.js';
  if(process.argv.includes('--write'))fs.writeFileSync(file,out);
  else assert.equal(require('./pack.cjs').hash(fs.readFileSync(file,'utf8')),require('./pack.cjs').hash(out));
  console.log(cache.size,'unique plans',outtakes.length,'with damage including protected exhibits');
}
main().catch(e=>{console.error(e);process.exitCode=1});
