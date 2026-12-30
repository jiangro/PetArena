/** 使用修改器测试模式生成的临时身份，联调背包页面和真实验签、加密存档逻辑。 */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const dir=path.resolve(__dirname,'../dist');
const fixture=path.resolve(__dirname,'../.tmp/level-editor');
const publicPath=require.resolve('../electron/owner-public.json');
require(publicPath);
require.cache[publicPath].exports=require(path.join(fixture,'owner-test.json'));
const {useGift}=require('../electron/gift.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const rules=require('../electron/authority.cjs');
// 使用授权工具离屏签发的全量 PA2 测试码，旧 PA1 由跨语言测试继续覆盖。
const code=fs.readFileSync(path.join(fixture,'gift-scales.txt'),'utf8');
// 使用 C# 离屏测试提供的同一份混合码，验证所有奖励预览和工坊实际扣件。
const partsCode=fs.readFileSync(path.join(fixture,'gift-parts.txt'),'utf8');
// 多个版本的验收图分开存放，保留已发布版本的界面记录。
const output=path.resolve(__dirname,'../../previews/v'+require('../package.json').version);
fs.mkdirSync(output,{recursive:true});
const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};

/** 除账户封装外在内存中完成真实加密往返，故障发生在提交前。 */
async function run(browser,level){
  const page=await browser.newPage({viewport:{width:840,height:620}});
  // 启动和切换背包时需解码多张立绘，后台软件渲染预留额外时间。
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=path.resolve(dir,url.pathname.slice(1));
    if(url.host!=='test.invalid'||!file.startsWith(dir+path.sep))return route.abort();
    // 正式包回归直接读取归档内的渲染资源，避免用本地开发产物掩盖漏打包。
    if(process.env.PET_TEST_ASAR){
      const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
      const body=require('@electron/asar').extractFile(process.env.PET_TEST_ASAR,path.join('dist',path.relative(dir,file)));
      return route.fulfill({body,contentType:mime[path.extname(file)]});
    }
    return route.fulfill({path:file});
  });
  let save=rules.createDefaultSave(),fail=true;
  Object.assign(save.pet,{level,templateId:6,element:'water'});
  const store={read:()=>save,write:next=>{
    if(fail){fail=false;throw Error('ENOSPC');}
    save=unseal(seal(next,storage),storage);
  }};
  await page.exposeFunction('load',()=>save);
  await page.exposeFunction('update',(s,a)=>{
    save=rules.advance(save,s,a,a==='boot',null,s.pet.lastSeen);
    return true;
  });
  await page.exposeFunction('gift',(c,claim)=>useGift(store,c,claim,Date.now()));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    window.petAPI=new Proxy({loadSave:window.load,saveData:window.update,gift:window.gift,
      netStart:async()=>({protocol:6}),netState:async()=>({peers:[],listening:true})},
      {get:(obj,k)=>obj[k]??(async()=>true)});
  });
  /** 截图前核对输入区与领取按钮在窄窗口也能完整显示。 */
  const shot=async name=>{
    const sizes=await page.locator('#tab-bag').evaluate(el=>[el.scrollWidth-el.clientWidth,
      el.querySelector('#giftSubmit').getBoundingClientRect().bottom-window.innerHeight]);
    assert.ok(sizes.every(n=>n<=1),String(sizes));
    await page.screenshot({path:path.join(output,name+'.png')});
  };
  const open=async()=>{
    await page.waitForSelector('#petLayer:visible');
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    // 最小窗口重新打开面板后，从折叠菜单返回背包。
    if(await page.isVisible('#navToggle'))await page.click('#navToggle');
    await page.click('[data-tab=bag]');
    await page.click('[data-page=gift]');
  };
  const submit=()=>page.click('#giftSubmit');
  const tip=txt=>page.waitForFunction(s=>document.querySelector('#giftNotice').textContent.includes(s),txt);
  await page.goto('http://test.invalid/index.html');
  await open();
  await page.fill('#giftCode',code+'.');
  await submit();await tip('无效');
  await page.fill('#giftCode',code);
  await submit();await tip('可领取');
  assert.equal(await page.locator('.gift-item').count(),16);
  assert.match(await page.locator('.gift-item').last().textContent(),/烛龙逆鳞×6/);
  if(level===50)await tip('已满级');
  assert.equal(save.bag.gifts,undefined);
  await submit();await tip('磁盘空间不足');
  assert.equal(save.bag.gifts,undefined);
  await submit();await tip('可领取');
  await submit();await tip('已领取');
  assert.equal(save.bag.gifts.ids.length,1);
  assert.equal(save.pet.level,level===50?50:4);
  assert.equal(save.inventory.apple,6);
  if(level===1){
    // 标准尺寸下整份十六项礼包应能在一屏核对。
    assert.ok(await page.locator('#giftRewards').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await shot('gift');
    await page.setViewportSize({width:610,height:490});
    await shot('gift-narrow');
    // 最小面板仍可点击领取和清空，不丢失已领取回执。
    await page.setViewportSize({width:320,height:220});
    await page.waitForFunction(()=>document.getElementById('pSmaller').disabled);
    await shot('gift-mini');
  }
  await page.click('[data-page=items]');
  assert.match(await page.textContent('[data-item=reverseScale]'),/×6/);
  assert.match(await page.textContent('[data-item=chest]'),/×2/);
  assert.match(await page.textContent('[data-item=crystal]'),/×2/);
  await page.click('[data-item=chest]');
  await page.click('[data-use=chest]');
  await page.waitForFunction(()=>document.querySelector('[data-item=crystal]')?.textContent.includes('×5'));
  await page.reload();await open();
  await page.fill('#giftCode',code);await submit();await tip('已经领取');
  assert.equal(save.bag.gifts.crystal,5);
  assert.equal(save.bag.gifts.scales,6);
  // 普通档与满级档都能领材料。预览不写档，重开后领取资格仍受限制。
  await page.setViewportSize({width:840,height:740});
  await page.fill('#giftCode',partsCode);await submit();await tip('可领取');
  assert.equal(await page.locator('.gift-item').count(),22);
  assert.deepEqual((await page.locator('.gift-item').allTextContents()).slice(-3),['齿轮组×1','灵能炉心×2','合金甲片×3']);
  assert.equal(save.bag.gifts.parts,undefined);
  await submit();await tip('已领取');
  assert.deepEqual(save.bag.gifts.parts,[1,2,3]);
  assert.equal(save.workshop,undefined);
  if(level===50)await shot('gift-parts');
  await page.click('[data-page=items]');
  await page.click('[data-item=part2]');
  await page.click('[data-use=openArmor]');
  await page.waitForSelector('[data-equip]');
  // 两份礼包各含六枚逆鳞，满级领码不触发升级，两个图鉴都应实时刷新。
  // 只在打开对应分栏时渲染库存，验证切页不会重复发放。
  await page.click('#jumpChroma');
  assert.match(await page.textContent('#chroma .rare-head strong'),/× 12/);
  await page.click('#jumpArmor');
  assert.deepEqual(await page.locator('.forge-parts span').allTextContents(),['齿轮组 ×1','灵能炉心 ×2','合金甲片 ×3']);
  assert.equal(await page.isDisabled('[data-equip]'),level!==50);
  if(level===50){
    await page.click('[data-equip]');await page.click('[data-build]');
    await page.waitForSelector('[data-master]');
    assert.equal(save.workshop.wins,0);
    assert.deepEqual(save.workshop.beasts[6],{active:true,mastered:false});
    assert.deepEqual(await page.locator('.forge-parts span').allTextContents(),['齿轮组 ×0','灵能炉心 ×1','合金甲片 ×2']);
  }
  await page.reload();await open();
  await page.fill('#giftCode',partsCode);await submit();await tip('已经领取');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS 兑换、失败重试、背包、重开限领 Lv.'+level);
}

// 仅在无头环境运行，普通档和满级档独立使用同一份通用码。
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await run(b,1);await run(b,50);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});
