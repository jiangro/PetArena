/** 本地页面验收，所有图片、网络和保存都隔离于用户目录。 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const rules=require('../electron/authority.cjs');
const dir=path.resolve(__dirname,'../dist');

/** 用已有秘境进度的旧档验证分类、堆叠、装备、称号和同分名次。 */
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
    window.petAPI=new Proxy({
      loadSave:window.load,saveData:window.update,
      // 只展示保留的示例地址，不发起任何网络连接。
      netStart:async()=>({protocol:6,version:'2.8.9',code:'192.0.2.8:24681'}),netState:async()=>({peers:[],listening:true}),
      onPeers:cb=>window.receive=cb
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  });
  /** 按正式尺寸检查图标解码、横向布局与操作按钮均可见。 */
  const shot=async name=>{
    await page.waitForSelector('#toast.show',{state:'hidden'});
    await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    const layout=await page.locator('#tab-bag').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    assert.ok(layout[0]<=1,name+' 横向溢出 '+layout);
    assert.ok(layout[1]<=1,name+' 纵向溢出 '+layout);
    await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.8.9/'+name+'.png')});
  };
  const group=async name=>page.locator('#bagGroups button').filter({hasText:name}).click();
  const open=async()=>{
    await page.waitForFunction(()=>!!window.receive);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    await page.click('[data-tab=bag]');
  };
  await page.goto('http://test.invalid/index.html');
  await open();
  await shot('bag');
  // 在可拖动的各档尺寸验证全部面板，尤其是小窗背包的内层滚动和最后一项设置入口。
  for(const [width,height] of [[700,517],[560,413],[420,310],[320,620],[840,220],[320,220]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const r=document.querySelector('#panelContent').getBoundingClientRect();
      return Math.abs(r.width-innerWidth+2)<1&&Math.abs(r.bottom-innerHeight+1)<1;
    });
    for(const tab of ['stats','feed','idle','expedition','arena','avatar','settings','bag']){
      await page.click('[data-tab='+tab+']');
      const issues=await page.evaluate(id=>{
        const pane=document.querySelector('#tab-'+id);
        const issues=[];
        if(pane.scrollWidth>pane.clientWidth+1)issues.push('横向溢出 '+(pane.scrollWidth-pane.clientWidth));
        for(const button of document.querySelectorAll('#tabs button,.panel-head button,#tab-bag:not([hidden]) [data-use]')){
          const r=button.getBoundingClientRect();
          if(!r.width||!r.height||!button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
            issues.push(button.id||button.textContent);
        }
        return issues;
      },tab);
      if(issues.length||width===320&&height===220||width===420&&['arena','bag'].includes(tab))
        await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.8.9/panel-'+width+'x'+height+'-'+tab+'.png')});
      assert.deepEqual(issues,[],width+'×'+height+' '+tab+' '+issues);
    }
  }
  // 最小窗口实际开箱，再还原尺寸，验证背包选择和库存不会重置。
  await page.click('[data-use=chest]');
  await page.waitForSelector('[data-use=candy]');
  await page.setViewportSize({width:840,height:620});
  await shot('exchange');
  assert.equal(save.bag.stock.crystal,3);
  await page.click('[data-use=candy]');
  await page.waitForSelector('#previewItems');
  assert.equal(save.inventory.candy,1);
  await group('食物');
  await page.fill('#bagSearch','星光');
  assert.equal(await page.locator('.bag-cell').count(),1);
  await page.click('[data-use=feed]');
  await page.waitForSelector('#previewItems');
  assert.equal(save.inventory.candy,0);
  await page.click('[data-tab=feed]');
  assert.ok(await page.isDisabled('[data-food=candy]'));
  await page.click('[data-tab=bag]');
  await group('装备');
  for (const id of ['jade','plate','drum','scale']) {
    await page.click('[data-item='+id+']');
    await page.click('[data-use='+id+']');
    await page.waitForFunction(id=>document.querySelector('[data-use='+id+']')?.textContent==='卸下装备',id);
  }
  assert.deepEqual(save.bag.worn,['jade','drum','scale']);
  await shot('gear');
  await page.setViewportSize({width:610,height:490});
  await shot('narrow');
  await page.setViewportSize({width:840,height:620});
  await group('称号');
  await page.check('#bagAll');
  await page.click('[data-item=summit]');
  assert.ok(await page.isDisabled('[data-use=summit]'));
  await page.click('[data-item=explore]');
  await page.click('[data-use=explore]');
  await page.waitForFunction(()=>document.querySelector('#petTitle').textContent==='秘境行者');
  await shot('titles');
  await page.click('[data-page=board]');
  const friend={level:50,templateId:7,protocol:6,ip:'192.168.1.7',name:'朱厌',id:'friend'};
  await page.evaluate(peers=>window.receive(peers),[
    {...friend,honors:{wins:2,losses:0,tower:42,bond:45,collection:5,title:'朝夕相伴'}},
    {...friend,id:'mate',name:'毕方',honors:{wins:1,losses:1,tower:58,bond:98,collection:4,title:'初露锋芒'}},
    {...friend,id:'old',name:'未升级'}
  ]);
  await group('挑战塔');
  assert.deepEqual(await page.locator('.rank-row strong:first-child').allTextContents(),['1','2','2']);
  await shot('board');
  await page.evaluate(()=>window.receive([]));
  assert.equal(await page.locator('.rank-row').count(),1);
  await page.reload();
  await open();
  assert.equal(save.bag.stock.chest,15);
  assert.equal(save.bag.title,'explore');
  assert.deepEqual(save.bag.worn,['jade','drum','scale']);
  await page.selectOption('#bagOrder','qty');
  assert.equal(await page.locator('.bag-cell').first().getAttribute('data-item'),'chest');
  await page.click('#closePanel');
  assert.ok(await page.isVisible('#petTitle'));
  assert.deepEqual(errors,[]);
  console.log('背包、喂食、开箱兑换、穿脱、称号、榜单、重启及窄窗通过');
}
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await check(b);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});
