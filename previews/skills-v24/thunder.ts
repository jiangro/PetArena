/** 雷系专用画布。只依据出招时钟绘制，不使用战斗随机数，不参与伤害计算。 */
const tau = Math.PI * 2;
const { sin, cos, PI } = Math;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (t: number, a: number, b: number) => clamp((t-a)/(b-a));
const pulse = (t: number, a: number, b: number) => sin(PI*ramp(t,a,b));
type Point = [number, number];
type Paint = string | CanvasGradient;
export const thunderTime: Record<string, number> = {
  boltLv1: 1160, boltLv5: 1350, volt: 1420, boltLv15: 1440,
  shock: 1410, boltLv25: 1640, boltLv35: 1850, boltLv45: 2200
};

/** 固定种子使同一次雷击的主干保持连贯，细枝每隔几帧重新放电。 */
function noise(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n,1664525)+1013904223) >>> 0;
    return n/4294967296;
  };
}

/** 云层只生成一次。多尺度明暗噪声塑造云团的轮廓，雷击时由下方照亮。 */
function cloudBank() {
  const im = document.createElement('canvas');
  im.width = 560; im.height = 100;
  const c = im.getContext('2d')!, data = c.createImageData(im.width,im.height);
  const rand = noise(737);
  const grid = Float32Array.from({length:65536},rand);
  const smooth = (x:number) => x*x*(3-2*x);
  const mix = (a:number,b:number,k:number) => a+(b-a)*k;
  const field = (x:number,y:number) => {
    const i = Math.floor(x)+512*Math.floor(y), u=smooth(x%1), v=smooth(y%1);
    return mix(mix(grid[i],grid[i+1],u),mix(grid[i+512],grid[i+513],u),v);
  };
  for(let y=0,i=0;y<100;y++) for(let x=0;x<560;x++,i+=4) {
    let f=0;
    for(let j=0;j<6;j++) f+=field(x*2**j/56,y*2**j/32)*.55**j;
    const k=clamp(f*.82+y*.009-.4);
    data.data.set([21+95*k*k,12+43*k,57+140*k*k,255*clamp((f*.32+.26-y/100)*5)],i);
  }
  c.putImageData(data,0,0);
  return im;
}
let clouds: HTMLCanvasElement | undefined;

/** 用递归中点偏移构造折角，沿电流方向生长分叉，主干和末梢分别描边。 */
function discharge(c: CanvasRenderingContext2D, a:Point, b:Point, seed:number,
                   strength:number, thickness:number, violet=false, growth=1) {
  if(strength<.015||growth<=0)return;
  const rand=noise(Math.imul(seed+17,2654435761));
  const paths=[new Path2D(),new Path2D(),new Path2D()];
  // 每个尺度既有横向撕裂又能出现小幅回折，避免等距波形。
  function split(p:Point,q:Point,n:number,points:Point[]) {
    if(!n){points.push(q);return;}
    const dx=q[0]-p[0],dy=q[1]-p[1],u=.35+rand()*.3;
    const k=(rand()>.5?1:-1)*(.085+rand()*.195);
    const mid:Point=[p[0]+dx*u-dy*k,p[1]+dy*u+dx*k];
    split(p,mid,n-1,points);split(mid,q,n-1,points);
  }
  function branch(p:Point,q:Point,depth:number,progress:number){
    const size=Math.hypot(q[0]-p[0],q[1]-p[1]);
    const pts=[p];
    split(p,q,Math.min(5,Math.max(2,Math.ceil(Math.log2(size/9)))),pts);
    const path=paths[depth];
    path.moveTo(...p);
    const last=Math.ceil((pts.length-1)*progress);
    for(let j=1;j<=last;j++)path.lineTo(...pts[j]);
    if(depth===2||size<42)return;
    const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const forks=depth===0?Math.min(6,Math.ceil(size/49)):2;
    for(let j=0;j<forks;j++){
      const k=(j+.25+rand()*.56)/forks;
      const start=pts[Math.floor(k*(pts.length-1))];
      const dir=angle+(j%2?1:-1)*(.46+rand()*.96);
      const length=size*(.17+rand()*.26)*(1-k*.48);
      branch(start,[start[0]+cos(dir)*length,start[1]+sin(dir)*length],depth+1,clamp((progress-k)*3));
    }
  }
  branch(a,b,0,growth);
  c.save();c.globalCompositeOperation='lighter';c.lineJoin='miter';c.miterLimit=3.2;
  c.lineCap='round';
  // 宽度递减的辉光包裹炽白电芯，分叉末端保留蓝紫色。
  for(const layer of [2,1,0]){
    const w=thickness*[1,.47,.22][layer];
    const glow=violet||layer===2;
    const stroke=(size:number,color:string,opacity:number)=>{
      c.strokeStyle=color;c.lineWidth=size;c.globalAlpha=clamp(strength*opacity);c.stroke(paths[layer]);
    };
    if(layer===0&&thickness>1.6){
      // 大电流用柔光过渡到背景，细枝只保留边缘色，降低密集落雷的过曝。
      c.shadowBlur=13;
      c.shadowColor=glow?'#712dff':'#ff9214';
      stroke(w*3.1,glow?'#6323fd':'#ee790a',.36);
      c.shadowBlur=0;
    }
    stroke(w*4.2,glow?'#5423dd':'#e2470c',.16);
    stroke(w*1.95,glow?'#7569ff':'#ffb51a',.65);
    stroke(w,glow?'#d8faff':'#fffee1',1);
  }
  c.restore();
}

/** 八个技能共用光照、雷纹鼓和火星，独立编排出手与落点。 */
export function thunder(c:CanvasRenderingContext2D,id:string,t:number,width:number,height:number,miss=false){
  const w=width*342/height,unit=Math.min(1,w/720),r=100*unit;
  const a=.223*w,b=.777*w,y=197,ground=miss?42:y+.9*r;
  const target=miss?40:y,mid=w/2;
  const final=id==='boltLv45',rain=id==='boltLv35',drum=id==='boltLv25'||final;
  const self=id==='volt';
  const sky=final||rain||id==='boltLv5';
  const tick=Math.floor(t*thunderTime[id]/91);
  const envelope=ramp(t,0,.14)*ramp(t,1,.74);
  const impact=final?.63:rain?.59:id==='boltLv1'?.6:.54;
  const flash=pulse(t,impact-.045,impact+.145);
  const post=ramp(t,impact,1);
  c.save();c.scale(height/342,height/342);
  // 暗场压住原背景的亮部，给局部闪电留出对比度，不用全屏频闪。
  c.globalCompositeOperation='source-over';
  const shade=c.createRadialGradient(a,y,0,a,y,r*2);
  shade.addColorStop(0,'#0d052822');shade.addColorStop(1,'#0d0528');
  c.globalAlpha=envelope*(sky?.47:.38);c.fillStyle=shade;c.fillRect(0,0,w,342);
  if(sky){
    clouds??=cloudBank();
    c.globalAlpha=envelope*.89;
    c.drawImage(clouds,-w*.2+t*w*.16,-6,w*1.24,final?169:135);
  }
  c.globalCompositeOperation='lighter';
  const halo=(x:number,py:number,size:number,color:string,alpha:number,flat=1)=>{
    if(alpha<.005||size<=0)return;
    const g=c.createRadialGradient(0,0,0,0,0,size);
    g.addColorStop(0,color);g.addColorStop(.35,color+'86');g.addColorStop(1,color+'00');
    c.save();c.translate(x,py);c.scale(1,flat);c.fillStyle=g;c.globalAlpha=clamp(alpha);
    c.fillRect(-size,-size,2*size,2*size);c.restore();
  };
  const ring=(x:number,py:number,size:number,flat:number,color:Paint,alpha:number,lw=1,start=0,len=tau)=>{
    c.beginPath();c.ellipse(x,py,size,size*flat,0,start,start+len);
    c.lineWidth=lw;c.strokeStyle=color;c.globalAlpha=clamp(alpha);c.stroke();
  };
  const bolt=(p:Point,q:Point,key:number,alpha:number,size=2,violet=false,growth=1)=>
    discharge(c,p,q,key,alpha*envelope,size*unit,violet,growth);
  const gold='#ffb625',pale='#fff2a4',purple='#8636ff';
  const source:Point=[a+.59*r,y-.32*r];
  // 四角星芒随放电衰减，末端的飞溅火星沿各自抛物线下落。
  function star(x:number,py:number,size:number,alpha:number,angle:number,paint=gold){
    c.save();c.translate(x,py);c.rotate(angle);c.scale(size,size);
    c.beginPath();c.moveTo(-1,0);c.lineTo(-.08,-.06);c.lineTo(0,-.41);c.lineTo(.08,-.06);
    c.lineTo(1,0);c.lineTo(.08,.06);c.lineTo(0,.41);c.lineTo(-.08,.06);
    c.closePath();c.fillStyle=paint;c.globalAlpha=clamp(alpha);c.fill();c.restore();
  }
  /** 铜钉、回旋雷纹、内外同心鼓面和环状电弧组成夔牛的雷鼓。 */
  function seal(x:number,py:number,size:number,angle:number,alpha:number){
    if(alpha<.02||size<1)return;
    c.save();c.translate(x,py);c.scale(size/100,size/100);
    halo(0,0,175,purple,alpha*.87);
    const metal=c.createLinearGradient(-40,-100,36,95);
    ['#fffed6','#f09f27','#ffdf74','#9b4712','#ffdb61','#fff4b3'].forEach((v,i)=>metal.addColorStop(i/5,v));
    const skin=c.createRadialGradient(0,0,0,0,0,90);
    skin.addColorStop(0,'#e9992c');skin.addColorStop(.54,'#982956');skin.addColorStop(1,'#290b4d');
    c.globalCompositeOperation='source-over';c.globalAlpha=alpha;
    c.beginPath();c.arc(0,0,93,0,tau);c.fillStyle=skin;c.fill();
    for(const [s,lw] of [[94,6],[83,2],[65,4],[59,1],[36,2]])ring(0,0,s,1,metal,alpha,lw);
    c.save();c.rotate(angle);
    for(let i=0;i<24;i++){
      c.rotate(tau/24);c.fillStyle=metal;c.beginPath();c.arc(74,0,3,0,tau);c.fill();
      if(i%3===0){
        c.save();c.translate(106,0);c.rotate(PI/4);c.fillRect(-5,-5,10,10);c.restore();
        ring(0,0,106,1,metal,alpha,1.4,.11,.56);
      }
      if(i%4===0){
        c.beginPath();c.moveTo(40,-8);c.bezierCurveTo(45,-28,66,0,44,16);
        c.bezierCurveTo(53,3,39,12,40,-8);c.fill();
      }
    }
    c.restore();
    // 铜鼓中心的闪电徽记保持正立，外环随蓄力转动。
    c.beginPath();c.moveTo(14,-32);c.lineTo(-23,5);c.lineTo(-5,5);c.lineTo(-15,32);
    c.lineTo(24,-7);c.lineTo(5,-7);c.closePath();c.fillStyle='#ffef9b';c.fill();
    c.globalCompositeOperation='lighter';halo(0,0,60,gold,.55*alpha);
    c.restore();
  }
  /** 电球外沿与中心之间放电，边缘电弧短暂保留，形成球状轮廓。 */
  function sphere(x:number,py:number,size:number,alpha:number){
    if(size<1)return;
    halo(x,py,size*2.4,purple,alpha);
    for(let j=0;j<6;j++){
      const angle=j*tau/6+t*4;
      bolt([x,py],[x+cos(angle)*size,py+sin(angle)*size],tick+j*101,alpha,1.5,j%2===0);
      ring(x,py,size*(.97+.04*j),1,j%2?pale:'#bb83ff',alpha,2,angle,.83);
    }
    halo(x,py,size*.98,gold,alpha);
    star(x,py,size*1.1,alpha,-.16,pale);
  }
  // 击发前从角尖汇聚飞星，足下的符环与放电同步淡出。
  const charging=pulse(t,0,impact);
  const rand=noise(392);
  const aura=drum||rain?envelope:charging;
  ring(a,y+.95*r,r*(.93+.12*sin(t*tau)),.19,gold,aura,2);
  halo(a,y+.95*r,1.26*r,purple,aura,.26);
  for(let i=0;i<26;i++){
    const v=(t*2.3+rand())%1,angle=i*2.4+t*1.3;
    star(source[0]+cos(angle)*r*1.56*(1-v),source[1]+sin(angle)*r*1.3*(1-v),
      (rand()*10+4)*unit,charging*sin(PI*v),angle,i%3?gold:'#d5b6ff');
  }
  if(!self){
    sphere(...source,r*.27*charging,charging);
    for(const sign of [-1,1])bolt([a-.26*r,y+sign*.74*r],source,37+sign+tick,.79*charging,1.35,true);
  }
  if(sky){
    halo(b,24,r*2.3,purple,(.42+flash*.58)*envelope,.7);
    for(let i=0;i<3;i++){
      const x=b+r*(i-1)*.9,py=44+9*sin(i+tick);
      bolt([x-r,py-46],[x+r*.58,py],i*37+tick,.33,1.6,true);
    }
  }
  const travel=ramp(t,.24,impact),x=source[0]+(b-source[0])*travel;
  const py=source[1]+(target-source[1])*travel-sin(travel*PI)*.42*r;
  if(id==='boltLv1'){
    // 电芒为游走的球状闪电，沿飞行轨迹留下两股极性不同的尾迹。
    const power=pulse(t,.12,.77);
    sphere(x,py,r*(.22+.18*power),power);
    if(t>.24)for(const sign of [-1,1]){
      bolt(source,[x,py+sign*.22*r],sign*41+Math.floor(tick/2),power*.72,2,sign===1);
    }
  }else if(self){
    // 六面铠片自上而下合拢，以电弧缝合边缘，放电范围始终围绕自己。
    const scale=r*(1.46-.43*ramp(t,.1,.54));
    halo(a,y,1.4*r,purple,envelope*.47);
    for(let j=0;j<6;j++){
      const dir=j*tau/6-t*.64;
      const edge=(z:number):Point=>[a+cos(z)*scale,y+sin(z)*scale];
      const p=edge(dir),q=edge(dir+tau/6);
      c.beginPath();c.moveTo(...p);c.lineTo(...q);c.lineTo(a,y);c.closePath();
      c.globalAlpha=.12*envelope;c.fillStyle=j%2?'#6a43df':'#408eff';c.fill();
      ring(a,y,scale*1.1,1,pale,envelope,2,dir,.8);
      bolt(p,q,tick+j*27,1,2.7,j%2===0);
      star(...p,14*unit,envelope,dir,pale);
    }
    seal(a,y+.48*r,.36*r,2*t,envelope);
  }else if(id==='boltLv15'){
    // 两道金角沿弧线突进，角尖之间的紫电不断跨越间隙。
    const front=x+.21*r, alpha=pulse(t,.15,.8);
    for(const sign of [-1,1]){
      const tip:Point=[front,py+sign*.57*r];
      bolt(source,tip,tick+31*sign,alpha,2.1);
      c.save();c.translate(x,py);c.scale(r,r*sign);
      c.beginPath();c.moveTo(.21,.57);c.bezierCurveTo(-.14,1.14,-1.06,.66,-.92,.05);
      c.quadraticCurveTo(-.33,.72,.21,.57);c.globalAlpha=alpha;
      const horn=c.createLinearGradient(-.68,.14,-.58,.88);
      horn.addColorStop(0,'#9c451d');horn.addColorStop(.49,'#ffdf6d');
      horn.addColorStop(.58,'#fb801d');horn.addColorStop(1,'#7a2042');
      c.fillStyle=horn;c.fill();
      c.strokeStyle=pale;c.lineWidth=.035;c.stroke();c.restore();
    }
    bolt([front,py-.57*r],[front,py+.57*r],tick+17,alpha,3,true);
  }else if(id==='shock'){
    // 麻痹先甩出电索，随后沿三道倾斜链环锁住目标。
    bolt(source,[x,py],tick,1-travel*.74,3,true);
    if(travel>.6)for(let k=0;k<3;k++){
      const phase=t*4+k;
      const edge=(n:number):Point=>[b+.94*r*cos(n),target+r*((k-1)*.48+.23*sin(n)+.24*(k-1)*cos(n))];
      for(let j=0;j<10;j++){
        const p=edge(phase+j*tau/10),q=edge(phase+(j+1)*tau/10);
        bolt(p,q,k*110+j+tick,.83,1.8,j%2===1);
        star(...p,7*unit,envelope,phase,pale);
      }
    }
  }
  if(drum){
    // 震天鼓横向发出三重冲击。终焉技展开六面副鼓，由金色主鼓牵引天雷。
    const size=r*ramp(t,0,.28)*(final?.69:.59);
    const core:Point=[mid,y-.26*r];
    if(final)for(let i=0;i<6;i++){
      const angle=i*tau/6+.88*t;
      const p:Point=[mid+cos(angle)*size*1.69,core[1]+sin(angle)*size*1.69];
      bolt(core,p,i*87+tick,.93,2.1,i%2===1);
      seal(...p,size*.32,-angle,envelope);
    }
    seal(...core,size*(1+flash*.13),t*2.3,envelope);
    bolt(source,[mid-size,core[1]],128+tick,.85,2.7,true);
    for(let j=0;j<3;j++){
      const k=ramp(t,.25+j*.09,.65+j*.09);
      const waveX=mid+(b-mid)*k, waveY=core[1]+(target-core[1])*k;
      const f=sin(PI*k);
      ring(waveX,waveY,r*(.4+k*.78),1,pale,f*.75,3,-1.32,2.64);
      ring(waveX,waveY,r*(.48+k*.78),1,gold,f*.65,1,-1.18,2.36);
    }
    if(t>.27){
      bolt([mid+size,core[1]],[Math.max(mid+size,x),py],103+Math.floor(tick/2),.9,3);
      if(final)bolt([mid+size*.75,core[1]-size*.7],[b-.43*r,6],701+Math.floor(tick/3),.9,2.7,true);
    }
  }
  if(sky){
    // 多道落雷错峰而至。先出现紫色先导，金色主击贯穿云层，余电向地面分散。
    const count=rain?7:final?3:1;
    for(let j=0;j<count;j++){
      const offset=rain?[0,-1.18,1.1,-.63,.68,-.18,.24][j]:final?[0,-.9,.87][j]:0;
      const dx=b+r*offset, delay=rain?(j-3)*.054:j*.037;
      const at=impact+delay;
      const strike=ramp(t,at-.11,at);
      const amp=pulse(t,at-.14,at+.25);
      if(!amp)continue;
      const start:Point=[dx+(rain?offset*.32+.21*sin(j*5):final?offset*.56-.18:-.54)*r,-5];
      const end:Point=[dx,ground];
      const key=j*89+(final?26:121);
      const main=j===0||rain&&j===5;
      bolt(start,end,key,main?amp:amp*.81,main?(final?5.3:4.3):2.35,!main&&j%2>0,strike);
      if(main){
        bolt([start[0]+.65*r,0],end,70+Math.floor(tick/2),.62*amp,2,true,strike);
        halo(dx,ground*.6,1.4*r,gold,.29*amp,1.55);
      }
      if(strike===1){
        halo(dx,ground,r*.94,pale,amp*.77,.35);star(dx,ground,r*.64,amp*.85,0,pale);
      }
    }
  }
  // 冲击中心的放射电流和贴地电流分别绘制，未命中只让电光掠过上空。
  if(!self&&!miss&&post>0){
    const power=(1-post)**1.65*(sky?.76:.83);
    const center:Point=[b,sky?ground:target];
    halo(...center,r*(final?2.13:1.54),gold,power*.81);
    star(...center,r*1.38,power,-.1,pale);
    for(let j=0;j<(final?13:8);j++){
      const angle=tau*j/(final?13:8);
      const size=r*(.92+rand()*.7)*(.5+Math.sqrt(post));
      const edge:Point=[b+cos(angle)*size,center[1]+sin(angle)*size*(sky?.24:.88)];
      bolt(center,edge,240+j+Math.floor(post*4),power,2.1,j%3===0);
    }
    for(let j=0;j<3;j++){
      const v=clamp(post*1.42-j*.17);
      ring(b,ground,1+r*2.16*Math.sqrt(v),.21,j%2?purple:pale,(1-v)*envelope,2.3);
    }
    for(let i=0;i<(final?90:45);i++){
      const vx=(rand()-.5)*r*6.2,vy=-(.38+rand()*2.92)*r;
      const px=b+vx*post,py=center[1]+vy*post+2.44*r*post*post;
      if(py<=ground+11)star(px,py,(3+rand()*17)*unit,power,Math.atan2(vy+4.88*r*post,vx),i%3?gold:pale);
    }
  }
  c.restore();
}
