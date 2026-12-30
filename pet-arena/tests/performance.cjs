/** 对照两个发行包的桌宠启动负载。只用内存档、模拟邻居和无头浏览器，不启动真实联机。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { archive } = require('./release-feeding.cjs');
const rules = require('../electron/authority.cjs');

/** 统计初始化完成后的本地图片请求、待机帧和面板打开时隐藏桌宠的样式变更。 */
async function measure(browser,version,optimized) {
  const page = await browser.newPage({viewport:{width:840,height:620}});
  const read = archive(version), errors = [], images = new Map();
  const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='test.invalid'||url.pathname.includes('..'))return route.abort();
    const body=read('dist'+url.pathname);
    if(route.request().resourceType()==='image')images.set(url.pathname,body.length);
    return route.fulfill({body,contentType:mime[path.extname(url.pathname)]});
  });
  await page.addInitScript(sample=>{
    // 屏蔽持久化和实际网络，只记录游戏自身对桌宠节点的修改。
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'test'}});
    window.petAPI=new Proxy({
      loadSave:async()=>sample,saveData:async()=>true,
      netStart:async()=>({protocol:6}),netState:async()=>({peers:[],listening:true}),
      onPeers:cb=>{window.peers=cb;}
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  },rules.createDefaultSave());
  try {
    await page.goto('http://test.invalid/index.html');
    await page.waitForFunction(()=>window.peers && !document.querySelector('#petLayer').hidden);
    await page.evaluate(()=>{
      window.writes=0;
      new MutationObserver(list=>window.writes+=list.length).observe(document.querySelector('#pet'),{attributeFilter:['style']});
    });
    await page.waitForTimeout(1000);
    const result={version,images:images.size,bytes:[...images.values()].reduce((a,b)=>a+b,0),
      nodes:await page.locator('*').count(),idle:await page.evaluate(()=>window.writes)};
    assert.ok(await page.evaluate(()=>document.querySelector('#petImg').naturalWidth>0));
    if(optimized){
      assert.ok(result.images<=3,JSON.stringify([...images.keys()]));
      assert.equal(await page.locator('#tab-avatar img, #tab-feed img').count(),0);
    }
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    await page.waitForSelector('#tab-stats .profile-art');
    await page.evaluate(()=>{window.writes=0;});
    await page.waitForTimeout(1000);
    result.hidden=await page.evaluate(()=>window.writes);
    console.log(JSON.stringify(result));
    if(optimized) {
      assert.equal(result.hidden,0);
      // 桌宠收起期间到达的好友仍需出现在大厅，折返后动画必须恢复。
      await page.evaluate(()=>window.peers([{name:'测试好友',ip:'192.0.2.8',templateId:0,level:5,protocol:6}]));
      assert.equal(await page.locator('#nearby .neighbor').count(),0);
      for (const [tab,selector] of Object.entries({arena:'#nearby .neighbor',feed:'[data-food=apple]',idle:'#idleToggle',
        settings:'#setTop',avatar:'#jumpArmor',stats:'.profile-art'})) {
        await page.click('[data-tab='+tab+']');
        await page.waitForSelector('#tab-'+tab+' '+selector);
      }
      await page.click('#closePanel');
      await page.waitForFunction(()=>window.writes>0);
      await page.locator('[data-act=arena]').evaluate(el=>el.click());
      await page.click('[data-play=ai]');
      await page.click('#beginPractice');
      await page.waitForFunction(()=>!document.querySelector('#battleLayer').hidden && document.querySelector('#spirits').naturalWidth>0);
    }
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

/** 基准版只作记录，新版校验实际加载的页面和动画恢复。 */
async function check(){
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  try {
    if(process.argv[2])await measure(browser,process.argv[2],false);
    await measure(browser,require('../package.json').version,true);
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
