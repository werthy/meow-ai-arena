(async function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  const icon=(id,key)=>$(id).querySelector('use').setAttribute('href','#i-'+key);
  const pressed=(node,on)=>node.setAttribute('aria-pressed',String(on));
  const chapters=[
    {title:'车不停，怎么卸货？',goal:'把箱子留在绿色卸货区，离开车身，停稳半秒。',runs:[
      ['原路试车','蜡面托车','司机只管加油。猜猜货箱会从哪一头出去？','箱子跑到了前面，一翻身，托住了整根车梁。车从货上滑过去，卸完了。'],
      ['把跷板铺平','蜡面托车 · 平路','只换一截平路，车和卸货区都没动。','车照样追上货箱。这次箱子没钻到车底，一路被顶出了卸货区。']
    ]},
    {title:'小斗能过桥吗？',goal:'让车上的星标越过方格线。限时 10 秒。',runs:[
      ['有限高杆','橡胶小斗','橙色的是前轮。等桥升起来，看看它还在不在前面。','第一次上桥，车翻回了桥头。第二次撞上限高杆，居然又翻正了。'],
      ['撤掉限高杆','橡胶小斗 · 无杆','第二趟上桥少了一根杆。还是盯着橙色轮子。','这次小斗倒扣着冲线，反倒快了 2.51 秒。']
    ]},
    {title:'箱子算上岸了吗？',goal:'货箱要直接落在绿色岸面上，离开船和碎片，停稳半秒。',runs:[
      ['2.70 秒停机','靠岸船 · 2.70 秒','风扇推一小段，剩下的靠惯性。注意船尾那块小板。','箱子看起来上了岸，却一直坐在断板上。它没碰到岸面。'],
      ['早停 0.10 秒','靠岸船 · 2.60 秒','同一艘船，只把风扇早关十分之一秒。','后挡板照样断了。这次它自己竖了起来，把箱子让给了岸。'],
      ['再加固接头','2.60 秒 · 接头防断','仍然早停十分之一秒，只让接头保持完整。','船没散，货也没卸。整条船连箱子一起上了岸。']
    ]},
    {title:'推倒城里的风车',goal:'从城后牧场出发。正门在另一头，机器自己选路。',runs:[
      ['绕城车','山羊号 · 走正门','先跑一辆普通车。跟着轨迹看，它要绕多远才能进城？','沿着 17 个路点，从正门进了城。换一辆车，起点和朝向都不变，路点全部清空。'],
      ['帆布车','帆布甲 · 无路点','四个轮子，一块蒙着帆布的软木板。脚本只能调轮速。','滑翔 69 格，撞上房子，侧躺着又挪到风车跟前。脚本里没有翻身动作。'],
      ['侧翻就停轮','帆布甲 · 侧翻制动','只多一条判断。车快侧翻时，两侧轮子一起制动。','同样飞过了墙。侧翻停轮之后，到第 45 秒都没能碰到风车。']
    ]}
  ];
  const playlist=[[0,0],[1,0],[2,0],[2,1],[3,0],[3,1]];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const seek=$('seek'),speed=$('speed'),stage=$('stage'),city=$('city'),screen=$('screen');
  const mainPages=[...document.querySelectorAll('[data-page]')];
  let archive,page=0,version=0,film,tick=0,frame=0,stamp=0,position=0,slot=-1,timer=0;
  let camera,town,manual=false,slow=false,map=false,drag=null,ending=false,audio,sawTurn=false;
  let peer,second;
  const end=()=>peer?Math.min(film.ticks,peer.ticks):film.ticks;
  const homeCamera=()=>{manual=false;map=false;drag=null;$('home').hidden=true};
  async function unpack(){
    const str=atob($('poses').textContent.trim());
    const bytes=new Uint8Array(str.length);
    for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const all=new Uint8Array(await new Response(stream).arrayBuffer());
    let at=new DataView(all.buffer).getUint32(0,true)+4;
    const reels=JSON.parse(new TextDecoder().decode(all.subarray(4,at)));
    for(const group of reels)for(const r of group){
      const n=4*r.stride,out=new Uint8Array(n*(r.ticks+1));
      for(let j=0;j<n;j++)for(let i=j;i<out.length;i+=n)out[i]=all[at++];
      r.frames=new Float32Array(out.buffer);
    }
    if(at!==all.length)throw Error('回放数据不完整');
    return reels;
  }
  // Front hubcaps on the bridge cart are painted orange only after judging.
  function decorate(kit,r,poses){
    if(!r.orange)return;
    for(const o of r.shapes){
      if(o.kind!=='wheel'||!o.own||o.at[0]<=0)continue;
      const w=o.size[0],s=Math.sign(o.at[2]),z=s*(o.size[2]/2+0.088);
      kit.disc(poses[o.id],0xc4461e,0,0,z,0.60*w,0.02);
      kit.disc(poses[o.id],0xff9426,0,0,z+0.012*s,0.46*w,0.023);
      kit.disc(poses[o.id],0x1b3344,0,0,z+0.026*s,0.17*w,0.024);
      kit.disc(poses[o.id],0xfff2c0,0.173*w,0,z+0.026*s,0.09*w,0.024);
    }
  }
  function range(points,s){
    if(s<=points[0][0])return points[0].slice(1);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(s>b[0])continue;
      const t=(s-a[0])/(b[0]-a[0]),f=t*t*(3-2*t);
      return b.slice(1).map((v,j)=>a[j+1]+(v-a[j+1])*f);
    }
    return points.at(-1).slice(1);
  }
  function aim(){
    const [x,y,w,h]=range(film.lens,tick/film.fps);
    const zoom=peer?0.82:slow?0.85:1;
    film.scene.view=[x,y,w*zoom];film.scene.height=h*zoom;
    if(peer){peer.scene.view=film.scene.view;peer.scene.height=film.scene.height}
  }
  function moved(){
    manual=true;$('home').hidden=false;
    if(peer)second.sync(camera.camera(),tick);
  }
  function reset(){
    homeCamera();
    if(page===3)town.orient('follow');
    else camera.sync({mode:'wide',yaw:film.yaw,pitch:film.angle,scale:1},tick);
    paint();
  }
  function cityView(){
    const wide=manual?map:!version&&tick<16*film.fps;
    if(town.mode!==(wide?'overview':'follow')){
      town.orient(wide?'overview':'follow');
      if(wide)town.scale(-255);
    }
    town.draw(tick);
    set('view',wide?'跟车':'俯瞰');
    const trail=$('trail');
    trail.hidden=!wide;$('pin').hidden=true;
    if(!wide)return;
    const w=city.clientWidth,h=city.clientHeight,k=Math.min(2,devicePixelRatio||1);
    if(trail.width!==Math.round(w*k)||trail.height!==Math.round(h*k)){
      trail.width=Math.round(w*k);trail.height=Math.round(h*k);
    }
    const ctx=trail.getContext('2d');
    ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
    const project=n=>town.project(...Bay.point(film,n));
    const [u,v]=project(tick);
    if(version){
      const road=archive[3][0];
      ctx.beginPath();
      for(let t=0;t<=road.ticks;t+=4)ctx.lineTo(...town.project(...Bay.point(road,t)).slice(0,2));
      ctx.setLineDash([6,5]);ctx.lineWidth=3;ctx.strokeStyle='#16364ccc';ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();ctx.moveTo(...project(0).slice(0,2));
    for(let t=0;t<tick;t+=4)ctx.lineTo(...project(t).slice(0,2));
    ctx.lineTo(u,v);ctx.lineJoin='round';
    ctx.lineWidth=6;ctx.strokeStyle='#16364c';ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle='#fff08e';ctx.stroke();
    ctx.beginPath();ctx.arc(u,v,7,0,Math.PI*2);
    ctx.fillStyle='#ff6036';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#fffaf1';ctx.stroke();
    const mill=film.shapes.find(o=>o.kind==='millhouse'),[x,y]=town.project(...Bay.point(film,tick,mill.id));
    if(x>38&&x<w-38&&y>57&&y<h&&tick*3<(film.result.touch??Infinity)){
      $('pin').hidden=false;$('pin').style.left=x+'px';$('pin').style.top=y+'px';
    }
  }
  function pace(){
    const s=tick/film.fps;
    if(slow)return 0.4;
    if(peer&&speed.value==='auto')return s>2.4&&s<4.15?0.35:1;
    if(speed.value!=='auto')return +speed.value;
    if(page===3){
      if(!version)return s<16?3.5:s<21?1.85:1.25;
      if(version===2&&s>14)return 8;
      return s<2?1.25:s<6?1:s<9.5?0.82:s<12?1:s<19?2.6:s<21.7?0.8:s<25?1.5:1;
    }
    if(s>=(film.rush??Infinity))return 5;
    return film.pace.find(([a,b])=>s>=a&&s<b)?.[2]||1;
  }
  function reading(){
    const s=tick/film.fps,m=film.meters[tick];
    if(peer||tick===end()||!tick)return '';
    if(page===1){
      const i=tick*film.stride+3;
      return film.frames[i]**2+film.frames[i+2]**2>0.5?'车底朝上':'';
    }
    if(page===2&&s>=(version?2.6:2.7)&&s<3.6)return '风扇已关';
    if(page===3){
      if(version&&town.mode==='overview')return '虚线为绕城车路线';
      const {touch,longest,entered}=film.result;
      if(touch!=null&&tick*3>=touch)return s<touch/180+1.4?'碰到风车':'';
      if(version&&s*180>=longest.start&&s*180<longest.start+longest.steps)
        return '离地 '+((s*180-longest.start)/180).toFixed(1)+' 秒';
      if(version&&m.up<0.25&&m.up>-.25&&s<20)return version===1?'侧翻 · 轮子还在转':'侧翻 · 轮子制动';
      if(entered!=null&&tick*3>=entered&&s<entered/180+2)return '已进城';
    }
    return '';
  }
  function status(){
    const playing=!!frame,active=slot>=0;
    const playText=playing?'暂停':tick===end()?'重播':tick?'继续':'播放';
    $('play').querySelector('span').textContent=playText;
    $('play').setAttribute('aria-label',playText);
    icon('play',playing?'pause':tick===end()?'replay':'play');
    pressed($('series'),active);
    $('series').querySelector('span').textContent=active?'停止连播':'连播四场';
    icon('series',active?'pause':'play');
    $('next').querySelector('span').textContent=page===3?(version?'回到开头':'换帆布车'):
      page===2&&!version?'早停试试':'下一场';
    pressed($('slow'),!!peer||slow?.id==='slow');pressed($('flight'),slow?.id==='flight');
    speed.disabled=!!slow;
    $('flight').hidden=page!==3||version!==1;
    $('slow').querySelector('span').textContent=page===2?peer?'回到单画面':'并排慢放':
      page===3&&version===1?'慢看撞击':'关键慢放';
  }
  function caption(done){
    if(peer){
      $('verdict').dataset.ok='';
      set('verdict','同步对照');
      set('caption',version===2?(done?'接头不断，箱子就留在船上。':'同在 2.60 秒停机。一个接头加固，另一个允许断开。'):
        done?'只差六帧。早停那趟，断板竖起来，箱子才直接碰到了岸。':'两趟只差六帧。盯着箱底的挡板，也可以暂停后用方向键逐帧看。');
      return;
    }
    const row=chapters[page].runs[version],{step,ok}=film.result;
    $('verdict').dataset.ok=done?(ok?'yes':'no'):'';
    set('verdict',done?(ok?(step/film.rate).toFixed(2)+' 秒达成':'未达成'):'看点');
    set('caption',row[done?3:2]);
  }
  function paint(){
    if(!film)return;
    if(page===3)cityView();
    else{aim();camera.draw(tick);if(peer)second.sync(camera.camera(),tick)}
    const done=tick===end();
    if(page===3&&version===1&&!sawTurn&&tick>=12*film.fps){
      sawTurn=true;$('variants').children[2].textContent=chapters[3].runs[2][0];
    }
    if(done!==ending){ending=done;caption(done);status()}
    seek.value=tick;seek.style.setProperty('--part',(tick/end()*100)+'%');
    set('time',(tick/film.fps).toFixed(2));
    const rate=pace(),info=reading();
    $('rate').hidden=rate===1||!frame||done;
    set('rate',(rate<1?'慢放 ':'快进 ')+rate+'×');
    $('readout').hidden=!info;
    if(info)set('readout',info);
  }
  function pause(){
    cancelAnimationFrame(frame);frame=stamp=0;clearTimeout(timer);timer=0;
    if(film){status();$('rate').hidden=true}
  }
  function cancelSeries(){slot=-1;clearTimeout(timer);timer=0;status()}
  function loop(now){
    if(document.hidden){stamp=0;frame=requestAnimationFrame(loop);return}
    if(!stamp)stamp=now;
    const was=tick;
    position=Math.min(slow?slow.until:end(),position+Math.min(125,now-stamp)*film.fps*pace()/1000);
    stamp=now;tick=Math.floor(position);
    if(tick!==was){
      paint();audio([{run:film}],was,tick);
    }
    if(slow&&tick>=slow.until){slow=false;pause();paint();return}
    if(tick<end()){frame=requestAnimationFrame(loop);return}
    pause();
    if(slot>=0){
      if(slot===playlist.length-1)cancelSeries();
      else timer=setTimeout(()=>advance(slot+1),2600);
    }
  }
  function play(){
    if(!film)return;
    pause();
    if(tick>=end())position=tick=0;
    frame=requestAnimationFrame(loop);paint();status();
  }
  function toggle(){
    if(timer){cancelSeries();return}
    if(frame)pause();else play();
  }
  function jump(where){
    if(!film)return;
    pause();cancelSeries();slow=false;
    position=tick=clamp(Math.round(where),0,end());paint();status();
  }
  function split(on){
    peer=on?archive[2][version===1?0:1]:null;
    stage.classList.toggle('pair',on);
    for(const id of ['side','sideHud','other'])$(id).hidden=!on;
    if(on){
      set('other',version===1?'2.70 秒停机':'2.60 秒停机');
      set('label',version===2?'2.60 秒 · 防断':version===1?'2.60 秒停机':'2.70 秒停机');
      second??=Workshop.view($('side'),$('sideHud'),1,()=>{
        camera.sync(second.camera(),tick);moved();
      },{windLabel:false});
      second.load(peer);
    }else set('label',chapters[page].runs[version][1]);
    seek.max=end();set('total',(end()/film.fps).toFixed(2)+' s');
  }
  function choose(p,v,go=true,from=0,queue=-1){
    pause();slot=queue;page=p;version=v;slow=false;homeCamera();
    const entry=chapters[p],row=entry.runs[v],bay=p===3;
    film=archive[p][v];position=tick=Math.round(from*film.fps);ending=false;
    mainPages.forEach((b,i)=>i===p?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
    set('title',entry.title);set('goal',entry.goal);set('label',row[1]);$('label').hidden=false;
    $('variants').replaceChildren(...entry.runs.map(([text],j)=>{
      const b=document.createElement('button');b.textContent=text;pressed(b,j===v);
      if(p===3&&j===2&&v!==2&&!sawTurn)b.textContent='多一条指令';
      b.onclick=()=>choose(p,j,true,p===3&&v>0&&j>0?9.45:0);
      return b;
    }));
    split(false);
    $('world').hidden=$('hud').hidden=bay;city.hidden=$('view').hidden=!bay;
    $('pin').hidden=$('trail').hidden=true;
    if(bay){
      town??=Bay.viewer(city);town.load(film);town.orient('follow');
    }else{
      camera??=Workshop.view($('world'),$('hud'),0,moved,{decorate,windLabel:false});
      aim();camera.load(film);camera.sync({mode:'wide',yaw:film.yaw,pitch:film.angle,scale:1},tick);
    }
    caption(false);paint();status();
    if(go)play();
  }
  function advance(i){choose(...playlist[i],true,0,i)}
  function replay(id){
    if(page===2){
      pause();cancelSeries();
      const show=!peer;
      if(show){position=tick=Math.round(2.3*film.fps);speed.value='auto'}
      split(show);reset();caption(tick===end());status();
      if(show)play();
      return;
    }
    if(slow?.id===id){slow=false;status();paint();if(!frame)play();return}
    const [from,to]=page===3
      ?id==='flight'?[6.3,9.85]:[[21.7,24.8],[19.2,22.4],[10.1,13.4]][version]
      :[film.look,[4.6,8.7,4.25][page]];
    jump(from*film.fps);
    slow={id,until:Math.min(film.ticks,Math.round(to*film.fps))};
    reset();play();
  }
  function next(){
    if(slot>=0&&slot<playlist.length-1){advance(slot+1);return}
    if(page===3){if(!version)choose(3,1);else choose(0,0,false)}
    else if(page===2&&!version)choose(2,1);
    else choose(page+1,0);
  }
  function bind(){
    $('play').onclick=toggle;
    $('series').onclick=()=>{if(slot>=0){pause();cancelSeries()}else advance(0)};
    $('again').onclick=()=>{jump(0);play()};
    $('next').onclick=next;
    $('home').onclick=reset;
    $('view').onclick=()=>{map=town.mode!=='overview';moved();paint()};
    for(const id of ['slow','flight'])$(id).onclick=()=>replay(id);
    mainPages.forEach((b,i)=>b.onclick=()=>choose(i,0,false));
    seek.oninput=()=>jump(+seek.value);
    speed.onchange=paint;
    const sound=$('sound'),audioButton=$('audio');
    audio=Workshop.audio(audioButton);
    if(!window.AudioContext)sound.hidden=true;
    sound.onclick=async()=>{
      await audioButton.onclick();
      const on=audioButton.getAttribute('aria-pressed')==='true';
      pressed(sound,on);icon('sound',on?'sound':'mute');
      sound.title=audioButton.textContent;
      if(audioButton.disabled)sound.disabled=true;
    };
    city.onpointerdown=e=>{
      if(e.button!==0)return;
      city.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    city.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<2)return;
      map=town.mode==='overview';moved();town.orbit(dx,dy);
      drag.x=e.clientX;drag.y=e.clientY;paint();
    };
    city.onlostpointercapture=()=>{drag=null};
    city.addEventListener('wheel',e=>{
      e.preventDefault();map=town.mode==='overview';moved();town.scale(e.deltaY);paint();
    },{passive:false});
    const updateFull=()=>{
      const active=!!document.fullscreenElement||screen.classList.contains('large');
      icon('full',active?'shrink':'expand');
      $('full').title=active?'退出全屏':'全屏';
      $('full').setAttribute('aria-label',$('full').title);
      paint();
    };
    document.addEventListener('fullscreenchange',updateFull);
    $('full').onclick=async()=>{
      if(document.fullscreenElement){await document.exitFullscreen();return}
      if(screen.requestFullscreen&&!screen.classList.contains('large')){
        try{await screen.requestFullscreen();return}catch{}
      }
      screen.classList.toggle('large');updateFull();
    };
    $('help').onclick=()=>{
      pause();cancelSeries();
      set('credits',$('licenses').content.textContent);$('about').showModal();
    };
    $('close').onclick=()=>$('about').close();
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&screen.classList.contains('large')){screen.classList.remove('large');updateFull();return}
      if($('about').open||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
      else if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();jump(tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?60:1));
      }
    });
    new ResizeObserver(paint).observe(stage);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)speed.value='1';
  }
  function problem(e){
    cancelAnimationFrame(frame);clearTimeout(timer);
    $('loader').hidden=false;set('loader','回放无法打开。请将 HTML 保存到本机，用支持 WebGL 2 的新版浏览器打开。');
    console.error(e);
  }
  try{
    archive=await unpack();bind();
    choose(0,0,false);
    for(const id of ['play','series','next','seek'])$(id).disabled=false;
    $('loader').hidden=true;
  }catch(e){problem(e)}
})();
