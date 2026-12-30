/** 闯关界面验收。拦截所有资源并使用内存存档，不加载真实账户或局域网服务。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');

/** 模拟满级、刚过第三层的玩家，在发行窗口尺寸检查首领、回放、撤退和三选一。 */
async function run(browser) {
  const page=await browser.newPage({viewport:{width:840,height:620}});
  const errors=[];
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(dir,url.pathname.slice(1));
    if (url.host!=='test.invalid'||!file.startsWith(dir+path.sep)) return route.abort();
    return route.fulfill({path:file});
  });
  let save=rules.createDefaultSave();
  Object.assign(save.pet,{level:50,templateId:6,element:'water',branch:'flame',tendency:{hp:30,atk:30,def:30,spd:30}});
  save.expedition={cleared:[0,0,0,0,0,0,0],best:12,floor:3,boons:[],choices:['bolt','drain','revive']};
  const game=new rules.Expedition(()=>save,s=>{rules.validateSave(s);save=s;},rules.battlePet,()=>true);
  await page.exposeFunction('play',action=>game.play(action));
  await page.exposeFunction('update',(data,action)=>{
    // 内存测试以浏览器操作时间为基准，避免宿主时钟舍入差异。
    save=rules.advance(save,data,action,action==='boot',null,data.pet.lastSeen);
    return true;
  });
  await page.addInitScript(initial=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    window.petAPI=new Proxy({
      loadSave:async()=>initial,saveData:window.update,playSolo:window.play,
      netStart:async()=>({protocol:6,version:'2.6.1'}),netState:async()=>({peers:[],listening:true}),
      onMessage:()=>window.ready=true
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  },save);
  /** 截图前等待可见资源解码，并检查正式尺寸没有滚动截断。 */
  const shot=async name=>{
    await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    if (await page.isVisible('#tab-expedition')) assert.ok(await page.locator('#tab-expedition').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.8.9/'+name+'.png')});
  };
  await page.goto('http://test.invalid/index.html');
  await page.waitForFunction(()=>window.ready);
  await page.locator('[data-act=stats]').evaluate(el=>el.click());
  await page.click('[data-tab=expedition]');
  await page.locator('.jstrip button').nth(4).click();
  await shot('realms');
  await page.locator('.jstrip button').last().click();
  await page.click('.jfoot button');
  await page.waitForSelector('#intent:visible');
  await page.setViewportSize({width:900,height:620});
  await page.waitForTimeout(1900);
  await shot('zhulong');
  // 验证迷你窗口中首领提示和两步撤退，退出时恢复关卡面板尺寸。
  await page.setViewportSize({width:320,height:220});
  await shot('zhulong-small');
  assert.match(await page.textContent('#intent'),/白昼/);
  await page.click('#bForfeit');
  await page.click('#bForfeit');
  await page.click('#bAgain');
  assert.equal(save.expedition.cleared[6],0);
  await page.setViewportSize({width:840,height:620});
  await page.locator('.jstrip button').first().click();
  await page.click('.jfoot button');
  for(let i=0;i<12;i++) {
    await page.waitForSelector('#bResult:visible, [data-slot]:enabled');
    if(await page.isVisible('#bResult'))break;
    await page.locator('[data-slot]:enabled').first().click();
  }
  assert.match(await page.textContent('#bResultDesc'),/首次通关/);
  await page.click('#bAgain');
  await page.locator('.jnav button').last().click();
  await shot('blessings');
  await page.locator('.jchoices button').first().click();
  await page.waitForSelector('.jfoot');
  await shot('tower');
  assert.deepEqual(save.expedition.boons,['bolt']);
  await page.click('.jfoot button');
  await page.waitForSelector('#intent:visible');
  // 命中率不足百分百，未命中时等回放结束继续出招。
  for(let i=0;i<8;i++) {
    await page.waitForSelector('#bResult:visible, [data-slot]:enabled');
    if(await page.isVisible('#bResult'))break;
    await page.locator('[data-slot]:enabled').first().click();
  }
  await page.waitForSelector('#bResult:visible');
  assert.match(await page.textContent('#bAgain'),/继续第 5 层/);
  await page.click('#bAgain');
  await page.waitForSelector('#intent:visible');
  assert.match(await page.textContent('#bMode'),/第 5 层 · 精英/);
  await page.click('#bForfeit');
  await page.click('#bForfeit');
  await page.click('#bAgain');
  assert.equal(save.expedition.floor,0);
  assert.equal(save.expedition.best,12);
  assert.deepEqual(errors,[]);
  console.log('秘境首通、专属立绘、预警、强化、登塔和撤退回归通过');
}
// 无头模式与联机回归一致，避免虚拟桌面图形加速造成误报。
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await run(b);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});
