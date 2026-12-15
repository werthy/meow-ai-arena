'use strict';
// Keep file:// usable without fetch, a server or a packaged copy of the renderer.
const fs=require('node:fs'),path=require('node:path');
const {isDeepStrictEqual:equal}=require('node:util');
const lineup=require('./lineup.cjs');
function inputs(){
  const rows=lineup.map(({key,runs})=>{
    const clips=runs.map(({d,track,options,step},i)=>({
      ...(!i||!equal(d,runs[0].d))&&{d},
      ...(!i||!equal(track,runs[0].track))&&{track},
      options,step
    }));
    return '  '+JSON.stringify(key)+':'+JSON.stringify(clips).replaceAll('<','\\u003c');
  });
  return '// Generated from lineup.cjs by node build.cjs --update. Inputs and verdict steps only.\n'+
    'Workshop.reels={\n'+rows.join(',\n')+'\n};\n';
}
const inputFile=path.join(__dirname,'films.js');
function check(){
  const data=fs.readFileSync(inputFile,'utf8').replaceAll('\r\n','\n');
  if(data!==inputs())throw Error('Run node build.cjs --update after changing the lineup');
}
function build(){
  check();
  const html=require('../../pack.cjs').discoveries();
  if(/<script src=|<link rel="stylesheet"|https?:\/\/cdn\./i.test(html)||!html.includes('<template id="licenses">'))
    throw Error('Incomplete offline file');
  const dir=path.resolve(__dirname,'../../.local');
  fs.mkdirSync(dir,{recursive:true});
  const out=path.join(fs.mkdtempSync(path.join(dir,'reel-')),'show.html');
  fs.writeFileSync(out,html,{flag:'wx'});
  return out;
}
module.exports={inputs,check,build};
if(require.main===module){
  if(process.argv.includes('--update'))fs.writeFileSync(inputFile,inputs());
  else if(process.argv.includes('--check'))check();
  else console.log(build());
}
