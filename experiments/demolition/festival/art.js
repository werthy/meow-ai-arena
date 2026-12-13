// Decorative details are children of their physical panel, fruit or display.
globalThis.FairArt={
  draw({p,part,plaque,parent,cube,tube,sphere,leaf}){
    const {kind,w,h,d,shop}=p;
    const cream=0xfff3dc,navy=0x213d51,red=0xdc454b,teal=0x047f78,
      trim=shop?red:teal,gold=0xffb427,pink=0xff949b,blue=0x4c84a0;
    const solid=(color,geo=cube)=>part(0,0,0,w,h,d,color,geo);
    switch(kind){
      case 'wall':
        solid(cream);
        for(const y of [-1.32,1.2])part(0,y,0,w+.04,.3,d+.04,trim);
        if(w<1)for(let i=-1;i<=1;i++){
          part(0,0,i*1.18,w+.07,1.74,.96,navy);
          part(0,.04,i*1.18,w+.09,1.5,.76,blue);
          part(0,.5,i*1.18,w+.10,.47,.76,0x82c6d7);
        }
        break;
      case 'window':
        solid(cream);
        part(0,-.1,.18,.98,2.35,.05,navy);
        part(0,-.05,.21,.84,2.14,.05,blue);
        part(0,.52,.25,.78,.72,.04,0x9ad3df);
        part(0,-.8,.24,.9,.4,.08,shop?pink:gold);
        part(0,1.31,.2,1.08,.44,.13,trim);
        break;
      case 'awning':
        solid(trim);
        for(let i=0;i<12;i++){
          const x=(i-5.5)*.47,color=i%2?trim:cream;
          part(x,.04,2.56,.47,.31,1,color);
          part(x,-.19,3,.47,.36,.16,color);
        }
        break;
      case 'sign':
        solid(trim);
        plaque(parent,shop?'CAKE   蛋糕店':'MART   便利店',0,0,.25,4.55,.76,shop?'#db3d4a':'#007f78','#fff6d6');
        break;
      case 'cake':case 'icing':
        solid(kind==='cake'?pink:0xffc07f,tube);
        part(0,.02,0,w+.02,.15,w+.02,red,tube);
        part(0,h/2-.13,0,w+.06,.26,w+.06,cream,tube);
        for(let j=0;j<16;j++){
          const a=Math.PI*j/8;
          part(Math.sin(a)*w*.48,h/2-.26,Math.cos(a)*w*.48,.32,.32,.32,cream,sphere);
        }
        break;
      case 'berry':
        solid(red,sphere);
        for(let i=0;i<3;i++)part((i-1)*.095,.29,0,.18,.17,.29,0x379050,leaf,.6-i*.6);
        for(let i=0;i<5;i++)part(.29*Math.cos(i*1.257),-.06,.29*Math.sin(i*1.257),.06,.1,.06,cream,leaf);
        break;
      case 'carton':
        solid(cream);part(0,-.58,0,1.34,.74,1.34,teal);
        part(0,.83,0,1.34,.36,1.34,teal);
        plaque(parent,'MILK',0,.2,.68,1.27,.52,'#fbf7e5','#027876');break;
      case 'crate':
        solid(gold);
        for(const y of [-.4,.4])part(0,y,0,1.22,.18,1.22,0xbb6726);
        part(0,0,.6,.64,.19,.04,navy);break;
      case 'rail':solid(red);break;
      case 'marble':
        solid([0xfb6846,0x00bcb3,0xffc42c,0x9350bf,0xf94874,0x3282df][Math.round((p.x+5)*3+(p.z+5)*2)%6],sphere);
        part(0,0,0,w+.06,.19,d+.06,cream,tube);break;
      case 'bell':
        solid(gold,sphere);part(0,1.18,0,.105,1.68,.105,navy,tube);
        part(0,-.24,0,1.17,.13,1.17,0xd67821,tube);
        part(0,-.56,0,.23,.23,.23,navy,sphere);break;
      case 'cat':
        part(0,-.8,0,1.45,.24,1.28,teal);
        part(0,-.31,0,1.05,1,1,gold,sphere);
        part(0,.28,0,1.29,1.03,1.11,gold,sphere);
        for(const i of [-1,1]){
          part(i*.43,.65,0,.39,.51,.39,gold,leaf,-i*.45);
          part(i*.24,.33,.505,.09,.16,.07,navy,sphere);
          for(let j=0;j<2;j++)part(i*.38,.17-j*.08,.44,.27,.025,.06,navy);
        }
        part(0,.16,.55,.12,.075,.06,red);
        part(0,-.13,0,1.12,.13,1.06,red,tube);
        part(.51,-.19,.48,.33,.8,.35,gold,sphere,-.22);break;
      default:return false;
    }
    return true;
  }
};
