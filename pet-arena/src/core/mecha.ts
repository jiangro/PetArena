/** 机关城和机铠共用的静态目录。形态与模板一一对应，不生成新宠物或新配招。 */
import type { Save } from './types';
import { MAX_LEVEL } from './pet';
import { usable } from './pacts';
import { bookOf, changeChroma, colorsOf, type ChromaAction } from './chroma';

export const machines=[
  ['沧海龙骑','回潮壁','本回合获得 20% 生命护盾，反击吸收量的一半','接住重击并反击'],
  ['熔拳战猿','炉火重拳','本回合直接伤害 +30%，防御 −15%','趁蓄热命中攻击'],
  ['青藤灵驹','再生花阵','连续两次回合末恢复 10% 生命','两次都实际回复'],
  ['震岳雷铠','蓄雷鼓','本回合直接减伤 35%，受击后下回合攻击 +25%','受击后下回合命中'],
  ['霜镜九尾','镜面折射','抵挡一次负面状态并净化','挡下异常状态'],
  ['破空飞翎','矢量突进','本回合技能优先级 +1','由后手改为先手并命中'],
  ['日蚀天轮','昼夜反转','幽夜持续两回合，替换其他天气得到 10% 护盾','将烈日转为幽夜'],
  ['天书智铠','识破','攻击无视防御强化，保留招式命中率','命中强化的守卫'],
  ['吞星巨颚','噬甲','吞盾并回复盾量的 30%，至多回复 15% 生命','吞噬完整或剩余护盾'],
  ['瑞光圣甲','护生印','本回合免死，触发后回合末回复 15% 生命','接住致命一击'],
  ['虚空奇点','归零','清除天气和双方能力强化，保留护盾和异常','同时清除强化和天气']
] as const;
export const gates=[
  {name:'齿轮长廊',enemy:'巡轨兽',id:2,part:'齿轮组',hint:'每三回合重击，预留减伤或抢先击倒。'},
  {name:'炉心工坊',enemy:'熔炉守卫',id:0,part:'灵能炉心',hint:'偶数回合蓄热时承受额外伤害。'},
  {name:'天工铸台',enemy:'铸甲巨像',id:1,part:'合金甲片',hint:'奇数回合开盾，偶数回合散热。'}
] as const;
/** 关卡进度只由累计胜场决定，礼包材料独立记账。 */
export interface Workshop {
  wins:number;
  beasts:Partial<Record<number,{active:boolean;mastered:boolean}>>;
}
export type ArmorAction={mecha:'build'|'wear'|'original';target:number};
export function workshop(s:Save):Workshop { return s.workshop??{wins:0,beasts:{}}; }
/** 按种类合并闯关掉落与授权礼包。每个已解锁模板恰好消费三种零件各一件。 */
export function parts(s:Save){
  const w=workshop(s);
  const used=Object.keys(w.beasts).length;
  return gates.map((_,i)=>Math.floor((w.wins+2-i)/3)+(s.bag?.gifts?.parts?.[i]??0)-used);
}
/** 旧档无工坊记录。授权调低等级时保留已解锁记录，满级前不启用机铠。 */
export function validWorkshop(s:Save){
  const w=s.workshop;
  if(w===undefined)return true;
  return !!w&&Number.isSafeInteger(w.wins)&&w.wins>=0&&w.wins<=Number.MAX_SAFE_INTEGER-2&&
    !!w.beasts&&typeof w.beasts==='object'&&!Array.isArray(w.beasts)&&
    parts(s).every(n=>Number.isSafeInteger(n)&&n>=0)&&Object.entries(w.beasts).every(([key,r])=>{
      const id=Number(key);
      return String(id)===key&&Number.isInteger(id)&&id>=6&&id<=16&&
        (id<12||s.pacts?.signed.includes(id))&&!!r&&typeof r.active==='boolean'&&
        typeof r.mastered==='boolean'&&!(r.active&&s.chroma?.beasts[id]?.active);
    });
}
/** 切换和扣件在同一快照中完成，不能以同一指令给其他模板装配。 */
export function evolveSkin(s:Save,a:ArmorAction|ChromaAction){
  const id=a.target,w=workshop(s),old=w.beasts[id],book=bookOf(s);
  if(id!==s.pet.templateId||!usable(s,id))throw Error('请先切换到目标异兽');
  if('chroma' in a){
    const chroma=changeChroma(s,a);
    if(old?.active)return {chroma,workshop:{...w,beasts:{...w.beasts,[id]:{...old,active:false}}}};
    return {chroma,workshop:s.workshop};
  }
  if(s.pet.level!==MAX_LEVEL||!machines[id-6]||
    !(a.mecha==='build'?!old&&parts(s).every(n=>n>0):old&&(a.mecha==='wear'||a.mecha==='original')))
    throw Error('机铠等级、材料或解锁状态不符');
  const rare=book.beasts[id];
  const chroma=rare?.active?{...book,beasts:{...book.beasts,[id]:{...rare,active:false}}}:book;
  return {chroma,workshop:{...w,beasts:{...w.beasts,[id]:{active:a.mecha!=='original',mastered:old?.mastered??false}}}};
}

/** 新端额外交换 11 位当前形态，0 原色、1/2 异色、3/4 机铠，偶数非零表示精通特效。 */
export function skins(s:Save){
  const colors=colorsOf(s);
  return machines.map((_,i)=>{
    const item=s.workshop?.beasts[i+6];
    return s.pet.level===MAX_LEVEL&&item?.active?(item.mastered?'4':'3'):colors[i]??'0';
  }).join('');
}
/** 旧版六位色表也可用于展示，但不能用来协商战斗加成。 */
export function skinAt(code:unknown,id:number){
  return typeof code==='string'&&/^(?:[0-4]{6}[034]{5}|[012]{6})$/.test(code)?Number(code[id-6]??0):0;
}
/** 非满级档不可上报机械形态。六只异色须与兼容广播一致。 */
export function validSkins(code:unknown,colors:unknown,level:number):code is string{
  return typeof code==='string'&&/^[0-4]{6}[034]{5}$/.test(code)&&
    (level===MAX_LEVEL||!/[34]/.test(code))&&code.slice(0,6).replace(/[34]/g,'0')===colors;
}
/** 只从原始属性计算一次，避免切换外观、编队和重开对战时反复相乘。 */
export function boost<T extends {hp:number;atk:number;def:number;spd:number}>(base:T,skin:number):T{
  if(!skin)return base;
  const rate=skin>=3?110:105, result={...base};
  for(const k of ['hp','atk','def','spd'] as const)result[k]=Math.round(base[k]*rate/100);
  return result;
}
