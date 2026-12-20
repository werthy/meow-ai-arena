'use strict';
// Public calibration only. No import of the sealing module or contest inputs.
const assert=require('node:assert/strict');
const S=require('./lab.js'),truck=require('./calibration.js');
const records=require('./bench.json');
const rigs={low:()=>truck(),high:()=>truck(true),aim:truck.aim};
const seeds=n=>Array.from({length:24},(_,i)=>({name:String(n+i),changes:S.sample(n+i)}));
function groups(){
  return {
    practice:S.samples(),
    mass:Array.from({length:12},(_,i)=>{
      const mass=(32+2*i)/100;
      return {name:mass.toFixed(2),changes:{mass}};
    }),
    combined:seeds(100),
    validation:seeds(200)
  };
}
function rows(group,rig){
  const entry=rigs[rig](),{bill}=S.parse(entry),cases=groups()[group];
  const data=records[group][rig];
  assert.equal(data.length,cases.length);
  return cases.map(({name,changes},i)=>{
    const [points,step,carry]=data[i];
    return {name,changes:S.conditions(changes),score:{points,step,cents:bill.cents},carry};
  });
}
async function main(args){
  const check=args.includes('--verify'),names=args.filter(a=>a!=='--verify');
  for(const group of names.length?names:Object.keys(groups())){
    if(!Object.hasOwn(groups(),group))throw Error('请选择 practice、mass、combined 或 validation');
    const summary=[];
    for(const rig of Object.keys(records[group])){
      const expected=rows(group,rig);
      if(check){
        const entry=rigs[rig]();
        for(const {name,changes,score,carry} of expected){
          const result=await S.run(entry,changes);
          const id=[group,rig,name].join('/');
          assert.deepEqual(result.score,score,id);
          assert.equal(result.result.carry,carry,id);
        }
      }
      const {cents,runs,wins,worst,total}=S.aggregate(expected.map(row=>row.score));
      summary.push({group,rig,cents,runs,wins,worst,total,points:expected.map(r=>r.score.points).join('')});
    }
    console.table(summary);
    if(check)console.log(group+' 全部物理步、进度和分数一致');
  }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={rows,groups};
