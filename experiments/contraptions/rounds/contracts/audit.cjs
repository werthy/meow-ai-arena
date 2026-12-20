'use strict';
// Counterfactual quotes on already submitted hardware, without rerunning or re-ranking either event.
const {quote,money}=require('../../core/prices.js');
const R1=require('../songwan/ledger.cjs');
const R2=require('../workshop/ledger.cjs');

function collect(){
  const rows=[];
  for(const [round,book] of [[1,R1.read()],[2,R2.read()]]){
    for(const {task,seat,attempts} of book)for(const a of attempts){
      if(!a.score)continue;
      const d=a.entry.design;
      const {cents,lines}=quote(d);
      const fans=d.fans?.length||0;
      rows.push({round,task,seat,draft:round===1?a.batch+'.'+a.slot:String(a.number),
        won:a.score.points===(task==='timber'?3:1),step:a.score.step,cents,
        boards:d.parts.length,fans,full:fans===6&&d.fans.every(f=>f.power===32),wheels:d.axles.length,
        items:lines.map(l=>[l.key,l.quantity])});
    }
  }
  return rows;
}
function summarize(rows,limit){
  const allowed=rows.filter(r=>r.cents<=limit);
  const wins=allowed.filter(r=>r.won);
  return {drawings:allowed.length,wins:wins.length,
    groups:new Set(wins.map(r=>[r.round,r.task,r.seat].join('/'))).size,
    fanless:wins.filter(r=>!r.fans).length,full:wins.filter(r=>r.full).length};
}
if(require.main===module){
  const data=collect();
  if(process.argv.includes('--json'))console.log(JSON.stringify(data,null,2));
  else{
    const limits=[50,75,100,125,150,Infinity];
    for(const round of [1,2]){
      const rows=data.filter(r=>r.round===round);
      console.log('Round',round);
      console.table(limits.map(limit=>({limit,...summarize(rows,limit*100)})));
    }
    console.table(data.filter(r=>r.round===2&&r.won).map(({seat,task,boards,fans,wheels,cents})=>
      ({seat,task,boards,fans,wheels,price:money(cents)})));
  }
}
// Only the amounts needed to reprice previously successful machines. No driving programs.
const inventory=()=>collect().filter(r=>r.won).map(({round,task,seat,cents,items})=>({round,task,seat,cents,items}));
module.exports={collect,summarize,inventory};
