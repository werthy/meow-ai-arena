(function(){
  'use strict';
  const node=typeof module!=='undefined';
  const timber=node?require('../timber/cargo.js'):Bay.timber;
  // The quay is 6 m wide. Test the whole horizontal projection, not just the centre.
  function inside(p,q,end){
    const span=n=>Math.abs(n)+0.3*Math.sqrt(Math.max(0,1-n*n));
    const a=span(2*(q.x*q.z+q.w*q.y)),b=span(1-2*(q.x*q.x+q.y*q.y));
    return p.x-a>=78.95&&p.x+a<=end+0.05&&Math.abs(p.z)+b<=2.85&&p.y>=0.25&&p.y<=1.25;
  }
  function front(o){
    const {x,y,z,w}=o.b.rotation(),[a,b,c]=o.size;
    const u=1-2*(y*y+z*z),v=2*(x*y-w*z),s=2*(x*z+w*y);
    // Local wheel axis is z. Use the full box for wedges, as in the assembly gauge.
    return o.b.translation().x+0.5*(o.kind==='wheel'?a*Math.hypot(u,v)+c*Math.abs(s):
      a*Math.abs(u)+b*Math.abs(v)+c*Math.abs(s));
  }
  const norm=v=>Math.hypot(v.x,v.y,v.z);
  function mission(logs,{end=92,mass=0.38}={}){
    return {id:'unload',goal:{x:84,z:0},build(e,{spawn,startY,c,s}){
      const own=e.all.filter(o=>o.own);
      const cargo=logs.map(([x,y,z])=>{
        const o=e.item('log',[spawn.x+c*x-s*z,startY+y,spawn.z+s*x+c*z],[0.6,0.6,2],
          {mass,friction:0.65});
        const a=Math.atan2(s,c)/2;
        o.b.setRotation({x:0,y:-Math.sin(a),z:0,w:Math.cos(a)},true);
        return o.b;
      });
      const rail=(at,size)=>e.item('rail',at,size,{fixed:true,friction:0.65});
      rail([78.9,0.23,0],[0.2,0.4,6]);
      rail([end+0.1,0.53,0],[0.2,1,6]);
      for(const z of [-2.9,2.9])rail([(79+end)/2,0.53,z],[end-79,1,0.2]);
      const counter=timber.delivery(e.rate),hold=[0,0,0];
      let crossed=null,returned=0,bestReturn=0,mask=0,home=false,finish;
      const positions=()=>cargo.map(b=>{
        const p=b.translation();return [p.x,p.y,p.z].map(v=>+v.toFixed(2));
      });
      const read=()=>({...counter.read(),crossed,mask,home,returned});
      return {
        check(){
          if(e.won!==null)return;
          const b=e.main.b,p=b.translation(),q=b.rotation();
          if(!crossed&&p.x>=76){
            crossed=e.index;e.event('cross','主梁驶入栈桥');
          }
          mask=0;
          const ok=cargo.map((log,i)=>{
            const near=inside(log.translation(),log.rotation(),end);
            if(near)mask|=1<<i;
            const slow=near&&norm(log.linvel())<=0.75&&norm(log.angvel())<=1.5;
            hold[i]=slow?hold[i]+1:0;
            return slow;
          });
          if(counter.update(e.index,ok)){
            const count=counter.read().delivered;
            e.event('deliver',count+' 根同时停稳',{count});
          }
          home=!!crossed&&p.x>=61&&p.x<=75&&Math.abs(p.z)<=3&&p.y>=0&&p.y<=5&&
            1-2*(q.x*q.x+q.z*q.z)>=0.5&&norm(b.linvel())<=1&&
            e.connected.size===e.parts.size&&own.every(o=>front(o)<=77);
          returned=home&&ok.every(Boolean)?returned+1:0;
          if(returned===1&&bestReturn===0)e.event('home','整车退出，开始交接');
          bestReturn=Math.max(bestReturn,returned);
          if(returned===e.rate){
            finish=positions();
            e.win('三木留港，整车退回');
          }
        },
        meter:read,
        result:()=>({...read(),bestReturn,hold,logs:finish??positions()})
      };
    }};
  }
  const api={mission,inside,front};
  if(node)module.exports=api;
  else Bay.unload=api;
})();
