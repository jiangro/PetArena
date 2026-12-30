/** 传说契约共用目录。信物从不可消耗的历史纪录推导，旧档无需重打。 */
import type { Save } from './types';
import { pets } from './catalog';

export const legends=[
  {id:14,item:'饕餮之牙',trial:'万物皆食',stars:2,scene:0,hint:'每三回合吞噬我方生命回复自身。'},
  {id:13,item:'白泽灵书',trial:'通晓万物',stars:3,scene:1,hint:'转为克制我方的属性，注意使用通用招式。'},
  {id:15,item:'麒麟圣角',trial:'瑞兽降临',stars:3,scene:2,hint:'每三回合获得护盾并恢复生命。'},
  {id:16,item:'混沌之核',trial:'无序空间',stars:4,scene:2,hint:'每三回合随机改变天气，对应系伤害提升。'},
  {id:12,item:'烛龙神魂',trial:'永夜降临',stars:5,scene:0,hint:'白昼蓄力，黑夜开盾，半血后攻击强化。'}
];
export const cooldown=30*60*1000;
/** 礼包签发的两种符分别记账。每只神兽只能消耗同类符一次，已用数量由名单推导。 */
export type SealKind='trial'|'royal';
export interface Seals {
  trial:number; royal:number; opened:number[]; direct:number[];
}
export const sealNames={trial:'神兽召唤符',royal:'至尊神兽召唤符'};

/** 缺少符记录的旧档视作零库存。返回副本以便在写入失败时安全回滚。 */
export function seals(p:PactBook):Seals{
  const v=p.seals;
  return v?{...v,opened:[...v.opened],direct:[...v.direct]}:{trial:0,royal:0,opened:[],direct:[]};
}

/** 只展示未消耗的数量，不能由界面指定余额。 */
export function remaining(v:Seals,kind:SealKind){
  return v[kind]-(kind==='trial'?v.opened:v.direct).length;
}

/** 召唤令用累计收入和消费记账。两项日奖励独立，避免回拨到已领日期。 */
export interface PactBook {
  seals?:Seals;
  /** 至尊神兽出战期间保留上一次普通契约的计时起点。旧档及未激活过普通契约时省略。 */
  regularAt?:number;
  signed:number[]; active:number|null; changed:number;
  earned:number; spent:number; realmDay:number; friendDay:number;
}

/** 旧存档只有历史进度，没有契约。读写分离避免失败时提前扣令。 */
export function pacts(s:Save):PactBook {
  const p=s.pacts;
  return p?{...p,signed:[...p.signed]}:
    {signed:[],active:null,changed:0,earned:0,spent:0,realmDay:0,friendDay:0};
}

/** 每个条件分别显示实际值和门槛，七件装备按通关记录判断，无需同时穿戴。 */
export function requirements(s:Save,id:number):[string,number,number][] {
  const best=s.expedition?.best??0, clears=s.expedition?.cleared??[];
  switch(id){
    case 14:return [['挑战塔最高层',best,30]];
    case 13:return [['昆仑神域 · 困难',clears[4]??0,2]];
    case 15:return [['收集秘境装备',clears.filter(Boolean).length,7],['亲密度',s.pet.intimacy,300]];
    case 16:return [['混沌深渊 · 噩梦',clears[6]??0,3],['挑战塔最高层',best,80]];
    case 12:return [['挑战塔最高层',best,100],['秘境通关档数',clears.reduce((a,b)=>a+b,0),21]];
    default:return [];
  }
}

/** 专属信物自动获得，签约失败和换宠不会消耗。 */
export function eligible(s:Save,id:number){
  const goals=requirements(s,id);
  return goals.length>0&&goals.every(([,n,target])=>n>=target);
}

/** 普通符只开启指定神兽的永久试炼资格，不能伪造信物、通关纪录或直接出战。 */
export function canTrial(s:Save,id:number){
  return eligible(s,id)||s.pacts?.seals?.opened.includes(id)===true;
}

/** 检查名单内每个编号、持有上限及至尊符和永久签约的一致性。 */
function validSeals(s:Save,p:PactBook){
  const v=p.seals;
  if(v===undefined)return true;
  if(!v||typeof v!=='object'||Array.isArray(v))return false;
  const max=(s.bag?.gifts?.ids?.length??0)*65535;
  for(const kind of ['trial','royal'] as const){
    const list=kind==='trial'?v.opened:v.direct;
    if(!Array.isArray(list)||list.length>5||new Set(list).size!==list.length||
      !list.every(id=>legends.some(l=>l.id===id))||!Number.isSafeInteger(v[kind])||
      v[kind]<list.length||v[kind]>max)return false;
  }
  return v.direct.every(id=>p.signed.includes(id));
}

/** 普通宠物随时可用，传说宠物必须占用本档唯一的激活位。 */
export function usable(s:Save,id:number){
  return Number.isInteger(id)&&id>=0&&(id<12||(s.pacts?.active===id&&s.pacts.signed.includes(id)));
}

/** 旧版已选的未签约神兽回到炽核，保留各模板配招、等级及其他养成数据。 */
export function normalizePacts(s:Save){
  if(!usable(s,s.pet.templateId)){
    s.pet={...s.pet,templateId:0,element:pets[0].kind};
  }
  s.pacts??=pacts(s);
}

/** 永久签约、激活位与消费记录必须相互一致。旧档仅在首次初始化前允许缺省。 */
export function validPacts(s:Save){
  const p=s.pacts;
  if(p===undefined)return true;
  if(!p||!Array.isArray(p.signed)||p.signed.length>5||new Set(p.signed).size!==p.signed.length||
    !validSeals(s,p)||!p.signed.every(id=>canTrial(s,id)||p.seals?.direct.includes(id)))return false;
  // 至尊切换只保留既有的普通冷却，不能使用未来时间或让普通神兽携带另一个计时器。
  if(p.regularAt!==undefined&&(!Number.isSafeInteger(p.regularAt)||p.regularAt<=0||
    p.regularAt>p.changed||p.active===null||!isRoyal(p,p.active)))return false;
  return [p.changed,p.earned,p.spent,p.realmDay,p.friendDay].every(n=>Number.isSafeInteger(n)&&n>=0)
    &&p.earned>=p.spent&&p.earned>=p.signed.length*3
    &&(p.active===null?p.changed===0&&p.spent===0:p.signed.includes(p.active)&&p.changed>0&&p.changed<=s.pet.lastSeen)
    &&usable(s,s.pet.templateId);
}

/** 胜利或至尊符都只签一次，赠三令，保留原激活位和冷却。 */
function bind(p:PactBook,id:number){
  if(p.signed.includes(id))throw Error('契约条件不符');
  p.signed.push(id);
  p.earned+=3;
}

/** 普通试炼只能由主进程在胜利后结算。 */
export function sign(s:Save,id:number){
  if(!canTrial(s,id))throw Error('契约条件不符');
  const p=pacts(s);
  bind(p,id);
  s.pacts=p;
}

/** 同一次原子写入扣符并记录目标。主动拒绝重复使用、已经能免费挑战或不存在的目标。 */
export function useSeal(s:Save,kind:SealKind,id:number):PactBook{
  const p=pacts(s),v=seals(p);
  if((kind!=='trial'&&kind!=='royal')||!legends.some(l=>l.id===id)||p.signed.includes(id))
    throw Error('请选择尚未签约的神兽');
  if(kind==='trial'&&canTrial(s,id))throw Error('该神兽已可免费试炼');
  if(remaining(v,kind)<1)throw Error('召唤符不足');
  if(kind==='trial')v.opened.push(id);
  else{
    v.direct.push(id);
    bind(p,id);
  }
  p.seals=v;
  return p;
}

/** 按本机自然日记账，另一个来源的领取日期不受影响。 */
export function dayKey(now:number){
  const d=new Date(now);
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
}

/** 普通秘境只在取胜时调用，好友局只在正常击倒时调用，胜负双方均可领取。 */
export function daily(p:PactBook,key:'realmDay'|'friendDay',now:number){
  const day=dayKey(now);
  if(p[key]>=day)return false;
  p[key]=day;
  p.earned++;
  return true;
}

/** 只认永久签约名单与至尊符使用记录的交集，不按当前持有数量或试炼资格判断。 */
export function isRoyal(p:PactBook,id:number){
  return p.signed.includes(id)&&p.seals?.direct.includes(id)===true;
}

/** 2.9.1 已激活的至尊神兽没有普通计时记录，其旧激活时间不产生等待。 */
function lastRegular(p:PactBook){
  return p.active!==null&&isRoyal(p,p.active)?p.regularAt??0:p.changed;
}

/** 契约页和主进程共用同一个目标判定。至尊切入不消耗，也不延长或清除普通冷却。 */
export function switchPolicy(p:PactBook,id:number,at:number){
  const royal=isRoyal(p,id);
  const cost=p.active!==null&&p.active!==id&&!royal;
  const from=lastRegular(p);
  const wait=cost&&from>0?Math.max(0,from+cooldown-at):0;
  return {royal,cost,wait};
}

/** 切换仍只占用一个激活位。每次换入普通契约神兽时重新计时。 */
export function summon(s:Save,id:number,at:number):PactBook{
  const p=pacts(s);
  if(!p.signed.includes(id))throw Error('尚未签订契约');
  if(p.active===id)throw Error('神兽已激活');
  const {royal,cost,wait}=switchPolicy(p,id,at);
  if(cost){
    if(wait)throw Error('召唤冷却中');
    if(p.earned<=p.spent)throw Error('山海召唤令不足');
    p.spent++;
  }
  const from=lastRegular(p);
  if(royal&&from>0)p.regularAt=from;
  else delete p.regularAt;
  p.active=id;
  p.changed=at;
  return p;
}
