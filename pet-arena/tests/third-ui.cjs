/** 本地页面验收，所有图片、网络和保存都隔离于用户目录。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');

/** 用内存进度验证九系新宠的切换、手选配招和三宠对战。 */
async function check(browser) {
  const page=await browser.newPage({viewport:{width:840,height:620}});
  page.setDefaultTimeout(18000);
  require('node:fs').mkdirSync(path.resolve(__dirname,'../../previews/v2.9.2/game'),{recursive:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(dir,url.pathname.slice(1));
    if(url.host!=='test.invalid'||!file.startsWith(dir+path.sep))return route.abort();
    return route.fulfill({path:file});
  });
  let save=rules.createDefaultSave();
  save.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(3)};
  save.pacts={signed:[],active:null,earned:0,spent:0,changed:0,realmDay:0,friendDay:0};
  Object.assign(save.pet,{templateId:8,element:'grass',name:'鹿蜀',level:50,intimacy:300,branch:'flame',tendency:{hp:30,atk:30,def:30,spd:30}});
  // 使用真实试炼结算，在内存写盘后才允许页面返回已签约。
  // 用稳定的试炼种子和克制金系的鹿蜀进行验收。
  let seed=1;
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const expedition=new rules.Expedition(()=>save,s=>{rules.validateSave(s);save=s;},rules.battlePet,()=>true);
  await page.exposeFunction('playSolo',action=>structuredClone(expedition.play(action)));
  await page.exposeFunction('load',()=>save);
  await page.exposeFunction('update',(data,action)=>{
    const next=rules.advance(save,data,action,action==='boot',null,data.pet.lastSeen);
    rules.validateSave(next);save=next;
    return true;
  });
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    // 固定陪练选择，便于对照战场图。
    Math.random=()=>.2;
    window.petAPI=new Proxy({
      loadSave:window.load,saveData:window.update,playSolo:window.playSolo,
      netStart:async()=>({protocol:7,version:'2.9.2'}),netState:async()=>({peers:[],listening:true}),
      onPeers:cb=>window.receive=cb,onMessage:cb=>window.message=cb
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  });
  /** 存档截图前等待图片解码，覆盖发行版两个实际窗口尺寸。 */
  const shot=async name=>{
    await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.9.2/game/'+name+'.png')});
  };
  // 模拟 2.9.1 已经激活普通饕餮、用至尊符签约烛龙和白泽的老档，余额为零。
  const royalSwitch=process.argv.includes('--royal-switch');
  if(royalSwitch){
    save=rules.grantGift(save,'b'.repeat(32),[...Array(18).fill(0),2],true,Date.now()).save;
    for(const target of [12,13])save=rules.advance(save,save,{seal:'royal',target},false,null);
    save.pacts.signed.push(14,15);
    Object.assign(save.pacts,{earned:12,spent:12,active:14,changed:save.pet.lastSeen});
    Object.assign(save.pet,{templateId:14,element:'metal',name:'山海'});
    rules.validateSave(save);
  }
  const seals=process.argv.includes('--seals');
  if(seals){
    // 以一级、未通任何秘境的存档领一张普通符和一张至尊符，排除自然达标。
    save=rules.grantGift(rules.createDefaultSave(),'a'.repeat(32),[...Array(17).fill(0),1,1],true,Date.now()).save;
  }
  await page.goto('http://test.invalid/index.html');
  await page.waitForFunction(()=>!!window.receive);
  await page.locator('[data-act=stats]').evaluate(el=>el.click());
  if(royalSwitch){
    const start=save.pacts.changed;
    await page.click('[data-tab=pacts]');
    await page.click('[data-legend="12"]');
    await page.waitForSelector('#pactAction:enabled');
    assert.match(await page.textContent('#pactAction'),/至尊.*免费/);
    await shot('royal-switch');
    await page.click('#pactAction');
    await page.waitForSelector('#pactAction:disabled');
    assert.equal(save.pet.templateId,12);
    await page.click('[data-legend="15"]');
    await page.waitForSelector('#pactAction:disabled time');
    // 形象页直接切入，无需中转契约页。检查界面和主进程确认的是同一模板。
    await page.click('[data-tab=avatar]');
    for(const id of [13,12,13]){
      await page.click('[data-tpl="'+id+'"]');
      await page.waitForSelector('[data-tpl="'+id+'"].on');
      assert.equal(save.pacts.active,id);
      assert.equal(save.pet.templateId,id);
      assert.equal(save.pacts.spent,12);
      assert.equal(save.pacts.regularAt,start);
    }
    await shot('royal-avatar');
    await page.reload();
    await page.waitForFunction(()=>!!window.receive);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    await page.click('[data-tab=pacts]');
    await page.click('[data-legend="12"]');
    await page.waitForSelector('#pactAction:enabled');
    assert.equal(await page.locator('#pactAction time').count(),0);
    assert.deepEqual(errors,[]);
    console.log('零余额时从契约页及形象页连续切换至尊神兽、普通冷却保留及重启均通过');
    return;
  }
  if(seals){
    await page.click('[data-tab=bag]');
    await page.click('[data-item=seal-royal]');
    await shot('royal-bag');
    await page.click('[data-use=royal]');
    await page.click('[data-legend="12"]');
    await page.click('[data-seal=royal]');
    await shot('confirm-zhulong');
    await page.click('#sealCancel');
    assert.deepEqual(save.pacts.signed,[]);
    await page.click('[data-seal=royal]');
    await page.click('[data-legend="13"]');
    assert.equal(await page.locator('#sealConfirm').count(),0);
    await page.click('[data-legend="12"]');
    await page.click('[data-seal=royal]');
    await page.locator('#sealConfirm').evaluate(b=>{b.click();b.click();});
    await page.waitForSelector('#pactAction:enabled');
    await page.waitForTimeout(1400);
    await shot('zhulong');
    assert.deepEqual(save.pacts.signed,[12]);
    assert.equal(save.pacts.earned,3);
    assert.equal(save.pacts.active,null);
    await page.click('#pactAction');
    await page.waitForSelector('#pactAction:disabled');
    assert.equal(save.pet.templateId,12);
    await page.click('[data-legend="13"]');
    await page.click('[data-seal=trial]');
    await page.click('#sealConfirm');
    await page.waitForSelector('#pactAction:enabled');
    await page.reload();
    await page.waitForFunction(()=>!!window.receive);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    await page.click('[data-tab=pacts]');
    await page.click('[data-legend="13"]');
    await page.waitForSelector('#pactAction:enabled');
    assert.deepEqual(save.pacts.seals,{trial:1,royal:1,opened:[13],direct:[12]});
    assert.equal(save.pacts.active,12);
    assert.equal(save.pet.templateId,12);
    assert.deepEqual(errors,[]);
    console.log('至尊符取消、换目标、双击、直接签约、激活、普通符试炼及重启通过');
    return;
  }
  // 未签约时形象按钮只打开契约页。切到独立的全签约测试存档后逐只切换。
  await page.click('[data-tab=avatar]');
  await page.click('[data-tpl="14"]');
  await page.waitForSelector('#pactAction:enabled');
  assert.equal(save.pet.templateId,8);
  await shot('pacts');
  // 走完一次正式试炼，允许按规则重试，回到契约页后校验信物与令牌。
  for(let run=0;run<5&&!save.pacts.signed.length;run++){
    await page.click('#pactAction');
    await page.setViewportSize({width:900,height:620});
    await page.waitForSelector('#bSkills [data-slot]:enabled');
    if(!run)await shot('trial');
    for(let n=0;n<40;n++){
      await page.waitForSelector('#bResult:visible,#bSkills [data-slot]:enabled');
      if(await page.isVisible('#bResult'))break;
      await page.locator('#bSkills [data-slot]:enabled').first().click();
      await page.waitForTimeout(140);
    }
    await page.click('#bAgain');
    await page.setViewportSize({width:840,height:620});
    await page.waitForSelector('#pactAction:enabled');
  }
  assert.deepEqual(save.pacts.signed,[14]);
  assert.equal(save.pacts.earned,3);
  assert.equal(save.pacts.active,null);
  // 待点亮动画完成再保存图鉴截图。
  await page.waitForTimeout(1400);
  await shot('first-sign');
  save.pacts.signed=[12,13,14,15,16];
  save.pacts.earned=15;
  await page.reload();
  await page.waitForFunction(()=>!!window.receive);
  await page.locator('[data-act=stats]').evaluate(el=>el.click());
  // 同步推动隔离界面和模拟主进程的时间，不修改系统时钟。
  await page.evaluate(()=>{const now=Date.now;window.shift=0;Date.now=()=>now()+window.shift;});
  for(const [i,kind] of ['dark','light','metal','light','dark'].entries()){
    await page.click('[data-tab=avatar]');
    const id=12+i;
    await page.evaluate(()=>window.shift+=1801000);
    await page.click('[data-tpl="'+id+'"]');
    await page.click('#pactAction');
    if(i)await page.click('#pactAction');
    await page.waitForSelector('#pactAction:disabled');
    assert.equal(save.pacts.spent,i);
    await shot('signed-'+id);
    await page.click('[data-tab=avatar]');
    assert.equal(await page.locator('[data-tpl]').count(),17);
    assert.equal(await page.locator('#avatarStages img').count(),9);
    assert.equal(await page.locator('#beastPoses img').count(),12);
    assert.equal(await page.locator('[data-color]').count(),0);
    if(i===2)await shot('collection');
    await page.click('[data-tab=stats]');
    assert.equal(save.pet.templateId,id);
    assert.equal(save.pet.element,kind);
    if(i===1)await shot('stats');
    await page.locator('#training').evaluate(e=>e.open=true);
    await page.waitForSelector('[data-learn]');
    assert.equal(await page.locator('[data-learn]').count(),24);
    const move=kind+'Lv'+[10,20,10,10,20][i];
    await page.click('[data-learn="'+move+'"]');
    await page.waitForSelector('[data-learn="'+move+'"]:disabled');
    assert.equal(save.pet.loadouts[id][0],move);
  }
  await page.click('[data-tab=avatar]');
  await page.evaluate(()=>window.shift+=1801000);
  await page.click('[data-tpl="12"]');
  await page.click('#pactAction');
  await page.click('#pactAction');
  await page.waitForSelector('#pactAction:disabled');
  await page.click('[data-tab=arena]');
  // 先指定混沌，再进入随机接力，不能继承单挑人选。
  await page.click('[data-play=ai]');
  await page.click('[data-rival="16"]');
  await page.click('[data-rule=team]');
  await page.click('[data-pos="1"]');
  assert.ok(await page.isDisabled('[data-recruit="15"]'));
  await page.click('[data-recruit="7"]');
  await page.click('[data-pos="2"]');
  await page.click('[data-recruit="9"]');
  await page.click('[data-pos="0"]');
  await shot('team');
  await page.click('[data-ai=easy]');
  await page.click('#beginPractice');
  await page.setViewportSize({width:900,height:620});
  await page.waitForSelector('#bench:visible');
  assert.match(await page.textContent('#climate'),/幽夜/);
  assert.match(await page.textContent('#bName1'),/烬尾/);
  await shot('battle');
  await page.click('#bSkills [data-slot="0"]');
  await page.waitForTimeout(690);
  await shot('eclipse');
  await page.waitForSelector('#bSkills button:enabled',{timeout:12000});
  assert.deepEqual(errors,[]);
  console.log('五宠形象、配招、编队、天气与出招验收通过');
}
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await check(b);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});


