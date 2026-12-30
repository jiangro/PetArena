/** 背包礼包页只展示主进程已验签的奖励，原码和错误均不插入 HTML。 */
import { giftFoods, type GiftResult } from '../core/gift';
import { FOODS } from '../core/foods';
import { gates } from '../core/mecha';

const items=[
  {name:'经验',image:'items/dream.webp'},
  {name:'山海灵宝箱',image:'items/chest.webp'},
  {name:'灵晶',image:'items/crystal.webp'},
  ...giftFoods.map(id=>({name:FOODS.find(food=>food.id===id)!.name,image:'foods/'+id+'.webp'})),
  // 新材料始终排在旧食物之后，旧码没有该槽位时不显示。
  {name:'烛龙逆鳞',image:'items/reverseScale.webp'},
  {name:'山海召唤令',image:'items/pact.svg'},
  {name:'神兽召唤符',image:'items/seal-trial.svg'},
  {name:'至尊神兽召唤符',image:'items/seal-royal.svg'},
  // 与工坊、背包使用相同的零件名称及图标，避免预览与入账顺序不一致。
  ...gates.map((g,i)=>({name:g.part,image:'items/part'+i+'.svg'}))
];

/** 不把文件路径、签名细节和原始异常暴露到玩家提示中。 */
function failure(error:unknown):string {
  const e=String(error);
  if(e.includes('GIFT_USED'))return '这份存档已经领取过该礼包。';
  if(e.includes('GIFT_INVALID'))return '兑换码无效，请复制完整的 PA1、PA2、PA3、PA4 或 PA5 兑换码。';
  if(e.includes('GIFT_BUSY'))return '请等当前操作或对战结束后再试。';
  if(e.includes('GIFT_FULL'))return '已满级，纯经验码未消耗。';
  if(e.includes('GIFT_LIMIT'))return '物品数量超过库存上限，尚未领取。';
  if(e.includes('系统时间异常'))return '请校准系统时间后重启游戏。';
  if(e.includes('外部修改'))return '存档已被替换，请退出检查。';
  if(e.includes('ENOSPC'))return '磁盘空间不足，请清理后重试。';
  return '未确认领取结果，请检查存档并重新查询兑换码。';
}

/** 输入、预览、确认领取分步完成。更改任意字符都会撤销上一次预览。 */
export class GiftPanel {
  readonly el=document.createElement('section');

  constructor(claim:(code:string)=>Promise<GiftResult>){
    this.el.className='gift-panel';
    this.el.innerHTML=`<div class="gift-banner">
      <img src="items/chest.webp" alt=""><div><h3>山海赠礼</h3>
      <p>粘贴兑换码，预览全部奖励后再领取。</p></div></div>
      <label for="giftCode">礼包兑换码</label>
      <textarea id="giftCode" rows="2" maxlength="2048" spellcheck="false" autocomplete="off" placeholder="在此粘贴 PA1、PA2、PA3、PA4 或 PA5 开头的完整兑换码"></textarea>
      <div class="gift-actions"><button class="btn primary" id="giftSubmit" disabled>预览奖励</button>
      <button class="btn" id="giftReset">清空</button><span role="status" id="giftNotice"></span></div>
      <div id="giftRewards"></div>`;
    const field=this.el.querySelector('textarea')!;
    const button=this.el.querySelector<HTMLButtonElement>('#giftSubmit')!;
    const reset=this.el.querySelector<HTMLButtonElement>('#giftReset')!;
    const notice=this.el.querySelector<HTMLElement>('#giftNotice')!;
    const list=this.el.querySelector<HTMLElement>('#giftRewards')!;
    let preview=false;
    // 领取成功后清空输入并保留本次回执，输入新码后才清掉回执。
    field.oninput=()=>{
      preview=false;
      button.disabled=!field.value.trim();
      button.textContent='预览奖励';
      list.replaceChildren();
      notice.textContent='';
      notice.className='';
    };
    reset.onclick=()=>{
      field.value='';
      field.dispatchEvent(new Event('input'));
      field.focus();
    };
    button.onclick=async()=>{
      const code=field.value.trim();
      if(!code||button.disabled)return;
      field.readOnly=reset.disabled=button.disabled=true;
      notice.textContent=preview?'正在保存…':'正在验证…';
      notice.className='';
      try {
        const result=await (preview?claim(code):window.petAPI.gift(code,false));
        const done=!!result.save;
        const {rewards,exp}=result;
        const skip=!!rewards[0]&&!exp;
        const empty=skip&&!rewards.slice(1).some(Boolean);
        list.innerHTML=items.map(({name,image},i)=>rewards[i]?
          `<div class="gift-item"><img src="${image}" alt=""><span>${name}</span><b>${i?'×'+rewards[i]:skip?'跳过':'+'+exp}</b></div>`:'').join('');
        const limit=skip?'已满级，跳过经验。':exp<rewards[0]?'经验按满级上限计算。':'';
        notice.textContent=empty?'已满级，纯经验码未消耗。':
          (done?'已领取 · Lv.'+result.save!.pet.level+'  ':'可领取  ')+limit;
        preview=!done&&!empty;
        if(done) field.value='';
        button.textContent=preview?'确认领取':'预览奖励';
        button.disabled=!preview;
      } catch(error) {
        notice.className='failed';
        notice.textContent=failure(error);
        list.replaceChildren();
        preview=false;
        button.textContent='重新验证';
        button.disabled=false;
      } finally {
        field.readOnly=reset.disabled=false;
      }
    };
  }
}
