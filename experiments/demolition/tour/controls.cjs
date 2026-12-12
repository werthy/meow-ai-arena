// Identical paths across all seven levels. No fitting to seat submissions.
const jaw={type:'jaw',path:[[0,1,17,0,3.06],[14,1,10.76,0,3.06],[20,1,10.76,0,2.27],
  [31,1,13,0,2.27],[45,1,13,5.5,2.27],[70,1,1.96,5.5,2.27],
  [76,1,1.96,5.5,3.06],[100,1,17,5.5,3.06]]};
function push(type,y,t,direction=1){
  return {type,path:[[0,0,y,-12*direction],[t,0,y,2.5*direction],[t+32,0,y,-12*direction]]};
}
const spin=at=>({type:'pulse',at,power:20});
const cross={type:'sweep',path:[[0,0,1.2,-12],[24,0,1.2,5],[46,0,6,12]]};
const blade=push('blade',2,48);
const controls=[
  ['静置',[]],['翻转 20',[spin(10)]],['夹取',[jaw]],['窄板',[blade]],
  ['夹取＋窄板',[jaw,blade]],['先翻转再推',[spin(10),blade]],
  ['推到一半翻转',[spin(44),blade]],['直扫穿场',[cross]],
  ['直扫慢速',[{...cross,path:[cross.path[0],[36,0,1.2,5],[58,0,6,12]]}]],
  ['高位直扫',[{type:'sweep',path:[[0,0,2,-12],[36,0,2,5],[58,0,6,12]]}]]
];
for(const t of [20,48,78])for(const d of [1,-1]){
  controls.push([(d===1?'后推':'前推')+'折返 '+t/10+'s',[push('sweep',1.2,t,d)]]);
}
module.exports=controls;
if(require.main===module){
  const fs=require('node:fs');
  const {scenes}=require('./practice.cjs');
  const hidden=require('./hidden.json');
  require('node:assert/strict').deepEqual(require('./pack.cjs').manifest(hidden),require('./freeze.json'));
  (async()=>{
    const rows=[];
    for(const [i,s] of [...scenes,...hidden].entries()){
      const row=[];
      for(const [name,plan] of controls){
        const {result}=await Tour.simulate(s,plan);
        row.push(result);
      }
      console.log(i,row.map(j=>j.cost??'×').join(' '));
      rows.push(row);
    }
    if(process.argv.includes('--write'))fs.writeFileSync(__dirname+'/controls.json',JSON.stringify(rows)+'\n');
    else require('node:assert/strict').deepEqual(rows,require('./controls.json'));
  })();
}
