// A bounded local experiment. Each square is a fresh world, never estimated
// from its neighbours. Only the requested cells need to store a replay.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./range.js'):Workshop,R=I.range;
  const metrics={
    x:['星标终点 X','格'],y:['星标终点 Y','格'],z:['星标终点 Z','格'],high:['星标最高点','格'],
    far:['星标最远 X','格'],lean:['星标最大倾角','°'],wet:['星标最大浸水','%'],
    boxX:['货箱终点 X','格'],boxY:['货箱终点 Y','格'],boxZ:['货箱终点 Z','格'],
    hit:['机器碰障碍','秒'],touch:['货箱碰机器','秒'],depart:['货箱首次脱离','秒'],
    snap:['首次超载断裂','秒'],count:['超载断裂数','处']
  };
  function read(r) {
    const {result:v,rate}=r,{star:a,cargo:b,barrier,touch,departed}=v.range;
    const seconds=n=>n===null?null:n/rate;
    const broken=r.events.filter(e=>e.type==='break');
    return {x:a.x,y:a.y,z:a.z,high:v.high,far:v.far,lean:v.lean,wet:v.wet*100,
      boxX:b?.x??null,boxY:b?.y??null,boxZ:b?.z??null,hit:seconds(barrier),
      touch:seconds(touch),depart:seconds(departed),snap:broken.length?seconds(broken[0].step):null,count:broken.length};
  }
  const strides=[1,2,5,10,20];
  const examples={
    timber:{x:'step',y:'speed',key:'lean'},
    tray:{x:'drop',y:'mass',key:'boxY'},
    raft:{x:'mass',y:'z',key:'boxY'},
    wind:{x:'wind',y:'rise',key:'x'}
  };
  function span(spec,key,count,by) {
    if (!R.usable(spec).includes(key)) throw Error('当前场地不能调整这个变量');
    if (!strides.includes(by)) throw Error('请按可用的档位间隔试跑');
    const [,lo,hi,delta]=R.params[key],steps=Math.round((hi-lo)/delta);
    if ((count-1)*by>steps) throw Error(R.params[key][0]+'范围不足，请减小档位间隔');
    const focus=Math.round((spec[key]-lo)/delta);
    // Slide the window at a boundary while retaining the original setting
    // even when its tick is off the coarser grid.
    const before=Math.floor(focus/by),after=Math.floor((steps-focus)/by);
    if (before+after+1<count) throw Error(R.params[key][0]+'范围不足，请减小档位间隔');
    const offset=Math.min(before,Math.max((count-1)/2,count-1-after));
    const values=Array.from({length:count},(_,i)=>+(lo+delta*(focus+(i-offset)*by)).toFixed(4));
    return {key,values,by,offset};
  }
  function plan(lane,{x,y='',nx=5,ny=5,dx=1,dy=1}) {
    const {spec,d}=R.lane(lane);
    if (![3,5,7,9].includes(nx)||![3,5,7,9].includes(ny)) throw Error('每条轴可取 3、5、7 或 9 档');
    if (x===y) throw Error('两条轴要选择不同变量');
    const horiz=span(spec,x,nx,dx);
    const vert=y?span(spec,y,ny,dy):{key:'',values:[null],by:0,offset:0};
    const cells=[];
    for (const [j,v] of vert.values.entries()) for (const [i,u] of horiz.values.entries()) {
      const s=R.normalize({...spec,[x]:u,...y&&{[y]:v}});
      cells.push({index:cells.length,i,j,spec:s,current:i===horiz.offset&&j===vert.offset});
    }
    return {d,horiz,vert,cells};
  }
  function chosen(matrix,index) {
    if (!Number.isInteger(index)||!matrix.cells[index]?.reading) throw Error('请先试跑这一格');
    const c=matrix.cells[index];
    return R.lane({d:matrix.d,spec:c.spec});
  }
  async function sweep(lane,axes,{progress,cancel}={}) {
    const p=plan(lane,axes);
    const n=p.cells.length;
    for (const c of p.cells) {
      if (cancel?.()) return null;
      const result=await R.experiment(p.d,c.spec,false);
      if (cancel?.()) return null;
      c.reading=read(result);
      if (progress) await progress(structuredClone(c),n);
    }
    return cancel?.()?null:p;
  }
  I.matrix={metrics,strides,plan,sweep,chosen,read,examples};
  if (typeof module!=='undefined') module.exports=I;
})();
