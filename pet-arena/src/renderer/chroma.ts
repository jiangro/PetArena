/** 形象页异色图鉴。只呈现当前模板的操作，图鉴预览不授予任何外观。 */
import { chromas, scales, bookOf, type ChromaAction } from '../core/chroma';
import { stageAvatar } from '../core/forms';
import { formOf } from '../core/pet';
import { pets, skillsFor } from '../core/catalog';
import type { Save } from '../core/types';

/** 只有主进程确认消费后才播放仪式。回放不提交任何存档指令。 */
export function ceremony(root:HTMLElement){
  const img=root.querySelector<HTMLElement>('.rare-art');
  if(!img)return;
  // 逆鳞向角色汇聚，原色退场后展示已解锁立绘。尊重系统减少动态效果设置。
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const scale=root.querySelector<HTMLElement>('.rare-token')!;
  scale.animate([{opacity:0,transform:'translateY(32px)'},{opacity:1,offset:.25},
    {opacity:1,transform:'rotate(25deg)',offset:.56},{opacity:0,transform:'scale(.1)'}],1050);
  img.animate([{opacity:.4},{opacity:.1,offset:.49},{opacity:1,filter:'brightness(3) drop-shadow(0 0 18px var(--glow))',offset:.64},
    {opacity:1,filter:'none'}],1600);
  root.querySelector<HTMLElement>('.rare-burst')!.animate([{opacity:0,transform:'scale(.05)'},
    {opacity:1,offset:.25},{opacity:0,transform:'scale(1.4)'}],{duration:850,delay:810});
}

/** 提交目标编号和明确意图；异兽切换后销毁原按钮，不能用上一只的确认继续消费。 */
export function renderChroma(root:HTMLElement,s:Save,apply:(a:ChromaAction)=>void,
  choose:(id:number)=>void,trial:(id:number)=>void){
  const id=s.pet.templateId, book=bookOf(s), owned=book.beasts[id], n=scales(s);
  const c=chromas.find(x=>x.id===id), total=Object.keys(book.beasts).length;
  // 领码后逆鳞数可能单独变化。保留普通挂机刷新时的确认和仪式。
  const key=JSON.stringify([id,formOf(s.pet),book,n,skillsFor(s.pet).map(m=>m.id)]);
  if(root.dataset.key===key)return;
  root.dataset.key=key;
  const prerequisite=c?.boss===1?'purge':c?.boss===2||c?.boss===3?'guard':'';
  const missing=prerequisite&&!skillsFor(s.pet).some(m=>m.id===prerequisite);
  // 鹿蜀必须用本系输出命中克制，纯通用配招无法达到目标。
  const needsGrass=id===8&&!skillsFor(s.pet).some(m=>m.element==='grass'&&m.power>0);
  root.style.setProperty('--glow',c?.color??'#ffe0a4');
  root.innerHTML=`<div class="rare-head"><b>异色图鉴　${total} / 6</b><span>${total===6?'已获得称号 · 六相归一':'集齐解锁称号 · 六相归一'}</span>
    <strong><img src="items/reverseScale.webp" alt=""> 烛龙逆鳞 × ${n}</strong></div>
    <div class="rare-list">${chromas.map(x=>{
      const state=book.beasts[x.id];
      return `<button data-beast="${x.id}" aria-pressed="${x.id===id}" title="切换至${pets[x.id].name}">
        <img src="${stageAvatar(x.id,'lv50',true)}" alt=""><b>${x.name}</b><small>${state?.trial?'试炼完成':state?'已进化':'未进化'}</small></button>`;
    }).join('')}</div>
    ${c?`<div class="rare-scene">
      <div class="rare-focus"><i class="rare-burst"></i><img class="rare-art" src="${stageAvatar(id,formOf(s.pet),true)}" alt="${c.name}">
      <img class="rare-token" src="items/reverseScale.webp" alt=""></div>
      <div class="rare-info"><b>${c.name}　·　${!owned?'预览':owned.active?'异色已启用':'异色未启用'}</b>
      <p>${owned?owned.trial?'已解锁专属光环与入场动画。切回原色可隐藏。':
      '试炼 · '+c.trial+'　'+c.hint+'完成并取胜解锁光环和入场。':
      '每轮击败百层烛龙获得 1 枚，也可通过兑换码领取。吞噬只解锁'+pets[id].name+'。'}</p>
      <p>启用异色 · 生命、攻击、防御、速度 +5%。切回原色取消加成，与机铠不叠加。公平竞技、随机乱斗和旧版联机除外。</p><div class="rare-buttons">${owned?`<button data-color>${owned.active?'切回原色':'启用异色'}</button>
        <button data-trial ${missing||needsGrass?'disabled':''}>${needsGrass?'请先在属性页装备草系攻击':missing?'请先在属性页装备'+(prerequisite==='purge'?'净化':'防御姿态'):owned.trial?'再战试炼':'专属试炼'}</button>
        <button data-replay>回放仪式</button>`:
      `<button data-color ${n?'':'disabled'}>${n?'吞噬逆鳞 ×1':'逆鳞不足'}</button>`}</div></div>
    </div>`:'<p>点击上方异兽切换形象，再为它吞噬 1 枚烛龙逆鳞。每只单独进化。</p>'}`;
  root.querySelectorAll<HTMLButtonElement>('[data-beast]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.beast)));
  if(!c)return;
  const change=root.querySelector<HTMLButtonElement>('[data-color]')!;
  change.onclick=()=>{
    if(owned)return apply({target:id,chroma:owned.active?'original':'wear'});
    const controls=change.parentElement!;
    controls.innerHTML=`<button data-confirm>确认仅为${pets[id].name}消耗 1 枚</button><button data-cancel>取消</button>`;
    controls.querySelector<HTMLButtonElement>('[data-confirm]')!.onclick=()=>apply({target:id,chroma:'devour'});
    controls.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>controls.replaceChildren(change);
  };
  if(owned){
    root.querySelector<HTMLButtonElement>('[data-trial]')!.onclick=()=>trial(id);
    root.querySelector<HTMLButtonElement>('[data-replay]')!.onclick=()=>ceremony(root);
  }
}
