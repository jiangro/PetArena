/** 仅检查本地预览页和生成的图片，不启动游戏。 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const sharp = require('sharp');

/** 确认高清原图、分支切换和模拟配招，输出总览与单宠审核截图。 */
async function check() {
  const browser = await chromium.launch({ executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--disable-gpu'] });
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => errors.push(r.url()));
    await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
    const buttons = page.locator('#pets button');
    assert.equal(await buttons.count(),5);
    await page.click('#all');
    await page.screenshot({path:path.join(__dirname,'overview.png'),fullPage:true});
    await page.click('#atlas button[data-key=baize][data-stage=lv10d]');
    assert.equal(await page.inputValue('#branch'),'armor');
    assert.equal(await page.textContent('#title'),'白泽');
    await page.screenshot({path:path.join(__dirname,'detail.png')});
    await page.click('#mirror');
    await page.click('#light');
    await page.click('#all');
    await page.screenshot({path:path.join(__dirname,'mirror.png'),fullPage:true});
    await page.click('#all');
    for (let i=0; i<5; i++) {
      await buttons.nth(i).click();
      for (const stage of ['lv1','lv10f','lv10d','lv15','lv50']) {
        await page.click('#grid button[data-stage='+stage+']');
        assert.ok((await page.getAttribute('#portrait','src')).endsWith('-'+stage+'.webp'));
        assert.equal(await page.locator('#levels tbody tr').count(),50);
        assert.equal(await page.locator('#moves button').count(),24);
      }
      const chosen = page.locator('#moves button[aria-pressed=true]');
      assert.equal(await chosen.count(),4);
      await chosen.first().click();
      assert.equal(await chosen.count(),3);
      await page.locator('#moves button[aria-pressed=false]:enabled').first().click();
      assert.equal(await chosen.count(),4);
    }
    // 逐格对照方案中的克制清单，防止文档与实际展示的倍率不一致。
    const design = fs.readFileSync(path.join(__dirname,'DESIGN.md'),'utf8');
    const pairs = await page.evaluate(() => Object.entries(catalog.strong).map(([key, wins]) => {
      const list = ids => ids.map(k => catalog.labels[k]).join('、');
      return [catalog.labels[key], list(wins), list(Object.keys(catalog.strong).filter(k => catalog.strong[k].includes(key)))];
    }));
    for (const row of pairs) assert.ok(design.includes('|' + row.join('|') + '|'), row.join(' '));
    assert.equal(fs.readdirSync(path.join(__dirname,'skills')).length,24);
    // 逐级检查经验与分支展示，包含合流前最后一级和合流后的第一级。
    await page.selectOption('#branch','flame');
    for (const level of [1,9,10,14,15,49,50]) {
      await page.locator('#level').fill(String(level));
      assert.equal(await page.textContent('#lv'), 'Lv.' + level);
      assert.equal(await page.textContent('#levels .active td:first-child'), String(level));
      const attack = await page.getAttribute('#portrait','src');
      const values = await page.textContent('#stats');
      await page.selectOption('#branch','armor');
      assert.equal(attack !== await page.getAttribute('#portrait','src'), level >= 10 && level < 15);
      assert.equal(values !== await page.textContent('#stats'), level >= 10);
      await page.selectOption('#branch','flame');
    }
    await page.setViewportSize({width:390,height:850});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(await page.evaluate(() => [...document.images].filter(img => !img.naturalWidth).map(img=>img.src)),[]);
    assert.deepEqual(errors,[]);
    const dir = path.join(__dirname,'art');
    assert.equal(fs.readdirSync(dir).length,45);
    for (const f of fs.readdirSync(dir)) {
      const meta = await sharp(path.join(dir,f)).metadata();
      assert.ok(meta.hasAlpha && meta.width > 140 && meta.height > 140, f);
    }
    for (const key of ['baize','zhulong']) {
      assert.ok(fs.readFileSync(path.join(dir,key+'-lv50.webp')).equals(fs.readFileSync(path.join(__dirname,'../../pet-arena/public/avatars',key+'-boss.webp'))));
    }
    console.log('45 张原色图、两只首领原图、五宠分支与技能试装、窄屏均通过。');
  } finally {
    await browser.close();
  }
}
check().catch(e => {console.error(e); process.exitCode=1;});

