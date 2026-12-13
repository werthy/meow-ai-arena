'use strict';

// Policies fixed before the sweep. Coordinates, clock rates and designs are
// crossed, not independent samples from a distribution of future players.
const { simulate, designs, lowerTip } = require('./machines.js');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

async function measure({ course, speed, design, shift, hz }) {
  const run = await simulate({ course, speed, design, shift, hz, record: false });
  const r = run.result;
  return [r.hit, r.longest, r.held, r.first, ...r.layers];
}

function schedule() {
  const rows = [];
  const { plain, low, tall, hook } = designs;
  const cases = { empty: null, plain, low, tall, hook };
  for (const d of [0.2,0.6,1.5,3.5]) cases['drop' + d] = lowerTip(d);
  for (const course of ['thin','thick']) for (const [id, design] of Object.entries(cases)) {
    for (const speed of design ? [14,28] : [14]) {
      for (const hz of [60,90,120]) for (const shift of [-0.25,0,0.25]) {
        rows.push({ course, id, design, speed, hz, shift });
      }
    }
  }
  return rows;
}

function summarize(rows, results) {
  const groups = {};
  rows.forEach(({ course, id, speed, hz, shift },i) => {
    const key = [course, id, speed].join('/');
    const g = groups[key] ??= { tests: 0, ground: 0, high1s: 0, final1s: 0 };
    const [hit, longest, held] = results[i];
    g.tests++;
    if (hit !== null) g.ground++;
    if (longest >= hz) g.high1s++;
    if (held >= hz) g.final1s++;
    if (hz === 90 && !shift) g.reference = results[i];
  });
  return { runs: results.length,
    sha256: createHash('sha256').update(JSON.stringify(results)).digest('hex'), groups };
}

// Keep WASM allocations bounded. Each task still creates a fresh Rapier module.
async function batch(tasks, worker = __filename, parallel = 3) {
  const output = [];
  for (let i = 0; i < tasks.length; i += parallel * 12) {
    const chunks = [];
    for (let j = i; j < Math.min(tasks.length,i+parallel*12); j += 12) {
      chunks.push(new Promise((resolve,reject) => {
        const w = new Worker(worker, { workerData: tasks.slice(j,j+12), stderr: true });
        let value, stderr = '';
        w.stderr.on('data', s => { stderr += s; });
        w.on('error', reject);
        w.once('message', data => { value = data; });
        w.once('exit', code => {
          if (code || !value) reject(Error('Worker ' + code + ' ' + stderr));
          else resolve(value);
        });
      }));
    }
    output.push(...(await Promise.all(chunks)).flat());
  }
  return output;
}

function report(name, data) {
  const path = join(__dirname,name);
  if (process.argv.includes('--write')) writeFileSync(path,JSON.stringify(data,null,2)+'\n');
  else assert.deepEqual(data, JSON.parse(readFileSync(path,'utf8')));
  console.log(name, data.runs, data.sha256);
}
async function main() {
  const rows = schedule();
  const results = await batch(rows);
  const summary = summarize(rows,results);
  console.table(summary.groups);
  report('survey.json',summary);
}

async function work(fn) {
  const out = [];
  for (const row of workerData) out.push(await fn(row));
  parentPort.postMessage(out);
}
module.exports = { batch, report, work };
if (require.main === module) {
  if (isMainThread) main();
  else work(measure);
}
