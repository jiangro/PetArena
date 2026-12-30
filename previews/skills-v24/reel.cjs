/** 用本地审核版逐帧录制八招连播。直接送入编码器，项目中只保存成片。 */
const { chromium }=require('playwright');
const { spawn }=require('node:child_process');
const { once }=require('node:events');
// 未指定时录制原雷系，其他五系共用舞台和录制时间轴。
const sets={
  thunder:['夔牛','雷','boltLv45'],water:['应龙','水','finalTide'],
  fire:['朱厌','火','finalFlame'],grass:['鹿蜀','草','finalBloom'],
  ice:['九尾狐','冰','iceLv45'],wind:['毕方','风','windLv45']
};
const kind=process.argv[2]||'thunder';
const [pet,element,ultimate]=sets[kind];
const path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const fps=30;
  const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
    '-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path.join(__dirname,kind+'.mp4')],
    {windowsHide:true,stdio:['pipe','ignore','inherit']});
  const complete=once(encoder,'close');
  try {
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    await p.goto(url.pathToFileURL(path.join(__dirname,'index.html')).href);
    await p.addStyleTag({content:`
      /* 连播画面去掉交互按钮，保留当前技能名称、等级和切换条。 */
      #overlay{width:100vw;height:100vh;max-height:100vh;max-width:100vw;border:0;border-radius:0;overflow:hidden;background:#142439}
      #popup>.heading:first-child{height:100px;padding:0 36px;background:#0c192a;color:#ffe6a6}
      #popup>.heading:first-child:after{content:"${pet}   /   ${element}系八式       ◆       桌宠擂台";color:#e1c78e;font-size:19px;letter-spacing:3px}
      #popup h2{font-size:26px}#popup small{color:#cbcee2;font-size:15px}
      #popup>.heading:last-child,#close,#performer{display:none}
      #stage{height:488px}.thunder-strip{height:132px;padding:12px 30px;gap:10px}
      .thunder-strip button{font-size:16px}.thunder-strip .symbol{width:54px;height:54px}
    `});
    await p.evaluate(()=>{
      // 固定浏览器动画时钟，慢速机器也能录出相同的施法时长。
      window.time=0;performance.now=()=>window.time;
      window.requestAnimationFrame=cb=>{window.pending=cb;return 1};
      window.cancelAnimationFrame=()=>{window.pending=null};
      document.querySelector('#play').click();
    });
    await p.locator('#performer').evaluate((el,id)=>{
      el.value=id;el.dispatchEvent(new Event('change',{bubbles:true}));
    },ultimate);
    await p.evaluate(()=>document.querySelector('#spirits').decode());
    const ids=await p.locator('[data-fxkey]').evaluateAll(nodes=>nodes.map(n=>n.dataset.fxkey));
    assert.equal(ids.length,8);
    const screenshot=async()=>p.screenshot({type:'jpeg',quality:96});
    const send=async frame=>{if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');};
    for(const id of ids){
      await p.evaluate(async key=>{
        document.querySelector('[data-fxkey="'+key+'"]').click();
        await Promise.all([...document.querySelectorAll('#popup img')].map(im=>im.decode()));
      },id);
      await p.waitForFunction(()=>window.pending!=null,undefined,{polling:10});
      const resting=await screenshot();
      for(let n=0;n<9;n++)await send(resting);
      for(let i=0;i<100;i++){
        const running=await p.evaluate(dt=>{
          const cb=window.pending;window.pending=null;window.time+=dt;cb(window.time);
          return !!window.pending;
        },1000/fps);
        await send(await screenshot());
        if(!running)break;
      }
      for(let n=0;n<7;n++)await send(resting);
      console.log(id);
    }
  } finally {
    encoder.stdin.end();
    await browser.close();
    assert.equal((await complete)[0],0);
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
