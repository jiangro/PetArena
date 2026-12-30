/** 山海契约页只呈现加密存档的进度，条件达成和扣令由主进程复核。 */
import { canTrial, switchPolicy, isRoyal, dayKey, eligible, legends, pacts, requirements, remaining, seals, sealNames, type SealKind } from '../core/pacts';
import { available, label, pets } from '../core/catalog';
import { traits } from '../core/strategy';
import { stageAvatar } from '../core/forms';
import { SCENES } from '../core/scenes';
import type { Save } from '../core/types';

/** 记住正在查看的神兽，战斗返回时展示签约动画和永久资格。 */
export class PactView {
  private selected=14;
  private confirm=false;
  private pending?:SealKind;
  private focus?:SealKind;
  private celebrate=false;
  private key='';
  constructor(private host:HTMLElement, private read:()=>Save,
    private trial:(id:number)=>void, private activate:(id:number)=>void,
    private navigate:(tab:string)=>void, private spend:(kind:SealKind,id:number)=>void){}

  /** 背包入口定位首个可用目标，不代替用户确认。 */
  pick(kind:SealKind){
    const s=this.read();
    const target=legends.find(l=>!s.pacts?.signed.includes(l.id)&&(kind==='royal'||!canTrial(s,l.id)));
    this.open(target?.id);
    this.focus=kind;
    this.render();
    this.host.scrollTop=0;
  }

  /** 从形象页定位某个信物，离开后不保留扣费确认。 */
  open(id?:number){
    if(id!==undefined)this.selected=id;
    this.confirm=false;
    this.pending=this.focus=undefined;
    this.render();
  }

  /** 仅在试炼胜利或至尊符签约成功写盘后播放。 */
  signed(){this.celebrate=true;}

  /** 只更新可见页的冷却时间，归零或跨日再重建按钮。 */
  tick(){
    if(this.host.hidden)return;
    const s=this.read(), p=pacts(s), now=Date.now();
    // 只显示当前目标需要等待的时间，至尊符签约的目标随时可选。
    const secs=Math.ceil(switchPolicy(p,this.selected,now).wait/1000);
    const key=[dayKey(now),secs>0,s.pet.intimacy>=300].join();
    if(this.key!==key){this.key=key;this.render();return;}
    const clock=this.host.querySelector('time');
    if(clock)clock.textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
  }

  /** 将直接签约和仅开放试炼并列显示。没有库存时不占用旧档的页面空间。 */
  private renderSeals(stock:ReturnType<typeof seals>,own:boolean,ready:boolean,name:string){
    const kinds:SealKind[]=['trial','royal'];
    if(!kinds.some(k=>remaining(stock,k)>0))return '';
    if(this.pending){
      const detail=this.pending==='trial'?'永久开放试炼，胜利后签约':'跳过试炼，直接永久签约';
      return `<div class="seal-check"><div><b>对${name}使用 1 张${sealNames[this.pending]}？</b>
        <small>${detail}。使用后无法撤回。</small></div>
        <button class="btn" id="sealCancel">取消</button><button class="btn primary" id="sealConfirm">确认使用</button></div>`;
    }
    return `<div class="seal-row">${kinds.map(k=>{
      const count=remaining(stock,k);
      const reason=own?'已签约，请选择其他神兽':k==='trial'&&ready?'试炼已开放，无需用符':
        k==='trial'?'免前置 · 仍需挑战':'永久签约 · 随时免费切入';
      return `<button data-seal="${k}" class="${this.focus===k?'focus':''}" ${!count||own||(k==='trial'&&ready)?'disabled':''}>
        <img src="items/seal-${k}.svg" alt=""><span>${sealNames[k]} ×${count}<small>${reason}</small></span></button>`;
    }).join('')}</div>`;
  }

  /** 已签约与激活分开展示，收费前需再次点击确认。 */
  render(){
    const s=this.read(),p=pacts(s),id=this.selected,c=legends.find(x=>x.id===id)!;
    const name=pets[id].name,own=p.signed.includes(id),active=p.active===id;
    const stock=seals(p), proof=eligible(s,id), ready=canTrial(s,id);
    const balance=p.earned-p.spent,now=Date.now();
    const {royal:direct,cost,wait}=switchPolicy(p,id,now);
    const cooling=wait>0,day=dayKey(now);
    this.key=[day,cooling,s.pet.intimacy>=300].join();
    const blocked=!!this.pending||(!own&&!ready)||(active&&s.pet.templateId===id)||(own&&cost&&(cooling||balance<1));
    const text=!own&&!ready?'等待信物':!own?'进入契约试炼':active?(s.pet.templateId===id?'正在出战':'重新出战 · 免费'):
      direct?'至尊出战 · 免费':!cost?'首次激活 · 免费':cooling?'冷却中  <time></time>':!balance?'召唤令不足':this.confirm?'确认消耗 1 枚':'更换神兽 · 1 枚';
    const status=(i:number)=>p.active===i?'已激活':isRoyal(p,i)?'至尊免费':p.signed.includes(i)?'已签约':canTrial(s,i)?'可试炼':'未解锁';
    this.host.innerHTML=`<header class="pact-head"><h3>山海契约 <small>已签约 ${p.signed.length} / 5</small></h3>
      <span><img src="items/pact.svg" alt="">召唤令 <b>${balance}</b></span></header>
      <div class="pact-list">${legends.map(l=>`<button data-legend="${l.id}" aria-pressed="${l.id===id}">
        <img src="${stageAvatar(l.id,'lv50')}" alt="" class="${p.signed.includes(l.id)?'':'sealed'}">
        <span>${pets[l.id].name}<small>${status(l.id)}</small></span></button>`).join('')}</div>
      <div class="pact-main ${this.celebrate?'pact-won':''}">
        <div class="pact-art" style="background-image:linear-gradient(#07272655,#052023c9),url('${SCENES[c.scene].src}')">
          <strong>${name} <small>${label[pets[id].kind]}系</small></strong>
          <img class="${own?'':'sealed'}" src="${stageAvatar(id,'lv50')}" alt="${name}">
          <span>${this.celebrate?'契约成立 · 召唤令 +3':'试炼难度　'+'★'.repeat(c.stars)}</span></div>
        <div class="pact-task"><b>${c.item}<em>${proof?'已获得':direct?'至尊符签约':ready?'召唤符已开通':'尚未获得'}</em></b>
          ${requirements(s,id).map(([goal,n,need])=>`<div><span>${n>=need?'✓':'○'}　${goal}</span><b>${Math.min(n,need)} / ${need}</b></div>`).join('')}
          <b>${c.trial}<em>${direct?'已免试':own?'已通过':'契约试炼'}</em></b>
          <p>${c.hint}${own?'':' 失败可免费重试。'}</p>
          <button id="pactAction" class="btn primary" ${blocked?'disabled':''}>${text}</button>
          ${this.confirm?'<button id="pactCancel" class="btn">取消</button>':''}
        </div>
      </div>
      ${this.renderSeals(stock,own,ready,name)}
      <div class="pact-info">当前激活 · <b>${p.active===null?'无':pets[p.active].name}</b>
        ${direct?'　至尊契约 · 随时切入，免召唤令、免冷却。仍限激活 1 只。':
          this.confirm?'　更换后原神兽退出编队，普通契约冷却 30 分钟。':'　普通契约冷却 30 分钟。至尊符签约的神兽随时免费切入。'}</div>
      <details class="pact-more"><summary>${name}技能图鉴 · ${traits[id][0]}</summary><p>${traits[id][1]}</p>
        ${available(id,50).map(m=>`<div><img width="24" height="24" src="${m.icon}" alt="">Lv.${m.unlock} · ${m.name}　${m.desc}</div>`).join('')}</details>
      <div class="pact-income"><b>召唤令来源</b><button data-go="expedition">秘境首胜 ${p.realmDay>=day?'✓':'+1'}</button>
      <button data-go="arena">好友完赛 ${p.friendDay>=day?'✓':'+1'}</button><button data-go="bag">兑换码 →</button></div>
      <p class="desc">前两项每日各一次。每轮登顶和每只神兽首次签约各得 3 枚。集齐五份契约可佩戴「山海之主」。</p>`;
    this.celebrate=false;
    this.host.querySelectorAll<HTMLButtonElement>('[data-legend]').forEach(b=>b.onclick=()=>this.open(Number(b.dataset.legend)));
    this.host.querySelectorAll<HTMLButtonElement>('[data-go]').forEach(b=>b.onclick=()=>this.navigate(b.dataset.go!));
    this.host.querySelector<HTMLButtonElement>('#pactAction')!.onclick=()=>{
      if(!own)return this.trial(id);
      if(cost&&!this.confirm){this.confirm=true;return this.render();}
      this.confirm=false;
      this.activate(id);
    };
    // 确认内容绑定当前神兽。切换卡片、取消或离开时清除待确认的选择。
    this.host.querySelectorAll<HTMLButtonElement>('[data-seal]').forEach(b=>b.onclick=()=>{
      this.pending=b.dataset.seal as SealKind;
      this.render();
    });
    const use=this.host.querySelector<HTMLButtonElement>('#sealConfirm');
    if(use)use.onclick=()=>{
      const kind=this.pending;
      if(!kind)return;
      this.pending=undefined;
      this.spend(kind,id);
    };
    const dismiss=this.host.querySelector<HTMLButtonElement>('#sealCancel');
    if(dismiss)dismiss.onclick=()=>this.open(id);
    const cancel=this.host.querySelector<HTMLButtonElement>('#pactCancel');
    if(cancel)cancel.onclick=()=>this.open();
    this.tick();
  }
}
