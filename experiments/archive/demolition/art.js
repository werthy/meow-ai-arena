// Both canvases consume the same poses in world coordinates.
function drawStreet(ctx,scene,poses,voxel,showIds,hit,rack) {
  const ink='#24475a',cream='#fff3ce',glass='#39708a';
  function rect(x,y,w,h,c,r=0) {
    ctx.fillStyle=c;
    if(!r) return ctx.fillRect(x,y,w,h);
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  function label(str,x,y,size,c) {
    ctx.fillStyle=c; ctx.font='900 '+size+'px "Microsoft YaHei",system-ui,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,x,y);
  }
  function circle(x,y,r,c) {
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
  }
  function outline(x,y,w,h,c,width=2) {
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h);
  }
  function shop(x,name,bakery) {
    ctx.save();ctx.translate(x-58,274);
    const red=hit?.shop===name;
    const trim=red?'#d83028':bakery?'#de6a62':'#008d7b';
    rect(0,0,116,116,ink,4);rect(3,3,110,112,cream);
    rect(2,3,112,26,trim);
    label(name,58,16,16,'#fffdf5');
    for(let i=0;i<3;i++) {
      rect(8+i*34,51,31,61,ink);rect(11+i*34,54,25,55,glass);
      rect(12+i*34,55,23,15,'#85cacf');rect(16+i*34,55,4,13,'#bde8e4');
    }
    rect(43,80,5,4,cream);
    for(const side of [11,79]) {
      for(let j=0;j<2;j++) {
        const y=87+j*16;
        rect(side,y,25,3,'#e7c294');
        if (bakery) {
          rect(side+3,y-8,19,8,'#f4a287',2);rect(side+3,y-9,19,3,'#fff9dd');
          circle(side+12,y-11,3,'#ff5349');
        } else for(let i=0;i<3;i++) rect(side+2+8*i,y-9,5,9,['#ffbf4f','#f5876c','#9ad780'][i],1);
      }
    }
    rect(2,30,112,18,'#955e4b');
    for(let i=0;i<10;i++)rect(3+i*11,30,11,15,i%2?trim:'#fff9eb',3);
    if(red) {rect(0,0,116,116,'#ff402e55');outline(0,0,116,116,'#ff3b28',5)}
    ctx.restore();
  }
  function street() {
    const sky=ctx.createLinearGradient(0,0,0,390);
    sky.addColorStop(0,'#98d5eb');sky.addColorStop(.78,'#ffefcb');
    rect(0,0,640,430,sky);
    circle(543,72,37,'#fff4ba');circle(543,72,44,'#fff5d74d');
    for(const [x,y] of [[60,109],[126,67],[408,41],[492,121],[575,151]]) {
      rect(x,y,86,13,'#fffdf0',8);rect(x+19,y-9,53,14,'#fffdf0',7);
      rect(x+31,y-16,25,12,'#fffdf0',6);
    }
    for(let i=0;i<16;i++){
      const x=i*46-17,y=172+(i*71%77);
      rect(x,y,43,210,'#bbd7d5');rect(x+7,y-10,19,10,'#bbd7d5');
      rect(x,y,8,190,'#aacecf');
      for(let k=0;k<4;k++) for(let j=0;j<3;j++)rect(x+12+j*10,y+7+k*13,6,8,'#dbebe2');
    }
    for(let i=0;i<28;i++) {
      circle(i*25,305+(i*47%29),32,'#82bfa3');
      circle(i*25,330+(i*29%17),23,'#549f89');
    }
    rect(0,352,640,38,'#c9d1a0');rect(0,358,640,24,'#e0dfa9');
    rect(0,390,640,40,'#627b83');rect(0,390,640,10,'#fcdfb6');
    for(let i=0;i<20;i++)rect(i*36,390,2,10,'#ac997e');
    for(let i=0;i<12;i++)rect(i*65,415,35,4,'#c2cfc6');
    rect(114,238,412,152,'#49d98838');rect(114,385,412,5,'#008b58');
    for(const x of [114,526])rect(x-2,238,4,152,'#008b58');
    ctx.setLineDash([10,5]);ctx.strokeStyle='#805818';ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(97,238);ctx.lineTo(543,238);ctx.stroke();
    ctx.strokeStyle='#ffda42';ctx.lineWidth=4;ctx.stroke();ctx.setLineDash([]);
    rect(18,225,77,26,'#ffda42',5);label('高度上限',56,238,14,'#674311');
    shop(48,'便利店',false);shop(592,'蛋糕店',true);
  }
  function sign() {
    rect(-92,-22,184,44,ink,voxel?0:6);rect(-89,-19,178,38,'#ffa339',voxel?0:4);
    rect(-87,-17,174,29,'#ffcf55');
    for(let i=-80;i<85;i+=10)rect(i,14,4,3,cream);
    rect(-63,-6,28,16,cream,2);
    rect(-63,-11,6,8,cream);rect(-41,-11,6,8,cream);
    rect(-57,-2,3,5,ink);rect(-44,-2,3,5,ink);rect(-51,2,4,3,'#f18760');
    label('MEOW',24,-1,26,ink);
  }
  function toy(b) {
    const c=['#ff8a64','#f8c64d','#49bfac','#619ee8','#ea7291'][(b.r*2+b.c)%5];
    for(const x of [-14,5])rect(x,-19,9,5,ink,1);
    rect(-20,-16,40,32,ink,4);rect(-18,-14,36,28,c,3);
    rect(-18,8,36,6,'#22244835',2);rect(-16,-12,32,3,'#fff8');
    for(const x of [-8,8]) {circle(x,0,5,'#162e432c');circle(x,-1,4,'#ffffff55')}
  }
  function flat(b) {
    const edge=b.c===0 || b.c===3;
    // Orthographic projection of stacked slices, from back to front.
    // The back of the rack retracts before the 2D simulation begins.
    const depth=b.c===3 ? 10 : 2;
    for(let d=Math.round(depth*rack);d>=1;d--) {
      rect(-20+2*d,-16-d,40,32,'#99574a');
      rect(-20+2*d,-16-d,40,3,'#ffdd9b');
      rect(16+2*d,-10-d,4,19,d<3||d>8?'#bd674b':'#543e44');
      rect(16+2*d,12-d,4,4,'#723e39');
    }
    if(b.r===0) {
      rect(-20,-16,40,32,ink);
      rect(-17,-10,34,24,glass);rect(-15,-9,30,18,'#82c8cf');
      rect(-2,-10,4,25,ink);
      for(let i=0;i<5;i++)rect(-20+i*8,-16,8,9,i%2?'#008979':'#fff0c2');
      if(edge) {
        rect(-13,9,26,6,'#cc6545');
        for(let j=-9;j<=9;j+=6)circle(j,7,5,'#268873');
      } else rect(-5,2,10,2,cream);
      return;
    }
    rect(-20,-16,40,32,'#96634e');
    rect(-20,-16,36,28,edge?'#e7855b':'#f6d49b');
    rect(-20,-16,40,3,'#ffedc2');rect(16,-13,4,23,'#ba785b');
    for (let i=0;i<3;i++)rect(-19+i%2*5,-9+7*i,5,3,'#bc6950');
    rect(-11,-10,22,20,ink);rect(-9,-8,18,16,glass);
    rect(-8,-7,7,10,'#a5dce0');rect(2,-7,6,10,b.id%3?'#7db4c4':'#ffc55c');
    rect(-1,-8,2,16,'#ffebbc');rect(-12,8,24,3,cream);
    if(!edge) {
      rect(-17,3,30,2,ink);
      for(let i=0;i<6;i++)rect(-17+i*5,5,2,6,ink);
      rect(-19,11,35,4,'#f9b967');
    } else if(b.r%2) {
      rect(6,3,12,9,'#ffe7bf');rect(8,5,6,5,'#7899a1');
      rect(15,5,2,5,ink);
    }
  }
  ctx.setTransform(2,0,0,2,0,0);
  street();
  if(voxel && rack>0) {
    ctx.save();
    ctx.globalAlpha=rack;
    rect(234,144,172,246,'#ba724f');
    for(let r=0;r<6;r++){
      const y=350-r*40;
      for(let d=10;d>0;d--) rect(400+d*2,y-d,6,40,'#824f49');
      rect(232,y-3,176,6,'#f4b874');
      rect(232,y+3,176,2,'#874a3a');
    }
    ctx.restore();
  }
  // Draw the upper rooms first and the billboard last.
  for(let j=0;j<scene.blocks.length;j++) {
    const i=voxel && !scene.blocks[j].sign ? scene.blocks.length-2-j : j;
    const b=scene.blocks[i];
    const [x,y,a]=poses[i];
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    if(b.sign)sign();else if(voxel)flat(b);else toy(b);
    if(hit?.id===b.id)outline(-b.w/2,-b.h/2,b.w,b.h,'#ea3622',4);
    if(showIds) {
      rect(-13,-10,26,20,'#142a40ec',4);label(b.id,0,0,14,'white');
    }
    ctx.restore();
  }
}
