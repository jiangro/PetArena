/** 标题栏保留真实窗口尺寸，两个内容区按各自原有的最小可用布局等比缩放。 */
function bindSize(mode:'panel'|'battle'):void {
  const panel=mode==='panel', prefix=panel?'p':'b', initial=panel?840:900;
  const viewport=document.getElementById(mode+'Viewport')!;
  const content=document.getElementById(mode+'Content')!;
  const smaller=document.getElementById(prefix+'Smaller') as HTMLButtonElement;
  const larger=document.getElementById(prefix+'Larger') as HTMLButtonElement;
  const reset=document.getElementById(prefix+'ResetSize') as HTMLButtonElement;
  const resize=panel?window.petAPI.panelSize:window.petAPI.battleSize;
  smaller.onclick=()=>void resize('smaller');
  larger.onclick=()=>void resize('larger');
  reset.onclick=()=>void resize('reset');

  // 标题栏高度也会随窗口调整。仅观察外层，不让缩放后的内容反过来撑大窗口。
  new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if(!width||!height)return;
    // 窄窗采用独立紧凑排版；普通档保留图鉴和物品详情并排时所需的逻辑宽度。
    const compact=innerWidth<=560||innerHeight<=405;
    const scale=panel?Math.min(1,width/(compact?608:810),height/(compact?439:551)):Math.min(1,width/660,height/408);
    if(panel)content.style.setProperty('--panel-height',height/scale+51+'px');
    content.style.width=width/scale+'px';
    content.style.height=height/scale+'px';
    content.style.transform='scale('+scale+')';
    // 百分比按原始窗口的短板计算。手动拖成非标准比例也能一键还原。
    reset.textContent=Math.round(Math.min(innerWidth/initial,innerHeight/620)*100)+'%';
    smaller.disabled=innerWidth<=320&&innerHeight<=220;
    larger.disabled=innerWidth>=initial*1.5&&innerHeight>=930;
  }).observe(viewport);
}

/** 一次初始化两个独立视口，切换标签或开始下一场对战时不重新绑定。 */
export function bindWindowSizes():void {
  bindSize('panel');
  bindSize('battle');
}
