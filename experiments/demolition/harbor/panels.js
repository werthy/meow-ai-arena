(function(){
  'use strict';
  const {players,hidden}=PortCup;
  const boards=[hidden,Port.maps,Port.maps],modes=['隐藏赛','练习赛','设计试验'];
  const $=id=>document.getElementById(id);
  const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
  function button(parent,text,action){
    const b=make('button',text);b.onclick=action;
    (typeof parent==='string'?$(parent):parent).append(b);return b;
  }
  function select(id,i){
    [...$(id).children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  }
  function source(pool,map,k){
    if(pool===2){
      const [label,plan]=Port.gallery[map][k];
      return {plan,label,model:label,kind:'手工对照'};
    }
    const p=players[k],{plan,result}=p.rounds[pool===1?map:map+Port.maps.length];
    return {plan,label:p.id+' 席',model:p.model,kind:pool?'公开作品':'赛时交卷',expected:result};
  }
  const symbols=[
    'M4 16V7h5v9m0-9V4h5v12M2 16h12m2-5h6l-2 5h-4M2 20q3-2 6 0t6 0 6 0',
    'M2 10l10-6 10 6v10H2zm5 10v-8h10v8m-10-4h10',
    'M3 19l15-14m-6 0h6v6M3 6h4V2M21 14v7h-6',
    'M2 11q3-3 6 0c6 5 6-7 11-6l3 2m-20 9q3-2 6 0t6 0 7 0M2 20q3-2 6 0t6 0 7 0',
    'M1 11h9l-2 5H3zm13 0h9l-2 5h-5zM5 11V5h3v6m9 0V5h3v6M2 20q3-2 6 0t6 0 7 0'
  ];
  function maps(pool,map,go){
    select('pool',pool);$('stops').replaceChildren();
    boards[pool].forEach((s,i)=>{
      const b=button('stops','',()=>go(i));
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>';
      b.append(make('b','0'+(i+1)),make('span',s.name));
    });
    select('stops',map);
  }
  function header(s,pool,map,seat,ref,site,edition,onMap,onSeat){
    maps(pool,map,onMap);
    $('round').textContent=modes[pool]+' / 0'+(map+1);$('title').textContent=s.name;
    $('goal').textContent='10 秒装船，过线运到 60%'+(s.boats.length===2?'，每船至少 15%':'')+
      (s.lot?'，腾空黄框地基':'')+'，保护两店。';
    $('weather').textContent=(s.wave===0?'平水':s.wave>3?'大浪':'起伏浪')+' · '+(s.boats.length===2?'双船':s.boats[0].w<10?'小船':'货船');
    $('weather').className=s.wave>3?'rough':'';
    $('seats').replaceChildren();
    for(let k=0;k<3;k++)button('seats',source(pool,map,k).label,()=>onSeat(k));
    select('seats',seat);
    $('author').textContent=pool===2?'对照方案':'参赛作品';
    $('model').textContent=ref.model;
    $('tag').textContent=edition||ref.kind;
    $('cost').textContent=site.cost+' 币';
  }
  function tracks(site){
    $('tracks').replaceChildren();
    const ink={ram:'#e4951f',guide:'#9874be',belt:'#008d8b',grab:'#df662b',flip:'#db423e'};
    const rows=site.tools.map(tool=>{
      const row=make('div');row.className='track';
      const label=make('span',tool.kind==='flip'?'爆破 '+tool.level+' 档':Port.names[tool.kind]);
      label.prepend(make('b','0'+(tool.index+1)));
      const bar=make('i'),tick=make('em');
      bar.style.setProperty('--color',ink[tool.kind]);
      for(const [a,b] of tool.bars){
        const segment=make('b');
        segment.style.left=a*10+'%';segment.style.width=(b-a)*10+'%';
        segment.title=Port.round(a)+'–'+Port.round(b)+' 秒 · '+tool.cost+' 币';
        bar.append(segment);
      }
      bar.append(tick);row.append(label,bar);$('tracks').append(row);
      return {row,tool,tick};
    });
    if(!rows.length)$('tracks').textContent='没有设备';
    const note=site.flip?'红条是爆破预告，亮起 '+site.flip.level+' 格代表 '+site.flip.level+' 档。':
      site.tools.some(t=>t.kind==='grab')?'抓斗靠两片斗爪兜住楼料，途中也可能松脱。':
      site.tools.some(t=>t.kind==='belt')?'绿色箭头指向传送带运料的方向。':'每支推臂伸出一次，随后自动收回。';
    $('narration').textContent=rows.length?note:'可以用空场检查船体过浪。';
    return (phase,t)=>{
      for(const {row,tool,tick} of rows){
        tick.hidden=phase==='static'||t>10;
        tick.style.left=Port.clamp(t/10)*100+'%';
        row.classList.toggle('hot',!tick.hidden&&tool.bars.some(([a,b])=>t>=a&&t<=b));
      }
    };
  }
  function workshop(plan,apply){
    $('json').value=JSON.stringify(plan,null,2);$('adjust').replaceChildren();$('problem').textContent='';
    const controls=plan.map((d,index)=>{
      const row=make('div');row.className='row tune';
      const keep=make('input');keep.type='checkbox';keep.checked=true;
      const title=make('label','0'+(index+1)+' '+Port.names[d.kind]);title.prepend(keep);row.append(title);
      const inputs=[];
      function add(label,value,action,step=.1){
        const l=make('label',label),v=make('input');
        v.type='number';v.value=Port.round(value);v.step=step;
        inputs.push(q=>{
          if(!Number.isFinite(v.valueAsNumber))throw Error('请输入有效数字');
          if(v.valueAsNumber!==Port.round(value))action(q,v.valueAsNumber);
        });
        l.append(v);row.append(l);
      }
      const prop=(label,key,def,step)=>add(label,d[key]??def,(q,v)=>q[key]=v,step);
      if(d.kind==='ram'){
        prop('开始','at',1);prop('方向 °','angle',0,1);prop('行程','stroke',4.8);
        prop('前进用时','duration',1.4);prop('中心高度','y',(d.height??3)/2+.05);
      }else if(d.kind==='belt'){
        prop('带速','speed',5.4);prop('宽度','width',6.5);prop('启动','at',0);
        add('末端 x',d.to[0],(q,x)=>q.to[0]=x);
      }else if(d.kind==='grab'){
        add('卸料横移',0,(q,v)=>q.path.forEach(p=>{if(p[3]>0)p[1]+=v}));
        add('卸料前移',0,(q,v)=>q.path.forEach(p=>{if(p[3]>0)p[3]+=v}));
        add('时间倍率',1,(q,v)=>q.path.forEach(p=>p[0]*=v));
        prop('斗深','depth',5.6);
      }else if(d.kind==='guide'){
        prop('位置 x','x');prop('位置 z','z');prop('方向 °','angle',0,1);
      }else{
        prop('触发时间','at');prop('档位','level',1,1);
      }
      $('adjust').append(row);
      return ()=>{if(keep.checked){const q=structuredClone(d);inputs.forEach(f=>f(q));return q}};
    });
    const edit=fn=>{
      try{
        apply(fn());$('stage').scrollIntoView({block:'nearest'});
      }catch(e){$('problem').textContent=e.message}
    };
    $('apply').onclick=()=>edit(()=>controls.map(fn=>fn()).filter(Boolean));
    $('empty').onclick=()=>edit(()=>[]);
    $('loadPlan').onclick=()=>edit(()=>JSON.parse($('json').value));
  }
  function ranking(jump){
    const parent=$('ranking');parent.replaceChildren();
    for(const pool of [0,1]){
      const table=make('table'),head=make('tr');
      head.append(make('th',modes[pool]),...boards[pool].map(s=>make('th',s.name)),make('th','合计'));
      table.append(head);
      const field=pool?'practice':'total';
      const order=players.slice().sort((a,b)=>b[field]-a[field]);
      for(const p of order){
        const row=make('tr');row.append(make('th',p.id+' · '+p.model));
        boards[pool].forEach((s,i)=>{
          const td=make('td'),j=p.rounds[pool?i:i+5].result;
          const b=button(td,j.score.toFixed(2),()=>{jump(pool,i,players.indexOf(p));$('board').close()});
          b.className=j.pass?'':'bad';b.title=(j.pass?'交付成功':'未交付')+' · 运到 '+j.after+'%';
          row.append(td);
        });
        row.append(make('th',p[field].toFixed(2)));table.append(row);
      }
      parent.append(table);
    }
    $('footnote').textContent='绿色为交付成功，红色为未交付。公开试跑 '+players.map(p=>p.id+' 席 '+p.attempts+' 次').join('，')+'。每个模型仅有一次交卷。';
  }
  Object.assign(Port,{panels:{$,button,select,source,header,tracks,workshop,ranking,boards}});
})();
