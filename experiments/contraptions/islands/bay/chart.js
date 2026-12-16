(function(){
  'use strict';
  const M=Bay.map,ink='#123549',red='#b94118',teal='#00645f',white='#fffdf0';
  const clamp=(a,l,r)=>Math.min(r,Math.max(a,l));
  const coord=(v,x,z,h=0)=>v.project(x,M.ground(x,z)+h,z);
  function line(g,pts,color,size,dash=[]){
    if(pts.length<2)return;
    g.beginPath();g.lineJoin='round';g.lineCap='round';g.setLineDash(dash);
    for(const pt of pts)g.lineTo(pt[0],pt[1]);
    g.strokeStyle=color;g.lineWidth=size;g.stroke();g.setLineDash([]);
  }
  function dot(g,x,y,r,c,border=white,pen=2){
    g.fillStyle=c;g.strokeStyle=border;g.lineWidth=pen;
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();if(pen)g.stroke();
  }
  function label(g,xy,label,c,w,h,up,offset){
    const [a,b,depth]=xy;
    if(depth>1||a<0||a>w||b<0||b>h)return;
    const compact=w<640||h<345,r=compact?11:14,pad=compact?8:11;
    g.font='bold '+(compact?12:15)+'px "Microsoft YaHei",system-ui';
    g.textAlign='center';g.textBaseline='middle';
    const full=Math.ceil(g.measureText(label).width)+2*pad;
    const x=clamp(a,6+full/2,w-6-full/2);
    const above=b>76+r+offset&&up||b>h-85;
    const y=clamp(b+(above?-1:1)*(offset+r+13),r+7,h-r-8);
    line(g,[[x,y],[a,b]],white,5);line(g,[[x,y],[a,b]],c,2);
    g.beginPath();g.roundRect(x-full/2,y-r,full,r*2,8);
    g.lineWidth=2;g.strokeStyle=white;g.fillStyle=c;g.fill();g.stroke();
    g.fillStyle=white;g.fillText(label,x,y+0.4);
    dot(g,a,b,compact?4.5:6,c);
  }
  function routePoints(entry){
    const start=M.places[entry.from],end=M.places.mill;
    return [[start.x,start.z],...entry.route,[end.x,end.z]];
  }
  function chart(v,canvas,radar){
    const g=canvas.getContext('2d'),mini=radar.querySelector('canvas'),q=mini.getContext('2d');
    let W=0,H=0,markers=[];
    function resize(){
      const k=Math.min(2,devicePixelRatio||1);
      W=canvas.clientWidth;H=canvas.clientHeight;
      if(canvas.width!==Math.round(W*k)||canvas.height!==Math.round(H*k)){
        canvas.width=Math.round(W*k);canvas.height=Math.round(H*k);
      }
      g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);
    }
    function track(ctx,project,r,t,c,wide){
      if(!r)return;
      const trail=[];
      for(let i=0;i<t;i+=5)trail.push(project(...Bay.point(r,i)));
      const tip=project(...Bay.point(r,t));
      trail.push(tip);
      line(ctx,trail,white,wide+2.4);line(ctx,trail,c,wide);
      dot(ctx,...tip.slice(0,2),wide+3,c,white,wide*0.58);
    }
    function traces(ctx,project,runs,run,tick,width){
      for(const f of runs)if(f.film!==run)track(ctx,project,f.film,tick,f.color,width-0.4);
      const current=runs.find(f=>f.film===run);
      track(ctx,project,run,tick,current.color,width+0.6);
    }
    function thumbnail(entry,run,tick,other,lane,runs){
      const w=mini.width,h=mini.height;
      q.clearRect(0,0,w,h);
      q.drawImage(v.overview,0,0,w,h);
      const project=(x,y,z)=>[(x-M.west)*w/(M.east-M.west),(z-M.north)*h/(M.south-M.north)];
      const pts=routePoints(entry).map(([x,z])=>project(x,0,z));
      line(q,pts,'#153b4c',3,[6,7]);
      dot(q,...pts.at(-1),8,red,white,3);
      if(runs)return traces(q,project,runs,run,tick,4);
      track(q,project,other,tick,lane?teal:red,4);
      track(q,project,run,tick,lane?red:teal,5);
    }
    function plans(data){
      const pts=routePoints(data).map(([x,z])=>coord(v,x,z,0.25));
      const small=W<510||H<350;
      line(g,pts,'#fff9de',small?3:5);
      line(g,pts,teal,small?2:3,[6,5]);
      markers=pts.slice(1,-1);
      g.textAlign='center';g.textBaseline='middle';g.font='bold 12px system-ui';
      const size=small?7:10;
      for(const [i,[x,y]] of markers.entries()){
        dot(g,x,y,size,ink);
        if(!small||v.zoom<0.51){
          g.fillStyle=white;g.fillText(String(i+1),x,y);
        }
      }
      const [x,y]=pts[0],a=data.heading*Math.PI/180;
      line(g,[[x,y],[x+Math.cos(a)*26,y+Math.sin(a)*26]],white,6);
      line(g,[[x,y],[x+Math.cos(a)*26,y+Math.sin(a)*26]],teal,3);
      dot(g,x,y,size,teal);
      dot(g,...pts.at(-1).slice(0,2),size,red);
    }
    function scaleBar(){
      if(W<620||H<295)return;
      const unit=v.unitsPerPixel,span=[1,2,5,10,20,50,100].filter(n=>n/unit<=125).at(-1)||1;
      const n=span/unit,x=W-23,y=H-24;
      g.textAlign='center';g.textBaseline='bottom';g.font='bold 14px "Microsoft YaHei",system-ui';
      g.strokeStyle=white;g.lineWidth=4;
      g.strokeText(span+' 格',x-n/2,y-6);
      g.fillStyle=ink;g.fillText(span+' 格',x-n/2,y-6);
      const ticks=[[x-n,y-5],[x-n,y],[x,y],[x,y-5]];
      line(g,ticks,white,6);line(g,ticks,ink,2.5);
    }
    function show(entry,run,tick,edit,other,lane,runs){
      resize();
      const overview=v.mode==='overview';
      radar.hidden=overview||!!edit;
      if(edit){plans(edit);scaleBar();return}
      if(!overview){thumbnail(entry,run,tick,other,lane,runs);return}
      const main=M.places[entry.from],goal=M.places.mill,small=W<600||H<325;
      const project=(x,y,z)=>v.project(x,y,z);
      if(tick&&runs){
        traces(g,project,runs,run,tick,small?2.4:3.5);
      }else if(tick){
        const pts=routePoints(entry).map(([x,z])=>coord(v,x,z));
        line(g,pts,'#133d4bd6',small?1.4:2.3,[6,6]);
        track(g,project,other,tick,lane?teal:red,2.6);
        track(g,project,run,tick,lane?red:teal,small?2.25:3.7);
      }else{
        const name=small?'出发':main.name+'出发';
        label(g,coord(v,main.x,main.z,0.9),name,teal,W,H,true,9);
        if(!small&&v.zoom<1.28){
          for(const pl of [M.places.wood,M.places.village,M.places.quay]){
            if(pl===main)continue;
            const [x,y]=coord(v,pl.x,pl.z);
            if(x<46||y<62||x>W-60||y>H-71)continue;
            g.font='bold 13px "Microsoft YaHei",system-ui';g.textBaseline='middle';
            g.lineWidth=3.5;g.strokeStyle='#fff9e1';g.strokeText(pl.name,x,y);
            g.fillStyle=ink;g.fillText(pl.name,x,y);
          }
        }
      }
      if(!run.result.ok||tick*3<run.result.step)
        label(g,coord(v,goal.x,goal.z,5.8),'旧风车',red,W,H,true,9);
      if(tick&&runs)return;
      if(tick&&other){
        const legend=lane?'橙色为当前，青色为对照':'青色为当前，橙色为对照';
        g.font='bold 13px "Microsoft YaHei",system-ui';g.textAlign='right';g.textBaseline='bottom';
        g.lineWidth=4;g.strokeStyle=white;
        if(!small){g.strokeText(legend,W-20,H-19);g.fillStyle=ink;g.fillText(legend,W-20,H-19)}
      }else scaleBar();
    }
    function pick(x,y){
      let near=-1,d=17;
      for(let i=0;i<markers.length;i++){
        const [u,v]=markers[i],gap=Math.hypot(u-x,v-y);
        if(gap<=d){near=i;d=gap}
      }
      return near;
    }
    return {show,pick};
  }
  Bay.chart=chart;
})();
