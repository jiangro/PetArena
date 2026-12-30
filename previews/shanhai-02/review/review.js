const tabs = ['九种形态','动作与状态','技能图谱','逐级数据'];
const actions = [
  ['呼吸','待机时自然起伏'],['行走','向前移动的起步姿态'],['伸懒腰','压低身体，舒展四肢或羽翼'],['打哈欠','闭眼仰头张口'],
  ['睡眠','蜷身休息'],['进食','低头咬下果实'],['跳跃','腾空庆祝'],['受击','闭眼后缩，星点提示'],
  ['警觉','抬头寻找动静'],['在线','招呼与爱心示意'],['挂机修炼中','金环聚气，每分钟 12 经验'],['挂机暂停','饱食度低于 10，空碗提示']
];
const skills = Object.fromEntries(GAME.skills.map(s => [s.id, s]));
const $ = id => document.getElementById(id);
let pet = beasts.find(b=>b.id===location.hash.slice(1)) || beasts[0], tab = 0;

/** 按各行的实际留白定位，宽高不等的画格等比居中，防止相邻尾羽混入。 */
function art(file, i, alt) {
  const { url, w, x, y, width, height, border, keepLeft } = atlasCell(file, i);
  let clip = '';
  if (border) {
    const points = border.map(([px,py]) => `${(px-x)*100/width}% ${(py-y)*100/height}%`).join(',');
    const side = keepLeft ? '0%' : '100%';
    clip = `;clip-path:polygon(${side} 0%,${points},${side} 100%)`;
  }
  const size = Math.max(width, height);
  return `<span class="art"><span style="position:absolute;overflow:hidden;inset:${50-height*50/size}% ${50-width*50/size}%${clip}"><img alt="${alt}" src="${url}" style="width:${w*100/width}%;left:${-x*100/width}%;top:${-y*100/height}%"></span></span>`;
}

/** 原图链接供审核细节，预览不对游戏素材执行写入。 */
function note(text, file) {
  return `<div class="note"><span>${text}</span>${file ? `<a href="${source(file)}" target="_blank" rel="noopener">查看原图 ↗</a>` : ''}</div>`;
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
  $('basis').textContent = elements[pet.element] + '系提案 · 借用' + examples[pet.element] + '系零喂食倾向数值，仅供对照';
  $('sheet').href = source(pet.id);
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

/** 新招仅提议名称和视觉表现，威力等字段沿用对应参照系。 */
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
    panel.innerHTML = note('以 Lv.5 为例，前九项是动作姿态，后三项为在线及挂机状态示意。点击放大。',pet.id+'-actions')
      + '<div class="grid actions">' + actions.map(([name,desc],i) =>
        `<button class="card" data-action="${i}">${art(pet.id+'-actions',i,name)}<strong>${name}</strong><small>${desc}</small></button>`).join('') + '</div>';
  } else if (tab === 2) {
    const list = GAME.skills.filter(s => [pet.element,'normal'].includes(s.element)).sort((a,b) => a.unlock - b.unlock);
    panel.innerHTML = note('每系 6 招为新提案，4 招通用技沿用第一批。威力和出战顺序取自参照系，暂不增加异常状态。','skills')
      + '<div class="grid skills">' + list.map(s => {
        const status = row.equipped.includes(s.id) ? '出战中' : row.level < s.unlock ? '待解锁' : '已替换';
        return `<button class="skill" data-skill="${s.id}">${art('skills',icons.indexOf(s.id),s.name)}<span><b>${s.name}</b>　${status}<small>${details(s)}</small></span></button>`;
      }).join('') + '</div>';
  } else {
    const top = panel.querySelector('.tablebox')?.scrollTop || 0;
    panel.innerHTML = note('点击等级切换预览。经验沿用游戏公式，攻防数值仅供对照。上方分支选择作用于整张表。')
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
  if (data.pet !== undefined) { pet = beasts[data.pet]; location.hash = pet.id; }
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

// 仅变更主图预览尺寸和朝向，便于核对四蹄及其他细节。
$('mirror').onchange=e=>document.body.classList.toggle('flip',e.target.checked);
$('mini').onchange=e=>document.body.classList.toggle('tiny',e.target.checked);
