// Geometry operations used by both pointer drags and precise numeric controls.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./kit.js'):Workshop;
  const A=I.assembly,{tidy,block}=A;
  const clone=d=>JSON.parse(JSON.stringify(d));
  const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
  const zero=1e-6;
  const plus=(a,b)=>a.map((x,i)=>tidy(x+b[i]));
  const edge=(a,k,s)=>a.at[k]+s*a.size[k]/2;
  const links=d=>[...d.links,...d.axles,...(d.fans||[]),...d.parts.map(p=>p.coil).filter(Boolean)];
  const kindNames={bar:'横梁',pole:'立柱',deck:'平板',cube:'方块',slope:'斜坡',pod:'浮筒'};
  const shapes={box:'方梁',rise:'右高坡',fall:'左高坡'};
  function blank(rule=I.kit()) {
    const material=rule.materials.includes('pine')?'pine':rule.materials[0];
    return {name:'新造的机器',parts:[I.part('主梁',[0,0.55,0],[2.6,0.36,1.2],material)],
      axles:[],links:[],fans:[]};
  }
  function unique(d,prefix) {
    const start=prefix.slice(0,14);
    if (!block(d,start)) return start;
    let n=2;
    while (block(d,start+n)) n++;
    return start+n;
  }
  function centre(p) {
    const sign={rise:1,fall:-1}[I.shapeOf(p)]||0;
    return plus(p.at,[sign*p.size[0]/6,-Math.abs(sign)*p.size[1]/6,0]);
  }
  function faceAxis(a,b) {
    return a.at.findIndex((x,i)=>Math.abs(Math.abs(x-b.at[i])-(a.size[i]+b.size[i])/2)<zero);
  }
  function limit(p,v) {
    const out=v.map((x,i)=>tidy(clamp(x,edge(p,i,-1),edge(p,i,1))));
    if (I.shapeOf(p)!=='box'&&out.length>=2) {
      const y=p.at[1]+(p.shape==='rise'?1:-1)*p.size[1]*(out[0]-p.at[0])/p.size[0];
      out[1]=Math.min(out[1],tidy(y));
    }
    return out;
  }
  function seat(a,b,preferred) {
    const seam=I.seam(a,b);
    if (!seam.touch) throw Error('这两个面没有贴合，可改用带两个挂点的连接。');
    let v=preferred||seam.p;
    v=limit(b,limit(a,v));
    if (I.solid(v,a)&&I.solid(v,b)) return v;
    // A wedge may have removed the centre of the rectangular intersection.
    const lo=v.map((_,k)=>Math.max(edge(a,k,-1),edge(b,k,-1)));
    const hi=v.map((_,k)=>Math.min(edge(a,k,1),edge(b,k,1)));
    for (let n=0;n<8;n++) {
      const point=lo.map((x,i)=>tidy(n&(1<<i)?hi[i]:x));
      if (I.solid(point,a)&&I.solid(point,b)) return point;
    }
    throw Error('两个实体没有可用的连接点');
  }
  function trigger(type='start',sensor='主梁',delay=0,duration=0) {
    return {type,...(type==='start'?{}:{sensor}),delay,duration};
  }
  function attach(a,b,kind,rule,old) {
    if (!a||!b||a.id===b.id) throw Error('需要两块不同的梁');
    if (!I.linkKinds.includes(kind)) throw Error('接法不可用');
    const pair={kind,a:a.id,b:b.id};
    if (I.ties.includes(kind)) {
      let p=old?.q?old.p.slice():centre(a),q=old?.q?old.q.slice():centre(b);
      if (!old?.q&&kind!=='rope'&&kind!=='winch') {
        for (const [part,point,other] of [[a,p,b],[b,q,a]]) {
          const i=part.size.indexOf(Math.max(...part.size));
          point[i]+=(other.at[i]<part.at[i]?1:-1)*part.size[i]*0.31;
        }
      }
      p=limit(a,p);q=limit(b,q);
      Object.assign(pair,{p,q});
      if (kind==='rope'||kind==='winch') pair.slack=old?.slack??0.15;
      if (kind==='winch') Object.assign(pair,{speed:1.2,travel:Math.max(0.05,Math.min(2,tidy(I.length(p,q)*0.5)))});
    } else {
      pair.p=seat(a,b,old&&!old.q?old.p:null);
      if (kind==='release') pair.control=rule.allow.includes('timer')?trigger('start',null,1):trigger('touch',b.id);
      if (kind==='pin') Object.assign(pair,{speed:0,limits:null});
      if (kind==='slider') Object.assign(pair,{speed:1.2,travel:1.4});
      if (kind==='shock') Object.assign(pair,{travel:0.8,stiffness:36,damping:2});
    }
    return pair;
  }
  function addLink(d,i,other,kind,rule) {
    if (d.links.length>=42) throw Error('最多 42 个接头');
    const a=d.parts[i],b=block(d,other);
    const l=attach(a,b,kind,rule);
    if (!l.q&&d.links.some(j=>!j.q&&[l.a,l.b].includes(j.a)&&[l.a,l.b].includes(j.b))) {
      throw Error('已有贴面接头，选中原接头就能切换接法');
    }
    d.links.push(l);
    return ['links',d.links.length-1];
  }
  function convert(d,i,next,rule) {
    const l=d.links[i];
    if (l.kind!==next) {
      d.links[i]=attach(block(d,l.a),block(d,l.b),next,rule,l);
      detachBelts(d);
    }
  }
  function addPart(d,i,face,style,kind,rule) {
    if (d.parts.length>=24) throw Error('最多 24 块梁');
    const a=d.parts[i],s=Math.sign(face),axis=Math.abs(face)-1;
    const size={bar:[1.35,0.3,0.64],pole:[0.32,1.25,0.57],deck:[1.8,0.22,1.35],
      cube:[0.55,0.55,0.55],slope:[1.6,0.75,0.9],pod:[2.45,0.42,0.57]}[style];
    const at=a.at.slice();
    at[axis]=tidy(edge(a,axis,s)+s*size[axis]/2);
    const m=style==='pod'&&rule.materials.includes('cork')?'cork':
      rule.materials.includes(a.material)?a.material:rule.materials[0];
    const next=I.part(unique(d,kindNames[style]),at,size,m);
    if (style==='slope') next.shape=face===1?'fall':'rise';
    const l=kind?attach(a,next,kind,rule):null;
    d.parts.push(next);
    if (l) d.links.push(l);
    return ['parts',d.parts.length-1];
  }
  function newAxle(d,i) {
    if (d.axles.length>=6) throw Error('最多 6 对轮');
    const target=A.newAxle(d,i),axle=d.axles[target[1]];
    axle.at=limit(d.parts[i],axle.at);
    axle.radius=tidy(Math.max(0.22,Math.min(axle.radius,axle.at[1]-0.01)));
    return target;
  }
  function newFan(d,i) {
    const p=d.parts[i];
    d.fans??=[];
    if (d.fans.length>=6) throw Error('最多 6 台风扇');
    d.fans.push({on:p.id,p:centre(p),power:4,angle:0,yaw:0});
    return ['fans',d.fans.length-1];
  }
  function rename(d,i,id) {
    id=id.trim();
    const a=d.parts[i],old=a.id;
    if (!id||id.length>18||(id!==old&&block(d,id))) throw Error('零件名需非空、唯一且不超过 18 字');
    for (const l of links(d)) {
      for (const key of ['on','a','b']) if (l[key]===old) l[key]=id;
      if (l.control?.sensor===old) l.control.sensor=id;
      if (l.belt?.from===old) l.belt.from=id;
    }
    a.id=id;
  }
  function detachBelts(d) {
    for (const l of d.links) if (l.belt&&!d.links.some(a=>a.kind==='pin'&&a.a===l.a&&a.b===l.belt.from)) {
      delete l.belt;
    }
  }
  function remove(d,type,i) {
    if (type!=='parts') {
      d[type].splice(i,1);
      if (type==='links') detachBelts(d);
      return d[type].length?[type,Math.min(i,d[type].length-1)]:['parts',0];
    }
    const id=d.parts[i].id;
    const result=A.erase(d,type,i);
    detachBelts(d);
    if (d.fans) d.fans=d.fans.filter(f=>f.on!==id);
    for (const l of links(d)) if (l.control?.sensor===id) l.control.sensor=d.parts[0].id;
    return result;
  }
  function resize(d,i,k,next) {
    const p=d.parts[i],id=p.id;
    const diff=(next-p.size[k])/2;
    const parent=d.links.find(l=>l.b===id&&!l.q);
    const fixed=parent?block(d,parent.a):null;
    const foot=!fixed&&k===1&&Math.abs(edge(p,1,-1))<0.025;
    const own=fixed&&faceAxis(fixed,p)===k?Math.sign(p.at[k]-fixed.at[k])*diff:foot?diff:0;
    const shifts=new Map([[id,own]]);
    for (const [name,amount] of shifts) for (const l of d.links) {
      if (l.a!==name||l.q||shifts.has(l.b)||l.b===fixed?.id||l.b===d.parts[0].id) continue;
      const child=block(d,l.b);
      const jump=name===id&&faceAxis(p,child)===k?diff*Math.sign(child.at[k]-p.at[k]):0;
      shifts.set(l.b,tidy(amount+jump));
    }
    p.size[k]=next;
    for (const [name,amount] of shifts) {
      const a=block(d,name);
      a.at[k]=tidy(a.at[k]+amount);
    }
    function fix(name,v) {
      if (!shifts.has(name)) return v;
      if (k<v.length) v[k]=tidy(v[k]+shifts.get(name));
      return limit(block(d,name),v);
    }
    for (const f of d.fans||[]) f.p=fix(f.on,f.p);
    for (const a of d.axles) a.at=fix(a.on,a.at);
    for (const l of d.links) {
      if (l.q) {l.p=fix(l.a,l.p);l.q=fix(l.b,l.q)}
      else if (shifts.has(l.a)||shifts.has(l.b)) {
        const a=block(d,l.a),b=block(d,l.b);
        const point=fix(shifts.has(l.b)?l.b:l.a,l.p);
        l.p=I.seam(a,b).touch?seat(a,b,point):point;
      }
    }
  }
  function slide(d,i,delta,stick=true) {
    const before=new Map(d.parts.map(p=>[p.id,p.at.slice()]));
    A.slide(d,i,delta,stick);
    for (const f of d.fans||[]) f.p=plus(f.p,I.sub(block(d,f.on).at,before.get(f.on)));
  }
  function move(d,kind,index,key,p,stick=true) {
    const o=d[kind][index];
    if (kind==='parts') slide(d,index,I.sub(p,o.at),stick);
    else if (kind==='links') {
      if (!o.q) o.p=seat(block(d,o.a),block(d,o.b),p);
      else o[key]=limit(block(d,key==='p'?o.a:o.b),p);
    } else o[key]=limit(block(d,o.on),p);
  }
  function star(d,index) {
    const [p]=d.parts.splice(index,1);
    d.parts.unshift(p);
    return ['parts',0];
  }
  // Split along the length or height. Preserve the exact coordinates of all
  // existing attachment points and rebind devices by the half they occupy.
  function split(d,index,kind,rule) {
    const p=d.parts[index];
    if (I.shapeOf(p)!=='box') throw Error('只可对开方梁');
    if (d.parts.length>=24||d.links.length>=42) throw Error('没有空余梁板或接头');
    const k=p.size[1]>p.size[0]?1:0;
    if (p.size[k]<0.28) throw Error('分段后每段至少要有 0.14 格');
    const half=tidy(p.size[k]/2),cut=p.at[k];
    for (const l of d.links) if (l.belt) {
      const source=d.links.find(o=>o.kind==='pin'&&o.a===l.a&&o.b===l.belt.from);
      if (l.a===p.id&&source&&(source.p[k]>cut)!==(l.p[k]>cut)) {
        throw Error('对开会把传动带的两根轴分在不同底座上。请先卸下传动带。');
      }
    }
    const next=clone(p);
    next.id=unique(d,p.id+'段');
    for (const [b,s] of [[p,-1],[next,1]]) {
      b.size[k]=half;b.at[k]=tidy(cut+s*half/2);
    }
    d.parts.push(next);
    for (const l of d.links) if (l.belt?.from===p.id&&d.links.some(o=>
      o.kind==='pin'&&o.a===l.a&&o.b===p.id&&o.p[k]>cut)) l.belt.from=next.id;
    for (const l of d.links) {
      if (l.a===p.id&&l.p[k]>cut) l.a=next.id;
      if (l.b===p.id&&(l.q||l.p)[k]>cut) l.b=next.id;
    }
    for (const item of [...d.axles,...(d.fans||[])]) {
      if (item.on===p.id&&(item.p||item.at)[k]>cut) item.on=next.id;
    }
    if (kind) {
      d.links.push(attach(p,next,kind,rule));
      return ['links',d.links.length-1];
    }
    return ['parts',d.parts.length-1];
  }
  // Copy an outboard assembly across the centre plane. Keep shared centre
  // supports, mirror yaw, and exchange near/far speeds on differential pairs.
  function mirror(d,index) {
    const p=d.parts[index],sign=Math.sign(p.at[2]);
    if (!sign||Math.abs(p.at[2])<p.size[2]/2-zero) throw Error('选一块完全位于近侧或远侧的梁');
    const ids=new Map([[p.id,'']]);
    for (const name of ids.keys()) for (const l of d.links) {
      const child=block(d,l.b);
      if (l.a===name&&!ids.has(l.b)&&child.at[2]*sign>=child.size[2]/2-zero) ids.set(l.b,'');
    }
    const start=d.parts.length;
    if (start+ids.size>24) throw Error('镜像后超出梁板上限');
    const flip=p=>{p[2]=tidy(-p[2])};
    for (const name of ids.keys()) {
      const n=clone(block(d,name));
      n.id=unique(d,name+'镜');flip(n.at);
      if (d.parts.some(b=>I.seam(b,n).overlap)) throw Error('对侧空间已被占用');
      ids.set(name,n.id);d.parts.push(n);
    }
    const rename=k=>ids.get(k)||k;
    for (const p of d.parts.slice(start)) {
      if (p.coil?.control?.sensor) p.coil.control.sensor=rename(p.coil.control.sensor);
    }
    for (const type of ['links','fans','axles']) for (const item of (d[type]||[]).slice()) {
      if (!ids.has(item.on)&&!ids.has(item.a)&&!ids.has(item.b)) continue;
      const copy=clone(item);
      if (type==='links') {
        copy.a=rename(item.a);copy.b=rename(item.b);
        if (copy.belt) copy.belt.from=rename(copy.belt.from);
        flip(copy.p);
        if (copy.q) flip(copy.q);
      } else {
        copy.on=rename(item.on);
        if (type==='fans') {flip(copy.p);copy.yaw=-(copy.yaw||0)}
        else if (copy.far!==undefined) [copy.speed,copy.far]=[copy.far,copy.speed];
      }
      if (copy.control?.sensor) copy.control.sensor=rename(copy.control.sensor);
      d[type].push(copy);
    }
    return ['parts',start];
  }
  I.desk={clone,kindNames,shapes,blank,unique,centre,limit,seat,trigger,attach,addLink,convert,
    addPart,newAxle,newFan,rename,remove,resize,slide,move,star,split,mirror};
  if (typeof module!=='undefined') module.exports=I;
})();
