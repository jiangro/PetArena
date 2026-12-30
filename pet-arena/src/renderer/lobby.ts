/** 对战大厅只保留本次运行的竞技配招，广播刷新不会重置本地选项。 */
import { skillsFor, available, byId, label, pets, recommend } from '../core/catalog';
import { ruleNames, validPreset, lineup, type Preset, type Rule } from '../core/modes';
import { traits } from '../core/strategy';
import type { Pet } from '../core/types';
import { difficulties, type Difficulty } from '../core/practice';
import { formOf } from '../core/pet';
import { stageAvatar } from '../core/forms';
import { MAX_LEVEL } from '../core/pet';
import { SCENES } from '../core/scenes';

/** 不同玩法的卡面取自现有擂台，实际战场仍由开局种子抽取。 */
const modes = [
  { id: 'free', art: 7, desc: '真实等级与配招' },
  { id: 'fair', art: 6, desc: '满级 · 自选招式' },
  { id: 'shuffle', art: 10, desc: '满级 · 随机阵容' },
  { id: 'team',art:9,desc:'3V3 · 轮换出战' }
] as const;
const hints = {
  easy: '随机选择可用技能，适合熟悉招式。',
  normal: '会利用属性克制、命中率和恢复技能。',
  expert: '推演双方出招，权衡伤害、先手和状态。'
};

/** 将模式、陪练和临时技能选择与网络连接状态分开。 */
export class Lobby {
  mode: Rule = 'free';
  practice = false;
  difficulty: Difficulty = 'normal';
  opponent = -1;
  private presets = new Map<number, string[]>();
  private slot = -1;
  private template = -1;
  private team:number[]=[];
  private position=0;

  /** 通过回调启动练习，避免大厅自己创建第二套战斗流程。 */
  constructor(private own: () => Pet, private begin: () => void, private changed: () => void,
    private rare:(id:number)=>boolean|number,private usable:(id:number)=>boolean) {}

  /** 默认带上桌宠，再补两种不同属性；接到邀请时也能直接使用本次编队。 */
  roster():number[]{
    // 更换激活位后旧编队失效，重新选择可用的宠物。
    if(!this.team.length||this.team.some(id=>!this.usable(id))){
      this.team=[this.own().templateId];
      for(const id of [6,7,8]){
        if(this.team.length<3&&!this.team.some(x=>pets[x].kind===pets[id].kind))this.team.push(id);
      }
    }
    return [...this.team];
  }

  /** 收到公平邀请时也使用本机当前形象的预设，与大厅正在浏览的规则无关。 */
  slots(mode:'fair'):string[];
  slots(mode:Rule):Preset|undefined;
  slots(mode: Rule): Preset | undefined {
    const id = this.own().templateId;
    if(mode==='team')return lineup(this.own(),this.roster());
    return mode === 'fair' ? [...(this.presets.get(id) ?? recommend(id, MAX_LEVEL))] : undefined;
  }

  /** 点击已选槽展开招式库，选完即收起。最后一招攻击技不可换成辅助。 */
  private fairPanel(): string {
    const slots = this.slots('fair')!;
    const pool = available(this.own().templateId, MAX_LEVEL);
    return `<div class="preset"><div class="preset-row"><b>竞技配招</b>${slots.map((key,i) => {
      const s = byId.get(key)!;
      return `<button data-fslot="${i}" aria-pressed="${this.slot===i}" title="${s.desc}"><img src="${s.icon}" alt="">${s.name}</button>`;
    }).join('')}<button id="resetFair">重置</button></div>
      ${this.slot<0?'':`<div class="pick-note">替换第 ${this.slot+1} 招 · 向下滚动查看更多 · 至少保留一招攻击 · 本次运行中接受挑战时有效</div>
      <div class="pick-pool">${pool.map(s=>{
        const next = [...slots];
        next[this.slot] = s.id;
        const blocked = slots.includes(s.id) || !validPreset('fair',this.own().templateId,next);
        return `<button data-fmove="${s.id}" title="${s.desc}" ${blocked?'disabled':''}><img src="${s.icon}" alt="">
          <span>${s.name}<small>${label[s.element]} · ${s.power||'辅助'} · 命中 ${s.accuracy}%</small></span></button>`;
      }).join('')}</div>`}</div>`;
  }

  /** 选中位置再点候选。若已在队中则交换顺序，始终保留三个不同模板。 */
  private formation():string {
    const team=this.roster(), active=team[this.position], plan=lineup(this.own(),team);
    return `<div class="formation">${team.map((id,i)=>`<button data-pos="${i}" aria-pressed="${i===this.position}" style="background-image:linear-gradient(100deg,#0d3436 12%,#153832a6),url('${SCENES[i].src}')">
      <img src="${stageAvatar(id,'lv50',this.rare(id))}" alt=""><small>0${i+1}　${i?'后备':'首发'}</small><b>${pets[id].name} · ${label[pets[id].kind]}</b>
      <span>${traits[id][0]}</span></button>`).join('')}</div>
      <div class="formation-tip"><b>${traits[active][0]}</b>　${traits[active][1]}<small>${plan[this.position].skills.map(k=>byId.get(k)!.name).join(' · ')}</small></div>
      <div class="opponents recruits">${pets.map(p=>`<button data-recruit="${p.id}" ${this.usable(p.id)?'':'disabled'} title="${traits[p.id].join(' · ')}" aria-pressed="${team.includes(p.id)}">
        <img src="${stageAvatar(p.id,'lv50',this.rare(p.id))}" alt=""><span>${p.name}<small>${!this.usable(p.id)?'未激活':team.includes(p.id)?'位置 '+(team.indexOf(p.id)+1):label[p.kind]+'系'}</small></span></button>`).join('')}</div>`;
  }

  /** 乱斗及三宠接力自动生成陪练，其他模式可指定单个对手。 */
  private practicePanel(): string {
    return `<div class="drill">
      ${this.mode==='shuffle'||this.mode==='team'?'':`<div class="drill-row"><b>选择陪练</b><button id="randomBot" aria-pressed="${this.opponent<0}">随机对手</button></div>
        <div class="opponents">${pets.map(p=>`<button data-rival="${p.id}" aria-pressed="${p.id===this.opponent}">
          <img src="${stageAvatar(p.id,'lv50')}" alt=""><span>${p.name}<small>${label[p.kind]}系</small></span></button>`).join('')}</div>`}
      <div class="drill-row"><b>陪练难度</b><div class="segments">${(Object.keys(difficulties) as Difficulty[]).map(k=>
        `<button data-ai="${k}" aria-pressed="${this.difficulty===k}">${difficulties[k]}</button>`).join('')}</div>
        <span>${hints[this.difficulty]}</span></div>
      <div class="launch"><span>单机练习 · 不限时 · 无经验与掉落</span><button class="btn primary" id="beginPractice">开始练习　→</button></div>
    </div>`;
  }

  /** 仅本地选择改变时刷新选择区，独立保留好友邀请码和焦点。 */
  render(): void {
    const el = document.getElementById('matchDesk')!;
    if (this.template !== this.own().templateId) { this.template = this.own().templateId; this.slot = -1; }
    document.getElementById('nearby')!.hidden = this.practice;
    const note = this.mode==='team'?`全队 Lv.${this.own().level} · 先选位置，再点下方宠物替换或调序。换宠占一回合，倒下自动补位。${this.practice?'对手随机。':'应战沿用本队。'}`:
      this.mode === 'free' ? (this.practice?'你使用当前配招，对手与你同级，使用推荐招式。':'按实际养成属性对战，好友确认接受后开战。') :
      this.mode === 'fair' ? '双方 Lv.50，去除进化和喂食加成。点招式临时换招，不影响养成。' :
      '双方 Lv.50，随机分配不同宠物，各抽四招，保底本系攻击、通用攻击和辅助。';
    // 自由对战显示本次实际使用的宠物及配招，临时阵容由各模式自己的选择区展示。
    const p=this.own();
    const lineupCard=this.mode==='free'?`<div class="qlineup">
      <img src="${stageAvatar(p.templateId,formOf(p),this.rare(p.templateId))}" alt="">
      <div>我方出战<b>${pets[p.templateId].name}　Lv.${p.level}</b></div>
      ${skillsFor(p).map(m=>`<img src="${m.icon}" title="${m.name}" alt="${m.name}">`).join('')}
      <button id="editPet">更换宠物 ›</button></div>`:'';
    el.innerHTML = `<div class="desk-top"><h3>对战大厅</h3><div class="segments">
      <button data-play="lan" aria-pressed="${!this.practice}">好友对战</button>
      <button data-play="ai" aria-pressed="${this.practice}">人机练习</button></div></div>
      <div class="modes">${modes.map((m,i)=>`<button data-rule="${m.id}" aria-pressed="${this.mode===m.id}"
        style="background-image:linear-gradient(90deg,#0c2031f7,#0c203180 58%,transparent),url('${SCENES[i%3].src}')">
        <img src="${stageAvatar(m.art,'lv50')}" alt=""><b>${ruleNames[m.id]}</b><small>${m.desc}</small></button>`).join('')}</div>
      ${lineupCard||`<p class="mode-note">${note}</p>`}${this.mode==='fair'?this.fairPanel():this.mode==='team'?this.formation():''}${this.practice?this.practicePanel():''}`;
    el.onclick = event => {
      const btn = (event.target as HTMLElement).closest('button');
      if (!btn || btn.disabled) return;
      if(btn.id==='editPet')return document.querySelector<HTMLButtonElement>('[data-tab=avatar]')!.click();
      const d = btn.dataset;
      if(d.pos!==undefined)this.position=Number(d.pos);
      if(d.recruit!==undefined){
        const id=Number(d.recruit),old=this.team.indexOf(id);
        if(old>=0)this.team[old]=this.team[this.position];
        this.team[this.position]=id;
      }
      if (btn.id === 'beginPractice') return this.begin();
      if (d.play || d.rule) {
        if (d.play) this.practice = d.play === 'ai';
        if (d.rule) this.mode = d.rule as Rule;
        this.slot = -1;
        this.changed();
      }
      if (d.ai) this.difficulty = d.ai as Difficulty;
      if (d.rival) this.opponent = Number(d.rival);
      if (btn.id === 'randomBot') this.opponent = -1;
      if (btn.id === 'resetFair') { this.presets.delete(this.template); this.slot = -1; }
      if (d.fslot) this.slot = this.slot === Number(d.fslot) ? -1 : Number(d.fslot);
      if (d.fmove && this.slot >= 0) {
        const ids = this.slots('fair')!;
        ids[this.slot] = d.fmove;
        if (validPreset('fair', this.template, ids)) this.presets.set(this.template, ids);
        this.slot = -1;
      }
      this.render();
    };
  }
}
