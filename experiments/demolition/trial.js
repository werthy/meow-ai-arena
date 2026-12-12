// Local protocol smoke test. Only runs the bundled, trusted planner.
const {spawnSync}=require('node:child_process');
const {join}=require('node:path');
const {scene,run}=require('./engine');
const fs=require('node:fs');

function submit(s) {
  const child=spawnSync(process.execPath,[join(__dirname,'planner.js')],{
    input:JSON.stringify(s),encoding:'utf8',timeout:3000,maxBuffer:65536
  });
  if (child.error || child.status!==0) throw child.error ?? Error(child.stderr);
  return JSON.parse(child.stdout);
}

function trial() {
  const demo=scene();
  const fixed=submit(demo);
  const results=[];
  for (const s of [demo,scene(5,42,-12),scene(6,46,16),scene(7)]) {
    const plan=submit(s);
    const a=run(s,plan,false).result;
    let old;
    try { old=run(s,fixed,false).result.reason; } catch(e) { old=e.message; }
    results.push({rows:(s.blocks.length-1)/4,pitch:s.blocks[1].x-s.blocks[0].x,
      offset:s.blocks.at(-1).x-s.center,fixed:old,planner:a.reason,cost:a.cost});
  }
  return results;
}
if (require.main===module) {
  console.table(trial());
  if (process.argv.includes('--replay')) {
    const s=scene();
    fs.mkdirSync(join(__dirname,'.local'),{recursive:true});
    fs.writeFileSync(join(__dirname,'.local','trial.json'),JSON.stringify(run(s,submit(s))));
  }
}
module.exports={submit,trial};
