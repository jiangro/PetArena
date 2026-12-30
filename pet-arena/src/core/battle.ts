/** 主进程和界面共用同一个确定性回合引擎，胜负从双方指令重算。 */
import { damage } from './pet';
import { cleanse, climates, entryOrder, fighter, invokes, lose, replace, swaps, weatherBonus, weatherTurns, type Field } from './strategy';
import { type Kind, multiplier, struggle, type Move } from './catalog';

export const names={
  burn:'灼烧',poison:'中毒',regen:'持续恢复',frozen:'冰冻',immune:'冰冻免疫',slow:'麻痹',
  shield:'护盾',broken:'破甲',haste:'加速',weak:'威慑',fort:'铁壁',rage:'狂暴',focus:'蓄力',guard:'减伤',counter:'反击'
};
type Status=keyof typeof names;
type Side=0|1;
/** 出战仅传公开属性与已选技能，不传玩家背包和其他模板配招。 */
export interface BattlePet {
  id:string; templateId:number; name:string; level:number; element:Kind; form:import('./types').FormKey;
  hp:number; atk:number; def:number; spd:number; skills:Move[];
}
/** 普通技能按槽位选取，认输没有槽位。 */
export type Command={type:'skill'|'switch';slot:number}|{type:'forfeit'};
/** 剩余回合与护盾量分开存储，避免同种状态重复叠加。 */
export interface Fighter {
  /** 天赋次数与队员绑定，换宠不能重置首次触发标记。 */
  entered?:boolean; spent?:boolean; streak?:number; heals?:number;
  pet:BattlePet; hp:number; pp:number[]; effects:Partial<Record<Status,number>>; barrier:number
}
export interface Match { sides:[Fighter,Fighter]; turn:number; winner:Side|null; seed:number; field?:Field }
/** 入场步骤携带队内序号，让回放在正确时刻更换立绘和生命上限。 */
export interface Step { side:Side; skill?:Move; log:string; hp:[number,number]; missed?:boolean; entrant?:number }
/** 双方开局满血满 PP，战斗数据与档案隔离。 */
export function duel(a:BattlePet,b:BattlePet,seed=1):Match {
  return {sides:[fighter(a),fighter(b)],turn:1,winner:null,seed};
}
/** 普通技能槽位从 0 开始，全部耗尽才开放 -1 号兜底指令。 */
export function options(f:Fighter) {
  const slots=f.pet.skills.flatMap((_,i)=>f.pp[i]>0?[i]:[]);
  return slots.length?slots:[-1];
}
function speed(f:Fighter) {
  return f.pet.spd*(f.effects.haste?1.3:1)*(f.effects.slow?0.6:1)*(1+(f.streak??0)*.1);
}
/** 机关城独有的单回合修正，由主进程生成。不会随联机快照传入。 */
export interface MachineRound {
  id:number; counter:boolean; hot:boolean; protect:boolean;
  absorbed:number; hit?:boolean; struck?:boolean; rescued?:boolean; mirrored?:boolean; overtook?:boolean;
}
/** 同一回合先验证双方指令，再扣除实际出招的 PP；非法指令不能改变任何状态。 */
export function round(m:Match,picks:[number,number],observe?:(event:'break'|'direct'|'strong'|'guardRage'|'guardFocus'|'purge')=>void,gear?:MachineRound):Step[] {
  if(m.winner!==null||picks.length!==2||m.sides.some((f,i)=>![...options(f),...swaps(m,i)].includes(picks[i]))) throw Error('无效的回合指令');
  const log:Step[]=[];
  const random=()=>((m.seed=(Math.imul(1664525,m.seed)+1013904223)>>>0)/4294967296);
  const record=(side:Side,line:string,skill?:Move,missed=false)=>log.push({side,log:line,skill,missed,hp:[m.sides[0].hp,m.sides[1].hp]});
  const field=m.field;
  /** 主动换宠先于先制招式，补位发生在回合末，不额外出招。 */
  const enter=(side:Side,slot:number)=>{
    record(side,replace(m,side,slot));
    log[log.length-1].entrant=slot-4;
  };
  // 主动换人与击倒补位都按首发的天气优先级执行。
  for(const side of entryOrder(field?.teams?.[0][picks[0]-4]))if(picks[side]>=4)enter(side,picks[side]);
  const chosen=m.sides.map((a,i)=>picks[i]<0||picks[i]>=4?struggle:a.pet.skills[picks[i]]);
  // 矢量突进只改变本回合先制，不写回常驻技能对象。普通战斗平速才消耗随机数。
  const priority=chosen[0].priority-chosen[1].priority;
  const pace=speed(m.sides[0])-speed(m.sides[1]);
  const first:Side=picks.some(x=>x>=4)?0:(priority+Number(gear?.id===11)||pace||random()-.5)>0?0:1;
  if(gear?.id===11)gear.overtook=first===0&&(priority||pace)<0;
  // 试炼机关在演练结束前保底一血，麒麟仅在实际遭受致命伤时触发护生印。
  const wound=(f:Fighter,n:number,enabled:boolean,lines:string[])=>{
    if(gear&&f.hp&&n>=f.hp){
      if(f===m.sides[1]&&gear.protect)n=f.hp-1;
      if(f===m.sides[0]&&gear.id===15){
        n=f.hp-1;gear.rescued=true;lines.push('护生印 · 保留 1 生命');
      }
    }
    return lose(f,n,enabled,lines);
  };
  const order:Side[]=[first,first===0?1:0];
  const acted=new Set<Fighter>();
  // 已经错过本回合生效时机的增减益，从下个可生效回合开始计时。
  const fresh=new Map<Fighter,Set<Status>>(m.sides.map(f=>[f,new Set<Status>()]));
  const apply=(f:Fighter,key:Status,n:number,delay=false)=>{
    // 镜甲拦截一次真正落在我方的异常，清除已存在的负面效果。
    if(gear?.id===10&&!gear.mirrored&&f===m.sides[0]&&['weak','broken','slow','burn','poison','frozen'].includes(key)){
      gear.mirrored=true;cleanse(f);return '镜面折射 · 挡下'+names[key];
    }
    // 白泽只拦截一次实际施加的负面状态，未命中、冰冻免疫和伤害不消耗次数。
    if(field&&f.pet.templateId===13&&!f.spent&&['weak','broken','slow','burn','poison','frozen'].includes(key)){
      f.spent=true;
      return '洞察 · 抵消'+names[key];
    }
    f.effects[key]=n;
    if(delay)fresh.get(f)!.add(key);
    return names[key]+(key==='focus'?'':' '+n+' 回合');
  };
  const heal=(f:Fighter,ratio:number)=>{
    const amount=Math.min(f.pet.hp-f.hp,Math.round(f.pet.hp*ratio));
    f.hp+=amount;
    return amount;
  };
  for(const side of order) {
    const a=m.sides[side], b=m.sides[1-side],s=chosen[side];
    if(!a.hp||!b.hp)break;
    if(picks[side]>=4)continue;
    acted.add(a);
    const source=field?a.pet.templateId:-1, target=field?b.pet.templateId:-1;
    if(a.effects.frozen) {
      if(source===11)a.streak=0;
      delete a.effects.frozen;
      apply(a,'immune',2,true);
      record(side,a.pet.name+' 冰冻，跳过行动，获得 2 回合冰冻免疫');
      continue;
    }
    if(picks[side]!==-1)a.pp[picks[side]]--;
    if(source===11)a.streak=Math.min(3,(a.streak??0)+1);
    const start=a.pet.name+' · '+s.name+'　';
    if(random()*100>=s.accuracy){record(side,start+'未命中',s,true);continue;}
    const result:string[]=[];
    // 命中后先改变天气，由新天气增幅本招；未命中不能改天。
    const climate=invokes(s);
    if(field&&climate){
      field.weather=climate;field.remaining=weatherTurns;
      result.push(climates[climate]+' '+weatherTurns+' 回合');
    }
    if(source===11)result.push('连翎 ×'+a.streak);
    if(source===5&&!s.power)result.push('水息 +'+heal(a,.06));
    // 踏瑞从下回合起影响两次速度比较，换下不会重置。
    if(source===15&&!a.spent&&!s.power){
      a.spent=true;
      result.push('踏瑞 · '+apply(a,'haste',2,true));
    }
    if(s.power) {
      const e=a.effects,t=b.effects;
      const mul=multiplier(s.element,b.pet.element);
      const power=s.power*(s.id==='last'&&a.hp<a.pet.hp*.3?2:1);
      const fury=source===7&&a.hp*2<=a.pet.hp;
      const atk=a.pet.atk*(e.weak?.8:1)*(e.rage?1.4:1)*(fury?1.25:1);
      let scale=field?.weather===s.element?1+weatherBonus/100:1;
      if(fury)result.push('怒焰');
      if(source===0&&s.element==='fire'){scale*=1.12;result.push('熔芯');}
      if(source===3&&b.hp*2<=b.pet.hp){scale*=1.18;result.push('逐火');}
      if(target===2&&!b.spent){scale*=.7;b.spent=true;result.push('卸流');}
      // 增伤和减伤只修正本次直接伤害，护盾、反伤及持续伤害各自结算。
      if(gear&&side===0){
        gear.hit=true;
        if(gear.hot)scale*=1.3;
        if(gear.id===7)scale*=1.3;
      }
      if(gear&&side===1){
        gear.struck=true;
        if(gear.id===9)scale*=.65;
      }
      const def=b.pet.def*(side===1&&gear?.id===7?.85:1)*(t.fort&&s.id!=='unity'&&!(side===0&&gear?.id===13)?1.3:1)*(t.broken?.75:1)*(t.rage?.8:1)*(s.id==='break'?.8:1);
      // 连击独立判定暴击，整招只消耗一次蓄力。反弹只对扣除护盾后的实际伤害结算。
      let dealt=0;
      for(let n=0;n<(s.id==='double'?2:1)&&b.hp>0;n++) {
        const crit=random()<(s.element==='normal'?.15:.05);
        const hit=damage(atk*(gear?.counter&&side===0?1.25:1),def,a.pet.level,power,mul*(e.focus?1.5:1)*(t.guard?.5:1)*scale,crit,.85+random()*.15);
        const absorbed=Math.min(b.barrier,hit);
        // 试炼只观察实际命中的攻防，不把护盾自然到期、未命中或未行动算作完成。
        if(observe && !n) {
          if(side===0) {
            if(!b.barrier)observe('direct');
            if(mul>1)observe('strong');
          } else if(t.guard) {
            if(e.rage)observe('guardRage');
            if(e.focus)observe('guardFocus');
          }
        }
        if(gear&&side===1)gear.absorbed+=absorbed;
        b.barrier-=absorbed;
        if(side===0 && absorbed && !b.barrier)observe?.('break');
        if(!b.barrier)delete t.shield;
        const taken=wound(b,hit-absorbed,!!field,result);
        dealt+=taken;
        result.push((crit?'暴击 ':'')+'−'+taken+(absorbed?' 护盾抵挡 '+absorbed:''));
      }
      delete e.focus;
      if(mul!==1)result.push('×'+mul);
      // 吞川按出招时的生命判定，穿盾造成实际失血后才触发，连击仅结算一次。
      if(source===14&&!a.spent&&a.hp*2<=a.pet.hp&&dealt>0){
        a.spent=true;
        result.push('吞川 +'+heal(a,.12));
      }
      // 反震只按实际扣血结算一次，反伤不再触发反震。
      const shock=target===9?Math.round(dealt*.15):0;
      const returned=wound(a,Math.round(dealt*(s.id==='ram'?.25:0))+Math.round(dealt*(t.counter?.60:0))+shock,!!field,result);
      if(returned)result.push((shock?'雷鸣反震 · ':'')+'反伤 −'+returned);
    }
    // 直接伤害结算后才附加状态，净化保留正向效果和冰冻保护期。
    switch(s.id) {
      case 'guard':case 'counter':case 'focus':result.push(apply(a,s.id,1));break;
      case 'fort':result.push(apply(a,'fort',2,acted.has(b)));break;
      case 'rage':result.push(apply(a,'rage',2,true));break;
      case 'heal':result.push('恢复 +'+heal(a,.20));break;
      case 'metalLv20':case 'awe':result.push(apply(b,'weak',2,acted.has(b)));break;
      case 'purge':
        if(side===0 && a.effects.burn)observe?.('purge');
        cleanse(a);
        result.push('清除负面状态');break;
      case 'brand':case 'blaze':result.push(apply(b,'burn',3));break;
      case 'seed':result.push(apply(b,'poison',3));break;
      case 'lightLv10':case 'rain':case 'renew':result.push(apply(a,'regen',3));break;
      case 'metalLv10':case 'lightLv20':case 'bubble':case 'volt':case 'breeze':
        a.barrier=Math.round(a.pet.hp*.2);
        result.push(apply(a,'shield',2,acted.has(b))+' · '+a.barrier);break;
      case 'darkLv10':case 'chill':result.push(apply(b,'broken',2,true));break;
      case 'swift':result.push(apply(a,'haste',2,true));break;
      case 'darkLv20':case 'shock':result.push(apply(b,'slow',2,true));break;
      case 'freeze':result.push(b.effects.immune?'冰冻免疫':apply(b,'frozen',1));break;
    }
    record(side,start+result.join(' · '),s);
  }
  // 持续效果在回合末同步结算。倒下时不能通过持续恢复复活。
  // 接力战击倒前排后若仍有后备，存活方照常结算持续效果，避免把反击带到下一回合。
  if(m.sides.every((f,i)=>f.hp>0||swaps(m,i).length>0))for(const side of order) {
    const f=m.sides[side],e=f.effects;
    if(!f.hp)continue;
    const lines:string[]=[];
    if(field&&f.pet.templateId===4&&!f.spent&&cleanse(f)){f.spent=true;lines.push('净芽 · 清除负面状态');}
    const loss=wound(f,Math.round(f.pet.hp*((e.burn?.05:0)+(e.poison?.06:0))),!!field,lines);
    const gain=e.regen&&f.hp?heal(f,.08):0;
    if(field&&f.pet.templateId===8&&f.hp&&f.hp<f.pet.hp&&(f.heals??0)<4){
      f.heals=(f.heals??0)+1;lines.push('长生 +'+heal(f,.04));
    }
    if(lines.length||loss||gain)record(side,f.pet.name+' · '+[...lines,loss?'持续伤害 −'+loss:'',gain?'恢复 +'+gain:''].filter(Boolean).join(' · '));
    for(const key of Object.keys(e) as Status[]){
      if(key==='focus'||key==='frozen'||fresh.get(f)!.has(key))continue;
      if(--e[key]!<=0){delete e[key];if(key==='shield')f.barrier=0;}
    }
  }
  // 先扣除本回合天气，再触发补位宠物的入场效果，避免首发和补位少算一回合。
  if(field&&field.remaining&&!--field.remaining)delete field.weather;
  const leftNext = !m.sides[0].hp ? swaps(m,0)[0] : undefined;
  for(const side of entryOrder(leftNext===undefined?undefined:field?.teams?.[0][leftNext-4])){
    const next=swaps(m,side)[0];
    if(!m.sides[side].hp&&next!==undefined)enter(side,next);
  }
  if(m.sides.some(f=>!f.hp)) {
    // 沿用原有双倒时按速度定胜负的规则。
    const [a,b]=m.sides;
    m.winner=a.hp===b.hp?(speed(a)>=speed(b)?0:1):a.hp?0:1;
    record(m.winner,m.sides[m.winner].pet.name+' 获胜');
  } else m.turn++;
  return log;
}
