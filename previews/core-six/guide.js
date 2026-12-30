// 名称与元素色沿用原图鉴。页面只在内存切换审核视图，不连接游戏进程。
const pets = {
  'mecha-fire': ['炽核','火','钛灰装甲包住熔炉胸核，尾部推进器和橙色火冠随成长展开。'],
  'mecha-grass': ['苔垣','草','象牙白与苔绿陶甲层层交叠，金色叶脉从耳尖延伸到护甲。'],
  'mecha-water': ['潮鳍','水','白色流线甲配青蓝核心，鱼鳍般的板件向身后舒展。'],
  'fluffy-fire': ['烬尾','火','橘色绒毛、金铃与额心火纹贯穿成长。尾焰从一点火苗长成蓬松的火羽。'],
  'fluffy-grass': ['芽耳','草','头顶双芽配嫩叶耳，花苞在成长中绽放，最后由花藤围出一圈叶翼。'],
  'fluffy-water': ['泡鳍','水','雾蓝绒毛衬出珍珠项坠，尾巴卷成浪花，耳鳍与水翼带有贝壳光泽。']
};
const poses = ['呼吸','迈步','伸懒腰','打哈欠','睡觉','进食','跳跃','受击','警觉','在线问候','挂机训练','饥饿'];
const frames = {1:'step',2:'stretch',6:'jump',8:'alert'};
const skills = Object.fromEntries(GAME.skills.map(s=>[s.id,s.name]));
const labels = GAME.stages.map(key=>GAME.forms[key].label.split(' / ')[0]);
const $ = selector=>document.querySelector(selector);
const buttons = selector=>document.querySelectorAll(selector);
let id = Object.hasOwn(pets,location.hash.slice(1)) ? location.hash.slice(1) : 'mecha-fire';
let mode = 'stages', stage = 8, pose = 0, level = 50, branch = 'flame';
const series = key=>key.startsWith('mecha')?'机甲':'萌宠';
const element = ()=>id.split('-')[1];
const current = ()=>GAME.paths[element()][branch][level-1];
const sheet = ()=>id+(mode==='poses'?'-actions':'');
// 使用图集的实际透明边界，在方框内等比居中。保留原图供放大检查。
function art(key,index) {
  const {w:aw,h:ah,grid} = ATLAS[key];
  const [x,y,w,h] = grid[index], d = Math.max(w,h);
  return `<span class="picture"><span class="clip" style="left:${50*(1-w/d)}%;top:${50*(1-h/d)}%;width:${100*w/d}%;height:${100*h/d}%"><img alt="" draggable="false" src="${key}.png" style="width:${100*aw/w}%;height:${100*ah/h}%;left:${-100*x/w}%;top:${-100*y/h}%"></span></span>`;
}
// 对照优先使用原动作帧，未单独绘制的动作用原成长立绘并标注。
function portrait() {
  const action = mode==='poses';
  const frame = action && frames[pose];
  const file = frame ? `frames/${id}-f-${frame}` : `${id}-${action?'lv5':GAME.stages[stage]}`;
  const old = `<figure><img class="old" alt="原版" src="original/${file}.webp"><figcaption>${action&&!frame?'原成长立绘':'原版'}</figcaption></figure>`;
  const compare = document.body.classList.contains('compare');
  return `<div class="pair">${compare?old:''}<figure>${art(sheet(),action?pose:stage)}${compare?'<figcaption>新版</figcaption>':''}</figure></div>`;
}
// 切换形态或动作时同步更新主图、来源及选中态。
function show() {
  const action = mode==='poses';
  if(mode==='levels') stage=GAME.stages.indexOf(current().form);
  const title = action ? 'Lv.5　'+poses[pose] : labels[stage];
  $('#large').innerHTML = `<div class="title"><strong>${pets[id][0]}</strong><span>${title}</span></div>
    <button class="hero" aria-label="放大查看">${portrait()}</button>`;
  $('#detail').innerHTML = `<p>${pets[id][2]}</p><a href="${sheet()}.png" target="_blank" rel="noopener">查看透明原图 ↗</a>`;
  buttons('[data-cell]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.cell)===(action?pose:stage)));
  $('.hero').onclick=()=>{
    $('#focus').innerHTML=portrait();
    $('#zoom').showModal();
  };
}
// 用正式版的离线快照逐级核对，不把换装解释成切换战斗属性。
function updateLevel() {
  const r=current();
  const names=list=>list.map(k=>skills[k]).join('、')||'无';
  $('#number').textContent='Lv.'+level;
  buttons('[data-branch]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.branch===branch));
  $('#facts').innerHTML=`<div class="stats">${[['生命',r.hp],['攻击',r.atk],['防御',r.def],['速度',r.spd]].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
    <dl><dt>累计经验</dt><dd>${r.total}</dd><dt>升级所需</dt><dd>${level===GAME.max?'已满级':r.need}</dd><dt>本级解锁</dt><dd>${names(r.unlocked)}</dd><dt>参考出战</dt><dd>${names(r.equipped)}</dd></dl>`;
  show();
}
// 同一画格可跨宠物比较。等级页按实际分支查找对应形态，避免重复计算成长规则。
function display() {
  document.body.dataset.color=element();
  buttons('[data-pet]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pet===id));
  buttons('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===mode));
  if(mode==='levels') {
    $('#content').innerHTML=`<section class="levels"><div class="line"><strong id="number"></strong>
      <button data-branch="flame">烈焰型</button><button data-branch="armor">铁壁型</button></div>
      <input aria-label="预览等级" type="range" min="1" max="${GAME.max}" value="${level}">
      <div class="ticks"><span>Lv.1</span><span>Lv.50</span></div><div id="facts"></div>
      <p>采用 2.3.0 正式版的${pets[id][1]}属性、零倾向示例。换形象不会改变战斗属性。10–14 级分支立绘不同，15 级起共用立绘。</p></section>`;
    $('input').oninput=e=>{level=Number(e.target.value);updateLevel();};
    buttons('[data-branch]').forEach(b=>b.onclick=()=>{branch=b.dataset.branch;updateLevel();});
    updateLevel();
    return;
  }
  const action=mode==='poses';
  $('#content').innerHTML=`<div class="grid ${action?'actions':''}">${(action?poses:labels).map((name,i)=>
    `<button data-cell="${i}">${art(sheet(),i)}<span>${action&&i>8?'状态 · ':''}${name}</span></button>`).join('')}</div>
    <p class="hint">${action?'以 5 级成长形象绘制。前九格为动作，最后三格为状态。':'10 级可选烈焰型或铁壁型。点击任意形态查看大图。'}</p>`;
  buttons('[data-cell]').forEach(b=>b.onclick=()=>{
    const i=Number(b.dataset.cell);
    if(action) pose=i;
    else {
      stage=i;
      level=Number(GAME.stages[i].match(/\d+/)[0]);
      if(i===2||i===3) branch=i===2?'flame':'armor';
    }
    show();
  });
  show();
}
// 保留所选宠物的本地锚点，可直接分享某只宠物的审核位置。
$('#pets').innerHTML=Object.entries(pets).map(([key,[name,type]])=>
  `<button data-pet="${key}">${art(key,1)}<span>${name}<small>${series(key)} · ${type}</small></span></button>`).join('');
buttons('[data-pet]').forEach(b=>b.onclick=()=>{id=b.dataset.pet;location.hash=id;display();});
window.onhashchange=()=>{
  const next=location.hash.slice(1);
  if(Object.hasOwn(pets,next)&&id!==next){id=next;display();}
};
buttons('[data-tab]').forEach(b=>b.onclick=()=>{mode=b.dataset.tab;display();});
buttons('.tools button').forEach(b=>{
  b.setAttribute('aria-pressed','false');
  b.onclick=()=>{b.setAttribute('aria-pressed',document.body.classList.toggle(b.id));show();};
});
$('#close').onclick=()=>$('#zoom').close();
$('#zoom').onclick=e=>{if(e.target===$('#zoom'))$('#zoom').close();};
display();
