'use strict';
// Post-match analysis, using the archived programs' output without retuning.
const fs=require('node:fs'),assert=require('node:assert/strict');
require('./practice.cjs');require('./results.js');
const {players,scenes}=Match02;
(async()=>{
  const rows=[];
  for(const [i,s] of scenes.entries()){
    const {plan}=players.find(p=>p.id==='B').rounds[i];
    const variants=plan.map(({type})=>['去掉'+type,plan.filter(a=>a.type!==type)]);
    const pulse=plan.find(a=>a.type==='pulse');
    variants.push(['翻转延后 0.1 秒',plan.map(a=>a===pulse?{...a,at:a.at+1}:a)]);
    const cases=[];
    for(const [label,candidate] of variants){
      const {result}=await Tour.simulate(s,candidate);
      cases.push({label,plan:candidate,result});
    }
    console.log(i,cases.map(c=>c.label+' '+(c.result.cost??c.result.reasons.join('/'))));
    rows.push(cases);
  }
  const file=__dirname+'/variants.js',out='globalThis.Variants='+JSON.stringify(rows)+';';
  if(process.argv.includes('--write'))fs.writeFileSync(file,out+'\n');
  else assert.equal(fs.readFileSync(file,'utf8').trim(),out);
})();
