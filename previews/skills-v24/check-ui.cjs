/** 只打开本地审核页，使用无界面浏览器检查配招、预览和试打。 */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),url=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const p=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('requestfailed',r=>errors.push(r.url()));
 p.setDefaultTimeout(4000);
 await p.goto(url.pathToFileURL(path.resolve(__dirname,'index.html')).href);
 const shot=name=>p.screenshot({path:path.join(__dirname,name+'.png')});
 await p.waitForSelector('[data-id]');
 await shot('overview');
 await p.click('#play');await p.waitForTimeout(1410);await shot('impact');
 await p.click('#close');await p.waitForTimeout(60);
 await p.click('[data-filter="atlas"]');
 assert.equal(await p.locator('[data-id]').count(),64);
 await p.click('[data-id="iceLv1"]');assert.ok(await p.isDisabled('#equip'));
 await p.click('[data-id="guard"]');await p.click('#equip');
 const first=()=>p.locator('[data-slot="0"] b').textContent();
 assert.equal(await first(),'防御姿态');
 await p.selectOption('#pet','10');assert.notEqual(await first(),'防御姿态');
 await p.selectOption('#pet','9');assert.equal(await first(),'防御姿态');
 for(const n of [1,10,15,50]){
   await p.locator('#level').evaluate((e,n)=>{e.value=String(n);e.dispatchEvent(new Event('change',{bubbles:true}));},n);
   if(n===10)await p.selectOption('#branch','armor');
   assert.match(await p.locator('.pet').getAttribute('src'),new RegExp('lv'+n+(n===10?'d':'')+'[.]webp'));
 }
 await p.click('[data-page="rules"]');assert.equal(await p.locator('.scroll tbody tr').count(),50);
 await p.click('[data-page="test"]');await p.click('#begin');
 assert.ok(await p.isDisabled('#pet'));await p.click('[data-cmd="0"]');
 await p.waitForSelector('#begin:enabled',{timeout:6500});
 assert.ok(await p.locator('#history div').count()>0);await shot('trial');
 await p.click('#begin');await p.click('[data-page="learn"]');
 for(const width of [760,390]){
   await p.setViewportSize({width,height:820});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('通过：配招、切换、跨系拒绝、分支、技能预览、试打、窄屏检查');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
