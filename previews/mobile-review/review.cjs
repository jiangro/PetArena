/** 只打开本地设计稿，在三种宽度检查触摸区域并导出审核图。 */
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const dir=path.join(__dirname,'output/playwright');
async function inspect(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url());});
  await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
  // 给后台浏览器留出解码与重排时间，仍通过真实触摸命中测试。
  const tap=a=>page.locator('#phone [data-a="'+a+'"]').first().tap({timeout:12000});
  /** 等待真实图片解码后检查横向溢出。 */
  async function shot(name){
    await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
    const dims=await page.evaluate(()=>Array.from(document.querySelectorAll('section,article,nav,header,.war,.skills button')).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.className,el.scrollWidth-el.clientWidth]));
    if(dims.length)errors.push([name,dims]);
    if(width===390)await page.screenshot({path:path.join(dir,name+'.png')});
  }
  await shot('home');
  await tap('device');await tap('pair');await shot('pair');await tap('approve');
  await tap('feed');await shot('feed');await tap('pick:0');await tap('serve');
  assert.match(await page.textContent('.paper'),/71 \/ 100/);
  await tap('bag');await shot('bag');await tap('group:1');await shot('parts');
  await tap('journey');await shot('journey');await tap('solo');await shot('solo');
  await tap('exit');await tap('journey');await tap('fight');await shot('lobby');await tap('duel');
  await page.evaluate(()=>{clock=38;tick();});await shot('battle');
  await page.evaluate(()=>{clock=9;tick();});await tap('cast:1');await shot('waiting');
  await tap('exit');await tap('fight');await tap('skin');await tap('tint:2');await shot('skin');
  await tap('wear');await shot('armor');
  await page.close();
  console.log(width,errors);
  assert.deepEqual(errors,[]);
}
/** 使用同一批清晰截图排版三联预览，供电脑端快速比较主流程。 */
async function overview(browser){
  const page=await browser.newPage({viewport:{width:1320,height:1040}});
  const groups=[['home','宠物养成'],['battle','回合选招'],['skin','形象图鉴']];
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
    body{margin:0;background:radial-gradient(ellipse at 50% 30%,#28605b,#0b2e31 88%);color:#ffdf9c;font-family:"Microsoft YaHei",sans-serif;padding:0 45px}
    header,main,div{display:flex;align-items:center}header{height:108px;gap:25px}
    header b{font:700 45px KaiTi,serif;letter-spacing:4px}i{flex:1;height:1px;background:linear-gradient(to right,#b99758a6,#b9975833)}
    header span{font-size:18px;letter-spacing:3px;color:#d0e1d6}main{justify-content:space-between}
    img{border-radius:28px;display:block;box-shadow:0 0 0 5px #0a2123,0 0 0 6px #bf9d67,0 8px 24px #00161848}
    article div{height:82px;gap:14px;font-size:20px;color:#e0ebdf;justify-content:center;letter-spacing:3px}
    em{font:italic 21px Georgia;color:#e4c38b}
    </style>
    <header><b>掌上擂台</b><span>青岚 · 手机端设计稿</span><i></i><span>桌宠擂台</span></header>
    <main>${groups.map(([k,title],i)=>`<article><img src="data:image/png;base64,${require('node:fs').readFileSync(path.join(dir,k+'.png')).toString('base64')}"><div><em>0${i+1}</em>${title}</div></article>`).join('')}</main></html>`);
  await page.screenshot({path:path.join(__dirname,'overview.png')});
  await page.close();
}
/** 浏览器在后台运行，退出时释放所有演示计时器。 */
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    for(const [w,h] of [[390,844],[320,568],[430,932]])await inspect(b,w,h);
    await overview(b);
  }
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
