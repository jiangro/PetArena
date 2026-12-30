/** 本地页面验收，所有图片、网络和保存都隔离于用户目录。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');

/** 用隔离进度验证编队、天气、换宠与新旧好友显示。 */
async function check(browser) {
  const page=await browser.newPage({viewport:{width:840,height:620}});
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
  save.expedition={best:42,floor:0,boons:[],choices:[],cleared:[3,3,2,1,2,3,1]};
  Object.assign(save.pet,{templateId:6,element:'water',name:'应龙',level:50,intimacy:123});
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
      loadSave:window.load,saveData:window.update,
      netStart:async()=>({protocol:6,version:'2.8.9'}),netState:async()=>({peers:[],listening:true}),
      onPeers:cb=>window.receive=cb,onMessage:cb=>window.message=cb
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  });
  /** 存档截图前等待图片解码，覆盖发行版两个实际窗口尺寸。 */
  const shot=async name=>{
    // 等待滚入可视区的懒加载图片真正开始请求，再校验解码。
    await page.waitForFunction(()=>[...document.images].every(i=>!i.src||!i.getClientRects().length||i.complete));
    await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode().catch(()=>{throw Error('立绘或图标加载失败 '+i.src)}))));
    await page.screenshot({path:path.resolve(__dirname, '../../previews/v'+require('../package.json').version+'/team/'+name+'.png')});
  };
  await page.goto('http://test.invalid/index.html');
  await page.waitForFunction(()=>!!window.receive);
  await page.locator('[data-act=stats]').evaluate(el=>el.click());
  await shot('traits');
  await page.click('[data-tab=arena]');
  await page.click('[data-rule=team]');
  await page.click('[data-play=ai]');
  await page.click('[data-pos="1"]');
  await page.click('[data-recruit="9"]');
  await page.click('[data-pos="2"]');
  await page.click('[data-recruit="10"]');
  await page.click('[data-pos="0"]');
  assert.equal(await page.locator('[data-recruit]').count(),17);
  await shot('team');
  await page.click('[data-ai=easy]');
  await page.click('#beginPractice');
  await page.setViewportSize({width:900,height:620});
  await page.waitForSelector('#bench:visible');
  assert.match(await page.textContent('#climate'),/暴雨.*3 回合/);
  assert.equal(await page.locator('#bench button:enabled').count(),2);
  await page.waitForTimeout(1900);
  await shot('weather');
  // 从常规窗口连续拖到极端长宽比，检查技能与换宠按钮都在实际可点击区域。
  for(const [width,height] of [[750,517],[600,413],[450,310],[320,620],[900,220],[320,220]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const r=document.querySelector('#battleContent').getBoundingClientRect();
      // 以实际视口为准，允许新版无边框布局和亚像素取整。
      const view=document.querySelector('#battleViewport').getBoundingClientRect();
      return Math.abs(r.width-view.width)<1&&Math.abs(r.bottom-view.bottom)<1;
    });
    const errors=await page.evaluate(()=>{
      const invalid=[];
      // 系别技能画布使用归一化坐标，窄高窗口的命中点也应落在角色矩形内部。
      const cast=document.querySelector('.castLayer').getBoundingClientRect();
      const sprite=document.querySelector('#bSprite1').getBoundingClientRect();
      const y=cast.top+cast.height*.58;
      if(y<sprite.top||y>sprite.bottom)invalid.push('特效未命中立绘');
      for(const button of document.querySelectorAll('#battleLayer button:not(:disabled),#bClock,#bTurn,.bcard')){
        if(!button.getClientRects().length)continue;
        const r=button.getBoundingClientRect();
        if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||!r.height||
          !button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))invalid.push(button.outerHTML.slice(0,100));
      }
      for(const b of document.querySelectorAll('.bskill,#bench button,.bhead,.brow')){
        if(b.scrollWidth>b.clientWidth+1)invalid.push(b.textContent+' 溢出 '+(b.scrollWidth-b.clientWidth));
      }
      return invalid;
    });
    await shot('team-'+width+'x'+height);
    assert.deepEqual(errors,[],width+'×'+height+' 布局或点击异常 '+JSON.stringify(errors));
  }
  await page.click('[data-side="0"][data-switch="1"]');
  await page.waitForSelector('#bSkills button:enabled');
  assert.match(await page.textContent('#bName0'),/夔牛/);
  assert.equal(await page.textContent('#trait0'),'雷鸣反震');
  await shot('switch');
  await page.setViewportSize({width:450,height:310});
  await page.click('[data-side="0"][data-switch="0"]');
  await page.waitForSelector('#bSkills button:enabled');
  assert.match(await page.textContent('#climate'),/暴雨.*1 回合/);
  await page.click('#bForfeit');
  await page.waitForSelector('#bResult:visible');
  await shot('small-result');
  await page.click('#bBack');
  await page.setViewportSize({width:840,height:620});
  await page.click('[data-play=lan]');
  // 三宠模式需要策略与契约两种能力，旧端只可参加自由对战。
  const peer={name:'好友',ip:'192.168.1.10',level:50,protocol:6,variants:true,templateId:0,listening:true};
  await page.evaluate(p=>window.receive([p,{...p,ip:'192.168.1.11',strategy:true,contracts:true}]),peer);
  assert.equal(await page.locator('[data-ch]:enabled').count(),1);
  await page.click('[data-rule=free]');
  assert.equal(await page.locator('[data-ch]:enabled').count(),2);
  await page.click('#closePanel');
  await page.setViewportSize({width:240,height:240});
  await page.evaluate(pet=>window.message({t:'hello',mode:'team',pet,inviteId:1}),rules.battlePet(save.pet,'other'));
  await shot('invite');
  await page.click('#inviteNo');
  assert.deepEqual(errors,[]);
  console.log('编队、换宠、天气、兼容性通过');
}
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await check(b);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});
