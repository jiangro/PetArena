import { duel, round, names, type Match, type BattlePet, type Command, type Step } from '../core/battle';
import { activate,climates,invokes,traits,weatherBonus, type Pair } from '../core/strategy';
import { battlePet as toBattlePet, type Reward } from '../core/authority';
import { struggle, color, label, pets, recommend, multiplier } from '../core/catalog';
import { usable } from '../core/pacts';
import { modeDuel, ruleNames, standardPet, type Rule } from '../core/modes';
import { botSlot, difficulties } from '../core/practice';
import { Lobby } from './lobby';
import { honors, readHonors } from '../core/bag';
import { skinAt, skins, workshop, machines } from '../core/mecha';
import { chromas } from '../core/chroma';
import { Journey, stage, portrait } from './journey';
import { emptyProgress, type SoloAction, type SoloReply } from '../core/expedition';
import { SCENES } from '../core/scenes';
import { stepDuration } from '../core/timing';
import { Theater } from './effects';
import { battleReward } from '../core/pet';
import { AVATAR_TEMPLATES, FORMS, frameAvatar, stageAvatar } from '../core/forms';
import { pickScene, type SceneDef } from '../core/scenes';
import { describeDrops } from '../core/foods';
import { FxPlayer } from './fx';
import type { FormKey, NetMessage, Peer, Pet } from '../core/types';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
export interface ArenaHooks {
  /** 闯关通过主进程结算，界面只读最新快照。 */
  getSave(): import('../core/types').Save;
  playSolo(action: SoloAction): Promise<SoloReply>;
  getPet(): Pet;
  /** 广播给局域网邻居的宠物状态（等级/形态/属性/挂机状态） */
  getProfile(): Partial<Peer>;
  /** 战绩与荣誉榜只消费主进程返回的奖励。 */
  reward(reward:Reward): void;
  refreshBoard(): void;
  /** 网络回调与按钮更新后触发手机端同步，不依赖动画帧。 */
  changed():void;
  toast(msg: string): void;
  backToPanel(tab: string): void;
  /** 结算页可直接收回桌宠窗口。 */
  backToDesktop(): void;
}

export class Arena {
  private visitorColors:unknown;
  private armed=false;
  private fired=false;
  /** 锁定本场形态，避免回放或编队中读取刚更换的外观。 */
  private homeColors?:string;
  /** 始终按出战者所属一方和模板取色。陪练、首领与同种敌宠不继承我方异色。 */
  private appearance(side:number,p:BattlePet):number {
    const palette=side===this.mySide?this.homeColors??skins(this.hooks.getSave()):this.solo?undefined:this.visitorColors;
    return skinAt(palette,p.templateId);
  }
  private hooks: ArenaHooks;
  private peers: Peer[] = [];
  private visitorTitle = '';
  /** 复用当前局域网列表，不创建额外的广播或连接。 */
  neighbors(): Peer[] { return this.peers; }
  private code = '';
  // 列表跟随主进程的握手协议，避免版本升级后仍然允许挑战旧客户端。
  // 同回合号的两场比赛必须使用不同的画面版本，防止延迟点击进入下一局。
  private battleSerial=0;

  /** 仅供本机生成手机页面。网络侧不会收到种子、敌方指令或整局快照。 */
  handset(){
    return {match:this.state,side:this.mySide,serial:this.battleSerial,displayed:this.displayed,
      deadline:this.deadline,solo:this.solo,adventure:this.adventure,waiting:this.waiting||this.ended,
      invite:this.card.open?this.inviteId:null,connecting:this.connecting,protocol:this.protocol};
  }

  /** 复用桌面入口，禁止手机提供任意 IP、队伍数值或胜负。 */
  async handsetLobby(rule:Rule,peer?:Peer){
    if(this.state||this.card.open||this.connecting)return;
    this.lobby.mode=rule;
    if(!$('panelLayer').hidden&&!$('tab-arena').hidden){this.lobby.render();this.renderNeighbors();}
    if(peer){
      if(this.peers.includes(peer)&&!peer.busy)void this.challenge(peer.ip);
    }else await this.train();
  }

  /** 认输须先在手机端完成二次确认，再走原战斗指令校验。 */
  handsetForfeit(){
    if(this.state&&!this.waiting&&!this.ended)this.choose({type:'forfeit'});
  }

  private protocol = 0;
  private version = '';
  private refreshing = false;
  private connecting = false;
  // 邀请倒计时只负责展示，真正的截止时间在主进程判定。
  private inviteId = 0;
  private inviteClock = 0;
  private readonly card = $('inviteCard') as HTMLDialogElement;
  private readonly yes = $('inviteYes') as HTMLButtonElement;
  private readonly no = $('inviteNo') as HTMLButtonElement;
  private notice = '';
  private listener = '正在检查对战端口…';
  private myId = '';
  private role: 'host' | 'client' | null = null;
  private mySide: 0 | 1 = 0;
  private state: Match | null = null;
  private seed = 0;
  private remote: BattlePet | null = null;
  private local: BattlePet | null = null;
  private fx: FxPlayer;
  private theater: Theater;
  private waiting = false;
  private ended = false;
  private timers: number[] = [];
  private clock = 0;
  // 仅为界面显示保留本回合的单调时钟截止点，实际胜负由主进程裁定。
  private deadline = 0;
  readonly lobby: Lobby;
  readonly journey: Journey;
  private adventure?: ReturnType<typeof stage>;
  private intent = '';
  private outcome = '';
  private confirmUntil = 0;
  private rule: Rule = 'free';
  private solo = false;
  private botPick = 0;

  constructor(hooks: ArenaHooks) {
    this.hooks = hooks;
    this.journey = new Journey(hooks.getSave, action => void this.beginJourney(action));
    this.lobby = new Lobby(hooks.getPet, () => void this.train(),
      () => { this.notice = ''; this.renderNeighbors(); },id=>skinAt(skins(hooks.getSave()),id),
      id=>usable(hooks.getSave(),id));
    this.theater = new Theater($('bArena'));
    this.fx = new FxPlayer($('bArena'), $('fxLayer'), $('bSprite0'), $('bSprite1'));
  }

  async start(): Promise<void> {
    let id = localStorage.getItem('petarena-id');
    if (!id) { id = Math.random().toString(36).slice(2, 12); localStorage.setItem('petarena-id', id); }
    this.myId = id;
    // 先订阅再启动监听，避免漏掉程序刚启动时到达的邀请。
    window.petAPI.onMessage(msg => this.onMessage(msg));
    const pet = this.hooks.getPet();
    const info = await window.petAPI.netStart({
      id, name: pet.name, level: pet.level, templateId: pet.templateId,
      ...this.hooks.getProfile()
    });
    this.code = info.code;
    this.protocol = info.protocol;
    this.version = info.version || '';
    window.petAPI.onPeers(list => { this.peers = list; this.renderNeighbors(); this.hooks.refreshBoard(); });
    window.petAPI.onNetEnd(() => this.onNetEnd());
    window.petAPI.onNetRefresh(info2 => {
      this.refreshing = false;
      this.renderNeighbors();
      this.hooks.toast(`刷新完成，发现 ${info2.count} 位桌宠`);
    });
    // 监听为异步启动，完成后在面板显示实际状态，未监听也可主动发起挑战。
    const net = await window.petAPI.netState();
    // 只展示本机监听状态，不能将未发现好友误报为离线。
    $('lanStatus').textContent=net.listening?'局域网在线':'仅可主动连接';
    $('lanStatus').classList.toggle('offline',!net.listening);
    this.listener = net.listening ? '本机 TCP 24681 正在监听' :
      '本机无法监听 TCP 24681（' + (net.listenError || '正在启动') + '），可主动挑战或回连';
    this.peers = net.peers;
    this.hooks.refreshBoard();
    this.renderNeighbors();
  }

  /* ---------- 邻居列表 / 手动连接 ---------- */
  renderNeighbors(): void {
    const el = $('nearby');
    // 广播照常接收，离开大厅后只保留最新列表，回到大厅再创建卡片。
    if (!el || $('panelLayer').hidden || $('tab-arena').hidden) return;
    // 保留邀请码输入与焦点，自动广播不应清空输入。
    const previous = el.querySelector<HTMLInputElement>('#joinCode');
    const focused = previous && document.activeElement === previous;
    const cards = this.peers.length
      ? this.peers.map(p => {
          const form = (p.form && FORMS[p.form]) ? p.form as FormKey : 'lv1';
          const label = FORMS[form].label;
          const status = p.status || '在线';
          const versionBad = p.protocol !== this.protocol || (this.lobby.mode !== 'free' && !p.variants) ||
            (this.lobby.mode==='team'&&!p.strategy) ||
            (['team','shuffle'].includes(this.lobby.mode)&&!p.contracts);
          const availability = versionBad ? '请双方升级至 ' + this.version : p.busy ? '对战中或等待应战' :
            (p.skins&&['free','team'].includes(this.lobby.mode)?'形态加成':p.strategy?'被动与天气':'经典规则')+(p.listening?' · 可尝试直连':' · 将尝试反连');
          return `<div class="neighbor">
          <img class="nimg" src="${stageAvatar(p.templateId, form,skinAt(p.skins??p.colors,p.templateId))}" alt="">
          <div class="ninfo"><div class="nname">${escapeText(p.name)} ${p.honors?.title?`<span class="tag">${escapeText(p.honors.title)}</span>`:''} <span class="nstat${status === '挂机修炼中' ? ' idle' : ''}">${escapeText(status)}</span></div>
            <div class="nsub">Lv.${p.level} · ${escapeText(p.element || '')} · ${label} · ${p.ip}${p.fresh === false ? ' · 检测中' : ''}</div>
            <div class="nsub${versionBad || !p.listening ? ' warn' : ''}">${escapeText(p.version || '旧版')} · ${escapeText(availability)}</div></div>
          <button class="btn primary" data-ch="${p.ip}" ${this.connecting || versionBad || p.busy ? 'disabled' : ''}>挑战</button></div>`;
        }).join('')
      : `<div class="empty">暂时没有发现好友。连接同一局域网后刷新，或切换到「人机练习」。</div>`;
    el.innerHTML = `<div class="ntbar"><h3>附近桌宠 <span class="tag">UDP 自动发现</span></h3>
      <button class="btn" id="refreshPeers" ${this.refreshing ? 'disabled' : ''}>${this.refreshing ? '刷新中…' : '↻ 刷新'}</button></div>
      <p class="desc">${escapeText(this.listener)}。好友直连失败后会自动尝试反向连接。</p>
      <p role="status" class="nsub warn">${escapeText(this.notice)}</p>
      ${cards}
      <h4>邀请码直连 · 同一局域网</h4>
      <div class="card direct">
        <div class="codebox"><code id="myCode">${this.code}</code><button class="btn" id="copyCode">复制</button></div>
        <div class="codebox"><input type="text" id="joinCode" placeholder="朋友的邀请码，如 192.168.1.8:24681" style="flex:1"><button class="btn primary" id="joinBtn" ${this.connecting ? 'disabled' : ''}>连接</button></div>
        <p class="desc">复制本机邀请码发给好友，或输入对方的地址。挑战采用上方所选规则。</p>
      </div>`;
    const input = el.querySelector<HTMLInputElement>('#joinCode')!;
    input.value = previous?.value || '';
    if (focused) { input.focus({ preventScroll: true }); input.setSelectionRange(previous.selectionStart, previous.selectionEnd); }
    (el.querySelector('#refreshPeers') as HTMLButtonElement).onclick = () => this.refreshPeers();
    (el.querySelector('#copyCode') as HTMLButtonElement).onclick = () => {
      navigator.clipboard?.writeText(this.code);
      this.hooks.toast('邀请码已复制');
    };
    el.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach(b => b.onclick = () => this.challenge(b.dataset.ch!));
    (el.querySelector('#joinBtn') as HTMLButtonElement).onclick = () => {
      const v = (el.querySelector('#joinCode') as HTMLInputElement).value.trim().split(':')[0];
      if (v) this.challenge(v);
    };
  }

  /** 主动刷新：发一轮探测广播，1.2s 后结算（回调丢失也有兜底定时器恢复按钮） */
  private refreshPeers(): void {
    if (this.refreshing) return;
    this.refreshing = true;
    // 本机状态也一并同步，让对方刷新时看到我们最新的等级/形态/挂机状态
    void window.petAPI.netProfile(this.hooks.getProfile());
    this.renderNeighbors();
    void window.petAPI.netRefresh().then(r => {
      window.setTimeout(() => {
        if (!this.refreshing) return;
        this.refreshing = false;
        this.renderNeighbors();
      }, (r?.wait || 1200) + 800);
    }).catch(() => {
      this.refreshing = false;
      this.renderNeighbors();
      this.hooks.toast('刷新失败，请稍后再试');
    });
  }

  /** 倒计时不会自动接受。切回桌宠时保持原有窗口和面板状态。 */
  private countdown(seconds: number): void {
    clearInterval(this.inviteClock);
    const end = performance.now()+seconds*1000;
    const tick = () => {
      const left = Math.max(0,Math.ceil((end-performance.now())/1000));
      $('inviteTime').textContent = left+' 秒';
      if (!left) {
        clearInterval(this.inviteClock);
        this.yes.disabled = true;
      }
    };
    tick();
    this.inviteClock = window.setInterval(tick,200);
  }

  /** 隐藏卡片后浏览器恢复原焦点，不切换到大厅或战斗页。 */
  private hideInvite(): void {
    clearInterval(this.inviteClock);
    this.inviteId = 0;
    this.card.close();
  }

  /** 同一窗口内展示收发两种状态。按 Esc 等同于拒绝或撤回。 */
  private showInvite(name:string, info:string, art:string, mode:Rule, id=0): void {
    this.inviteId = id;
    $('ctxMenu').hidden = true;
    $('inviteTitle').textContent = ruleNames[mode] + (id?'邀请':'挑战');
    $('inviteName').textContent = name;
    $('inviteInfo').textContent = info;
    ($('inviteArt') as HTMLImageElement).src = art;
    $('inviteHint').textContent = id?'接受后开战，超时自动拒绝':'正在连接好友…';
    if(id&&mode==='team')$('inviteHint').textContent='我方 · '+this.lobby.roster().map(i=>pets[i].name).join(' / ');
    $('inviteTime').textContent = '';
    this.yes.hidden = !id;
    this.no.textContent = id?'拒绝':'取消挑战';
    this.no.disabled = this.yes.disabled = false;
    this.card.oncancel = event => { event.preventDefault(); this.no.click(); };
    this.no.onclick = () => void this.answerInvite(id,mode,false);
    this.yes.onclick = () => void this.answerInvite(id,mode,true);
    if (!this.card.open) this.card.showModal();
    if (id) this.countdown(30);
  }

  /** 只有明确点接受时才读取本机出战资料，成功后由主进程 ready 事件开局。 */
  private async answerInvite(id:number, mode:Rule, accept:boolean): Promise<void> {
    if (!this.card.open || id!==this.inviteId || this.no.disabled) return;
    this.no.disabled = this.yes.disabled = true;
    try {
      if (!id) { await window.petAPI.netCancelInvite(); return; }
      if (!accept) { await window.petAPI.netReject(id); return; }
      const local = toBattlePet(this.hooks.getPet(),this.myId);
      const ok = await window.petAPI.netAccept(id,local,Math.floor(Math.random()*2147483647),this.lobby.slots(mode));
      if (!ok && this.inviteId===id) {
        this.no.disabled = false;
        $('inviteHint').textContent = '应战失败，请拒绝后重试';
      }
    } catch {
      if (this.inviteId!==id) return;
      this.no.disabled = this.yes.disabled = false;
      $('inviteHint').textContent = '操作失败，请重试';
    }
  }

  /** 直连与反连共用确认流程，挑战成功前不进入战斗。 */
  private async challenge(ip: string): Promise<void> {
    if (this.connecting || this.state || this.card.open) return;
    this.connecting = true;
    this.notice = '正在连接 ' + ip + '，直连失败将自动反连…';
    this.renderNeighbors();
    this.local = toBattlePet(this.hooks.getPet(), this.myId);
    try {
      const mode = this.lobby.mode;
      const peer = this.peers.find(p=>p.ip===ip);
      this.showInvite(peer?.name||ip,peer?'Lv.'+peer.level+' · '+ip:'邀请码直连',
        peer?stageAvatar(peer.templateId,'lv50',skinAt(peer.skins??peer.colors,peer.templateId)):'yinglong.png',mode);
      const r = await window.petAPI.netChallenge(ip, this.local, mode, this.lobby.slots(mode));
      this.notice = r.ok ? '' : r.reason || '连接失败';
    } catch {
      this.notice = '宠物资料尚未同步，请稍后重试';
    } finally {
      if (!this.inviteId) this.hideInvite();
      this.connecting = false;
      if (this.notice) this.hooks.toast(this.notice);
      this.renderNeighbors();
    }
  }

  /** 练习占用本机席位，防止好友邀请打断练习。重赛沿用席位并重新抽签。 */
  private async train(replay = false): Promise<void> {
    if (this.connecting || (this.state && !replay)) return;
    if (!replay) {
      this.connecting = true;
      try {
        if (!await window.petAPI.netPractice()) return this.hooks.toast('正在连接好友，请稍后再试');
      } catch { return this.hooks.toast('无法进入练习，请重新打开游戏'); }
      finally { this.connecting = false; }
    }
    this.solo = true;
    this.mySide = 0;
    this.rule = this.lobby.mode;
    this.seed = Math.floor(Math.random() * 2147483647);
    const own = toBattlePet(this.hooks.getPet(), this.myId);
    // 接力陪练全队随机，不能沿用之前在单挑模式指定的对手。
    const id = this.rule === 'team' || this.lobby.opponent < 0 ? Math.floor(Math.random() * pets.length) : this.lobby.opponent;
    const bot = standardPet('practice', id, own.level, pets[id].name);
    // 从其余模板中无放回抽取队友，沿用其等级对应的推荐技能。
    const pool=pets.filter(p=>p.id!==id);
    const rival=this.rule==='team'?[id,...[0,1].map(()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0].id)]
      .map(templateId=>({templateId,skills:recommend(templateId,own.level)})):this.rule==='fair'?recommend(id,50):undefined;
    this.state = modeDuel(this.rule,own,bot,this.seed,this.lobby.slots(this.rule),rival,true,[skins(this.hooks.getSave()),'00000000000']);
    this.enterBattle();
    this.log('陪练已就绪，可以慢慢选招。练习不发放经验和掉落。');
  }

  /** 进入秘境、续层或选择强化。无论是否开战，同一时间只接收一次操作。 */
  async beginJourney(action: SoloAction) {
    if (this.connecting || this.state) return;
    this.connecting = true;
    try {
      const save = this.hooks.getSave();
      const r = await this.hooks.playSolo(action);
      if (!r.match || (action.type !== 'realm' && action.type !== 'tower' && action.type !== 'trial' && action.type !== 'pact' && action.type!=='forge' && action.type!=='master')) return this.journey.render();
      this.adventure = stage(action, save.expedition ?? emptyProgress(), save.pet.level,workshop(save).wins%3);
      this.state = r.match;
      this.mySide = 0; this.solo = true;
      this.intent = r.warning!;
      this.outcome = '';
      this.enterBattle();
      this.log('观察上方预警，选择技能应对。单人闯关不限时。');
    } catch { this.hooks.toast('闯关未开始，请检查对战席位和存档状态'); }
    finally { this.connecting = false; }
  }

  /** 回放已由主进程结算的步骤，提交失败时恢复按钮并保留原回合。 */
  private async playJourney(m: Match, cmd: Command) {
    try {
      const r = await this.hooks.playSolo(cmd.type==='forfeit' ? {type:'retreat'} :
        {type:'cast',turn:m.turn,slot:cmd.slot,...(this.armed?{armor:true}:{})});
      // 请求失败保留选中状态，只有主进程确认后才消耗本局开甲机会。
      if(this.armed){this.armed=false;this.fired=true;}
      this.state = r.match!;
      this.intent = r.warning ?? '';
      this.outcome = r.message ?? '';
      this.ended = this.state.winner!==null;
      if (cmd.type==='forfeit') return this.finish(false,this.outcome);
      this.playEvents(this.state,r.steps!,m.sides.map(f=>f.hp),null,0);
    } catch {
      this.waiting=false;
      this.renderSkills();
      this.log('回合提交失败，请检查存档后重试');
    }
  }

  /* ---------- 网络消息 ---------- */
  private onMessage(msg: NetMessage): void {
    if (this.solo) return;
    this.hooks.changed();
    switch (msg.t) {
      case 'waiting': {
        if (this.card.open && !this.inviteId) {
          $('inviteHint').textContent = '邀请已送达，等待对方确认';
          this.countdown(30);
        }
        break;
      }
      case 'hello': {
        const pet = msg.pet as BattlePet;
        this.visitorTitle=readHonors((msg.profile as Peer)?.honors)?.title??'';
        this.visitorColors=(msg.profile as Peer)?.skins??(msg.profile as Peer)?.colors;
        this.showInvite(pet.name, 'Lv.'+pet.level+' · '+label[pet.element]+'系', stageAvatar(pet.templateId,pet.form,skinAt(this.visitorColors,pet.templateId)),
          msg.mode as Rule, Number(msg.inviteId));
        break;
      }
      case 'inviteClosed': {
        if (this.inviteId!==msg.inviteId) break;
        this.hideInvite();
        if (msg.reason!=='decline') this.hooks.toast(msg.reason==='expired'?'挑战邀请已超时':'对方已撤回挑战或离线');
        break;
      }
      case 'accept': {
        this.visitorColors=(msg.profile as Peer)?.skins??(msg.profile as Peer)?.colors;
        this.visitorTitle=readHonors((msg.profile as Peer)?.honors)?.title??'';
        this.rule = 'free';
        this.role = 'client'; this.mySide = 1;
        this.remote = msg.pet as BattlePet;
        const seed = Number(msg.seed);
        this.seed = seed;
        // 双端支持新形态时使用主进程锁定的快照，禁止对已增幅数值二次加成。
        const fighters=msg.fighters as [BattlePet,BattlePet]|undefined;
        if(Array.isArray(msg.skins))this.homeColors=msg.skins[1];
        this.state = fighters?duel(fighters[0],fighters[1],seed):duel(this.remote, this.local!, seed);
        if((msg.profile as Peer)?.strategy===true)activate(this.state);
        this.enterBattle();
        this.log('对手接受挑战，战斗开始！');
        break;
      }
      case 'ready': {
        const [a, b] = msg.fighters as [BattlePet, BattlePet];
        this.mySide = a.id === this.myId ? 0 : 1;
        this.homeColors=Array.isArray(msg.skins)?msg.skins[this.mySide]:undefined;
        this.visitorColors=Array.isArray(msg.skins)?msg.skins[1-this.mySide]:Array.isArray(msg.colors)?msg.colors[1-this.mySide]:undefined;
        if (this.mySide===1) this.visitorTitle=this.peers.find(p=>p.id===a.id)?.honors?.title??'';
        this.role = this.mySide === 0 ? 'host' : 'client';
        this.seed = Number(msg.seed);
        this.rule = msg.mode as Rule;
        this.state = duel(a, b, this.seed);
        if(msg.strategy===true)activate(this.state,msg.teams as Pair<BattlePet[]>|undefined);
        this.enterBattle();
        this.log(this.rule==='free'?'已接受挑战，战斗开始！':ruleNames[this.rule] + ' · 本局使用临时阵容，奖励按实际等级计算。');
        break;
      }
      case 'cancel': {
        if (!this.state || this.ended) break;
        const self = msg.loser === this.mySide;
        const reason = msg.reason === 'timeout' ? '60 秒未出招，判定认输' :
          msg.reason === 'disconnect' ? '断线，判定认输' : '认输';
        this.finish(msg.loser===null ? null : !self,
          (msg.loser===null ? '双方均未出招' : (self?'我方':'对方')+reason)+' · 无经验和掉落');
        break;
      }
      case 'turn': {
        // 只播放本机主进程复核的出招，界面不能向网络上报胜负。
        if (!this.state || this.ended || msg.turn !== this.state.turn) break;
        const m = this.state;
        const before = m.sides.map(f=>f.hp);
        this.stopClock();
        const events = round(m, msg.picks as [number,number]);
        const reward = msg.reward as Reward|null;
        const gain = reward ? battleReward(this.hooks.getPet().level,reward.win) : 0;
        // 结算先入队，避免任意一方提前退出动画导致对手丢失奖励。
        if (reward) this.hooks.reward(reward);
        this.waiting = true;
        this.ended = m.winner !== null;
        // 玩家提交时已锁定按钮，回放完成再揭示补位宠物与本轮结束后的天气。
        void this.playEvents(m, events, before, reward, gain);
        break;
      }
    }
  }

  private onNetEnd(): void {
    if (this.solo || (!this.state && !this.role) || this.ended) return;
    this.hooks.toast('连接断开，本局结束');
    this.stopClock();
    this.clearTimers();
    this.leaveBattle();
  }

  /* ---------- 战斗界面 ---------- */
  private enterBattle(): void {
    if (!this.state) return;
    this.battleSerial++;
    this.hideInvite();
    this.armed=this.fired=false;
    this.homeColors??=skins(this.hooks.getSave());
    this.ended = false; this.waiting = false;
    $('ctxMenu').hidden = true;
    $('bMode').textContent = this.adventure?.title ?? ruleNames[this.rule] + (this.solo ? '  /  陪练 · ' + difficulties[this.lobby.difficulty] : '  /  好友');
    // 极窄窗口截断时仍可悬停查看完整对局名称。
    $('bMode').title=$('bMode').textContent!;
    $('bLog').textContent = '';
    $('lastAction').textContent='';
    this.toggleLog(false);
    $('showLog').onclick=()=>this.toggleLog($('bLog').hidden);
    $('panelLayer').hidden = true;
    $('petLayer').hidden = true;
    $('battleLayer').hidden = false;
    // 人机、联机和闯关共用图集，第一次入场时开始加载，后续场次复用。
    const atlas = $('spirits') as HTMLImageElement;
    if (!atlas.hasAttribute('src')) atlas.src = atlas.dataset.src!;
    $('bResult').hidden = true;
    void window.petAPI.setMode('battle');
    const f = this.state.sides;
    // 同一个 seed => 双端抽到同一个擂台，无需额外同步
    const scene = this.adventure ? SCENES[this.adventure.scene] : pickScene(this.seed);
    this.applyScene(scene);
    // 清空上一场的动作后再创建入场效果，避免被特效播放器立即取消。
    this.fx.clear(); this.theater.clear();
    // 战斗朝向强制面对面：左侧朝右、右侧朝左。
    // 形象设置里的「水平镜像」只作用于桌面态 #pet，战斗层显式固定，不受任何朝向设置影响。
    f.forEach(({pet},i)=>this.showPet(i,pet));
    this.updateHud();
    this.renderSkills();
    $('bTurn').textContent = '第 1 回合';
    // 闯关开局可能已有灼烧或护盾，保留状态栏提示。
    if (!this.adventure) $('bTip').textContent = `${scene.name} · 你是 ${f[this.mySide].pet.name} · 选一个技能出招`;
    $('bTip').title=$('bTip').textContent??'';
    // 闯关中撤退须二次点击，避免意外清空本轮强化。
    this.confirmUntil = 0;
    $('bExit').hidden = !!this.adventure;
    $('bForfeit').textContent = this.adventure ? '撤退' : '认输';
    $('bForfeit').onclick = () => {
      if (this.adventure && performance.now() >= this.confirmUntil) {
        this.confirmUntil = performance.now()+4000;
        $('bForfeit').textContent = '确认撤退？';
        this.log(this.adventure.tower?'撤退会结束本轮，保留最高纪录。4 秒内再次点击确认。':'撤退无奖励，4 秒内再次点击确认。');
        this.timers.push(window.setTimeout(()=>{ $('bForfeit').textContent='撤退'; },4000));
        return;
      }
      this.choose({type:'forfeit'});
    };
    ($('bExit') as HTMLButtonElement).onclick = () => this.leaveBattle();
    ($('bBack') as HTMLButtonElement).onclick = () => this.leaveBattle(!this.solo);
    $('bExit').textContent = this.solo ? '退出练习' : '离开对战';
    $('bAgain').textContent = this.solo ? '再练一局' : '回到对战列表';
    $('bBack').textContent = this.solo ? '回到大厅' : '回桌面';
    ($('bAgain') as HTMLButtonElement).onclick = () => this.solo ? void this.train(true) : this.leaveBattle();
    if (this.adventure) {
      $('bAgain').textContent = this.adventure.master?'返回机械进化':this.adventure.pact?'返回山海契约':this.adventure.trial?'返回异色图鉴':'返回闯关';
      $('bAgain').onclick = () => this.leaveBattle();
      $('bBack').textContent = '回桌面';
      $('bBack').onclick = () => this.leaveBattle(true);
    }
    this.startClock();
  }

  /** 应用开局抽中的擂台：背景、氛围粒子、开场横幅与角标 */
  private applyScene(sc: SceneDef): void {
    const layer = $('battleLayer');
    layer.dataset.scene = sc.id;
    layer.style.setProperty('--accent', sc.accent);
    const bg = $('sceneBg');
    bg.style.backgroundImage = `url("${sc.src}")`;
    bg.style.backgroundPosition = sc.pos;
    $('sceneTag').textContent = `${sc.name} · ${sc.en}`;
    const banner = $('sceneBanner');
    banner.innerHTML = `<b>${sc.name}</b><span>${sc.en}</span>`;
    banner.style.animation = 'none';
    void banner.offsetWidth;   // 强制重排，让每局开场横幅重新播放
    banner.style.animation = '';
    const box = $('sceneMotes');
    box.innerHTML = '';
    for (let i = 0; i < 20; i++) {
      const d = document.createElement('div');
      d.className = 'scene-mote';
      const sz = 2 + Math.random() * 4;
      d.style.cssText = `left:${Math.random() * 100}%;width:${sz}px;height:${sz}px;background:${sc.mote};` +
        `box-shadow:0 0 ${6 + sz * 2}px ${sc.mote};--drift:${(Math.random() * 80 - 40).toFixed(0)}px;` +
        `animation-duration:${(5 + Math.random() * 7).toFixed(1)}s;animation-delay:${(-Math.random() * 10).toFixed(1)}s`;
      box.appendChild(d);
    }
  }

  /** 记录回放当前画面的出战者，防止结算后补位宠物提前承受倒下者的受击动画。 */
  private displayed:BattlePet[]=[];
  private showPet(i:number,pet:BattlePet):void {
    this.displayed[i]=pet;
    const img=$('bSprite'+i) as HTMLImageElement;
    const skin=this.appearance(i,pet);
    img.src=stageAvatar(pet.templateId,pet.form,skin);
    // 换宠时清除上个队员的光环，试炼特效只在对应模板入场时触发。
    img.classList.toggle('rare-aura',skin===2);
    // 精通机铠的光效与异色光环互斥。
    img.classList.remove('machine-enter');
    if(skin===4){void img.offsetWidth;img.classList.add('machine-enter');}
    img.style.setProperty('--glow',chromas.find(c=>c.id===pet.templateId)?.color??'transparent');
    img.classList.remove('rare-arrive');
    if(skin===2){
      img.dataset.beast=String(pet.templateId);
      void img.offsetWidth;
      img.classList.add('rare-arrive');
    }
    img.style.scale=i?'1 1':'-1 1';
    const title=i===this.mySide?honors(this.hooks.getSave()).title:this.solo?'':this.visitorTitle;
    $('bName'+i).textContent=`${i===this.mySide?'我方':this.solo?'陪练':'对方'} · ${pet.name}  Lv.${pet.level}  ${label[pet.element]}系`+(title?' · '+title:'');
    const talent=$('trait'+i);
    talent.hidden=!this.state?.field;
    talent.textContent=traits[pet.templateId][0];
    talent.title=traits[pet.templateId][1];
  }

  /** 气候随结算更新，备战区可直接换宠，对手席位仅展示存活情况。 */
  private renderField():void{
    const field=this.state!.field, weather=field?.weather;
    $('climate').hidden=!field;
    $('climate').textContent=weather?`${climates[weather]}　${label[weather]}系伤害 +${weatherBonus}%　·　${field!.remaining} 回合`:'天朗气清 · 无天气加成';
    const sky=$('sky');
    if(sky.dataset.kind!==(weather??'')){
      sky.dataset.kind=weather??'';
      sky.innerHTML=weather?Array.from({length:26},(_,i)=>`<i style="left:${i*37%100}%;--altitude:${i*13%100}%;animation-delay:-${i*.31}s"></i>`).join(''):'';
    }
    const el=$('bench');
    el.hidden=!field?.teams;
    // 切回单挑时同步移除旧编队，不能让手机或键盘继续触发上局按钮。
    if(!field?.teams){el.replaceChildren();return;}
    el.innerHTML=field.teams.map((team,side)=>`<div>${team.map((f,i)=>{
      const active=field.active[side]===i, own=side===this.mySide;
      const state=!f.hp?'倒下':active?'在场':own?'换上':'后备';
      const detail=f.pet.name+' · '+state+'　'+traits[f.pet.templateId].join(' · ')+'　'+f.pet.skills.map((s,j)=>s.name+' '+f.pp[j]).join(' / ');
      return `<button data-switch="${i}" data-side="${side}" aria-pressed="${active}" title="${escapeText(detail)}" ${!own||active||!f.hp||this.waiting||this.ended?'disabled':''}>
        <img src="${stageAvatar(f.pet.templateId,f.pet.form,this.appearance(side,f.pet))}" alt=""><span><strong>${escapeText(f.pet.name)}</strong> <small>${state}</small><i style="--life:${100*f.hp/f.pet.hp}%"></i></span></button>`;
    }).join('')}</div>`).join('');
    el.querySelectorAll<HTMLButtonElement>('button:enabled').forEach(b=>b.onclick=()=>this.choose({type:'switch',slot:Number(b.dataset.switch)}));
  }

  /** 以当前精灵中心定位，缩放窗口后仍对齐宠物，装甲独立于招式画布。 */
  private ignite(){
    const el=$('bSprite0'),stage=$('bArena');
    const ring=document.createElement('i');
    ring.className='armor-ring';
    const size=Math.min(el.offsetWidth,el.offsetHeight)*1.15;
    Object.assign(ring.style,{width:size+'px',height:size+'px',left:el.offsetLeft+(el.offsetWidth-size)/2+'px',top:el.offsetTop+(el.offsetHeight-size)/2+'px'});
    stage.append(ring);
    ring.addEventListener('animationend',()=>ring.remove(),{once:true});
  }

  private renderSkills(): void {
    if (!this.state) return;
    this.hooks.changed();
    this.renderField();
    const f = this.state.sides[this.mySide];
    // 装甲独立于四个技能槽，重复点击在提交前取消选择。
    const button=$('bArmor') as HTMLButtonElement;
    button.hidden=!this.adventure?.machine||this.appearance(this.mySide,f.pet)<3;
    if(!button.hidden){
      const [,name,desc]=machines[f.pet.templateId-6],energy=Math.min(3,this.state.turn);
      button.disabled=this.waiting||this.ended||this.fired||energy<3;
      button.title=name+' · '+desc;
      button.textContent=this.fired?'机铠已使用':this.armed?'✓ 已选 · 取消':energy<3?'机铠 '+energy+'/3':'启动 '+name;
      button.setAttribute('aria-pressed',String(this.armed));
      button.onclick=()=>{this.armed=!this.armed;this.renderSkills();};
    }
    // 全部耗尽时只提供挣扎。其余情况仍展示用尽的技能，方便确认剩余次数。
    const empty = f.pp.every(v=>v===0);
    ($('bForfeit') as HTMLButtonElement).disabled = this.waiting || this.ended;
    // 仅有伤害的技能显示当前属性倍率，避免把辅助技标成克制。
    const opponent = this.state.sides[1-this.mySide].pet.element;
    $('bSkills').innerHTML = (empty?[struggle]:f.pet.skills).map((s,i)=>{
      const factor = s.power ? multiplier(s.element, opponent) : 1;
      const climate=this.state!.field&&invokes(s);
      const effect=climate?' · 召来'+climates[climate]+' 3 回合':'';
      // 小窗优先保留招式名、属性、倍率和 PP，完整数值也可通过提示查看。
      const power=s.id==='double'?'25×2':s.power||'—';
      const pp=empty?'∞':f.pp[i]+'/'+s.pp;
      const detail=`威力 ${power} · 命中 ${s.accuracy} · PP ${pp}${s.priority?' · 先制':''}`;
      return `<button class="bskill" data-slot="${empty?-1:i}" title="${escapeText(s.name+' · '+detail+'\n'+s.desc+effect)}" ${this.waiting||this.ended||(!empty&&!f.pp[i])?'disabled':''}>
        <b>${s.icon?`<img src="${s.icon}" alt="">`:''}<span class="el" style="background:${color[s.element]}">${label[s.element]}</span><span class="${s.name.length>5?'long-move':''}">${escapeText(s.name)}</span>${factor!==1?`<em class="${factor>1?'good':'weak'}">×${factor}</em>`:''}</b>
        <small><span>威力 ${power} · 命中 ${s.accuracy} · </span><span class="brief">威${power} 命${s.accuracy} </span>PP ${pp}${s.priority?' · 先制':''}</small>${climate?`<span class="call-sky">${climates[climate]}</span>`:''}</button>`;
    }).join('');
    $('bSkills').querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b => b.onclick = () =>
      this.choose({type:'skill',slot:Number(b.dataset.slot)}));
  }

  /** 双方都只能提交本回合的一次选择，失败时解除等待。 */
  private choose(cmd: Command): void {
    const m = this.state;
    if (!m || this.waiting || this.ended) return;
    this.waiting = true;
    this.renderSkills();
    // 选招后立刻标记已经提交的技能，避免误以为仍需操作。
    if(cmd.type==='skill')$('bSkills').querySelector(`[data-slot="${cmd.slot}"]`)?.classList.add('picked');
    if(this.deadline)this.drawClock();
    if (this.adventure) {
      this.confirmUntil = 0;
      $('bForfeit').textContent = '撤退';
      void this.playJourney(m,cmd);
      return;
    }
    // 练习只复用回合与回放引擎，不发送网络指令，也不走奖励写档路径。
    if (this.solo) {
      if (cmd.type === 'forfeit') return this.finish(false, '已结束本次练习 · 无经验和掉落');
      const before = m.sides.map(f => f.hp);
      const events = round(m, [cmd.type==='switch'?4+cmd.slot:cmd.slot, this.botPick]);
      this.ended = m.winner !== null;
      this.playEvents(m, events, before, null, 0);
      return;
    }
    this.log(cmd.type==='switch'?'已选换宠，等待对手…':'已出招，等待对手…');
    void window.petAPI.netSend({t:'cmd', turn:m.turn, cmd}).catch(()=>false).then(ok=>{
      if (!ok && m===this.state && !this.ended) {
        this.waiting=false; this.renderSkills(); if(this.deadline)this.drawClock(); this.log('指令未送达，请重新选择');
      }
    });
  }

  private updateHud(shown?: number[]): void {
    if (!this.state) return;
    const f = this.state.sides;
    [0, 1].forEach(i => {
      const p = shown?this.displayed[i]:f[i].pet, hp = shown?.[i] ?? f[i].hp, pct = Math.max(0, Math.round(hp / p.hp * 100));
      $('bHp' + i).textContent = `${hp} / ${p.hp}`;
      const bar = $('bBar' + i);
      (bar.firstElementChild as HTMLElement).style.width = pct + '%';
      bar.className = 'bbar' + (pct <= 25 ? ' danger' : pct <= 55 ? ' low' : '');
    });
    if (shown) return;
    // 白泽轮转属性、应龙变身后，技能倍率与立绘在同一时刻切换。
    if (this.adventure) {
      const enemy=f[1].pet;
      $('bName1').textContent=enemy.name+'   Lv.'+enemy.level+'   '+label[enemy.element]+'系';
      ($('bSprite1') as HTMLImageElement).src=portrait(this.adventure.boss,enemy.templateId,enemy.form);
    }
    $('bTip').textContent = f.map(a=>a.pet.name+' · '+(Object.entries(a.effects).map(([key,n])=>
      names[key as keyof typeof names]+(key==='shield'?a.barrier:key==='focus'?'':n)).join(' ')||'无状态')).join('　|　');
    $('bTurn').textContent = `第 ${this.state.turn} 回合`;
    // 过长的名字、称号与状态在紧凑布局中省略，悬停仍可读取全文。
    for(const id of ['bName0','bName1','bTip'])$(id).title=$(id).textContent??'';
  }

  /** 战报在独立滚动层查阅，切换显隐不干扰本回合。 */
  private toggleLog(open:boolean){
    $('bLog').hidden=!open;
    $('showLog').setAttribute('aria-expanded',String(open));
    if(open)$('bLog').scrollTop=0;
  }

  /** 截断的简报可以悬停查看，同步更新，避免重复写入相同内容。 */
  private showAction(text:string):void{
    const line=$('lastAction');
    if(line.textContent!==text)line.textContent=line.title=text;
  }

  private log(text: string): void {
    this.showAction(text);
    const el = $('bLog');
    const d = document.createElement('div');
    d.textContent = text;
    d.title = text;
    el.prepend(d);
    while (el.children.length > 80) el.lastElementChild?.remove();
  }

  /** 倒计时仅负责展示，实际判负由主进程执行，已选一方也能看到剩余等待时间。 */
  private startClock(): void {
    this.stopClock();
    if (this.adventure) {
      $('intent').textContent = this.intent;
      $('intent').hidden = false;
      $('bClock').classList.remove('urgent');
      $('bClock').textContent = '单人 · 不限时';
      return;
    }
    if (this.solo && this.state) {
      // 在玩家提交前锁定陪练出招。
      this.botPick = botSlot(this.state, this.lobby.difficulty);
      $('bClock').classList.remove('urgent');
      $('bClock').textContent = '练习 · 不限时';
      return;
    }
    this.deadline=performance.now()+60000;
    this.drawClock();
  }

  /** 按实际剩余时间唤醒，掉帧后直接显示正确读数，不做每帧重绘。 */
  private drawClock():void{
    clearTimeout(this.clock);
    const seconds=Math.max(0,Math.ceil((this.deadline-performance.now())/1000));
    const ring=$('bClock'),urgent=seconds<=10;
    ring.classList.add('timed');
    ring.classList.toggle('urgent',urgent);
    ring.style.setProperty('--arc',seconds*6+'deg');
    const stage=this.waiting?'等对方':'出招';
    ring.setAttribute('aria-label',stage+'剩余 '+seconds+' 秒');
    ring.innerHTML=`<b>${seconds}<span> 秒</span></b><small>${stage}</small>`;
    if(!seconds)this.showAction('等待裁决…');
    else if(urgent&&!this.waiting)this.showAction('请尽快出招');
    else if(!this.waiting&&seconds===60)this.showAction('请选择本回合的招式');
    if(seconds)this.clock=window.setTimeout(()=>this.drawClock(),
      Math.max(1,Math.ceil(this.deadline-performance.now()-(seconds-1)*1000)));
  }

  /** 断线、离场、结算或回放前取消上轮任务，防止读数跨回合残留。 */
  private stopClock():void{
    this.deadline=0;
    $('intent').hidden=true;
    clearTimeout(this.clock);
    $('bClock').removeAttribute('aria-label');
    $('bClock').classList.remove('timed','urgent');
    $('bClock').textContent = '';
  }

  private clearTimers(): void { this.timers.forEach(t => clearTimeout(t)); this.timers = []; }

  /** 依据本地重算的事件回放。伤害、反伤和持续治疗均跟随对应画面更新。 */
  private playEvents(m: Match, events: Step[], shown: number[], reward: Reward|null, gain: number): void {
    this.stopClock();
    this.clearTimers();
    let time = 0;
    for (const ev of events) {
      const duration = stepDuration(ev);
      this.timers.push(window.setTimeout(()=>{
        this.log(ev.log);
        // 启动装甲时显示两圈反向展开的刻度环，回放结束自动移除。
        if(ev.log.startsWith('机铠启动'))this.ignite();
        if(ev.entrant!==undefined){
          this.showPet(ev.side,m.field!.teams![ev.side][ev.entrant].pet);
          shown[ev.side]=ev.hp[ev.side];
          this.updateHud(shown);
        }
        if (ev.skill) {
          const caster=this.displayed[ev.side];
          void this.theater.play(ev.skill,ev.side,ev.missed,[1,2].includes(this.appearance(ev.side,caster))?caster.templateId:undefined);
        }
      },time));
      this.timers.push(window.setTimeout(()=>{
        if (ev.missed) this.fx.text('MISS',ev.side===0?1:0);
        for (const side of [0,1] as const) {
          const delta = ev.hp[side]-shown[side];
          if (delta<0) {
            this.fx.damage(-delta,side,ev.log.includes('暴击'));
            const p = this.displayed[side];
            if (p.form==='lv5' && !(this.adventure && side===1)) {
              const img = $('bSprite'+side) as HTMLImageElement;
              const rare=!!this.appearance(side,p);
              img.src=frameAvatar(AVATAR_TEMPLATES[p.templateId],'hit',rare);
              this.timers.push(window.setTimeout(()=>{if(this.displayed[side]===p)img.src=stageAvatar(p.templateId,p.form,rare);},220));
            }
          } else if (delta>0) this.fx.text('+'+delta,side);
          shown[side]=ev.hp[side];
        }
        this.updateHud(shown);
      },time+Math.floor(duration*.65)));
      time += duration;
    }
    this.timers.push(window.setTimeout(()=>{
      this.updateHud();
      if (m.winner!==null) {
        const win = m.winner===this.mySide;
        if (this.adventure) return this.finish(win,this.outcome);
        this.finish(win, reward ? (win?'击倒对手':'被击倒')+' · 获得 '+gain+' 经验'+
          (reward.drops.length?' · 掉落 '+describeDrops(reward.drops):'') :
          (this.solo ? '练习结束 · 无经验和掉落' : '本局无奖励'));
      } else {
        this.waiting=false; this.renderSkills(); this.startClock();
      }
    },time));
  }

  /** 结果层仅展示已经确定的结局，不触发二次奖励。 */
  private finish(win: boolean|null, message: string): void {
    this.ended = true;
    this.stopClock();
    this.clearTimers();
    this.theater.clear();
    if (win!==null) this.fx.victory(win?this.mySide:this.mySide===0?1:0);
    const icon = $('bResultIcon') as HTMLImageElement;
    icon.hidden = win===null;
    icon.src = win?'skills/victory.webp':'skills/defeat.webp';
    $('bResultTitle').textContent = win===null?'流局':win?'胜利':'失败';
    $('bResultTitle').style.color = win?'var(--orange)':'var(--sub)';
    $('bResultDesc').textContent = (this.adventure?.title ?? ruleNames[this.rule]) + ' · 第 ' + this.state!.turn + ' 回合　' + message;
    // 普通胜层可直接继续，不需要每层手动往返大厅。第三层必须回塔选择强化。
    if (this.adventure?.tower && win) {
      const progress=this.hooks.getSave().expedition!;
      if (progress.choices.length) $('bAgain').textContent='选择强化';
      else if (progress.floor<100) {
        $('bAgain').textContent='继续第 '+(progress.floor+1)+' 层';
        $('bAgain').onclick=()=>{
          this.leaveBattle();
          void this.beginJourney({type:'tower'});
        };
        $('bBack').textContent='返回挑战塔';
        $('bBack').onclick=()=>this.leaveBattle();
      }
    }
    $('bResult').hidden = false;
  }

  /** 先归还对战席位，清空回放，再按所选入口返回。 */
  private leaveBattle(desktop = false): void {
    this.stopClock();
    this.clearTimers();
    this.fx.clear(); this.theater.clear();
    $('sceneMotes').innerHTML = '';
    void window.petAPI.netLeave();
    const tab = this.adventure?.pact?'pacts':(this.adventure?.trial||this.adventure?.master)?'avatar':this.adventure ? 'expedition' : 'arena';
    this.homeColors=undefined;
    this.visitorColors=undefined;
    this.adventure = undefined;
    this.solo = false;
    this.state = null; this.remote = null; this.local = null;
    this.role = null; this.waiting = false; this.ended = false;
    $('battleLayer').hidden = true;
    $('bResult').hidden = true;
    if (desktop) this.hooks.backToDesktop();
    else this.hooks.backToPanel(tab);
  }
}

function escapeText(s: string): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return s.replace(/[&<>"']/g, c => map[c] || c);
}
