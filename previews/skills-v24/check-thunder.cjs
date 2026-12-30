/** 本地无头检查。固定动画时间点，分别验收蓄力、主击和消散。 */
const { chromium }=require('playwright');
const path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');
const moves=['boltLv1','boltLv5','volt','boltLv15','shock','boltLv25','boltLv35','boltLv45'];
const lengths=[1160,1350,1420,1440,1410,1640,1850,2200];
const moments=[.49,.55,.52,.46,.66,.49,.58,.646];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(url.pathToFileURL(path.join(__dirname,'index.html')).href);
    // 仅让待检查的动画按指定时刻渲染，不改技能表或战斗计时。
    await p.evaluate(()=>{
      window.t=0;
      window.requestAnimationFrame=cb=>{window.current=cb;return 1;};
      window.cancelAnimationFrame=()=>{window.current=null;};
      performance.now=()=>window.t;
    });
    for(const [i,id] of moves.entries()){
      await p.evaluate(id=>{
        document.querySelector('[data-id="'+id+'"]').click();
        document.querySelector('#play').click();
      },id);
      await p.waitForFunction(()=>!!window.current,undefined,{polling:10});
      const stage=p.locator('#stage');
      const box=await stage.boundingBox();
      const start=await p.evaluate(()=>window.t);
      const frame=async time=>p.evaluate(t=>{
        window.t=t;
        window.current(t);
      },start+time);
      await frame(lengths[i]*moments[i]);
      await p.screenshot({path:'thunder-'+id+'.png',clip:box});
      if(i===7)await p.screenshot({path:'thunder-review.png'});
      await frame(lengths[i]+1);
      assert.ok(await p.evaluate(()=>{
        const c=document.querySelector('canvas');
        return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v);
      }));
      await p.evaluate(()=>document.querySelector('#close').click());
      await p.waitForTimeout(60);
    }
    // 预览中快速切换和重播不能改变装备，也不能遗留旧招的帧。
    const original=await p.locator('.slots').textContent();
    await p.evaluate(()=>{
      document.querySelector('#play').click();
      for(const id of ['boltLv1','shock','volt','boltLv45']){
        document.querySelector('[data-thunder="'+id+'"]').click();
      }
      document.querySelector('#replay').click();
    });
    assert.equal(await p.locator('[data-thunder][aria-pressed=true]').getAttribute('data-thunder'),'boltLv45');
    await p.evaluate(()=>document.querySelector('#close').click());
    await p.waitForTimeout(60);
    assert.equal(await p.locator('.slots').textContent(),original);
    assert.equal(await p.evaluate(()=>window.current),null);
    // 在同一浏览器中加载纯绘制函数，比较左右侧落点及未命中时的地面亮度。
    const bundle=require('../../pet-arena/node_modules/esbuild').buildSync({
      entryPoints:[path.join(__dirname,'thunder.ts')],bundle:true,write:false,globalName:'probe'
    });
    await p.addScriptTag({content:bundle.outputFiles[0].text});
    const checks=await p.evaluate(()=>{
      const cv=document.createElement('canvas');cv.width=900;cv.height=342;
      const c=cv.getContext('2d',{willReadFrequently:true});
      function brightness(reverse,missed){
        c.clearRect(0,0,900,342);c.save();
        if(reverse){c.translate(900,0);c.scale(-1,1);}
        probe.thunder(c,'boltLv5',.59,900,342,missed);
        c.restore();
        const output=[0,0];
        const data=c.getImageData(0,244,900,85).data;
        for(let i=0;i<data.length;i+=4)if(data[i]>215&&data[i+1]>175)output[Number((i/4)%900>450)]++;
        return output;
      }
      return [brightness(false,false),brightness(true,false),brightness(false,true)];
    });
    assert.ok(checks[0][1]>checks[0][0]+200&&checks[1][0]>checks[1][1]+200);
    assert.ok(checks[2][1]<checks[0][1]*.2);
    assert.deepEqual(errors,[]);
    console.log('通过 8 招渲染与结束清理检查');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
