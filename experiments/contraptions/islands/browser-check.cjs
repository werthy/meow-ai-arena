'use strict';
// Optional offline UI checks. No server, accounts, downloads of dependencies
// or access to an existing browser profile. See README.md for prerequisites.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const args=process.argv.slice(2);
const all=args.includes('--all');
const file=args.find(arg=>!arg.startsWith('--'))||path.join(__dirname,'index.html');
const url=pathToFileURL(path.resolve(file)).href;
const ready=async p=>{
  await p.waitForFunction(()=>window.Workshop?.app?.run||document.querySelector('#failure')?.hidden===false);
  assert.equal(await p.locator('#failure').isVisible(),false,await p.locator('#failure').textContent());
};
const pair=p=>p.waitForFunction(()=>document.getElementById('study')?.open&&document.getElementById('studyBusy')?.hidden);
const seek=(p,selector,n)=>p.evaluate(([selector,n])=>{
  const s=document.querySelector(selector);
  s.value=n===null?s.max:n;s.dispatchEvent(new Event('input'));
},[selector,n]);
const final=(p,s)=>seek(p,s,null);
const screen=async(p,selector,width,height)=>{
  await p.setViewportSize({width,height});
  const overflow=await p.locator(selector).evaluate(n=>n.scrollWidth-n.clientWidth);
  assert.ok(overflow<=1,selector+' at '+width+' overflows by '+overflow);
};
async function start(p) {
  assert.equal(await p.locator('#title').innerText(),'潜过海闸');
  await p.click('#atlas');
  const n=await p.evaluate(()=>Workshop.levels.length);
  assert.equal(await p.locator('.challenge').count(),n);
  for (const w of [320,390,1024,1280,1440]) await screen(p,'#sheet',w,900);
  await p.keyboard.press('Escape');
  for (const n of [1.95,2]) {
    await p.click('#more');
    await p.waitForFunction(value=>Workshop.app.run&&Workshop.app.n===value,n);
  }
  await p.click('#inspect');await final(p,'#seek');
  assert.equal(await p.locator('#status').innerText(),'已达标');
  assert.equal(await p.locator('#events button.break').count(),1);
  await p.locator('#events button.break').click();
  const tick=+await p.inputValue('#seek');
  await p.click('#frame');assert.equal(+await p.inputValue('#seek'),tick+1);
  await p.click('#compare');await pair(p);
  await p.selectOption('#pairKind','safe');await pair(p);
  await p.click('#findSplit');
  assert.equal(await p.inputValue('#twinSeek'),'210');
  await p.click('#twinNext');assert.equal(await p.inputValue('#twinSeek'),'211');
  await p.click('#pairInspect');await final(p,'#twinSeek');
  assert.deepEqual(await p.locator('.trialState').allTextContents(),['已达标','未达标']);
  await p.keyboard.press('Escape');await p.click('#safe');await ready(p);
  assert.ok(await p.evaluate(()=>Workshop.app.run.practice&&!Workshop.app.run.result.ok));
}
async function materials(p) {
  await p.click('#lab');
  for (const test of ['float','strain','slide','bounce']) {
    await p.click('[data-test='+test+']');
    await p.waitForSelector('#benchPlay:enabled');
    await final(p,'#film');
    const values=await p.locator('.benchLane .reading').allTextContents();
    assert.equal(values.length,2);
    assert.notEqual(values[0],values[1],test);
  }
  await p.click('#showSix');await p.waitForSelector('#tableArea .measured');
  assert.equal(await p.locator('#tableArea .measuredValue').count(),6);
  assert.equal(await p.locator('#tableArea .broken').count(),0);
  assert.match(await p.locator('.measuredValue').nth(4).innerText(),/1\.59/);
  await p.click('[data-test=strain]');await p.waitForSelector('#tableArea .measured');
  await final(p,'#film');
  assert.match(await p.locator('#labDelta').innerText(),/79%.*55%/);
  assert.equal(await p.locator('#tableArea .broken').count(),4);
  await p.locator('#reach').press('End');await p.waitForSelector('#tableArea .measured');
  assert.equal(await p.locator('#tableArea .broken').count(),6);
  assert.equal(await p.inputValue('#film'),'240');
  await p.click('#labLock');await p.click('[data-test=bounce]');await p.waitForSelector('#tableArea .measured');
  assert.equal(await p.inputValue('[aria-label="左侧材料"]'),'pine');
  await p.click('#labSuggest');await p.waitForSelector('#tableArea .measured');
  assert.equal(await p.inputValue('[aria-label="右侧材料"]'),'rubber');
  await screen(p,'#materials',390,844);
}
async function assembly(p) {
  await p.click('#limits');await p.getByRole('button',{name:'全部开放'}).click();
  await p.click('#sheet .teal');await ready(p);
  await p.click('#blank');await p.click('#join');
  await p.selectOption('#joinWhich','belt');await p.click('#joinApply');
  await p.click('button[data-type=links]');await p.selectOption('#pick','2');
  await p.click('#fit');await p.click('#fit');await p.click('#solidView');
  await p.getByLabel('绕法',{exact:true}).selectOption('1');
  await p.getByLabel('转速倍数',{exact:true}).fill('2.5');await p.keyboard.press('Tab');
  await p.click('#undo');await p.click('#redo');
  await p.click('#commit');await ready(p);
  assert.equal(await p.evaluate(()=>Workshop.app.run.design.links[2].belt.ratio),2.5);
  await p.click('#inspect');await seek(p,'#seek',112);
  assert.match(await p.locator('#channels').innerText(),/扭矩/);
  await p.click('#keep');await p.fill('#sheet .saveName','<b>皮带架</b>');await p.click('#sheet .teal');
  await p.click('#archive');
  assert.equal(await p.locator('.saved strong').innerText(),'<b>皮带架</b>');
}
async function notebook(p) {
  await p.click('#notebook');await pair(p);
  const ids=await p.evaluate(()=>Workshop.levels.map(s=>s.id));
  assert.equal(await p.locator('#chapter option').count(),ids.length);
  for (const id of all?ids:['airpost','pillow','slip','gait']) {
    await p.selectOption('#chapter',id);await pair(p);await final(p,'#twinSeek');
    assert.ok(p.url().endsWith('#try/'+id),id);
    const states=await p.locator('.trialState').allTextContents();
    assert.equal(states.length,2,id);
    assert.ok(states.every(t=>['已达标','未达标'].includes(t)),id+' '+states);
  }
  const n=await p.inputValue('#twinSeek');
  await p.locator('.dial button[aria-label="减少一档"]').first().click();await pair(p);
  assert.equal(n,await p.inputValue('#twinSeek'));
  await p.keyboard.press('Escape');await p.waitForURL(/#dive$/);
  for (const [key,expected] of [['ridge',['已达标','未达标']],['express',['未达标','已达标']]]) {
    await p.goto(url+'#pair/'+key);await pair(p);await final(p,'#twinSeek');
    assert.deepEqual(await p.locator('.trialState').allTextContents(),expected);
    await p.keyboard.press('Escape');await p.waitForURL(url+'#map/'+key);
  }
  assert.equal(await p.evaluate(()=>localStorage.getItem('islands.v1.lastTrack')),null);
}

async function workshop(p) {
  const templates=await p.evaluate(()=>Object.keys(Workshop.yard.patterns));
  const keys=all?templates:['dive','loop','ridge','boost'];
  for (const key of keys) {
    await p.click('#studio');
    await p.selectOption('#templates',key);await p.click('#templateUse');await p.click('#courseRun');
    await ready(p);
    assert.ok(await p.evaluate(()=>Workshop.app.run.result.ok),key);
    assert.ok(await p.locator('#practice').isVisible());
    assert.ok(await p.locator('#variants').isHidden());
    await final(p,'#seek');
  }
  await p.click('#recall');
  assert.equal(await p.locator('#sheet .saved').count(),keys.length);
  await p.keyboard.press('Escape');
  await p.click('#studio');
  await p.selectOption('#templates','lock');await p.click('#templateUse');
  await p.selectOption('#terrain','water');await p.click('#mapHistory button:first-child');
  assert.equal(await p.inputValue('#terrain'),'road');
  await p.click('#tiles [data-type=ring]');await p.click('#tiles [data-type=stack]');
  assert.equal(await p.locator('#tiles :enabled').count(),0);
  await p.click('#segmentOrder [title="向左移一段"]');
  await p.click('#segmentOrder [title="移除这段"]');await p.click('#segmentOrder [title="移除这段"]');
  const name='自制关 <ABC>';
  await p.fill('#courseName',name);await p.click('#courseSave');
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#courseExport')]);
  const location=await file.path(),data=JSON.parse(fs.readFileSync(location,'utf8'));
  assert.equal(data.name,name);assert.ok(!('d' in data));
  await p.selectOption('#templates','blank');await p.click('#templateUse');
  await p.setInputFiles('#courseFile',location);
  await p.waitForFunction(n=>document.querySelector('#courseName').value===n,name);
  await p.click('#courseRun');await ready(p);
  await p.reload();await ready(p);
  assert.equal(await p.locator('#title').textContent(),name);
}
async function sets(p) {
  const finished=text=>p.waitForFunction(t=>document.getElementById('seriesScore')?.textContent==='通过 '+t,text);
  const start=await p.evaluate(()=>JSON.stringify([Workshop.app.d,Workshop.app.solved]));
  await p.click('#seriesOpen');await finished('4 / 6');
  await p.click('#seriesMore');await finished('6 / 6');
  assert.match(await p.locator('#seriesRows').innerText(),/上次未过/);
  await p.locator('.setTask').nth(4).click();
  await p.selectOption('#seriesJump','1');
  assert.ok(+await p.inputValue('#seriesSeek')>0);
  for (const w of [320,390,760,1280]) await screen(p,'#series',w,800);
  await p.click('#seriesMake');await p.click('#taskClear');
  assert.ok(await p.isDisabled('#taskApply'));
  await p.selectOption('#taskLevel','all');await p.click('#taskAdd');
  const option=await p.locator('#taskChoice option').filter({hasText:'潜入漂木港'}).first().getAttribute('value');
  await p.selectOption('#taskChoice',option);await p.click('#taskAdd');
  await p.getByRole('button',{name:'清除附加限制'}).click();
  await p.fill('#draftName','四次潜航');await p.click('#taskApply');
  await p.selectOption('#seriesDesign',{label:'主场 · 触底蝉'});await finished('0 / 4');
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#seriesExport')]);
  const raw=fs.readFileSync(await file.path(),'utf8');
  assert.equal(JSON.parse(raw).tasks.length,4);
  assert.ok(!raw.includes('触底蝉'));
  await p.click('#seriesLimit');await p.fill('#sheet input[name=boards]','1');
  await p.getByRole('button',{name:'写入题单'}).click();
  assert.ok(await p.isDisabled('#seriesRun'));
  await p.setInputFiles('#seriesUpload',await file.path());
  await p.waitForFunction(()=>!document.getElementById('seriesRun').disabled);
  await p.click('#seriesRun');await finished('0 / 4');
  await p.selectOption('#seriesPick','net');await finished('2 / 3');
  await p.click('#seriesLess');await finished('3 / 3');
  assert.match(await p.locator('#seriesRows').innerText(),/断 10 处/);
  await p.selectOption('#seriesPick','duet');await finished('1 / 3');
  await p.click('#seriesMore');await finished('3 / 3');
  await p.keyboard.press('Escape');await p.waitForURL(/#dive$/);
  assert.equal(await p.evaluate(()=>JSON.stringify([Workshop.app.d,Workshop.app.solved])),start);
}
async function gallery(p) {
  const ready=()=>p.waitForFunction(()=>Array.from(document.querySelectorAll('.modelCard canvas')).every(c=>c.dataset.ready));
  await p.click('#galleryOpen');await ready();
  const before=await p.evaluate(()=>JSON.stringify(Workshop.app.d));
  const expected=await p.evaluate(()=>Workshop.yard.catalog().length+Object.keys(Workshop.pieces).length);
  const drawn=[];
  for (;;) {
    await ready();
    const images=await p.locator('.modelCard').evaluateAll(ns=>ns.map(n=>{
      const c=n.querySelector('canvas');
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let painted=0;
      for (let i=3;i<data.length;i+=4) if (data[i]) painted++;
      return {id:n.dataset.id,painted};
    }));
    for (const {id,painted} of images) {assert.ok(painted>100,id+' blank');drawn.push(id)}
    if (await p.isDisabled('#galleryNext')) break;
    await p.click('#galleryNext');
  }
  assert.equal(drawn.length,expected);assert.equal(new Set(drawn).size,expected);
  await p.selectOption('#gallerySort','map');await p.selectOption('#galleryTool','belt');
  await p.selectOption('#galleryShape','wheel-less');await p.fill('#galleryFind','木脚');
  assert.equal(await p.locator('.modelCard').count(),2);
  await p.check('#galleryFit');assert.equal(await p.locator('.modelCard').count(),0);
  await p.uncheck('#galleryFit');
  for (const w of [320,390,720,1280]) await screen(p,'#gallery',w,800);
  await p.click('[data-id="gait-0"]');
  assert.match(await p.locator('#galleryRule').innerText(),/没有传动带/);
  await seek(p,'#galleryDial',4);
  for (const w of [320,390,720,1280]) await screen(p,'#gallery',w,800);
  await p.click('#galleryBorrow');
  assert.equal(await p.inputValue('#joinWhich'),'gait-0');
  assert.equal(await p.locator('#pieceMembers input:checked').count(),5);
  await p.click('#pickOne');
  assert.ok(await p.isEnabled('#joinApply'));
  await p.click('#joinApply');await p.click('#quit');
  assert.equal(await p.evaluate(()=>JSON.stringify(Workshop.app.d)),before);
  await p.goto(url+'#gallery/strut');
  await p.waitForSelector('.modelCard[data-id="bracket"]');
  assert.equal(await p.locator('.modelCard').count(),1);
  await p.click('[data-id="bracket"]');await p.click('#galleryBorrow');
  assert.equal(await p.inputValue('#joinWhich'),'bracket');
  await p.click('#joinApply');await p.click('#commit');await p.waitForFunction(()=>Workshop.app.run);
  assert.ok(await p.evaluate(()=>Workshop.app.d.links.filter(l=>l.kind==='strut').length===2));
  await p.click('#galleryOpen');await p.selectOption('#galleryTool','belt');
  await p.click('[data-id="gait-0"]');await seek(p,'#galleryDial',4);await p.click('#galleryGo');
  await p.waitForURL(/#gait$/);await p.waitForFunction(()=>Workshop.app.run?.course==='gait');
  assert.equal(await p.inputValue('#knob'),'4');
  assert.equal(await p.evaluate(()=>Workshop.app.run.result.ok),true);
  await p.click('#galleryOpen');await p.fill('#galleryFind','松木');await p.click('#galleryReset');
  await p.selectOption('#galleryTool','belt');await p.click('[data-id="gait-0"]');
  await p.click('#galleryKeep');await p.fill('.saveName','木脚甲');
  await p.getByRole('button',{name:'保存副本'}).click();await p.click('#galleryOpen');
  await p.selectOption('#gallerySource','shelf');await p.click('.modelCard');
  assert.equal(await p.locator('#galleryName').innerText(),'木脚甲');
  await p.click('#galleryUse');await p.waitForFunction(()=>Workshop.app.run);
  assert.equal(await p.evaluate(()=>Workshop.app.d.name),'木脚甲');
  console.log('检查图鉴 '+expected+' 张，拆装和存取通过');
}
async function freeField(p) {
  const scene=async id=>{await p.selectOption('#rangePick',id);await pair(p)};
  const open=async i=>{await p.click('#rangeSetup'+i);await p.waitForSelector('#freeTerrain')};
  const apply=async()=>{await p.click('#rangeApply');await pair(p)};
  const state=()=>p.evaluate(()=>JSON.stringify([Workshop.app.d,Workshop.app.solved,Workshop.app.records]));
  const before=await state();
  for (const width of [320,390,711,1041,1191,1440]) await screen(p,'.mast .wrap',width,900);
  await p.click('#roam');await pair(p);
  for (const [id,o] of Object.entries(await p.evaluate(()=>Workshop.range.examples))) {
    await scene(id);
    assert.equal(await p.locator('#pairMetric option:checked').innerText(),o.metric);
    assert.equal(await p.locator('#rangeParam1').inputValue(),o.key);
  }
  await scene('timber');
  await seek(p,'#twinSeek',240);await p.click('#rangePlus0');await pair(p);
  assert.equal(await p.inputValue('#twinSeek'),'240');
  assert.equal(await p.inputValue('#rangeDial0'),'0.5');
  assert.match(await p.locator('#pairInfo').innerText(),/相同/);
  await p.click('#rangeReset');await pair(p);
  await p.click('#rangeCopy');await pair(p);
  assert.equal(await p.inputValue('#rangeDial1'),'0.45');
  await scene('tray');await final(p,'#twinSeek');
  assert.match(await p.locator('#curveValue1').innerText(),/2.15/);
  const event=await p.locator('#rangeEvents option').filter({hasText:'离开接触面'}).first().getAttribute('value');
  await p.selectOption('#rangeEvents',event);
  assert.equal(+await p.inputValue('#twinSeek'),+event-30);
  const [save]=await Promise.all([p.waitForEvent('download'),p.click('#rangeExport')]);
  const raw=JSON.parse(fs.readFileSync(await save.path(),'utf8'));
  assert.equal(raw.lanes[0].spec.drop,0.02);
  assert.equal(raw.lanes[1].spec.drop,0.04);
  assert.equal(raw.lanes[0].d.name,'双撑托架');
  for (const width of [320,390,660,770,1280]) await screen(p,'#study',width,800);
  await open(1);
  await p.selectOption('#freeMachine','2');await p.selectOption('#freeTerrain','water');
  await p.fill('#free-current','-1.1');await p.check('#free-off');await p.fill('#free-mass','-2');
  await p.click('#rangeApply');
  assert.match(await p.locator('#sheet .alert').innerText(),/质量/);
  await p.fill('#free-mass','0.2');
  for (const width of [320,390,1280]) await screen(p,'#sheet',width,800);
  await apply();assert.match(await p.locator('.recordPane').nth(1).innerText(),/新造的机器/);
  assert.match(await p.locator('.trialState').nth(1).innerText(),/水池 · 断电/);
  await p.click('#rangeEdit1');await p.click('#join');await p.selectOption('#joinWhich','bracket');
  await p.click('#joinApply');await p.click('#commit');await pair(p);
  await p.click('#rangeKeep1');await p.fill('.saveName','试装架');
  await p.getByRole('button',{name:'保存副本'}).click();
  assert.equal(await p.evaluate(()=>Workshop.app.shelf[0].d.parts.length),3);
  await p.keyboard.press('Escape');await p.waitForURL(/#dive$/);assert.equal(await state(),before);
  await p.click('#roam');await pair(p);
  assert.equal(await p.inputValue('#rangePick'),'loaded');
  assert.match(await p.locator('.trialState').nth(1).innerText(),/水池 · 断电/);
  await p.setInputFiles('#rangeFile',await save.path());
  await p.waitForFunction(()=>document.getElementById('studySite').textContent.includes('已恢复')&&
    document.querySelectorAll('.trialState')[1].textContent==='平地');
  await pair(p);await final(p,'#twinSeek');
  assert.match(await p.locator('.trialFoot').nth(1).innerText(),/箱高 2.15/);
  await p.keyboard.press('Escape');await p.waitForURL(/#dive$/);
  await p.click('#compare');await pair(p);
  assert.equal(await p.locator('#rangeTop').isVisible(),false);
  await p.keyboard.press('Escape');
  await p.goto(url+'#play/roof');await pair(p);
  assert.equal(await p.inputValue('#rangePick'),'roof');
  await p.goto(url+'#try/tram');await pair(p);
  assert.equal(await p.inputValue('#chapter'),'tram');
  assert.equal(await p.locator('#rangeEvents').isVisible(),false);
  assert.equal(await state(),before);
}
async function matrix(p) {
  await p.goto(url+'#play/timber');await pair(p);
  const field=async()=>{await p.click('#rangeSweep');await p.waitForSelector('#sweepRun')};
  const finish=()=>p.waitForSelector('#sweepCompare:enabled',{timeout:30000});
  await field();await p.selectOption('#sweepY','step');
  assert.equal(await p.isDisabled('#sweepRun'),true);
  await p.selectOption('#sweepY','speed');await p.selectOption('#sweepNX','3');await p.selectOption('#sweepNY','3');
  await p.click('#sweepRun');await finish();
  assert.equal(await p.locator('.sweepGrid button').count(),9);
  assert.equal(await p.locator('.sweepGrid .origin').textContent(),'97.1');
  const click=i=>p.click('.sweepGrid button[data-index="'+i+'"]');
  await p.selectOption('#sweepMetric','touch');
  assert.equal(await p.locator('.sweepGrid .origin').textContent(),'—');
  await p.selectOption('#sweepMetric','lean');
  await click(2);await click(5);
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#sweepExport')]);
  const saved=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(saved.cells.length,9);assert.ok(saved.cells[2].reading.lean>120);
  for (const width of [320,390,720,1280]) await screen(p,'#sheet',width,840);
  await p.click('#sweepCompare');await pair(p);
  assert.match(await p.locator('#pairInfo').innerText(),/起步横速 0 → -0.1/);
  assert.equal(await p.inputValue('#rangeDial0'),'0.5');
  assert.equal(await p.inputValue('#rangeDial1'),'0.5');
  await field();await p.click('#sweepRestore');await finish();
  assert.equal(await p.locator('.sweepGrid button').count(),9);
  assert.equal(await p.locator('.sweepGrid [data-side="乙"]').getAttribute('data-index'),'2');
  await p.selectOption('#sweepSource','1');await p.selectOption('#sweepY','');
  await p.click('#sweepRun');await finish();
  assert.equal(await p.locator('.sweepGrid button').count(),3);
  await p.selectOption('#sweepY','speed');await p.selectOption('#sweepNX','9');await p.selectOption('#sweepNY','9');
  await p.click('#sweepRun');await p.click('#sweepStop');
  assert.equal(await p.isDisabled('#sweepCompare'),true);
  await p.click('#sweepRestore');await finish();
  assert.equal(await p.locator('.sweepGrid button').count(),3);
  await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  await p.waitForURL(/#dive$/);
}
async function draftRun(p) {
  const state=()=>p.evaluate(()=>JSON.stringify([Workshop.app.d,Workshop.app.solved,Workshop.app.records]));
  const open=async()=>{
    await p.click('#testDraft');
    await p.waitForSelector('#draftControls:visible');
    await final(p,'#draftSeek');
  };
  const close=()=>p.click('#draftReturn');
  for (const n of [1.95,2]) {
    await p.click('#more');await p.waitForFunction(x=>Workshop.app.run&&Workshop.app.n===x,n);
  }
  const before=await state();
  await p.click('#edit');await p.click('#solidView');
  const name=await p.inputValue('#drawingName');
  await p.fill('#drawingName','临时改名');await p.locator('#drawingName').blur();
  await open();
  assert.equal(await p.innerText('#draftDrawing'),'临时改名');
  assert.match(await p.innerText('#draftMark'),/达标 · 6\.48/);
  assert.match(await p.innerText('#draftJoint option:checked'),/3\.89 s 断开/);
  await p.click('#draftLook');
  assert.equal(await p.inputValue('#draftSeek'),'234');
  assert.equal(await p.getAttribute('#draftInspect','aria-pressed'),'true');
  for (const w of [320,390,768,975,1440]) await screen(p,'#testBench',w,900);
  await p.click('#draftFix');
  assert.match(await p.innerText('#pick option:checked'),/压铁.*栓接/);
  assert.equal(await p.getAttribute('#solidView','aria-pressed'),'true');
  await p.click('#undo');assert.equal(await p.inputValue('#drawingName'),name);
  await p.click('#redo');assert.equal(await p.inputValue('#drawingName'),'临时改名');
  await p.click('#json');const input=await p.inputValue('#raw');
  await p.fill('#raw','{');assert.ok(await p.isDisabled('#testDraft'));
  const raw=JSON.stringify({...JSON.parse(input),name:'单独试这份文本'});
  await p.fill('#raw',raw);await open();
  assert.equal(await p.innerText('#draftDrawing'),'单独试这份文本');
  assert.ok(await p.isHidden('#draftFix'));
  await p.keyboard.press('Escape');
  assert.equal(await p.inputValue('#raw'),raw);
  await p.click('#discard');assert.equal(await p.inputValue('#drawingName'),'临时改名');
  await p.click('#restart');await open();
  assert.ok(await p.isHidden('#draftLinks'));
  await close();await p.click('#quit');
  assert.equal(await state(),before);
  await p.click('#galleryOpen');await p.selectOption('#gallerySort','map');
  await p.selectOption('#galleryTool','belt');await p.locator('.modelCard').first().click();
  await p.click('#galleryEdit');assert.ok(await p.isDisabled('#testDraft'));
  await p.click('#restart');
  await open();assert.match(await p.innerText('#draftGoal'),/闸板/);
  await close();await p.click('#quit');
  assert.equal(await state(),before);
  await p.click('#safe');await p.waitForFunction(()=>Workshop.app.run?.practice);
  await p.click('#edit');await open();
  assert.match(await p.innerText('#draftMark'),/未达标/);
  assert.match(await p.innerText('#draftJoint option:checked'),/保持/);
  await close();await p.click('#quit');
  await p.goto(url+'#play/timber');await pair(p);
  await p.click('#rangeEdit1');await open();
  assert.match(await p.innerText('#draftMark'),/自由场/);
  assert.match(await p.innerText('#draftGoal'),/枕木高度 0\.5 格/);
  await close();await p.click('#quit');await p.keyboard.press('Escape');
  await p.goto(url+'#set/post');
  await p.waitForFunction(()=>document.getElementById('seriesScore')?.textContent==='通过 4 / 6');
  await p.locator('.setTask').nth(3).click();
  await p.click('#seriesEdit');await open();
  assert.equal(await p.inputValue('#draftTask'),'3');
  assert.equal(await p.locator('#draftTask option').count(),6);
  await p.selectOption('#draftTask','5');await p.waitForSelector('#draftControls:visible');
  assert.match(await p.innerText('#draftGoal'),/箱|车|货|站/);
  await close();await p.click('#quit');
  assert.equal(await p.innerText('#seriesScore'),'通过 4 / 6');
  await p.keyboard.press('Escape');
  await p.goto(url+'#map/boost');
  await p.waitForFunction(()=>Workshop.app.run?.course==='studio');
  await p.click('#edit');await open();
  assert.equal(await p.innerText('#draftGoal'),await p.innerText('#mission'));
  await close();await p.click('#quit');
}
async function everyDrawing(p) {
  const report=await p.evaluate(async()=>{
    const I=Workshop,a=I.app,$=I.ui.$;
    let count=0,fields=0;
    for (const s of I.levels) {
      await a.load(s.id);
      for (const [i,o] of I.presets[s.id].entries()) {
        if (i) await a.select(i);
        if (!a.run) throw Error(s.id+' '+$('failure').textContent);
        count++;$('edit').click();$('solidView').click();$('centre3d').click();
        $('eyes3d').click();
        for (const type of ['parts','links','axles','fans']) {
          if (!a.d[type]?.length) continue;
          document.querySelector('button[data-type="'+type+'"]').click();
          for (let n=0;n<a.d[type].length;n++) {
            $('pick').value=n;$('pick').dispatchEvent(new Event('change'));fields++;
            if ($('commit').disabled||$('settings').scrollWidth>$('settings').clientWidth+2) {
              throw Error([o.title,type,n,$('edStatus').innerText].join(' '));
            }
          }
        }
        $('json').click();
        if ($('commit').disabled) throw Error(o.title+' JSON');
        $('discard').click();$('quit').click();
        await new Promise(requestAnimationFrame);
      }
    }
    return {count,fields,expected:I.yard.catalog().length};
  });
  assert.equal(report.count,report.expected);
  console.log('检查图纸 '+report.count+' 张，编辑条目 '+report.fields+' 个');
}
async function main() {
  const cases={start,materials,assembly,draftRun,gallery,freeField,matrix,workshop,sets,notebook,...all&&{everyDrawing}};
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try {
    for (const [key,verify] of Object.entries(cases)) {
      const p=await browser.newPage({viewport:{width:1440,height:900}});
      const errors=[];
      p.setDefaultTimeout(12000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if (!/^(file|data|blob):/.test(r.url())) errors.push(r.url())});
      await p.context().setOffline(true);
      try {
        await p.goto(url);await ready(p);
        await verify(p);
        assert.deepEqual(errors,[]);
        console.log('通过 '+key);
      } catch (e) {
        console.error(key,p.url(),errors);
        throw e;
      } finally {await p.close()}
    }
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
