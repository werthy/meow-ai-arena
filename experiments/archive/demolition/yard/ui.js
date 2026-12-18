(function(){
  'use strict';
  const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
  const {hz,end,handoff,examples,lots,trial,simulate,clamp}=Yard;
  const createView=Yard.createView(canvas),records=new Map();
  const kinds={plate:'推板',rail:'导轨',pad:'弹垫'},ink={plate:'#eb9e23',rail:'#2293b2',pad:'#9966bc'};
  const textButton=(par,name,action)=>{
    const b=document.createElement('button');b.textContent=name;b.onclick=action;$(par).append(b);return b;
  };
  const mark=(p,index)=>[...$(p).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  const start=Number(location.hash.slice(1))-14;
  let level=lots[start]?start:2,index=0,current,view,run,record,custom=false,comparison;
  let state='static',tick=0,playing=false,frame,last,loading=false,version=0;
  const duration=()=>state==='run'?end:handoff;
  const activePlan=()=>examples[level][index][1];
  const fmt=n=>Number(n.toFixed(2));
  const id=()=>level+':'+index;
  const fingerprint=p=>JSON.stringify([p.devices.map(d=>[d.kind,d.size,d.yaw||0,d.pitch||0,d.path]),
    p.pulse?.at,p.pulse?.level]);
  // Loading an identical copy in the workshop must not allow a second blind guess.
  function markSeen(key){
    record[key]=true;
    if(!custom)return;
    for(const [i,[,plan]] of examples[level].entries()){
      if(fingerprint(plan)!==fingerprint(current.plan))continue;
      const keyId=level+':'+i;
      if(!records.has(keyId))records.set(keyId,{});
      records.get(keyId)[key]=true;
    }
  }
  function camera(a){
    view.camera(a);
    for(const b of $('angles').children)b.setAttribute('aria-pressed',String(b.dataset.view===a));
    paint();
  }
  function stop(){
    playing=false;cancelAnimationFrame(frame);
    $('play').textContent=state==='static'?'▶ 空演':tick>=duration()*hz?'↻ 重播':'▶ 播放';
  }
  function startPlay(){
    if(loading)return;
    if(state==='static')return rehearse();
    if(tick>=duration()*hz)tick=0;
    stop();playing=true;last=null;$('play').textContent='Ⅱ 暂停';frame=requestAnimationFrame(animate);
  }
  function animate(now){
    if(!playing)return;
    // The first frame's timestamp can predate the click / completion of Rapier init.
    const elapsed=last===null?0:Math.max(0,now-last);
    tick=Math.min(duration()*hz,tick+elapsed*hz/1000*Number($('speed').value));last=now;
    paint();
    if(tick>=duration()*hz)stop();else frame=requestAnimationFrame(animate);
  }
  function seek(k){
    if(loading)return;
    if(state==='static'&&k>0)enter('rehearse');
    tick=Math.max(0,Math.min(k,duration()*hz));stop();paint();
  }
  function enter(next){
    state=next;tick=0;markCargo=false;stop();
    $('scrub').max=duration()*hz;
    if(next==='rehearse'&&!record.seen)markSeen('preview');
    $('rehearse').textContent=state==='static'?'看空演':'重看空演';
    $('run').textContent=state==='run'?'重看施工 ↻':'正式开工 →';
    prompt();paint();
  }
  function rehearse(){if(!loading){enter('rehearse');startPlay()}}
  async function launch(){
    if(loading)return;
    const n=++version;
    $('error').textContent='';
    if(!run){
      stop();busy(true);
      try{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(n!==version)return;
        const r=await simulate(level,current.plan,true);
        if(n!==version)return;
        run=r;markSeen('seen');
      }catch(e){
        if(n===version)$('error').textContent=e.message;
        return;
      }finally{if(n===version)busy(false)}
    }
    enter('run');startPlay();
  }
  function busy(value){
    loading=value;$('wait').hidden=!value;
    for(const k of ['run','play','rehearse','scrub','end','reset'])$(k).disabled=value;
  }
  function buildTracks(){
    $('tracks').replaceChildren();
    const add=(name,bars,color)=>{
      const row=document.createElement('div');row.className='track';
      const label=document.createElement('span');label.textContent=name;row.append(label);
      const bar=document.createElement('i');bar.style.setProperty('--bar',color);
      for(const [a,b] of bars){
        const span=document.createElement('b');
        span.style.left=100*a/handoff+'%';span.style.width=100*(b-a)/handoff+'%';
        span.title=name+' · '+a+'–'+b+' s';bar.append(span);
      }
      bar.append(document.createElement('em'));row.append(bar);$('tracks').append(row);
    };
    current.plan.devices.forEach((d,i)=>{
      const bars=[];
      d.path.forEach((p,j)=>{if(j&&p.slice(1).some((x,k)=>x!==d.path[j-1][k+1]))bars.push([d.path[j-1][0],p[0]])});
      add('0'+(i+1)+' '+kinds[d.kind]+(bars.length?'':' · 固'),bars.length?bars:[[0,handoff]],ink[d.kind]);
    });
    const pulse=current.plan.pulse;
    if(pulse)add('翻转 · '+pulse.level+' 档',[[pulse.at-1,pulse.at]],'#da5746');
    $('brief').textContent=(pulse?'第 '+pulse.at+' 秒翻转，红条提前一秒预告。':'')+'色条表示移动时段，标「固」的设备全程在位。';
    $('difference').hidden=!comparison;
    if(comparison)$('difference').textContent=comparison.note;
  }
  function prompt(){
    const live=state==='run';
    $('predict').hidden=live;$('outcome').hidden=!live;
    if(live)return;
    const closed=record.seen||(state==='static'&&record.preview),waiting=state==='rehearse'&&!record.ready;
    $('question').textContent=record.seen?'已看过施工':closed?'已看过机器动作':state==='static'?'看布置，能完成任务吗？':
      waiting?'留意机器怎么走':'看过空演，判断有变化吗？';
    $('choices').hidden=closed||waiting;
    mark('choices',record[state]);
    $('optional').textContent=closed?'可以重看，也可以换一个方案重新猜。':
      state==='static'?'可以先猜一次，再看机器空演。也可以直接开工。':
      waiting?'虚线是机器的路线，楼还不会倒。空演结束后可以再猜，也可以直接开工。':
      (record.static!=null?'刚才选了「'+names[record.static]+'」。':'')+'开工前可以改选。';
  }
  function summary(){
    const paired=[...records.values()].filter(r=>r.outcome!=null&&r.static!=null&&r.rehearse!=null);
    $('pairs').textContent='本页 '+paired.length+' 组前后对照';
    const rows=['static','rehearse'].map((key,i)=>{
      const correct=paired.filter(r=>r[key]===r.outcome).length;
      const unsure=paired.filter(r=>r[key]===2).length;
      return (i?'看空演后':'只看布置')+'　猜对 '+correct+'　猜错 '+(paired.length-correct-unsure)+'　看不出 '+unsure;
    });
    const changes=paired.filter(r=>r.static!==r.rehearse);
    const converted=changes.filter(r=>r.static===2);
    rows.push('改变判断 '+changes.length+' 组，其中从「看不出」变为猜对 '+converted.filter(r=>r.rehearse===r.outcome).length+
      ' 组、猜错 '+converted.filter(r=>r.rehearse!==r.outcome).length+' 组。');
    $('log').textContent=rows.join('\n');
  }
  const names=['能完成','过不了','看不出'];
  function reveal(){
    const j=run.result;
    const done=j.pass?'交付成功':'未交付';
    $('verdict').textContent=done+' · '+(level===1?j.landed?'新馆就位':'底座受阻':j.percent+'%');
    $('verdict').className=j.pass?'':'bad';
    const report=[
      '低于黄线并留在绿地的质量占 '+j.percent+'%。',
      j.landed?'四角贴合，吊装完成。':'还差 '+j.gap+' 格。红色标出挡住新馆的零件。',
      (j.crossed?'过线时装载 '+j.percent+'%。':'船未过线。')+'峰值倾角 '+j.maxTilt+'°。'
    ][level];
    if(!custom)record.outcome=j.pass?0:1;
    const votes=[record.static,record.rehearse].map(i=>names[i]??'未选');
    $('detail').textContent=report+(j.damage.length?'邻店 '+j.damage.length+' 件移位。':'邻店完好。')+
      (comparison?'\n原版'+(comparison.base.pass?'交付成功':'未交付')+' · '+(level===1?'离地 '+comparison.base.gap+' 格':comparison.base.percent+'%'):'')+
      (votes.every(x=>x==='未选')?'':'\n布置 '+votes[0]+' → 空演 '+votes[1]);
    $('events').replaceChildren();
    if(!custom)textButton('events','只换节奏',()=>{
      const {plan,note}=Yard.retime(level,index);
      load(plan,{note,base:j});
    });
    if(comparison)textButton('events','返回原版',()=>load());
    const jump=k=>{seek(k);$('speed').value='.5';startPlay()};
    if(j.damage.length)textButton('events','看邻店事故',()=>jump(j.damage[0].tick-hz));
    if(j.event)textButton('events',level===1?'看吊装':'看过线',()=>jump(j.event-1.65*hz));
    if(level===2)textButton('events','看最斜处',()=>jump(Math.max(0,j.tiltTick-hz)));
    if(level!==1&&j.accepted.length){
      const toggle=textButton('events','标出计入件',()=>{
        markCargo=!markCargo;toggle.textContent=markCargo?'隐藏标记':'标出计入件';paint();
      });
    }
    summary();
  }
  let revealed=false,markCargo=false;
  function paint(){
    if(!view)return;
    const live=state==='run',k=Math.round(tick),t=k/hz,finished=live&&k===end*hz;
    const j=live?run.result:null,poses=live?run.frames[k]:current.preview(t);
    if(!finished)markCargo=false;
    if(state==='rehearse'&&k===handoff*hz&&!record.ready){record.ready=true;prompt()}
    view.render(poses,t,state,j,markCargo);
    $('scrub').value=k;$('time').textContent=t.toFixed(2)+' / '+duration()+' s';
    $('badge').className=live?'live':'';
    $('state').textContent=live?(finished?'验收完毕':t<handoff?'施工中':['静置验收','新馆吊装','离岸验收'][level]):
      state==='static'?'静态布置':'设备空演';
    const pulse=current.plan.pulse;
    let cue='';
    if(t>=handoff&&live)cue=['等待停稳',j.event<=k?(j.landed?'底座就位':'吊装受阻'):'正在下放',j.event<=k?'货船过线':'货船离港'][level];
    if(finished)cue=j.pass?'交付成功':'未交付';
    if(live){
      const hit=j.damage.find(e=>e.tick<=k&&k-e.tick<82);
      if(hit)cue=hit.label+'移位';
    }
    if(state!=='static'&&pulse&&t>=pulse.at-1&&t<=pulse.at+.48)
      cue='翻转 '+'◆'.repeat(pulse.level)+'◇'.repeat(3-pulse.level)+(t<pulse.at?'  '+(pulse.at-t).toFixed(1)+'s':'  启动');
    $('cue').hidden=!cue;$('cue').textContent=cue;
    for(const bar of $('tracks').querySelectorAll('em')){
      bar.style.left=100*clamp(t/handoff)+'%';bar.hidden=state==='static';
    }
    $('gauge').hidden=!live;
    if(!live){revealed=false;return}
    const locked=finished||(level===2&&j.event&&k>=j.event);
    const percentage=locked?j.percent:current.live(poses)*100;
    $('meter').style.width=percentage+'%';
    $('meterText').textContent=[finished?'合格楼料':'绿地内低位','下降行程',locked&&j.crossed?'过线载料':'船舱载料'][level]+
      ' '+fmt(percentage)+'% / '+current.lot.target+'%';
    if(finished){
      if(!revealed)reveal();
    }else{
      $('verdict').className='';$('verdict').textContent=(t<handoff?'施工中':'验收中')+' · 邻店 '+j.damage.filter(d=>d.tick<=k).length+' 件移位';
      $('detail').textContent=['停稳后按绿地内的低位质量结算。','8 秒起吊车降下新楼，碰到障碍就停。',
        '船身中线过旗时，统计已留在舱内半秒的楼料。'][level]+
        (level===2?'\n当前船身倾角 '+fmt(Yard.tilt(poses.at(-1)))+'°':'');
      $('events').replaceChildren();
    }
    revealed=finished;
  }
  function load(override,compare=null){
    const plan=override||activePlan();
    const next=trial(level,plan);
    ++version;busy(false);stop();custom=!!override;current=next;run=null;
    comparison=compare;
    $('speed').value='1';
    if(!records.has(id()))records.set(id(),{});
    record=custom?{}:records.get(id());
    const {lot}=current;
    $('gauge').style.setProperty('--target',lot.target+'%');
    $('title').textContent=lot.title;$('goal').textContent=lot.goal;$('number').textContent='0'+lot.id;
    $('expense').textContent=(comparison?'节奏对照 · ':custom?'改装 · ':'')+current.cost+' 币';
    mark('levels',level);$('plans').replaceChildren();
    examples[level].forEach(([name],i)=>textButton('plans',name,()=>{index=i;load()}));
    mark('plans',index);
    $('problem').textContent='';$('error').textContent='';
    buildTracks();workshop();
    view=createView(current);enter('static');camera('orbit');summary();
  }
  function workshop(){
    $('mods').replaceChildren();
    current.plan.devices.forEach((d,i)=>{
      const row=document.createElement('div');row.className='row tweak';
      row.innerHTML='<label><input type="checkbox" checked>0'+(i+1)+' '+kinds[d.kind]+'</label>'+
        ['横移','前移','时间倍率'].map((name,j)=>'<label>'+name+'<input type="number" step="0.1" value="'+(j===2?1:0)+'"></label>').join('');
      $('mods').append(row);
    });
    $('pulse').value=current.plan.pulse?.at??1.5;$('power').value=current.plan.pulse?.level??0;
    $('json').value=JSON.stringify(current.plan,null,2);
  }
  function edit(fn){
    try{
      const plan=fn();
      if(!plan||typeof plan!=='object')throw Error('请提供带 devices 的方案对象');
      load(plan);$('stage').scrollIntoView({block:'nearest'});
    }catch(e){$('problem').textContent=e.message}
  }
  $('apply').onclick=()=>edit(()=>{
    const devices=[];
    [...$('mods').children].forEach((row,i)=>{
      const [enabled,dx,dz,scale]=row.querySelectorAll('input');
      if(!enabled.checked)return;
      if(!(scale.valueAsNumber>0))throw Error('时间倍率必须大于 0');
      const d=current.plan.devices[i];
      devices.push({...d,path:d.path.map(([t,x,y,z])=>[Yard.round(t*scale.valueAsNumber),x+dx.valueAsNumber,y,z+dz.valueAsNumber])});
    });
    return {devices,pulse:+$('power').value?{level:+$('power').value,at:$('pulse').valueAsNumber}:null};
  });
  $('import').onclick=()=>edit(()=>JSON.parse($('json').value));
  $('restore').onclick=()=>load();
  $('play').onclick=()=>playing?stop():startPlay();
  $('reset').onclick=()=>seek(0);
  $('end').onclick=()=>seek(duration()*hz);
  $('run').onclick=launch;$('rehearse').onclick=rehearse;
  $('scrub').oninput=e=>seek(+e.target.value);
  lots.forEach((lot,i)=>{
    const b=textButton('levels',lot.title,()=>{level=i;index=0;load()});
    const n=document.createElement('b');n.textContent='0'+lot.id;b.prepend(n);
  });
  [...$('choices').children].forEach((b,i)=>b.onclick=()=>{
    if(!record.seen&&state!=='run'){record[state]=i;prompt()}
  });
  for(const b of $('angles').children)b.onclick=()=>camera(b.dataset.view);
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId)){view.rotate(e.movementX,e.movementY);mark('angles',-1);paint()}
  };
  canvas.onwheel=e=>{e.preventDefault();view.zoom(e.deltaY);paint()};
  window.addEventListener('keydown',e=>{
    if(['TEXTAREA','INPUT','SELECT','SUMMARY'].includes(e.target.tagName))return;
    if(e.code==='Space')$('play').click();
    else if(['ArrowLeft','ArrowRight'].includes(e.key))seek(Math.round(tick)+(e.key==='ArrowLeft'?-1:1));
    else return;
    e.preventDefault();
  });
  new ResizeObserver(paint).observe(canvas);
  load();
})();
