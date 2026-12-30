/** 审核版双端共用的回合试算，不连接局域网、不掉落物品。 */
import { damage } from '../../pet-arena/src/core/pet';
import { example, multiplier, struggle, type Move } from './catalog';

export const names={
  burn:'灼烧',poison:'中毒',regen:'持续恢复',frozen:'冰冻',immune:'冰冻免疫',slow:'麻痹',
  shield:'护盾',broken:'破甲',haste:'加速',weak:'威慑',fort:'铁壁',rage:'狂暴',focus:'蓄力',guard:'减伤',counter:'反击'
};
type Status=keyof typeof names;
type Side=0|1;
type Profile=ReturnType<typeof example>;
/** 剩余回合与护盾量分开存储，避免同种状态重复叠加。 */
export interface Fighter {
  pet:Profile; hp:number; pp:number[]; effects:Partial<Record<Status,number>>; barrier:number
}
export interface Match { sides:[Fighter,Fighter]; turn:number; winner:Side|null; seed:number }
export interface Step { side:Side; skill?:Move; log:string; hp:[number,number]; missed?:boolean }
/** 试打从满血、满 PP 开始，不能反向修改图鉴。 */
export function duel(a:Profile,b:Profile,seed=1):Match {
  const make=(pet:Profile):Fighter=>({pet,hp:pet.hp,pp:pet.skills.map(s=>s.pp),effects:{},barrier:0});
  return {sides:[make(a),make(b)],turn:1,winner:null,seed};
}
/** 普通技能槽位从 0 开始，全部耗尽才开放 -1 号兜底指令。 */
export function options(f:Fighter) {
  const slots=f.pet.skills.flatMap((_,i)=>f.pp[i]>0?[i]:[]);
  return slots.length?slots:[-1];
}
function speed(f:Fighter) {
  return f.pet.spd*(f.effects.haste?1.3:1)*(f.effects.slow?0.6:1);
}
/** 同一回合先验证双方指令，再扣除实际出招的 PP；非法指令不能改变任何状态。 */
export function round(m:Match,picks:[number,number]):Step[] {
  if(m.winner!==null||picks.length!==2||m.sides.some((f,i)=>!options(f).includes(picks[i]))) throw Error('无效的回合指令');
  const log:Step[]=[];
  const random=()=>((m.seed=(Math.imul(1664525,m.seed)+1013904223)>>>0)/4294967296);
  const record=(side:Side,line:string,skill?:Move,missed=false)=>log.push({side,log:line,skill,missed,hp:[m.sides[0].hp,m.sides[1].hp]});
  const chosen=m.sides.map((a,i)=>picks[i]===-1?struggle:a.pet.skills[picks[i]]);
  const first:Side=(chosen[0].priority-chosen[1].priority||speed(m.sides[0])-speed(m.sides[1])||random()-.5)>0?0:1;
  const order:Side[]=[first,first===0?1:0];
  const acted=new Set<Fighter>();
  // 已经错过本回合生效时机的增减益，从下个可生效回合开始计时。
  const fresh=new Map<Fighter,Set<Status>>(m.sides.map(f=>[f,new Set<Status>()]));
  const apply=(f:Fighter,key:Status,n:number,delay=false)=>{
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
    acted.add(a);
    if(a.effects.frozen) {
      delete a.effects.frozen;
      apply(a,'immune',2,true);
      record(side,a.pet.name+' 冰冻，跳过行动，获得 2 回合冰冻免疫');
      continue;
    }
    if(picks[side]!==-1)a.pp[picks[side]]--;
    const start=a.pet.name+' · '+s.name+'　';
    if(random()*100>=s.accuracy){record(side,start+'未命中',s,true);continue;}
    const result:string[]=[];
    if(s.power) {
      const e=a.effects,t=b.effects;
      const mul=multiplier(s.element,b.pet.kind);
      const power=s.power*(s.id==='last'&&a.hp<a.pet.hp*.3?2:1);
      const atk=a.pet.atk*(e.weak?.8:1)*(e.rage?1.4:1);
      const def=b.pet.def*(t.fort&&s.id!=='unity'?1.3:1)*(t.broken?.75:1)*(t.rage?.8:1)*(s.id==='break'?.8:1);
      // 连击独立判定暴击，整招只消耗一次蓄力。反弹只对扣除护盾后的实际伤害结算。
      let dealt=0;
      for(let n=0;n<(s.id==='double'?2:1)&&b.hp>0;n++) {
        const crit=random()<(s.element==='normal'?.15:.05);
        const hit=damage(atk,def,a.pet.level,power,mul*(e.focus?1.5:1)*(t.guard?.5:1),crit,.85+random()*.15);
        const absorbed=Math.min(b.barrier,hit);
        b.barrier-=absorbed;
        if(!b.barrier)delete t.shield;
        const taken=Math.min(b.hp,hit-absorbed);
        b.hp-=taken; dealt+=taken;
        result.push((crit?'暴击 ':'')+'−'+taken+(absorbed?' 护盾抵挡 '+absorbed:''));
      }
      delete e.focus;
      if(mul!==1)result.push('×'+mul);
      const returned=Math.min(a.hp,Math.round(dealt*(s.id==='ram'?.25:0))+Math.round(dealt*(t.counter?.60:0)));
      if(returned){a.hp-=returned;result.push('反伤 −'+returned);}
    }
    // 直接伤害结算后才附加状态，净化保留正向效果和冰冻保护期。
    switch(s.id) {
      case 'guard':case 'counter':case 'focus':result.push(apply(a,s.id,1));break;
      case 'fort':result.push(apply(a,'fort',2,acted.has(b)));break;
      case 'rage':result.push(apply(a,'rage',2,true));break;
      case 'heal':result.push('恢复 +'+heal(a,.20));break;
      case 'awe':result.push(apply(b,'weak',2,acted.has(b)));break;
      case 'purge':
        for(const key of ['weak','broken','slow','burn','poison','frozen'] as const)delete a.effects[key];
        result.push('清除负面状态');break;
      case 'brand':case 'blaze':result.push(apply(b,'burn',3));break;
      case 'seed':result.push(apply(b,'poison',3));break;
      case 'rain':case 'renew':result.push(apply(a,'regen',3));break;
      case 'bubble':case 'volt':case 'breeze':
        a.barrier=Math.round(a.pet.hp*.2);
        result.push(apply(a,'shield',2,acted.has(b))+' · '+a.barrier);break;
      case 'chill':result.push(apply(b,'broken',2,true));break;
      case 'swift':result.push(apply(a,'haste',2,true));break;
      case 'shock':result.push(apply(b,'slow',2,true));break;
      case 'freeze':result.push(b.effects.immune?'冰冻免疫':apply(b,'frozen',1));break;
    }
    record(side,start+result.join(' · '),s);
  }
  // 持续效果在回合末同步结算。倒下时不能通过持续恢复复活。
  if(m.sides.every(f=>f.hp>0))for(const side of order) {
    const f=m.sides[side],e=f.effects;
    const loss=Math.min(f.hp,Math.round(f.pet.hp*((e.burn?.05:0)+(e.poison?.06:0))));
    f.hp-=loss;
    const gain=e.regen&&f.hp?heal(f,.08):0;
    if(loss||gain)record(side,f.pet.name+' · '+[loss?'持续伤害 −'+loss:'',gain?'恢复 +'+gain:''].filter(Boolean).join(' · '));
    for(const key of Object.keys(e) as Status[]){
      if(key==='focus'||key==='frozen'||fresh.get(f)!.has(key))continue;
      if(--e[key]!<=0){delete e[key];if(key==='shield')f.barrier=0;}
    }
  }
  if(m.sides.some(f=>!f.hp)) {
    // 沿用原有双倒时按速度定胜负的规则。
    const [a,b]=m.sides;
    m.winner=a.hp===b.hp?(speed(a)>=speed(b)?0:1):a.hp?0:1;
    record(m.winner,m.sides[m.winner].pet.name+' 获胜');
  } else m.turn++;
  return log;
}
