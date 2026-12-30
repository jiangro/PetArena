/** 无界面审核五系实装动画。测试数据只保存在浏览器内存。 */
const { chromium }=require('playwright');
const path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');
const groups=['finalTide','finalFlame','finalBloom','iceLv45','windLv45'];
const expected=['应龙','朱厌','鹿蜀','九尾狐','毕方'];
const timings=[1100,1270,1470,1420,1560,1670,1900,2260];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:900}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url()));
    p.setDefaultTimeout(4500);
    await require('./local-review.cjs')(p);
    // 按绝对时间截取各技能特征画面，渲染速度不影响对照结果。
    await p.evaluate(()=>{
      window.time=0;performance.now=()=>window.time;
      window.requestAnimationFrame=cb=>{window.frame=cb;return 1};
      window.cancelAnimationFrame=()=>{window.frame=null;};
      document.querySelector('#play').click();
    });
    const previous=await p.locator('.slots').textContent();
    for(const [i,value] of groups.entries()){
      await p.locator('#performer').evaluate((e,key)=>{e.value=key;e.dispatchEvent(new Event('change',{bubbles:true}));},value);
      const ids=await p.locator('[data-fxkey]').evaluateAll(nodes=>nodes.map(n=>n.dataset.fxkey));
      assert.equal(ids.length,8);
      assert.equal(await p.locator('.actor0').getAttribute('alt'),expected[i]);
      for(const [j,id] of ids.entries()){
        await p.evaluate(id=>document.querySelector('[data-fxkey="'+id+'"]').click(),id);
        await p.waitForFunction(()=>!!window.frame,null,{polling:10});
        const pos=j===7?[.537,.61,.55,.54,.51][i]:[.4,.43,.51,.46,.57,.55,.61][j];
        const result=await p.evaluate(([length,progress])=>{
          const start=window.time,c=document.querySelector('#stage canvas');
          const ctx=c.getContext('2d');
          const count=()=>ctx.getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v>200).length;
          window.frame(start+length*progress);
          return count();
        },[timings[j],pos]);
        assert.ok(result>100,id+' 缺少绘制');
        const box=await p.locator('#stage').boundingBox();
        await p.screenshot({path:path.join(__dirname,'../../.tmp/beast-'+i+'-'+j+'.jpg'),quality:94,clip:box});
        if(j===7)await p.screenshot({path:'show-'+value+'.png',clip:box});
        assert.ok(await p.evaluate(d=>{
          window.time+=d+1;window.frame(window.time);
          return [...document.querySelectorAll('#stage canvas')].every(c=>
            !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v));
        },timings[j]),id+' 清理未完成');
      }
      console.log(expected[i],ids.join(' '));
    }
    await p.setViewportSize({width:390,height:760});
    assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));
    await p.evaluate(()=>document.querySelector('#close').click());
    assert.equal(await p.locator('.slots').textContent(),previous);
    // 原本选择的是机甲时，通过示范菜单仍能明确切到同系异兽。
    await p.selectOption('#pet','0');
    await p.click('#play');
    await p.selectOption('#performer','finalFlame');
    await p.click('[data-fxkey="spark"]');
    assert.equal(await p.locator('.actor0').getAttribute('alt'),'朱厌');
    await p.evaluate(()=>document.querySelector('#close').click());
    // 在两个独立画布上复现左右侧出招，检查不同像素密度下的镜像和未命中。
    const code=require('../../pet-arena/node_modules/esbuild').buildSync({
      stdin:{contents:"export * from './beast-fx';export * from './catalog';",resolveDir:__dirname,loader:'ts'},
      bundle:true,write:false,globalName:'probe'
    });
    await p.addScriptTag({content:code.outputFiles[0].text});
    const failed=await p.evaluate(()=>{
      const canvases=[document.createElement('canvas'),document.createElement('canvas')];
      const contexts=canvases.map(c=>c.getContext('2d',{willReadFrequently:true}));
      const [base,spirit]=contexts;
      // 以不透明度和颜色加权的横向中心检查出招方向，允许抗锯齿带来的亚像素误差。
      const center=(s,reverse,missed)=>{
        for(const cv of canvases){cv.width=780;cv.height=520;}
        base.scale(2,2);
        if(reverse){base.translate(390,0);base.scale(-1,1);}
        probe.beastFx(base,s,.727,390,260,spirit,missed);
        let m=0,x=0;
        for(const ctx of contexts){
          const arr=ctx.getImageData(0,0,780,520).data;
          for(let i=0;i<arr.length;i+=4){
            const value=(arr[i]+arr[i+1]+arr[i+2])*arr[i+3];
            x+=value*((i/4)%780);m+=value;
          }
        }
        return {x:x/m,m};
      };
      return probe.moves.filter(s=>!['normal','bolt'].includes(s.element)).filter(s=>{
        const left=center(s,false,false),right=center(s,true,false);
        return !left.m||!right.m||Math.abs(left.x+right.x-779)>3||
          (s.target==='enemy'&&left.m===center(s,false,true).m);
      }).map(s=>s.id);
    });
    assert.deepEqual(failed,[]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
