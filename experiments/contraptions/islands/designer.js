(function () {
  'use strict';
  const I=Workshop,Y=I.yard,{$,el,button,choice,format,download}=I.ui;
  const catalog=Y.catalog();
  const copy=structuredClone;
  const dialog=$('designer');
  const snap=(track,index,n,d=null)=>({
    id:'studio',track,index:Math.max(0,index),n:n??catalog[Math.max(0,index)].start,level:0,custom:!!d,
    d:d||I.sample(catalog[index].from,catalog[index].index,n),reference:false,rule:null,off:false,safe:false
  });
  function pattern(key,first=false) {
    const spec=Y.normalize(Y.patterns[key]()),[from,n,index=0]=Y.demos[key];
    if (first&&spec.goal==='hitch') {
      const i=catalog.findIndex(p=>p.from==='ride'&&p.index===0);
      return snap(spec,i,catalog[i].solutions[1]);
    }
    return snap(spec,catalog.findIndex(p=>p.from===from&&p.index===index),n);
  }
  function resume(saved) {
    try {
      const track=Y.normalize(saved.spec),index=saved.index,s=catalog[index],n=saved.n;
      if (index===-1) return snap(track,-1,null,I.desk.blank(track.kit));
      if (Number.isInteger(index)&&s&&Number.isFinite(n)&&n>=s.min&&n<=s.max&&
          (!s.choices||Number.isInteger(n))) {
        const r=snap(track,index,n);
        I.validate(r.d);return r;
      }
      return snap(track,-1,null,I.desk.blank(track.kit));
    } catch {return pattern('lock')}
  }
  function open(a) {
    const existing=a.id==='studio',current=copy(a.d);
    const start=existing?{track:{...a.site.spec,kit:a.kit},index:a.index,n:a.n}:resume(a.lastTrack);
    const first=Y.normalize(start.track);
    let state={map:first,selected:first.sections.length?0:-1,plan:existing?'carry':start.custom?'blank':'base',
      base:(existing?a.custom:start.custom)?-1:start.index,n:start.n};
    let drag=null,targets=[];
    const undo=[],redo=[];
    dialog.innerHTML=[
      '<div class="dialogTop"><h2 id="yardHeading" data-i="cubes">造关</h2>',
      '<div class="row" id="mapHistory"></div><span class="filler"></span>',
      '<button id="yardExit" class="circle" aria-label="关闭造关" data-i="close" data-dismiss></button></div>',
      '<div class="yardGrid"><div class="routeBoard">',
      '<div class="row routeLine"><select id="templates" aria-label="底图和本地存档"></select>',
      '<button id="templateUse" data-i="map">装入底图</button><span class="filler"></span>',
      '<label id="terrainChoice"><span>地形</span> <select id="terrain" aria-label="地形"><option value="road">陆地</option><option value="water">水面</option></select></label></div>',
      '<div class="routeSheet"><canvas id="draftCourse" aria-label="侧面示意图。点选路段，左右拖动换位"></canvas></div>',
      '<div class="row routeLine" id="segmentOrder"></div>',
      '<div id="selectedTile"><div id="tileSettings"></div><small id="tileNote"></small></div>',
      '<div class="row routeLine"><h3 id="paletteHead">接一段</h3><small id="tileCount"></small>',
      '<span class="filler"></span><small>金色为必经机关</small></div>',
      '<div id="tiles"></div></div>',
      '<section id="goalPanel"><label class="setting">关卡名<input id="courseName" maxlength="20"></label>',
      '<label class="setting">任务<select id="objective"></select></label>',
      '<div id="goalSettings"></div><div id="tileRules"></div>',
      '<p id="missionNote"></p><label id="trialLabel">试用机器<select id="pilot"></select></label>',
      '<small id="testInfo"></small></section></div>',
      '<div id="designerMessage" role="status" hidden></div>',
      '<div class="dialogBottom"><input id="courseFile" type="file" accept=".json,application/json" hidden>',
      '<button id="courseOpen" data-i="open">导入</button><button id="courseExport" data-i="send">下载关卡</button>',
      '<button id="courseSave" data-i="save">存底图</button><span class="filler"></span>',
      '<small>自制关只做练习</small><button id="courseRun" data-i="flag" class="primary">进入试验场</button></div>'
    ].join('');
    I.ui.decorate(dialog);
    const canvas=$('draftCourse');
    const say=(s,warn=false)=>{
      $('designerMessage').hidden=!s;
      $('designerMessage').textContent=s;
      $('designerMessage').classList.toggle('alert',warn);
    };
    function currentPlan() {
      const {map,plan,base,n}=state;
      if (plan==='carry'&&existing&&!a.custom) return snap(map,a.index,a.n);
      if (plan==='carry') return snap(map,0,null,current);
      if (plan==='blank') return snap(map,-1,null,I.desk.blank(map.kit));
      if (plan==='base') return snap(map,base,n);
      const i=Number(plan);
      return snap(map,i,catalog[i].start);
    }
    function preview() {
      if (!dialog.open) return;
      targets=Y.sketch(canvas,state.map,currentPlan().d,state.selected,drag?.to);
    }
    function close() {
      dialog.close();
    }
    function iconButton(title,art,run) {
      const b=button('',run,'circle',art);
      b.title=title;b.setAttribute('aria-label',title);return b;
    }
    const back=iconButton('撤销造关','undo',()=>restore(undo,redo));
    const next=iconButton('重做造关','redo',()=>restore(redo,undo));
    $('mapHistory').append(back,next);
    function record(before) {
      if (JSON.stringify(before)===JSON.stringify(state)) return;
      undo.push(before);
      if (undo.length>60) undo.shift();
      redo.length=0;say('');
      historyButtons();
    }
    function historyButtons() {back.disabled=!undo.length;next.disabled=!redo.length}
    function restore(from,to) {
      if (!from.length) return;
      to.push(copy(state));state=from.pop();say('');render();
    }
    function change(fn) {
      const before=copy(state);
      fn();record(before);render();
    }
    function move(index,to) {
      if (index===to||to<0||to>=state.map.sections.length||index<0) return;
      change(()=>{
        const s=state.map.sections;
        s.splice(to,0,...s.splice(index,1));state.selected=to;
      });
    }
    function choose(index,reveal=false) {
      if (index<0) return;
      state.selected=index;
      tileEditor();preview();
      const r=targets[index],view=canvas.parentElement;
      if (reveal&&r) view.scrollLeft=(r.left+r.right-view.clientWidth)/2;
    }
    function hit(e) {
      const x=e.clientX-canvas.getBoundingClientRect().left;
      return targets.findIndex(t=>x>=t.left&&x<t.right);
    }
    canvas.onpointerdown=e=>{
      if (!e.isPrimary||e.button!==0) return;
      const from=hit(e);
      if (from<0) return;
      canvas.setPointerCapture(e.pointerId);
      choose(from);
      drag={from,to:from};
      canvas.style.cursor='grabbing';
    };
    canvas.onpointermove=e=>{
      if (!drag||!e.isPrimary) return;
      const index=hit(e);
      if (index>=0&&index!==drag.to) {drag.to=index;preview()}
    };
    canvas.onpointerup=canvas.onpointercancel=e=>{
      if (!drag||!e.isPrimary) return;
      const {from,to}=drag;
      drag=null;canvas.style.cursor='';
      if (e.type==='pointerup') move(from,to);
      preview();
    };
    function range(container,label,key,object,min,max,step=0.05) {
      const row=el('label','yardSlider'),slider=el('input'),value=el('input');
      slider.type='range';value.type='number';
      for (const node of [slider,value]) {
        node.min=min;node.max=max;node.step=node===slider?step:'any';node.value=object[key];
        node.setAttribute('aria-label',label+(node===slider?'滑块':''));
      }
      row.append(el('span','',label),slider,value);
      let before;
      slider.oninput=()=>{
        if (!before) before=copy(state);
        object[key]=slider.valueAsNumber;value.value=slider.value;updateReadings();
      };
      slider.onchange=()=>{
        if (before) record(before);
        before=null;
      };
      value.onchange=()=>{
        const n=value.valueAsNumber;
        if (!Number.isFinite(n)||n<min||n>max||(key==='seconds'&&!Number.isInteger(n))) {
          say(label+' 的范围为 '+min+' 到 '+max+(key==='seconds'?'，请填整数':''),true);
          value.value=object[key];return;
        }
        const old=copy(state);
        object[key]=n;slider.value=n;
        record(old);updateReadings();
      };
      container.append(row);
    }
    function tileEditor() {
      const order=$('segmentOrder'),box=$('tileSettings'),i=state.selected;
      const list=state.map.sections,tile=list[i];
      order.replaceChildren();box.replaceChildren();
      $('tileCount').textContent=list.length+' / 6 段';
      $('paletteHead').textContent=list.length===6?'已拼满':'接一段';
      if (!tile) {
        order.append(el('small','','起点和终点已就位。现在也可以直接试跑。'));
        $('tileNote').textContent='下方点一下就会把路段接到末尾。单击路段调整，左右拖动图中的路段可以换位。';
        return;
      }
      const m=Y.modules[tile.type];
      const pick=el('select');pick.setAttribute('aria-label','当前路段');
      choice(pick,list.map((s,j)=>[j,'第 '+(j+1)+' 段 · '+Y.modules[s.type].title]),i);
      pick.onchange=()=>choose(+pick.value,true);
      const left=iconButton('向左移一段','prev',()=>move(i,i-1)),right=iconButton('向右移一段','next',()=>move(i,i+1));
      left.disabled=!i;right.disabled=i===list.length-1;
      const remove=iconButton('移除这段','trash',()=>change(()=>{
        list.splice(i,1);state.selected=Math.min(i,list.length-1);
      }));
      const twin=iconButton('复制到右侧','copy',()=>change(()=>{
        list.splice(i+1,0,copy(tile));state.selected++;
      }));
      twin.disabled=list.length>=6;
      order.append(pick,left,right,el('span','filler'),el('small','method','拖动图中路段换位'),twin,remove);
      range(box,'长度', 'length',tile,2,6,0.1);
      if (m.label) range(box,m.label,'value',tile,m.min,m.max);
      $('tileNote').textContent=m.tip;
    }
    function palette() {
      const box=$('tiles');
      box.replaceChildren();
      for (const [type,m] of Object.entries(Y.modules)) {
        if (m.where!=='both'&&m.where!==state.map.surface) continue;
        const b=button(m.title,()=>{
          change(()=>{state.selected=state.map.sections.push(Y.tile(type))-1});
          choose(state.selected,true);
        },['bell','ring','sluice','gate'].includes(type)?'mandatory':'','plus');
        b.dataset.type=type;b.title=m.tip;b.disabled=state.map.sections.length>=6;
        box.append(b);
      }
    }
    function goals() {
      const map=state.map,box=$('goalSettings'),l=Y.describe(map);
      box.replaceChildren();
      range(box,'时限（秒）','seconds',map,4,20,1);
      range(box,'帆风 X','breeze',map,-9,9,0.25);
      box.lastChild.title='单位为格每秒。正数从左往右吹，只推风帆和气囊。';
      if (map.goal==='chime') range(box,'终铃高度','bell',map,0.45,7);
      if (l.hitch) range(box,'邮车轮速','cruise',map,1,6,0.1);
      if (l.water) {
        range(box,'水流 X','current',map,-2,2,0.1);
        range(box,'横流 Z','drift',map,-2,2,0.1);
      }
      if (l.gated) {
        const label=el('label','yardHold'),input=el('input');
        input.type='checkbox';input.checked=map.hold;input.id='keepPad';
        label.append(input,el('span','','达标时必须压住起点地砖'));box.append(label);
        input.onchange=()=>change(()=>{map.hold=input.checked});
      }
      const kit=map.kit;
      const limit=button('零件表',()=>{
        I.panels.limits({site:{title:map.name},kit,d:currentPlan().d},k=>change(()=>{map.kit=k}));
      },'','kit');
      limit.id='mapKit';
      $('tileRules').replaceChildren(limit,el('small','',kit.materials.length+' 种材料 · '+kit.allow.length+' 种零件'+
        (Object.keys(kit.limits).length?' · '+Object.keys(kit.limits).length+' 项配额':'')));
    }
    function updateReadings() {
      const {map}=state;
      $('missionNote').textContent=Y.describe(map).note;
      const issue=I.violations(I.inspect(currentPlan().d),map.kit);
      const node=$('testInfo');
      node.classList.toggle('warn',!!issue.length);
      node.textContent=issue.length?issue.join('，')+'。进场后可改装。':
        '关卡文件不含机器。改动后要重新试跑才能确认可行。';
      preview();
    }
    function render() {
      const {map,plan,base,n}=state;
      $('courseName').value=map.name;
      $('terrain').value=map.surface;
      const objectives=Object.entries(Y.goals).filter(([id])=>map.surface==='road'||!Y.postal(id));
      choice($('objective'),objectives.map(([id,[label]])=>[id,label]),map.goal);
      const trials=[['carry','当前 · '+current.name],['blank','空白主梁']];
      const model=catalog[base];
      if (model) trials.push(['base','随图 · '+model.title.split(' · ')[0]+'　'+
        (model.choices?model.choices[n]:format(n)+model.unit)]);
      choice($('pilot'),trials.concat(catalog.map((s,i)=>[i,s.title])),plan);
      tileEditor();palette();goals();updateReadings();historyButtons();
    }
    function templateChoices(select) {
      const entries=Object.entries(Y.patterns).map(([id,f])=>[id,'底图 · '+f().name]);
      for (const [i,s] of a.tracks.entries()) {
        try {
          entries.push(['saved'+i,'我的 · '+Y.normalize(s).name]);
        } catch {}
      }
      const original=Object.keys(Y.patterns).find(k=>Y.patterns[k]().name===state.map.name);
      choice($('templates'),entries,select||original||'lock');
      templateText();
    }
    const savedId=()=>+$('templates').value.slice(5);
    function templateText() {
      const saved=$('templates').value.startsWith('saved');
      I.ui.label($('templateUse'),'map',saved?'打开存档':'装入底图');
      $('eraseTrack').hidden=!saved;
    }
    const erase=iconButton('移除选中的本地关卡','trash',()=>{
      const i=savedId();
      if (!confirm('从本地存档移除「'+a.tracks[i].name+'」？当前画布保留。')) return;
      const old=a.tracks.splice(i,1)[0];
      if (!a.store('tracks')) {a.tracks.splice(i,0,old);say('无法写入本地存档。',true);return}
      templateChoices();say('已移除本地副本。');
    });
    erase.id='eraseTrack';$('templateUse').after(erase);
    $('templates').onchange=templateText;
    function replace(track,preset) {
      change(()=>{
        state.map=track;
        state.selected=track.sections.length?0:-1;
        if (preset) {
          state.plan='base';state.base=preset.index;state.n=preset.n;
        } else {
          state.base=-1;state.plan='carry';
        }
      });
      say(preset?'已装入底图和原配样机。可换一台，或自己做。':'只装入了关卡，试用机器暂选当前图纸。');
    }
    $('templateUse').onclick=()=>{
      const id=$('templates').value;
      if (id.startsWith('saved')) replace(Y.normalize(a.tracks[savedId()]));
      else {const r=pattern(id);replace(r.track,r)}
    };
    $('terrain').onchange=()=>{
      const target=$('terrain').value;
      let count=0;
      const reset=target==='water'&&Y.postal(state.map.goal);
      change(()=>{
        state.map.surface=target;
        if (reset) state.map.goal='reach';
        state.map.sections=state.map.sections.map(s=>{
          const {where}=Y.modules[s.type];
          if (where===target||where==='both') return s;
          count++;return Y.tile('path',s.length);
        });
      });
      if (count||reset) say((reset?'水面没有邮车，任务暂改为星标过线。':'')+
        (count?'有 '+count+' 段不适用，暂换为等长直道。':'')+'撤销可恢复。',true);
    };
    $('objective').onchange=()=>change(()=>{state.map.goal=$('objective').value});
    $('pilot').onchange=()=>change(()=>{state.plan=$('pilot').value});
    $('courseName').onchange=()=>{
      const value=$('courseName').value.trim();
      if (!value) {say('关卡名不能为空，已保留原名。',true);$('courseName').value=state.map.name;return}
      const old=copy(state);state.map.name=value;$('courseName').value=value;record(old);
    };
    const file=$('courseFile');
    $('courseOpen').onclick=()=>file.click();
    file.onchange=async()=>{
      const f=file.files[0];
      if (!f) return;
      try {
        if (f.size>96000) throw Error('文件太大，上限为 24000 个字符');
        const track=Y.parse(await f.text());
        if (file.isConnected&&dialog.open) replace(track);
      } catch (err) {
        if (file.isConnected) say('未装入 · '+err.message,true);
      }
      file.value='';
    };
    $('courseExport').onclick=()=>{
      const spec=Y.normalize(state.map);
      download(spec.name+'-关卡',spec);say('已生成关卡文件，只包含题目和零件表。');
    };
    $('courseSave').onclick=()=>{
      const spec=Y.normalize(state.map);
      a.tracks.unshift(spec);
      if (!a.store('tracks')) {
        a.tracks.shift();say('无法保存到此浏览器。可下载关卡 JSON 备份。',true);
      } else {
        templateChoices('saved0');say('已另存为本地底图 · '+spec.name+'。换文件或设备前请下载备份。');
      }
    };
    $('courseRun').onclick=()=>{
      const r=currentPlan();r.track=Y.normalize(state.map);
      close();a.load('studio',{record:r});
      if (innerWidth<951) window.scrollTo(0,0);
    };
    dialog.onkeydown=e=>{
      if ((!e.ctrlKey&&!e.metaKey)||/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
      if (['z','y'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        (e.shiftKey||e.key.toLowerCase()==='y'?next:back).click();
      }
    };
    const observer=new ResizeObserver(preview);
    dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
    templateChoices();
    dialog.showModal();dialog.scrollTop=0;render();
    observer.observe(canvas.parentElement);
  }
  I.designer={open,resume,pattern};
})();
