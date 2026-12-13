(function(){
  'use strict';
  const {$,button,select,source,header,tracks,workshop,ranking,boards}=Port.panels;
  const {hz,end,depart,clamp,round}=Port,canvas=document.querySelector('canvas');
  const votes=['能交付','过不了','看不出'],records=new Map();
  let createView;
  try{createView=Port.createView(canvas,$('pin'))}
  catch(e){$('error').textContent='请使用支持 WebGL 2 的浏览器打开本地页面。'+e.message;return}
  let pool,map,seat,ref,site,view,run,base,comparison,edition,moveBars,state,entry,clock=0;
  let version=0,busy=false,frame,playing=false,auto=false,last=null,finished=false;
  let mark=null,revealedBoard=false,dryClock;
  const key=()=>[pool,map,seat].join('-');
  const max=()=>hz*(state==='run'?end:depart);
  const ended=()=>clock>=max();
  const current=()=>Math.max(0,Math.min(max(),Math.round(clock)));
  function controls(){
    $('play').textContent=playing?'Ⅱ 暂停':ended()?'↻ 重播':state==='static'?'▶ 空演':'▶ 播放';
    $('go').textContent=playing?'Ⅱ 暂停观赛':state==='dry'&&ended()?'▶ 正式开工':
      state==='run'&&ended()?'↻ 重看全程':state==='static'?'▶ 一键观赛':'▶ 继续观看';
    $('dry').textContent=state==='static'?'只看空演':'重看空演';
    $('run').textContent=state==='run'?'重看施工':'直接开工';
    $('wideGo').textContent=state==='static'?'一键观赛':state==='dry'?'正式开工':'重看全程';
  }
  function stop(){
    playing=false;cancelAnimationFrame(frame);controls();
  }
  function play(){
    if(busy)return;
    if(state==='static'){rehearse(false);return}
    if(ended()){clock=0;mark=null}
    stop();playing=true;last=null;controls();frame=requestAnimationFrame(animate);
  }
  function animate(now){
    if(!playing)return;
    const dt=last===null?0:clamp(now-last,0,220);
    last=now;
    const elapsed=clock/hz;
    const delta=dt/1000*Number($('speed').value);
    clock=state==='dry'?dryClock.advance(clock,delta):Math.min(max(),clock+delta*hz);
    Port.audio.cue(site,run?.result,state,elapsed,clock/hz);
    paint();
    if(ended()){
      stop();
      if(state==='dry'&&auto)launch();
    }else frame=requestAnimationFrame(animate);
  }
  function seek(t){
    if(busy)return;
    auto=false;mark=null;
    if(state==='static'&&t>0)enter('dry');
    clock=clamp(t,0,max());stop();paint();
  }
  function camera(name){
    view.camera(name);
    for(const b of $('camera').children)b.setAttribute('aria-pressed',String(b.dataset.view===name));
    paint();
  }
  function enter(next){
    state=next;clock=0;finished=false;mark=null;stop();
    $('seek').max=max();
    $('compare').hidden=true;
    if(state==='dry')entry.preview=true;
    prompt();paint();
  }
  function rehearse(next){
    if(busy)return;
    auto=next;enter('dry');play();
  }
  function wait(value){
    busy=value;$('wait').hidden=!value;
    for(const id of ['go','seek','rewind','lastFrame','play','dry','run','wideGo'])$(id).disabled=value;
  }
  async function launch(from=0){
    if(busy)return;
    const token=++version;
    stop();auto=false;$('error').textContent='';
    if(!run){
      wait(true);
      try{
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        if(token!==version)return;
        const replay=await Port.play(site.s,site.plan,true);
        if(token!==version)return;
        if(!edition&&ref.expected&&JSON.stringify(ref.expected)!==JSON.stringify(replay.result)){
          $('error').textContent='本地物理结果与赛时记录不同，成绩表保留原始成绩。';
        }
        run=replay;
        run.losses=Port.freightEvents(site,run);
        if(!edition)base=replay;
        entry.seen=true;
        if(edition&&!comparison&&samePlan(ref.plan,site.plan))records.get(key()).seen=true;
      }catch(e){
        if(token===version)$('error').textContent=e.message;
        return;
      }finally{if(token===version)wait(false)}
    }
    enter('run');clock=from*hz;play();
  }
  function prompt(){
    const live=state==='run';
    $('prompt').hidden=live;$('now').hidden=!live;
    if(live)return;
    const staticView=state==='static',closed=entry.seen||(!edition&&pool<2&&revealedBoard);
    const locked=closed||(staticView&&entry.preview);
    const ready=!locked&&(staticView||(!auto&&entry.ready));
    $('question').textContent=closed?'这套方案已揭晓':locked?'已看过设备空演':staticView?'你觉得能交付吗？':
      auto?'正在空演，随后自动开工':ready?'看完动作，判断有变化吗？':'先看设备怎样配合';
    $('guesses').hidden=!ready;
    select('guesses',entry[state]);
    $('guessHelp').textContent=locked?'可以重看或换一套作品。':
      staticView?'判断可选。想在开工前再猜一次，点「只看空演」。':
      !ready?'楼体保持原位，虚线只表示设备的路线。':
      (entry.static==null?'':('刚才选了「'+votes[entry.static]+'」。'))+'准备好就正式开工。';
  }
  function tally(){
    const paired=[...records.values()].filter(r=>r.result!=null&&r.static!=null&&r.dry!=null);
    $('summary').textContent='本页 '+paired.length+' 组前后对照';
    $('predictions').textContent=['static','dry'].map((k,i)=>{
      const ok=paired.filter(r=>r[k]===r.result).length,unknown=paired.filter(r=>r[k]===2).length;
      return (i?'空演之后':'只看布置')+'　猜对 '+ok+'　猜错 '+(paired.length-ok-unknown)+'　看不出 '+unknown;
    }).join('\n');
  }
  function verdict(j){
    const reasons=[];
    if(!j.intact)reasons.push(j.boats.some(b=>b.cap)?'货船倾覆':'没能过线');
    if(j.after<Port.target)reasons.push('运量不足');
    if(!j.split)reasons.push('分船不足');
    if(!j.safe)reasons.push('邻店受损');
    if(!j.clear)reasons.push('地基受阻');
    return j.pass?'交付成功':reasons.join('、')||'未交付';
  }
  function eventButton(label,tick,angle='auto',highlight=null){
    button('jumps',label,()=>{
      seek(clamp(tick,0,end*hz-1));mark=highlight;camera(angle);
      $('speed').value='.5';play();
    });
  }
  function endPanel(){
    const j=run.result;
    const line='离港 '+j.before+'% → 过线 '+j.after+'%';
    $('verdict').textContent=verdict(j)+' · '+j.score.toFixed(2)+' 分';
    $('verdict').className=j.pass?'':'bad';
    const peak=j.boats.reduce((a,b)=>a.maxTilt>b.maxTilt?a:b);
    let description=line+'\n最大倾角 '+peak.maxTilt+'° · '+(j.safe?'邻店完好':'邻店 '+j.damage.length+' 件移位');
    if(site.s.lot)description+=j.clear?' · 地基已空':' · '+j.blocked.length+' 件挡住地基';
    if(entry.static!=null||entry.dry!=null)description+='\n布置 '+(votes[entry.static]??'未选')+' → 空演 '+(votes[entry.dry]??'未选');
    if(comparison)description+='\n原版运到 '+base.result.after+'% · '+base.result.score+' 分';
    $('liveDetail').textContent=description;
    if(!edition){entry.result=j.pass?0:1;tally()}
    $('jumps').replaceChildren();
    if(j.damage.length)eventButton('看邻店',j.damage[0].tick-hz,'site');
    if(!j.clear)button('jumps','看地基',()=>{
      mark={ids:j.blocked,label:'地基被挡住了'};camera('site');
    });
    if(site.flip)eventButton('看爆破',(site.flip.at-1)*hz);
    const grab=site.tools.find(t=>t.kind==='grab');
    if(grab)eventButton('看抓斗',Math.round((grab.path[1][0]-.4)*hz));
    if(run.losses.length){
      const loss=run.losses[0];
      eventButton(loss.name==='屋顶小屋'?'追踪小屋':'看失货',loss.tick-1.3*hz,'stern',
        {ids:[loss.id],loss,label:loss.name+' · '+loss.pct+'%'});
    }
    eventButton('看过浪',Math.max(10.4*hz,peak.peak-1.4*hz),'ship');
    if(j.shipped.length){
      const b=button('jumps','标出货物',()=>{
        const show=!mark?.good;
        mark=show?{good:true,ids:j.shipped}:null;
        b.textContent=show?'取消标记':'标出货物';camera('ship');
      });
    }
    $('compare').hidden=!!edition&&!comparison;
    if($('compare').hidden)return;
    $('badge').textContent=comparison?'同一交卷 · 单项变化':'改一件事，重新验收';
    $('options').replaceChildren();
    button('options','返回原版',restoreResult).hidden=!comparison;
    for(const kind of ['calm',...new Set(ref.plan.map(t=>t.kind))]){
      const n=ref.plan.filter(t=>t.kind===kind).length;
      const title=kind==='calm'?'改成平水':'拿掉'+(n>1?'全部':'')+Port.names[kind];
      const b=button('options',title,()=>contrast(kind,title));
      b.setAttribute('aria-pressed',String(comparison===kind));
    }
    $('compared').textContent=comparison?
      '原版 '+base.result.before+'% → '+base.result.after+'%，'+base.result.score.toFixed(2)+' 分。'+
      edition+'后 '+j.before+'% → '+j.after+'%，'+j.score.toFixed(2)+' 分。':
      '平水对照保留开船前的装载，移除设备会从开工起重跑。对照结果不改变比赛成绩。';
  }
  function restoreResult(){
    const cached=base;load(pool,map,seat);run=base=cached;
    enter('run');seek(end*hz);
  }
  function contrast(kind,title){
    const cached=base;
    const plan=kind==='calm'?ref.plan:ref.plan.filter(t=>t.kind!==kind);
    load(pool,map,seat,{plan,title,kind,base:cached});
    $('stage').scrollIntoView({block:'nearest'});
    launch(kind==='calm'?9.6:0);
  }
  function paint(){
    if(!view)return;
    const k=current(),t=k/hz,live=state==='run',dry=state==='dry';
    const done=live&&k===end*hz,ready=dry&&k===depart*hz;
    if(ready&&!entry.ready){entry.ready=true;prompt()}
    const poses=live?run.frames[k]:site.frame(t);
    const j=live?run.result:null,sailed=t>=depart;
    view.render(poses,t,state,mark,run?.losses);
    $('phase').textContent=live?(done?'验收结束':sailed?'出航验收':'拆楼装船'):dry?ready?'空演结束':'设备空演':'作品展示';
    $('lamp').className=live?'live':dry?'dry':'';
    $('time').textContent=state!=='static'?t.toFixed(2)+' s':'';
    $('seek').value=k;
    $('lead').textContent=live?'0 秒 · 开工　　10 秒 · 离港':dry?'机械空演 · 加速播放':'机械空演 · 仅展示设备';
    $('trail').textContent=live?'17 秒 · 验收':'10 秒编排';
    $('stamp').hidden=!dry;
    $('stamp').textContent=ready?(auto?'准备开工':$('guesses').hidden?'空演结束':'空演结束 · 可以再猜一次'):'空演中 · 只动机器';
    const age=t-(site.flip?.at??100);
    $('surge').hidden=state==='static'||age< -1.16||age>.55;
    if(!$('surge').hidden){
      $('surge').className=age>=0?'active':'';
      $('countdown').textContent=age<0?(-age).toFixed(1)+' s':dry?'预演':'启动！';
    }
    moveBars(state,t);
    $('freight').hidden=!live;$('event').hidden=!live||(!done&&t<depart);
    if(!live){finished=false;return}
    const stateNow=run.stats[k],arrived=j.boats.every(b=>b.event&&k>=b.event);
    const load=done||arrived?j.after:round(stateNow.reduce((sum,d)=>sum+d.load,0));
    $('massLabel').textContent=arrived||done?'过线载料':sailed?'在船上':'已装船';
    $('totalMass').textContent=load+'% / 60%';
    $('totalMass').className=load>=60?'enough':'';
    const meter=$('meter').firstElementChild;
    meter.style.width=clamp(load,0,100)+'%';meter.style.background=load>=60?'#77e4c3':'#ffbf43';
    $('shipDetail').textContent=stateNow.map((v,i)=>
      (stateNow.length>1?('0'+(i+1)+' 船 ')+(done?j.boats[i].after:v.load)+'%　':'')+'倾角 '+v.tilt+'°').join('\n');
    const damage=j.damage.filter(d=>d.tick<=k),recent=damage.at(-1);
    let event=done?verdict(j):arrived?'已过终点':sailed?'海上验收':'';
    const fallen=run.losses.find(l=>l.out&&l.pct>=4&&k>=l.out&&k-l.out<hz*1.15);
    if(fallen&&!done)event=fallen.name+'离舱 · 占 '+fallen.pct+'%';
    if(!done&&recent&&k-recent.tick<hz)event=recent.label+'移位';
    if(!done&&j.boats.some(b=>b.cap&&b.cap<=k))event='货船倾覆';
    $('event').hidden=!event;$('event').textContent=event;
    $('event').className=done?(j.pass?'good':'danger'):/移位|倾覆|离舱/.test(event)?'danger':'';
    if(done){
      if(!finished)endPanel();
    }else{
      $('compare').hidden=true;
      $('verdict').textContent=(sailed?'离港装载 '+j.before+'%':'距开船 '+(depart-t).toFixed(1)+' 秒');
      $('verdict').className=damage.length?'bad':'';
      $('liveDetail').textContent=(damage.length?'邻店 '+damage.length+' 件移位。':'邻店完好。')+
        (sailed?'船身中线过旗时锁定运量。':'货物中心要连续留在舱内 0.4 秒。')+
        (edition?'\n'+edition+' · 不计入比赛':'');
      $('jumps').replaceChildren();
    }
    finished=done;
  }
  function samePlan(a,b){
    const canonical=value=>JSON.stringify(value,(k,v)=>!v||Array.isArray(v)||typeof v!=='object'?v:
      Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])));
    return canonical(a)===canonical(b);
  }
  function load(p,m,k,variant=null){
    const original=source(p,m,k),s=boards[p][m],plan=variant?variant.plan:original.plan;
    const next=Port.preview(variant?.kind==='calm'?{...s,wave:0}:s,plan);
    version++;wait(false);stop();
    pool=p;map=m;seat=k;ref=original;site=next;edition=variant?.title??'';
    comparison=variant?.kind??null;auto=false;run=null;base=variant?.base??null;
    if(!records.has(key()))records.set(key(),{});
    entry=edition?{}:records.get(key());
    $('speed').value='1';$('error').textContent='';
    $('next').textContent=p===2?'下一套 →':'下一席 →';
    $('cells').replaceChildren();
    for(let i=0;i<3;i++){
      const b=document.createElement('i');if(i<site.flip?.level)b.className='on';$('cells').append(b);
    }
    header(site.s,p,m,k,original,site,edition,i=>load(pool,i,seat),i=>load(pool,map,i));
    moveBars=tracks(site);dryClock=Port.rehearsalClock([site]);
    workshop(plan,q=>load(pool,map,seat,{plan:q,title:'个人改装'}));
    view=createView(site);enter('static');camera('auto');tally();
    $('caption').textContent=edition?edition+' · 本次结果不计入比赛。':
      '一键观赛会用约 '+Math.round(dryClock.seconds)+' 秒空演，再自动开工。';
  }
  [...$('pool').children].forEach((b,i)=>b.onclick=()=>load(i,map,seat));
  for(const b of $('camera').children)b.onclick=()=>camera(b.dataset.view);
  [...$('guesses').children].forEach((b,i)=>b.onclick=()=>{
    if(!entry.seen&&state!=='run'){entry[state]=i;prompt()}
  });
  $('play').onclick=()=>playing?stop():play();
  $('go').onclick=()=>{
    if(playing)return stop();
    if(state==='static'||(state==='run'&&ended()))return rehearse(true);
    if(state==='dry'&&ended())return launch();
    play();
  };
  $('dry').onclick=()=>rehearse(false);$('run').onclick=()=>launch();
  $('wideGo').onclick=()=>state==='dry'?launch():rehearse(true);
  $('rewind').onclick=()=>seek(0);$('lastFrame').onclick=()=>seek(max());
  $('seek').oninput=e=>seek(+e.target.value);
  $('next').onclick=()=>load(pool,map,(seat+1)%3);
  $('restore').onclick=()=>{load(pool,map,seat);$('stage').scrollIntoView({block:'nearest'})};
  function big(){
    const wide=document.body.classList.toggle('large');
    $('big').textContent=wide?'缩小 ⛶':'放大 ⛶';
  }
  $('big').onclick=big;
  $('sound').onclick=()=>{
    try{
      const on=Port.audio.switchSound();$('sound').textContent=on?'音效 开':'音效 关';
      $('sound').setAttribute('aria-pressed',String(on));
    }catch{$('error').textContent='当前浏览器无法播放合成音效。'}
  };
  ranking(load);
  $('tableButton').onclick=()=>{
    stop();revealedBoard=true;prompt();$('board').showModal();
  };
  $('infoButton').onclick=()=>{stop();$('info').showModal()};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId)){view.rotate(e.movementX,e.movementY);select('camera',-1);paint()}
  };
  canvas.onwheel=e=>{e.preventDefault();view.zoom(e.deltaY);paint()};
  window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&document.body.classList.contains('large'))return big();
    if(['TEXTAREA','INPUT','SELECT','SUMMARY'].includes(e.target.tagName))return;
    if(e.code==='Space')$('play').click();
    else if(['ArrowLeft','ArrowRight'].includes(e.key))seek(current()+(e.key==='ArrowLeft'?-1:1));
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop()});
  new ResizeObserver(paint).observe(canvas);
  const deep=/^#([hpdm])([1-5])-([ABC123])$/i.exec(location.hash);
  if(deep)load({h:0,p:1,d:2,m:2}[deep[1].toLowerCase()],Number(deep[2])-1,'ABC123'.indexOf(deep[3].toUpperCase())%3);
  else load(0,4,1);
})();
