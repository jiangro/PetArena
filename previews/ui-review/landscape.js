/** 为审核稿绘制一幅静态青绿山水。固定随机序列并复用第一次绘制的位图，切页不重绘山体。 */
function landscape(){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.width=1600; canvas.height=800; c.scale(2,2);
  let seed=384;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const gradient=(y,h,colors)=>{
    const v=c.createLinearGradient(0,y,0,h);
    colors.forEach((color,i)=>v.addColorStop(i/(colors.length-1),color));
    return v;
  };
  const shape=(points,paint)=>{
    c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fillStyle=paint;c.fill();
  };
  const stroke=(points,color,w)=>{
    c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.lineWidth=w;c.strokeStyle=color;c.stroke();
  };
  c.fillStyle=gradient(0,320,['#76bbbd','#f6eed4','#f8efdb','#8abbb6']);
  c.fillRect(0,0,800,400);
  // 留白中的日晕与金色细环。
  const sun=c.createRadialGradient(264,126,40,264,126,184);
  sun.addColorStop(0,'#fff6cd');sun.addColorStop(1,'#fff9e200');c.fillStyle=sun;c.fillRect(30,0,460,315);
  for(const r of [68,80,167,171]){
    c.beginPath();c.arc(237,165,r,0,2*Math.PI);c.lineWidth=r===171?2:.8;
    if(r===68){c.fillStyle='#fff7d9';c.fill();}
    c.strokeStyle='#fff2b8cf';c.stroke();
  }
  // 用不规则枝叶刻画崖顶的松树。
  function pine(x,y,h,ink){
    stroke([[x,y],[x-1,y-h*.6],[x+1,y-h]],ink,h*.042);
    for(let i=0;i<10;i++){
      const a=y-h+h*i*.072,d=h*(.06+.022*i)*(i%2?1:-1);
      stroke([[x,a+2],[x+d,a]],ink,.75);
      for(let n=0;n<6;n++){
        c.fillStyle=ink;c.beginPath();c.ellipse(x+d*(.65+rnd()*.48),a-rnd()*h*.055,h*(rnd()*.08+.025),h*.032,0,0,Math.PI*2);c.fill();
      }
    }
  }
  // 多层山脊由中点细分生成，背阴面用竖向皴笔和薄雾过渡。
  function ridge(anchors,ink,foot,tree){
    const points=[];
    function divide(x,y,u,v){
      if(u-x<2){points.push([x,y]);return;}
      const a=x+(u-x)*(.36+rnd()*.28),b=(y+v)/2+(rnd()-.5)*(u-x)*.62;
      divide(x,y,a,b);divide(a,b,u,v);
    }
    anchors.slice(1).forEach((v,i)=>divide(...anchors[i],...v));
    const top=Math.min(...points.map(p=>p[1]));
    shape([...points,[802,foot],[-2,foot]],gradient(top,foot,[ink,ink+'b5','#e8ede100']));
    for(const [x,y] of points){
      const l=(foot-y)*rnd()*.84;
      shape([[x,y],[x+3+rnd()*8,y+5],[x+12+l*.14,y+l]],rnd()>.45?'#fff5d61a':'#083e4714');
      if(tree && rnd()<.13)pine(x,y,tree*(.2+rnd()),ink);
    }
  }
  ridge([[-2,143],[53,87],[98,144],[161,98],[183,117],[298,132],[410,55],[464,129],[591,64],[802,120]],'#83b4af',245,0);
  ridge([[-2,105],[37,123],[99,190],[136,170],[232,215],[304,177],[332,148],[369,178],[488,98],[580,130],[802,192]],'#4d908e',286,9);
  ridge([[-2,156],[31,172],[58,238],[114,221],[134,247],[250,282],[340,229],[389,184],[418,203],[522,163],[802,263]],'#286c71',317,17);
  // 远处楼阁和飞鸟只占画面边缘，让宠物仍是视觉中心。
  for(let j=0;j<4;j++){
    const x=50,y=211-j*12,w=19-j*2.4;
    c.fillStyle='#215b5a';c.fillRect(x-w*.43,y-10,w*.86,12);
    shape([[x-w,y-14],[x-w*.74,y-12],[x,y-19],[x+w*.74,y-12],[x+w,y-14],[x+w*.57,y-8],[x-w*.57,y-8]],'#245c59');
    c.fillStyle='#f8de96';for(let i=-1;i<2;i++)c.fillRect(x+i*4,y-7,1.6,4);
  }
  stroke([[50,156],[50,145]],'#234e4f',1.6);
  for(const [x,y,s] of [[73,63,10],[98,51,7],[110,73,5],[331,67,9],[360,59,4],[377,51,6]]){
    c.beginPath();c.moveTo(x-s,y-s*.32);c.quadraticCurveTo(x-3,y-s*.28,x,y+2);c.quadraticCurveTo(x+s*.34,y-s*.56,x+s,y-s*.55);c.strokeStyle='#326267';c.lineWidth=1.5;c.stroke();
  }
  c.fillStyle=gradient(273,400,['#e0ecdc','#6fb4af','#377c80']);c.fillRect(0,273,800,127);
  for(let i=0;i<620;i++){
    const x=rnd()*800,y=273+rnd()*128;
    stroke([[x,y],[x+rnd()*48,y]],rnd()>.5?'#fff5ce66':'#36878b26',rnd()*1.7);
  }
  ridge([[-2,195],[42,214],[73,232],[97,299],[155,332],[237,348],[354,301],[392,268],[418,222],[512,272],[802,270]],'#164d54',346,17);
  pine(21,219,64,'#164b50');pine(60,240,40,'#1c5e60');pine(405,260,57,'#16575a');
  // 波纹、轻雾和细颗粒模拟纸面层次。
  for(let i=0;i<12;i++){
    c.beginPath();c.ellipse(208,320,60+i*9,6+i*1.72,0,rnd()*Math.PI,Math.PI*1.8+rnd());
    c.lineWidth=1;c.strokeStyle=i%3?'#fff9dc7d':'#f8d886';c.stroke();
  }
  for(let i=0;i<22000;i++){
    c.fillStyle=rnd()>.5?'#e7f4ed30':'#143b3712';c.fillRect(rnd()*800,rnd()*400,.8,.8);
  }
  for(let i=0;i<74;i++){
    const x=rnd()*430,y=rnd()*355;
    shape([[x-1.8,y],[x,y-3.6],[x+1.8,y],[x,y+3.6]],'#ffe8a8df');
  }
  // 背景完全不透明。控制数据长度，避免超出浏览器 CSS 自定义属性的大小上限。
  return canvas.toDataURL('image/jpeg',.93);
}
