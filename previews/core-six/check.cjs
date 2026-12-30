/** 在无头浏览器里仅加载本地审核页，验证图片、分支和缩小对照。 */
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const file = name=>path.join(__dirname,name);
const ready = page=>page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
// 每个画格都检查新旧两边的来源，避免动作名称正确却引用了另一只宠物。
async function verify(page) {
  const names = await page.evaluate(()=>Object.keys(pets));
  await page.click('#compare');
  for(const key of names) {
    await page.click(`[data-pet="${key}"]`);
    for(const [tab,n] of [['stages',9],['poses',12]]) {
      await page.click(`[data-tab="${tab}"]`);
      assert.equal(await page.locator('[data-cell]').count(),n);
      await page.evaluate(async ({key,n,tab})=>{
        for(let i=0;i<n;i++) {
          document.querySelector(`[data-cell="${i}"]`).click();
          const pic=document.querySelector('.hero .picture img'), old=document.querySelector('.old');
          await Promise.all([pic.decode(),old.decode()]);
          if(!old.src.includes(key+'-')||!pic.src.endsWith(key+(tab==='poses'?'-actions':'')+'.png')||
             !document.querySelector(`[data-cell="${i}"][aria-pressed=true]`)) throw Error(key+tab+i);
        }
      },{key,n,tab});
    }
    await page.click('[data-tab=levels]');
    // 50 级乘两条路线只读取预先导出的常量，不启动正式客户端。
    await page.evaluate(()=>{
      for(const route of ['flame','armor']) {
        document.querySelector(`[data-branch="${route}"]`).click();
        for(let i=1;i<=50;i++) {
          const slider=document.querySelector('input');
          slider.value=i;
          slider.dispatchEvent(new Event('input'));
          const target=i<5?'lv1':i<10?'lv5':i<15?(route==='armor'?'lv10d':'lv10f'):i<20?'lv15':'lv'+Math.floor(i/10)*10;
          if(!document.querySelector('.old').src.endsWith('-'+target+'.webp')||document.querySelector('#facts').innerText.includes('undefined')) throw Error(route+i);
        }
      }
    });
    console.log(key,'形态、动作与逐级对照通过');
  }
  await page.click('[data-tab=stages]');
  for(const name of ['mirror','dark','small'])await page.click('#'+name);
  assert.equal(await page.locator('.hero .picture').evaluate(e=>e.offsetWidth),96);
  await page.click('.hero');
  assert.ok(await page.isVisible('dialog'));
  await ready(page);
  await page.click('#close');
  await page.setViewportSize({width:375,height:812});
  for(const tab of ['stages','poses','levels']){
    await page.click(`[data-tab="${tab}"]`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
}
// 将同阶段的设计横向对齐，导出审核页的总览截图，透明原稿不改动。
async function board(page,kind) {
  const overview=kind==='overview',actions=kind==='actions';
  await page.setViewportSize({width:overview?1200:actions?1760:1570,height:800});
  await page.evaluate(({overview,actions})=>{
    const keys=Object.keys(pets);
    const titles=actions?poses:labels;
    document.body.className=actions?'dark':'';
    const paper=document.querySelector('main');
    paper.className='board';
    paper.innerHTML=`<div class="bar"><div class="brand"><span>宠</span><h1>桌宠擂台</h1><i></i>${overview?'六宠焕新 · Lv.50':actions?'成长形态 · 动作与状态':'六宠焕新 · 九种形态'}</div><small>形象审核稿　·　未接入游戏</small></div>`;
    const board=document.createElement('div');
    board.className='matrix';
    board.style.gridTemplateColumns=overview?'repeat(3,1fr)':`86px repeat(${titles.length},1fr)`;
    board.innerHTML=overview?keys.map(k=>`<div class="card" data-type="${k.split('-')[1]}">${art(k,8)}<strong>${pets[k][0]}</strong>　${series(k)} · ${pets[k][1]}</div>`).join(''):
      '<b></b>'+titles.map(t=>`<b>${t}</b>`).join('')+
      keys.map(k=>`<div class="name"><strong>${pets[k][0]}</strong><br>${series(k)} · ${pets[k][1]}</div>`+
        titles.map((_,i)=>`<div class="cell">${art(k+(actions?'-actions':''),i)}</div>`).join('')).join('');
    paper.append(board);
    document.querySelector('header').remove();
  },{overview,actions});
  await page.addStyleTag({content:`
    .board .bar{padding:0 28px;background:#163e3c;color:#f6f1dc;border-bottom:3px solid #cba76a}
    .matrix{display:grid;padding:15px 22px 22px;align-items:center;gap:10px;text-align:center}
    .matrix strong{font-size:22px;letter-spacing:2px}
    .card,.cell{border-radius:15px;background:var(--paper);padding:7px}
    .card{background:radial-gradient(ellipse at 50% 48%,var(--tint),var(--paper) 73%);padding:16px}
    .card[data-type=grass]{--tint:#d2edb4}.card[data-type=water]{--tint:#c4e7ff}
    .card .picture{width:285px;margin-bottom:8px}
  `});
  await ready(page);
  await page.locator('main').screenshot({path:file(kind+'.png')});
}
// 在同一张图中比较成长与终焉两端的原版和新版，便于核对原角色特征。
async function compareBoard(page) {
  await page.setViewportSize({width:1480,height:900});
  await page.evaluate(()=>{
    const main=document.querySelector('main');
    const keys=Object.keys(pets);
    document.querySelector('header').remove();
    main.className='board';
    const pairs=keys.map(k=>`<section><h2>${pets[k][0]}　<small>${series(k)} · ${pets[k][1]}</small></h2><div class="compareRow">`+
      [1,8].map(i=>`<div><img class="old" src="original/${k}-${GAME.stages[i]}.webp">${labels[i]} · 原版</div><div>${art(k,i)}${labels[i]} · 新版</div>`).join('')+'</div></section>').join('');
    main.innerHTML=`<div class="bar"><div class="brand"><span>宠</span><h1>桌宠擂台</h1><i></i>六宠焕新 · 新旧对照</div><small>形象审核稿　·　未接入游戏</small></div><div class="comparePets">${pairs}</div>`;
  });
  await page.addStyleTag({content:`
    .board .bar{padding:0 28px;background:#163e3c;color:#f6f1dc;border-bottom:3px solid #cba76a}
    .comparePets,.compareRow{display:grid;grid-template-columns:1fr 1fr;gap:15px}
    .comparePets{padding:20px}.compareRow{grid-template-columns:repeat(4,1fr);font-size:13px;text-align:center}
    .compareRow img.old,.compareRow .picture{margin:0 auto 10px}
    .compareRow div:nth-child(even){font-weight:bold;color:var(--accent)}
    section{background:var(--paper);padding:12px 18px 15px;border-radius:16px}
    h2{margin:0 0 15px;font-size:20px}h2 small{color:var(--soft)}
  `});
  await ready(page);
  await page.locator('main').screenshot({path:file('compare.png')});
}
// 仅允许加载本地文件，任何资源或脚本错误均中止检查。
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:1360,height:940}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('requestfailed',r=>errors.push(r.url()));
    await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
    const url=pathToFileURL(file('index.html')).href;
    await p.goto(url);
    await ready(p);
    await p.screenshot({path:file('review.png'),fullPage:true});
    await compareBoard(p);
    for(const type of ['overview','stages','actions']){
      await p.goto(url);
      await board(p,type);
    }
    await p.setViewportSize({width:1360,height:940});
    await p.goto(url);
    await verify(p);
    assert.deepEqual(errors,[]);
    console.log('126 个画格、600 条等级与分支、桌面缩略图、弹层和窄屏检查通过');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
