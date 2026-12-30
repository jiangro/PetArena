/** 静态包界面回归。所有 IPC 仅连接当前测试进程的内存档，不启动 Electron 和局域网。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');
// 可选读取正式包内静态资源，主进程仍为内存测试替身，不接触用户档案。
const archive=process.env.PET_TEST_ASAR;
// 回归时按版本归档，保留初版机铠审核图。
const output=path.resolve(__dirname,'../../previews/v'+require('../package.json').version+'/mecha');

/** 用同一内存快照验证机铠试炼、切换外观与新版重启。 */
async function run(page,overview=false){
  let s=rules.createDefaultSave();
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(0)};
  Object.assign(s.pet,{templateId:6,element:'water',name:'应龙',level:50});
  // 内存模拟已完成两轮，按存档真实扣件并执行精通试炼。
  s.workshop={wins:6,beasts:{}};
  s.pet.loadouts={6:['tackle','guard','rage','unity']};
  // 青岚界面回归独立开档，避免喂食和切宠影响精通试炼。
  if(overview){s.pet.branch='armor';delete s.pet.loadouts;}
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(dir,url.pathname.slice(1));
    if(url.host!=='test.invalid'||!file.startsWith(dir+path.sep))return route.abort();
    if(archive){
      const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
      const body=require('@electron/asar').extractFile(archive,path.join('dist',path.relative(dir,file)));
      return route.fulfill({body,contentType:mime[path.extname(file)]});
    }
    return route.fulfill({path:file});
  });
  const game=new rules.Expedition(()=>s,next=>{rules.validateSave(next);s=next;},rules.battlePet,()=>true);
  await page.exposeFunction('load',()=>s);
  await page.exposeFunction('play',action=>game.play(action));
  await page.exposeFunction('update',(data,action)=>{
    const next=rules.advance(s,data,action,action==='boot',null,data.pet.lastSeen);
    rules.validateSave(next);s=next;return true;
  });
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    window.petAPI=new Proxy({
      loadSave:window.load,saveData:window.update,playSolo:window.play,
      netStart:async()=>({protocol:6,version:'2.8.10',code:'192.0.2.8:24681'}),
      netState:async()=>({peers:[],listening:true}),onPeers:cb=>window.receive=cb,onMessage:cb=>window.message=cb
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  });
  // 出招动画及多段反击要完整回放后才开放下一回合。
  page.setDefaultTimeout(15000);
  const click=selector=>page.locator(selector).click();
  const shot=async name=>{
    // 懒加载徽章只在面板打开后才开始解码。
    await page.waitForFunction(()=>[...document.images].every(i=>!i.src||!i.getClientRects().length||i.complete));
    await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    await page.screenshot({path:path.join(output,name+'.png')});
  };
  const open=async()=>{
    await page.waitForFunction(()=>!!window.receive);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
  };
  await page.goto('http://test.invalid/index.html');
  await open();
  if(overview){
    await reviewPanel(page,click,shot,()=>s);
    assert.deepEqual(errors,[]);
    return;
  }
  await click('[data-tab=avatar]');await click('#jumpArmor');
  await click('[data-equip]');await click('[data-build]');
  await page.waitForSelector('[data-master]');
  await page.waitForTimeout(950);
  await shot('workshop');
  assert.equal(s.workshop.beasts[6].active,true);
  await click('[data-tab=stats]');
  assert.equal(await page.locator('.skin-plus').count(),4);
  await click('[data-tab=avatar]');
  // 图鉴分栏后手动进入异色，避免测试操作隐藏的旧卡片。
  await click('#jumpChroma');
  await click('[data-color]');await click('[data-confirm]');
  await page.waitForFunction(()=>document.querySelector('#petImg').src.includes('chroma/'));
  assert.equal(s.workshop.beasts[6].active,false);
  await click('[data-color]');
  await page.waitForFunction(()=>document.querySelector('[data-color]').textContent==='启用异色');
  // 属性卡只在打开时绘制。按实际切页流程确认原色不再显示四项机铠加成。
  await click('[data-tab=stats]');
  await page.waitForSelector('#tab-stats .profile-art');
  assert.equal(await page.locator('.skin-plus').count(),0);
  await click('[data-tab=avatar]');
  await click('#jumpArmor');
  await click('[data-equip]');await page.waitForSelector('[data-master]');
  await page.reload();await open();
  await click('[data-tab=bag]');await click('[data-item=part0]');await click('[data-use=openArmor]');
  await click('[data-city]');await shot('city');
  await click('[data-forge]');await page.waitForSelector('#battleLayer:not([hidden])');
  await click('#bForfeit');await click('#bForfeit');await click('#bAgain');
  await click('[data-tab=avatar]');await click('#jumpArmor');
  await page.setViewportSize({width:320,height:220});await page.waitForTimeout(180);
  assert.ok(await page.locator('#tab-avatar').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  // 机铠说明仅允许纵向滚动，横向溢出会将精通按钮推到屏幕外。
  assert.ok(await page.locator('.forge-preview').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await shot('compact');
  await page.setViewportSize({width:840,height:620});
  await click('[data-master]');await page.waitForSelector('#battleLayer:not([hidden])');
  assert.ok((await page.locator('#bSprite0').getAttribute('src')).includes('armor/'));
  assert.equal(await page.isDisabled('#bArmor'),true);
  await click('[data-slot="0"]');await click('[data-slot="0"]:enabled');
  await click('#bArmor:enabled');await page.waitForTimeout(400);await shot('mastery');await click('#bArmor');await click('#bArmor');
  await click('[data-slot="0"]');await page.waitForSelector('[data-slot="0"]:enabled');
  assert.match(await page.textContent('#intent'),/目标完成/);
  assert.equal(await page.isDisabled('#bArmor'),true);
  assert.deepEqual(errors,[]);
  console.log('机铠、原色、异色、背包、机关城、精通及最小窗口验证通过');
}
/** 在真实页面验证预览与确认的边界，模拟好友开局并快进选招时间。 */
async function reviewPanel(page,click,shot,save){
  await shot('home');
  await click('#studyBtn');
  await page.waitForSelector('#training #learn button');
  await shot('learn');
  await click('#training [data-close]');
  await click('[data-tab=feed]');
  const before=save().inventory.apple;
  await click('[data-food=milk]');
  await click('[data-food=apple]');
  assert.equal(save().inventory.apple,before);
  await shot('feed');
  await click('#serveFood');
  await page.waitForFunction(()=>!document.querySelector('#panelLayer').inert);
  assert.equal(save().inventory.apple,before-1);
  for(const tab of ['bag','expedition','arena','idle','settings','pacts','avatar']){
    await click('[data-tab='+tab+']');
    await shot(tab);
  }
  await click('[data-tpl="7"]');
  assert.equal(save().pet.templateId,6);
  await click('#choosePet');
  await page.waitForFunction(()=>!document.querySelector('#panelLayer').inert);
  assert.equal(save().pet.templateId,7);
  await click('[data-tpl="6"]');
  await click('#choosePet');
  await click('#jumpChroma');
  // 不让前一步的切换提示或选中态过渡挡住截图。
  await page.waitForSelector('#toast.show',{state:'hidden'});
  await shot('chroma');
  await click('[data-tab=stats]');
  await page.setViewportSize({width:320,height:220});
  await page.waitForSelector('#navToggle');
  await shot('mini');
  // 折叠菜单需覆盖所有入口，不能依赖横向滚动来操作右侧按钮。
  const wide=[];
  for(const tab of ['bag','expedition','arena','idle','settings','pacts','avatar','feed']){
    await click('#navToggle');
    await click('[data-tab='+tab+']');
    await shot('mini-'+tab);
    // 直接命中确认按钮的中心，避免 Playwright 自动滚动掩盖遮挡问题。
    const action={bag:'[data-use=chest]',feed:'#serveFood',expedition:'.jfoot button'}[tab];
    if(action)assert.ok(await page.locator(action).first().evaluate(b=>{
      const r=b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),tab+' 操作被遮挡');
    const width=await page.locator('#tab-'+tab).evaluate(el=>el.scrollWidth-el.clientWidth);
    if(width>1)wide.push([tab,width]);
  }
  assert.deepEqual(wide,[]);
  assert.ok(await page.isVisible('#serveFood'));
  await click('#closePanel');
  await page.setViewportSize({width:900,height:620});
  // 倒计时仅属于好友对战，脚本不发网络包，不改变主进程的胜负裁决。
  const mine=rules.battlePet(save().pet,'demo');
  const other=rules.battlePet({...save().pet,name:'朱厌',templateId:7,element:'fire'},'other');
  await page.clock.install();
  await page.evaluate(fighters=>window.message({t:'ready',mode:'free',strategy:true,seed:57,fighters}),[mine,other]);
  await page.waitForSelector('#bClock.timed');
  assert.match(await page.textContent('#bClock'),/60 秒出招/);
  await page.clock.fastForward(22000);
  await shot('fight');
  await click('#showLog');
  assert.equal(await page.isVisible('#bLog'),true);
  await click('#showLog');
  await page.clock.fastForward(29000);
  await page.waitForSelector('#bClock.urgent');
  await page.setViewportSize({width:320,height:220});
  await shot('mini-fight');
  await click('[data-slot="0"]');
  assert.match(await page.textContent('#bClock'),/秒等对方/);
  assert.equal(await page.locator('.picked:disabled').count(),1);
  await page.clock.fastForward(10000);
  assert.match(await page.textContent('#bClock'),/^0 秒/);
  assert.equal(await page.isVisible('#bResult'),false);
  await page.evaluate(()=>window.message({t:'cancel',loser:1,reason:'timeout'}));
  await page.waitForSelector('#bResult:visible');
  assert.equal(await page.textContent('#bClock'),'');
  assert.match(await page.textContent('#bResultDesc'),/对方60 秒未出招/);
  console.log('青岚面板、预览确认、紧凑导航、倒计时、等待及超时结算通过');
}
/** 后台运行，完成或出错都释放临时浏览器。 */
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
  try{
    for(const overview of [true,false]){
      const page=await b.newPage({viewport:{width:840,height:620}});
      await run(page,overview);
      await page.close();
    }
  }
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
