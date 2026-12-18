// Pick a connected subset of a shelf drawing and mate it to a face. The
// preview uses the same inspection and drawing code as the assembly desk.
(function () {
  'use strict';
  const I=Workshop,{$,el,button,choice,pressed,format}=I.ui;
  const J=I.combine;
  const markup=
    '<div class="fitting"><div class="partsForm">'+
    '<div class="row variants" id="pieceSources"></div>'+
    '<select id="joinWhich" aria-label="组合件图纸"></select><p id="pieceNote"></p>'+
    '<div class="row twins"><label>装到原图的<select id="joinHost"></select></label>'+
    '<label>接上新图的<select id="joinStem"></select></label></div>'+
    '<details id="joinParts"><summary></summary><div class="row">'+
    '<button id="pickAll">全部保留</button><button id="pickOne">只留连接梁</button></div>'+
    '<div id="pieceMembers"></div></details>'+
    '<div class="row twins"><label>接收面<select id="joinFace"></select></label>'+
    '<label>接法<select id="joinKind"></select></label></div>'+
    '<div class="row twins"><label><span id="offAxisA"></span><input id="alongA" type="number" step="0.05" min="-7" max="7" value="0"></label>'+
    '<label><span id="offAxisB"></span><input id="alongB" type="number" step="0.05" min="-7" max="7" value="0"></label></div>'+
    '<div class="row flips"><label><input id="joinX" type="checkbox">左右翻转</label>'+
    '<label><input id="joinZ" type="checkbox">前后翻转</label>'+
    '<label><input id="joinRaise" type="checkbox" checked>可整体抬升</label></div></div>'+
    '<div class="fitPreview"><div class="row"><strong id="joinTitle"></strong>'+
    '<span class="filler"></span><button id="otherFace">换个能装下的面</button></div>'+
    '<div class="fitSketch"><small>侧视</small><canvas id="joinSide" aria-label="拼装侧视"></canvas></div>'+
    '<div class="fitSketch"><small>俯视</small><canvas id="joinTop" aria-label="拼装俯视"></canvas></div>'+
    '<p id="joinMass"></p></div></div>';
  const usable=d=>{try {I.validate(d);return true} catch {return false}};
  function join(app,host,index,apply,picked) {
    const {body,foot,close}=I.panels.sheet('拼装组合件','joining');
    if (!usable(host)) {
      body.append(el('p','alert','请先在装配台修好当前图纸的结构，再拼接组合件。'));
      foot.append(button('返回装配台',close));return;
    }
    body.innerHTML=markup;
    const rule=app.kit;
    const joins=I.linkKinds.filter(k=>rule.allow.includes(k));
    const names=d=>d.parts.map(p=>[p.id,p.id]);
    const shelf=app.shelf.flatMap((r,j)=>r&&usable(r.d)?[{
      id:'saved-'+j,d:r.d,face:2,note:'来自图纸柜 · '+(r.site||'自绘')+'。保留内部接头和感应关系，可在下方挑选要带上的梁。'
    }]:[]);
    const groups=[
      ['机构箱',Object.values(I.pieces)],
      ['图纸柜 '+shelf.length,shelf],
      ['当前草图',[{id:'copy',d:host,face:2,note:'复制自己搭过的零件。点开下方的梁清单，选择要复制的部分。'}]],
      ['拆样机',I.catalogue.samples(app.level)]
    ];
    const groupIndex=picked?({parts:0,shelf:1,samples:3})[picked.source]:0;
    if (picked) {
      const items=groups[groupIndex][1];
      const i=items.findIndex(row=>row.id===picked.id);
      if (i<0) items.unshift(picked);
      else items[i]=picked;
    }
    const warning=el('div');
    warning.id='joinStatus';warning.setAttribute('role','status');
    const commit=button('装到草图',()=>{if (output) {close();apply(output.d,output.index)}},'teal','ok');
    commit.id='joinApply';
    foot.append(warning,button('取消',close),commit);
    const src=$('joinWhich'),stem=$('joinStem'),anchor=$('joinHost'),face=$('joinFace'),kind=$('joinKind');
    const x=$('alongA'),z=$('alongB'),members=$('pieceMembers');
    const canvas=[$('joinSide'),$('joinTop')];
    let list,item,output=null,preview=null,selected=new Set();
    choice(anchor,names(host),host.parts[index].id);
    choice(kind,joins.map(k=>[k,I.tools[k]]),joins[0]);
    choice(face,J.faces,2);
    const config=()=>({anchor:anchor.value,root:stem.value,picks:[...selected],rule,
      kind:kind.value,face:+face.value,flipX:$('joinX').checked,flipZ:$('joinZ').checked,
      offset:[x.valueAsNumber,z.valueAsNumber],lift:$('joinRaise').checked});
    function sketch() {
      if (!preview||!src.isConnected||!$('sheet').open) return;
      for (const [i,c] of canvas.entries()) {
        const active=['parts',output?.index??preview.parts.findIndex(p=>p.id===stem.value)];
        const plan=I.plan(c,preview,active,!!i,I.planFrame(preview,!!i));
        if (!i) I.beltArt.sketch(c,preview,active,plan);
      }
    }
    function render() {
      const cfg=config();
      J.axes(cfg.face).forEach((k,i)=>{$(i?'offAxisB':'offAxisA').textContent='沿 '+'XYZ'[k]+' 偏移'});
      warning.className='';
      $('joinParts').querySelector('summary').textContent='带上哪些梁　'+selected.size+' / '+item.d.parts.length;
      output=null;preview=item.d;
      try {
        output=J.combine(host,item.d,cfg);
        preview=output.d;
        const {info,raised,warnings}=output;
        $('joinTitle').textContent='拼装预览';
        $('joinMass').textContent=info.boards+' 块梁 · '+info.motors+' 个动力件 · 总质量 '+format(info.mass)+
          (raised?'　整机抬升 '+format(raised)+' 格':'');
        if (warnings.length) {
          warning.textContent=warnings.join('，')+'。装入后还要调整才能试跑。';
          warning.className='caution';
        } else warning.textContent='符合零件表。原图的星标不变，所有零件都可单独改装。';
      } catch (err) {
        $('joinTitle').textContent='待装图纸 · 未拼接';
        $('joinMass').textContent='图中显示零件原位。试试换接收面或沿面挪动。';
        warning.className='error';
        warning.textContent=err.message;
      }
      commit.disabled=!output;
      sketch();
    }
    function selectParts() {
      members.replaceChildren();
      selected.add(stem.value);
      for (const p of item.d.parts) {
        const check=el('input'),entry=el('label');
        check.type='checkbox';check.checked=selected.has(p.id);check.disabled=p.id===stem.value;
        check.onchange=()=>{if (check.checked) selected.add(p.id);else selected.delete(p.id);render()};
        entry.append(check,el('span','',p.id));members.append(entry);
      }
      render();
    }
    function select() {
      item=list.find(p=>p.id===src.value);
      choice(stem,names(item.d),item.d.parts[0].id);
      selected=new Set(item.d.parts.map(p=>p.id));
      kind.value=joins.includes(item.kind)?item.kind:joins[0];
      face.value=item.face;
      $('joinX').checked=$('joinZ').checked=false;
      x.value=z.value=0;$('joinRaise').checked=true;
      $('joinParts').open=item===picked&&selected.size>1;
      $('joinParts').hidden=selected.size===1;
      $('pieceNote').textContent=item.note;
      selectParts();
    }
    function group(i) {
      list=groups[i][1];
      for (const [j,b] of [...$('pieceSources').children].entries()) pressed(b,i===j);
      let first;
      const options=list.map(p=>{
        const ok=!I.violations(I.inspect(p.d),rule).length&&(!p.kind||joins.includes(p.kind));
        if (ok&&!first) first=p.id;
        return [p.id,(p.o?p.from+' · ':'')+p.d.name+'　·　'+p.d.parts.length+' 块梁'+(ok?'':' （受限）')];
      });
      choice(src,options,picked&&groupIndex===i?picked.id:first||list[0].id);select();
    }
    for (const [i,[name,entries]] of groups.entries()) {
      const b=button(name,()=>group(i));b.disabled=!entries.length;
      if (b.disabled) b.title='先在试验场或试验册把自己的图存入图纸柜。';
      $('pieceSources').append(b);
    }
    $('otherFace').onclick=()=>{
      const cfg=config(),n=J.faces.findIndex(([v])=>v===cfg.face);
      // Suggest geometry only. No simulation or hidden course optimisation.
      for (let i=1;i<J.faces.length;i++) {
        const f=J.faces[(n+i)%J.faces.length][0];
        try {J.combine(host,item.d,{...cfg,face:f,offset:[0,0]})} catch {continue}
        face.value=f;x.value=z.value=0;render();return;
      }
      warning.textContent='其他面居中时都装不下。可以手动调偏移或少带几块梁。';
    };
    src.onchange=select;
    stem.onchange=selectParts;
    $('pickAll').onclick=()=>{selected=new Set(item.d.parts.map(p=>p.id));selectParts()};
    $('pickOne').onclick=()=>{selected.clear();selectParts()};
    anchor.onchange=kind.onchange=render;
    face.onchange=()=>{x.value=z.value=0;render()};
    x.oninput=z.oninput=render;
    for (const id of ['joinX','joinZ','joinRaise']) $(id).onchange=render;
    group(groupIndex);
    const observer=new ResizeObserver(sketch);
    for (const c of canvas) observer.observe(c);
    $('sheet').addEventListener('close',()=>observer.disconnect(),{once:true});
  }
  I.join=join;
})();
