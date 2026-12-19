(function(){
  'use strict';
  const node=typeof module!=='undefined';
  const C=node?require('../songwan/contest.js'):Bay.contest;
  const B=node?require('../../challenges/mill/submission.js'):Bay;
  const timber=node?require('../../challenges/timber/cargo.js'):Bay.timber;
  const bell=node?require('../../challenges/bell/target.js'):Bay.bell;
  function build(round,first){
    return round.map(g=>{
      const prior=first.find(v=>v.seat===g.seat&&v.task===g.task);
      let old;
      for(const a of prior.attempts)if(a.entry&&
          (!old||C.compare(a.score,old.score)<0||!a.score.points&&!old.score.points))old=a;
      const drawings=g.attempts.filter(a=>a.entry).map(a=>({...a,key:String(a.number),label:'第 '+a.number+' 趟'}));
      const picks=drawings.slice();
      for(const a of g.extra||[])if(a.entry)picks.push({...a,key:'x'+a.number,label:'加时 '+a.number+' 趟'});
      const passed=a=>a.score.points===(g.task==='timber'?3:1);
      const selected=drawings.find(passed)||drawings.at(-1);
      // These are unscored replays of the *same* drawings, never new attempts.
      for(const a of picks.filter(passed))for(const offset of (a.sweep?[-.5,.5,-1,1,-1.5,1.5,-2,2]:[-2,2])){
        const delta=(offset>0?'+':'')+offset;
        const expected=Math.abs(offset)===2?a.offsets?.[offset===2?'plus':'minus']:a.sweep[offset];
        picks.push({entry:a.entry,offset,expected,key:a.key+delta,label:(a.key.startsWith('x')?'加时':'首胜')+' '+delta+'°'});
      }
      if(old)picks.push({...old,key:'old',label:'上轮 '+old.batch+'.'+old.slot});
      return {...g,drawings,picks,selected};
    });
  }
  async function replay(task,a){
    const raw=JSON.stringify(a.entry);
    if(!a.offset){
      const r=await C.run(task,raw);
      const s=C.score(task,r.result);
      if(s.step!==a.score.step||s.points!==a.score.points)throw Error('本机复算分数与记录不符');
      return r;
    }
    // Keep the public parser's fixed heading check intact. Perturb only
    // after validation, exactly as in the independent Node.js review.
    if(![.5,1,1.5,2].includes(Math.abs(a.offset)))throw Error('未登记的起步角');
    const entry=C.parse(task,raw);
    entry.heading+=a.offset;
    const mission=task==='timber'?timber.mission(entry.logs):task==='bell'?bell:undefined;
    const r=await B.attempt(entry,{mission});
    const s=C.score(task,r.result);
    if(a.expected&&(s.step!==a.expected.step||s.points!==a.expected.points))
      throw Error('偏转测试复算与记录不符');
    return {...r,entry,task};
  }
  // Compare validated values, rather than the order of JSON object keys.
  // Slot numbers below match the zero-based indices in the controller DSL.
  function changes(a,b){
    const fields=[];
    const names={parts:'梁板',axles:'轮轴',links:'接头',fans:'风机',route:'路点',logs:'原木',
      at:'位置',size:'尺寸',material:'材质',speed:'转速',limits:'限位',radius:'半径',power:'功率',
      angle:'角度',p:'支点',q:'终点',on:'安装梁',kind:'类型'};
    const add=(label,x,y)=>{
      const val=v=>v===undefined?'—':typeof v==='string'?v:JSON.stringify(v);
      if(JSON.stringify(x)!==JSON.stringify(y))fields.push([label,val(x),val(y)]);
    };
    add('起步角度',a.heading,b.heading);
    for(const key of new Set([...Object.keys(a.design),...Object.keys(b.design),'logs','route'])){
      if(key==='name')continue;
      const left=a.design[key]??a[key]??[],right=b.design[key]??b[key]??[];
      if(!Array.isArray(left)||!Array.isArray(right)){add(key,left,right);continue}
      for(let i=0;i<Math.max(left.length,right.length);i++){
        const x=left[i],y=right[i],label=(names[key]||key)+' '+i;
        if(!x||!y||Array.isArray(x)||x.id!==y.id||x.kind!==y.kind){
          add(label,x,y);continue;
        }
        for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
          add(label+' · '+(names[k]||k),x[k],y[k]);
        }
      }
    }
    const lines=[];
    if(a.script!==b.script){
      const x=a.script.split(/\r?\n/),y=b.script.split(/\r?\n/);
      // Longest common subsequence keeps unchanged program lines in place.
      if(x.length*y.length<=80000){
        const l=Array.from({length:x.length+1},()=>new Uint32Array(y.length+1));
        for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)
          l[i][j]=x[i]===y[j]?1+l[i+1][j+1]:Math.max(l[i+1][j],l[i][j+1]);
        let i=0,j=0;
        while(i<x.length||j<y.length){
          if(i<x.length&&x[i]===y[j]){lines.push([' ',x[i++]]);j++}
          else if(i<x.length&&(j===y.length||l[i+1][j]>=l[i][j+1]))lines.push(['-',x[i++]]);
          else lines.push(['+',y[j++]]);
        }
      }else{
        for(const s of x)lines.push(['-',s]);
        for(const s of y)lines.push(['+',s]);
      }
    }
    return {fields,lines};
  }
  const api={build,replay,changes};
  if(node)module.exports=api;
  else Bay.workshop=api;
})();
