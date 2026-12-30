/** 背包从同一份加密存档构建目录。分类、搜索和排序只改变视图。 */
import { achievements, bagOf, balances, gear, grades, honors, power, recipes, statNames } from '../core/bag';
import { GiftPanel } from './gift';
import type { GiftResult } from '../core/gift';
import { FOODS, DROP_WEIGHTS, type Food } from '../core/foods';
import { realms } from '../core/expedition';
import { MAX_LEVEL } from '../core/pet';
import { canTrial, eligible, legends, pacts, remaining, seals, sealNames, type SealKind } from '../core/pacts';
import { stageAvatar } from '../core/forms';
import { gates, parts } from '../core/mecha';
import { scales } from '../core/chroma';
import type { Peer, Save } from '../core/types';

const groups=['全部','食物','装备','材料','宝箱','称号'] as const;
type Group=typeof groups[number];
const sections=['wins','tower','collection','bond'] as const;
const metrics={wins:'好友胜场',tower:'挑战塔',collection:'收藏',bond:'亲密度'};
/** 列表项的操作只携带目录键，掉落与兑换数量不从 DOM 读取。 */
interface Item {
  id:string; name:string; group:Group; image:string; count:number; quality:string;
  detail:string; source:string; wearing?:boolean; commands:[string,string,boolean][];
}
const art=(id:string)=>'items/'+id+'.webp';

/** 食物详情同时供快捷喂食与分类背包使用。 */
export function tendencyText(food: Food): string {
  const keys = Object.keys(food.tendency) as (keyof typeof food.tendency)[];
  if (keys.length === 4 && keys.every(k => food.tendency[k] === 1)) return '全属性倾向 +1';
  return keys.map(k => statNames[k] + (food.tendency[k]! > 0 ? ' +' : ' ') + food.tendency[k]).join(' · ');
}

/** 统一映射消耗品、唯一装备与永久称号。未解锁项可以预览获取方式。 */
export function catalogue(s:Save):Item[] {
  const b=bagOf(s),{chest,crystal}=balances(b);
  const items:Item[]=[
    {id:'chest',name:'山海灵宝箱',group:'宝箱',image:art('chest'),count:chest,quality:'秘境宝物',
      detail:'开启后获得灵晶 ×3，可在材料页兑换食物。',source:'初始赠送、秘境首通或兑换码。',
      commands:[['chest','开启一箱',chest>0]]},
    {id:'crystal',name:'灵晶',group:'材料',image:art('crystal'),count:crystal,quality:'兑换材料',
      detail:'凝结山海灵气的晶石。兑换的食物直接放入背包。',source:'开启山海灵宝箱或使用兑换码。',
      commands:[['rice','海苔饭团 · 1 灵晶',crystal>=recipes.rice],['candy','星光糖 · 3 灵晶',crystal>=recipes.candy]]}
  ];
  // 召唤令按余额展示，信物由永久成就推导，不能当作消耗品出售。
  const book=pacts(s);
  // 用符前必须在契约页选定目标，背包按钮只负责导航。
  for(const kind of ['trial','royal'] as const){
    const count=remaining(seals(book),kind);
    const valid=legends.some(l=>!book.signed.includes(l.id)&&(kind==='royal'||!canTrial(s,l.id)));
    items.push({id:'seal-'+kind,name:sealNames[kind],group:'材料',image:'items/seal-'+kind+'.svg',count,
      quality:kind==='trial'?'试炼凭证':'至尊契约',
      detail:kind==='trial'?'自选一只神兽跳过前置条件，开放永久试炼资格。失败可重试。':'自选一只未签约神兽，跳过条件与试炼直接永久签约。签约后随时免费切入，无需冷却。',
      source:'使用授权修改器发放的 PA4 或 PA5 兑换码领取。',
      commands:[[kind,valid?'选择神兽':'暂无可用目标',count>0&&valid]]});
  }
  items.push({id:'pactToken',name:'山海召唤令',group:'材料',image:'items/pact.svg',count:book.earned-book.spent,
    quality:'契约材料',detail:'换入普通契约神兽消耗 1 枚。首次激活和切入至尊符签约的神兽免费。',source:'神兽签约、每日秘境首胜、好友完赛、百层登顶或兑换码。',
    commands:[['openPacts','查看契约',true]]});
  for(const l of legends)items.push({id:'proof'+l.id,name:l.item,group:'材料',image:stageAvatar(l.id,'lv50'),
    count:Number(eligible(s,l.id)),quality:'永久信物',detail:'开启「'+l.trial+'」契约试炼，失败不消耗。',
    source:'满足山海契约中的对应条件自动获得。',commands:[['openPacts','查看契约',true]]});
  // 工坊和背包共用合并后的零件余额，领取渠道不改变装配要求。
  const stock=parts(s);
  gates.forEach((g,i)=>items.push({id:'part'+i,name:g.part,group:'材料',image:'items/part'+i+'.svg',count:stock[i],
    quality:'机铠零件',detail:'满级山海异兽装配时消耗三种零件各一件。',source:'机关城 · '+g.name+' 胜利必得，或领取 PA5 礼包。',
    commands:[['openArmor','前往机械进化',true]]}));
  // 逆鳞独立于应龙护甲与礼包材料。背包只跳转，最终确认在形象页进行。
  items.push({id:'reverseScale',name:'烛龙逆鳞',group:'材料',image:art('reverseScale'),count:scales(s),quality:'进化材料',
    detail:'每枚仅为当前一只山海异兽永久解锁异色。切换原色不消耗。',source:'每轮击败挑战塔第 100 层烛龙获得 1 枚，或领取授权礼包。',
    commands:[['openChroma','前往异色图鉴',true]]});
  for (const f of FOODS) {
    const count=s.inventory![f.id], full=s.pet.satiety>=80;
    const origin=realms.find(r=>r.food===f.id);
    items.push({id:f.id,name:f.name,group:'食物',image:'foods/'+f.id+'.webp',count,quality:f.id==='candy'?'稀有食物':'养成食物',
      detail:(s.pet.level===MAX_LEVEL?'已满级':'经验 +'+f.exp)+' · 饱食 +15<br>'+tendencyText(f)+'<br>当前饱食 '+Math.round(s.pet.satiety)+' / 100',
      source:'好友胜利掉落 '+DROP_WEIGHTS[f.id]+'%'+(origin?' · '+origin.title+'首通':'')+(f.id in recipes?' · 灵晶兑换':'')+' · 兑换码',
      commands:[['feed',full?'已吃饱，低于 80 可喂食':'喂食一份',count>0&&!full]]});
  }
  gear.forEach((g,i)=>{
    const tier=s.expedition?.cleared[i]??0, wearing=b.worn.includes(g.id);
    const previous=gear.find(x=>x.slot===g.slot&&b.worn.includes(x.id));
    items.push({id:g.id,name:g.name,group:'装备',image:art(g.id),count:Number(tier>0),wearing,
      quality:grades[tier]+' · '+g.slot,
      detail:'闯关'+statNames[g.stat]+' +'+power[tier||1]+'%<br>仅在秘境与挑战塔生效。'+
        (previous&&!wearing?'<br>穿戴将替换'+previous.name:''),
      source:realms[i].title+'首通获得，困难与噩梦首通可提升品质。',
      commands:[[g.id,wearing?'卸下装备':previous?'替换装备':'穿戴装备',tier>0]]});
  });
  for (const a of achievements(s)) {
    const wearing=b.title===a.id;
    items.push({id:a.id,name:a.name,group:'称号',image:a.id==='smith'?'items/part0.svg':a.id==='sovereign'?'items/pact.svg':art(a.id),count:Number(a.done),wearing,
      quality:a.done?'已达成':'未解锁',detail:'佩戴后在桌宠、好友列表和战斗中展示。',source:a.goal,
      commands:[[a.id,wearing?'摘下称号':'佩戴称号',a.done]]});
  }
  return items;
}

/** 面板保留用户上次查看的分组和选中项。收到广播只更新可见榜单。 */
export class Backpack {
  private el=document.getElementById('tab-bag')!;
  private group:Group='全部';
  private selected='';
  private query='';
  private order='default';
  private showAll=false;
  private board=false;
  // 保留输入和预览节点，挂机刷新背包时不会清空尚未领取的码。
  private gift?:GiftPanel;
  private metric:typeof sections[number]='wins';
  private busy=false;
  /** 通过回调复用已有的喂食、存档和局域网发现流程。 */
  constructor(private read:()=>Save,private use:(key:string,feed:boolean)=>Promise<boolean>,
    private peers:()=>Peer[],private toast:(text:string)=>void,
    private claim:(code:string)=>Promise<GiftResult>,private openChroma:(armor?:boolean)=>void,private openPacts:(kind?:SealKind)=>void) {}

  /** 页面变化只刷新背包本身，避免键入搜索词时丢失输入焦点。 */
  render():void {
    const s=this.read(), bag=bagOf(s);
    this.el.innerHTML=`<div class="bag-head"><button data-page="items" aria-pressed="${!this.board&&!this.gift}">我的背包</button>
      <button data-page="gift" aria-pressed="${!!this.gift}">兑换码</button>
      <button data-page="board" aria-pressed="${this.board}">荣誉榜</button>
      ${this.gift?'<span>永久有效 · 每份存档限领一次</span>':this.board?'<span>当前局域网 · 在线玩家</span>':`<label><input id="bagAll" type="checkbox" ${this.showAll?'checked':''}> 含未获得</label>
      <input id="bagSearch" type="search" placeholder="搜索物品" maxlength="20" aria-label="搜索物品">
      <select id="bagOrder" aria-label="整理背包"><option value="default">默认排序</option><option value="qty">数量优先</option><option value="name">按名称</option></select>`}</div>
      <div id="bagGroups"></div><div id="bagBody"></div>`;
    this.el.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b=>b.onclick=()=>{
      this.gift=b.dataset.page==='gift'?this.gift??new GiftPanel(this.claim):undefined;
      this.board=b.dataset.page==='board';this.render();
    });
    if(this.gift){
      this.el.querySelector('#bagGroups')!.remove();
      this.el.querySelector('#bagBody')!.append(this.gift.el);
      return;
    }
    if (this.board) return this.renderBoard();
    const field=this.el.querySelector<HTMLInputElement>('#bagSearch')!;
    field.value=this.query;
    field.oninput=()=>{this.query=field.value;this.list();};
    const order=this.el.querySelector<HTMLSelectElement>('#bagOrder')!;
    order.value=this.order;
    order.onchange=()=>{this.order=order.value;this.list();};
    this.el.querySelector<HTMLInputElement>('#bagAll')!.onchange=()=>{
      this.showAll=!this.showAll;this.list();
    };
    this.el.querySelector('#bagBody')!.innerHTML=`<div class="bag-split"><div id="bagGrid"></div><div id="bagDetail"></div></div>
      <div class="outfit"><b>当前穿戴</b>${['灵器','护甲','饰品','称号'].map(slot=>{
        const g=gear.find(x=>x.slot===slot&&bag.worn.includes(x.id));
        const name=slot==='称号'?honors(s).title:g?.name;
        return `<button data-jump="${slot==='称号'?'称号':'装备'}" data-id="${g?.id??(slot==='称号'?bag.title??'':'')}"><small>${slot}</small>${name||'未穿戴'}</button>`;
      }).join('')}</div>`;
    this.el.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(b=>b.onclick=()=>{
      this.group=b.dataset.jump as Group;this.selected=b.dataset.id!;this.query='';this.render();
    });
    this.list();
  }

  /** 自动堆叠同类数量。分类计数按实际拥有的种类，未持有的目录项单独预览。 */
  private list():void {
    const items=catalogue(this.read());
    const tabs=this.el.querySelector('#bagGroups')!;
    tabs.innerHTML=groups.map(g=>{
      const n=items.filter(x=>x.count>0&&(g==='全部'||g===x.group)).length;
      return `<button aria-pressed="${g===this.group}">${g} <small>${n}</small></button>`;
    }).join('');
    tabs.querySelectorAll('button').forEach((b,i)=>{
      b.onclick=()=>{this.group=groups[i];this.selected='';this.query='';this.render();};
    });
    const found=items.filter(x=>(this.group==='全部'||x.group===this.group)&&
      (this.showAll||x.count>0)&&x.name.includes(this.query.trim()));
    if(this.order==='qty') found.sort((a,b)=>b.count-a.count);
    if(this.order==='name') found.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
    const grid=this.el.querySelector<HTMLElement>('#bagGrid')!;
    const current=found.find(x=>x.id===this.selected)??found[0];
    this.selected=current?.id??'';
    grid.innerHTML=found.map(x=>`<button class="bag-cell ${!x.count?'locked':''}" data-item="${x.id}" aria-pressed="${x===current}">
      <img src="${x.image}" alt=""><span>${x.name}</span><small>${!x.count?'未获得':x.wearing?'穿戴中':x.group==='称号'?'达成':x.group==='装备'?x.quality.split(' ')[0]:'×'+x.count}</small></button>`).join('')||
      `<div class="bag-empty"><b>${this.query?'没有匹配的物品':'暂未获得这类物品'}</b><button class="btn" id="previewItems">查看获取方式</button></div>`;
    grid.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(b=>b.onclick=()=>{
      this.selected=b.dataset.item!;
      grid.querySelectorAll('[data-item]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      this.detail(found.find(x=>x.id===this.selected)!);
    });
    const preview=grid.querySelector<HTMLButtonElement>('#previewItems');
    if(preview) preview.onclick=()=>{this.query='';this.showAll=true;this.render();};
    this.detail(current);
    grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }

  /** 仅选中一件物品时允许使用，主进程仍会校验持有数量和解锁条件。 */
  private detail(item?:Item) {
    const el=this.el.querySelector<HTMLElement>('#bagDetail')!;
    if (!item) {el.innerHTML='<p>选择物品查看详情</p>';return;}
    el.innerHTML=`<div class="bag-art"><img src="${item.image}" alt=""></div>
      <h3>${item.name} <small>×${item.count}</small></h3><span class="tag">${item.quality}</span>
      <p>${item.detail}</p><small>获取方式</small><p class="bag-source">${item.source}</p>
      <div class="bag-actions">${item.commands.map(([key,name,ok])=>`<button class="btn primary" data-use="${key}" ${ok&&!this.busy?'':'disabled'}>${item.count||item.group==='材料'?name:'未获得'}</button>`).join('')}</div>`;
    el.querySelectorAll<HTMLButtonElement>('[data-use]').forEach(btn=>btn.onclick=async()=>{
      if(this.busy)return;
      if(btn.dataset.use==='trial'||btn.dataset.use==='royal')return this.openPacts(btn.dataset.use);
      if(btn.dataset.use==='openPacts')return this.openPacts();
      if(btn.dataset.use==='openArmor')return this.openChroma(true);
      if(btn.dataset.use==='openChroma')return this.openChroma();
      this.busy=true;
      el.querySelectorAll('button').forEach(b=>b.disabled=true);
      try {
        const key=btn.dataset.use!;
        // 主进程未确认时停留在原物品，保留实际错误提示。
        if(!await this.use(key==='feed'?item.id:key,key==='feed'))return;
        if(key==='chest') {
          this.query='';this.group='材料';this.selected='crystal';this.toast('开箱获得灵晶 ×3');
        } else if(item.group==='材料') {
          this.toast('兑换成功 · '+FOODS.find(f=>f.id===key)!.name+' ×1 已入背包');
        }
      } catch { this.toast('物品使用失败，请检查存档'); }
      finally { this.busy=false;this.render(); }
    });
  }

  /** 仅比较同一局域网当前在线且有统计的用户。同分并列，旧版缺数据不记作零分。 */
  renderBoard():void {
    if(!this.board||this.el.hidden)return;
    const s=this.read(), rows=[{name:s.pet.name,me:true,stats:honors(s)},
      ...this.peers().flatMap(p=>p.honors?[{name:p.name,me:false,stats:p.honors}]:[])];
    const key=this.metric, myScore=rows[0].stats[key];
    rows.sort((a,b)=>b.stats[key]-a.stats[key]||a.name.localeCompare(b.name,'zh-CN'));
    const tabs=this.el.querySelector('#bagGroups')!;
    tabs.innerHTML=sections.map(k=>`<button aria-pressed="${k===key}">${metrics[k]}</button>`).join('');
    tabs.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{this.metric=sections[i];this.renderBoard();});
    const body=this.el.querySelector('#bagBody')!;
    const info={wins:'仅统计新版好友对战正常击倒的胜场',tower:'历次挑战中通过的最高层',collection:'已获得的装备与称号种数，共 19 种',bond:'当前宠物累计亲密度'};
    let place=0;
    body.innerHTML=`<div class="rank-hero"><small>我的排名</small><h3>第 ${rows.filter(x=>x.stats[key]>myScore).length+1} 名</h3>
      <span>${info[key]} · 同分并列</span></div><div class="rank-list">${rows.map((r,i)=>{
        if(!i||r.stats[key]!==rows[i-1].stats[key]) place=i+1;
        return `<div class="rank-row ${r.me?'me':''}"><strong>${place}</strong><b></b><span>${r.me?'我 · ':''}${r.stats.title}</span>
          <small>${key==='wins'?r.stats.losses+' 负':''}</small><strong>${r.stats[key]}</strong></div>`;
      }).join('')}</div><p class="desc">仅展示已广播战绩的在线玩家，数据来自各自设备。未设置全服排名。</p>`;
    // 玩家名字来自网络，只写入文本节点。
    body.querySelectorAll('.rank-row b').forEach((b,i)=>b.textContent=rows[i].name);
  }
}
