// A small numeric control language for editable entries. A program is a list
// of assignments and branches, with no objects, host calls, loops or eval.
(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('./stage.js'):Bay;
  const sensors=('x y z vx vy vz speed heading turnRate up pitch pitchRate t dt onGround detached '+
    'tx tz dx dz dist goalX goalZ last pi').split(' ');
  const registers=Array.from({length:8},(_,i)=>'m'+i);
  const math={
    abs:Math.abs,sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,atan2:Math.atan2,
    min:(a,b)=>Math.min(a,b),max:(a,b)=>Math.max(a,b),hypot:(a,b)=>Math.hypot(a,b),
    sign:Math.sign,floor:Math.floor,round:Math.round,
    wrap:a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp:(n,a,b)=>Math.max(a,Math.min(b,n))
  };
  const ops={
    '||':[1,(a,b)=>+(!!a||!!b)],'&&':[2,(a,b)=>+(!!a&&!!b)],
    '==':[3,(a,b)=>+(a===b)],'!=':[3,(a,b)=>+(a!==b)],
    '<':[4,(a,b)=>+(a<b)],'>':[4,(a,b)=>+(a>b)],'<=':[4,(a,b)=>+(a<=b)],'>=':[4,(a,b)=>+(a>=b)],
    '+':[5,(a,b)=>a+b],'-':[5,(a,b)=>a-b],'*':[6,(a,b)=>a*b],'/':[6,(a,b)=>a/b],'%':[6,(a,b)=>a%b]
  };
  function tokens(source){
    if(typeof source!=='string'||source.length>6000)throw Error('脚本最多 6000 字符');
    const list=[],re=/\/\/[^\r\n]*|\s+|[A-Za-z_]\w*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[=<>!]=|&&|\|\||[+\-*/%<>!(){}=,;?:]|./gu;
    let line=1;
    for(const [word] of source.matchAll(re)){
      if(/^\s/.test(word)){line+=word.split('\n').length-1;continue}
      if(word.startsWith('//'))continue;
      if(list.length>=768)throw Error('脚本太长，请精简表达式');
      list.push({word,line});
    }
    list.push({word:'',line});
    return list;
  }
  // Compile to a tree of pure functions. Compile again to start a fresh trial.
  function compile(source,d,bill){
    const outputs=[...B.controls(d),'point'],keys=[...outputs,...registers];
    const known=new Set([...keys,...sensors]);
    const stream=tokens(source);
    // Count the submitted syntax once, including both arms of every branch.
    // Nothing in the pilot or the judge reads the bill during a trial.
    const cost={writes:0,branches:0,operators:0,calls:0,numbers:0};
    let at=0,commands=0;
    const here=()=>stream[at].word;
    const eat=s=>here()===s?(at++,true):false;
    function fail(message,line=stream[at].line){throw Error('脚本第 '+line+' 行，'+message)}
    function need(s){if(!eat(s))fail('需要 '+s)}
    function checked(fn,line){
      return env=>{
        const n=fn(env);
        if(!Number.isFinite(n))fail('计算结果无效，请检查除数和函数参数',line);
        return n;
      };
    }
    function value(depth){
      const word=here(),line=stream[at].line;
      if(eat('(')){const f=expr(depth+1);need(')');return f}
      if(['-','+','!'].includes(word)){
        cost.operators++;
        at++;
        const f=expr(depth+1,7);
        return word==='!'?v=>+!f(v):word==='-'?v=>-f(v):f;
      }
      if(/^[\d.]/.test(word)){
        cost.numbers++;
        const n=Number(word);
        if(!Number.isFinite(n))fail('数值过大');
        at++;return ()=>n;
      }
      if(Object.hasOwn(math,word)){
        cost.calls++;
        at++;need('(');
        const fn=math[word],args=[];
        for(let i=0;i<fn.length;i++){if(i)need(',');args.push(expr(depth+1))}
        need(')');
        return checked(v=>fn(...args.map(arg=>arg(v))),line);
      }
      if(!known.has(word))fail(word?'未知变量 '+word:'缺少表达式');
      at++;
      return env=>env[word]??env[word.replace(/\d+$/,'')];
    }
    function expr(depth=0,p=0){
      if(depth>32)fail('表达式嵌套太深');
      let left=value(depth);
      while(Object.hasOwn(ops,here())&&ops[here()][0]>=p){
        cost.operators++;
        const word=here(),line=stream[at].line,[prec,fn]=ops[word],a=left;
        at++;
        const b=expr(depth+1,prec+1);
        left=word==='&&'?v=>a(v)?+!!b(v):0:word==='||'?v=>a(v)?1:+!!b(v):checked(v=>fn(a(v),b(v)),line);
      }
      if(!p&&eat('?')){
        cost.branches++;
        const a=left,yes=expr(depth+1);need(':');
        const no=expr(depth+1);
        left=v=>a(v)?yes(v):no(v);
      }
      return left;
    }
    function group(depth=0){
      if(depth>12)fail('条件嵌套太深');
      if(depth)need('{');
      const lines=[];
      while(here()&&here()!=='}'){
        if(eat(';'))continue;
        if(eat('if')){
          cost.branches++;
          need('(');const test=expr();need(')');
          const yes=group(depth+1),no=eat('else')?group(depth+1):null;
          lines.push(v=>test(v)?yes(v):no?.(v));continue;
        }
        const local=eat('let'),name=here();
        if(!/^[A-Za-z_]\w*$/.test(name))fail('需要变量名');
        if(local){
          if(depth)fail('请在条件之前声明变量');
          if(known.has(name)||Object.hasOwn(math,name)||['let','if','else'].includes(name))fail('变量名已使用 '+name);
        }else if(!known.has(name)||sensors.includes(name))fail('不能写入 '+name+'，新变量用 let 声明');
        at++;need('=');
        cost.writes++;
        const fn=expr();
        if(!eat(';')&&here()&&here()!=='}'&&stream[at].line===stream[at-1].line)fail('请换行或使用分号');
        if(local)known.add(name);
        if(outputs.includes(name)&&name!=='point')commands++;
        lines.push(v=>{v[name]=fn(v)});
      }
      if(depth)need('}');
      return env=>{for(const fn of lines)fn(env)};
    }
    const step=group();
    if(here())fail('多余的 }');
    if(!commands)fail('请给至少一个电机赋值');
    if(bill)Object.assign(bill,cost);
    const memory=Object.fromEntries(registers.map(k=>[k,0]));
    return snapshot=>{
      const env=Object.assign(Object.create(null),memory,snapshot,{pi:Math.PI,left:1,right:1});
      for(const k of outputs)if(env[k]===undefined&&!/^(left|right)\d/.test(k))env[k]=1;
      step(env);
      for(const k of registers)memory[k]=env[k];
      const out={};
      for(const k of outputs)if(env[k]!==undefined)out[k]=env[k];
      return out;
    };
  }
  function estimate(data){
    const {route}=B.validate(data),{script,design}=data,parts={};
    compile(script,design,parts);
    const lines=script.split(/\r?\n/).filter(line=>line.split('//')[0].trim()).length;
    const logic=parts.writes+parts.branches+parts.operators+parts.calls;
    const points=route.length,code=logic+parts.numbers;
    return {lines,parts,logic,code,points,total:code+2*points};
  }
  Object.assign(B,{compile,math,sensors,estimate});
  if(node)module.exports=B;
})();
