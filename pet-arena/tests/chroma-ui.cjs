/** 静态包界面回归。所有 IPC 仅连接当前测试进程的内存档，不启动 Electron 和局域网。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');
const output=path.resolve(__dirname,'../../previews/shanhai-variant/output/playwright');

/** 用同一内存快照模拟旧版登顶后首次启动、新版重启与落盘失败。 */
async function run(page){
  let s=rules.createDefaultSave(),fail=false;
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(0)};
  Object.assign(s.pet,{templateId:6,element:'water',name:'应龙',level:50});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(dir,url.pathname.slice(1));
    if(url.host!=='test.invalid'||!file.startsWith(dir+path.sep))return route.abort();
    return route.fulfill({path:file});
  });
  const game=new rules.Expedition(()=>s,next=>{rules.validateSave(next);s=next;},rules.battlePet,()=>true);
  await page.exposeFunction('load',()=>s);
  await page.exposeFunction('play',action=>game.play(action));
  await page.exposeFunction('update',(data,action)=>{
    const next=rules.advance(s,data,action,action==='boot',null,data.pet.lastSeen);
    if(fail&&action?.chroma)throw Error('EBUSY');
    rules.validateSave(next);s=next;return true;
  });
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    window.petAPI=new Proxy({
      loadSave:window.load,saveData:window.update,playSolo:window.play,
      netStart:async()=>({protocol:6,version:'2.8.10',code:'192.0.2.8:24681'}),
      netState:async()=>({peers:[],listening:true}),onPeers:cb=>window.receive=cb
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  });
  page.setDefaultTimeout(5000);
  const click=selector=>page.locator(selector).click();
  const shot=async name=>{
    await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    await page.screenshot({path:path.join(output,name+'.png')});
  };
  const open=async()=>{
    await page.waitForFunction(()=>!!window.receive);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
  };
  await page.goto('http://test.invalid/index.html');
  await open();
  await click('[data-tab=bag]');
  await click('[data-item=reverseScale]');
  await click('[data-use=openChroma]');
  await click('[data-color]');
  await shot('confirm');
  await click('[data-cancel]');
  assert.equal(s.chroma.earned,1);
  // 写入失败后重新读档，已展示的确认不得导致二次扣费。
  fail=true;
  await click('[data-color]');await click('[data-confirm]');
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('占用'));
  assert.deepEqual(s.chroma.beasts,{});
  fail=false;
  if(!await page.locator('[data-confirm]').count())await click('[data-color]');
  await click('[data-confirm]');await page.waitForSelector('[data-trial]');
  await click('[data-replay]');
  assert.equal(s.chroma.earned,1);
  assert.equal(s.chroma.beasts[6].active,true);
  await click('[data-beast="7"]');
  assert.ok(await page.isDisabled('[data-color]'));
  assert.ok(!(await page.locator('#petImg').getAttribute('src')).includes('chroma'));
  await click('[data-beast="6"]');
  await page.waitForSelector('[data-trial]');
  await click('[data-color]');
  await page.waitForFunction(()=>document.querySelector('[data-color]')?.textContent==='启用异色');
  await click('[data-color]');
  await page.waitForFunction(()=>document.querySelector('[data-color]')?.textContent==='切回原色');
  await page.reload();
  await open();
  assert.equal(s.chroma.earned,1);
  assert.ok((await page.locator('#petImg').getAttribute('src')).includes('chroma/yinglong-lv50'));
  await click('[data-tab=avatar]');
  await shot('collection');
  await page.setViewportSize({width:320,height:220});
  await page.waitForTimeout(150);
  assert.ok(await page.locator('#tab-avatar').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await shot('small');
  await page.setViewportSize({width:840,height:620});
  await click('[data-trial]');
  await page.waitForSelector('#battleLayer:not([hidden])');
  await shot('trial');
  assert.ok((await page.locator('#bSprite0').getAttribute('src')).includes('chroma'));
  assert.ok(!(await page.locator('#bSprite1').getAttribute('src')).includes('chroma'));
  await click('#bForfeit');await click('#bForfeit');
  await click('#bAgain');
  await page.waitForSelector('[data-trial]');
  assert.equal(s.chroma.beasts[6].trial,false);
  // 使用隔离的第二枚百层奖励验证换招后试炼入口及时解锁。
  s.chroma.earned=2;
  await page.reload();
  await open();
  await click('[data-tab=avatar]');
  await click('[data-beast="7"]');
  await click('[data-color]');await click('[data-confirm]');
  await page.waitForSelector('[data-trial]');
  assert.ok(await page.isDisabled('[data-trial]'));
  await click('[data-tab=stats]');
  await click('#training summary');
  await click('[data-learn=guard]');
  await click('[data-tab=avatar]');
  assert.ok(await page.isEnabled('[data-trial]'));
  // 使用完成试炼后的内存档，确认光环、入场、施法配色均绑定实际出战者。
  s.chroma.beasts[7].trial=true;
  await page.reload();
  await open();
  await click('[data-tab=avatar]');
  assert.ok(await page.locator('#petImg').evaluate(el=>el.classList.contains('rare-aura')));
  await click('[data-trial]');
  await page.waitForSelector('#bSprite0.rare-arrive.rare-aura');
  assert.equal(await page.locator('#bSprite1.rare-aura').count(),0);
  await click('#bSkills [data-slot="0"]');
  await page.waitForFunction(()=>document.querySelector('#bArena canvas').style.filter.includes('255deg'));
  await shot('aura');
  assert.deepEqual(errors,[]);
  console.log('异色图鉴与专属试炼界面检查通过');
}

/** 后台运行，完成或出错都释放临时浏览器。 */
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
  try{await run(await b.newPage({viewport:{width:840,height:620}}));}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
