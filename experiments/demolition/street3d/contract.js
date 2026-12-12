// Experiment 003/004. All amounts are fictitious whole-number game coins.
(function(){
  const limit=4, edge=8;
  const stores=['便利店','蛋糕店'];
  const parts=['主体','遮阳棚','屋顶招牌','门口花箱'];
  const fees=[3000,260,450,90];
  // Local collision proxies shared with the damage overlay.
  function fixtures(i){
    const x=Town.shops[i][0];
    return [
      [x,1.8,0,5.6,3.6,5.2],
      [x,2.4,3,5.52,.36,.8],
      [x,4.24,0,i?2.8:2.1,1.28,i?2.8:1.55],
      [Math.sign(x)*7.65,.48,3.38,.65,.96,1.42]
    ];
  }
  function schedule(tokens) {
    if(!Array.isArray(tokens)||tokens.length>4)throw Error('需要 0 至 4 个操作');
    let time=0,main=false;
    const used=new Set();
    const actions=tokens.map((token,i)=>{
      if(typeof token!=='string'||used.has(token))throw Error('无效或重复操作');
      used.add(token);
      let price,seconds,type,value;
      if(['clawL','clawR'].includes(token)&&i===0){
        price=85;seconds=10;type='claw';value=token==='clawL'?-1:1;
      } else if(!main && /^(pulse|press|glide):-?(0|[1-9][0-9]?)$/.test(token)){
        type=token.split(':')[0];value=Number(token.split(':')[1]);
        if(token!==type+':'+value)throw Error('参数格式错误');
        if(type==='pulse'){
          if(value<15||value>70)throw Error('脉冲档位 15 至 70');
          price=110+3*value;seconds=6;
        }else{
          if(Math.abs(value)>20)throw Error('推板横移 -20 至 20');
          price=type==='glide'?120:90;seconds=type==='glide'?11:6;
        }
        main=true;
      }else if(main&&['front','back'].includes(token)){
        price=45;seconds=6;type='sweep';value=token==='front'?1:-1;
      }else throw Error('操作顺序或名称无效 '+token);
      const start=time;time+=seconds;
      return {token,type,value,price,start,end:time};
    });
    return {actions,seconds:Math.max(9,time+3)};
  }
  // Exact extrema of an oriented box. Include the overhanging cap separately.
  function measure(pieces,frame) {
    let height=0,excess=0;
    const outside=[],above=[];
    pieces.forEach(({kind,w,h,d},id)=>{
      const [x,y,z,a,b,c,q]=frame[id];
      const xx=1-2*(b*b+c*c),xy=2*(a*b-c*q),xz=2*(a*c+b*q);
      const yx=2*(a*b+c*q),yy=1-2*(a*a+c*c),yz=2*(b*c-a*q);
      const zx=2*(a*c-b*q),zy=2*(b*c+a*q),zz=1-2*(a*a+b*b);
      let top=0,reach=0;
      function box(W,H,D,dy=0) {
        top=Math.max(top,y+dy*yy+(Math.abs(yx)*W+Math.abs(yy)*H+Math.abs(yz)*D)/2);
        reach=Math.max(reach,Math.abs(x+dy*xy)+(Math.abs(xx)*W+Math.abs(xy)*H+Math.abs(xz)*D)/2,
          Math.abs(z+dy*zy)+(Math.abs(zx)*W+Math.abs(zy)*H+Math.abs(zz)*D)/2);
      }
      box(w,h,d);
      if(kind==='loft')box(4.2,.26,3,.98);
      if(top>limit)above.push(id);
      if(reach>edge){outside.push(id);excess+=reach-edge}
      height=Math.max(height,top);
    });
    return {height,outside,above,excess};
  }
  function judge(run) {
    const {height,outside,above,excess}=measure(run.pieces,run.frames.at(-1));
    const damage=run.contacts.filter(c=>c.shop>=0).map(c=>({
      ...c,name:stores[c.shop]+parts[c.part],fee:fees[c.part]
    }));
    const tools=run.actions.reduce((n,a)=>n+a.price,0);
    const repair=damage.reduce((n,c)=>n+c.fee,0);
    const cleanup=80*outside.length+Math.ceil(20*excess);
    const remediation=Math.ceil(Math.max(0,height-limit)*400)+above.length*20;
    const reasons=[];
    if(!run.settled)reasons.push('未停稳');
    if(above.length)reasons.push('超高');
    if(damage.some(c=>c.part===0))reasons.push('碰到邻店主体');
    const strict=!reasons.length&&!outside.length&&!damage.length?tools:null;
    const mixed=reasons.length?null:tools+repair+cleanup;
    const economic=run.settled?tools+repair+cleanup+remediation:null;
    return {height,outside,above,excess,settled:run.settled,damage,tools,repair,cleanup,
      remediation,reasons,strict,mixed,economic};
  }
  globalThis.Contract={schedule,judge,measure,fixtures,stores,parts,fees,limit,edge};
})();
