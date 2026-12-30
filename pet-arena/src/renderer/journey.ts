/** 闯关面板只做预览和导航。所有写档都经由主进程确认。 */
import { blessings, emptyProgress, prize, ranks, realms, towerEnemy, type Progress, type SoloAction, type Start } from '../core/expedition';
import { label, pets } from '../core/catalog';
import { stageAvatar } from '../core/forms';
import { SCENES } from '../core/scenes';
import type { FormKey, Save } from '../core/types';
import { dayKey, legends } from '../core/pacts';
import { gates, workshop, parts, machines } from '../core/mecha';
import { chromas } from '../core/chroma';

/** 首领专属资源不占用可养成宠物的模板编号。 */
export function portrait(boss:number,id:number,form:FormKey='lv50') {
  if (boss===4 || boss===6) return 'avatars/'+(boss===4?'baize':'zhulong')+'-boss.webp';
  return stageAvatar(id,form);
}

/** 把开战时的标题与立绘固定到本场，结算写入下一层后仍能正确回放。 */
export function stage(start:Start,p:Progress,level:number,gate=0) {
  // 用入场前的关卡定位回放，防止胜利推进后显示下一关的标题。
  if(start.type==='forge'||start.type==='master'){
    const master=start.type==='master';
    return {tower:false,machine:true,master,boss:-1,title:master?'精通 · '+machines[start.target-6][0]:'机关城 · '+gates[gate].name,scene:gate===0?2:0};
  }
  // 契约试炼使用可养成形象本身，结算后回到原来选择的神兽。
  if(start.type==='pact'){
    const c=legends.find(x=>x.id===start.target)!;
    return {tower:false,pact:true,boss:-1,title:'山海契约 · '+c.trial,scene:c.scene};
  }
  // 试炼用首领原场景，返回形象页，不显示秘境首通或续层入口。
  if(start.type==='trial'){
    const c=chromas.find(x=>x.id===start.target)!;
    return {tower:false,trial:true,boss:c.boss,title:'异色试炼 · '+c.trial,scene:realms[c.boss].scene};
  }
  if (start.type==='tower') {
    const n=p.floor+1, foe=towerEnemy(n,level);
    return {tower:true,boss:foe.boss,title:'挑战塔 · 第 '+n+' 层 · '+foe.tag,scene:foe.scene};
  }
  const r=realms[start.index];
  return {tower:false,boss:start.index,title:r.title+' · '+ranks[start.rank],scene:r.scene};
}

/** 保留当前浏览的秘境和难度，切出闯关后从受保护的进度刷新状态。 */
export class Journey {
  private tower=false;
  private city=false;
  /** 从装配页直接导航到当前机关城关卡。 */
  openCity(){this.city=true;this.tower=false;}
  private index=0;
  private rank=0;
  private root=document.getElementById('tab-expedition')!;
  /** 获取实时存档，避免挂机升级后继续使用过时的奖励预览。 */
  constructor(private read:()=>Save,private act:(action:SoloAction)=>void) {}

  /** 只对当前可见的模式生成内容，名称均来自静态关卡表。 */
  render() {
    const save=this.read(), p=save.expedition??emptyProgress(), lv=save.pet.level;
    this.root.innerHTML=`<div class="jnav"><h3>独自闯关</h3><button aria-pressed="${!this.tower&&!this.city}">山海秘境</button>
      <button aria-pressed="${this.tower}">挑战塔${p.choices.length?' · 待强化':''}</button>
      <button aria-pressed="${this.city}">机关城</button>
      <span>${this.city?'机铠 · '+Object.keys(workshop(save).beasts).length+' / 11':this.tower?'历史最高　'+p.best+' / 100 层':'首通进度　'+p.cleared.reduce((a,b)=>a+b,0)+' / 21'}</span></div>
      <div class="jbody"></div>`;
    this.root.querySelectorAll<HTMLButtonElement>('.jnav button').forEach((b,i)=>b.onclick=()=>{
      this.tower=i===1;this.city=i===2; this.render();
    });
    const body=this.root.querySelector<HTMLElement>('.jbody')!;
    if(this.city)this.renderCity(body,save);
    else if (this.tower) this.renderTower(body,p,lv);
    else this.renderRealm(body,p,lv);
  }

  /** 按实际存档展示三关与材料，所有挑战请求都不携带奖励或关卡编号。 */
  private renderCity(body:HTMLElement,s:Save){
    const w=workshop(s),i=w.wins%3,g=gates[i],stock=parts(s);
    body.innerHTML=`<div class="forge-route">${gates.map((gate,j)=>`<div class="${j===i?'here':''}"><img src="items/part${j}.svg" alt="">${j<i?'✓':j+1} ${gate.name}<small>${gate.part} ×${stock[j]}</small></div>`).join('')}</div>
      <div class="jhero" style="--art:url('${new URL(SCENES[i===0?2:0].src,document.baseURI).href}')">
      <img src="${stageAvatar(g.id,'lv50')}" alt=""><small>机关城　/　第 ${Math.floor(w.wins/3)+1} 轮</small>
      <h2>${g.name}</h2><b>${g.enemy} · Lv.${s.pet.level}</b><p>${g.hint}</p></div>
      <div class="jfoot"><img src="items/part${i}.svg" alt=""><div><b>胜利必得 · ${g.part} ×1</b>
      <p>战败保留进度。集齐三件后，满级可到「形象 → 机械进化」装配。</p></div><button class="btn primary" data-forge>挑战守卫 →</button></div>
      <p class="desc">已穿戴机铠时，第 3 回合起可在选招前启动一次装甲能力。</p>`;
    body.querySelector('[data-forge]')!.addEventListener('click',()=>this.act({type:'forge'}));
  }

  /** 首通和每日首胜独立计算，重复挑战只显示尚可领取的日奖励。 */
  private renderRealm(body:HTMLElement,p:Progress,lv:number) {
    const i=this.index,r=realms[i], cleared=p.cleared[i], rank=this.rank;
    const reward=prize(i,rank,lv), done=rank<cleared;
    body.innerHTML=`<div class="jstrip">${realms.map((x,n)=>`<button aria-pressed="${i===n}" title="${x.title} · 已通 ${p.cleared[n]} 档">
      <img src="${portrait(n,x.id)}" alt=""><span>${x.title}</span><small>${'◆'.repeat(p.cleared[n])+'◇'.repeat(3-p.cleared[n])}</small></button>`).join('')}</div>
      <div class="jhero" style="--art:url('${new URL(SCENES[r.scene].src,document.baseURI).href}')">
      <img src="${portrait(i,r.id)}" alt="${r.name}"><small>山 海 志　 /　 0${i+1}　 ·　 推荐 Lv.${r.level}${i===6?'+':''}</small>
      <h2>${r.title}</h2><b>${r.name}　·　${label[pets[r.id].kind]}系　 /　 ${r.trait}</b><p>${r.tip}</p></div>
      <div class="jranks">${ranks.map((name,n)=>`<button aria-pressed="${rank===n}" ${n>cleared?'disabled':''}>
      ${name}　<small>${n<cleared?'已首通':n===cleared?'可挑战':'通过'+ranks[n-1]+'解锁'}</small></button>`).join('')}</div>
      <div class="jfoot"><img src="foods/${reward.food.id}.webp" alt=""><div><b>${done?'首通奖励已领取':'首通奖励'}</b>
      <p>${done?'':reward.text+' · '+reward.loot}${(this.read().pacts?.realmDay??0)<dayKey(Date.now())?' 今日首胜召唤令 +1':done?'今日奖励已领':''}</p></div><button class="btn primary">${done?'再次挑战':'挑战首领'}　→</button></div>`;
    body.querySelectorAll<HTMLButtonElement>('.jstrip button').forEach((b,n)=>b.onclick=()=>{
      this.index=n; this.rank=Math.min(2,p.cleared[n]); this.render();
    });
    body.querySelectorAll<HTMLButtonElement>('.jranks button').forEach((b,n)=>b.onclick=()=>{
      this.rank=n; this.render();
    });
    body.querySelector('button.primary')!.addEventListener('click',()=>this.act({type:'realm',index:i,rank}));
  }

  /** 胜层后从存档恢复三选一，未选前不提供继续按钮。 */
  private renderTower(body:HTMLElement,p:Progress,lv:number) {
    const end=p.floor===100, n=Math.min(p.floor+1,100), f=towerEnemy(n,lv);
    const trait=f.boss>=0?realms[f.boss].trait:'每五层精英 · 每十层首领';
    body.innerHTML=`<div class="jhero" style="--art:url('${new URL(SCENES[f.scene].src,document.baseURI).href}')">
      <img src="${portrait(f.boss,f.id)}" alt=""><small>挑 战 塔　 /　 本轮已通过 ${p.floor} 层</small>
      <h2>${end?'百层登顶':'第 '+n+' 层　'+f.tag}</h2>
      <b>${end?'本轮完成 · 最高纪录已保存':f.name+'　Lv.'+f.level+'　·　'+label[pets[f.id].kind]+'系'}</b>
      <p>${end?'重开后强化清空，保留最高层。':trait}</p>
      <div class="jtrack"><i style="width:${p.floor}%"></i></div></div>
      <div class="jbuffs"><b>本轮强化</b> ${p.boons.length?[...new Set(p.boons)].map(k=>`<span class="tag" title="${blessings[k][1]}">${blessings[k][0]} ×${p.boons.filter(b=>b===k).length}</span>`).join(''):'每通关 3 层可选一项，效果仅在本轮生效。'}</div>`;
    if (p.choices.length) {
      body.insertAdjacentHTML('beforeend',`<b>选择一项强化，继续登塔</b><div class="jchoices">${p.choices.map(k=>{
        const [name,text,icon]=blessings[k];
        return `<button><img src="skills/${icon}.webp" alt=""><b>${name}</b><small>${text}</small></button>`;
      }).join('')}</div>`);
      body.querySelectorAll<HTMLButtonElement>('.jchoices button').forEach((b,i)=>b.onclick=()=>this.act({type:'bless',key:p.choices[i]}));
      return;
    }
    const next=(Math.floor(p.floor/3)+1)*3;
    body.insertAdjacentHTML('beforeend',`<div class="jrules"><b>登塔规则</b><p>每层回满生命和技能次数。每过 3 层随机三选一，可叠加强化。</p>
      <p>胜层自动保存，层间可离开。战败或撤退将从第 1 层重来，保留最高纪录。</p></div>
      <div class="jfoot"><div><b>${end?'已到达塔顶':next>99?'强化已全部获得':'下一次强化 · 第 '+next+' 层'}</b>
      <p>每轮登顶 · 烛龙逆鳞 +1 · 召唤令 +3</p></div><button class="btn primary">${end?'重开挑战':p.floor?'继续登塔':'开始登塔'}　→</button></div>`);
    body.querySelector('button.primary')!.addEventListener('click',()=>this.act({type:end?'restart':'tower'}));
  }
}
