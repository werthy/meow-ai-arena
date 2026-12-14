// Editing operations never mutate another lane. The physical validator is
// shared with the simulator, including for drawings imported from a file.
(function () {
  'use strict';
  const W=typeof module!=='undefined'?require('./fixtures.js'):Workshop;
  const tidy=n=>Math.round(n*1e6)/1e6;
  const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
  const block=(d,name)=>d.parts.find(p=>p.id===name);
  const end=(p,k,s)=>p.at[k]+s*p.size[k]/2;
  function blank() {
    return {name:'我的机器',parts:[W.part('主梁',[0,0.55,0],[2.5,0.34,1.04],'beech')],links:[],axles:[]};
  }
  function newPart(d,i,face) {
    const a=d.parts[i],s=Math.sign(face),k=Math.abs(face)-1;
    const at=a.at.slice();
    const size=k===0?[1.2,Math.min(a.size[1],0.34),Math.min(a.size[2],0.7)]:
      k===1?[Math.min(0.32,a.size[0]),1.4,Math.min(0.65,a.size[2])]:[0.7,0.25,0.32];
    at[k]=tidy(end(a,k,s)+s*size[k]/2);
    let id=1;
    while (block(d,'梁'+id)) id++;
    const b=W.part('梁'+id,at,size);
    d.parts.push(b);
    d.links.push(W.bolt(a.id,b.id,W.seam(a,b).p.map(tidy)));
    return ['parts',d.parts.length-1];
  }
  function newAxle(d,i) {
    const a=d.parts[i],n=d.axles.filter(ax=>ax.on===a.id).length;
    const x=a.at[0]+(n===0?-1:n===1?1:0)*Math.max(0,a.size[0]/2-0.31);
    const y=Math.max(0.23,a.at[1]-Math.min(0.12,a.size[1]*0.45));
    const r=tidy(Math.min(1.25,y-0.01));
    d.axles.push(W.pair(a.id,tidy(x),tidy(y),r,6));
    return ['axles',d.axles.length-1];
  }
  function ends(a,b) {
    function point(p,q) {
      let k=p.size.indexOf(Math.max(...p.size));
      const t=p.at.slice();
      t[k]+=p.size[k]*(q.at[k]>=t[k]?-0.33:0.33);
      return t.map(tidy);
    }
    return [point(a,b),point(b,a)];
  }
  function newLink(d,i,bId,kind) {
    const a=d.parts[i],b=block(d,bId);
    if (!a||!b||a===b) throw Error('先选择两块不同的梁');
    let link;
    if (kind==='strut'||kind==='spring') link=W.rod(a.id,b.id,...ends(a,b),kind);
    else {
      const {touch,p}=W.seam(a,b);
      if (!touch) throw Error('栓接需要两个相贴的面');
      link=W.bolt(a.id,b.id,p.map(tidy));
    }
    d.links.push(link);
    return ['links',d.links.length-1];
  }
  function kind(d,i,next) {
    const l=d.links[i],a=block(d,l.a),b=block(d,l.b);
    const tie=next==='strut'||next==='spring';
    if (tie) {
      if (l.q) l.kind=next;
      else d.links[i]=W.rod(l.a,l.b,...ends(a,b),next);
    } else {
      const seam=W.seam(a,b);
      if (!seam.touch) throw Error('转轴和栓接要求两块梁贴面');
      const p=l.q?seam.p.map(tidy):l.p;
      d.links[i]=next==='pin'?W.hinge(l.a,l.b,p,0,null):W.bolt(l.a,l.b,p);
    }
  }
  // When a child slides or grows, keep the face attached to its first
  // parent and carry its subtree. Cross-bracing endpoints follow the wood.
  function family(d,i) {
    const id=d.parts[i].id;
    const parent=d.links.find(l=>!l.q&&l.b===id);
    const set=new Set([id]);
    for (const name of set) {
      for (const l of d.links) {
        if (!l.q&&l.a===name&&l.b!==parent?.a&&l.b!==d.parts[0].id) set.add(l.b);
      }
    }
    return {parent,set};
  }
  function constrain(d,l,p) {
    const a=block(d,l.a),b=block(d,l.b);
    for (let k=0;k<3;k++) {
      const lo=Math.max(end(a,k,-1),end(b,k,-1)),hi=Math.min(end(a,k,1),end(b,k,1));
      if (lo<=hi+1e-6) p[k]=tidy(clamp(p[k],lo,hi));
    }
  }
  function slide(d,i,shift,stick=true) {
    const b=d.parts[i];
    const {parent,set}=family(d,i);
    const delta=shift.slice();
    if (stick&&parent) {
      const a=block(d,parent.a);
      for (let k=0;k<3;k++) {
        const gap=b.at[k]-a.at[k],reach=(b.size[k]+a.size[k])/2;
        if (Math.abs(Math.abs(gap)-reach)<1e-6) delta[k]=0;
        else delta[k]=clamp(gap+delta[k],-reach+0.04,reach-0.04)-gap;
      }
    }
    const apply=p=>p.forEach((x,k)=>{p[k]=tidy(x+delta[k])});
    for (const p of d.parts) if (set.has(p.id)) apply(p.at);
    for (const ax of d.axles) if (set.has(ax.on)) apply(ax.at);
    for (const l of d.links) {
      if (l.q) {
        if (set.has(l.a)) apply(l.p);
        if (set.has(l.b)) apply(l.q);
      } else if (set.has(l.a)||set.has(l.b)) {
        if (set.has(l.b)) apply(l.p);
        if (stick) constrain(d,l,l.p);
      }
    }
  }
  function resize(d,i,k,size) {
    const b=d.parts[i],{parent}=family(d,i);
    const change=tidy((size-b.size[k])/2);
    let anchor=0;
    if (parent) {
      const a=block(d,parent.a);
      if (Math.abs(Math.abs(a.at[k]-b.at[k])-(a.size[k]+b.size[k])/2)<1e-6) {
        anchor=Math.sign(b.at[k]-a.at[k]);
      }
    }
    b.size[k]=size;
    if (anchor) {
      const delta=[0,0,0];delta[k]=anchor*change;
      slide(d,i,delta,false);
    }
    const limit=p=>{p[k]=tidy(clamp(p[k],end(b,k,-1),end(b,k,1)))};
    for (const l of d.links) {
      if (l.q) {
        if (l.a===b.id) limit(l.p);
        if (l.b===b.id) limit(l.q);
      } else if (l.a===b.id||l.b===b.id) constrain(d,l,l.p);
    }
  }
  function moveEye(d,i,key,p) {
    const l=d.links[i],a=block(d,key==='p'?l.a:l.b);
    l[key]=p.map((x,k)=>tidy(clamp(x,end(a,k,-1),end(a,k,1))));
    if (!l.q) constrain(d,l,l.p);
  }
  function erase(d,type,i) {
    if (type==='parts') {
      if (d.parts.length===1) throw Error('请保留至少一块主梁');
      const id=d.parts[i].id;
      d.links=d.links.filter(l=>l.a!==id&&l.b!==id);
      d.axles=d.axles.filter(l=>l.on!==id);
    }
    d[type].splice(i,1);
    return ['parts',0];
  }
  W.assembly={blank,newPart,newAxle,newLink,kind,slide,resize,moveEye,erase,tidy,block};
  if (typeof module!=='undefined') module.exports=W;
})();
