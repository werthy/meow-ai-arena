// A block has a single physics owner. Only orange (target) parts take the toy skill.
(function(){
  function build(s){
    const target=[],protectedParts=[];
    const push=(dst,kind,x,y,z,w,h,d,extra={})=>dst.push({kind,x,y,z,w,h,d,...extra});
    const height=2.2*s.floors;
    if(s.mode==='bell'){
      const wings=[-1,1].map(dir=>({x:dir*3.92,z:s.z,floors:s.floors,cap:null}));
      target.push(...Tour.layout({wings,bridge:true}));
      // The spherical joint is at the underside of the moving skywalk.
      push(target,'bell',0,height-2,s.z,1.22,1.22,1.22,{shape:'ball',density:2.4,hinge:target.length-1});
    }else{
      const wing={x:s.x,z:s.z,floors:s.floors,cap:s.mode==='marbles'?null:s.cap};
      target.push(...Tour.layout({wings:[wing]}));
      if(s.mode==='marbles'){
        for(const sign of [-1,1]){
          push(target,'rail',s.x+sign*2.88,height+.34,s.z,.24,.68,4.5);
          push(target,'rail',s.x,height+.34,s.z+sign*2.12,5.5,.68,.24);
        }
        for(const dx of [-1.7,0,1.7])for(const dz of [-.83,.83])
          push(target,'marble',s.x+dx,height+.78,s.z+dz,1.56,1.56,1.56,{shape:'ball',density:1.3});
      }
      if(s.mode==='duplex'){
        const keep=Tour.layout({wings:[{x:-s.x,z:s.z,floors:s.keep,cap:null}]});
        for(const p of keep)protectedParts.push({...p,keep:true,label:'保留翼楼',loss:1/keep.length*3,group:'heritage'});
      }
      if(s.mode==='gallery'){
        push(protectedParts,'cat',s.x,.92,s.z,1.45,1.84,1.28,{label:'金猫雕像',loss:.8,group:'heritage',density:1.5});
      }
    }
    for(const sign of [-1,1]){
      const x=sign*11,shop=sign<0?0:1;
      function store(kind,label,loss,dx,y,z,w,h,d,extra={}){
        push(protectedParts,kind,x+dx,y,z,w,h,d,{shop,label:Contract.stores[shop]+label,loss,group:'store'+shop,...extra});
      }
      // Free-standing wall panels, roof, shopfront and separate display pieces.
      for(const dir of [-1,1])store('wall','侧墙',.24,2.61*dir,1.55,0,.34,3.1,4.36);
      store('wall','后墙',.22,0,1.55,-2.36,5.56,3.1,.34);
      for(let i=-2;i<=2;i++)store('window','橱窗',.06,i*1.09,1.55,2.39,1.08,3.1,.36);
      store('awning','雨棚',.12,0,3.27,.42,5.64,.34,6.02);
      store('sign','招牌',.12,0,3.83,2.85,4.72,.78,.49);
      if(shop){
        store('cake','蛋糕底座',.16,0,4,0,3.92,1.12,3.92,{shape:'cylinder',density:.45});
        store('icing','蛋糕顶层',.15,0,5.02,0,2.85,.92,2.85,{shape:'cylinder',density:.45});
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          store('berry','草莓',.025,.95*Math.cos(a),5.8,.95*Math.sin(a),.64,.64,.64,{shape:'ball',density:.55});
        }
      }else{
        for(let i=-1;i<=1;i++)store('crate','货箱',.06,i*1.36,4.04,0,1.18,1.2,1.2);
        store('carton','牛奶盒',.1,0,5.64,0,1.32,2,1.32);
      }
    }
    return [...target,...protectedParts];
  }
  globalThis.Fairground={build};
})();
