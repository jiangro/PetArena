/** 分类背包共用规则。食物从原库存读取，装备品质和称号由已有记录推导。 */
import type { BattlePet, Match } from './battle';
import type { Save } from './types';
import { chromas } from './chroma';

/** 只保存实际发生的消耗、穿戴和战绩。issued 是已发宝箱总数，开箱后不会减少。 */
export interface Bag {
  /** 礼包余额与闯关产出分开。parts 只累计已验签的齿轮组、灵能炉心、合金甲片，消耗量由工坊推导。 */
  gifts?:{ids:string[];chest:number;crystal:number;scales?:number;parts?:[number,number,number]};
  stock:{chest:number;crystal:number};
  issued:number;
  worn:string[];
  title:string|null;
  wins:number;
  losses:number;
  upset:boolean;
  clutch:boolean;
}

/** 每处秘境对应一件唯一装备，顺序与秘境编号一致。 */
export const gear = [
  {id:'jade',name:'九尾灵玉',slot:'饰品',stat:'spd'},
  {id:'ember',name:'不灭火种',slot:'灵器',stat:'hp'},
  {id:'drum',name:'夔牛战鼓',slot:'灵器',stat:'atk'},
  {id:'plate',name:'朱厌战甲',slot:'护甲',stat:'def'},
  {id:'antler',name:'白泽灵佩',slot:'饰品',stat:'hp'},
  {id:'scale',name:'应龙逆鳞',slot:'护甲',stat:'hp'},
  {id:'eclipse',name:'烛龙日冕',slot:'灵器',stat:'spd'}
] as const;
export const statNames={hp:'生命',atk:'攻击',def:'防御',spd:'速度'};
export const grades=['未获得','普通','史诗','神话'];
export const power=[0,4,7,10];
export const recipes={rice:1,candy:3};

/** 老档首次读到背包时补发一只初始箱和每档首通箱。只在返回的副本上补齐差额。 */
export function bagOf(save:Save):Bag {
  const issued=1+(save.expedition?.cleared.reduce((a,b)=>a+b,0)??0);
  const old=save.bag;
  if (!old) return {stock:{chest:issued,crystal:0},issued,worn:[],title:null,wins:0,losses:0,upset:false,clutch:false};
  return {...old,issued,stock:{...old.stock,chest:old.stock.chest+issued-old.issued},worn:[...old.worn]};
}

/** 称号只凭可验证的累计记录解锁，不因调级、换形象或重开塔而丢失。 */
export function achievements(s:Save) {
  const bag=bagOf(s), clears=s.expedition?.cleared??[], floor=s.expedition?.best??0;
  return [
    {id:'bond',name:'初遇山海',goal:'拥有一只桌宠',done:true},
    {id:'buddy',name:'朝夕相伴',goal:'亲密度达到 100',done:s.pet.intimacy>=100},
    {id:'dream',name:'静修入定',goal:'挂机累计获得 720 点经验',done:(s.idle?.earned??0)>=720},
    {id:'first',name:'初露锋芒',goal:'好友对战首次正常获胜',done:bag.wins>0},
    {id:'upset',name:'以弱胜强',goal:'好友对战击倒高等级对手',done:bag.upset},
    {id:'clutch',name:'绝地反击',goal:'好友对战获胜时生命不超过 10%',done:bag.clutch},
    {id:'explore',name:'秘境行者',goal:'首通任一秘境',done:clears.some(v=>v>0)},
    {id:'legend',name:'山海至尊',goal:'通关所有 21 档秘境',done:clears.length===7&&clears.every(v=>v===3)},
    {id:'summit',name:'百层之巅',goal:'登顶挑战塔第 100 层',done:floor===100},
    // 永久契约与当前出战的神兽无关。
    {id:'sovereign',name:'山海之主',goal:'与五只传说神兽全部签订契约',done:s.pacts?.signed.length===5},
    // 集齐看永久解锁，切回原色或未进行试炼都不影响称号。
    {id:'spectrum',name:'六相归一',goal:'六只山海异兽全部完成异色进化',done:chromas.every(c=>!!s.chroma?.beasts[c.id])},
    // 收藏只看解锁数，切回原色不取消称号。
    {id:'smith',name:'山海铸甲师',goal:'集齐十一套山海机铠',done:Object.keys(s.workshop?.beasts??{}).length===11}
  ];
}

/** 背包按同种道具合并显示。首次开启旧档时无需迁移或补发礼包。 */
export function balances(b:Bag) {
  return {chest:b.stock.chest+(b.gifts?.chest??0),crystal:b.stock.crystal+(b.gifts?.crystal??0)};
}

/** 逐项校验可兑换余额、唯一槽位和已解锁称号，拒绝越权穿戴与负数库存。 */
export function validBag(s:Save):boolean {
  const b=s.bag;
  if (b===undefined) return true;
  const natural=(n:number)=>Number.isSafeInteger(n)&&n>=0;
  if (!b || !b.stock || !Array.isArray(b.worn) || b.worn.length>3 ||
      ![b.stock.chest,b.stock.crystal,b.issued,b.wins,b.losses].every(natural) ||
      typeof b.upset!=='boolean' || typeof b.clutch!=='boolean' ||
      (!b.wins&&(b.upset||b.clutch)) || b.issued<1 || b.issued>bagOf(s).issued ||
      b.stock.crystal>(b.issued-b.stock.chest)*3 || Object.keys(b.stock).sort().join()!=='chest,crystal') return false;
  // 每个签名码最多包含 65535 份单品，开箱获得的灵晶也计入礼包余额上限。
  const gift=b.gifts;
  if (gift!==undefined && (!gift || !Array.isArray(gift.ids) || !gift.ids.length ||
      gift.ids.some(id=>typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id)) ||
      new Set(gift.ids).size!==gift.ids.length || ![gift.chest,gift.crystal].every(natural) ||
      (gift.scales!==undefined && (!natural(gift.scales)||gift.scales>gift.ids.length*65535)) ||
      (gift.parts!==undefined && (!Array.isArray(gift.parts)||gift.parts.length!==3||
        ![...gift.parts].every(n=>natural(n)&&n<=gift.ids.length*65535))) ||
      gift.chest>gift.ids.length*65535 || gift.crystal+gift.chest*3>gift.ids.length*65535*4)) return false;
  const slots=new Set<string>();
  for (const id of b.worn) {
    const i=gear.findIndex(g=>g.id===id);
    if (!s.expedition?.cleared[i] || slots.has(gear[i].slot)) return false;
    slots.add(gear[i].slot);
  }
  return b.title===null||achievements(s).some(a=>a.id===b.title&&a.done);
}

/** 单次操作只允许一个目录键。材料按固定配方兑换，不接受外部指定的数量。 */
export function useItem(s:Save,key:string):Save {
  const bag=bagOf(s), inventory={...s.inventory};
  const stock=bag.stock;
  const i=gear.findIndex(g=>g.id===key);
  // 优先消耗礼包余额，开箱收益归原渠道，兑换时允许两种来源合并支付。
  const gifts=bag.gifts;
  if (key==='chest' && balances(bag).chest>0) {
    if (gifts && gifts.chest) bag.gifts={...gifts,chest:gifts.chest-1,crystal:gifts.crystal+3};
    else { stock.chest--; stock.crystal+=3; }
  } else if ((key==='rice'||key==='candy') && balances(bag).crystal>=recipes[key]) {
    const fromGift=Math.min(recipes[key],gifts?.crystal??0);
    if (gifts) bag.gifts={...gifts,crystal:gifts.crystal-fromGift};
    stock.crystal-=recipes[key]-fromGift; inventory[key]++;
  } else if (i>=0 && s.expedition?.cleared[i]) {
    const wearing=bag.worn.includes(key);
    bag.worn=bag.worn.filter(id=>gear.find(g=>g.id===id)!.slot!==gear[i].slot);
    if (!wearing) bag.worn.push(key);
  } else if (achievements(s).some(a=>a.id===key&&a.done)) {
    bag.title=bag.title===key?null:key;
  } else throw Error('物品未解锁或数量不足');
  return {...s,inventory,bag};
}

/** 仅秘境与塔的开场快照调用，先合并同属性装备，再按百分比四舍五入。 */
export function equippedHero(s:Save,hero:BattlePet):BattlePet {
  const add={hp:0,atk:0,def:0,spd:0}, result={...hero};
  gear.forEach((g,i)=>{
    if (s.bag?.worn.includes(g.id)) add[g.stat]+=power[s.expedition!.cleared[i]];
  });
  for (const k of Object.keys(add) as (keyof typeof add)[]) result[k]=Math.round(hero[k]*(100+add[k])/100);
  return result;
}

/** 胜负与特殊成就均由主进程的最终战斗快照核定，认输和异常结束不会走这条路径。 */
export function feats(m:Match,side:0|1) {
  const a=m.sides[side], b=m.sides[1-side];
  return {upset:m.winner===side&&a.pet.level<b.pet.level,clutch:m.winner===side&&a.hp>0&&a.hp*10<=a.pet.hp};
}

/** 结算成功后只累计一次，兼容没有特殊成就标记的旧测试记录。 */
export function recordResult(s:Save,r:{win:boolean;upset?:boolean;clutch?:boolean}):Bag {
  const bag=bagOf(s);
  if (r.win) {
    bag.wins++;
    bag.upset ||= r.upset===true;
    bag.clutch ||= r.clutch===true;
  } else bag.losses++;
  return bag;
}

/** 广播只带公开战绩摘要，不传库存、配方、装备或未解锁成就。 */
export function honors(s:Save) {
  const b=bagOf(s), titles=achievements(s).filter(a=>a.done);
  return {wins:b.wins,losses:b.losses,tower:s.expedition?.best??0,bond:s.pet.intimacy,
    collection:titles.length+(s.expedition?.cleared.filter(v=>v>0).length??0),
    title:titles.find(t=>t.id===b.title)?.name??''};
}
export type Honors=ReturnType<typeof honors>;

/** 对端数据只用于展示，未知版本或异常名次字段整组忽略。 */
export function readHonors(raw:unknown):Honors|undefined {
  if (!raw || typeof raw!=='object') return;
  const {wins,losses,tower,bond,collection,title}=raw as Honors;
  if (![wins,losses,tower,bond,collection].every(n=>Number.isSafeInteger(n)&&n>=0) ||
      tower>100 || collection>19 || typeof title!=='string' || !/^[\u4e00-\u9fff]{0,8}$/.test(title)) return;
  return {wins,losses,tower,bond,collection,title};
}
