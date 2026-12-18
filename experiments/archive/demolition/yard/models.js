// Miniature city scenery and mechanical props. One parent per physics body.
(function(){
  const ink=0x213a4e,cream=0xffedc4,white=0xfff9e7,coral=0xeb6345,teal=0x077b79,
    blue=0x406685,yellow=0xffb528,green=0x2d9b67;
  function drawLot(a,trial){
    const {box,cube,tube,leaf,sign,backdrop}=a,{level}=trial;
    const port=level===2;
    const land=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c);
    function tree(x,z,s){
      box(x,.65,z,.3,1.3,.3,0x9d7153,tube);
      box(x,1+s*.4,z,s*.92,s,s*.91,0x31785d,leaf);
      box(x+.22,1.35+s*.46,z,s*.7,s*.8,s*.75,0x83b75e,leaf);
    }
    function road(x,z,w,d){
      land(x,-.05,z,w,.09,d,0x526578);
      for(let i=-34;i<34;i+=3){
        if(w>d)land(i,.01,z,1.44,.02,.1,cream);
        else land(x,.01,i,.1,.02,1.44,cream);
      }
    }
    land(0,-1.58,port?-55:0,190,3,port?110:190,0x95ba8f);
    land(0,-.08,port?-7:0,32,.14,port?14:25,0xe2d5bd);
    for(let x=-15;x<=15;x+=2)for(let z=port?-13:-11;z<= (port?-1:11);z+=2)
      box(x,-.05,z,1.97,.09,1.97,Math.abs(x+z*2)%5?0xd2c8b2:0xd9cdb6);
    road(0,port?-16:-15,88,5);
    if(!port)road(0,15,88,5);
    for(const s of [-1,1]){
      for(let j=0;j<7;j++)box(13*s,.02,-16+j*.58,2.3,.015,.3,white);
      for(let j=0;j<6;j++)tree(s*(15.7+j%2),-12+j*2,2.6+j%3*.27);
      for(let j=0;j<6;j++)tree(s*(3.5+j*3),-19.5,2.8+j%2*.33);
      for(let j=0;j<5;j++){
        box(s*(9.6+j*1.17),.4,port?-1.4:5,1.11,.9,1.25,0x418568,leaf);
      }
    }
    // Distant blocks fade into the sky. Omit the near bank in orbit view.
    for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++){
      if(Math.abs(j)<3&&Math.abs(i)<3)continue;
      if(port&&j>=0)continue;
      const x=i*7.8,z=j*8.6,h=5+Math.abs(31*i+17*j)%11;
      backdrop({x,z});
      const col=[0x98b6c7,0xc59280,0xddcfb8,0x799ba9][Math.abs(i*3+j)%4];
      box(x,h*.5,z,6.7,h,7,col);
      box(x,h+.14,z,7,.26,7.3,0xe0d9bd);
      box(x-1,h+.72,z-1,2.1,1.2,2.1,0x9da5aa);
      for(let r=1.3;r<h-.65;r+=2.1){
        box(x,r,z-Math.sign(j)*3.51,5.9,1,.04,0x507189);
        box(x-Math.sign(i)*3.36,r,z,.04,1,5.8,0x507189);
      }
    }
    backdrop(null);
    if(port){
      // Stone quay, coloured bollards, floating lane marks and the finish stripe.
      box(0,-3.24,-.5,140,6.3,1,0x7b8994);
      for(let i=-18;i<=18;i++){
        box(i*2,-1.5,-.16,1.95,2.91,.34,0xa1adaf);
        box(i*2,0,-.22,1.99,.1,.42,i%2?ink:yellow);
        if(Math.abs(i)>3){
          box(i*2,.26,-.56,.43,.52,.43,ink,tube);
          box(i*2,.54,-.56,.56,.12,.56,yellow,tube);
        }
      }
      // Light ripples give the moving hull a visible water reference.
      box(0,-3.14,60,210,.2,120,0x3daab4);
      for(let i=0;i<300;i++){
        const x=34*Math.sin(i*1.781),z=1+(i*1.6717)%34;
        box(x,-3.026,z,.38+i%7*.26,.02,.078,i%2?0x83d9d0:0x5ac6c7);
      }
      for(let j=0;j<20;j++)for(let k=0;k<2;k++)
        box(Yard.hull.finish+k*.52-.26,-2.994,.68+j*.53,.52,.026,.53,(j+k)%2?cream:ink);
      for(const z of [.21,11.2]){
        box(10,-2.94,z,.76,.64,.76,coral,tube);
        box(10,-1.52,z,.099,3,.099,ink,tube);
        sign('FINISH',10,-.32,z,2.3,.72,'#173447','#fff2c4');
      }
      for(let i=-8;i<10;i++)box(i*3,-2.86,12.6,.65,.45,.65,i%2?white:coral,tube);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const x=s*(10+j*2.1),z=-11;
          box(x,.98,z,2,1.96,4.3,j===1?teal:coral);
          for(let k=-3;k<=3;k++)box(x+k*.27,1,z+2.17,.08,1.76,.08,ink);
        }
      }
    }else if(level===0){
      for(const [a,b,c,d] of Yard.zones){
        box((a+b)/2,.012,(c+d)/2,b-a,.024,d-c,green);
      }
      const verts=[[-6,0],[6,0],[6,5],[11,5],[11,10],[-6,10]];
      verts.forEach(([x,z],i)=>{
        const [u,v]=verts[(i+1)%verts.length],w=Math.abs(x-u),d=Math.abs(z-v);
        box((x+u)/2,.042,(z+v)/2,w||.13,.035,d||.13,cream);
        box(x,Yard.yellow/2,z,.08,Yard.yellow,.08,ink);
        box(x,Yard.yellow,z,.21,.21,.21,yellow);
        for(let k=.4;k<w+d;k+=.9)box(x+Math.sign(u-x)*k,Yard.yellow,z+Math.sign(v-z)*k,w?.5:.048,.057,d?.5:.048,yellow);
      });
      for(let j=0;j<5;j++)for(const s of [-1,1])box(s*3,.043,1+j*2,1.8,.022,.093,0x74c394);
      for(const x of [-4,0,4])box(x,.045,5,.11,.02,9.3,0x7ccd93);
    }else{
      const [w,,d]=Yard.building;
      box(0,.011,0,w,.022,d,0x34aa93);
      for(const s of [-1,1])for(const k of [-1,1]){
        const x=s*(w/2+.15),z=k*(d/2+.15);
        box(x,.036,z,.47,.074,1.68,yellow);
        box(x,.036,z,1.68,.073,.47,yellow);
        box(x,.17,z,.35,.34,.35,teal,tube);
      }
      // Crane mast behind the site, away from the test footprint.
      for(const s of [-1,1]){
        box(-8+s*.56,12,-10,.24,24,.24,yellow);
        box(-8+s*.56,12,-9,.24,24,.24,yellow);
      }
      for(let j=0;j<15;j++)box(-8,.8+1.54*j,-9,.15,1.89,.15,yellow,cube,j%2?.62:-.62);
      box(-8,22,-9.45,2.2,2,2.1,ink);
      box(-8,22,-8.34,1.9,1.55,.18,blue);
      box(-4,23.7,-9.5,12,.8,1.3,yellow);
      box(0,23.7,-4.2,1.2,.8,12,yellow);
    }
  }
  function drawPart(a,p){
    const {box,sign}=a;
    if(FairArt.draw({...a,part:box,plaque:(_,s,x,y,z,w,h,bg,fg)=>sign(s,x,y,z,w,h,bg,fg),parent:null,p}))return;
    if(p.kind==='deck'){
      box(0,0,0,p.w,p.h,p.d,cream);
      box(0,-.055,0,p.w+.03,.065,p.d+.035,0xb4a187);
    }else if(p.kind==='loft'){
      box(0,0,0,3,1.7,2.6,coral);
      box(0,.98,0,4.2,.26,3,white);box(0,1.14,0,3.9,.14,2.8,teal);
      sign('MEOW',0,0,1.32,2.8,1.16,'#e65531','#fffbea');
      for(const s of [-1,1])for(let j=-1;j<=1;j++)box(s*1.51,.05,j*.72,.06,.99,.5,blue);
    }else{
      const front=p.kind==='bay',w=front?p.w:p.d;
      const face=(x,y,z,b,h,d,c)=>front?box(x,y,z*p.face,b,h,d,c):box(z*p.face,y,x,d,h,b,c);
      face(0,0,0,w,2,.19,p.f%2?coral:cream);
      face(0,.07,.099,w-.35,1.47,.04,ink);
      face(0,.09,.122,w-.49,1.3,.035,blue);
      face(-.24,.26,.151,.31,.89,.018,0x86bdcc);
      face(.12,.12,.162,.052,1.36,.06,cream);
      face(0,-.73,.15,w-.23,.14,.27,white);
      if(front&&p.f%2===1){
        face(0,-.83,.22,w,.14,.53,cream);face(0,-.55,.44,w-.08,.45,.1,teal);
        face(0,-.31,.44,w,.06,.1,ink);
      }
    }
  }
  function house({box,sign}){
    box(0,0,0,6.6,5.6,5.1,0xeeffea);
    for(let j=-2;j<=2;j++)for(let k=0;k<2;k++){
      box(j*1.21,-1.55+2.25*k,2.57,1.06,1.82,.07,teal);
      box(j*1.21,-1.55+2.25*k,2.62,.87,1.55,.055,0x418799);
    }
    for(const s of [-1,1]){
      box(3.3*s,-.4,0,.11,4.73,4.54,teal);
      for(let j=-1;j<=1;j++)box(3.37*s,-.5,1.47*j,.045,4.23,1.19,0x599faf);
    }
    box(0,2.65,0,6.82,.36,5.28,teal);
    box(0,2.1,2.62,6.57,.9,.17,teal);
    sign('NEW    •    新馆',0,2.1,2.736,4.1,.92,'#007b79','#fffde5');
    box(0,-2.67,0,6.66,.28,5.16,yellow);
    for(const s of [-1,1])for(const k of [-1,1])box(s*2.8,14,k*2,.057,22.7,.057,ink);
  }
  function ship({box,sign,tube}){
    box(0,-.5,0,12.96,1.14,9.58,ink);
    box(0,.12,0,12.94,.22,9.55,0xdcb580);
    for(let j=-6;j<=6;j++)box(j,.23,0,.049,.008,9.27,0xad885f);
    for(const d of [-1,1]){
      box(0,-.4,d*4.8,13,.51,.06,coral);
      box(d*6.36,1.32,0,.28,2.18,9.6,teal);
      box(d*6.36,2.4,0,.36,.14,9.61,white);
      box(d*6.36,2.6,d*4.53,.15,.52,.15,yellow,tube);
    }
    box(0,.55,-4.66,12.44,.64,.28,teal);
    box(0,1.32,4.66,12.44,2.18,.28,teal);
    box(0,2.4,4.66,12.45,.12,.33,white);
    for(let i=-6;i<=6;i++){
      box(i,1.28,4.82,.082,2,.12,ink);
      if(Math.abs(i)>3)box(i,1.93,4.91,.64,.21,.075,yellow);
    }
    sign('M E O W   /   16',0,1.24,4.95,5.48,1.24,'#183948','#fff9e4');
    box(0,1.89,4.96,.14,.93,.09,yellow);
  }
  const colors={plate:yellow,rail:0x1894b3,pad:0xa375cf};
  function machine({box,cube,sign},d,index){
    const [w,h,depth]=d.size,col=colors[d.kind];
    // An open frame keeps the target readable through the wide operating face.
    box(0,0,0,w,h,depth,col,cube,0,true);
    const r=Math.min(.17,w/4,h/4);
    for(const s of [-1,1]){
      box(0,s*(h-r)/2,0,w,r,depth+.03,col);
      box(s*(w-r)/2,0,0,r,h,depth+.03,col);
    }
    for(let j=-w/2+.27;j<w/2-.05;j+=.62)
      box(j,-h/2+r*.6,depth*.52,.28,r,.05,ink,cube,-.34);
    const n=Math.floor(w/2.4);
    for(let j=1;j<=n;j++)box(w*(j/(n+1)-.5),0,0,.086,h,depth+.05,col);
    if(w>=1&&h>=1)sign(String(index+1).padStart(2,'0'),0,h/2-.39,depth/2+.06,1.02,.68,'#193548','#fff8e4');
  }
  globalThis.YardArt={drawLot,drawPart,house,ship,machine,colors};
})();
