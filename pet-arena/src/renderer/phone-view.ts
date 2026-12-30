/** 手机端按当前可见场景生成轻量 HTML。所有不可信的名字和战报均按纯文本输出。 */
import type {Save} from '../core/types';
import {stageAvatar,FORMS} from '../core/forms';
import {formOf,stats,expToNext,MAX_LEVEL} from '../core/pet';
import {skillsFor,pets,label,struggle} from '../core/catalog';
import {traits} from '../core/strategy';
import {skinAt,skins,boost,workshop,machines,gates} from '../core/mecha';
import {chromas,bookOf} from '../core/chroma';
import {usable} from '../core/pacts';
import {FOODS} from '../core/foods';
import {realms,ranks,emptyProgress,prize,towerEnemy,blessings} from '../core/expedition';
import {SCENES} from '../core/scenes';
import {ruleNames,type Rule} from '../core/modes';
import {catalogue,tendencyText} from './backpack';
import {portrait} from './journey';
import type {Arena} from './arena';
import {icon} from './phone-art';

const el=(id:string)=>document.getElementById(id)!;
const esc=(text:string)=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const txt=(id:string)=>esc(el(id).textContent||'');
// 只允许相对于游戏公开目录的图片路径，拒绝外部来源。
function img(src:string){
  return /^[\w/-]+\.(webp|png|svg)$/.test(src)?`<img src="/${src}" alt="">`:'';
}
const btn=(a:string,label:string,c='',enabled=true)=>`<button ${enabled?'data-a="'+a+'"':'disabled'} class="${c}">${label}</button>`;
const title=(t:string,r='')=>`<h3><i></i>${t}<small>${r}</small></h3>`;
const seg=(names:readonly string[],sel:number,a:string,max=99)=>`<div class="seg">${names.map((n,i)=>btn(a+':'+i,n,i===sel?'sel':'',i<=max)).join('')}</div>`;
const tabs=[['pet','宠物'],['bag','背包'],['journey','闯关'],['fight','对战'],['skin','形象']];
const groups=['食物','材料','装备','宝箱','称号'];
const rules:Rule[]=['free','fair','shuffle','team'];
const picture=(id:number,s:Save,skin=0)=>stageAvatar(id,formOf(s.pet),skin);
const worn=(s:Save,id:number)=>skinAt(skins(s),id);
const skinName=(id:number,n:number)=>n>=3?machines[id-6][0]:n?chromas.find(c=>c.id===id)!.name:pets[id].name;
/** 抽屉展开时只允许操作抽屉内的按钮。 */
function sheet(name:string,body:string,close=true){
  return `<div class="shade"><article role="dialog" aria-label="${name}"><div class="handle"></div><div class="inline"><h2>${name}</h2>${close?btn('close',icon('close'),'x'):''}</div>${body}</article></div>`;
}
function grid(items:{image:string;count:number;name:string}[],a:string,choice=-1){
  return `<div class="grid">${items.map((item,i)=>btn(a+':'+i,`<div>${img(item.image)}<small>×${item.count}</small></div>${item.name}`,i===choice?'on':'')).join('')}</div>`;
}
/** 仅暴露玩法入口，手机不能指定存档、获奖数量或契约解锁动作。 */
export interface PhoneHooks {
  read():Save;
  arena:Arena;
  busy():boolean;
  feed(id:string):Promise<boolean>;
  idle():Promise<boolean>;
  wear(id:number,skin:number):Promise<boolean>;
}

/** 每次新授权新建视图，页签和浏览中的形象不写入玩家档案。 */
export class PhoneView{
  page='pet';
  overlay='';
  private group=0;
  private choice=0;
  private view=0;
  private tint=0;
  private realm=0;
  private rank=0;
  private route=0;
  private rule=0;
  private modalKey='';
  private peers:string[]=[];
  constructor(private hooks:PhoneHooks){}
  /** 只有显示出来的指令可以执行，索引来自本机图鉴或本轮指令槽。 */
  render(){
    const a=this.hooks.arena.handset(),s=this.hooks.read(),p=s.pet;
    const key=a.match?'battle'+a.serial:a.invite!==null?'invite'+a.invite:'panel';
    if(key!==this.modalKey){this.overlay='';this.modalKey=key;}
    if(a.match)return this.battle()+this.dialog(s);
    const name=['桌宠擂台','我的背包','独自闯关','对战大厅','形象图鉴'][tabs.findIndex(t=>t[0]===this.page)];
    const content=this.page==='skin'?this.wardrobe(s):this.page==='bag'?this.bag(s):this.page==='journey'?this.journey(s):this.page==='fight'?this.lobby(s):this.home(s);
    // 邀请抢占普通页，结束后恢复手机端原有位置，不强行切桌面标签。
    const header=`<header>${img('yinglong.png')}<h2>${name}</h2>${btn('device','<i></i>电脑已连接 '+icon('right'),'device')}</header>`;
    const body=`<section data-page="${this.page}" data-pet="${p.templateId}">${content}</section><nav>${tabs.map(([id,n])=>btn(id,icon(id)+n,id===this.page?'sel':'')).join('')}</nav>`;
    return header+body+(a.invite!==null?this.invitation(a.invite):this.dialog(s));
  }
  private home(s:Save){
    const p=s.pet,id=p.templateId,mode=worn(s,id),base=boost(stats(p),mode),moves=skillsFor(p);
    const detail=p.level===MAX_LEVEL?'已满级':'经验 '+p.exp+' / '+expToNext(p.level);
    return `<div class="hero"><div class="name"><h1>${skinName(id,mode)}</h1><span class="type">${label[p.element]}系</span> Lv.${p.level}
      <p>${FORMS[formOf(p)].label.split(' ')[1]}${mode>=3?' · 机铠 +10%':mode?' · 异色 +5%':''}</p><small>${detail}</small></div>
      <div class="beast">${img(picture(id,s,mode))}</div>${btn('skin',icon('swap')+' 切换','switch')}
      ${btn('trait',icon('spark')+traits[id][0]+icon('right'),'trait')}</div>
      <div class="paper"><div class="stats">${(['hp','atk','def','spd'] as const).map((k,i)=>`<div>${icon(k)}${['生命','攻击','防御','速度'][i]}<b>${base[k]}</b></div>`).join('')}</div>
      ${title('日常养成','亲密度　'+p.intimacy)}
      <div class="inline">饱食度 <strong>${p.satiety} / 100</strong></div><div class="track"><i style="width:${p.satiety}%"></i></div>
      <div class="pair">${btn('feed',icon('food')+'喂食','primary')}${btn('idle',icon('idle')+(s.idle?.active?'挂机中':'挂机'))}</div>
      ${title('出战技能','点按查看详情')}<div class="skillrow">${moves.map((m,i)=>btn('skill:'+i,img(m.icon)+m.name)).join('')}</div></div>`;
  }
  private items(s:Save){
    return catalogue(s).filter(item=>item.group===groups[this.group]&&item.count>0);
  }
  private bag(s:Save){
    const items=this.items(s);
    return `<div class="pad"><div class="banner">${img('items/chest.webp')}<small>山海行囊</small><h1>我的背包</h1>${img('items/crystal.webp')} 灵晶　<b>${catalogue(s).find(x=>x.id==='crystal')!.count}</b></div>
      ${seg(groups,this.group,'group')}${title(groups[this.group],items.length+' 种')}${items.length?grid(items,'item'):'<p>此分类还没有物品</p>'}</div>`;
  }
  /** 原色只列出可上场模板，其他形态还需本只已进化。 */
  private wardrobe(s:Save){
    const t=this.tint;
    const ids=pets.map(p=>p.id).filter(i=>usable(s,i)&&(t===0|| (t===1?!!bookOf(s).beasts[i]:s.pet.level===50&&!!workshop(s).beasts[i])));
    if(!ids.includes(this.view))this.view=ids[0]??-1;
    const id=this.view,mode=[0,1,3][t];
    const current=id===s.pet.templateId&&[0,1,1,2,2][worn(s,id)]===t;
    const start=`<div class="pad">${seg(['原色','异色 +5%','机铠 +10%'],t,'tint')}`;
    if(id<0)return start+'<p>暂无可出战的已解锁形象，请先在电脑端完成进化。</p></div>';
    return start+`<div class="portrait">${img(picture(id,s,mode))}<h2>${skinName(id,mode)}</h2><small>${label[pets[id].kind]}系　·　Lv.${s.pet.level}　·　${traits[id][0]}</small></div>
      ${btn('wear',current?icon('check')+' 当前出战':'切换为'+skinName(id,mode),'primary full',!current)}
      ${title('形象图鉴','可出战 '+ids.length+' 只')}<div class="roster">${ids.map(i=>btn('view:'+i,img(picture(i,s,mode))+pets[i].name,i===id?'on':'')).join('')}</div></div>`;
  }
  private journey(s:Save){
    const p=s.expedition??emptyProgress(),lv=s.pet.level;
    let content=`<div class="pad">${seg(['山海秘境','挑战塔','机关城'],this.route,'route')}`;
    const scene=(n:number,art:string,sub:string,name:string,d:string,hint:string)=>`<div class="scene" style="--scene:url(/${SCENES[n].src})">${img(art)}<small>${sub}</small><h1>${name}</h1><b>${d}</b><p>${hint}</p></div>`;
    if(this.route===1){
      const end=p.floor===100,n=Math.min(100,p.floor+1),f=towerEnemy(n,lv);
      content+=scene(f.scene,portrait(f.boss,f.id),'最高纪录 '+p.best+' 层',end?'已登顶':'第 '+n+' 层',f.name+' Lv.'+f.level,'败退重开，保留最高纪录。');
      content+=p.choices.length?title('选择强化')+p.choices.map((k,i)=>btn('bless:'+i,blessings[k][0]+' · '+blessings[k][1],'full')).join(''):
        btn(end?'restart':'tower',end?'重开挑战':'挑战第 '+n+' 层','primary full');
    }else if(this.route===2){
      const w=workshop(s),i=w.wins%3,g=gates[i];
      content+=scene(i===0?2:0,stageAvatar(g.id,'lv50'),'机关城 · 第 '+(Math.floor(w.wins/3)+1)+' 轮',g.name,g.enemy,g.hint)+title('胜利奖励',g.part+' ×1')+btn('forge','挑战守卫','primary full');
    }else{
      const i=this.realm,r=realms[i],cleared=p.cleared[i];
      this.rank=Math.min(this.rank,cleared);
      const reward=prize(i,this.rank,lv);
      content+=scene(r.scene,portrait(i,r.id),'秘境　0'+(i+1)+' / 07',r.title,r.name+' · '+r.trait,r.tip)+
        `<div class="strip">${realms.map((q,j)=>btn('realm:'+j,img(portrait(j,q.id)),i===j?'on':'').replace('<button','<button aria-label="'+q.title+'"')).join('')}</div>
        ${title('选择难度','普通推荐 Lv.'+r.level)}${seg(ranks,this.rank,'rank',cleared)}
        <div class="reward">${img('foods/'+r.food+'.webp')}<div><b>首通奖励</b><p>${this.rank<cleared?'已领取，重复挑战无奖励':reward.text+' · '+reward.loot}</p></div></div>
        ${btn('solo',icon('fight')+' 挑战首领','primary full')}`;
    }
    return content+'</div>';
  }

  /** 邀请编号和出战者绑定，过期的接受按钮无法应答下一份邀请。 */
  private invitation(id:number){
    return sheet(txt('inviteTitle'),`<div class="invite" data-invite="${id}">${img(el('inviteArt').getAttribute('src')||'')}<h2>${txt('inviteName')}</h2><p>${txt('inviteInfo')}</p></div>
      <p>${txt('inviteHint')}</p><div class="pair">${btn('reject',txt('inviteNo'),'',!el('inviteNo').matches(':disabled'))}
      ${id?btn('accept','接受挑战','primary',!el('inviteYes').matches(':disabled')):''}</div>`,false);
  }
  private lobby(s:Save){
    const arena=this.hooks.arena,mode=rules[this.rule],id=s.pet.templateId;
    const peers=arena.neighbors();
    this.peers=peers.map(p=>p.ip);
    const team=mode==='team'?arena.lobby.roster().map(i=>pets[i].name).join(' / '):pets[id].name+' Lv.'+s.pet.level;
    return `<div class="pad">${title('我的出战')}<div class="reward">${img(picture(id,s,worn(s,id)))}<div><b>${team}</b><p>${mode==='team'?'沿用电脑编队':traits[id][0]}</p></div>${btn('skin','更换'+icon('right'))}</div>
      ${title('对战模式')}<div class="modes">${rules.map((n,i)=>btn('mode:'+i,img(stageAvatar([7,6,10,9][i],'lv50'))+ruleNames[n],i===this.rule?'sel':'')).join('')}</div>
      ${btn('train','人机练习 · '+ruleNames[mode],'primary full')}
      ${title('附近桌宠',peers.length+' 位')}${peers.map((p,i)=>{
        const compatible=p.protocol===arena.handset().protocol&&(mode==='free'||p.variants)&&
          (mode!=='team'||p.strategy)&&(mode==='free'||mode==='fair'||p.contracts);
        return `<div class="reward" data-player="${esc(p.id||p.ip)}">${img(stageAvatar(p.templateId,'lv50'))}<div><b>${esc(p.name)}</b><p>Lv.${p.level}</p></div>${btn('duel:'+i,!compatible?'请升级':p.busy?'忙碌中':'挑战','',!!compatible&&!p.busy)}</div>`;
      }).join('')||'<p>等待同一局域网的好友上线。</p>'}</div>`;
  }
  /** 读取桌面已显示的生命值及立绘，避免提前泄露回放结束后的结果。 */
  private battle(){
    const a=this.hooks.arena.handset(),m=a.match!,side=a.side,other=1-side,f=m.sides[side];
    const hud=(i:number)=>{
      const p=a.displayed[i],hp=txt('bHp'+i);
      return `<div class="hud ${i===side?'':'foe'}"><b>${esc(p.name)}</b><small>Lv.${p.level}</small><div class="track"><i style="width:${Math.max(0,Math.round(100*parseInt(hp)/p.hp))}%"></i></div>${hp}</div>`;
    };
    const scene=SCENES.find(x=>x.id===el('battleLayer').dataset.scene)??SCENES[0];
    const art=(i:number)=>img(el('bSprite'+i).getAttribute('src')||'');
    const empty=f.pp.every(n=>!n),moves=empty?[struggle]:f.pet.skills;
    const armor=el('bArmor') as HTMLButtonElement;
    const reserve=el('bench').hidden?[]:Array.from(el('bench').querySelectorAll<HTMLButtonElement>(`[data-side="${side}"]`));
    const stage=a.deadline?(a.waiting?'等对方':'出招'):a.solo?'不限时':'回放';
    const info=!el('intent').hidden?txt('intent'):!el('climate').hidden?txt('climate'):'';
    const header=`<header>${btn('log',icon('book')+' 战报')}<b>${txt('bMode').replace('桌宠擂台 · ','')}</b>${btn('device',icon('pc'))}</header>`;
    const result=!el('bResult').hidden;
    const summary=result?`<div class="result"><h2>${txt('bResultTitle')}</h2><p>${txt('bResultDesc')}</p>${btn('back','返回','primary full')}</div>`:
      `<div class="inline"><b>${a.waiting?(a.deadline?'已出招，等待对方…':txt('lastAction')):'请选择本回合的招式'}</b>${btn('exit',txt('bForfeit'),'',!a.waiting)}</div>
      ${reserve.length||!armor.hidden?`<div class="bench">${reserve.map((b,i)=>btn('switch:'+i,img(b.querySelector('img')!.getAttribute('src')!)+`<span>${esc(b.innerText)}</span>`,'',!a.waiting&&!b.disabled)).join('')}${armor.hidden?'':btn('armor',txt('bArmor'),'',!armor.disabled&&!a.waiting)}</div>`:''}
      <div class="skills">${moves.map((m,i)=>btn('cast:'+(empty?'0':i),img(m.icon||'skills/tackle.webp')+`<span><b>${m.name}</b><small>${m.power?'威力 '+m.power:'辅助'}　PP ${empty?'∞':f.pp[i]}</small></span>`,'',!a.waiting&&(empty||f.pp[i]>0))).join('')}</div>`;
    return `<div class="war" data-match="${a.serial}-${m.turn}" style="--battle:url(/${scene.src})">${header}
      <div class="arena"><div class="hudline">${hud(side)}<div id="clock" style="--angle:360deg"><b>${a.deadline?'':a.solo?'∞':'·'}</b>${stage}</div>${hud(other)}</div>
      <div class="weather">${txt('bTurn')} ${info?' · '+info:''}</div><div class="combatants">${art(side)}<b>VS</b>${art(other)}</div></div>
      <div class="orders">${summary}<footer>${icon('pc')} 与电脑同步　·　${scene.name}</footer></div></div>`;
  }
  /** 明确展示消费条件；材料与背包装备只提供查看，解锁仍由电脑版完成。 */
  private dialog(s:Save){
    const p=s.pet,[k,v]=this.overlay.split(':'),i=Number(v);
    if(k==='device')return sheet('设备连接','<p>当前手机已获电脑授权。关闭页面或断开后请重新扫码。</p>'+btn('unlink','断开连接','full'));
    if(k==='trait')return sheet(traits[p.templateId][0],'<p>'+traits[p.templateId][1]+'</p>');
    if(k==='skill'){
      const m=skillsFor(p)[i];
      if(m)return sheet(m.name,img(m.icon)+`<p>${m.desc}</p><p>命中 ${m.accuracy} · PP ${m.pp}</p>`);
    }
    if(k==='item'){
      const item=this.items(s)[i];
      if(item)return sheet(item.name,img(item.image)+`<p>${item.quality} · 持有 ${item.count}</p><p>${item.detail}</p><p>${item.source}</p>`);
    }
    if(k==='idle'){
      const active=s.idle?.active,full=p.level===MAX_LEVEL;
      return sheet('挂机修炼',`<p>${full?'已满级，挂机修炼结束。':active?p.satiety<10?'饱食不足，已暂停':'正在修炼':'每 5 秒积累 1 点经验，饱食不足 10 时暂停。'}</p>`+
        (full?btn('journey','前往闯关','primary full'):btn(active?'stop':'start',active?'结束挂机':'开始挂机','primary full',!!active||p.satiety>=10)));
    }
    if(k==='feed'){
      const f=FOODS[this.choice],n=s.inventory?.[f.id]||0;
      return sheet('喂食',`<div class="foodline">${img('foods/'+f.id+'.webp')}<div><h2>${f.name}</h2><p>饱食度 ${p.satiety}/100　+15 · 亲密度 +1</p><small>${tendencyText(f)} · ${p.level===50?'已满级':'经验 +'+f.exp}</small></div></div>
      ${grid(FOODS.map(x=>({image:'foods/'+x.id+'.webp',name:x.name,count:s.inventory?.[x.id]||0})),'pick',this.choice)}
      ${btn('serve',p.satiety>=80?'已吃饱':n?'喂食一份　·　剩余 '+n+' 份':'库存不足','primary full',n>0&&p.satiety<80)}`);
    }
    if(k==='exit'&&el('bResult').hidden)return sheet('确认离开本局？','<p>认输或撤退没有奖励，挑战塔撤退还会结束本轮挑战。</p>'+btn('forfeit','确认退出','full',!this.hooks.arena.handset().waiting));
    if(k==='log')return sheet('战报',Array.from(el('bLog').children,d=>'<p>'+esc(d.textContent||'')+'</p>').join(''));
    return '';
  }
  /** 只处理当前画面的操作码，所有消费与对战均复用电脑版的受限入口。 */
  async press(action:string){
    const [k,v]=action.split(':'),i=Number(v),s=this.hooks.read(),arena=this.hooks.arena;
    const a=arena.handset();
    if(tabs.some(t=>t[0]===k)){
      this.page=k;this.overlay='';
      if(k==='skin'){this.view=s.pet.templateId;this.tint=[0,1,1,2,2][worn(s,this.view)];}
      return;
    }
    switch(k){
      case 'close':this.overlay='';return;
      case 'item':if(!this.group){this.choice=FOODS.findIndex(x=>x.id===this.items(s)[i].id);this.overlay='feed';return;}
        this.overlay=action;return;
      case 'feed':case 'idle':case 'skill':case 'trait':case 'device':case 'exit':case 'log':this.overlay=action;return;
      case 'pick':this.choice=i;return;
      case 'group':this.group=i;return;
      case 'tint':this.tint=i;return;
      case 'view':this.view=i;return;
      case 'route':this.route=i;return;
      case 'realm':this.realm=i;this.rank=0;return;
      case 'rank':this.rank=i;return;
      case 'mode':this.rule=i;return;
      case 'start':case 'stop':
        if(!await this.hooks.idle())throw Error();
        this.overlay='';return;
      case 'serve':
        if(!await this.hooks.feed(FOODS[this.choice].id))throw Error();
        this.overlay='';return '喂食成功';
      case 'wear':
        if(!await this.hooks.wear(this.view,[0,1,3][this.tint]))throw Error();
        this.page='pet';return '形象已切换';
      case 'solo':return arena.beginJourney({type:'realm',index:this.realm,rank:this.rank});
      case 'tower':case 'restart':case 'forge':return arena.beginJourney({type:k});
      case 'bless':return arena.beginJourney({type:'bless',key:s.expedition!.choices[i]});
      case 'train':return arena.handsetLobby(rules[this.rule]);
      case 'duel':{
        const peer=arena.neighbors().find(p=>p.ip===this.peers[i]);
        if(peer)return arena.handsetLobby(rules[this.rule],peer);
        throw Error();
      }
      case 'accept':case 'reject':el(k==='accept'?'inviteYes':'inviteNo').click();return;
      case 'cast':{
        const button=el('bSkills').querySelectorAll<HTMLButtonElement>('[data-slot]')[i];
        if(!button||button.disabled||a.waiting)throw Error();
        button.click();return;
      }
      case 'switch':el('bench').querySelector<HTMLButtonElement>(`[data-side="${a.side}"][data-switch="${i}"]`)?.click();return;
      case 'armor':el('bArmor').click();return;
      case 'back':el('bBack').click();return;
      case 'forfeit':this.overlay='';arena.handsetForfeit();return;
    }
  }
}
