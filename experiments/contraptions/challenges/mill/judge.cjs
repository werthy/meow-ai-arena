'use strict';
// Fixed-start practice. Only the workbench can choose spawns and replay motor tapes.
const fs = require('node:fs');
const mill = require('./submission.js');

function parse(raw) {
  if (Buffer.byteLength(raw) > 120000) throw Error('作品文件超过 120 KB');
  const input = JSON.parse(raw.replace(/^\uFEFF/, ''));
  const allowed = ['design', 'route', 'script', 'from', 'heading'];
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !allowed.includes(key))) {
    throw Error('只接收 design、route、script、from、heading');
  }
  const {from = 'pasture', heading = 0} = input;
  if (from !== 'pasture' || heading !== 0) throw Error('本题从高山牧场出发，车头朝东');
  return mill.validateEntry(input);
}

async function judge(raw) {
  const entry = parse(raw);
  const {rate, events, result} = await mill.attempt(entry, {record:false});
  return {rate, events, result, controlCost:mill.estimate(entry)};
}

async function main(args) {
  if (args.length !== 1) throw Error('用法：node judge.cjs 作品.json');
  const stat = fs.statSync(args[0]);
  if (!stat.isFile() || stat.size > 120000) throw Error('请提供不超过 120 KB 的 JSON 文件');
  const verdict = await judge(fs.readFileSync(args[0], 'utf8'));
  console.log(JSON.stringify(verdict));
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = {parse, judge};
