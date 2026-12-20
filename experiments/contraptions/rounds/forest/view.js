(function(){
  'use strict';
  const S=Bay.forestLab,A=Bay.forestArt,bench=Bay.bench;
  const $=id=>document.getElementById(id),canvas=$('main'),hash=location.hash.slice(1).split('/');
  const samples=S.samples().map((s,i)=>({...s,id:['normal','heavy','turn','quay','7','16','29'][i]}));
  const presets=samples.map(s=>({...s,changes:S.conditions(s.changes)}));
  const same=(a,b)=>Object.keys(S.fields).every(k=>a[k]===b[k]);
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const names={truck:'跟车',log:'看原木',dock:'看泊位',top:'俯视'};
  const orbit={yaw:0,tilt:0,zoom:1};
  let mode='truck',viewer,map,update,run,rig=null,scenario,limit=120,tick=0,last=0,fraction=0;
  let playing=false,busy=false,session=null,drag=null;
  const cache=new Map(),steps=[];
  function status(msg){
    $('error').textContent=msg;$('error').hidden=!msg;
  }
  function controls(){
    for(const id of ['case','edit','setup','run','rules'])$(id).disabled=busy||!run;
    for(const id of ['play','time','rate','detail'])$(id).disabled=busy||!run?.design;
    for(const b of $('rigs').children)b.disabled=busy;
    if($('moments'))$('moments').disabled=busy;
    for(const [i,b] of steps.entries())b.disabled=busy||!run?.result.marks?.[i];
    $('cover').hidden=!busy;
    $('focus').disabled=$('reset').disabled=busy;
  }
  function syncURL(){
    if(!run||!bench)return;
    const config=scenario.id==='custom'?'/'+Object.values(scenario.changes).join(','):'';
    const next=rig?rig+'/'+scenario.id+'/'+(tick/run.fps).toFixed(2)+config:'';
    if(!next)return;
    try{history.replaceState(null,'','#'+next)}catch{}
  }
  function pause(){
    playing=false;$('play').textContent='▶';$('play').setAttribute('aria-label','播放');syncURL();
  }
  function end(){return run.result.step?Math.ceil(run.result.step/3):run.ticks}
  function seek(n){
    if(!run||busy)return;
    pause();tick=clamp(Math.round(n),0,end());draw();syncURL();
  }
  function timing(){
    const t=tick/run.fps,seconds=end()/run.fps;
    $('time').value=t;$('time').style.setProperty('--pct',100*t/seconds+'%');
    $('clock').textContent=t.toFixed(2);
  }
  function redraw(){
    if(!run)return;
    if(!run.design||mode==='dock'||mode==='log'){
      const boat=mode==='dock'||mode==='log'&&run.meters[tick].logX>95;
      $('place').textContent=boat?'东港驳船':run.design?'原木位置':'北坡林场';
    }
    update(tick);
    viewer.draw(tick,A.camera(run,tick,canvas.clientWidth/canvas.clientHeight,mode,orbit));
  }
  function draw(){
    redraw();map(run,tick);
    if(!run.design)return;
    timing();
    const m=run.meters[tick],n=m.phase,[x,,z]=Bay.point(run,tick);
    if(mode!=='dock'&&mode!=='log')$('place').textContent=x>94?'东港驳船':x>=72?'东港栈桥':x>58?'港区大道':z< -44?'北坡林场':'北坡山路';
    const phases=[m.cut?'锯切树根　'+Math.floor(m.cut*100)+'%':run.entry.saw?'让锯条贴紧树根':'撞倒或锯断标记树',m.landed?'把落地的原木托上车':'等待原木落地',
      m.held?'沿山路把原木运到东港':'检查原木是否滑落','卸入船舱，脱离并停稳','空车回到出发圈','全程验收通过'];
    $('step').textContent=n===5?'05 / 05':'0'+(n+1)+' / 05';
    $('cue').textContent=(rig&&bench?.hint(rig,scenario.id,tick))||phases[n];
    $('speed').textContent=m.speed.toFixed(2);
    $('home').textContent=m.homeDistance.toFixed(1);
    $('carry').textContent=m.carry.toFixed(1);
    $('cargo').textContent=m.aboard?'船上停稳':m.held?'车上承载':n===0?(m.cut?'锯切 '+Math.floor(m.cut*100)+'%':'尚未采伐'):
      !m.landed?'正在倒下':n>=4?'离开验收区':n===3?'等待停稳':'未承载';
    for(const [i,b] of steps.entries()){
      b.classList.toggle('past',n>i);
      b.classList.toggle('active',n===i||n===5&&i===4);
    }
  }
  function advance(now){
    if(!playing)return;
    fraction+=Math.min(.25,(now-last)/1000)*run.fps*Number($('rate').value);
    last=now;const next=Math.floor(fraction);
    if(next>0){fraction-=next;tick=Math.min(end(),tick+next);draw()}
    if(tick>=end())pause();else session=requestAnimationFrame(advance);
  }
  function play(){
    if(busy||!run?.design)return;
    if(playing){pause();return}
    if(tick>=end())seek(0);
    $('play').textContent='Ⅱ';$('play').setAttribute('aria-label','暂停');
    playing=true;last=performance.now();fraction=0;
    cancelAnimationFrame(session);session=requestAnimationFrame(advance);
  }
  function settings(){
    const c=run.scenario;
    const data=[['出发点',[c.startX,c.startZ].join(' , ')+'　'+c.heading+'°'],
      ['标记树',[c.treeX,c.treeZ].join(' , ')],['原木质量',c.mass.toFixed(2)],['泊位 Z',c.berth.toFixed(2)]];
    $('settings').replaceChildren(...data.map(([label,value])=>{
      const line=document.createElement('div'),b=document.createElement('b');
      b.textContent=value;line.append(label,b);return line;
    }));
    const name=run.design?.name;
    $('name').textContent=name||'空场勘察';
    $('place').textContent=mode==='dock'?'东港驳船':'北坡林场';
    $('edit').textContent=name?'图纸与报价':'导入图纸';
    $('run').textContent=name?'重跑':'试跑';
    $('role').textContent=rig?'主办方校准':'本地试车';
    $('sceneName').textContent=scenario.name;
    for(const b of $('rigs').children){
      b.classList.toggle('selected',b.dataset.rig===rig);
      b.setAttribute('aria-pressed',String(b.dataset.rig===rig));
    }
    $('case').value=scenario.id;
    $('dots').replaceChildren();
    if(!name){
      $('note').textContent='橙环标记的是要采的树。可以先调整开局勘察场地，再导入自己的机器和驾驶程序。';
      $('end').textContent='—';return;
    }
    const p=S.report(run),seconds=end()/run.fps;
    $('cost').textContent=p.price+' / 100 币';
    $('verdict').textContent=p.partial?'截短练习':'整趟成绩';
    $('points').textContent=p.score.points+' / 5';
    $('note').textContent=(p.partial?'调试 '+p.limit+' 秒。':'')+p.note+(p.score.points===5?'，往返 '+p.seconds.toFixed(2)+' 秒。':'。');
    $('time').max=seconds;$('end').textContent=+seconds.toFixed(2)+' s';
    for(const [i,b] of steps.entries()){
      const value=p.marks[i];
      b.querySelector('small').textContent=value!==undefined?value.toFixed(2)+' s':'未完成';
      if(value!==undefined){
        const dot=document.createElement('i');dot.style.left=(100*value/seconds)+'%';$('dots').append(dot);
      }
    }
  }
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  async function simulate({entry=run?.entry,id=rig,scene=scenario,duration=limit,at=tick,force=false}={}){
    if(busy)return;
    pause();busy=true;status('');controls();
    $('loading').textContent=entry?'准备试跑':'勘察北坡林场';$('progress').value=0;
    try{
      await frame();
      const key=JSON.stringify([entry,scene.changes,duration]);
      let r=cache.get(key);
      if(!r||force){
        if(!entry)r=await S.preview(scene.changes);
        else r=await S.run(entry,scene.changes,{record:true,limit:duration,progress:async p=>{
          $('loading').textContent='模拟 '+Math.round(p*duration)+' / '+duration+' 秒';
          $('progress').value=p;
          await frame();
        }});
        if(cache.size>=4)cache.delete(cache.keys().next().value);
        cache.set(key,r);
      }
      viewer.load(r,0,undefined,(k,r,poses)=>{update=A.decorate(k,r,poses)});
      run=r;scenario=scene;limit=duration;rig=id;
      tick=run.design?clamp(Math.round(at),0,end()):0;
      settings();draw();syncURL();
    }catch(e){
      status('无法试跑。'+e.message);
      if(scenario)$('case').value=scenario.id;
    }finally{busy=false;controls()}
  }
  function resetCamera(){
    mode='truck';$('focus').textContent=names[mode];Object.assign(orbit,{yaw:0,tilt:0,zoom:1});if(run)draw();
  }
  function setup(){
    for(const s of presets)$('case').append(new Option(s.name,s.id));
    const custom=new Option('自定义','custom');custom.disabled=true;$('case').append(custom);
    $('case').onchange=()=>simulate({scene:presets.find(s=>s.id===$('case').value)});
    $('run').onclick=()=>{if(!run.design)$('edit').click();else simulate({at:0,force:true})};
    $('play').onclick=play;
    $('time').oninput=()=>seek(+$('time').value*run.fps);
    for(let i=0;i<5;i++){
      const b=document.createElement('button'),index=document.createElement('span'),when=document.createElement('small');
      index.textContent='0'+(i+1);when.textContent='—';
      b.append(index,S.phases[i+1],when);b.disabled=true;
      b.title='从验收前约两秒开始看';
      b.onclick=()=>seek(Math.ceil(run.result.marks[i]/3)-Math.round(run.fps*1.8));
      $('steps').append(b);steps.push(b);
    }
    if(bench){
      $('rigs').hidden=false;
      const menu=document.createElement('select');
      menu.id='moments';menu.setAttribute('aria-label','选看片段');
      const first=new Option('选看片段','');first.disabled=true;menu.append(first);
      bench.moments.forEach(([label],i)=>menu.append(new Option(label,i)));
      menu.value='';
      menu.onchange=()=>{
        const [,id,scene,t]=bench.moments[+menu.value];menu.value='';resetCamera();
        simulate({entry:bench.design(id),id,scene:presets.find(s=>s.id===scene),duration:120,at:t*60});
      };
      $('rigs').after(menu);
      for(const [id,label] of bench.choices){
        const b=document.createElement('button');b.textContent=label;b.dataset.rig=id;
        b.onclick=()=>simulate({entry:bench.design(id),id,duration:120});
        $('rigs').append(b);
      }
    }
    Bay.forestInputs({pause,current:()=>run,
      change:c=>simulate({scene:presets.find(s=>same(c,s.changes))||{id:'custom',name:'自定义',changes:c}}),
      load:(entry,duration)=>simulate({entry,duration,id:null,at:0})});
    $('focus').onclick=()=>{
      mode=({truck:'log',log:'dock',dock:'top',top:'truck'})[mode];$('focus').textContent=names[mode];draw();
    };
    $('reset').onclick=resetCamera;
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
    canvas.onpointermove=e=>{
      if(!drag)return;
      orbit.yaw-=(e.clientX-drag[0])*.008;orbit.tilt=clamp(orbit.tilt+(e.clientY-drag[1])*.006,-1,.95);
      drag=[e.clientX,e.clientY];redraw();
    };
    canvas.onlostpointercapture=()=>{drag=null};
    canvas.onwheel=e=>{
      e.preventDefault();orbit.zoom=clamp(orbit.zoom*Math.exp(e.deltaY*.001),.45,4);redraw();
    };
    document.addEventListener('keydown',e=>{
      if($('modal').open||busy||!run?.design||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select'))return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)play()}
      else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault();seek(tick+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?run.fps:1));
      }
    });
    new ResizeObserver(redraw).observe(canvas);
    window.addEventListener('pagehide',pause);
  }
  try{
    setup();
    viewer=Bay.viewer(canvas);map=Bay.forestOverview($('map'),viewer.overview,seek);
    const id=bench?(bench.choices.some(([id])=>id===hash[0])?hash[0]:'high'):null;
    let scene=presets.find(s=>s.id===hash[1])||presets[0];
    if(bench&&hash[1]==='custom'&&hash[3]){
      const values=hash[3].split(',').map(Number);
      const changes=S.conditions(Object.fromEntries(Object.keys(S.fields).map((k,i)=>[k,values[i]])));
      scene={id:'custom',name:'自定义',changes};
    }
    simulate({entry:bench?.design(id),id,scene,at:60*(Number(hash[2])||0)});
  }catch(e){$('cover').hidden=true;status('试车台启动失败。'+e.message)}
})();
