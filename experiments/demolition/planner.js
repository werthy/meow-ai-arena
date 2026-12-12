// Trusted example. The only input is the current scene.
function solve(s) {
  const tiles=s.blocks.filter(b=>!b.sign);
  const levels=[...new Set(tiles.map(b=>b.y))].sort((a,b)=>b-a);
  const keep=Math.floor((s.floor-s.line-s.blocks.find(b=>b.sign).h)/tiles[0].h);
  const moves=[];
  for (const y of levels.slice(keep)) {
    const row=tiles.filter(b=>b.y===y).sort((a,b)=>a.x-b.x);
    row.forEach((b,i)=>{
      const side=i<2?-1:1;
      moves.push({id:b.id,x:s.center+side*(116+(side<0?1-i:i-2)*46)});
    });
  }
  return moves;
}
if (typeof module==='object') {
  module.exports=solve;
  if (require.main===module) {
    const input=require('node:fs').readFileSync(0,'utf8');
    console.log(JSON.stringify(solve(JSON.parse(input))));
  }
} else globalThis.solve=solve;
