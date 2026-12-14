(function () {
  'use strict';
  const icons={
    map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
    star:'M12 2l3.1 6.3 7 1-5.1 5 .99 7-6-3.4-6 3.4 1-7-5.1-5 7-1z',
    next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.4 9a2.6 2.6 0 1 1 4 2.2c-1.2.7-1.4 1.4-1.4 2.2M12 16.6v.2',
    lab:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13h8M11 17h.2',
    shelf:'M3 8l2-5h14l2 5H3Zm1 0v13h16V8M9 12h6M4 17h16',
    kit:'M3 7h18v13H3ZM8 7V4h8v3M3 12h18M10 12v2h4v-2',
    edit:'M14 5l5 5M4 20l5-1L21 7l-4-4L5 15ZM12 20h9',
    replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    play:'M6 3l14 9L6 21Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
    reset:'M5 4v16M19 5L8 12l11 7z',step:'M19 4v16M5 5l11 7-11 7z',
    follow:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 12v.1',
    cubes:'M12 2l9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
    pin:'M15 6a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM3 18a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM8 16l8-8M4 3h6v6H4zM14 15h6v6h-6z',
    tool:'M21 5a6 6 0 0 1-7.6 7.2l-8 8a2 2 0 0 1-3-3l8-8A6 6 0 0 1 18 2l-4 4 3 3Z',
    idea:'M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8ZM10 21h4M12 17v-5',
    save:'M4 3h12l5 5v13H3V3ZM8 3v6h7V3M7 21v-8h10v8',
    tune:'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M9 4h4v4H9ZM5 10h4v4H5ZM14 16h4v4h-4Z',
    ok:'M4 13l5 5L20 6',close:'M5 5l14 14M19 5L5 19',
    clock:'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
    flag:'M5 21V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',
    note:'M6 3h14v18H6ZM3 7h5M3 12h5M3 17h5M12 8h4M12 12h4M12 16h2',
    send:'M12 3v12M7 10l5 5 5-5M4 15v6h16v-6',
    open:'M12 16V4M7 9l5-5 5 5M4 15v6h16v-6',
    undo:'M9 5L3 11l6 6M3 11h11q6 0 6 6v2',
    redo:'M15 5l6 6-6 6M21 11H10q-6 0-6 6v2',
    copy:'M5 16H3V3h13v2M8 8h13v13H8Z',
    trash:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',
    sail:'M12 3v12H4zM15 7l5 8h-5zM2 18h20l-3 3H6Z',
    route:'M3 17q2 3 5 0t5 0 5 0t5 0M4 10h16l-3 3H7ZM8 10V5h6v5',
    expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'
  };
  const $=id=>document.getElementById(id);
  function el(tag,className,label) {
    const node=document.createElement(tag);
    if (className) node.className=className;
    if (label!==undefined) node.textContent=label;
    return node;
  }
  function icon(name) {
    const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('viewBox','0 0 24 24');node.setAttribute('aria-hidden','true');
    node.setAttribute('class','ico '+(['play','pause','step','reset'].includes(name)?'solid':''));
    const path=document.createElementNS(node.namespaceURI,'path');
    path.setAttribute('d',icons[name]);node.append(path);return node;
  }
  function label(node,art,text) {
    node.replaceChildren();
    if (art) node.append(icon(art));
    if (text) node.append(el('span','',text));
    return node;
  }
  function button(text,fn,cls='',art) {
    const node=label(el('button',cls),art,text);
    node.type='button';node.onclick=fn;return node;
  }
  const pressed=(node,b)=>node.setAttribute('aria-pressed',String(!!b));
  function choice(select,entries,value) {
    select.replaceChildren(...entries.map(([id,name])=>new Option(name,id)));
    select.value=value;
  }
  function decorate(root) {
    for (const n of root.querySelectorAll('[data-i]')) n.prepend(icon(n.dataset.i));
    for (const n of root.querySelectorAll('[data-dismiss]')) n.onclick=()=>n.closest('dialog').close();
  }
  const pad=n=>('0'+n).slice(-2);
  const format=x=>Number(x.toFixed(3)).toString();
  function eventName(run,event) {
    if (event.link===undefined) return event.title;
    const l=run.design.links[event.link];
    const parallel=run.design.links.some((o,i)=>i!==event.link&&o.a===l.a&&o.b===l.b);
    if (!parallel) return event.title;
    return (event.link+1)+' 号'+Workshop.tools[l.kind]+(event.type==='break'?'断开':'脱扣');
  }
  function fractures(run,tick) {
    return run.events.reduce((n,e)=>n+(e.tick<=tick&&e.type==='break'?1:0),0);
  }
  // A compact spring bed can have several anchors on one pixel. Try the
  // nearest free slots before stacking numbers. Keep the physical eye fixed.
  function spread(points,width,height,x,y) {
    if (x<0||y<0||x>width||y>height) return [x,y];
    const fits=(u,v)=>u>=12&&v>=12&&u<=width-12&&v<=height-12&&
      points.every(p=>(u-p.x)**2+(v-p.y)**2>=21*21);
    if (fits(x,y)) return [x,y];
    for (let r=1;r<=6;r++) for (let j=0;j<6*r;j++) {
      const a=j*Math.PI/(3*r)-Math.PI/2;
      const u=x+Math.cos(a)*22*r,v=y+Math.sin(a)*22*r;
      if (fits(u,v)) return [u,v];
    }
    return [x,y];
  }
  let handle;
  function notify(text) {
    clearTimeout(handle);
    $('toast').textContent=text;$('toast').hidden=false;
    handle=setTimeout(()=>{$('toast').hidden=true},3550);
  }
  function download(name,object) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}));
    const a=el('a');
    a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'_')+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  IInit();
  function IInit() {
    decorate(document);
    Workshop.ui={$,el,icon,label,button,pressed,choice,decorate,pad,format,notify,download,eventName,fractures,spread};
  }
})();
