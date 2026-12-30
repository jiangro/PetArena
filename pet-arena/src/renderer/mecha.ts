/** 工坊面板只提交角色和操作意图，余额及形态均由存档推导。 */
import { gates, machines, parts, workshop, type ArmorAction } from '../core/mecha';
import { pets } from '../core/catalog';
import { stageAvatar } from '../core/forms';
import { MAX_LEVEL } from '../core/pet';
import type { Save } from '../core/types';

export function renderMecha(root:HTMLElement,s:Save,change:(a:ArmorAction)=>void,choose:(id:number)=>void,city:()=>void,trial:()=>void){
  const w=workshop(s),id=s.pet.templateId,lv=s.pet.level,owned=w.beasts[id],machine=machines[id-6],stock=parts(s);
  // 领码只改变材料余额，不增加胜场。余额变化也要即时更新按钮，普通挂机刷新则保留确认框。
  const key=JSON.stringify([id,lv,w,stock,s.chroma?.beasts[id]?.active,s.pacts?.active]);
  if(root.dataset.key===key)return;
  root.dataset.key=key;
  const list=Object.values(w.beasts),masters=list.filter(x=>x?.mastered).length;
  const full=lv===MAX_LEVEL,active=full&&owned?.active;
  const verb=active?'切回原色':owned?'穿戴机铠':stock.every(n=>n>0)?'装配进化':'零件不足';
  root.innerHTML=`<div class="forge-title"><b>山海机铠　${list.length} / 11</b><span>精通 ${masters} / 11</span><button data-city>机关城 →</button></div>
    <div class="forge-grid">${machines.map(([name],i)=>{
      const n=i+6,r=w.beasts[n];
      return `<button data-machine="${n}" aria-pressed="${id===n}" title="${name} · ${r?.mastered?'已精通':r?'已解锁':'未解锁'}"><img src="${stageAvatar(n,'lv50',3)}" alt="${name}">${pets[n].name}${r?.mastered?'★':r?'✓':''}</button>`;
    }).join('')}</div>
    <div class="forge-parts">${gates.map((g,i)=>`<span><img src="items/part${i}.svg" alt="">${g.part} ×${stock[i]}</span>`).join('')}</div>
    ${machine?`<div class="forge-preview"><img src="${stageAvatar(id,'lv50',3)}" alt="${machine[0]}"><div>
      <h3>${machine[0]} · ${active?'已穿戴':owned?'已解锁':'预览'}</h3>
      <p>穿戴后生命、攻击、防御、速度 +10%，与异色互斥。切回原色恢复基础值。</p>
      <p><b>${machine[1]}</b>　${machine[2]}。仅限机关城和精通试炼。</p>
      <p>精通目标 · ${machine[3]}并取胜</p>
      <div class="forge-controls"><button data-equip ${!full||!owned&&stock.some(n=>!n)?'disabled':''}>${full?verb:'满级 Lv.50 开放'}</button>
      ${active?`<button data-master>${owned?.mastered?'再战精通':'精通试炼'}</button>`:''}</div>
    </div></div>`:'<p>选择上方一只山海异兽，查看专属机铠。仅满级可装配。</p>'}
    <small>公平竞技、随机乱斗和旧版联机无形态加成。每只消耗三种零件各 1 件。集齐 11 套获得「山海铸甲师」，精通全套解锁「天工台」。</small>`;
  root.querySelector('[data-city]')!.addEventListener('click',city);
  root.querySelectorAll<HTMLButtonElement>('[data-machine]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.machine)));
  root.querySelector('[data-master]')?.addEventListener('click',trial);
  root.querySelector('[data-equip]')?.addEventListener('click',()=>{
    if(owned)return change({mecha:active?'original':'wear',target:id});
    const controls=root.querySelector('.forge-controls')!;
    controls.innerHTML=`<button data-build>确认给${pets[id].name}装配 · 各扣 1 件</button><button data-no>取消</button>`;
    controls.querySelector('[data-build]')!.addEventListener('click',()=>change({mecha:'build',target:id}));
    controls.querySelector('[data-no]')!.addEventListener('click',()=>{
      delete root.dataset.key;renderMecha(root,s,change,choose,city,trial);
    });
  });
}
