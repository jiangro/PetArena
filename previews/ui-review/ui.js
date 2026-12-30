/** 审核稿只操作页面内的示例状态。刷新即重置，不注册游戏桥接、存储或网络事件。 */
const $=s=>document.querySelector(s), game=$('#game');
document.body.style.setProperty('--land','url('+landscape()+')');
const art=(file,cls='')=>`<img src="${images[file]}" alt="" draggable="false" class="${cls}">`;
const petArt=(id,mode=0,cls='')=>art('avatars/'+['','chroma/','armor/'][mode]+data.list[id].key+'-lv50.webp',cls);
const paths={
  pet:'M7 11c-2-7 3-8 3-3 0 3-2 4-3 3ZM14 8c0-5 5-4 3 3-1 1-3 0-3-3ZM5 15c-3 1-5-5-2-5 2 0 4 4 2 5ZM19 15c3 1 5-5 2-5-2 0-4 4-2 5ZM6 19c0-3 4-7 6-7s6 4 6 7-4 1-6 1-6 2-6-1Z',
  feed:'M3 12h18c-1 6-4 8-9 8s-8-2-9-8ZM8 22h8M7 9c-4-3 3-4 0-7M12 9c-4-3 3-4 0-7M17 9c-4-3 3-4 0-7',
  bag:'M5 10a7 7 0 0 1 14 0v10H5ZM9 4a3 3 0 0 1 6 0M5 12H2v7h3m14-7h3v7h-3M8 20v-7h8v7M9 9h6',
  idle:'M19 15a9 9 0 0 1-11-12 9.3 9.3 0 1 0 11 12ZM16 2l1.5 4L22 8l-4.5 1.5L16 14l-1.5-4.5L10 8l4.5-2Z',
  journey:'M2 19 10 5l4 7 3-5 6 12H2ZM6 12l3 1 2-2 3 2M10 5V2h5l-1 1.7L15 5h-5',
  arena:'M3 2l5 1 12 14-3 3L3 7ZM14 20l6-6M19 19l3 3M13.5 8l4-5 4-1-1 5-4.5 4M10 15l-6 6M4 15l5 5M2 22l3-3',
  pact:'M12 2 3 7v6l9 9 9-9V7ZM3 7l9 4 9-4M12 11v11M8 5l8 4',
  look:'M3 4l5 3 4-2 4 2 5-3v10l-4 5-5 2-5-2-4-5ZM6 11l4 2m8-2-4 2M11 16h2',
  settings:'M9 3 10 1.8h4L15 4l2 .8 2.4-.5 2.2 3.6L20 10v4l1.6 2-2.2 3.6-2.4-.4-2 .8-1 2.2h-4L9 20l-2-.8-2.4.4L2.4 16 4 14v-4L2.4 8l2.2-3.7 2.4.5L9 4ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  heart:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  atk:'m5 19 13-16 4-1-1 5L5 19ZM3 12l9 9m-5-4-5 5',
  def:'M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6ZM12 6v11',
  spd:'M3 22 18 7M6 18l1-7 8-8c4-3 9 2 6 6l-4 4-5 1 2 2-2 2Z',
  water:'M12 2C9 7 4 10 4 14a8 8 0 0 0 16 0c0-4-5-7-8-12ZM8 14q0 3 3 4',
  star:'M12 1l2.7 8L23 12l-8.3 3-2.7 8-2.7-8L1 12l8.3-3Z',
  right:'M9 5l7 7-7 7',back:'M11 4l-8 8 8 8M3 12h18',more:'M4 6h16M4 12h16M4 18h16',
  sound:'M3 9h4l6-5v16l-6-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14',mute:'M3 9h4l6-5v16l-6-5H3ZM17 9l5 6m0-6-5 6',
  close:'M5 5l14 14M5 19 19 5',swap:'M3 7h17l-5-5M21 17H4l5 5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',book:'M12 6C9 4 6 4 2 5v14q6-2 10 0 4-2 10 0V5q-6-1-10 1v13',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  rain:'M6 14a4 4 0 1 1 1-8 6 6 0 0 1 11 2 3 3 0 1 1 0 6ZM8 17l-2 4m7-4-2 4m7-4-2 4',
  check:'M3 13l6 6L21 5',lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3',edit:'M3 21l1-5L17 3l4 4L8 20ZM14 6l4 4'
};
const ico=(name,w=19)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const nav=[['pet','宠物'],['feed','喂食'],['idle','挂机'],['bag','背包'],['journey','闯关'],['arena','对战'],['look','形象'],['pact','契约'],['settings','设置']];
const button=(a,text,cls='',title='')=>`<button data-a="${a}" class="${cls}" ${title?'title="'+title+'" aria-label="'+title+'"':''}>${text}</button>`;
const title=(s,right='')=>`<div class="title"><h2>${s}</h2><i></i>${right}</div>`;
const link=(a,s)=>button(a,s+ico('right',14),'link');
const tabs=(labels,active,action)=>`<div class="tabs">${labels.map((s,i)=>button(action+':'+i,s,i===active?'on':'')).join('')}</div>`;
const heading=(name,action='')=>`<div class="pagehead"><h1>${name}</h1>${action}</div>`;
const statKeys=['hp','atk','def','spd'],statNames=['生命','攻击','防御','速度'];
const state={page:'pet',sound:true,mini:false,zoom:1,menu:false,group:0,item:0,look:0,pick:6,pet:6,
  modes:{},slots:{6:['surge','bubble','tidal','finalTide']},tab:0,realm:4,level:1,play:0,mode:0,foe:7,
  food:0,satiety:65,intimacy:328,log:false,skill:-1,modal:'',query:'',top:true,opacity:100,legend:13};
const current=()=>data.list[state.pet];
const skin=()=>state.modes[state.pet]||0;
const skills=()=> (state.slots[state.pet]||current().selected).map(id=>current().moves.find(m=>m.id===id));
const attr=(p,k,mode=0)=>Math.round(p.base[k]*[1,1.05,1.10][mode]);
const elements={水:'#267ea0',火:'#bd512b',草:'#477f45',雷:'#8552a3',风:'#228675',冰:'#2b87a9',暗:'#795398',光:'#af7c27',金:'#9c6427'};
const chip=p=>`<span class="element" style="--el:${elements[p.element]}">${p.element}系</span>`;
/** 窗口控制与预览尺寸完全在网页内模拟。最小档单独排版，避免把全部文字等比压小。 */
function header(){
  const battle=state.page==='fight';
  return `<header>${battle?button('back',ico('back')+' 返回大厅','return'):button('menu',ico('more'),'hamb','展开导航')+`<div class="brand">${art('yinglong.png')}桌宠擂台</div>`}
    <span class="headlabel">${battle?battleHeading():state.mini?nav.find(n=>n[0]===state.page)[1]:'<b></b> 局域网在线'}</span>
    ${button('sound',ico(state.sound?'sound':'mute',17),'volume','音效')}
    <div class="zoom">${button('less',ico('minus',16),'','缩小')+button('default',state.mini?'最小':Math.round(state.zoom*100)+'%','','还原')+button('more',ico('plus',16),'','放大')}</div>${button('close',ico('close',17),'x','收起面板')}</header>`;
}
function rail(){
  return `<nav>${nav.map(([k,v],i)=>([4,6].includes(i)?'<hr>':'')+button('page:'+k,ico(k,18)+v,state.page===k?'active':'')).join('')}</nav>`;
}
function skillRow(m,i,battle=false){
  const power=m.power?'威力 '+m.power:'辅助';
  return button((battle?'skill:':'info:')+i,art(m.icon)+`<div><b>${m.name}</b><small>${power}${battle?'　命中 '+m.accuracy:''}</small></div><em>${battle?'PP ':''}${m.pp}/${m.pp}</em>`,'move '+(battle&&i===state.skill?'chosen':''),m.desc);
}
/** 把属性、天赋和常用操作放在同一视野，详细配招在独立浮层选择。 */
function home(){
  const p=current(),mode=skin();
  return `<div class="hero"><div class="painting"></div><div class="portrait">${petArt(p.id,mode,'heroart')}${button('page:look',ico('swap',15)+' 切换形象','switch')}</div>
    <div class="profile">
    <div class="identity"><h1>${p.name}</h1>${chip(p)}<strong>Lv.50</strong></div>
    <div class="stageinfo">${mode===2?p.machine[0]+' · 机铠 +10%':mode===1?p.rare.name+' · 异色 +5%':'终焉形态　·　铁壁型'}<span>满级</span></div>
    <div class="stats">${statKeys.map((k,i)=>`<div>${ico(i?k:'heart',18)}${statNames[i]}<b>${attr(p,k,mode)}</b></div>`).join('')}</div>
    <div class="trait">${ico('star',19)}<b>${p.talent[0]}</b><span>天赋</span></div><p>${p.talent[1]}</p></div></div>
    <div class="lower"><section>${title('日常养成')}<div class="gauge">${ico('feed',17)}饱食度<b>${state.satiety}<small> / 100</small></b></div>
    <div class="track"><i style="width:${state.satiety}%"></i></div>
    <div class="gauge love">${ico('heart',17)}亲密度<b>${state.intimacy}</b></div>
    <div class="pair">${button('page:feed',ico('feed',17)+' 喂食','primary')+button('page:bag',ico('bag',17)+' 背包','outline')}</div></section>
    <section>${title('出战技能',link('loadout','配招'))}<div class="moves">${skills().map((m,i)=>skillRow(m,i)).join('')}</div></section></div>
    <div class="quick">${['feed','bag','journey','arena'].map(k=>button('page:'+k,ico(k,15)+nav.find(n=>n[0]===k)[1])).join('')}</div>`;
}
const groups=['全部','食物','装备','材料','宝箱','称号'];
const items=[['chest','山海灵宝箱',4,6,'开启后获得 3 枚灵晶，可用于兑换食物。','秘境首通、兑换码','开启一箱'],
  ['crystal','灵晶',3,28,'可兑换海苔饭团和星光糖。','开启宝箱、兑换码','兑换食物'],
  ['reverseScale','烛龙逆鳞',3,2,'吞噬 1 枚，永久解锁一只异兽的异色形态。','挑战塔第 100 层、兑换码','前往异色'],
  ['seal-royal','至尊神兽召唤符',3,1,'任选一只神兽直接永久签约。','兑换码','前往契约'],
  ...data.foods.map((f,i)=>[f.id,f.name,1,[8,6,5,3,4,2,7,2,5,4,6,4][i],f.note,'喂食补给','前往喂食']),
  ...data.gear.map(g=>[g.id,g.name,2,1,g.slot+' · 提升'+statNames[statKeys.indexOf(g.stat)]+'，仅在秘境和挑战塔生效。','秘境首通','查看装备']),
  ...data.gates.map((g,i)=>['part'+i,g.part,3,3,'三种零件各 1 件，可为满级异兽装配一套机铠。','机关城、兑换码','前往机铠']),
  ['pact','山海召唤令',3,7,'用于切换契约神兽。','签约、兑换码','前往契约'],
  ['first','初露锋芒',5,1,'好友对战首次正常获胜。','好友对战','查看称号'],['buddy','朝夕相伴',5,1,'亲密度达到 100。','日常陪伴','查看称号']];
const itemArt=([key,,type])=>art((type===1?'foods/':'items/')+key+(/^(part|pact|seal)/.test(key)?'.svg':'.webp'));
/** 左侧保留分类和数量，选中物品后右侧只展示这件物品的资料。 */
function inventory(feed=false){
  const list=items.filter(it=>feed?it[2]===1:!state.group||state.group===it[2]);
  const selected=feed?list[state.food]:items[state.item],f=data.foods[state.food];
  return `<div class="page">${heading(feed?'喂食':'我的背包',feed?`<span>饱食度　<b>${state.satiety} / 100</b></span>`:button('honors',ico('star',16)+' 荣誉榜','link')+button('gift',ico('pact',17)+' 兑换码','outline'))}
  ${feed?`<div class="notice">${ico('feed')}每份食物补充 15 点饱食度，达到 80 后暂停喂食。</div>`:`<div class="row">${tabs(groups,state.group,'group')}<label class="search">${ico('search',15)}<input placeholder="搜索物品" aria-label="搜索物品"></label></div>`}
  <div class="split"><div class="grid inventory">${list.map((it,i)=>button((feed?'food:':'item:')+(feed?i:items.indexOf(it)),itemArt(it)+`<span>${it[1]}</span><small>×${it[3]}</small>`,it===selected?'selected':'')).join('')}<p hidden id="empty">没有匹配的物品</p></div>
  <aside><div class="artbox">${itemArt(selected)}</div><h2>${selected[1]}</h2><small>${groups[selected[2]]}　·　拥有 ${selected[3]}</small>
  <p>${feed?'饱食度 +15　'+f.note+'。':selected[4]}</p><div class="note">${feed?'已满级，跳过经验奖励。':'获取方式　'+selected[5]}</div>
  ${button(feed?'eat':'use',feed?(state.satiety>=80?'已吃饱':'喂食一份'):selected[6],'primary')}</aside></div></div>`;
}
/** 外观分为三个并列入口，浏览与实际穿戴分离。仅模拟审核稿内的穿戴效果。 */
function looks(){
  const mode=state.look, p=data.list[state.pick];
  const list=data.list.filter(p=>mode===0|| (mode===1?p.rare:p.machine));
  const name=mode===1?p.rare.name:mode===2?p.machine[0]:p.name;
  const equipped=state.pet===p.id&&mode===skin();
  return `<div class="page">${heading('形象图鉴',tabs(['原色','异色','机铠'],mode,'look'))}
  <div class="split looks"><div class="grid pets">${list.map(o=>button('pick:'+o.id,petArt(o.id,mode)+`<span>${o.name}</span>${o.legend?ico('lock',13):''}`,p===o?'selected':'')).join('')}</div>
  <aside><div class="artbox">${petArt(p.id,mode)}</div><h2>${name}</h2><small>${p.element}系　·　${['原色 · 基础属性','异色 · 四项属性 +5%','机铠 · 四项属性 +10%'][mode]}</small>
  <p>${mode===2?p.machine[1]+'　'+p.machine[2]:mode===1?'专属试炼 · '+p.rare.trial+'。'+p.rare.goal:p.talent.join('　')}</p>
  <div class="note">${mode===2?'满级装配 · 三种零件各 1 件':mode===1?'进化需要 1 枚烛龙逆鳞':'切回原色后恢复基础属性'}</div>
  ${button(p.legend?'page:pact':'wear',p.legend?'前往契约':equipped?'已穿戴':mode&&p.id!==6?'查看进化条件':'试穿预览','primary')}</aside></div></div>`;
}
