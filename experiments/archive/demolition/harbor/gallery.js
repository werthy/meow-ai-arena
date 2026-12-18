// Handwritten controls for the five public layouts. No outcomes are bundled here.
(function(){
  'use strict';
  const ram=(duration=2,y=1.55,angle=0,at=.5)=>({kind:'ram',stroke:5.35,at,duration,y,angle});
  const belt=(from,to,speed,width)=>({kind:'belt',from,to,speed,width});
  function grab(s,clearance=4.2,depth=4.7,to=3.3,h=2.5,duration=2.7){
    const x=s.boats[0].x,z=s.z,end=3+duration;
    return {kind:'grab',depth,path:[[0,0,11,z,7],[1.2,0,.01,z,7],[2.1,0,.01,z,clearance],
      [3,0,h,z,clearance],[end,x,h,to,clearance],[end+1,x,h,to,8],[end+2,x,11,to,8]]};
  }
  const flash=level=>[{kind:'flip',level,at:1},ram(2.1,1.55,0,1.3),belt([0,-8.2],[0,0],6.8,7.8)];
  const fork=()=>[ram(),...[-1,1].map(k=>belt([1.88*k,-4.6],[4.68*k,-.4],8,3.6))];
  const gallery=[
    [['短臂直送',[ram()]],['空中翻转',[{kind:'flip',at:2.5,level:3},ram(2.1,1.55,0,1.3)]],
      ['快推一把',[ram(1.45)]]],
    [['长带接力',[ram(),belt([0,-8.2],[0,0],7,6.5)]],['双格蓄能',flash(2)],['三格蓄能',flash(3)]],
    [['跨岸一抓',[grab(Port.maps[2])]],['斜向接力',[ram(2,1.55,19),belt([2.4,-4.6],[5.4,-1.8],6.8,5.8)]],
      ['原地直推',[ram()]]],
    [['底层出手',[ram()]],['高位出手',[ram(1,7.8)]],['缓进慢推',[ram(2.8,7.8)]]],
    [['燕尾分流',fork()],['一带两船',[ram(),belt([0,-5.2],[0,0],8,8)]],['高处直送',[ram(.66,7.8)]]]
  ];
  Object.assign(Port,{ram,belt,grab,flash,fork,gallery});
})();
