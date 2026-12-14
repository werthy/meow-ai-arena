(function () {
  'use strict';
  const W=Workshop,A=W.assembly;
  const modal=document.querySelector('#editor');
  const q=id=>modal.querySelector('#'+id);
  const clone=structuredClone;
  const titles={parts:'梁板',links:'接头',axles:'轮对'};
  const names={bolt:'栓接',strut:'撑杆',spring:'弹簧',pin:'转轴'};
  const rawNames=Object.fromEntries(Object.entries(W.materials).map(([k,m])=>[k,m.label+' · '+W.stock.descriptions[k][0]]));
  // UI strings here are static. All names from drawings go through DOM
  // text and value properties, never through HTML.
  modal.innerHTML=`
  <div class="edTop">
    <h2 id="edTitle"></h2>
    <input id="edName" aria-label="作品名" maxlength="18">
    <button id="undo">撤销</button><button id="blank">从主梁开始</button>
    <button id="quit" aria-label="关闭改装台">×</button>
  </div>
  <div class="edFlex">
    <div class="board">
      <div class="edTools"><button id="side">侧视</button><button id="over">俯视</button>
        <label><input type="checkbox" id="stick" checked> 沿接面滑动</label>
        <button id="json">图纸文件</button>
      </div>
      <canvas id="sketch" aria-label="可拖动的装配草图"></canvas>
      <small>拖梁、轮心或编号挂点，每次移动 0.05 格。零件重叠时可切到俯视或从列表选择。</small>
    </div>
    <div class="inspector">
      <div id="kinds" class="edTools"></div>
      <select id="pick" aria-label="选择零件"></select>
      <div id="properties"></div>
      <div id="edBuild" class="edAdd">
        <h3>在选中的梁上加装</h3>
        <div><select id="direction" aria-label="新梁位置">
          <option value="2">上面</option><option value="1">右端</option>
          <option value="-1">左端</option><option value="-2">下面</option>
          <option value="3">靠近镜头</option><option value="-3">远离镜头</option></select>
          <button id="beamAdd">＋梁板</button><button id="axleAdd">＋轮对</button>
        </div>
        <div><select id="partner" aria-label="另一块梁"></select>
          <select id="bridge" aria-label="连接方式"><option value="strut">撑杆</option>
            <option value="spring">弹簧</option><option value="bolt">栓接</option></select>
          <button id="tieAdd">＋连接</button></div>
      </div>
      <button id="remove">移除此件</button>
    </div>
  </div>
  <div id="source" hidden>
    <div class="edTools">
      <button id="showPlan">返回装配</button><button id="upload">载入 JSON</button>
      <button id="download">下载图纸</button><input id="file" type="file" accept="application/json,.json" hidden>
    </div>
    <textarea id="data" spellcheck="false" aria-label="JSON 图纸"></textarea>
    <small>坐标依次为右、上、近，尺寸用全长。所有驱动同时启动。返回装配时保留有效的编辑。</small>
  </div>
  <div class="edBase"><div id="feedback" role="status"></div>
    <button id="edApply" class="primary">装上试车</button>
  </div>`;
  const form=q('properties'),drawing=q('sketch'),raw=q('data');
  let d,original,active,stack,topView,drag,commit,grid,code;
  const msg=(text,fail=false)=>{
    q('feedback').textContent=text;
    q('feedback').classList.toggle('invalid',fail);
  };
  const prior=()=>({design:clone(d),selected:active.slice()});
  function remember(snapshot) {
    stack.push(snapshot);
    if (stack.length>50) stack.shift();
    q('undo').disabled=false;
  }
  function check() {
    try {
      const design=code?W.parse(raw.value):d;
      const mass=W.validate(design);
      msg('可以试车　'+design.parts.length+' 块梁板 · '+design.links.length+' 个接头 · 质量 '+mass.toFixed(2));
      q('edApply').disabled=false;
      q('download').disabled=false;
      return design;
    } catch(e) {
      msg(e.message,true);
      q('edApply').disabled=true;
      q('download').disabled=true;
    }
  }
  function change(action) {
    const copy=prior();
    try {
      const next=action();
      if (Array.isArray(next)) active=next;
      if (JSON.stringify(copy.design)!==JSON.stringify(d)) remember(copy);
      render();
    } catch(e) {
      d=copy.design;active=copy.selected;render();msg(e.message,true);
    }
  }
  function label(text) {
    const l=document.createElement('label');l.textContent=text;form.append(l);
    return l;
  }
  function group(caption) {
    const b=document.createElement('div');b.className='inputs';
    const text=document.createElement('span');text.textContent=caption;b.append(text);form.append(b);return b;
  }
  function number(box,name,value,apply,step=0.05) {
    const el=document.createElement('input');el.type='number';el.step=step;
    el.value=A.tidy(value);el.setAttribute('aria-label',name);
    el.onchange=()=>{
      if (el.value===''||!Number.isFinite(el.valueAsNumber)||Math.abs(el.valueAsNumber)>100) {
        el.value=A.tidy(value);return;
      }
      const n=el.valueAsNumber;
      change(()=>{apply(n)});
    };
    box.append(el);
  }
  function fields(name,v,apply) {
    const g=group(name);
    v.forEach((n,k)=>number(g,name+' '+'XYZ'[k],n,x=>apply(k,x),0.01));
  }
  function options(name,pairs,value,apply) {
    const el=document.createElement('select');el.setAttribute('aria-label',name);
    for (const [key,t] of Object.entries(pairs)) el.add(new Option(t,key));
    el.value=value;
    el.onchange=()=>change(()=>{apply(el.value)});
    label(name).append(el);
  }
  function tip(text) {
    const el=document.createElement('small');el.textContent=text;form.append(el);
  }
  function properties() {
    const [type,i]=active,b=d[type][i];
    form.replaceChildren();
    q('edBuild').hidden=type!=='parts';
    q('remove').disabled=type==='parts'&&d.parts.length===1;
    if (type==='parts') {
      options('材质',rawNames,b.material,m=>{b.material=m});
      form.append(W.stock.card(W.materials,b));
      fields('中心 XYZ',b.at,(k,n)=>{
        const v=[0,0,0];v[k]=n-b.at[k];
        A.slide(d,i,v,q('stick').checked);
      });
      fields('尺寸 XYZ',b.size,(k,n)=>{if(n>=0.14)A.resize(d,i,k,n)});
      if (i>0) {
        const star=document.createElement('button');
        star.textContent='设为星标主梁';
        star.onclick=()=>change(()=>{d.parts.unshift(...d.parts.splice(i,1));return ['parts',0]});
        form.append(star);
      } else tip('★ 第一块梁携带星标。改尺寸时检查相邻梁的位置。');
      const sel=q('partner');
      sel.replaceChildren();
      d.parts.filter(a=>a!==b).forEach(a=>sel.add(new Option(a.id,a.id)));
      q('tieAdd').disabled=!sel.options.length;
      return;
    }
    if (type==='axles') {
      fields('轴心 XY',b.at,(k,n)=>{b.at[k]=n});
      number(group('半径'), '轮子半径', b.radius,n=>{b.radius=n},0.01);
      number(group('转速'), '轮轴转速', b.speed,n=>{b.speed=n},0.5);
      tip('半径 0.22 至 1.25，转速 −24 至 24 rad/s。正转向右，0 为从动轮。轴心需落在支座内。');
      return;
    }
    options('接法',names,b.kind,k=>A.kind(d,i,k));
    fields(b.q?'挂点 A':'接点 XYZ',b.p,(k,n)=>{b.p[k]=n});
    if (b.q) {
      fields('挂点 B',b.q,(k,n)=>{b.q[k]=n});
      tip('两个挂点分别放在两块梁上。弹簧能拉也能压。撑杆更硬，两者都可拉断。');
    } else if (b.kind==='pin') {
      number(group('转速'),'转轴速度',b.speed,n=>{b.speed=n},0.1);
      options('限位',{full:'可整圈转',limit:'限制角度'},b.limits?'limit':'full',v=>{b.limits=v==='limit'?[0,1.5]:null});
      if (b.limits) {
        const box=group('范围 rad');
        number(box,'最小角度',b.limits[0],n=>{b.limits[0]=n},0.01);
        number(box,'最大角度',b.limits[1],n=>{b.limits[1]=n},0.01);
      }
      tip('速度 −6 至 6 rad/s，0 是自由轴。朝向观众，逆时针为正。把轴放在接面边缘，留出旋转的地方。');
    } else tip('接点需在两块梁的公共面上。受力或弯矩太大时，栓接头会脱开。');
  }
  function paint() {
    if (!code&&modal.open&&drawing.clientWidth) grid=W.plan(drawing,d,active,topView);
  }
  function render() {
    q('edName').value=d.name;
    q('undo').disabled=!stack.length||code;
    q('blank').disabled=q('edName').disabled=code;
    q('source').hidden=!code;
    modal.querySelector('.edFlex').hidden=code;
    if (code) {check();return}
    q('side').setAttribute('aria-pressed',String(!topView));
    q('over').setAttribute('aria-pressed',String(topView));
    q('kinds').replaceChildren();
    for (const [type,label] of Object.entries(titles)) {
      const b=document.createElement('button');b.textContent=label+' '+d[type].length;
      b.disabled=!d[type].length;
      b.setAttribute('aria-pressed',String(active[0]===type));
      b.onclick=()=>{active=[type,0];render()};
      q('kinds').append(b);
    }
    const [type,i]=active;
    const sel=q('pick');
    sel.replaceChildren();
    d[type].forEach((b,j)=>{
      const text=type==='parts'?(j?'':'★ ')+b.id:
        type==='links'?names[b.kind]+' · '+b.a+' – '+b.b:'装在 '+b.on+' · x = '+b.at[0];
      sel.add(new Option((j+1)+'　'+text,j));
    });
    sel.value=i;
    properties();
    check();
    paint();
  }
  q('pick').onchange=e=>{active[1]=+e.target.value;render()};
  q('side').onclick=()=>{topView=false;render()};
  q('over').onclick=()=>{topView=true;render()};
  q('edName').onchange=e=>change(()=>{d.name=e.target.value});
  q('undo').onclick=()=>{
    const snapshot=stack.pop();
    if (snapshot) {d=snapshot.design;active=snapshot.selected;render()}
  };
  q('beamAdd').onclick=()=>change(()=>{
    if (d.parts.length>=24) throw Error('梁板已装满');
    return A.newPart(d,active[1],+q('direction').value);
  });
  q('axleAdd').onclick=()=>change(()=>{
    if (d.axles.length>=6) throw Error('轮对已装满');
    return A.newAxle(d,active[1]);
  });
  q('tieAdd').onclick=()=>change(()=>{
    if (d.links.length>=42) throw Error('接头已装满');
    return A.newLink(d,active[1],q('partner').value,q('bridge').value);
  });
  q('remove').onclick=()=>change(()=>A.erase(d,...active));
  q('blank').onclick=()=>change(()=>{d=A.blank();return ['parts',0]});
  q('quit').onclick=()=>modal.close();
  q('edApply').onclick=()=>{
    const design=check();
    if (!design) return;
    if (design.name===original) design.name=design.name.slice(0,14)+' · 改';
    commit(design);
    modal.close();
  };
  drawing.onpointerdown=e=>{
    if (!grid) return;
    const target=grid.hit(e.offsetX,e.offsetY);
    if (!target) return;
    active=[target.type,target.i];
    drag={target,x:e.clientX,y:e.clientY,old:prior()};
    drawing.setPointerCapture(e.pointerId);
    render();
  };
  drawing.onpointermove=e=>{
    if (!drag) {
      drawing.style.cursor=grid?.hit(e.offsetX,e.offsetY)?'grab':'default';
      return;
    }
    drawing.style.cursor='grabbing';
    const {target:{type,i,point},x,y,old}=drag;
    const delta=[0,0,0];
    const snap=n=>Math.round(n/grid.scale*20)/20;
    delta[0]=snap(e.clientX-x);
    delta[grid.k]=snap(e.clientY-y)*grid.sign;
    d=clone(old.design);
    const shift=p=>p.map((n,k)=>A.tidy(n+delta[k]));
    if (type==='parts') A.slide(d,i,delta,q('stick').checked);
    if (type==='axles') d.axles[i].at=shift(d.axles[i].at);
    if (type==='links'&&point) A.moveEye(d,i,point,shift(d.links[i][point]));
    check();paint();
  };
  drawing.onpointerup=drawing.onlostpointercapture=drawing.onpointercancel=()=>{
    if (!drag) return;
    if (JSON.stringify(d)!==JSON.stringify(drag.old.design)) remember(drag.old);
    drag=null;render();
  };
  q('json').onclick=()=>{raw.value=JSON.stringify(d,null,2);code=true;render()};
  raw.oninput=()=>check();
  q('showPlan').onclick=()=>{
    const updated=check();
    if (!updated) {
      code=false;render();
      msg('图纸有误，保留改动前的装配。',true);
      return;
    }
    code=false;
    change(()=>{d=updated;return ['parts',0]});
  };
  q('upload').onclick=()=>q('file').click();
  q('file').onchange=async()=>{
    const f=q('file').files[0];
    if (!f) return;
    q('file').value='';
    if (f.size>128000) return msg('文件过大，图纸上限为 32000 字',true);
    try {raw.value=await f.text();check()} catch(e) {msg(e.message,true)}
  };
  q('download').onclick=()=>{
    const updated=check();
    if (!updated) return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(updated,null,2)],{type:'application/json'}));
    a.download='machine.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  new ResizeObserver(()=>paint()).observe(drawing);
  W.openEditor=(design,side,submit)=>{
    d=clone(design);original=d.name;
    active=['parts',0];stack=[];topView=false;code=false;drag=null;commit=submit;
    q('edTitle').textContent=side+' · 改装台';
    q('direction').value='2';q('stick').checked=true;q('bridge').value='strut';
    modal.showModal();render();
  };
})();
