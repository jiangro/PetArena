/** 礼包的食物槽位与授权工具一致。食物列表换序时也不能改变已发出的礼包。 */
import { pacts, seals } from './pacts';
import { bagOf } from './bag';
import { stopIdle } from './idle';
import { expToNext, gainExp, MAX_LEVEL, settleSatiety } from './pet';
import type { Save } from './types';

export const giftFoods=['apple','jerky','milk','nut','spicy','candy','rice','fish','peach','mushroom','bao','honey'] as const;

/** 奖励从经验至召唤符沿用原顺序，PA5 末尾按机关城顺序追加三种机铠零件。 */
export interface GiftResult {
  rewards:number[];
  exp:number;
  save?:Save;
}

/** 传入经过主进程验签的唯一编号及奖励。预览不保留领取资格，确认时再次校验。 */
export function grantGift(s:Save,id:string,rewards:number[],claim:boolean,now:number):GiftResult {
  const bag=bagOf(s);
  const prev=bag.gifts??{ids:[],chest:0,crystal:0};
  if (prev.ids.includes(id)) throw Error('GIFT_USED');
  if ((rewards.length!==15 && !(rewards.length===16 && rewards[15]>0) && !(rewards.length===17 && rewards[16]>0) &&
      !(rewards.length===19 && (rewards[17]>0||rewards[18]>0)) &&
      !(rewards.length===22 && rewards.slice(19).some(v=>v>0))) || !rewards.some(Boolean) ||
      rewards.some((v,i)=>!Number.isInteger(v)||v<0||v>(i?65535:4294967295))) throw Error('GIFT_INVALID');
  // 按当前实际升级曲线截断，含调级后保留的经验。纯物品礼包不触发升级。
  let room=-s.pet.exp;
  for (let lv=s.pet.level;lv<MAX_LEVEL;lv++) room+=expToNext(lv);
  const exp=Math.min(rewards[0],Math.max(0,room));
  if (!claim) return {rewards,exp};
  if (!exp&&!rewards.slice(1).some(Boolean)) throw Error('GIFT_FULL');
  const inventory={...s.inventory};
  giftFoods.forEach((key,index)=>{
    inventory[key]+=rewards[index+3];
    if (!Number.isSafeInteger(inventory[key])) throw Error('GIFT_LIMIT');
  });
  // 逆鳞单记累计领取量。普通礼包必须保留已有记录，不能影响百层首登补发资格。
  bag.gifts={...prev,ids:[...prev.ids,id],chest:prev.chest+rewards[1],crystal:prev.crystal+rewards[2]};
  if(rewards[15]){
    const scales=(prev.scales??0)+rewards[15];
    if(!Number.isSafeInteger(scales+(s.chroma?.earned??Number(s.expedition?.best===100))))throw Error('GIFT_LIMIT');
    bag.gifts.scales=scales;
  }
  // 保留累计量，预览与写入失败时均不修改旧账。玩家仍需满级、满足契约条件并自行装配。
  if(rewards.length===22){
    const [gear,core,plate]=prev.parts??[0,0,0];
    const total:[number,number,number]=[gear+rewards[19],core+rewards[20],plate+rewards[21]];
    if(!total.every(Number.isSafeInteger))throw Error('GIFT_LIMIT');
    bag.gifts.parts=total;
  }
  // 礼包独立写档，同步结算自然消耗并保留剩余时间，预览不改进度。
  const current=settleSatiety(s.pet,now);
  const pet=exp?gainExp(current,exp).pet:{...current};
  pet.lastSeen=now;
  const idle=s.pet.level<MAX_LEVEL&&pet.level===MAX_LEVEL?stopIdle(s.idle!):s.idle;
  // 仅构建新快照，写入失败时原存档、背包及已领列表仍然可用。
  // 召唤令只增加余额，不授予信物、契约或冷却豁免。
  const book=pacts(s);
  book.earned+=rewards[16]??0;
  // 只累计已验签礼包的发放数量。领码不会自动消耗或替玩家选定神兽。
  if(rewards[17]||rewards[18]){
    const v=seals(book);
    v.trial+=rewards[17];
    v.royal+=rewards[18];
    if(!Number.isSafeInteger(v.trial)||!Number.isSafeInteger(v.royal))throw Error('GIFT_LIMIT');
    book.seals=v;
  }
  if(!Number.isSafeInteger(book.earned))throw Error('GIFT_LIMIT');
  return {rewards,exp,save:{...s,pet,inventory,bag,idle,pacts:book}};
}
