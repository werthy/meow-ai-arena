(function(){
  'use strict';
  const M=Bay.map,pi=Math.PI;
  const navy=0x213d51,blue=0x3b6282,slate=0x587b97,red=0xd94b2d,tile=0xe76836,
    cream=0xffe7ad,chalk=0xfff4d1,oak=0x8f4d2a,pine=0xc98546,glow=0xffc336,teal=0x078581;
  function town(k){
    const r=Bay.rng(7318);
    const cub=(...args)=>k.box(null,...args);
    const form=(g,...args)=>k.put(null,g,...args);
    const gem=(...args)=>form(k.poly,...args);
    const rod=(...args)=>form(k.cyl,...args);
    const roof=(x,y,z,w,h,d,c,edge)=>{
      const a=Math.atan2(h,w/2),span=Math.hypot(w/2,h);
      for(const s of [-1,1]){
        form(k.tri[-s],c,x+s*w/4,y+h*0.5,z,w/2,h,d);
        cub(edge,x+s*w/4,y+h*0.5+0.06,z,span+0.42,0.22,d+0.46,-s*a);
        for(let i=0;i<4;i++){
          const u=(i+0.43)/4;
          cub(c,x+s*w*u/2,y+h*(1-u)+0.17,z,0.17,0.085,d+0.51,-s*a);
        }
        for(const q of [-1,1])cub(oak,x+s*w/4,y+h/2-0.02,z+q*(d/2+0.25),span+0.52,0.21,0.14,-s*a);
      }
      cub(c,x,y+h+0.1,z,0.25,0.32,d+0.8);
    };
    function house({x,y,z,w,h,d,style}){
      const e=h*0.67,g=y+e;
      const paint=[cream,chalk,0xffd597][style];
      cub(0x846f5d,x,y-0.46,z,w+0.22,1.42,d+0.22);
      cub(paint,x,y+e/2,z,w,e,d);
      for(const v of [0.27,2.26,e-0.09])cub(oak,x,y+v,z,w+0.13,0.17,d+0.12);
      for(const s of [-1,1]){
        const a=x+s*w/2,b=z+s*d/2;
        for(const q of [-1,1]){
          const u=x+q*w*0.31,v=z+q*d*0.26;
          cub(oak,a,y+e/2,z+q*d/2,0.23,e,0.23);
          cub(pine,u,y+1.69,b,1.15,1.32,0.105);
          cub(navy,u,y+1.69,b+s*0.07,0.94,1.16,0.08);
          cub(0xffcf5b,u,y+1.72,b+s*0.13,0.72,0.83,0.06);
          cub(oak,u,y+1.73,b+s*0.18,0.09,0.94,0.06);
          cub(0xaa5b2d,u,y+1.1,b+s*0.09,1.32,0.13,0.33);
          cub(oak,a,y+1.8,v,0.1,1.62,1.13);
          cub(navy,a+s*0.052,y+1.8,v,0.115,1.33,0.88);
          cub(0x80c2ca,a+s*0.13,y+1.8,v,0.12,1.09,0.65);
          cub(oak,a+s*0.16,y+1.8,v,0.15,0.13,0.77);
          cub(oak,x+q*w*0.32,g-0.6,b,0.16,1.57,0.19,q*0.92);
        }
        cub(oak,x,y+1.13,b,1.5,2.24,0.12);
        cub(style===0?teal:red,x,y+1.02,b+s*0.08,1.19,2.03,0.12);
        cub(glow,x+0.37,y+1.02,b+s*0.17,0.17,0.16,0.1);
        cub(oak,x,g+0.29,b,0.91,0.84,0.12);
        cub(navy,x,g+0.31,b+s*0.085,0.62,0.56,0.07);
      }
      const a=style===1;
      roof(x,g,z,w,h-e,d,a?blue:red,a?slate:tile);
      cub(0xad5639,x+w*0.25,y+h-0.5,z+d*0.19,0.67,2.34,0.62);
      cub(cream,x+w*0.25,y+h+0.65,z+d*0.19,0.84,0.24,0.79);
    }
    function flag(x,y,z,accent){
      rod(oak,x,y+1.65,z,0.14,3.5,0.14);
      gem(glow,x,y+3.43,z,0.4,0.43,0.4);
      cub(accent,x+1.28,y+2.62,z,2.44,1.22,0.087);
      cub(chalk,x+0.93,y+2.62,z,0.59,0.59,0.1,pi/4);
    }
    function watch({x,y,z,w,h,d,kind}){
      const keep=kind==='keep',g=y+h;
      cub(navy,x,y+0.55,z,w+0.65,1.1,d+0.65);
      cub(0xd9c6a1,x,y+h/2,z,w,h,d);
      cub(0xb39575,x,g-1.7,z,w+0.73,0.42,d+0.73);
      for(const s of [-1,1]){
        for(const q of [-1,1])cub(0xeee3c9,x+s*(w/2-0.19),y+h/2,z+q*(d/2-0.19),0.52,h,0.52);
        for(const v of [0.4,0.72]){
          cub(navy,x,y+h*v,z+s*d/2,0.34,1.19,0.05);
          cub(navy,x+s*w/2,y+h*v,z,0.05,1.19,0.34);
        }
      }
      cub(blue,x,g-0.85,z,w+0.45,1.33,d+0.45);
      cub(0x93bac5,x,g-0.02,z,w+0.49,0.19,d+0.5);
      const a=keep?5.6:2.9;
      form(k.tower,keep?red:blue,x,g+a/2,z,(w+1.4)*1.42,a,(d+1.4)*1.42,0,0,pi/4);
      flag(x,g+a-0.65,z,keep?teal:red);
    }
    function wall({x,y,z,w,h,d,kind}){
      const ns=d>w,len=ns?d:w,g=y+h,depth=ns?w:d;
      function block(c,i,j,l,b,t,offset=0){
        cub(c,x+(ns?offset:i),y+j,z+(ns?i:offset),ns?t:l,b,ns?l:t);
      }
      block(0xc9b99b,0,h/2,len,h,depth);
      block(0x877e73,0,0.39,len,0.78,depth+0.43);
      for(const dir of [-1,1])for(let j=0;j<h-1;j++){
        for(let i=-len/2+1.2+(j%2)*1.02;i<len/2-0.6;i+=2.45){
          block([0xe5d4b5,0xb4a896,0xeedcb7,0xdccaae][Math.floor(r()*4)],i,1.27+j*0.82,2.32,0.74,0.065,dir*depth/2);
        }
      }
      block(blue,0,h-0.29,len,0.5,depth+0.32);
      block(0xf7e9ce,0,h-0.03,len,0.15,depth+0.45);
      for(let i=-len/2+0.7;i<len/2;i+=2.7){
        block(slate,i,h+0.36,1.41,0.84,depth+0.1);
        block(0x8eafc5,i,h+0.8,1.52,0.18,depth+0.22);
      }
      if(kind==='gate'){
        for(const s of [-1,1]){
          cub(navy,x+s*w/2,g-1.1,z,0.13,1.77,4.8);
          cub(glow,x+s*(w/2+0.08),g-1.06,z,0.17,0.89,0.89,0,pi/4);
          for(const q of [-1,1]){
            cub(red,x+s*(w/2+0.08),g-1.16,z+q*3.6,0.15,1.92,0.98);
            cub(cream,x+s*(w/2+0.18),g-1.56,z+q*3.6,0.08,0.21,0.99);
          }
        }
      }
    }
    function stall({x,y,z,w,h,d,style}){
      const c=[red,teal,0xe79524][style];
      cub(oak,x,y+0.48,z,w,0.96,d);
      cub(pine,x,y+1,z,w+0.13,0.2,d+0.19);
      for(const a of [-1,1])for(const b of [-1,1])cub(oak,x+a*(w/2-0.11),y+h/2,z+b*(d/2-0.1),0.18,h,0.18);
      for(let i=0;i<7;i++){
        cub(i%2?chalk:c,x+(i-3)*0.62,y+h,z,0.62,0.19,d+0.62,0,0.21*Math.sign(z));
        cub(i%2?chalk:c,x+(i-3)*0.62,y+h-0.52,z-Math.sign(z)*(d/2+0.29),0.62,0.46,0.19);
        for(let j=-1;j<=1;j++)gem([0xe8432b,0xffbf28,0x89af27][i%3],x+(i-3)*0.51,y+1.13,z+j*0.63,0.52,0.54,0.52);
      }
    }
    function tree({x,y,z,w,h,style}){
      rod(0x905836,x,y+h*0.23-0.26,z,w,h*0.63,w);
      if(style===2){
        gem(0x387957,x,y+h*0.66,z,h*0.82,h*0.77,h*0.78);
        gem(0x76aa44,x+0.52,y+h*0.74,z-0.43,h*0.8,h*0.71,h*0.7);
      }else for(let j=0;j<3;j++){
        const a=h*(0.69-j*0.11);
        form(k.cone,[[0x20564b,0x377052,0x46976b],[0x366952,0x419568,0x80b951]][style][j],
          x,y+h*(0.49+j*0.167),z,a,h*0.49,a);
      }
    }
    function pier({x,y,z,w,d}){
      for(let i=0;i<w;i++){
        cub(i%2?pine:0xe0a45a,x-w/2+i+0.5,y+0.3,z,0.96,0.64,d);
        if(i%4===1)for(const s of [-1,1])rod(oak,x-w/2+i,y-0.68,z+s*(d/2-0.16),0.53,3.4,0.53);
      }
    }
    for(const b of M.blocks)({watch,tree,pier,house,wall,gate:wall,keep:watch,stall})[b.kind](b);
    // Low flowers and tufts on the open ground, with no extra hard edges.
    for(let i=0;i<1600;i++){
      const x=-93+166*r(),z=-62+120*r(),y=M.ground(x,z);
      if(y<0||M.toRoad(x,z)<0.7||M.meadow(x,z)||x>-7&&x<45&&Math.abs(z)<24)continue;
      const sz=0.14+r()*0.33;
      gem(i%2?0x7caa40:0x91ba3b,x,y+0.018,z,sz*1.6,sz,sz*1.3);
      if(i%6===0)gem(i%12?glow:chalk,x,y+sz*0.45,z,sz*0.68,sz*0.55,sz*0.68);
    }
    for(let j=0;j<18;j++){
      const x=j*16-135,z=-112-r()*36;
      gem(0x6fa9ad,x,-6,z,52,39+32*r(),39);
      gem(0x73ab91,x+6,-4,z+14,47,35,28);
      for(let a=0;a<3;a++)form(k.poly,0xfff9e7,x+a*5,19+a%2*1.7+6*Math.sin(j),z+4,
        14,6.7,10,0,0,0,'mist');
    }
  }
  Bay.town=town;
})();
