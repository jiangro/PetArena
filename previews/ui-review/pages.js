/** 好友、库存、关卡进度均为展示用数据，挑战不会发送邀请。 */
const scenes=['ember-forge','verdant-grove','astral-nexus'];
const modes=['自由对战','公平竞技','随机乱斗','三宠接力'];
function lobby(){
  return `<div class="page">${heading('对战大厅',tabs(['好友对战','人机练习'],state.play,'play'))}
  <div class="modes">${modes.map((s,i)=>button('mode:'+i,art('scenes/'+scenes[[2,1,0,2][i]]+'.webp')+petArt([6,13,7,9][i])+`<b>${s}</b><small>${['按养成属性','统一 50 级','随机宠物与招式','3 对 3'][i]}</small>`,state.mode===i?'selected':'')).join('')}</div>
  <div class="lineup">${petArt(state.pet,skin())}<div><small>我方出战</small><b>${current().name}　Lv.50</b></div>
  ${state.mode===3?petArt(state.pet===7?6:7)+petArt(state.pet===8?9:8):skills().map(m=>art(m.icon)).join('')}
  ${link('page:look','更换宠物')}</div>
  ${title(state.play?'选择陪练':'附近好友',state.play?'':link('connect','邀请码直连'))}
  <div class="friends">${[7,10,8].map((id,i)=>`<div>${petArt(id)}<div><b>${state.play?data.list[id].name:['山间客','小梨','听风'][i]}</b><small>${data.list[id].name}　Lv.${state.play?50:[50,46,38][i]}</small></div>${chip(data.list[id])}
  <small>${!state.play&&i===2?'对战中':'<b class="dot"></b> 在线'}</small>${button(!state.play&&i===2?'busy':state.play?'practice:'+id:'invite:'+id,state.play?'练习':i===2?'忙碌':'挑战',!state.play&&i===2?'disabled':'primary')}</div>`).join('')}</div></div>`;
}
function quest(){
  const sets=[data.realms,[{title:'挑战塔',name:'烛龙',scene:2,tip:'每三层选择一次强化，胜利后自动保存进度。击败第 100 层烛龙获得逆鳞。'}],data.gates.map(g=>({title:g.name,name:g.enemy,scene:0,tip:g.hint}))];
  const list=sets[state.tab], r=list[state.realm],id=state.tab===2?data.gates[state.realm].id:state.tab===1?12:[10,11,9,7,13,6,12][state.realm];
  return `<div class="page">${heading('独自闯关',tabs(['秘境','挑战塔','机关城'],state.tab,'tab'))}
  <div class="missions"><div>${list.map((a,i)=>button('realm:'+i,`<small>${('0'+(i+1)).slice(-2)}</small>${a.title}${ico('right',15)}`,i===state.realm?'selected':'')).join('')}</div>
  <section><div class="scenery">${art('scenes/'+scenes[r.scene]+'.webp')+petArt(id)}<h1>${r.title}</h1><span>${state.tab===1?'最高纪录 · 100 层':r.name}</span></div>
  <div class="missioninfo">${state.tab===0?tabs(['普通','困难','噩梦'],state.level,'level'):title(state.tab===1?'挑战塔 · 100 层':data.gates[state.realm].part)}
  <p>${r.tip}</p><div class="row">${state.tab===0?itemArt([data.gear[state.realm].id])+data.gear[state.realm].name:state.tab===1?'登顶奖励 · 烛龙逆鳞':'胜利奖励 · '+data.gates[state.realm].part}${button('mission','开始挑战','primary')}</div></div></section></div></div>`;
}
function other(){
  if(state.page==='pact'){
    const p=data.list[state.legend];
    return `<div class="page">${heading('神兽契约',button('page:bag','查看道具','outline'))}
    <div class="roster">${data.list.slice(12).map(q=>button('legend:'+q.id,petArt(q.id)+q.name,q===p?'selected':'')).join('')}</div>
    <div class="feature">${petArt(p.id)}<section>${title(p.name,chip(p))}<b>契约试炼 · ${p.legend.trial}</b><p>${p.legend.hint}</p><p>信物　${p.legend.item}</p>${button('pactinfo','查看签约条件','primary')}</section></div></div>`;
  }
  if(state.page==='idle')return `<div class="page">${heading('挂机修炼')}<div class="feature idle">${petArt(state.pet,skin())}<section>${title('修炼圆满')}<b>${current().name}　Lv.50</b><p>已达到等级上限，可继续挑战秘境、挑战塔和机关城。</p>${button('page:journey','前往闯关','primary')}</section></div>
    ${title('修炼规则')}<p>每 5 秒积累 1 点经验。离线最多补算 2 小时，饱食度不足时暂停修炼。</p></div>`;
  return `<div class="page">${heading('游戏设置')}${title('桌面显示')}
    <div class="setting">桌宠置顶${button('top',state.top?'已开启':'已关闭',state.top?'primary':'outline')}</div>
    <div class="setting">不透明度<input type="range" min="30" max="100" value="${state.opacity}" aria-label="不透明度"><b id="opacity">${state.opacity}%</b></div>
    <div class="setting">游戏音效${button('sound',state.sound?'已开启':'已关闭',state.sound?'primary':'outline')}</div>
    ${title('关于预览')}<p>基于桌宠擂台 v2.10.2 制作。所有操作仅用于查看布局，刷新后重置。不会读写正式存档或连接好友。</p>${button('reset','重置预览','outline')}</div>`;
}
/** 对战台保留双方生命、天气和技能。完整战报通过浮层查阅。 */
function combat(){
  const p=current(),q=data.list[state.foe],m=skills()[state.skill];
  const side=(o,i)=>{
    const max=attr(o,'hp',i?0:skin()),hp=Math.round(max*(i?.61:.82));
    return `<div class="hp"><div><b>${o.name}</b>${chip(o)}<small>Lv.50</small><strong>${hp} / ${max}</strong></div><div class="track"><i style="width:${100*hp/max}%"></i></div><span>${o.talent[0]}</span></div>`;
  };
  const weather=[p,q].find(o=>o.id===6);
  return `<div class="battle"><div class="field" style="background-image:url(${images['scenes/astral-nexus.webp']})">
  <div class="combatants">${side(p,0)}${turn.timed?clockFace():'<div class="round">第 <b>3</b> 回合</div>'}${side(q,1)}</div>
  ${weather&&turn.round===3?`<span class="weather">${ico('rain',16)} 暴雨　水系 +20%　·　1 回合</span>`:''}
  ${petArt(p.id,skin(),'fighter left')+petArt(q.id,0,'fighter right')}</div>
  <div class="commands"><div class="msg">${button('log',ico('book',16)+' 战报','link')}<span id="turnHint" role="status">${turn.timed?turnHint():m?m.name+'　'+m.desc:'请选择本回合的招式'}</span>${button('back',turn.timed?'退出预览':'退出练习','link')}</div>
  <div class="skills">${skills().map((s,i)=>skillRow(s,i,true)).join('')}</div></div></div>`;
}
function modal(){
  const [type,id]=state.modal.split(':'),m=skills()[+id];
  let name='',body='';
  if(type==='info'){
    name=m.name; body=`<div class="moveinfo">${art(m.icon)}<b>${data.label[m.element]}系　威力 ${m.power||'—'}　命中 ${m.accuracy}　PP ${m.pp}</b></div><p>${m.desc}</p>${button('loadout','调整配招','primary')}`;
  }else if(type==='loadout'){
    name='调整配招';body=`<p>先选出战位置，再选择替换的技能。</p>${tabs(skills().map(s=>s.name),state.slot,'slot')}<div class="moves available">${current().moves.map((s,i)=>button('replace:'+i,art(s.icon)+s.name+(skills().includes(s)?ico('check',14):''),'move')).join('')}</div>`;
  }else if(type==='invite'){
    name='发起挑战';body=`<p>向 ${data.list[id].name} 的主人发起${modes[state.mode]}邀请，对方同意后进入对战。</p><small>审核稿不会发送邀请</small><br><br>${button('fight:'+id,'预览对战台','primary')}`;
  }else if(type==='gift'||type==='connect'){
    name=type==='gift'?'兑换码':'邀请码直连';
    body=`<p>此处只展示输入布局，无需输入真实号码。</p><textarea readonly placeholder="粘贴完整${name}"></textarea>${button('dismiss',type==='gift'?'预览奖励':'连接好友','primary')}`;
  }else{
    const content={
      log:['对战记录','第 '+turn.round+' 回合　'+(turn.timed?turnHint():'人机练习不限时')+'<br>第 '+(turn.round-1)+' 回合　双方完成出招。'],
      honors:['荣誉榜','本机与附近好友的战绩排名将在此展示。'],
      busy:['好友对战中','好友结束当前对战后才能接受挑战。'],
      mission:['闯关预览','审核稿不会开始真实挑战或发放奖励。可用下方「查看对战」预览选招布局。'],
      use:['物品操作','当前为布局预览，不会消耗物品或写入存档。'],
      full:['已吃饱','饱食度低于 80 时可以继续喂食。'],
      pactinfo:['签约条件','收集信物后参加契约试炼，也可使用神兽召唤符开放试炼，或使用至尊神兽召唤符直接签约。'],
      evo:['进化条件',state.look===1?'吞噬一枚烛龙逆鳞，永久解锁这只异兽的异色形态。':'满级后消耗齿轮组、灵能炉心、合金甲片各 1 件，为当前异兽装配机铠。'],
      close:['收起面板','游戏中将返回桌宠。当前只预览面板和对战布局。']
    }[type];
    name=content[0];body=`<p>${content[1]}</p>${button('dismiss','知道了','primary')}`;
  }
  return `<div class="veil"><section class="dialog">${title(name,button('dismiss',ico('close'),'','关闭'))}${body}</section></div>`;
}
