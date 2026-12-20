(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('../mill/stage.js'):Bay;
  const labels=['西','北','南'];
  const tilt=Math.cos(20*Math.PI/180);
  function damaged(p,q,at){
    return Math.hypot(p.x-at[0],p.z-at[2])>=0.35||1-2*(q.x*q.x+q.z*q.z)<=tilt;
  }
  function mission({west=11,side=4.2}={}){
    return {id:'precision',goal:{x:16,z:0},build(e){
      const mill=[],top=B.raiseMill(e,16,mill);
      const crates=[[west,1.3,0],[16,1.3,-side],[16,1.3,side]]
        .map((at,i)=>e.item('cargo',at,[1.4,2.6,1.4],{mass:1.8,friction:0.72,style:labels[i]}));
      const lost=[null,null,null];
      let touch=null,standing=3,hold=0,longest=0,down=null;
      const read=()=>({hit:!!touch,standing,hold,lost:lost.map(Boolean)});
      return {
        check(){
          if(e.won!==null)return;
          if(!touch&&mill.some(o=>e.touched(o))){
            touch=e.index;e.event('touch','接触风车');
          }
          // Protection starts at launch. Detached boards and flying debris can spoil a bid.
          crates.forEach((o,i)=>{
            if(!lost[i]&&damaged(o.b.translation(),o.b.rotation(),o.at)){
              lost[i]=e.index;standing--;e.event('damage',labels[i]+'侧货柜受损',{crate:i});
            }
          });
          const p=top.b.translation(),v=top.b.linvel();
          const low=p.y>=0.25&&p.y<=2.1;
          if(touch&&low&&!down){down=e.index;e.event('down','机房落地')}
          const settled=touch&&low&&Math.hypot(p.x-16,p.z)<=6&&Math.hypot(v.x,v.y,v.z)<=2.5;
          hold=settled?hold+1:0;
          if(hold===e.rate&&longest<e.rate)e.event('inspect','定点落稳 1 秒');
          longest=Math.max(longest,hold);
          if(hold===3*e.rate)e.win('定点拆除，保住 '+standing+' 座货柜');
        },
        meter:read,
        result:()=>({touch,standing,damage:lost,down,longestHold:longest})
      };
    }};
  }
  const api={mission,damaged,labels};
  if(node)module.exports=api;
  else Bay.precision=api;
})();
