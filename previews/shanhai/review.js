/** 展示用的异兽与属性配对，仅用于切换图稿和筛选现有游戏数据。 */
const beasts = [
  { id:'yinglong', name:'应龙', element:'water', color:'#14677a', volume:'壹', story:'金角映月，羽翼衔潮。幼时尾鳍卷起水珠，成年后胸前的青玉逐渐亮起，终焉形态以云环托起双翼。' },
  { id:'zhuyan', name:'朱厌', element:'fire', color:'#a33d25', volume:'贰', story:'白首赤足，尾尖藏火。幼时掌心透红，成长后前臂覆上云纹铜甲，终焉形态让火焰沿着金环流动。' },
  { id:'lushu', name:'鹿蜀', element:'grass', color:'#47682f', volume:'叁', story:'白首虎纹，赤尾如绸。鬃间的小花随成长绽放，青玉与枝叶沿肩背舒展，终焉形态保留醒目的赤尾。' }
];
const elements = { water:'水', fire:'火', grass:'草', normal:'普通' };
const tabs = ['九种形态','动作与状态','技能图谱','逐级数据'];
const actions = [
  ['呼吸','待机时自然起伏'],['行走','抬起前足向前迈步'],['伸懒腰','前身压低，后背舒展'],['打哈欠','闭眼仰头张口'],
  ['睡眠','蜷身休息'],['进食','低头咬下果实'],['跳跃','腾空庆祝'],['受击','闭眼后缩，星点提示'],
  ['警觉','抬头寻找动静'],['在线','挥手与爱心示意'],['挂机修炼中','金环聚气，每分钟 12 经验'],['挂机暂停','饱食度低于 10，空碗提示']
];
const icons = 'water surge whirl tidal chasm finalTide spark flame burst core purgatory finalFlame vine hammer thorn maul canopy finalBloom tackle claw break meteor'.split(' ');
const skills = Object.fromEntries(GAME.skills.map(s => [s.id, s]));
const $ = id => document.getElementById(id);
let pet = beasts[0], tab = 0;

/** 按各行的实际留白定位，宽高不等的画格等比居中，防止相邻尾羽混入。 */
function art(file, i, alt) {
  const { w, x, y, width, height, border } = atlasCell(file, i);
  let clip = '';
  if (border) {
    const points = border.map(([px,py]) => `${(px-x)*100/width}% ${(py-y)*100/height}%`).join(',');
    const side = i % 3 === 1 ? '0%' : '100%';
    clip = `;clip-path:polygon(${side} 0%,${points},${side} 100%)`;
  }
  const size = Math.max(width, height);
  return `<span class="art"><span style="position:absolute;overflow:hidden;inset:${50-height*50/size}% ${50-width*50/size}%${clip}"><img alt="${alt}" src="${file}.png" style="width:${w*100/width}%;left:${-x*100/width}%;top:${-y*100/height}%"></span></span>`;
}

/** 原图链接供审核细节，预览不对游戏素材执行写入。 */
function note(text, file) {
  return `<div class="note"><span>${text}</span>${file ? `<a href="${file}.png" target="_blank" rel="noopener">查看原图 ↗</a>` : ''}</div>`;
}

/** 预览时保留分支选择，10 级前两条路径的数值完全一致。 */
function rows() { return GAME.paths[pet.element][$('branch').value]; }
function current() { return rows()[Number($('level').value) - 1]; }
function skillNames(ids) { return ids.map(id => skills[id].name).join(' · ') || '—'; }

/** 同一张大图弹窗复用在形态、姿态和技能图标上。 */
function enlarge(image, title, desc) {
  $('detail').innerHTML = image + `<h3>${title}</h3><p>${desc}</p>`;
  $('zoom').showModal();
}

/** 让等级、分支、形态和当前装备始终对应同一行快照。 */
function render() {
  const row = current();
  document.documentElement.style.setProperty('--accent', pet.color);
  $('volume').textContent = `卷${pet.volume}　 ·　${elements[pet.element]}系`;
  $('title').textContent = pet.name;
  $('story').textContent = pet.story;
  $('stage').textContent = 'Lv.' + row.level + '　' + GAME.forms[row.form].label.split(' ')[1];
  $('heroArt').innerHTML = art(pet.id, GAME.stages.indexOf(row.form), pet.name);
  $('minus').disabled = row.level === 1;
  $('plus').disabled = row.level === GAME.max;
  $('stats').innerHTML = ['生命','攻击','防御','速度'].map((label,i) =>
    `<div><small>${label}</small><b>${[row.hp,row.atk,row.def,row.spd][i]}</b></div>`).join('');
  $('equipment').innerHTML = row.equipped.map(id =>
    `<button class="eq" data-skill="${id}">${art('skills',icons.indexOf(id),skills[id].name)}${skills[id].name}</button>`).join('');
  [...$('species').children].forEach((b,i) => b.setAttribute('aria-pressed', beasts[i] === pet));
  [...$('tabs').children].forEach((b,i) => b.setAttribute('aria-pressed', i === tab));
  renderPanel(row);
}

/** 技能说明只描述游戏现有的攻击数据，图标中的盾牌和藤蔓不引入新机制。 */
function details(s) {
  return `${elements[s.element]}系 · Lv.${s.unlock} 解锁 · 威力 ${s.power} · 命中 ${s.accuracy}% · PP ${s.pp} · 优先级 ${s.priority}<br>${s.desc} · 特效 ${s.fx}`;
}

/** 分四个视图审核，逐级表保留滚动位置，便于比较两条分支。 */
function renderPanel(row) {
  const panel = $('panel');
  if (tab === 0) {
    const ranges = ['1–4','5–9','10–14','10–14','15–19','20–29','30–39','40–49','50'];
    panel.innerHTML = note('点击立绘切换等级。10 级分为烈焰与铁壁，15 级起共用立绘，属性差异保留。',pet.id)
      + '<div class="grid">' + GAME.stages.map((key,i) =>
        `<button data-stage="${i}" class="card ${row.form === key ? 'current' : ''}">${art(pet.id,i,pet.name + key)}<strong>${GAME.forms[key].label.split(' ')[1]}</strong><small>Lv.${ranges[i]}</small></button>`).join('') + '</div>';
  } else if (tab === 1) {
    panel.innerHTML = note('以成长形态为例。前九项是动作，后三项是在线和挂机状态示意。点击可放大。',pet.id+'-actions')
      + '<div class="grid actions">' + actions.map(([name,desc],i) =>
        `<button class="card" data-action="${i}">${art(pet.id+'-actions',i,name)}<strong>${name}</strong><small>${desc}</small></button>`).join('') + '</div>';
  } else if (tab === 2) {
    const list = GAME.skills.filter(s => [pet.element,'normal'].includes(s.element)).sort((a,b) => a.unlock - b.unlock);
    panel.innerHTML = note('每系 6 招，另有 4 招通用技。图标为视觉提案，技能效果和装备顺序沿用现有规则。原图末两格为胜负示意。','skills')
      + '<div class="grid skills">' + list.map(s => {
        const status = row.equipped.includes(s.id) ? '出战中' : row.level < s.unlock ? '待解锁' : '已替换';
        return `<button class="skill" data-skill="${s.id}">${art('skills',icons.indexOf(s.id),s.name)}<span><b>${s.name}</b>　${status}<small>${details(s)}</small></span></button>`;
      }).join('') + '</div>';
  } else {
    const top = panel.querySelector('.tablebox')?.scrollTop || 0;
    panel.innerHTML = note('点击等级查看对应形态。累计经验从 1 级起算，升级所需为本级升到下一级的经验。上方分支选择作用于整张表。')
      + '<div class="tablebox"><table><thead><tr>' + ['等级','形态','累计经验','升级所需','生命','攻击','防御','速度','新解锁','出战技能'].map(x => '<th>'+x+'</th>').join('') + '</tr></thead><tbody>'
      + rows().map(r => `<tr class="${r.level === row.level ? 'active' : ''}"><td><button data-level="${r.level}">Lv.${r.level}</button></td>${[GAME.forms[r.form].label.split(' ')[1],r.total,r.need ?? '满级',r.hp,r.atk,r.def,r.spd,skillNames(r.unlocked),skillNames(r.equipped)].map(x=>'<td>'+x+'</td>').join('')}</tr>`).join('')
      + '</tbody></table></div>';
    panel.querySelector('.tablebox').scrollTop = top;
  }
}

// 所有交互只改变当前页面内存，重新打开即可回到第一册。
$('species').innerHTML = beasts.map((b,i)=>`<button data-pet="${i}">${b.name}</button>`).join('');
$('tabs').innerHTML = tabs.map((name,i)=>`<button data-tab="${i}">${name}</button>`).join('');
$('level').max = GAME.max;
$('level').oninput = render;
$('branch').onchange = render;
$('close').onclick = () => $('zoom').close();
$('zoom').onclick = event => { if (event.target === $('zoom')) $('zoom').close(); };
$('heroArt').onclick = () => enlarge($('heroArt').innerHTML,pet.name,$('stage').textContent);
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.skill) {
    const s = skills[data.skill];
    return enlarge(art('skills',icons.indexOf(s.id),s.name),s.name,details(s));
  }
  if (data.action !== undefined) return enlarge(art(pet.id+'-actions',+data.action,pet.name), ...actions[data.action]);
  if (data.pet !== undefined) pet = beasts[data.pet];
  else if (data.tab !== undefined) tab = +data.tab;
  else if (data.stage !== undefined) {
    const key = GAME.stages[data.stage];
    if (key === 'lv10d' || key === 'lv10f') $('branch').value = key === 'lv10d' ? 'armor' : 'flame';
    $('level').value = rows().find(r=>r.form === key).level;
  } else if (data.level) $('level').value = data.level;
  else if (button.id === 'minus') $('level').stepDown();
  else if (button.id === 'plus') $('level').stepUp();
  else return;
  render();
  if (data.stage !== undefined || data.level) $('heroArt').scrollIntoView({block:'center'});
});
render();
