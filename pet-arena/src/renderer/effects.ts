/** 战斗舞台复用已确认的技能动画。新技能用程序绘制，不预录视频。 */
import { castDuration } from '../core/timing';
import { beastFx } from './beast-fx';
import { thunder } from './thunder';
import { FxPlayer } from './fx';
import { SKILLS } from '../core/skills';
import { chromas } from '../core/chroma';
import type { Move } from '../core/catalog';
const tones={normal:'#ffcd72',fire:'#ff6230',grass:'#a4fc59',water:'#5bbfff',bolt:'#ffd64b',ice:'#9fefff',wind:'#63ffca',dark:'#be83ff',light:'#fff3b5',metal:'#ffb542'};
const TAU=Math.PI*2;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
/** 随舞台尺寸定位两个角色，所有粒子位置均以出手方为基准。 */
export class Theater {
  private classic:FxPlayer;
  private canvas:HTMLCanvasElement;
  // 光纹叠到舞台而非透明像素，对黑底图集保留透光效果。
  private spirits:HTMLCanvasElement;
  private particles:HTMLElement;
  private frame=0;
  private done?:()=>void;
  private sprites:[HTMLElement,HTMLElement];
  constructor(stage:HTMLElement){
    this.sprites=[stage.querySelector('.actor0')!,stage.querySelector('.actor1')!];
    this.canvas=stage.querySelector('canvas')!;
    this.spirits=stage.querySelector('.spiritLayer')!;
    this.spirits.style.mixBlendMode='screen';
    this.particles=stage.querySelector('.classic')!;
    this.classic=new FxPlayer(stage,this.particles,...this.sprites);
  }
  /** 退出对战时一起清除延迟效果，避免快速切招时叠放。 */
  clear(){
    cancelAnimationFrame(this.frame);
    this.classic.clear();
    // 每次出招独立取色，避免上一位出战者污染下一招或胜利动画。
    for(const layer of [this.canvas,this.spirits,this.particles])layer.style.filter='';
    // 清空像素和上一招的镜像、混合状态，避免每次出招反复重设整块画布尺寸。
    for (const layer of [this.canvas,this.spirits]) layer.getContext('2d')!.reset();
    for(const e of this.sprites){
      e.getAnimations().forEach(a=>a.cancel());
      e.style.translate='';
    }
    this.done?.();this.done=undefined;
  }
  /** 旧招沿用原始效果；新招分为聚气、发射、命中和余光四段。 */
  play(s:Move,side:0|1,missed=false,skin?:number){
    this.clear();
    const rare=chromas.find(c=>c.id===skin);
    if(rare){
      // 保留技能的粒子、遮罩与时间轴，按各异色的主色调整传统特效、画布和神兽层。
      const filters:Record<number,string>={
        6:'sepia(1) saturate(3) contrast(1.2)',7:'hue-rotate(255deg) saturate(1.45)',
        8:'hue-rotate(125deg) saturate(1.3)',9:'hue-rotate(-35deg) saturate(1.85)',
        10:'hue-rotate(135deg) saturate(1.25)',11:'hue-rotate(44deg) saturate(1.65)'
      };
      for(const layer of [this.canvas,this.spirits,this.particles])layer.style.filter=filters[rare.id];
    }
    // 通用技能保留原效果，属性技能使用独立绘制，避免旧动画与新动画重复播放。
    const old=s.element==='normal'&&SKILLS.find(k=>k.id===s.id);
    if(old&&!missed)this.classic.play(old.fx,side,()=>{},s.name);
    // 画布与立绘一起靠近地面。极高窗口不再按整块天空的高度推算命中点。
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    const ctx=this.canvas.getContext('2d')!;
    const density=Math.min(2,devicePixelRatio);
    // 仅窗口尺寸或显示器缩放变化时调整像素缓冲区，保留原有效果分辨率。
    const width=Math.floor(w*density),height=Math.floor(h*density);
    for (const layer of [this.canvas,this.spirits]) {
      if(layer.width!==width)layer.width=width;
      if(layer.height!==height)layer.height=height;
    }
    const spirits=this.spirits.getContext('2d')!;
    // 雷系和通用技能不绘制独立神兽层，跳过整个回放过程的逐帧清屏。
    const useSpirits=s.element!=='bolt'&&s.element!=='normal';
    ctx.scale(density,density);
    if(side===1){ctx.translate(w,0);ctx.scale(-1,1);}
    const self=s.target==='self',from=w*.223,to=self?from:w*.777;
    const y=h*.58,r=Math.min(w*.155,h*.295);
    const tint=rare && s.element==='normal'?'#ffdca4':tones[s.element],duration=castDuration(s);
    const seed=Array.from(s.id).reduce((n,c)=>n+c.charCodeAt(0),0);
    const start=performance.now();
    const line=(points:number[][],color:string,size:number,alpha=1)=>{
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.globalAlpha=clamp(alpha);ctx.stroke();
    };
    const ring=(x:number,y:number,radius:number,squash:number,tilt:number,c:string,a:number,lw=2,arc=TAU)=>{
      ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,radius),Math.max(.01,radius*squash),tilt,0,arc);
      ctx.globalAlpha=clamp(a);ctx.lineWidth=lw;ctx.strokeStyle=c;ctx.stroke();
    };
    // 用不同截面的冰锥、翼羽和星屑区分属性，先画外辉再画内侧高光。
    const shard=(x:number,y:number,angle:number,size:number,c:string,alpha:number)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
      ctx.globalAlpha=clamp(alpha);ctx.fillStyle=c;
      ctx.beginPath();ctx.moveTo(1,0);ctx.lineTo(-.45,.24);ctx.lineTo(-1,0);ctx.lineTo(-.45,-.24);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(1,0);ctx.lineTo(-.45,.16);ctx.lineTo(-.9,0);ctx.fill();ctx.restore();
    };
    return new Promise<void>(resolve=>{
      this.done=resolve;
      const animate=(now:number)=>{
        const t=clamp((now-start)/duration);
        ctx.clearRect(0,0,w,h);
        if(useSpirits)spirits.clearRect(0,0,this.spirits.width,this.spirits.height);
        if(t>=1){this.done=undefined;resolve();return;}
        // 雷系使用独立时间轴与画布光照，复用外层的镜像、取消和结束逻辑。
        if(s.element==='bolt'){
          thunder(ctx,s.id,t,w,h,missed);
          this.frame=requestAnimationFrame(animate);
          return;
        }
        if(s.element!=='normal'){
          beastFx(ctx,s,t,w,h,spirits,missed);
          this.frame=requestAnimationFrame(animate);
          return;
        }
        const cast=clamp(t/.28),flight=clamp((t-.22)/.36),hit=clamp((t-.56)/.44);
        const x=from+(to-from)*flight,dy=missed?-r*flight*1.6:0;
        const glow=Math.sin(Math.PI*t),burst=Math.sin(Math.PI*hit);
        ctx.globalCompositeOperation='lighter';ctx.shadowColor=tint;ctx.shadowBlur=10;
        ring(from,y+r*.92,r*cast,.21,0,tint,glow,2);
        for(let i=0;i<12;i++){
          const a=i*TAU/12+t*3;
          shard(from+Math.cos(a)*r*(1-cast),y+Math.sin(a)*r*(1-cast),a,5,tint,1-cast);
        }
        if(!old||missed){
          if(t>.18&&!self){
            const wave=Math.sin(Math.PI*flight);
            const px=x,py=y+dy-wave*r*.36;
            const n=s.id==='double'?2:s.id==='unity'?9:1;
            for(let i=0;i<n;i++){
              const a=i*TAU/n+t*5;
              shard(px+Math.cos(a)*r*.24,py+Math.sin(a)*r*.24,Math.sin(a)*.5,r*.57,tint,glow);
            }
            if(s.id==='last'||s.id==='unity'){
              for(let j=0;j<2;j++)ring(px,py,r*.61,.99,flight*7+j*Math.PI,s.id==='last'?'#ff4824':j?'#fff9ae':'#77adff',glow,8,2.9);
            }
            if(s.id==='awe')for(const sign of [-1,1])shard(to+sign*r*.35,y-r*.4,-sign*.42,r*.22,'#ff8b32',glow);
            if(s.id==='ram'||s.id==='struggle')this.sprites[side].style.translate=(side?-1:1)*wave*r*.6+'px 0';
          }
          if(self){
            const aid=['heal','purge'].includes(s.id);
            const guard=['guard','bubble','volt','breeze','fort'].includes(s.id);
            const c=aid?'#61ffad':s.id==='rage'?'#ff7040':tint;
            const n=aid?10:guard?5:7;
            // 让相同类型也能从剪影识别，治疗、净化、强化和护盾分别绘制专有标记。
            if(s.id==='purge')for(let j=0;j<9;j++){
              ring(from+r*.42*Math.cos(j*TAU/9),y+r*.42*Math.sin(j*TAU/9),r*.43,.32,j*TAU/9,'#caffff',glow,2);
            }
            if(s.id==='guard'){
              const edge=[[0,-1],[.76,-.64],[.62,.38],[0,.94],[-.62,.38],[-.76,-.64],[0,-1]];
              line(edge.map(([u,v])=>[from+u*r,y+v*r]),'#fff2b8',4,glow);
            }
            if(s.id==='fort')for(let j=-2;j<=2;j++){
              line([[from+j*r*.36,y+r*.78],[from+j*r*.36,y-r*cast*.71]],'#b1d6ff',11,glow*.67);
            }
            if(s.id==='counter')line([[from,y+r*.47],[from+r*.75,y],[from,y-r*.47]],'#ffd546',7,glow);
            for(let i=0;i<n;i++){
              const a=TAU*i/n+t*2;
              const px=from+Math.cos(a)*r*.9,py=y+r*(1-2*((i/n+t)%1));
              if(aid){
                line([[px,py-7],[px,py+7]],c,3,glow);line([[px-7,py],[px+7,py]],c,3,glow);
              }else if(guard){
                ring(from,y,r*(.85+.12*cast),.34+i*.16,a,c,glow*.86,2);
              }else ring(from,y,r*(1-hit),.48,a,c,glow,4,1.6);
            }
          }
        }
        if(!missed&&hit>0){
          ring(to,y,r*(.1+hit*1.33),1,0,tint,1-hit,3);
          for(let i=0;i<12+s.unlock/2;i++){
            const a=i*2.4+seed,radius=r*Math.sqrt(hit)*(.65+.65*Math.abs(Math.cos(i+seed)));
            shard(to+Math.cos(a)*radius,y+Math.sin(a)*radius,a,3+12*burst,tint,1-hit);
          }
        }
        this.frame=requestAnimationFrame(animate);
      };
      this.frame=requestAnimationFrame(animate);
    });
  }
}
