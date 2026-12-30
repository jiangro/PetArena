/** 山海非雷属性的程序化特效。渲染只消费归一化时间，不改变技能效果或战斗随机序列。 */
import type { Move } from '../core/catalog';
const { PI, sin, cos, sqrt, atan2, abs, min, max } = Math;
const tau = PI*2;
const limit = (x:number) => max(0,min(1,x));
const step = (v:number,a:number,b:number) => limit((v-a)/(b-a));
const ease = (v:number) => v*v*(3-2*v);
const arch = (v:number) => sin(PI*limit(v));
const white = '#fffef2', gold = '#ffd36c';
type P = [number,number];
type Color = string | CanvasGradient;
type Curve = (v:number)=>P;
const colors = {
  fire: ['#62112d','#ff4214','#ffb30e','#fff8ab'],
  water:['#0b2661','#086cd9','#00dcff','#cfffff'],
  grass:['#0b392d','#219a50','#b8f93b','#ffffba'],
  ice:  ['#233483','#5372ff','#83e8ff','#f8faff'],
  dark: ['#190e3c','#7531ce','#cc79ff','#ffe0ff'],
  light:['#074857','#18bcae','#fff09d','#fffdf3'],
  metal:['#462419','#bf6020','#ffbd42','#fff7ce'],
  wind: ['#063e4b','#00a798','#46ffbb','#dcfff0']
};
/** 低阶招式出手短促。领域和终焉招式预留展开、命中与收尾时间。 */
export { castTime } from '../core/timing';

/** 采用和雷击相同的 342 高度坐标。镜像交给舞台，远程未命中则掠过上方。 */
export function beastFx(c:CanvasRenderingContext2D,s:Move,t:number,width:number,height:number,spirits:CanvasRenderingContext2D,miss:boolean) {
  const kind=s.element;
  if(kind==='normal'||kind==='bolt')return;
  const [deep,mid,light,ice]=colors[kind];
  const id=s.id,lv=s.unlock,ult=lv===45,self=s.target==='self';
  const w=342*width/height, r=min(100,w*.132), a=w*.223, b=self?a:w*.777, m=w*.5;
  const y=194, ty=miss?26:y, floor=ty+r*.91, origin=a+r*.61;
  const impact=ult?.68:lv>=25?.62:.56;
  const fade=step(t,0,.14)*step(t,1,.75),cast=arch(t/impact);
  const f=ease(step(t,.17,impact)), h=step(t,impact,1);
  const power=arch(step(t,.10,.94)),show=step(t,.12,.41)*step(t,.94,.68);
  const x=origin+(b-origin)*f, py=y-24+(ty-y+24)*f-r*.55*arch(f);
  // 粒子按序号确定方向和速度，同一时刻可重复录制。
  const rand=(i:number)=>{const v=sin(i*123.87+lv*94.3)*47231.23;return v-Math.floor(v);};
  c.save();c.scale(height/342,height/342);
  c.globalCompositeOperation='source-over';c.lineCap='round';c.lineJoin='round';
  /** 局部坐标变换用来排列花瓣、羽毛和水流，变换始终成对恢复。 */
  function local(x:number,y:number,angle:number,sx:number,sy:number,draw:()=>void) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);draw();c.restore();
  }
  function gradient(x:number,y:number,u:number,v:number,...cs:string[]) {
    const g=c.createLinearGradient(x,y,u,v);
    cs.forEach((col,i)=>g.addColorStop(i/(cs.length-1),col));return g;
  }
  /** 大面积叠色使用透明径向渐变，避免画面中强光遮挡宠物。 */
  function glow(x:number,y:number,size:number,col:string,alpha:number,ratio=1) {
    if(size<.1||alpha<.005)return;
    local(x,y,0,1,ratio,()=>{
      c.globalCompositeOperation='lighter';
      const g=c.createRadialGradient(0,0,0,0,0,size);
      g.addColorStop(0,col);g.addColorStop(.38,col+'70');g.addColorStop(1,col+'00');
      c.globalAlpha=limit(alpha);c.fillStyle=g;c.fillRect(-size,-size,size*2,size*2);
    });
  }
  function stroke(col:Color,size:number,alpha:number) {
    c.globalAlpha=limit(alpha);c.lineWidth=size;c.strokeStyle=col;c.stroke();
  }
  function fill(col:Color,alpha:number) {
    c.globalAlpha=limit(alpha);c.fillStyle=col;c.fill();
  }
  function polygon(points:P[],col:Color,alpha:number) {
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();fill(col,alpha);
  }
  function ellipse(x:number,y:number,size:number,flat:number,col:Color,alpha:number,weight=1,angle=0,arc=tau) {
    c.beginPath();c.ellipse(x,y,abs(size),abs(size*flat),0,angle,angle+arc);
    if(weight)stroke(col,weight,alpha);else fill(col,alpha);
  }
  /** 使用沿曲线法线展开的带状面，首尾收尖，保留分层高光。 */
  function brush(curve:Curve,thick:number,col:Color,alpha:number,n=28,rim:Color=white) {
    if(alpha<.005||thick<=0)return;
    const edge:P[]=[],other:P[]=[];
    for(let i=0;i<=n;i++){
      const u=i/n,[x,y]=curve(u),[nx,ny]=curve(u+.001);
      const ang=atan2(ny-y,nx-x)+PI/2;
      const q=thick*arch(u)**.68;
      edge.push([x+cos(ang)*q,y+sin(ang)*q]);other.push([x-cos(ang)*q,y-sin(ang)*q]);
    }
    polygon([...edge,...other.reverse()],col,alpha);
    c.beginPath();edge.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));stroke(rim,min(1.6,thick*.29),alpha*.89);
  }
  /** 以滤色叠加独立光纹。保持图集各格比例，不拉伸主体，外侧光轨另行绘制。 */
  function spirit(index:number,x:number,y:number,diameter:number,alpha:number){
    const atlas=document.getElementById('spirits') as HTMLImageElement;
    if(!atlas?.naturalWidth||diameter<1||alpha<.01)return;
    // 独立的滤色图层与完整舞台混合，透明画布上直接滤色会出现黑色矩形。
    spirits.save();spirits.setTransform(c.getTransform());spirits.globalAlpha=limit(alpha);
    spirits.drawImage(atlas,index%3*512,Math.floor(index/3)*512,512,512,x-diameter/2,y-diameter/2,diameter,diameter);
    spirits.restore();
  }
  /** 交错长短光刺作为蓄力与打击的视觉重音。 */
  function star(x:number,y:number,s:number,angle:number,col:string,opacity:number) {
    local(x,y,angle,s,s,()=>polygon([[-1,0],[-.1,-.07],[0,-.43],[.1,-.07],[1,0],[.1,.07],[0,.43],[-.1,.07]],col,opacity));
  }
  /** 旋风、漩涡和雪涡共用螺旋轨迹，方向、收束半径和叶片数量可独立调节。 */
  function spiral(x:number,y:number,size:number,flat:number,phase:number,count:number,alpha:number,reverse=false) {
    for(let j=0;j<count;j++){
      const curve:Curve=u=>{
        const ang=phase+j*tau/count+u*(reverse?-1:1)*4.4;
        const radius=size*(.10+.94*u);
        return [x+radius*cos(ang),y+flat*radius*sin(ang)];
      };
      brush(curve,size*(flat<.5?.045:.084),j%2?light:mid,alpha*.88,35,ice);
    }
  }
  /** 按技能色调压暗舞台边缘，保留施法者的面部亮度。 */
  const shade=c.createRadialGradient(a,y,0,a,y,w*.55);
  shade.addColorStop(0,deep+'2b');shade.addColorStop(.53,deep);shade.addColorStop(1,'#080f25');
  c.globalAlpha=fade*(ult?.76:.57);c.fillStyle=shade;c.fillRect(0,0,w,342);
  glow(a,y+r*.93,r*1.5,mid,fade*.7,.23);
  for(let j=0;j<3;j++)ellipse(a,y+r*.92,r*(.76+.12*j),.21,j===1?gold:light,cast,j===1?2:1,j*tau/3+t*5,j===2?tau:4);
  const cx=ult?m:origin,cy=ult?151:y-24;
  for(let i=0;i<(ult?60:26);i++){
    const angle=t*3+i*2.4,k=(rand(i)+t*1.54)%1;
    const u=cx+r*(1-k)*cos(angle)*1.68,v=cy+r*(1-k)*sin(angle)*1.68;
    star(u,v,r*(.04+.09*rand(i+48)),angle,i%3?ice:gold,cast*arch(k));
  }
  glow(cx,cy,r*.87,light,cast*.65);
  if(!self){
    // 飞行尾迹弯曲指向技能落点，避免瞬间出现在对手身上。
    const trail:Curve=u=>[origin+(b-origin)*f*u,y-24+(ty-y+24)*f*u-r*.55*arch(f*u)];
    if(!ult){
      for(let j=0;j<3;j++){
        const curl:Curve=u=>{
          const [dx,dy]=trail(u);
          return [dx,dy+arch(u)*r*.36*sin(4*u+t*6+j*2.09)];
        };
        brush(curl,r*(j===0?.056:.024),j===0?mid:light,arch(f)*.55);
      }
      glow(x,py,.61*r,light,arch(f));
    }
  }
  /** 应龙。用分层浪脊、飞沫和透光气泡表现水的重量与流动。 */
  function water() {
    function bubble(x:number,y:number,size:number,alpha:number) {
      glow(x,y,size*1.4,mid,alpha*.55);
      ellipse(x,y,size,1,gradient(x,y-size,x,y+size,'#8efbff','#0445a633','#0098ff','#dfffff'),alpha*.68,0);
      ellipse(x,y,size,1,ice,alpha,1.6);ellipse(x,y,size*.83,1,white,alpha,size*.088,3.6,1);
      ellipse(x+size*.3,y+size*.44,size*.14,.8,ice,alpha,0);
    }
    function wave(x:number,base:number,size:number,phase:number,alpha:number) {
      const curl:Curve=u=>{
        const a=-PI+u*5.12,rad=(1-.79*u)*size;
        return [x+cos(a)*rad-size*.6*(1-u)**4,base-size*.53+sin(a)*rad+size*.6*(1-u)**3];
      };
      for(let j=0;j<5;j++){
        const offset=j*size*.073;
        brush(u=>{const [x,y]=curl(u);return [x-offset,y+offset];},size*(.19-.037*j),[mid,'#108fea','#16baef',light,ice][j],alpha,40,light);
      }
      // 细长的高光随波峰翻卷，飞沫从浪脊脱离。
      for(let j=0;j<12;j++){
        const lo=(rand(j+2)*.74+phase*.22)%.76;
        brush(u=>{const [x,y]=curl(lo+u*.21);return [x-size*rand(j)*.23,y-size*rand(j+19)*.11];},size*.015,ice,alpha*.74);
      }
      for(let j=0;j<42;j++){
        const u=.21+rand(j)*.59, [p,q]=curl(u);
        const k=(rand(j+23)+phase)%1;
        const px=p+size*(k*.46-.11),py=q-size*(.26+arch(k)*.42);
        ellipse(px,py,1+rand(j+60)*4,.87,ice,arch(k)*alpha,0);
      }
    }
    if(id==='water'){
      bubble(x,py,.34*r,power);
      for(let i=0;i<9;i++)bubble(x-r*rand(i),py+r*(rand(i+4)-.5),r*.08*rand(i+5),arch(f));
    }else if(id==='bubble'||id==='rain'){
      if(id==='bubble')bubble(a,y,1.14*r*ease(step(t,0,.45)),fade);
      else {
        for(let i=0;i<36;i++){
          const k=(rand(i)+t*1.9)%1,px=a+r*2.2*(rand(i+36)-.5);
          const v=y+r*(k*2.7-1.76);
          brush(u=>[px+u*5,v-u*r*.39],2.1,ice,fade*arch(k),5);
          if(k>.76)ellipse(px,y+r*.91,(k-.76)*r*1.8,.2,light,fade*arch((k-.76)/.24));
        }
      }
      for(let i=0;i<12;i++){
        const k=(rand(i)+t)%1;
        bubble(a+r*sin(i*9+t*3),y+r*(1-2*k),r*.11*rand(i+19),fade*arch(k));
      }
    }else if(id==='surge'||id==='tidal'){
      const big=id==='tidal';
      for(let j=big?2:0;j>=0;j--)wave(x-j*r*.81,py+r*.78,r*(big?1.47-j*.24:1),t*2+j*.35,power);
    }else if(id==='whirl'||id==='chasm'){
      const pit=id==='chasm', radius=r*(pit?1.68:1.1)*ease(step(t,.1,.55));
      ellipse(b,ty+r*.55,radius,.39,deep,show*.9,0);
      for(let j=0;j<(pit?4:2);j++)spiral(b,ty+r*(.66-.36*j),radius*(1-j*.11),.32,t*10+j*1.8,4,show*(1-j*.17),true);
      for(let i=0;i<28;i++){
        const k=(rand(i)+t*1.7)%1;
        bubble(b+radius*cos(i+t*9)*(1-k),ty+r*(k*1.8-1.3),r*(.02+.11*rand(i+9)),arch(k)*show);
      }
    }else{
      // 终焉潮以双浪拱起龙首，水龙循长尾起伏，最后向落点俯冲。
      const release=ease(step(t,.47,.70)),headX=m+(b-m)*release;
      const headY=miss?py:154+release*33;
      for(let j=0;j<6;j++){
        const stream:Curve=u=>[a+(headX-a)*u,headY+r*(.56+.25*j/6)*sin(6*u+j*.25-t*4)];
        brush(stream,r*(.052-j*.005),j%2?light:mid,show*.75,38);
      }
      spirit(0,headX,headY,r*3.05,show);
      // 口部吐出分层水束，水龙和浪头通过飞沫相接。
      for(let j=0;j<17;j++){
        const k=(rand(j)+t*3)%1;
        const yy=headY-14+r*(k*k-.28*k+rand(j+17)*.25);
        bubble(headX+r*1.14+k*r*1.04,yy,r*.061*rand(j+80),show*arch(k));
      }
      wave(b,ty+r,1.36*r*step(t,.43,.69),t*2,arch(step(t,.42,.93)));
    }
  }

  /** 朱厌。外焰随时间偏转，内焰独立升腾，保留明亮火心与暗红外缘。 */
  function fire(){
    function flame(x:number,y:number,size:number,phase:number,alpha:number){
      if(size<1||alpha<.01)return;
      glow(x,y-size*.36,size*.92,mid,alpha*.72);
      for(let i=0;i<3;i++){
        const q=size*(1-i*.23),d=sin(phase*14+i)*q*.26;
        c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x-q*.6,y-q*.26,x+q*.11+d,y-q*.47,x+d,y-q);
        c.bezierCurveTo(x+.34*q+d,y-.54*q,x+.45*q,y-.13*q,x,y);
        fill([mid,light,ice][i],alpha);
      }
    }
    function sun(x:number,y:number,size:number,alpha:number) {
      for(let j=0;j<16;j++){
        const q=j*tau/16+t*3;
        local(x,y,q,1,1,()=>flame(0,-size*.82,size*(.38+.42*rand(j)),t+j,alpha));
      }
      ellipse(x,y,size,1,gradient(x-size,y-size,x+size,y+size,'#fc9722','#c71620','#590919'),alpha,0);
      ellipse(x,y,size,1,gold,alpha,3);
      spiral(x,y,size,.96,t*9,4,alpha);
      glow(x,y,size*1.55,light,.55*alpha);
    }
    if(id==='spark'||id==='burst'){
      const n=id==='spark'?1:5;
      for(let i=0;i<n;i++){
        const angle=i*tau/n+t*7;
        const px=x+cos(angle)*arch(f)*r*(n===1?0:.62),yy=py+sin(angle)*arch(f)*r*(n===1?0:.56);
        local(px,yy,-PI/2,1,1,()=>flame(0,0,r*(n===1?.93:.69),t+i,power));
        glow(px,yy,r*.27,gold,power);
      }
    }else if(id==='flame'||id==='core'){
      const molten=id==='core';
      for(let j=0;j<10;j++){
        const len=(x-origin)*j/10;
        flame(x-len,py+.25*r,r*(1-.067*j)*(.9+.24*sin(18*t+j)),t+j,power);
      }
      if(molten)sun(x,py,r*.49,power);
      else for(const sign of [-1,1])brush(u=>[x-r*u,py+sign*r*(.52*u+arch(u)*.19)],r*.085,gold,power);
    }else if(id==='brand'){
      sun(b,ty,.59*r*step(t,.18,.46),show);
      for(let i=0;i<3;i++)ellipse(b,ty,r*.85,1,light,show,4,t*7+i*tau/3,1.68);
    }else{
      const furnace=id==='purgatory';
      if(ult){
        const sy=64+(ty-64)*ease(step(t,.42,.69));
        const sx=m+(b-m)*ease(step(t,.42,.69));
        spirit(1,sx,miss?sy:143+(sy-64)*.29,r*2.98,show);
        for(let j=0;j<3;j++)ellipse(sx,miss?sy:143+(sy-64)*.29,r*(1.34+j*.09),1,gold,show,2.6,5*t+j*tau/3,1.89);
      }
      const n=ult?17:furnace?10:6;
      for(let i=0;i<n;i++){
        const k=(i/(n-1)-.5)*2, px=b+k*r*(ult?1.96:furnace?1.36:.88);
        const v=arch(step(t,(ult?.49:.26)+.09*abs(k),.96));
        const size=r*(ult?1.62:furnace?2.05:1.49)*(1-.46*abs(k))*(.8+.23*sin(i*7+t*19));
        flame(px,floor,size*v,i+t,v);
      }
    }
    for(let j=0;j<46;j++){
      const k=(rand(j)+t*1.3)%1;
      star(x+r*(rand(j+31)-.5)*2.3,py+r*(1-k*2.68),r*(.024+.076*rand(j+18)),t+j,gold,arch(k)*power);
    }
  }
  /** 鹿蜀。叶片沿枝条方向展开，荆棘突出尖刺，复苏与终焉使用不同花形。 */
  function grass(){
    function leaf(x:number,y:number,angle:number,len:number,alpha:number,bloom=false){
      if(len<.3)return;
      local(x,y,angle,len/100,len/100,()=>{
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(22,-44,69,-22,100,0);
        c.bezierCurveTo(54,11,44,42,0,0);
        fill(bloom?gradient(0,0,96,0,'#f39745','#ffbed2','#fff7df'):gradient(0,20,60,-28,deep,mid,light),alpha);
        stroke(bloom?gold:ice,1.7,alpha*.93);
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(35,-7,90,0);stroke(ice,2,alpha*.85);
      });
    }
    function flower(x:number,y:number,size:number,alpha:number) {
      if(size<1)return;
      for(let i=0;i<16;i++){
        const a=i*PI/4+(i>=8?PI/8:0)+t*(i>=8?.85:-.8);
        leaf(x,y,a,size*(i>=8?.69:1),alpha,i>=8);
      }
      glow(x,y,size*.55,gold,alpha);star(x,y,size*.29,t,ice,alpha);
    }
    function vine(path:Curve,size:number,alpha:number,thorns=false){
      brush(path,size,deep,alpha,42,light);
      brush(path,size*.63,mid,alpha,42,light);
      for(let j=1;j<14;j++){
        const k=j/15,[x,y]=path(k),[nx,ny]=path(k+.01);
        const angle=atan2(ny-y,nx-x)+(j%2?1:-1)*(thorns?1.8:2.25);
        if(thorns)local(x,y,angle,1,1,()=>polygon([[0,-size],[size*2.64,0],[0,size]],gold,alpha));
        else leaf(x,y,angle,size*(2.5+1.25*sin(t*4+j)),alpha);
      }
    }
    if(id==='vine'){
      vine(u=>[origin+(x-origin)*u,py+r*.52*sin(u*7+t*7)*arch(u)],r*.104,power);
    }else if(id==='hammer'||id==='maul'){
      const big=id==='maul',swing=ease(step(t,.21,.61));
      const angle=-1.14+1.93*swing,diameter=(big?2.61:1.72)*r;
      const hitX=b-.23*r,hitY=miss?ty:168;
      // 木槌绕柄底旋转，木屑与叶片沿锤头的切线甩出。
      local(hitX-r*.52,hitY+r*.65,angle,1,1,()=>{
        spirit(5,0,-diameter*.38,diameter,power);
      });
      for(let j=0;j<9;j++){
        const a=angle+j*.063;
        leaf(hitX-r*.52+sin(a)*diameter*.63,hitY+r*.65-cos(a)*diameter*.63,a,r*.20,power);
      }
    }else if(id==='seed'){
      leaf(x,py,.58,.44*r,power);leaf(x,py,-.94,.52*r,power);
      ellipse(x,py,.16*r,1.4,gold,power,0);
      glow(x,py,r*.46,light,power);
      for(let j=0;j<4;j++)vine(u=>[b+cos(j+4*u)*r*u,ty+r*(1-1.2*u)],r*.07,arch(step(t,.45,1)),true);
    }else if(id==='thorn'){
      for(let j=0;j<3;j++)vine(u=>[b+r*.91*sin(t*3+u*7+j*2),floor-2*r*u*ease(step(t,.15,.53))],r*.088,show,true);
    }else if(id==='renew'||id==='canopy'){
      const heal=id==='renew',k=ease(step(t,.16,.6));
      for(let j=0;j<7;j++){
        const u=(j-3)/3;
        const px=b+u*r*1.18,top=floor-r*k*(heal?1.1:2.22-.59*abs(u));
        if(heal)flower(px,top+.81*r*abs(u),.34*r*k,show);
        else{
          vine(v=>[b+u*r*(.56+.62*v)+.15*r*sin(6*v+j),floor+(top-floor)*v],r*.105,show);
          flower(px,top,r*.46*k,show);
        }
      }
    }else{
      const size=ease(step(t,.09,.56));
      for(const sign of [-1,1])vine(u=>[m+sign*r*(1.39*u+.39*sin(7*u)),y+r*(.98-2.34*u*size)],r*.13,show);
      spirit(2,m,y-r*.22,r*3.12,show);
      for(let i=0;i<9;i++){
        const v=step(t,.39+i*.018,.72+i*.016);
        flower(m+(b-m)*v,y+r*sin(i*2.4+t*3)*arch(v),r*.19,arch(v));
      }
    }
    for(let i=0;i<24;i++){
      const k=(rand(i)+t*.84)%1;
      leaf((self?b:x)+1.32*r*cos(i*2+t*5),ty+r*(2.85*k-1.46),t*6+i,r*(.12+.2*rand(i+5)),power*arch(k),i%4===0);
    }
  }

  /** 九尾狐。冰锥按受光面分别着色，六瓣雪晶和月环保持轮廓可辨。 */
  function frost(){
    function prism(x:number,y:number,angle:number,len:number,alpha:number){
      if(len<.1)return;
      local(x,y,angle,len/100,len/100,()=>{
        const tip:P=[100,0],left:P=[18,-16],right:P=[18,16],root:P=[0,0],peak:P=[26,1];
        polygon([tip,left,peak],ice,alpha);
        polygon([tip,right,peak],gradient(0,15,86,-5,mid,light),alpha);
        polygon([left,root,peak],light,alpha);
        polygon([root,peak,right],deep,alpha);stroke(white,.8,alpha);
        star(28,-7,8,t,white,alpha);
      });
    }
    function snow(x:number,y:number,radius:number,alpha:number,angle:number){
      if(radius<1)return;
      for(let j=0;j<6;j++)local(x,y,j*PI/3+angle,radius/100,radius/100,()=>{
        prism(0,0,0,100,alpha);
        for(const sign of [-1,1])for(const pos of [39,61])prism(pos,0,sign*.84,36,alpha);
      });
      glow(x,y,radius*.51,light,alpha);
    }
    if(id==='iceLv1')prism(x-r*.53,py,-.09,r*.91,power);
    if(id==='iceLv5')snow(x,py,r*.73*ease(step(t,0,.37)),power,t*3.6);
    if(id==='chill'){
      snow(b,ty,r*1.09*ease(step(t,.12,.53)),show,-t);
      for(let j=0;j<12;j++){
        const a=j*tau/12+t;
        prism(b+r*1.43*cos(a),ty+r*1.43*sin(a),a+PI,r*.39,show);
      }
    }
    if(id==='iceLv15')for(let i=0;i<3;i++){
      const k=step(t,.26+i*.058,.55+i*.058);
      const path:Curve=u=>[b+r*(1.17-2.24*u*k+(i-1)*.22),ty+r*(-1.26+1.93*u*k+(i-1)*.31+.42*arch(u*k))];
      brush(path,r*.135,mid,show);brush(path,r*.069,ice,show);
      star(...path(1),r*.53,-.72,white,show);
    }
    if(id==='freeze'){
      const grow=ease(step(t,.16,.52));
      const corner=(j:number):P=>[b+cos(j*PI/3)*r*grow,ty+sin(j*PI/3)*r*grow];
      for(let i=0;i<6;i++){
        polygon([corner(i),corner(i+1),[b,ty]],i%2?mid:light,show*.38);stroke(white,1.8,show);
        prism(...corner(i),i*PI/3+2*PI/3,r*grow,show*.93);
      }
      snow(b,ty,r*.36,show,t);
    }
    if(id==='iceLv25')for(let j=0;j<8;j++){
      const p=j/7, k=ease(step(t,.19+p*.31,.33+p*.31));
      prism(origin+(b-origin)*p,floor,-1.38+.29*sin(j*2),r*(.86+1.28*p)*k,show);
    }
    if(id==='iceLv35'){
      spiral(b,ty,r*1.3,.79,t*11,5,show,true);
      for(let j=0;j<14;j++){
        const a=t*7+2.4*j;
        snow(b+r*1.2*cos(a),ty+r*.76*sin(a),r*(.09+rand(j)*.21),show,-3*a);
      }
    }
    if(ult){
      const cy=y-r*.24;
      glow(m,cy,r*1.61,mid,show*.48);
      // 九束霜光依次沿尾羽向外跃升，月相亮起后雪花离开月环。
      for(let i=-4;i<=4;i++){
        const k=ease(step(t,.09+.022*abs(i),.39+.03*abs(i)));
        const ang=i*.35;
        const path:Curve=u=>[m+r*(1.67*sin(ang)*u+.14*sin(6*u+t*5+i)*arch(u))*k,
          cy+r*(.98-u*k*(.93+1.35*cos(ang)))];
        brush(path,r*.066*k,gradient(m,cy+r,m,cy-r,mid,ice,light),show*.7,36,white);
        star(...path(1),r*.16,t,ice,show);
      }
      spirit(3,m,cy,r*3.17,show);
      snow(m,cy+r*.91,r*.29,show,t);
      snow(m+(b-m)*ease(step(t,.49,.72)),ty,r*.55,arch(step(t,.55,.92)),t*6);
    }
    for(let j=0;j<49;j++){
      const k=(rand(j)+t*.77)%1;
      star(x+r*(rand(j+96)-.5)*3,ty+r*(k-.5)*3.15,r*(.03+rand(j)*.078),j+t*4,ice,arch(k)*power);
    }
  }
  /** 毕方。红尖与金色羽轴沿风向排列，群鸟由双翼分段拍动。 */
  function wind(){
    function feather(x:number,y:number,angle:number,size:number,alpha:number,red=false){
      if(size<1)return;
      local(x,y,angle,size/100,size/100,()=>{
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(18,-33,64,-23,100,0);c.quadraticCurveTo(45,27,0,0);
        fill(gradient(0,0,100,0,deep,mid,light,red?'#fc3b32':ice),alpha);
        stroke(ice,1.15,alpha);
        for(let u=19;u<78;u+=8){
          c.beginPath();c.moveTo(u+11,-14);c.lineTo(u,-2);c.lineTo(u+8,9);stroke(ice,1,alpha*.67);
        }
        c.beginPath();c.moveTo(-19,6);c.quadraticCurveTo(23,-10,99,0);stroke(gold,2.1,alpha);
      });
    }
    function wing(x:number,y:number,angle:number,sign:number,size:number,alpha:number) {
      local(x,y,angle,sign,1,()=>{
        for(let i=0;i<12;i++)feather(0,i*size*.021,-1.12+i*.107,size*(1-i*.035),alpha,i<2);
        for(let i=0;i<8;i++)feather(0,i*size*.024,-1+i*.135,size*(.59-i*.03),alpha);
      });
    }
    if(id==='windLv1')feather(x-r*.42,py,-.14,r*.9,power);
    if(id==='windLv5'){
      for(let j=0;j<3;j++)brush(u=>[x+r*(arch(u)*.77-.57-j*.21),py+r*(u*1.88-.94)],r*(.14-j*.038),j?light:ice,power);
    }
    if(id==='windLv15')for(let j=-1;j<=1;j++){
      const k=j*arch(step(t,.11,.72));
      feather(x-r*(.31+.28*abs(j)),py+r*.72*k,-.34*k,r*.85,power,true);
    }
    if(id==='windLv35'){
      for(const sign of [-1,1]){
        wing(m+sign*r*.43,y-.16*r,-sign*.56,sign,r*1.44,show);
        brush(u=>[x+r*(u-.5)*2.21,py+sign*r*(u-.5)*1.92],r*.082,ice,power);
      }
    }
    if(id==='swift'||id==='breeze'||id==='windLv25'){
      const cyclone=id==='windLv25',dome=id==='breeze';
      const n=cyclone?13:7;
      for(let j=0;j<n;j++){
        const k=j/(n-1),z=dome?sqrt(max(0,1-(2*k-1)**2))+.09:cyclone?.42+1.13*k:1-k*.57;
        const path:Curve=u=>{
          const q=t*12+u*4.7+j*1.92;
          return [b+r*z*cos(q),floor+r*(z*sin(q)*.24-2.15*k-u*.19)];
        };
        brush(path,r*(.028+.048*k),j%2?light:mid,show,36,ice);
        feather(...path(.86),t*5+j,r*.25,show,j%3===0);
      }
      if(dome)ellipse(a,y-r*.15,r*1.11,1,light,power*.82,2);
      if(id==='swift')for(const sign of [-1,1])wing(a+.26*r,y+r*.48,-.21,sign,r*.71,show);
    }
    if(ult){
      const cx=m+(b-m)*ease(step(t,.48,.72)),cy=(miss?py:166);
      spiral(cx,cy,r*1.69,.86,t*6,6,show*.26);
      spirit(4,cx,cy,r*2.62,show);
      glow(cx,cy,r*.92,gold,show*.43);
      ellipse(cx,cy,.48*r,1,gold,show,1.5);
      ellipse(cx,cy,.39*r,1,ice,show,2);
      star(cx,cy,.33*r,t*3,gold,show);
      for(let j=0;j<9;j++){
        const u=t*4.66+j*tau/9;
        const px=cx+r*1.43*cos(u),qy=cy+r*1.07*sin(u);
        local(px,qy,u+PI*.5,r/100,r/100,()=>{
          for(const sign of [-1,1]){
            const flap=.64+.33*sin(22*t+j);
            brush(v=>[-24*v+10*arch(v),sign*43*flap*v],7,ice,show,12,gold);
          }
          brush(v=>[-26+46*v,0],5,white,show,9,gold);
          polygon([[20,-2],[28,0],[20,2]],gold,show);
        });
      }
    }
    for(let j=0;j<14;j++){
      const k=(rand(j)+t*1.56)%1;
      feather((self?a:x)+r*(k-.5)*3.1,ty+r*sin(j*2.4+k*3),j+t*5,r*(.11+.22*rand(j)),power*arch(k),j%6===0);
    }
  }
  /** 暗系的星涡随弹道收束，蚀日和终焉展开日冕，落空时随弹道从上方离场。 */
  function eclipse(){
    const radius=r*(ult?1.04:lv===10?.72:.29+lv*.011)*(1-h);
    const crown=ult||lv===10;
    glow(x,py,radius*1.7,crown?'#ff614d':mid,power);
    spiral(x,py,radius*1.44,.84,-t*8,lv===20?7:4,power,true);
    ellipse(x,py,radius*.71,1,deep,fade,0);
    ellipse(x,py,radius*.73,1,crown?gold:light,power,3);
    for(let i=0;i<(ult?24:8);i++){
      const q=i*tau/(ult?24:8)+t*3;
      star(x+cos(q)*radius*.78,py+sin(q)*radius*.78,radius*(.1+rand(i)*.33),q,ice,power);
    }
    if(lv===5||lv===15||ult)for(const sign of [-1,1]){
      brush(u=>[x+sign*radius*(.3+arch(u)),py+radius*(u*2-1)],radius*.12,light,power);
    }
  }
  /** 光系治疗从脚下绽放，护盾包围施法者，攻击光柱沿目标两侧依次落下。 */
  function dawn(){
    const px=self?a:x,sy=self?y:py;
    glow(px,sy,r*1.12,light,power);
    const n=ult?9:lv>=25?5:1;
    for(let i=0;i<n;i++){
      const dx=px+(i-(n-1)/2)*r*.29,alpha=arch(step(t,.18+.02*i,.9));
      const ray=gradient(dx,0,dx,sy+r,ice+'00',ice,light+'00');
      polygon([[dx-r*.09,0],[dx+r*.09,0],[dx+r*.24,sy+r],[dx-r*.24,sy+r]],ray,alpha*.77);
      star(dx,sy,r*(.34+alpha*.6),t*3,ice,alpha);
    }
    if(lv===20)ellipse(a,y,r*1.07,1,ice,power,3);
    for(let i=0;i<(ult?16:8);i++){
      const q=i*tau/(ult?16:8)+t*2;
      const radius=r*(self?1.06:.32+lv*.017)*power;
      brush(u=>[px+radius*u*cos(q),sy+radius*u*sin(q)+(lv===10?r*.54:0)],radius*.12,i%2?light:ice,power);
    }
  }
  /** 金系将青铜甲片沿两道轨道聚拢，攻击时合刃，铜甲则环绕施法者。 */
  function bronze(){
    const px=self?a:x,sy=self?y:py,count=ult?18:lv>=20?10:6;
    const size=r*(self?1.06:1.16-.88*f+.55*h);
    for(let i=0;i<count;i++){
      const q=i*tau/count+t*4,blade=r*(.32+lv/105);
      local(px+size*cos(q),sy+size*sin(q),q,blade,blade,()=>{
        const steel=gradient(0,-.28,0,.28,ice,light,mid,deep);
        polygon([[-.88,0],[.24,-.29],[.64,0],[.24,.29]],steel,power);
        polygon([[-.88,0],[.24,-.29],[.09,0]],ice,power*.9);
      });
    }
    for(let j=0;j<(ult?5:2);j++)ellipse(px,sy,size+r*j*.17,1,light,power,2,t*6+j*PI,PI*1.56);
    if(ult||lv===35)star(px,sy,r*1.5,t,ice,show);
  }
  if(kind==='dark')eclipse();
  if(kind==='light')dawn();
  if(kind==='metal')bronze();
  if(kind==='water')water();
  if(kind==='fire')fire();
  if(kind==='grass')grass();
  if(kind==='ice')frost();
  if(kind==='wind')wind();
  // 共用落点冲击，未命中时没有碰撞光和飞溅。恢复与护盾的余光向上飘散。
  if(!miss&&h>0){
    const q=arch(sqrt(h)),size=r*(ult?1.66:1.07);
    glow(b,y,size,light,q*.56);
    if(!self){
      star(b,y,size*q,-.28,ice,q);
      ellipse(b,y+r*.88,r*(.47+1.33*sqrt(h)),.2,light,q,3);
      ellipse(b,y+r*.88,r*(.32+1.21*sqrt(h)),.2,white,q,1);
    }
    for(let j=0;j<(ult?70:33);j++){
      const vx=(rand(42+j)-.5)*size*4,vy=(rand(j+28)-.66)*size*3.4;
      const sx=b+(self?vx*.36:vx*h),sy=self?y+r*(.72-h*2.26*rand(j)):y+vy*h+r*.83*h*h;
      if(sy<floor+14)star(sx,sy,(.024+.138*rand(j))*r,atan2(vy,vx),j%2?ice:light,q);
    }
  }
  c.restore();
}
